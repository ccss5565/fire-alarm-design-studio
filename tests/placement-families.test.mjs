import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { placementDefinitionSchema, placementOperationSchema } from '../shared/rules.ts'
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
} from '../shared/placementDecisions.ts'
import { validatePlacementAcceptance } from '../server/engineering.ts'
import { placementProposalFixture } from './fixtures/placement-decision.mjs'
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
