import Decimal from 'decimal.js'
import { Encodings, Font, FontNames } from '@pdf-lib/standard-fonts'
import { z } from 'zod'
import { canonicalize, contentDigest } from './canonical.ts'
import { configurationConditions } from './catalog.ts'
import { verifyCompanyTemplate, type CompanyTemplate } from './companyTemplate.ts'
import type { Project } from './design.ts'
import type { GenerationElectricalResult } from './generationElectrical.ts'
import type { allocateGenerationIdentities } from './generationIdentity.ts'
import type { GeneratedPlacement } from './generationPlacement.ts'
import type { GenerationRouteEvidence } from './generationRouting.ts'
import type { Engineering, SnapshotEnvelope } from './engineering.ts'
import { normalizeDecimalText, type PlanPoint } from './planGeneration.ts'
import type { ConfirmedPlanScale } from './planScale.ts'
import type { PlacementDecisionV3, PlacementFinding } from './placement.ts'
import type { ReferenceObservationSet } from './referenceComparison.ts'
import type { RoomDetectionResult } from './roomDetection.ts'
import type { RoomReviewState } from './roomInference.ts'
import {
  REFERENCE_SYMBOL_REGISTRY,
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

type SceneBounds = { minX: Decimal; maxX: Decimal; minY: Decimal; maxY: Decimal }
type LocatedSheetElement = { layerId: SheetLayerId; element: SheetElement; bounds: SceneBounds }
const sheetFonts = { regular: Font.load(FontNames.Helvetica), bold: Font.load(FontNames.HelveticaBold) }

function pathBounds(element: Extract<SheetElement, { kind: 'path' }>): SceneBounds | null {
  const points = element.commands.flatMap(command => command.op === 'close' ? []
    : command.op === 'curve' ? [command.c1, command.c2, command.to] : [command.to])
  if (!points.length) return null
  const halfStroke = decimal(element.widthPt).abs().div(2)
  return {
    minX: Decimal.min(...points.map(point => decimal(point.x))).minus(halfStroke),
    maxX: Decimal.max(...points.map(point => decimal(point.x))).plus(halfStroke),
    minY: Decimal.min(...points.map(point => decimal(point.y))).minus(halfStroke),
    maxY: Decimal.max(...points.map(point => decimal(point.y))).plus(halfStroke),
  }
}

function textWidth(element: Extract<SheetElement, { kind: 'text' }>, line: string): Decimal {
  const font = element.id === 'sheet:title' || element.id === 'sheet:identifier' ? sheetFonts.bold : sheetFonts.regular
  const size = decimal(element.sizePt).abs()
  let width = ExactDecimal(0)
  for (const character of line) {
    const codePoint = character.codePointAt(0)!
    const glyph = Encodings.WinAnsi.canEncodeUnicodeCodePoint(codePoint)
      ? Encodings.WinAnsi.encodeUnicodeCodePoint(codePoint) : null
    width = width.plus(decimal(glyph ? font.getWidthOfGlyph(glyph.name) || 1000 : 1000).div(1000).times(size))
  }
  return width
}

function textBounds(element: Extract<SheetElement, { kind: 'text' }>): SceneBounds {
  const lines = element.text.split(/\r?\n/)
  const width = Decimal.max(0, ...lines.map(line => textWidth(element, line)))
  const size = decimal(element.sizePt).abs()
  // Helvetica's font bounding box is conservatively covered by 1 em above and
  // 0.3 em below each baseline. Include every line and every rotated corner.
  const ascent = size
  const descent = size.times('0.3').plus(size.times('1.2').times(Math.max(0, lines.length - 1)))
  const radians = Number(element.rotationDegrees) * Math.PI / 180
  const cosine = ExactDecimal(Math.cos(radians)), sine = ExactDecimal(Math.sin(radians))
  const originX = decimal(element.at.x), originY = decimal(element.at.y)
  const corners = [
    { x: ExactDecimal(0), y: ascent.neg() }, { x: width, y: ascent.neg() },
    { x: ExactDecimal(0), y: descent }, { x: width, y: descent },
  ].map(point => ({
    x: originX.plus(point.x.times(cosine)).minus(point.y.times(sine)),
    y: originY.plus(point.x.times(sine)).plus(point.y.times(cosine)),
  }))
  return {
    minX: Decimal.min(...corners.map(point => point.x)), maxX: Decimal.max(...corners.map(point => point.x)),
    minY: Decimal.min(...corners.map(point => point.y)), maxY: Decimal.max(...corners.map(point => point.y)),
  }
}

function elementBounds(element: SheetElement): SceneBounds | null {
  if (element.kind === 'path') return pathBounds(element)
  if (element.kind === 'text') return textBounds(element)
  const x = decimal(element.at.x), y = decimal(element.at.y)
  return { minX: x, maxX: x.plus(element.widthPt), minY: y, maxY: y.plus(element.heightPt) }
}

function outside(bounds: SceneBounds, boundary: SceneBounds): boolean {
  return bounds.minX.lt(boundary.minX) || bounds.minY.lt(boundary.minY) ||
    bounds.maxX.gt(boundary.maxX) || bounds.maxY.gt(boundary.maxY)
}
function overlaps(left: SceneBounds, right: SceneBounds): boolean {
  return left.minX.lt(right.maxX) && left.maxX.gt(right.minX) && left.minY.lt(right.maxY) && left.maxY.gt(right.minY)
}
function contains(outer: SceneBounds, inner: SceneBounds): boolean {
  return outer.minX.lte(inner.minX) && outer.minY.lte(inner.minY) && outer.maxX.gte(inner.maxX) && outer.maxY.gte(inner.maxY)
}
function deviceKey(id: string): string | null {
  const match = /^device-(?:path|id|address|settings|symbol-label):([^:]+)/.exec(id)
  return match?.[1] ?? null
}
type GeometrySegment =
  | { kind: 'line'; from: PlanPoint; to: PlanPoint }
  | { kind: 'curve'; from: PlanPoint; c1: PlanPoint; c2: PlanPoint; to: PlanPoint }
type SegmentContact = { intersects: boolean; points: PlanPoint[]; overlap: boolean }
type PathContact = { status: 'intersecting' | 'disjoint' | 'unresolved'; points: PlanPoint[]; overlap: boolean }
const CURVE_FLATNESS_PT = ExactDecimal('0.0001')
const CURVE_MAX_DEPTH = 24
const CURVE_WORK_CEILING = 2000

function sameGeometryPoint(left: PlanPoint, right: PlanPoint, tolerance = 0.00002): boolean {
  return Math.abs(Number(left.x) - Number(right.x)) <= tolerance &&
    Math.abs(Number(left.y) - Number(right.y)) <= tolerance
}
function geometryPointKey(point: PlanPoint): string {
  return `${decimal(point.x).toFixed()}\u0000${decimal(point.y).toFixed()}`
}
function pathSegments(element: Extract<SheetElement, { kind: 'path' }>): GeometrySegment[] {
  const segments: GeometrySegment[] = []
  let current: PlanPoint | null = null
  let start: PlanPoint | null = null
  for (const command of element.commands) {
    if (command.op === 'move') { current = command.to; start = command.to; continue }
    if (!current) continue
    if (command.op === 'close') {
      if (start && geometryPointKey(current) !== geometryPointKey(start)) {
        segments.push({ kind: 'line', from: current, to: start })
      }
      current = start
      continue
    }
    if (command.op === 'curve') segments.push({ kind: 'curve', from: current, c1: command.c1, c2: command.c2, to: command.to })
    else segments.push({ kind: 'line', from: current, to: command.to })
    current = command.to
  }
  return segments
}
function segmentBounds(segment: GeometrySegment): SceneBounds {
  const points = segment.kind === 'line' ? [segment.from, segment.to] : [segment.from, segment.c1, segment.c2, segment.to]
  return {
    minX: Decimal.min(...points.map(point => decimal(point.x))), maxX: Decimal.max(...points.map(point => decimal(point.x))),
    minY: Decimal.min(...points.map(point => decimal(point.y))), maxY: Decimal.max(...points.map(point => decimal(point.y))),
  }
}
function boundsTouch(left: SceneBounds, right: SceneBounds): boolean {
  return left.minX.lte(right.maxX) && left.maxX.gte(right.minX) && left.minY.lte(right.maxY) && left.maxY.gte(right.minY)
}
function lineContact(a: PlanPoint, b: PlanPoint, c: PlanPoint, d: PlanPoint): SegmentContact {
  const ax = decimal(a.x), ay = decimal(a.y), bx = decimal(b.x), by = decimal(b.y)
  const cx = decimal(c.x), cy = decimal(c.y), dx = decimal(d.x), dy = decimal(d.y)
  const rx = bx.minus(ax), ry = by.minus(ay), sx = dx.minus(cx), sy = dy.minus(cy)
  const cross = (x1: Decimal, y1: Decimal, x2: Decimal, y2: Decimal) => x1.times(y2).minus(y1.times(x2))
  const denominator = cross(rx, ry, sx, sy)
  const qx = cx.minus(ax), qy = cy.minus(ay)
  const between = (value: Decimal) => value.gte(0) && value.lte(1)
  if (!denominator.isZero()) {
    const t = cross(qx, qy, sx, sy).div(denominator)
    const u = cross(qx, qy, rx, ry).div(denominator)
    if (!between(t) || !between(u)) return { intersects: false, points: [], overlap: false }
    return { intersects: true, points: [{ x: ax.plus(rx.times(t)).toFixed(), y: ay.plus(ry.times(t)).toFixed() }], overlap: false }
  }
  if (!cross(qx, qy, rx, ry).isZero()) return { intersects: false, points: [], overlap: false }
  const onSegment = (point: PlanPoint, from: PlanPoint, to: PlanPoint) => {
    const x = decimal(point.x), y = decimal(point.y)
    return x.gte(Decimal.min(decimal(from.x), decimal(to.x))) && x.lte(Decimal.max(decimal(from.x), decimal(to.x))) &&
      y.gte(Decimal.min(decimal(from.y), decimal(to.y))) && y.lte(Decimal.max(decimal(from.y), decimal(to.y)))
  }
  const candidates = [a, b, c, d].filter(point => onSegment(point, a, b) && onSegment(point, c, d))
  const points = [...new Map(candidates.map(point => [geometryPointKey(point), point])).values()]
  const overlap = points.length > 1 && !points.every(point => geometryPointKey(point) === geometryPointKey(points[0]))
  return { intersects: points.length > 0, points, overlap }
}
function curveIsFlat(segment: Extract<GeometrySegment, { kind: 'curve' }>): boolean {
  const x = decimal(segment.to.x).minus(segment.from.x), y = decimal(segment.to.y).minus(segment.from.y)
  const length = x.times(x).plus(y.times(y)).sqrt()
  const distance = (point: PlanPoint) => {
    const px = decimal(point.x).minus(segment.from.x), py = decimal(point.y).minus(segment.from.y)
    if (length.isZero()) return px.times(px).plus(py.times(py)).sqrt()
    return x.times(py).minus(y.times(px)).abs().div(length)
  }
  return Decimal.max(distance(segment.c1), distance(segment.c2)).lte(CURVE_FLATNESS_PT)
}
function splitCurve(segment: Extract<GeometrySegment, { kind: 'curve' }>): [Extract<GeometrySegment, { kind: 'curve' }>, Extract<GeometrySegment, { kind: 'curve' }>] {
  const midpoint = (left: PlanPoint, right: PlanPoint): PlanPoint => ({
    x: decimal(left.x).plus(right.x).div(2).toFixed(), y: decimal(left.y).plus(right.y).div(2).toFixed(),
  })
  const p01 = midpoint(segment.from, segment.c1), p12 = midpoint(segment.c1, segment.c2)
  const p23 = midpoint(segment.c2, segment.to), p012 = midpoint(p01, p12)
  const p123 = midpoint(p12, p23), middle = midpoint(p012, p123)
  return [
    { kind: 'curve', from: segment.from, c1: p01, c2: p012, to: middle },
    { kind: 'curve', from: middle, c1: p123, c2: p23, to: segment.to },
  ]
}
function mergeContact(target: PathContact, contact: SegmentContact): void {
  if (!contact.intersects) return
  target.status = 'intersecting'
  target.overlap ||= contact.overlap
  for (const point of contact.points) {
    if (!target.points.some(candidate => sameGeometryPoint(candidate, point))) target.points.push(point)
  }
}
function intersectSegments(left: GeometrySegment, right: GeometrySegment, depth: number, state: { work: number; unresolved: boolean }): SegmentContact {
  if (!boundsTouch(segmentBounds(left), segmentBounds(right))) return { intersects: false, points: [], overlap: false }
  if (state.work <= 0) { state.unresolved = true; return { intersects: false, points: [], overlap: false } }
  state.work -= 1
  const leftFlat = left.kind === 'line' || curveIsFlat(left)
  const rightFlat = right.kind === 'line' || curveIsFlat(right)
  if ((left.kind === 'curve' && !leftFlat || right.kind === 'curve' && !rightFlat) && depth >= CURVE_MAX_DEPTH) {
    state.unresolved = true
    return { intersects: false, points: [], overlap: false }
  }
  if (leftFlat && rightFlat) {
    return lineContact(left.from, left.to, right.from, right.to)
  }
  const leftParts = left.kind === 'curve' && !leftFlat ? splitCurve(left) : [left]
  const rightParts = right.kind === 'curve' && !rightFlat ? splitCurve(right) : [right]
  const result: PathContact = { status: 'disjoint', points: [], overlap: false }
  for (const a of leftParts) for (const b of rightParts) mergeContact(result, intersectSegments(a, b, depth + 1, state))
  return { intersects: result.status === 'intersecting', points: result.points, overlap: result.overlap }
}
function pathContact(left: Extract<SheetElement, { kind: 'path' }>, right: Extract<SheetElement, { kind: 'path' }>): PathContact {
  const result: PathContact = { status: 'disjoint', points: [], overlap: false }
  const state = { work: CURVE_WORK_CEILING, unresolved: false }
  for (const a of pathSegments(left)) for (const b of pathSegments(right)) {
    mergeContact(result, intersectSegments(a, b, 0, state))
  }
  if (result.status === 'disjoint' && state.unresolved) result.status = 'unresolved'
  return result
}
function sharedArchitectureEndpointOnly(left: LocatedSheetElement, right: LocatedSheetElement, contact: PathContact): boolean {
  if (left.layerId !== 'architecture' || right.layerId !== 'architecture' || contact.overlap || !contact.points.length) return false
  // Every segment endpoint of a closed architectural outline is a real wall
  // join, not only the first/last point of its enclosing subpath.
  const leftEndpoints = pathSegments(left.element as Extract<SheetElement, { kind: 'path' }>)
    .flatMap(segment => [segment.from, segment.to])
  const rightEndpoints = pathSegments(right.element as Extract<SheetElement, { kind: 'path' }>)
    .flatMap(segment => [segment.from, segment.to])
  const shared = leftEndpoints.filter(a => rightEndpoints.some(b => sameGeometryPoint(a, b)))
  return shared.length > 0 && contact.points.every(point => shared.some(endpoint => sameGeometryPoint(point, endpoint)))
}
function reviewedDeviceConnections(scene: SheetScene, device: LocatedSheetElement): { at: PlanPoint; circuit: string }[] {
  if (device.element.kind !== 'path') return []
  const deviceId = device.element.id.slice('device-path:'.length)
  const observation = scene.observations.devices.find(row => row.observationId === `device:${deviceId}`)
  const symbol = REFERENCE_SYMBOL_REGISTRY.symbols.find(candidate => candidate.id === observation?.symbolId &&
    candidate.id === (device.element as Extract<SheetElement, { kind: 'path' }>).sourceId)
  if (!observation || !symbol) return []
  const angle = Number(observation.rotationDegrees)
  const rotate = (point: PlanPoint) => {
    const x = Number(point.x), y = Number(point.y)
    return angle === 90 ? { x: -y, y: x } : angle === 180 ? { x: -x, y: -y }
      : angle === 270 ? { x: y, y: -x } : { x, y }
  }
  const localPoints: { x: number; y: number }[] = []
  const actualPoints: PlanPoint[] = []
  for (const [index, command] of symbol.commands.entries()) {
    const actual = device.element.commands[index]
    if (!actual || actual.op !== command.op) return []
    if (command.op === 'close') continue
    const locals = command.op === 'curve' ? [command.c1, command.c2, command.to] : [command.to]
    const actuals = actual.op === 'curve' ? [actual.c1, actual.c2, actual.to] : actual.op === 'close' ? [] : [actual.to]
    for (let pointIndex = 0; pointIndex < locals.length; pointIndex += 1) {
      localPoints.push(rotate(locals[pointIndex])); actualPoints.push(actuals[pointIndex])
    }
  }
  let scale: number | null = null
  let origin = { x: 0, y: 0 }
  for (let first = 0; first < localPoints.length && scale === null; first += 1) for (let second = first + 1; second < localPoints.length; second += 1) {
    for (const axis of ['x', 'y'] as const) {
      const denominator = localPoints[second][axis] - localPoints[first][axis]
      if (Math.abs(denominator) <= 1e-12) continue
      scale = (Number(actualPoints[second][axis]) - Number(actualPoints[first][axis])) / denominator
      if (!Number.isFinite(scale) || scale <= 0) return []
      origin = {
        x: Number(actualPoints[first].x) - localPoints[first].x * scale,
        y: Number(actualPoints[first].y) - localPoints[first].y * scale,
      }
      break
    }
  }
  if (scale === null) return []
  const transformed = (point: { x: number; y: number }): PlanPoint => ({ x: String(origin.x + point.x * scale!), y: String(origin.y + point.y * scale!) })
  if (localPoints.some((point, index) => !sameGeometryPoint(transformed(point), actualPoints[index]))) return []
  return symbol.connections.map(connection => ({ at: transformed(rotate(connection.at)), circuit: connection.circuit }))
}
function routeDeviceTerminationOnly(scene: SheetScene, circuit: LocatedSheetElement, device: LocatedSheetElement, contact: PathContact): boolean {
  if (circuit.element.kind !== 'path' || device.element.kind !== 'path' || contact.overlap || !contact.points.length) return false
  const route = scene.observations.routes.find(row => `route-path:${row.circuitId}` === circuit.element.id)
  const deviceId = device.element.id.slice('device-path:'.length)
  const observationId = `device:${deviceId}`
  if (!route || ![...route.sourceDeviceObservationIds, ...(route.eolObservationId ? [route.eolObservationId] : [])].includes(observationId)) return false
  const routeCommands = circuit.element.commands.filter(command => command.op !== 'close')
  const first = routeCommands[0]?.op === 'move' ? routeCommands[0].to : null
  const lastCommand = routeCommands.at(-1)
  const last = lastCommand ? lastCommand.to : null
  if (!first || !last) return false
  const anchors = reviewedDeviceConnections(scene, device).filter(connection => connection.circuit === route.kind)
  const terminations = anchors.filter(anchor => sameGeometryPoint(first, anchor.at) || sameGeometryPoint(last, anchor.at))
  return terminations.length > 0 && contact.points.every(point => terminations.some(anchor => sameGeometryPoint(point, anchor.at)))
}
function substantialBlockOverlap(left: LocatedSheetElement, right: LocatedSheetElement): boolean {
  const ids = [left.element.id, right.element.id]
  if (!ids.includes('sheet:title-block') || !ids.includes('sheet:revision-block')) return false
  const outlineBounds = (located: LocatedSheetElement) => {
    const points = (located.element as Extract<SheetElement, { kind: 'path' }>).commands.flatMap(command =>
      command.op === 'close' ? [] : command.op === 'curve' ? [command.c1, command.c2, command.to] : [command.to])
    return {
      minX: Decimal.min(...points.map(point => decimal(point.x))), maxX: Decimal.max(...points.map(point => decimal(point.x))),
      minY: Decimal.min(...points.map(point => decimal(point.y))), maxY: Decimal.max(...points.map(point => decimal(point.y))),
    }
  }
  const a = outlineBounds(left), b = outlineBounds(right)
  return Decimal.min(a.maxX, b.maxX).gt(Decimal.max(a.minX, b.minX)) &&
    Decimal.min(a.maxY, b.maxY).gt(Decimal.max(a.minY, b.minY))
}
function pathIntersectsBounds(path: LocatedSheetElement, bounds: SceneBounds): boolean {
  if (path.element.kind !== 'path') return false
  const padding = decimal(path.element.widthPt).abs().div(2)
  const box = { minX: bounds.minX.minus(padding), maxX: bounds.maxX.plus(padding),
    minY: bounds.minY.minus(padding), maxY: bounds.maxY.plus(padding) }
  const corners = [
    { x: box.minX.toFixed(), y: box.minY.toFixed() }, { x: box.maxX.toFixed(), y: box.minY.toFixed() },
    { x: box.maxX.toFixed(), y: box.maxY.toFixed() }, { x: box.minX.toFixed(), y: box.maxY.toFixed() },
  ]
  const edges: GeometrySegment[] = corners.map((point, index) => ({
    kind: 'line', from: point, to: corners[(index + 1) % corners.length],
  }))
  const inside = (point: PlanPoint) => decimal(point.x).gte(box.minX) && decimal(point.x).lte(box.maxX) &&
    decimal(point.y).gte(box.minY) && decimal(point.y).lte(box.maxY)
  const state = { work: CURVE_WORK_CEILING, unresolved: false }
  for (const segment of pathSegments(path.element)) {
    if (inside(segment.from) || inside(segment.to)) return true
    for (const edge of edges) {
      const contact = intersectSegments(segment, edge, 0, state)
      if (contact.intersects) return true
    }
  }
  return state.unresolved
}
function intentionalOverlap(left: LocatedSheetElement, right: LocatedSheetElement): boolean {
  const a = left.element, b = right.element
  const path = a.kind === 'path' ? left : b.kind === 'path' ? right : null
  const other = path === left ? right : left
  if (path && other.element.kind !== 'path' && !pathIntersectsBounds(path, other.bounds)) return true
  if (path && contains(path.bounds, other.bounds)) {
    if (path.element.id === 'sheet:border') return true
    if ((path.element.id === 'sheet:title-block' || path.element.id === 'sheet:revision-block') &&
        other.layerId === 'title-branding') return true
    if (other.element.kind !== 'path' && path.layerId === 'architecture' &&
        ['architecture', 'rooms-labels'].includes(other.layerId)) return true
  }
  if (path && other.element.kind === 'text') {
    if (path.element.id.startsWith('route-path:') && other.element.id === path.element.id.replace('route-path:', 'route-label:')) return true
    const pathDevice = deviceKey(path.element.id)
    if (pathDevice && other.element.id.startsWith(`device-symbol-label:${pathDevice}:`)) return true
  }
  return false
}

export function validateSheetSceneGeometry(scene: SheetScene): PlacementFinding[] {
  const findings: PlacementFinding[] = []
  const page = { minX: ExactDecimal(0), minY: ExactDecimal(0), maxX: decimal(2160), maxY: decimal(3024) }
  const viewport = {
    minX: decimal(scene.viewport.x), minY: decimal(scene.viewport.y),
    maxX: decimal(scene.viewport.x).plus(scene.viewport.width), maxY: decimal(scene.viewport.y).plus(scene.viewport.height),
  }
  if (outside(viewport, page)) findings.push(finding('sheet-viewport-off-page',
    'The generated plan viewport extends outside the physical page; its position was not changed.', {
      elementId: 'sheet-viewport', layerId: 'architecture', boundary: 'physical-page',
    }))
  const located: LocatedSheetElement[] = []
  for (const layer of scene.layers) for (const element of layer.elements) {
    const bounds = elementBounds(element)
    if (!bounds) continue
    located.push({ layerId: layer.id, element, bounds })
    if (outside(bounds, page)) findings.push(finding('sheet-element-clipped',
      'A generated element extends outside the physical page; its position was not changed.', {
        elementId: element.id, layerId: layer.id, boundary: 'physical-page',
      }))
    if (['architecture', 'rooms-labels', 'circuits', 'devices'].includes(layer.id) && outside(bounds, viewport)) {
      findings.push(finding('sheet-element-clipped',
        'A generated plan element extends outside the sheet viewport; its position was not changed.', {
          elementId: element.id, layerId: layer.id, boundary: 'viewport',
        }))
    }
  }
  for (let first = 0; first < located.length; first += 1) for (let second = first + 1; second < located.length; second += 1) {
    const left = located[first], right = located[second]
    if (!overlaps(left.bounds, right.bounds)) continue
    const textPair = left.element.kind === 'text' && right.element.kind === 'text'
    const pathPair = left.element.kind === 'path' && right.element.kind === 'path'
    const details = {
      firstElementId: left.element.id, firstLayerId: left.layerId,
      secondElementId: right.element.id, secondLayerId: right.layerId,
    }
    if (pathPair) {
      if (substantialBlockOverlap(left, right)) {
        findings.push(finding('sheet-symbol-collision', 'Generated title and revision blocks have substantial overlap; neither block was silently moved.', details))
        continue
      }
      if ([left.element.id, right.element.id].includes('sheet:title-block') &&
          [left.element.id, right.element.id].includes('sheet:revision-block')) continue
      if ((left.element.id === 'sheet:border' && contains(left.bounds, right.bounds)) ||
          (right.element.id === 'sheet:border' && contains(right.bounds, left.bounds))) continue
      const contact = pathContact(left.element as Extract<SheetElement, { kind: 'path' }>, right.element as Extract<SheetElement, { kind: 'path' }>)
      if (contact.status === 'unresolved') {
        findings.push(finding('sheet-geometry-unresolved',
          `Curve intersection exceeded the ${CURVE_MAX_DEPTH}-level or ${CURVE_WORK_CEILING}-subdivision resolution ceiling; review these exact paths before export.`, details))
        continue
      }
      if (contact.status === 'disjoint' || sharedArchitectureEndpointOnly(left, right, contact)) continue
      const circuit = left.layerId === 'circuits' ? left : right.layerId === 'circuits' ? right : null
      const device = left.layerId === 'devices' ? left : right.layerId === 'devices' ? right : null
      if (circuit && device && routeDeviceTerminationOnly(scene, circuit, device, contact)) continue
      findings.push(finding('sheet-symbol-collision', 'Generated sheet paths actually intersect or touch; neither element was silently moved.', details))
      continue
    }
    if (intentionalOverlap(left, right)) continue
    const code = textPair ? 'sheet-label-collision' : 'sheet-element-collision'
    findings.push(finding(code, 'Generated sheet elements overlap; neither element was silently moved.', details))
  }
  return [...new Map(findings.map(row => [canonicalize(row), row])).values()]
    .sort((left, right) => compare(canonicalize(left), canonicalize(right)))
}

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

function staleSheetEvidence(message: string, cause?: unknown): Error & { findings: PlacementFinding[] } {
  const error = new Error(`Generation sheet evidence is stale: ${message}`, { cause }) as Error & { findings: PlacementFinding[] }
  error.findings = [finding('sheet-stale-evidence', message)]
  return error
}

async function verifySheetRetainedEvidence(input: GenerationSheetInput, project: Project): Promise<void> {
  try {
    const { verifyGenerationIdentityAllocation } = await import('./generationIdentity.ts')
    const { reproducePlacementDecision } = await import('./placementDecisions.ts')
    for (const [label, record] of [['extraction', input.extraction], ['detection', input.detection],
      ['review', input.review], ['scale', input.scale]] as const) {
      if (await contentDigest(record) !== record.digest) throw new Error(`${label} digest does not match its contents`)
    }
    const envelopes = ((project.engineering as Engineering | undefined)?.placementDecisions ?? []).flatMap(envelope =>
      envelope.content.algorithmVersion === 3 && envelope.content.floorId === input.floorId
        ? [envelope as SnapshotEnvelope<PlacementDecisionV3>] : [])
    if (!envelopes.length) throw new Error('No retained version-3 placement decisions cover this floor')
    const retainedIdentities = envelopes[0].content.generationIdentity
    const retainedPlacements = retainedIdentities.evidence.placements
    if (canonicalize(input.identities) !== canonicalize(retainedIdentities) ||
        canonicalize(input.placements) !== canonicalize(retainedPlacements)) {
      throw new Error('Caller placements or identities differ from the retained generation allocation')
    }
    await verifyGenerationIdentityAllocation({ allocation: retainedIdentities, placements: retainedPlacements })
    const expectedRooms = new Map<string, unknown>()
    const expectedReviews = new Map<string, unknown>()
    const expectedScales = new Set<string>()
    for (const envelope of envelopes) {
      if (envelope.content.algorithmVersion !== 3) throw new Error('A non-version-3 decision was retained for this floor')
      const decision = envelope.content
      const replay = await reproducePlacementDecision(envelope)
      if (replay.outputs === null || replay.mode !== 'sealed-generation-evidence') {
        throw new Error(`Decision ${decision.decisionId} cannot replay sealed generation evidence`)
      }
      if (canonicalize(decision.generationIdentity) !== canonicalize(retainedIdentities)) {
        throw new Error('Retained floor decisions do not share one exact identity allocation')
      }
      const retainedMatches = retainedPlacements.filter(placement =>
        placement.proposal.proposalId === decision.proposalId)
      if (retainedMatches.length !== 1 || retainedMatches[0].decisionId !== decision.decisionId ||
          canonicalize(retainedMatches[0].proposal) !== canonicalize(decision.placementInputs) ||
          canonicalize(retainedMatches[0].bindings) !== canonicalize(decision.generationEquipment) ||
          canonicalize(retainedMatches[0].deviceIds) !== canonicalize(decision.devices.map(device => device.deviceId))) {
        throw new Error(`Decision ${decision.decisionId} differs from its retained placement, bindings, or device identities`)
      }
      const supplied = input.placements.filter(placement => placement.decisionId === decision.decisionId)
      if (supplied.length !== 1 || canonicalize(supplied[0]) !== canonicalize(retainedMatches[0])) {
        throw new Error(`Caller evidence does not exactly match retained decision ${decision.decisionId}`)
      }
      const generation = decision.generation
      if (generation.generationSeedDigest !== retainedIdentities.evidence.generationSeedDigest ||
          retainedIdentities.evidence.floorId !== input.floorId || retainedIdentities.evidence.seed.floorId !== input.floorId) {
        throw new Error(`Decision ${decision.decisionId} is not bound to this floor's generation seed`)
      }
      expectedRooms.set(generation.detection.detectionId, generation.detection)
      expectedReviews.set(generation.review.detectionId, generation.review)
      expectedScales.add(canonicalize(generation.scale))
    }
    if (expectedScales.size !== 1 || !expectedScales.has(canonicalize(input.scale))) {
      throw new Error('Confirmed scale differs from retained generation evidence')
    }
    const rooms = [...expectedRooms.values()].sort((left, right) =>
      compare((left as { detectionId: string }).detectionId, (right as { detectionId: string }).detectionId))
    const suppliedRooms = input.detection.rooms.filter(room => input.review.rooms.some(review =>
      review.detectionId === room.detectionId && review.detectionDigest === room.digest &&
      review.state === 'confirmed' && review.type !== null && review.type !== 'other-unresolved'))
      .sort((left, right) => compare(left.detectionId, right.detectionId))
    if (canonicalize(rooms) !== canonicalize(suppliedRooms)) throw new Error('Detected rooms differ from retained generation evidence')
    if (input.review.rooms.length !== input.detection.rooms.length) throw new Error('Reviewed room count differs from retained generation evidence')
    for (const [detectionId, expected] of expectedReviews) {
      const supplied = input.review.rooms.filter(room => room.detectionId === detectionId)
      if (supplied.length !== 1 || canonicalize(supplied[0]) !== canonicalize(expected)) {
        throw new Error(`Review for ${detectionId} differs from retained generation evidence`)
      }
    }
  } catch (cause) {
    if ((cause as { findings?: PlacementFinding[] } | null)?.findings?.some(row => row.code === 'sheet-stale-evidence')) throw cause
    throw staleSheetEvidence(cause instanceof Error ? cause.message : 'Retained evidence verification failed', cause)
  }
}

export async function buildGenerationSheet(input: GenerationSheetInput): Promise<{ scene: SheetScene; findings: PlacementFinding[] }> {
  // Load project validation lazily so the generation record schema can include
  // SheetScene without creating a design -> engineering -> generation cycle.
  const { projectSchema } = await import('./design.ts')
  const project = projectSchema.parse(input.project)
  const floor = project.floors.find(candidate => candidate.id === input.floorId)
  if (!floor) throw new Error('The generation sheet floor is unavailable.')
  if (!input.sheet.identifier.trim() || !input.sheet.title.trim()) throw new Error('A configured sheet identifier and title are required.')
  if (input.extraction.serializedBytes > MAX_EXTRACTION_BYTES ||
      new TextEncoder().encode(JSON.stringify(input.extraction)).byteLength > MAX_EXTRACTION_BYTES) {
    throw new Error('Serialized vector extraction exceeds the 2 MiB sheet limit.')
  }
  await verifySheetRetainedEvidence(input, project)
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
  const actualRatio = decimal(input.scale.ratioDenominator.numerator).div(input.scale.ratioDenominator.denominator)
  // Compare rational values by cross-multiplication. Dividing first would make
  // equivalent repeating decimal expansions differ at the precision ceiling.
  const scaleRatioMatches = ExactDecimal(12)
    .times(input.scale.paperInchesPerPlanFoot.denominator)
    .times(input.scale.ratioDenominator.denominator)
    .eq(decimal(input.scale.paperInchesPerPlanFoot.numerator).times(input.scale.ratioDenominator.numerator))
  if (!scaleRatioMatches) {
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
      const segments = route.orderedVertices.slice(1).map((to, index) => {
        const from = route.orderedVertices[index]
        const length = decimal(to.x).minus(from.x).abs().plus(decimal(to.y).minus(from.y).abs())
        return { from, to, index, length }
      }).filter(segment => segment.length.isPositive())
        .sort((left, right) => right.length.comparedTo(left.length) || left.index - right.index)
      const segment = segments[0]
      if (segment) {
        const horizontal = segment.from.y === segment.to.y
        const labelAt = {
          x: fixed(decimal(segment.from.x).plus(segment.to.x).div(2).plus(horizontal ? 0 : 6)),
          y: fixed(decimal(segment.from.y).plus(segment.to.y).div(2).plus(horizontal ? -6 : 0)),
        }
        layers.circuits.push(text(`route-label:${route.routeId}`, route.routeId,
          sheetPoint(labelAt), '8', '0', route.routeId))
      }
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
      { x: fixed(decimal(at.x).plus(24)), y: fixed(decimal(at.y).plus(24)) }, '10', '0', unavailable ? null : symbol.id))
    const address = addressByDevice.get(device.id)
    if (address !== undefined && address !== null) layers.devices.push(text(`device-address:${device.id}`, `Address ${address}`,
      { x: fixed(decimal(at.x).plus(24)), y: fixed(decimal(at.y).plus(36)) }, '8', '0', unavailable ? null : symbol.id))
    const settingText = Object.entries(settings).sort(([left], [right]) => compare(left, right)).map(([key, value]) => `${key}=${value}`).join('; ')
    if (settingText) layers.devices.push(text(`device-settings:${device.id}`, settingText,
      { x: fixed(decimal(at.x).plus(24)), y: fixed(decimal(at.y).plus(48)) }, '6', '0', unavailable ? null : symbol.id))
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

  const forbidden = /first[ ._-]+response|reference[ ._-]*designer|designer credential/i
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

  const unsigned = {
    algorithm: 'studio-sheet-scene@1' as const, widthPt: '2160' as const, heightPt: '3024' as const,
    viewport, layers: layerIds.map(id => ({ id, elements: layers[id] })), observations,
  }
  findings.push(...validateSheetSceneGeometry({ ...unsigned, digest: '0'.repeat(64) }))
  const uniqueFindings = [...new Map(findings.map(row => [canonicalize(row), row])).values()]
    .sort((left, right) => compare(canonicalize(left), canonicalize(right)))
  const scene: SheetScene = { ...unsigned, digest: await contentDigest(unsigned) }
  sheetSceneSchema.parse(scene)
  sceneToReferenceObservations(scene)
  if (new TextEncoder().encode(canonicalize(scene)).byteLength > MAX_SCENE_BYTES) {
    throw new Error('Serialized sheet scene exceeds the 2 MiB limit.')
  }
  return { scene, findings: uniqueFindings }
}
