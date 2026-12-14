import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { start } from '../server/api.ts'
import { contentDigest } from '../shared/canonical.ts'
import { makeProject } from '../shared/design.ts'
import { sealSnapshot } from '../shared/engineering.ts'
import { buildProjectUpgrade } from '../shared/upgrades.ts'
import { createCalculationRun } from '../src/engineeringActions.ts'
import { signedIn, signedInAs } from './local-user.mjs'
import { syntheticAppliancePackage } from './fixtures/catalog.mjs'

const oldModel = syntheticAppliancePackage.models[0]
const oldWithoutDigest = { ...syntheticAppliancePackage, models: [oldModel] }
const oldPackage = { ...oldWithoutDigest, digest: await contentDigest(oldWithoutDigest) }
const correctedWithoutDigest = {
  ...oldWithoutDigest,
  revision: 2,
  models: [{
    ...oldModel,
    revision: 2,
    facts: oldModel.facts.map((fact) => ({
      ...fact,
      revision: 2,
      value: '600',
      verification: 'source-checked',
      verifier: 'Reviewer B',
      verifiedAt: '2026-12-13T01:00:00.000Z',
      supersedes: { id: fact.id, revision: fact.revision },
    })),
  }],
}
const correctedPackage = {
  ...correctedWithoutDigest,
  digest: await contentDigest(correctedWithoutDigest),
}
const ruleWithoutDigest = {
  id: 'studio.current', packageId: 'studio.electrical', revision: 1,
  title: 'Synthetic sourced continuous reserve', kind: 'studio-policy',
  operation: 'continuous-capacity', operationVersion: 1,
  inputs: {
    used: { type: 'decimal', unit: 'mA', sourceRequired: true },
    limit: { type: 'decimal', unit: 'mA', sourceRequired: false },
  },
  applicability: { op: 'always' }, exceptions: [], unresolvedConditions: [],
  threshold: { output: 'remaining', comparison: 'gte', value: '0' },
  explanation: 'Synthetic Studio policy only.', sourceLocators: [], professionalReview: 'none',
  verification: 'source-checked', jurisdiction: null, adoptedEdition: null, amendments: [],
  effectiveApplicability: null, sourceFactIds: ['synthetic-current'],
}
const rule = { ...ruleWithoutDigest, digest: await contentDigest(ruleWithoutDigest) }
const ruleEnvelope = {
  kind: 'rules', id: rule.packageId, revision: 1, definitions: [rule], codeProfile: null,
  createdAt: '2026-12-13T00:00:00.000Z', createdBy: 'Fixture',
  reason: 'Synthetic upgrade API fixture', rollbackOf: null,
}
const rulePackage = { ...ruleEnvelope, digest: await contentDigest(ruleEnvelope) }

function mutation(app, body, method = 'POST', editor) {
  return {
    method,
    headers: {
      origin: app.url,
      'content-type': 'application/json',
      ...(editor ? { 'x-studio-editor': editor } : {}),
    },
    body: JSON.stringify(body),
  }
}

async function lease(fetch, app, project, editor, revision) {
  const response = await fetch(app.url + '/api/v1/projects/' + project.id + '/lease', {
    method: 'POST',
    headers: { origin: app.url, 'x-studio-editor': editor, 'x-studio-revision': String(revision) },
  })
  assert.equal(response.status, 200)
}

async function release(fetch, app, project, editor) {
  const response = await fetch(app.url + '/api/v1/projects/' + project.id + '/lease/release', {
    method: 'POST', headers: { origin: app.url }, body: editor,
  })
  assert.equal(response.status, 200)
}

async function accountId(fetch, app, username) {
  const accounts = await (await fetch(app.url + '/api/v1/accounts')).json()
  return accounts.find((account) => account.username === username).id
}

async function comparisonInput(project, revision = 2) {
  return {
    projectId: project.id, projectRevision: revision, kind: 'catalog', packageId: oldPackage.id,
    fromRevision: 1, toRevision: 2,
  }
}

test('read-only comparison, explicit authorized upgrade, history restoration and independent rollback', async (t) => {
  let now = Date.now()
  const app = await start(0, ':memory:', () => now)
  t.after(() => app.close())
  const admin = await signedIn(app)
  const adminId = (await (await admin(app.url + '/api/v1/session')).json()).user.id
  const managerPassword = randomUUID() + randomUUID()
  const viewerPassword = randomUUID() + randomUUID()
  assert.equal((await admin(app.url + '/api/v1/accounts', mutation(app, {
    username: 'ManagerLogin', password: managerPassword, role: 'Manager', create: false, edit: true,
  }))).status, 201)
  assert.equal((await admin(app.url + '/api/v1/accounts', mutation(app, {
    username: 'ViewerLogin', password: viewerPassword, role: 'User', create: false, edit: false,
  }))).status, 201)
  const managerId = await accountId(admin, app, 'ManagerLogin')
  const viewerId = await accountId(admin, app, 'ViewerLogin')

  for (const published of [oldPackage, correctedPackage, rulePackage]) {
    assert.equal((await admin(app.url + '/api/v1/catalog/packages/import', mutation(app, published))).status, 200)
  }
  const project = makeProject('Upgrade API fixture')
  const endpoint = app.url + '/api/v1/projects/' + project.id
  assert.equal((await admin(endpoint, mutation(app, { revision: 0, project }, 'PUT'))).status, 200)
  for (const [id, edit, projects] of [
    [managerId, true, [project.id]],
    [viewerId, false, [project.id]],
  ]) {
    assert.equal((await admin(app.url + '/api/v1/access', mutation(app, {
      id, role: edit ? 'Manager' : 'User', create: false, edit, disabled: false, projects,
    }))).status, 200)
  }
  const manager = await signedInAs(app, 'ManagerLogin', managerPassword)
  const viewer = await signedInAs(app, 'ViewerLogin', viewerPassword)

  const pin = { packageId: oldPackage.id, revision: 1, digest: oldPackage.digest }
  const rulePin = { packageId: rulePackage.id, revision: 1, digest: rulePackage.digest }
  const selection = await sealSnapshot({
    selectionId: 'api-upgrade-selection', package: pin, model: oldModel,
    sources: oldPackage.sources, compatibility: [],
    target: { kind: 'worksheet', id: project.id },
    appliedFields: [{ path: 'worksheet.nacMa', factId: 'synthetic-current', previousValue: null, previousSource: null }],
    appliedAt: '2026-12-13T00:00:00.000Z', appliedBy: 'Fixture',
  })
  const context = {
    catalogPackages: [pin], rulePackages: [rulePin],
    selections: [{ selectionId: selection.content.selectionId, digest: selection.digest }],
    models: [{ id: oldModel.id, revision: oldModel.revision }],
    facts: [{ id: oldModel.facts[0].id, revision: oldModel.facts[0].revision }],
    sources: [oldModel.facts[0].source.digest], assertions: [], settings: { candela: '15', waveform: 'filtered-dc' },
    assignments: [], routes: [], calibration: [], codeProfile: null,
    operationVersions: ['continuous-capacity@1'],
  }
  const manualOverrides = [{
    path: 'limit', value: { value: '1900', unit: 'mA', verification: 'unverified' },
    reason: 'Keep independent manual input during API upgrade',
  }]
  const engineering = {
    catalogPackages: [pin], rulePackages: [rulePin], selections: [selection], calculationRuns: [],
  }
  const run = await createCalculationRun({
    project: { ...project, engineering }, actor: adminId, context,
    inputs: {
      used: { value: '500', unit: 'mA', verification: 'source-checked', factId: 'synthetic-current' },
      limit: { value: '2000', unit: 'mA', verification: 'unverified' },
    },
    units: { used: 'mA', limit: 'mA' }, ruleDefinitions: [rule], sourceFacts: [oldModel.facts[0]],
    manualOverrides, assumptions: ['Synthetic API fixture'],
  })
  engineering.calculationRuns = [run]
  const initialProject = { ...project, engineering }
  const initialEditor = randomUUID()
  await lease(admin, app, project, initialEditor, 1)
  const initialSave = await admin(endpoint, mutation(app, {
    revision: 1, project: initialProject,
  }, 'PUT', initialEditor))
  assert.equal(initialSave.status, 200, await initialSave.text())
  await release(admin, app, project, initialEditor)

  const beforeLatest = JSON.stringify(await (await admin(endpoint)).json())
  const beforeOriginal = JSON.stringify(await (await admin(endpoint + '/1')).json())
  const beforeHistory = await (await admin(endpoint + '/history')).json()
  const compare = await admin(app.url + '/api/v1/catalog/compare', mutation(app, await comparisonInput(project)))
  assert.equal(compare.status, 200)
  const comparison = await compare.json()
  assert.equal(comparison.projectRevision, 2)
  assert.equal(comparison.oldPin.digest, oldPackage.digest)
  assert.equal(comparison.newPin.digest, correctedPackage.digest)
  assert.equal(comparison.findings.changed[0].before.outcome, 'Pass')
  assert.equal(comparison.findings.changed[0].after.outcome, 'Requires Professional Review')
  assert.ok(comparison.limitations.length > 0)
  assert.equal(JSON.stringify(await (await admin(endpoint)).json()), beforeLatest)
  assert.equal(JSON.stringify(await (await admin(endpoint + '/1')).json()), beforeOriginal)
  assert.deepEqual(await (await admin(endpoint + '/history')).json(), beforeHistory)
  assert.equal((await viewer(app.url + '/api/v1/catalog/compare', mutation(app, await comparisonInput(project)))).status, 200)
  assert.equal((await admin(app.url + '/api/v1/catalog/compare', mutation(app, await comparisonInput(project, 1)))).status, 409)
  assert.equal((await admin(app.url + '/api/v1/catalog/compare', mutation(app, {
    ...await comparisonInput(project), projectId: randomUUID(),
  }))).status, 404)
  assert.equal((await admin(app.url + '/api/v1/catalog/compare', {
    ...mutation(app, await comparisonInput(project)), headers: { origin: 'https://other.invalid', 'content-type': 'application/json' },
  })).status, 403)

  const target = await (await admin(app.url + '/api/v1/catalog/packages/catalog/' + oldPackage.id + '/2')).json()
  const intent = {
    kind: 'catalog', packageId: oldPackage.id, fromRevision: 1, toRevision: 2,
    fromDigest: oldPackage.digest, toDigest: correctedPackage.digest,
  }
  const viewerCandidate = await buildProjectUpgrade({ revision: 2, project: initialProject }, comparison, target, viewerId)
  assert.equal((await viewer(endpoint, mutation(app, {
    revision: 2, project: viewerCandidate, upgrade: intent,
  }, 'PUT', randomUUID()))).status, 403)
  const adminCandidate = await buildProjectUpgrade({ revision: 2, project: initialProject }, comparison, target, adminId)
  assert.equal((await admin(endpoint, mutation(app, {
    revision: 2, project: adminCandidate, upgrade: intent,
  }, 'PUT'))).status, 423)
  assert.equal((await admin(endpoint, mutation(app, {
    revision: 1, project: adminCandidate, upgrade: intent,
  }, 'PUT', randomUUID()))).status, 409)
  assert.equal((await admin(endpoint, mutation(app, {
    revision: 2, project: { ...adminCandidate, name: 'Unrelated edit' }, upgrade: intent,
  }, 'PUT', randomUUID()))).status, 400)

  const managerCandidate = await buildProjectUpgrade({ revision: 2, project: initialProject }, comparison, target, managerId)
  const managerEditor = randomUUID()
  await lease(manager, app, project, managerEditor, 2)
  now += 91000
  assert.equal((await manager(endpoint, mutation(app, {
    revision: 2, project: managerCandidate, upgrade: intent,
  }, 'PUT', managerEditor))).status, 423)
  await lease(manager, app, project, managerEditor, 2)
  const accepted = await manager(endpoint, mutation(app, {
    revision: 2, project: managerCandidate, upgrade: intent,
  }, 'PUT', managerEditor))
  assert.equal(accepted.status, 200)
  assert.equal((await accepted.json()).revision, 3)
  const upgraded = await (await manager(endpoint)).json()
  assert.equal(upgraded.project.engineering.catalogPackages[0].revision, 2)
  assert.equal(upgraded.project.engineering.selections[0].content.model.facts[0].value, '600')
  assert.equal(upgraded.project.engineering.calculationRuns.length, 2)
  assert.deepEqual(upgraded.project.engineering.calculationRuns[0], run)
  assert.deepEqual(upgraded.project.engineering.calculationRuns[1].content.manualOverrides, manualOverrides)
  assert.equal(upgraded.project.engineering.calculationRuns[1].content.findings[0].outcome, 'Requires Professional Review')

  const activity = await (await admin(app.url + '/api/v1/activity')).json()
  const upgradeEvents = activity.events.filter((event) => event.event === 'Project engineering upgraded' && event.subject === project.id)
  assert.equal(upgradeEvents.length, 1)
  assert.deepEqual(JSON.parse(upgradeEvents[0].detail).before, 2)
  assert.ok(!JSON.stringify(upgradeEvents[0]).includes('Synthetic API fixture'))

  const rolledBack = await admin(app.url + '/api/v1/catalog/packages/catalog/' + oldPackage.id + '/1/rollback', mutation(app, {
    reason: 'Global rollback must not alter project pins',
  }))
  assert.equal(rolledBack.status, 200)
  assert.equal((await rolledBack.json()).revision, 3)
  assert.equal((await (await manager(endpoint)).json()).project.engineering.catalogPackages[0].revision, 2)

  const historical = await (await manager(endpoint + '/2')).json()
  await lease(manager, app, project, managerEditor, 3)
  const restored = await manager(endpoint, mutation(app, {
    revision: 3, project: historical.project,
  }, 'PUT', managerEditor))
  assert.equal(restored.status, 200)
  const reverted = await (await manager(endpoint)).json()
  assert.equal(reverted.revision, 4)
  assert.equal(reverted.project.engineering.catalogPackages[0].revision, 1)
  assert.equal(reverted.project.engineering.calculationRuns.length, 1)
  assert.deepEqual(reverted.project.engineering.calculationRuns[0], run)

  const acceptedBeforeRateCheck = 1 // Only rollback is in the current clock window; comparisons consume none.
  for (let count = acceptedBeforeRateCheck + 1; count <= 60; count++) {
    assert.equal((await admin(app.url + '/api/v1/catalog/packages/import', mutation(app, oldPackage))).status, 200)
  }
  assert.equal((await admin(app.url + '/api/v1/catalog/packages/import', mutation(app, oldPackage))).status, 429)
  assert.equal((await viewer(app.url + '/api/v1/catalog/compare', mutation(app, await comparisonInput(project, 4)))).status, 200)
})
