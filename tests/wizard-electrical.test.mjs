import test from 'node:test'
import assert from 'node:assert/strict'
import { makeProject, uid } from '../shared/design.ts'
import { contentDigest } from '../shared/canonical.ts'
import { evaluateWizardRoute, routeMembershipDigest } from '../shared/wizardElectrical.ts'

const source = 'SYNTHETIC M7 route adapter fixture · Rev 1'
const points = [{ x: 0, y: 0 }, { x: 100, y: 0 }]

function makeRouteProject() {
  const project = makeProject('SYNTHETIC M7 wizard electrical')
  const floor = project.floors[0]
  floor.scale = { a: points[0], b: points[1], feet: 100, confirmed: true }
  const route = {
    id: uid(),
    label: 'N1',
    kind: 'NAC',
    points,
    locked: false,
    circuit: {
      source,
      wire: 'SYNTHETIC pair',
      ampacity: 3000,
      limit: 3000,
      extra: 0,
      ohms: 8,
      volts: 24,
      minimum: 16,
      radial: true,
    },
  }
  floor.routes.push(route)
  for (let index = 0; index < 4; index += 1) {
    floor.devices.push({
      id: uid(),
      kind: 'HS',
      angle: 0,
      label: `NAC ${index + 1}`,
      at: points[1],
      locked: false,
      load: {
        source,
        standby: 40,
        alarm: 50,
        nacMa: 35,
        slcMa: 0,
        aux: 0,
        other: 0,
        addresses: 0,
        nac: route.id,
      },
    })
  }
  project.worksheet = {
    source,
    hours: 24,
    minutes: 10,
    factor: 1.2,
    battery: 20,
    charger: 25,
    supplyLimit: 10000,
    auxLimit: 100,
    standby: 60,
    alarm: 100,
    other: 50,
    aux: 0,
  }
  return {
    project,
    floor,
    route,
    selectedDeviceIds: floor.devices.slice(0, 2).map((device) => device.id),
  }
}

function makePanel(overrides = {}) {
  return {
    perNacRatingA: '3',
    sharedSupplyRatingA: '10',
    findings: [],
    ...overrides,
  }
}

async function setup(mutate = () => {}) {
  const context = makeRouteProject()
  mutate(context)
  const { project, floor, route } = context
  const binding = {
    floorId: floor.id,
    routeId: route.id,
    kind: 'NAC',
    membershipDigest: await routeMembershipDigest(project, floor.id, route.id),
  }
  return { ...context, binding }
}

function finding(summary, code) {
  return summary.findings.find((item) => item.code === code)
}

test('membership digest canonically binds floor, NAC route and sorted current members', async () => {
  const { project, floor, route } = makeRouteProject()
  const memberIds = floor.devices.map((device) => device.id).sort()
  const expected = await contentDigest({
    floorId: floor.id,
    routeId: route.id,
    kind: 'NAC',
    memberIds,
  })
  assert.equal(await routeMembershipDigest(project, floor.id, route.id), expected)
  floor.devices.reverse()
  assert.equal(await routeMembershipDigest(project, floor.id, route.id), expected)
})

test('two selected devices are a partial 70 mA subtotal while the full route remains 140 mA', async () => {
  const context = await setup()
  const summary = evaluateWizardRoute(
    context.project,
    context.binding,
    context.selectedDeviceIds,
    makePanel(),
  )
  assert.equal(summary.selectedDeviceContributionMa, '70')
  assert.equal(summary.selectedDeviceContributionLabel, 'Partial — selected devices only')
  assert.equal(summary.membershipDigest, context.binding.membershipDigest)
  assert.equal(summary.membershipCurrent, true)
  assert.equal(summary.fullRoute.id, context.route.id)
  assert.equal(summary.fullRoute.members.length, 4)
  assert.equal(summary.fullRoute.load.used, 140)
  assert.equal(summary.fullRoute.installed, 100)
  assert.equal(summary.fullRoute.loop, 1.6)
  assert.equal(summary.fullRoute.drop, 0.224)
  assert.equal(summary.fullRoute.end, 23.776)
  assert.equal(summary.fullRoute.margin, 7.776)
  assert.deepEqual(summary.perNac, {
    state: 'Pass', ratingA: '3', usedA: '0.14', reserveA: '0.3', usableA: '2.7', remainingA: '2.56',
  })
  assert.deepEqual(summary.sharedSupply, {
    state: 'Pass', ratingA: '10', usedA: '0.19', reserveA: '1', usableA: '9', remainingA: '8.81',
  })
  assert.deepEqual(summary.findings, [])
  assert.equal(summary.acceptBlocked, false)
})

test('an unresolved unselected member makes full-route load and drop unavailable and blocks Accept', async () => {
  const context = await setup(({ floor }) => {
    delete floor.devices[3].load.nacMa
  })
  const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
  assert.equal(summary.selectedDeviceContributionMa, '70')
  assert.equal(summary.fullRoute.members.length, 4)
  assert.equal(summary.fullRoute.load.used, null)
  assert.equal(summary.fullRoute.drop, null)
  assert.equal(summary.fullRoute.end, null)
  assert.equal(summary.fullRoute.margin, null)
  assert.equal(finding(summary, 'full-route-current-unavailable').blocking, true)
  assert.equal(summary.sharedSupply.state, 'Unavailable')
  assert.equal(summary.acceptBlocked, true)
})

test('missing selected current is not treated as zero', async () => {
  const context = await setup(({ floor }) => {
    delete floor.devices[0].load.nacMa
  })
  const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
  assert.equal(summary.selectedDeviceContributionMa, null)
  assert.equal(summary.fullRoute.load.used, null)
  assert.equal(summary.acceptBlocked, true)
})

test('explicit zero current remains a resolved zero with zero drop', async () => {
  const context = await setup(({ floor }) => {
    for (const device of floor.devices) device.load.nacMa = 0
  })
  const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
  assert.equal(summary.selectedDeviceContributionMa, '0')
  assert.equal(summary.fullRoute.load.used, 0)
  assert.equal(summary.fullRoute.drop, 0)
  assert.equal(summary.fullRoute.end, 24)
  assert.equal(summary.fullRoute.margin, 8)
  assert.equal(summary.perNac.state, 'Pass')
  assert.equal(summary.sharedSupply.state, 'Pass')
  assert.equal(summary.acceptBlocked, false)
})

test('missing conductor resistance leaves load available but voltage results unavailable', async () => {
  const context = await setup(({ route }) => {
    delete route.circuit.ohms
  })
  const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
  assert.equal(summary.fullRoute.load.used, 140)
  assert.equal(summary.fullRoute.loop, null)
  assert.equal(summary.fullRoute.drop, null)
  assert.equal(summary.fullRoute.end, null)
  assert.equal(summary.fullRoute.margin, null)
  assert.equal(finding(summary, 'route-drop-unavailable').blocking, true)
  assert.equal(summary.acceptBlocked, true)
})

test('route overload and negative voltage margin remain visible and block Accept', async (t) => {
  await t.test('overload', async () => {
    const context = await setup(({ route }) => {
      route.circuit.limit = 100
    })
    const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
    assert.equal(summary.fullRoute.load.used, 140)
    assert.equal(summary.fullRoute.load.remaining, -50)
    assert.equal(summary.perNac.state, 'Pass')
    assert.equal(summary.acceptBlocked, true)
    assert.ok(summary.findings.some((item) => item.code === 'electrical-limit-exceeded'))
  })

  await t.test('negative margin', async () => {
    const context = await setup(({ route }) => {
      route.circuit.minimum = 24
    })
    const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
    assert.equal(summary.fullRoute.drop, 0.224)
    assert.equal(summary.fullRoute.margin, -0.224)
    assert.equal(summary.acceptBlocked, true)
    assert.ok(summary.findings.some((item) => item.code === 'electrical-limit-exceeded'))
  })
})

test('changing candela current rebuilds selection and route values without stale 15 cd results', async () => {
  const context = await setup()
  const before = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
  assert.equal(before.selectedDeviceContributionMa, '70')
  assert.equal(before.fullRoute.load.used, 140)

  for (const device of context.floor.devices) device.load.nacMa = 38
  const after = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
  assert.equal(after.membershipCurrent, true)
  assert.equal(after.selectedDeviceContributionMa, '76')
  assert.equal(after.fullRoute.load.used, 152)
  assert.equal(after.fullRoute.drop, 0.2432)
  assert.equal(after.fullRoute.end, 23.7568)
  assert.equal(after.fullRoute.margin, 7.7568)
  assert.equal(after.acceptBlocked, false)
  assert.equal(before.fullRoute.load.used, 140)
})

test('missing and deleted routes return no full-route result and block Accept', async (t) => {
  await t.test('missing route ID', async () => {
    const context = await setup()
    const routeId = uid()
    const binding = {
      ...context.binding,
      routeId,
      membershipDigest: await routeMembershipDigest(context.project, context.floor.id, routeId),
    }
    const summary = evaluateWizardRoute(context.project, binding, context.selectedDeviceIds, makePanel())
    assert.equal(summary.fullRoute, null)
    assert.equal(finding(summary, 'route-not-found').blocking, true)
    assert.equal(summary.acceptBlocked, true)
  })

  await t.test('deleted route', async () => {
    const context = await setup(({ floor }) => {
      floor.routes.length = 0
    })
    const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
    assert.equal(summary.fullRoute, null)
    assert.equal(finding(summary, 'route-not-found').blocking, true)
    assert.equal(summary.acceptBlocked, true)
  })
})

test('mixed, wrong-kind and wrong-floor routes block rather than silently correcting assignments', async (t) => {
  await t.test('mixed selected assignments', async () => {
    const context = await setup(({ floor, route, selectedDeviceIds }) => {
      const other = { ...structuredClone(route), id: uid(), label: 'N2' }
      floor.routes.push(other)
      floor.devices.find((device) => device.id === selectedDeviceIds[1]).load.nac = other.id
    })
    const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
    assert.equal(summary.selectedDeviceContributionMa, '70')
    assert.equal(summary.fullRoute.load.used, 105)
    assert.equal(finding(summary, 'selected-device-route-mismatch').blocking, true)
    assert.equal(summary.acceptBlocked, true)
  })

  await t.test('wrong route kind', async () => {
    const context = await setup(({ route }) => {
      route.kind = 'SLC'
    })
    const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
    assert.equal(summary.fullRoute, null)
    assert.equal(finding(summary, 'route-kind-mismatch').blocking, true)
    assert.equal(summary.acceptBlocked, true)
  })

  await t.test('wrong floor', async () => {
    const context = await setup()
    const wrongFloor = structuredClone(context.floor)
    wrongFloor.id = uid()
    wrongFloor.devices = []
    wrongFloor.routes = []
    context.project.floors.push(wrongFloor)
    const binding = {
      ...context.binding,
      floorId: wrongFloor.id,
      membershipDigest: await routeMembershipDigest(context.project, wrongFloor.id, context.route.id),
    }
    const summary = evaluateWizardRoute(context.project, binding, context.selectedDeviceIds, makePanel())
    assert.equal(summary.fullRoute, null)
    assert.equal(finding(summary, 'route-floor-mismatch').blocking, true)
    assert.equal(summary.acceptBlocked, true)
  })
})

test('stale membership is identified even though current arithmetic remains available for diagnosis', async () => {
  const context = await setup()
  const extra = structuredClone(context.floor.devices[3])
  extra.id = uid()
  extra.label = 'NAC 5'
  context.floor.devices.push(extra)
  const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
  assert.equal(summary.membershipCurrent, false)
  assert.equal(summary.fullRoute.members.length, 5)
  assert.equal(summary.fullRoute.load.used, 175)
  assert.equal(finding(summary, 'stale-route-membership').blocking, true)
  assert.equal(summary.acceptBlocked, true)
})

test('selected targets must be unique eligible appliances already on the bound route', async (t) => {
  await t.test('wrong symbol family', async () => {
    const context = await setup(({ floor }) => {
      floor.devices[0].kind = 'S'
    })
    const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
    assert.equal(finding(summary, 'selected-device-kind-ineligible').blocking, true)
    assert.equal(summary.acceptBlocked, true)
  })

  await t.test('duplicate selection', async () => {
    const context = await setup()
    const duplicate = [context.selectedDeviceIds[0], context.selectedDeviceIds[0], context.selectedDeviceIds[1]]
    const summary = evaluateWizardRoute(context.project, context.binding, duplicate, makePanel())
    assert.equal(summary.selectedDeviceContributionMa, '70')
    assert.equal(finding(summary, 'selected-device-duplicate').blocking, true)
    assert.equal(summary.acceptBlocked, true)
  })
})

test('panel compatibility findings stay blocking when both capacity ratings pass', async () => {
  const context = await setup()
  const panel = makePanel({
    findings: [{
      code: 'exact-model-compatibility-unknown',
      message: 'Unknown — exact model evidence missing',
      blocking: true,
    }],
  })
  const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, panel)
  assert.equal(summary.perNac.ratingA, '3')
  assert.equal(summary.sharedSupply.ratingA, '10')
  assert.equal(summary.perNac.state, 'Pass')
  assert.equal(summary.sharedSupply.state, 'Pass')
  assert.equal(finding(summary, 'exact-model-compatibility-unknown').blocking, true)
  assert.equal(summary.acceptBlocked, true)
})

test('per-NAC and shared-supply capacities fail independently and block Accept', async (t) => {
  await t.test('missing per-NAC rating leaves shared supply passing', async () => {
    const context = await setup()
    const summary = evaluateWizardRoute(
      context.project,
      context.binding,
      context.selectedDeviceIds,
      makePanel({ perNacRatingA: null }),
    )
    assert.equal(summary.perNac.state, 'Unavailable')
    assert.equal(summary.perNac.ratingA, null)
    assert.equal(summary.sharedSupply.state, 'Pass')
    assert.equal(finding(summary, 'per-nac-unavailable').blocking, true)
    assert.equal(summary.acceptBlocked, true)
  })

  await t.test('per-NAC overload leaves shared supply passing', async () => {
    const context = await setup()
    const summary = evaluateWizardRoute(
      context.project,
      context.binding,
      context.selectedDeviceIds,
      makePanel({ perNacRatingA: '0.1' }),
    )
    assert.equal(summary.perNac.state, 'Fail')
    assert.equal(summary.perNac.remainingA, '-0.05')
    assert.equal(summary.sharedSupply.state, 'Pass')
    assert.equal(summary.acceptBlocked, true)
  })

  await t.test('shared-supply overload leaves per-NAC passing', async () => {
    const context = await setup()
    const summary = evaluateWizardRoute(
      context.project,
      context.binding,
      context.selectedDeviceIds,
      makePanel({ sharedSupplyRatingA: '0.15' }),
    )
    assert.equal(summary.perNac.state, 'Pass')
    assert.equal(summary.sharedSupply.state, 'Fail')
    assert.equal(summary.sharedSupply.remainingA, '-0.055')
    assert.equal(summary.acceptBlocked, true)
  })
})

test('unavailable aggregate NAC/I/O/P-Link inputs make shared supply unavailable, never Pass', async () => {
  const context = await setup(({ floor }) => {
    delete floor.devices[3].load.other
  })
  const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
  assert.equal(summary.fullRoute.load.used, 140)
  assert.equal(summary.perNac.state, 'Pass')
  assert.equal(summary.sharedSupply.state, 'Unavailable')
  assert.equal(summary.sharedSupply.ratingA, '10')
  assert.equal(summary.sharedSupply.usedA, null)
  assert.equal(finding(summary, 'shared-supply-unavailable').blocking, true)
  assert.equal(summary.acceptBlocked, true)
})


test('an unrelated incomplete SLC route does not block a valid bound NAC', async () => {
  const unrelatedId = uid()
  const context = await setup(({ floor }) => {
    floor.routes.push({
      id: unrelatedId,
      label: 'SYNTHETIC unrelated incomplete SLC',
      kind: 'SLC',
      points,
      locked: false,
      circuit: {},
    })
  })
  const summary = evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, makePanel())
  assert.equal(summary.fullRoute.id, context.route.id)
  assert.equal(summary.fullRoute.load.used, 140)
  assert.equal(summary.perNac.state, 'Pass')
  assert.equal(summary.sharedSupply.state, 'Pass')
  assert.deepEqual(summary.findings, [])
  assert.equal(summary.acceptBlocked, false)
})


test('multi-route wizard evaluation shares one authoritative calculation and preserves each partial selection', async () => {
  const context = makeRouteProject()
  const second = structuredClone(context.route)
  second.id = uid()
  second.label = 'N2'
  context.floor.routes.push(second)
  context.floor.devices[2].load.nac = second.id
  context.floor.devices[3].load.nac = second.id
  const bindings = []
  for (const route of [context.route, second]) {
    bindings.push({
      floorId: context.floor.id, routeId: route.id, kind: 'NAC',
      membershipDigest: await routeMembershipDigest(context.project, context.floor.id, route.id),
    })
  }
  const selectedDeviceIdsByRoute = {
    [context.route.id]: context.floor.devices.slice(0, 2).map(device => device.id),
    [second.id]: context.floor.devices.slice(2, 4).map(device => device.id),
  }
  const { evaluateWizardRoutes } = await import('../shared/wizardElectrical.ts')
  const result = evaluateWizardRoutes(context.project, bindings, selectedDeviceIdsByRoute, makePanel())
  assert.deepEqual(Object.keys(result.routes).sort(), [context.route.id, second.id].sort())
  for (const binding of bindings) {
    const summary = result.routes[binding.routeId]
    assert.equal(summary.selectedDeviceContributionMa, '70')
    assert.equal(summary.fullRoute.load.used, 70)
    assert.equal(summary.fullRoute, result.calculation.circuits.find(circuit => circuit.id === binding.routeId))
    assert.equal(summary.sharedSupply.usedA, '0.19')
    assert.equal(summary.acceptBlocked, false)
  }
  assert.deepEqual(result.findings, [])

  const legacy = evaluateWizardRoute(
    context.project, bindings[0], selectedDeviceIdsByRoute[bindings[0].routeId], makePanel(),
  )
  assert.deepEqual(legacy, result.routes[bindings[0].routeId])
})

test('multi-route adapter keeps panel findings global and preserves legacy membership digest bytes', async () => {
  const context = await setup()
  const panel = makePanel({
    findings: [{ code: 'synthetic-panel-finding', message: 'SYNTHETIC blocking panel finding', blocking: true }],
  })
  const { evaluateWizardRoutes } = await import('../shared/wizardElectrical.ts')
  const result = evaluateWizardRoutes(
    context.project, [context.binding], { [context.route.id]: context.selectedDeviceIds }, panel,
  )
  assert.equal(result.findings.length, 1)
  assert.equal(result.findings[0].code, 'synthetic-panel-finding')
  assert.equal(result.routes[context.route.id].membershipDigest, context.binding.membershipDigest)
  assert.deepEqual(
    evaluateWizardRoute(context.project, context.binding, context.selectedDeviceIds, panel),
    result.routes[context.route.id],
  )
})
