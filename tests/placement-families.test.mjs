import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { placementDefinitionSchema, placementOperationSchema } from '../shared/rules.ts'
import { catalogPackageSchema, verifyModelConfigurations } from '../shared/catalog.ts'
import { contentDigest } from '../shared/canonical.ts'
import { makeProject } from '../shared/design.ts'
import {
  generateCeilingStrobeCoverage,
  generateHeatGrid,
  generatePlacement,
  generatePullStationPlacement,
  generateSmokeGrid,
  generateStrobeCoverage,
  geometryConfirmationDigest,
  localPointFromPlan,
  modifySmokeGrid,
  placementProposalSchema,
} from '../shared/placement.ts'
import {
  buildPlacementAcceptance,
  familyLabelPrefix,
  reproducePlacementDecision,
  sealPlacementDecision,
} from '../shared/placementDecisions.ts'
import * as versionedPlacement from '../shared/placement.ts'
import { validatePlacementAcceptance } from '../server/engineering.ts'
import {
  configurationBoundCatalog,
  configurationBoundPlacementFixture,
  hsTableAAlgorithmDouble,
  placementProposalFixture,
} from './fixtures/placement-decision.mjs'
import {
  realCatalogContent,
  realHsModel,
  realP2rledModel,
  syntheticHs30,
  syntheticP2rled15,
} from './fixtures/m7-catalog.mjs'
import {
  sealPlacementDefinition,
  syntheticPlacementCodeProfile,
  syntheticPlacementDefinition,
  syntheticPlacementEvidence,
  syntheticPlacementPackage,
} from './fixtures/placement-rules.mjs'
import {
  syntheticAppliancePackage,
  syntheticFact,
  syntheticModel,
  syntheticSource,
} from './fixtures/catalog.mjs'

const adjacencyRadius = {
  value: '5',
  unit: 'ft',
  fact: syntheticFact({
    id: 'synthetic-adjacency-radius',
    subjectId: 'synthetic.rectangular-room',
    fieldPath: 'adjacencyRadius',
    value: '5',
    unit: 'ft',
  }),
}

test('grid operations require the four spacing constraints and reject adjacencyRadius', async () => {
  const heat = await syntheticPlacementDefinition({ operation: 'rectangular-heat-grid' })
  assert.equal(placementDefinitionSchema.safeParse(heat).success, true)
  const withRadius = await syntheticPlacementDefinition({
    operation: 'rectangular-heat-grid',
    constraints: { ...heat.constraints, adjacencyRadius },
  })
  assert.equal(placementDefinitionSchema.safeParse(withRadius).success, false)
  const missing = await syntheticPlacementDefinition({
    operation: 'rectangular-heat-grid',
    constraints: { spacingU: heat.constraints.spacingU },
  })
  assert.equal(placementDefinitionSchema.safeParse(missing).success, false)
})

test('strobe coverage operations take no constraints; pull station takes adjacencyRadius only', async () => {
  for (const operation of ['wall-strobe-coverage', 'ceiling-strobe-coverage']) {
    const strobe = await syntheticPlacementDefinition({ operation, constraints: {} })
    assert.equal(placementDefinitionSchema.safeParse(strobe).success, true, operation)
  }
  const pull = await syntheticPlacementDefinition({
    operation: 'exit-adjacent-pull-station',
    constraints: { adjacencyRadius },
  })
  assert.equal(placementDefinitionSchema.safeParse(pull).success, true)
  const pullMissing = await syntheticPlacementDefinition({
    operation: 'exit-adjacent-pull-station',
    constraints: {},
  })
  assert.equal(placementDefinitionSchema.safeParse(pullMissing).success, false)
})

test('smoke operation keeps requiring the four constraints (regression)', async () => {
  const smoke = await syntheticPlacementDefinition()
  assert.equal(smoke.operation, 'rectangular-smoke-grid')
  assert.equal(placementDefinitionSchema.safeParse(smoke).success, true)
  assert.deepEqual(placementOperationSchema.options, [
    'rectangular-smoke-grid',
    'rectangular-heat-grid',
    'wall-strobe-coverage',
    'ceiling-strobe-coverage',
    'exit-adjacent-pull-station',
    'documented-device-anchor',
  ])
})


// --- Task 2: family strategies and the dispatcher -------------------------

const fixtureDocument = JSON.parse(readFileSync('tests/fixtures/placement.json', 'utf8'))
const fixtureRow = (fixtureId) => {
  const row = fixtureDocument.fixtures.find((candidate) => candidate.fixtureId === fixtureId)
  assert.ok(row, `Missing independent fixture ${fixtureId}`)
  return row
}

async function familyEvidence(definition) {
  const rulePackage = await syntheticPlacementPackage({ placementDefinitions: [definition] })
  const evidence = await syntheticPlacementEvidence({ package: rulePackage })
  const scope = `${definition.operation}@${definition.operationVersion}`
  for (const row of [...evidence.comparisons, ...evidence.reviews]) row.scope = scope
  return evidence
}

async function strobeDefinition(operation) {
  return syntheticPlacementDefinition({ operation, constraints: {} })
}

async function pullDefinition() {
  const base = await syntheticPlacementDefinition({ operation: 'exit-adjacent-pull-station', constraints: {} })
  const source = base.sources[0]
  const fact = syntheticFact({
    id: 'synthetic-adjacency-radius',
    subjectId: 'synthetic.rectangular-room',
    fieldPath: 'adjacencyRadius',
    value: '5',
    unit: 'ft',
    source: { documentId: source.id, revision: source.revision, digest: await contentDigest(source) },
  })
  return sealPlacementDefinition({
    ...base,
    constraints: { adjacencyRadius: { value: '5', unit: 'ft', fact } },
  })
}

function strobeModel({ mounting = 'wall', tone = null, coverage = '900' } = {}) {
  const conditions = { candela: '15', ...(mounting ? { mounting } : {}), ...(tone ? { tone } : {}) }
  const facts = [
    syntheticFact({
      id: 'synthetic-nac', subjectId: 'synthetic-strobe',
      fieldPath: 'nacCurrent', value: '500', unit: 'mA', conditions,
    }),
  ]
  if (coverage !== null) {
    facts.push(syntheticFact({
      id: 'synthetic-coverage', subjectId: 'synthetic-strobe',
      fieldPath: 'coverage.visibleAreaSqFt', value: coverage, unit: 'sq ft', conditions,
    }))
  }
  return syntheticModel({
    id: 'synthetic-strobe', model: 'Strobe C', deviceClass: 'notification-appliance',
    factIds: facts.map((fact) => fact.id), facts,
  })
}

const catalogModelInput = (model) => ({
  package: {
    packageId: syntheticAppliancePackage.id,
    revision: syntheticAppliancePackage.revision,
    digest: syntheticAppliancePackage.digest,
  },
  modelId: model.id,
  modelRevision: model.revision,
  model,
})

const FAMILY_ROOM = [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }]
const FAMILY_SCALE = { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 10, confirmed: true }

async function familyInput(definition, overrides = {}) {
  const evidence = await familyEvidence(definition)
  const points = FAMILY_ROOM.map((point) => ({ ...point }))
  const room = {
    id: '33333333-3333-4333-8333-333333333333', label: 'Synthetic family room', locked: false,
    kind: 'Room', points,
    geometryConfirmation: {
      polygonDigest: await geometryConfirmationDigest(points),
      confirmedAt: '2026-12-15T02:00:00.000Z', confirmedBy: 'Synthetic administrator',
    },
  }
  const floor = {
    id: '44444444-4444-4444-8444-444444444444', name: 'Synthetic floor', base: 'blank',
    width: 10000, height: 10000,
    scale: { ...FAMILY_SCALE, a: { ...FAMILY_SCALE.a }, b: { ...FAMILY_SCALE.b } },
    devices: [], routes: [room],
  }
  return {
    baseRevision: 7, floor, room, evidence, codeProfile: syntheticPlacementCodeProfile(),
    ceiling: 'flat-smooth-unobstructed', proposalId: 'proposal-family',
    generatedAt: '2026-12-15T03:00:00.000Z', generatedBy: 'Synthetic administrator',
    ...overrides,
  }
}

const assertProposal = (result) => {
  assert.equal(result.kind, 'proposal', JSON.stringify(result.findings))
  assert.equal(placementProposalSchema.safeParse(result).success, true)
  return result
}
const assertFailure = (result, code) => {
  assert.equal(result.kind, 'failure', 'expected a blocking failure')
  assert.equal(result.findings[0].code, code, JSON.stringify(result.findings))
  return result
}

test('heat grid produces family H proposals and ignores other device kinds', async () => {
  const definition = await syntheticPlacementDefinition({ operation: 'rectangular-heat-grid' })
  const result = assertProposal(await generateHeatGrid(await familyInput(definition)))
  assert.equal(result.operation, 'rectangular-heat-grid')
  assert.equal(result.family, 'H')
  assert.equal(result.outputs.count, 2)
  assert.equal(result.outputs.countU, 2)
  assert.equal(result.outputs.countV, 1)
  const withSmoke = await familyInput(definition)
  withSmoke.floor.devices.push({
    id: crypto.randomUUID(), kind: 'S', angle: 0, label: 'S', at: { x: 100, y: 100 }, locked: false,
  })
  assertProposal(await generateHeatGrid(withSmoke))
  const withHeat = await familyInput(definition)
  withHeat.floor.devices.push({
    id: crypto.randomUUID(), kind: 'H', angle: 0, label: 'H', at: { x: 100, y: 100 }, locked: false,
  })
  assertFailure(await generateHeatGrid(withHeat), 'placement-existing-smoke')
})

test('wall strobe coverage places rated points centered on the two longer walls', async () => {
  const definition = await strobeDefinition('wall-strobe-coverage')
  const model = strobeModel({ mounting: 'wall', tone: 'low-frequency-520hz' })
  const result = assertProposal(await generateStrobeCoverage(await familyInput(definition, {
    family: 'HS', catalogModel: catalogModelInput(model), sleepingArea: true,
  })))
  assert.equal(result.operation, 'wall-strobe-coverage')
  assert.equal(result.family, 'HS')
  assert.equal(result.sleepingArea, true)
  assert.deepEqual(result.catalogModel, {
    package: catalogModelInput(model).package, modelId: model.id, modelRevision: model.revision,
  })
  assert.equal(result.outputs.count, 2)
  assert.deepEqual(result.outputs.points.map((point) => point.local), [
    { u: '20', v: '0.5' },
    { u: '20', v: '29.5' },
  ])
  assert.equal(result.outputs.wallVStart, '0.5')
  assert.equal(result.outputs.wallVEnd, '0.5')
  const withoutFlag = assertProposal(await generateStrobeCoverage(await familyInput(definition, {
    family: 'HS', catalogModel: catalogModelInput(model),
  })))
  assert.notEqual(withoutFlag.inputDigest, result.inputDigest)
})

test('strobe strategies block missing ratings, mounting mismatches, and invalid ratings', async () => {
  const wall = await strobeDefinition('wall-strobe-coverage')
  const noRating = await generateStrobeCoverage(await familyInput(wall, {
    family: 'V', catalogModel: catalogModelInput(strobeModel({ mounting: 'wall', coverage: null })),
  }))
  assertFailure(noRating, 'placement-coverage-rating-missing')
  const invalidRating = await generateStrobeCoverage(await familyInput(wall, {
    family: 'V', catalogModel: catalogModelInput(strobeModel({ mounting: 'wall', coverage: '0' })),
  }))
  assertFailure(invalidRating, 'placement-coverage-rating-invalid')
  const mismatch = await generateStrobeCoverage(await familyInput(wall, {
    family: 'V', catalogModel: catalogModelInput(strobeModel({ mounting: 'ceiling' })),
  }))
  assertFailure(mismatch, 'placement-mounting-mismatch')
  const unknown = await generateStrobeCoverage(await familyInput(wall, {
    family: 'V', catalogModel: catalogModelInput(strobeModel({ mounting: null })),
  }))
  assertFailure(unknown, 'placement-mounting-unknown')
  const ceilingDefinition = await strobeDefinition('ceiling-strobe-coverage')
  const ceilingMismatch = await generateCeilingStrobeCoverage(await familyInput(ceilingDefinition, {
    family: 'V', catalogModel: catalogModelInput(strobeModel({ mounting: 'wall' })),
  }))
  assertFailure(ceilingMismatch, 'placement-mounting-mismatch')
})

test('ceiling strobe coverage places a centered most-square coverage grid', async () => {
  const definition = await strobeDefinition('ceiling-strobe-coverage')
  const result = assertProposal(await generateCeilingStrobeCoverage(await familyInput(definition, {
    family: 'V', catalogModel: catalogModelInput(strobeModel({ mounting: 'ceiling' })),
  })))
  assert.equal(result.operation, 'ceiling-strobe-coverage')
  assert.equal(result.family, 'V')
  assert.equal(result.outputs.count, 2)
  assert.equal(result.outputs.countU, 2)
  assert.equal(result.outputs.countV, 1)
  assert.deepEqual(result.outputs.points.map((point) => point.local), [
    { u: '10', v: '15' },
    { u: '30', v: '15' },
  ])
  assert.equal(result.outputs.pitchU, '20')
  assert.equal(result.outputs.wallUStart, '10')
  assert.equal(result.outputs.wallVStart, '15')
})

test('sleeping-area horn strobes require a low-frequency tone fact', async () => {
  const definition = await strobeDefinition('wall-strobe-coverage')
  const standardTone = await generateStrobeCoverage(await familyInput(definition, {
    family: 'HS', catalogModel: catalogModelInput(strobeModel({ mounting: 'wall', tone: 'standard-3khz' })),
    sleepingArea: true,
  }))
  assertFailure(standardTone, 'placement-low-frequency-required')
  const noTone = await generateStrobeCoverage(await familyInput(definition, {
    family: 'HS', catalogModel: catalogModelInput(strobeModel({ mounting: 'wall' })),
    sleepingArea: true,
  }))
  assertFailure(noTone, 'placement-low-frequency-required')
  const strobeOnly = assertProposal(await generateStrobeCoverage(await familyInput(definition, {
    family: 'V', catalogModel: catalogModelInput(strobeModel({ mounting: 'wall' })),
    sleepingArea: true,
  })))
  assert.equal(strobeOnly.family, 'V')
})

test('pull stations place at Door crossings inset by the adjacency radius', async () => {
  const definition = await pullDefinition()
  const input = await familyInput(definition)
  input.floor.routes.push(
    {
      id: crypto.randomUUID(), label: 'Door 1', locked: false, kind: 'Door',
      points: [{ x: 150, y: -50 }, { x: 150, y: 50 }],
    },
    {
      id: crypto.randomUUID(), label: 'Door 2', locked: false, kind: 'Door',
      points: [{ x: 350, y: 150 }, { x: 450, y: 150 }],
    },
  )
  const result = assertProposal(await generatePullStationPlacement(input))
  assert.equal(result.operation, 'exit-adjacent-pull-station')
  assert.equal(result.family, 'F')
  assert.equal(result.outputs.count, 2)
  assert.deepEqual(result.outputs.points.map((point) => point.local), [
    { u: '15', v: '5' },
    { u: '35', v: '15' },
  ])
  assertFailure(await generatePullStationPlacement(await familyInput(definition)), 'placement-exit-unmarked')
})

test('generatePlacement dispatches all five operations and rejects unknown operations', async () => {
  const smoke = assertProposal(await generatePlacement(await familyInput(await syntheticPlacementDefinition())))
  assert.equal(smoke.operation, 'rectangular-smoke-grid')
  assert.equal(smoke.family, 'S')
  const heat = assertProposal(await generatePlacement(
    await familyInput(await syntheticPlacementDefinition({ operation: 'rectangular-heat-grid' }))))
  assert.equal(heat.operation, 'rectangular-heat-grid')
  assert.equal(heat.family, 'H')
  const wall = assertProposal(await generatePlacement(await familyInput(
    await strobeDefinition('wall-strobe-coverage'),
    { family: 'V', catalogModel: catalogModelInput(strobeModel({ mounting: 'wall' })) })))
  assert.equal(wall.operation, 'wall-strobe-coverage')
  const ceiling = assertProposal(await generatePlacement(await familyInput(
    await strobeDefinition('ceiling-strobe-coverage'),
    { family: 'V', catalogModel: catalogModelInput(strobeModel({ mounting: 'ceiling' })) })))
  assert.equal(ceiling.operation, 'ceiling-strobe-coverage')
  const pullInput = await familyInput(await pullDefinition())
  pullInput.floor.routes.push({
    id: crypto.randomUUID(), label: 'Door', locked: false, kind: 'Door',
    points: [{ x: 150, y: -50 }, { x: 150, y: 50 }],
  })
  const pull = assertProposal(await generatePlacement(pullInput))
  assert.equal(pull.operation, 'exit-adjacent-pull-station')
  const bogus = await syntheticPlacementDefinition()
  bogus.operation = 'rectangular-unknown-grid'
  const unknown = await generatePlacement(await familyInput(await sealPlacementDefinition(bogus)))
  assert.equal(unknown.kind, 'failure')
  assert.equal(unknown.findings[0].details?.reason, 'placement-operation-unsupported')
})

test('smoke generation digest is unchanged by the family generalization', async () => {
  const row = fixtureRow('two-by-one-hand-derived')
  const definition = await syntheticPlacementDefinition()
  for (const axis of ['spacingU', 'spacingV', 'wallU', 'wallV']) {
    definition.constraints[axis].value = row.limits[axis]
    definition.constraints[axis].fact.value = row.limits[axis]
  }
  const evidence = await syntheticPlacementEvidence({
    package: await syntheticPlacementPackage({
      placementDefinitions: [await sealPlacementDefinition(definition)],
    }),
  })
  const points = row.polygon.map((point) => ({ ...point }))
  const room = {
    id: '11111111-1111-4111-8111-111111111111', label: row.fixtureId, locked: false, kind: 'Room', points,
    geometryConfirmation: {
      polygonDigest: await geometryConfirmationDigest(points),
      confirmedAt: '2026-12-15T02:00:00.000Z', confirmedBy: 'Synthetic administrator',
    },
  }
  const floor = {
    id: '22222222-2222-4222-8222-222222222222', name: 'Synthetic floor', base: 'blank',
    width: 10000, height: 10000,
    scale: { ...row.scale, a: { ...row.scale.a }, b: { ...row.scale.b } }, devices: [], routes: [room],
  }
  const proposal = assertProposal(await generateSmokeGrid({
    baseRevision: 7, floor, room, evidence, codeProfile: syntheticPlacementCodeProfile(),
    ceiling: 'flat-smooth-unobstructed', proposalId: 'proposal-two-by-one-hand-derived',
    generatedAt: '2026-12-15T03:00:00.000Z', generatedBy: 'Synthetic administrator',
  }))
  assert.equal(proposal.family, 'S')
  assert.equal(
    proposal.inputDigest,
    'f3abaefb2391104d92625275587e51f7355d3c143084552e0f0cf2fd4e8b5d30',
    'smoke proposal input digest must remain byte-identical to the pre-generalization engine',
  )
})


// --- Task 3: per-family acceptance and server validation ------------------

async function strobeCatalog(options) {
  const model = strobeModel(options)
  const source = syntheticSource({ packageId: 'synthetic.strobe.catalog' })
  const withoutDigest = {
    kind: 'catalog', id: 'synthetic.strobe.catalog', revision: 1,
    sources: [source], models: [model], compatibility: [],
    createdAt: '2026-12-15T00:00:00.000Z', createdBy: 'Fixture',
    reason: 'Synthetic fixture', rollbackOf: null,
  }
  const pkg = { ...withoutDigest, digest: await contentDigest(withoutDigest) }
  return {
    model,
    pkg,
    catalogModel: {
      package: { packageId: pkg.id, revision: pkg.revision, digest: pkg.digest },
      modelId: model.id,
      modelRevision: model.revision,
      model,
    },
  }
}

const FAMILY_DOORS = [
  {
    id: '55555555-5555-4555-8555-555555555555', label: 'Door 1', locked: false, kind: 'Door',
    ceilingFt: 8, note: 'Synthetic door', points: [{ x: 350, y: 150 }, { x: 450, y: 150 }],
  },
  {
    id: '66666666-6666-4666-8666-666666666666', label: 'Door 2', locked: false, kind: 'Door',
    ceilingFt: 8, note: 'Synthetic door', points: [{ x: 150, y: 250 }, { x: 150, y: 350 }],
  },
]

async function familyProjectFixture({ definition, family, catalogModel = null, sleepingArea, doors = [] }) {
  const project = makeProject('Synthetic family placement')
  const points = FAMILY_ROOM.map((point) => ({ ...point }))
  const room = {
    id: '33333333-3333-4333-8333-333333333333', label: 'Synthetic family room', locked: false,
    kind: 'Room', points,
    geometryConfirmation: {
      polygonDigest: await geometryConfirmationDigest(points),
      confirmedAt: '2026-12-15T02:00:00.000Z', confirmedBy: 'Synthetic administrator',
    },
  }
  project.floors[0] = {
    ...project.floors[0], width: 10000, height: 10000,
    scale: { ...FAMILY_SCALE, a: { ...FAMILY_SCALE.a }, b: { ...FAMILY_SCALE.b } },
    devices: [], routes: [room, ...doors],
  }
  const evidence = await familyEvidence(definition)
  const codeProfile = syntheticPlacementCodeProfile()
  project.engineering = {
    catalogPackages: [],
    rulePackages: [{
      packageId: evidence.package.id, revision: evidence.package.revision, digest: evidence.package.digest,
    }],
    selections: [], calculationRuns: [], codeProfile,
  }
  const generated = await generatePlacement({
    baseRevision: 7, floor: project.floors[0], room, evidence, codeProfile,
    ceiling: 'flat-smooth-unobstructed',
    ...(family ? { family } : {}),
    ...(catalogModel ? { catalogModel } : {}),
    ...(sleepingArea !== undefined ? { sleepingArea } : {}),
    proposalId: 'synthetic-family-proposal',
    generatedAt: '2026-12-15T03:00:00.000Z', generatedBy: 'Synthetic administrator',
  })
  assert.equal(generated.kind, 'proposal', JSON.stringify(generated.findings))
  return { project, proposal: generated, evidence, codeProfile, room }
}

test('strobe acceptance allocates family devices and replays from sealed evidence', async () => {
  const { catalogModel, pkg } = await strobeCatalog({ mounting: 'wall', tone: 'low-frequency-520hz' })
  const fixture = await familyProjectFixture({
    definition: await strobeDefinition('wall-strobe-coverage'),
    family: 'V', catalogModel,
  })
  const before = structuredClone(fixture.project)
  const acceptance = await buildPlacementAcceptance(
    fixture.project, 7, fixture.proposal, 'Synthetic administrator', '2026-12-15T05:00:00.000Z',
    { catalogPackage: pkg },
  )
  assert.deepEqual(fixture.project, before)
  assert.equal(familyLabelPrefix('V'), 'V')
  assert.deepEqual(
    acceptance.project.floors[0].devices.map((device) => device.label), ['V-01', 'V-02'])
  assert.ok(acceptance.project.floors[0].devices.every((device) => device.kind === 'V'))
  assert.equal(acceptance.decision.content.family, 'V')
  assert.equal(acceptance.decision.content.operation, 'wall-strobe-coverage')
  assert.deepEqual(acceptance.decision.content.catalogModel, {
    package: catalogModel.package, modelId: catalogModel.modelId, modelRevision: catalogModel.modelRevision,
  })
  const replay = await reproducePlacementDecision(acceptance.decision, { catalogPackage: pkg })
  assert.deepEqual(replay.outputs, acceptance.decision.content.acceptedOutputs)
  assert.deepEqual(replay.findings, acceptance.decision.content.findings)
  assert.equal(replay.inputDigest, acceptance.decision.content.inputDigest)
  const shallow = await reproducePlacementDecision(acceptance.decision)
  assert.deepEqual(shallow.outputs, acceptance.decision.content.acceptedOutputs)
  assert.equal(shallow.inputDigest, acceptance.decision.content.inputDigest)
})

test('strobe acceptance rejects a tampered catalog model pin', async () => {
  const { catalogModel, pkg } = await strobeCatalog({ mounting: 'wall' })
  const fixture = await familyProjectFixture({
    definition: await strobeDefinition('wall-strobe-coverage'),
    family: 'V', catalogModel,
  })
  const tampered = {
    ...fixture.proposal,
    catalogModel: { ...fixture.proposal.catalogModel, modelRevision: 2 },
  }
  await assert.rejects(
    buildPlacementAcceptance(
      fixture.project, 7, tampered, 'Synthetic administrator', '2026-12-15T05:00:00.000Z',
      { catalogPackage: pkg },
    ),
    /catalog model|catalog package/i,
  )
})

test('server validation accepts a pull-station acceptance and rejects tampering and intent replay', async () => {
  const fixture = await familyProjectFixture({
    definition: await pullDefinition(),
    doors: FAMILY_DOORS.map((door) => ({ ...door, points: door.points.map((point) => ({ ...point })) })),
  })
  assert.equal(fixture.proposal.operation, 'exit-adjacent-pull-station')
  assert.equal(fixture.proposal.exitDoors?.length, 2)
  const acceptance = await buildPlacementAcceptance(
    fixture.project, 7, fixture.proposal, 'Synthetic administrator', '2026-12-15T05:00:00.000Z',
  )
  assert.deepEqual(
    acceptance.project.floors[0].devices.map((device) => device.label), ['F-01', 'F-02'])
  assert.ok(acceptance.project.floors[0].devices.every((device) => device.kind === 'F'))
  assert.equal(acceptance.decision.content.family, 'F')
  assert.equal(acceptance.decision.content.exitDoors?.length, 2)
  const replay = await reproducePlacementDecision(acceptance.decision)
  assert.deepEqual(replay.outputs, acceptance.decision.content.acceptedOutputs)
  const catalog = {
    getPackage(kind, id, revision) {
      if (kind === 'rules' && id === fixture.evidence.package.id &&
          revision === fixture.evidence.package.revision) {
        return fixture.evidence.package
      }
      throw new Error('not found')
    },
    listAttestations(kind, id, revision, gate) {
      return gate === 'G3' ? fixture.evidence.comparisons : fixture.evidence.reviews
    },
  }
  await validatePlacementAcceptance(
    fixture.project, acceptance.project, acceptance.intent, catalog, 'Synthetic administrator', 7,
  )
  const swapped = structuredClone(acceptance.project)
  swapped.floors[0].devices = swapped.floors[0].devices.map((device) => ({ ...device, kind: 'S' }))
  await assert.rejects(
    validatePlacementAcceptance(
      fixture.project, swapped, acceptance.intent, catalog, 'Synthetic administrator', 7,
    ),
    /server-derived|reproduce/i,
  )
  await assert.rejects(
    validatePlacementAcceptance(
      acceptance.project, acceptance.project, acceptance.intent, catalog, 'Synthetic administrator', 8,
    ),
    /append exactly one decision|revision-conflict/,
  )
})

test('smoke acceptance keeps legacy behavior and seals the smoke family', async () => {
  const fixture = await placementProposalFixture()
  const acceptance = await buildPlacementAcceptance(
    fixture.project, 7, fixture.proposal, 'Synthetic administrator', '2026-12-15T05:00:00.000Z',
  )
  assert.equal(acceptance.decision.content.family, 'S')
  assert.equal(acceptance.decision.content.ceiling, 'flat-smooth-unobstructed')
  assert.deepEqual(
    acceptance.project.floors[0].devices.map((device) => device.label), ['S-01', 'S-02'])
  assert.ok(acceptance.project.floors[0].devices.every((device) => device.kind === 'S'))
  const replay = await reproducePlacementDecision(acceptance.decision)
  assert.deepEqual(replay.outputs, acceptance.decision.content.acceptedOutputs)
  assert.equal(replay.inputDigest, acceptance.decision.content.inputDigest)
})

test('server validation accepts a modified heat acceptance with browser-realistic drop coordinates', async () => {
  const fixture = await familyProjectFixture({
    definition: await syntheticPlacementDefinition({ operation: 'rectangular-heat-grid' }),
    family: 'H',
  })
  const first = fixture.proposal.outputs.points[0]
  // A real ghost drop carries pointer-transform float noise; only x moves so
  // the single-row V clearance stays at its exact centered value.
  const plan = { x: 117.1858600841528, y: Number(first.plan.y) }
  const modified = await modifySmokeGrid({
    ...fixture.proposal,
    outputs: fixture.proposal.generatedOutputs,
    modifications: [],
    findings: [],
    acceptable: true,
  }, [{
    proposalPointId: first.proposalPointId,
    action: 'move',
    original: { local: first.local, plan: first.plan },
    revised: {
      local: localPointFromPlan(plan, fixture.proposal.geometry, fixture.proposal.scale),
      plan: { x: String(plan.x), y: String(plan.y) },
    },
    actor: 'Synthetic administrator',
    at: '2026-12-15T04:00:00.000Z',
  }])
  assert.equal(modified.acceptable, true, JSON.stringify(modified.findings))
  assert.equal(modified.modifications.length, 1)
  const acceptance = await buildPlacementAcceptance(
    fixture.project, 7, modified, 'Synthetic administrator', '2026-12-15T05:00:00.000Z',
  )
  assert.deepEqual(
    acceptance.project.floors[0].devices.map((device) => device.label), ['H-01', 'H-02'])
  assert.ok(acceptance.project.floors[0].devices.every((device) => device.kind === 'H'))
  assert.equal(acceptance.decision.content.modifications.length, 1)
  const replay = await reproducePlacementDecision(acceptance.decision)
  assert.deepEqual(replay.outputs, acceptance.decision.content.acceptedOutputs)
  const catalog = {
    getPackage(kind, id, revision) {
      if (kind === 'rules' && id === fixture.evidence.package.id &&
          revision === fixture.evidence.package.revision) {
        return fixture.evidence.package
      }
      throw new Error('not found')
    },
    listAttestations(kind, id, revision, gate) {
      return gate === 'G3' ? fixture.evidence.comparisons : fixture.evidence.reviews
    },
  }
  // Device `at` values are binary fractions here; whole-project equality must
  // use the fraction-tolerant structural compare, never canonicalize().
  await validatePlacementAcceptance(
    fixture.project, acceptance.project, acceptance.intent, catalog, 'Synthetic administrator', 7,
  )
})


// --- Task 5: explicit algorithm-version-2 evidence ------------------------

test('unchanged M6 catalog-bound strobe decision retains its exact input and decision digests', async () => {
  const decision = JSON.parse(readFileSync('tests/fixtures/m6-placement-decision.json', 'utf8'))
  assert.equal(placementDecisionSnapshotSchemaSafe(decision), true)
  assert.equal(
    await versionedPlacement.placementDecisionInputDigest(decision.content),
    '270eef99f1d5744aed765f9e75cc799a139d27f6039af32478d89c21ba812680',
  )
  assert.equal(
    (await sealPlacementDecision(decision.content)).digest,
    '4dc47c478eeaad2fca8f368b7ab78625abf31f0adcc03d81fe13bbd0b870981a',
  )
  const replay = await reproducePlacementDecision(decision)
  assert.deepEqual(replay.outputs, decision.content.acceptedOutputs)
  assert.deepEqual(replay.findings, decision.content.findings)
})

function placementDecisionSnapshotSchemaSafe(value) {
  return versionedPlacement.placementDecisionSnapshotSchema.safeParse(value).success
}

test('v2 selects only exact configuration-bound coverage, mounting and tone facts', async () => {
  const baseline = await configurationBoundPlacementFixture()
  assert.equal(baseline.proposal.kind, 'proposal', JSON.stringify(baseline.proposal.findings))
  assert.equal(baseline.proposal.algorithmVersion, 2)
  assert.equal(versionedPlacement.placementProposalV2Schema.safeParse(baseline.proposal).success, true)
  const model = structuredClone(baseline.model)
  for (const [fieldPath, value] of [
    ['coverage.visibleAreaSqFt', '9999'], ['mounting', '2'], ['tone', '2'],
  ]) {
    const original = model.facts.find((fact) => fact.fieldPath === fieldPath)
    model.facts.push({
      ...structuredClone(original), id: `synthetic-other-candela-${fieldPath}`, value,
      conditions: { ...original.conditions, candela: '30' },
    })
  }
  model.factIds = model.facts.map((fact) => fact.id)
  const selected = await configurationBoundPlacementFixture({ model })
  assert.equal(selected.proposal.kind, 'proposal', JSON.stringify(selected.proposal.findings))
  assert.deepEqual(selected.proposal.outputs, baseline.proposal.outputs)
  assert.notEqual(selected.proposal.inputDigest, baseline.proposal.inputDigest)
})

test('v2 blocks zero, duplicate, conflicting and unchecked applicable coverage facts', async () => {
  const base = (await configurationBoundPlacementFixture()).model
  const variants = {}
  const missing = structuredClone(base)
  missing.facts = missing.facts.filter((fact) => fact.fieldPath !== 'coverage.visibleAreaSqFt')
  missing.factIds = missing.facts.map((fact) => fact.id)
  variants.missing = missing
  for (const [name, value] of [['duplicate', '100'], ['conflict', '150']]) {
    const model = structuredClone(base)
    const coverage = model.facts.find((fact) => fact.fieldPath === 'coverage.visibleAreaSqFt')
    model.facts.push({ ...structuredClone(coverage), id: `synthetic-${name}-coverage`, value })
    model.factIds = model.facts.map((fact) => fact.id)
    variants[name] = model
  }
  const unchecked = structuredClone(base)
  const uncheckedFact = unchecked.facts.find((fact) => fact.fieldPath === 'coverage.visibleAreaSqFt')
  Object.assign(uncheckedFact, {
    verification: 'unverified', verifier: null, verifiedAt: null, reviewNote: null,
  })
  variants.unchecked = unchecked
  for (const [name, model] of Object.entries(variants)) {
    const fixture = await configurationBoundPlacementFixture({ model })
    assert.equal(fixture.proposal.kind, 'failure', name)
    assert.equal(fixture.proposal.findings[0].code, `placement-coverage-fact-${name}`, name)
  }
})

test('v2 candela switching changes both generated output and canonical input digest', async () => {
  const fifteen = await configurationBoundPlacementFixture()
  const thirty = await configurationBoundPlacementFixture({ model: syntheticHs30 })
  assert.equal(fifteen.proposal.kind, 'proposal', JSON.stringify(fifteen.proposal.findings))
  assert.equal(thirty.proposal.kind, 'proposal', JSON.stringify(thirty.proposal.findings))
  assert.notDeepEqual(fifteen.proposal.outputs, thirty.proposal.outputs)
  assert.notEqual(fifteen.proposal.inputDigest, thirty.proposal.inputDigest)
  assert.equal(fifteen.proposal.configuration.id, 'syn-hs-15-complete')
  assert.equal(thirty.proposal.configuration.id, 'syn-hs-30-complete')
})

for (const [candela, side] of [['15', 20], ['30', 28]]) {
  test(`HS Table A algorithm double places one wall-centered light at ${side} ft and ${candela} cd`, async () => {
    const double = await hsTableAAlgorithmDouble(candela)
    const fixture = await configurationBoundPlacementFixture({ ...double, roomFeet: [side, side] })
    assert.equal(fixture.proposal.kind, 'proposal', JSON.stringify(fixture.proposal.findings))
    assert.equal(fixture.proposal.outputs.count, 1)
    assert.deepEqual(fixture.proposal.outputs.points[0].local, {
      u: String(side / 2), v: '0.5',
    })
    const point = fixture.proposal.outputs.points[0].local
    const nearestWallDistance = Math.min(Number(point.u), Number(point.v), side - Number(point.u), side - Number(point.v))
    assert.equal(nearestWallDistance, 0.5)
    assert.deepEqual(fixture.proposal.outputs.points[0].plan, { x: String(side * 5), y: '5' })
    assert.equal(fixture.proposal.outputs.countU, 1)
    assert.equal(fixture.proposal.outputs.countV, 0)
    assert.equal(fixture.proposal.outputs.pitchU, String(side))
    assert.equal(fixture.proposal.outputs.pitchV, '0')
    assert.equal(fixture.proposal.outputs.wallUStart, String(side / 2))
    assert.equal(fixture.proposal.outputs.wallUEnd, '0')
    assert.equal(fixture.proposal.outputs.wallVStart, '0.5')
    assert.equal(fixture.proposal.outputs.wallVEnd, '0.5')
    const lens = fixture.proposal.resolvedConfiguration.content.facts
      .filter((fact) => fact.fieldPath.startsWith('mounting.lens'))
      .map((fact) => `${fact.fieldPath}:${fact.value}:${fact.unit}`)
    assert.deepEqual(lens.sort(), ['mounting.lensMax:96:in', 'mounting.lensMin:80:in'])
    assert.ok(fixture.proposal.assumptions.some((assumption) =>
      assumption.includes('NFPA 72 2013') && assumption.includes('not adopted project code')))
    assert.notEqual(fixture.proposal.codeProfile.adoptedEdition, 'NFPA 72 2013')
  })

  test(`HS Table A algorithm double blocks a true square just over the ${side} ft boundary`, async () => {
    const double = await hsTableAAlgorithmDouble(candela)
    const fixture = await configurationBoundPlacementFixture({ ...double, roomFeet: [side + 0.1, side + 0.1] })
    assert.equal(fixture.proposal.kind, 'failure')
    assert.deepEqual(fixture.proposal.findings.map((finding) => finding.code), ['placement-coverage-boundary'])
    assert.equal(Object.hasOwn(fixture.proposal, 'outputs'), false)
  })

  test(`HS Table A explicitly permitted encompassing-square blocks just over the ${side} ft boundary`, async () => {
    const double = await hsTableAAlgorithmDouble(candela, { encompassingSquare: true })
    const fixture = await configurationBoundPlacementFixture({ ...double, roomFeet: [side + 0.1, side] })
    assert.equal(fixture.proposal.kind, 'failure')
    assert.deepEqual(fixture.proposal.findings.map((finding) => finding.code), ['placement-coverage-boundary'])
    assert.equal(Object.hasOwn(fixture.proposal, 'outputs'), false)
  })
}

test('HS non-square Rooms require explicit encompassing-square evidence and are never auto-subdivided', async () => {
  const ordinary = await hsTableAAlgorithmDouble('15')
  const blocked = await configurationBoundPlacementFixture({ ...ordinary, roomFeet: [20, 10] })
  assert.equal(blocked.proposal.kind, 'failure')
  assert.equal(blocked.proposal.findings[0].code, 'placement-coverage-fact-missing')
  const permitted = await hsTableAAlgorithmDouble('15', { encompassingSquare: true })
  const accepted = await configurationBoundPlacementFixture({ ...permitted, roomFeet: [20, 10] })
  assert.equal(accepted.proposal.kind, 'proposal', JSON.stringify(accepted.proposal.findings))
  assert.equal(accepted.proposal.outputs.count, 1)
  assert.deepEqual(accepted.proposal.outputs.points[0].local, { u: '10', v: '0.5' })
})

test('HS four-light NA, sleeping-area 15/30 and unresolved model-specific P2RLED coverage block', async () => {
  const fourLight = await hsTableAAlgorithmDouble('15', { fourLightOnly: true })
  const fourResult = await configurationBoundPlacementFixture(fourLight)
  assert.equal(fourResult.proposal.kind, 'failure')
  assert.equal(fourResult.proposal.findings[0].code, 'placement-coverage-fact-missing')
  for (const candela of ['15', '30']) {
    const sleeping = await hsTableAAlgorithmDouble(candela)
    const result = await configurationBoundPlacementFixture({ ...sleeping, sleepingArea: true })
    assert.equal(result.proposal.kind, 'failure')
    assert.equal(result.proposal.findings[0].code, 'placement-sleeping-area-unsupported')
  }
  const p2 = structuredClone(syntheticP2rled15)
  p2.facts = p2.facts.filter((fact) => fact.fieldPath !== 'coverage.visibleAreaSqFt')
  p2.factIds = p2.facts.map((fact) => fact.id)
  const p2Result = await configurationBoundPlacementFixture({ model: p2 })
  assert.equal(p2Result.proposal.kind, 'failure')
  assert.equal(p2Result.proposal.findings[0].code, 'placement-coverage-fact-missing')
})

test('real HS and P2RLED evidence-preview configurations remain blocked', async () => {
  const sources = realCatalogContent().sources
  for (const model of [realHsModel, realP2rledModel]) {
    const fixture = await configurationBoundPlacementFixture({ model, sources })
    assert.equal(fixture.proposal.kind, 'failure')
    assert.equal(fixture.proposal.findings[0].code, 'placement-configuration-incomplete')
  }
})


test('positive v2 synthetic HS packages satisfy catalog publication and configuration verification', async (t) => {
  const variants = [
    ['visible-area 30 cd', { model: syntheticHs30 }],
    ['Table A 15 cd', await hsTableAAlgorithmDouble('15')],
    ['Table A 30 cd', await hsTableAAlgorithmDouble('30')],
    ['explicit encompassing-square', await hsTableAAlgorithmDouble('15', { encompassingSquare: true })],
    ['four-light NA control', await hsTableAAlgorithmDouble('15', { fourLightOnly: true })],
  ]
  for (const [name, variant] of variants) {
    await t.test(name, async () => {
      const catalog = await configurationBoundCatalog(variant.model, variant.configuration, variant.sources)
      assert.doesNotThrow(() => catalogPackageSchema.parse(catalog.pkg))
      await assert.doesNotReject(verifyModelConfigurations(catalog.pkg.models[0]))
    })
  }
})

test('v2 square-side coverage never treats absent lights or Room shape as wildcards', async (t) => {
  for (const omitted of ['lights', 'roomShape']) {
    await t.test(omitted, async () => {
      const double = await hsTableAAlgorithmDouble('15')
      const coverage = double.model.facts.find((fact) => fact.fieldPath === 'coverage.squareSideMax')
      delete coverage.conditions[omitted]
      const fixture = await configurationBoundPlacementFixture(double)
      assert.equal(fixture.proposal.kind, 'failure')
      assert.deepEqual(fixture.proposal.findings.map((finding) => finding.code), ['placement-coverage-fact-missing'])
    })
  }
})

test('v2 placement rejects a fact missing a selected configuration condition even outside catalog publication', async () => {
  const double = await hsTableAAlgorithmDouble('15')
  const coverage = double.model.facts.find((fact) => fact.fieldPath === 'coverage.squareSideMax')
  delete coverage.conditions.waveform
  const fixture = await configurationBoundPlacementFixture({
    ...double, catalogValidation: 'skip-invalid-catalog-negative-test',
  })
  assert.equal(fixture.proposal.kind, 'failure')
  assert.deepEqual(fixture.proposal.findings.map((finding) => finding.code), ['placement-coverage-fact-missing'])
})
