import type { DatabaseSync } from 'node:sqlite'
import type { AcceptanceKind, AcceptanceStatus } from '../shared/acceptance.ts'

export { acceptanceIntentDigest } from '../shared/acceptance.ts'

type AcceptanceRow = {
  project: string
  acceptance_id: string
  kind: AcceptanceKind
  intent_digest: string
  state: string
  revision: number | null
  updated: string | null
  error_code: string | null
  error_message: string | null
  recovery: string | null
}

type BeginInput = {
  projectId: string
  acceptanceId: string
  kind: AcceptanceKind
  intentDigest: string
}

export class AcceptanceConflictError extends Error {
  readonly code = 'acceptance-conflict'

  constructor() {
    super('Acceptance ID conflicts with its original kind or complete intent digest.')
    this.name = 'AcceptanceConflictError'
  }
}

function cleanCode(code: string): string {
  return code
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'acceptance-rejected'
}

function cleanMessage(message: string): string {
  return message
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 500) || 'Acceptance failed before commit.'
}

function blocked(): AcceptanceStatus {
  return { state: 'pending', recovery: 'integrity-blocked' }
}

function status(row: AcceptanceRow | undefined): AcceptanceStatus {
  if (!row) return { state: 'absent' }
  if (row.state === 'pending') {
    if (row.recovery === 'integrity-blocked') return blocked()
    if (row.recovery === null || row.recovery === 'awaiting-executor') {
      return { state: 'pending', recovery: 'awaiting-executor' }
    }
    return blocked()
  }
  if (row.state === 'rejected') {
    return {
      state: 'rejected',
      code: cleanCode(row.error_code ?? 'acceptance-rejected'),
      message: cleanMessage(row.error_message ?? 'Acceptance failed before commit.'),
    }
  }
  if (row.state === 'retryable') return { state: 'retryable', code: 'acceptance-interrupted' }
  if (row.state === 'committed' && Number.isSafeInteger(row.revision) && Number(row.revision) > 0 && row.updated) {
    return { state: 'committed', revision: Number(row.revision), updated: row.updated }
  }
  return blocked()
}

export class AcceptanceLedger {
  private readonly db: DatabaseSync

  constructor(db: DatabaseSync) {
    this.db = db
    this.db.exec(`CREATE TABLE IF NOT EXISTS identity.acceptances(
      project TEXT NOT NULL,
      acceptance_id TEXT NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('equipment','placementEquipment')),
      intent_digest TEXT NOT NULL,
      state TEXT NOT NULL CHECK(state IN ('pending','rejected','retryable','committed')),
      revision INTEGER,
      updated TEXT,
      error_code TEXT,
      error_message TEXT,
      recovery TEXT CHECK(recovery IS NULL OR recovery IN ('awaiting-executor','integrity-blocked')),
      PRIMARY KEY(project,acceptance_id)
    )`)
  }

  private row(projectId: string, acceptanceId: string): AcceptanceRow | undefined {
    return this.db.prepare(
      'SELECT * FROM identity.acceptances WHERE project=? AND acceptance_id=?',
    ).get(projectId, acceptanceId) as AcceptanceRow | undefined
  }

  get(projectId: string, acceptanceId: string): AcceptanceStatus {
    return status(this.row(projectId, acceptanceId))
  }

  begin(input: BeginInput): { action: 'execute' } | { action: 'return'; status: AcceptanceStatus } {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const existing = this.row(input.projectId, input.acceptanceId)
      if (existing && (existing.kind !== input.kind || existing.intent_digest !== input.intentDigest)) {
        throw new AcceptanceConflictError()
      }
      const diagnosis = this.db.prepare(
        `SELECT * FROM identity.acceptances
         WHERE project=? AND state='pending' AND recovery='integrity-blocked'
         ORDER BY acceptance_id LIMIT 1`,
      ).get(input.projectId) as AcceptanceRow | undefined
      if (diagnosis) {
        this.db.exec('COMMIT')
        return { action: 'return', status: blocked() }
      }
      if (!existing) {
        this.db.prepare(
          `INSERT INTO identity.acceptances(
            project,acceptance_id,kind,intent_digest,state,recovery
          ) VALUES(?,?,?,?,'pending','awaiting-executor')`,
        ).run(input.projectId, input.acceptanceId, input.kind, input.intentDigest)
        this.db.exec('COMMIT')
        return { action: 'execute' }
      }
      const current = status(existing)
      if (current.state === 'rejected' || current.state === 'retryable') {
        const changed = this.db.prepare(
          `UPDATE identity.acceptances
           SET state='pending',recovery='awaiting-executor',revision=NULL,updated=NULL
           WHERE project=? AND acceptance_id=? AND state IN ('rejected','retryable')`,
        ).run(input.projectId, input.acceptanceId)
        if (changed.changes !== 1) throw Error('Acceptance state changed before retry serialization.')
        this.db.exec('COMMIT')
        return { action: 'execute' }
      }
      this.db.exec('COMMIT')
      return { action: 'return', status: current }
    } catch (error) {
      if (this.db.isTransaction) this.db.exec('ROLLBACK')
      throw error
    }
  }

  commit(input: { projectId: string; acceptanceId: string; revision: number; updated: string }): void {
    if (!this.db.isTransaction) {
      throw Error('Acceptance commit must run inside the existing project revision transaction.')
    }
    if (!Number.isSafeInteger(input.revision) || input.revision <= 0) {
      throw Error('Acceptance commit requires a positive project revision.')
    }
    const changed = this.db.prepare(
      `UPDATE identity.acceptances
       SET state='committed',revision=?,updated=?,recovery=NULL,error_code=NULL,error_message=NULL
       WHERE project=? AND acceptance_id=? AND state='pending' AND recovery='awaiting-executor'`,
    ).run(input.revision, input.updated, input.projectId, input.acceptanceId)
    if (changed.changes !== 1) {
      throw Error('Only a live pending acceptance can be committed.')
    }
  }

  reject(input: { projectId: string; acceptanceId: string; code: string; message: string }): void {
    this.db.prepare(
      `UPDATE identity.acceptances
       SET state='rejected',error_code=?,error_message=?,recovery=NULL,revision=NULL,updated=NULL
       WHERE project=? AND acceptance_id=? AND state='pending' AND recovery='awaiting-executor'`,
    ).run(
      cleanCode(input.code),
      cleanMessage(input.message),
      input.projectId,
      input.acceptanceId,
    )
  }

  recoverInterrupted(): void {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const rows = this.db.prepare(
        "SELECT * FROM identity.acceptances WHERE state='pending' ORDER BY project,acceptance_id",
      ).all() as AcceptanceRow[]
      for (const row of rows) this.recover(row)
      this.db.exec('COMMIT')
    } catch (error) {
      if (this.db.isTransaction) this.db.exec('ROLLBACK')
      throw error
    }
  }

  private recover(row: AcceptanceRow): void {
    if (row.recovery === 'integrity-blocked') return
    let ambiguous = false
    const revisions = new Set<number>()
    const activities = this.db.prepare(
      'SELECT seq,detail FROM identity.activity WHERE subject=? ORDER BY seq',
    ).all(row.project) as { seq: number; detail: string }[]
    for (const activity of activities) {
      if (!String(activity.detail).includes(row.acceptance_id)) continue
      let detail: Record<string, unknown>
      try {
        const parsed: unknown = JSON.parse(String(activity.detail))
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          ambiguous = true
          continue
        }
        detail = parsed as Record<string, unknown>
      } catch {
        ambiguous = true
        continue
      }
      if (detail.acceptanceId !== row.acceptance_id) continue
      if (detail.intentDigest !== undefined && detail.intentDigest !== row.intent_digest) {
        ambiguous = true
        continue
      }
      if (detail.after === undefined) continue
      if (!Number.isSafeInteger(detail.after) || Number(detail.after) <= 0 || detail.intentDigest !== row.intent_digest) {
        ambiguous = true
        continue
      }
      revisions.add(Number(detail.after))
    }

    if (revisions.size === 1 && !ambiguous) {
      const revision = Number([...revisions][0])
      const project = this.db.prepare(
        'SELECT revision,updated FROM projects WHERE id=? AND revision=?',
      ).get(row.project, revision) as { revision: number; updated: string } | undefined
      if (project && (row.revision === null || row.revision === revision)) {
        this.db.prepare(
          `UPDATE identity.acceptances
           SET state='committed',revision=?,updated=?,recovery=NULL,error_code=NULL,error_message=NULL
           WHERE project=? AND acceptance_id=? AND state='pending'`,
        ).run(revision, project.updated, row.project, row.acceptance_id)
        return
      }
      ambiguous = true
    } else if (revisions.size > 1) {
      ambiguous = true
    }

    if (ambiguous || row.revision !== null) {
      this.db.prepare(
        `UPDATE identity.acceptances SET recovery='integrity-blocked'
         WHERE project=? AND acceptance_id=? AND state='pending'`,
      ).run(row.project, row.acceptance_id)
      return
    }
    this.db.prepare(
      `UPDATE identity.acceptances
       SET state='retryable',recovery=NULL,error_code='acceptance-interrupted',error_message=NULL
       WHERE project=? AND acceptance_id=? AND state='pending'`,
    ).run(row.project, row.acceptance_id)
  }
}
