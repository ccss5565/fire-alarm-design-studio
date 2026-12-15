import test from 'node:test'
import assert from 'node:assert/strict'
import { makeProject, uid, projectSchema } from '../shared/design.ts'
import { calculate, capacity } from '../shared/electrical.ts'
import { deviceVoltageProject } from './fixtures/device-voltage.mjs'
function fixture() {
  const p = makeProject('Synthetic arithmetic'),
    f = p.floors[0]
  const source = 'Test worksheet · Rev 2, p. 1'
  const points = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
  ]
  f.scale = { a: points[0], b: points[1], feet: 100, confirmed: true }
  const nac = {
    id: uid(),
    label: 'N1',
    kind: 'NAC',
    points,
    locked: false,
    circuit: {
      source,
      wire: 'Test pair',
      ampacity: 900,
      limit: 800,
      extra: 0,
      ohms: 5,
      volts: 21,
      minimum: 20.4,
      radial: true,
    },
  }
  const slc = {
    id: uid(),
    label: 'L1',
    kind: 'SLC',
    points,
    locked: false,
    circuit: { source, wire: 'Test pair', ampacity: 300, limit: 250, extra: 12, addresses: 11 },
  }
  f.routes.push(nac, slc)
  p.worksheet = {
    source,
    hours: 24,
    minutes: 10,
    factor: 1.2,
    battery: 4,
    charger: 5,
    supplyLimit: 1000,
    auxLimit: 100,
    standby: 60,
    alarm: 100,
    other: 50,
    aux: 0,
  }
  f.devices.push({
    id: uid(),
    kind: 'HS',
    angle: 0,
    label: 'Test A',
    at: points[1],
    locked: false,
    load: {
      source,
      standby: 40,
      alarm: 500,
      nacMa: 600,
      slcMa: 10,
      aux: 90,
      other: 0,
      addresses: 9,
      nac: nac.id,
      slc: slc.id,
    },
  })
  return p
}
test('empty designs and new symbols never supply ratings or implicit zeros', () => {
  const blank = calculate(makeProject('New'))
  assert.equal(blank.required, null)
  assert.equal(blank.state, 'Insufficient Information')
  const p = fixture(),
    f = p.floors[0]
  f.devices.push({ ...f.devices[0], id: uid(), label: 'Unspecified', load: undefined })
  const r = calculate(p)
  assert.equal(r.required, null)
  assert.equal(r.supply.used, null)
  assert.equal(r.circuits[0].drop, null)
  assert.ok(r.issues.some((i) => i.target === f.devices[1].id))
  f.devices.pop()
  assert.equal(calculate(p).standby, 100)
})
test('battery estimates separate duration, manual adjustment, expansion and charger ceiling', () => {
  const p = fixture(),
    r = calculate(p)
  assert.equal(projectSchema.safeParse(p).success, true)
  assert.deepEqual(
    [r.standby, r.alarm, r.raw, r.adjusted, r.required, r.batteryRemaining],
    [100, 600, 2.5, 3, 3.3, 0.7],
  )
  assert.equal(r.state, 'Requires Professional Review')
  assert.equal(r.issues.length, 0)
  p.worksheet.battery = 3.3
  assert.equal(calculate(p).batteryRemaining, 0)
  p.worksheet.charger = 3
  assert.ok(calculate(p).issues.some((i) => i.problem.includes('charger') && i.exceeded))
  delete p.worksheet.factor
  assert.equal(calculate(p).required, null)
  p.worksheet.factor = 0.9
  assert.equal(projectSchema.safeParse(p).success, false)
})
test('discrete capacity rounds reserve up, continuous capacity limits to 90% per output', () => {
  assert.deepEqual(capacity(9, 11, true), { used: 9, limit: 11, reserve: 2, usable: 9, remaining: 0 })
  assert.equal(capacity(90.01, 100).remaining, -0.01)
  const p = fixture(),
    r = calculate(p)
  assert.equal(r.supply.remaining, 150)
  assert.equal(r.aux.remaining, 0)
  assert.equal(r.circuits[1].addresses.remaining, 0)
  const device = p.floors[0].devices[0]
  device.load.addresses = 10
  device.load.aux = 91
  assert.equal(calculate(p).issues.filter((i) => i.exceeded).length, 2)
  device.load.addresses = 1.2
  assert.equal(projectSchema.safeParse(p).success, false)
})
test('legacy capacity converts finite saved numbers once at its numeric adapter boundary', () => {
  const used = 0.1 + 0.2
  const result = capacity(used, 2)
  assert.equal(result.used, used)
  assert.equal(result.remaining, 1.5)
  assert.deepEqual(capacity(144, 161, true), {
    used: 144, limit: 161, reserve: 17, usable: 144, remaining: 0,
  })
})
test('recompute route drop on scale, wire, topology, assignment and source changes', () => {
  const p = fixture(),
    f = p.floors[0],
    nac = f.routes[0]
  const read = () => calculate(p).circuits[0]
  assert.deepEqual(
    [read().plan, read().installed, read().loop, read().drop, read().end, read().margin],
    [100, 100, 1, 0.6, 20.4, 0],
  )
  assert.equal(calculate(p).circuits[1].installed, 112)
  nac.circuit.extra = 10
  assert.equal(read().margin, -0.06)
  assert.ok(calculate(p).issues.some((i) => i.exceeded && i.target === nac.id))
  nac.circuit.ohms = 4
  assert.equal(read().margin, 0.072)
  nac.circuit.radial = false
  assert.equal(read().drop, null)
  nac.circuit.radial = true
  f.scale.confirmed = false
  assert.equal(read().installed, null)
  assert.equal(read().drop, null)
  f.scale.confirmed = true
  delete nac.circuit.source
  assert.equal(calculate(p).state, 'Insufficient Information')
  f.devices[0].load.nac = f.routes[1].id
  assert.equal(read().drop, null)
  assert.ok(calculate(p).issues.some((i) => i.target === f.devices[0].id))
})
test('block an unconfirmed legacy scale for electrical estimates and flag contradictory voltage limits', () => {
  const p = fixture(),
    f = p.floors[0]
  delete f.scale.confirmed
  const c = f.routes[0].circuit
  c.minimum = 22
  c.ampacity = 500
  assert.equal(calculate(p).circuits[0].drop, null)
  assert.equal(calculate(p).issues.filter((i) => i.exceeded).length, 2)
  f.scale.confirmed = true
  f.routes[0].points = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ]
  assert.equal(calculate(p).circuits[0].drop, null)
})


test('shared NAC result preserves aggregate values and exposes exact stable ordered rows', () => {
  const project = deviceVoltageProject()
  const floor = project.floors[0]
  const route = floor.routes[0]
  const first = calculate(project)
  const second = calculate(project)
  const circuit = first.circuits[0]
  assert.deepEqual([circuit.drop, circuit.end, circuit.margin], [2.1, 21.9, 1.9])
  assert.equal(circuit.deviceVoltage.formulaId, 'radial-nac-device-drop@1')
  assert.equal(circuit.deviceVoltage.status, 'resolved')
  assert.equal(circuit.deviceVoltage.sourceV, '24')
  assert.equal(circuit.deviceVoltage.minimumV, '20')
  assert.equal(circuit.deviceVoltage.minimumSource, 'Synthetic appliance schedule Rev 1, device table row D1-D3')
  assert.deepEqual(circuit.deviceVoltage.conductor, {
    description: 'Synthetic copper DC pair', ohmsPer1000Ft: '5',
    source: 'Synthetic NAC and conductor schedule Rev 1, N1',
    assumptions: [
      'One explicit DC outgoing/return conductor pair.',
      'Each segment carries its device and every downstream device.',
      'Order and lengths are explicit inputs, never inferred from drawing geometry.',
    ],
  })
  assert.deepEqual(circuit.deviceVoltage.rows.map((row) => ({
    deviceId: row.deviceId, floorId: row.floorId, floorName: row.floorName,
    deviceLabel: row.deviceLabel, segmentId: row.segmentId,
    segmentLengthFt: row.segmentLengthFt, segmentLoadmA: row.segmentLoadmA,
    segmentDropV: row.segmentDropV, deviceV: row.deviceV,
    minimumV: row.minimumV, marginV: row.marginV, belowMinimum: row.belowMinimum,
  })), route.circuit.devicePath.entries.map((entry, index) => ({
    deviceId: entry.deviceId, floorId: floor.id, floorName: floor.name,
    deviceLabel: floor.devices[index].label, segmentId: entry.segmentId,
    segmentLengthFt: String(entry.lengthFt),
    segmentLoadmA: ['600', '500', '300'][index],
    segmentDropV: ['0.6', '0.25', '0.6'][index],
    deviceV: ['23.4', '23.15', '22.55'][index], minimumV: '20',
    marginV: ['3.4', '3.15', '2.55'][index], belowMinimum: false,
  })))
  assert.deepEqual(circuit.deviceVoltage.lowestMarginDeviceIds, [floor.devices[2].id])
  assert.deepEqual(circuit.deviceVoltage.failingDeviceIds, [])
  assert.equal(circuit.deviceVoltage.lowestMarginV, '2.55')
  assert.deepEqual(circuit.deviceVoltage.findings, [])
  assert.deepEqual(second.circuits[0].deviceVoltage, circuit.deviceVoltage)
  assert.equal(projectSchema.safeParse(project).success, true)
  assert.equal(Object.hasOwn(route.circuit, 'deviceVoltage'), false)
})

test('older aggregate-only NAC and SLC results do not acquire inferred device rows', () => {
  const project = deviceVoltageProject({ configured: false })
  const result = calculate(project)
  const circuit = result.circuits[0]
  assert.deepEqual([circuit.drop, circuit.end, circuit.margin], [2.1, 21.9, 1.9])
  assert.deepEqual(result.issues, [])
  assert.equal(circuit.deviceVoltage.status, 'not-configured')
  assert.deepEqual(circuit.deviceVoltage.rows, [])
  assert.deepEqual(circuit.deviceVoltage.findings, [])
  assert.deepEqual(circuit.deviceVoltage.lowestMarginDeviceIds, [])
  assert.deepEqual(circuit.deviceVoltage.failingDeviceIds, [])

  project.floors[0].routes.push({
    id: uid(), label: 'L1', kind: 'SLC', locked: false,
    points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
    circuit: { source: 'Synthetic SLC', wire: 'Synthetic pair', ampacity: 100, limit: 100, addresses: 10 },
  })
  assert.equal(calculate(project).circuits[1].deviceVoltage, null)
})

test('path load assignment order length conductor source and minimum edits recalculate shared rows', () => {
  const read = (project) => calculate(project).circuits[0].deviceVoltage
  const load = deviceVoltageProject()
  load.floors[0].devices[0].load.nacMa = 0
  assert.equal(read(load).rows[0].segmentLoadmA, '500')
  assert.equal(read(load).rows[0].segmentDropV, '0.5')

  const reordered = deviceVoltageProject()
  const expectedOrder = [...reordered.floors[0].routes[0].circuit.devicePath.entries].reverse()
  reordered.floors[0].routes[0].circuit.devicePath.entries.reverse()
  assert.deepEqual(read(reordered).rows.map((row) => row.deviceId), expectedOrder.map((entry) => entry.deviceId))
  assert.deepEqual(read(reordered).rows.map((row) => row.segmentId), expectedOrder.map((entry) => entry.segmentId))

  const length = deviceVoltageProject()
  length.floors[0].routes[0].circuit.devicePath.entries[1].lengthFt = 100
  assert.equal(read(length).rows[1].segmentDropV, '0.5')
  assert.equal(read(length).rows[2].deviceV, '22.3')

  const conductor = deviceVoltageProject()
  conductor.floors[0].routes[0].circuit.ohms = 10
  assert.deepEqual(read(conductor).rows.map((row) => row.deviceV), ['22.8', '22.3', '21.1'])

  const source = deviceVoltageProject()
  source.floors[0].routes[0].circuit.volts = 25
  assert.deepEqual(read(source).rows.map((row) => row.deviceV), ['24.4', '24.15', '23.55'])

  const minimum = deviceVoltageProject({ minimum: 23 })
  assert.deepEqual(read(minimum).failingDeviceIds, [minimum.floors[0].devices[2].id])

  const reassigned = deviceVoltageProject()
  const removed = reassigned.floors[0].devices[2]
  removed.load.nac = undefined
  const unresolved = read(reassigned)
  assert.equal(unresolved.status, 'unresolved')
  assert.equal(unresolved.rows.length, 3)
  assert.equal(unresolved.rows[2].deviceId, removed.id)
  assert.ok(unresolved.findings.some((finding) => finding.code === 'invalid-input'))
  assert.ok(unresolved.rows.every((row) => row.deviceV === null))

  const unsupported = deviceVoltageProject()
  unsupported.floors[0].routes[0].circuit.devicePath.topology = 'branched-or-other'
  assert.equal(read(unsupported).status, 'unsupported')
  assert.ok(read(unsupported).rows.every((row) => row.segmentDropV === null && row.deviceV === null))
})
