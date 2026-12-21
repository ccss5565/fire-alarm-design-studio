import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import {
  sealSyntheticReferenceTarget,
  syntheticReferenceMatch,
  syntheticReferenceSourceSha256,
  syntheticReferenceTarget,
  transformSyntheticPointForMatch,
} from './fixtures/synthetic-reference-index.mjs'
import { compareReferenceTarget } from '../shared/referenceComparison.ts'

function compareText(left, right) {
  return left < right ? -1 : left > right ? 1 : 0
}

function difference(result, field, observationId = null) {
  return result.differences.find((item) =>
    item.field === field && item.observationId === observationId,
  )
}

function independentCanonicalize(value) {
  if (value === null || typeof value === 'string') return JSON.stringify(value)
  if (typeof value === 'number') return JSON.stringify(value)
  if (Array.isArray(value)) return '[' + value.map(independentCanonicalize).join(',') + ']'
  return '{' + Object.keys(value).sort().map((key) =>
    JSON.stringify(key) + ':' + independentCanonicalize(value[key]),
  ).join(',') + '}'
}

test('synthetic target is independently sealed and every observation has a source region', () => {
  const target = syntheticReferenceTarget()
  const { digest, ...content } = target
  const expected = createHash('sha256')
    .update(independentCanonicalize(content), 'utf8')
    .digest('hex')
  assert.equal(digest, expected)
  assert.equal(target.algorithm, 'independent-reference-index@1')
  assert.equal(target.sourceSha256, syntheticReferenceSourceSha256)
  assert.equal(target.page, 1)
  for (const observation of [...target.landmarks, ...target.devices, ...target.routes]) {
    assert.ok(observation.sourceRegion.startsWith('synthetic:'))
  }
  assert.ok(target.text.every((observation) => observation.region.startsWith('synthetic:') || observation.region.length > 0))
  assert.notDeepEqual(
    target.devices.map((device) => device.planAt),
    syntheticReferenceMatch().devices.map((device) => device.planAt),
  )
})

test('comparison retains semantic, location, route and intentional branding differences', async () => {
  const target = syntheticReferenceTarget()
  const generated = syntheticReferenceMatch()
  const identical = await compareReferenceTarget({ target, generated, intentionalTemplateFields: [] })
  assert.equal(identical.differences.length, 0)

  generated.devices[0].model = 'DIFFERENT'
  generated.devices[0].planAt = { x: '11', y: '20' }
  generated.routes[0].vertices[1] = { x: '31', y: '40' }
  generated.sheet.identifier = 'SYNTHETIC-ALT'
  const result = await compareReferenceTarget({
    target, generated, intentionalTemplateFields: ['sheet.identifier'],
  })
  assert.equal(difference(result, 'device.model', 'observation-alpha').classification, 'implementation-mismatch')
  assert.ok(difference(result, 'device.planAt', 'observation-alpha'))
  assert.ok(difference(result, 'route.vertices[1]', 'route-alpha'))
  assert.equal(difference(result, 'sheet.identifier').classification, 'intentional-template')
  assert.equal(result.differences.filter((item) => item.field === 'sheet.identifier').length, 1)
  assert.match(difference(result, 'sheet.identifier').explanation, /intentional/i)
})

test('missing and extra devices and routes remain explicit reference-only or implementation differences', async () => {
  const target = syntheticReferenceTarget()
  const generated = syntheticReferenceMatch()
  generated.devices = generated.devices.filter((device) => device.observationId !== 'observation-alpha')
  generated.devices.push({
    ...structuredClone(generated.devices[0]),
    observationId: 'generated-extra-device',
    idLabel: 'EXTRA-D',
    address: 'EXTRA-A',
    sourceRegion: 'synthetic:device:extra',
  })
  generated.routes = []
  generated.routes.push({
    ...structuredClone(syntheticReferenceMatch().routes[0]),
    observationId: 'generated-extra-route',
    sourceDeviceObservationIds: ['generated-extra-device'],
    sourceRegion: 'synthetic:route:extra',
  })
  const result = await compareReferenceTarget({ target, generated, intentionalTemplateFields: [] })
  assert.equal(difference(result, 'device', 'observation-alpha').classification, 'reference-not-reproducible')
  assert.equal(difference(result, 'device', 'generated-extra-device').classification, 'implementation-mismatch')
  assert.equal(difference(result, 'device', 'generated-extra-device').generatedId, 'generated-extra-device')
  assert.equal(difference(result, 'route', 'route-alpha').classification, 'reference-not-reproducible')
  assert.equal(difference(result, 'route', 'generated-extra-route').classification, 'implementation-mismatch')
})

test('same-model candela, changed, missing and additional settings are all compared by key', async () => {
  const target = syntheticReferenceTarget()
  const generated = syntheticReferenceMatch()
  generated.devices[0].settings.candela = '30'
  generated.devices[0].settings.strobe = 'high'
  delete generated.devices[0].settings.tone
  const result = await compareReferenceTarget({ target, generated, intentionalTemplateFields: [] })
  assert.equal(generated.devices[0].model, target.devices[0].model)
  assert.equal(difference(result, 'device.settings.candela', 'observation-alpha').reference, '15')
  assert.equal(difference(result, 'device.settings.candela', 'observation-alpha').generated, '30')
  assert.ok(difference(result, 'device.settings.strobe', 'observation-alpha'))
  assert.ok(difference(result, 'device.settings.tone', 'observation-alpha'))
  assert.equal(result.differences.filter((item) => item.category === 'settings').length, 3)
  assert.equal(difference(result, 'device.model', 'observation-alpha'), undefined)
})

test('every device identity, equipment, symbol, rotation and provenance field is exhaustive', async () => {
  const target = syntheticReferenceTarget()
  const equivalentRotation = syntheticReferenceMatch()
  equivalentRotation.devices[0].rotationDegrees = '360'
  equivalentRotation.devices[1].rotationDegrees = '-270'
  const equivalent = await compareReferenceTarget({
    target, generated: equivalentRotation, intentionalTemplateFields: [],
  })
  assert.equal(equivalent.differences.length, 0)

  const generated = syntheticReferenceMatch()
  Object.assign(generated.devices[0], {
    semantic: 'notification.other',
    manufacturer: 'Other Invented Manufacturer',
    mounting: 'ceiling',
    idLabel: 'D-999',
    address: 'A999',
    circuitId: 'NAC-9',
    symbolId: 'different-symbol',
    rotationDegrees: '45',
    sourceRegion: 'synthetic:device:different-region',
  })
  Object.assign(generated.devices[1], {
    idLabel: target.devices[0].idLabel,
    address: target.devices[0].address,
  })
  const result = await compareReferenceTarget({ target, generated, intentionalTemplateFields: [] })
  for (const field of [
    'device.semantic', 'device.manufacturer', 'device.mounting', 'device.idLabel',
    'device.address', 'device.circuitId', 'device.symbolId', 'device.rotationDegrees',
    'device.sourceRegion',
  ]) assert.ok(difference(result, field, 'observation-alpha'), field)
  assert.equal(difference(result, 'device.idLabel', 'observation-beta').generated, 'D-001')
  assert.equal(difference(result, 'device.address', 'observation-beta').generated, 'A001')
})

test('route circuit, kind, membership, ordered vertices, EOL, continuations and provenance are compared', async () => {
  const target = syntheticReferenceTarget()
  const generated = syntheticReferenceMatch()
  Object.assign(generated.routes[0], {
    circuitId: 'NAC-OTHER',
    kind: 'other',
    sourceDeviceObservationIds: ['observation-alpha'],
    eolObservationId: null,
    continuationLabels: ['DIFFERENT', 'ADDITIONAL'],
    sourceRegion: 'synthetic:route:different-region',
  })
  generated.routes[0].vertices.reverse()
  const result = await compareReferenceTarget({ target, generated, intentionalTemplateFields: [] })
  for (const field of [
    'route.circuitId', 'route.kind', 'route.sourceDeviceObservationIds',
    'route.vertices[0]', 'route.vertices[1]', 'route.eolObservationId',
    'route.continuationLabels', 'route.sourceRegion',
  ]) assert.ok(difference(result, field, 'route-alpha'), field)

  const shortened = syntheticReferenceMatch()
  shortened.routes[0].vertices.pop()
  const shortenedResult = await compareReferenceTarget({ target, generated: shortened, intentionalTemplateFields: [] })
  assert.ok(difference(shortenedResult, 'route.vertices.length', 'route-alpha'))
  assert.ok(difference(shortenedResult, 'route.vertices[1]', 'route-alpha'))
})

test('sheet geometry, title, keyplan, scale, border, notes, branding and every text object remain enumerable', async () => {
  const target = syntheticReferenceTarget()
  const generated = syntheticReferenceMatch()
  Object.assign(generated.sheet, {
    widthPt: '1001',
    heightPt: '801',
    identifier: 'SYN-ALT',
    title: 'Different invented title',
    keyplan: 'DIFFERENT KEYPLAN',
    graphicScale: '1/4 in = 1 ft',
  })
  generated.text.find((item) => item.id === 'note-general').value = 'DIFFERENT NOTE'
  generated.text.find((item) => item.id === 'company-name').value = 'OTHER COMPANY'
  generated.text.find((item) => item.id === 'logo-label').value = 'OTHER LOGO'
  generated.text = generated.text.filter((item) => item.id !== 'border-revision')
  generated.text.push({ id: 'extra-note', value: 'EXTRA NOTE', region: 'notes' })
  const result = await compareReferenceTarget({
    target,
    generated,
    intentionalTemplateFields: [
      'sheet.identifier', 'text.company-name.value', 'text.logo-label.value',
      'sheet.graphicScale', 'device.model',
    ],
  })
  for (const field of ['sheet.widthPt', 'sheet.heightPt', 'sheet.title', 'sheet.keyplan']) {
    assert.equal(difference(result, field).classification, 'implementation-mismatch', field)
  }
  assert.equal(difference(result, 'sheet.identifier').classification, 'intentional-template')
  assert.equal(difference(result, 'sheet.graphicScale').classification, 'implementation-mismatch')
  assert.equal(difference(result, 'text.company-name.value', 'company-name').classification, 'intentional-template')
  assert.equal(difference(result, 'text.logo-label.value', 'logo-label').classification, 'intentional-template')
  assert.equal(difference(result, 'text.note-general.value', 'note-general').classification, 'implementation-mismatch')
  assert.equal(difference(result, 'text', 'border-revision').classification, 'reference-not-reproducible')
  assert.equal(difference(result, 'text', 'extra-note').classification, 'implementation-mismatch')
})

test('unresolved generated evidence cannot become a supported reference requirement', async () => {
  const target = syntheticReferenceTarget()
  const generated = syntheticReferenceMatch()
  generated.devices[0].model = null
  generated.devices = generated.devices.filter((device) => device.observationId !== 'observation-beta')
  const result = await compareReferenceTarget({ target, generated, intentionalTemplateFields: [] })
  assert.equal(difference(result, 'device.model', 'observation-alpha').classification, 'reference-not-reproducible')
  assert.equal(difference(result, 'device', 'observation-beta').classification, 'reference-not-reproducible')
  assert.equal(JSON.stringify(result).includes('"Pass"'), false)
})

test('source hash and page mismatches are unresolved evidence and stale target seals reject', async () => {
  const target = syntheticReferenceTarget()
  const generated = syntheticReferenceMatch()
  generated.sourceSha256 = 'b'.repeat(64)
  generated.page = 2
  const result = await compareReferenceTarget({ target, generated, intentionalTemplateFields: [] })
  for (const field of ['sourceSha256', 'page']) {
    assert.equal(difference(result, field).category, 'evidence-source')
    assert.equal(difference(result, field).classification, 'unresolved-evidence')
  }
  const stale = syntheticReferenceTarget()
  stale.digest = '0'.repeat(64)
  await assert.rejects(
    compareReferenceTarget({ target: stale, generated: syntheticReferenceMatch(), intentionalTemplateFields: [] }),
    /digest/i,
  )
})

test('missing, inconsistent, collinear and mirrored landmarks never claim aligned coordinates', async (context) => {
  const cases = [
    ['missing', (generated) => { generated.landmarks.pop() }, /missing|extra/i],
    ['spacing', (generated) => { generated.landmarks[3].referenceAt.x = '101' }, /spacing|consistent/i],
    ['mirrored', (generated) => {
      const target = syntheticReferenceTarget()
      generated.landmarks = generated.landmarks.map((landmark, index) => ({
        ...landmark,
        referenceAt: {
          x: String(100 - Number(target.landmarks[index].referenceAt.x) * 2),
          y: landmark.referenceAt.y,
        },
      }))
    }, /mirror/i],
  ]
  for (const [name, mutate, explanation] of cases) {
    await context.test(name, async () => {
      const generated = syntheticReferenceMatch()
      mutate(generated)
      const result = await compareReferenceTarget({
        target: syntheticReferenceTarget(), generated, intentionalTemplateFields: [],
      })
      const alignment = difference(result, 'alignment')
      assert.equal(alignment.category, 'evidence-source')
      assert.equal(alignment.classification, 'unresolved-evidence')
      assert.match(alignment.explanation, explanation)
      assert.match(alignment.explanation, /no aligned coordinates/i)
      assert.ok(difference(result, 'device.planAt.alignment', 'observation-alpha'))
      assert.ok(difference(result, 'route.vertices.alignment', 'route-alpha'))
      assert.equal(difference(result, 'device.planAt', 'observation-alpha'), undefined)
      assert.equal(difference(result, 'route.vertices[0]', 'route-alpha'), undefined)
    })
  }

  await context.test('collinear', async () => {
    const target = syntheticReferenceTarget()
    target.landmarks = target.landmarks.map((landmark, index) => ({
      ...landmark,
      referenceAt: { x: String(index * 20), y: '0' },
    }))
    const sealed = sealSyntheticReferenceTarget(target)
    const result = await compareReferenceTarget({
      target: sealed, generated: syntheticReferenceMatch(), intentionalTemplateFields: [],
    })
    assert.match(difference(result, 'alignment').explanation, /collinear/i)
    assert.match(difference(result, 'alignment').explanation, /no aligned coordinates/i)
  })
})

test('association uses stable observation IDs rather than sorted or nearest positions', async () => {
  const target = syntheticReferenceTarget()
  const generated = syntheticReferenceMatch()
  generated.devices.reverse()
  generated.devices.find((device) => device.observationId === 'observation-alpha').planAt =
    transformSyntheticPointForMatch(target.devices[1].planAt)
  generated.devices.find((device) => device.observationId === 'observation-beta').planAt =
    transformSyntheticPointForMatch(target.devices[0].planAt)
  const result = await compareReferenceTarget({ target, generated, intentionalTemplateFields: [] })
  assert.ok(difference(result, 'device.planAt', 'observation-alpha'))
  assert.ok(difference(result, 'device.planAt', 'observation-beta'))
  assert.equal(difference(result, 'device', 'observation-alpha'), undefined)
  assert.equal(difference(result, 'device', 'observation-beta'), undefined)
})

test('85 independent nonzero position deviations survive without a region cap or threshold', async () => {
  const target = syntheticReferenceTarget()
  const generated = syntheticReferenceMatch()
  target.devices = Array.from({ length: 85 }, (_, index) => ({
    observationId: `bulk-${String(index).padStart(3, '0')}`,
    semantic: 'invented.bulk',
    manufacturer: 'Invented Devices',
    model: 'SYN-BULK',
    mounting: 'wall',
    settings: {},
    planAt: { x: String(1000 + index * 10), y: String(2000 + index * 10) },
    rotationDegrees: '0',
    idLabel: `BULK-${index}`,
    address: `B${index}`,
    circuitId: 'BULK-NAC',
    symbolId: 'syn-bulk',
    sourceRegion: `synthetic:bulk:${index}`,
  }))
  generated.devices = target.devices.map((device) => ({
    ...structuredClone(device),
    planAt: {
      x: String(Number(device.planAt.x) * 2 + 100) + '.000000000000000000000000000000000001',
      y: String(Number(device.planAt.y) * 3 + 200),
    },
  }))
  target.routes = []
  generated.routes = []
  const sealed = sealSyntheticReferenceTarget(target)
  const result = await compareReferenceTarget({ target: sealed, generated, intentionalTemplateFields: [] })
  const positions = result.differences.filter((item) => item.field === 'device.planAt')
  assert.equal(positions.length, 85)
  assert.equal(result.differences.length, 85)
  assert.deepEqual(positions.map((item) => item.observationId), target.devices.map((item) => item.observationId))
})

test('difference IDs, ordering, alignment digest and report digest are deterministic', async () => {
  const target = syntheticReferenceTarget()
  const generated = syntheticReferenceMatch()
  generated.devices[0].model = 'DIFFERENT'
  generated.devices[0].planAt.x = '120.000000000000000000000000000000000001'
  generated.text[0].value = 'DIFFERENT'
  generated.routes[0].vertices[0].y = '260.000000000000000000000000000000000001'
  const input = { target, generated, intentionalTemplateFields: [] }
  const first = await compareReferenceTarget(input)
  const second = await compareReferenceTarget(input)
  assert.deepEqual(first, second)

  const reordered = syntheticReferenceMatch()
  reordered.devices[0].model = 'DIFFERENT'
  reordered.devices[0].planAt.x = '120.000000000000000000000000000000000001'
  reordered.text[0].value = 'DIFFERENT'
  reordered.routes[0].vertices[0].y = '260.000000000000000000000000000000000001'
  reordered.devices.reverse()
  reordered.routes.reverse()
  reordered.text.reverse()
  reordered.landmarks.reverse()
  reordered.devices[0].settings = Object.fromEntries(Object.entries(reordered.devices[0].settings).reverse())
  const third = await compareReferenceTarget({ target, generated: reordered, intentionalTemplateFields: [] })
  assert.deepEqual(third, first)
  assert.equal(new Set(first.differences.map((item) => item.id)).size, first.differences.length)
  const sorted = [...first.differences].sort((left, right) =>
    compareText(left.category, right.category) ||
    compareText(left.observationId ?? '', right.observationId ?? '') ||
    compareText(left.field, right.field) ||
    compareText(left.generatedId ?? '', right.generatedId ?? ''),
  )
  assert.deepEqual(first.differences, sorted)
  assert.match(first.digest, /^[a-f0-9]{64}$/)
  assert.match(first.alignmentDigest, /^[a-f0-9]{64}$/)
  const identical = await compareReferenceTarget({
    target, generated: syntheticReferenceMatch(), intentionalTemplateFields: [],
  })
  assert.notEqual(first.digest, identical.digest)
})

test('intentional branding fields reclassify only their own listed differences', async () => {
  const target = syntheticReferenceTarget()
  const generated = syntheticReferenceMatch()
  generated.devices[0].model = 'DIFFERENT'
  generated.sheet.identifier = 'SYN-ALT'
  const result = await compareReferenceTarget({
    target,
    generated,
    intentionalTemplateFields: ['sheet.identifier', 'device.model'],
  })
  assert.equal(difference(result, 'sheet.identifier').classification, 'intentional-template')
  assert.equal(difference(result, 'device.model', 'observation-alpha').classification, 'implementation-mismatch')
  assert.equal(result.differences.length, 2)
})

test('engineering sheet titles remain mismatches when listed as intentional template fields', async () => {
  const target = syntheticReferenceTarget()
  const generated = syntheticReferenceMatch()
  generated.sheet.title = 'ENGINEERING TITLE CHANGE'
  const result = await compareReferenceTarget({
    target,
    generated,
    intentionalTemplateFields: ['sheet.title'],
  })
  assert.equal(difference(result, 'sheet.title').classification, 'implementation-mismatch')
  assert.equal(difference(result, 'sheet.title').reference, target.sheet.title)
  assert.equal(difference(result, 'sheet.title').generated, 'ENGINEERING TITLE CHANGE')
  assert.equal(result.differences.length, 1)
})

test('comparison module has no PDF, raster, catalog, rule or legacy comparison imports', async () => {
  const source = await readFile(new URL('../shared/referenceComparison.ts', import.meta.url), 'utf8')
  const imports = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((match) => match[1])
  assert.ok(imports.length > 0)
  for (const specifier of imports) {
    assert.doesNotMatch(specifier, /pdf|canvas|catalog|rules|comparePlans/i)
  }
})
