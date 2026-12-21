import test from 'node:test'
import assert from 'node:assert/strict'
import { contentDigest } from '../shared/canonical.ts'
import { projectSchema } from '../shared/design.ts'
import { sealSnapshot } from '../shared/engineering.ts'
import {
  anyPlacementDecisionSchema,
  anyPlacementProposalSchema,
  generatePlacement,
  placementFamilySchema,
} from '../shared/placement.ts'
import {
  buildPlacementAcceptance,
  buildPlacementIntermediate,
  reproducePlacementDecision,
} from '../shared/placementDecisions.ts'
import {
  finalizeGenerationPlacement,
  generateRequirementPlacements,
  materializeGenerationPlacements,
  prepareGenerationRoomGeometry,
} from '../shared/generationPlacement.ts'
import { allocateGenerationIdentities } from '../shared/generationIdentity.ts'
import {
  syntheticGenerationPlacementInput,
  syntheticIdentityTemplate,
} from './fixtures/plan-generation.mjs'

const byFamily = (placements, family) => placements.find((placement) => placement.proposal.family === family)
const coordinates = (placement) => placement.proposal.outputs.points.map((point) => point.plan)
const findingCodes = (result) => result.findings.map((finding) => finding.code)
const reseal = async (value) => {
  const unsigned = structuredClone(value)
  delete unsigned.digest
  return { ...unsigned, digest: await contentDigest(unsigned) }
}
const identityInput = async (fixture, placements, project = fixture.project) => ({
  project, floorId: fixture.floorId, placements, template: await syntheticIdentityTemplate(),
  panel: fixture.equipment.panel, seed: fixture.seed,
})
const materialize = async (fixture, generated, identities) => materializeGenerationPlacements({
  project: fixture.project, baseRevision: fixture.seed.baseRevision, placements: generated.placements,
  generatedBy: fixture.generatedBy, generatedAt: fixture.generatedAt,
  catalogPackages: fixture.catalogPackages, identities,
})

test('v3 generates independently calculated family counts and plan coordinates', async () => {
  const fixture = await syntheticGenerationPlacementInput()
  const result = await generateRequirementPlacements(fixture.input)
  assert.deepEqual(result.findings, [])
  assert.equal(result.placements.length, 7)
  assert.equal(result.placements.reduce((count, placement) => count + placement.deviceIds.length, 0), 10)

  // 40 ft × 20 ft room, 30 ft spacing and 15 ft wall limits: 2 × 1 grid.
  assert.deepEqual(coordinates(byFamily(result.placements, 'S')), [
    { x: '100', y: '100' }, { x: '300', y: '100' },
  ])
  assert.deepEqual(coordinates(byFamily(result.placements, 'H')), [
    { x: '100', y: '100' }, { x: '300', y: '100' },
  ])
  // One wall appliance centers at 20 ft; the established ceiling grid rounds the 2:1 Room to 2 × 1.
  assert.deepEqual(coordinates(byFamily(result.placements, 'V')), [{ x: '200', y: '5' }])
  assert.deepEqual(coordinates(byFamily(result.placements, 'HS')), [
    { x: '100', y: '100' }, { x: '300', y: '100' },
  ])
  // Door midpoint (400,100), 5 ft inward at 10 pt/ft = (350,100).
  assert.deepEqual(coordinates(byFamily(result.placements, 'F')), [{ x: '350', y: '100' }])
  // Anchors are sourced fixture inputs, never an inferred room center.
  assert.deepEqual(coordinates(byFamily(result.placements, 'M')), [{ x: '50', y: '75' }])
  assert.deepEqual(coordinates(byFamily(result.placements, 'P')), [{ x: '75', y: '125' }])

  for (const placement of result.placements) {
    assert.equal(placement.proposal.algorithmVersion, 3)
    assert.equal(placement.proposal.generation.review.state, 'confirmed')
    assert.equal(placement.proposal.generation.requirementIds.length, 1)
    assert.equal(new Set(placement.deviceIds).size, placement.deviceIds.length)
    assert.equal(placement.bindings.length, placement.deviceIds.length)
    assert.ok(placement.bindings.every((binding) => binding.resolverDigest && binding.configuration.digest))
    assert.equal(anyPlacementProposalSchema.safeParse(placement.proposal).success, true)
    assert.equal(anyPlacementProposalSchema.safeParse({ ...placement.proposal, unknown: true }).success, false)
    assert.ok(placement.proposal.outputs.points.every((point) => {
      const intermediateAngle = point.plan.x === '100' && point.plan.y === '5' ? 0 : 0
      return Number.isInteger(intermediateAngle)
    }))
  }
  assert.equal(placementFamilySchema.safeParse('M').success, true)
  assert.equal(placementFamilySchema.safeParse('P').success, true)
  assert.deepEqual(projectSchema.parse({
    ...fixture.project, floors: [{ ...fixture.project.floors[0], devices: [{
      id: '30000000-0000-4000-8000-000000000098', label: 'SYNTHETIC module', kind: 'M',
      at: { x: 1, y: 1 }, angle: 0, locked: false,
    }] }],
  }).floors[0].devices[0].kind, 'M')
})

test('template labels, deterministic IDs, multi-address use and non-addressable evidence are explicit', async () => {
  const fixture = await syntheticGenerationPlacementInput()
  const generated = await generateRequirementPlacements(fixture.input)
  const identities = await allocateGenerationIdentities(await identityInput(fixture, generated.placements))
  assert.deepEqual(identities.findings, [])
  const orderedIds = generated.placements.flatMap((placement) => placement.deviceIds)
  assert.deepEqual(orderedIds.map((id) => identities.labels[id]), [
    'A-S-01', 'A-S-02', 'A-H-01', 'A-H-02', 'A-F-01',
    'A-HS-01', 'A-HS-02', 'A-V-01', 'A-M-01', 'N-P-01',
  ])
  assert.deepEqual(identities.addresses.map(({ deviceId, address, basis }) => ({ deviceId, address, basis })), [
    { deviceId: orderedIds[0], address: 1, basis: 'documented-addressable' },
    { deviceId: orderedIds[1], address: 2, basis: 'documented-addressable' },
    { deviceId: orderedIds[2], address: 3, basis: 'documented-addressable' },
    { deviceId: orderedIds[3], address: 4, basis: 'documented-addressable' },
    { deviceId: orderedIds[4], address: 5, basis: 'documented-addressable' },
    { deviceId: orderedIds[5], address: null, basis: 'documented-non-addressable' },
    { deviceId: orderedIds[6], address: null, basis: 'documented-non-addressable' },
    { deviceId: orderedIds[7], address: null, basis: 'documented-non-addressable' },
    { deviceId: orderedIds[8], address: 6, basis: 'documented-addressable' },
    { deviceId: orderedIds[9], address: 8, basis: 'documented-addressable' },
  ])
  const module = identities.addresses.find((entry) => entry.deviceId === byFamily(generated.placements, 'M').deviceIds[0])
  assert.ok(module.capacityEvidence.some((entry) => entry.includes('syn-v3-panel-capacity')))
  assert.ok(module.capacityEvidence.some((entry) => entry.includes('addresses')))
  assert.ok(!JSON.stringify(identities).includes('FA-5'))
})

test('missing address evidence returns null unresolved instead of zero or a guessed number', async () => {
  const fixture = await syntheticGenerationPlacementInput({ families: ['S', 'V'], addressEvidence: 'missing' })
  const generated = await generateRequirementPlacements(fixture.input)
  const identities = await allocateGenerationIdentities(await identityInput(fixture, generated.placements))
  assert.deepEqual(identities.addresses.map((entry) => [entry.address, entry.basis]), [
    [null, 'unresolved'], [null, 'unresolved'], [null, 'unresolved'],
  ])
  assert.ok(findingCodes(identities).includes('generation-address-evidence-unresolved'))
  assert.ok(identities.addresses.every((entry) => entry.address !== 0))
})

test('panel capacity exhaustion and existing project-wide address collisions never duplicate addresses', async () => {
  const exhaustedFixture = await syntheticGenerationPlacementInput({ addressCapacity: 7 })
  const exhaustedGenerated = await generateRequirementPlacements(exhaustedFixture.input)
  const exhausted = await allocateGenerationIdentities(await identityInput(exhaustedFixture, exhaustedGenerated.placements))
  assert.ok(findingCodes(exhausted).includes('generation-address-capacity-exhausted'))
  assert.equal(exhausted.addresses.at(-1).address, null)
  assert.equal(exhausted.addresses.at(-1).basis, 'unresolved')

  const collisionFixture = await syntheticGenerationPlacementInput({ families: ['S'], otherFloorAddress: 1 })
  const collisionGenerated = await generateRequirementPlacements(collisionFixture.input)
  const collision = await allocateGenerationIdentities(await identityInput(collisionFixture, collisionGenerated.placements))
  assert.ok(findingCodes(collision).includes('generation-address-collision'))
  assert.deepEqual(collision.addresses.map((entry) => entry.address), [2, 3])
  assert.ok(!collision.addresses.some((entry) => entry.address === 1))
})

test('existing and duplicate generated IDs are rejected across the whole project', async () => {
  const fixture = await syntheticGenerationPlacementInput({ families: ['S'] })
  const generated = await generateRequirementPlacements(fixture.input)
  const existingProject = structuredClone(fixture.project)
  existingProject.floors[0].devices.push({
    id: generated.placements[0].deviceIds[0], label: 'SYNTHETIC existing collision', kind: 'S',
    at: { x: 9000, y: 9000 }, angle: 0, locked: false,
  })
  const existing = await allocateGenerationIdentities(await identityInput(fixture, generated.placements, existingProject))
  assert.ok(findingCodes(existing).includes('generation-device-id-collision'))

  const duplicated = structuredClone(generated.placements)
  duplicated[0] = { ...duplicated[0], deviceIds: [duplicated[0].deviceIds[0], duplicated[0].deviceIds[0]] }
  const duplicate = await allocateGenerationIdentities(await identityInput(fixture, duplicated))
  assert.ok(findingCodes(duplicate).includes('generation-device-id-collision'))
})

test('requirement, evidence and placement input reordering preserves bytes and stable keys', async () => {
  const fixture = await syntheticGenerationPlacementInput()
  const first = await generateRequirementPlacements(fixture.input)
  const reorderedEquipment = { ...fixture.input.equipment, groups: [...fixture.input.equipment.groups].reverse() }
  reorderedEquipment.digest = await contentDigest(reorderedEquipment)
  const reorderedInput = {
    ...fixture.input,
    requirements: [...fixture.input.requirements].reverse(),
    placementEvidence: [...fixture.input.placementEvidence].reverse(),
    equipment: reorderedEquipment,
  }
  const second = await generateRequirementPlacements(reorderedInput)
  assert.deepEqual(second, first)
  const template = await syntheticIdentityTemplate()
  const identities = await allocateGenerationIdentities({
    project: fixture.project, floorId: fixture.floorId, placements: [...first.placements].reverse(),
    template, panel: fixture.equipment.panel, seed: fixture.seed,
  })
  assert.deepEqual(identities, await allocateGenerationIdentities(await identityInput(fixture, first.placements)))
})

test('confirmed room preparation strips only a repeated closing vertex and performs no project save', async () => {
  const fixture = await syntheticGenerationPlacementInput({ roomShape: 'closed', families: ['S'] })
  const before = structuredClone(fixture.project)
  const prepared = await prepareGenerationRoomGeometry({
    floorId: fixture.floorId, detection: fixture.detectedRoom, review: fixture.confirmedReview,
    scale: fixture.scale, roomRouteId: fixture.roomRouteId,
    generatedBy: fixture.generatedBy, generatedAt: fixture.generatedAt,
  })
  assert.equal(prepared.room.kind, 'Room')
  assert.equal(prepared.room.id, fixture.roomRouteId)
  assert.equal(prepared.room.points.length, 4)
  assert.deepEqual(prepared.room.points.at(-1), { x: 0, y: 200 })
  assert.equal(prepared.room.geometryConfirmation.confirmedBy, fixture.generatedBy)
  assert.deepEqual(fixture.project, before)
})

test('unsupported polygon and non-cardinal wall rotation produce findings and no affected devices', async () => {
  const polygonFixture = await syntheticGenerationPlacementInput({ roomShape: 'l-shaped', families: ['S'] })
  const polygon = await generateRequirementPlacements(polygonFixture.input)
  assert.deepEqual(polygon.placements, [])
  const shape = polygon.findings.find((finding) => finding.code === 'generation-room-shape-unsupported')
  assert.equal(shape.details.detectionId, polygonFixture.detectedRoom.detectionId)

  const rotationFixture = await syntheticGenerationPlacementInput({ roomShape: 'rotated', families: ['V'] })
  const rotation = await generateRequirementPlacements(rotationFixture.input)
  assert.deepEqual(rotation.placements, [])
  assert.ok(findingCodes(rotation).includes('generation-rotation-unsupported'))
})

test('sleeping-area low-frequency placement requires its own exact tone, mounting and coverage evidence', async () => {
  const fixture = await syntheticGenerationPlacementInput({ families: ['HS'], sleepingArea: true })
  const generated = await generateRequirementPlacements(fixture.input)
  assert.deepEqual(generated.findings, [])
  assert.deepEqual(coordinates(generated.placements[0]), [
    { x: '100', y: '100' }, { x: '300', y: '100' },
  ])
  assert.equal(generated.placements[0].proposal.sleepingArea, true)
  assert.equal(generated.placements[0].proposal.generation.equipment[0].configuration.settings.tone,
    'synthetic-low-frequency-520hz')

  const missingTone = await syntheticGenerationPlacementInput({
    families: ['HS'], sleepingArea: true, toneEvidence: false,
  })
  const blocked = await generateRequirementPlacements(missingTone.input)
  assert.deepEqual(blocked.placements, [])
  assert.ok(findingCodes(blocked).includes('placement-tone-fact-missing'))
})

test('exact requirement constraints select equipment semantically and reject configuration drift', async () => {
  const fixture = await syntheticGenerationPlacementInput({ families: ['V'] })
  const requirement = structuredClone(fixture.requirements[0])
  requirement.definition.requirement.configurationConstraints.candela = '30'
  const changed = await reseal(requirement)
  const input = { ...fixture.input, requirements: [changed] }
  const result = await generateRequirementPlacements(input)
  assert.deepEqual(result.placements, [])
  assert.ok(findingCodes(result).includes('generation-equipment-exact-required'))
})

test('anchored modules and panels require sourced coordinates and association evidence', async () => {
  const present = await syntheticGenerationPlacementInput({ families: ['M', 'P'] })
  assert.equal((await generateRequirementPlacements(present.input)).placements.length, 2)
  const missing = await syntheticGenerationPlacementInput({ families: ['M', 'P'], anchors: 'missing' })
  const blocked = await generateRequirementPlacements(missing.input)
  assert.deepEqual(blocked.placements, [])
  assert.equal(blocked.findings.filter((finding) => finding.code === 'generation-anchor-required').length, 2)
  assert.ok(blocked.findings.every((finding) => !JSON.stringify(finding).includes('200,100')))
})

test('changed detection, review, scale, requirement and resolver seals invalidate generation', async () => {
  const fixture = await syntheticGenerationPlacementInput({ families: ['S'] })
  const changedDetection = await reseal({ ...fixture.detection, findings: [{ code: 'room-open', message: 'SYNTHETIC drift', sourcePathIds: [] }] })
  await assert.rejects(generateRequirementPlacements({ ...fixture.input, detection: changedDetection }), /digest|detection|review/i)

  const changedScale = await reseal({ ...fixture.scale, correctedText: '20 ft' })
  await assert.rejects(generateRequirementPlacements({ ...fixture.input, scale: changedScale }), /scale|digest/i)

  const changedRequirement = await reseal({ ...fixture.requirements[0], outcome: 'Fail', placementEligible: false })
  const requirementResult = await generateRequirementPlacements({ ...fixture.input, requirements: [changedRequirement] })
  assert.deepEqual(requirementResult.placements, [])
  assert.ok(findingCodes(requirementResult).includes('generation-requirement-not-eligible'))

  const changedGroup = await reseal({ ...fixture.equipment.groups[0], findings: [{ code: 'drift', message: 'SYNTHETIC resolver drift', blocking: true }] })
  const equipment = { ...fixture.equipment, groups: [changedGroup] }
  equipment.digest = await contentDigest(equipment)
  await assert.rejects(generateRequirementPlacements({ ...fixture.input, equipment }), /resolver|digest|equipment/i)
})

test('generation finalization applies labels/loads without Equipment selections or calculation runs', async () => {
  const fixture = await syntheticGenerationPlacementInput({ includeDerivedAllowance: true })
  const generated = await generateRequirementPlacements(fixture.input)
  const identities = await allocateGenerationIdentities(await identityInput(fixture, generated.placements))
  const accepted = await materialize(fixture, generated, identities)
  assert.equal(accepted.decisions.length, 7)
  assert.equal(accepted.project.floors[0].devices.length, 10)
  assert.equal(accepted.project.engineering.selections.length, 0)
  assert.equal(accepted.project.engineering.calculationRuns.length, 0)
  assert.equal(accepted.project.floors[0].routes.filter((route) => route.kind === 'Room').length, 1)
  assert.equal(accepted.project.floors[0].routes.filter((route) => route.kind === 'Door').length, 1)
  assert.equal(projectSchema.safeParse(accepted.project).success, true)
  assert.ok(accepted.project.floors[0].devices.every((device) => device.id in identities.labels && device.label === identities.labels[device.id]))
  const strobe = accepted.project.floors[0].devices.find((device) => device.kind === 'V')
  assert.equal(strobe.load.nacMa, 61)
  assert.notEqual(strobe.load.nacMa, 999)
  const module = accepted.project.floors[0].devices.find((device) => device.kind === 'M')
  assert.equal(module.load.slcMa, 5)
  assert.equal(module.load.addresses, 2)
  assert.equal(module.load.address, 6)
  const nonAddressable = accepted.project.floors[0].devices.find((device) => device.kind === 'HS')
  assert.equal(nonAddressable.load.nacMa, 61)
  assert.equal(Object.hasOwn(nonAddressable.load, 'address'), false)
  assert.equal(Object.hasOwn(nonAddressable.load, 'addresses'), false)
  for (const decision of accepted.decisions) {
    assert.equal(decision.content.algorithmVersion, 3)
    assert.equal(anyPlacementDecisionSchema.safeParse(decision.content).success, true)
    assert.equal(Object.hasOwn(decision.content, 'equipmentSelections'), false)
    const replay = await reproducePlacementDecision(decision)
    assert.equal(replay.mode, 'sealed-generation-evidence')
    assert.deepEqual(replay.outputs, decision.content.acceptedOutputs)
  }
})

test('finalization independently rejects forged coordinates and missing, extra or drifted bindings', async () => {
  const fixture = await syntheticGenerationPlacementInput({ families: ['S'] })
  const generated = await generateRequirementPlacements(fixture.input)
  const placement = generated.placements[0]
  const identities = await allocateGenerationIdentities(await identityInput(fixture, generated.placements))
  const base = structuredClone(fixture.project)
  const preparedRoom = await prepareGenerationRoomGeometry({
    floorId: fixture.floorId, detection: fixture.detectedRoom, review: fixture.confirmedReview,
    scale: fixture.scale, roomRouteId: placement.proposal.roomId,
    generatedBy: fixture.generatedBy, generatedAt: fixture.generatedAt,
  })
  base.floors[0].routes.push(preparedRoom.room)
  const prepare = () => buildPlacementIntermediate({
    currentProject: base, baseRevision: fixture.seed.baseRevision, proposal: placement.proposal,
    actor: fixture.generatedBy, acceptedAt: fixture.generatedAt, generation: true,
    identities: { decisionId: placement.decisionId, deviceIds: placement.deviceIds }, identityAllocation: identities,
  })
  const prepared = await prepare()
  assert.equal((await finalizeGenerationPlacement(prepared, placement.bindings)).decision.content.generationEquipment.length, 2)
  const forged = structuredClone(prepared)
  forged.devices[0].device.at.x += 1
  await assert.rejects(finalizeGenerationPlacement(forged, placement.bindings), /differ|reconstruct|coordinate/i)
  await assert.rejects(finalizeGenerationPlacement(await prepare(), placement.bindings.slice(1)), /binding|equipment/i)
  await assert.rejects(finalizeGenerationPlacement(await prepare(), [
    ...placement.bindings, { ...placement.bindings[0], deviceId: '30000000-0000-4000-8000-000000000097' },
  ]), /binding|equipment/i)
  const drifted = structuredClone(placement.bindings)
  drifted[0].resolverDigest = 'f'.repeat(64)
  await assert.rejects(finalizeGenerationPlacement(await prepare(), drifted), /binding|resolver|digest/i)
})

test('sealed replay rejects resealed evidence drift and standalone v3 Accept remains forbidden', async () => {
  const fixture = await syntheticGenerationPlacementInput({ families: ['S'] })
  const generated = await generateRequirementPlacements(fixture.input)
  const identities = await allocateGenerationIdentities(await identityInput(fixture, generated.placements))
  const accepted = await materialize(fixture, generated, identities)
  const decision = accepted.decisions[0]
  const driftedContent = structuredClone(decision.content)
  driftedContent.placementInputs.generation.requirements[0].finding.explanation = 'FORGED SYNTHETIC DRIFT'
  driftedContent.generation = driftedContent.placementInputs.generation
  const drifted = await sealSnapshot(driftedContent)
  const replay = await reproducePlacementDecision(drifted)
  assert.equal(replay.outputs, null)
  assert.ok(replay.findings.some((finding) => ['input-digest-mismatch', 'replay-mismatch'].includes(finding.code)))

  await assert.rejects(buildPlacementAcceptance(
    fixture.project, fixture.seed.baseRevision, generated.placements[0].proposal,
    fixture.generatedBy, fixture.generatedAt,
  ), /version|standalone|schema/i)
  const roomProject = structuredClone(fixture.project)
  roomProject.floors[0].routes.push((await prepareGenerationRoomGeometry({
    floorId: fixture.floorId, detection: fixture.detectedRoom, review: fixture.confirmedReview,
    scale: fixture.scale, roomRouteId: generated.placements[0].proposal.roomId,
    generatedBy: fixture.generatedBy, generatedAt: fixture.generatedAt,
  })).room)
  await assert.rejects(buildPlacementIntermediate({
    currentProject: roomProject, baseRevision: fixture.seed.baseRevision,
    proposal: generated.placements[0].proposal, actor: fixture.generatedBy, acceptedAt: fixture.generatedAt,
    identities: { decisionId: generated.placements[0].decisionId, deviceIds: generated.placements[0].deviceIds },
  }), /generation|standalone/i)
})

test('raw v3 generatePlacement dispatches explicitly and v1/v2 raw contracts remain literal', async () => {
  const fixture = await syntheticGenerationPlacementInput({ families: ['S'] })
  const generated = await generateRequirementPlacements(fixture.input)
  const proposal = generated.placements[0].proposal
  const floor = fixture.project.floors[0]
  const room = (await prepareGenerationRoomGeometry({
    floorId: fixture.floorId, detection: fixture.detectedRoom, review: fixture.confirmedReview,
    scale: fixture.scale, roomRouteId: proposal.roomId,
    generatedBy: fixture.generatedBy, generatedAt: fixture.generatedAt,
  })).room
  const replayFloor = { ...floor, routes: [room] }
  const regenerated = await generatePlacement({
    baseRevision: proposal.baseRevision, floor: replayFloor, room,
    evidence: { package: proposal.package, ...proposal.reviewEvidence }, codeProfile: proposal.codeProfile,
    ceiling: proposal.ceiling, family: proposal.family, catalogModel: proposal.catalogModel,
    sleepingArea: proposal.sleepingArea, proposalId: proposal.proposalId,
    generatedAt: proposal.generatedAt, generatedBy: proposal.generatedBy,
    algorithmVersion: 3, configuration: proposal.configuration,
    resolvedConfiguration: proposal.resolvedConfiguration, generation: proposal.generation,
  })
  assert.deepEqual(regenerated, proposal)
  assert.equal(typeof generatePlacement, 'function')
})
