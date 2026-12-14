import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  rmdirSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync, backup } from 'node:sqlite'
import { z } from 'zod'
import { CatalogError, CatalogStore, checkCatalog, openCatalog } from './catalog.ts'

const databaseName = 'studio.catalog.sqlite'
const backupFormat = 'fire-alarm-design-studio.catalog-backup'
const digestSchema = z.string().regex(/^[a-f0-9]{64}$/)
const uuidSchema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
const attachmentBackupSchema = z.strictObject({
  id: uuidSchema,
  fileName: z.string().regex(/^[0-9a-f-]{36}\.pdf$/),
  sha256: digestSchema,
  byteCount: z.int().positive().max(16 * 1024 * 1024),
})
const manifestSchema = z.strictObject({
  format: z.literal(backupFormat),
  version: z.literal(1),
  database: z.strictObject({
    fileName: z.literal(databaseName),
    sha256: digestSchema,
    byteCount: z.int().positive(),
  }),
  attachments: z.array(attachmentBackupSchema),
}).superRefine((manifest, context) => {
  const ids = new Set<string>()
  for (const attachment of manifest.attachments) {
    if (ids.has(attachment.id) || attachment.fileName !== attachment.id + '.pdf') {
      context.addIssue({ code: 'custom', message: 'Attachment identities and filenames must be unique and exact' })
    }
    ids.add(attachment.id)
  }
})

export type CatalogBackup = z.infer<typeof manifestSchema>
type FileDigest = { sha256: string; byteCount: number }
type ManifestAttachment = CatalogBackup['attachments'][number]

function failure(error: unknown, message = 'Catalog recovery storage is unavailable'): CatalogError {
  return error instanceof CatalogError ? error : new CatalogError('storage-unavailable', message)
}

function digest(bytes: Uint8Array): FileDigest {
  return { sha256: createHash('sha256').update(bytes).digest('hex'), byteCount: bytes.length }
}

function fileDigest(path: string): FileDigest {
  return digest(readFileSync(path))
}

function assertDigest(path: string, expected: FileDigest, description: string) {
  let actual: FileDigest
  try {
    actual = fileDigest(path)
  } catch {
    throw new CatalogError('source-unavailable', description + ' is unavailable')
  }
  if (actual.sha256 !== expected.sha256 || actual.byteCount !== expected.byteCount) {
    throw new CatalogError('validation-failed', description + ' digest or byte count does not match')
  }
}

function readyAttachments(path: string): ManifestAttachment[] {
  let db: DatabaseSync | undefined
  try {
    db = new DatabaseSync(path, { readOnly: true })
    const rows = db.prepare("SELECT id,fileName,sha256,byteCount FROM attachments WHERE state='ready' ORDER BY id").all()
    return z.array(attachmentBackupSchema).parse(rows)
  } catch (error) {
    throw failure(error, 'Catalog attachment metadata is unavailable')
  } finally {
    db?.close()
  }
}

function assertAttachmentSet(path: string, attachments: ManifestAttachment[]) {
  const actual = readyAttachments(path)
  const expected = [...attachments].sort((left, right) => left.id.localeCompare(right.id))
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new CatalogError('validation-failed', 'Attachment manifest does not match the catalog database')
  }
}

function exclusiveDestination(path: string, description: string) {
  if (existsSync(path)) throw new CatalogError('validation-failed', description + ' destination exists')
  try {
    mkdirSync(path, { mode: 0o700 })
  } catch (error) {
    if (existsSync(path)) throw new CatalogError('validation-failed', description + ' destination exists')
    throw failure(error)
  }
}

function removeDatabase(path: string) {
  for (const suffix of ['', '-wal', '-shm', '-journal']) rmSync(path + suffix, { force: true })
}

function cleanBackupDestination(destination: string) {
  const database = join(destination, databaseName)
  removeDatabase(database)
  removeDatabase(database + '.pending')
  rmSync(join(destination, 'sources'), { recursive: true, force: true })
  rmSync(join(destination, 'manifest.json'), { force: true })
  rmSync(join(destination, 'manifest.json.pending'), { force: true })
  try { rmdirSync(destination) } catch {}
}

function cleanRestoreDestination(destination: string) {
  const database = join(destination, databaseName)
  removeDatabase(database)
  removeDatabase(database + '.pending')
  rmSync(database + '.sources', { recursive: true, force: true })
  rmSync(database + '.sources.pending', { recursive: true, force: true })
  try { rmdirSync(destination) } catch {}
}

export async function backupCatalog(store: CatalogStore, destination: string): Promise<CatalogBackup> {
  if (existsSync(destination)) throw new CatalogError('validation-failed', 'Backup destination exists')
  store.integrity()
  exclusiveDestination(destination, 'Backup')
  const database = join(destination, databaseName)
  const pendingDatabase = database + '.pending'
  const sources = join(destination, 'sources')
  try {
    await backup(store.db, pendingDatabase)
    checkCatalog(pendingDatabase)
    const attachments = readyAttachments(pendingDatabase)
    const databaseDigest = fileDigest(pendingDatabase)
    renameSync(pendingDatabase, database)
    mkdirSync(sources, { mode: 0o700 })
    for (const attachment of attachments) {
      const original = store.attachmentPath(attachment.id)
      assertDigest(original, attachment, 'Ready attachment')
      const final = join(sources, attachment.fileName)
      const pending = final + '.pending'
      copyFileSync(original, pending, 1)
      assertDigest(pending, attachment, 'Backed-up attachment')
      renameSync(pending, final)
    }
    const manifest: CatalogBackup = {
      format: backupFormat,
      version: 1,
      database: { fileName: databaseName, ...databaseDigest },
      attachments,
    }
    const pendingManifest = join(destination, 'manifest.json.pending')
    writeFileSync(pendingManifest, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
    renameSync(pendingManifest, join(destination, 'manifest.json'))
    return manifestSchema.parse(manifest)
  } catch (error) {
    cleanBackupDestination(destination)
    throw failure(error)
  }
}

function readManifest(source: string): CatalogBackup {
  try {
    const path = join(source, 'manifest.json')
    if (statSync(path).size > 2 * 1024 * 1024) throw new Error('Manifest too large')
    return manifestSchema.parse(JSON.parse(readFileSync(path, 'utf8')))
  } catch {
    throw new CatalogError('validation-failed', 'Catalog backup manifest is invalid')
  }
}

export async function restoreCatalog(source: string, destination: string): Promise<void> {
  if (existsSync(destination)) throw new CatalogError('validation-failed', 'Restore destination exists')
  const manifest = readManifest(source)
  const sourceDatabase = join(source, databaseName)
  assertDigest(sourceDatabase, manifest.database, 'Catalog database')
  checkCatalog(sourceDatabase)
  assertAttachmentSet(sourceDatabase, manifest.attachments)
  for (const attachment of manifest.attachments) {
    assertDigest(join(source, 'sources', attachment.fileName), attachment, 'Backup attachment')
  }

  exclusiveDestination(destination, 'Restore')
  const database = join(destination, databaseName)
  const pendingDatabase = database + '.pending'
  const sources = database + '.sources'
  const pendingSources = sources + '.pending'
  try {
    copyFileSync(sourceDatabase, pendingDatabase, 1)
    assertDigest(pendingDatabase, manifest.database, 'Restored catalog database')
    checkCatalog(pendingDatabase)
    assertAttachmentSet(pendingDatabase, manifest.attachments)
    mkdirSync(pendingSources, { mode: 0o700 })
    for (const attachment of manifest.attachments) {
      const pending = join(pendingSources, attachment.fileName + '.pending')
      copyFileSync(join(source, 'sources', attachment.fileName), pending, 1)
      assertDigest(pending, attachment, 'Restored attachment')
      renameSync(pending, join(pendingSources, attachment.fileName))
    }
    renameSync(pendingDatabase, database)
    renameSync(pendingSources, sources)

    const store = openCatalog(database)
    try {
      store.integrity()
      const restored = store.listAttachments().filter((attachment) => attachment.state === 'ready').map((attachment) => ({
        id: attachment.id,
        fileName: attachment.fileName,
        sha256: attachment.sha256,
        byteCount: attachment.byteCount,
      })).sort((left, right) => left.id.localeCompare(right.id))
      const expected = [...manifest.attachments].sort((left, right) => left.id.localeCompare(right.id))
      if (JSON.stringify(restored) !== JSON.stringify(expected)) {
        throw new CatalogError('validation-failed', 'Restored attachment rows do not match the manifest')
      }
      for (const attachment of expected) assertDigest(store.attachmentPath(attachment.id), attachment, 'Restored attachment')
    } finally {
      store.close()
    }
  } catch (error) {
    cleanRestoreDestination(destination)
    throw failure(error)
  }
}
