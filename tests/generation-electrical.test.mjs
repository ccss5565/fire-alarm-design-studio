import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { evaluateGenerationElectrical } from '../shared/generationElectrical.ts'
import { contentDigest } from '../shared/canonical.ts'
import { projectSchema } from '../shared/design.ts'

const source = JSON.parse(await readFile(new URL('./fixtures/generation-electrical.json', import.meta.url), 'utf8'))

async function independentFourApplianceFixture() {
  const fixture = structuredClone(source)
  fixture.project = projectSchema.parse(fixture.project)
  fixture.floorId = fixture.project.floors[0].id
  fixture.routeEvidence = await Promise.all(fixture.routeEvidence.map(async evidence => {
    const unsigned = structuredClone(evidence)
    delete unsigned.digest
    return { ...unsigned, digest: await contentDigest(unsigned) }
  }))
  return fixture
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

test('hand-authored real inspection configurations remain null when Task 8 evidence is incomplete', () => {
  for (const configuration of source.realConfigurations) {
    assert.equal(configuration.complete, false)
    assert.deepEqual(configuration.expected, {
      fullRouteLoadMa: null, loopOhms: null, dropV: null, endV: null, marginV: null,
    })
  }
})
