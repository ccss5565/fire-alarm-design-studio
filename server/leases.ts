import { createHash } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'

const ttl = 90_000
const key = z.uuidv4()

// The editor ID identifies a single open document, not a person or a permission.
export function editorHash(value: unknown, account?: string) {
  return key.safeParse(value).success
    ? createHash('sha256')
        .update(account + ':' + String(value))
        .digest('hex')
    : null
}

export function editorLeases(db: DatabaseSync, path: string, clock: () => number) {
  // Keep temporary lock state out of project snapshots and schema 1. ATTACH
  // includes this file in BEGIN IMMEDIATE during the project write check.
  db.prepare('ATTACH DATABASE ? AS coordination').run(
    path === ':memory:' ? path : path + '.leases.sqlite',
  )
  db.exec('PRAGMA coordination.journal_mode=DELETE; PRAGMA coordination.synchronous=FULL')
  db.exec(`CREATE TABLE IF NOT EXISTS coordination.leases(
    project TEXT PRIMARY KEY, holder TEXT NOT NULL, acquired INTEGER NOT NULL, expires INTEGER NOT NULL
  )`)
  const claim = db.prepare(`INSERT INTO coordination.leases(project,holder,acquired,expires)
    SELECT ?,?,?,? WHERE (SELECT MAX(revision) FROM projects WHERE id=?)=?
    ON CONFLICT(project) DO UPDATE SET holder=excluded.holder,acquired=excluded.acquired,expires=excluded.expires
    WHERE expires<=excluded.acquired OR holder=excluded.holder OR holder=?`)
  const current = db.prepare('SELECT MAX(revision) AS rev FROM projects WHERE id=?')
  const owned = ' WHERE project=? AND holder=? AND expires>?'
  const renew = db.prepare('UPDATE coordination.leases SET expires=?' + owned)
  const release = db.prepare('DELETE FROM coordination.leases' + owned)
  const valid = db.prepare('SELECT 1 FROM coordination.leases' + owned)
  return {
    ttl,
    canWrite(id: string, holder: string | null) {
      return !!holder && !!valid.get(id, holder, clock())
    },
    update(
      method: string,
      id: string,
      holder: string,
      revision: number,
      previous: string | null = null,
    ) {
      const now = clock()
      if (method === 'DELETE') return release.run(id, holder, now).changes ? 200 : 423
      if (method === 'PUT') return renew.run(now + ttl, id, holder, now).changes ? 200 : 423
      if (method !== 'POST') return 405
      if (!Number.isSafeInteger(revision) || revision < 1) return 400
      if (claim.run(id, holder, now, now + ttl, id, revision, previous).changes) return 200
      const rev = current.get(id)?.rev
      if (rev == null) return 404
      return rev === revision ? 423 : 409
    },
  }
}
