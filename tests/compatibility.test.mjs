import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assertionGate,
  catalogPackageSchema,
  compatibilityAssertionSchema,
  equipmentModelSchema,
  evaluateCompatibility,
  modelGate,
} from '../shared/catalog.ts'
import {
  syntheticAppliancePackage,
  syntheticFact,
  syntheticModel,
  syntheticPackage,
} from './fixtures/catalog.mjs'

const settings = {
  waveform: 'filtered-dc',
  candela: '15',
  tone: 'continuous',
  mode: 'audible-visual',
  sync: 'off',
  voltage: '24',
}
const pair = {
  id: 'synthetic-pair',
  revision: 1,
  circuitType: 'NAC',
  settings,
  prohibition: false,
  participants: [
    { role: 'panel', manufacturer: 'Synthetic', model: 'Panel A', modelRevision: 3 },
    { role: 'appliance', manufacturer: 'Synthetic', model: 'Appliance B', modelRevision: 7 },
  ],
  requiredModules: [],
  endOfLineConditions: [],
  countLimit: 4,
  currentLimit: { value: '1000', unit: 'mA' },
  factIds: ['synthetic-compatibility-fact'],
  verification: 'source-checked',
  conflicts: [],
}
const query = {
  circuitType: 'NAC',
  settings,
  participants: pair.participants,
  modules: [],
  endOfLineConditions: [],
  count: 1,
  current: { value: '500', unit: 'mA' },
}
const attestation = (subjectId, revision, scope) => ({
  subjectId,
  revision,
  scope,
  reviewer: 'Synthetic qualified reviewer',
  at: '2026-12-13T00:00:00.000Z',
})

test('only exact source-checked models and conditions can be compatible', () => {
  for (const field of Object.keys(settings)) {
    const partial = { ...settings }
    delete partial[field]
    assert.equal(evaluateCompatibility([pair], { ...query, settings: partial }).state, 'unknown')
  }
  const second = { ...pair, id: 'second', settings: { ...settings, tone: 'alternate', candela: '30' } }
  const mixed = { ...query, settings: { ...settings, candela: '30' } }
  assert.equal(evaluateCompatibility([pair, second], mixed).state, 'unknown')
  assert.equal(evaluateCompatibility([pair], { ...query, settings: {} }).state, 'unknown')
  assert.equal(evaluateCompatibility([pair, { ...pair, id: 'deny', prohibition: true }], query).state, 'conflicting')
  assert.equal(evaluateCompatibility([pair], query).state, 'compatible')
  assert.equal(evaluateCompatibility([pair], { ...query, settings: { ...settings, waveform: 'fwr' } }).state, 'unknown')
  assert.equal(evaluateCompatibility([pair], { ...query, count: 5 }).state, 'prohibited')
  assert.equal(evaluateCompatibility([pair], { ...query, count: null }).state, 'unknown')
  assert.equal(evaluateCompatibility([pair], { ...query, current: null }).state, 'unknown')
  assert.equal(evaluateCompatibility([{ ...pair, requiredModules: ['module-A'] }], query).state, 'unknown')
  assert.equal(evaluateCompatibility([pair], { ...query, participants: [{ ...pair.participants[0], model: 'Panel A+' }, pair.participants[1]] }).state, 'unknown')
  assert.equal(evaluateCompatibility([pair], { ...query, participants: [{ ...pair.participants[0], modelRevision: 4 }, pair.participants[1]] }).state, 'unknown')
  assert.equal(evaluateCompatibility([{ ...pair, verification: 'unverified' }], query).state, 'unknown')
  assert.equal(evaluateCompatibility([pair, { ...pair, id: 'conflict', verification: 'conflicting' }], query).state, 'conflicting')
  assert.equal(evaluateCompatibility([{ ...pair, prohibition: true }], query).state, 'prohibited')
})

test('limits use exact units, safe integer counts, and explicit zero', () => {
  assert.equal(evaluateCompatibility([pair], { ...query, count: 4, current: { value: '1000', unit: 'mA' } }).state, 'compatible')
  assert.equal(evaluateCompatibility([pair], { ...query, count: 0, current: { value: '0', unit: 'mA' } }).state, 'compatible')
  assert.equal(evaluateCompatibility([pair], { ...query, current: { value: '1000.0000000000000001', unit: 'mA' } }).state, 'prohibited')
  assert.equal(evaluateCompatibility([pair], { ...query, current: { value: '1', unit: 'A' } }).state, 'unknown')
  assert.equal(evaluateCompatibility([{ ...pair, currentLimit: null }], { ...query, current: null }).state, 'compatible')
  assert.equal(evaluateCompatibility([{ ...pair, countLimit: null }], { ...query, count: null }).state, 'compatible')
  assert.equal(evaluateCompatibility([pair, { ...pair, id: 'different-limit', countLimit: 5 }], query).state, 'conflicting')
})

test('malformed queries and duplicate participant roles remain unknown', () => {
  assert.equal(evaluateCompatibility([pair], { ...query, modules: null }).state, 'unknown')
  assert.equal(evaluateCompatibility([pair], { ...query, endOfLineConditions: null }).state, 'unknown')
  assert.equal(evaluateCompatibility([pair], { ...query, settings: { ...settings, extra: 'unknown' } }).state, 'unknown')
  assert.equal(evaluateCompatibility([pair], { ...query, count: 1.5 }).state, 'unknown')
  const duplicates = [pair.participants[0], { ...pair.participants[0], model: 'Another panel' }]
  assert.equal(evaluateCompatibility([pair], { ...query, participants: duplicates }).state, 'unknown')
  assert.throws(() => compatibilityAssertionSchema.parse({ ...pair, participants: duplicates }))
})

test('participant and module ordering does not change exact scope', () => {
  const ordered = {
    ...pair,
    requiredModules: ['module-B', 'module-A'],
    endOfLineConditions: ['eol-2', 'eol-1'],
  }
  const result = evaluateCompatibility([ordered], {
    ...query,
    participants: [pair.participants[1], pair.participants[0]],
    modules: ['module-A', 'module-B'],
    endOfLineConditions: ['eol-1', 'eol-2'],
  })
  assert.equal(result.state, 'compatible')
  assert.deepEqual(result.assertionIds, ['synthetic-pair'])
})

test('model and pairing gates require exact evidence and review scope', () => {
  assert.equal(assertionGate({ ...pair, verification: 'unverified' }), 0)
  assert.equal(assertionGate(pair), 3)
  assert.equal(assertionGate(pair, attestation(pair.id, 2, 'compatibility')), 3)
  assert.equal(assertionGate(pair, attestation(pair.id, 1, 'model')), 3)
  assert.equal(assertionGate(pair, attestation(pair.id, 1, 'compatibility')), 4)
  assert.equal(modelGate({ family: 'Synthetic Family' }, ['current']), 0)

  const model = syntheticModel()
  assert.equal(equipmentModelSchema.parse(model).id, 'synthetic-panel')
  assert.equal(modelGate(model, ['synthetic-current']), 2)
  assert.equal(modelGate(model, []), 0)
  assert.equal(modelGate(model, ['missing']), 0)
  assert.equal(modelGate(model, ['synthetic-current'], attestation(model.id, 2, 'model')), 2)
  assert.equal(modelGate(model, ['synthetic-current'], attestation(model.id, 1, 'model')), 4)
  assert.equal(modelGate(syntheticModel({ manualRevisions: [] }), ['synthetic-current']), 0)
  assert.equal(modelGate(syntheticModel({ verification: 'unverified' }), ['synthetic-current']), 0)
  assert.equal(modelGate(syntheticModel({ facts: [syntheticFact({ verification: 'unverified', verifier: null, verifiedAt: null })] }), ['synthetic-current']), 1)
})

test('strict package envelopes resolve complete synthetic model evidence', () => {
  assert.equal(catalogPackageSchema.parse(syntheticPackage).models.length, 1)
  assert.equal(catalogPackageSchema.parse(syntheticAppliancePackage).models[0].facts[0].value, '500')
  assert.throws(() => compatibilityAssertionSchema.parse({ ...pair, factIds: [] }))
  assert.throws(() => compatibilityAssertionSchema.parse({ ...pair, unexpected: true }))
  assert.throws(() => equipmentModelSchema.parse(syntheticModel({ facts: [syntheticFact({ subjectId: 'another-model' })] })))
})
