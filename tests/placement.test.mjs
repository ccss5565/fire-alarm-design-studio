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
