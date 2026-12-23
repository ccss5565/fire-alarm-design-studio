import test from 'node:test'
import assert from 'node:assert/strict'
import Decimal from 'decimal.js'
import { routeGenerationCircuits } from '../shared/generationRouting.ts'
import { circuits, isCircuit } from '../shared/geometry.ts'
import { contentDigest } from '../shared/canonical.ts'
import { reviewRoom } from '../shared/roomInference.ts'
import { syntheticGenerationRoutingInput } from './fixtures/plan-generation.mjs'

const codes = result => result.findings.map(finding => finding.code)
const generatedIds = (input, family) => input.placements
  .filter(placement => placement.proposal.family === family)
  .flatMap(placement => placement.deviceIds)
  .sort()
const routeOf = (result, kind, occurrence = 0) => result.routes.filter(route => route.kind === kind)[occurrence]

function expectedLength(route, input) {
  const scale = new Decimal(input.scale.planFeetPerPdfPoint.numerator)
    .div(input.scale.planFeetPerPdfPoint.denominator)
  let total = new Decimal(0)
  for (let index = 1; index < route.orderedVertices.length; index += 1) {
    const previous = route.orderedVertices[index - 1]
    const current = route.orderedVertices[index]
    assert.ok(previous.x === current.x || previous.y === current.y, 'route segment must be orthogonal')
    total = total.plus(new Decimal(current.x).minus(previous.x).abs())
      .plus(new Decimal(current.y).minus(previous.y).abs())
  }
  return total.times(scale).toFixed()
}

test('routing separates NAC, SLC and P-Link, uses a recorded opening, and retains exact evidence', async () => {
  const input = await syntheticGenerationRoutingInput()
  const before = structuredClone(input.project)
  const result = await routeGenerationCircuits(input)
  assert.deepEqual(codes(result), [])
  assert.deepEqual([...new Set(result.routes.map(route => route.kind))].sort(), ['NAC', 'P-Link', 'SLC'])

  const nac = routeOf(result, 'NAC')
  const slc = routeOf(result, 'SLC')
  const plink = routeOf(result, 'P-Link')
  assert.deepEqual(nac.orderedVertices[0], { x: '518.69', y: '100' })
  assert.deepEqual(slc.orderedVertices[0], { x: '481.31', y: '100' })
  assert.deepEqual(plink.orderedVertices[0], { x: '500', y: '91.36' })
  assert.deepEqual(nac.targetDeviceIds, generatedIds(input, 'HS'))
  assert.deepEqual(slc.targetDeviceIds, generatedIds(input, 'S'))
  assert.equal(plink.targetDeviceIds.length, 1)
  assert.notDeepEqual(nac.routeId, slc.routeId)
  assert.notDeepEqual(nac.routeId, plink.routeId)
  assert.ok(nac.targetDeviceIds.every(id => !slc.targetDeviceIds.includes(id)))
  assert.ok(nac.targetDeviceIds.every(id => !plink.targetDeviceIds.includes(id)))
  assert.match(result.project.floors[0].routes.find(route => route.id === nac.routeId).label, /^NAC-\d+$/)
  assert.match(result.project.floors[0].routes.find(route => route.id === slc.routeId).label, /^SLC-\d+$/)
  assert.match(result.project.floors[0].routes.find(route => route.id === plink.routeId).label, /^P-Link-\d+$/)

  const door = input.detection.rooms[0].openings[0]
  assert.deepEqual(door.sourcePathIds, ['door-alpha'])
  assert.ok(nac.crossedGeometry.some(crossing => crossing.openingId === 'door-alpha' &&
    crossing.crossing.x === door.at.x && crossing.crossing.y === door.at.y))
  assert.ok(nac.crossedGeometry.every(crossing => crossing.openingId !== null || crossing.detectionId !== null))
  assert.equal(nac.exactLengthFeet, expectedLength(nac, input))
  assert.equal(nac.conductorInputs.ohmsPerThousandFeet, '8')
  assert.equal(nac.conductorInputs.sourceVolts, '24')
  assert.equal(nac.conductorInputs.minimumVolts, '16')
  assert.ok(nac.eolDeviceId)
  assert.ok(nac.assumptions.length > 0)
  for (const route of result.routes) {
    const unsigned = structuredClone(route)
    delete unsigned.digest
    assert.equal(route.digest, await contentDigest(unsigned))
  }
  assert.deepEqual(input.project, before, 'routing must not mutate its input project')
})

test('a wall without a recorded opening blocks affected generated targets instead of crossing it', async () => {
  const input = await syntheticGenerationRoutingInput({ routingOpenings: [] })
  const result = await routeGenerationCircuits(input)
  assert.ok(codes(result).includes('generation-route-wall-crossing'))
  assert.ok(!result.routes.some(route => route.kind === 'NAC' &&
    route.targetDeviceIds.some(id => generatedIds(input, 'HS').includes(id))))
})

test('multiple openings and equal-cost paths use canonical geometry and stable node-ID tie breaks', async () => {
  const openings = [{ x: 400, y: 50 }, { x: 400, y: 150 }]
  const firstInput = await syntheticGenerationRoutingInput({ routingOpenings: openings })
  const secondInput = await syntheticGenerationRoutingInput({ routingOpenings: [...openings].reverse() })
  const first = await routeGenerationCircuits(firstInput)
  const second = await routeGenerationCircuits(secondInput)
  assert.deepEqual(codes(first), [])
  assert.deepEqual(codes(second), [])
  assert.deepEqual(routeOf(first, 'NAC').orderedVertices, routeOf(second, 'NAC').orderedVertices)
  assert.deepEqual(routeOf(first, 'NAC').crossedGeometry.map(row => row.crossing),
    routeOf(second, 'NAC').crossedGeometry.map(row => row.crossing))

  const reversed = await routeGenerationCircuits({ ...firstInput, placements: [...firstInput.placements].reverse() })
  assert.deepEqual(reversed, first)
})

test('documented NAC limits allocate additional deterministic circuits and rebuild all generated assignments', async () => {
  const input = await syntheticGenerationRoutingInput({ coverage: '100', nacCountLimit: 1, nacCircuitCount: 8 })
  const result = await routeGenerationCircuits(input)
  const nacRoutes = result.routes.filter(route => route.kind === 'NAC')
  assert.ok(nacRoutes.length > 1)
  assert.deepEqual(nacRoutes.flatMap(route => route.targetDeviceIds).sort(), generatedIds(input, 'HS'))
  assert.ok(nacRoutes.every(route => route.targetDeviceIds.length === 1))
  assert.equal(new Set(nacRoutes.map(route => route.routeId)).size, nacRoutes.length)
  assert.equal(new Set(nacRoutes.map(route => result.project.floors[0].routes.find(row => row.id === route.routeId).label)).size,
    nacRoutes.length)
  for (const route of nacRoutes) {
    for (const id of route.targetDeviceIds) {
      assert.equal(result.project.floors[0].devices.find(device => device.id === id).load.nac, route.routeId)
    }
  }
})

test('exhausted documented circuit capacity returns a blocking finding without partial assignments', async () => {
  const input = await syntheticGenerationRoutingInput({ coverage: '100', nacCountLimit: 1, nacCircuitCount: 1 })
  const result = await routeGenerationCircuits(input)
  assert.ok(codes(result).includes('generation-route-capacity-exhausted'))
  assert.equal(result.routes.filter(route => route.kind === 'NAC').length, 0)
  assert.ok(generatedIds(input, 'HS').every(id => result.project.floors[0].devices.find(device => device.id === id).load.nac === undefined))
})

test('locked routes and unrelated existing devices retain their bytes and membership', async () => {
  const lockedRouteId = '50000000-0000-4000-8000-000000000020'
  const lockedDeviceId = '50000000-0000-4000-8000-000000000010'
  const lockedRoute = {
    id: lockedRouteId, label: 'Existing locked NAC', kind: 'NAC', locked: true,
    points: [{ x: 900, y: 900 }, { x: 950, y: 900 }],
    circuit: { source: 'SYNTHETIC existing', wire: 'existing', ampacity: 1, limit: 1 },
  }
  const lockedDevice = {
    id: lockedDeviceId, label: 'Existing locked member', kind: 'HS', at: { x: 950, y: 900 }, angle: 0, locked: true,
    load: { nac: lockedRouteId, nacMa: 1 },
  }
  const unrelated = {
    id: '50000000-0000-4000-8000-000000000011', label: 'Unrelated existing device', kind: 'S',
    at: { x: 975, y: 975 }, angle: 0, locked: false,
  }
  const input = await syntheticGenerationRoutingInput({
    existingRoutes: [lockedRoute], existingDevices: [lockedDevice, unrelated],
  })
  const result = await routeGenerationCircuits(input)
  assert.deepEqual(result.project.floors[0].routes.find(route => route.id === lockedRouteId), lockedRoute)
  assert.deepEqual(result.project.floors[0].devices.find(device => device.id === lockedDeviceId), lockedDevice)
  assert.deepEqual(result.project.floors[0].devices.find(device => device.id === unrelated.id), unrelated)
  assert.ok(!result.routes.some(route => route.routeId === lockedRouteId))
  assert.ok(!result.routes.some(route => route.targetDeviceIds.includes(lockedDeviceId)))

  const lockedGenerated = structuredClone(result.project)
  const generatedRoute = lockedGenerated.floors[0].routes.find(route => route.id === routeOf(result, 'NAC').routeId)
  generatedRoute.locked = true
  const replay = await routeGenerationCircuits({ ...input, project: lockedGenerated })
  assert.ok(codes(replay).includes('generation-route-locked'))
  assert.deepEqual(replay.project.floors[0].routes.find(route => route.id === generatedRoute.id), generatedRoute)
})

test('duplicate Generate inputs neither duplicate routes nor change generated assignments', async () => {
  const input = await syntheticGenerationRoutingInput()
  const first = await routeGenerationCircuits(input)
  const second = await routeGenerationCircuits({ ...input, project: first.project })
  assert.deepEqual(second.project, first.project)
  assert.deepEqual(second.routes, first.routes)
  assert.equal(second.digest, first.digest)
  assert.deepEqual(second.findings, first.findings)
  const ids = second.project.floors[0].routes.map(route => route.id)
  assert.equal(new Set(ids).size, ids.length)
})

test('skipped rooms and unresolved shared-circuit dependencies remain blocked and unrouted', async () => {
  const input = await syntheticGenerationRoutingInput()
  const skippedReview = await reviewRoom(input.review, { type: 'skip' })
  const skipped = await routeGenerationCircuits({ ...input, review: skippedReview })
  assert.ok(codes(skipped).includes('generation-route-unresolved-room'))
  assert.ok(!skipped.routes.some(route => route.targetDeviceIds.some(id => generatedIds(input, 'HS').includes(id))))

  const sharedInput = await syntheticGenerationRoutingInput({ sharedCircuitResolved: false })
  const shared = await routeGenerationCircuits(sharedInput)
  assert.ok(codes(shared).includes('generation-route-shared-circuit-unresolved'))
  assert.ok(!shared.routes.some(route => route.targetDeviceIds.some(id => generatedIds(sharedInput, 'HS').includes(id))))
})

test('wall termination is limited to wall-mounted original source and final target anchors', async t => {
  await t.test('non-wall device anchor on a wall is not exempt', async () => {
    const input = await syntheticGenerationRoutingInput({
      routingOpenings: [{ x: 400, y: 50, sourcePathId: 'door-alpha' }],
    })
    const targetId = generatedIds(input, 'HS').at(-1)
    input.project.floors[0].devices.find(device => device.id === targetId).at = { x: 412, y: 100 }
    const result = await routeGenerationCircuits(input)
    assert.ok(codes(result).includes('generation-route-wall-crossing'))
    assert.equal(result.routes.filter(route => route.kind === 'NAC').length, 0)
  })

  await t.test('wall-mounted target cannot continue through the wall as an intermediate vertex', async () => {
    const input = await syntheticGenerationRoutingInput({
      ceilingHornStrobe: false,
      coverage: '100',
      routingOpenings: [{ x: 400, y: 50, sourcePathId: 'door-alpha' }],
    })
    const targetId = generatedIds(input, 'HS')[0]
    input.project.floors[0].devices.find(device => device.id === targetId).at = { x: 410, y: 100 }
    const result = await routeGenerationCircuits(input)
    assert.ok(codes(result).includes('generation-route-wall-crossing'))
    assert.equal(result.routes.filter(route => route.kind === 'NAC').length, 0)
  })
})

test('P-Link is a design circuit but is not fed through legacy NAC/SLC calculation routing', () => {
  assert.ok(circuits.includes('P-Link'))
  assert.equal(isCircuit({ kind: 'P-Link' }), false)
  assert.equal(isCircuit({ kind: 'NAC' }), true)
  assert.equal(isCircuit({ kind: 'SLC' }), true)
})

test('every one-circuit NAC allocation requires positive exact safe-integer documented capacity', async t => {
  for (const [name, nacCircuitCount] of [
    ['absent', undefined], ['zero', 0], ['fractional', 1.5], ['unsafe integer', '9007199254740992'],
  ]) {
    await t.test(name, async () => {
      const input = await syntheticGenerationRoutingInput({ nacCircuitCount })
      const result = await routeGenerationCircuits(input)
      assert.ok(codes(result).includes('generation-route-capacity-exhausted'))
      assert.equal(result.routes.filter(route => route.kind === 'NAC').length, 0)
      assert.ok(generatedIds(input, 'HS').every(id =>
        result.project.floors[0].devices.find(device => device.id === id).load.nac === undefined))
    })
  }
  await t.test('one documented circuit is a valid control', async () => {
    const input = await syntheticGenerationRoutingInput({ nacCircuitCount: 1 })
    const result = await routeGenerationCircuits(input)
    assert.equal(result.routes.filter(route => route.kind === 'NAC').length, 1)
    assert.ok(!codes(result).includes('generation-route-capacity-exhausted'))
  })
})

test('SLC routes require sufficient positive exact panel address capacity before generation', async t => {
  for (const [name, value] of [
    ['absent', null], ['zero', '0'], ['fractional', '1.5'], ['unsafe integer', '9007199254740992'], ['exhausted', '1'],
  ]) {
    await t.test(name, async () => {
      const input = await syntheticGenerationRoutingInput()
      const facts = input.equipment.panel.model.facts
      const capacity = facts.find(fact => fact.fieldPath === 'addressCapacity')
      if (value === null) {
        input.equipment.panel.model.facts = facts.filter(fact => fact.fieldPath !== 'addressCapacity')
        input.equipment.panel.model.factIds = input.equipment.panel.model.facts.map(fact => fact.id)
      } else {
        capacity.value = value
      }
      const result = await routeGenerationCircuits(input)
      assert.ok(codes(result).includes('generation-route-address-capacity-exhausted'))
      assert.equal(result.routes.filter(route => route.kind === 'SLC').length, 0)
      assert.ok(generatedIds(input, 'S').every(id =>
        result.project.floors[0].devices.find(device => device.id === id).load.slc === undefined))
    })
  }
  await t.test('exactly sufficient capacity is a valid control', async () => {
    const input = await syntheticGenerationRoutingInput()
    input.equipment.panel.model.facts.find(fact => fact.fieldPath === 'addressCapacity').value = '2'
    const result = await routeGenerationCircuits(input)
    assert.equal(result.routes.filter(route => route.kind === 'SLC').length, 1)
    assert.ok(!codes(result).includes('generation-route-address-capacity-exhausted'))
  })
})

test('a generated target already assigned to an existing locked NAC is never replanned away', async () => {
  const lockedRoute = {
    id: '50000000-0000-4000-8000-000000000030', label: 'Existing locked generated-member NAC',
    kind: 'NAC', locked: true, points: [{ x: 900, y: 900 }, { x: 950, y: 900 }],
    circuit: { source: 'SYNTHETIC locked source', wire: 'existing', ampacity: 1, limit: 1 },
  }
  const input = await syntheticGenerationRoutingInput({ existingRoutes: [lockedRoute] })
  const lockedMemberId = generatedIds(input, 'HS')[0]
  const before = input.project.floors[0].devices.find(device => device.id === lockedMemberId)
  before.load.nac = lockedRoute.id
  const beforeLoad = structuredClone(before.load)
  const result = await routeGenerationCircuits(input)
  const after = result.project.floors[0].devices.find(device => device.id === lockedMemberId)
  assert.deepEqual(result.project.floors[0].routes.find(route => route.id === lockedRoute.id), lockedRoute)
  assert.deepEqual(after.load, beforeLoad)
  assert.equal(after.load.nac, lockedRoute.id)
  assert.ok(!result.routes.some(route => route.targetDeviceIds.includes(lockedMemberId)))
  assert.ok(codes(result).includes('generation-route-locked'))
})
