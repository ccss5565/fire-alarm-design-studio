import { canonicalize, contentDigest } from './canonical.ts'
import {
  deterministicUuid,
  normalizeDecimalText,
  planSourceIdentitySchema,
  type PlanPoint,
  type PlanSourceIdentity,
} from './planGeneration.ts'

export type VectorStroke = {
  colorRgb: [string, string, string]
  widthPt: string
  dashPt: string[]
  dashPhasePt: string
  optionalContentId: string | null
}
export type VectorPathCommand =
  | { op: 'move' | 'line'; to: PlanPoint }
  | { op: 'curve'; c1: PlanPoint; c2: PlanPoint; to: PlanPoint }
  | { op: 'close' }
export type VectorPathRecord = {
  id: string
  sourceOperators: number[]
  planCommands: VectorPathCommand[]
  paint: 'stroke' | 'fill' | 'fill-stroke'
  stroke: VectorStroke
  sourceBounds: { min: PlanPoint; max: PlanPoint }
}
export type VectorTextRecord = {
  id: string
  text: string
  sourceTransform: [string, string, string, string, string, string]
  planPosition: PlanPoint
  fontName: string
  sizePt: string
  orientationDegrees: string
}
export type VectorExtraction = {
  algorithm: 'pdfjs-operator-text@1'
  source: PlanSourceIdentity
  paths: VectorPathRecord[]
  text: VectorTextRecord[]
  findings: { code: string; message: string }[]
  serializedBytes: number
  digest: string
}
export type VectorExtractionLimits = {
  maxOperators: 200000
  maxPaths: 50000
  maxTextItems: 20000
  maxSerializedBytes: 2097152
  maxWorkMs: 10000
}
export type VectorExtractionInput = {
  bytes: Uint8Array
  sourceId: string
  filename: string
  page: number
  signal?: AbortSignal
  limits?: VectorExtractionLimits
  onProgress?: (completedOperators: number, totalOperators: number) => void
}

export const DEFAULT_VECTOR_EXTRACTION_LIMITS: VectorExtractionLimits = Object.freeze({
  maxOperators: 200000,
  maxPaths: 50000,
  maxTextItems: 20000,
  maxSerializedBytes: 2097152,
  maxWorkMs: 10000,
})

const MAX_SOURCE_BYTES = 8 * 1024 * 1024
const MAX_PAGES = 25
const MAX_PAGE_AREA = 24000000
const MAX_PAGE_ASPECT = 15
const OPS = {
  dependency: 1,
  setLineWidth: 2,
  setDash: 6,
  setGState: 9,
  save: 10,
  restore: 11,
  transform: 12,
  moveTo: 13,
  lineTo: 14,
  curveTo: 15,
  curveTo2: 16,
  curveTo3: 17,
  closePath: 18,
  rectangle: 19,
  stroke: 20,
  closeStroke: 21,
  fill: 22,
  eoFill: 23,
  fillStroke: 24,
  eoFillStroke: 25,
  closeFillStroke: 26,
  closeEOFillStroke: 27,
  endPath: 28,
  clip: 29,
  eoClip: 30,
  beginText: 31,
  endText: 32,
  setCharSpacing: 33,
  setWordSpacing: 34,
  setHScale: 35,
  setLeading: 36,
  setFont: 37,
  setTextRenderingMode: 38,
  setTextRise: 39,
  moveText: 40,
  setLeadingMoveText: 41,
  setTextMatrix: 42,
  nextLine: 43,
  showText: 44,
  showSpacedText: 45,
  nextLineShowText: 46,
  nextLineSetSpacingShowText: 47,
  setStrokeGray: 56,
  setFillGray: 57,
  setStrokeRGBColor: 58,
  setFillRGBColor: 59,
  setStrokeCMYKColor: 60,
  setFillCMYKColor: 61,
  beginMarkedContent: 69,
  beginMarkedContentProps: 70,
  endMarkedContent: 71,
  beginCompat: 72,
  endCompat: 73,
  paintFormXObjectBegin: 74,
  paintFormXObjectEnd: 75,
  beginGroup: 76,
  endGroup: 77,
  beginAnnotation: 80,
  endAnnotation: 81,
  constructPath: 91,
} as const

const TEXT_OPERATORS = new Set<number>([
  OPS.beginText, OPS.endText, OPS.setCharSpacing, OPS.setWordSpacing, OPS.setHScale,
  OPS.setLeading, OPS.setFont, OPS.setTextRenderingMode, OPS.setTextRise, OPS.moveText,
  OPS.setLeadingMoveText, OPS.setTextMatrix, OPS.nextLine, OPS.showText, OPS.showSpacedText,
  OPS.nextLineShowText, OPS.nextLineSetSpacingShowText,
])
const NON_PATH_OPERATORS = new Set<number>([
  ...TEXT_OPERATORS,
  OPS.dependency, OPS.setFillGray, OPS.setFillRGBColor,
  OPS.setFillCMYKColor, OPS.beginCompat, OPS.endCompat, OPS.paintFormXObjectBegin,
  OPS.paintFormXObjectEnd, OPS.beginGroup, OPS.endGroup, OPS.beginAnnotation, OPS.endAnnotation,
])
const PAINT_OPERATORS = new Map<number, VectorPathRecord['paint']>([
  [OPS.stroke, 'stroke'], [OPS.closeStroke, 'stroke'],
  [OPS.fill, 'fill'], [OPS.eoFill, 'fill'],
  [OPS.fillStroke, 'fill-stroke'], [OPS.eoFillStroke, 'fill-stroke'],
  [OPS.closeFillStroke, 'fill-stroke'], [OPS.closeEOFillStroke, 'fill-stroke'],
])

class VectorPlanError extends Error {}

function abortError(): DOMException {
  return new DOMException('Aborted', 'AbortError')
}

function checkAbort(signal?: AbortSignal) {
  if (signal?.aborted) throw abortError()
}

function checkWork(startedAt: number, limits: VectorExtractionLimits, signal?: AbortSignal) {
  checkAbort(signal)
  if (performance.now() - startedAt >= limits.maxWorkMs) {
    throw new VectorPlanError('Vector extraction work limit exceeded.')
  }
}

function finite(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new VectorPlanError(`Malformed non-finite numeric ${label}.`)
  }
  return Object.is(value, -0) ? 0 : value
}

function decimal(value: unknown, label: string): string {
  try {
    return normalizeDecimalText(finite(value, label))
  } catch (error) {
    if (error instanceof VectorPlanError) throw error
    throw new VectorPlanError(`Malformed numeric ${label}.`)
  }
}

function numericArguments(args: unknown, count: number, label: string): number[] {
  const list = Array.isArray(args) || ArrayBuffer.isView(args) ? Array.from(args as ArrayLike<unknown>) : []
  const flattened = list.length === 1 &&
    (Array.isArray(list[0]) || ArrayBuffer.isView(list[0]))
    ? Array.from(list[0] as ArrayLike<unknown>)
    : list
  if (flattened.length < count) throw new VectorPlanError(`Malformed ${label} arguments.`)
  return flattened.slice(0, count).map(value => finite(value, label))
}

function rgbArguments(args: unknown): [number, number, number] {
  const list = Array.isArray(args) ? args : []
  if (typeof list[0] === 'string' && /^#[0-9a-f]{6}$/i.test(list[0])) {
    return [1, 3, 5].map(offset =>
      Number.parseInt((list[0] as string).slice(offset, offset + 2), 16) / 255,
    ) as [number, number, number]
  }
  return numericArguments(args, 3, 'stroke color') as [number, number, number]
}

function multiply(left: number[], right: number[]): number[] {
  return [
    left[0] * right[0] + left[2] * right[1],
    left[1] * right[0] + left[3] * right[1],
    left[0] * right[2] + left[2] * right[3],
    left[1] * right[2] + left[3] * right[3],
    left[0] * right[4] + left[2] * right[5] + left[4],
    left[1] * right[4] + left[3] * right[5] + left[5],
  ].map((value, index) => finite(value, `transform[${index}]`))
}

function apply(matrix: number[], x: number, y: number): [number, number] {
  return [
    finite(matrix[0] * x + matrix[2] * y + matrix[4], 'x coordinate'),
    finite(matrix[1] * x + matrix[3] * y + matrix[5], 'y coordinate'),
  ]
}

function pointFrom(matrix: number[], x: number, y: number): PlanPoint {
  const [px, py] = apply(matrix, x, y)
  return { x: decimal(px, 'x coordinate'), y: decimal(py, 'y coordinate') }
}

function numericPoint(point: PlanPoint): [number, number] {
  return [Number(point.x), Number(point.y)]
}

type MutableGraphicsState = {
  ctm: number[]
  width: number
  dash: number[]
  dashPhase: number
  color: [number, number, number]
}
type BuiltPath = {
  commands: VectorPathCommand[]
  sourceOperators: number[]
  current: [number, number] | null
  subpathStart: [number, number] | null
}

// A clip covering the entire viewport cannot hide any on-page geometry.
// Unsupported masks must stop extraction before room detection sees hidden paths.
function coversViewport(commands: VectorPathCommand[], source: PlanSourceIdentity): boolean {
  const polygon = commands.slice()
  if (polygon.at(-1)?.op === 'close') polygon.pop()
  if (polygon.length !== 4 && polygon.length !== 5) return false
  const corners: PlanPoint[] = []
  for (const command of polygon) {
    if (command.op !== 'line' && command.op !== 'move') return false
    if (command.op !== (corners.length ? 'line' : 'move')) return false
    corners.push(command.to)
  }
  if (corners.length === 5) {
    const last = corners.pop()!
    if (last.x !== corners[0].x || last.y !== corners[0].y) return false
  }
  if (new Set(corners.map(p => p.x + ',' + p.y)).size !== 4) return false
  return corners.every(({ x, y }, index) => {
    const next = corners[(index + 1) % 4]
    return (x === '0' || x === source.widthPt) && (y === '0' || y === source.heightPt) &&
      (x === next.x || y === next.y)
  })
}

function bounds(commands: VectorPathCommand[]): VectorPathRecord['sourceBounds'] {
  const points: PlanPoint[] = []
  for (const command of commands) {
    if (command.op === 'move' || command.op === 'line') points.push(command.to)
    else if (command.op === 'curve') points.push(command.c1, command.c2, command.to)
  }
  if (points.length === 0) throw new VectorPlanError('Cannot bound an empty vector path.')
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  for (const point of points) {
    const [x, y] = numericPoint(point)
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  return {
    min: { x: decimal(minX, 'path bound'), y: decimal(minY, 'path bound') },
    max: { x: decimal(maxX, 'path bound'), y: decimal(maxY, 'path bound') },
  }
}

function optionalContentId(properties: unknown): string | null {
  if (typeof properties !== 'object' || properties === null) return null
  const record = properties as Record<string, unknown>
  if (typeof record.id === 'string' || typeof record.id === 'number') return String(record.id)
  if (Array.isArray(record.ids) && record.ids.every(id => typeof id === 'string' || typeof id === 'number')) {
    return record.ids.join('|')
  }
  return null
}

function nearestOptionalContent(markedContent: (string | null)[]): string | null {
  for (let index = markedContent.length - 1; index >= 0; index -= 1) {
    const id = markedContent[index]
    if (id !== null) return id
  }
  return null
}

function addFinding(findings: Map<string, { code: string; message: string }>, code: string, message: string) {
  const key = code + '\0' + message
  if (!findings.has(key)) findings.set(key, { code, message })
}

function compareRecords(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0
}

function pathRecord(
  source: PlanSourceIdentity,
  path: BuiltPath,
  paint: VectorPathRecord['paint'],
  graphics: MutableGraphicsState,
  optionalContent: string | null,
): VectorPathRecord | null {
  if (path.commands.length === 0) return null
  const unsigned = {
    sourceOperators: [...path.sourceOperators],
    planCommands: path.commands.map(command => ({ ...command })),
    paint,
    stroke: {
      colorRgb: [
        decimal(graphics.color[0], 'stroke color'),
        decimal(graphics.color[1], 'stroke color'),
        decimal(graphics.color[2], 'stroke color'),
      ] as [string, string, string],
      widthPt: decimal(graphics.width, 'line width'),
      dashPt: graphics.dash.map(value => decimal(value, 'dash')),
      dashPhasePt: decimal(graphics.dashPhase, 'dash phase'),
      optionalContentId: optionalContent,
    },
    sourceBounds: bounds(path.commands),
  }
  const key = canonicalize(unsigned)
  return {
    id: deterministicUuid('studio.vector-plan-path@1', source.sha256 + '\0' + source.page + '\0' + key),
    ...unsigned,
  }
}

export type VectorNormalizationInput = {
  source: PlanSourceIdentity
  viewportTransform: number[]
  operatorList: { fnArray: number[]; argsArray: unknown[] }
  textContent: { items: unknown[] }
  limits: VectorExtractionLimits
  signal?: AbortSignal
  onProgress?: VectorExtractionInput['onProgress']
  startedAt?: number
}

export async function normalizeVectorPage(input: VectorNormalizationInput): Promise<VectorExtraction> {
  const startedAt = input.startedAt ?? performance.now()
  const { limits, signal, onProgress } = input
  checkWork(startedAt, limits, signal)
  const viewport = numericArguments(input.viewportTransform, 6, 'viewport transform')
  const source = planSourceIdentitySchema.parse(input.source)
  if (!Array.isArray(input.operatorList.fnArray) || !Array.isArray(input.operatorList.argsArray) ||
      input.operatorList.fnArray.length !== input.operatorList.argsArray.length) {
    throw new VectorPlanError('Malformed PDF.js operator list.')
  }
  const totalOperators = input.operatorList.fnArray.length
  if (totalOperators > limits.maxOperators) {
    throw new VectorPlanError('Vector extraction operator limit exceeded.')
  }
  onProgress?.(0, totalOperators)
  checkWork(startedAt, limits, signal)

  const findings = new Map<string, { code: string; message: string }>()
  const paths: VectorPathRecord[] = []
  let graphics: MutableGraphicsState = {
    ctm: [1, 0, 0, 1, 0, 0], width: 1, dash: [], dashPhase: 0, color: [0, 0, 0],
  }
  const stack: MutableGraphicsState[] = []
  const markedContent: (string | null)[] = []
  let path: BuiltPath = { commands: [], sourceOperators: [], current: null, subpathStart: null }

  const transformPoint = (x: number, y: number) => {
    const [pdfX, pdfY] = apply(graphics.ctm, x, y)
    return pointFrom(viewport, pdfX, pdfY)
  }
  let pendingClip = false
  const resetPath = () => {
    if (pendingClip && !coversViewport(path.commands, source)) {
      throw new VectorPlanError('Unsupported clipping mask. Supply a vector page with visible geometry and no partial clipping.')
    }
    pendingClip = false
    path = { commands: [], sourceOperators: [], current: null, subpathStart: null }
  }
  const markPath = (index: number) => {
    path.sourceOperators.push(index)
  }
  const moveTo = (x: number, y: number) => {
    path.commands.push({ op: 'move', to: transformPoint(x, y) })
    path.current = [x, y]
    path.subpathStart = [x, y]
  }
  const lineTo = (x: number, y: number) => {
    path.commands.push({ op: 'line', to: transformPoint(x, y) })
    path.current = [x, y]
  }
  const closePath = () => {
    if (path.commands.length > 0 && path.commands.at(-1)?.op !== 'close') path.commands.push({ op: 'close' })
    if (path.subpathStart) path.current = [...path.subpathStart]
  }
  const curveTo = (values: number[]) => {
    path.commands.push({
      op: 'curve',
      c1: transformPoint(values[0], values[1]),
      c2: transformPoint(values[2], values[3]),
      to: transformPoint(values[4], values[5]),
    })
    path.current = [values[4], values[5]]
  }
  const paintPath = (operator: number, index: number) => {
    const paint = PAINT_OPERATORS.get(operator)
    if (!paint) throw new VectorPlanError('Unsupported path paint operator.')
    markPath(index)
    if (operator === OPS.closeStroke || operator === OPS.closeFillStroke || operator === OPS.closeEOFillStroke) {
      closePath()
    }
    if (paths.length >= limits.maxPaths) throw new VectorPlanError('Vector extraction path limit exceeded.')
    const record = pathRecord(source, path, paint, graphics, nearestOptionalContent(markedContent))
    if (record) paths.push(record)
    resetPath()
  }

  let lastYield = performance.now()
  for (let index = 0; index < totalOperators; index += 1) {
    if (index % 256 === 0) {
      checkWork(startedAt, limits, signal)
      if (index > 0) onProgress?.(index, totalOperators)
      if (onProgress && performance.now() - lastYield >= 80) {
        await new Promise(resolve => setTimeout(resolve, 0))
        lastYield = performance.now()
      }
      checkWork(startedAt, limits, signal)
    }
    const operator = finite(input.operatorList.fnArray[index], 'operator')
    const args = input.operatorList.argsArray[index]
    switch (operator) {
      case OPS.save:
        stack.push({
          ctm: [...graphics.ctm], width: graphics.width, dash: [...graphics.dash],
          dashPhase: graphics.dashPhase, color: [...graphics.color],
        })
        break
      case OPS.restore: {
        const restored = stack.pop()
        if (!restored) throw new VectorPlanError('Malformed graphics-state restore.')
        graphics = restored
        break
      }
      case OPS.transform:
        graphics.ctm = multiply(graphics.ctm, numericArguments(args, 6, 'graphics transform'))
        break
      case OPS.setLineWidth:
        graphics.width = numericArguments(args, 1, 'line width')[0]
        if (graphics.width < 0) throw new VectorPlanError('Malformed negative line width.')
        break
      case OPS.setDash: {
        const list = Array.isArray(args) ? args : []
        const dash = Array.isArray(list[0]) || ArrayBuffer.isView(list[0])
          ? Array.from(list[0] as ArrayLike<unknown>).map(value => finite(value, 'dash'))
          : []
        graphics.dashPhase = finite(list[1], 'dash phase')
        if (dash.some(value => value < 0) || dash.reduce((sum, value) => sum + value, 0) <= 0 && dash.length > 0) {
          throw new VectorPlanError('Malformed dash pattern.')
        }
        graphics.dash = dash
        break
      }
      case OPS.setGState: {
        const outer = Array.isArray(args) && Array.isArray(args[0]) ? args[0] : []
        for (const entry of outer) {
          if (!Array.isArray(entry)) continue
          if (entry[0] === 'LW') graphics.width = finite(entry[1], 'line width')
          if (entry[0] === 'D' && Array.isArray(entry[1])) {
            graphics.dash = numericArguments(entry[1][0], entry[1][0]?.length ?? 0, 'dash')
            graphics.dashPhase = finite(entry[1][1], 'dash phase')
          }
        }
        break
      }
      case OPS.setStrokeRGBColor:
        graphics.color = rgbArguments(args)
        break
      case OPS.setStrokeGray: {
        const list = Array.isArray(args) ? args : []
        if (typeof list[0] === 'string') graphics.color = rgbArguments(args)
        else {
          const gray = numericArguments(args, 1, 'stroke color')[0]
          graphics.color = [gray, gray, gray]
        }
        break
      }
      case OPS.setStrokeCMYKColor: {
        const [cyan, magenta, yellow, black] = numericArguments(args, 4, 'stroke color')
        graphics.color = [
          1 - Math.min(1, cyan + black),
          1 - Math.min(1, magenta + black),
          1 - Math.min(1, yellow + black),
        ]
        break
      }
      case OPS.beginMarkedContent:
        markedContent.push(null)
        break
      case OPS.beginMarkedContentProps: {
        const list = Array.isArray(args) ? args : []
        markedContent.push(optionalContentId(list[1]))
        break
      }
      case OPS.endMarkedContent:
        if (markedContent.length === 0) throw new VectorPlanError('Malformed marked-content boundary.')
        markedContent.pop()
        break
      case OPS.moveTo: {
        const [x, y] = numericArguments(args, 2, 'move')
        markPath(index)
        moveTo(x, y)
        break
      }
      case OPS.lineTo: {
        const [x, y] = numericArguments(args, 2, 'line')
        markPath(index)
        lineTo(x, y)
        break
      }
      case OPS.curveTo:
        markPath(index)
        curveTo(numericArguments(args, 6, 'curve'))
        break
      case OPS.curveTo2: {
        const values = numericArguments(args, 4, 'curve')
        if (!path.current) throw new VectorPlanError('Malformed curve without a current point.')
        markPath(index)
        curveTo([...path.current, ...values])
        break
      }
      case OPS.curveTo3: {
        const values = numericArguments(args, 4, 'curve')
        markPath(index)
        curveTo([values[0], values[1], values[2], values[3], values[2], values[3]])
        break
      }
      case OPS.closePath:
        markPath(index)
        closePath()
        break
      case OPS.rectangle: {
        const [x, y, width, height] = numericArguments(args, 4, 'rectangle')
        markPath(index)
        moveTo(x, y)
        lineTo(x + width, y)
        lineTo(x + width, y + height)
        lineTo(x, y + height)
        closePath()
        break
      }
      case OPS.clip:
      case OPS.eoClip:
        pendingClip = true
        break
      case OPS.endPath:
        resetPath()
        break
      case OPS.constructPath: {
        const list = Array.isArray(args) ? args : []
        const paint = finite(list[0], 'constructed path paint')
        const buffers = Array.isArray(list[1]) ? list[1] : []
        const data = buffers[0]
        if (!Array.isArray(data) && !ArrayBuffer.isView(data)) {
          throw new VectorPlanError('Malformed constructed path data.')
        }
        const buffer = Array.from(data as ArrayLike<unknown>)
        let cursor = 0
        let constructedCommands = 0
        while (cursor < buffer.length) {
          if (constructedCommands % 256 === 0) checkWork(startedAt, limits, signal)
          constructedCommands += 1
          const drawOperator = finite(buffer[cursor++], 'constructed path command')
          if (drawOperator === 0 || drawOperator === 1) {
            const x = finite(buffer[cursor++], 'constructed path coordinate')
            const y = finite(buffer[cursor++], 'constructed path coordinate')
            if (drawOperator === 0) moveTo(x, y)
            else lineTo(x, y)
          } else if (drawOperator === 2) {
            curveTo(buffer.slice(cursor, cursor + 6).map(value => finite(value, 'constructed curve')))
            cursor += 6
          } else if (drawOperator === 3) {
            // Quadratic curves are not emitted by the PDF content parser; retain
            // the unsupported command explicitly rather than guessing geometry.
            addFinding(findings, 'unsupported-operator', 'Ignored unsupported quadratic constructed-path command.')
            resetPath()
            break
          } else if (drawOperator === 4) closePath()
          else throw new VectorPlanError('Malformed constructed path command.')
        }
        // PDF.js can fold a non-painting endPath into a constructed clipping path.
        if (paint === OPS.endPath) resetPath()
        else paintPath(paint, index)
        break
      }
      default:
        if (PAINT_OPERATORS.has(operator)) paintPath(operator, index)
        else if (!NON_PATH_OPERATORS.has(operator)) {
          addFinding(findings, 'unsupported-operator', `Ignored unsupported PDF.js operator ${operator}.`)
        }
    }
  }
  checkWork(startedAt, limits, signal)
  if (pendingClip) throw new VectorPlanError('Unsupported clipping mask without a terminating path.')
  onProgress?.(totalOperators, totalOperators)
  checkWork(startedAt, limits, signal)

  if (!Array.isArray(input.textContent.items)) throw new VectorPlanError('Malformed PDF.js text content.')
  let textItemCount = 0
  for (const item of input.textContent.items) {
    if (typeof item === 'object' && item !== null && 'str' in item) {
      textItemCount += 1
      if (textItemCount > limits.maxTextItems) throw new VectorPlanError('Vector extraction text-item limit exceeded.')
    }
  }
  const textItems = input.textContent.items.filter(item => typeof item === 'object' && item !== null && 'str' in item)
  const text: VectorTextRecord[] = textItems.map((value, index) => {
    if (index % 256 === 0) checkWork(startedAt, limits, signal)
    const item = value as Record<string, unknown>
    if (typeof item.str !== 'string' || typeof item.fontName !== 'string') {
      throw new VectorPlanError('Malformed PDF.js text item.')
    }
    const sourceNumbers = numericArguments(item.transform, 6, 'text transform')
    const sourceTransform = sourceNumbers.map((component, componentIndex) =>
      decimal(component, `text transform[${componentIndex}]`),
    ) as VectorTextRecord['sourceTransform']
    const planPosition = pointFrom(viewport, sourceNumbers[4], sourceNumbers[5])
    const [directionX, directionY] = apply(
      [viewport[0], viewport[1], viewport[2], viewport[3], 0, 0],
      sourceNumbers[0], sourceNumbers[1],
    )
    const orientation = Math.atan2(directionY, directionX) * 180 / Math.PI
    const unsigned = {
      text: item.str,
      sourceTransform,
      planPosition,
      // PDF.js prefixes loaded fonts with a process-global document counter.
      // Keep the local font slot but exclude that nondeterministic counter.
      fontName: item.fontName.replace(/^g_d\d+_f(\d+)$/, 'g_d_f$1'),
      sizePt: decimal(Math.hypot(sourceNumbers[2], sourceNumbers[3]), 'text size'),
      orientationDegrees: decimal(orientation, 'text orientation'),
    }
    return {
      id: deterministicUuid('studio.vector-plan-text@1', source.sha256 + '\0' + source.page + '\0' + index + '\0' + canonicalize(unsigned)),
      ...unsigned,
    }
  })
  checkWork(startedAt, limits, signal)
  if (paths.length === 0) throw new VectorPlanError('No supported vector content was found on the selected page.')

  const orderedPaths = paths.map(record => ({ record, key: canonicalize(record) }))
    .sort((left, right) => compareRecords(left.key, right.key))
    .map(entry => entry.record)
  const orderedText = text.map(record => ({ record, key: canonicalize(record) }))
    .sort((left, right) => compareRecords(left.key, right.key))
    .map(entry => entry.record)
  const base = {
    algorithm: 'pdfjs-operator-text@1' as const,
    source,
    paths: orderedPaths,
    text: orderedText,
    findings: [...findings.values()].sort((left, right) =>
      compareRecords(left.code + '\0' + left.message, right.code + '\0' + right.message)),
  }
  let serializedBytes = 0
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = { ...base, serializedBytes }
    const next = new TextEncoder().encode(canonicalize(candidate)).byteLength
    if (next === serializedBytes) break
    serializedBytes = next
    if (attempt === 7) throw new VectorPlanError('Could not stabilize serialized extraction size.')
  }
  if (serializedBytes > limits.maxSerializedBytes) {
    throw new VectorPlanError(`Vector extraction serialized-byte limit exceeded. Required ${serializedBytes} bytes, maximum ${limits.maxSerializedBytes}.`)
  }
  // The page boundary itself clips paths even without W/W*. Check after
  // enforcing resource limits, before exposing any untrimmed contour as a wall.
  for (const { sourceBounds: { min, max } } of paths) {
    if (Number(min.x) < 0 || Number(min.y) < 0 ||
        Number(max.x) > Number(source.widthPt) || Number(max.y) > Number(source.heightPt)) {
      throw new VectorPlanError('Vector path extends outside the visible page. Supply a plan with paths inside the page bounds.')
    }
  }
  const unsigned = { ...base, serializedBytes }
  return { ...unsigned, digest: await contentDigest(unsigned) }
}

type PdfViewport = { width: number; height: number; transform: number[] }
type PdfPage = {
  getViewport(options: { scale: number }): PdfViewport
  getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[] }>
  getTextContent(): Promise<{ items: unknown[] }>
  cleanup(): unknown
}
type PdfDocument = {
  numPages: number
  getPage(page: number): Promise<PdfPage>
  destroy(): Promise<unknown>
}
type PdfLoadingTask = { promise: Promise<PdfDocument>; destroy?: () => Promise<unknown> }
export type VectorPdfGetDocument = (options: {
  data: Uint8Array
  useWasm: false
  stopAtErrors: true
  isEvalSupported: false
  disableAutoFetch: true
  disableStream: true
}) => PdfLoadingTask

function checkedLimits(limits: VectorExtractionLimits): VectorExtractionLimits {
  for (const key of ['maxOperators', 'maxPaths', 'maxTextItems', 'maxSerializedBytes', 'maxWorkMs'] as const) {
    if (!Number.isSafeInteger(limits[key]) || limits[key] < 0) {
      throw new VectorPlanError(`Invalid vector extraction limit: ${key}.`)
    }
  }
  return limits
}

function readableError(error: unknown): Error {
  if (error instanceof DOMException && error.name === 'AbortError') return error
  if (error instanceof VectorPlanError) return error
  if (typeof error === 'object' && error !== null &&
      ('name' in error && error.name === 'PasswordException' || 'code' in error && error.code === 1)) {
    return new VectorPlanError('Encrypted PDF input requires a password and is not supported.')
  }
  return new VectorPlanError('PDF input is unreadable or malformed.')
}

export async function extractVectorPageWithGetDocument(
  getDocument: VectorPdfGetDocument,
  input: VectorExtractionInput,
): Promise<VectorExtraction> {
  const startedAt = performance.now()
  const limits = checkedLimits(input.limits ?? DEFAULT_VECTOR_EXTRACTION_LIMITS)
  let loadingTask: PdfLoadingTask | undefined
  let document: PdfDocument | undefined
  let page: PdfPage | undefined
  try {
    checkWork(startedAt, limits, input.signal)
    if (!(input.bytes instanceof Uint8Array) || input.bytes.byteLength === 0 ||
        input.bytes.byteLength > MAX_SOURCE_BYTES) {
      throw new VectorPlanError('Source PDF size limit is 8 MiB and empty input is not supported.')
    }
    if (!Number.isInteger(input.page) || input.page < 1) {
      throw new VectorPlanError('Requested PDF page must be a positive integer.')
    }
    const ownedCopy = input.bytes.slice()
    const sha256 = [...new Uint8Array(await crypto.subtle.digest('SHA-256', ownedCopy))]
      .map(byte => byte.toString(16).padStart(2, '0')).join('')
    checkWork(startedAt, limits, input.signal)
    loadingTask = getDocument({
      data: ownedCopy,
      useWasm: false,
      stopAtErrors: true,
      isEvalSupported: false,
      disableAutoFetch: true,
      disableStream: true,
    })
    document = await loadingTask.promise
    checkWork(startedAt, limits, input.signal)
    if (document.numPages > MAX_PAGES) throw new VectorPlanError('PDF page limit is 25.')
    if (input.page > document.numPages) throw new VectorPlanError('Requested PDF page does not exist.')
    page = await document.getPage(input.page)
    checkWork(startedAt, limits, input.signal)
    const viewport = page.getViewport({ scale: 1 })
    const width = finite(viewport.width, 'page width')
    const height = finite(viewport.height, 'page height')
    if (width <= 0 || height <= 0 || width * height > MAX_PAGE_AREA ||
        Math.max(width / height, height / width) > MAX_PAGE_ASPECT) {
      throw new VectorPlanError('Unsupported PDF page dimensions.')
    }
    const transform = numericArguments(viewport.transform, 6, 'viewport transform')
    const source: PlanSourceIdentity = {
      sourceId: input.sourceId,
      filename: input.filename,
      sha256,
      page: input.page,
      widthPt: decimal(width, 'page width'),
      heightPt: decimal(height, 'page height'),
      transform: transform.map((value, index) => decimal(value, `viewport transform[${index}]`)) as PlanSourceIdentity['transform'],
    }
    planSourceIdentitySchema.parse(source)
    const operatorList = await page.getOperatorList()
    if (operatorList.fnArray.length > limits.maxOperators) {
      throw new VectorPlanError('Vector extraction operator limit exceeded.')
    }
    checkWork(startedAt, limits, input.signal)
    const textContent = await page.getTextContent()
    checkWork(startedAt, limits, input.signal)
    return await normalizeVectorPage({
      source,
      viewportTransform: transform,
      operatorList,
      textContent,
      limits,
      signal: input.signal,
      onProgress: input.onProgress,
      startedAt,
    })
  } catch (error) {
    throw readableError(error)
  } finally {
    try { page?.cleanup() } catch { /* Cleanup must not replace the extraction result. */ }
    try {
      if (document && typeof document.destroy === 'function') await document.destroy()
      else if (loadingTask?.destroy) await loadingTask.destroy()
    } catch { /* PDF.js destruction is best-effort after parsing has stopped. */ }
  }
}
