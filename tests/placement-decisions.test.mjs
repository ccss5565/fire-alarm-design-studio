import test from 'node:test'
import assert from 'node:assert/strict'
import { canonicalize, contentDigest } from '../shared/canonical.ts'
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
  prepareV2AcceptanceFixture,
} from './fixtures/placement-decision.mjs'
import { validateEngineeringTransition, validatePlacementAcceptance } from '../server/engineering.ts'
import * as versionedPlacement from '../shared/placement.ts'
import * as versionedPlacementDecisions from '../shared/placementDecisions.ts'
import { syntheticHs30 } from './fixtures/m7-catalog.mjs'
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


// --- Task 5: configuration-bound v2 acceptance and replay -----------------

async function acceptedV2Fixture() {
  const fixture = await prepareV2AcceptanceFixture()
  const prepared = await versionedPlacementDecisions.buildPlacementIntermediate({
    currentProject: fixture.project,
    baseRevision: 7,
    proposal: fixture.proposal,
    actor: 'Synthetic administrator',
    acceptedAt: '2026-12-18T05:00:00.000Z',
    identities: fixture.identities,
    route: fixture.route,
  })
  const accepted = await versionedPlacementDecisions.finalizePlacementAcceptance(
    prepared, fixture.equipmentSelections,
  )
  return { ...fixture, beforeProject: fixture.project, prepared, ...accepted }
}

test('v2 intermediate uses caller IDs and NAC routes; finalization requires Equipment bindings', async () => {
  const fixture = await prepareV2AcceptanceFixture()
  assert.equal(fixture.proposal.algorithmVersion, 2)
  const input = {
    currentProject: fixture.project, baseRevision: 7, proposal: fixture.proposal,
    actor: 'Synthetic administrator', acceptedAt: '2026-12-18T05:00:00.000Z',
    identities: fixture.identities, route: fixture.route,
  }
  const prepared = await versionedPlacementDecisions.buildPlacementIntermediate(input)
  assert.deepEqual(prepared.devices.map((entry) => entry.deviceId), fixture.identities.deviceIds)
  assert.ok(prepared.devices.every((entry) => entry.device.load.nac === fixture.route.routeId))
  assert.equal(Object.hasOwn(prepared, 'decision'), false)
  await assert.rejects(
    versionedPlacementDecisions.finalizePlacementAcceptance(prepared),
    /Equipment|selection/i,
  )
  const first = await versionedPlacementDecisions.finalizePlacementAcceptance(
    prepared, fixture.equipmentSelections,
  )
  const secondPrepared = await versionedPlacementDecisions.buildPlacementIntermediate(input)
  const second = await versionedPlacementDecisions.finalizePlacementAcceptance(
    secondPrepared, fixture.equipmentSelections,
  )
  assert.deepEqual(first, second)
  assert.equal(first.decision.content.algorithmVersion, 2)
  assert.deepEqual(first.decision.content.placementInputs, fixture.proposal)
  assert.deepEqual(first.decision.content.placementOutputs.acceptedOutputs, fixture.proposal.outputs)
  assert.deepEqual(first.decision.content.placementOutputs.devices, first.decision.content.devices)
  assert.deepEqual(first.decision.content.equipmentSelections, fixture.equipmentSelections)
  assert.equal(first.decision.content.decisionId, fixture.identities.decisionId)
  assert.deepEqual(first.project.floors[0].devices.map((device) => device.id), fixture.identities.deviceIds)
  assert.deepEqual(first.project.floors[0].devices.map((device) => device.label),
    fixture.identities.deviceIds.map((_, index) => `HS-${String(index + 1).padStart(2, '0')}`))
  assert.ok(first.project.floors[0].devices.every((device) => device.load.nac === fixture.route.routeId))
  assert.equal(versionedPlacement.placementDecisionSchema.safeParse(first.decision.content).success, false)
  assert.equal(versionedPlacement.placementDecisionV2Schema.safeParse(first.decision.content).success, true)
  assert.equal(versionedPlacement.anyPlacementDecisionSnapshotSchema.safeParse(first.decision).success, true)
  assert.equal(engineeringSchema.safeParse(first.project.engineering).success, true)
  assert.equal(projectSchema.safeParse(first.project).success, true)
  assert.equal(versionedPlacement.placementDecisionV2Schema.safeParse({
    ...first.decision.content, placementOutputs: { ...first.decision.content.placementOutputs, unknown: true },
  }).success, false)
})

test('standalone placement rejects v2 even with a valid sealed proposal', async () => {
  const fixture = await prepareV2AcceptanceFixture()
  await assert.rejects(buildPlacementAcceptance(
    fixture.project, 7, fixture.proposal, 'Synthetic administrator', '2026-12-18T05:00:00.000Z',
    { catalogPackage: fixture.pkg },
  ), /algorithm|version|combined|literal/i)
})

test('v2 replay regenerates solely from sealed resolved evidence without catalogs or network', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Network is forbidden for replay') })
  const { decision } = await acceptedV2Fixture()
  const first = await reproducePlacementDecision(decision)
  const second = await reproducePlacementDecision(decision, { catalogPackage: null })
  assert.deepEqual(first, second)
  assert.equal(first.mode, 'sealed-resolved-configuration')
  assert.deepEqual(first.outputs, decision.content.acceptedOutputs)
  assert.deepEqual(first.findings, decision.content.findings)
  assert.equal(first.inputDigest, decision.content.inputDigest)
  assert.equal((await verifyEngineeringIntegrity({
    ...empty(), placementDecisions: [decision],
  })).length, 0)
})

test('v2 corrupted, resealed and mismatched evidence return findings and no numeric output', async () => {
  const { decision } = await acceptedV2Fixture()
  const outerCorruption = structuredClone(decision)
  outerCorruption.content.resolvedConfiguration.content.facts.find((fact) =>
    fact.fieldPath === 'coverage.visibleAreaSqFt').value = '50'
  const outerReplay = await reproducePlacementDecision(outerCorruption)
  assert.equal(outerReplay.outputs, null)
  assert.ok(outerReplay.findings.length > 0)

  for (const mismatch of ['coverage', 'model', 'source']) {
    const content = structuredClone(decision.content)
    const resolved = content.resolvedConfiguration.content
    if (mismatch === 'coverage') {
      resolved.facts.find((fact) => fact.fieldPath === 'coverage.visibleAreaSqFt').value = '50'
    } else if (mismatch === 'model') {
      resolved.modelId = 'synthetic-other-model'
    } else {
      resolved.sources[0].title = 'Resealed mismatched source'
    }
    content.resolvedConfiguration = await sealSnapshot(resolved)
    content.placementInputs.resolvedConfiguration = content.resolvedConfiguration
    content.placementInputs.inputDigest = await versionedPlacement.placementDecisionInputDigest(content.placementInputs)
    content.inputDigest = content.placementInputs.inputDigest
    const resealed = await sealSnapshot(content)
    const replay = await reproducePlacementDecision(resealed)
    assert.equal(replay.outputs, null, mismatch)
    assert.ok(replay.findings.length > 0, mismatch)
    assert.ok((await verifyEngineeringIntegrity({
      ...empty(), placementDecisions: [resealed],
    })).length > 0, mismatch)
  }
})

test('v2 selection identity, target and configuration mismatches become stale without changing v1 rules', async () => {
  const { project, decision } = await acceptedV2Fixture()
  assert.deepEqual(placementStaleness(project, decision.content), [])
  const changed = structuredClone(project)
  changed.engineering.selections[0].content.configuration = structuredClone(syntheticHs30.configurations[0])
  changed.engineering.selections[0] = await sealSnapshot(changed.engineering.selections[0].content)
  const findings = placementStaleness(changed, decision.content)
  assert.ok(findings.some((finding) => finding.code === 'placement-selection-stale'))
  assert.ok(findings.some((finding) => finding.code === 'placement-configuration-stale'))
  const legacy = await acceptedPlacementFixture()
  legacy.project.engineering.selections = changed.engineering.selections
  assert.deepEqual(placementStaleness(legacy.project, legacy.decision.content), [])
})

test('raw algorithm versions dispatch before parsing and malformed v2 never falls into v1', async () => {
  const v2 = await reproducePlacementDecision({ content: { algorithmVersion: 2 }, digest: '0'.repeat(64) })
  assert.equal(v2.outputs, null)
  assert.ok(v2.findings.some((finding) => finding.code === 'engineering-schema-invalid'))
  const unsupported = await reproducePlacementDecision({
    content: { algorithmVersion: 4, operation: 'wall-strobe-coverage', operationVersion: 1 }, digest: '0'.repeat(64),
  })
  assert.equal(unsupported.outputs, null)
  assert.ok(unsupported.findings.some((finding) => finding.code === 'unsupported-operation-version'))
})

test('v1 and v2 proposal and decision schemas reject generation-only anchors', async () => {
  const v1 = await acceptedPlacementFixture()
  const v2 = await acceptedV2Fixture()
  const v1Proposal = { ...structuredClone(v1.proposal), operation: 'documented-device-anchor', family: 'M' }
  const v2Proposal = { ...structuredClone(v2.proposal), operation: 'documented-device-anchor', family: 'M' }
  assert.equal(versionedPlacement.placementProposalSchema.safeParse(v1Proposal).success, false)
  assert.equal(versionedPlacement.placementProposalV2Schema.safeParse(v2Proposal).success, false)
  assert.equal(versionedPlacement.anyPlacementProposalSchema.safeParse(v1Proposal).success, false)
  assert.equal(versionedPlacement.anyPlacementProposalSchema.safeParse(v2Proposal).success, false)

  const v1Decision = { ...structuredClone(v1.decision.content), operation: 'documented-device-anchor', family: 'M' }
  const v2Decision = structuredClone(v2.decision.content)
  v2Decision.operation = 'documented-device-anchor'
  v2Decision.family = 'M'
  v2Decision.placementInputs.operation = 'documented-device-anchor'
  v2Decision.placementInputs.family = 'M'
  assert.equal(versionedPlacement.placementDecisionSchema.safeParse(v1Decision).success, false)
  assert.equal(versionedPlacement.placementDecisionV2Schema.safeParse(v2Decision).success, false)
  assert.equal(versionedPlacement.anyPlacementDecisionSchema.safeParse(v1Decision).success, false)
  assert.equal(versionedPlacement.anyPlacementDecisionSchema.safeParse(v2Decision).success, false)
})

test('standalone server Accept validates but refuses the future combined-only v2 path', async () => {
  const fixture = await acceptedV2Fixture()
  const catalog = {
    getPackage(kind, id, revision) {
      if (kind === 'rules' && id === fixture.evidence.package.id && revision === fixture.evidence.package.revision) {
        return fixture.evidence.package
      }
      if (kind === 'catalog' && id === fixture.pkg.id && revision === fixture.pkg.revision) return fixture.pkg
      throw new Error('not found')
    },
    listAttestations(kind, id, revision, gate) {
      return gate === 'G3' ? fixture.evidence.comparisons : fixture.evidence.reviews
    },
  }
  const intent = {
    decisionId: fixture.decision.content.decisionId,
    proposalId: fixture.decision.content.proposalId,
    baseRevision: 7,
    inputDigest: fixture.decision.content.inputDigest,
    decisionDigest: fixture.decision.digest,
  }
  await assert.rejects(validatePlacementAcceptance(
    fixture.beforeProject, fixture.project, intent, catalog, 'Synthetic administrator', 7,
  ), /combined|version 2|version-2/i)
})


test('finalization rejects intermediate device drift and resealed selection-content drift', async () => {
  const fixture = await prepareV2AcceptanceFixture()
  const input = {
    currentProject: fixture.project, baseRevision: 7, proposal: fixture.proposal,
    actor: 'Synthetic administrator', acceptedAt: '2026-12-18T05:00:00.000Z',
    identities: fixture.identities, route: fixture.route,
  }
  const drifted = await versionedPlacementDecisions.buildPlacementIntermediate(input)
  drifted.devices[0].device.at.x += 1
  await assert.rejects(
    versionedPlacementDecisions.finalizePlacementAcceptance(drifted, fixture.equipmentSelections),
    /prepared|intermediate|device/i,
  )

  const prepared = await versionedPlacementDecisions.buildPlacementIntermediate(input)
  const selection = structuredClone(prepared.currentProject.engineering.selections[0])
  selection.content.configuration.label = 'Drifted configuration with an unchanged pin'
  const resealed = await sealSnapshot(selection.content)
  prepared.currentProject.engineering.selections[0] = resealed
  const bindings = structuredClone(fixture.equipmentSelections)
  bindings[0].digest = resealed.digest
  await assert.rejects(
    versionedPlacementDecisions.finalizePlacementAcceptance(prepared, bindings),
    /Equipment|selection|configuration/i,
  )
})


test('v2 replay rejects resealed embedded proposal drift across every accepted output and provenance field', async (t) => {
  const mutations = [
    ['generated outputs', (proposal) => { proposal.generatedOutputs.pitchU = '999' }],
    ['accepted outputs', (proposal) => { proposal.outputs.points[0].plan.x = '101' }],
    ['findings', (proposal) => {
      proposal.findings.push({ code: 'synthetic-resealed-finding', message: 'SYNTHETIC resealed finding drift' })
    }],
    ['review references', (proposal) => { proposal.reviewReferences.push('SYNTHETIC resealed review drift') }],
    ['proposal ID', (proposal) => { proposal.proposalId = 'synthetic-resealed-proposal-id' }],
    ['generated timestamp', (proposal) => { proposal.generatedAt = '2026-12-18T03:00:01.000Z' }],
    ['generated actor', (proposal) => { proposal.generatedBy = 'Resealed synthetic actor' }],
    ['base revision', (proposal) => { proposal.baseRevision = 6 }],
    ['modifications', (proposal) => {
      const point = proposal.outputs.points[0]
      proposal.modifications.push({
        proposalPointId: point.proposalPointId, action: 'remove',
        original: { local: point.local, plan: point.plan }, revised: null,
        actor: 'Resealed synthetic actor', at: '2026-12-18T04:30:00.000Z',
      })
    }],
    ['acceptable', (proposal) => { proposal.acceptable = false }],
  ]
  for (const [name, mutate] of mutations) {
    await t.test(name, async () => {
      const { decision } = await acceptedV2Fixture()
      const content = structuredClone(decision.content)
      mutate(content.placementInputs)
      content.placementInputs.inputDigest = await versionedPlacement.placementDecisionInputDigest(content.placementInputs)
      content.inputDigest = content.placementInputs.inputDigest
      const resealed = await sealSnapshot(content)
      const replay = await reproducePlacementDecision(resealed)
      assert.equal(replay.outputs, null)
      assert.ok(replay.findings.length > 0)
      assert.ok((await verifyEngineeringIntegrity({
        ...empty(), placementDecisions: [resealed],
      })).length > 0)
    })
  }
})

test('v2 decision refinement rejects drift in mirrored top-level proposal fields', async (t) => {
  const { decision } = await acceptedV2Fixture()
  const mutations = [
    ['proposalId', (content) => { content.proposalId = 'top-level-proposal-drift' }],
    ['acceptedRevision', (content) => { content.acceptedRevision += 1 }],
    ['geometry', (content) => { content.geometry.polygonDigest = '0'.repeat(64) }],
    ['generatedOutputs', (content) => { content.generatedOutputs.pitchU = '999' }],
    ['acceptedOutputs', (content) => { content.acceptedOutputs.points[0].plan.x = '101' }],
    ['findings', (content) => {
      content.findings.push({ code: 'synthetic-top-level-finding', message: 'SYNTHETIC top-level finding drift' })
    }],
    ['reviewReferences', (content) => { content.reviewReferences.push('SYNTHETIC top-level review drift') }],
    ['generatedAt', (content) => { content.generatedAt = '2026-12-18T03:00:01.000Z' }],
    ['generatedBy', (content) => { content.generatedBy = 'Top-level synthetic actor' }],
    ['catalogModel', (content) => { content.catalogModel.modelId = 'synthetic-other-model' }],
  ]
  for (const [name, mutate] of mutations) {
    await t.test(name, () => {
      const content = structuredClone(decision.content)
      mutate(content)
      assert.equal(versionedPlacement.placementDecisionV2Schema.safeParse(content).success, false)
    })
  }
})

test('v2 replay rejects resealed selected-condition drift even when configuration evidence references are unchanged', async () => {
  const { decision } = await acceptedV2Fixture()
  const content = structuredClone(decision.content)
  const coverage = content.resolvedConfiguration.content.facts.find((fact) => fact.fieldPath === 'coverage.visibleAreaSqFt')
  delete coverage.conditions.waveform
  content.resolvedConfiguration = await sealSnapshot(content.resolvedConfiguration.content)
  content.placementInputs.resolvedConfiguration = content.resolvedConfiguration
  content.placementInputs.inputDigest = await versionedPlacement.placementDecisionInputDigest(content.placementInputs)
  content.inputDigest = content.placementInputs.inputDigest
  const resealed = await sealSnapshot(content)
  const replay = await reproducePlacementDecision(resealed)
  assert.equal(replay.outputs, null)
  assert.ok(replay.findings.some((finding) => finding.code === 'replay-mismatch'))
  assert.ok((await verifyEngineeringIntegrity({
    ...empty(), placementDecisions: [resealed],
  })).some((finding) => finding.code === 'replay-mismatch'))
})

test('finalization requires exact applicable evidence sets from every bound Equipment selection', async (t) => {
  for (const variant of ['unrelated', 'duplicate', 'conflict']) {
    await t.test(variant, async () => {
      const fixture = await prepareV2AcceptanceFixture()
      const prepared = await versionedPlacementDecisions.buildPlacementIntermediate({
        currentProject: fixture.project, baseRevision: 7, proposal: fixture.proposal,
        actor: 'Synthetic administrator', acceptedAt: '2026-12-18T05:00:00.000Z',
        identities: fixture.identities, route: fixture.route,
      })
      const selection = structuredClone(prepared.currentProject.engineering.selections[0])
      const original = selection.content.model.facts.find((fact) =>
        variant === 'unrelated' ? fact.fieldPath === 'nacCurrent' : fact.fieldPath === 'coverage.visibleAreaSqFt')
      const extra = {
        ...structuredClone(original), id: `synthetic-extra-${variant}-evidence`,
        ...(variant === 'unrelated' ? { fieldPath: 'evidenceObservation' } : {}),
        ...(variant === 'conflict' ? { value: '150' } : {}),
      }
      selection.content.model.facts.push(extra)
      selection.content.model.factIds.push(extra.id)
      const resealed = await sealSnapshot(selection.content)
      prepared.currentProject.engineering.selections[0] = resealed
      const bindings = structuredClone(fixture.equipmentSelections)
      bindings[0].digest = resealed.digest
      await assert.rejects(
        versionedPlacementDecisions.finalizePlacementAcceptance(prepared, bindings),
        /applicable|evidence|duplicate|conflict/i,
      )
    })
  }
})

test('finalization rejects same-ID sealed evidence content drift without a passing replay or integrity result', async (t) => {
  const mutations = [
    ['fact value', (fact) => { fact.value = '999' }],
    ['fact unit', (fact) => { fact.unit = 'synthetic-drifted-unit' }],
    ['fact conditions', (fact) => { fact.conditions.lights = 'one' }],
    ['fact verification', (fact) => { fact.verification = 'unverified' }],
    ['fact source reference', (fact) => { fact.source.digest = 'f'.repeat(64) }],
    ['fact locator', (fact) => { fact.locator.row = 'SYNTHETIC drifted locator' }],
    ['source content', (fact, selection) => {
      const source = selection.content.sources.find((candidate) =>
        candidate.id === fact.source.documentId && candidate.revision === fact.source.revision)
      source.title = 'SYNTHETIC drifted source title with unchanged identity'
    }],
  ]
  for (const [name, mutate] of mutations) {
    await t.test(name, async () => {
      const fixture = await prepareV2AcceptanceFixture()
      const prepared = await versionedPlacementDecisions.buildPlacementIntermediate({
        currentProject: fixture.project, baseRevision: 7, proposal: fixture.proposal,
        actor: 'Synthetic administrator', acceptedAt: '2026-12-18T05:00:00.000Z',
        identities: fixture.identities, route: fixture.route,
      })
      const selection = structuredClone(prepared.currentProject.engineering.selections[0])
      const fact = selection.content.model.facts.find((candidate) => candidate.fieldPath === 'coverage.visibleAreaSqFt')
      const sealedFact = prepared.proposal.resolvedConfiguration.content.facts.find((candidate) =>
        candidate.id === fact.id && candidate.revision === fact.revision)
      assert.ok(sealedFact)
      mutate(fact, selection)
      assert.equal(fact.id, sealedFact.id)
      assert.equal(fact.revision, sealedFact.revision)
      const resealed = await sealSnapshot(selection.content)
      prepared.currentProject.engineering.selections[0] = resealed
      const bindings = structuredClone(fixture.equipmentSelections)
      bindings[0].digest = resealed.digest

      let finalized = null
      try {
        finalized = await versionedPlacementDecisions.finalizePlacementAcceptance(prepared, bindings)
      } catch (error) {
        assert.match(error.message, /exact applicable evidence set/i)
        return
      }
      const replay = await reproducePlacementDecision(finalized.decision)
      const integrity = await verifyEngineeringIntegrity(finalized.project.engineering)
      assert.equal(replay.outputs, null, `${name}: resealed content drift produced passing numeric replay`)
      assert.ok(replay.findings.length > 0, `${name}: resealed content drift produced no replay finding`)
      assert.ok(integrity.length > 0, `${name}: resealed content drift produced no integrity finding`)
      assert.fail(`${name}: finalization must reject same-ID canonical content drift`)
    })
  }
})

test('standalone server validation detects installed applicable evidence omitted from a v2 seal', async (t) => {
  for (const variant of ['unrelated', 'duplicate', 'conflict']) {
    await t.test(variant, async () => {
      const fixture = await acceptedV2Fixture()
      const before = structuredClone(fixture.beforeProject)
      const after = structuredClone(fixture.project)
      const pkg = structuredClone(fixture.pkg)
      const model = pkg.models[0]
      const original = model.facts.find((fact) =>
        variant === 'unrelated' ? fact.fieldPath === 'nacCurrent' : fact.fieldPath === 'coverage.visibleAreaSqFt')
      const extra = {
        ...structuredClone(original), id: `synthetic-installed-extra-${variant}`,
        ...(variant === 'unrelated' ? { fieldPath: 'evidenceObservation' } : {}),
        ...(variant === 'conflict' ? { value: '150' } : {}),
      }
      model.facts.push(extra)
      model.factIds.push(extra.id)
      pkg.digest = await contentDigest(pkg)
      const packagePin = { packageId: pkg.id, revision: pkg.revision, digest: pkg.digest }

      const selections = []
      for (const retained of before.engineering.selections) {
        const selection = structuredClone(retained.content)
        selection.package = packagePin
        selection.model = structuredClone(model)
        selections.push(await sealSnapshot(selection))
      }
      before.engineering.selections = selections
      before.engineering.catalogPackages = [packagePin]
      after.engineering.selections = structuredClone(selections)
      after.engineering.catalogPackages = [packagePin]

      const content = structuredClone(fixture.decision.content)
      content.catalogModel.package = packagePin
      content.resolvedConfiguration.content.package = packagePin
      content.resolvedConfiguration = await sealSnapshot(content.resolvedConfiguration.content)
      content.placementInputs.catalogModel.package = packagePin
      content.placementInputs.resolvedConfiguration = content.resolvedConfiguration
      content.equipmentSelections = content.equipmentSelections.map((binding, index) => ({
        ...binding, digest: selections[index].digest,
      }))
      content.placementInputs.inputDigest = await versionedPlacement.placementDecisionInputDigest(content.placementInputs)
      content.inputDigest = content.placementInputs.inputDigest
      const decision = await sealSnapshot(content)
      after.engineering.placementDecisions = [decision]
      const intent = {
        decisionId: content.decisionId,
        proposalId: content.proposalId,
        baseRevision: 7,
        inputDigest: content.inputDigest,
        decisionDigest: decision.digest,
      }
      const catalog = {
        getPackage(kind, id, revision) {
          if (kind === 'rules' && id === fixture.evidence.package.id && revision === fixture.evidence.package.revision) {
            return fixture.evidence.package
          }
          if (kind === 'catalog' && id === pkg.id && revision === pkg.revision) return pkg
          throw new Error('not found')
        },
        listAttestations(kind, id, revision, gate) {
          return gate === 'G3' ? fixture.evidence.comparisons : fixture.evidence.reviews
        },
      }
      await assert.rejects(validatePlacementAcceptance(
        before, after, intent, catalog, 'Synthetic administrator', 7,
      ), /applicable.*evidence|evidence.*applicable|duplicate|conflict/i)
    })
  }
})
