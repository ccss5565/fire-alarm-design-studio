import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { PDFDocument } from 'pdf-lib'
import { buildGenerationSheet, sceneToReferenceObservations } from '../shared/sheetScene.ts'
import { writeVectorPdf } from '../shared/vectorPdf.ts'
import { contentDigest } from '../shared/canonical.ts'
import { syntheticCompletedSheetInput, syntheticIdentityTemplate } from './fixtures/plan-generation.mjs'

let baseFixture
async function input(options) {
  if (options !== undefined) return syntheticCompletedSheetInput(options)
  baseFixture ??= syntheticCompletedSheetInput()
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
  const { input: fixture, scene } = await built()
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
  const { input: fixture, scene } = await built()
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

test('scale mismatch, clipping, collisions and non-cardinal rotations are reported without moving devices', async () => {
  const mismatch = await input()
  mismatch.scale.ratioDenominator = { numerator: '48', denominator: '1' }
  mismatch.scale.digest = await contentDigest(mismatch.scale)
  const mismatched = await buildGenerationSheet(mismatch)
  assert.ok(mismatched.findings.some(finding => finding.code === 'sheet-scale-mismatch'))

  const clippedInput = await input()
  const clippedDevice = clippedInput.project.floors.find(floor => floor.id === clippedInput.floorId).devices[0]
  clippedDevice.at = { x: 10000, y: 10000 }
  const clipped = await buildGenerationSheet(clippedInput)
  assert.ok(clipped.findings.some(finding => finding.code === 'sheet-element-clipped'))
  assert.equal(clipped.scene.observations.devices.find(row => row.observationId === `device:${clippedDevice.id}`).planAt.x, '10000')

  const collisionInput = await input()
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
  const fixture = await input()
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
