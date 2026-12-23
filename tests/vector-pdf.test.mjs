import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { PDFDocument } from 'pdf-lib'
import { buildGenerationSheet, sceneToReferenceObservations } from '../shared/sheetScene.ts'
import { writeVectorPdf } from '../shared/vectorPdf.ts'
import { contentDigest } from '../shared/canonical.ts'
import { placementDecisionInputDigest } from '../shared/placement.ts'
import { allocateGenerationIdentities } from '../shared/generationIdentity.ts'
import { syntheticCompletedSheetInput, syntheticIdentityTemplate } from './fixtures/plan-generation.mjs'

let baseFixture
async function input(options) {
  if (options !== undefined) return structuredClone(await syntheticCompletedSheetInput(options))
  baseFixture ??= syntheticCompletedSheetInput(validSheetOptions)
  return structuredClone(await baseFixture)
}
async function built(options) {
  const fixture = await input(options)
  const result = await buildGenerationSheet(fixture)
  return { input: fixture, ...result }
}
function localCanonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return '[' + value.map(localCanonical).join(',') + ']'
  return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + localCanonical(value[key])).join(',') + '}'
}
function independentDigest(value) {
  const unsigned = structuredClone(value)
  delete unsigned.digest
  return createHash('sha256').update(localCanonical(unsigned), 'utf8').digest('hex')
}
function raw(bytes) {
  return Buffer.from(bytes).toString('latin1')
}
async function readPdf(bytes) {
  const task = getDocument({ data: bytes.slice(), isEvalSupported: false })
  const document = await task.promise
  return { document, page: await document.getPage(1), close: () => task.destroy() }
}
function sceneElements(scene, kind) {
  return scene.layers.flatMap(layer => layer.elements).filter(element => !kind || element.kind === kind)
}
function planScale(fixture, scene) {
  return Number(scene.viewport.width) / Number(fixture.extraction.source.widthPt)
}

test('one deterministic scene drives a real searchable 30 by 42 inch vector PDF within actual size limits', async () => {
  const { input: fixture, scene, findings } = await built()
  assert.deepEqual(findings, [])
  assert.equal(scene.algorithm, 'studio-sheet-scene@1')
  assert.equal(scene.widthPt, '2160')
  assert.equal(scene.heightPt, '3024')
  assert.equal(scene.digest, independentDigest(scene))
  assert.equal(scene.viewport.scaleDigest, fixture.scale.digest)
  assert.deepEqual(scene.layers.map(layer => layer.id), [
    'architecture', 'rooms-labels', 'circuits', 'devices', 'keyplan-scale', 'title-branding', 'notes',
  ])
  assert.equal(scene.layers.filter(layer => layer.id === 'architecture')[0].elements
    .every(element => element.sourceId === null || [...fixture.extraction.paths, ...fixture.extraction.text]
      .some(source => source.id === element.sourceId)), true)
  assert.equal(sceneElements(scene).some(element => /FA-5/i.test(element.sourceId ?? '')), false)

  const first = await writeVectorPdf(scene, fixture.template, fixture.generatedAt)
  const second = await writeVectorPdf(scene, fixture.template, fixture.generatedAt)
  assert.deepEqual(first.bytes, second.bytes)
  assert.equal(first.generatorVersion, 'studio-vector-pdf@1')
  assert.equal(first.pdfLibVersion, '1.17.1')
  assert.equal(first.sceneDigest, scene.digest)
  assert.equal(first.sha256, createHash('sha256').update(first.bytes).digest('hex'))
  assert.equal(first.outputDigest, independentDigest({
    algorithm: 'studio-vector-pdf-output@1', sceneDigest: scene.digest, sha256: first.sha256,
    generatorVersion: 'studio-vector-pdf@1', pdfLibVersion: '1.17.1',
  }))
  assert.notEqual(first.outputDigest, first.sceneDigest)
  assert.notEqual(first.outputDigest, first.sha256)
  assert.ok(first.bytes.length <= 4 * 1024 * 1024)
  assert.equal(/\/ID\s*\[/.test(raw(first.bytes)), false)

  const { document, page, close } = await readPdf(first.bytes)
  try {
    assert.equal(document.numPages, 1)
    assert.deepEqual(page.view, [0, 0, 2160, 3024])
    const text = await page.getTextContent()
    const searchable = text.items.map(item => item.str).join('\n')
    assert.ok(searchable.includes(fixture.sheet.identifier))
    assert.ok(searchable.includes(fixture.sheet.title))
    assert.ok(searchable.includes(fixture.template.companyName))
    assert.doesNotMatch(searchable, /First Response|reference.designer|Synthetic unresolved test status/i)
    const operators = await page.getOperatorList()
    assert.ok(operators.fnArray.some(fn => fn === OPS.constructPath))
    const imageOperators = operators.fnArray.filter(fn => [OPS.paintImageXObject, OPS.paintInlineImageXObject,
      OPS.paintImageMaskXObject, OPS.paintImageXObjectRepeat, OPS.paintInlineImageXObjectGroup].includes(fn))
    assert.equal(imageOperators.length, 1, 'only the validated logo may be raster')
    assert.equal(/\/Width\s+2160[\s\S]{0,200}\/Height\s+3024/.test(raw(first.bytes)), false)
  } finally {
    await close()
  }
  const loaded = await PDFDocument.load(first.bytes, { updateMetadata: false })
  assert.equal(loaded.getProducer(), 'Fire Alarm Design Studio studio-vector-pdf@1')
  assert.equal(loaded.getCreator(), 'Fire Alarm Design Studio')
  assert.equal(loaded.getTitle(), fixture.sheet.title)
  assert.equal(loaded.getCreationDate().toISOString(), fixture.generatedAt)
  assert.equal(loaded.getModificationDate().toISOString(), fixture.generatedAt)

  const logo = sceneElements(scene, 'logo')[0]
  assert.ok(logo)
  assert.equal(Number(logo.widthPt) / Number(logo.heightPt), fixture.template.logo.widthPx / fixture.template.logo.heightPx)
  const sceneJsonBytes = Buffer.byteLength(JSON.stringify(scene))
  const extractionJsonBytes = Buffer.byteLength(JSON.stringify(fixture.extraction))
  const logoBytes = Buffer.from(fixture.template.logo.base64, 'base64').byteLength
  const candidate = {
    scene, extraction: fixture.extraction, template: fixture.template,
    output: { ...first, bytes: Buffer.from(first.bytes).toString('base64') },
  }
  const candidateJson = JSON.stringify(candidate)
  const candidateJsonBytes = Buffer.byteLength(candidateJson)
  const candidateBase64Bytes = Buffer.byteLength(Buffer.from(candidateJson).toString('base64'))
  const recoveryJsonBytes = Buffer.byteLength(JSON.stringify({ candidate, committedOutput: candidate.output }))
  assert.ok(sceneJsonBytes <= 2 * 1024 * 1024)
  assert.ok(extractionJsonBytes <= 2 * 1024 * 1024)
  assert.ok(logoBytes <= 2 * 1024 * 1024)
  assert.ok(candidateJsonBytes <= 24 * 1024 * 1024)
  assert.ok(candidateBase64Bytes <= 24 * 1024 * 1024)
  assert.ok(recoveryJsonBytes <= 64 * 1024 * 1024)
  console.log('TASK11_SIZES ' + JSON.stringify({
    sceneJsonBytes, extractionJsonBytes, logoBytes, pdfBytes: first.bytes.length,
    pdfBase64Bytes: Buffer.byteLength(candidate.output.bytes), candidateJsonBytes,
    candidateBase64Bytes, recoveryJsonBytes, sceneDigest: scene.digest,
    pdfSha256: first.sha256, outputDigest: first.outputDigest,
  }))
})

test('generated observations are complete sealed metadata and strictly structurally cloned', async () => {
  const { input: fixture, scene } = await built(complexSheetOptions)
  const observations = sceneToReferenceObservations(scene)
  assert.deepEqual(observations, scene.observations)
  assert.notEqual(observations, scene.observations)
  assert.notEqual(observations.devices, scene.observations.devices)
  assert.notEqual(observations.sheet, scene.observations.sheet)
  assert.equal(observations.sourceSha256, fixture.extraction.source.sha256)
  assert.equal(observations.page, fixture.extraction.source.page)
  assert.deepEqual(observations.sheet, {
    widthPt: '2160', heightPt: '3024', identifier: fixture.sheet.identifier,
    title: fixture.sheet.title, keyplan: fixture.project.floors.find(floor => floor.id === fixture.floorId).name,
    graphicScale: '1/8" = 1\'-0" (1:96)',
  })
  assert.ok(observations.landmarks.length >= 3)
  const floor = fixture.project.floors.find(candidate => candidate.id === fixture.floorId)
  for (const device of floor.devices) {
    const observation = observations.devices.find(candidate => candidate.observationId === `device:${device.id}`)
    assert.ok(observation, `missing generated device observation ${device.id}`)
    const placement = fixture.placements.find(candidate => candidate.deviceIds.includes(device.id))
    const requirement = placement.proposal.generation.requirements[0]
    const group = placement.proposal.generation.equipment[0]
    assert.equal(observation.semantic, requirement.definition.requirement.semantic)
    assert.equal(observation.manufacturer, group.model.manufacturer)
    assert.equal(observation.model, group.model.model)
    assert.equal(observation.mounting, requirement.definition.requirement.mounting)
    assert.equal(observation.settings.candela, group.configuration.settings.candela)
    assert.equal(observation.idLabel, fixture.identities.labels[device.id])
    assert.equal(observation.address, String(fixture.identities.addresses.find(row => row.deviceId === device.id)?.address ?? '') || null)
    assert.deepEqual(observation.planAt, { x: String(device.at.x), y: String(device.at.y) })
    assert.equal(observation.rotationDegrees, String(device.angle))
    assert.ok(observation.symbolId)
    assert.ok(observation.sourceRegion.includes(device.id))
  }
  for (const route of fixture.routes) {
    const observation = observations.routes.find(candidate => candidate.observationId === `route:${route.routeId}`)
    assert.ok(observation)
    assert.equal(observation.circuitId, route.routeId)
    assert.equal(observation.kind, route.kind)
    assert.deepEqual(observation.vertices, route.orderedVertices)
    assert.deepEqual(observation.sourceDeviceObservationIds,
      [...route.sourceDeviceIds, ...route.targetDeviceIds].map(id => `device:${id}`).sort())
    assert.equal(observation.eolObservationId, route.eolDeviceId ? `device:${route.eolDeviceId}` : null)
    assert.deepEqual(observation.continuationLabels, [])
    if (route.eolDeviceId) assert.ok(observations.devices.some(device => device.observationId === observation.eolObservationId))
  }
  observations.sheet.title = 'changed clone'
  assert.notEqual(scene.observations.sheet.title, 'changed clone')
  assert.throws(() => sceneToReferenceObservations({ ...scene, observations: { ...scene.observations, extra: true } }), /unrecognized|invalid/i)
  assert.throws(() => sceneToReferenceObservations({ ...scene, observations: { ...scene.observations, devices: [] } }), /device|observation/i)
})

test('translated and rotated source geometry uses the same normalized plan-to-sheet transform', async () => {
  const { input: fixture, scene, findings } = await built({
    families: ['V', 'P'], roomShape: 'cardinal-90', roomOffset: [0, 0],
    anchorByFamily: { PS: { x: '150', y: '125' } },
    routingOpenings: [{ x: 100, y: 400, sourcePathId: 'door-alpha' }],
    sourceTransform: { rotateDegrees: 90, translate: [200, 0] },
  })
  assert.equal(findings.some(finding => finding.code === 'sheet-scale-mismatch' || finding.code === 'sheet-source-mismatch'), false)
  assert.equal(planScale(fixture, scene), 0.9)
  const architecture = scene.layers.find(layer => layer.id === 'architecture')
  const source = fixture.extraction.paths[0]
  const output = architecture.elements.find(element => element.sourceId === source.id)
  assert.ok(output)
  const sourceMove = source.planCommands.find(command => command.op === 'move')
  const outputMove = output.commands.find(command => command.op === 'move')
  assert.deepEqual(outputMove.to, {
    x: (Number(scene.viewport.x) + Number(sourceMove.to.x) * 0.9).toFixed(6),
    y: (Number(scene.viewport.y) + Number(sourceMove.to.y) * 0.9).toFixed(6),
  })
  assert.equal(scene.observations.sourceSha256, fixture.extraction.source.sha256)
})

test('exact registry paths, cardinal rotations, circuit dashes and EOL treatment survive scene and PDF output', async () => {
  const { input: fixture } = await built(complexSheetOptions)
  const floor = fixture.project.floors.find(candidate => candidate.id === fixture.floorId)
  floor.devices.forEach((device, index) => { device.angle = (index % 4) * 90 })
  const rebuilt = await buildGenerationSheet(fixture)
  const devicePaths = rebuilt.scene.layers.find(layer => layer.id === 'devices').elements
    .filter(element => element.kind === 'path' && element.sourceId?.startsWith('potter-'))
  assert.equal(devicePaths.length, floor.devices.length)
  const scale = planScale(fixture, rebuilt.scene)
  for (const device of floor.devices) {
    const observation = rebuilt.scene.observations.devices.find(row => row.observationId === `device:${device.id}`)
    const symbol = fixture.symbols.symbols.find(row => row.id === observation.symbolId)
    const path = devicePaths.find(row => row.id === `device-path:${device.id}`)
    assert.ok(path)
    const local = symbol.commands.find(command => command.op === 'move')
    const angle = device.angle
    const rotated = angle === 0 ? local.to : angle === 90 ? { x: -Number(local.to.y), y: Number(local.to.x) }
      : angle === 180 ? { x: -Number(local.to.x), y: -Number(local.to.y) }
        : { x: Number(local.to.y), y: -Number(local.to.x) }
    assert.deepEqual(path.commands[0].to, {
      x: (Number(rebuilt.scene.viewport.x) + (device.at.x + Number(rotated.x)) * scale).toFixed(6),
      y: (Number(rebuilt.scene.viewport.y) + (device.at.y + Number(rotated.y)) * scale).toFixed(6),
    })
    assert.equal(observation.rotationDegrees, String(angle))
  }
  const circuits = rebuilt.scene.layers.find(layer => layer.id === 'circuits').elements.filter(element => element.kind === 'path')
  assert.ok(circuits.some(path => JSON.stringify(path.dashPt.map(Number)) === JSON.stringify([6, 3])))
  assert.ok(circuits.some(path => JSON.stringify(path.dashPt.map(Number)) === JSON.stringify([12, 3, 2, 3])))
  assert.ok(rebuilt.scene.observations.routes.some(route => route.eolObservationId !== null))
  assert.ok(rebuilt.scene.layers.find(layer => layer.id === 'devices').elements
    .some(element => element.sourceId === 'reference-nac-end-of-line'))
  const output = await writeVectorPdf(rebuilt.scene, fixture.template, fixture.generatedAt)
  const { page, close } = await readPdf(output.bytes)
  try {
    const operators = await page.getOperatorList()
    const dashes = operators.fnArray.map((fn, index) => fn === OPS.setDash ? operators.argsArray[index][0] : null).filter(Boolean)
    assert.ok(dashes.some(dash => JSON.stringify([...dash]) === JSON.stringify([6, 3])))
    assert.ok(dashes.some(dash => JSON.stringify([...dash]) === JSON.stringify([12, 3, 2, 3])))
  } finally {
    await close()
  }
})

test('stale scale evidence, clipping, collisions and non-cardinal rotations are reported without moving devices', async () => {
  const mismatch = await input(complexSheetOptions)
  mismatch.scale.ratioDenominator = { numerator: '48', denominator: '1' }
  mismatch.scale.digest = await contentDigest(mismatch.scale)
  await assert.rejects(buildGenerationSheet(mismatch), error => {
    assert.ok(error?.findings?.some(finding => finding.code === 'sheet-stale-evidence'))
    return true
  })

  const clippedInput = await input()
  const clippedDevice = clippedInput.project.floors.find(floor => floor.id === clippedInput.floorId).devices[0]
  clippedDevice.at = { x: 10000, y: 10000 }
  const clipped = await buildGenerationSheet(clippedInput)
  assert.ok(clipped.findings.some(finding => finding.code === 'sheet-element-clipped'))
  assert.equal(clipped.scene.observations.devices.find(row => row.observationId === `device:${clippedDevice.id}`).planAt.x, '10000')

  const collisionInput = await input(complexSheetOptions)
  const collisionFloor = collisionInput.project.floors.find(floor => floor.id === collisionInput.floorId)
  collisionFloor.devices[1].at = structuredClone(collisionFloor.devices[0].at)
  const collision = await buildGenerationSheet(collisionInput)
  assert.ok(collision.findings.some(finding => finding.code === 'sheet-symbol-collision'))
  assert.ok(collision.findings.some(finding => finding.code === 'sheet-label-collision'))

  const rotatedInput = await input()
  const rotatedDevice = rotatedInput.project.floors.find(floor => floor.id === rotatedInput.floorId).devices[0]
  rotatedDevice.angle = 45
  const rotated = await buildGenerationSheet(rotatedInput)
  assert.ok(rotated.findings.some(finding => finding.code === 'sheet-device-rotation-unsupported'))
  assert.equal(rotated.scene.observations.devices.find(row => row.observationId === `device:${rotatedDevice.id}`).rotationDegrees, '45')
})

test('missing exact symbols and generic fallback are rejected', async () => {
  const fixture = await input(complexSheetOptions)
  const removed = fixture.symbols.symbols.find(symbol => symbol.id === 'potter-pe-hsw-wall')
  fixture.symbols.symbols = fixture.symbols.symbols.filter(symbol => symbol.id !== removed.id)
  fixture.symbols.digest = await contentDigest(fixture.symbols)
  const { scene, findings } = await buildGenerationSheet(fixture)
  assert.ok(findings.some(finding => finding.code === 'symbol-exact-match-unavailable'))
  assert.equal(scene.layers.find(layer => layer.id === 'devices').elements
    .some(element => element.kind === 'path' && /generic|fallback/i.test(element.sourceId ?? '')), false)
  assert.equal(scene.observations.devices.some(device => device.symbolId === null &&
    device.semantic === removed.semantic && device.mounting === removed.mounting), true)
})

test('missing, corrupt and oversized logos and forbidden branding or status content never silently export', async () => {
  const missing = await input()
  missing.template = await syntheticIdentityTemplate({ logo: null })
  const missingResult = await buildGenerationSheet(missing)
  assert.ok(missingResult.findings.some(finding => finding.code === 'sheet-logo-unavailable'))
  assert.equal(sceneElements(missingResult.scene, 'logo').length, 0)
  await assert.rejects(writeVectorPdf(missingResult.scene, missing.template, missing.generatedAt), /sheet-logo-unavailable/)

  const { input: fixture, scene } = await built()
  const corrupt = structuredClone(fixture.template)
  const bytes = Buffer.from(corrupt.logo.base64, 'base64')
  bytes[0] ^= 0xff
  corrupt.logo.base64 = bytes.toString('base64')
  await assert.rejects(writeVectorPdf(scene, corrupt, fixture.generatedAt), /company-template-png-invalid|company-template-logo-sha256-mismatch/)
  const oversized = structuredClone(fixture.template)
  oversized.logo.base64 = Buffer.alloc(2 * 1024 * 1024 + 1).toString('base64')
  await assert.rejects(writeVectorPdf(scene, oversized, fixture.generatedAt), /company-template-logo-too-large/)

  const forbidden = await input()
  forbidden.template = await syntheticIdentityTemplate({
    companyName: 'First Response', statusWording: 'Reference designer credential',
  })
  const forbiddenResult = await buildGenerationSheet(forbidden)
  assert.ok(forbiddenResult.findings.some(finding => finding.code === 'sheet-forbidden-template-content'))
  assert.doesNotMatch(JSON.stringify(forbiddenResult.scene.layers), /First Response|Reference designer credential/i)
})

test('metadata time, output identity, stale scenes, resource ceilings and unrelated titles are controlled', async () => {
  const { input: fixture, scene } = await built()
  const first = await writeVectorPdf(scene, fixture.template, fixture.generatedAt)
  const later = await writeVectorPdf(scene, fixture.template, '2026-12-20T03:00:01.000Z')
  assert.notEqual(later.sha256, first.sha256)
  assert.notEqual(later.outputDigest, first.outputDigest)
  assert.equal(later.sceneDigest, first.sceneDigest)
  const stale = structuredClone(scene)
  stale.observations.sheet.title = 'Stale changed title'
  await assert.rejects(writeVectorPdf(stale, fixture.template, fixture.generatedAt), /scene.*digest/i)

  const otherInput = await input()
  otherInput.project.name = 'Completely unrelated synthetic project'
  otherInput.sheet = { identifier: 'SYNTHETIC-OTHER', title: 'Other project plan' }
  const other = await buildGenerationSheet(otherInput)
  assert.equal(other.scene.observations.sheet.identifier, 'SYNTHETIC-OTHER')
  assert.equal(other.scene.observations.sheet.title, 'Other project plan')
  assert.doesNotMatch(other.scene.layers.find(layer => layer.id === 'title-branding').elements
    .map(element => element.text ?? '').join(' '), /FA-5|1st Floor Area-N/)

  const oversizedScene = structuredClone(scene)
  oversizedScene.layers.find(layer => layer.id === 'notes').elements.push({
    id: 'oversize-test', kind: 'text', text: 'X'.repeat(2 * 1024 * 1024), at: { x: '0', y: '0' },
    sizePt: '1', rotationDegrees: '0', sourceId: null,
  })
  oversizedScene.digest = await contentDigest(oversizedScene)
  await assert.rejects(writeVectorPdf(oversizedScene, fixture.template, fixture.generatedAt), /scene.*2 MiB/i)
  const oversizedExtraction = await input()
  oversizedExtraction.extraction.serializedBytes = 2 * 1024 * 1024 + 1
  oversizedExtraction.extraction.digest = await contentDigest(oversizedExtraction.extraction)
  await assert.rejects(buildGenerationSheet(oversizedExtraction), /extraction.*2 MiB/i)
})

test('vector PDF integrity independently rejects stale scenes, altered bytes and metadata drift', async t => {
  const { input: fixture, scene } = await built()
  const pdf = await writeVectorPdf(scene, fixture.template, fixture.generatedAt)
  const { verifyVectorPdfIntegrity } = await import('../shared/vectorPdf.ts')
  assert.equal(typeof verifyVectorPdfIntegrity, 'function', 'shared asynchronous PDF integrity verification is missing')
  const cases = [
    ['mutated scene retaining its old digest', () => {
      const changed = structuredClone(scene)
      changed.observations.sheet.title = 'Unsealed adversarial title'
      return [changed, pdf]
    }, 'sheet-scene-digest-mismatch'],
    ['altered PDF bytes retaining metadata', () => {
      const bytes = pdf.bytes.slice()
      bytes[Math.floor(bytes.length / 2)] ^= 1
      return [scene, { ...pdf, bytes }]
    }, 'sheet-pdf-sha256-mismatch'],
    ['truncated PDF bytes retaining metadata', () => [scene, { ...pdf, bytes: pdf.bytes.slice(0, -1) }], 'sheet-pdf-sha256-mismatch'],
    ['wrong raw SHA-256', () => [scene, { ...pdf, sha256: '0'.repeat(64) }], 'sheet-pdf-sha256-mismatch'],
    ['wrong output digest', () => [scene, { ...pdf, outputDigest: '0'.repeat(64) }], 'sheet-pdf-output-digest-mismatch'],
    ['generator version drift', () => [scene, { ...pdf, generatorVersion: 'studio-vector-pdf@forged' }], 'sheet-pdf-generator-version-mismatch'],
    ['pdf-lib version drift', () => [scene, { ...pdf, pdfLibVersion: '0.0.0-forged' }], 'sheet-pdf-lib-version-mismatch'],
  ]
  for (const [name, mutate, code] of cases) {
    await t.test(name, async () => {
      const [changedScene, changedPdf] = mutate()
      const findings = await verifyVectorPdfIntegrity(changedScene, changedPdf)
      assert.ok(findings.some(finding => finding.code === code), `missing ${code}: ${JSON.stringify(findings)}`)
    })
  }
  await t.test('valid exact output control', async () => {
    assert.deepEqual(await verifyVectorPdfIntegrity(scene, pdf), [])
  })
  await t.test('ordinary malformed drift returns a finding instead of throwing', async () => {
    const findings = await verifyVectorPdfIntegrity({ ...scene, layers: null }, pdf)
    assert.ok(findings.some(finding => finding.code === 'sheet-scene-invalid'))
  })
})

const validSheetOptions = {
  families: ['P'], includePowerSupply: false,
  sheetScale: '0.75', sheetWidthPt: 1800, sheetHeightPt: 900,
}
const complexSheetOptions = { families: ['HS', 'S', 'P'], includePowerSupply: true }

async function validGeometryScene() {
  const fixture = await syntheticCompletedSheetInput(validSheetOptions)
  const result = await buildGenerationSheet(fixture)
  return { fixture, scene: structuredClone(result.scene) }
}
async function geometryFindings(scene) {
  const module = await import('../shared/sheetScene.ts')
  assert.equal(typeof module.validateSheetSceneGeometry, 'function', 'comprehensive public scene geometry validation is missing')
  return module.validateSheetSceneGeometry(scene)
}
function element(scene, layerId, predicate) {
  const layer = scene.layers.find(candidate => candidate.id === layerId)
  const found = layer.elements.find(predicate)
  assert.ok(found, `missing ${layerId} test element`)
  return found
}
function translatePath(path, dx = 5000, dy = 5000) {
  for (const command of path.commands) {
    if (command.op === 'close') continue
    for (const point of command.op === 'curve' ? [command.c1, command.c2, command.to] : [command.to]) {
      point.x = String(Number(point.x) + dx)
      point.y = String(Number(point.y) + dy)
    }
  }
}
function expectElementFinding(findings, code, elementId, layerId, boundary) {
  const match = findings.find(finding => finding.code === code &&
    [finding.details?.elementId, finding.details?.firstElementId, finding.details?.secondElementId].includes(elementId) &&
    [finding.details?.layerId, finding.details?.firstLayerId, finding.details?.secondLayerId].includes(layerId) &&
    (!boundary || finding.details?.boundary === boundary))
  assert.ok(match, `missing actionable ${code} for ${layerId}/${elementId}: ${JSON.stringify(findings)}`)
}

test('comprehensive geometry validation accepts a valid seven-layer scene and intentional containment', async () => {
  const { scene } = await validGeometryScene()
  assert.deepEqual(scene.layers.map(layer => layer.id), [
    'architecture', 'rooms-labels', 'circuits', 'devices', 'keyplan-scale', 'title-branding', 'notes',
  ])
  assert.deepEqual(await geometryFindings(scene), [])
})

test('every previously omitted layer and element kind reports physical-page clipping with exact IDs', async t => {
  const cases = [
    ['architecture path including stroke', 'architecture', scene => {
      const path = element(scene, 'architecture', row => row.kind === 'path')
      path.widthPt = '8'
      translatePath(path, -Number(path.commands[0].to.x) - 3, -Number(path.commands[0].to.y))
      return path.id
    }],
    ['architecture text extent', 'architecture', scene => {
      const text = element(scene, 'architecture', row => row.kind === 'text')
      text.at = { x: '2159', y: '100' }
      return text.id
    }],
    ['room label extent', 'rooms-labels', scene => {
      const text = element(scene, 'rooms-labels', row => row.kind === 'text')
      text.at = { x: '10', y: '5' }
      return text.id
    }],
    ['circuit path and stroke', 'circuits', scene => {
      const path = structuredClone(element(scene, 'architecture', row => row.kind === 'path'))
      path.id = 'route-path:synthetic-clipped-circuit'
      path.sourceId = 'synthetic-clipped-circuit'
      path.widthPt = '10'
      scene.layers.find(layer => layer.id === 'circuits').elements.push(path)
      translatePath(path)
      return path.id
    }],
    ['EOL path', 'devices', scene => {
      const path = structuredClone(element(scene, 'devices', row => row.kind === 'path'))
      path.id = 'device-path:synthetic-clipped-eol'
      path.sourceId = 'reference-nac-end-of-line'
      scene.layers.find(layer => layer.id === 'devices').elements.push(path)
      translatePath(path)
      return path.id
    }],
    ['EOL label', 'devices', scene => {
      const label = structuredClone(element(scene, 'devices', row => row.id.startsWith('device-id:')))
      label.id = 'device-id:synthetic-clipped-eol'
      label.text = 'EOL'
      label.at = { x: '2159', y: '100' }
      scene.layers.find(layer => layer.id === 'devices').elements.push(label)
      return label.id
    }],
    ['device settings extent', 'devices', scene => {
      const settings = element(scene, 'devices', row => row.id.startsWith('device-settings:'))
      settings.at = { x: '2100', y: '100' }
      return settings.id
    }],
    ['keyplan path', 'keyplan-scale', scene => {
      const arrow = element(scene, 'keyplan-scale', row => row.id === 'keyplan:north-arrow')
      translatePath(arrow)
      return arrow.id
    }],
    ['title branding text extent', 'title-branding', scene => {
      const title = element(scene, 'title-branding', row => row.id === 'sheet:title')
      title.at = { x: '2159', y: '100' }
      return title.id
    }],
    ['notes text extent', 'notes', scene => {
      const note = element(scene, 'notes', row => row.kind === 'text')
      note.at = { x: '2159', y: '100' }
      return note.id
    }],
    ['logo exact width and height', 'title-branding', scene => {
      const logo = element(scene, 'title-branding', row => row.kind === 'logo')
      logo.at = { x: '2140', y: '3020' }
      logo.widthPt = '30'
      logo.heightPt = '10'
      return logo.id
    }],
  ]
  for (const [name, layerId, mutate] of cases) {
    await t.test(name, async () => {
      const { scene } = await validGeometryScene()
      const elementId = mutate(scene)
      const findings = await geometryFindings(scene)
      expectElementFinding(findings, 'sheet-element-clipped', elementId, layerId, 'physical-page')
    })
  }
})

test('viewport bounds include every plan-layer path and measurable text extent, not only device anchors', async t => {
  await t.test('oversized internally consistent viewport is itself off-page', async () => {
    const { scene } = await validGeometryScene()
    scene.viewport.width = '5000'
    const findings = await geometryFindings(scene)
    expectElementFinding(findings, 'sheet-viewport-off-page', 'sheet-viewport', 'architecture', 'physical-page')
  })
  await t.test('label outside viewport but inside page is clipped', async () => {
    const { scene } = await validGeometryScene()
    const label = element(scene, 'devices', row => row.id.startsWith('device-id:'))
    label.at = { x: String(Number(scene.viewport.x) + Number(scene.viewport.width) - 1), y: '1000' }
    const findings = await geometryFindings(scene)
    expectElementFinding(findings, 'sheet-element-clipped', label.id, 'devices', 'viewport')
  })
  await t.test('rotated text uses all transformed extents', async () => {
    const { scene } = await validGeometryScene()
    const title = element(scene, 'title-branding', row => row.id === 'sheet:title')
    title.at = { x: '2159', y: '100' }
    title.rotationDegrees = '90'
    const findings = await geometryFindings(scene)
    expectElementFinding(findings, 'sheet-element-clipped', title.id, 'title-branding', 'physical-page')
  })
})

test('label, EOL, circuit, room-text and logo collisions are actionable across layer boundaries', async t => {
  const cases = [
    ['device ID and address labels', 'sheet-label-collision', scene => {
      const label = structuredClone(element(scene, 'devices', row => row.id.startsWith('device-id:')))
      label.id = 'device-id:synthetic-independent-label-collision'
      scene.layers.find(layer => layer.id === 'devices').elements.push(label)
      return [label.id, 'devices']
    }],
    ['EOL and device symbols', 'sheet-symbol-collision', scene => {
      const path = structuredClone(element(scene, 'devices', row => row.kind === 'path'))
      path.id = 'device-path:synthetic-eol-collision'
      path.sourceId = 'reference-nac-end-of-line'
      scene.layers.find(layer => layer.id === 'devices').elements.push(path)
      return [path.id, 'devices']
    }],
    ['unrelated circuit and device symbols', 'sheet-symbol-collision', scene => {
      const path = structuredClone(element(scene, 'devices', row => row.kind === 'path'))
      path.id = 'route-path:synthetic-unrelated-collision'
      path.sourceId = 'synthetic-unrelated-route'
      scene.layers.find(layer => layer.id === 'circuits').elements.push(path)
      return [path.id, 'circuits']
    }],
    ['room and architecture text', 'sheet-label-collision', scene => {
      const architecture = element(scene, 'architecture', row => row.kind === 'text')
      const room = element(scene, 'rooms-labels', row => row.kind === 'text')
      room.at = structuredClone(architecture.at)
      return [room.id, 'rooms-labels']
    }],
    ['logo and title extents', 'sheet-element-collision', scene => {
      const title = element(scene, 'title-branding', row => row.id === 'sheet:title')
      const logo = element(scene, 'title-branding', row => row.kind === 'logo')
      logo.at = structuredClone(title.at)
      logo.widthPt = '180'
      logo.heightPt = '90'
      return [logo.id, 'title-branding']
    }],
  ]
  for (const [name, code, mutate] of cases) {
    await t.test(name, async () => {
      const { scene } = await validGeometryScene()
      const [elementId, layerId] = mutate(scene)
      const findings = await geometryFindings(scene)
      expectElementFinding(findings, code, elementId, layerId)
    })
  }
})

const testPoint = (x, y) => ({ x: String(x), y: String(y) })
const testMove = (x, y) => ({ op: 'move', to: testPoint(x, y) })
const testLine = (x, y) => ({ op: 'line', to: testPoint(x, y) })
const testCurve = (c1x, c1y, c2x, c2y, x, y) => ({
  op: 'curve', c1: testPoint(c1x, c1y), c2: testPoint(c2x, c2y), to: testPoint(x, y),
})
function testPath(id, commands, fill = null) {
  return { id, kind: 'path', commands, stroke: '#111111', widthPt: '1', dashPt: [], fill, sourceId: null }
}
function testRectangle(id, x, y, width, height) {
  return testPath(id, [testMove(x, y), testLine(x + width, y), testLine(x + width, y + height),
    testLine(x, y + height), { op: 'close' }])
}
async function isolatedGeometryScene(elements = {}) {
  const { scene } = await validGeometryScene()
  for (const layer of scene.layers) layer.elements = structuredClone(elements[layer.id] ?? [])
  scene.viewport = { x: '0', y: '0', width: '2160', height: '3024', scaleDigest: scene.viewport.scaleDigest }
  scene.observations.devices = []
  scene.observations.routes = []
  return scene
}
function pairFinding(findings, code, first, second) {
  return findings.find(finding => finding.code === code &&
    [finding.details?.firstElementId, finding.details?.secondElementId].includes(first) &&
    [finding.details?.firstElementId, finding.details?.secondElementId].includes(second))
}

test('actual path intersection replaces bounding-box collision guesses', async t => {
  await t.test('disjoint parallel paths are clean', async () => {
    const scene = await isolatedGeometryScene({ architecture: [
      testPath('parallel-a', [testMove(100, 100), testLine(500, 100)]),
      testPath('parallel-b', [testMove(100, 300), testLine(500, 300)]),
    ] })
    assert.deepEqual(await geometryFindings(scene), [])
  })
  await t.test('nested nonintersecting closed paths are clean', async () => {
    const scene = await isolatedGeometryScene({ architecture: [
      testRectangle('outer', 100, 100, 500, 400), testRectangle('inner', 200, 200, 100, 100),
    ] })
    assert.deepEqual(await geometryFindings(scene), [])
  })
  for (const [name, second] of [
    ['crossing', [testMove(300, 50), testLine(300, 350)]],
    ['touching', [testMove(300, 200), testLine(600, 200)]],
  ]) {
    await t.test(`${name} paths collide`, async () => {
      const scene = await isolatedGeometryScene({ architecture: [
        testPath('path-a', [testMove(100, 200), testLine(500, 200)]), testPath('path-b', second),
      ] })
      const findings = await geometryFindings(scene)
      assert.ok(pairFinding(findings, 'sheet-symbol-collision', 'path-a', 'path-b'), JSON.stringify(findings))
    })
  }
  await t.test('only a shared architectural endpoint is an intentional join', async () => {
    const scene = await isolatedGeometryScene({ architecture: [
      testPath('join-a', [testMove(100, 100), testLine(300, 300)]),
      testPath('join-b', [testMove(300, 300), testLine(500, 100)]),
    ] })
    assert.deepEqual(await geometryFindings(scene), [])
  })
  await t.test('a closed architectural corner joins an extension without a false collision', async () => {
    const scene = await isolatedGeometryScene({ architecture: [
      testRectangle('closed-wall', 100, 100, 400, 200),
      testPath('extension', [testMove(500, 300), testLine(500, 400)]),
    ] })
    assert.deepEqual(await geometryFindings(scene), [])
  })
  await t.test('same-path stroke and fill do not create a self collision', async () => {
    const scene = await isolatedGeometryScene({ architecture: [testPath('filled', [
      testMove(100, 100), testCurve(100, 300, 500, 300, 500, 100), { op: 'close' },
    ], '#dddddd')] })
    assert.deepEqual(await geometryFindings(scene), [])
  })
})

test('curve geometry distinguishes nested control boxes, actual intersections and unresolved work', async t => {
  await t.test('nested overlapping control boxes with disjoint curves are clean', async () => {
    const scene = await isolatedGeometryScene({ architecture: [
      testPath('outer-arch', [testMove(100, 400), testCurve(100, 100, 500, 100, 500, 400)]),
      testPath('inner-arch', [testMove(200, 350), testCurve(200, 250, 400, 250, 400, 350)]),
    ] })
    assert.deepEqual(await geometryFindings(scene), [])
  })
  await t.test('actual curve intersections collide', async () => {
    const scene = await isolatedGeometryScene({ architecture: [
      testPath('curve-a', [testMove(100, 100), testCurve(100, 400, 500, 400, 500, 100)]),
      testPath('curve-b', [testMove(100, 400), testCurve(100, 100, 500, 100, 500, 400)]),
    ] })
    const findings = await geometryFindings(scene)
    assert.ok(pairFinding(findings, 'sheet-symbol-collision', 'curve-a', 'curve-b'), JSON.stringify(findings))
  })
  await t.test('curve work exceeding the documented resolution ceiling is actionable', async () => {
    const huge = '100000000000000000000'
    const scene = await isolatedGeometryScene({ architecture: [
      testPath('unresolved-a', [testMove(0, 0), testCurve(huge, huge, huge, 0, 0, 0)]),
      testPath('unresolved-b', [testMove(0, 1), testCurve(huge, huge, huge, 1, 0, 1)]),
    ] })
    const findings = await geometryFindings(scene)
    assert.ok(pairFinding(findings, 'sheet-geometry-unresolved', 'unresolved-a', 'unresolved-b'), JSON.stringify(findings))
  })
})

test('route membership alone never exempts device body crossings', async t => {
  async function routeDeviceScene(routeCommands) {
    const symbolCommands = [
      testMove(-10, 10), testLine(10, 10), testLine(10, -10), testLine(-10, -10), testLine(-10, 10), { op: 'close' },
      testMove(-10, -10), testLine(10, 10), testMove(-10, 10), testLine(0, 16), testLine(10, 10),
    ].map(command => {
      if (command.op === 'close') return command
      for (const point of command.op === 'curve' ? [command.c1, command.c2, command.to] : [command.to]) {
        point.x = String(Number(point.x) + 200)
        point.y = String(Number(point.y) + 220)
      }
      return command
    })
    const device = testPath('device-path:D1', symbolCommands)
    device.sourceId = 'potter-pe-hsw-wall'
    const scene = await isolatedGeometryScene({
      circuits: [testPath('route-path:NAC-1', routeCommands)],
      devices: [device],
    })
    scene.observations.devices.push({ observationId: 'device:D1', semantic: 'wall-horn-strobe', manufacturer: 'Potter',
      model: 'PE-HSW', mounting: 'wall', settings: {}, planAt: testPoint(200, 220), rotationDegrees: '0',
      idLabel: null, address: null, circuitId: 'NAC-1', symbolId: 'potter-pe-hsw-wall', sourceRegion: 'synthetic' })
    scene.observations.routes.push({ observationId: 'route:NAC-1', circuitId: 'NAC-1', kind: 'NAC',
      sourceDeviceObservationIds: ['device:D1'], vertices: routeCommands.filter(command => command.to).map(command => command.to),
      eolObservationId: null, continuationLabels: [], sourceRegion: 'synthetic' })
    return scene
  }
  await t.test('route through the middle of a member device collides', async () => {
    const scene = await routeDeviceScene([testMove(100, 220), testLine(300, 220)])
    const findings = await geometryFindings(scene)
    assert.ok(pairFinding(findings, 'sheet-symbol-collision', 'route-path:NAC-1', 'device-path:D1'), JSON.stringify(findings))
  })
  await t.test('first route termination at the exact device connection is clean', async () => {
    const scene = await routeDeviceScene([testMove(190, 220), testLine(100, 220)])
    assert.deepEqual(await geometryFindings(scene), [])
  })
  await t.test('last route termination at the exact device connection is clean', async () => {
    const scene = await routeDeviceScene([testMove(100, 220), testLine(190, 220)])
    assert.deepEqual(await geometryFindings(scene), [])
  })
  await t.test('an intermediate device anchor or body crossing still collides', async () => {
    const scene = await routeDeviceScene([testMove(100, 220), testLine(190, 220), testLine(300, 220)])
    const findings = await geometryFindings(scene)
    assert.ok(pairFinding(findings, 'sheet-symbol-collision', 'route-path:NAC-1', 'device-path:D1'), JSON.stringify(findings))
  })
})

test('title and revision blocks require substantial overlap while documented containment stays clean', async t => {
  await t.test('overlapping title and revision blocks are actionable', async () => {
    const scene = await isolatedGeometryScene({ 'title-branding': [
      testRectangle('sheet:title-block', 100, 100, 400, 200),
      testRectangle('sheet:revision-block', 100, 250, 400, 200),
    ] })
    const findings = await geometryFindings(scene)
    assert.ok(pairFinding(findings, 'sheet-symbol-collision', 'sheet:title-block', 'sheet:revision-block'), JSON.stringify(findings))
  })
  await t.test('adjacent title and revision blocks remain clean', async () => {
    const scene = await isolatedGeometryScene({ 'title-branding': [
      testRectangle('sheet:title-block', 100, 100, 400, 200),
      testRectangle('sheet:revision-block', 100, 300, 400, 200),
    ] })
    assert.deepEqual(await geometryFindings(scene), [])
  })
  await t.test('border and title/revision containment remain intentional', async () => {
    const scene = await isolatedGeometryScene({ 'title-branding': [
      testRectangle('sheet:border', 20, 20, 2000, 2900),
      testRectangle('sheet:title-block', 100, 100, 400, 200),
      testRectangle('sheet:revision-block', 100, 300, 400, 200),
      { id: 'sheet:title', kind: 'text', text: 'Contained title', at: testPoint(120, 150), sizePt: '18', rotationDegrees: '0', sourceId: null },
    ] })
    assert.deepEqual(await geometryFindings(scene), [])
  })
})

async function adversarialSheetInput() {
  const fixture = await syntheticCompletedSheetInput(validSheetOptions)
  const retained = fixture.project.engineering.placementDecisions[0].content.generationIdentity
  fixture.placements = structuredClone(retained.evidence.placements)
  fixture.equipment.panel = structuredClone(retained.evidence.panel)
  fixture.template = structuredClone(retained.evidence.template)
  return fixture
}
async function resealCallerEvidence(fixture) {
  for (const placement of fixture.placements) {
    const proposal = placement.proposal
    const requirement = proposal.generation.requirements[0]
    const group = proposal.generation.equipment[0]
    proposal.configuration = {
      id: group.configuration.id, revision: group.configuration.revision, digest: group.configuration.digest,
    }
    placement.bindings = placement.deviceIds.map(deviceId => ({
      requirementId: requirement.requirementId, deviceId, package: group.package,
      modelId: group.model.id, modelRevision: group.model.revision,
      configuration: { ...proposal.configuration }, resolverDigest: group.digest,
      sourceReferences: requirement.finding.sourceReferences,
    }))
    proposal.inputDigest = await placementDecisionInputDigest(proposal)
  }
  fixture.identities = await allocateGenerationIdentities({
    project: fixture.baseProject, floorId: fixture.floorId, placements: fixture.placements,
    template: fixture.template, panel: fixture.equipment.panel, seed: fixture.seed,
  })
}
async function expectStaleEvidence(fixture) {
  await assert.rejects(buildGenerationSheet(fixture), error => {
    assert.ok(error?.findings?.some(finding => finding.code === 'sheet-stale-evidence'),
      `expected actionable stale-evidence findings, received ${String(error)}`)
    assert.equal(error.scene, undefined)
    return true
  })
}

test('resealed caller placement, binding and identity mutations cannot bypass retained replayed decisions', async t => {
  const cases = [
    ['requirement semantics', async fixture => {
      const requirement = fixture.placements[0].proposal.generation.requirements[0]
      requirement.definition.requirement.semantic = 'synthetic-forged-sheet-semantic'
      requirement.definition.digest = await contentDigest(requirement.definition)
      requirement.digest = await contentDigest(requirement)
    }],
    ['model identity', async fixture => {
      const placement = fixture.placements[0]
      const group = placement.proposal.generation.equipment[0]
      group.model.model = 'FORGED-SHEET-MODEL'
      group.digest = await contentDigest(group)
    }],
    ['configuration identity', async fixture => {
      const group = fixture.placements[0].proposal.generation.equipment[0]
      group.configuration.label = 'FORGED SHEET CONFIGURATION'
      group.configuration.digest = await contentDigest(group.configuration)
      group.digest = await contentDigest(group)
    }],
    ['equipment binding', async fixture => {
      fixture.placements[0].bindings[0].sourceReferences = ['FORGED caller binding']
      fixture.placements[0].proposal.generation.requirements[0].finding.sourceReferences = ['FORGED caller binding']
    }],
    ['device identity', async fixture => {
      const placement = fixture.placements[0]
      placement.deviceIds[0] = '30000000-0000-4000-8000-000000000098'
      placement.bindings[0].deviceId = placement.deviceIds[0]
    }],
  ]
  for (const [name, mutate] of cases) {
    await t.test(name, async () => {
      const fixture = await adversarialSheetInput()
      await mutate(fixture)
      await resealCallerEvidence(fixture)
      await expectStaleEvidence(fixture)
    })
  }
  for (const [name, mutate] of [
    ['label', fixture => {
      const deviceId = fixture.placements[0].deviceIds[0]
      fixture.identities.labels[deviceId] = 'FORGED-LABEL'
    }],
    ['address', fixture => {
      const deviceId = fixture.placements[0].deviceIds[0]
      const assignment = fixture.identities.addresses.find(row => row.deviceId === deviceId)
      assignment.address = assignment.address === null ? 1 : assignment.address + 1
      assignment.basis = 'documented-addressable'
    }],
  ]) {
    await t.test(`resealed ${name}`, async () => {
      const fixture = await adversarialSheetInput()
      mutate(fixture)
      fixture.identities.digest = await contentDigest(fixture.identities)
      await expectStaleEvidence(fixture)
    })
  }
})

test('caller detection, review, scale and retained snapshot resealing fail before observations or a scene seal', async t => {
  for (const [name, mutate] of [
    ['detection', async fixture => {
      fixture.detection.rooms[0].confidence = 'FORGED DETECTION CONTEXT'
      fixture.detection.rooms[0].digest = await contentDigest(fixture.detection.rooms[0])
      fixture.detection.digest = await contentDigest(fixture.detection)
    }],
    ['review', async fixture => {
      fixture.review.rooms[0].displayLabel = 'FORGED REVIEW LABEL'
      fixture.review.digest = await contentDigest(fixture.review)
    }],
    ['scale', async fixture => {
      fixture.scale.correctedText = 'FORGED SCALE CONTEXT'
      fixture.scale.digest = await contentDigest(fixture.scale)
    }],
    ['retained replay', async fixture => {
      const envelope = fixture.project.engineering.placementDecisions[0]
      envelope.content.placementInputs.generation.review.displayLabel = 'FORGED RETAINED REVIEW'
      envelope.content.generation = envelope.content.placementInputs.generation
      envelope.digest = await contentDigest(envelope)
    }],
  ]) {
    await t.test(name, async () => {
      const fixture = await syntheticCompletedSheetInput(validSheetOptions)
      await mutate(fixture)
      await expectStaleEvidence(fixture)
    })
  }
  const valid = await syntheticCompletedSheetInput(validSheetOptions)
  const result = await buildGenerationSheet(valid)
  assert.ok(result.scene.digest)
  assert.deepEqual(result.findings, [])
})
