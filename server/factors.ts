import {
  createHmac,
  createHash,
  randomBytes,
  createCipheriv,
  createDecipheriv,
  timingSafeEqual,
} from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export const digest = (s: string) => createHash('sha256').update(s).digest('hex')
export function base32(bytes: Uint8Array) {
  if (bytes.length !== 20) throw Error('Authenticator secrets require 20 bytes')
  const bits = [...bytes].map((byte) => byte.toString(2).padStart(8, '0')).join('')
  return bits.match(/.{5}/g)!.map((part) => alphabet[Number.parseInt(part, 2)]).join('')
}
export function enrollmentUri(username: string, secret: string) {
  const issuer = 'Fire Alarm Design Studio'
  return (
    'otpauth://totp/' +
    encodeURIComponent(issuer + ':' + username) +
    '?secret=' +
    secret +
    '&issuer=' +
    encodeURIComponent(issuer) +
    '&algorithm=SHA1&digits=6&period=30'
  )
}
export function otp(secret: string, step: number) {
  const bytes = secret
    .split('')
    .map((c) => alphabet.indexOf(c).toString(2).padStart(5, '0'))
    .join('')
    .match(/.{8}/g)!
  const time = Buffer.alloc(8)
  time.writeBigUInt64BE(BigInt(step))
  const mac = createHmac('sha1', Buffer.from(bytes.map((b) => parseInt(b, 2))))
    .update(time)
    .digest()
  return String((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000).padStart(6, '0')
}
function seal(secret: string, key: Buffer) {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', key, iv)
  return Buffer.concat([iv, c.update(secret), c.final(), c.getAuthTag()])
}
function unseal(value: Uint8Array, key: Buffer) {
  const d = createDecipheriv('aes-256-gcm', key, value.slice(0, 12))
  d.setAuthTag(value.slice(-16))
  return Buffer.concat([d.update(value.slice(12, -16)), d.final()]).toString()
}
function valid(secret: string, code: string, now: number, last: number) {
  if (!/^\d{6}$/.test(code)) return
  const step = Math.floor(now / 30000)
  return [step, step - 1, step + 1].find(
    (t) => t >= 0 && t > last && timingSafeEqual(Buffer.from(code), Buffer.from(otp(secret, t))),
  )
}
export function factors(db: DatabaseSync, clock: () => number) {
  db.exec(`CREATE TABLE IF NOT EXISTS identity.factors(id TEXT PRIMARY KEY, salt BLOB, cipher BLOB, rescue BLOB, last INTEGER);
 CREATE TABLE IF NOT EXISTS identity.spares(id TEXT, digest TEXT, PRIMARY KEY(id,digest));
 CREATE TABLE IF NOT EXISTS identity.controls(id TEXT PRIMARY KEY, disabled INTEGER DEFAULT 0, generation INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS identity.activity(seq INTEGER PRIMARY KEY, at INTEGER, actor TEXT, event TEXT, subject TEXT, detail TEXT);
 CREATE TABLE IF NOT EXISTS identity.sharing(project TEXT, account TEXT, PRIMARY KEY(project,account));
 CREATE TABLE IF NOT EXISTS identity.online(id TEXT PRIMARY KEY, account TEXT, expires INTEGER);`)
  const pending = new Map<
    string,
    {
      id: string
      gen: number
      until: number
      key: Buffer
      salt: Buffer
      secret: string
      attempts: number
    }
  >()
  const get = (id: string) => db.prepare('SELECT * FROM identity.factors WHERE id=?').get(id)
  function control(id: string) {
    const row = db.prepare('SELECT * FROM identity.controls WHERE id=?').get(id)
    return { disabled: !!row?.disabled, gen: Number(row?.generation ?? 0) }
  }
  function revoke(id: string, disabled = false) {
    db.prepare(
      'INSERT INTO identity.controls VALUES(?,?,1) ON CONFLICT(id) DO UPDATE SET generation=generation+1,disabled=excluded.disabled',
    ).run(id, Number(disabled))
    db.prepare('DELETE FROM identity.online WHERE account=?').run(id)
  }
  function audit(actor: string, event: string, subject = '', detail = '') {
    db.prepare('INSERT INTO identity.activity(at,actor,event,subject,detail) VALUES(?,?,?,?,?)').run(
      clock(),
      actor,
      event,
      subject,
      detail,
    )
  }
  function challenge(id: string, gen: number, key: Buffer, salt: Buffer, username: string) {
    for (const [k, v] of pending) if (v.until <= clock()) pending.delete(k)
    if (pending.size >= 64) return
    const ticket = randomBytes(32).toString('hex')
    const secret = get(id) ? '' : base32(randomBytes(20))
    pending.set(ticket, { id, gen, key, salt, secret, until: clock() + 180000, attempts: 0 })
    return { ticket, secret, ...(secret ? { uri: enrollmentUri(username, secret) } : {}) }
  }
  function finish(body: unknown) {
    const result = z
      .strictObject({ ticket: z.string().length(64), factor: z.string().trim().max(64) })
      .safeParse(body)
    if (!result.success) return
    const { ticket, factor } = result.data
    const p = pending.get(ticket)
    if (!p) return
    const { id, key, gen, secret, salt } = p
    const state = control(id)
    if (p.until <= clock() || state.disabled || state.gen !== gen) {
      pending.delete(ticket)
      return
    }
    if (++p.attempts >= 5) pending.delete(ticket)
    const row = get(id)
    let kit
    if (!row && secret) {
      const step = valid(secret, factor, clock(), -1)
      if (step === undefined) {
        audit(id, 'Factor rejected')
        return
      }
      const rescue = randomBytes(32)
      const codes = Array.from({ length: 24 }, () => randomBytes(12).toString('hex'))
      db.prepare('INSERT INTO identity.factors VALUES(?,?,?,?,?)').run(
        id,
        salt,
        seal(secret, key),
        seal(secret, rescue),
        step,
      )
      const add = db.prepare('INSERT INTO identity.spares VALUES(?,?)')
      for (const code of codes) add.run(id, digest(code))
      kit = { codes, rescue: rescue.toString('hex') }
      audit(id, 'Authenticator enrolled')
    } else if (row && !secret) {
      const step = valid(unseal(row.cipher as Uint8Array, key), factor, clock(), Number(row.last))
      if (step !== undefined) db.prepare('UPDATE identity.factors SET last=? WHERE id=?').run(step, id)
      else if (
        db.prepare('DELETE FROM identity.spares WHERE id=? AND digest=?').run(id, digest(factor)).changes
      )
        audit(id, 'Backup code used')
      else {
        audit(id, 'Factor rejected')
        return
      }
    } else return
    pending.delete(ticket)
    return { id, kit }
  }
  function recover(id: string, rescue: string, code: string, hasPassword: boolean) {
    const row = get(id)
    if (!row || !/^([a-f0-9]{64})$/.test(rescue)) return false
    try {
      const secret = unseal(row.rescue as Uint8Array, Buffer.from(rescue, 'hex'))
      return hasPassword || valid(secret, code, clock(), Number(row.last)) !== undefined
    } catch {
      return false
    }
  }
  return { get, control, revoke, challenge, finish, recover, audit }
}
