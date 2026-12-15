import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openCatalog } from '../server/catalog.ts'
import { backupCatalog, restoreCatalog } from '../server/catalogRecovery.ts'

test('backup verifies database and attachments and restore never overwrites', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-catalog-recovery-'))
  const store = openCatalog(join(root, 'studio.catalog.sqlite'))
  t.after(() => {
    try { store.close() } catch {}
    rmSync(root, { recursive: true, force: true })
  })
  const attachment = await store.stageAttachment({ sourceId: 'synthetic-source', bytes: new TextEncoder().encode('%PDF-1.7\n%%EOF') })
  const backup = join(root, 'backup')
  const manifest = await backupCatalog(store, backup)
  assert.equal(manifest.attachments.length, 1)
  const restored = join(root, 'restored')
  await restoreCatalog(backup, restored)
  assert.ok(existsSync(join(restored, 'studio.catalog.sqlite')))
  const reopened = openCatalog(join(restored, 'studio.catalog.sqlite'))
  try {
    const original = readFileSync(reopened.attachmentPath(attachment.id))
    assert.deepEqual(original, Buffer.from('%PDF-1.7\n%%EOF'))
  } finally {
    reopened.close()
  }
  await assert.rejects(restoreCatalog(backup, restored), /destination exists/)
  const damaged = readFileSync(join(backup, 'manifest.json'))
  writeFileSync(join(backup, 'manifest.json'), damaged.toString().replace(/[a-f0-9]{64}/, '0'.repeat(64)))
  await assert.rejects(restoreCatalog(backup, join(root, 'damaged')), /digest/)
})

test('metadata-only catalogs back up and restore without an original attachment', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-catalog-metadata-'))
  const store = openCatalog(join(root, 'studio.catalog.sqlite'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const backup = join(root, 'backup')
  const manifest = await backupCatalog(store, backup)
  assert.equal(manifest.attachments.length, 0)
  store.close()
  const restored = join(root, 'restored')
  await restoreCatalog(backup, restored)
  const reopened = openCatalog(join(restored, 'studio.catalog.sqlite'))
  try {
    assert.equal(reopened.integrity(), 'ok')
    assert.equal(reopened.listAttachments().length, 0)
  } finally {
    reopened.close()
  }
})

test('a tampered ready attachment is rejected before restore completes', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-catalog-tampered-'))
  const store = openCatalog(join(root, 'studio.catalog.sqlite'))
  t.after(() => {
    try { store.close() } catch {}
    rmSync(root, { recursive: true, force: true })
  })
  const attachment = await store.stageAttachment({ sourceId: 'synthetic-source', bytes: new TextEncoder().encode('%PDF-1.7\n%%EOF') })
  const backup = join(root, 'backup')
  await backupCatalog(store, backup)
  store.close()
  writeFileSync(join(backup, 'sources', `${attachment.id}.pdf`), '%PDF-1.7\ntruncated')
  await assert.rejects(restoreCatalog(backup, join(root, 'restored')), /digest/)
})
