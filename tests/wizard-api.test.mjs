import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { start } from '../server/api.ts'
import { AcceptanceLedger, acceptanceIntentDigest } from '../server/acceptanceLedger.ts'
import { projectSchema, makeProject } from '../shared/design.ts'
import {
  applyEquipmentCandidate,
  candidateDigest,
  equipmentCandidateSchema,
} from '../shared/equipment.ts'
import { routeMembershipDigest } from '../shared/wizardElectrical.ts'
import { buildPlacementEquipmentAcceptance } from '../shared/placementEquipment.ts'
import { createServer } from 'vite'
import { signedIn, signedInAs } from './local-user.mjs'
import { equipmentCatalog, equipmentProject } from './fixtures/equipment.mjs'
import {
  syntheticCatalogPackage,
  syntheticHs15,
  syntheticPanel,
} from './fixtures/m7-catalog.mjs'
import { combinedPlacementEquipmentFixture } from './fixtures/placement-decision.mjs'

const wizardIds = {
  floor: '22222222-2222-4222-8222-222222222222',
  route: '33333333-3333-4333-8333-333333333333',
  devices: [
    '44444444-4444-4444-8444-000000000001',
    '44444444-4444-4444-8444-000000000002',
    '44444444-4444-4444-8444-000000000003',
  ],
  selections: [
    '55555555-5555-4555-8555-000000000001',
    '55555555-5555-4555-8555-000000000002',
    '55555555-5555-4555-8555-000000000003',
  ],
}
const candidateTimestamp = '2026-12-19T12:30:00.000Z'
const pin = (pkg) => ({ packageId: pkg.id, revision: pkg.revision, digest: pkg.digest })

function existingProject() {
  const project = makeProject('SYNTHETIC M7 wizard API Equipment')
  const floor = project.floors[0]
  floor.id = wizardIds.floor
  floor.scale = { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 100, confirmed: true }
  floor.routes = [{
    id: wizardIds.route, label: 'SYNTHETIC API N1', locked: false, kind: 'NAC',
    points: [{ x: 0, y: 0 }, { x: 100, y: 0 }],
    circuit: {
      source: 'SYNTHETIC API route · Rev 1', wire: 'SYNTHETIC pair',
      ampacity: 3000, limit: 3000, extra: 0, ohms: 8, volts: 24, minimum: 16, radial: true,
    },
  }]
  floor.devices = wizardIds.devices.map((id, index) => ({
    id, label: `API existing HS ${index + 1}`, kind: 'HS',
    at: { x: 0.1 + index, y: 0.2 + index }, angle: 30, locked: index === 0,
    load: {
      standby: 1 + index, alarm: 2 + index, aux: 0, other: 0,
      nacMa: 30, slcMa: 0, addresses: 0, nac: wizardIds.route,
      source: 'API existing load · Rev 1',
    },
  }))
  project.worksheet = {
    standby: 60, alarm: 100, aux: 0, other: 50,
    hours: 24, minutes: 10, factor: 1.2, battery: 20, charger: 25,
    supplyLimit: 10000, auxLimit: 100, source: 'API existing worksheet · Rev 1',
  }
  project.engineering = { catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [] }
  return project
}

async function configuredCandidate(project, baseRevision, pkg = syntheticCatalogPackage, model = syntheticHs15) {
  const configuration = model.configurations[0]
  return {
    baseRevision,
    panel: { package: pin(pkg), modelId: syntheticPanel.id, modelRevision: 1 },
    route: {
      floorId: wizardIds.floor, routeId: wizardIds.route, kind: 'NAC',
      membershipDigest: await routeMembershipDigest(project, wizardIds.floor, wizardIds.route),
    },
    groups: [{
      id: 'api-configured-hs-15', package: pin(pkg),
      modelId: model.id, modelRevision: model.revision, intendedUse: 'NAC',
      settings: { ...configuration.settings },
      configuration: { id: configuration.id, revision: configuration.revision, digest: configuration.digest },
      modules: [], endOfLineConditions: [], deviceIds: wizardIds.devices.slice(0, 2),
    }],
  }
}

function mutation(app, editor, revision, project, extra = {}) {
  return {
    method: 'PUT',
    headers: { origin: app.url, 'content-type': 'application/json', 'x-studio-editor': editor },
    body: JSON.stringify({ revision, project, ...extra }),
  }
}

async function acquireLease(request, app, projectId, editor, revision) {
  const response = await request(app.url + '/api/v1/projects/' + projectId + '/lease', {
    method: 'POST',
    headers: { origin: app.url, 'x-studio-editor': editor, 'x-studio-revision': String(revision) },
  })
  assert.equal(response.status, 200, await response.text())
}

async function releaseLease(request, app, projectId, editor) {
  const response = await request(app.url + '/api/v1/projects/' + projectId + '/lease', {
    method: 'DELETE', headers: { origin: app.url, 'x-studio-editor': editor },
  })
  assert.equal(response.status, 200, await response.text())
}

async function importPackage(request, app, pkg) {
  const response = await request(app.url + '/api/v1/catalog/packages/import', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify(pkg),
  })
  const imported = await response.json()
  assert.equal(response.status, 200, JSON.stringify(imported))
  return imported
}

async function account(request, app, username, role, edit) {
  const password = randomUUID() + randomUUID()
  const created = await request(app.url + '/api/v1/accounts', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify({ username, password, role, create: false, edit }),
  })
  const createdBody = await created.json()
  assert.equal(created.status, 201, JSON.stringify(createdBody))
  let signed
  const client = async (...args) => {
    signed ??= await signedInAs(app, username, password)
    return signed(...args)
  }
  return { id: createdBody.id, password, request: client }
}

async function grant(admin, app, account, projectId, role = 'Manager', edit = true) {
  const response = await admin(app.url + '/api/v1/access', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify({
      id: account.id, role, create: false, edit, disabled: false, projects: [projectId],
    }),
  })
  assert.equal(response.status, 200, await response.text())
}

async function disposableService(t) {
  const directory = mkdtempSync(join(tmpdir(), 'wizard-api-'))
  const path = join(directory, 'studio.sqlite')
  let app = await start(0, path, Date.now, undefined, undefined, join(directory, 'catalog.sqlite'))
  t.after(async () => { if (app) await app.close() })
  return {
    path,
    directory,
    get app() { return app },
    async close() { await app.close(); app = undefined },
    async restart() {
      app = await start(0, path, Date.now, undefined, undefined, join(directory, 'catalog.sqlite'))
      return app
    },
  }
}

async function prepareEquipment(t, { manager = true } = {}) {
  const service = await disposableService(t)
  const app = service.app
  const admin = await signedIn(app)
  const adminId = (await (await admin(app.url + '/api/v1/session')).json()).user.id
  const seed = await combinedPlacementEquipmentFixture({ baseRevision: 1, actor: adminId })
  const pkg = await importPackage(admin, app, seed.pkg)
  const model = pkg.models.find((item) => item.id === syntheticHs15.id)
  const before = projectSchema.parse(existingProject())
  const endpoint = app.url + '/api/v1/projects/' + before.id
  const setupEditor = randomUUID()
  assert.equal((await admin(endpoint, mutation(app, setupEditor, 0, before))).status, 200)
  let request = admin
  let actor = adminId
  let managerAccount
  if (manager) {
    managerAccount = await account(admin, app, 'WizardManager' + randomUUID().slice(0, 8), 'Manager', true)
    await grant(admin, app, managerAccount, before.id)
    request = managerAccount.request
    actor = managerAccount.id
  }
  const candidate = await configuredCandidate(before, 1, pkg, model)
  const selectionIdentities = [
    { target: { kind: 'worksheet', id: before.id }, selectionId: wizardIds.selections[0] },
    ...wizardIds.devices.slice(0, 2).map((id, index) => ({
      target: { kind: 'device', id }, selectionId: wizardIds.selections[index + 1],
    })),
  ]
  const applied = await applyEquipmentCandidate({
    project: before, candidate, packages: [pkg], actor,
    identities: { selectionIdentities, candidateTimestamp },
  })
  const intent = {
    kind: 'equipment', acceptanceId: randomUUID(), baseRevision: 1,
    candidateDigest: await candidateDigest(candidate), candidate, selectionIdentities, candidateTimestamp,
  }
  const editor = randomUUID()
  await acquireLease(request, app, before.id, editor, 1)
  return {
    service, app, admin, request, actor, managerAccount, before, after: applied.project,
    intent, endpoint, editor, projectId: before.id,
  }
}

function combinedInput(fixture) {
  return {
    project: fixture.project,
    proposal: fixture.proposal,
    candidate: fixture.candidate,
    packages: fixture.packages,
    actor: fixture.actor,
    acceptanceId: fixture.acceptanceId,
    decisionId: fixture.decisionId,
    deviceIds: fixture.deviceIds,
    selectionIdentities: fixture.selectionIdentities,
    candidateTimestamp: fixture.candidateTimestamp,
  }
}

async function prepareCombined(t) {
  const service = await disposableService(t)
  const app = service.app
  const admin = await signedIn(app)
  const actor = (await (await admin(app.url + '/api/v1/session')).json()).user.id
  const seed = await combinedPlacementEquipmentFixture({ baseRevision: 2, actor })
  const published = {}
  for (const pkg of [seed.evidence.package, seed.pkg]) published[pkg.kind] = await importPackage(admin, app, pkg)
  const attestations = { comparisons: [], reviews: [] }
  for (const row of [...seed.evidence.comparisons, ...seed.evidence.reviews]) {
    const response = await admin(app.url +
      `/api/v1/catalog/packages/rules/${seed.evidence.package.id}/${seed.evidence.package.revision}/attestations`, {
      method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
      body: JSON.stringify({
        digest: row.digest, reviewer: row.reviewer, subjectDigest: row.subjectDigest,
        scope: row.scope, decision: row.decision, note: row.note, gate: row.gate,
      }),
    })
    const attested = await response.json()
    assert.equal(response.status, 200, JSON.stringify(attested))
    attestations[row.gate === 'G3' ? 'comparisons' : 'reviews'].push(attested)
  }
  const managerAccount = await account(admin, app, 'CombinedManager' + randomUUID().slice(0, 8), 'Manager', true)
  const fixture = await combinedPlacementEquipmentFixture({
    baseRevision: 2, actor, pkg: published.catalog,
    model: published.catalog.models.find((model) => model.id === seed.model.id),
    evidence: { package: published.rules, ...attestations },
  })
  const endpoint = app.url + '/api/v1/projects/' + fixture.project.id
  const setupEditor = randomUUID()
  const initial = structuredClone(fixture.project)
  delete initial.engineering
  delete initial.floors[0].routes[0].geometryConfirmation
  assert.equal((await admin(endpoint, mutation(app, setupEditor, 0, initial))).status, 200)
  await acquireLease(admin, app, fixture.project.id, setupEditor, 1)
  assert.equal((await admin(endpoint, mutation(app, setupEditor, 1, fixture.project))).status, 200)
  await releaseLease(admin, app, fixture.project.id, setupEditor)
  await grant(admin, app, managerAccount, fixture.project.id)
  const request = managerAccount.request
  fixture.actor = managerAccount.id
  const accepted = await buildPlacementEquipmentAcceptance(combinedInput(fixture))
  const editor = randomUUID()
  await acquireLease(request, app, fixture.project.id, editor, 2)
  return {
    service, app, admin, request, managerAccount, fixture, accepted,
    intent: accepted.intent, before: fixture.project, after: accepted.project,
    endpoint, editor, projectId: fixture.project.id,
  }
}

async function acceptance(request, context, id = context.intent.acceptanceId) {
  return request(context.app.url + '/api/v1/projects/' + context.projectId + '/acceptances/' + id)
}

async function stored(request, context) {
  const response = await request(context.endpoint)
  assert.equal(response.status, 200)
  return response.json()
}

async function revisionCount(request, context) {
  const response = await request(context.endpoint + '/history')
  assert.equal(response.status, 200)
  return (await response.json()).length
}

function database(path) {
  const db = new DatabaseSync(path)
  db.prepare('ATTACH DATABASE ? AS identity').run(path + '.accounts.sqlite')
  return db
}

function projectRows(path, projectId) {
  const db = database(path)
  try {
    return db.prepare('SELECT revision,updated,snapshot FROM projects WHERE id=? ORDER BY revision').all(projectId)
  } finally {
    db.close()
  }
}

test('Manager commits existing-device wizard Equipment once, exposes acceptance status and preserves the committed replay', async (t) => {
  const context = await prepareEquipment(t)
  const { request, app, endpoint, editor, before, after, intent } = context
  assert.deepEqual(await (await acceptance(request, context)).json(), { state: 'absent' })
  const command = mutation(app, editor, 1, after, { equipment: intent })
  const first = await request(endpoint, command)
  const saved = await first.json()
  assert.equal(first.status, 200, JSON.stringify(saved))
  assert.equal(saved.revision, 2)
  assert.deepEqual(await (await acceptance(request, context)).json(), {
    state: 'committed', revision: 2, updated: saved.updated,
  })
  const committed = await stored(request, context)
  assert.deepEqual(committed.project, after)
  assert.equal(committed.project.engineering.calculationRuns.length, 0)
  assert.equal(committed.project.engineering.placementDecisions, undefined)
  assert.equal(committed.project.floors[0].devices.length, before.floors[0].devices.length)
  assert.equal(committed.project.engineering.selections.length, 3)
  assert.equal(await revisionCount(request, context), 2)

  const replay = await request(endpoint, command)
  assert.equal(replay.status, 200)
  assert.deepEqual(await replay.json(), saved)
  assert.deepEqual(await stored(request, context), committed)
  assert.equal(await revisionCount(request, context), 2)

  const changed = await request(endpoint, mutation(app, editor, 1, after, {
    equipment: { ...intent, candidateTimestamp: '2026-12-19T12:30:01.000Z' },
  }))
  assert.equal(changed.status, 409)
  assert.deepEqual(await stored(request, context), committed)

  const events = await (await context.admin(app.url + '/api/v1/activity')).json()
  const success = events.events.find((event) => event.event === 'Revision saved' && event.subject === context.projectId)
  const detail = JSON.parse(success.detail)
  assert.equal(detail.acceptanceId, intent.acceptanceId)
  assert.equal(detail.intentDigest, await acceptanceIntentDigest(intent))
  assert.equal(detail.before, 1)
  assert.equal(detail.after, 2)
})

test('Manager commits generated placementEquipment once without a run and concurrent same-ID requests cannot duplicate it', async (t) => {
  const context = await prepareCombined(t)
  const { request, app, endpoint, editor, before, after, intent } = context
  const command = mutation(app, editor, 2, after, { placementEquipment: intent })
  const responses = await Promise.all([request(endpoint, command), request(endpoint, command)])
  const bodies = await Promise.all(responses.map(async (response) => ({ status: response.status, body: await response.json() })))
  const success = bodies.find((result) => result.status === 200)
  assert.ok(success, JSON.stringify(bodies))
  assert.equal(success.body.revision, 3)
  assert.ok(bodies.every((result) => result.status === 200 || result.status === 202), JSON.stringify(bodies))
  const committed = await stored(request, context)
  assert.deepEqual(committed.project, after)
  assert.equal(committed.revision, 3)
  assert.equal(committed.project.engineering.calculationRuns.length, 0)
  assert.equal(committed.project.engineering.placementDecisions.length, 1)
  assert.equal(committed.project.floors[0].devices.length,
    before.floors[0].devices.length + context.fixture.deviceIds.length)
  assert.equal(await revisionCount(request, context), 3)
  assert.deepEqual(await (await acceptance(request, context)).json(), {
    state: 'committed', revision: 3, updated: success.body.updated,
  })

  const replay = await request(endpoint, command)
  assert.equal(replay.status, 200)
  assert.deepEqual(await replay.json(), success.body)
  assert.deepEqual(await stored(request, context), committed)
  assert.equal(await revisionCount(request, context), 3)
})

test('User, read-only and invisible accounts cannot create or inspect acceptance evidence or change project bytes', async (t) => {
  const context = await prepareEquipment(t, { manager: false })
  const { admin, app, endpoint, editor, after, intent, projectId } = context
  const editableUser = await account(admin, app, 'WizardUser' + randomUUID().slice(0, 8), 'User', true)
  const viewer = await account(admin, app, 'WizardViewer' + randomUUID().slice(0, 8), 'User', false)
  const outsider = await account(admin, app, 'WizardOutsider' + randomUUID().slice(0, 8), 'Manager', true)
  await grant(admin, app, editableUser, projectId, 'User', true)
  await grant(admin, app, viewer, projectId, 'User', false)
  const beforeRows = projectRows(context.service.path, projectId)
  for (const [name, account, expectedWrite, expectedRead] of [
    ['editable User', editableUser, 403, 200],
    ['read-only User', viewer, 403, 200],
    ['invisible Manager', outsider, 404, 404],
  ]) {
    await t.test(name, async () => {
      const response = await account.request(endpoint, mutation(app, editor, 1, after, { equipment: intent }))
      assert.equal(response.status, expectedWrite)
      const body = await response.json()
      assert.ok(!JSON.stringify(body).includes(intent.acceptanceId))
      assert.ok(!JSON.stringify(body).includes(after.name))
      const query = await acceptance(account.request, context)
      assert.equal(query.status, expectedRead)
      if (expectedRead === 200) assert.deepEqual(await query.json(), { state: 'absent' })
      assert.deepEqual(projectRows(context.service.path, projectId), beforeRows)
      assert.equal(await revisionCount(admin, context), 1)
    })
  }
  assert.deepEqual(await (await acceptance(admin, context)).json(), { state: 'absent' })
})

test('transport, staging, role and lease denials do not register an acceptance', async (t) => {
  const context = await prepareEquipment(t)
  const { request, app, endpoint, editor, after, intent } = context
  const cases = [
    ['wrong Origin', endpoint, mutation(app, editor, 1, after, { equipment: intent }), 403,
      { origin: 'https://attacker.invalid' }],
    ['wrong content type', endpoint, mutation(app, editor, 1, after, { equipment: intent }), 415,
      { 'content-type': 'text/plain' }],
    ['revision zero', endpoint, mutation(app, editor, 0, after, { equipment: intent }), 400, {}],
    ['staging', endpoint + '/draft', mutation(app, editor, 1, after, { equipment: intent }), 400,
      { 'x-studio-sequence': '1' }],
  ]
  for (const [name, target, init, expected, headers] of cases) {
    await t.test(name, async () => {
      const response = await request(target, { ...init, headers: { ...init.headers, ...headers } })
      assert.equal(response.status, expected)
      assert.deepEqual(await (await acceptance(request, context)).json(), { state: 'absent' })
      assert.equal((await stored(request, context)).revision, 1)
    })
  }
  await releaseLease(request, app, context.projectId, editor)
  const lost = await request(endpoint, mutation(app, editor, 1, after, { equipment: intent }))
  assert.equal(lost.status, 423)
  assert.deepEqual(await (await acceptance(request, context)).json(), { state: 'absent' })
  assert.equal((await stored(request, context)).revision, 1)
})

test('stale base and invalid output are known pre-commit rejections with exact stored-byte and history preservation', async (t) => {
  const context = await prepareEquipment(t)
  const { request, app, endpoint, editor, after, intent } = context
  const beforeRows = projectRows(context.service.path, context.projectId)
  const staleIntent = {
    ...intent, acceptanceId: randomUUID(), baseRevision: 2,
    candidate: { ...intent.candidate, baseRevision: 2 },
  }
  const stale = await request(endpoint, mutation(app, editor, 1, after, { equipment: staleIntent }))
  assert.ok([400, 409].includes(stale.status))
  assert.equal((await acceptance(request, context, staleIntent.acceptanceId)).status, 200)
  assert.deepEqual(projectRows(context.service.path, context.projectId), beforeRows)
  assert.equal(await revisionCount(request, context), 1)

  const invalid = await request(endpoint, mutation(app, editor, 1, { ...after, name: 'SYNTHETIC forged API rename' }, {
    equipment: intent,
  }))
  assert.equal(invalid.status, 400)
  assert.deepEqual(await (await acceptance(request, context)).json(), {
    state: 'rejected', code: 'validation-failed', message: 'The acceptance request or evidence is invalid.',
  })
  assert.deepEqual(projectRows(context.service.path, context.projectId), beforeRows)
  assert.equal(await revisionCount(request, context), 1)
  const events = await (await context.admin(app.url + '/api/v1/activity')).json()
  assert.equal(events.events.filter((event) => event.event === 'Revision saved' && event.subject === context.projectId).length, 1)

  const retry = await request(endpoint, mutation(app, editor, 1, after, { equipment: intent }))
  assert.equal(retry.status, 200, await retry.text())
  assert.equal((await stored(request, context)).revision, 2)
  const conflict = await request(endpoint, mutation(app, editor, 1, after, {
    equipment: { ...intent, candidateTimestamp: '2026-12-19T12:30:01.000Z' },
  }))
  assert.equal(conflict.status, 409)
  assert.equal((await stored(request, context)).revision, 2)
})

test('strict combined mutual exclusion covers every intent family and wizard Equipment requires its acceptance identity', async (t) => {
  const context = await prepareCombined(t)
  const { request, app, endpoint, editor, after, intent, accepted } = context
  const placement = {
    decisionId: accepted.decision.content.decisionId,
    proposalId: accepted.decision.content.proposalId,
    baseRevision: 2,
    inputDigest: accepted.decision.content.inputDigest,
    decisionDigest: accepted.decision.digest,
  }
  const equipment = {
    baseRevision: 2, candidateDigest: intent.equipmentDigest, candidate: intent.equipment,
  }
  const upgrade = {
    kind: 'catalog', packageId: context.fixture.pkg.id, fromRevision: 1, toRevision: 2,
    fromDigest: 'a'.repeat(64), toDigest: 'b'.repeat(64),
  }
  const survey = { baseRevision: 2, surveyDigest: 'c'.repeat(64) }
  for (const [name, extra] of Object.entries({ placement, equipment, survey, upgrade })) {
    await t.test('placementEquipment + ' + name, async () => {
      const response = await request(endpoint, mutation(app, editor, 2, after, {
        placementEquipment: intent, [name]: extra,
      }))
      assert.equal(response.status, 400)
      assert.deepEqual(await (await acceptance(request, context)).json(), { state: 'absent' })
      assert.equal((await stored(request, context)).revision, 2)
    })
  }
  const equipmentContext = await prepareEquipment(t)
  const legacyWithWizardFields = {
    ...equipmentContext.intent,
    placement: {
      decisionId: randomUUID(), proposalId: 'mixed-equipment', baseRevision: 1,
      inputDigest: 'd'.repeat(64), decisionDigest: 'e'.repeat(64),
    },
  }
  const mixedEquipment = await equipmentContext.request(equipmentContext.endpoint,
    mutation(equipmentContext.app, equipmentContext.editor, 1, equipmentContext.after, { equipment: legacyWithWizardFields }))
  assert.equal(mixedEquipment.status, 400)
  const missingId = { ...equipmentContext.intent }
  delete missingId.acceptanceId
  const noIdentity = await equipmentContext.request(equipmentContext.endpoint,
    mutation(equipmentContext.app, equipmentContext.editor, 1, equipmentContext.after, { equipment: missingId }))
  assert.equal(noIdentity.status, 400)
  assert.equal((await stored(equipmentContext.request, equipmentContext)).revision, 1)
})

test('restart recovery exposes retryable and committed states before identical same-ID writes', async (t) => {
  const context = await prepareEquipment(t, { manager: false })
  const { editor, after, intent, service } = context
  await context.service.close()
  const db = database(service.path)
  const ledger = new AcceptanceLedger(db)
  assert.deepEqual(ledger.begin({
    projectId: context.projectId, acceptanceId: intent.acceptanceId,
    kind: 'equipment', intentDigest: await acceptanceIntentDigest(intent),
  }), { action: 'execute' })
  db.close()
  const restarted = await service.restart()
  context.app = restarted
  context.endpoint = restarted.url + '/api/v1/projects/' + context.projectId
  const recoveredRequest = await signedIn(restarted)
  context.request = recoveredRequest
  assert.deepEqual(await (await acceptance(recoveredRequest, context)).json(), {
    state: 'retryable', code: 'acceptance-interrupted',
  })
  await acquireLease(recoveredRequest, restarted, context.projectId, editor, 1)
  const retry = await recoveredRequest(context.endpoint, mutation(restarted, editor, 1, after, { equipment: intent }))
  const saved = await retry.json()
  assert.equal(retry.status, 200, JSON.stringify(saved))
  assert.equal(saved.revision, 2)
  await context.service.close()

  const committedDb = database(service.path)
  committedDb.prepare(
    "UPDATE identity.acceptances SET state='pending',recovery='awaiting-executor',revision=NULL,updated=NULL WHERE project=? AND acceptance_id=?",
  ).run(context.projectId, intent.acceptanceId)
  committedDb.close()
  const committedApp = await service.restart()
  context.app = committedApp
  context.endpoint = committedApp.url + '/api/v1/projects/' + context.projectId
  const committedRequest = await signedIn(committedApp)
  context.request = committedRequest
  assert.deepEqual(await (await acceptance(committedRequest, context)).json(), {
    state: 'committed', revision: 2, updated: saved.updated,
  })
  await acquireLease(committedRequest, committedApp, context.projectId, editor, 2)
  const replay = await committedRequest(context.endpoint, mutation(committedApp, editor, 1, after, { equipment: intent }))
  assert.equal(replay.status, 200)
  assert.deepEqual(await replay.json(), saved)
  assert.equal((await stored(committedRequest, context)).revision, 2)
})

test('pending state is returned without execution and changed kind or digest conflicts without a revision', async (t) => {
  const context = await prepareEquipment(t)
  const { request, app, endpoint, editor, after, intent } = context
  const db = database(context.service.path)
  const ledger = new AcceptanceLedger(db)
  assert.deepEqual(ledger.begin({
    projectId: context.projectId, acceptanceId: intent.acceptanceId,
    kind: 'equipment', intentDigest: await acceptanceIntentDigest(intent),
  }), { action: 'execute' })
  db.close()
  const pending = await request(endpoint, mutation(app, editor, 1, after, { equipment: intent }))
  assert.equal(pending.status, 202)
  assert.deepEqual(await pending.json(), {
    acceptance: { state: 'pending', recovery: 'awaiting-executor' },
  })
  assert.equal((await stored(request, context)).revision, 1)
  const changed = await request(endpoint, mutation(app, editor, 1, after, {
    equipment: { ...intent, candidateTimestamp: '2026-12-19T12:30:01.000Z' },
  }))
  assert.equal(changed.status, 409)
  const wrongKind = structuredClone(intent)
  wrongKind.kind = 'placementEquipment'
  const kindConflict = await request(endpoint, mutation(app, editor, 1, after, { placementEquipment: wrongKind }))
  assert.equal(kindConflict.status, 400)
  assert.equal((await stored(request, context)).revision, 1)
})

test('a valid combined intent cannot reuse an Equipment acceptance ID under another kind', async (t) => {
  const context = await prepareCombined(t)
  const db = database(context.service.path)
  const ledger = new AcceptanceLedger(db)
  assert.deepEqual(ledger.begin({
    projectId: context.projectId, acceptanceId: context.intent.acceptanceId,
    kind: 'equipment', intentDigest: 'f'.repeat(64),
  }), { action: 'execute' })
  db.close()
  const response = await context.request(context.endpoint,
    mutation(context.app, context.editor, 2, context.after, { placementEquipment: context.intent }))
  assert.equal(response.status, 409)
  assert.equal((await stored(context.request, context)).revision, 2)
  assert.deepEqual(await (await acceptance(context.request, context)).json(), {
    state: 'pending', recovery: 'awaiting-executor',
  })
})

test('legacy Equipment remains on its original API contract without acceptanceId', async (t) => {
  const service = await disposableService(t)
  const app = service.app
  const request = await signedIn(app)
  const actor = (await (await request(app.url + '/api/v1/session')).json()).user.id
  const pkg = await importPackage(request, app, await equipmentCatalog())
  const before = projectSchema.parse({ ...equipmentProject(), engineering: undefined })
  const candidate = equipmentCandidateSchema.parse({
    baseRevision: 1,
    panel: { package: pin(pkg), modelId: 'test-panel-1', modelRevision: 1 },
    groups: [
      {
        id: 'legacy-hs', package: pin(pkg), modelId: 'test-hs-a', modelRevision: 1, intendedUse: 'NAC',
        settings: { waveform: 'filtered-dc', candela: '15', tone: 'continuous', mode: 'audible-visual', sync: 'off', voltage: '24' },
        modules: [], endOfLineConditions: [], deviceIds: before.floors[0].devices.filter((device) => device.kind === 'HS').map((device) => device.id),
      },
      {
        id: 'legacy-slc', package: pin(pkg), modelId: 'test-slc-1', modelRevision: 1, intendedUse: 'SLC',
        settings: { waveform: 'filtered-dc', candela: '15', tone: 'continuous', mode: 'audible-visual', sync: 'off', voltage: '24' },
        modules: [], endOfLineConditions: [], deviceIds: before.floors[0].devices.filter((device) => device.kind === 'S').map((device) => device.id),
      },
    ],
  })
  const applied = await applyEquipmentCandidate({ project: before, candidate, packages: [pkg], actor })
  const intent = { baseRevision: 1, candidateDigest: await candidateDigest(candidate), candidate }
  const endpoint = app.url + '/api/v1/projects/' + before.id
  const editor = randomUUID()
  assert.equal((await request(endpoint, mutation(app, editor, 0, before))).status, 200)
  await acquireLease(request, app, before.id, editor, 1)
  const response = await request(endpoint, mutation(app, editor, 1, applied.project, { equipment: intent }))
  const result = await response.json()
  assert.equal(response.status, 200, JSON.stringify(result))
  assert.equal(result.revision, 2)
  const status = await request(endpoint + '/acceptances/' + randomUUID())
  assert.equal(status.status, 200)
  assert.deepEqual(await status.json(), { state: 'absent' })
})

test('save emits placementEquipment explicitly and preserves legacy intent detection', async (t) => {
  const vite = await createServer({
    root: process.cwd(), appType: 'custom', logLevel: 'silent', server: { middlewareMode: true },
  })
  t.after(() => vite.close())
  const { save } = await vite.ssrLoadModule('/src/ui.tsx')
  const fixture = await combinedPlacementEquipmentFixture()
  const accepted = await buildPlacementEquipmentAcceptance(combinedInput(fixture))
  const calls = []
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    calls.push({ path, init })
    return new Response(JSON.stringify({ revision: 3, updated: candidateTimestamp }), {
      status: 200, headers: { 'content-type': 'application/json' },
    })
  })
  await save(accepted.project, 2, 'editor-id', accepted.intent)
  const command = JSON.parse(calls[0].init.body)
  assert.deepEqual(command.placementEquipment, accepted.intent)
  assert.equal(command.placement, undefined)
  assert.equal(command.equipment, undefined)

  const legacy = {
    baseRevision: 2, candidateDigest: accepted.intent.equipmentDigest, candidate: accepted.intent.equipment,
  }
  await save(accepted.project, 2, 'editor-id', legacy)
  const legacyCommand = JSON.parse(calls[1].init.body)
  assert.deepEqual(legacyCommand.equipment, legacy)
  assert.equal(legacyCommand.placementEquipment, undefined)
})
