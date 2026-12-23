import type { DatabaseSync } from 'node:sqlite'
import type { AcceptanceKind, AcceptanceStatus } from '../shared/acceptance.ts'

export { acceptanceIntentDigest } from '../shared/acceptance.ts'

type AcceptanceTable = 'acceptances' | 'generation_acceptances'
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
  table: AcceptanceTable
}
type BeginInput = { projectId: string; acceptanceId: string; kind: AcceptanceKind; intentDigest: string }

export class AcceptanceConflictError extends Error {
  readonly code = 'acceptance-conflict'
  constructor() {
    super('Acceptance ID conflicts with its original kind or complete intent digest.')
    this.name = 'AcceptanceConflictError'
  }
}

function cleanCode(code: string): string {
  return code.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'acceptance-rejected'
}
const rejectionMessages: Record<string, string> = {
  unauthenticated: 'Authentication is required.', forbidden: 'This account or request is not authorized for acceptance.',
  'not-found': 'The requested acceptance evidence was not found.', method: 'The acceptance resource does not support this method.',
  'revision-conflict': 'The project revision changed. Review and explicitly restage the acceptance.',
  'digest-conflict': 'The supplied acceptance content or identity does not match its recorded digest.',
  'validation-failed': 'The acceptance request or evidence is invalid.', 'source-too-large': 'The acceptance source exceeds its permitted size.',
  'content-type': 'Acceptance mutations require Content-Type: application/json.', 'lease-required': 'The required editing lease is not held.',
  'rate-limited': 'The account has reached its accepted-mutation rate limit.', 'source-unavailable': 'The required verified source evidence is unavailable.',
  'storage-unavailable': 'Local storage is unavailable. Preserve a project copy and check the database.',
  'acceptance-rejected': 'Acceptance failed before any project change.',
}
function rejection(code: string): { code: string; message: string } {
  const normalized = cleanCode(code)
  const known = Object.hasOwn(rejectionMessages, normalized) ? normalized : 'acceptance-rejected'
  return { code: known, message: rejectionMessages[known] }
}
function blocked(): AcceptanceStatus { return { state: 'pending', recovery: 'integrity-blocked' } }
function status(row: AcceptanceRow | undefined): AcceptanceStatus {
  if (!row) return { state: 'absent' }
  if (row.state === 'pending') {
    if (row.recovery === 'integrity-blocked') return blocked()
    if (row.recovery === null || row.recovery === 'awaiting-executor') return { state: 'pending', recovery: 'awaiting-executor' }
    return blocked()
  }
  if (row.state === 'rejected') return { state: 'rejected', ...rejection(row.error_code ?? 'acceptance-rejected') }
  if (row.state === 'retryable') return { state: 'retryable', code: 'acceptance-interrupted' }
  if (row.state === 'committed' && Number.isSafeInteger(row.revision) && Number(row.revision) > 0 && row.updated) {
    return { state: 'committed', revision: Number(row.revision), updated: row.updated }
  }
  return blocked()
}
const tableFor = (kind: AcceptanceKind): AcceptanceTable => kind === 'generation' ? 'generation_acceptances' : 'acceptances'

export class AcceptanceLedger {
  private readonly db: DatabaseSync
  constructor(db: DatabaseSync) {
    this.db = db
    // Do not alter the historical table or its CHECK. Generation has an additive,
    // independently constrained table coordinated through this one ledger.
    this.db.exec(`CREATE TABLE IF NOT EXISTS identity.acceptances(
      project TEXT NOT NULL, acceptance_id TEXT NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('equipment','placementEquipment')), intent_digest TEXT NOT NULL,
      state TEXT NOT NULL CHECK(state IN ('pending','rejected','retryable','committed')),
      revision INTEGER, updated TEXT, error_code TEXT, error_message TEXT,
      recovery TEXT CHECK(recovery IS NULL OR recovery IN ('awaiting-executor','integrity-blocked')),
      PRIMARY KEY(project,acceptance_id)
    )`)
    this.db.exec(`CREATE TABLE IF NOT EXISTS identity.generation_acceptances(
      project TEXT NOT NULL, acceptance_id TEXT NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('generation')), intent_digest TEXT NOT NULL,
      state TEXT NOT NULL CHECK(state IN ('pending','rejected','retryable','committed')),
      revision INTEGER, updated TEXT, error_code TEXT, error_message TEXT,
      recovery TEXT CHECK(recovery IS NULL OR recovery IN ('awaiting-executor','integrity-blocked')),
      PRIMARY KEY(project,acceptance_id)
    )`)
  }
  private rows(projectId: string, acceptanceId: string): AcceptanceRow[] {
    return this.db.prepare(`SELECT *,'acceptances' AS "table" FROM identity.acceptances WHERE project=? AND acceptance_id=?
      UNION ALL SELECT *,'generation_acceptances' AS "table" FROM identity.generation_acceptances WHERE project=? AND acceptance_id=?`)
      .all(projectId, acceptanceId, projectId, acceptanceId) as AcceptanceRow[]
  }
  get(projectId: string, acceptanceId: string): AcceptanceStatus {
    const rows = this.rows(projectId, acceptanceId)
    return rows.length > 1 ? blocked() : status(rows[0])
  }
  begin(input: BeginInput): { action: 'execute' } | { action: 'return'; status: AcceptanceStatus } {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const existingRows = this.rows(input.projectId, input.acceptanceId)
      if (existingRows.length > 1 || existingRows.some(row => row.kind !== input.kind || row.intent_digest !== input.intentDigest)) {
        throw new AcceptanceConflictError()
      }
      const existing = existingRows[0]
      const current = status(existing)
      if (current.state === 'pending' || current.state === 'committed') {
        this.db.exec('COMMIT')
        return { action: 'return', status: current }
      }
      const diagnosis = this.db.prepare(`SELECT acceptance_id FROM (
        SELECT acceptance_id,state,recovery FROM identity.acceptances WHERE project=?
        UNION ALL SELECT acceptance_id,state,recovery FROM identity.generation_acceptances WHERE project=?)
        WHERE state='pending' AND recovery='integrity-blocked' ORDER BY acceptance_id LIMIT 1`)
        .get(input.projectId, input.projectId)
      if (diagnosis) {
        this.db.exec('COMMIT')
        return { action: 'return', status: blocked() }
      }
      const table = tableFor(input.kind)
      if (!existing) {
        this.db.prepare(`INSERT INTO identity.${table}(project,acceptance_id,kind,intent_digest,state,recovery)
          VALUES(?,?,?,?,'pending','awaiting-executor')`).run(input.projectId, input.acceptanceId, input.kind, input.intentDigest)
        this.db.exec('COMMIT')
        return { action: 'execute' }
      }
      if (current.state === 'rejected' || current.state === 'retryable') {
        const changed = this.db.prepare(`UPDATE identity.${table} SET state='pending',recovery='awaiting-executor',revision=NULL,updated=NULL
          WHERE project=? AND acceptance_id=? AND state IN ('rejected','retryable')`).run(input.projectId, input.acceptanceId)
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
    if (!this.db.isTransaction) throw Error('Acceptance commit must run inside the existing project revision transaction.')
    if (!Number.isSafeInteger(input.revision) || input.revision <= 0) throw Error('Acceptance commit requires a positive project revision.')
    const rows = this.rows(input.projectId, input.acceptanceId)
    if (rows.length !== 1) throw Error('Only one unambiguous live pending acceptance can be committed.')
    const changed = this.db.prepare(`UPDATE identity.${rows[0].table} SET state='committed',revision=?,updated=?,recovery=NULL,error_code=NULL,error_message=NULL
      WHERE project=? AND acceptance_id=? AND state='pending' AND recovery='awaiting-executor'`)
      .run(input.revision, input.updated, input.projectId, input.acceptanceId)
    if (changed.changes !== 1) throw Error('Only a live pending acceptance can be committed.')
  }
  reject(input: { projectId: string; acceptanceId: string; code: string; message: string }): void {
    if (this.db.isTransaction) throw Error('Acceptance rejection must run outside a project transaction; roll back the project transaction first.')
    const result = rejection(input.code)
    for (const row of this.rows(input.projectId, input.acceptanceId)) {
      this.db.prepare(`UPDATE identity.${row.table} SET state='rejected',error_code=?,error_message=?,recovery=NULL,revision=NULL,updated=NULL
        WHERE project=? AND acceptance_id=? AND state='pending' AND recovery='awaiting-executor'`)
        .run(result.code, result.message, input.projectId, input.acceptanceId)
    }
  }
  recoverInterrupted(): void {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const rows = this.db.prepare(`SELECT *,'acceptances' AS "table" FROM identity.acceptances WHERE state IN ('pending','committed')
        UNION ALL SELECT *,'generation_acceptances' AS "table" FROM identity.generation_acceptances WHERE state IN ('pending','committed')
        ORDER BY project,acceptance_id`).all() as AcceptanceRow[]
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
    let successes = 0
    const revisions = new Set<number>()
    const activities = this.db.prepare('SELECT seq,event,detail FROM identity.activity WHERE subject=? ORDER BY seq')
      .all(row.project) as { seq: number; event: string; detail: string }[]
    for (const activity of activities) {
      if (!String(activity.detail).includes(row.acceptance_id)) continue
      let detail: Record<string, unknown>
      try {
        const parsed: unknown = JSON.parse(String(activity.detail))
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) { ambiguous = true; continue }
        detail = parsed as Record<string, unknown>
      } catch { ambiguous = true; continue }
      if (detail.acceptanceId !== row.acceptance_id) continue
      if (detail.intentDigest !== row.intent_digest) { ambiguous = true; continue }
      if (activity.event === 'Acceptance started' && detail.before === undefined && detail.after === undefined) continue
      if (activity.event !== 'Revision saved') { ambiguous = true; continue }
      if (!Number.isSafeInteger(detail.before) || Number(detail.before) < 0 || !Number.isSafeInteger(detail.after) ||
          Number(detail.after) <= 0 || detail.after !== Number(detail.before) + 1) { ambiguous = true; continue }
      successes++
      revisions.add(Number(detail.after))
    }
    const revision = revisions.size === 1 ? Number([...revisions][0]) : null
    const project = revision === null ? undefined : this.db.prepare('SELECT revision,updated FROM projects WHERE id=? AND revision=?')
      .get(row.project, revision) as { revision: number; updated: string } | undefined
    const fieldsMatch = (row.revision === null || row.revision === revision) && (row.updated === null || row.updated === project?.updated)
    const committedMatches = row.state !== 'committed' || (row.revision === revision && row.updated === project?.updated)
    if (!ambiguous && successes === 1 && revision !== null && project && fieldsMatch && committedMatches) {
      if (row.state === 'pending') {
        this.db.prepare(`UPDATE identity.${row.table} SET state='committed',revision=?,updated=?,recovery=NULL,error_code=NULL,error_message=NULL
          WHERE project=? AND acceptance_id=? AND state='pending'`).run(revision, project.updated, row.project, row.acceptance_id)
      }
      return
    }
    if (ambiguous || successes > 0 || row.state === 'committed' || row.revision !== null || row.updated !== null) {
      this.db.prepare(`UPDATE identity.${row.table} SET state='pending',recovery='integrity-blocked'
        WHERE project=? AND acceptance_id=? AND state IN ('pending','committed')`).run(row.project, row.acceptance_id)
      return
    }
    this.db.prepare(`UPDATE identity.${row.table} SET state='retryable',recovery=NULL,error_code='acceptance-interrupted',error_message=NULL
      WHERE project=? AND acceptance_id=? AND state='pending'`).run(row.project, row.acceptance_id)
  }
}
