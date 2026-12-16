import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { makeProject, projectSchema } from '../shared/design.ts'
import { canonicalize, contentDigest } from '../shared/canonical.ts'
import { placementDefinitionSchema, rulePackageSchema } from '../shared/rules.ts'
import {
  canonicalPoint,
  rectangleFrame,
  geometryConfirmationDigest,
  PlacementEvidenceError,
  generateSmokeGrid,
  modifySmokeGrid,
  localPointFromPlan,
  placementInputDigest,
  validatePlacementPackage,
} from '../shared/placement.ts'
import {
  clearChangedRoomConfirmations,
  confirmRoomGeometry,
  loadPlacementPackages,
} from '../src/placementActions.ts'
import {
  sealPlacementDefinition,
  sealPlacementPackage,
  syntheticPlacementCodeProfile,
  syntheticPlacementDefinition,
  syntheticPlacementEvidence,
  syntheticPlacementPackage,
} from './fixtures/placement-rules.mjs'

const fixtureDocument = JSON.parse(readFileSync('tests/fixtures/placement.json', 'utf8'))
const fixtures = fixtureDocument.fixtures
const fixture = (fixtureId) => {
  const value = fixtures.find((row) => row.fixtureId === fixtureId)
  assert.ok(value, `Missing independent fixture ${fixtureId}`)
  return value
}

test('canonical points preserve input number meaning without binary fractions', () => {
  assert.deepEqual(canonicalPoint({ x: 0.1, y: 300 }), { x: '0.1', y: '300' })
  assert.throws(() => canonicalPoint({ x: Number.NaN, y: 0 }))
})

test('independent axis-aligned rectangle frame has exact hand-derived dimensions', () => {
  const row = fixture('two-by-one-hand-derived')
  const frame = rectangleFrame(row.polygon)
  assert.equal(frame.kind, 'rectangle')
  assert.deepEqual(frame.origin, { x: '0', y: '0' })
  assert.equal(frame.axisU.x, '1')
  assert.equal(frame.axisU.y, '0')
  assert.equal(frame.axisV.x, '0')
  assert.equal(frame.axisV.y, '1')
  assert.equal(frame.lengthU, '400')
  assert.equal(frame.lengthV, '200')
})

test('independent rotated rectangle frame preserves the documented origin and axes', () => {
  const row = fixture('rotated-square-hand-derived')
  const frame = rectangleFrame(row.polygon)
  assert.equal(frame.kind, 'rectangle')
  assert.deepEqual(frame.origin, { x: '0', y: '0' })
  assert.deepEqual(frame.axisU, row.axes.u)
  assert.deepEqual(frame.axisV, row.axes.v)
  assert.equal(frame.lengthU, row.expected.unscaledLengthU)
  assert.equal(frame.lengthV, row.expected.unscaledLengthV)
})

test('near rectangles follow the explicit relative perpendicular tolerance', () => {
  const within = rectangleFrame(fixture('near-rectangle-within-relative-tolerance').polygon)
  const outside = rectangleFrame(fixture('near-rectangle-outside-relative-tolerance').polygon)
  assert.equal(within.kind, 'rectangle')
  assert.equal(outside.kind, 'failure')
  assert.equal(outside.findings[0].code, 'placement-not-rectangular')
})

test('geometry confirmation digest is canonical and polygon-specific', async () => {
  const points = fixture('two-by-one-hand-derived').polygon
  const digest = await geometryConfirmationDigest(points)
  assert.match(digest, /^[a-f0-9]{64}$/)
  assert.equal(await geometryConfirmationDigest(points), digest)
  assert.notEqual(await geometryConfirmationDigest(points.map((point, index) =>
    index === 2 ? { ...point, y: 201 } : point)), digest)
})

test('Room confirmation is additive and other route kinds cannot carry it', async () => {
  const points = fixture('two-by-one-hand-derived').polygon
  const polygonDigest = await geometryConfirmationDigest(points)
  const room = {
    id: crypto.randomUUID(), label: 'Synthetic room', locked: false, kind: 'Room',
    points, geometryConfirmation: {
      polygonDigest, confirmedAt: '2026-12-15T00:00:00.000Z', confirmedBy: 'synthetic-admin',
    },
  }
  const project = (route) => ({
    schema: 1, id: crypto.randomUUID(), name: 'Confirmation', address: '', jurisdiction: '',
    occupancy: '', work: 'New construction', sources: [],
    floors: [{ id: crypto.randomUUID(), name: 'Floor 1', base: 'blank', width: 1000, height: 800,
      scale: null, devices: [], routes: [route] }],
  })
  assert.equal(projectSchema.safeParse(project(room)).success, true)
  assert.equal(projectSchema.safeParse(project({ ...room, kind: 'Boundary' })).success, false)
})

test('confirm Room geometry returns an unsaved normal candidate without mutating the project', async () => {
  const project = makeProject('Confirmation candidate')
  const points = fixture('two-by-one-hand-derived').polygon
  const room = {
    id: crypto.randomUUID(), label: 'Synthetic room', locked: false, kind: 'Room', points,
  }
  project.floors[0].routes.push(room)
  const candidate = await confirmRoomGeometry(
    project, project.floors[0].id, room.id, 'synthetic-admin', '2026-12-15T00:00:00.000Z',
  )
  assert.equal(project.floors[0].routes[0].geometryConfirmation, undefined)
  assert.deepEqual(candidate.floors[0].routes[0].geometryConfirmation, {
    polygonDigest: await geometryConfirmationDigest(points),
    confirmedAt: '2026-12-15T00:00:00.000Z',
    confirmedBy: 'synthetic-admin',
  })
  assert.equal(projectSchema.safeParse(candidate).success, true)
  await assert.rejects(
    confirmRoomGeometry(project, project.floors[0].id, crypto.randomUUID(), 'synthetic-admin'),
    /Select a valid rectangular Room/,
  )
})

test('editor changes clear only confirmation for Room points that changed', async () => {
  const project = makeProject('Confirmation invalidation')
  const room = {
    id: crypto.randomUUID(), label: 'Synthetic room', locked: false, kind: 'Room',
    points: fixture('two-by-one-hand-derived').polygon,
  }
  project.floors[0].routes.push(room)
  const confirmed = await confirmRoomGeometry(project, project.floors[0].id, room.id, 'synthetic-admin')
  const before = confirmed.floors[0]
  const labelOnly = clearChangedRoomConfirmations(before, {
    ...before,
    routes: [{ ...before.routes[0], label: 'Renamed Room' }],
  })
  assert.equal(labelOnly.routes[0].geometryConfirmation, before.routes[0].geometryConfirmation)
  const changed = clearChangedRoomConfirmations(before, {
    ...before,
    routes: [{ ...before.routes[0], points: before.routes[0].points.map((point) => ({ ...point })) }],
  })
  assert.equal(changed.routes[0].geometryConfirmation, undefined)
  assert.deepEqual(changed.routes[0].points, before.routes[0].points)
})


test('legacy electrical rule packages parse without placement fields or byte changes', async () => {
  const unsignedDefinition = {
    id: 'studio.continuous', packageId: 'studio.electrical', revision: 1,
    title: 'Studio continuous reserve', kind: 'studio-policy', operation: 'continuous-capacity', operationVersion: 1,
    inputs: {
      used: { type: 'decimal', unit: 'A', sourceRequired: false },
      limit: { type: 'decimal', unit: 'A', sourceRequired: false },
    },
    applicability: { op: 'always' }, exceptions: [], unresolvedConditions: [],
    threshold: { output: 'remaining', comparison: 'gte', value: '0' },
    explanation: 'Synthetic Studio policy only.', sourceLocators: [], professionalReview: 'none',
    verification: 'source-checked', jurisdiction: null, adoptedEdition: null, amendments: [],
    effectiveApplicability: null, sourceFactIds: [],
  }
  const definition = { ...unsignedDefinition, digest: await contentDigest(unsignedDefinition) }
  const unsignedPackage = {
    kind: 'rules', id: 'studio.electrical', revision: 1, definitions: [definition], codeProfile: null,
    createdAt: '2026-12-15T00:00:00.000Z', createdBy: 'Synthetic fixture', reason: 'Legacy compatibility', rollbackOf: null,
  }
  const legacy = { ...unsignedPackage, digest: await contentDigest(unsignedPackage) }
  const parsed = rulePackageSchema.parse(legacy)
  assert.equal(Object.hasOwn(parsed, 'placementDefinitions'), false)
  assert.equal(canonicalize(parsed.definitions), canonicalize(legacy.definitions))
  assert.equal(await contentDigest(parsed), legacy.digest)
})

test('placement schema requires four exact sourced constraints and strict content', async () => {
  const definition = await syntheticPlacementDefinition()
  assert.equal(placementDefinitionSchema.safeParse(definition).success, true)
  assert.equal(placementDefinitionSchema.safeParse({ ...definition, unexpected: true }).success, false)
  const mismatched = structuredClone(definition)
  mismatched.constraints.spacingU.value = '29'
  assert.equal(placementDefinitionSchema.safeParse(mismatched).success, false)
  const wrongFactUnit = structuredClone(definition)
  wrongFactUnit.constraints.wallV.fact.unit = 'm'
  assert.equal(placementDefinitionSchema.safeParse(wrongFactUnit).success, false)
})

test('valid synthetic placement evidence resolves one deterministic definition', async () => {
  const evidence = await syntheticPlacementEvidence()
  const definitions = await validatePlacementPackage(evidence, syntheticPlacementCodeProfile())
  assert.deepEqual(definitions, evidence.package.placementDefinitions)
})

async function expectPlacementFailure(evidence, code, profile = syntheticPlacementCodeProfile()) {
  await assert.rejects(validatePlacementPackage(evidence, profile), (error) => {
    assert.ok(error instanceof PlacementEvidenceError)
    assert.equal(error.code, code)
    return true
  })
}

test('package and definition digest corruption block placement evidence', async () => {
  const valid = await syntheticPlacementEvidence()
  const packageCorruption = structuredClone(valid)
  packageCorruption.package.reason = 'Changed after sealing'
  await expectPlacementFailure(packageCorruption, 'placement-package-digest-mismatch')

  const definition = await syntheticPlacementDefinition({ title: 'Changed definition title' })
  const corruptedPackage = await syntheticPlacementPackage({ placementDefinitions: [definition] })
  corruptedPackage.placementDefinitions[0].title = 'Changed again without resealing definition'
  const definitionCorruption = await syntheticPlacementEvidence({ package: await sealPlacementPackage(corruptedPackage) })
  await expectPlacementFailure(definitionCorruption, 'placement-definition-digest-mismatch')
})

test('missing, wrong, and stale G3/G4 attestations fail closed', async () => {
  const valid = await syntheticPlacementEvidence()
  const cases = [
    ['placement-g3-review-required', (row) => { row.comparisons = [] }],
    ['placement-g4-review-required', (row) => { row.reviews = [] }],
    ['placement-g3-review-required', (row) => { row.comparisons[0].decision = 'reviewed' }],
    ['placement-g4-review-required', (row) => { row.reviews[0].decision = 'reconciled' }],
    ['placement-g3-review-required', (row) => { row.comparisons[0].revision = 2 }],
    ['placement-g4-review-required', (row) => { row.reviews[0].digest = '0'.repeat(64) }],
    ['placement-g3-review-required', (row) => { row.comparisons[0].subjectDigest = '0'.repeat(64) }],
    ['placement-g4-review-required', (row) => { row.reviews[0].scope = 'other-operation@1' }],
    ['placement-g3-review-required', (row) => { row.comparisons[0].kind = 'catalog' }],
  ]
  for (const [code, mutate] of cases) {
    const evidence = structuredClone(valid)
    mutate(evidence)
    await expectPlacementFailure(evidence, code)
  }
})

test('unresolved profiles, placement conditions, sources, and versions fail closed', async () => {
  const valid = await syntheticPlacementEvidence()
  await expectPlacementFailure(valid, 'placement-code-profile-mismatch', syntheticPlacementCodeProfile({ jurisdiction: 'Other' }))
  for (const overrides of [
    { jurisdiction: null },
    { projectDate: null },
    { adoptedEdition: null },
    { effectiveDates: [] },
    { evidence: [] },
    { verification: 'unverified' },
  ]) {
    await expectPlacementFailure(
      valid,
      'placement-code-profile-unresolved',
      syntheticPlacementCodeProfile(overrides),
    )
  }

  const unresolvedProfile = await syntheticPlacementPackage({ codeProfile: syntheticPlacementCodeProfile({ verification: 'unverified' }) })
  await expectPlacementFailure(await syntheticPlacementEvidence({ package: unresolvedProfile }), 'placement-code-profile-unresolved')

  const unresolvedDefinition = await syntheticPlacementDefinition({ unresolvedConditions: ['Unresolved synthetic condition'] })
  await expectPlacementFailure(await syntheticPlacementEvidence({
    package: await syntheticPlacementPackage({ placementDefinitions: [unresolvedDefinition] }),
  }), 'placement-conditions-unresolved')

  const missingPinpoint = await syntheticPlacementDefinition()
  missingPinpoint.constraints.spacingU.fact.locator = null
  const missingPinpointPackage = await syntheticPlacementPackage({ placementDefinitions: [await sealPlacementDefinition(missingPinpoint)] })
  await expectPlacementFailure(await syntheticPlacementEvidence({ package: missingPinpointPackage }), 'placement-source-pinpoint-missing')

  const unsupported = await syntheticPlacementDefinition()
  unsupported.operationVersion = 2
  const unsupportedPackage = await syntheticPlacementPackage({ placementDefinitions: [await sealPlacementDefinition(unsupported)] })
  await expectPlacementFailure(await syntheticPlacementEvidence({ package: unsupportedPackage }), 'placement-operation-unsupported')

  const unverified = await syntheticPlacementDefinition({ verification: 'unverified' })
  await expectPlacementFailure(await syntheticPlacementEvidence({
    package: await syntheticPlacementPackage({ placementDefinitions: [unverified] }),
  }), 'placement-definition-unverified')

  const inapplicable = await syntheticPlacementDefinition({ applicability: { op: 'never' } })
  await expectPlacementFailure(await syntheticPlacementEvidence({
    package: await syntheticPlacementPackage({ placementDefinitions: [inapplicable] }),
  }), 'placement-not-applicable')
})

test('applicable definitions with conflicting axis values cannot be selected', async () => {
  const first = await syntheticPlacementDefinition()
  const alternateConstraints = structuredClone(first.constraints)
  alternateConstraints.spacingU.value = '25'
  alternateConstraints.spacingU.fact.value = '25'
  const second = await syntheticPlacementDefinition({ id: 'synthetic.alternate-grid', constraints: alternateConstraints })
  const rulePackage = await syntheticPlacementPackage({ placementDefinitions: [first, second] })
  await expectPlacementFailure(await syntheticPlacementEvidence({ package: rulePackage }), 'placement-constraint-conflict')
})


test('placement package loading uses exact same-origin catalog reads in deterministic order', async (t) => {
  const last = await syntheticPlacementPackage({ id: 'z.last', revision: 2 })
  const first = await syntheticPlacementPackage({ id: 'a.first', revision: 1 })
  let electrical = await syntheticPlacementPackage({ id: 'electrical.only', revision: 1 })
  delete electrical.placementDefinitions
  electrical = await sealPlacementPackage(electrical)
  const packages = [last, first, electrical]
  const calls = []
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const url = String(input)
    calls.push({ url, options })
    assert.ok(url.startsWith('/api/v1/catalog/'))
    assert.equal(options.credentials, 'same-origin')
    if (url === '/api/v1/catalog/packages?kind=rules') {
      return new Response(JSON.stringify(packages.map((row) => ({
        kind: row.kind, id: row.id, revision: row.revision, digest: row.digest,
      }))), { status: 200 })
    }
    const evidenceMatch = /^\/api\/v1\/catalog\/packages\/rules\/([a-z0-9.-]+)\/(\d+)\/placement-evidence$/.exec(url)
    if (evidenceMatch) {
      const rulePackage = packages.find((row) => row.id === evidenceMatch[1] && row.revision === Number(evidenceMatch[2]))
      return new Response(JSON.stringify({ package: rulePackage, comparisons: [], reviews: [] }), { status: 200 })
    }
    const exactMatch = /^\/api\/v1\/catalog\/packages\/rules\/([a-z0-9.-]+)\/(\d+)$/.exec(url)
    if (exactMatch) {
      const rulePackage = packages.find((row) => row.id === exactMatch[1] && row.revision === Number(exactMatch[2]))
      return new Response(JSON.stringify(rulePackage), { status: 200 })
    }
    return new Response(JSON.stringify({ error: { code: 'not-found' } }), { status: 404 })
  })
  const loaded = await loadPlacementPackages()
  assert.deepEqual(loaded.map((row) => row.package.id), ['a.first', 'z.last'])
  assert.equal(calls.filter(({ url }) => url.endsWith('/placement-evidence')).length, 2)
  assert.equal(calls.some(({ url }) => url.includes('electrical.only') && url.endsWith('/placement-evidence')), false)
})


async function definitionWithLimits(limits) {
  const definition = await syntheticPlacementDefinition()
  for (const axis of ['spacingU', 'spacingV', 'wallU', 'wallV']) {
    definition.constraints[axis].value = limits[axis]
    definition.constraints[axis].fact.value = limits[axis]
  }
  return sealPlacementDefinition(definition)
}

async function replaceEvidenceDefinition(evidence, definition) {
  evidence.package = await sealPlacementPackage({ ...evidence.package, placementDefinitions: [definition] })
  for (const row of [...evidence.comparisons, ...evidence.reviews]) {
    row.digest = evidence.package.digest
    row.subjectDigest = evidence.package.digest
  }
  return evidence
}

async function generationInput(fixtureId = 'two-by-one-hand-derived') {
  const row = fixture(fixtureId)
  const evidence = await syntheticPlacementEvidence({
    package: await syntheticPlacementPackage({ placementDefinitions: [await definitionWithLimits(row.limits)] }),
  })
  const points = row.polygon.map((point) => ({ ...point }))
  const room = {
    id: crypto.randomUUID(), label: row.fixtureId, locked: false, kind: 'Room', points,
    geometryConfirmation: {
      polygonDigest: await geometryConfirmationDigest(points),
      confirmedAt: '2026-12-15T02:00:00.000Z', confirmedBy: 'Synthetic administrator',
    },
  }
  const floor = {
    id: crypto.randomUUID(), name: 'Synthetic floor', base: 'blank', width: 10000, height: 10000,
    scale: { ...row.scale, a: { ...row.scale.a }, b: { ...row.scale.b } }, devices: [], routes: [room],
  }
  return {
    baseRevision: 7, floor, room, evidence, codeProfile: syntheticPlacementCodeProfile(),
    ceiling: 'flat-smooth-unobstructed', proposalId: `proposal-${fixtureId}`,
    generatedAt: '2026-12-15T03:00:00.000Z', generatedBy: 'Synthetic administrator',
  }
}

function assertGridProposal(result) {
  assert.equal(result.kind, 'proposal', JSON.stringify(result.findings))
  return result
}

test('every independent hand-derived grid fixture matches exact counts, coordinates, pitches, and wall gaps', async () => {
  for (const row of fixtures.filter((candidate) => candidate.caseType === 'grid')) {
    const result = assertGridProposal(await generateSmokeGrid(await generationInput(row.fixtureId)))
    assert.equal(result.outputs.countU, row.expected.countU, row.fixtureId)
    assert.equal(result.outputs.countV, row.expected.countV, row.fixtureId)
    assert.equal(result.outputs.count, row.expected.countU * row.expected.countV, row.fixtureId)
    assert.equal(result.outputs.pitchU, row.expected.pitchU, row.fixtureId)
    assert.equal(result.outputs.pitchV, row.expected.pitchV, row.fixtureId)
    assert.equal(result.outputs.wallUStart, row.expected.edgeU, row.fixtureId)
    assert.equal(result.outputs.wallUEnd, row.expected.edgeU, row.fixtureId)
    assert.equal(result.outputs.wallVStart, row.expected.edgeV, row.fixtureId)
    assert.equal(result.outputs.wallVEnd, row.expected.edgeV, row.fixtureId)
    assert.deepEqual(result.outputs.points.map((point) => point.local), row.expected.local, row.fixtureId)
    assert.deepEqual(result.outputs.points.map((point) => point.plan), row.expected.plan, row.fixtureId)
    assert.deepEqual(result.outputs.points.map((point) => point.proposalPointId),
      row.expected.local.map((_, index) => `point-${index + 1}`), row.fixtureId)
    assert.equal(result.geometry.lengthU, row.expected.lengthU, row.fixtureId)
    assert.equal(result.geometry.lengthV, row.expected.lengthV, row.fixtureId)
    assert.equal(result.inputDigest, await placementInputDigest({
      floorId: result.floorId, roomId: result.roomId, geometry: result.geometry, scale: result.scale,
      package: result.package, reviewEvidence: result.reviewEvidence, codeProfile: result.codeProfile,
      constraints: result.constraints, existingSmokeDetectors: [], ceiling: result.ceiling,
      operation: result.operation, operationVersion: result.operationVersion,
      algorithmVersion: result.algorithmVersion, assumptions: result.assumptions,
    }), row.fixtureId)
  }
})

test('generation is deterministic, network-independent, and excludes session attribution from its input digest', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Network is forbidden for generation') })
  const input = await generationInput()
  const first = assertGridProposal(await generateSmokeGrid(input))
  const second = assertGridProposal(await generateSmokeGrid({
    ...input, proposalId: 'different-session', generatedAt: '2027-01-01T00:00:00.000Z', generatedBy: 'Another actor',
  }))
  assert.equal(first.inputDigest, second.inputDigest)
  assert.deepEqual(first.outputs, second.outputs)
  assert.deepEqual(first.generatedOutputs, second.generatedOutputs)
  assert.notEqual(first.proposalId, second.proposalId)
  assert.equal(first.acceptable, true)
})

test('invalid or missing constraint values return no coordinates', async () => {
  const cases = [
    ['zero', 'placement-constraint-invalid', (definition) => {
      definition.constraints.spacingU.value = '0'
      definition.constraints.spacingU.fact.value = '0'
    }],
    ['negative', 'placement-schema-invalid', (definition) => {
      definition.constraints.spacingU.value = '-1'
      definition.constraints.spacingU.fact.value = '-1'
    }],
    ['missing', 'placement-schema-invalid', (definition) => { delete definition.constraints.wallV }],
    ['non-finite', 'placement-schema-invalid', (definition) => {
      definition.constraints.spacingV.value = 'Infinity'
      definition.constraints.spacingV.fact.value = 'Infinity'
    }],
    ['wrong-unit', 'placement-schema-invalid', (definition) => {
      definition.constraints.wallU.unit = 'm'
      definition.constraints.wallU.fact.unit = 'm'
    }],
  ]
  for (const [name, reason, mutate] of cases) {
    const input = await generationInput()
    const definition = structuredClone(input.evidence.package.placementDefinitions[0])
    mutate(definition)
    await replaceEvidenceDefinition(input.evidence, await sealPlacementDefinition(definition))
    const result = await generateSmokeGrid(input)
    assert.equal(result.kind, 'failure', name)
    assert.equal(Object.hasOwn(result, 'outputs'), false, name)
    assert.equal(result.findings[0].code, 'placement-evidence-invalid', name)
    assert.equal(result.findings[0].details?.reason, reason, name)
  }
})

test('unconfirmed geometry, stale polygon digests, and unresolved scales return no coordinates', async () => {
  const unconfirmed = await generationInput()
  delete unconfirmed.room.geometryConfirmation
  const unconfirmedResult = await generateSmokeGrid(unconfirmed)
  assert.equal(unconfirmedResult.kind, 'failure')
  assert.equal(unconfirmedResult.findings[0].code, 'placement-confirmation-required')
  assert.equal(Object.hasOwn(unconfirmedResult, 'outputs'), false)

  const mismatched = await generationInput()
  mismatched.room.geometryConfirmation.polygonDigest = '0'.repeat(64)
  const mismatchedResult = await generateSmokeGrid(mismatched)
  assert.equal(mismatchedResult.kind, 'failure')
  assert.equal(mismatchedResult.findings[0].code, 'placement-confirmation-stale')

  const missingScale = await generationInput()
  missingScale.floor.scale = null
  const missingScaleResult = await generateSmokeGrid(missingScale)
  assert.equal(missingScaleResult.kind, 'failure')
  assert.equal(missingScaleResult.findings[0].code, 'placement-scale-unresolved')

  const scaleUnconfirmed = await generationInput()
  scaleUnconfirmed.floor.scale.confirmed = false
  const unconfirmedScaleResult = await generateSmokeGrid(scaleUnconfirmed)
  assert.equal(unconfirmedScaleResult.kind, 'failure')
  assert.equal(unconfirmedScaleResult.findings[0].code, 'placement-scale-unresolved')

  const inapplicableDetail = await generationInput()
  inapplicableDetail.floor.details = [{ a: { x: 0, y: 0 }, b: { x: 500, y: 300 }, scale: null }]
  const inapplicableResult = await generateSmokeGrid(inapplicableDetail)
  assert.equal(inapplicableResult.kind, 'failure')
  assert.equal(inapplicableResult.findings[0].code, 'placement-scale-unresolved')

  const ambiguousDetail = await generationInput()
  ambiguousDetail.floor.scale = null
  ambiguousDetail.floor.details = [
    { a: { x: 0, y: 0 }, b: { x: 500, y: 300 }, scale: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 10, confirmed: true } },
    { a: { x: 0, y: 0 }, b: { x: 400, y: 200 }, scale: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, feet: 10, confirmed: true } },
  ]
  const ambiguousResult = await generateSmokeGrid(ambiguousDetail)
  assert.equal(ambiguousResult.kind, 'failure')
  assert.equal(ambiguousResult.findings[0].code, 'placement-scale-unresolved')

  const crossingDetail = await generationInput()
  crossingDetail.floor.details = [{
    a: { x: 350, y: 150 }, b: { x: 500, y: 300 },
    scale: { a: { x: 350, y: 150 }, b: { x: 450, y: 150 }, feet: 10, confirmed: true },
  }]
  const crossingResult = await generateSmokeGrid(crossingDetail)
  assert.equal(crossingResult.kind, 'failure')
  assert.equal(crossingResult.findings[0].code, 'placement-scale-unresolved')
})

test('unsupported rooms, shapes, and ceiling conditions return no coordinates', async () => {
  const nonRoom = await generationInput()
  nonRoom.room.kind = 'Boundary'
  const nonRoomResult = await generateSmokeGrid(nonRoom)
  assert.equal(nonRoomResult.kind, 'failure')
  assert.equal(nonRoomResult.findings[0].code, 'placement-room-required')

  for (const [expectedCode, points] of [
    ['placement-rectangle-vertices', [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 0, y: 200 }]],
    ['placement-rectangle-distinct', [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]],
    ['placement-rectangle-distinct', [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 200 }, { x: 0, y: 0 }]],
    ['placement-self-intersecting', [{ x: 0, y: 0 }, { x: 400, y: 200 }, { x: 0, y: 200 }, { x: 400, y: 0 }]],
    ['placement-not-rectangular', [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 200 }, { x: 10, y: 200 }]],
    ['placement-not-rectangular', fixture('near-rectangle-outside-relative-tolerance').polygon],
    ['placement-non-finite-geometry', [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: Infinity, y: 200 }, { x: 0, y: 200 }]],
  ]) {
    const input = await generationInput()
    input.room.points = points
    input.room.geometryConfirmation.polygonDigest = expectedCode === 'placement-non-finite-geometry'
      ? '0'.repeat(64)
      : await geometryConfirmationDigest(points)
    const result = await generateSmokeGrid(input)
    assert.equal(result.kind, 'failure')
    assert.equal(result.findings[0].code, expectedCode)
    assert.equal(Object.hasOwn(result, 'outputs'), false)
  }

  for (const ceiling of ['unknown', 'unsupported']) {
    const input = await generationInput()
    input.ceiling = ceiling
    const result = await generateSmokeGrid(input)
    assert.equal(result.kind, 'failure')
    assert.equal(result.findings[0].code, 'placement-ceiling-unsupported')
    assert.equal(Object.hasOwn(result, 'outputs'), false)
  }
})

test('existing smoke detectors inside or on the boundary block generation without non-smoke false positives', async () => {
  for (const row of fixtureDocument.existingDetectorFixtures) {
    const input = await generationInput(row.roomFixtureId)
    input.floor.devices = [{ id: crypto.randomUUID(), label: 'Existing device', locked: false, angle: 0, ...row.device }]
    const result = await generateSmokeGrid(input)
    if (row.expectedFinding) {
      assert.equal(result.kind, 'failure', row.fixtureId)
      assert.equal(result.findings[0].code, row.expectedFinding, row.fixtureId)
    } else {
      assert.equal(result.kind, 'proposal', row.fixtureId)
    }
  }
})

test('axis and total-count resource bounds return no partial coordinates', async () => {
  const axis = await generationInput()
  axis.floor.scale.feet = 750.025
  const axisResult = await generateSmokeGrid(axis)
  assert.equal(axisResult.kind, 'failure')
  assert.equal(axisResult.findings[0].code, 'placement-count-bound')
  assert.equal(Object.hasOwn(axisResult, 'outputs'), false)

  const total = await generationInput()
  total.room.points = [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 400 }, { x: 0, y: 400 }]
  total.room.geometryConfirmation.polygonDigest = await geometryConfirmationDigest(total.room.points)
  total.floor.scale.feet = 250
  const totalResult = await generateSmokeGrid(total)
  assert.equal(totalResult.kind, 'failure')
  assert.equal(totalResult.findings[0].code, 'placement-count-bound')
  assert.equal(Object.hasOwn(totalResult, 'outputs'), false)
})


function moveModification(proposal, proposalPointId, local, plan) {
  const original = proposal.outputs.points.find((point) => point.proposalPointId === proposalPointId)
  assert.ok(original, `Missing active proposal point ${proposalPointId}`)
  return {
    proposalPointId, action: 'move', original: { local: original.local, plan: original.plan },
    revised: { local, plan }, actor: 'Synthetic modifier', at: '2026-12-15T04:00:00.000Z',
  }
}

function removeModification(proposal, proposalPointId) {
  const original = proposal.outputs.points.find((point) => point.proposalPointId === proposalPointId)
  assert.ok(original, `Missing active proposal point ${proposalPointId}`)
  return {
    proposalPointId, action: 'remove', original: { local: original.local, plan: original.plan },
    revised: null, actor: 'Synthetic modifier', at: '2026-12-15T04:00:00.000Z',
  }
}

test('independent arbitrary valid and invalid move fixtures preserve history and recalculate coverage', async () => {
  for (const row of fixtureDocument.modifiedLayoutFixtures) {
    const proposal = assertGridProposal(await generateSmokeGrid(await generationInput(row.roomFixtureId)))
    const modifications = row.moves.map((move) => moveModification(proposal, move.proposalPointId, move.local, move.plan))
    const modified = modifySmokeGrid(proposal, modifications)
    assert.equal(modified.acceptable, row.expectedAcceptable, row.fixtureId)
    assert.equal(modified.modifications.length, modifications.length, row.fixtureId)
    assert.deepEqual(modified.generatedOutputs, proposal.generatedOutputs, row.fixtureId)
    assert.deepEqual(proposal.modifications, [], row.fixtureId)
    assert.equal(modified.inputDigest, proposal.inputDigest, row.fixtureId)
    if (row.expectedFindings) {
      assert.ok(row.expectedFindings.every((code) => modified.findings.some((finding) => finding.code === code)), row.fixtureId)
    }
    if (!row.expectedAcceptable) {
      assert.equal(modified.outputs.points.length, proposal.outputs.points.length, row.fixtureId)
      assert.deepEqual(modified.outputs.points[0].local, row.moves[0].local, row.fixtureId)
    }
  }
})

test('ghost local conversion shares engine precision for rotated nonterminating scale geometry', async () => {
  const proposal = assertGridProposal(await generateSmokeGrid(await generationInput()))
  proposal.geometry = {
    ...proposal.geometry,
    origin: { x: '0', y: '0' },
    axisU: { x: '0.3333333333333333333333333333333333333333', y: '0.6666666666666666666666666666666666666667' },
    axisV: { x: '-0.6666666666666666666666666666666666666667', y: '0.3333333333333333333333333333333333333333' },
    lengthU: '40', lengthV: '20',
  }
  proposal.scale = { ...proposal.scale, a: { x: '0', y: '0' }, b: { x: '1', y: '1' }, feet: '1' }
  const plan = { x: 1, y: 1 }
  const local = localPointFromPlan(plan, proposal.geometry, proposal.scale)
  const original = proposal.outputs.points[0]
  const modified = modifySmokeGrid(proposal, [{
    proposalPointId: original.proposalPointId, action: 'move', original: { local: original.local, plan: original.plan },
    revised: { local, plan: canonicalPoint(plan) }, actor: 'Synthetic reviewer', at: '2026-12-15T00:00:00.000Z',
  }])
  assert.ok(!modified.findings.some((finding) => finding.code === 'placement-coordinate-mismatch'))
  assert.deepEqual(modified.outputs.points[0].local, local)
})

test('out-of-room, wall, and relevant-neighbor violations remain visible and block acceptance', async () => {
  const outsideProposal = assertGridProposal(await generateSmokeGrid(await generationInput()))
  const outside = modifySmokeGrid(outsideProposal, [
    moveModification(outsideProposal, 'point-1', { u: '50', v: '10' }, { x: '500', y: '100' }),
  ])
  assert.equal(outside.acceptable, false)
  assert.ok(outside.findings.some((finding) => finding.code === 'placement-containment'))
  assert.deepEqual(outside.outputs.points[0].local, { u: '50', v: '10' })

  const mismatchProposal = assertGridProposal(await generateSmokeGrid(await generationInput()))
  const mismatch = modifySmokeGrid(mismatchProposal, [
    moveModification(mismatchProposal, 'point-1', { u: '16', v: '10' }, { x: '150', y: '100' }),
  ])
  assert.equal(mismatch.acceptable, false)
  assert.ok(mismatch.findings.some((finding) => finding.code === 'placement-coordinate-mismatch'))
  assert.deepEqual(mismatch.outputs.points[0].local, { u: '15', v: '10' })

  const wallProposal = assertGridProposal(await generateSmokeGrid(await generationInput()))
  const wall = modifySmokeGrid(wallProposal, [
    moveModification(wallProposal, 'point-1', { u: '20', v: '10' }, { x: '200', y: '100' }),
  ])
  assert.equal(wall.acceptable, false)
  assert.ok(wall.findings.some((finding) => finding.code === 'placement-wall-clearance'))

  const neighborInput = await generationInput()
  await replaceEvidenceDefinition(neighborInput.evidence, await definitionWithLimits({
    spacingU: '30', spacingV: '30', wallU: '20', wallV: '15',
  }))
  const neighborProposal = assertGridProposal(await generateSmokeGrid(neighborInput))
  const neighbor = modifySmokeGrid(neighborProposal, [
    moveModification(neighborProposal, 'point-1', { u: '0', v: '10' }, { x: '0', y: '100' }),
    moveModification(neighborProposal, 'point-2', { u: '40', v: '10' }, { x: '400', y: '100' }),
  ])
  assert.equal(neighbor.acceptable, false)
  assert.ok(neighbor.findings.some((finding) => finding.code === 'placement-neighbor-spacing'))
  assert.ok(neighbor.findings.some((finding) => finding.code === 'placement-pairwise-measurement'))
})

test('removal reports reduced count and uncovered cells without deleting diagnostic output history', async () => {
  const proposal = assertGridProposal(await generateSmokeGrid(await generationInput()))
  const modified = modifySmokeGrid(proposal, [removeModification(proposal, 'point-1')])
  assert.equal(modified.acceptable, false)
  assert.equal(modified.outputs.count, 1)
  assert.deepEqual(modified.generatedOutputs, proposal.generatedOutputs)
  assert.equal(modified.modifications[0].action, 'remove')
  assert.equal(modified.modifications[0].revised, null)
  assert.ok(modified.findings.some((finding) => finding.code === 'placement-count-reduced'))
  assert.ok(modified.findings.some((finding) => finding.code === 'placement-uncovered-region'))
})

test('exact room and touching coverage boundaries remain acceptable', async () => {
  const proposal = assertGridProposal(await generateSmokeGrid(await generationInput()))
  const modified = modifySmokeGrid(proposal, [
    moveModification(proposal, 'point-1', { u: '0', v: '10' }, { x: '0', y: '100' }),
  ])
  assert.equal(modified.acceptable, true, JSON.stringify(modified.findings))
  assert.deepEqual(modified.outputs.points[0].local, { u: '0', v: '10' })
  assert.equal(modified.outputs.wallUStart, '0')
})

test('moving two points can expose an uncovered elementary cell without repairing either point', async () => {
  const proposal = assertGridProposal(await generateSmokeGrid(await generationInput()))
  const modified = modifySmokeGrid(proposal, [
    moveModification(proposal, 'point-1', { u: '4', v: '10' }, { x: '40', y: '100' }),
    moveModification(proposal, 'point-2', { u: '36', v: '10' }, { x: '360', y: '100' }),
  ])
  assert.equal(modified.acceptable, false)
  assert.deepEqual(modified.outputs.points.map((point) => point.local.u), ['4', '36'])
  const uncovered = modified.findings.filter((finding) => finding.code === 'placement-uncovered-region')
  assert.ok(uncovered.length > 0)
  assert.ok(uncovered.every((finding) => finding.details?.uStart && finding.details?.uEnd))
})
