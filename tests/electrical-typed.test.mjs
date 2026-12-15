import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  batteryCapacity,
  continuousCapacity,
  discreteCapacity,
  radialNacDrop,
} from '../shared/electrical.ts'
import { radialNacDeviceDrop } from '../shared/electricalOperations.ts'

const fixtures = JSON.parse(readFileSync('tests/fixtures/electrical.json', 'utf8'))
const fixture = (id) => fixtures.find((candidate) => candidate.fixtureId === id)
const radial = () => fixture('radial-hand-derived-example').inputs

function finding(result, code, path) {
  assert.ok(result.findings.some((item) => item.code === code && item.path === path),
    `Expected ${code} at ${path}: ${JSON.stringify(result.findings)}`)
}

test('independent battery hand calculation is exact', () => {
  const f = fixture('battery-hand-derived-example')
  const result = batteryCapacity(f.inputs)
  assert.deepEqual(result.values, f.expected)
  assert.equal(result.values.requiredAh, '6.468')
  assert.equal(result.formulaId, f.formulaId)
  assert.deepEqual(result.findings, f.expectedFindings)
  assert.deepEqual(f.reviewer, { identity: null, status: 'Pending', reviewedAt: null })
})

test('non-voice comparison applies the 20% factor once before the separate Studio reserve', () => {
  const result = batteryCapacity({
    standbyA: '0.4', standbyHours: '24', alarmA: '4.8', alarmMinutes: '5', factor: '1.2',
  })
  assert.deepEqual(result.findings, [])
  assert.deepEqual(result.values, {
    standbyAh: '9.6', alarmAh: '0.4', rawAh: '10', adjustedAh: '12',
    studioReserveAh: '1.2', requiredAh: '13.2',
  })
})

test('capacity and radial examples match independent derivations', () => {
  for (const [name, fn] of [
    ['continuous-hand-derived-example', continuousCapacity],
    ['discrete-hand-derived-example', discreteCapacity],
    ['radial-hand-derived-example', radialNacDrop],
  ]) {
    const f = fixture(name)
    const result = fn(f.inputs)
    assert.deepEqual(result.values, f.expected)
    assert.deepEqual(result.findings, name === 'continuous-hand-derived-example' ? [] : f.expectedFindings)
    assert.equal(result.formulaId, f.formulaId)
    assert.deepEqual(f.reviewer, { identity: null, status: 'Pending', reviewedAt: null })
  }
  const continuous = fixture('continuous-hand-derived-example')
  assert.equal(continuous.expectedFindings[0].outcome, 'Pass')
  assert.deepEqual(continuous.expectedFindings[0].outputs, {
    used: '1.5', limit: '2', reserve: '0.2', usable: '1.8', remaining: '0.3',
  })
})

test('continuous boundaries and explicit zero remain exact and distinct from missing', () => {
  assert.equal(continuousCapacity({ used: '1.8', limit: '2', unit: 'A' }).values.remaining, '0')
  assert.equal(continuousCapacity({ used: '1.8000000000000001', limit: '2', unit: 'A' }).values.remaining, '-0.0000000000000001')
  const zero = continuousCapacity({ used: '0', limit: '2', unit: 'A' })
  assert.equal(zero.values.used, '0')
  assert.equal(zero.values.remaining, '1.8')
  const missing = continuousCapacity({ used: null, limit: '2', unit: 'A' })
  assert.equal(missing.values.used, null)
  assert.equal(missing.values.remaining, null)
  finding(missing, 'missing-input', 'used')
  finding(continuousCapacity({ used: '1', limit: '2', unit: 'V' }), 'invalid-input', 'unit')
})

test('battery missing inputs and invalid decimal strings never become zero', () => {
  const valid = fixture('battery-hand-derived-example').inputs
  for (const path of ['standbyA', 'standbyHours', 'alarmMinutes']) {
    const result = batteryCapacity({ ...valid, [path]: null })
    assert.equal(result.values.requiredAh, null)
    finding(result, 'missing-input', path)
  }
  for (const value of ['', ' ', '.2', '02', '+2', '2.', '1e2', '-0.2']) {
    const result = batteryCapacity({ ...valid, standbyA: value })
    assert.equal(result.values.requiredAh, null)
    finding(result, 'invalid-input', 'standbyA')
  }
  const zero = batteryCapacity({ ...valid, standbyA: '0' })
  assert.equal(zero.values.standbyAh, '0')
  assert.equal(zero.values.requiredAh, '0.132')
  for (const path of ['standbyHours', 'alarmMinutes', 'factor']) {
    const result = batteryCapacity({ ...valid, [path]: '0' })
    assert.equal(result.values.requiredAh, null)
    finding(result, 'invalid-input', path)
  }
})

test('discrete reserve uses integer ceiling at exact and adjacent boundaries', () => {
  assert.deepEqual(discreteCapacity({ used: 143, limit: 159 }).values,
    { used: 143, limit: 159, reserve: 16, usable: 143, remaining: 0, unit: 'count' })
  assert.equal(discreteCapacity({ used: 144, limit: 160 }).values.remaining, 0)
  assert.equal(discreteCapacity({ used: 144, limit: 161 }).values.remaining, 0)
  assert.equal(discreteCapacity({ used: 145, limit: 161 }).values.remaining, -1)
  assert.equal(discreteCapacity({ used: 142, limit: 159 }).values.remaining, 1)
  assert.equal(discreteCapacity({ used: 144, limit: 159 }).values.remaining, -1)
  assert.equal(discreteCapacity({ used: 0, limit: 0 }).values.remaining, 0)
  for (const input of [
    { used: 1.2, limit: 10 },
    { used: -1, limit: 10 },
    { used: Number.MAX_SAFE_INTEGER + 1, limit: 10 },
  ]) {
    const result = discreteCapacity(input)
    assert.equal(result.values.remaining, null)
    finding(result, 'invalid-input', 'used')
  }
  const missing = discreteCapacity({ used: null, limit: 10 })
  assert.equal(missing.values.remaining, null)
  finding(missing, 'missing-input', 'used')
})

test('longer radial runs recalculate voltage margin with the supplied conductor resistance', () => {
  // Synthetic resistances only. No AWG rating or fixed distance cutoff is implied.
  const input = {
    planFt: '200', extraFt: '50', ohmsPer1000Ft: '4', loadmA: '700',
    sourceV: '22', minimumV: '20', radialConfirmed: true, assignmentsResolved: true,
  }
  assert.equal(radialNacDrop(input).values.marginV, '0.6')
  const longer = { ...input, planFt: '450' }
  assert.equal(radialNacDrop(longer).values.marginV, '-0.8')
  const alternative = radialNacDrop({ ...longer, ohmsPer1000Ft: '2.5' })
  assert.deepEqual(alternative.values, {
    oneWayFt: '500', loopOhms: '2.5', dropV: '1.75', endV: '20.25', marginV: '0.25',
  })
  assert.equal(radialNacDrop({ ...longer, ohmsPer1000Ft: null }).values.marginV, null)
})

test('radial boundaries, zero extra length and dependent missing inputs are exact', () => {
  const exact = radialNacDrop({ ...radial(), minimumV: '20.04' })
  assert.equal(exact.values.marginV, '0')
  assert.equal(radialNacDrop({ ...radial(), extraFt: '0' }).values.marginV, '0.4')
  assert.equal(radialNacDrop({ ...radial(), minimumV: '20.0400000000000001' }).values.marginV, '-0.0000000000000001')
  const missing = radialNacDrop({ ...radial(), ohmsPer1000Ft: null })
  assert.equal(missing.values.oneWayFt, '220')
  assert.equal(missing.values.loopOhms, null)
  assert.equal(missing.values.dropV, null)
  assert.equal(missing.values.endV, null)
  assert.equal(missing.values.marginV, null)
  finding(missing, 'missing-input', 'ohmsPer1000Ft')
  for (const path of ['planFt', 'ohmsPer1000Ft', 'sourceV', 'minimumV']) {
    const result = radialNacDrop({ ...radial(), [path]: '0' })
    assert.equal(result.values.marginV, null)
    finding(result, 'invalid-input', path)
  }
  const negative = radialNacDrop({ ...radial(), loadmA: '-1' })
  assert.equal(negative.values.marginV, null)
  finding(negative, 'invalid-input', 'loadmA')
})

test('unconfirmed radial topology and unresolved assignments suppress every computed value', () => {
  for (const path of ['radialConfirmed', 'assignmentsResolved']) {
    const result = radialNacDrop({ ...radial(), [path]: false })
    assert.deepEqual(result.values, {
      oneWayFt: null, loopOhms: null, dropV: null, endV: null, marginV: null,
    })
    finding(result, 'unsupported-condition', path)
  }
})


const deviceDrop = () => fixture('radial-device-drop-hand-derived-example')
const d1 = '10000000-0000-4000-8000-000000000001'
const d2 = '10000000-0000-4000-8000-000000000002'
const d3 = '10000000-0000-4000-8000-000000000003'

test('independent ordered NAC reference includes the final device and every exact row', () => {
  const f = deviceDrop()
  const first = radialNacDeviceDrop(f.inputs)
  const second = radialNacDeviceDrop(f.inputs)
  assert.deepEqual(first.values, f.expected)
  assert.deepEqual(second.values, first.values)
  assert.deepEqual(first.findings, [])
  assert.equal(first.formulaId, 'radial-nac-device-drop@1')
  assert.equal(first.values.rows.at(-1).deviceId, d3)
  assert.deepEqual(first.values.rows.map((row) => [row.segmentLoadmA, row.segmentDropV, row.deviceV, row.marginV]), [
    ['600', '0.6', '23.4', '3.4'],
    ['500', '0.25', '23.15', '3.15'],
    ['300', '0.6', '22.55', '2.55'],
  ])
  assert.deepEqual(first.values.lowestMarginDeviceIds, [d3])
  assert.deepEqual(first.values.failingDeviceIds, [])
  assert.deepEqual(f.reviewer, { identity: null, status: 'Pending', reviewedAt: null })
})

test('documented 23 V minimum and exact calculation boundaries control failure lists', () => {
  const below = radialNacDeviceDrop({ ...deviceDrop().inputs, minimumV: '23' })
  assert.deepEqual(below.values.rows.map((row) => row.marginV), ['0.4', '0.15', '-0.45'])
  assert.deepEqual(below.values.rows.map((row) => row.belowMinimum), [false, false, true])
  assert.deepEqual(below.values.failingDeviceIds, [d3])
  assert.deepEqual(below.values.lowestMarginDeviceIds, [d3])
  assert.equal(below.values.lowestMarginV, '-0.45')

  const exact = radialNacDeviceDrop({ ...deviceDrop().inputs, minimumV: '22.55' })
  assert.equal(exact.values.rows[2].marginV, '0')
  assert.equal(exact.values.rows[2].belowMinimum, false)
  assert.deepEqual(exact.values.failingDeviceIds, [])
  const tiny = radialNacDeviceDrop({ ...deviceDrop().inputs, minimumV: '22.5500000000000001' })
  assert.equal(tiny.values.rows[2].marginV, '-0.0000000000000001')
  assert.equal(tiny.values.rows[2].belowMinimum, true)
  assert.deepEqual(tiny.values.failingDeviceIds, [d3])
})

test('known zero loads support multiple failures and exact lowest-margin ties', () => {
  const input = {
    ...deviceDrop().inputs, minimumV: '25', assignedDeviceIds: [d1, d2],
    entries: deviceDrop().inputs.entries.slice(0, 2).map((entry) => ({ ...entry, loadmA: '0' })),
  }
  const result = radialNacDeviceDrop(input)
  assert.deepEqual(result.values.rows.map((row) => [row.segmentLoadmA, row.deviceV, row.marginV]), [
    ['0', '24', '-1'], ['0', '24', '-1'],
  ])
  assert.deepEqual(result.values.failingDeviceIds, [d1, d2])
  assert.deepEqual(result.values.lowestMarginDeviceIds, [d1, d2])
  assert.equal(result.values.lowestMarginV, '-1')
})

test('missing load, length, conductor, source and minimum retain only independent values', () => {
  const missingLoad = radialNacDeviceDrop({
    ...deviceDrop().inputs,
    entries: deviceDrop().inputs.entries.map((entry, index) => index === 0 ? { ...entry, loadmA: null } : entry),
  })
  assert.equal(missingLoad.values.rows[0].segmentLoadmA, null)
  assert.equal(missingLoad.values.rows[1].segmentLoadmA, '500')
  assert.equal(missingLoad.values.rows[1].segmentDropV, '0.25')
  assert.equal(missingLoad.values.rows[1].deviceV, null)
  assert.equal(missingLoad.values.rows[2].segmentDropV, '0.6')
  assert.deepEqual(missingLoad.values.lowestMarginDeviceIds, [])
  finding(missingLoad, 'missing-input', 'entries.0.loadmA')

  const missingLength = radialNacDeviceDrop({
    ...deviceDrop().inputs,
    entries: deviceDrop().inputs.entries.map((entry, index) => index === 1 ? { ...entry, lengthFt: null } : entry),
  })
  assert.equal(missingLength.values.rows[0].deviceV, '23.4')
  assert.equal(missingLength.values.rows[1].segmentLoadmA, '500')
  assert.equal(missingLength.values.rows[1].segmentDropV, null)
  assert.equal(missingLength.values.rows[2].segmentDropV, '0.6')
  assert.equal(missingLength.values.rows[2].deviceV, null)
  finding(missingLength, 'missing-input', 'entries.1.lengthFt')

  const conductor = radialNacDeviceDrop({ ...deviceDrop().inputs, ohmsPer1000Ft: null })
  assert.deepEqual(conductor.values.rows.map((row) => row.segmentLoadmA), ['600', '500', '300'])
  assert.ok(conductor.values.rows.every((row) => row.segmentDropV === null && row.deviceV === null))
  finding(conductor, 'missing-input', 'ohmsPer1000Ft')

  const source = radialNacDeviceDrop({ ...deviceDrop().inputs, sourceV: null })
  assert.deepEqual(source.values.rows.map((row) => row.segmentDropV), ['0.6', '0.25', '0.6'])
  assert.ok(source.values.rows.every((row) => row.deviceV === null && row.marginV === null))
  finding(source, 'missing-input', 'sourceV')

  for (const input of [
    { ...deviceDrop().inputs, minimumV: null },
    { ...deviceDrop().inputs, minimumSource: null },
    { ...deviceDrop().inputs, minimumSource: '   ' },
  ]) {
    const result = radialNacDeviceDrop(input)
    assert.deepEqual(result.values.rows.map((row) => row.deviceV), ['23.4', '23.15', '22.55'])
    assert.ok(result.values.rows.every((row) => row.marginV === null && row.belowMinimum === null))
    assert.deepEqual(result.values.lowestMarginDeviceIds, [])
    assert.deepEqual(result.values.failingDeviceIds, [])
    assert.equal(result.values.lowestMarginV, null)
  }
})

test('invalid identities and non-permutations never manufacture a resolved path', () => {
  const original = deviceDrop().inputs
  const unknown = '10000000-0000-4000-8000-000000000009'
  const cases = [
    original.entries.map((entry, index) => index === 1 ? { ...entry, deviceId: d1 } : entry),
    original.entries.slice(0, 2),
    original.entries.map((entry, index) => index === 1 ? { ...entry, deviceId: unknown } : entry),
    original.entries.map((entry, index) => index === 1 ? { ...entry, segmentId: original.entries[0].segmentId } : entry),
    original.entries.map((entry, index) => index === 1 ? { ...entry, segmentId: 'row-1' } : entry),
  ]
  for (const entries of cases) {
    const result = radialNacDeviceDrop({ ...original, entries })
    assert.ok(result.values.rows.every((row) => row.segmentLoadmA === null && row.deviceV === null && row.marginV === null))
    assert.deepEqual(result.values.lowestMarginDeviceIds, [])
    assert.deepEqual(result.values.failingDeviceIds, [])
    assert.ok(result.findings.some((item) => item.code === 'invalid-input'))
  }
})

test('unsupported topology keeps explicit identities but no calculated electrical values', () => {
  const result = radialNacDeviceDrop({ ...deviceDrop().inputs, topology: 'branched-or-other' })
  assert.equal(result.values.rows.length, 3)
  assert.deepEqual(result.values.rows.map((row) => row.segmentLengthFt), ['100', '50', '200'])
  assert.ok(result.values.rows.every((row) => row.segmentLoadmA === null && row.segmentDropV === null && row.deviceV === null && row.marginV === null && row.belowMinimum === null))
  assert.deepEqual(result.values.lowestMarginDeviceIds, [])
  assert.deepEqual(result.values.failingDeviceIds, [])
  finding(result, 'unsupported-condition', 'topology')
})

test('invalid decimal inputs never become zero, NaN or infinity', () => {
  for (const [path, value] of [['sourceV', '-1'], ['ohmsPer1000Ft', '0'], ['minimumV', '2.']]) {
    const result = radialNacDeviceDrop({ ...deviceDrop().inputs, [path]: value })
    assert.equal(result.values.lowestMarginV, null)
    finding(result, 'invalid-input', path)
    assert.ok(JSON.stringify(result.values).includes('NaN') === false)
    assert.ok(JSON.stringify(result.values).includes('Infinity') === false)
  }
})
