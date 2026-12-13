import { DatabaseSync, backup } from 'node:sqlite'
import { randomBytes, createCipheriv, createDecipheriv, createHash } from 'node:crypto'
import {
  createReadStream,
  createWriteStream,
  readFileSync,
  existsSync,
  mkdirSync,
  writeFileSync,
  openSync,
  closeSync,
  readSync,
  statSync,
} from 'node:fs'
import { readdir, unlink, mkdtemp, rename, appendFile, rmdir } from 'node:fs/promises'
import { join, dirname, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { z } from 'zod'

const magic = Buffer.from('FADS02')
function check(path: string) {
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    if (
      db.prepare('PRAGMA integrity_check').get()?.integrity_check !== 'ok' ||
      db.prepare('PRAGMA user_version').get()?.user_version !== 1
    )
      throw Error('Invalid backup')
    db.prepare('SELECT id,revision,snapshot FROM projects LIMIT 1').get()
    db.prepare('SELECT data FROM originals LIMIT 1').get()
  } finally {
    db.close()
  }
}
async function decrypt(file: string, key: Buffer, path: string) {
  const size = statSync(file).size
  if (size < 35) throw Error('Incomplete archive')
  const fd = openSync(file, 'r')
  const header = Buffer.alloc(18),
    tag = Buffer.alloc(16)
  try {
    readSync(fd, header, 0, 18, 0)
    readSync(fd, tag, 0, 16, size - 16)
  } finally {
    closeSync(fd)
  }
  if (!header.subarray(0, 6).equals(magic)) throw Error('Wrong archive format')
  const cipher = createDecipheriv('aes-256-gcm', key, header.subarray(6))
  cipher.setAuthTag(tag)
  await pipeline(
    createReadStream(file, { start: 18, end: size - 17 }),
    cipher,
    createWriteStream(path, { flags: 'wx', mode: 0o600 }),
  )
  check(path)
}
async function clean(path: string) {
  for (const suffix of ['', '-wal', '-shm', '-journal']) await unlink(path + suffix).catch(() => {})
}
export async function restore(file: string, keyPath: string, destination: string) {
  // Exclusively create an empty directory. Never write into an existing profile.
  mkdirSync(destination, { mode: 0o700 })
  const staging = join(destination, 'verified.pending')
  try {
    await decrypt(file, readFileSync(keyPath), staging)
    await rename(staging, join(destination, 'studio.sqlite'))
  } finally {
    await clean(staging)
  }
}

export const backupSettings = z.strictObject({
  hours: z.int().min(0).max(720),
  keep: z.int().min(1).max(90),
  now: z.boolean(),
})
export function archives(db: DatabaseSync, path: string, clock: () => number, destination?: string) {
  db.exec(`CREATE TABLE IF NOT EXISTS identity.schedule(id INTEGER PRIMARY KEY,hours INTEGER,keep INTEGER,success INTEGER,failure INTEGER);
 INSERT OR IGNORE INTO identity.schedule VALUES(1,24,7,0,0)`)
  const config = () =>
    db.prepare('SELECT hours,keep,success,failure FROM identity.schedule WHERE id=1').get() as {
      hours: number
      keep: number
      success: number
      failure: number
    }
  const dir = resolve(destination || join(dirname(path), 'ProjectBackups'))
  const keyPath = path + '.recovery-key'
  let running: Promise<void> | undefined
  const status = () => ({ ...config(), running: !!running, destination: dir, keyPath })
  async function save() {
    const temporary = await mkdtemp(join(dirname(path), 'snapshot-'))
    const copy = join(temporary, 'projects.sqlite'),
      verify = join(temporary, 'verify.sqlite')
    let pending = ''
    try {
      mkdirSync(dir, { recursive: true, mode: 0o700 })
      if (!existsSync(keyPath)) writeFileSync(keyPath, randomBytes(32), { mode: 0o600, flag: 'wx' })
      const key = readFileSync(keyPath)
      const prefix = 'Studio-' + createHash('sha256').update(key).digest('hex').slice(0, 16) + '-'
      const target = join(
        dir,
        prefix + String(clock()).padStart(13, '0') + '-' + randomBytes(6).toString('hex') + '.fadsenc',
      )
      pending = target + '.pending'
      await backup(db, copy)
      check(copy)
      const iv = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', key, iv)
      writeFileSync(pending, Buffer.concat([magic, iv]), { flag: 'wx', mode: 0o600 })
      await pipeline(createReadStream(copy), cipher, createWriteStream(pending, { flags: 'a' }))
      await appendFile(pending, cipher.getAuthTag())
      await decrypt(pending, key, verify)
      await rename(pending, target)
      pending = ''
      const names = (await readdir(dir))
        .filter(
          (n) => n.startsWith(prefix) && /^\d{13}-[0-9a-f]{12}\.fadsenc$/.test(n.slice(prefix.length)),
        )
        .sort()
        .reverse()
      for (const name of names.slice(config().keep))
        if (join(dir, name) !== target) await unlink(join(dir, name))
      db.prepare('UPDATE identity.schedule SET success=?,failure=0 WHERE id=1').run(clock())
    } finally {
      if (pending) await unlink(pending).catch(() => {})
      await clean(copy)
      await clean(verify)
      await rmdir(temporary).catch(() => {})
    }
  }
  function run() {
    if (!running)
      running = save()
        .catch(() => {
          db.prepare('UPDATE identity.schedule SET failure=? WHERE id=1').run(clock())
        })
        .finally(() => {
          running = undefined
        })
    return running
  }
  function tick() {
    const { hours, success, failure } = config()
    if (hours && clock() - success >= hours * 3600000 && (!failure || clock() - failure >= 300000))
      return run()
  }
  const timer = path !== ':memory:' ? setInterval(tick, 60000).unref() : undefined
  return {
    status,
    tick,
    async configure(input: z.infer<typeof backupSettings>) {
      db.prepare('UPDATE identity.schedule SET hours=?,keep=? WHERE id=1').run(input.hours, input.keep)
      if (input.now) await run()
      return status()
    },
    async close() {
      clearInterval(timer)
      await running
    },
  }
}
