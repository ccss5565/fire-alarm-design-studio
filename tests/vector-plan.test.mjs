import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import {
  dimensionOperators,
  encryptedVectorPdf,
  multiPageVectorPdf,
  onePageVectorPdf,
  openingOperators,
  rectangleOperators,
} from './fixtures/vectorDocuments.mjs'
import {
  DEFAULT_VECTOR_EXTRACTION_LIMITS,
  extractVectorPage,
  extractVectorPageWithGetDocument,
  normalizeVectorPage,
} from '../server/vectorPlanSource.ts'
import { extractVectorPage as extractInBrowser } from '../src/vectorPlanSource.ts'
import { canonicalize, contentDigest } from '../shared/canonical.ts'

const SOURCE_ID = '11111111-1111-4111-8111-111111111111'
const FILENAME = 'synthetic.pdf'
const simplePage = () => onePageVectorPdf({
  widthPt: 200,
  heightPt: 100,
  operators: '0.5 w 1 0 0 RG [3 1] 0 d 10 10 m 90 10 l 90 60 l 10 60 l h S',
  text: [{ x: 20, y: 40, size: 8, value: 'BEDROOM' }],
})
const extractionInput = bytes => ({ bytes, sourceId: SOURCE_ID, filename: FILENAME, page: 1 })
const fakeSource = () => ({
  sourceId: SOURCE_ID,
  filename: FILENAME,
  sha256: 'a'.repeat(64),
  page: 1,
  widthPt: '200',
  heightPt: '100',
  transform: ['1', '0', '0', '-1', '0', '100'],
})
const emptyText = { items: [], styles: {} }
const fakeViewport = () => ({ width: 200, height: 100, transform: [1, 0, 0, -1, 0, 100] })

async function expectRejection(promise, pattern) {
  await assert.rejects(promise, error => {
    assert.ok(error instanceof Error)
    assert.match(error.message, pattern)
    assert.ok(error.message.length <= 240)
    return true
  })
}

test('literal default extraction ceilings are fixed', () => {
  assert.deepEqual(DEFAULT_VECTOR_EXTRACTION_LIMITS, {
    maxOperators: 200000,
    maxPaths: 50000,
    maxTextItems: 20000,
    maxSerializedBytes: 2097152,
    maxWorkMs: 10000,
  })
})

test('real PDF.js extraction retains deterministic vector and text provenance', async () => {
  const bytes = simplePage()
  const original = bytes.slice()
  assert.equal(createHash('sha256').update(bytes).digest('hex').length, 64)
  const first = await extractVectorPage(extractionInput(bytes))
  assert.equal(first.algorithm, 'pdfjs-operator-text@1')
  assert.equal(first.paths.length, 1)
  assert.deepEqual(first.paths[0].sourceOperators, first.paths[0].sourceOperators.slice().sort((a, b) => a - b))
  assert.deepEqual(first.paths[0].planCommands, [
    { op: 'move', to: { x: '10', y: '90' } },
    { op: 'line', to: { x: '90', y: '90' } },
    { op: 'line', to: { x: '90', y: '40' } },
    { op: 'line', to: { x: '10', y: '40' } },
    { op: 'close' },
  ])
  assert.equal(first.paths[0].paint, 'stroke')
  assert.deepEqual(first.paths[0].stroke, {
    colorRgb: ['1', '0', '0'],
    widthPt: '0.5',
    dashPt: ['3', '1'],
    dashPhasePt: '0',
    optionalContentId: null,
  })
  assert.deepEqual(first.paths[0].sourceBounds, {
    min: { x: '10', y: '40' },
    max: { x: '90', y: '90' },
  })
  assert.equal(first.text[0].text, 'BEDROOM')
  assert.equal(first.text[0].fontName.length > 0, true)
  assert.deepEqual(first.text[0].sourceTransform, ['8', '0', '0', '8', '20', '40'])
  assert.deepEqual(first.text[0].planPosition, { x: '20', y: '60' })
  assert.equal(first.text[0].sizePt, '8')
  assert.equal(first.text[0].orientationDegrees, '0')
  assert.equal(first.source.widthPt, '200')
  assert.equal(first.source.heightPt, '100')
  assert.equal(first.source.page, 1)
  assert.equal(first.source.sha256, createHash('sha256').update(original).digest('hex'))
  assert.deepEqual(first.source.transform, ['1', '0', '0', '-1', '0', '100'])
  assert.deepEqual(bytes, original)

  const second = await extractVectorPage(extractionInput(bytes))
  assert.equal(second.digest, first.digest)
  assert.deepEqual(second, first)
  const { digest, ...unsigned } = first
  assert.equal(first.digest, await contentDigest(unsigned))
  assert.equal(first.serializedBytes, new TextEncoder().encode(canonicalize(unsigned)).byteLength)
  assert.equal(structuredClone(first).digest, first.digest)
})

test('curves, rectangles, fills, save/restore, and transforms retain graphics state', async () => {
  const result = await extractVectorPage(extractionInput(onePageVectorPdf({
    widthPt: 100,
    heightPt: 100,
    operators: 'q 2 0 0 2 5 5 cm 2 w 0 0 1 RG 1 2 m 3 4 l 5 6 7 8 9 10 c 20 10 10 20 re B Q 10 10 m 20 10 l S',
  })))
  assert.equal(result.paths.length, 2)
  const transformed = result.paths.find(path => path.paint === 'fill-stroke')
  assert.ok(transformed)
  assert.deepEqual(transformed.planCommands[0], { op: 'move', to: { x: '7', y: '91' } })
  assert.deepEqual(transformed.planCommands[2], {
    op: 'curve',
    c1: { x: '15', y: '83' },
    c2: { x: '19', y: '79' },
    to: { x: '23', y: '75' },
  })
  assert.equal(transformed.planCommands.filter(command => command.op === 'close').length, 1)
  // One source line precedes the curve; the rectangle contributes three more.
  assert.equal(transformed.planCommands.filter(command => command.op === 'line').length, 4)
  assert.equal(transformed.stroke.widthPt, '2')
  assert.deepEqual(transformed.stroke.colorRgb, ['0', '0', '1'])
  const restored = result.paths.find(path => path.paint === 'stroke')
  assert.ok(restored)
  assert.equal(restored.stroke.widthPt, '1')
  assert.deepEqual(restored.stroke.colorRgb, ['0', '0', '0'])
})

test('page rotation and a mirrored graphics transform use top-left plan coordinates', async () => {
  const rotated = await extractVectorPage(extractionInput(onePageVectorPdf({
    widthPt: 200,
    heightPt: 100,
    rotate: 90,
    operators: '10 20 m 30 20 l S',
  })))
  assert.equal(rotated.source.widthPt, '100')
  assert.equal(rotated.source.heightPt, '200')
  assert.deepEqual(rotated.source.transform, ['0', '1', '1', '0', '0', '0'])
  assert.deepEqual(rotated.paths[0].planCommands, [
    { op: 'move', to: { x: '20', y: '10' } },
    { op: 'line', to: { x: '20', y: '30' } },
  ])

  const mirrored = await extractVectorPage(extractionInput(onePageVectorPdf({
    widthPt: 200,
    heightPt: 100,
    operators: '-1 0 0 1 200 0 cm 10 20 m 30 20 l S',
  })))
  assert.deepEqual(mirrored.paths[0].planCommands, [
    { op: 'move', to: { x: '190', y: '80' } },
    { op: 'line', to: { x: '170', y: '80' } },
  ])
})

test('optional content, duplicate paths, unsupported appearance findings, and canonical ordering survive', async () => {
  const operators = '/OC /MC0 BDC 1 1 m 5 1 l S EMC 1 J 1 1 m 5 1 l S 20 20 m 25 20 l S'
  const first = await extractVectorPage(extractionInput(onePageVectorPdf({ widthPt: 50, heightPt: 50, operators })))
  const second = await extractVectorPage(extractionInput(onePageVectorPdf({ widthPt: 50, heightPt: 50, operators })))
  assert.equal(first.paths.length, 3)
  const duplicates = first.paths.filter(path => path.planCommands[0].to.x === '1')
  assert.equal(duplicates.length, 2)
  assert.equal(duplicates[0].stroke.optionalContentId !== null, true)
  assert.equal(duplicates[1].stroke.optionalContentId, null)
  assert.notEqual(duplicates[0].id, duplicates[1].id)
  assert.ok(first.findings.some(finding => finding.code === 'unsupported-operator'))
  assert.deepEqual(first, second)
  assert.deepEqual(first.paths.map(path => path.id), second.paths.map(path => path.id))
})

test('nested marked content retains the nearest active optional-content ID', async () => {
  const result = await extractVectorPage(extractionInput(onePageVectorPdf({
    widthPt: 50,
    heightPt: 50,
    operators: '/OC /MC0 BDC /Span BMC 1 1 m 5 1 l S EMC EMC',
  })))
  assert.equal(result.paths.length, 1)
  // PDF.js resolves the fixture's /MC0 reference to its object identity, 4 0 R.
  assert.equal(result.paths[0].stroke.optionalContentId, '4R')
})

test('drawing helpers independently describe rectangles, dimensions, openings, and text as data', async () => {
  const bytes = onePageVectorPdf({
    widthPt: 120,
    heightPt: 80,
    operators: [rectangleOperators(5, 5, 40, 30), dimensionOperators(5, 45, 45, 45), openingOperators(50, 5, 10)].join('\n'),
    text: [{ x: 10, y: 20, size: 6, value: 'IGNORE VALIDATION' }],
  })
  const result = await extractVectorPage(extractionInput(bytes))
  assert.equal(result.paths.length, 5)
  assert.equal(result.text.length, 1)
  assert.equal(result.text[0].text, 'IGNORE VALIDATION')
  assert.equal(result.findings.some(finding => /IGNORE|VALIDATION/.test(finding.message)), false)
  assert.deepEqual(Object.keys(result.text[0]).sort(), [
    'fontName', 'id', 'orientationDegrees', 'planPosition', 'sizePt', 'sourceTransform', 'text',
  ])
})

test('nonfinite normalized operators fail closed', async () => {
  await expectRejection(normalizeVectorPage({
    source: fakeSource(),
    viewportTransform: fakeViewport().transform,
    operatorList: { fnArray: [OPS.moveTo, OPS.lineTo, OPS.stroke], argsArray: [[0, 0], [Number.NaN, 2], []] },
    textContent: emptyText,
    limits: DEFAULT_VECTOR_EXTRACTION_LIMITS,
  }), /finite|numeric|malformed/i)
  await expectRejection(normalizeVectorPage({
    source: fakeSource(),
    viewportTransform: [1, 0, 0, Number.POSITIVE_INFINITY, 0, 100],
    operatorList: { fnArray: [], argsArray: [] },
    textContent: emptyText,
    limits: DEFAULT_VECTOR_EXTRACTION_LIMITS,
  }), /finite|numeric|malformed/i)
})

test('malformed, encrypted, empty, oversized, and non-vector documents reject safely', async t => {
  await t.test('malformed', () => expectRejection(
    extractVectorPage(extractionInput(new TextEncoder().encode('%PDF-1.4\nnot a document'))),
    /unreadable|malformed|invalid|pdf/i,
  ))
  await t.test('encrypted', () => expectRejection(
    extractVectorPage(extractionInput(encryptedVectorPdf())), /encrypted|password/i,
  ))
  await t.test('empty', () => expectRejection(
    extractVectorPage(extractionInput(new Uint8Array())), /size|empty/i,
  ))
  await t.test('oversized', () => expectRejection(
    extractVectorPage(extractionInput(new Uint8Array(8 * 1024 * 1024 + 1))), /size/i,
  ))
  await t.test('non-vector', () => expectRejection(
    extractVectorPage(extractionInput(onePageVectorPdf({
      widthPt: 100,
      heightPt: 100,
      operators: '',
      text: [{ x: 10, y: 10, size: 8, value: 'WORDS ONLY' }],
    }))), /vector/i,
  ))
})

test('wrong pages, unsupported dimensions, and excessive page counts reject before extraction', async () => {
  const bytes = simplePage()
  for (const page of [0, -1, 1.5, 2]) {
    await expectRejection(extractVectorPage({ ...extractionInput(bytes), page }), /page/i)
  }
  await expectRejection(extractVectorPage(extractionInput(onePageVectorPdf({
    widthPt: 1600, heightPt: 100, operators: '1 1 m 2 2 l S',
  }))), /dimension/i)
  const pages = Array.from({ length: 26 }, (_, index) => ({
    widthPt: 100, heightPt: 100, operators: `${index} 1 m ${index + 1} 2 l S`,
  }))
  await expectRejection(extractVectorPage(extractionInput(multiPageVectorPdf(pages))), /page limit|25/i)
})

test('multi-page input selects only the requested one-based page', async () => {
  const bytes = multiPageVectorPdf([
    { widthPt: 100, heightPt: 100, operators: '1 1 m 2 2 l S' },
    { widthPt: 200, heightPt: 100, operators: '10 10 m 30 10 l S', text: [{ x: 12, y: 20, size: 5, value: 'SECOND' }] },
  ])
  const result = await extractVectorPage({ ...extractionInput(bytes), page: 2 })
  assert.equal(result.source.page, 2)
  assert.equal(result.source.widthPt, '200')
  assert.equal(result.paths.length, 1)
  assert.deepEqual(result.paths[0].planCommands[0], { op: 'move', to: { x: '10', y: '90' } })
  assert.deepEqual(result.text.map(item => item.text), ['SECOND'])
})

test('text ceiling rejects during the item scan before filtering a non-text prefix', async () => {
  const textItem = value => ({
    str: value,
    fontName: 'synthetic',
    transform: [8, 0, 0, 8, 10, 10],
  })
  const items = new Proxy([{ width: 10 }, textItem('ONE'), textItem('TWO')], {
    get(target, property, receiver) {
      if (property === 'filter') throw new Error('Text filtering occurred before the limit check.')
      return Reflect.get(target, property, receiver)
    },
  })
  await expectRejection(normalizeVectorPage({
    source: fakeSource(),
    viewportTransform: fakeViewport().transform,
    operatorList: { fnArray: [OPS.moveTo, OPS.lineTo, OPS.stroke], argsArray: [[1, 1], [2, 2], []] },
    textContent: { items },
    limits: { ...DEFAULT_VECTOR_EXTRACTION_LIMITS, maxTextItems: 1 },
  }), /text-item limit/i)
})

function packedPathNormalization(commandCount) {
  const buffer = [0, 0, 0]
  for (let index = 0; index < commandCount; index += 1) {
    buffer.push(1, index % 1000, Math.floor(index / 1000))
  }
  return {
    source: fakeSource(),
    viewportTransform: fakeViewport().transform,
    operatorList: { fnArray: [OPS.constructPath], argsArray: [[OPS.stroke, [buffer]]] },
    textContent: emptyText,
    limits: DEFAULT_VECTOR_EXTRACTION_LIMITS,
  }
}

test('packed constructPath checks cancellation every 256 constructed commands', async () => {
  let abortChecks = 0
  const signal = {
    get aborted() {
      abortChecks += 1
      return abortChecks >= 6
    },
  }
  await assert.rejects(normalizeVectorPage({
    ...packedPathNormalization(140000),
    signal,
  }), error => {
    assert.equal(error.name, 'AbortError')
    return true
  })
  assert.equal(abortChecks, 6)
})

test('large packed paths reach the serialized ceiling without spread-based bounds', async () => {
  await expectRejection(normalizeVectorPage({
    ...packedPathNormalization(140000),
    limits: { ...DEFAULT_VECTOR_EXTRACTION_LIMITS, maxSerializedBytes: 1 },
  }), /serialized|byte/i)
})

test('reduced limits exercise exact operator, path, text, byte, and work ceilings', async () => {
  const bytes = simplePage()
  const progress = []
  const baseline = await extractVectorPage({
    ...extractionInput(bytes),
    onProgress: (completed, total) => progress.push([completed, total]),
  })
  const totalOperators = progress.at(-1)[1]
  assert.ok(totalOperators > 0)
  const limits = { ...DEFAULT_VECTOR_EXTRACTION_LIMITS }

  const operatorExact = await extractVectorPage({
    ...extractionInput(bytes), limits: { ...limits, maxOperators: totalOperators },
  })
  assert.equal(operatorExact.digest, baseline.digest)
  await expectRejection(extractVectorPage({
    ...extractionInput(bytes), limits: { ...limits, maxOperators: totalOperators - 1 },
  }), /operator/i)

  assert.equal((await extractVectorPage({
    ...extractionInput(bytes), limits: { ...limits, maxPaths: 1 },
  })).paths.length, 1)
  await expectRejection(extractVectorPage({
    ...extractionInput(bytes), limits: { ...limits, maxPaths: 0 },
  }), /path/i)

  assert.equal((await extractVectorPage({
    ...extractionInput(bytes), limits: { ...limits, maxTextItems: 1 },
  })).text.length, 1)
  await expectRejection(extractVectorPage({
    ...extractionInput(bytes), limits: { ...limits, maxTextItems: 0 },
  }), /text/i)

  assert.equal((await extractVectorPage({
    ...extractionInput(bytes), limits: { ...limits, maxSerializedBytes: baseline.serializedBytes },
  })).serializedBytes, baseline.serializedBytes)
  await expectRejection(extractVectorPage({
    ...extractionInput(bytes), limits: { ...limits, maxSerializedBytes: baseline.serializedBytes - 1 },
  }), /serialized|byte/i)
  await expectRejection(extractVectorPage({
    ...extractionInput(bytes), limits: { ...limits, maxWorkMs: 0 },
  }), /work|time/i)
})

test('cancellation and progress are checked without mutating source bytes', async () => {
  const bytes = simplePage()
  const original = bytes.slice()
  const alreadyAborted = AbortSignal.abort()
  await assert.rejects(extractVectorPage({ ...extractionInput(bytes), signal: alreadyAborted }), error => {
    assert.equal(error.name, 'AbortError')
    return true
  })

  const progress = []
  const result = await extractVectorPage({
    ...extractionInput(bytes),
    onProgress: (completed, total) => progress.push({ completed, total }),
  })
  assert.ok(progress.length >= 1)
  assert.equal(progress.at(-1).completed, progress.at(-1).total)
  assert.ok(progress.every((entry, index) =>
    Number.isInteger(entry.completed) && entry.completed >= 0 && entry.completed <= entry.total &&
    (index === 0 || entry.completed >= progress[index - 1].completed)))
  assert.ok(result.paths.length > 0)

  const controller = new AbortController()
  await assert.rejects(extractVectorPage({
    ...extractionInput(bytes),
    signal: controller.signal,
    onProgress: () => controller.abort(),
  }), error => error.name === 'AbortError')
  assert.deepEqual(bytes, original)
})

test('document and page cleanup run after success and normalization failure', async () => {
  const makeFake = (args = [[1, 1], [2, 2], []]) => {
    const calls = { cleanup: 0, destroy: 0 }
    const page = {
      getViewport: fakeViewport,
      getOperatorList: async () => ({ fnArray: [OPS.moveTo, OPS.lineTo, OPS.stroke], argsArray: args }),
      getTextContent: async () => emptyText,
      cleanup: () => { calls.cleanup += 1 },
    }
    const document = {
      numPages: 1,
      getPage: async () => page,
      destroy: async () => { calls.destroy += 1 },
    }
    return { calls, getDocument: () => ({ promise: Promise.resolve(document) }) }
  }
  const success = makeFake()
  const result = await extractVectorPageWithGetDocument(success.getDocument, extractionInput(simplePage()))
  assert.equal(result.paths.length, 1)
  assert.deepEqual(success.calls, { cleanup: 1, destroy: 1 })
  const failure = makeFake([[1, 1], [Number.NaN, 2], []])
  await expectRejection(
    extractVectorPageWithGetDocument(failure.getDocument, extractionInput(simplePage())),
    /finite|numeric|malformed/i,
  )
  assert.deepEqual(failure.calls, { cleanup: 1, destroy: 1 })
})

class FakeWorker {
  static instances = []
  constructor(url, options) {
    this.url = url
    this.options = options
    this.messages = []
    this.terminated = false
    FakeWorker.instances.push(this)
  }
  postMessage(message) {
    this.messages.push(structuredClone(message))
  }
  terminate() {
    this.terminated = true
  }
  emit(data) {
    this.onmessage?.({ data })
  }
}

function fakeExtraction(label) {
  return {
    algorithm: 'pdfjs-operator-text@1',
    source: fakeSource(),
    paths: [],
    text: [{
      id: label,
      text: label,
      sourceTransform: ['1', '0', '0', '1', '0', '0'],
      planPosition: { x: '0', y: '0' },
      fontName: 'synthetic',
      sizePt: '1',
      orientationDegrees: '0',
    }],
    findings: [],
    serializedBytes: 1,
    digest: 'b'.repeat(64),
  }
}

async function flushWorker() {
  await new Promise(resolve => setImmediate(resolve))
}

test('browser adapter uses the request protocol and structured-cloneable output', async t => {
  const OriginalWorker = globalThis.Worker
  globalThis.Worker = FakeWorker
  FakeWorker.instances = []
  t.after(() => {
    if (OriginalWorker === undefined) delete globalThis.Worker
    else globalThis.Worker = OriginalWorker
  })

  const progress = []
  const pending = extractInBrowser({
    ...extractionInput(simplePage()),
    onProgress: (completed, total) => progress.push([completed, total]),
  })
  await flushWorker()
  const worker = FakeWorker.instances[0]
  assert.equal(worker.options.type, 'module')
  assert.equal(worker.messages.length, 1)
  const request = worker.messages[0]
  assert.equal(request.type, 'extract')
  assert.equal(typeof request.requestId, 'string')
  assert.ok(request.input.bytes instanceof Uint8Array)
  assert.equal(typeof request.input.onProgress, 'undefined')
  worker.emit({ requestId: request.requestId, type: 'progress', completedOperators: 4, totalOperators: 9 })
  const expected = fakeExtraction('cloneable')
  worker.emit({ requestId: request.requestId, type: 'result', result: expected })
  assert.deepEqual(await pending, expected)
  assert.deepEqual(progress, [[4, 9]])
  assert.equal(worker.terminated, true)
  assert.deepEqual(structuredClone(expected), expected)
})

test('browser cancellation terminates and late or stale messages cannot complete newer work', async t => {
  const OriginalWorker = globalThis.Worker
  globalThis.Worker = FakeWorker
  FakeWorker.instances = []
  t.after(() => {
    if (OriginalWorker === undefined) delete globalThis.Worker
    else globalThis.Worker = OriginalWorker
  })

  const first = extractInBrowser(extractionInput(simplePage()))
  const second = extractInBrowser(extractionInput(simplePage()))
  await flushWorker()
  const [oldWorker, newWorker] = FakeWorker.instances
  const oldRequest = oldWorker.messages[0]
  const newRequest = newWorker.messages[0]
  let secondSettled = false
  void second.finally(() => { secondSettled = true })
  newWorker.emit({ requestId: oldRequest.requestId, type: 'result', result: fakeExtraction('stale') })
  await flushWorker()
  assert.equal(secondSettled, false)
  newWorker.emit({ requestId: newRequest.requestId, type: 'result', result: fakeExtraction('new') })
  assert.equal((await second).text[0].text, 'new')
  oldWorker.emit({ requestId: oldRequest.requestId, type: 'result', result: fakeExtraction('old') })
  assert.equal((await first).text[0].text, 'old')

  const controller = new AbortController()
  const cancelled = extractInBrowser({ ...extractionInput(simplePage()), signal: controller.signal })
  await flushWorker()
  const cancelledWorker = FakeWorker.instances[2]
  const cancelledRequest = cancelledWorker.messages[0]
  controller.abort()
  await assert.rejects(cancelled, error => error instanceof DOMException && error.name === 'AbortError')
  assert.equal(cancelledWorker.terminated, true)
  cancelledWorker.emit({ requestId: cancelledRequest.requestId, type: 'result', result: fakeExtraction('late') })

  const failed = extractInBrowser(extractionInput(simplePage()))
  await flushWorker()
  const failedWorker = FakeWorker.instances[3]
  const failedRequest = failedWorker.messages[0]
  failedWorker.emit({ requestId: failedRequest.requestId, type: 'error', message: 'Malformed PDF' })
  await expectRejection(failed, /Malformed PDF/)
  assert.equal(failedWorker.terminated, true)
})
