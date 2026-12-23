import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { contentDigest } from '../shared/canonical.ts'
import { candidateDigest } from '../shared/equipment.ts'
import {
  buildPlacementEquipmentAcceptance,
} from '../shared/placementEquipment.ts'
import {
  validatePlacementEquipmentAcceptance,
} from '../server/placementEquipment.ts'
import {
  projectEqual,
  validateEngineeringTransition,
  validatePlacementAcceptance,
} from '../server/engineering.ts'
import { sealSnapshot, selectionContentSchema } from '../shared/engineering.ts'
import { routeMembershipDigest } from '../shared/wizardElectrical.ts'
import { combinedPlacementEquipmentFixture } from './fixtures/placement-decision.mjs'
import {
  realP2rledModel,
  syntheticHs15,
  syntheticP2rled15,
  syntheticPanel,
} from './fixtures/m7-catalog.mjs'
import { sealedSyntheticCalculationRun } from './fixtures/saved-run.mjs'
import { start } from '../server/api.ts'
import { signedIn } from './local-user.mjs'

const inputFrom = (fixture) => ({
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
})

async function intentFrom(fixture) {
  return {
    kind: 'placementEquipment', acceptanceId: fixture.acceptanceId, baseRevision: 7,
    placement: fixture.proposal, placementDigest: await contentDigest(fixture.proposal),
    equipment: fixture.candidate, equipmentDigest: await candidateDigest(fixture.candidate),
    resolvedConfigurationDigest: fixture.resolvedConfiguration.digest,
    route: fixture.route, expectedDeviceIds: fixture.deviceIds, decisionId: fixture.decisionId,
    selectionIdentities: fixture.selectionIdentities, candidateTimestamp: fixture.candidateTimestamp,
  }
}

function installedCatalog(fixture, overrides = {}) {
  const rulePackage = overrides.rulePackage ?? fixture.evidence.package
  const catalogPackage = overrides.catalogPackage ?? fixture.pkg
  return {
    getPackage(kind, id, revision) {
      if (kind === 'rules' && id === rulePackage.id && revision === rulePackage.revision) return rulePackage
      if (kind === 'catalog' && id === catalogPackage.id && revision === catalogPackage.revision) return catalogPackage
      throw new Error('Exact synthetic package is not installed')
    },
    listAttestations(kind, id, revision, gate) {
      if (kind !== 'rules' || id !== rulePackage.id || revision !== rulePackage.revision) return []
      if (overrides.attestations?.[gate]) return overrides.attestations[gate]
      return gate === 'G3' ? fixture.evidence.comparisons : fixture.evidence.reviews
    },
  }
}

async function prepared(options = {}) {
  const fixture = await combinedPlacementEquipmentFixture(options)
  const accepted = await buildPlacementEquipmentAcceptance(inputFrom(fixture))
  return {
    fixture,
    before: fixture.project,
    after: accepted.project,
    decision: accepted.decision,
    intent: accepted.intent,
    catalog: installedCatalog(fixture),
  }
}

function reverseObjectKeys(value) {
  if (Array.isArray(value)) return value.map(reverseObjectKeys)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).reverse().map(([key, item]) => [key, reverseObjectKeys(item)]))
  }
  return value
}

test('server independently accepts one exact combined transition and standalone placement remains forbidden', async () => {
  const { fixture, before, after, decision, intent, catalog } = await prepared()
  assert.deepEqual(await validatePlacementEquipmentAcceptance(
    before, after, intent, catalog, fixture.actor, 7,
  ), [])
  assert.equal(await validateEngineeringTransition(
    before.engineering, after.engineering, catalog,
    {
      project: after, actor: fixture.actor, replacementSelections: [],
      acceptedPlacementDecisionId: intent.decisionId,
    },
  ), true)
  await assert.rejects(validateEngineeringTransition(
    before.engineering, after.engineering, catalog,
    { project: after, actor: fixture.actor, replacementSelections: [] },
  ), /matching.*placement|acceptance intent/i)
  await assert.rejects(validatePlacementAcceptance(before, after, {
    decisionId: decision.content.decisionId,
    proposalId: decision.content.proposalId,
    baseRevision: 7,
    inputDigest: decision.content.inputDigest,
    decisionDigest: decision.digest,
  }, catalog, fixture.actor, 7), /combined|version-2/i)
})

test('server rejects forged outer digests, revisions, identities and exact route bindings', async (t) => {
  const base = await prepared()
  const variants = [
    ['placement digest', async (intent) => { intent.placementDigest = '0'.repeat(64) }, /digest/i],
    ['Equipment digest', async (intent) => { intent.equipmentDigest = '0'.repeat(64) }, /digest/i],
    ['resolved configuration digest', async (intent) => { intent.resolvedConfigurationDigest = '0'.repeat(64) }, /digest/i],
    ['base revision', async (intent) => { intent.baseRevision = 6 }, /revision/i],
    ['decision identity', async (intent) => { intent.decisionId = randomUUID() }, /decision|differs|expected/i],
    ['device identity', async (intent) => { intent.expectedDeviceIds = [randomUUID()] }, /device|differs|expected/i],
    ['selection identity', async (intent) => { intent.selectionIdentities[0].selectionId = randomUUID() }, /selection|differs|expected/i],
    ['candidate timestamp', async (intent) => { intent.candidateTimestamp = '2026-12-19T04:00:01.000Z' }, /time|differs|expected/i],
    ['route membership', async (intent) => {
      intent.route.membershipDigest = '0'.repeat(64)
      intent.equipment.route.membershipDigest = '0'.repeat(64)
      intent.equipmentDigest = await candidateDigest(intent.equipment)
    }, /membership|route|stale|differs/i],
    ['candidate revision', async (intent) => {
      intent.equipment.baseRevision = 6
      intent.equipmentDigest = await candidateDigest(intent.equipment)
    }, /revision/i],
  ]
  for (const [name, mutate, expected] of variants) {
    await t.test(name, async () => {
      const intent = structuredClone(base.intent)
      await mutate(intent)
      await assert.rejects(validatePlacementEquipmentAcceptance(
        base.before, base.after, intent, base.catalog, base.fixture.actor, 7,
      ), expected)
    })
  }
  await assert.rejects(validatePlacementEquipmentAcceptance(
    base.before, base.after, { ...base.intent, unexpected: true }, base.catalog, base.fixture.actor, 7,
  ), /strict|valid|intent/i)
  await assert.rejects(validatePlacementEquipmentAcceptance(
    base.before, base.after, base.intent, base.catalog, 'A different actor', 7,
  ), /actor|differs|expected/i)
})

test('server rejects coordinates, kinds, device IDs, order, count, bindings, facts, mappings and timestamps', async (t) => {
  const base = await prepared()
  const generatedIndex = base.after.floors[0].devices.findIndex((device) => device.id === base.fixture.deviceIds[0])
  const variants = [
    ['fractional generated coordinate', (after) => { after.floors[0].devices[generatedIndex].at.x += 0.5 }],
    ['device kind', (after) => { after.floors[0].devices[generatedIndex].kind = 'S' }],
    ['device identity', (after) => { after.floors[0].devices[generatedIndex].id = randomUUID() }],
    ['device order', (after) => { after.floors[0].devices.reverse() }],
    ['extra device', (after) => {
      after.floors[0].devices.push({
        ...structuredClone(after.floors[0].devices[generatedIndex]), id: randomUUID(), label: 'SYNTHETIC extra device',
      })
    }],
    ['missing device', (after) => { after.floors[0].devices.splice(generatedIndex, 1) }],
    ['decision selection binding', (after) => {
      after.engineering.placementDecisions[0].content.equipmentSelections[0].selectionId = randomUUID()
    }],
    ['selected fact', (after) => {
      const selection = after.engineering.selections.find((item) => item.content.target.kind === 'device')
      selection.content.model.facts[0].value = '999'
    }],
    ['selection mapping', (after) => {
      const selection = after.engineering.selections.find((item) => item.content.target.kind === 'device')
      selection.content.appliedFields[0].path = 'slcMa'
    }],
    ['selection timestamp', (after) => {
      after.engineering.selections[0].content.appliedAt = '2026-12-19T04:00:01.000Z'
    }],
    ['unrelated project field', (after) => { after.name = 'SYNTHETIC forged rename' }],
    ['unrelated fractional coordinate', (after) => { after.floors[0].devices[0].at.x = 0.126 }],
  ]
  for (const [name, mutate] of variants) {
    await t.test(name, async () => {
      const after = structuredClone(base.after)
      mutate(after)
      await assert.rejects(validatePlacementEquipmentAcceptance(
        base.before, after, base.intent, base.catalog, base.fixture.actor, 7,
      ), /differs|expected|exact|selection|decision|digest|replay/i)
    })
  }
})

test('full-project comparison ignores object key order but preserves array order and fractional values', async () => {
  const base = await prepared()
  const reordered = reverseObjectKeys(base.after)
  assert.equal(projectEqual(base.after, reordered), true)
  assert.deepEqual(await validatePlacementEquipmentAcceptance(
    base.before, reordered, base.intent, base.catalog, base.fixture.actor, 7,
  ), [])
  const selectionsReordered = structuredClone(base.after)
  selectionsReordered.engineering.selections.reverse()
  assert.equal(projectEqual(base.after, selectionsReordered), false)
  await assert.rejects(validatePlacementEquipmentAcceptance(
    base.before, selectionsReordered, base.intent, base.catalog, base.fixture.actor, 7,
  ), /differs|order|selection/i)
  assert.notEqual(base.after.worksheet.factor, 1)
  assert.equal(base.after.floors[0].devices[0].at.x, 0.125)
})

test('installed rule and catalog bytes plus exact G3 and G4 attestations are authoritative', async (t) => {
  const base = await prepared()
  await t.test('rule package bytes', async () => {
    const rulePackage = structuredClone(base.fixture.evidence.package)
    rulePackage.reason = 'SYNTHETIC forged installed rule bytes with an unchanged digest'
    await assert.rejects(validatePlacementEquipmentAcceptance(
      base.before, base.after, base.intent, installedCatalog(base.fixture, { rulePackage }),
      base.fixture.actor, 7,
    ), /digest|installed|package/i)
  })
  await t.test('catalog package bytes', async () => {
    const catalogPackage = structuredClone(base.fixture.pkg)
    catalogPackage.reason = 'SYNTHETIC forged installed catalog bytes with an unchanged digest'
    await assert.rejects(validatePlacementEquipmentAcceptance(
      base.before, base.after, base.intent, installedCatalog(base.fixture, { catalogPackage }),
      base.fixture.actor, 7,
    ), /digest|installed|package/i)
  })
  for (const gate of ['G3', 'G4']) {
    await t.test(gate, async () => {
      await assert.rejects(validatePlacementEquipmentAcceptance(
        base.before, base.after, base.intent,
        installedCatalog(base.fixture, { attestations: { [gate]: [] } }), base.fixture.actor, 7,
      ), /G3|G4|attestation|evidence|review/i)
    })
  }
})

test('server rejects unresolved route members, real preview evidence and complete synthetic Unknown', async (t) => {
  await t.test('unresolved existing route member', async () => {
    const fixture = await combinedPlacementEquipmentFixture({ unresolvedRouteMember: true })
    const intent = await intentFrom(fixture)
    const valid = await prepared()
    await assert.rejects(validatePlacementEquipmentAcceptance(
      fixture.project, valid.after, intent, installedCatalog(fixture), fixture.actor, 7,
    ), /current|unresolved|route|NAC/i)
  })
  await t.test('real evidence preview', async () => {
    const base = await prepared()
    const intent = structuredClone(base.intent)
    const configuration = realP2rledModel.configurations[0]
    intent.equipment.groups[0].modelId = realP2rledModel.id
    intent.equipment.groups[0].modelRevision = realP2rledModel.revision
    intent.equipment.groups[0].settings = structuredClone(configuration.settings)
    intent.equipment.groups[0].configuration = {
      id: configuration.id, revision: configuration.revision, digest: configuration.digest,
    }
    intent.equipmentDigest = await contentDigest(intent.equipment)
    await assert.rejects(validatePlacementEquipmentAcceptance(
      base.before, base.after, intent, base.catalog, base.fixture.actor, 7,
    ), /strict|valid|intent/i)
  })
  await t.test('complete synthetic Unknown', async () => {
    const fixture = await combinedPlacementEquipmentFixture({ model: syntheticP2rled15 })
    const intent = await intentFrom(fixture)
    const valid = await prepared()
    await assert.rejects(validatePlacementEquipmentAcceptance(
      fixture.project, valid.after, intent, installedCatalog(fixture), fixture.actor, 7,
    ), /Unknown|exact model evidence|compatibility/i)
  })
})

test('only exact target selections may be superseded and unrelated selection history is retained', async () => {
  const fixture = await combinedPlacementEquipmentFixture()
  const makeSelection = async (selectionId, target, model) => sealSnapshot(selectionContentSchema.parse({
    selectionId,
    package: fixture.packagePin,
    model,
    sources: [],
    compatibility: [],
    target,
    appliedFields: [],
    appliedAt: '2026-12-19T01:00:00.000Z',
    appliedBy: fixture.actor,
    ...(model.id === syntheticHs15.id ? { configuration: fixture.configuration } : {}),
  }))
  const oldWorksheet = await makeSelection(randomUUID(), { kind: 'worksheet', id: fixture.project.id }, syntheticPanel)
  const unrelated = await makeSelection(randomUUID(), {
    kind: 'device', id: fixture.project.floors[0].devices[0].id,
  }, fixture.model)
  fixture.project.engineering.selections = [oldWorksheet, unrelated]
  const accepted = await buildPlacementEquipmentAcceptance(inputFrom(fixture))
  const catalog = installedCatalog(fixture)
  const superseded = await validatePlacementEquipmentAcceptance(
    fixture.project, accepted.project, accepted.intent, catalog, fixture.actor, 7,
  )
  assert.deepEqual(superseded, [oldWorksheet.content.selectionId])
  assert.ok(accepted.project.engineering.selections.some((selection) => selection.digest === unrelated.digest))
  assert.equal(await validateEngineeringTransition(
    fixture.project.engineering, accepted.project.engineering, catalog,
    {
      project: accepted.project, actor: fixture.actor, replacementSelections: superseded,
      acceptedPlacementDecisionId: accepted.intent.decisionId,
    },
  ), true)
  const droppedUnrelated = structuredClone(accepted.project)
  droppedUnrelated.engineering.selections = droppedUnrelated.engineering.selections.filter((selection) =>
    selection.content.selectionId !== unrelated.content.selectionId)
  await assert.rejects(validatePlacementEquipmentAcceptance(
    fixture.project, droppedUnrelated, accepted.intent, catalog, fixture.actor, 7,
  ), /selection|differs|history|expected/i)
})

test('combined acceptance cannot add, remove, or reorder calculation runs or placement history', async () => {
  const { run } = await sealedSyntheticCalculationRun()
  const base = await prepared()
  base.before.engineering.calculationRuns = [run]
  const accepted = await buildPlacementEquipmentAcceptance(inputFrom(base.fixture))
  assert.deepEqual(accepted.project.engineering.calculationRuns, [run])
  assert.deepEqual(await validatePlacementEquipmentAcceptance(
    base.before, accepted.project, accepted.intent, base.catalog, base.fixture.actor, 7,
  ), [])
  const removed = structuredClone(accepted.project)
  removed.engineering.calculationRuns = []
  await assert.rejects(validatePlacementEquipmentAcceptance(
    base.before, removed, accepted.intent, base.catalog, base.fixture.actor, 7,
  ), /run|history|differs|expected/i)
  const appended = structuredClone(accepted.project)
  appended.engineering.calculationRuns.push(run)
  await assert.rejects(validatePlacementEquipmentAcceptance(
    base.before, appended, accepted.intent, base.catalog, base.fixture.actor, 7,
  ), /run|history|differs|expected|valid/i)
  const duplicateDecision = structuredClone(accepted.project)
  duplicateDecision.engineering.placementDecisions.push(accepted.decision)
  await assert.rejects(validatePlacementEquipmentAcceptance(
    base.before, duplicateDecision, accepted.intent, base.catalog, base.fixture.actor, 7,
  ), /decision|history|differs|expected|valid/i)
})

test('API accepts only the strict combined command and enforces mutual exclusion', async (t) => {
  const app = await start(0, ':memory:')
  t.after(() => app.close())
  const request = await signedIn(app)
  const actor = (await (await request(app.url + '/api/v1/session')).json()).user.id
  const seed = await combinedPlacementEquipmentFixture({ baseRevision: 2, actor })
  const published = {}
  for (const pkg of [seed.evidence.package, seed.pkg]) {
    const response = await request(app.url + '/api/v1/catalog/packages/import', {
      method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' },
      body: JSON.stringify(pkg),
    })
    const imported = await response.json()
    assert.equal(response.status, 200, JSON.stringify(imported))
    published[pkg.kind] = imported
  }
  const attestations = { comparisons: [], reviews: [] }
  for (const row of [...seed.evidence.comparisons, ...seed.evidence.reviews]) {
    const response = await request(app.url +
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
  const fixture = await combinedPlacementEquipmentFixture({
    baseRevision: 2, actor, pkg: published.catalog,
    model: published.catalog.models.find((model) => model.id === seed.model.id),
    evidence: { package: published.rules, ...attestations },
  })
  const endpoint = app.url + '/api/v1/projects/' + fixture.project.id
  const setupEditor = randomUUID()
  const mutationFor = (editor) => (revision, project, extra = {}) => ({
    method: 'PUT',
    headers: { origin: app.url, 'content-type': 'application/json', 'x-studio-editor': editor },
    body: JSON.stringify({ revision, project, ...extra }),
  })
  const setupMutation = mutationFor(setupEditor)
  const initial = structuredClone(fixture.project)
  delete initial.engineering
  delete initial.floors[0].routes[0].geometryConfirmation
  const initialResponse = await request(endpoint, setupMutation(0, initial))
  assert.equal(initialResponse.status, 200, await initialResponse.text())
  assert.equal((await request(endpoint + '/lease', {
    method: 'POST',
    headers: { origin: app.url, 'x-studio-editor': setupEditor, 'x-studio-revision': '1' },
  })).status, 200)
  const setupResponse = await request(endpoint, setupMutation(1, fixture.project))
  assert.equal(setupResponse.status, 200, await setupResponse.text())
  assert.equal((await request(endpoint + '/lease', {
    method: 'DELETE', headers: { origin: app.url, 'x-studio-editor': setupEditor },
  })).status, 200)

  const editor = randomUUID()
  const mutation = mutationFor(editor)
  assert.equal((await request(endpoint + '/lease', {
    method: 'POST',
    headers: { origin: app.url, 'x-studio-editor': editor, 'x-studio-revision': '2' },
  })).status, 200)
  const accepted = await buildPlacementEquipmentAcceptance(inputFrom(fixture))
  const mutuallyExclusive = await request(endpoint, mutation(2, accepted.project, {
    placementEquipment: accepted.intent,
    placement: {
      decisionId: accepted.decision.content.decisionId,
      proposalId: accepted.decision.content.proposalId,
      baseRevision: 2,
      inputDigest: accepted.decision.content.inputDigest,
      decisionDigest: accepted.decision.digest,
    },
  }))
  assert.equal(mutuallyExclusive.status, 400)
  const revisionZero = await request(endpoint, mutation(0, accepted.project, {
    placementEquipment: accepted.intent,
  }))
  assert.equal(revisionZero.status, 400)
  const response = await request(endpoint, mutation(2, accepted.project, {
    placementEquipment: accepted.intent,
  }))
  const saved = await response.json()
  assert.equal(response.status, 200, JSON.stringify(saved))
  assert.equal(saved.revision, 3)
  const stored = await (await request(endpoint)).json()
  assert.deepEqual(stored.project, accepted.project)
  assert.equal(stored.project.engineering.placementDecisions.length, 1)
  assert.equal(stored.project.engineering.calculationRuns.length, 0)
})
