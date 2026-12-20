import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { start } from '../server/api.ts'
import { archives, restore } from '../server/archives.ts'
import { signedIn } from './local-user.mjs'
import { makeProject, uid } from '../shared/design.ts'
import { reproduceCalculationRun } from '../shared/savedCalculations.ts'
import { sealedSourcedCalculationRun } from './fixtures/saved-run.mjs'
import {
  acceptedPlacementFixture,
  combinedPlacementEquipmentFixture,
} from './fixtures/placement-decision.mjs'
import { buildPlacementEquipmentAcceptance } from '../shared/placementEquipment.ts'
import { reproducePlacementDecision } from '../shared/placementDecisions.ts'

test('recover encrypted revisions into a new profile and preserve originals', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'history-'))
  const path = join(root, 'studio.sqlite')
  const app = await start(0, path)
  t.after(() => app.close())
  const fetch = await signedIn(app)
  const p = makeProject('Archive proof')
  const endpoint = app.url + '/api/v1/projects/' + p.id
  const editor = uid()
  const headers = {
    origin: app.url,
    'content-type': 'application/json',
    'x-studio-editor': editor,
    'x-studio-revision': '1',
  }
  const write = (revision) =>
    fetch(endpoint, { method: 'PUT', headers, body: JSON.stringify({ project: p, revision }) })
  assert.ok((await write(0)).ok)
  assert.ok((await fetch(endpoint + '/lease', { method: 'POST', headers })).ok)
  p.name = 'New title'
  assert.ok((await write(1)).ok)
  const history = await (await fetch(endpoint + '/history')).json()
  assert.deepEqual(
    history.map((r) => [r.name, r.revision, r.author]),
    [
      ['New title', 2, 'Fixture'],
      ['Archive proof', 1, 'Fixture'],
    ],
  )
  const url = app.url + '/api/v1/backups'
  const run = async () => {
    const r = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ hours: 1, keep: 1, now: true }),
    })
    assert.equal(r.status, 200)
    return r.json()
  }
  const first = await run()
  assert.equal(first.failure, 0)
  writeFileSync(join(first.destination, 'unrelated.txt'), 'untouched')
  const status = await run()
  assert.ok(status.success)
  const files = readdirSync(status.destination).filter((n) => n.endsWith('.fadsenc'))
  assert.equal(files.length, 1)
  assert.ok(existsSync(join(first.destination, 'unrelated.txt')))
  const file = join(status.destination, files[0])
  const data = readFileSync(file)
  assert.equal(data.includes('Archive proof'), false)
  const dir = join(root, 'recovered')
  await restore(file, status.keyPath, dir)
  await assert.rejects(restore(file, status.keyPath, dir))
  const copy = await start(0, join(dir, 'studio.sqlite'))
  t.after(() => copy.close())
  assert.ok(copy.setupCode)
  const load = await signedIn(copy)
  const saved = copy.url + '/api/v1/projects/' + p.id
  assert.equal((await (await load(saved + '/1')).json()).project.name, 'Archive proof')
  assert.equal((await (await load(saved)).json()).project.name, 'New title')
  data[24] ^= 1
  const damaged = join(root, 'damaged.fadsenc')
  writeFileSync(damaged, data)
  await assert.rejects(restore(damaged, status.keyPath, join(root, 'broken')))
  assert.ok(!existsSync(join(root, 'broken', 'studio.sqlite')))
})
test('backup schedule respects pause and retry, failed destinations surface errors', async () => {
  const root = mkdtempSync(join(tmpdir(), 'schedule-'))
  const path = join(root, 'studio.sqlite')
  const db = new DatabaseSync(path)
  db.exec(
    "CREATE TABLE projects(id,revision,snapshot);CREATE TABLE originals(data);PRAGMA user_version=1;ATTACH DATABASE ':memory:' AS identity",
  )
  let now = Date.now()
  const schedule = archives(db, path, () => now)
  try {
    await schedule.configure({ hours: 1, keep: 2, now: false })
    await schedule.tick()
    assert.equal(schedule.status().success, now)
    now += 1000
    await schedule.tick()
    assert.notEqual(schedule.status().success, now)
    now += 3600000
    await schedule.tick()
    assert.equal(schedule.status().success, now)
    await schedule.configure({ hours: 0, keep: 2, now: false })
    now += 86400000
    await schedule.tick()
    assert.notEqual(schedule.status().success, now)
    const failed = archives(db, path, () => now, path)
    try {
      await failed.configure({ hours: 1, keep: 1, now: true })
      assert.equal(failed.status().failure, now)
    } finally {
      await failed.close()
    }
  } finally {
    await schedule.close()
    db.close()
  }
})

test('encrypted restore replays sealed evidence without catalog or manufacturer originals', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'history-offline-'))
  const sourcePath = join(root, 'studio.sqlite')
  const app = await start(0, sourcePath)
  let sourceOpen = true
  t.after(async () => { if (sourceOpen) await app.close() })
  const admin = await signedIn(app)
  const adminId = (await (await admin(app.url + '/api/v1/session')).json()).user.id
  const mutation = (body, method = 'POST', editor) => ({
    method,
    headers: {
      origin: app.url, 'content-type': 'application/json',
      ...(editor ? { 'x-studio-editor': editor } : {}),
    },
    body: JSON.stringify(body),
  })
  const project = makeProject('Offline sealed archive')
  project.sources = [{
    id: uid(), name: 'synthetic-plan.pdf', type: 'pdf',
    base64: Buffer.from('%PDF-synthetic archived plan').toString('base64'),
  }]
  const { catalogPackage, rulePackage, run, engineering } = await sealedSourcedCalculationRun(project, adminId)
  for (const published of [catalogPackage, rulePackage]) {
    assert.equal((await admin(app.url + '/api/v1/catalog/packages/import', mutation(published))).status, 200)
  }
  const endpoint = app.url + '/api/v1/projects/' + project.id
  assert.equal((await admin(endpoint, mutation({ revision: 0, project }, 'PUT'))).status, 200)
  const editor = randomUUID()
  assert.equal((await admin(endpoint + '/lease', {
    method: 'POST',
    headers: { origin: app.url, 'x-studio-editor': editor, 'x-studio-revision': '1' },
  })).status, 200)
  const pinnedProject = { ...project, engineering }
  assert.equal((await admin(endpoint, mutation({ revision: 1, project: pinnedProject }, 'PUT', editor))).status, 200)
  const originalLatest = await (await admin(endpoint)).json()
  const originalFirst = await (await admin(endpoint + '/1')).json()
  const originalHistory = await (await admin(endpoint + '/history')).json()
  const backup = await admin(app.url + '/api/v1/backups', mutation({ hours: 1, keep: 1, now: true }))
  assert.equal(backup.status, 200)
  const status = await backup.json()
  const archive = readdirSync(status.destination).find((name) => name.endsWith('.fadsenc'))
  assert.ok(archive)
  await app.close()
  sourceOpen = false

  const destination = join(root, 'restored')
  await restore(join(status.destination, archive), status.keyPath, destination)
  assert.equal(existsSync(join(destination, 'studio.catalog.sqlite')), false)
  assert.equal(existsSync(join(destination, 'studio.catalog.sqlite.sources')), false)
  const copy = await start(0, join(destination, 'studio.sqlite'))
  t.after(() => copy.close())
  const load = await signedIn(copy)
  assert.equal(copy.setupCode !== app.setupCode, true)
  const restoredEndpoint = copy.url + '/api/v1/projects/' + project.id
  const latest = await (await load(restoredEndpoint)).json()
  const first = await (await load(restoredEndpoint + '/1')).json()
  assert.deepEqual(latest, originalLatest)
  assert.deepEqual(first, originalFirst)
  assert.deepEqual(await (await load(restoredEndpoint + '/history')).json(), originalHistory.map((row) => ({
    ...row, author: 'Not recorded',
  })))
  assert.deepEqual(latest.project.sources, project.sources)
  assert.deepEqual(latest.project.engineering.selections, engineering.selections)
  assert.deepEqual(latest.project.engineering.calculationRuns, engineering.calculationRuns)
  assert.deepEqual(await (await load(copy.url + '/api/v1/catalog/packages')).json(), [])
  assert.equal((await load(copy.url + '/api/v1/catalog/packages/catalog/' + catalogPackage.id + '/1')).status, 404)

  const replayed = await reproduceCalculationRun(latest.project.engineering.calculationRuns[0])
  assert.deepEqual(replayed.outputs, run.content.outputs)
  assert.deepEqual(replayed.findings, run.content.findings)
  assert.equal(replayed.findings[0].outcome, 'Pass')
  assert.equal(catalogPackage.sources[0].attachmentId, null)
  assert.equal(latest.project.engineering.selections[0].content.sources[0].attachmentId, null)
})


for (const corruption of ['snapshot-digest-mismatch', 'engineering-schema-invalid']) {
  test('encrypted restore keeps ' + corruption + ' exportable read-only without catalog fallback', async (t) => {
    const root = mkdtempSync(join(tmpdir(), 'history-corrupt-'))
    const source = await start(0, join(root, 'studio.sqlite'))
    const admin = await signedIn(source)
    const actor = (await (await admin(source.url + '/api/v1/session')).json()).user.id
    const project = makeProject('Corrupt restored evidence')
    project.sources = [{
      id: uid(), name: 'synthetic-plan.pdf', type: 'pdf',
      base64: Buffer.from('%PDF-synthetic corrupt archive plan').toString('base64'),
    }]
    const { catalogPackage, rulePackage, engineering, run } = await sealedSourcedCalculationRun(project, actor)
    for (const published of [catalogPackage, rulePackage]) {
      assert.equal((await admin(source.url + '/api/v1/catalog/packages/import', {
        method: 'POST', headers: { origin: source.url, 'content-type': 'application/json' },
        body: JSON.stringify(published),
      })).status, 200)
    }
    const endpoint = source.url + '/api/v1/projects/' + project.id
    const mutation = (revision, value, editor) => ({
      method: 'PUT',
      headers: {
        origin: source.url, 'content-type': 'application/json',
        ...(editor ? { 'x-studio-editor': editor } : {}),
      },
      body: JSON.stringify({ revision, project: value }),
    })
    assert.equal((await admin(endpoint, mutation(0, project))).status, 200)
    const editor = randomUUID()
    assert.equal((await admin(endpoint + '/lease', {
      method: 'POST', headers: { origin: source.url, 'x-studio-editor': editor, 'x-studio-revision': '1' },
    })).status, 200)
    const pinned = { ...project, engineering }
    assert.equal((await admin(endpoint, mutation(1, pinned, editor))).status, 200)
    const backup = await admin(source.url + '/api/v1/backups', {
      method: 'POST', headers: { origin: source.url, 'content-type': 'application/json' },
      body: JSON.stringify({ hours: 1, keep: 1, now: true }),
    })
    assert.equal(backup.status, 200)
    const status = await backup.json()
    const archive = readdirSync(status.destination).find((name) => name.endsWith('.fadsenc'))
    assert.ok(archive)
    await source.close()

    const destination = join(root, corruption)
    await restore(join(status.destination, archive), status.keyPath, destination)
    const database = join(destination, 'studio.sqlite')
    const db = new DatabaseSync(database)
    const row = db.prepare('SELECT snapshot FROM projects WHERE id=? AND revision=2').get(project.id)
    const stored = JSON.parse(String(row.snapshot))
    if (corruption === 'snapshot-digest-mismatch') {
      stored.engineering.calculationRuns[0].content.outputs.remaining = '999'
    } else {
      stored.engineering.calculationRuns[0].content.unknown = true
    }
    db.prepare('UPDATE projects SET snapshot=? WHERE id=? AND revision=2').run(
      JSON.stringify(stored), project.id,
    )
    db.close()

    const restored = await start(0, database)
    t.after(() => restored.close())
    const load = await signedIn(restored)
    const restoredEndpoint = restored.url + '/api/v1/projects/' + project.id
    const response = await load(restoredEndpoint)
    assert.equal(response.status, 200)
    const snapshot = await response.json()
    assert.equal(snapshot.engineeringReadOnly, true)
    assert.ok(snapshot.engineeringIntegrity.some((finding) => finding.code === corruption))
    assert.equal(snapshot.project.engineering.calculationRuns[0].digest, run.digest)
    assert.deepEqual(snapshot.project.sources, project.sources)
    assert.deepEqual(await (await load(restored.url + '/api/v1/catalog/packages')).json(), [])
    assert.ok(JSON.stringify(snapshot.project).includes(run.digest))

    const replayed = await reproduceCalculationRun(snapshot.project.engineering.calculationRuns[0])
    assert.deepEqual(replayed.outputs, {})
    assert.ok(replayed.findings.some((finding) => finding.code === corruption))
    assert.ok(!replayed.findings.some((finding) => finding.outcome === 'Pass'))
    if (corruption === 'snapshot-digest-mismatch') {
      assert.equal(snapshot.project.engineering.calculationRuns[0].content.outputs.remaining, '999')
    } else {
      assert.equal(snapshot.project.engineering.calculationRuns[0].content.unknown, true)
    }
    const restoredEditor = randomUUID()
    assert.equal((await load(restoredEndpoint + '/lease', {
      method: 'POST',
      headers: { origin: restored.url, 'x-studio-editor': restoredEditor, 'x-studio-revision': '2' },
    })).status, 200)
    assert.equal((await load(restoredEndpoint, {
      method: 'PUT',
      headers: {
        origin: restored.url, 'content-type': 'application/json', 'x-studio-editor': restoredEditor,
      },
      body: JSON.stringify({ revision: 2, project: snapshot.project }),
    })).status, 400)
    assert.equal((await (await load(restoredEndpoint)).json()).revision, 2)
  })
}


test('encrypted restore preserves and replays placement evidence without catalog or source originals', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'placement-history-'))
  const source = await start(0, join(root, 'studio.sqlite'))
  let sourceOpen = true
  t.after(async () => { if (sourceOpen) await source.close() })
  const admin = await signedIn(source)
  const { project, decision } = await acceptedPlacementFixture({ modified: true })
  const importedResponse = await admin(source.url + '/api/v1/projects/import', {
    method: 'POST',
    headers: { origin: source.url, 'content-type': 'application/json' },
    body: JSON.stringify({ project }),
  })
  assert.equal(importedResponse.status, 200)
  const imported = await importedResponse.json()
  const id = imported.project.id
  const originalLatest = await (await admin(source.url + '/api/v1/projects/' + id)).json()
  const backup = await admin(source.url + '/api/v1/backups', {
    method: 'POST', headers: { origin: source.url, 'content-type': 'application/json' },
    body: JSON.stringify({ hours: 1, keep: 1, now: true }),
  })
  assert.equal(backup.status, 200)
  const status = await backup.json()
  const archive = readdirSync(status.destination).find((name) => name.endsWith('.fadsenc'))
  assert.ok(archive)
  await source.close()
  sourceOpen = false

  const destination = join(root, 'restored')
  await restore(join(status.destination, archive), status.keyPath, destination)
  assert.equal(existsSync(join(destination, 'studio.catalog.sqlite')), false)
  assert.equal(existsSync(join(destination, 'studio.catalog.sqlite.sources')), false)
  const restored = await start(0, join(destination, 'studio.sqlite'))
  t.after(() => restored.close())
  const load = await signedIn(restored)
  const latest = await (await load(restored.url + '/api/v1/projects/' + id)).json()
  assert.deepEqual(latest, originalLatest)
  assert.deepEqual(latest.project.engineering.placementDecisions, [decision])
  assert.equal(latest.project.engineering.placementDecisions[0].digest, decision.digest)
  assert.deepEqual(latest.project.floors[0].devices, project.floors[0].devices)
  assert.deepEqual(await (await load(restored.url + '/api/v1/catalog/packages')).json(), [])
  const replayed = await reproducePlacementDecision(latest.project.engineering.placementDecisions[0])
  assert.deepEqual(replayed.outputs, decision.content.acceptedOutputs)
  assert.deepEqual(replayed.findings, decision.content.findings)
  assert.equal(replayed.inputDigest, decision.content.inputDigest)
})


test('encrypted v2 combined acceptance restores and re-imports with sealed replay and corruption findings', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'placement-v2-history-'))
  const source = await start(0, join(root, 'studio.sqlite'))
  let sourceOpen = true
  t.after(async () => { if (sourceOpen) await source.close() })
  const admin = await signedIn(source)
  const fixture = await combinedPlacementEquipmentFixture()
  const accepted = await buildPlacementEquipmentAcceptance(fixture)
  const importedResponse = await admin(source.url + '/api/v1/projects/import', {
    method: 'POST',
    headers: { origin: source.url, 'content-type': 'application/json' },
    body: JSON.stringify({ project: accepted.project }),
  })
  assert.equal(importedResponse.status, 200)
  const imported = await importedResponse.json()
  const id = imported.project.id
  const endpoint = source.url + '/api/v1/projects/' + id
  const originalLatest = await (await admin(endpoint)).json()
  assert.deepEqual(originalLatest.project.engineering.placementDecisions, [accepted.decision])
  assert.deepEqual(await (await admin(source.url + '/api/v1/catalog/packages')).json(), [])

  const backup = await admin(source.url + '/api/v1/backups', {
    method: 'POST', headers: { origin: source.url, 'content-type': 'application/json' },
    body: JSON.stringify({ hours: 1, keep: 1, now: true }),
  })
  assert.equal(backup.status, 200)
  const status = await backup.json()
  const archive = readdirSync(status.destination).find((name) => name.endsWith('.fadsenc'))
  assert.ok(archive)
  await source.close()
  sourceOpen = false

  const destination = join(root, 'restored')
  await restore(join(status.destination, archive), status.keyPath, destination)
  assert.equal(existsSync(join(destination, 'studio.catalog.sqlite')), false)
  assert.equal(existsSync(join(destination, 'studio.catalog.sqlite.sources')), false)
  const restored = await start(0, join(destination, 'studio.sqlite'))
  t.after(() => restored.close())
  const load = await signedIn(restored)
  const latest = await (await load(restored.url + '/api/v1/projects/' + id)).json()
  assert.deepEqual(latest, originalLatest)
  assert.deepEqual(await (await load(restored.url + '/api/v1/catalog/packages')).json(), [])
  const replayed = await reproducePlacementDecision(latest.project.engineering.placementDecisions[0])
  assert.equal(replayed.mode, 'sealed-resolved-configuration')
  assert.equal(replayed.inputDigest, accepted.decision.content.inputDigest)
  assert.equal(latest.project.engineering.placementDecisions[0].digest, accepted.decision.digest)
  assert.deepEqual(replayed.outputs, accepted.decision.content.acceptedOutputs)
  assert.deepEqual(replayed.findings, accepted.decision.content.findings)

  const reimportResponse = await load(restored.url + '/api/v1/projects/import', {
    method: 'POST',
    headers: { origin: restored.url, 'content-type': 'application/json' },
    body: JSON.stringify({ project: latest.project }),
  })
  assert.equal(reimportResponse.status, 200)
  const reimported = await reimportResponse.json()
  assert.notEqual(reimported.project.id, id)
  assert.deepEqual(reimported.project.engineering.placementDecisions, [accepted.decision])
  assert.deepEqual(await (await load(restored.url + '/api/v1/catalog/packages')).json(), [])
  const reimportReplay = await reproducePlacementDecision(reimported.project.engineering.placementDecisions[0])
  assert.equal(reimportReplay.mode, 'sealed-resolved-configuration')
  assert.equal(reimportReplay.inputDigest, accepted.decision.content.inputDigest)
  assert.deepEqual(reimportReplay.outputs, accepted.decision.content.acceptedOutputs)

  const corrupted = structuredClone(reimported.project.engineering.placementDecisions[0])
  corrupted.content.resolvedConfiguration.content.configuration.settings.candela = '30'
  const rejected = await reproducePlacementDecision(corrupted)
  assert.equal(rejected.outputs, null)
  assert.ok(rejected.findings.length > 0)
  assert.ok(!rejected.findings.some((finding) => finding.outcome === 'Pass'))
})
