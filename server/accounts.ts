import { argon2, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { DatabaseSync as SnapshotDb } from 'node:sqlite'
import { factors } from './factors.ts'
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
  db.exec('PRAGMA identity.journal_mode=DELETE; PRAGMA identity.synchronous=FULL')
  db.exec(`CREATE TABLE IF NOT EXISTS identity.users(
    id TEXT PRIMARY KEY, username TEXT COLLATE NOCASE UNIQUE NOT NULL,
    role TEXT NOT NULL, canCreate INTEGER NOT NULL, canEdit INTEGER NOT NULL,
    salt BLOB NOT NULL, verifier BLOB NOT NULL, preferences TEXT
  )`)
  if (
    path !== ':memory:' &&
    db.prepare('SELECT 1 FROM identity.users').get() &&
    !db.prepare("SELECT 1 FROM identity.sqlite_master WHERE name='factors'").get()
  ) {
    const root = join(dirname(path), 'UpgradeCopies')
    mkdirSync(root, { recursive: true, mode: 0o700 })
    const dir = mkdtempSync(join(root, 'pre-mfa-'))
    for (const [name, file] of [
      ['main', 'studio.sqlite'],
      ['identity', 'studio.sqlite.accounts.sqlite'],
    ]) {
      const dest = join(dir, file)
      db.prepare('VACUUM ' + name + ' INTO ?').run(dest)
      const check = new SnapshotDb(dest, { readOnly: true })
      try {
        if (check.prepare('PRAGMA integrity_check').get()?.integrity_check !== 'ok')
          throw Error('Upgrade copy failed integrity check')
      } finally {
        check.close()
      }
    }
  }
  const f = factors(db, clock)
  // Temporary, config-gated: STUDIO_FACTOR=off signs users in by password only.
  const factorless = process.env.STUDIO_FACTOR === 'off'
  function atomic<T>(fn: () => T) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const data = fn()
      db.exec('COMMIT')
      return data
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  const visible = (user: User, id: string) =>
    user.role === 'Admin' ||
    !!db.prepare('SELECT 1 FROM identity.sharing WHERE account=? AND project=?').get(user.id, id)
  const empty = () => !db.prepare('SELECT 1 FROM identity.users LIMIT 1').get()
  const setupCode = empty() ? initialCode || randomBytes(6).toString('hex') : ''
  const sessions = new Map<
    string,
    { user: User; gen: number; id: string; until: number; expires: number }
  >()
  const failures = new Map<string, { until: number; count: number }>()
  let pending = 0
  const cookieName = (req: IncomingMessage) => 'studio_' + req.socket.localPort
  const probeName = (req: IncomingMessage) => 'studio_probe_' + req.socket.localPort
  const cookieValue = (req: IncomingMessage, name: string) =>
    req.headers.cookie
      ?.split(/; */)
      .find((s) => s.startsWith(name + '='))
      ?.slice(name.length + 1) || ''
  const cookie = (req: IncomingMessage) => cookieValue(req, cookieName(req))
  const probed = (req: IncomingMessage) => cookieValue(req, probeName(req)) === '1'
  const setProbe = (res: ServerResponse) =>
    res.setHeader(
      'Set-Cookie',
      probeName(res.req) + '=1; Path=/api/v1/; HttpOnly; Secure; SameSite=Strict',
    )
  function current(req: IncomingMessage, touch = false) {
    const token = cookie(req)
    const s = sessions.get(token)
    if (!s) return
    if (
      s.until <= clock() ||
      s.expires <= clock() ||
      s.gen !== f.control(s.user.id).gen ||
      !db.prepare('SELECT 1 FROM identity.online WHERE id=?').get(s.id)
    ) {
      db.prepare('DELETE FROM identity.online WHERE id=?').run(s.id)
      sessions.delete(token)
      return
    }
    if (touch) {
      s.until = clock() + idle
      db.prepare('UPDATE identity.online SET expires=? WHERE id=?').run(
        Math.min(s.until, s.expires),
        s.id,
      )
    }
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
    if (route === 'session' && req.method === 'GET') {
      setProbe(res)
      return send(200, { setup: empty(), user: user ?? null, cookies: probed(req) })
    }
    if (['accounts', 'access', 'activity', 'revoke'].includes(route)) {
      if (!user) return send(401)
      if (user.role !== 'Admin') return send(403)
      if (req.method === 'GET' && route === 'activity')
        return send(200, {
          events: db
            .prepare(
              'SELECT at,event,subject,detail,username FROM identity.activity LEFT JOIN identity.users ON actor=users.id ORDER BY seq DESC LIMIT 100',
            )
            .all(),
          sessions: db
            .prepare(
              'SELECT online.id,username,expires FROM identity.online JOIN identity.users ON account=users.id WHERE expires>? ORDER BY expires DESC',
            )
            .all(clock()),
        })
      if (req.method === 'GET' && route === 'accounts')
        return send(
          200,
          db
            .prepare('SELECT ' + publicFields + ' FROM identity.users ORDER BY username')
            .all()
            .map((r) => ({
              ...display(r),
              disabled: f.control(String(r.id)).disabled,
              projects: db
                .prepare('SELECT project FROM identity.sharing WHERE account=?')
                .all(r.id)
                .map((x) => x.project),
            })),
        )
    }
    if (
      req.method !== 'POST' ||
      req.headers.origin !== origin ||
      req.headers['content-type'] !== 'application/json'
    )
      return send(403)
    if (route === 'logout') {
      if (user) {
        db.prepare('DELETE FROM identity.online WHERE id=?').run(sessions.get(cookie(req))!.id)
        f.audit(user.id, 'Signed out')
      }
      sessions.delete(cookie(req))
      setCookie(res, '')
      return send(200)
    }
    if (['setup', 'login', 'factor'].includes(route) && !probed(req)) return send(412)
    if (route === 'setup' && !empty()) return send(409)
    let bytes = 0
    const chunks: Buffer[] = []
    for await (const part of req) {
      bytes += part.length
      if (bytes > 65536) return send(413)
      chunks.push(part)
    }
    let body: unknown
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    } catch {
      return send(400)
    }
    if (route === 'factor') {
      for (const [k, v] of sessions) if (v.until <= clock() || v.expires <= clock()) sessions.delete(k)
      if (sessions.size >= 128) return send(429)
      const result = atomic(() => {
        const ok = f.finish(body)
        if (!ok) return
        const account = display(
          db.prepare('SELECT ' + publicFields + ' FROM identity.users WHERE id=?').get(ok.id)!,
        )
        const token = randomBytes(32).toString('hex')
        const s = {
          user: account,
          gen: f.control(ok.id).gen,
          id: randomUUID(),
          until: clock() + idle,
          expires: clock() + lifetime,
        }
        db.prepare('DELETE FROM identity.online WHERE expires<=? OR id=?').run(
          clock(),
          sessions.get(cookie(req))?.id || '',
        )
        db.prepare('INSERT INTO identity.online VALUES(?,?,?)').run(s.id, ok.id, s.until)
        f.audit(ok.id, 'Signed in')
        return { account, token, s, kit: ok.kit }
      })
      if (!result) return send(401)
      sessions.delete(cookie(req))
      sessions.set(result.token, result.s)
      setCookie(res, result.token)
      return send(200, { user: result.account, kit: result.kit, setup: false })
    }
    if (['access', 'accounts', 'revoke'].includes(route)) {
      if (current(req)?.role !== 'Admin' || !user) return send(403)
      if (sessions.get(cookie(req))!.expires - lifetime < clock() - 15 * 60000) return send(428)
      if (route === 'revoke') {
        const input = z.strictObject({ id: z.uuid() }).safeParse(body)
        if (!input.success) return send(400)
        db.prepare('DELETE FROM identity.online WHERE id=?').run(input.data.id)
        f.audit(user.id, 'Session revoked')
        return send(200)
      }
      if (route === 'access') {
        const input = add
          .omit({ username: true, password: true })
          .extend({ id: z.uuid(), disabled: z.boolean(), projects: z.array(z.uuid()).max(1200) })
          .safeParse(body)
        if (!input.success) return send(400)
        const v = input.data
        const success = atomic(() => {
          const before = db
            .prepare('SELECT ' + publicFields + " FROM identity.users WHERE id=? AND role!='Admin'")
            .get(v.id)
          if (
            !before ||
            v.projects.some((id) => !db.prepare('SELECT 1 FROM projects WHERE id=?').get(id))
          )
            return false
          const old = {
            ...display(before),
            disabled: f.control(v.id).disabled,
            projects: db
              .prepare('SELECT project FROM identity.sharing WHERE account=?')
              .all(v.id)
              .map((r) => r.project),
          }
          db.prepare('UPDATE identity.users SET role=?,canCreate=?,canEdit=? WHERE id=?').run(
            v.role,
            +v.create,
            +v.edit,
            v.id,
          )
          db.prepare('DELETE FROM identity.sharing WHERE account=?').run(v.id)
          for (const id of new Set(v.projects))
            db.prepare('INSERT INTO identity.sharing VALUES(?,?)').run(id, v.id)
          f.revoke(v.id, v.disabled)
          f.audit(user.id, 'Access changed', v.id, JSON.stringify({ before: old, after: v }))
          return true
        })
        return send(success ? 200 : 400)
      }
    }
    const recovery = z.strictObject({
      ...fields,
      rescue: z.string().length(64),
      proof: z.string().max(128),
    })
    const result = (
      route === 'recover' ? recovery : route === 'accounts' ? add : route === 'setup' ? setup : login
    ).safeParse(body)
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
      f.audit('', 'Sign-in rejected')
      return send(status)
    }
    if ('code' in data && (!setupCode || String(data.code).trim().toLowerCase() !== setupCode))
      return reject(403)
    pending++
    try {
      let row = db.prepare('SELECT * FROM identity.users WHERE username=?').get(data.username)
      const state = row && f.control(String(row.id))
      if (route === 'recover' && 'rescue' in data && 'proof' in data) {
        if (!row || !state || state.disabled) return reject(401)
        const id = String(row.id)
        const currentPassword = timingSafeEqual(
          await derive(String(data.proof), Buffer.from(row.salt as Uint8Array)),
          Buffer.from(row.verifier as Uint8Array),
        )
        const salt = randomBytes(16)
        const hash = await derive(data.password, salt)
        const ok = atomic(() => {
          const latest = f.control(id)
          if (
            latest.gen !== state.gen ||
            latest.disabled ||
            !f.recover(id, String(data.rescue), String(data.proof), currentPassword)
          )
            return false
          db.prepare('UPDATE identity.users SET verifier=?,salt=? WHERE id=?').run(hash, salt, id)
          db.prepare('DELETE FROM identity.factors WHERE id=?').run(id)
          db.prepare('DELETE FROM identity.spares WHERE id=?').run(id)
          f.revoke(id)
          f.audit(id, 'Recovery completed. Re-enrollment required')
          return true
        })
        return ok ? send(200) : reject(401)
      }
      const salt = row ? Buffer.from(row.salt as Uint8Array) : randomBytes(16)
      const verifier = await derive(data.password, salt)
      if (route === 'login') {
        if (
          !row ||
          state?.disabled ||
          !timingSafeEqual(verifier, Buffer.from(row.verifier as Uint8Array))
        )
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
        f.audit(user?.id || id, 'Account created', id)
        if (!creatingAdmin) return send(201, display(row))
      }
      const id = String(row.id)
      if (factorless) {
        // Authenticator temporarily disabled by configuration: issue a direct session.
        const account = display(
          db.prepare('SELECT ' + publicFields + ' FROM identity.users WHERE id=?').get(id)!,
        )
        const token = randomBytes(32).toString('hex')
        const s = {
          user: account,
          gen: f.control(id).gen,
          id: randomUUID(),
          until: clock() + idle,
          expires: clock() + lifetime,
        }
        db.prepare('DELETE FROM identity.online WHERE expires<=? OR id=?').run(
          clock(),
          sessions.get(cookie(req))?.id || '',
        )
        db.prepare('INSERT INTO identity.online VALUES(?,?,?)').run(s.id, id, s.until)
        f.audit(id, 'Signed in')
        sessions.delete(cookie(req))
        sessions.set(token, s)
        setCookie(res, token)
        failures.delete(key)
        return send(200, { user: account, setup: false })
      }
      const saved = f.get(id)
      const secondary = saved ? Buffer.from(saved.salt as Uint8Array) : randomBytes(16)
      const wrap = await derive(data.password, secondary)
      if (f.control(id).gen !== (state?.gen ?? 0)) return reject(401)
      const challenge = f.challenge(id, state?.gen ?? 0, wrap, secondary, String(row.username))
      if (!challenge) return send(429)
      failures.delete(key)
      return send(202, challenge)
    } finally {
      pending--
    }
  }
  function sessionId(req: IncomingMessage) {
    return sessions.get(cookie(req))?.id
  }
  function close() {
    const drop = db.prepare('DELETE FROM identity.online WHERE id=?')
    for (const s of sessions.values()) drop.run(s.id)
    sessions.clear()
  }
  return { setupCode, current, handle, visible, audit: f.audit, atomic, sessionId, close }
}
