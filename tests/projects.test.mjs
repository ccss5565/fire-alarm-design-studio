import { signedIn } from './local-user.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, renameSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { start } from '../server/api.ts'
import { projectSchema, makeProject, findings, lengthFeet } from '../shared/design.ts'
import { sealSnapshot } from '../shared/engineering.ts'
import { signedInAs } from './local-user.mjs'
import { syntheticModel, syntheticPackage, syntheticPin, syntheticSource } from './fixtures/catalog.mjs'

test('a new floor is unscaled and critical evidence cannot silently pass', () => {
  const p = makeProject('Test')
  assert.equal(p.floors.length, 1)
  assert.equal(
    lengthFeet(p.floors[0], [
      { x: 0, y: 0 },
      { x: 0, y: 10 },
    ]),
    null,
  )
  const issues = findings(p)
  for (const key of ['scale', 'profile', 'catalog', 'review'])
    assert.ok(issues.some((i) => i.code === key))
  assert.ok(issues.every((i) => i.status !== 'Pass'))
})
test('two-point scale converts the sum of legs without shortcutting corners', () => {
  const p = makeProject('Test')
  const floor = p.floors[0]
  floor.scale = { a: { x: 3, y: 4 }, b: { x: 0, y: 0 }, feet: 10 }
  assert.equal(
    lengthFeet(floor, [
      { x: 1, y: 1 },
      { x: 4, y: 1 },
      { x: 4, y: 5 },
    ]),
    14,
  )
  assert.ok(!findings(p).some((i) => i.code === 'scale'))
  assert.ok(findings(p).some((i) => i.code === 'review'))
  floor.scale.feet = 0
  assert.equal(projectSchema.safeParse(p).success, false)
  floor.scale = { a: { x: 5, y: 5 }, b: { x: 5, y: 5 }, feet: 10 }
  assert.equal(projectSchema.safeParse(p).success, false)
})
test('reject unsupported schemas, untrusted image data and invalid floor references', () => {
  const p = makeProject('Test')
  for (const invalid of [
    { schema: 2 },
    { floors: [] },
    { floors: [...p.floors, ...p.floors] },
    { name: '   ' },
    { sources: [{ id: 'x', name: 's', type: 'png', base64: 'PHN2Zz4=' }] },
    { floors: [{ ...p.floors[0], source: 'missing' }] },
  ])
    assert.equal(projectSchema.safeParse({ ...p, ...invalid }).success, false)
})
test('saved revisions survive a restart, a stale save cannot overwrite them', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-'))
  let api = await start(0, join(dir, 'projects.sqlite'))
  t.after(async () => {
    await api.close()
    rmSync(dir, { recursive: true, force: true })
  })
  let fetch = await signedIn(api)
  const p = makeProject('Original')
  const editor = crypto.randomUUID()
  const send = (revision, project = p) =>
    fetch(api.url + '/api/v1/projects/' + p.id, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', origin: api.url, 'x-studio-editor': editor },
      body: JSON.stringify({ revision, project }),
    })
  assert.equal((await send(0)).status, 200)
  const lock = await fetch(api.url + '/api/v1/projects/' + p.id + '/lease', {
    method: 'POST',
    headers: { origin: api.url, 'x-studio-editor': editor, 'x-studio-revision': '1' },
  })
  assert.equal(lock.status, 200)
  assert.equal((await send(1, { ...p, name: 'Revised' })).status, 200)
  assert.equal((await send(1)).status, 409)
  assert.equal((await send(2, { ...p, schema: 12 })).status, 400)
  await api.close()
  api = await start(0, join(dir, 'projects.sqlite'))
  fetch = await signedIn(api)
  const read = async (path) => {
    const res = await fetch(api.url + '/api/v1/projects' + path)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    return res.json()
  }
  assert.equal((await read(''))[0].name, 'Revised')
  assert.equal((await read('/' + p.id + '/1')).project.name, 'Original')
  assert.equal((await read('/' + p.id)).revision, 2)
})
test('local writes require the running app origin and valid JSON', async (t) => {
  const api = await start(0, ':memory:')
  t.after(() => api.close())
  const p = makeProject('Test')
  const fetch = await signedIn(api)
  const put = (origin, body) =>
    fetch(api.url + '/api/v1/projects/' + p.id, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', origin },
      body,
    })
  assert.equal(
    (await put('https://other.invalid', JSON.stringify({ revision: 0, project: p }))).status,
    403,
  )
  assert.equal((await put(api.url, 'broken')).status, 400)
  assert.deepEqual(await (await fetch(api.url + '/api/v1/projects')).json(), [])
})

const emptyEngineering = () => ({ catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [] })

async function syntheticSelection(project) {
  return sealSnapshot({
    selectionId: 'api-selection', package: syntheticPin(), model: syntheticModel(),
    sources: [syntheticSource()], compatibility: [],
    target: { kind: 'worksheet', id: project.id }, appliedFields: [],
    appliedAt: '2026-12-13T00:00:00.000Z', appliedBy: 'Fixture',
  })
}

function projectMutation(app, editor, revision, project) {
  return {
    method: 'PUT',
    headers: { 'content-type': 'application/json', origin: app.url, 'x-studio-editor': editor },
    body: JSON.stringify({ revision, project }),
  }
}

async function acquireLease(fetch, app, project, editor, revision) {
  const response = await fetch(app.url + '/api/v1/projects/' + project.id + '/lease', {
    method: 'POST',
    headers: { origin: app.url, 'x-studio-editor': editor, 'x-studio-revision': String(revision) },
  })
  assert.equal(response.status, 200)
}

test('project saves pin exact evidence and unchanged evidence survives catalog absence', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-engineering-api-'))
  const path = join(dir, 'studio.sqlite')
  let app = await start(0, path)
  t.after(async () => {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  })
  let fetch = await signedIn(app)
  assert.equal((await fetch(app.url + '/api/v1/catalog/packages/import', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify(syntheticPackage),
  })).status, 200)
  const project = makeProject('Pinned evidence')
  const endpoint = () => app.url + '/api/v1/projects/' + project.id
  let editor = randomUUID()
  assert.equal((await fetch(endpoint(), projectMutation(app, editor, 0, project))).status, 200)
  await acquireLease(fetch, app, project, editor, 1)
  const engineering = {
    ...emptyEngineering(), catalogPackages: [syntheticPin()],
    selections: [await syntheticSelection(project)],
  }
  assert.equal((await fetch(endpoint(), projectMutation(app, editor, 1, { ...project, engineering }))).status, 200)
  await app.close()
  const catalogPath = join(dir, 'studio.catalog.sqlite')
  renameSync(catalogPath, catalogPath + '.held')
  mkdirSync(catalogPath)
  app = await start(0, path)
  fetch = await signedIn(app)
  editor = randomUUID()
  await acquireLease(fetch, app, project, editor, 2)
  const offlineEdit = { ...project, name: 'Offline name edit', engineering }
  assert.equal((await fetch(endpoint(), projectMutation(app, editor, 2, offlineEdit))).status, 200)
  await acquireLease(fetch, app, project, editor, 3)
  const changedPin = {
    ...offlineEdit,
    engineering: { ...engineering, catalogPackages: [{ ...syntheticPin(), digest: 'a'.repeat(64) }] },
  }
  assert.equal((await fetch(endpoint(), projectMutation(app, editor, 3, changedPin))).status, 503)
})

test('new evidence pins require elevated authority and revision zero cannot bypass a lease', async (t) => {
  const app = await start(0, ':memory:')
  t.after(() => app.close())
  const admin = await signedIn(app)
  assert.equal((await admin(app.url + '/api/v1/catalog/packages/import', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify(syntheticPackage),
  })).status, 200)
  const password = randomUUID()
  assert.equal((await admin(app.url + '/api/v1/accounts', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'ProjectUser', password, role: 'User', create: true, edit: true }),
  })).status, 201)
  const user = await signedInAs(app, 'ProjectUser', password)
  const project = makeProject('User evidence')
  const endpoint = app.url + '/api/v1/projects/' + project.id
  const editor = randomUUID()
  assert.equal((await user(endpoint, projectMutation(app, editor, 0, project))).status, 200)
  await acquireLease(user, app, project, editor, 1)
  const engineering = { ...emptyEngineering(), catalogPackages: [syntheticPin()] }
  assert.equal((await user(endpoint, projectMutation(app, editor, 1, { ...project, engineering }))).status, 403)
  assert.equal((await user(endpoint, projectMutation(app, editor, 1, { ...project, name: 'Legacy edit' }))).status, 200)
  const adminProject = makeProject('Revision zero evidence')
  assert.equal((await admin(app.url + '/api/v1/projects/' + adminProject.id, projectMutation(app, randomUUID(), 0, {
    ...adminProject, engineering,
  }))).status, 403)
})

for (const corruption of ['snapshot-digest-mismatch', 'engineering-schema-invalid']) {
  test('stored ' + corruption + ' remains exportable read-only and cannot be silently resaved', async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'studio-engineering-corrupt-'))
    const path = join(dir, 'studio.sqlite')
    let app = await start(0, path)
    t.after(async () => {
      await app.close()
      rmSync(dir, { recursive: true, force: true })
    })
    let fetch = await signedIn(app)
    assert.equal((await fetch(app.url + '/api/v1/catalog/packages/import', {
      method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
      body: JSON.stringify(syntheticPackage),
    })).status, 200)
    const project = makeProject('Corrupt evidence')
    const endpoint = () => app.url + '/api/v1/projects/' + project.id
    let editor = randomUUID()
    assert.equal((await fetch(endpoint(), projectMutation(app, editor, 0, project))).status, 200)
    await acquireLease(fetch, app, project, editor, 1)
    const engineering = {
      ...emptyEngineering(), catalogPackages: [syntheticPin()],
      selections: [await syntheticSelection(project)],
    }
    assert.equal((await fetch(endpoint(), projectMutation(app, editor, 1, { ...project, engineering }))).status, 200)
    await app.close()
    const db = new DatabaseSync(path)
    const row = db.prepare('SELECT snapshot FROM projects WHERE id=? AND revision=2').get(project.id)
    const stored = JSON.parse(String(row.snapshot))
    if (corruption === 'snapshot-digest-mismatch') stored.engineering.selections[0].content.model.model = 'Changed'
    else stored.engineering.unknown = true
    const raw = JSON.stringify(stored)
    db.prepare('UPDATE projects SET snapshot=? WHERE id=? AND revision=2').run(raw, project.id)
    db.close()
    app = await start(0, path)
    fetch = await signedIn(app)
    const read = await fetch(endpoint())
    assert.equal(read.status, 200)
    const body = await read.json()
    assert.equal(body.engineeringReadOnly, true)
    assert.ok(body.engineeringIntegrity.some((finding) => finding.code === corruption))
    assert.equal(body.project.engineering.selections[0].digest, engineering.selections[0].digest)
    if (corruption === 'engineering-schema-invalid') assert.equal(body.project.engineering.unknown, true)
    editor = randomUUID()
    await acquireLease(fetch, app, project, editor, 2)
    assert.equal((await fetch(endpoint(), projectMutation(app, editor, 2, body.project))).status, 400)
    const check = new DatabaseSync(path, { readOnly: true })
    assert.equal(check.prepare('SELECT snapshot FROM projects WHERE id=? AND revision=2').get(project.id).snapshot, raw)
    check.close()
  })
}
