import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import Decimal from 'decimal.js'
import { projectSchema } from '../shared/design.ts'
import {
  syntheticPlanSourceAlpha,
  syntheticPlanSourceBeta,
  syntheticProjectAlpha,
  syntheticProjectBeta,
} from './fixtures/plan-generation.mjs'

const decimalPrecisionBeforeImport = Decimal.precision
const decimalToExpNegBeforeImport = Decimal.toExpNeg
const decimalToExpPosBeforeImport = Decimal.toExpPos
const {
  algorithmPinSchema,
  decimalTextSchema,
  deterministicUuid,
  generationSeedDigest,
  generationSeedSchema,
  normalizeDecimalText,
  planSourceIdentitySchema,
  sourcePointSchema,
  stableStructuralStringify,
  structuralDigest,
} = await import('../shared/planGeneration.ts')

const fortySignificantDigits = '1234567890123456789012345678901234567890'
const fortyOneSignificantDigits = fortySignificantDigits + '1'

function expectedStructuralDigest(value) {
  return createHash('sha256')
    .update('studio-structural@1\0' + stableStructuralStringify(value), 'utf8')
    .digest('hex')
}

function expectedUuid(namespace, key) {
  const bytes = createHash('sha256').update(namespace + '\0' + key, 'utf8').digest()
  const expected = [...bytes.subarray(0, 16)]
  expected[6] = (expected[6] & 0x0f) | 0x50
  expected[8] = (expected[8] & 0x3f) | 0x80
  const hex = Buffer.from(expected).toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function validSeed() {
  return {
    algorithm: 'studio-plan-generation@1',
    baseRevision: 7,
    floorId: '30000000-0000-4000-8000-000000000001',
    sourceSha256: 'a'.repeat(64),
    extractionDigest: 'b'.repeat(64),
    scaleDigest: 'c'.repeat(64),
    roomReviewDigest: 'd'.repeat(64),
    equipmentDigest: 'e'.repeat(64),
    templateDigest: 'f'.repeat(64),
    symbolRegistryDigest: '0'.repeat(64),
  }
}

test('fixed-decimal normalization is exact and capped at 40 significant digits', () => {
  const equivalents = [
    [0, '0'],
    [-0, '0'],
    ['-0.000', '0'],
    ['001.2300', '1.23'],
    ['1e3', '1000'],
    ['0.0000123000', '0.0000123'],
    [new Decimal('12.3400'), '12.34'],
    [1.25, '1.25'],
    ['1000', '1000'],
  ]
  for (const [input, expected] of equivalents) assert.equal(normalizeDecimalText(input), expected)
  assert.equal(normalizeDecimalText(fortySignificantDigits), fortySignificantDigits)
  assert.equal(normalizeDecimalText('0.' + '0'.repeat(39) + '1'), '0.' + '0'.repeat(39) + '1')
  assert.throws(() => normalizeDecimalText(fortyOneSignificantDigits), /40/)
  assert.throws(() => normalizeDecimalText('0.' + '1'.repeat(41)), /40/)
  for (const invalid of ['', 'not-a-number', 'NaN', 'Infinity', '-Infinity', NaN, Infinity, -Infinity, null]) {
    assert.throws(() => normalizeDecimalText(invalid), undefined, String(invalid))
  }

  for (const valid of ['0', '1', '-1', '0.125', '-0.125', fortySignificantDigits]) {
    assert.equal(decimalTextSchema.safeParse(valid).success, true, valid)
  }
  for (const invalid of [
    '-0', '-0.0', '0.0', '1.2300', '1e3', ' 1', '1 ', 'NaN', 'Infinity', '-Infinity',
    '01.2', '.5', '+1', '1.', '', '0x10', fortyOneSignificantDigits, 1, null,
  ]) {
    assert.equal(decimalTextSchema.safeParse(invalid).success, false, String(invalid))
  }
})

test('source points, source identities and algorithm pins are strict fixed-decimal records', () => {
  assert.deepEqual(sourcePointSchema.parse({ x: '0.125', y: '-20' }), { x: '0.125', y: '-20' })
  assert.equal(sourcePointSchema.safeParse({ x: '1.0', y: '2' }).success, false)
  assert.equal(sourcePointSchema.safeParse({ x: '1', y: '2', extra: true }).success, false)
  assert.equal(planSourceIdentitySchema.safeParse(syntheticPlanSourceAlpha).success, true)
  assert.equal(planSourceIdentitySchema.safeParse(syntheticPlanSourceBeta).success, true)

  for (const sha256 of ['ABC', 'A'.repeat(64), 'a'.repeat(63), 'g'.repeat(64), null]) {
    assert.equal(planSourceIdentitySchema.safeParse({ ...syntheticPlanSourceAlpha, sha256 }).success, false)
  }
  for (const page of [0, -1, 1.5, 101, '1']) {
    assert.equal(planSourceIdentitySchema.safeParse({ ...syntheticPlanSourceAlpha, page }).success, false)
  }
  for (const transform of [
    ['1', '0', '0', '-1', '0'],
    ['1', '0', '0', '-1', '0', '540', '0'],
    ['1e0', '0', '0', '-1', '0', '540'],
    ['1', '0', '0', '-1', '0', 'NaN'],
    [1, 0, 0, -1, 0, 540],
  ]) {
    assert.equal(planSourceIdentitySchema.safeParse({ ...syntheticPlanSourceAlpha, transform }).success, false)
  }
  for (const dimension of ['0', '-1', '1.0', 'Infinity']) {
    assert.equal(planSourceIdentitySchema.safeParse({ ...syntheticPlanSourceAlpha, widthPt: dimension }).success, false)
    assert.equal(planSourceIdentitySchema.safeParse({ ...syntheticPlanSourceAlpha, heightPt: dimension }).success, false)
  }
  assert.equal(planSourceIdentitySchema.safeParse({ ...syntheticPlanSourceAlpha, extra: true }).success, false)

  assert.deepEqual(algorithmPinSchema.parse({ name: 'synthetic-algorithm', version: 1 }), {
    name: 'synthetic-algorithm', version: 1,
  })
  for (const algorithm of [
    { name: '', version: 1 }, { name: ' synthetic-algorithm ', version: 1 },
    { name: 'synthetic-algorithm', version: 0 }, { name: 'synthetic-algorithm', version: 1.5 },
    { name: 'synthetic-algorithm', version: 1, extra: true },
  ]) assert.equal(algorithmPinSchema.safeParse(algorithm).success, false)
})

test('structural serialization is key-order independent and array-order sensitive', async () => {
  const left = { b: [2, 1.25], a: 'x' }
  const reordered = { a: 'x', b: [2, 1.25] }
  assert.equal(stableStructuralStringify(left), '{"a":"x","b":[2,1.25]}')
  assert.equal(stableStructuralStringify(left), stableStructuralStringify(reordered))
  assert.equal(await structuralDigest(left), await structuralDigest(reordered))
  assert.equal(await structuralDigest(left), expectedStructuralDigest(left))
  assert.notEqual(stableStructuralStringify({ a: [1, 2] }), stableStructuralStringify({ a: [2, 1] }))
  assert.notEqual(await structuralDigest({ a: [1, 2] }), await structuralDigest({ a: [2, 1] }))
  assert.notEqual(await structuralDigest(left), await structuralDigest({ a: 'x', b: [2, 1.5] }))
  assert.equal(stableStructuralStringify({ text: '"\\\n\t\u0000😀' }), JSON.stringify({ text: '"\\\n\t\u0000😀' }))
  assert.equal(await structuralDigest(syntheticProjectAlpha), await structuralDigest(structuredClone(syntheticProjectAlpha)))
  assert.notEqual(await structuralDigest(syntheticProjectAlpha), await structuralDigest(syntheticProjectBeta))
})

test('structural serialization rejects ambiguous and invalid JavaScript values', async () => {
  const cyclic = { value: 1 }
  cyclic.self = cyclic
  const invalid = [
    undefined, () => {}, 1n, Symbol('value'), NaN, Infinity, -Infinity, -0,
    [undefined], [,], { value: undefined }, { value: 1n }, { value: NaN },
    new Date(0), cyclic,
  ]
  for (const value of invalid) {
    assert.throws(() => stableStructuralStringify(value), undefined, String(value))
    await assert.rejects(structuralDigest(value))
  }
  const symbolKey = { value: 1 }
  symbolKey[Symbol('ignored')] = 2
  assert.throws(() => stableStructuralStringify(symbolKey))
})

test('independent synthetic projects have unique IDs, translated geometry and different labels', async () => {
  assert.equal(projectSchema.safeParse(syntheticProjectAlpha).success, true)
  assert.equal(projectSchema.safeParse(syntheticProjectBeta).success, true)
  assert.notDeepEqual(syntheticPlanSourceAlpha, syntheticPlanSourceBeta)
  assert.notEqual(syntheticPlanSourceAlpha.sha256, syntheticPlanSourceBeta.sha256)
  assert.notEqual(syntheticPlanSourceAlpha.sourceId, syntheticPlanSourceBeta.sourceId)
  const alphaFloor = syntheticProjectAlpha.floors[0]
  const betaFloor = syntheticProjectBeta.floors[0]
  assert.deepEqual(betaFloor.devices.map((device) => device.at), [
    { x: alphaFloor.devices[0].at.x + 100, y: alphaFloor.devices[0].at.y + 60 },
    { x: alphaFloor.devices[1].at.x + 100, y: alphaFloor.devices[1].at.y + 60 },
  ])
  assert.notDeepEqual(alphaFloor.devices.map((device) => device.label), betaFloor.devices.map((device) => device.label))
  for (const project of [syntheticProjectAlpha, syntheticProjectBeta]) {
    const ids = project.floors.flatMap((floor) => [
      floor.id, ...floor.devices.map((device) => device.id), ...floor.routes.map((route) => route.id),
    ])
    assert.equal(new Set(ids).size, ids.length)
  }
  const duplicated = structuredClone(syntheticProjectAlpha)
  duplicated.floors[0].devices[1].id = duplicated.floors[0].devices[0].id
  assert.equal(projectSchema.safeParse(duplicated).success, false)
  assert.notEqual(await structuralDigest(duplicated), await structuralDigest(syntheticProjectAlpha))
})

test('deterministic UUID follows independently constructed RFC 4122 version-5 digests', () => {
  for (const [namespace, key] of [
    ['studio.plan-generation@1', 'room:alpha'],
    ['studio.plan-generation@1', 'device:β😀'],
    ['another-namespace', 'room:alpha'],
    ['', ''],
  ]) {
    const uuid = deterministicUuid(namespace, key)
    assert.equal(uuid, expectedUuid(namespace, key))
    assert.equal(deterministicUuid(namespace, key), uuid)
    assert.match(uuid, /^[a-f0-9]{8}-[a-f0-9]{4}-5[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/)
  }
  assert.notEqual(
    deterministicUuid('studio.plan-generation@1', 'room:alpha'),
    deterministicUuid('studio.plan-generation@1', 'room:beta'),
  )
})

test('generation seed digest uses canonical content and every strict seed field matters', async () => {
  const seed = validSeed()
  assert.equal(generationSeedSchema.safeParse(seed).success, true)
  const independentlyCanonical = JSON.stringify(Object.fromEntries(Object.entries(seed).sort(([a], [b]) => a.localeCompare(b))))
  const expected = createHash('sha256').update(independentlyCanonical, 'utf8').digest('hex')
  assert.equal(await generationSeedDigest(seed), expected)
  assert.equal(await generationSeedDigest(structuredClone(seed)), expected)

  await assert.rejects(generationSeedDigest({ ...seed, algorithm: 'studio-plan-generation@2' }))
  const changes = {
    baseRevision: 8,
    floorId: '30000000-0000-4000-8000-000000000002',
    sourceSha256: '1' + seed.sourceSha256.slice(1),
    extractionDigest: '1' + seed.extractionDigest.slice(1),
    scaleDigest: '1' + seed.scaleDigest.slice(1),
    roomReviewDigest: '1' + seed.roomReviewDigest.slice(1),
    equipmentDigest: '1' + seed.equipmentDigest.slice(1),
    templateDigest: '1' + seed.templateDigest.slice(1),
    symbolRegistryDigest: '1' + seed.symbolRegistryDigest.slice(1),
  }
  for (const [field, value] of Object.entries(changes)) {
    assert.notEqual(await generationSeedDigest({ ...seed, [field]: value }), expected, field)
  }

  const invalid = [
    null, [], { ...seed, extra: true }, { ...seed, digest: 'a'.repeat(64) }, { ...seed, algorithm: 'other' },
    { ...seed, baseRevision: 0 }, { ...seed, baseRevision: 1.5 },
    { ...seed, floorId: 'not-a-uuid' }, { ...seed, sourceSha256: 'A'.repeat(64) },
    { ...seed, extractionDigest: 'short' },
  ]
  for (const value of invalid) {
    assert.equal(generationSeedSchema.safeParse(value).success, false)
    await assert.rejects(generationSeedDigest(value))
  }
  const missing = { ...seed }
  delete missing.scaleDigest
  assert.equal(generationSeedSchema.safeParse(missing).success, false)
  await assert.rejects(generationSeedDigest(missing))
})

test('normalization never mutates the electrical engine global Decimal configuration', () => {
  assert.equal(Decimal.precision, decimalPrecisionBeforeImport)
  assert.equal(Decimal.toExpNeg, decimalToExpNegBeforeImport)
  assert.equal(Decimal.toExpPos, decimalToExpPosBeforeImport)
  normalizeDecimalText(fortySignificantDigits)
  assert.throws(() => normalizeDecimalText(fortyOneSignificantDigits))
  assert.equal(Decimal.precision, decimalPrecisionBeforeImport)
  assert.equal(Decimal.toExpNeg, decimalToExpNegBeforeImport)
  assert.equal(Decimal.toExpPos, decimalToExpPosBeforeImport)
})
