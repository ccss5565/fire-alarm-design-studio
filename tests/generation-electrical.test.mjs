import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { evaluateGenerationElectrical } from '../shared/generationElectrical.ts'
import { canonicalize, contentDigest } from '../shared/canonical.ts'
import { projectSchema } from '../shared/design.ts'
import { deterministicUuid } from '../shared/planGeneration.ts'
import { routeGenerationCircuits } from '../shared/generationRouting.ts'
import { evaluateWizardRoutes, routeMembershipDigest } from '../shared/wizardElectrical.ts'
import { reviewRoom } from '../shared/roomInference.ts'
import { syntheticGenerationRoutingInput } from './fixtures/plan-generation.mjs'

const source = JSON.parse(await readFile(new URL('./fixtures/generation-electrical.json', import.meta.url), 'utf8'))
let contextPromise

async function validResolvedContext(options) {
  const build = async () => {
    const context = await syntheticGenerationRoutingInput(options)
    const panelPlacement = context.placements.find(placement =>
      placement.proposal.generation.requirements[0].definition.requirement.semantic === 'fire-alarm-control-panel')
    const sourceGroup = panelPlacement.proposal.generation.equipment[0]
    const previousDigest = sourceGroup.digest
    const existingFactIds = new Set(sourceGroup.model.facts.map(fact => fact.id))
    sourceGroup.model.facts.push(...context.equipment.panel.model.facts
      .filter(fact => !existingFactIds.has(fact.id)).map(fact => structuredClone(fact)))
    sourceGroup.model.factIds = sourceGroup.model.facts.map(fact => fact.id)
    const unsignedGroup = structuredClone(sourceGroup)
    delete unsignedGroup.digest
    sourceGroup.digest = await contentDigest(unsignedGroup)
    const equipmentGroup = context.equipment.groups.find(group => group.digest === previousDigest)
    Object.assign(equipmentGroup, structuredClone(sourceGroup))
    context.equipment.panel = { ...context.equipment.panel, model: structuredClone(sourceGroup.model) }
    for (const placement of context.placements) {
      placement.proposal.generation.panel = structuredClone(context.equipment.panel)
    }
    for (const binding of panelPlacement.bindings) binding.resolverDigest = sourceGroup.digest
    const unsignedEquipment = structuredClone(context.equipment)
    delete unsignedEquipment.digest
    context.equipment.digest = await contentDigest(unsignedEquipment)
    return context
  }
  if (options) return build()
  contextPromise ??= build()
  return contextPromise
}

async function sealEvidence(evidence) {
  const unsigned = structuredClone(evidence)
  delete unsigned.digest
  return { ...unsigned, digest: await contentDigest(unsigned) }
}

function replacePlacementDevices(placement, deviceIds) {
  const replaced = structuredClone(placement)
  replaced.deviceIds = [...deviceIds]
  replaced.bindings = deviceIds.map(deviceId => ({ ...structuredClone(placement.bindings[0]), deviceId }))
  return replaced
}

async function independentFourApplianceFixture() {
  const fixture = structuredClone(source)
  fixture.project = projectSchema.parse(fixture.project)
  fixture.floorId = fixture.project.floors[0].id
  const context = await validResolvedContext()
  fixture.routingFindings = []
  fixture.detection = structuredClone(context.detection)
  fixture.review = structuredClone(context.review)
  fixture.equipment = structuredClone(context.equipment)
  fixture.panel = structuredClone(context.equipment.panel)
  const evidence = fixture.routeEvidence[0]
  const panelPlacement = context.placements.find(placement =>
    placement.proposal.generation.requirements[0].definition.requirement.semantic === 'fire-alarm-control-panel')
  const targetPlacement = context.placements.find(placement => placement.proposal.family === 'HS')
  fixture.placements = [
    replacePlacementDevices(panelPlacement, evidence.sourceDeviceIds),
    replacePlacementDevices(targetPlacement, evidence.targetDeviceIds),
  ]
  const wireFact = targetPlacement.proposal.generation.equipment[0].model.facts
    .find(fact => fact.fieldPath === 'circuit.wire')
  fixture.project.floors[0].routes[0].circuit.source =
    `${wireFact.source.documentId}@${wireFact.source.revision};digest=${wireFact.source.digest}`
  fixture.project.floors[0].routes[0].circuit.wire = wireFact.unit
  evidence.conductorInputs.wire = wireFact.unit
  evidence.eolDeviceId = deterministicUuid(
    targetPlacement.proposal.generation.generationSeedDigest, `eol:${evidence.routeId}`,
  )
  fixture.routeEvidence = await Promise.all(fixture.routeEvidence.map(sealEvidence))
  return fixture
}

async function routedElectricalFixture(options = {}) {
  const input = structuredClone(await validResolvedContext(options.routing))
  if (options.prepareInput) options.prepareInput(input)
  const routed = await routeGenerationCircuits(input)
  for (const device of routed.project.floors[0].devices) {
    device.load = {
      source: 'SYNTHETIC complete routed load', standby: 0, alarm: 0, aux: 0, other: 0,
      nacMa: 0, slcMa: 0, addresses: 0, ...device.load,
    }
  }
  routed.project.worksheet = {
    source: 'SYNTHETIC complete routed worksheet', hours: 24, minutes: 10, factor: 1.2,
    battery: 20, charger: 25, supplyLimit: 10, auxLimit: 1, standby: 0, alarm: 0, other: 0, aux: 0,
  }
  return {
    project: routed.project, floorId: input.floorId, routeEvidence: routed.routes,
    panel: input.equipment.panel, routingFindings: routed.findings, detection: input.detection,
    review: input.review, placements: input.placements, equipment: input.equipment,
  }
}

async function wallTargetElectricalFixture() {
  return routedElectricalFixture({
    routing: {
      ceilingHornStrobe: false,
      routingOpenings: [{ x: 400, y: 50, sourcePathId: 'door-alpha' }],
    },
    prepareInput(input) {
      const targetId = input.placements.filter(placement => placement.proposal.family === 'HS')
        .flatMap(placement => placement.deviceIds).sort().at(-1)
      input.project.floors[0].devices.find(device => device.id === targetId).at = { x: 410, y: 100 }
    },
  })
}

const hasFinding = (summary, code) => summary.findings.some(finding => finding.code === code && finding.blocking)

// This non-v3 fixture proves arithmetic only. Generated room-routing acceptance
// uses evaluateGenerationElectrical and retained replayable v3 decisions below.
async function evaluateIndependentArithmetic(fixture) {
  const routeId = fixture.routeEvidence[0].routeId
  const binding = {
    floorId: fixture.floorId, routeId, kind: 'NAC',
    membershipDigest: await routeMembershipDigest(fixture.project, fixture.floorId, routeId),
  }
  return evaluateWizardRoutes(fixture.project, [binding], {
    [routeId]: fixture.project.floors[0].devices
      .filter(device => device.load?.nac === routeId).map(device => device.id).sort(),
  }, fixture.panel)
}

test('independent four-appliance arithmetic matches the authoritative calculation without room-routing proof', async () => {
  const fixture = await independentFourApplianceFixture()
  const result = await evaluateIndependentArithmetic(fixture)
  const route = result.routes[fixture.routeEvidence[0].routeId]
  const expected = fixture.expected
  assert.equal(route.selectedDeviceContributionMa, expected.selectedDeviceContributionMa)
  assert.equal(route.fullRoute.load.used, expected.fullRouteLoadMa)
  assert.equal(route.perNac.usedA, expected.fullRouteLoadA)
  assert.equal(route.fullRoute.loop, expected.loopOhms)
  assert.equal(route.fullRoute.drop, expected.dropV)
  assert.equal(route.fullRoute.end, expected.endV)
  assert.equal(route.fullRoute.margin, expected.marginV)
  assert.deepEqual(route.perNac, {
    state: 'Pass', ratingA: '3', ...expected.perNac,
  })
  assert.deepEqual(route.sharedSupply, {
    state: 'Pass', ratingA: '10', ...expected.sharedSupply,
  })
  assert.equal(route.fullRoute, result.calculation.circuits.find(circuit => circuit.id === fixture.routeEvidence[0].routeId))
  assert.equal(route.acceptBlocked, false)
  assert.deepEqual(result.findings, [])
  assert.deepEqual(await evaluateIndependentArithmetic(fixture), result)
})

test('an unresolved unselected member never disappears from generation load, drop, supply, or acceptance', async () => {
  const fixture = await independentFourApplianceFixture()
  delete fixture.project.floors[0].devices[4].load.nacMa
  const result = await evaluateIndependentArithmetic(fixture)
  const route = result.routes[fixture.routeEvidence[0].routeId]
  assert.equal(route.fullRoute.members.length, 4)
  assert.equal(route.selectedDeviceContributionMa, null)
  assert.equal(route.fullRoute.load.used, null)
  assert.equal(route.fullRoute.loop, 1.6)
  assert.equal(route.fullRoute.drop, null)
  assert.equal(route.fullRoute.end, null)
  assert.equal(route.fullRoute.margin, null)
  assert.equal(route.sharedSupply.state, 'Unavailable')
  assert.equal(route.acceptBlocked, true)
  assert.ok(hasFinding(route, 'full-route-current-unavailable'))
  assert.ok(hasFinding(route, 'route-drop-unavailable'))
})

test('missing length, conductor, and ratings remain unavailable rather than zero', async t => {
  await t.test('length', async () => {
    const fixture = await independentFourApplianceFixture()
    fixture.project.floors[0].scale.confirmed = false
    const result = await evaluateIndependentArithmetic(fixture)
    const route = result.routes[fixture.routeEvidence[0].routeId]
    assert.equal(route.fullRoute.plan, null)
    assert.equal(route.fullRoute.drop, null)
    assert.equal(route.acceptBlocked, true)
  })
  await t.test('conductor', async () => {
    const fixture = await independentFourApplianceFixture()
    delete fixture.project.floors[0].routes[0].circuit.ohms
    const result = await evaluateIndependentArithmetic(fixture)
    const route = result.routes[fixture.routeEvidence[0].routeId]
    assert.equal(route.fullRoute.load.used, 100)
    assert.equal(route.fullRoute.loop, null)
    assert.equal(route.fullRoute.drop, null)
    assert.ok(hasFinding(route, 'route-drop-unavailable'))
  })
  await t.test('ratings', async () => {
    const fixture = await independentFourApplianceFixture()
    fixture.panel.perNacRatingA = null
    fixture.panel.sharedSupplyRatingA = null
    const result = await evaluateIndependentArithmetic(fixture)
    const route = result.routes[fixture.routeEvidence[0].routeId]
    assert.equal(route.perNac.state, 'Unavailable')
    assert.equal(route.sharedSupply.state, 'Unavailable')
    assert.equal(route.acceptBlocked, true)
  })
})

test('overload remains distinct from unknown current and shared supply aggregates all resolved loads once', async t => {
  await t.test('overload', async () => {
    const fixture = await independentFourApplianceFixture()
    fixture.project.floors[0].routes[0].circuit.limit = 50
    fixture.panel.perNacRatingA = '0.05'
    const result = await evaluateIndependentArithmetic(fixture)
    const route = result.routes[fixture.routeEvidence[0].routeId]
    assert.equal(route.fullRoute.load.used, 100)
    assert.equal(route.fullRoute.load.remaining, -55)
    assert.equal(route.perNac.state, 'Fail')
    assert.ok(hasFinding(route, 'electrical-limit-exceeded'))
  })
  await t.test('unknown', async () => {
    const fixture = await independentFourApplianceFixture()
    delete fixture.project.floors[0].devices[1].load.other
    const result = await evaluateIndependentArithmetic(fixture)
    const route = result.routes[fixture.routeEvidence[0].routeId]
    assert.equal(route.fullRoute.load.used, 100)
    assert.equal(route.perNac.state, 'Pass')
    assert.equal(route.sharedSupply.state, 'Unavailable')
    assert.equal(route.acceptBlocked, true)
  })
  await t.test('NAC, SLC and P-Link/other aggregation', async () => {
    const fixture = await independentFourApplianceFixture()
    const floor = fixture.project.floors[0]
    floor.routes.push(
      {
        id: '40000000-0000-4000-8000-000000000021', label: 'SLC-01', kind: 'SLC', locked: false,
        points: [{ x: 0, y: 10 }, { x: 100, y: 10 }],
        circuit: { source: 'SYNTHETIC SLC', wire: 'pair', ampacity: 1, limit: 1000, addresses: 10, extra: 0 },
      },
      {
        id: '40000000-0000-4000-8000-000000000022', label: 'P-Link-01', kind: 'P-Link', locked: false,
        points: [{ x: 0, y: 20 }, { x: 100, y: 20 }],
      },
    )
    floor.devices.push(
      {
        id: '40000000-0000-4000-8000-000000000015', label: 'SYNTHETIC SLC device', kind: 'S',
        at: { x: 100, y: 10 }, angle: 0, locked: false,
        load: { source: 'SYNTHETIC SLC load', standby: 0, alarm: 0, aux: 0, other: 0, nacMa: 0, slcMa: 20, addresses: 1, slc: '40000000-0000-4000-8000-000000000021' },
      },
      {
        id: '40000000-0000-4000-8000-000000000016', label: 'SYNTHETIC remote supply', kind: 'P',
        at: { x: 100, y: 20 }, angle: 0, locked: false,
        load: { source: 'SYNTHETIC P-Link aggregate load', standby: 0, alarm: 0, aux: 0, other: 5, nacMa: 0, slcMa: 0, addresses: 0 },
      },
    )
    const result = await evaluateIndependentArithmetic(fixture)
    const route = result.routes[fixture.routeEvidence[0].routeId]
    assert.equal(route.sharedSupply.usedA, '0.125')
    assert.equal(route.sharedSupply.state, 'Pass')
    assert.ok(result.calculation.circuits.some(circuit => circuit.kind === 'SLC'))
    assert.ok(!result.calculation.circuits.some(circuit => circuit.kind === 'P-Link'))
  })
})

test('route evidence drift blocks generation acceptance and changes strict input/result digests', async () => {
  const fixture = await routedElectricalFixture()
  const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
  const baseline = await evaluateGenerationElectrical(fixture)
  assert.match(baseline.inputDigest, /^[a-f0-9]{64}$/)
  assert.match(baseline.resultDigest, /^[a-f0-9]{64}$/)
  nac.exactLengthFeet = '99'
  fixture.routeEvidence[fixture.routeEvidence.indexOf(nac)] = await sealEvidence(nac)
  const drifted = await evaluateGenerationElectrical(fixture)
  assert.notEqual(drifted.inputDigest, baseline.inputDigest)
  assert.notEqual(drifted.resultDigest, baseline.resultDigest)
  assert.ok(drifted.findings.some(finding => finding.code === 'generation-route-length-mismatch' && finding.blocking))
  assert.equal(drifted.routes[nac.routeId].acceptBlocked, true)
})

test('ordered-vertex drift blocks acceptance even when route length is unchanged', async () => {
  const fixture = await routedElectricalFixture()
  const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
  const baseline = await evaluateGenerationElectrical(fixture)
  nac.orderedVertices = [...nac.orderedVertices, structuredClone(nac.orderedVertices.at(-1))]
  fixture.routeEvidence[fixture.routeEvidence.indexOf(nac)] = await sealEvidence(nac)
  const result = await evaluateGenerationElectrical(fixture)
  assert.equal(result.routes[nac.routeId].fullRoute.plan, baseline.routes[nac.routeId].fullRoute.plan)
  assert.ok(result.findings.some(finding => finding.code === 'generation-route-geometry-mismatch' && finding.blocking))
  assert.equal(result.routes[nac.routeId].acceptBlocked, true)
})

test('route-to-electrical valid recorded-opening control passes complete arithmetic and evidence', async () => {
  const fixture = await routedElectricalFixture()
  const evidence = fixture.routeEvidence.find(route => route.kind === 'NAC')
  assert.ok(evidence.crossedGeometry.some(crossing => crossing.openingId === 'door-alpha'))
  const result = await evaluateGenerationElectrical(fixture)
  const route = result.routes[evidence.routeId]
  assert.equal(route.perNac.state, 'Pass')
  assert.equal(route.sharedSupply.state, 'Pass')
  assert.equal(route.acceptBlocked, false)
  assert.deepEqual(result.findings, [])
})

test('valid wall-mounted source and target anchors terminate routes without generation/electrical disagreement', async t => {
  await t.test('original wall-mounted source endpoint', async () => {
    const fixture = await routedElectricalFixture({
      routing: { routingOpenings: [{ x: 400, y: 50, sourcePathId: 'door-alpha' }] },
      prepareInput(input) {
        const panel = input.placements.find(placement =>
          placement.proposal.generation.requirements[0].definition.requirement.semantic === 'fire-alarm-control-panel')
        input.project.floors[0].devices.find(device => device.id === panel.deviceIds[0]).at = { x: 381.31, y: 100 }
      },
    })
    const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
    assert.deepEqual(nac.orderedVertices[0], { x: '400', y: '100' })
    const result = await evaluateGenerationElectrical(fixture)
    assert.deepEqual(result.findings, [])
    assert.equal(result.routes[nac.routeId].acceptBlocked, false)
  })

  await t.test('original wall-mounted final target endpoint', async () => {
    const fixture = await wallTargetElectricalFixture()
    const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
    assert.deepEqual(nac.orderedVertices.at(-1), { x: '400', y: '100' })
    const result = await evaluateGenerationElectrical(fixture)
    assert.deepEqual(result.findings, [])
    assert.equal(result.routes[nac.routeId].acceptBlocked, false)
  })
})

test('wall termination exemptions reject arbitrary endpoints and segments continuing through the wall', async t => {
  await t.test('arbitrary wall endpoint is not a device anchor', async () => {
    const fixture = await wallTargetElectricalFixture()
    const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
    nac.orderedVertices[nac.orderedVertices.length - 1] = { x: '400', y: '101' }
    fixture.project.floors[0].routes.find(route => route.id === nac.routeId).points =
      nac.orderedVertices.map(point => ({ x: Number(point.x), y: Number(point.y) }))
    fixture.routeEvidence[fixture.routeEvidence.indexOf(nac)] = await sealEvidence(nac)
    const result = await evaluateGenerationElectrical(fixture)
    assert.equal(result.routes[nac.routeId].acceptBlocked, true)
    assert.ok(hasFinding(result.routes[nac.routeId], 'generation-route-wall-crossing'))
    assert.ok(hasFinding(result.routes[nac.routeId], 'generation-route-crossing-completeness'))
  })

  await t.test('device wall anchor cannot continue as an intermediate vertex', async () => {
    const fixture = await wallTargetElectricalFixture()
    const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
    nac.orderedVertices.push({ x: '390', y: '100' })
    fixture.project.floors[0].routes.find(route => route.id === nac.routeId).points =
      nac.orderedVertices.map(point => ({ x: Number(point.x), y: Number(point.y) }))
    fixture.routeEvidence[fixture.routeEvidence.indexOf(nac)] = await sealEvidence(nac)
    const result = await evaluateGenerationElectrical(fixture)
    assert.equal(result.routes[nac.routeId].acceptBlocked, true)
    assert.ok(hasFinding(result.routes[nac.routeId], 'generation-route-wall-crossing'))
    assert.ok(hasFinding(result.routes[nac.routeId], 'generation-route-crossing-completeness'))
  })
})

test('a skipped-room null-opening crossing remains retained but cannot pass electrical evaluation', async () => {
  const fixture = await routedElectricalFixture()
  fixture.review = await reviewRoom(fixture.review, { type: 'skip' })
  fixture.routingFindings = [{
    code: 'generation-route-unresolved-room',
    message: 'Pending or skipped room geometry blocks generated routes for that room.',
    details: { detectionId: fixture.detection.rooms[0].detectionId },
  }]
  const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
  nac.crossedGeometry = nac.crossedGeometry.map(crossing => ({ ...crossing, openingId: null }))
  fixture.routeEvidence[fixture.routeEvidence.indexOf(nac)] = await sealEvidence(nac)
  const result = await evaluateGenerationElectrical(fixture)
  const route = result.routes[nac.routeId]
  assert.ok(nac.crossedGeometry.length > 0)
  assert.equal(route.perNac.state, 'Pass', 'otherwise valid arithmetic remains visible for diagnosis')
  assert.equal(route.acceptBlocked, true)
  assert.ok(hasFinding(route, 'generation-route-opening-unresolved'))
  assert.ok(hasFinding(route, 'generation-route-unresolved-room'))
})

test('a direct confirmed-wall crossing cannot omit every crossing row with valid length, arithmetic, and seals', async () => {
  const fixture = await routedElectricalFixture()
  const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
  nac.orderedVertices = [{ x: '518.69', y: '50' }, { x: '88', y: '50' }]
  nac.crossedGeometry = []
  nac.exactLengthFeet = '43.069'
  fixture.project.floors[0].routes.find(route => route.id === nac.routeId).points =
    nac.orderedVertices.map(point => ({ x: Number(point.x), y: Number(point.y) }))
  fixture.routeEvidence[fixture.routeEvidence.indexOf(nac)] = await sealEvidence(nac)
  const result = await evaluateGenerationElectrical(fixture)
  const route = result.routes[nac.routeId]
  assert.equal(route.perNac.state, 'Pass', 'independent arithmetic remains available for diagnosis')
  assert.equal(route.acceptBlocked, true)
  assert.ok(hasFinding(route, 'generation-route-crossing-completeness'))
  assert.ok(hasFinding(route, 'generation-route-wall-crossing'))
})

test('a skipped-room crossing cannot be omitted after resealing route and review evidence', async () => {
  const fixture = await routedElectricalFixture()
  fixture.review = await reviewRoom(fixture.review, { type: 'skip' })
  fixture.routingFindings = []
  const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
  nac.crossedGeometry = []
  fixture.routeEvidence[fixture.routeEvidence.indexOf(nac)] = await sealEvidence(nac)
  const result = await evaluateGenerationElectrical(fixture)
  const route = result.routes[nac.routeId]
  assert.equal(route.perNac.state, 'Pass')
  assert.equal(route.acceptBlocked, true)
  assert.ok(hasFinding(route, 'generation-route-crossing-completeness'))
  assert.ok(hasFinding(route, 'generation-route-review-unresolved'))
})

test('crossing completeness rejects wrong-opening substitution and extra resealed rows', async t => {
  await t.test('wrong opening substitution', async () => {
    const fixture = await routedElectricalFixture()
    const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
    nac.crossedGeometry[0].openingId = 'door-not-in-sealed-detection'
    fixture.routeEvidence[fixture.routeEvidence.indexOf(nac)] = await sealEvidence(nac)
    const result = await evaluateGenerationElectrical(fixture)
    const route = result.routes[nac.routeId]
    assert.equal(route.acceptBlocked, true)
    assert.ok(hasFinding(route, 'generation-route-crossing-completeness'))
  })
  await t.test('extra otherwise valid row', async () => {
    const fixture = await routedElectricalFixture()
    const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
    nac.crossedGeometry.push(structuredClone(nac.crossedGeometry[0]))
    fixture.routeEvidence[fixture.routeEvidence.indexOf(nac)] = await sealEvidence(nac)
    const result = await evaluateGenerationElectrical(fixture)
    const route = result.routes[nac.routeId]
    assert.equal(route.perNac.state, 'Pass')
    assert.equal(route.acceptBlocked, true)
    assert.ok(hasFinding(route, 'generation-route-crossing-completeness'))
  })
})

test('generated v3 routes require intact retained decision evidence rather than caller-only room records', async t => {
  await t.test('missing retained decisions', async () => {
    const fixture = await routedElectricalFixture()
    delete fixture.project.engineering.placementDecisions
    const result = await evaluateGenerationElectrical(fixture)
    const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
    assert.equal(result.routes[nac.routeId].acceptBlocked, true)
    assert.ok(hasFinding(result.routes[nac.routeId], 'generation-route-retained-evidence-invalid'))
  })
  await t.test('replayed snapshot drift remains blocking after outer and caller reseals', async () => {
    const fixture = await routedElectricalFixture()
    const decision = fixture.project.engineering.placementDecisions.find(row => row.content.algorithmVersion === 3)
    const detectionId = decision.content.generation.detection.detectionId
    for (const generation of [decision.content.generation, decision.content.placementInputs.generation]) {
      generation.detection.confidence = 'SYNTHETIC resealed unauthorized room evidence'
      const detection = await sealEvidence(generation.detection)
      generation.review.detectionDigest = detection.digest
      generation.detection = detection
    }
    decision.digest = await contentDigest({ content: decision.content })
    const roomIndex = fixture.detection.rooms.findIndex(room => room.detectionId === detectionId)
    fixture.detection.rooms[roomIndex] = structuredClone(decision.content.generation.detection)
    fixture.detection = await sealEvidence(fixture.detection)
    fixture.review.rooms.find(room => room.detectionId === detectionId).detectionDigest = fixture.detection.rooms[roomIndex].digest
    fixture.review = await sealEvidence(fixture.review)
    const result = await evaluateGenerationElectrical(fixture)
    const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
    assert.equal(result.routes[nac.routeId].acceptBlocked, true)
    assert.ok(hasFinding(result.routes[nac.routeId], 'generation-route-retained-evidence-invalid'))
  })
})

test('source device identity, route source, and EOL evidence drift block a resealed passing NAC', async t => {
  await t.test('resealed source device IDs', async () => {
    const fixture = await routedElectricalFixture()
    const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
    nac.sourceDeviceIds = [nac.targetDeviceIds[0]]
    fixture.routeEvidence[fixture.routeEvidence.indexOf(nac)] = await sealEvidence(nac)
    const result = await evaluateGenerationElectrical(fixture)
    const route = result.routes[nac.routeId]
    assert.equal(route.perNac.state, 'Pass')
    assert.equal(route.acceptBlocked, true)
    assert.ok(hasFinding(route, 'generation-route-source-mismatch'))
  })
  await t.test('route circuit source', async () => {
    const fixture = await routedElectricalFixture()
    const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
    fixture.project.floors[0].routes.find(route => route.id === nac.routeId).circuit.source = 'SYNTHETIC drifted route source'
    const result = await evaluateGenerationElectrical(fixture)
    const route = result.routes[nac.routeId]
    assert.equal(route.acceptBlocked, true)
    assert.ok(hasFinding(route, 'generation-route-source-mismatch'))
  })
  for (const [name, value] of [['missing', null], ['false identity', 'synthetic-false-eol']]) {
    await t.test(name, async () => {
      const fixture = await routedElectricalFixture()
      const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
      nac.eolDeviceId = value
      fixture.routeEvidence[fixture.routeEvidence.indexOf(nac)] = await sealEvidence(nac)
      const result = await evaluateGenerationElectrical(fixture)
      const route = result.routes[nac.routeId]
      assert.equal(route.acceptBlocked, true)
      assert.ok(hasFinding(route, 'generation-route-eol-mismatch'))
    })
  }
})

test('an extra EOL marker is rejected after exact equipment evidence removes the EOL requirement', async () => {
  const fixture = await routedElectricalFixture()
  const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
  const targetPlacement = fixture.placements.find(placement => placement.deviceIds.includes(nac.targetDeviceIds[0]))
  const group = targetPlacement.proposal.generation.equipment[0]
  const oldDigest = group.digest
  for (const resolved of [group, fixture.equipment.groups.find(candidate => candidate.digest === oldDigest)]) {
    resolved.model.facts = resolved.model.facts.filter(fact => fact.fieldPath !== 'endOfLine.device')
    resolved.model.factIds = resolved.model.facts.map(fact => fact.id)
    const unsigned = structuredClone(resolved)
    delete unsigned.digest
    resolved.digest = await contentDigest(unsigned)
  }
  for (const binding of targetPlacement.bindings) binding.resolverDigest = group.digest
  const unsignedEquipment = structuredClone(fixture.equipment)
  delete unsignedEquipment.digest
  fixture.equipment.digest = await contentDigest(unsignedEquipment)
  nac.eolDeviceId = null
  fixture.routeEvidence[fixture.routeEvidence.indexOf(nac)] = await sealEvidence(nac)
  const validWithoutEol = await evaluateGenerationElectrical(fixture)
  assert.equal(validWithoutEol.routes[nac.routeId].acceptBlocked, false)

  nac.eolDeviceId = 'synthetic-extra-eol'
  fixture.routeEvidence[fixture.routeEvidence.findIndex(route => route.routeId === nac.routeId)] = await sealEvidence(nac)
  const result = await evaluateGenerationElectrical(fixture)
  const route = result.routes[nac.routeId]
  assert.equal(route.acceptBlocked, true)
  assert.ok(hasFinding(route, 'generation-route-eol-mismatch'))
})

test('crossing and EOL identities use the retained verified generation seed rather than caller seed drift', async t => {
  const compositeRouting = {
    routingOpenings: [{ x: 400, y: 100, sourcePathIds: ['door-alpha', 'door-beta'] }],
  }

  await t.test('valid composite-opening retained-seed control', async () => {
    const fixture = await routedElectricalFixture({ routing: compositeRouting })
    const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
    assert.ok(nac.crossedGeometry.length > 0)
    const result = await evaluateGenerationElectrical(fixture)
    assert.deepEqual(result.findings, [])
    assert.equal(result.routes[nac.routeId].acceptBlocked, false)
  })

  await t.test('consistent caller seed, crossing, EOL, and route resealing remains blocking', async () => {
    const fixture = await routedElectricalFixture({ routing: compositeRouting })
    const driftedSeed = 'ab'.repeat(32)
    assert.ok(fixture.placements.every(placement =>
      placement.proposal.generation.generationSeedDigest !== driftedSeed))
    for (const placement of fixture.placements) {
      placement.proposal.generation.generationSeedDigest = driftedSeed
    }
    const room = fixture.detection.rooms[0]
    const opening = room.openings[0]
    const driftedOpeningId = deterministicUuid(driftedSeed, `opening:${room.detectionId}:${canonicalize({
      sourcePathIds: [...opening.sourcePathIds].sort(), at: opening.at,
    })}`)
    for (const evidence of fixture.routeEvidence) {
      for (const crossing of evidence.crossedGeometry) crossing.openingId = driftedOpeningId
      if (evidence.kind === 'NAC') evidence.eolDeviceId = deterministicUuid(driftedSeed, `eol:${evidence.routeId}`)
    }
    fixture.routeEvidence = await Promise.all(fixture.routeEvidence.map(sealEvidence))
    const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
    const result = await evaluateGenerationElectrical(fixture)
    assert.equal(result.routes[nac.routeId].acceptBlocked, true)
    assert.ok(hasFinding(result.routes[nac.routeId], 'generation-route-retained-evidence-invalid'))
    assert.ok(hasFinding(result.routes[nac.routeId], 'generation-route-crossing-completeness'))
    assert.ok(hasFinding(result.routes[nac.routeId], 'generation-route-eol-mismatch'))
  })
})

test('strict input digest binds complete retained decisions with deterministic ordering', async t => {
  await t.test('retained decision removal changes input and result digests', async () => {
    const fixture = await routedElectricalFixture()
    const baseline = await evaluateGenerationElectrical(fixture)
    delete fixture.project.engineering.placementDecisions
    const result = await evaluateGenerationElectrical(fixture)
    assert.notEqual(result.inputDigest, baseline.inputDigest)
    assert.notEqual(result.resultDigest, baseline.resultDigest)
    assert.ok(result.findings.some(finding => finding.code === 'generation-route-retained-evidence-invalid'))
  })

  await t.test('resealed retained seed mutation changes input and result digests', async () => {
    const fixture = await routedElectricalFixture()
    const baseline = await evaluateGenerationElectrical(fixture)
    const decision = fixture.project.engineering.placementDecisions.find(row => row.content.algorithmVersion === 3)
    decision.content.generationIdentity.evidence.seed.extractionDigest = '45'.repeat(32)
    decision.digest = await contentDigest({ content: decision.content })
    const result = await evaluateGenerationElectrical(fixture)
    assert.notEqual(result.inputDigest, baseline.inputDigest)
    assert.notEqual(result.resultDigest, baseline.resultDigest)
    assert.ok(result.findings.some(finding => finding.code === 'generation-route-retained-evidence-invalid'))
  })

  await t.test('retained decision order does not change either digest', async () => {
    const fixture = await routedElectricalFixture()
    const baseline = await evaluateGenerationElectrical(fixture)
    fixture.project.engineering.placementDecisions.reverse()
    const result = await evaluateGenerationElectrical(fixture)
    assert.equal(result.inputDigest, baseline.inputDigest)
    assert.equal(result.resultDigest, baseline.resultDigest)
    assert.deepEqual(result.findings, [])
  })
})

test('every confirmed floor scale field is normalized into the strict input digest', async t => {
  for (const [name, mutate] of [
    ['a', scale => { scale.a.x = 1; scale.b.x = 101 }],
    ['b', scale => { scale.b.x = 101 }],
    ['feet', scale => { scale.feet = 200 }],
    ['confirmed', scale => { scale.confirmed = false }],
    ['reference', scale => { scale.reference = 'SYNTHETIC changed scale reference' }],
  ]) {
    await t.test(name, async () => {
      const fixture = await routedElectricalFixture()
      const nac = fixture.routeEvidence.find(route => route.kind === 'NAC')
      const baseline = await evaluateGenerationElectrical(fixture)
      mutate(fixture.project.floors[0].scale)
      const drifted = await evaluateGenerationElectrical(fixture)
      assert.notEqual(drifted.inputDigest, baseline.inputDigest)
      assert.notEqual(drifted.resultDigest, baseline.resultDigest)
      if (name === 'feet') {
        assert.ok(hasFinding(drifted.routes[nac.routeId], 'generation-route-length-mismatch'))
        assert.equal(drifted.routes[nac.routeId].acceptBlocked, true)
      }
    })
  }
})

test('hand-authored real inspection configurations remain null when Task 8 evidence is incomplete', () => {
  for (const configuration of source.realConfigurations) {
    assert.equal(configuration.complete, false)
    assert.deepEqual(configuration.expected, {
      fullRouteLoadMa: null, loopOhms: null, dropV: null, endV: null, marginV: null,
    })
  }
})
