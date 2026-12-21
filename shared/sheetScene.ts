import Decimal from 'decimal.js'
import { z } from 'zod'
import { canonicalize, contentDigest } from './canonical.ts'
import { configurationConditions } from './catalog.ts'
import { verifyCompanyTemplate, type CompanyTemplate } from './companyTemplate.ts'
import { projectSchema, type Project } from './design.ts'
import type { GenerationElectricalResult } from './generationElectrical.ts'
import type { allocateGenerationIdentities } from './generationIdentity.ts'
import type { GeneratedPlacement } from './generationPlacement.ts'
import type { GenerationRouteEvidence } from './generationRouting.ts'
import { normalizeDecimalText, type PlanPoint } from './planGeneration.ts'
import type { ConfirmedPlanScale } from './planScale.ts'
import type { PlacementFinding } from './placement.ts'
import type { ReferenceObservationSet } from './referenceComparison.ts'
import type { RoomDetectionResult } from './roomDetection.ts'
import type { RoomReviewState } from './roomInference.ts'
import {
  resolveSheetSymbol,
  verifySymbolRegistry,
  type SheetSymbolRegistry,
  type SymbolPathCommand,
} from './sheetSymbols.ts'
import type { VectorExtraction } from './vectorPlan.ts'

export type SheetElement =
  | { id: string; kind: 'path'; commands: SymbolPathCommand[]; stroke: string; widthPt: string; dashPt: string[]; fill: string | null; sourceId: string | null }
  | { id: string; kind: 'text'; text: string; at: PlanPoint; sizePt: string; rotationDegrees: string; sourceId: string | null }
  | { id: string; kind: 'logo'; at: PlanPoint; widthPt: string; heightPt: string; sha256: string; base64: string }
export type SheetLayerId = 'architecture' | 'rooms-labels' | 'circuits' | 'devices' | 'keyplan-scale' | 'title-branding' | 'notes'
export type SheetScene = {
  algorithm: 'studio-sheet-scene@1'
  widthPt: '2160'
  heightPt: '3024'
  viewport: { x: string; y: string; width: string; height: string; scaleDigest: string }
  layers: { id: SheetLayerId; elements: SheetElement[] }[]
  observations: ReferenceObservationSet
  digest: string
}
export type GenerationSheetInput = {
  project: Project
  floorId: string
  extraction: VectorExtraction
  detection: RoomDetectionResult
  review: RoomReviewState
  scale: ConfirmedPlanScale
  placements: GeneratedPlacement[]
  identities: Awaited<ReturnType<typeof allocateGenerationIdentities>>
  routes: GenerationRouteEvidence[]
  electrical: GenerationElectricalResult
  template: CompanyTemplate
  symbols: SheetSymbolRegistry
  sheet: { identifier: string; title: string }
  generatedAt: string
}

const ExactDecimal = Decimal.clone({ precision: 60, toExpNeg: -1000, toExpPos: 1000 })
const decimal = (value: Decimal | string | number) => new ExactDecimal(value)
const compare = (left: string, right: string) => left < right ? -1 : left > right ? 1 : 0
const byId = <T extends { id: string }>(left: T, right: T) => compare(left.id, right.id)
const layerIds: SheetLayerId[] = ['architecture', 'rooms-labels', 'circuits', 'devices', 'keyplan-scale', 'title-branding', 'notes']
const MAX_EXTRACTION_BYTES = 2 * 1024 * 1024
const MAX_SCENE_BYTES = 2 * 1024 * 1024

function fixed(value: Decimal | string | number): string {
  const result = decimal(value)
  return (result.isZero() ? ExactDecimal(0) : result).toFixed(6)
}
function exactPoint(point: { x: string | number; y: string | number }): PlanPoint {
  return { x: normalizeDecimalText(point.x), y: normalizeDecimalText(point.y) }
}
function finding(code: string, message: string, details?: Record<string, string>): PlacementFinding {
  return { code, message, ...(details ? { details } : {}) }
}
function color(rgb: [string, string, string]): string {
  return '#' + rgb.map(component => Math.max(0, Math.min(255, Math.round(Number(component) * 255)))
    .toString(16).padStart(2, '0')).join('')
}
function move(to: PlanPoint): SymbolPathCommand { return { op: 'move', to } }
function line(to: PlanPoint): SymbolPathCommand { return { op: 'line', to } }
function close(): SymbolPathCommand { return { op: 'close' } }
function text(id: string, value: string, at: PlanPoint, size = '12', rotation = '0', sourceId: string | null = null): SheetElement {
  return { id, kind: 'text', text: value, at, sizePt: fixed(size), rotationDegrees: fixed(rotation), sourceId }
}
function rectangleCommands(x: string, y: string, width: string, height: string): SymbolPathCommand[] {
  const right = fixed(decimal(x).plus(width))
  const bottom = fixed(decimal(y).plus(height))
  return [move({ x: fixed(x), y: fixed(y) }), line({ x: right, y: fixed(y) }),
    line({ x: right, y: bottom }), line({ x: fixed(x), y: bottom }), close()]
}

const requiredText = z.string().min(1).refine(value => value.trim() === value, 'Expected text without surrounding whitespace.')
const nullableText = requiredText.nullable()
const sha256 = z.string().regex(/^[a-f0-9]{64}$/)
const decimalText = z.string().refine(value => {
  try { normalizeDecimalText(value); return true } catch { return false }
}, 'Expected a normalized finite decimal.')
const pointSchema = z.strictObject({ x: decimalText, y: decimalText })
const commandSchema: z.ZodType<SymbolPathCommand> = z.discriminatedUnion('op', [
  z.strictObject({ op: z.enum(['move', 'line']), to: pointSchema }),
  z.strictObject({ op: z.literal('curve'), c1: pointSchema, c2: pointSchema, to: pointSchema }),
  z.strictObject({ op: z.literal('close') }),
])
const elementSchema: z.ZodType<SheetElement> = z.discriminatedUnion('kind', [
  z.strictObject({
    id: requiredText, kind: z.literal('path'), commands: z.array(commandSchema).min(1),
    stroke: z.string().regex(/^#[a-f0-9]{6}$/), widthPt: decimalText, dashPt: z.array(decimalText),
    fill: z.string().regex(/^#[a-f0-9]{6}$/).nullable(), sourceId: requiredText.nullable(),
  }),
  z.strictObject({
    id: requiredText, kind: z.literal('text'), text: z.string(), at: pointSchema,
    sizePt: decimalText, rotationDegrees: decimalText, sourceId: requiredText.nullable(),
  }),
  z.strictObject({
    id: requiredText, kind: z.literal('logo'), at: pointSchema, widthPt: decimalText,
    heightPt: decimalText, sha256, base64: z.base64(),
  }),
])
const observationSchema: z.ZodType<ReferenceObservationSet> = z.strictObject({
  sourceSha256: sha256,
  page: z.int().min(1),
  sheet: z.strictObject({
    widthPt: decimalText, heightPt: decimalText, identifier: requiredText, title: requiredText,
    keyplan: nullableText, graphicScale: nullableText,
  }),
  landmarks: z.array(z.strictObject({
    id: requiredText, sourcePlanAt: pointSchema, referenceAt: pointSchema, sourceRegion: requiredText,
  })),
  devices: z.array(z.strictObject({
    observationId: requiredText, semantic: requiredText, manufacturer: nullableText, model: nullableText,
    mounting: nullableText, settings: z.record(z.string(), z.string()), planAt: pointSchema,
    rotationDegrees: decimalText, idLabel: nullableText, address: nullableText, circuitId: nullableText,
    symbolId: nullableText, sourceRegion: requiredText,
  })),
  routes: z.array(z.strictObject({
    observationId: requiredText, circuitId: requiredText, kind: z.enum(['NAC', 'SLC', 'P-Link', 'other']),
    sourceDeviceObservationIds: z.array(requiredText), vertices: z.array(pointSchema),
    eolObservationId: nullableText, continuationLabels: z.array(z.string()), sourceRegion: requiredText,
  })),
  text: z.array(z.strictObject({ id: requiredText, value: z.string(), region: requiredText })),
})
export const sheetSceneSchema: z.ZodType<SheetScene> = z.strictObject({
  algorithm: z.literal('studio-sheet-scene@1'), widthPt: z.literal('2160'), heightPt: z.literal('3024'),
  viewport: z.strictObject({ x: decimalText, y: decimalText, width: decimalText, height: decimalText, scaleDigest: sha256 }),
  layers: z.array(z.strictObject({ id: z.enum(layerIds as [SheetLayerId, ...SheetLayerId[]]), elements: z.array(elementSchema) })).length(7),
  observations: observationSchema,
  digest: sha256,
})

export function sceneToReferenceObservations(scene: SheetScene): ReferenceObservationSet {
  const observations = observationSchema.parse(scene.observations)
  const deviceIds = new Set(observations.devices.map(device => device.observationId))
  if (deviceIds.size !== observations.devices.length) throw new Error('Generated observation device IDs must be unique.')
  for (const route of observations.routes) {
    for (const id of [...route.sourceDeviceObservationIds, ...(route.eolObservationId ? [route.eolObservationId] : [])]) {
      if (!deviceIds.has(id)) throw new Error(`Generated route references a missing device observation: ${id}`)
    }
  }
  return structuredClone(observations)
}

export async function buildGenerationSheet(input: GenerationSheetInput): Promise<{ scene: SheetScene; findings: PlacementFinding[] }> {
  const project = projectSchema.parse(input.project)
  const floor = project.floors.find(candidate => candidate.id === input.floorId)
  if (!floor) throw new Error('The generation sheet floor is unavailable.')
  if (!input.sheet.identifier.trim() || !input.sheet.title.trim()) throw new Error('A configured sheet identifier and title are required.')
  if (input.extraction.serializedBytes > MAX_EXTRACTION_BYTES ||
      new TextEncoder().encode(JSON.stringify(input.extraction)).byteLength > MAX_EXTRACTION_BYTES) {
    throw new Error('Serialized vector extraction exceeds the 2 MiB sheet limit.')
  }
  for (const [label, record] of [['extraction', input.extraction], ['detection', input.detection],
    ['review', input.review], ['scale', input.scale]] as const) {
    if (await contentDigest(record) !== record.digest) throw new Error(`Generation sheet ${label} evidence has a stale digest.`)
  }
  const templateFindings = await verifyCompanyTemplate(input.template)
  if (templateFindings.length) throw new Error(`Generation sheet template is invalid: ${templateFindings.join(',')}`)
  const symbolFindings = await verifySymbolRegistry(input.symbols)
  if (symbolFindings.length) throw new Error(`Generation sheet symbol registry is invalid: ${symbolFindings.join(',')}`)
  for (const route of input.routes) {
    if (await contentDigest(route) !== route.digest) throw new Error('Generation sheet route evidence has a stale digest.')
  }

  const findings: PlacementFinding[] = []
  for (const row of input.identities.findings) findings.push(row)
  for (const row of input.electrical.findings) findings.push(finding(row.code, row.message))
  if (input.detection.rooms.some(room => room.sourceSha256 !== input.extraction.source.sha256)) {
    findings.push(finding('sheet-source-mismatch', 'Architectural extraction and reviewed rooms must retain the same source SHA-256.'))
  }
  const feetPerPoint = decimal(input.scale.planFeetPerPdfPoint.numerator).div(input.scale.planFeetPerPdfPoint.denominator)
  const inchesPerFoot = decimal(input.scale.paperInchesPerPlanFoot.numerator).div(input.scale.paperInchesPerPlanFoot.denominator)
  const scale = feetPerPoint.times(inchesPerFoot).times(72)
  const expectedRatio = ExactDecimal(12).div(inchesPerFoot)
  const actualRatio = decimal(input.scale.ratioDenominator.numerator).div(input.scale.ratioDenominator.denominator)
  if (!expectedRatio.eq(actualRatio)) {
    findings.push(finding('sheet-scale-mismatch', 'The confirmed scale ratio does not agree with the plan-to-paper transform.'))
  }
  if (!scale.isPositive() || !scale.isFinite()) throw new Error('The generation sheet scale must be finite and positive.')
  const viewport = {
    x: fixed(72), y: fixed(720),
    width: fixed(scale.times(input.extraction.source.widthPt)),
    height: fixed(scale.times(input.extraction.source.heightPt)),
    scaleDigest: input.scale.digest,
  }
  const sheetPoint = (point: PlanPoint): PlanPoint => ({
    x: fixed(decimal(viewport.x).plus(decimal(point.x).times(scale))),
    y: fixed(decimal(viewport.y).plus(decimal(point.y).times(scale))),
  })
  const transformCommands = (commands: SymbolPathCommand[], origin: PlanPoint = { x: '0', y: '0' }, rotation = 0): SymbolPathCommand[] => {
    const transformPoint = (point: PlanPoint) => {
      const x = decimal(point.x), y = decimal(point.y)
      const rotated = rotation === 90 ? { x: y.neg(), y: x } : rotation === 180 ? { x: x.neg(), y: y.neg() }
        : rotation === 270 ? { x: y, y: x.neg() } : { x, y }
      return sheetPoint({ x: fixed(decimal(origin.x).plus(rotated.x)), y: fixed(decimal(origin.y).plus(rotated.y)) })
    }
    return commands.map(command => command.op === 'close' ? close()
      : command.op === 'curve' ? { op: 'curve', c1: transformPoint(command.c1), c2: transformPoint(command.c2), to: transformPoint(command.to) }
        : { op: command.op, to: transformPoint(command.to) })
  }
  const layers = Object.fromEntries(layerIds.map(id => [id, [] as SheetElement[]])) as Record<SheetLayerId, SheetElement[]>
  const excludedText = new Set(input.detection.rooms.flatMap(room => [
    ...room.labelTextIds, ...room.openings.flatMap(opening => opening.sourceTextIds),
  ]))
  for (const path of input.extraction.paths) {
    layers.architecture.push({
      id: `architecture-path:${path.id}`, kind: 'path', commands: transformCommands(path.planCommands),
      stroke: color(path.stroke.colorRgb), widthPt: fixed(decimal(path.stroke.widthPt).times(scale).abs()),
      dashPt: path.stroke.dashPt.map(value => fixed(decimal(value).times(scale).abs())),
      fill: path.paint === 'stroke' ? null : '#dddddd', sourceId: path.id,
    })
  }
  for (const item of input.extraction.text) {
    if (excludedText.has(item.id)) continue
    layers.architecture.push(text(`architecture-text:${item.id}`, item.text, sheetPoint(item.planPosition),
      fixed(decimal(item.sizePt).times(scale).abs()), item.orientationDegrees, item.id))
  }
  const reviewed = new Map(input.review.rooms.map(room => [room.detectionId, room]))
  for (const room of input.detection.rooms) {
    const review = reviewed.get(room.detectionId)
    if (review?.state !== 'confirmed') continue
    const count = room.polygon.length
    if (!count) continue
    const center = room.polygon.reduce((sum, point) => ({
      x: sum.x.plus(point.x), y: sum.y.plus(point.y),
    }), { x: ExactDecimal(0), y: ExactDecimal(0) })
    layers['rooms-labels'].push(text(`room-label:${room.detectionId}`, review.displayLabel,
      sheetPoint({ x: fixed(center.x.div(count)), y: fixed(center.y.div(count)) }), '14', '0', room.detectionId))
  }

  const observations: ReferenceObservationSet = {
    sourceSha256: input.extraction.source.sha256,
    page: input.extraction.source.page,
    sheet: {
      widthPt: '2160', heightPt: '3024', identifier: input.sheet.identifier, title: input.sheet.title,
      keyplan: floor.name,
      graphicScale: `${input.scale.paperInchesPerPlanFoot.numerator}/${input.scale.paperInchesPerPlanFoot.denominator}" = 1'-0" (1:${actualRatio.toFixed()})`,
    },
    landmarks: [], devices: [], routes: [], text: [],
  }
  const landmarkKeys = new Set<string>()
  for (const path of input.extraction.paths) {
    for (const [index, command] of path.planCommands.entries()) {
      if (command.op === 'close' || command.op === 'curve') continue
      const sourcePlanAt = exactPoint(command.to)
      const key = canonicalize(sourcePlanAt)
      if (landmarkKeys.has(key)) continue
      landmarkKeys.add(key)
      observations.landmarks.push({
        id: `landmark:${path.id}:${index}`, sourcePlanAt, referenceAt: sheetPoint(sourcePlanAt),
        sourceRegion: `generated:architecture:${path.id}`,
      })
      if (observations.landmarks.length >= 32) break
    }
    if (observations.landmarks.length >= 32) break
  }

  for (const route of [...input.routes].sort((left, right) => compare(left.routeId, right.routeId))) {
    const style = input.symbols.circuitStyles[route.kind]
    layers.circuits.push({
      id: `route-path:${route.routeId}`, kind: 'path',
      commands: route.orderedVertices.map((point, index) => index === 0 ? move(sheetPoint(point)) : line(sheetPoint(point))),
      stroke: color(style.colorRgb), widthPt: fixed(style.widthPt), dashPt: style.dashPt.map(fixed), fill: null,
      sourceId: route.routeId,
    })
    if (route.orderedVertices.length) {
      layers.circuits.push(text(`route-label:${route.routeId}`, route.routeId,
        sheetPoint(route.orderedVertices[0]), '8', '0', route.routeId))
    }
    observations.routes.push({
      observationId: `route:${route.routeId}`, circuitId: route.routeId, kind: route.kind,
      sourceDeviceObservationIds: [...route.sourceDeviceIds, ...route.targetDeviceIds].map(id => `device:${id}`).sort(compare),
      vertices: route.orderedVertices.map(exactPoint),
      eolObservationId: route.eolDeviceId ? `device:${route.eolDeviceId}` : null,
      continuationLabels: [], sourceRegion: `generated:route:${route.routeId}`,
    })
  }

  const placementByDevice = new Map<string, GeneratedPlacement>()
  for (const placement of input.placements) for (const deviceId of placement.deviceIds) placementByDevice.set(deviceId, placement)
  const addressByDevice = new Map(input.identities.addresses.map(row => [row.deviceId, row.address]))
  for (const device of [...floor.devices].sort((left, right) => compare(left.id, right.id))) {
    const placement = placementByDevice.get(device.id)
    const requirement = placement?.proposal.generation.requirements[0]
    const group = placement?.proposal.generation.equipment[0]
    if (!placement || !requirement || !group) {
      findings.push(finding('sheet-device-evidence-unavailable', 'A generated device requires exact placement and equipment evidence.', { deviceId: device.id }))
      continue
    }
    const symbol = resolveSheetSymbol({
      registry: input.symbols, semantic: requirement.definition.requirement.semantic,
      mounting: requirement.definition.requirement.mounting,
      manufacturer: group.model.manufacturer, model: group.model.model,
    })
    const unavailable = 'finding' in symbol
    if (unavailable) findings.push(finding('symbol-exact-match-unavailable',
      'No exact reviewed symbol matches this generated device; no generic symbol was substituted.', { deviceId: device.id }))
    const cardinal = [0, 90, 180, 270].includes(device.angle)
    if (!cardinal) findings.push(finding('sheet-device-rotation-unsupported',
      'Sheet symbols require an exact cardinal rotation; the device was not rotated to fit.', { deviceId: device.id }))
    const circuitId = device.load?.nac ?? device.load?.slc ?? device.load?.pLink ?? null
    const settings = configurationConditions(group.configuration) ?? {}
    const assignedAddress = addressByDevice.get(device.id)
    observations.devices.push({
      observationId: `device:${device.id}`, semantic: requirement.definition.requirement.semantic,
      manufacturer: group.model.manufacturer, model: group.model.model,
      mounting: requirement.definition.requirement.mounting, settings: { ...settings },
      planAt: exactPoint(device.at), rotationDegrees: String(device.angle),
      idLabel: input.identities.labels[device.id] ?? null,
      address: assignedAddress === undefined || assignedAddress === null ? null : String(assignedAddress),
      circuitId, symbolId: unavailable ? null : symbol.id, sourceRegion: `generated:device:${device.id}`,
    })
    const anchor = exactPoint(device.at)
    const at = sheetPoint(anchor)
    if (!unavailable && cardinal) {
      layers.devices.push({
        id: `device-path:${device.id}`, kind: 'path', commands: transformCommands(symbol.commands, anchor, device.angle),
        stroke: '#111111', widthPt: fixed(symbol.strokes[0]?.widthPt ?? '1'),
        dashPt: (symbol.strokes[0]?.dashPt ?? []).map(fixed), fill: symbol.fills[0] ?? null, sourceId: symbol.id,
      })
      symbol.labels.forEach((label, index) => {
        const commands = transformCommands([move(label.at)], anchor, device.angle)
        const position = commands[0].op === 'move' ? commands[0].to : at
        layers.devices.push(text(`device-symbol-label:${device.id}:${index}`, label.text, position,
          fixed(decimal(label.sizePt).times(scale)), symbol.rotation === 'plan-angle' ? String(device.angle) : '0', symbol.id))
      })
    }
    const label = input.identities.labels[device.id]
    if (label) layers.devices.push(text(`device-id:${device.id}`, label,
      { x: fixed(decimal(at.x).plus(16)), y: fixed(decimal(at.y).minus(16)) }, '10', '0', unavailable ? null : symbol.id))
    const address = addressByDevice.get(device.id)
    if (address !== undefined && address !== null) layers.devices.push(text(`device-address:${device.id}`, `Address ${address}`,
      { x: fixed(decimal(at.x).plus(16)), y: fixed(decimal(at.y).minus(4)) }, '8', '0', unavailable ? null : symbol.id))
    const settingText = Object.entries(settings).sort(([left], [right]) => compare(left, right)).map(([key, value]) => `${key}=${value}`).join('; ')
    if (settingText) layers.devices.push(text(`device-settings:${device.id}`, settingText,
      { x: fixed(decimal(at.x).plus(16)), y: fixed(decimal(at.y).plus(12)) }, '6', '0', unavailable ? null : symbol.id))
  }

  const eolSymbol = input.symbols.symbols.find(symbol => symbol.id === 'reference-nac-end-of-line')
  for (const route of input.routes) {
    if (!route.eolDeviceId) continue
    const at = route.orderedVertices.at(-1)
    if (!eolSymbol || !at) {
      findings.push(finding('symbol-exact-match-unavailable', 'The reviewed EOL symbol or route endpoint is unavailable.', { routeId: route.routeId }))
      continue
    }
    layers.devices.push({
      id: `device-path:${route.eolDeviceId}`, kind: 'path', commands: transformCommands(eolSymbol.commands, at),
      stroke: '#111111', widthPt: fixed(eolSymbol.strokes[0]?.widthPt ?? '1'), dashPt: [], fill: null,
      sourceId: eolSymbol.id,
    })
    const labelAt = sheetPoint(at)
    layers.devices.push(text(`device-id:${route.eolDeviceId}`, 'EOL',
      { x: fixed(decimal(labelAt.x).plus(8)), y: fixed(decimal(labelAt.y).minus(8)) }, '7', '0', eolSymbol.id))
    observations.devices.push({
      observationId: `device:${route.eolDeviceId}`, semantic: 'end-of-line', manufacturer: null, model: null,
      mounting: 'not-applicable', settings: {}, planAt: exactPoint(at), rotationDegrees: '0', idLabel: 'EOL', address: null,
      circuitId: route.routeId, symbolId: eolSymbol.id, sourceRegion: `generated:eol:${route.routeId}`,
    })
  }

  layers['keyplan-scale'].push(text('keyplan:floor', floor.name, { x: fixed(72), y: fixed(624) }, '16'))
  layers['keyplan-scale'].push(text('keyplan:north', 'N', { x: fixed(1332), y: fixed(84) }, '18'))
  layers['keyplan-scale'].push({
    id: 'keyplan:north-arrow', kind: 'path', commands: [
      move({ x: fixed(1328), y: fixed(120) }), line({ x: fixed(1336), y: fixed(92) }),
      line({ x: fixed(1344), y: fixed(120) }), close(),
    ], stroke: '#111111', widthPt: fixed(1.5), dashPt: [], fill: null, sourceId: null,
  })
  layers['keyplan-scale'].push(text('keyplan:graphic-scale', observations.sheet.graphicScale ?? '',
    { x: fixed(72), y: fixed(660) }, '14'))
  layers['keyplan-scale'].push({
    id: 'keyplan:graphic-scale-line', kind: 'path', commands: [
      move({ x: fixed(72), y: fixed(680) }), line({ x: fixed(decimal(72).plus(scale.times(10))), y: fixed(680) }),
    ], stroke: '#111111', widthPt: fixed(2), dashPt: [], fill: null, sourceId: null,
  })

  const forbidden = /first response|reference[ ._-]*designer|designer credential/i
  const forbiddenContent = forbidden.test(input.template.companyName) || input.template.contactLines.some(line => forbidden.test(line)) ||
    forbidden.test(input.template.statusWording) || input.template.notes.some(note => forbidden.test(note))
  if (forbiddenContent) findings.push(finding('sheet-forbidden-template-content',
    'Forbidden reference branding, designer credentials, or status residue was excluded from the sheet.'))
  const inset = input.template.sheet.borderInsetPt
  layers['title-branding'].push({
    id: 'sheet:border', kind: 'path',
    commands: rectangleCommands(inset, inset, fixed(decimal(2160).minus(decimal(inset).times(2))),
      fixed(decimal(3024).minus(decimal(inset).times(2)))),
    stroke: '#111111', widthPt: fixed(2), dashPt: [], fill: null, sourceId: null,
  })
  for (const [id, block] of [['title', input.template.titleBlock], ['revision', input.template.revisionBlock]] as const) {
    layers['title-branding'].push({
      id: `sheet:${id}-block`, kind: 'path', commands: rectangleCommands(block.x, block.y, block.width, block.height),
      stroke: '#111111', widthPt: fixed(1), dashPt: [], fill: null, sourceId: null,
    })
  }
  const titleAt = { x: fixed(decimal(input.template.titleBlock.x).plus(12)), y: fixed(decimal(input.template.titleBlock.y).plus(32)) }
  layers['title-branding'].push(text('sheet:title', input.sheet.title, titleAt, '18'))
  layers['title-branding'].push(text('sheet:identifier', input.sheet.identifier,
    { x: titleAt.x, y: fixed(decimal(titleAt.y).plus(36)) }, '24'))
  layers['title-branding'].push(text('sheet:generated-at', input.generatedAt,
    { x: fixed(decimal(input.template.revisionBlock.x).plus(12)), y: fixed(decimal(input.template.revisionBlock.y).plus(28)) }, '10'))
  layers['title-branding'].push(text('sheet:revision', `Template revision ${input.template.revision}`,
    { x: fixed(decimal(input.template.revisionBlock.x).plus(12)), y: fixed(decimal(input.template.revisionBlock.y).plus(52)) }, '10'))
  if (!forbiddenContent) {
    layers['title-branding'].push(text('brand:company', input.template.companyName,
      { x: titleAt.x, y: fixed(decimal(titleAt.y).plus(76)) }, '14'))
    input.template.contactLines.forEach((line, index) => layers['title-branding'].push(text(`brand:contact:${index}`, line,
      { x: titleAt.x, y: fixed(decimal(titleAt.y).plus(100 + index * 16)) }, '10')))
    if (input.template.logo) {
      const logo = input.template.logo
      const width = decimal(180)
      const height = width.times(logo.heightPx).div(logo.widthPx)
      layers['title-branding'].push({
        id: 'brand:logo', kind: 'logo',
        at: { x: fixed(decimal(input.template.titleBlock.x).plus(input.template.titleBlock.width).minus(width).minus(12)),
          y: fixed(decimal(input.template.titleBlock.y).plus(12)) },
        widthPt: fixed(width), heightPt: fixed(height), sha256: logo.sha256, base64: logo.base64,
      })
    } else findings.push(finding('sheet-logo-unavailable', 'The active company template has no validated logo.'))
    input.template.notes.forEach((note, index) => layers.notes.push(text(`note:${index}`, note,
      { x: fixed(72), y: fixed(2800 + index * 18) }, '10')))
  } else if (!input.template.logo) findings.push(finding('sheet-logo-unavailable', 'The active company template has no validated logo.'))
  input.routes.forEach((route, index) => layers.notes.push(text(`note:route-length:${route.routeId}`,
    `Circuit ${route.routeId}: exact length ${route.exactLengthFeet} ft.`,
    { x: fixed(72), y: fixed(2880 + index * 16) }, '8', '0', route.routeId)))

  for (const layer of layers ? Object.values(layers) : []) layer.sort(byId)
  for (const layerId of layerIds) {
    for (const element of layers[layerId]) {
      if (element.kind === 'text') observations.text.push({
        id: element.id, value: element.text, region: `${layerId}:${element.sourceId ?? 'generated'}`,
      })
    }
  }
  observations.landmarks.sort(byId)
  observations.devices.sort((left, right) => compare(left.observationId, right.observationId))
  observations.routes.sort((left, right) => compare(left.observationId, right.observationId))
  observations.text.sort(byId)

  function pathBounds(element: Extract<SheetElement, { kind: 'path' }>) {
    const points = element.commands.flatMap(command => command.op === 'close' ? []
      : command.op === 'curve' ? [command.c1, command.c2, command.to] : [command.to])
    return {
      minX: Decimal.min(...points.map(point => decimal(point.x))), maxX: Decimal.max(...points.map(point => decimal(point.x))),
      minY: Decimal.min(...points.map(point => decimal(point.y))), maxY: Decimal.max(...points.map(point => decimal(point.y))),
    }
  }
  const devicePaths = layers.devices.filter((element): element is Extract<SheetElement, { kind: 'path' }> =>
    element.kind === 'path' && element.sourceId !== 'reference-nac-end-of-line')
  for (const element of devicePaths) {
    const bounds = pathBounds(element)
    if (bounds.minX.lt(viewport.x) || bounds.minY.lt(viewport.y) ||
        bounds.maxX.gt(decimal(viewport.x).plus(viewport.width)) || bounds.maxY.gt(decimal(viewport.y).plus(viewport.height))) {
      findings.push(finding('sheet-element-clipped', 'A generated device extends outside the sheet viewport; its position was not changed.', { elementId: element.id }))
    }
  }
  const overlaps = (left: ReturnType<typeof pathBounds>, right: ReturnType<typeof pathBounds>) =>
    left.minX.lt(right.maxX) && left.maxX.gt(right.minX) && left.minY.lt(right.maxY) && left.maxY.gt(right.minY)
  for (let first = 0; first < devicePaths.length; first += 1) {
    for (let second = first + 1; second < devicePaths.length; second += 1) {
      if (overlaps(pathBounds(devicePaths[first]), pathBounds(devicePaths[second]))) {
        findings.push(finding('sheet-symbol-collision', 'Generated device symbols overlap; neither device was moved.', {
          firstElementId: devicePaths[first].id, secondElementId: devicePaths[second].id,
        }))
      }
    }
  }
  const labels = layers.devices.filter((element): element is Extract<SheetElement, { kind: 'text' }> =>
    element.kind === 'text' && (element.id.startsWith('device-id:') || element.id.startsWith('device-address:')))
  for (let first = 0; first < labels.length; first += 1) {
    const a = labels[first]
    const aBox = { minX: decimal(a.at.x), maxX: decimal(a.at.x).plus(a.text.length * 5),
      minY: decimal(a.at.y).minus(a.sizePt), maxY: decimal(a.at.y).plus(2) }
    for (let second = first + 1; second < labels.length; second += 1) {
      const b = labels[second]
      if (a.id.endsWith(b.id.slice(b.id.indexOf(':'))) && b.id.endsWith(a.id.slice(a.id.indexOf(':')))) continue
      const bBox = { minX: decimal(b.at.x), maxX: decimal(b.at.x).plus(b.text.length * 5),
        minY: decimal(b.at.y).minus(b.sizePt), maxY: decimal(b.at.y).plus(2) }
      if (overlaps(aBox, bBox)) findings.push(finding('sheet-label-collision',
        'Generated device labels overlap; labels and devices were not silently moved.', {
          firstElementId: a.id, secondElementId: b.id,
        }))
    }
  }

  const uniqueFindings = [...new Map(findings.map(row => [canonicalize(row), row])).values()]
    .sort((left, right) => compare(canonicalize(left), canonicalize(right)))
  const unsigned = {
    algorithm: 'studio-sheet-scene@1' as const, widthPt: '2160' as const, heightPt: '3024' as const,
    viewport, layers: layerIds.map(id => ({ id, elements: layers[id] })), observations,
  }
  const scene: SheetScene = { ...unsigned, digest: await contentDigest(unsigned) }
  sheetSceneSchema.parse(scene)
  sceneToReferenceObservations(scene)
  if (new TextEncoder().encode(canonicalize(scene)).byteLength > MAX_SCENE_BYTES) {
    throw new Error('Serialized sheet scene exceeds the 2 MiB limit.')
  }
  return { scene, findings: uniqueFindings }
}
