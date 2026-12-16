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
import { syntheticHornStrobe, syntheticModel, syntheticPackage, syntheticPin, syntheticSource } from './fixtures/catalog.mjs'
import { sealedSourcedCalculationRun } from './fixtures/saved-run.mjs'
import { generateSmokeGrid, geometryConfirmationDigest } from '../shared/placement.ts'
import { confirmRoomGeometry } from '../src/placementActions.ts'
import { acceptedPlacementFixture, placementProposalFixture } from './fixtures/placement-decision.mjs'
import { buildPlacementAcceptance, reproducePlacementDecision } from '../shared/placementDecisions.ts'
import { syntheticPlacementEvidence } from './fixtures/placement-rules.mjs'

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
test('Room geometry confirmation is attributed current and revision-safe', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-room-confirmation-'))
  const path = join(dir, 'studio.sqlite')
  const app = await start(0, path)
  t.after(async () => {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const fetch = await signedIn(app)
  const actor = (await (await fetch(app.url + '/api/v1/session')).json()).user.id
  const project = { ...makeProject('Confirmed Room'), engineering: emptyEngineering() }
  const room = {
    id: randomUUID(), label: 'Synthetic Room', locked: false, kind: 'Room',
    points: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 200 }, { x: 0, y: 200 }],
  }
  project.floors[0].routes.push(room)
  const endpoint = app.url + '/api/v1/projects/' + project.id
  const editor = randomUUID()
  assert.equal((await fetch(endpoint, projectMutation(app, editor, 0, project))).status, 200)
  await acquireLease(fetch, app, project, editor, 1)
  const confirmed = await confirmRoomGeometry(
    project, project.floors[0].id, room.id, actor, '2026-12-15T00:00:00.000Z',
  )
  assert.equal((await fetch(endpoint, projectMutation(app, editor, 1, confirmed))).status, 200)
  const latest = async () => (await (await fetch(endpoint)).json())
  const revisionCount = () => {
    const db = new DatabaseSync(path, { readOnly: true })
    const count = Number(db.prepare('SELECT COUNT(*) AS count FROM projects WHERE id=?').get(project.id).count)
    db.close()
    return count
  }
  assert.equal(revisionCount(), 2)
  const wrongActor = await confirmRoomGeometry(
    confirmed, confirmed.floors[0].id, room.id, 'not-the-authenticated-actor', '2026-12-15T00:01:00.000Z',
  )
  assert.ok([400, 403].includes((await fetch(endpoint, projectMutation(app, editor, 2, wrongActor))).status))
  assert.equal((await latest()).revision, 2)
  assert.equal(revisionCount(), 2)
  const staleRoom = {
    ...confirmed.floors[0].routes[0],
    points: [{ x: 0, y: 0 }, { x: 401, y: 0 }, { x: 401, y: 200 }, { x: 0, y: 200 }],
  }
  const stale = {
    ...confirmed,
    floors: [{ ...confirmed.floors[0], routes: [staleRoom] }],
  }
  assert.equal((await fetch(endpoint, projectMutation(app, editor, 2, stale))).status, 400)
  assert.equal((await latest()).revision, 2)
  assert.equal(revisionCount(), 2)
  const ordinary = {
    ...confirmed,
    name: 'Ordinary later save',
    engineering: { ...confirmed.engineering, historicalWorksheetIds: [randomUUID()] },
  }
  assert.equal((await fetch(endpoint, projectMutation(app, editor, 2, ordinary))).status, 200)
  assert.deepEqual((await latest()).project.floors[0].routes[0].geometryConfirmation,
    confirmed.floors[0].routes[0].geometryConfirmation)
  assert.equal(revisionCount(), 3)
  const nonRoom = {
    ...ordinary,
    floors: [{ ...ordinary.floors[0], routes: [{ ...ordinary.floors[0].routes[0], kind: 'Boundary' }] }],
  }
  assert.equal((await fetch(endpoint, projectMutation(app, editor, 3, nonRoom))).status, 400)
  assert.equal((await latest()).revision, 3)
  assert.equal(revisionCount(), 3)
  assert.equal(confirmed.floors[0].routes[0].geometryConfirmation.polygonDigest,
    await geometryConfirmationDigest(room.points))

  const password = randomUUID() + 'Aa1!'
  const createdRestorer = await fetch(app.url + '/api/v1/accounts', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'RoomRestorer', password, role: 'Manager', create: true, edit: true }),
  })
  assert.equal(createdRestorer.status, 201)
  const restorerId = (await createdRestorer.json()).id
  assert.notEqual(restorerId, actor)
  assert.equal((await fetch(app.url + '/api/v1/access', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify({ id: restorerId, disabled: false, role: 'Manager', create: true, edit: true, projects: [project.id] }),
  })).status, 200)
  const restorer = await signedInAs(app, 'RoomRestorer', password)
  assert.equal((await fetch(endpoint + '/lease', {
    method: 'DELETE', headers: { origin: app.url, 'x-studio-editor': editor },
  })).status, 200)
  await acquireLease(restorer, app, project, editor, 3)
  const reconfirmed = await confirmRoomGeometry(
    ordinary, ordinary.floors[0].id, room.id, restorerId, '2026-12-15T00:02:00.000Z',
  )
  assert.equal((await restorer(endpoint, projectMutation(app, editor, 3, reconfirmed))).status, 200)
  await acquireLease(restorer, app, project, editor, 4)
  const restored = await restorer(endpoint, projectMutation(app, editor, 4, confirmed))
  assert.equal(restored.status, 200)
  assert.equal((await latest()).revision, 5)
  assert.equal(revisionCount(), 5)
  assert.equal((await latest()).project.floors[0].routes[0].geometryConfirmation.confirmedBy, actor)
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


test('historical imports preserve sealed evidence without installing catalog packages', async (t) => {
  const source = await start(0, ':memory:')
  const destination = await start(0, ':memory:')
  t.after(() => source.close())
  t.after(() => destination.close())
  const sourceAdmin = await signedIn(source)
  const sourceActor = (await (await sourceAdmin(source.url + '/api/v1/session')).json()).user.id
  const project = makeProject('Historical source')
  const device = syntheticHornStrobe()
  const route = {
    id: randomUUID(), kind: 'NAC', label: 'Archived NAC', locked: false,
    points: [{ x: 20, y: 20 }, { x: 100, y: 100 }],
  }
  project.floors[0] = { ...project.floors[0], devices: [device], routes: [route] }
  const { catalogPackage, rulePackage, engineering } = await sealedSourcedCalculationRun(project, sourceActor)
  for (const published of [catalogPackage, rulePackage]) {
    assert.equal((await sourceAdmin(source.url + '/api/v1/catalog/packages/import', {
      method: 'POST', headers: { origin: source.url, 'content-type': 'application/json' },
      body: JSON.stringify(published),
    })).status, 200)
  }
  const sourceEndpoint = source.url + '/api/v1/projects/' + project.id
  assert.equal((await sourceAdmin(sourceEndpoint, projectMutation(source, randomUUID(), 0, project))).status, 200)
  const sourceEditor = randomUUID()
  await acquireLease(sourceAdmin, source, project, sourceEditor, 1)
  const pinned = { ...project, engineering }
  assert.equal((await sourceAdmin(sourceEndpoint, projectMutation(source, sourceEditor, 1, pinned))).status, 200)
  await acquireLease(sourceAdmin, source, project, sourceEditor, 2)
  const badReplay = await sealSnapshot({
    ...engineering.calculationRuns[0].content,
    runId: 'resealed-replay-mismatch',
    outputs: { ...engineering.calculationRuns[0].content.outputs, remaining: '999' },
  })
  assert.equal((await sourceAdmin(sourceEndpoint, projectMutation(source, sourceEditor, 2, {
    ...pinned,
    engineering: { ...engineering, calculationRuns: [...engineering.calculationRuns, badReplay] },
  }))).status, 400)
  assert.equal((await (await sourceAdmin(sourceEndpoint)).json()).revision, 2)
  const exported = (await (await sourceAdmin(sourceEndpoint)).json()).project

  const admin = await signedIn(destination)
  assert.deepEqual(await (await admin(destination.url + '/api/v1/catalog/packages')).json(), [])
  const importCopy = (client, value, headers = {}) => client(destination.url + '/api/v1/projects/import', {
    method: 'POST',
    headers: { origin: destination.url, 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ project: value }),
  })
  const firstResponse = await importCopy(admin, { ...exported, name: 'Historical copy' })
  assert.equal(firstResponse.status, 200)
  const first = await firstResponse.json()
  assert.equal(first.revision, 1)
  assert.notEqual(first.project.id, project.id)
  assert.deepEqual(first.project.floors, project.floors)
  assert.deepEqual(first.project.floors[0].devices[0].id, device.id)
  assert.deepEqual(first.project.floors[0].routes[0].id, route.id)
  assert.deepEqual(first.project.engineering.selections, engineering.selections)
  assert.deepEqual(first.project.engineering.calculationRuns, engineering.calculationRuns)
  assert.deepEqual(first.project.engineering.historicalWorksheetIds, [project.id])
  assert.equal(first.project.engineering.selections[0].content.target.id, project.id)
  assert.equal(first.project.engineering.calculationRuns[0].digest, engineering.calculationRuns[0].digest)
  assert.equal(first.engineeringReadOnly, false)

  const secondResponse = await importCopy(admin, { ...first.project, name: 'Second historical copy' })
  assert.equal(secondResponse.status, 200)
  const second = await secondResponse.json()
  assert.notEqual(second.project.id, first.project.id)
  assert.deepEqual(second.project.engineering.historicalWorksheetIds, [project.id, first.project.id])
  assert.deepEqual(second.project.engineering.selections, engineering.selections)
  assert.deepEqual(second.project.engineering.calculationRuns, engineering.calculationRuns)
  assert.deepEqual(await (await admin(destination.url + '/api/v1/catalog/packages')).json(), [])

  const firstEndpoint = destination.url + '/api/v1/projects/' + first.project.id
  const firstEditor = randomUUID()
  assert.equal((await admin(firstEndpoint, projectMutation(destination, firstEditor, 1, {
    ...first.project, name: 'Changed copy name',
  }))).status, 423)
  await acquireLease(admin, destination, first.project, firstEditor, 1)
  assert.equal((await admin(firstEndpoint, projectMutation(destination, firstEditor, 1, {
    ...first.project, name: 'Changed copy name',
  }))).status, 200)
  await acquireLease(admin, destination, first.project, firstEditor, 2)
  const historical = (await (await admin(firstEndpoint + '/1')).json()).project
  assert.equal((await admin(firstEndpoint, projectMutation(destination, firstEditor, 2, historical))).status, 200)
  assert.deepEqual((await (await admin(firstEndpoint)).json()).project.engineering.calculationRuns,
    engineering.calculationRuns)

  const alteredSelection = await sealSnapshot({
    ...engineering.selections[0].content,
    appliedBy: 'Unauthorized historical edit',
  })
  const altered = {
    ...second.project,
    engineering: { ...second.project.engineering, selections: [alteredSelection] },
  }
  const secondEndpoint = destination.url + '/api/v1/projects/' + second.project.id
  const secondEditor = randomUUID()
  await acquireLease(admin, destination, second.project, secondEditor, 1)
  assert.equal((await admin(secondEndpoint, projectMutation(destination, secondEditor, 1, altered))).status, 400)
  const changedPin = {
    ...second.project,
    engineering: {
      ...second.project.engineering,
      catalogPackages: [{ ...second.project.engineering.catalogPackages[0], digest: 'a'.repeat(64) }],
    },
  }
  assert.equal((await admin(secondEndpoint, projectMutation(destination, secondEditor, 1, changedPin))).status, 503)
  assert.equal((await (await admin(secondEndpoint)).json()).revision, 1)

  const legacy = makeProject('Legacy copy')
  assert.equal((await admin(destination.url + '/api/v1/projects/' + legacy.id,
    projectMutation(destination, randomUUID(), 0, legacy))).status, 200)

  const beforeInvalid = (await (await admin(destination.url + '/api/v1/projects')).json()).length
  const corrupt = {
    ...exported,
    engineering: {
      ...engineering,
      calculationRuns: [{
        ...engineering.calculationRuns[0],
        content: { ...engineering.calculationRuns[0].content, outputs: { remaining: '999' } },
      }],
    },
  }
  const corruptResponse = await importCopy(admin, corrupt)
  assert.equal(corruptResponse.status, 400)
  assert.equal((await corruptResponse.json()).error.code, 'snapshot-digest-mismatch')
  const replayMismatch = {
    ...exported,
    engineering: {
      ...engineering,
      calculationRuns: [await sealSnapshot({
        ...engineering.calculationRuns[0].content,
        outputs: { ...engineering.calculationRuns[0].content.outputs, remaining: '999' },
      })],
    },
  }
  const mismatchResponse = await importCopy(admin, replayMismatch)
  assert.equal(mismatchResponse.status, 400)
  assert.equal((await mismatchResponse.json()).error.code, 'replay-mismatch')
  assert.equal((await importCopy(admin, {
    ...exported, engineering: { ...engineering, unknown: true },
  })).status, 400)
  assert.equal((await (await admin(destination.url + '/api/v1/projects')).json()).length, beforeInvalid)
})

test('historical import enforces authentication origin JSON permission and size', async (t) => {
  const app = await start(0, ':memory:')
  t.after(() => app.close())
  const admin = await signedIn(app)
  const project = { ...makeProject('Import gates'), engineering: emptyEngineering() }
  const endpoint = app.url + '/api/v1/projects/import'
  assert.equal((await fetch(endpoint, {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify({ project }),
  })).status, 401)
  assert.equal((await admin(endpoint, {
    method: 'POST', headers: { origin: 'https://other.invalid', 'content-type': 'application/json' },
    body: JSON.stringify({ project }),
  })).status, 403)
  assert.equal((await admin(endpoint, {
    method: 'POST', headers: { origin: app.url, 'content-type': 'text/plain' },
    body: JSON.stringify({ project }),
  })).status, 415)
  const password = randomUUID()
  assert.equal((await admin(app.url + '/api/v1/accounts', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'ImportViewer', password, role: 'User', create: false, edit: false }),
  })).status, 201)
  const viewer = await signedInAs(app, 'ImportViewer', password)
  assert.equal((await viewer(endpoint, {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify({ project }),
  })).status, 403)
  assert.equal((await admin(endpoint, {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: Buffer.alloc(24 * 1024 * 1024 + 1),
  })).status, 413)
  assert.deepEqual(await (await admin(app.url + '/api/v1/projects')).json(), [])
})


test('historical imports preserve placement decisions and reject resealed replay mismatches', async (t) => {
  const app = await start(0, ':memory:')
  t.after(() => app.close())
  const admin = await signedIn(app)
  const { project, decision } = await acceptedPlacementFixture({ modified: true })
  const importCopy = (value) => admin(app.url + '/api/v1/projects/import', {
    method: 'POST',
    headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify({ project: value }),
  })
  assert.deepEqual(await (await admin(app.url + '/api/v1/catalog/packages')).json(), [])
  const response = await importCopy(project)
  assert.equal(response.status, 200)
  const copy = await response.json()
  assert.notEqual(copy.project.id, project.id)
  assert.deepEqual(copy.project.engineering.historicalWorksheetIds, [project.id])
  assert.deepEqual(copy.project.engineering.placementDecisions, [decision])
  assert.deepEqual(copy.project.floors[0].devices, project.floors[0].devices)
  const replayed = await reproducePlacementDecision(copy.project.engineering.placementDecisions[0])
  assert.deepEqual(replayed.outputs, decision.content.acceptedOutputs)
  assert.deepEqual(replayed.findings, decision.content.findings)

  const mismatched = structuredClone(project)
  mismatched.engineering.placementDecisions[0] = await sealSnapshot({
    ...decision.content,
    acceptedOutputs: {
      ...decision.content.acceptedOutputs,
      points: decision.content.acceptedOutputs.points.map((point, index) => index === 0
        ? { ...point, plan: { x: '151', y: point.plan.y } }
        : point),
    },
  })
  const rejected = await importCopy(mismatched)
  assert.equal(rejected.status, 400)
  assert.equal((await rejected.json()).error.code, 'replay-mismatch')
  assert.equal((await (await admin(app.url + '/api/v1/projects')).json()).length, 1)
})


test('stored placement replay corruption remains exportable read-only and cannot be silently resaved', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-placement-corrupt-'))
  const path = join(dir, 'studio.sqlite')
  let app = await start(0, path)
  let open = true
  t.after(async () => { if (open) await app.close() })
  const admin = await signedIn(app)
  const { project, decision } = await acceptedPlacementFixture()
  const importedResponse = await admin(app.url + '/api/v1/projects/import', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify({ project }),
  })
  assert.equal(importedResponse.status, 200)
  const imported = await importedResponse.json()
  const id = imported.project.id
  await app.close()
  open = false

  const mismatched = await sealSnapshot({
    ...decision.content,
    acceptedOutputs: {
      ...decision.content.acceptedOutputs,
      points: decision.content.acceptedOutputs.points.map((point, index) => index === 0
        ? { ...point, plan: { x: '102', y: point.plan.y } }
        : point),
    },
  })
  const db = new DatabaseSync(path)
  const row = db.prepare('SELECT snapshot FROM projects WHERE id=? AND revision=1').get(id)
  const stored = JSON.parse(String(row.snapshot))
  stored.engineering.placementDecisions = [mismatched]
  db.prepare('UPDATE projects SET snapshot=? WHERE id=? AND revision=1').run(JSON.stringify(stored), id)
  db.close()

  app = await start(0, path)
  open = true
  const load = await signedIn(app)
  const endpoint = app.url + '/api/v1/projects/' + id
  const response = await load(endpoint)
  assert.equal(response.status, 200)
  const snapshot = await response.json()
  assert.equal(snapshot.engineeringReadOnly, true)
  assert.ok(snapshot.engineeringIntegrity.some((finding) => finding.code === 'replay-mismatch'))
  assert.equal(snapshot.project.engineering.placementDecisions[0].content.acceptedOutputs.points[0].plan.x, '102')
  assert.equal(snapshot.project.engineering.placementDecisions[0].digest, mismatched.digest)

  const editor = randomUUID()
  assert.equal((await load(endpoint + '/lease', {
    method: 'POST',
    headers: { origin: app.url, 'x-studio-editor': editor, 'x-studio-revision': '1' },
  })).status, 200)
  const save = await load(endpoint, {
    method: 'PUT',
    headers: { origin: app.url, 'content-type': 'application/json', 'x-studio-editor': editor },
    body: JSON.stringify({ revision: 1, project: { ...snapshot.project, name: 'Must not save' } }),
  })
  assert.equal(save.status, 400)
  assert.equal((await (await load(endpoint)).json()).project.name, imported.project.name)
})


async function placementApiContext(t, role = 'Admin', pin = true) {
  const app = await start(0, ':memory:')
  t.after(() => app.close())
  const admin = await signedIn(app)
  const adminActor = (await (await admin(app.url + '/api/v1/session')).json()).user.id
  const synthetic = await syntheticPlacementEvidence()
  const importedResponse = await admin(app.url + '/api/v1/catalog/packages/import', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify(synthetic.package),
  })
  assert.equal(importedResponse.status, 200)
  const published = await importedResponse.json()
  async function attest(row) {
    const response = await admin(app.url + `/api/v1/catalog/packages/rules/${published.id}/${published.revision}/attestations`, {
      method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
      body: JSON.stringify({
        digest: row.digest, reviewer: row.reviewer, subjectDigest: row.subjectDigest,
        scope: row.scope, decision: row.decision, note: row.note, gate: row.gate,
      }),
    })
    assert.equal(response.status, 200)
    return response.json()
  }
  const evidence = {
    package: published,
    comparisons: await Promise.all(synthetic.comparisons.map(attest)),
    reviews: await Promise.all(synthetic.reviews.map(attest)),
  }
  const existing = {
    id: randomUUID(), label: 'H-01', kind: 'H', at: { x: 900, y: 900 }, angle: 0, locked: false,
  }
  const fixture = await placementProposalFixture({
    baseRevision: 2, evidence, existingDevices: [existing], confirmedBy: adminActor,
  })
  const project = fixture.project
  if (!pin) project.engineering.rulePackages = []
  const initial = structuredClone(project)
  delete initial.engineering
  delete initial.floors[0].routes[0].geometryConfirmation
  const endpoint = app.url + '/api/v1/projects/' + project.id
  const setupEditor = randomUUID()
  assert.equal((await admin(endpoint, projectMutation(app, setupEditor, 0, initial))).status, 200)
  await acquireLease(admin, app, project, setupEditor, 1)
  assert.equal((await admin(endpoint, projectMutation(app, setupEditor, 1, project))).status, 200)
  assert.equal((await admin(endpoint + '/lease', {
    method: 'DELETE', headers: { origin: app.url, 'x-studio-editor': setupEditor },
  })).status, 200)

  let request = admin
  let actor = adminActor
  if (role !== 'Admin') {
    const password = randomUUID() + 'Aa1!'
    const createdResponse = await admin(app.url + '/api/v1/accounts', {
      method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'Placement' + role, password, role, create: true, edit: true }),
    })
    assert.equal(createdResponse.status, 201)
    const created = await createdResponse.json()
    actor = created.id
    assert.equal((await admin(app.url + '/api/v1/access', {
      method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
      body: JSON.stringify({ id: actor, disabled: false, role, create: true, edit: true, projects: [project.id] }),
    })).status, 200)
    request = await signedInAs(app, 'Placement' + role, password)
  }
  const acceptance = await buildPlacementAcceptance(
    project, 2, fixture.proposal, actor, '2026-12-15T06:00:00.000Z',
  )
  const editor = randomUUID()
  await acquireLease(request, app, project, editor, 2)
  return {
    app, admin, request, actor, project, proposal: fixture.proposal, evidence, editor, endpoint,
    next: acceptance.project, decision: acceptance.decision, intent: acceptance.intent,
  }
}

async function storedPlacement(context) {
  const response = await context.admin(context.endpoint)
  assert.equal(response.status, 200)
  return response.json()
}

function placementMutation(context, overrides = {}) {
  return {
    method: 'PUT',
    headers: {
      'content-type': 'application/json', origin: context.app.url, 'x-studio-editor': context.editor,
      ...overrides.headers,
    },
    body: JSON.stringify({
      revision: 2, project: context.next, placement: context.intent,
      ...overrides.body,
    }),
  }
}

async function assertPlacementRejected(context, overrides = {}, statuses = [400, 409]) {
  const before = await storedPlacement(context)
  const response = await (overrides.request ?? context.request)(overrides.endpoint ?? context.endpoint,
    placementMutation(context, overrides))
  assert.ok(statuses.includes(response.status), `Expected ${statuses.join('/')}, received ${response.status}: ${await response.text()}`)
  assert.deepEqual(await storedPlacement(context), before)
  return response
}

async function resealedPlacement(context, change) {
  const project = structuredClone(context.next)
  const content = structuredClone(context.decision.content)
  await change(content, project)
  const decision = await sealSnapshot(content)
  project.engineering.placementDecisions = [decision]
  return {
    project,
    intent: {
      ...context.intent,
      decisionId: content.decisionId,
      proposalId: content.proposalId,
      inputDigest: content.inputDigest,
      decisionDigest: decision.digest,
    },
  }
}

for (const [role, pin] of [['Admin', true], ['Manager', false]]) {
  test(`placement Accept is atomic for ${role} with ${pin ? 'an existing' : 'an appended'} package pin`, async (t) => {
    const context = await placementApiContext(t, role, pin)
    const before = await storedPlacement(context)
    const response = await context.request(context.endpoint, placementMutation(context))
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), {
      revision: 3, updated: (await storedPlacement(context)).updated,
    })
    const saved = await storedPlacement(context)
    assert.equal(saved.revision, 3)
    assert.deepEqual(saved.project, context.next)
    assert.equal(saved.project.floors[0].devices.length, 3)
    assert.deepEqual(saved.project.floors[0].devices.slice(1), context.next.floors[0].devices.slice(1))
    assert.equal(saved.project.engineering.placementDecisions.length, 1)
    assert.equal(saved.project.engineering.placementDecisions[0].content.acceptedBy, context.actor)
    assert.equal(saved.project.engineering.placementDecisions[0].content.acceptedRevision, 3)
    assert.equal(before.project.floors[0].devices.length, 1)

    const activity = await (await context.admin(context.app.url + '/api/v1/activity')).json()
    const savedEvents = activity.events.filter((event) => event.subject === context.project.id &&
      event.event === 'Revision saved' && JSON.parse(event.detail).after === 3)
    const placementEvents = activity.events.filter((event) => event.subject === context.project.id &&
      event.event === 'Project smoke placement accepted')
    assert.equal(savedEvents.length, 1)
    assert.equal(placementEvents.length, 1)
    assert.deepEqual(JSON.parse(placementEvents[0].detail), {
      decisionId: context.decision.content.decisionId,
      before: 2,
      after: 3,
      package: {
        packageId: context.evidence.package.id,
        revision: context.evidence.package.revision,
        digest: context.evidence.package.digest,
      },
    })
    assert.equal(JSON.stringify(placementEvents[0]).includes('Synthetic Rectangular Placement Constraints'), false)
    assert.equal(JSON.stringify(placementEvents[0]).includes('acceptedPlan'), false)
  })
}

test('placement Accept enforces authentication, role, lease, Origin, and content type', async (t) => {
  const context = await placementApiContext(t)
  await assertPlacementRejected(context, { request: fetch }, [401])
  await assertPlacementRejected(context, { headers: { origin: 'https://other.invalid' } }, [403])
  await assertPlacementRejected(context, { headers: { 'content-type': 'text/plain' } }, [415])
  await assertPlacementRejected(context, { headers: { 'x-studio-editor': randomUUID() } }, [423])

  assert.equal((await context.request(context.endpoint + '/lease', {
    method: 'DELETE', headers: { origin: context.app.url, 'x-studio-editor': context.editor },
  })).status, 200)
  await acquireLease(context.request, context.app, context.project, randomUUID(), 2)
  await assertPlacementRejected(context, {}, [423])

  const user = await placementApiContext(t, 'User')
  await assertPlacementRejected(user, {}, [403])
})

test('placement Accept rejects stale and forged intents without changing stored bytes', async (t) => {
  const context = await placementApiContext(t)
  await assertPlacementRejected(context, {
    body: { revision: 1, placement: { ...context.intent, baseRevision: 1 } },
  }, [409])
  for (const placement of [
    { ...context.intent, decisionId: randomUUID() },
    { ...context.intent, proposalId: 'wrong-proposal' },
    { ...context.intent, baseRevision: 1 },
    { ...context.intent, inputDigest: '0'.repeat(64) },
    { ...context.intent, decisionDigest: '0'.repeat(64) },
  ]) {
    await assertPlacementRejected(context, { body: { placement } })
  }
  await assertPlacementRejected(context, {
    body: {
      placement: context.intent,
      upgrade: {
        kind: 'rules', packageId: context.evidence.package.id,
        fromRevision: 1, toRevision: 1,
        fromDigest: context.evidence.package.digest, toDigest: context.evidence.package.digest,
      },
    },
  }, [400])
})

test('placement Accept independently rejects resealed actor, revision, evidence, and invalid layouts', async (t) => {
  const context = await placementApiContext(t)
  for (const change of [
    (content) => { content.acceptedBy = 'Not the authenticated actor' },
    (content) => { content.acceptedRevision = 4 },
    (content) => { content.floorId = randomUUID() },
    (content) => { content.roomId = randomUUID() },
    (content) => {
      content.acceptedOutputs.points[0].plan = { x: '10000', y: '10000' }
      content.acceptedOutputs.points[0].local = { u: '1000', v: '1000' }
      content.devices[0].acceptedPlan = content.acceptedOutputs.points[0].plan
    },
    (content) => {
      content.acceptedOutputs.points = content.acceptedOutputs.points.slice(1)
      content.acceptedOutputs.count = 1
      content.devices = content.devices.slice(1)
    },
    (content) => {
      const duplicate = content.acceptedOutputs.points[1]
      content.acceptedOutputs.points[0].plan = duplicate.plan
      content.acceptedOutputs.points[0].local = duplicate.local
      content.devices[0].acceptedPlan = duplicate.plan
    },
  ]) {
    const forged = await resealedPlacement(context, change)
    if (forged.project.floors[0].devices.length === 3 && contentDevicesMatch(forged.project, forged.project.engineering.placementDecisions[0].content)) {
      syncForgedDevices(forged.project)
    }
    await assertPlacementRejected(context, { body: forged })
  }

  for (const gate of ['comparisons', 'reviews']) {
    const evidence = {
      ...context.evidence,
      [gate]: [{ ...context.evidence[gate][0], note: 'Client-forged synthetic review note' }],
    }
    const generated = await generateSmokeGrid({
      baseRevision: 2, floor: context.project.floors[0], room: context.project.floors[0].routes[0],
      evidence, codeProfile: context.project.engineering.codeProfile,
      ceiling: 'flat-smooth-unobstructed', proposalId: context.proposal.proposalId,
      generatedAt: context.proposal.generatedAt, generatedBy: context.proposal.generatedBy,
    })
    assert.equal(generated.kind, 'proposal')
    const forged = await buildPlacementAcceptance(
      context.project, 2, generated, context.actor, '2026-12-15T06:00:00.000Z',
    )
    await assertPlacementRejected(context, {
      body: { project: forged.project, placement: forged.intent },
    })
  }
})

function contentDevicesMatch(project, content) {
  return content.devices.every((entry) => project.floors[0].devices.some((device) => device.id === entry.deviceId))
}

function syncForgedDevices(project) {
  const content = project.engineering.placementDecisions[0].content
  project.floors[0].devices = [
    project.floors[0].devices[0],
    ...content.devices.map((entry) => ({
      id: entry.deviceId,
      label: project.floors[0].devices.find((device) => device.id === entry.deviceId)?.label ?? 'S-forged',
      kind: 'S', at: { x: Number(entry.acceptedPlan.x), y: Number(entry.acceptedPlan.y) },
      angle: 0, locked: false,
    })),
  ]
}

test('placement Accept requires the exact device and project diff', async (t) => {
  const context = await placementApiContext(t)
  const mutations = [
    (project) => { project.floors[0].devices[0].at.x = 901 },
    (project) => { project.floors[0].devices.pop() },
    (project) => { project.floors[0].devices.reverse() },
    (project) => { project.floors[0].devices.push({
      id: randomUUID(), label: 'S-extra', kind: 'S', at: { x: 800, y: 800 }, angle: 0, locked: false,
    }) },
    (project) => { project.floors[0].devices[1].at.x += 1 },
    (project) => { project.floors[0].width += 1 },
    (project) => { project.floors[0].routes[0].points[2].x = 401 },
    (project) => { project.floors[0].scale.feet = 11 },
    (project) => { project.engineering.codeProfile.adoptedEdition = 'Changed synthetic edition' },
    (project) => { project.engineering.rulePackages[0].digest = '0'.repeat(64) },
  ]
  for (const mutate of mutations) {
    const project = structuredClone(context.next)
    mutate(project)
    await assertPlacementRejected(context, { body: { project } })
  }

  const extra = structuredClone(context.next)
  extra.engineering.placementDecisions.push(await sealSnapshot({
    ...context.decision.content, decisionId: randomUUID(), proposalId: 'extra-proposal',
  }))
  await assertPlacementRejected(context, { body: { project: extra } })
})

test('normal saves and drafts cannot bypass placement intent, and revision zero cannot Accept', async (t) => {
  const context = await placementApiContext(t)
  await assertPlacementRejected(context, { body: { placement: undefined } }, [400])
  await assertPlacementRejected(context, {
    endpoint: context.endpoint + '/draft',
    body: { placement: context.intent },
    headers: { 'x-studio-sequence': '1' },
  }, [400])

  const id = randomUUID()
  const project = { ...structuredClone(context.next), id }
  const endpoint = context.app.url + '/api/v1/projects/' + id
  const response = await context.admin(endpoint, placementMutation(context, {
    body: { revision: 0, project, placement: context.intent },
  }))
  assert.ok([400, 403].includes(response.status))
  assert.equal((await context.admin(endpoint)).status, 404)
})


test('placement history survives unrelated saves without catalog packages and remains immutable', async (t) => {
  const app = await start(0, ':memory:')
  t.after(() => app.close())
  const admin = await signedIn(app)
  const { project, decision } = await acceptedPlacementFixture()
  const importedResponse = await admin(app.url + '/api/v1/projects/import', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify({ project }),
  })
  assert.equal(importedResponse.status, 200)
  const imported = (await importedResponse.json()).project
  const endpoint = app.url + '/api/v1/projects/' + imported.id
  const editor = randomUUID()
  await acquireLease(admin, app, imported, editor, 1)
  const ordinary = { ...imported, name: 'Unrelated synthetic edit' }
  assert.equal((await admin(endpoint, projectMutation(app, editor, 1, ordinary))).status, 200)
  const saved = await (await admin(endpoint)).json()
  assert.deepEqual(saved.project.engineering.placementDecisions, [decision])
  assert.deepEqual(await (await admin(app.url + '/api/v1/catalog/packages')).json(), [])

  await acquireLease(admin, app, imported, editor, 2)
  const changed = structuredClone(ordinary)
  changed.engineering.placementDecisions[0] = await sealSnapshot({
    ...decision.content, acceptedBy: 'A client rewriting history',
  })
  assert.equal((await admin(endpoint, projectMutation(app, editor, 2, changed))).status, 400)
  const after = await (await admin(endpoint)).json()
  assert.deepEqual(after, saved)
})
