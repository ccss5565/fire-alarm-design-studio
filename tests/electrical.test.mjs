import test from 'node:test'
import assert from 'node:assert/strict'
import { makeProject, uid, projectSchema } from '../shared/design.ts'
import { calculate, capacity } from '../shared/electrical.ts'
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
