import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export type CatalogErrorCode =
  | 'validation-failed'
  | 'source-unavailable'
  | 'storage-unavailable'
  | 'revision-conflict'
  | 'digest-conflict'
  | 'not-found'

export class CatalogError extends Error {
  readonly code: CatalogErrorCode

  constructor(code: CatalogErrorCode, message: string) {
    super(message)
    this.name = 'CatalogError'
    this.code = code
  }
}

export type AttachmentState = 'staging' | 'ready' | 'unavailable'

export interface Attachment {
  id: string
  sourceId: string
  state: AttachmentState
  fileName: string
  sha256: string
  byteCount: number
  mediaType: string
  createdAt: string
}

export interface StageAttachmentInput {
  sourceId: string
  bytes: Uint8Array
  mediaType?: string
}

const maximumAttachmentBytes = 16 * 1024 * 1024
const pdfSignature = Buffer.from('%PDF-')
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const requiredTables = ['packages', 'drafts', 'attachments', 'attestations', 'audit']

function storageFailure(error: unknown): CatalogError {
  return error instanceof CatalogError
    ? error
    : new CatalogError('storage-unavailable', 'Catalog storage or integrity check failed')
}

function checkIntegrity(db: DatabaseSync) {
  const rows = db.prepare('PRAGMA integrity_check').all() as unknown as Array<{ integrity_check: string }>
  if (rows.length !== 1 || rows[0]?.integrity_check !== 'ok') {
    throw new CatalogError('storage-unavailable', 'Catalog integrity check failed')
  }
}

function checkVersionOne(db: DatabaseSync) {
  checkIntegrity(db)
  const version = db.prepare('PRAGMA user_version').get()?.user_version
  if (version !== 1) throw new CatalogError('storage-unavailable', 'Unsupported catalog user version')
  const tables = new Set(
    db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((row) => String(row.name)),
  )
  if (requiredTables.some((table) => !tables.has(table))) {
    throw new CatalogError('storage-unavailable', 'Catalog schema is incomplete')
  }
}

function initialize(db: DatabaseSync) {
  db.exec('BEGIN IMMEDIATE')
  try {
    db.exec(`CREATE TABLE packages(
      kind TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL,
      content TEXT NOT NULL, digest TEXT NOT NULL UNIQUE,
      createdAt TEXT NOT NULL, createdBy TEXT NOT NULL, rollbackOf INTEGER,
      PRIMARY KEY(kind,id,revision)
    );
    CREATE TABLE drafts(
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, packageId TEXT NOT NULL,
      baseRevision INTEGER NOT NULL, revision INTEGER NOT NULL,
      content TEXT NOT NULL, updatedAt TEXT NOT NULL, updatedBy TEXT NOT NULL, reason TEXT NOT NULL
    );
    CREATE TABLE attachments(
      id TEXT PRIMARY KEY, sourceId TEXT NOT NULL, state TEXT NOT NULL,
      fileName TEXT NOT NULL, sha256 TEXT NOT NULL, byteCount INTEGER NOT NULL,
      mediaType TEXT NOT NULL, createdAt TEXT NOT NULL
    );
    CREATE TABLE attestations(
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, packageId TEXT NOT NULL,
      revision INTEGER NOT NULL, digest TEXT NOT NULL, reviewer TEXT NOT NULL,
      gate TEXT NOT NULL CHECK(gate IN ('G3','G4')), subjectDigest TEXT NOT NULL,
      decision TEXT NOT NULL,
      scope TEXT NOT NULL, at TEXT NOT NULL, note TEXT NOT NULL
    );
    CREATE TABLE audit(
      seq INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT NOT NULL,
      action TEXT NOT NULL, subject TEXT NOT NULL, reason TEXT NOT NULL,
      outcome TEXT NOT NULL, detail TEXT NOT NULL
    );
    PRAGMA user_version=1;`)
    db.exec('COMMIT')
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  }
}

export class CatalogStore {
  readonly db: DatabaseSync
  readonly path: string
  private readonly sourcesPath: string | null

  constructor(path: string, db: DatabaseSync) {
    this.path = path
    this.db = db
    this.sourcesPath = path === ':memory:' ? null : path + '.sources'
  }

  integrity(): 'ok' {
    try {
      checkVersionOne(this.db)
      return 'ok'
    } catch (error) {
      throw storageFailure(error)
    }
  }

  close() {
    this.db.close()
  }

  private get(id: string): Attachment {
    const row = this.db.prepare('SELECT * FROM attachments WHERE id=?').get(id) as unknown as Attachment | undefined
    if (!row) throw new CatalogError('not-found', 'Attachment not found')
    return row
  }

  private pathFor(attachment: Attachment): string {
    if (!this.sourcesPath) throw new CatalogError('source-unavailable', 'In-memory catalogs have no file attachments')
    if (!uuidPattern.test(attachment.id) || attachment.fileName !== attachment.id + '.pdf') {
      throw new CatalogError('validation-failed', 'Attachment identity or filename is invalid')
    }
    return join(this.sourcesPath, attachment.fileName)
  }

  attachmentPath(id: string): string {
    return this.pathFor(this.get(id))
  }

  listAttachments(): Attachment[] {
    return this.db.prepare('SELECT * FROM attachments ORDER BY createdAt,id').all() as unknown as Attachment[]
  }

  recoverAttachments() {
    if (!this.sourcesPath) return
    try {
      const rows = this.db.prepare("SELECT * FROM attachments WHERE state IN ('staging','unavailable')").all() as unknown as Attachment[]
      for (const row of rows) {
        let ready = false
        try {
          const path = this.pathFor(row)
          if (statSync(path).size === row.byteCount) {
            const bytes = readFileSync(path)
            ready = bytes.length === row.byteCount && createHash('sha256').update(bytes).digest('hex') === row.sha256
          }
        } catch {
          ready = false
        }
        const state = ready ? 'ready' : 'unavailable'
        if (row.state !== state) {
          this.db.prepare("UPDATE attachments SET state=? WHERE id=? AND state IN ('staging','unavailable')").run(state, row.id)
        }
      }
    } catch (error) {
      throw storageFailure(error)
    }
  }

  async stageAttachment(input: StageAttachmentInput): Promise<Attachment> {
    const sourceId = typeof input.sourceId === 'string' ? input.sourceId.trim() : ''
    const mediaType = input.mediaType ?? 'application/pdf'
    const bytes = input.bytes instanceof Uint8Array ? Buffer.from(input.bytes) : Buffer.alloc(0)
    if (!sourceId || sourceId.length > 160) {
      throw new CatalogError('validation-failed', 'A valid source ID is required')
    }
    if (mediaType !== 'application/pdf') {
      throw new CatalogError('validation-failed', 'PDF validation requires application/pdf')
    }
    if (bytes.length === 0 || bytes.length > maximumAttachmentBytes) {
      throw new CatalogError('validation-failed', 'PDF attachment size must be between 1 byte and 16 MiB')
    }
    if (bytes.length < pdfSignature.length || !bytes.subarray(0, pdfSignature.length).equals(pdfSignature)) {
      throw new CatalogError('validation-failed', 'Attachment does not have a PDF signature')
    }
    if (!this.sourcesPath) throw new CatalogError('source-unavailable', 'In-memory catalogs have no file attachments')

    const id = randomUUID()
    const fileName = id + '.pdf'
    const pending = join(this.sourcesPath, id + '.pending')
    const final = join(this.sourcesPath, fileName)
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    const createdAt = new Date().toISOString()
    try {
      mkdirSync(this.sourcesPath, { recursive: true, mode: 0o700 })
      writeFileSync(pending, bytes, { flag: 'wx', mode: 0o600 })
      this.db.prepare('INSERT INTO attachments(id,sourceId,state,fileName,sha256,byteCount,mediaType,createdAt) VALUES(?,?,?,?,?,?,?,?)')
        .run(id, sourceId, 'staging', fileName, sha256, bytes.length, mediaType, createdAt)
      renameSync(pending, final)
      this.db.exec('BEGIN IMMEDIATE')
      try {
        const result = this.db.prepare("UPDATE attachments SET state='ready' WHERE id=? AND state='staging'").run(id)
        if (result.changes !== 1) throw new CatalogError('revision-conflict', 'Attachment staging state changed')
        this.db.exec('COMMIT')
      } catch (error) {
        if (this.db.isTransaction) this.db.exec('ROLLBACK')
        throw error
      }
      return this.get(id)
    } catch (error) {
      throw storageFailure(error)
    }
  }
}

export function openCatalog(path: string): CatalogStore {
  let db: DatabaseSync | undefined
  try {
    db = new DatabaseSync(path)
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON;')
    checkIntegrity(db)
    const version = db.prepare('PRAGMA user_version').get()?.user_version
    if (version !== 0 && version !== 1) throw new CatalogError('storage-unavailable', 'Unsupported catalog user version')
    if (version === 0) initialize(db)
    checkVersionOne(db)
    if (path !== ':memory:') mkdirSync(path + '.sources', { recursive: true, mode: 0o700 })
    const store = new CatalogStore(path, db)
    store.recoverAttachments()
    return store
  } catch (error) {
    db?.close()
    throw storageFailure(error)
  }
}

export function checkCatalog(path: string): void {
  let db: DatabaseSync | undefined
  try {
    db = new DatabaseSync(path, { readOnly: true })
    db.exec('PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON;')
    checkVersionOne(db)
  } catch (error) {
    throw storageFailure(error)
  } finally {
    db?.close()
  }
}
