import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  REFERENCE_SYMBOL_REGISTRY,
  resolveSheetSymbol,
  verifySymbolRegistry,
} from '../shared/sheetSymbols.ts'
import { expectedReferenceSymbolSelections } from './fixtures/plan-generation.mjs'

function canonical(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value)
  if (typeof value === 'number') {
    assert.ok(Number.isSafeInteger(value))
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  assert.equal(Object.getPrototypeOf(value), Object.prototype)
  return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}'
}

function independentDigest(record) {
  const content = { ...record }
  delete content.digest
  return createHash('sha256').update(canonical(content), 'utf8').digest('hex')
}

function select(overrides = {}) {
  return resolveSheetSymbol({
    registry: REFERENCE_SYMBOL_REGISTRY,
    semantic: 'wall-horn-strobe',
    mounting: 'wall',
    manufacturer: 'Potter',
    model: 'PE-HSW',
    ...overrides,
  })
}

test('reviewed registry covers every generated family with exact model identities', async () => {
  assert.equal(REFERENCE_SYMBOL_REGISTRY.id, 'reference-fa-vector-symbols')
  assert.equal(REFERENCE_SYMBOL_REGISTRY.revision, 1)
  assert.deepEqual(await verifySymbolRegistry(REFERENCE_SYMBOL_REGISTRY), [])
  assert.equal(REFERENCE_SYMBOL_REGISTRY.symbols.length, expectedReferenceSymbolSelections.length + 1)
  for (const expected of expectedReferenceSymbolSelections) {
    const symbol = select(expected)
    assert.equal('finding' in symbol, false, JSON.stringify(expected))
    assert.equal(symbol.id, expected.id)
    assert.equal(symbol.semantic, expected.semantic)
    assert.equal(symbol.mounting, expected.mounting)
    assert.ok(symbol.exactModels.some(model => model.manufacturer === expected.manufacturer && model.model === expected.model))
    assert.ok(symbol.commands.length > 2)
    assert.ok(symbol.provenance.pages.length > 0)
    assert.ok(symbol.provenance.regions.length > 0)
    assert.ok(['vector-extracted', 'manually-reconstructed'].includes(symbol.provenance.method))
    assert.ok(symbol.connections.length > 0)
  }
  const eol = REFERENCE_SYMBOL_REGISTRY.symbols.find(symbol => symbol.semantic === 'end-of-line')
  assert.ok(eol)
  assert.equal(eol.mounting, 'not-applicable')
  assert.equal(eol.eol, true)
  assert.equal(eol.provenance.method, 'manually-reconstructed')
  assert.deepEqual(eol.exactModels, [])
  assert.deepEqual(eol.provenance.pages, ['PDF page 5', 'PDF page 18'])
  assert.ok(REFERENCE_SYMBOL_REGISTRY.symbols.every(symbol => symbol.eol === (symbol.semantic === 'end-of-line')))
  assert.ok(REFERENCE_SYMBOL_REGISTRY.symbols.some(symbol => symbol.provenance.method === 'vector-extracted'))
  assert.ok(REFERENCE_SYMBOL_REGISTRY.symbols.some(symbol => symbol.provenance.method === 'manually-reconstructed'))
})

test('exact symbol selection never falls back to a generic glyph', () => {
  const symbol = select()
  assert.notEqual('finding' in symbol, true)
  assert.equal(symbol.mounting, 'wall')
  assert.ok(symbol.commands.length > 2)
  assert.ok(symbol.connections.some(connection => connection.circuit === 'NAC'))
  for (const input of [
    { manufacturer: 'Unknown', model: 'not-listed' },
    { semantic: 'wall-strobe' },
    { mounting: 'ceiling' },
    { manufacturer: 'potter' },
    { model: 'PE-HSW ' },
    { model: 'PE-STW' },
  ]) assert.deepEqual(select(input), { finding: 'symbol-exact-match-unavailable' })
  const ceiling = select({ semantic: 'ceiling-horn-strobe', mounting: 'ceiling' })
  assert.equal('finding' in ceiling, false)
  assert.notEqual(ceiling.id, symbol.id)
  const lowFrequency = select({ semantic: 'low-frequency-sounder', model: 'PE-LFHNW' })
  assert.equal('finding' in lowFrequency, false)
  assert.notDeepEqual(lowFrequency.commands, symbol.commands)
})

test('every symbol and registry digest is independently recomputed', async () => {
  for (const symbol of REFERENCE_SYMBOL_REGISTRY.symbols) {
    assert.match(symbol.digest, /^[a-f0-9]{64}$/)
    assert.equal(symbol.digest, independentDigest(symbol), symbol.id)
  }
  assert.equal(REFERENCE_SYMBOL_REGISTRY.digest, independentDigest(REFERENCE_SYMBOL_REGISTRY))
  const changed = structuredClone(REFERENCE_SYMBOL_REGISTRY)
  changed.symbols[0].commands[1].to.x = '999'
  const findings = await verifySymbolRegistry(changed)
  assert.ok(findings.includes('symbol-digest-mismatch'))
  assert.ok(findings.includes('symbol-registry-digest-mismatch'))
})

test('reviewed local geometry, anchors, orientation, labels and connections remain pinned', () => {
  const smoke = select({ semantic: 'smoke-detector', mounting: 'ceiling', model: 'PAD300-PD' })
  assert.deepEqual(smoke.commands, [
    { op: 'move', to: { x: '-5.37', y: '9.36' } },
    { op: 'line', to: { x: '5.43', y: '9.36' } },
    { op: 'line', to: { x: '10.77', y: '0' } },
    { op: 'line', to: { x: '5.43', y: '-9.36' } },
    { op: 'line', to: { x: '-5.37', y: '-9.36' } },
    { op: 'line', to: { x: '-10.77', y: '0' } },
    { op: 'line', to: { x: '-5.37', y: '9.36' } },
  ])
  assert.deepEqual(smoke.anchor, { x: '0', y: '0' })
  assert.deepEqual(smoke.bounds, { min: { x: '-10.77', y: '-9.36' }, max: { x: '10.77', y: '9.36' } })
  assert.equal(smoke.rotation, 'upright')
  assert.deepEqual(smoke.labels, [{ text: 'S', at: { x: '-4.29', y: '4.56' }, sizePt: '13.05864' }])
  assert.deepEqual(smoke.connections, [{ id: 'slc', at: { x: '-10.77', y: '0' }, circuit: 'SLC' }])
  assert.equal(smoke.provenance.method, 'vector-extracted')
  for (const symbol of REFERENCE_SYMBOL_REGISTRY.symbols) {
    const serialized = JSON.stringify(symbol)
    assert.doesNotMatch(serialized, /NATHANIEL|NICET|CERTIFICATION|First Response|E104|L[123]-\d|RPS\d-C\d/i)
    assert.doesNotMatch(serialized, /50af13646875fb3bdbc51ff7b064c3dee5fbedd9f76dbd8e03f204f9515d8aaa/)
    assert.ok(symbol.labelClearancePt.length > 0)
    assert.ok(symbol.strokes.length > 0)
  }
})

test('circuit styles and EOL treatment preserve reviewed circuit distinctions', () => {
  assert.deepEqual(REFERENCE_SYMBOL_REGISTRY.circuitStyles, {
    NAC: { colorRgb: ['1', '0', '0'], widthPt: '1.5', dashPt: [], label: 'NAC' },
    SLC: { colorRgb: ['0', '0', '1'], widthPt: '1.25', dashPt: ['6', '3'], label: 'SLC' },
    'P-Link': { colorRgb: ['0', '0.5', '0'], widthPt: '1.25', dashPt: ['12', '3', '2', '3'], label: 'P-Link' },
    other: { colorRgb: ['0', '0', '0'], widthPt: '1', dashPt: ['2', '2'], label: 'Other' },
  })
  assert.notDeepEqual(REFERENCE_SYMBOL_REGISTRY.circuitStyles.NAC, REFERENCE_SYMBOL_REGISTRY.circuitStyles.SLC)
  assert.notDeepEqual(REFERENCE_SYMBOL_REGISTRY.circuitStyles.SLC, REFERENCE_SYMBOL_REGISTRY.circuitStyles['P-Link'])
  const panel = select({ semantic: 'fire-alarm-control-panel', model: 'AFC-1000' })
  assert.deepEqual(new Set(panel.connections.map(connection => connection.circuit)), new Set(['NAC', 'SLC', 'P-Link']))
})

test('duplicate IDs and exact model mappings are rejected before scene use', async () => {
  const duplicateId = structuredClone(REFERENCE_SYMBOL_REGISTRY)
  duplicateId.symbols[1].id = duplicateId.symbols[0].id
  assert.ok((await verifySymbolRegistry(duplicateId)).includes('symbol-duplicate-id'))
  const duplicateModel = structuredClone(REFERENCE_SYMBOL_REGISTRY)
  const original = duplicateModel.symbols[0]
  const substitute = structuredClone(original)
  substitute.id = 'duplicate-exact-model'
  substitute.digest = independentDigest(substitute)
  duplicateModel.symbols.push(substitute)
  assert.ok((await verifySymbolRegistry(duplicateModel)).includes('symbol-duplicate-model'))
  assert.deepEqual(resolveSheetSymbol({ registry: duplicateModel, semantic: original.semantic, mounting: original.mounting, manufacturer: 'Potter', model: 'PE-HSW' }), { finding: 'symbol-exact-match-unavailable' })
  const duplicateConnection = structuredClone(REFERENCE_SYMBOL_REGISTRY)
  const panel = duplicateConnection.symbols.find(symbol => symbol.semantic === 'fire-alarm-control-panel')
  panel.connections[1].id = panel.connections[0].id
  assert.ok((await verifySymbolRegistry(duplicateConnection)).includes('symbol-duplicate-connection-id'))
})

test('malformed geometry, invalid bounds and generic substitution cannot verify', async () => {
  const malformed = structuredClone(REFERENCE_SYMBOL_REGISTRY)
  malformed.symbols[0].commands = [{ op: 'line', to: { x: '1', y: '1' } }]
  assert.ok((await verifySymbolRegistry(malformed)).includes('symbol-geometry-invalid'))
  const wrongBounds = structuredClone(REFERENCE_SYMBOL_REGISTRY)
  wrongBounds.symbols[0].bounds.max.x = '999'
  assert.ok((await verifySymbolRegistry(wrongBounds)).includes('symbol-geometry-invalid'))
  const generic = structuredClone(REFERENCE_SYMBOL_REGISTRY)
  generic.symbols[0].commands = [
    { op: 'move', to: { x: '1', y: '0' } },
    { op: 'curve', c1: { x: '1', y: '1' }, c2: { x: '-1', y: '1' }, to: { x: '-1', y: '0' } },
    { op: 'curve', c1: { x: '-1', y: '-1' }, c2: { x: '1', y: '-1' }, to: { x: '1', y: '0' } },
  ]
  generic.symbols[0].labels = [{ text: 'X', at: { x: '0', y: '0' }, sizePt: '8' }]
  const findings = await verifySymbolRegistry(generic)
  assert.ok(findings.includes('symbol-digest-mismatch'))
  assert.ok(findings.includes('symbol-registry-digest-mismatch'))
  const extra = { ...structuredClone(REFERENCE_SYMBOL_REGISTRY), fallback: 'generic-circle' }
  assert.ok((await verifySymbolRegistry(extra)).includes('symbol-registry-schema-invalid'))
})

test('the reviewed registry is deeply immutable', () => {
  assert.ok(Object.isFrozen(REFERENCE_SYMBOL_REGISTRY))
  for (const symbol of REFERENCE_SYMBOL_REGISTRY.symbols) {
    assert.ok(Object.isFrozen(symbol))
    assert.ok(Object.isFrozen(symbol.commands))
    assert.ok(Object.isFrozen(symbol.commands[0]))
    assert.ok(Object.isFrozen(symbol.provenance))
    assert.ok(Object.isFrozen(symbol.exactModels))
    assert.ok(Object.isFrozen(symbol.connections))
  }
  assert.throws(() => { REFERENCE_SYMBOL_REGISTRY.symbols[0].semantic = 'substitute' }, TypeError)
  assert.throws(() => { REFERENCE_SYMBOL_REGISTRY.circuitStyles.NAC.widthPt = '99' }, TypeError)
})
