import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { evaluateGenerationElectrical } from '../shared/generationElectrical.ts'
import { contentDigest } from '../shared/canonical.ts'
import { projectSchema } from '../shared/design.ts'
import { deterministicUuid } from '../shared/planGeneration.ts'
import { routeGenerationCircuits } from '../shared/generationRouting.ts'
import { reviewRoom } from '../shared/roomInference.ts'
import { syntheticGenerationRoutingInput } from './fixtures/plan-generation.mjs'

const source = JSON.parse(await readFile(new URL('./fixtures/generation-electrical.json', import.meta.url), 'utf8'))
let contextPromise

async function validResolvedContext() {
  contextPromise ??= (async () => {
    const context = await syntheticGenerationRoutingInput()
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
  })()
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

async function routedElectricalFixture() {
  const input = structuredClone(await validResolvedContext())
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

const hasFinding = (summary, code) => summary.findings.some(finding => finding.code === code && finding.blocking)

test('independent four-appliance arithmetic matches the one authoritative calculation', async () => {
  const fixture = await independentFourApplianceFixture()
  const result = await evaluateGenerationElectrical(fixture)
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
  assert.match(result.inputDigest, /^[a-f0-9]{64}$/)
  assert.match(result.resultDigest, /^[a-f0-9]{64}$/)
  assert.deepEqual(await evaluateGenerationElectrical(fixture), result)
})

test('an unresolved unselected member never disappears from generation load, drop, supply, or acceptance', async () => {
  const fixture = await independentFourApplianceFixture()
  delete fixture.project.floors[0].devices[4].load.nacMa
  const result = await evaluateGenerationElectrical(fixture)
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
    const result = await evaluateGenerationElectrical(fixture)
    const route = result.routes[fixture.routeEvidence[0].routeId]
    assert.equal(route.fullRoute.plan, null)
    assert.equal(route.fullRoute.drop, null)
    assert.equal(route.acceptBlocked, true)
  })
  await t.test('conductor', async () => {
    const fixture = await independentFourApplianceFixture()
    delete fixture.project.floors[0].routes[0].circuit.ohms
    const result = await evaluateGenerationElectrical(fixture)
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
    const result = await evaluateGenerationElectrical(fixture)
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
    const result = await evaluateGenerationElectrical(fixture)
    const route = result.routes[fixture.routeEvidence[0].routeId]
    assert.equal(route.fullRoute.load.used, 100)
    assert.equal(route.fullRoute.load.remaining, -55)
    assert.equal(route.perNac.state, 'Fail')
    assert.ok(hasFinding(route, 'electrical-limit-exceeded'))
  })
  await t.test('unknown', async () => {
    const fixture = await independentFourApplianceFixture()
    delete fixture.project.floors[0].devices[1].load.other
    const result = await evaluateGenerationElectrical(fixture)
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
    const result = await evaluateGenerationElectrical(fixture)
    const route = result.routes[fixture.routeEvidence[0].routeId]
    assert.equal(route.sharedSupply.usedA, '0.125')
    assert.equal(route.sharedSupply.state, 'Pass')
    assert.ok(result.calculation.circuits.some(circuit => circuit.kind === 'SLC'))
    assert.ok(!result.calculation.circuits.some(circuit => circuit.kind === 'P-Link'))
  })
})

test('route evidence drift blocks generation acceptance and changes strict input/result digests', async () => {
  const fixture = await independentFourApplianceFixture()
  const baseline = await evaluateGenerationElectrical(fixture)
  fixture.routeEvidence[0].exactLengthFeet = '99'
  const unsigned = structuredClone(fixture.routeEvidence[0])
  delete unsigned.digest
  fixture.routeEvidence[0].digest = await contentDigest(unsigned)
  const drifted = await evaluateGenerationElectrical(fixture)
  assert.notEqual(drifted.inputDigest, baseline.inputDigest)
  assert.notEqual(drifted.resultDigest, baseline.resultDigest)
  assert.ok(drifted.findings.some(finding => finding.code === 'generation-route-length-mismatch' && finding.blocking))
  assert.equal(drifted.routes[fixture.routeEvidence[0].routeId].acceptBlocked, true)
})

test('ordered-vertex drift blocks acceptance even when route length is unchanged', async () => {
  const fixture = await independentFourApplianceFixture()
  fixture.routeEvidence[0].orderedVertices = [{ x: '0', y: '0' }, { x: '50', y: '0' }, { x: '50', y: '50' }]
  const unsigned = structuredClone(fixture.routeEvidence[0])
  delete unsigned.digest
  fixture.routeEvidence[0].digest = await contentDigest(unsigned)
  const result = await evaluateGenerationElectrical(fixture)
  assert.equal(result.routes[fixture.routeEvidence[0].routeId].fullRoute.plan, 100)
  assert.ok(result.findings.some(finding => finding.code === 'generation-route-geometry-mismatch' && finding.blocking))
  assert.equal(result.routes[fixture.routeEvidence[0].routeId].acceptBlocked, true)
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

test('source device identity, route source, and EOL evidence drift block a resealed passing NAC', async t => {
  await t.test('resealed source device IDs', async () => {
    const fixture = await independentFourApplianceFixture()
    fixture.routeEvidence[0].sourceDeviceIds = [fixture.routeEvidence[0].targetDeviceIds[0]]
    fixture.routeEvidence[0] = await sealEvidence(fixture.routeEvidence[0])
    const result = await evaluateGenerationElectrical(fixture)
    const route = result.routes[fixture.routeEvidence[0].routeId]
    assert.equal(route.perNac.state, 'Pass')
    assert.equal(route.acceptBlocked, true)
    assert.ok(hasFinding(route, 'generation-route-source-mismatch'))
  })
  await t.test('route circuit source', async () => {
    const fixture = await independentFourApplianceFixture()
    fixture.project.floors[0].routes[0].circuit.source = 'SYNTHETIC drifted route source'
    const result = await evaluateGenerationElectrical(fixture)
    const route = result.routes[fixture.routeEvidence[0].routeId]
    assert.equal(route.acceptBlocked, true)
    assert.ok(hasFinding(route, 'generation-route-source-mismatch'))
  })
  for (const [name, value] of [['missing', null], ['false identity', 'synthetic-false-eol']]) {
    await t.test(name, async () => {
      const fixture = await independentFourApplianceFixture()
      fixture.routeEvidence[0].eolDeviceId = value
      fixture.routeEvidence[0] = await sealEvidence(fixture.routeEvidence[0])
      const result = await evaluateGenerationElectrical(fixture)
      const route = result.routes[fixture.routeEvidence[0].routeId]
      assert.equal(route.acceptBlocked, true)
      assert.ok(hasFinding(route, 'generation-route-eol-mismatch'))
    })
  }
})

test('an extra EOL marker is rejected after exact equipment evidence removes the EOL requirement', async () => {
  const fixture = await independentFourApplianceFixture()
  const targetPlacement = fixture.placements[1]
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
  fixture.routeEvidence[0].eolDeviceId = null
  fixture.routeEvidence[0] = await sealEvidence(fixture.routeEvidence[0])
  const validWithoutEol = await evaluateGenerationElectrical(fixture)
  assert.equal(validWithoutEol.routes[fixture.routeEvidence[0].routeId].acceptBlocked, false)

  fixture.routeEvidence[0].eolDeviceId = 'synthetic-extra-eol'
  fixture.routeEvidence[0] = await sealEvidence(fixture.routeEvidence[0])
  const result = await evaluateGenerationElectrical(fixture)
  const route = result.routes[fixture.routeEvidence[0].routeId]
  assert.equal(route.acceptBlocked, true)
  assert.ok(hasFinding(route, 'generation-route-eol-mismatch'))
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
      const fixture = await independentFourApplianceFixture()
      const baseline = await evaluateGenerationElectrical(fixture)
      mutate(fixture.project.floors[0].scale)
      const drifted = await evaluateGenerationElectrical(fixture)
      assert.notEqual(drifted.inputDigest, baseline.inputDigest)
      assert.notEqual(drifted.resultDigest, baseline.resultDigest)
      if (name === 'feet') {
        assert.ok(hasFinding(drifted.routes[fixture.routeEvidence[0].routeId], 'generation-route-length-mismatch'))
        assert.equal(drifted.routes[fixture.routeEvidence[0].routeId].acceptBlocked, true)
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
