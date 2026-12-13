import { argon2, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'

const fields = {
  username: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{2,39}$/),
  password: z
    .string()
    .min(15)
    .max(128)
    .refine((s) => s.trim().length >= 15),
}
const login = z.strictObject(fields)
const setup = z.strictObject({ ...fields, code: z.string().max(64) })
const add = z.strictObject({
  ...fields,
  role: z.enum(['Manager', 'User']),
  create: z.boolean(),
  edit: z.boolean(),
})
const lifetime = 8 * 60 * 60 * 1000
const idle = 30 * 60 * 1000
type Row = Record<string, unknown>
function display(row: Row) {
  return {
    id: String(row.id),
    username: String(row.username),
    role: String(row.role),
    create: !!row.canCreate,
    edit: !!row.canEdit,
  }
}
type User = ReturnType<typeof display>
function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((ok, fail) =>
    argon2(
      'argon2id',
      {
        message: Buffer.from(password),
        nonce: salt,
        parallelism: 1,
        tagLength: 32,
        memory: 65536,
        passes: 3,
      },
      (err, key) => (err ? fail(err) : ok(key)),
    ),
  )
}

export function accounts(db: DatabaseSync, path: string, clock: () => number, initialCode?: string) {
  db.prepare('ATTACH DATABASE ? AS identity').run(path === ':memory:' ? path : path + '.accounts.sqlite')
  db.exec(`CREATE TABLE IF NOT EXISTS identity.users(
    id TEXT PRIMARY KEY, username TEXT COLLATE NOCASE UNIQUE NOT NULL,
    role TEXT NOT NULL, canCreate INTEGER NOT NULL, canEdit INTEGER NOT NULL,
    salt BLOB NOT NULL, verifier BLOB NOT NULL, preferences TEXT
  )`)
  const empty = () => !db.prepare('SELECT 1 FROM identity.users LIMIT 1').get()
  const setupCode = empty() ? initialCode || randomBytes(6).toString('hex') : ''
  const sessions = new Map<string, { user: User; until: number; expires: number }>()
  const failures = new Map<string, { until: number; count: number }>()
  let pending = 0
  const cookieName = (req: IncomingMessage) => 'studio_' + req.socket.localPort
  const cookie = (req: IncomingMessage) =>
    req.headers.cookie
      ?.split(/; */)
      .find((s) => s.startsWith(cookieName(req) + '='))
      ?.slice(cookieName(req).length + 1) || ''
  function current(req: IncomingMessage, touch = false) {
    const token = cookie(req)
    const s = sessions.get(token)
    if (!s) return
    if (s.until <= clock() || s.expires <= clock()) {
      sessions.delete(token)
      return
    }
    if (touch) s.until = clock() + idle
    return s.user
  }
  const publicFields = 'id, username, role, canCreate, canEdit'
  const setCookie = (res: ServerResponse, value: string) =>
    res.setHeader(
      'Set-Cookie',
      cookieName(res.req) +
        '=' +
        value +
        '; Path=/api/v1/; HttpOnly; Secure; SameSite=Strict' +
        (value ? '' : '; Max-Age=0'),
    )
  async function handle(
    route: string,
    req: IncomingMessage,
    res: ServerResponse,
    origin: string,
    send: (status: number, body?: unknown) => void,
  ) {
    const user = current(req)
    if (route === 'session' && req.method === 'GET')
      return send(200, { setup: empty(), user: user ?? null })
    if (route === 'accounts') {
      if (!user) return send(401)
      if (user.role !== 'Admin') return send(403)
      if (req.method === 'GET')
        return send(
          200,
          db
            .prepare('SELECT ' + publicFields + ' FROM identity.users ORDER BY username')
            .all()
            .map(display),
        )
    }
    if (
      req.method !== 'POST' ||
      req.headers.origin !== origin ||
      req.headers['content-type'] !== 'application/json'
    )
      return send(403)
    if (route === 'logout') {
      sessions.delete(cookie(req))
      setCookie(res, '')
      return send(200)
    }
    if (route === 'setup' && !empty()) return send(409)
    let bytes = 0
    const chunks: Buffer[] = []
    for await (const part of req) {
      bytes += part.length
      if (bytes > 2048) return send(413)
      chunks.push(part)
    }
    let body: unknown
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    } catch {
      return send(400)
    }
    const result = (route === 'accounts' ? add : route === 'setup' ? setup : login).safeParse(body)
    if (!result.success) return send(400)
    const data = result.data
    const key = route === 'setup' ? '@setup' : data.username.toLowerCase()
    const now = clock()
    for (const [k, v] of failures) if (v.until <= now) failures.delete(k)
    const strike = failures.get(key)
    if (pending >= 2 || (route !== 'accounts' && (strike?.count ?? 0) >= 5)) return send(429)
    function reject(status: number) {
      if (failures.size >= 512) failures.delete(failures.keys().next().value!)
      failures.set(key, { count: (strike?.count ?? 0) + 1, until: clock() + 60000 })
      return send(status)
    }
    if ('code' in data && (!setupCode || String(data.code).trim().toLowerCase() !== setupCode))
      return reject(403)
    pending++
    try {
      let row = db.prepare('SELECT * FROM identity.users WHERE username=?').get(data.username)
      const salt = row ? Buffer.from(row.salt as Uint8Array) : randomBytes(16)
      const verifier = await derive(data.password, salt)
      if (route === 'login') {
        if (!row || !timingSafeEqual(verifier, Buffer.from(row.verifier as Uint8Array)))
          return reject(401)
      } else {
        const creatingAdmin = 'code' in data
        if (!creatingAdmin && current(req)?.role !== 'Admin') return send(403)
        const role = 'role' in data ? data.role : 'Admin'
        const canCreate = 'create' in data ? data.create : true
        const canEdit = 'edit' in data ? data.edit : true
        const id = randomUUID()
        const added = db
          .prepare(
            `INSERT OR IGNORE INTO identity.users(id,username,role,canCreate,canEdit,salt,verifier)
          SELECT ?,?,?,?,?,?,? WHERE ?=0 OR NOT EXISTS(SELECT 1 FROM identity.users)`,
          )
          .run(
            id,
            data.username,
            String(role),
            Number(canCreate),
            Number(canEdit),
            salt,
            verifier,
            Number(creatingAdmin),
          )
        if (!added.changes) return send(409)
        row = db.prepare('SELECT ' + publicFields + ' FROM identity.users WHERE id=?').get(id)!
        if (!creatingAdmin) return send(201, display(row))
      }
      failures.delete(key)
      sessions.delete(cookie(req))
      for (const [k, v] of sessions) if (v.until <= clock() || v.expires <= clock()) sessions.delete(k)
      if (sessions.size >= 128) return send(429)
      const token = randomBytes(32).toString('hex')
      const account = display(row)
      sessions.set(token, { user: account, until: clock() + idle, expires: clock() + lifetime })
      setCookie(res, token)
      return send(200, { user: account, setup: false })
    } finally {
      pending--
    }
  }
  return { setupCode, current, handle }
}
