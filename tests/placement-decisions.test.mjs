import test from 'node:test'
import assert from 'node:assert/strict'
import { canonicalize } from '../shared/canonical.ts'
import { makeProject, projectSchema } from '../shared/design.ts'
import {
  engineeringSchema,
  sealSnapshot,
  verifyEngineeringIntegrity,
} from '../shared/engineering.ts'
import {
  generateSmokeGrid,
  geometryConfirmationDigest,
  modifySmokeGrid,
  placementDecisionSchema,
  placementDecisionSnapshotSchema,
} from '../shared/placement.ts'
import {
  buildPlacementAcceptance,
  placementStaleness,
  reproducePlacementDecision,
  sealPlacementDecision,
} from '../shared/placementDecisions.ts'
import {
  acceptedPlacementFixture,
  placementProposalFixture,
} from './fixtures/placement-decision.mjs'
import { validateEngineeringTransition } from '../server/engineering.ts'
import { unavailableCatalog } from './fixtures/catalog.mjs'

const empty = () => ({ catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [] })

test('legacy schema one and strict additive placement decisions remain compatible', async () => {
  const legacy = makeProject('Legacy placement project')
  assert.equal(projectSchema.safeParse(legacy).success, true)
  assert.equal(Object.hasOwn(legacy, 'engineering'), false)
  assert.equal(engineeringSchema.safeParse(empty()).success, true)
  assert.equal(Object.hasOwn(empty(), 'placementDecisions'), false)

  const { project, decision } = await acceptedPlacementFixture()
  assert.equal(project.schema, 1)
  assert.equal(placementDecisionSnapshotSchema.safeParse(decision).success, true)
  assert.equal(projectSchema.safeParse(project).success, true)
  assert.equal(engineeringSchema.safeParse(project.engineering).success, true)
  assert.equal(engineeringSchema.safeParse({
    ...project.engineering, placementDecisions: [decision, decision],
  }).success, false)
  assert.equal(placementDecisionSchema.safeParse({ ...decision.content, unknown: true }).success, false)
  const malformed = structuredClone(decision.content)
  malformed.geometry.polygon[0].x = '1.2.3'
  assert.equal(placementDecisionSchema.safeParse(malformed).success, false)
  const duplicateDevice = structuredClone(decision.content)
  duplicateDevice.devices[1].deviceId = duplicateDevice.devices[0].deviceId
  assert.equal(placementDecisionSchema.safeParse(duplicateDevice).success, false)
  const duplicatePoint = structuredClone(decision.content)
  duplicatePoint.devices[1].proposalPointId = duplicatePoint.devices[0].proposalPointId
  assert.equal(placementDecisionSchema.safeParse(duplicatePoint).success, false)
})

test('acceptance allocates ordinary smoke devices and sealed intent without mutating inputs', async () => {
  const fixture = await placementProposalFixture()
  const before = structuredClone(fixture.project)
  const proposalBefore = structuredClone(fixture.proposal)
  const result = await buildPlacementAcceptance(
    fixture.project, 7, fixture.proposal, 'Synthetic administrator', '2026-12-15T05:00:00.000Z',
  )
  assert.deepEqual(fixture.project, before)
  assert.deepEqual(fixture.proposal, proposalBefore)
  assert.equal(result.decision.content.acceptedRevision, 8)
  assert.equal(result.decision.content.acceptedBy, 'Synthetic administrator')
  assert.equal(result.decision.content.acceptedAt, '2026-12-15T05:00:00.000Z')
  assert.deepEqual(result.decision.content.generatedOutputs, fixture.proposal.generatedOutputs)
  assert.deepEqual(result.decision.content.acceptedOutputs, fixture.proposal.outputs)
  assert.deepEqual(result.decision.content.modifications, [])
  assert.deepEqual(result.project.engineering.placementDecisions, [result.decision])
  assert.equal(result.project.engineering.rulePackages.length, 1)
  assert.equal(result.project.floors[0].devices.length, 2)
  assert.deepEqual(result.project.floors[0].devices.map((device) => device.label), ['S-01', 'S-02'])
  assert.ok(result.project.floors[0].devices.every((device) =>
    device.kind === 'S' && device.angle === 0 && device.locked === false && !Object.hasOwn(device, 'load')))
  assert.equal(new Set(result.project.floors[0].devices.map((device) => device.id)).size, 2)
  assert.equal(JSON.stringify(fixture.proposal).includes('deviceId'), false)
  assert.deepEqual(result.intent, {
    decisionId: result.decision.content.decisionId,
    proposalId: fixture.proposal.proposalId,
    baseRevision: 7,
    inputDigest: fixture.proposal.inputDigest,
    decisionDigest: result.decision.digest,
  })
  assert.deepEqual(await sealPlacementDecision(result.decision.content), result.decision)

  const invalid = modifySmokeGrid(fixture.proposal, [{
    proposalPointId: 'point-1', action: 'remove',
    original: { local: fixture.proposal.outputs.points[0].local, plan: fixture.proposal.outputs.points[0].plan },
    revised: null, actor: 'Synthetic administrator', at: '2026-12-15T04:00:00.000Z',
  }])
  await assert.rejects(buildPlacementAcceptance(
    fixture.project, 7, invalid, 'Synthetic administrator', '2026-12-15T05:00:00.000Z',
  ), /acceptable|coverage|count/i)
})

test('a supported fractional 494-detector modification persists a bounded acceptable payload', async (t) => {
  const fixture = await placementProposalFixture()
  const points = [{ x: 0, y: 0 }, { x: 5600, y: 0 }, { x: 5600, y: 7700 }, { x: 0, y: 7700 }]
  fixture.room.points = points
  fixture.room.geometryConfirmation.polygonDigest = await geometryConfirmationDigest(points)
  const generated = await generateSmokeGrid({
    baseRevision: 7, floor: fixture.project.floors[0], room: fixture.room,
    evidence: fixture.evidence, codeProfile: fixture.codeProfile,
    ceiling: 'flat-smooth-unobstructed', proposalId: 'synthetic-large-fractional-grid',
    generatedAt: '2026-12-15T03:00:00.000Z', generatedBy: 'Synthetic administrator',
  })
  assert.equal(generated.kind, 'proposal', JSON.stringify(generated.findings))
  assert.equal(generated.outputs.count, 494)
  const original = generated.outputs.points[0]
  const modified = modifySmokeGrid(generated, [{
    proposalPointId: original.proposalPointId, action: 'move',
    original: { local: original.local, plan: original.plan },
    revised: { local: original.local, plan: original.plan },
    actor: 'Synthetic administrator', at: '2026-12-15T04:00:00.000Z',
  }])
  assert.equal(modified.acceptable, true)
  const acceptance = await buildPlacementAcceptance(
    fixture.project, 7, modified, 'Synthetic administrator', '2026-12-15T05:00:00.000Z',
  )
  const request = JSON.stringify({ project: acceptance.project, revision: 7, placement: acceptance.intent })
  assert.ok(Buffer.byteLength(request) < 24 * 1024 * 1024,
    `Accept request is ${Buffer.byteLength(request)} bytes`)
  t.diagnostic(`494-detector Accept request: ${Buffer.byteLength(request)} bytes`)
  const summary = modified.findings.find((finding) => finding.code === 'placement-pairwise-summary')
  assert.equal(summary?.details?.evaluatedPairs, '121771')
  const measurements = modified.findings.filter((finding) => finding.code === 'placement-pairwise-measurement')
  assert.ok(measurements.length > 0)
  assert.ok(measurements.every((finding) => finding.details?.relevant === 'true'))
  assert.equal(Number(summary?.details?.relevantPairs), measurements.length)
})

test('snapshot-only replay reproduces generated and modified decisions without network', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Network is forbidden for replay') })
  const { decision } = await acceptedPlacementFixture({ modified: true })
  assert.equal(decision.content.modifications.length, 1)
  assert.equal(decision.content.package.placementDefinitions[0].sources[0].attachmentId, null)
  const first = await reproducePlacementDecision(decision)
  const second = await reproducePlacementDecision(decision)
  assert.equal(canonicalize(first), canonicalize(second))
  assert.deepEqual(first.outputs, decision.content.acceptedOutputs)
  assert.deepEqual(first.findings, decision.content.findings)
  assert.equal(first.inputDigest, decision.content.inputDigest)
  assert.ok(first.findings.some((finding) => finding.code === 'placement-pairwise-measurement'))
})

test('decision integrity failures never return numeric passing outputs', async () => {
  const { decision } = await acceptedPlacementFixture({ modified: true })
  const corrupted = structuredClone(decision)
  corrupted.content.acceptedOutputs.points[0].plan.x = '101'
  const snapshotFailure = await reproducePlacementDecision(corrupted)
  assert.equal(snapshotFailure.outputs, null)
  assert.ok(snapshotFailure.findings.some((finding) => finding.code === 'snapshot-digest-mismatch'))
  assert.ok((await verifyEngineeringIntegrity({
    ...empty(), placementDecisions: [corrupted],
  })).some((finding) => finding.code === 'snapshot-digest-mismatch'))

  const wrongInput = await sealSnapshot({ ...decision.content, inputDigest: '0'.repeat(64) })
  const inputFailure = await reproducePlacementDecision(wrongInput)
  assert.equal(inputFailure.outputs, null)
  assert.ok(inputFailure.findings.some((finding) => finding.code === 'input-digest-mismatch'))
  assert.ok((await verifyEngineeringIntegrity({
    ...empty(), placementDecisions: [wrongInput],
  })).some((finding) => finding.code === 'input-digest-mismatch'))

  for (const unsupportedContent of [
    { ...decision.content, operationVersion: 999 },
    { ...decision.content, algorithmVersion: 999 },
    { ...decision.content, operation: 'unsupported-synthetic-operation' },
  ]) {
    const unsupported = await sealSnapshot(unsupportedContent)
    const unsupportedFailure = await reproducePlacementDecision(unsupported)
    assert.equal(unsupportedFailure.outputs, null)
    assert.ok(unsupportedFailure.findings.some((finding) => finding.code === 'unsupported-operation-version'))
  }

  const mismatch = await sealSnapshot({
    ...decision.content,
    acceptedOutputs: {
      ...decision.content.acceptedOutputs,
      points: decision.content.acceptedOutputs.points.map((point, index) => index === 0
        ? { ...point, plan: { x: '101', y: point.plan.y } }
        : point),
    },
  })
  const replayFailure = await reproducePlacementDecision(mismatch)
  assert.equal(replayFailure.outputs, null)
  assert.ok(replayFailure.findings.some((finding) => finding.code === 'replay-mismatch'))

  const malformed = await sealSnapshot({ ...decision.content, unknown: true })
  const malformedFailure = await reproducePlacementDecision(malformed)
  assert.equal(malformedFailure.outputs, null)
  assert.ok(malformedFailure.findings.some((finding) => finding.code === 'engineering-schema-invalid'))
})

test('resealed replay corruption is an integrity finding and historical decisions are immutable', async () => {
  const { project, decision } = await acceptedPlacementFixture()
  const mismatch = await sealSnapshot({
    ...decision.content,
    acceptedOutputs: {
      ...decision.content.acceptedOutputs,
      points: decision.content.acceptedOutputs.points.map((point, index) => index === 0
        ? { ...point, plan: { x: '101', y: point.plan.y } }
        : point),
    },
  })
  const findings = await verifyEngineeringIntegrity({
    ...project.engineering, placementDecisions: [mismatch],
  })
  assert.ok(findings.some((finding) => finding.code === 'replay-mismatch'))

  const edited = await sealSnapshot({ ...decision.content, acceptedBy: 'A different historical actor' })
  await assert.rejects(validateEngineeringTransition(project.engineering, {
    ...project.engineering, placementDecisions: [edited],
  }, unavailableCatalog), /immutable/i)
  await assert.doesNotReject(validateEngineeringTransition(
    project.engineering, project.engineering, unavailableCatalog,
  ))
})

test('placement staleness reports exact current room scale profile package and device mismatches', async () => {
  const { project, decision } = await acceptedPlacementFixture()
  assert.deepEqual(placementStaleness(project, decision.content), [])

  const moved = structuredClone(project)
  moved.floors[0].devices[0].at.x += 1
  assert.ok(placementStaleness(moved, decision.content).some((finding) =>
    finding.code === 'placement-device-coordinate-mismatch'))

  const missing = structuredClone(project)
  missing.floors[0].devices = missing.floors[0].devices.slice(1)
  assert.ok(placementStaleness(missing, decision.content).some((finding) =>
    finding.code === 'placement-device-missing'))

  const roomChanged = structuredClone(project)
  roomChanged.floors[0].routes[0].points[2].x = 410
  delete roomChanged.floors[0].routes[0].geometryConfirmation
  assert.ok(placementStaleness(roomChanged, decision.content).some((finding) =>
    finding.code === 'placement-geometry-stale'))

  const scaleChanged = structuredClone(project)
  scaleChanged.floors[0].scale.feet = 11
  assert.ok(placementStaleness(scaleChanged, decision.content).some((finding) =>
    finding.code === 'placement-scale-stale'))

  const profileChanged = structuredClone(project)
  profileChanged.engineering.codeProfile.adoptedEdition = 'Different synthetic edition'
  assert.ok(placementStaleness(profileChanged, decision.content).some((finding) =>
    finding.code === 'placement-profile-stale'))

  const packageChanged = structuredClone(project)
  packageChanged.engineering.rulePackages = []
  assert.ok(placementStaleness(packageChanged, decision.content).some((finding) =>
    finding.code === 'placement-package-stale'))
})
