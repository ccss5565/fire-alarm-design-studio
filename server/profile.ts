import { DatabaseSync, backup } from 'node:sqlite'
import {
  mkdirSync,
  existsSync,
  copyFileSync,
  constants,
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
} from 'node:fs'
import { join, dirname } from 'node:path'
import { z } from 'zod'

function verify(db: DatabaseSync) {
  if (
    db.prepare('PRAGMA integrity_check').get()?.integrity_check !== 'ok' ||
    db.prepare('PRAGMA user_version').get()?.user_version !== 1
  )
    throw Error('Incompatible legacy project store')
  return JSON.stringify([
    db.prepare('SELECT count(*) n,max(revision) r FROM projects').get(),
    db.prepare('SELECT count(*) n FROM originals').get(),
  ])
}
export async function migrateProfile(dir: string, legacy: string) {
  const current = join(dir, 'studio.sqlite')
  if (!existsSync(legacy) || existsSync(current)) return
  const backups = join(dirname(dir), 'Backups')
  mkdirSync(backups, { recursive: true })
  mkdirSync(dir, { recursive: true })
  const archive = join(backups, 'before-0.1.1.sqlite')
  const old = new DatabaseSync(legacy, { readOnly: true })
  try {
    const expected = verify(old)
    const scratch = join(backups, 'before-0.1.1.pending')
    await backup(old, scratch)
    const check = new DatabaseSync(scratch, { readOnly: true })
    try {
      if (verify(check) !== expected) throw Error('Legacy project backup mismatch')
    } finally {
      check.close()
    }
    if (!existsSync(archive)) copyFileSync(scratch, archive, constants.COPYFILE_EXCL)
    const restore = join(dir, 'studio.restore')
    copyFileSync(scratch, restore)
    const restored = new DatabaseSync(restore, { readOnly: true })
    try {
      if (verify(restored) !== expected) throw Error('Restore verification failed')
    } finally {
      restored.close()
    }
    if (existsSync(current)) throw Error('Project store appeared during restore')
    renameSync(restore, current)
    unlinkSync(scratch)
  } finally {
    old.close()
  }
}

export const preferences = z.strictObject({
  advanced: z.boolean(),
  door: z.string().trim().min(1).max(32),
  coverage: z.boolean().default(false),
})
export function settings(dbPath: string) {
  const file = join(dirname(dbPath), 'preferences.json')
  let local = null as z.infer<typeof preferences> | null
  return {
    get() {
      if (dbPath === ':memory:') return local
      return existsSync(file) ? preferences.parse(JSON.parse(readFileSync(file, 'utf8'))) : null
    },
    put(value: z.infer<typeof preferences>) {
      if (dbPath === ':memory:') {
        local = value
        return
      }
      writeFileSync(file + '.tmp', JSON.stringify(value))
      renameSync(file + '.tmp', file)
    },
  }
}
