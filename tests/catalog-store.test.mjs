import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { openCatalog, checkCatalog } from '../server/catalog.ts'

const pdf = (suffix = '1 0 obj\n<<>>\nendobj\n%%EOF') => new TextEncoder().encode('%PDF-1.7\n' + suffix)
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const state = (path, id) => {
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    return db.prepare('SELECT state FROM attachments WHERE id=?').get(id)?.state
  } finally {
    db.close()
  }
}

test('catalog schema is independent and existing project bytes stay unchanged', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-catalog-'))
  let store
  t.after(() => {
    try { store?.close() } catch {}
    rmSync(root, { recursive: true, force: true })
  })
  const projectPath = join(root, 'studio.sqlite')
  const project = new DatabaseSync(projectPath)
  project.exec('PRAGMA user_version=1; CREATE TABLE projects(id TEXT)')
  project.close()
  const before = readFileSync(projectPath)

  store = openCatalog(join(root, 'studio.catalog.sqlite'))
  const attachment = await store.stageAttachment({ sourceId: 'synthetic-source', bytes: pdf() })
  assert.equal(attachment.state, 'ready')
  assert.equal(store.integrity(), 'ok')
  assert.deepEqual(readFileSync(projectPath), before)

  const db = new DatabaseSync(projectPath, { readOnly: true })
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 1)
  assert.deepEqual(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((row) => row.name), ['projects'])
  db.close()
  store.close()
  store = undefined
  assert.equal(checkCatalog(join(root, 'studio.catalog.sqlite')), undefined)
})

test('startup recovers exact final bytes and leaves missing or truncated attachments unavailable', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-catalog-staging-'))
  const path = join(root, 'studio.catalog.sqlite')
  let store = openCatalog(path)
  const readyId = randomUUID()
  const missingId = randomUUID()
  const truncatedId = randomUUID()
  const bytes = pdf('%%EOF')
  const createdAt = new Date().toISOString()
  store.close()

  const db = new DatabaseSync(path)
  const insert = db.prepare('INSERT INTO attachments(id,sourceId,state,fileName,sha256,byteCount,mediaType,createdAt) VALUES(?,?,?,?,?,?,?,?)')
  for (const id of [readyId, missingId, truncatedId]) {
    insert.run(id, 'synthetic-source', 'staging', `${id}.pdf`, digest(bytes), bytes.length, 'application/pdf', createdAt)
  }
  db.close()
  store = openCatalog(path)
  t.after(() => {
    try { store?.close() } catch {}
    rmSync(root, { recursive: true, force: true })
  })
  writeFileSync(store.attachmentPath(readyId), bytes, { flag: 'wx' })
  writeFileSync(store.attachmentPath(truncatedId), bytes.slice(0, 4), { flag: 'wx' })
  store.close()
  store = openCatalog(path)
  store.recoverAttachments()
  assert.equal(state(path, readyId), 'ready')
  assert.notEqual(state(path, missingId), 'ready')
  assert.notEqual(state(path, truncatedId), 'ready')
  const check = new DatabaseSync(path, { readOnly: true })
  assert.equal(check.prepare('SELECT count(*) AS count FROM packages').get().count, 0)
  check.close()
})

test('attachment validation rejects non-PDF, oversized, and unknown inputs', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-catalog-validation-'))
  const store = openCatalog(join(root, 'studio.catalog.sqlite'))
  t.after(() => {
    store.close()
    rmSync(root, { recursive: true, force: true })
  })
  await assert.rejects(store.stageAttachment({ sourceId: 'synthetic', bytes: pdf(), mediaType: 'text/plain' }), /PDF|validation/)
  await assert.rejects(store.stageAttachment({ sourceId: 'synthetic', bytes: new Uint8Array([1, 2, 3]) }), /PDF|signature|validation/)
  await assert.rejects(store.stageAttachment({ sourceId: 'synthetic', bytes: new Uint8Array(16 * 1024 * 1024 + 1) }), /16|size|validation/)
  await assert.rejects(store.stageAttachment({ sourceId: '', bytes: pdf() }), /source|validation/)
})

test('corrupt catalogs report integrity errors without renaming or deleting evidence', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-catalog-corrupt-'))
  const path = join(root, 'studio.catalog.sqlite')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  writeFileSync(path, 'not a sqlite database')
  const before = readFileSync(path)
  assert.throws(() => openCatalog(path), /integrity|database|storage/i)
  assert.deepEqual(readFileSync(path), before)
})

test('empty interrupted initialization becomes a valid empty version-1 catalog', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-catalog-empty-'))
  const path = join(root, 'studio.catalog.sqlite')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  writeFileSync(path, new Uint8Array())
  const store = openCatalog(path)
  try {
    assert.equal(store.integrity(), 'ok')
    const db = new DatabaseSync(path, { readOnly: true })
    assert.equal(db.prepare('PRAGMA user_version').get().user_version, 1)
    assert.equal(db.prepare('SELECT count(*) AS count FROM packages').get().count, 0)
    db.close()
  } finally {
    store.close()
  }
})
