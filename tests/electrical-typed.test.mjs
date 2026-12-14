import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  batteryCapacity,
  continuousCapacity,
  discreteCapacity,
  radialNacDrop,
} from '../shared/electrical.ts'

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
