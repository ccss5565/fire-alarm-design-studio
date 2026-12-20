import test from 'node:test'
import assert from 'node:assert/strict'
import { contentDigest } from '../shared/canonical.ts'
import { candidateDigest } from '../shared/equipment.ts'
import {
  buildPlacementEquipmentAcceptance,
  placementEquipmentIntentSchema,
  previewGeneratedPlacementEquipment,
} from '../shared/placementEquipment.ts'
import { routeMembershipDigest } from '../shared/wizardElectrical.ts'
import { combinedPlacementEquipmentFixture } from './fixtures/placement-decision.mjs'
import {
  realP2rledModel,
  syntheticP2rled15,
} from './fixtures/m7-catalog.mjs'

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

test('combined acceptance builds exact placed, route-assigned, configured state deterministically', async () => {
  const fixture = await combinedPlacementEquipmentFixture()
  const original = structuredClone(inputFrom(fixture))
  const originalMembership = await routeMembershipDigest(
    fixture.project, fixture.route.floorId, fixture.route.routeId,
  )
  assert.equal(fixture.candidate.route.membershipDigest, originalMembership)

  const result = await buildPlacementEquipmentAcceptance(inputFrom(fixture))
  assert.deepEqual(inputFrom(fixture), original)
  assert.equal(result.decision.content.algorithmVersion, 2)
  assert.equal(result.decision.content.decisionId, fixture.decisionId)
  assert.equal(result.decision.content.acceptedRevision, 8)
  assert.equal(result.decision.content.acceptedAt, fixture.candidateTimestamp)
  assert.equal(result.decision.content.acceptedBy, fixture.actor)
  assert.deepEqual(result.project.engineering.placementDecisions, [result.decision])
  assert.deepEqual(result.project.engineering.calculationRuns, fixture.project.engineering.calculationRuns)

  const generated = result.project.floors[0].devices.slice(fixture.project.floors[0].devices.length)
  assert.deepEqual(generated.map((device) => device.id), fixture.deviceIds)
  assert.deepEqual(generated.map((device) => device.label), ['HS-01', 'HS-02', 'HS-03', 'HS-04'])
  assert.ok(generated.every((device) =>
    device.kind === 'HS' && device.load.nac === fixture.route.routeId && device.load.nacMa === 61))
  assert.equal(result.project.floors[0].devices[0].at.x, 0.125)
  assert.equal(result.project.worksheet.factor, 1.2)

  assert.equal(result.selections.length, fixture.deviceIds.length + 1)
  assert.deepEqual(result.selections, result.project.engineering.selections)
  assert.deepEqual(result.selections.map((selection) => selection.content.target), [
    { kind: 'worksheet', id: fixture.project.id },
    ...fixture.deviceIds.map((id) => ({ kind: 'device', id })),
  ])
  assert.deepEqual(result.selections.map((selection) => selection.content.selectionId),
    fixture.selectionIdentities.map((identity) => identity.selectionId))
  assert.ok(result.selections.every((selection) =>
    selection.content.appliedAt === fixture.candidateTimestamp && selection.content.appliedBy === fixture.actor))
  const deviceSelections = result.selections.filter((selection) => selection.content.target.kind === 'device')
  assert.deepEqual(result.decision.content.equipmentSelections, deviceSelections.map((selection) => ({
    selectionId: selection.content.selectionId,
    digest: selection.digest,
    target: selection.content.target,
  })))

  const placed = structuredClone(fixture.project)
  placed.floors[0].devices.push(...generated)
  assert.notEqual(
    await routeMembershipDigest(placed, fixture.route.floorId, fixture.route.routeId),
    fixture.candidate.route.membershipDigest,
  )
  assert.deepEqual(result.intent, {
    kind: 'placementEquipment',
    acceptanceId: fixture.acceptanceId,
    baseRevision: 7,
    placement: fixture.proposal,
    placementDigest: await contentDigest(fixture.proposal),
    equipment: fixture.candidate,
    equipmentDigest: await candidateDigest(fixture.candidate),
    resolvedConfigurationDigest: fixture.resolvedConfiguration.digest,
    route: fixture.route,
    expectedDeviceIds: fixture.deviceIds,
    decisionId: fixture.decisionId,
    selectionIdentities: fixture.selectionIdentities,
    candidateTimestamp: fixture.candidateTimestamp,
  })
  assert.equal(placementEquipmentIntentSchema.safeParse(result.intent).success, true)
  assert.equal(placementEquipmentIntentSchema.safeParse({ ...result.intent, unexpected: true }).success, false)
  assert.deepEqual(
    await buildPlacementEquipmentAcceptance(inputFrom(fixture)),
    result,
  )
})

test('shared generated preview and final Accept preserve the supplied identities, timestamps and candidate bytes', async () => {
  const fixture = await combinedPlacementEquipmentFixture()
  const input = inputFrom(fixture)
  const preview = await previewGeneratedPlacementEquipment(input)
  const final = await buildPlacementEquipmentAcceptance(input)

  assert.deepEqual(final.selections, preview.applied.selections)
  assert.deepEqual(final.project.floors, preview.applied.project.floors)
  const { placementDecisions: finalDecisions, ...finalEngineering } = final.project.engineering
  const { placementDecisions: previewDecisions, ...previewEngineering } = preview.applied.project.engineering
  assert.deepEqual(finalEngineering, previewEngineering)
  assert.deepEqual(
    { ...final.project, engineering: finalEngineering },
    { ...preview.applied.project, engineering: previewEngineering },
  )
  assert.equal(finalDecisions.length, 1)
  assert.deepEqual(previewDecisions ?? [], [])
  assert.deepEqual(final.intent.expectedDeviceIds, fixture.deviceIds)
  assert.deepEqual(final.project.floors[0].devices.slice(-fixture.deviceIds.length).map((device) => device.id), fixture.deviceIds)
  assert.deepEqual(final.selections.map((selection) => selection.content.selectionId),
    fixture.selectionIdentities.map((identity) => identity.selectionId))
  assert.equal(final.decision.content.decisionId, fixture.decisionId)
  assert.equal(final.decision.content.acceptedAt, fixture.candidateTimestamp)
  assert.equal(final.intent.candidateTimestamp, fixture.candidateTimestamp)
  assert.ok(final.selections.every((selection) => selection.content.appliedAt === fixture.candidateTimestamp))

  assert.deepEqual(await previewGeneratedPlacementEquipment(input), preview)
  assert.deepEqual(await buildPlacementEquipmentAcceptance(input), final)
})

test('builder rejects forged placement, configuration, route, target and timestamp inputs without mutation', async (t) => {
  const variants = [
    ['placement digest', (fixture) => { fixture.proposal.inputDigest = '0'.repeat(64) }, /proposal|digest|regenerat/i],
    ['configuration digest', (fixture) => { fixture.proposal.configuration.digest = '0'.repeat(64) }, /configuration|digest|evidence|reproduce/i],
    ['route membership', (fixture) => { fixture.candidate.route.membershipDigest = '0'.repeat(64) }, /membership|route|stale/i],
    ['accepted coordinates', (fixture) => {
      fixture.proposal.outputs.points[0].plan.x = String(Number(fixture.proposal.outputs.points[0].plan.x) + 1)
    }, /proposal|regenerat|coordinate/i],
    ['device count', (fixture) => { fixture.deviceIds = [] }, /device|unique|match|array|items/i],
    ['unknown Equipment target', (fixture) => {
      fixture.candidate.groups[0].deviceIds[0] = '88888888-8888-4888-8888-8888888888ff'
    }, /found|target|device|identity/i],
    ['candidate timestamp', (fixture) => { fixture.candidateTimestamp = 'not-a-timestamp' }, /date|time|timestamp|valid/i],
  ]
  for (const [name, mutate, expected] of variants) {
    await t.test(name, async () => {
      const fixture = await combinedPlacementEquipmentFixture()
      const input = inputFrom(fixture)
      mutate(input)
      const before = structuredClone(input)
      await assert.rejects(buildPlacementEquipmentAcceptance(input), expected)
      assert.deepEqual(input, before)
      assert.deepEqual(fixture.project.engineering.placementDecisions, undefined)
      assert.deepEqual(fixture.project.engineering.selections, [])
      assert.deepEqual(fixture.project.engineering.calculationRuns, [])
    })
  }
})

test('builder evaluates every route member and rejects unresolved existing loads without mutation', async () => {
  const fixture = await combinedPlacementEquipmentFixture({ unresolvedRouteMember: true })
  const input = inputFrom(fixture)
  const before = structuredClone(input)
  await assert.rejects(
    buildPlacementEquipmentAcceptance(input),
    /current|unresolved|route|NAC/i,
  )
  assert.deepEqual(input, before)
  assert.equal(fixture.project.floors[0].devices.length, 2)
  assert.deepEqual(fixture.project.engineering.selections, [])
  assert.deepEqual(fixture.project.engineering.calculationRuns, [])
})

test('complete synthetic Unknown compatibility remains blocked', async () => {
  const fixture = await combinedPlacementEquipmentFixture({ model: syntheticP2rled15 })
  const input = inputFrom(fixture)
  const before = structuredClone(input)
  await assert.rejects(
    buildPlacementEquipmentAcceptance(input),
    /Unknown|exact model evidence|compatibility/i,
  )
  assert.deepEqual(input, before)
})

test('real evidence-preview settings cannot enter the strict combined intent', async () => {
  const fixture = await combinedPlacementEquipmentFixture()
  const accepted = await buildPlacementEquipmentAcceptance(inputFrom(fixture))
  const configuration = realP2rledModel.configurations[0]
  const intent = structuredClone(accepted.intent)
  intent.equipment.groups[0].modelId = realP2rledModel.id
  intent.equipment.groups[0].modelRevision = realP2rledModel.revision
  intent.equipment.groups[0].settings = structuredClone(configuration.settings)
  intent.equipment.groups[0].configuration = {
    id: configuration.id, revision: configuration.revision, digest: configuration.digest,
  }
  const parsed = placementEquipmentIntentSchema.safeParse(intent)
  assert.equal(parsed.success, false)
  assert.ok(JSON.stringify(parsed.error.issues).includes('"path":["equipment","groups",0,"settings","sync"]'))
})
