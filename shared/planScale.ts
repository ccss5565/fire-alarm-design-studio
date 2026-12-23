import { canonicalize, contentDigest } from './canonical.ts'
import { deterministicUuid, type PlanPoint } from './planGeneration.ts'
import type { VectorExtraction, VectorPathRecord, VectorTextRecord } from './vectorPlan.ts'

export type ExactFraction = { numerator: string; denominator: string }
export type DimensionObservation = {
  id: string
  textId: string
  dimensionPathId: string
  extensionPathIds: [string, string]
  text: string
  feet: ExactFraction
  measuredLengthPt: ExactFraction
  endpoints: [PlanPoint, PlanPoint]
  exteriorEvidence: string[]
}
export type ScaleCheck = {
  source: 'dimension' | 'title-hint'
  id: string
  paperInchesPerPlanFoot: ExactFraction
  state: 'agrees' | 'conflicts'
}
export type ScaleFinding = { code: string; message: string; dimensionIds: string[] }
export type ScaleProposal = {
  algorithm: 'exterior-dimension-scale@1'
  dimensions: DimensionObservation[]
  selectedDimensionId: string | null
  planFeetPerPdfPoint: ExactFraction | null
  paperInchesPerPlanFoot: ExactFraction | null
  ratioDenominator: ExactFraction | null
  checks: ScaleCheck[]
  findings: ScaleFinding[]
  digest: string
}
export type ConflictResolution = {
  findingCodes: string[]
  action: 'use-selected-dimension' | 'use-corrected-dimension'
  note: string
}
export type ConfirmedPlanScale = {
  proposalDigest: string
  selectedDimensionId: string
  correctedText: string | null
  conflictResolution: ConflictResolution | null
  confirmedBy: string
  confirmedAt: string
  checks: ScaleCheck[]
  findings: ScaleFinding[]
  planFeetPerPdfPoint: ExactFraction
  paperInchesPerPlanFoot: ExactFraction
  ratioDenominator: ExactFraction
  digest: string
}

type Fraction = { n: bigint; d: bigint }
type Point = { x: Fraction; y: Fraction }
type Line = { id: string; a: Point; b: Point; pa: PlanPoint; pb: PlanPoint }
type Envelope = { id: string; vertices: Point[]; area: Fraction }
type ScaleValues = {
  planFeetPerPdfPoint: ExactFraction
  paperInchesPerPlanFoot: ExactFraction
  ratioDenominator: ExactFraction
}

function gcd(a: bigint, b: bigint): bigint {
  let left = a < 0n ? -a : a
  let right = b < 0n ? -b : b
  while (right !== 0n) [left, right] = [right, left % right]
  return left
}

function reduce(numerator: bigint, denominator: bigint): Fraction {
  if (denominator === 0n) throw new Error('Exact fraction denominator cannot be zero.')
  const divisor = gcd(numerator, denominator)
  const sign = denominator < 0n ? -1n : 1n
  return { n: sign * numerator / divisor, d: sign * denominator / divisor }
}

function decimalFraction(value: string): Fraction {
  const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(value)
  if (!match) throw new Error('Expected a finite decimal or exact fraction.')
  const sign = match[1] === '-' ? -1n : 1n
  const whole = match[2] ?? '0'
  const fractional = match[3] ?? match[4] ?? ''
  return reduce(sign * BigInt(whole + fractional), 10n ** BigInt(fractional.length))
}

function fromFraction(value: ExactFraction): Fraction {
  if (!/^[+-]?\d+$/.test(value.numerator) || !/^[+-]?\d+$/.test(value.denominator)) {
    throw new Error('Exact fraction records require integer numerator and denominator strings.')
  }
  return reduce(BigInt(value.numerator), BigInt(value.denominator))
}

function output(value: Fraction): ExactFraction {
  const normalized = reduce(value.n, value.d)
  return { numerator: normalized.n.toString(), denominator: normalized.d.toString() }
}

export function exactFraction(value: string): ExactFraction {
  const parts = value.trim().split('/')
  if (parts.length === 1) return output(decimalFraction(parts[0]))
  if (parts.length === 2) {
    const numerator = decimalFraction(parts[0])
    const denominator = decimalFraction(parts[1])
    if (denominator.n === 0n) throw new Error('Exact fraction denominator cannot be zero.')
    return output(reduce(numerator.n * denominator.d, numerator.d * denominator.n))
  }
  throw new Error('Expected one finite decimal or exact fraction.')
}

function add(a: Fraction, b: Fraction): Fraction {
  return reduce(a.n * b.d + b.n * a.d, a.d * b.d)
}
function subtract(a: Fraction, b: Fraction): Fraction {
  return reduce(a.n * b.d - b.n * a.d, a.d * b.d)
}
function multiply(a: Fraction, b: Fraction): Fraction {
  return reduce(a.n * b.n, a.d * b.d)
}
function divide(a: Fraction, b: Fraction): Fraction {
  if (b.n === 0n) throw new Error('Exact fraction division by zero.')
  return reduce(a.n * b.d, a.d * b.n)
}
function compare(a: Fraction, b: Fraction): number {
  const difference = a.n * b.d - b.n * a.d
  return difference < 0n ? -1 : difference > 0n ? 1 : 0
}
function equal(a: Fraction, b: Fraction): boolean {
  return compare(a, b) === 0
}
function absolute(a: Fraction): Fraction {
  return a.n < 0n ? { n: -a.n, d: a.d } : a
}
function square(a: Fraction): Fraction {
  return multiply(a, a)
}
function integer(value: bigint): Fraction {
  return { n: value, d: 1n }
}

export function fractionEqual(a: ExactFraction, b: ExactFraction): boolean {
  return equal(fromFraction(a), fromFraction(b))
}

export function formatPaperScale(value: ExactFraction): string {
  const paper = fromFraction(value)
  if (paper.n <= 0n) throw new Error('Paper scale must be positive.')
  const normalized = output(paper)
  const text = normalized.denominator === '1'
    ? normalized.numerator
    : `${normalized.numerator}/${normalized.denominator}`
  return `${text}″ = 1′-0″`
}

function point(value: PlanPoint): Point {
  return { x: fromFraction(exactFraction(value.x)), y: fromFraction(exactFraction(value.y)) }
}
function vector(a: Point, b: Point): Point {
  return { x: subtract(b.x, a.x), y: subtract(b.y, a.y) }
}
function dot(a: Point, b: Point): Fraction {
  return add(multiply(a.x, b.x), multiply(a.y, b.y))
}
function cross(a: Point, b: Point): Fraction {
  return subtract(multiply(a.x, b.y), multiply(a.y, b.x))
}
function lengthSquared(a: Point, b: Point): Fraction {
  const direction = vector(a, b)
  return dot(direction, direction)
}
function samePoint(a: Point, b: Point): boolean {
  return equal(a.x, b.x) && equal(a.y, b.y)
}
function integerSquareRoot(value: bigint): bigint {
  if (value < 0n) throw new Error('Square root requires a nonnegative integer.')
  if (value < 2n) return value
  let root = 1n << BigInt(Math.ceil(value.toString(2).length / 2))
  while (true) {
    const next = (root + value / root) >> 1n
    if (next >= root) return root
    root = next
  }
}
function exactLength(a: Point, b: Point): Fraction | null {
  const squared = lengthSquared(a, b)
  const numerator = integerSquareRoot(squared.n)
  const denominator = integerSquareRoot(squared.d)
  if (numerator * numerator !== squared.n || denominator * denominator !== squared.d) return null
  return reduce(numerator, denominator)
}

function straightLines(paths: VectorPathRecord[]): Line[] {
  const lines: Line[] = []
  for (const path of paths) {
    if (path.paint === 'fill' || path.planCommands.length !== 2) continue
    const [first, second] = path.planCommands
    if (first.op !== 'move' || second.op !== 'line') continue
    const a = point(first.to)
    const b = point(second.to)
    if (samePoint(a, b)) continue
    lines.push({ id: path.id, a, b, pa: first.to, pb: second.to })
  }
  return lines
}

function closedEnvelopes(paths: VectorPathRecord[]): Envelope[] {
  const envelopes: Envelope[] = []
  for (const path of paths) {
    if (path.paint === 'fill' || !path.planCommands.some(command => command.op === 'close')) continue
    const vertices: Point[] = []
    for (const command of path.planCommands) {
      if (command.op === 'move' || command.op === 'line') vertices.push(point(command.to))
      else if (command.op !== 'close') break
    }
    if (vertices.length > 1 && samePoint(vertices[0], vertices[vertices.length - 1])) vertices.pop()
    if (vertices.length !== 4) continue
    let twiceArea = integer(0n)
    for (let index = 0; index < 4; index += 1) {
      const next = (index + 1) % 4
      twiceArea = add(twiceArea, subtract(
        multiply(vertices[index].x, vertices[next].y),
        multiply(vertices[next].x, vertices[index].y),
      ))
    }
    const area = divide(absolute(twiceArea), integer(2n))
    if (area.n > 0n) envelopes.push({ id: path.id, vertices, area })
  }
  return envelopes
}

function pointInEnvelope(envelope: Envelope, value: Point): boolean {
  if (envelopeEdge(envelope, value).length > 0) return true
  let inside = false
  for (let index = 0; index < envelope.vertices.length; index += 1) {
    const a = envelope.vertices[index]
    const b = envelope.vertices[(index + 1) % envelope.vertices.length]
    const crosses = (compare(a.y, value.y) > 0) !== (compare(b.y, value.y) > 0)
    if (!crosses) continue
    const intersectionX = add(a.x, divide(
      multiply(subtract(b.x, a.x), subtract(value.y, a.y)),
      subtract(b.y, a.y),
    ))
    if (compare(value.x, intersectionX) < 0) inside = !inside
  }
  return inside
}

function associatedArchitecturalEnvelope(
  envelopes: Envelope[],
  a: Point,
  b: Point,
): { envelope: Envelope; evidence: string[] } | null {
  // Area does not establish architectural meaning. The measured endpoints must
  // associate with one shared edge of exactly one quadrilateral. A normal sheet
  // border or unrelated detail rectangle has no such association; two possible
  // envelopes sharing the measured edge remain ambiguous and fail closed.
  const candidates = envelopes.map(envelope => ({ envelope, edge: sharedOuterEdge(envelope, a, b) }))
    .filter((value): value is { envelope: Envelope; edge: number } => value.edge !== null)
  if (candidates.length !== 1) return null
  const { envelope, edge } = candidates[0]
  const containing = envelopes.filter(candidate => candidate.id !== envelope.id &&
    envelope.vertices.every(vertex => pointInEnvelope(candidate, vertex)))
    .map(candidate => candidate.id)
    .sort()
  return {
    envelope,
    evidence: [
      `dimension-associated-architectural-envelope:${envelope.id}`,
      `measured-endpoints-on-shared-architectural-edge:${edge}`,
      ...containing.map(id => `architectural-envelope-contained-by:${id}`),
    ],
  }
}

function envelopeEdge(envelope: Envelope, value: Point): number[] {
  const edges: number[] = []
  for (let index = 0; index < envelope.vertices.length; index += 1) {
    const a = envelope.vertices[index]
    const b = envelope.vertices[(index + 1) % envelope.vertices.length]
    const direction = vector(a, b)
    const relative = vector(a, value)
    const along = dot(relative, direction)
    if (equal(cross(direction, relative), integer(0n)) &&
        compare(along, integer(0n)) >= 0 && compare(along, dot(direction, direction)) <= 0) {
      edges.push(index)
    }
  }
  return edges
}

function sharedOuterEdge(envelope: Envelope | null, a: Point, b: Point): number | null {
  if (!envelope) return null
  const shared = envelopeEdge(envelope, a).filter(edge => envelopeEdge(envelope, b).includes(edge))
  return shared.length === 1 ? shared[0] : null
}

const vulgarFractions: Record<string, string> = {
  '½': '1/2', '¼': '1/4', '¾': '3/4', '⅛': '1/8', '⅜': '3/8',
  '⅝': '5/8', '⅞': '7/8', '⅓': '1/3', '⅔': '2/3',
}
function normalizeMeasurementText(text: string): string {
  return text
    .replace(/[½¼¾⅛⅜⅝⅞⅓⅔]/g, value => ` ${vulgarFractions[value]}`)
    .replace(/[′’‘]/g, "'")
    .replace(/[″”“]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

function mixedValue(text: string): Fraction | null {
  const parts = text.trim().split(/\s+/)
  try {
    if (parts.length === 1) return fromFraction(exactFraction(parts[0]))
    if (parts.length === 2 && /^\d+$/.test(parts[0]) && /^\d+\s*\/\s*\d+$/.test(parts[1])) {
      const whole = fromFraction(exactFraction(parts[0]))
      const fractional = fromFraction(exactFraction(parts[1]))
      if (fractional.n < 0n || compare(fractional, integer(1n)) >= 0) return null
      return add(whole, fractional)
    }
  } catch {
    return null
  }
  return null
}

function parseDimensionText(text: string): Fraction | null {
  const normalized = normalizeMeasurementText(text)
  const expression = /((?:\d+(?:\.\d+)?|\.\d+)(?:\s+\d+\s*\/\s*\d+)?|\d+\s*\/\s*\d+)\s*'\s*(?:-\s*)?((?:(?:\d+(?:\.\d+)?|\.\d+)(?:\s+\d+\s*\/\s*\d+)?|\d+\s*\/\s*\d+))?\s*"?/g
  const matches = [...normalized.matchAll(expression)]
  if (matches.length !== 1) return null
  const feet = mixedValue(matches[0][1])
  const inches = mixedValue(matches[0][2] ?? '0')
  if (!feet || !inches || feet.n < 0n || inches.n < 0n || compare(inches, integer(12n)) >= 0) return null
  const total = add(feet, divide(inches, integer(12n)))
  return total.n > 0n ? total : null
}

function textDirection(text: VectorTextRecord, extraction: VectorExtraction): Point {
  const transform = extraction.source.transform.map(value => fromFraction(exactFraction(value)))
  const a = fromFraction(exactFraction(text.sourceTransform[0]))
  const b = fromFraction(exactFraction(text.sourceTransform[1]))
  return {
    x: add(multiply(transform[0], a), multiply(transform[2], b)),
    y: add(multiply(transform[1], a), multiply(transform[3], b)),
  }
}

function textAssociationDistance(text: VectorTextRecord, line: Line, extraction: VectorExtraction): Fraction | null {
  const direction = vector(line.a, line.b)
  const baseline = textDirection(text, extraction)
  if (!equal(cross(direction, baseline), integer(0n)) || equal(dot(direction, baseline), integer(0n))) return null
  const position = point(text.planPosition)
  const relative = vector(line.a, position)
  const length = dot(direction, direction)
  const along = dot(relative, direction)
  if (compare(along, integer(0n)) < 0 || compare(along, length) > 0) return null
  // Explicit source-space association: the text origin projects within the
  // dimension segment and is at most four font sizes from its line. Among all
  // bounded parallel lines, only a unique exact nearest line can own the text.
  // This geometric bound is never an epsilon for scale comparison.
  const offset = cross(relative, direction)
  const maximum = multiply(integer(4n), fromFraction(exactFraction(text.sizePt)))
  if (compare(square(offset), multiply(square(maximum), length)) > 0) return null
  return divide(square(offset), length)
}

function remoteEndpoint(extension: Line, endpoint: Point): Point | null {
  const atA = samePoint(extension.a, endpoint)
  const atB = samePoint(extension.b, endpoint)
  if (atA === atB) return null
  return atA ? extension.b : extension.a
}
function remotePlanEndpoint(extension: Line, endpoint: Point): PlanPoint | null {
  if (samePoint(extension.a, endpoint)) return extension.pb
  if (samePoint(extension.b, endpoint)) return extension.pa
  return null
}

type Association = {
  line: Line
  firstExtension: Line
  secondExtension: Line
  endpoints: [PlanPoint, PlanPoint]
  exactEndpoints: [Point, Point]
  exteriorEvidence: string[]
}

function associateGeometry(line: Line, lines: Line[], envelopes: Envelope[]): Association[] {
  const direction = vector(line.a, line.b)
  const perpendicular = lines.filter(candidate => candidate.id !== line.id &&
    equal(dot(direction, vector(candidate.a, candidate.b)), integer(0n)))
  const first = perpendicular.map(extension => ({ extension, endpoint: remoteEndpoint(extension, line.a) }))
    .filter((value): value is { extension: Line; endpoint: Point } => value.endpoint !== null)
  const second = perpendicular.map(extension => ({ extension, endpoint: remoteEndpoint(extension, line.b) }))
    .filter((value): value is { extension: Line; endpoint: Point } => value.endpoint !== null)
  const associations = new Map<string, Association>()
  for (const left of first) {
    for (const right of second) {
      if (left.extension.id === right.extension.id) continue
      const measuredDirection = vector(left.endpoint, right.endpoint)
      if (!equal(cross(direction, measuredDirection), integer(0n)) ||
          !equal(lengthSquared(line.a, line.b), lengthSquared(left.endpoint, right.endpoint))) continue
      const architectural = associatedArchitecturalEnvelope(envelopes, left.endpoint, right.endpoint)
      const pa = remotePlanEndpoint(left.extension, line.a)
      const pb = remotePlanEndpoint(right.extension, line.b)
      if (!pa || !pb) continue
      const association: Association = {
        line,
        firstExtension: left.extension,
        secondExtension: right.extension,
        endpoints: [pa, pb],
        exactEndpoints: [left.endpoint, right.endpoint],
        exteriorEvidence: architectural?.evidence ?? [],
      }
      const key = canonicalize({ endpoints: association.endpoints, exteriorEvidence: association.exteriorEvidence })
      const existing = associations.get(key)
      if (!existing || canonicalize([left.extension.id, right.extension.id]) <
          canonicalize([existing.firstExtension.id, existing.secondExtension.id])) {
        associations.set(key, association)
      }
    }
  }
  return [...associations.values()]
}

function observeDimensions(extraction: VectorExtraction): DimensionObservation[] {
  const lines = straightLines(extraction.paths)
  const envelopes = closedEnvelopes(extraction.paths)
  const observations = new Map<string, DimensionObservation>()
  for (const text of extraction.text) {
    const feet = parseDimensionText(text.text)
    if (!feet) continue
    const candidates = lines.map(line => ({ line, distance: textAssociationDistance(text, line, extraction) }))
      .filter((value): value is { line: Line; distance: Fraction } => value.distance !== null)
    if (candidates.length === 0) continue
    let minimum = candidates[0].distance
    for (const candidate of candidates.slice(1)) {
      if (compare(candidate.distance, minimum) < 0) minimum = candidate.distance
    }
    const nearest = candidates.filter(candidate => equal(candidate.distance, minimum))
    if (nearest.length !== 1) continue
    const line = nearest[0].line
    const associations = associateGeometry(line, lines, envelopes)
    for (const association of associations) {
      const measured = exactLength(association.exactEndpoints[0], association.exactEndpoints[1])
      if (!measured || measured.n <= 0n) continue
      const identity = canonicalize({
        sourceSha256: extraction.source.sha256,
        textId: text.id,
        dimensionPathId: line.id,
        extensionPathIds: [association.firstExtension.id, association.secondExtension.id],
        endpoints: association.endpoints,
        feet: output(feet),
        measuredLengthPt: output(measured),
      })
      const id = deterministicUuid('studio.exterior-dimension-scale-observation@1', identity)
      observations.set(id, {
        id,
        textId: text.id,
        dimensionPathId: line.id,
        extensionPathIds: [association.firstExtension.id, association.secondExtension.id],
        text: text.text,
        feet: output(feet),
        measuredLengthPt: output(measured),
        endpoints: association.endpoints,
        exteriorEvidence: association.exteriorEvidence,
      })
    }
  }
  return [...observations.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}

function scaleValues(feetValue: ExactFraction, measuredValue: ExactFraction): ScaleValues {
  const feet = fromFraction(feetValue)
  const measured = fromFraction(measuredValue)
  if (feet.n <= 0n || measured.n <= 0n) throw new Error('Scale dimensions must be positive.')
  return {
    planFeetPerPdfPoint: output(divide(feet, measured)),
    paperInchesPerPlanFoot: output(divide(measured, multiply(integer(72n), feet))),
    ratioDenominator: output(divide(multiply(integer(864n), feet), measured)),
  }
}

function parseTitleHints(hints: string[]): { id: string; paper: ExactFraction }[] {
  const parsed: { id: string; paper: ExactFraction }[] = []
  hints.forEach((raw, hintIndex) => {
    const text = normalizeMeasurementText(raw)
    const architectural = /((?:\d+\s+)?\d+\s*\/\s*\d+|\d*\.?\d+)\s*"\s*=\s*((?:\d+(?:\.\d+)?|\.\d+)(?:\s+\d+\s*\/\s*\d+)?)\s*'\s*-?\s*((?:\d+(?:\.\d+)?|\.\d+)(?:\s+\d+\s*\/\s*\d+)?)?\s*"/g
    for (const match of text.matchAll(architectural)) {
      const paper = mixedValue(match[1])
      const feet = mixedValue(match[2])
      const inches = mixedValue(match[3] ?? '0')
      if (!paper || !feet || !inches || paper.n <= 0n || feet.n < 0n || inches.n < 0n) continue
      const planFeet = add(feet, divide(inches, integer(12n)))
      if (planFeet.n <= 0n) continue
      parsed.push({
        id: deterministicUuid('studio.plan-scale-title-hint@1', `${hintIndex}\0${match[0]}`),
        paper: output(divide(paper, planFeet)),
      })
    }
    for (const match of text.matchAll(/(?:^|\s)1\s*:\s*(\d+(?:\.\d+)?)(?![\d.])/g)) {
      const ratio = mixedValue(match[1])
      if (!ratio || ratio.n <= 0n) continue
      parsed.push({
        id: deterministicUuid('studio.plan-scale-title-hint@1', `${hintIndex}\0${match[0]}`),
        paper: output(divide(integer(12n), ratio)),
      })
    }
  })
  return parsed
}

function uniquePaperValues(values: ExactFraction[]): ExactFraction[] {
  const unique: ExactFraction[] = []
  for (const value of values) {
    if (!unique.some(candidate => fractionEqual(candidate, value))) unique.push(value)
  }
  return unique
}
function fractionLabel(value: ExactFraction): string {
  const normalized = output(fromFraction(value))
  return normalized.denominator === '1' ? normalized.numerator : `${normalized.numerator}/${normalized.denominator}`
}

type TitleHint = { id: string; paper: ExactFraction }

function evidenceFindings(dimensions: DimensionObservation[], titleHints: TitleHint[]): ScaleFinding[] {
  const exterior = dimensions.filter(dimension => dimension.exteriorEvidence.length > 0)
  const dimensionValues = dimensions.map(dimension => scaleValues(dimension.feet, dimension.measuredLengthPt).paperInchesPerPlanFoot)
  const titleValues = titleHints.map(hint => hint.paper)
  // With exterior evidence, retain the established title-to-exterior comparison.
  // Without it, compare title hints to all retained dimensions so conflicts are
  // still visible even though confirmation remains blocked by exterior evidence.
  const comparedDimensions = exterior.length > 0 ? exterior : dimensions
  const comparedValues = comparedDimensions.map(dimension =>
    scaleValues(dimension.feet, dimension.measuredLengthPt).paperInchesPerPlanFoot)
  const findings: ScaleFinding[] = []

  if (exterior.length === 0) {
    findings.push({
      code: 'scale-exterior-unresolved',
      message: 'No dimension has text, one dimension line, two perpendicular extension lines, exact measured endpoints, and one unambiguous dimension-associated architectural-envelope edge.',
      dimensionIds: dimensions.map(dimension => dimension.id),
    })
  }
  if (uniquePaperValues(dimensionValues).length > 1) {
    findings.push({
      code: 'scale-dimension-conflict',
      message: `Measured dimensions compute conflicting exact paper scales: ${uniquePaperValues(dimensionValues).map(fractionLabel).join(', ')}. Review or correct the conflicting dimensions and select a specific exterior dimension for confirmation.`,
      dimensionIds: dimensions.map(dimension => dimension.id),
    })
  }
  const titleConflict = titleValues.length > 0 && comparedValues.length > 0 && (
    uniquePaperValues(titleValues).length > 1 ||
    uniquePaperValues(comparedValues).length > 1 ||
    titleValues.some(value => !fractionEqual(value, comparedValues[0]))
  )
  if (titleConflict) {
    findings.push({
      code: 'scale-title-conflict',
      message: `Title and dimension evidence do not all agree exactly. Dimension values: ${uniquePaperValues(comparedValues).map(fractionLabel).join(', ')}; title values: ${uniquePaperValues(titleValues).map(fractionLabel).join(', ')}.`,
      dimensionIds: comparedDimensions.map(dimension => dimension.id),
    })
  }
  return findings
}

function evidenceChecks(
  dimensions: DimensionObservation[],
  titleHints: TitleHint[],
  selectedValues: ScaleValues | null,
): ScaleCheck[] {
  return [
    ...dimensions.map(dimension => ({
      source: 'dimension' as const,
      id: dimension.id,
      paperInchesPerPlanFoot: scaleValues(dimension.feet, dimension.measuredLengthPt).paperInchesPerPlanFoot,
      state: selectedValues && fractionEqual(
        scaleValues(dimension.feet, dimension.measuredLengthPt).paperInchesPerPlanFoot,
        selectedValues.paperInchesPerPlanFoot,
      ) ? 'agrees' as const : 'conflicts' as const,
    })),
    ...titleHints.map(hint => ({
      source: 'title-hint' as const,
      id: hint.id,
      paperInchesPerPlanFoot: hint.paper,
      state: selectedValues && fractionEqual(hint.paper, selectedValues.paperInchesPerPlanFoot)
        ? 'agrees' as const : 'conflicts' as const,
    })),
  ]
}

export async function proposePlanScale(input: {
  extraction: VectorExtraction
  titleHints: string[]
}): Promise<ScaleProposal> {
  const dimensions = observeDimensions(input.extraction)
  const exterior = dimensions.filter(dimension => dimension.exteriorEvidence.length > 0)
  const titleHints = parseTitleHints(input.titleHints)
  const dimensionValues = dimensions.map(dimension => scaleValues(dimension.feet, dimension.measuredLengthPt).paperInchesPerPlanFoot)
  const findings = evidenceFindings(dimensions, titleHints)
  const canSelect = exterior.length > 0 && findings.length === 0 && uniquePaperValues(dimensionValues).length === 1
  const selected = canSelect ? exterior[0] : null
  const selectedValues = selected ? scaleValues(selected.feet, selected.measuredLengthPt) : null
  const checks = evidenceChecks(dimensions, titleHints, selectedValues)
  const unsigned: Omit<ScaleProposal, 'digest'> = {
    algorithm: 'exterior-dimension-scale@1',
    dimensions,
    selectedDimensionId: selected?.id ?? null,
    planFeetPerPdfPoint: selectedValues?.planFeetPerPdfPoint ?? null,
    paperInchesPerPlanFoot: selectedValues?.paperInchesPerPlanFoot ?? null,
    ratioDenominator: selectedValues?.ratioDenominator ?? null,
    checks,
    findings,
  }
  return { ...unsigned, digest: await contentDigest(unsigned) }
}

function confirmationFinding(code: string, message: string, dimensionIds: string[] = []): ScaleFinding {
  return { code, message, dimensionIds }
}
function explicitTimestamp(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|([+-])(\d{2}):(\d{2}))$/.exec(value)
  if (!match || !Number.isFinite(Date.parse(value))) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  const second = Number(match[6])
  const offsetHour = Number(match[8] ?? 0)
  const offsetMinute = Number(match[9] ?? 0)
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1] &&
    hour <= 23 && minute <= 59 && second <= 59 && offsetHour <= 23 && offsetMinute <= 59
}
function resolutionMatchesFindings(resolution: ConflictResolution, findings: ScaleFinding[]): boolean {
  const expected = [...new Set(findings.map(finding => finding.code))].sort()
  const actual = [...resolution.findingCodes].sort()
  return expected.length === actual.length && new Set(actual).size === actual.length &&
    expected.every((code, index) => code === actual[index])
}

export async function confirmPlanScale(input: {
  proposal: ScaleProposal
  selectedDimensionId: string
  correctedText?: string
  conflictResolution: ConflictResolution | null
  confirmedBy: string
  confirmedAt: string
}): Promise<ConfirmedPlanScale | { findings: ScaleFinding[] }> {
  const proposalDigest = await contentDigest(input.proposal)
  if (input.proposal.algorithm !== 'exterior-dimension-scale@1' || proposalDigest !== input.proposal.digest) {
    return { findings: [confirmationFinding('scale-proposal-digest', 'The proposal digest does not match its strict scale evidence.')] }
  }
  if (!input.selectedDimensionId.trim()) {
    return { findings: [...input.proposal.findings, confirmationFinding('scale-selection-required', 'Select an explicit exterior dimension before confirmation.')] }
  }
  const selected = input.proposal.dimensions.find(dimension => dimension.id === input.selectedDimensionId)
  if (!selected || selected.exteriorEvidence.length === 0) {
    return { findings: [...input.proposal.findings, confirmationFinding('scale-selection-invalid', 'The selected candidate is not an exterior dimension in this proposal.', input.selectedDimensionId ? [input.selectedDimensionId] : [])] }
  }
  if (!input.confirmedBy.trim() || !explicitTimestamp(input.confirmedAt)) {
    return { findings: [...input.proposal.findings, confirmationFinding('scale-confirmation-invalid', 'Confirmation requires a nonblank actor and an explicit ISO timestamp.', [selected.id])] }
  }

  let feet = selected.feet
  if (input.correctedText !== undefined) {
    const corrected = parseDimensionText(input.correctedText)
    if (!corrected) {
      return { findings: [...input.proposal.findings, confirmationFinding('scale-correction-invalid', 'Corrected text must contain exactly one positive feet/inch measurement; the measured geometry is unchanged.', [selected.id])] }
    }
    feet = output(corrected)
  }

  // A correction changes the evidence being confirmed, not just its selected
  // number. Recompute every retained dimension/title check and finding before
  // deciding whether a new explicit resolution is required.
  const correctedDimensions = input.proposal.dimensions.map(dimension =>
    dimension.id === selected.id
      ? { ...dimension, text: input.correctedText ?? dimension.text, feet }
      : dimension)
  const titleHints = input.proposal.checks
    .filter(check => check.source === 'title-hint')
    .map(check => ({ id: check.id, paper: check.paperInchesPerPlanFoot }))
  const findings = evidenceFindings(correctedDimensions, titleHints)
  const values = scaleValues(feet, selected.measuredLengthPt)
  const checks = evidenceChecks(correctedDimensions, titleHints, values)

  if (findings.length > 0) {
    const resolution = input.conflictResolution
    if (!resolution) return { findings }
    const actionMatches = (resolution.action === 'use-corrected-dimension' && input.correctedText !== undefined) ||
      (resolution.action === 'use-selected-dimension' && input.correctedText === undefined)
    if (!resolutionMatchesFindings(resolution, findings)) {
      return { findings }
    }
    if (!resolution.note.trim() || !actionMatches) {
      return { findings: [...findings, confirmationFinding('scale-conflict-resolution-invalid', 'Conflict resolution must name every displayed finding once, include a rationale, and match the selected or corrected measured dimension.', [selected.id])] }
    }
  } else if (input.conflictResolution !== null) {
    return { findings: [confirmationFinding('scale-conflict-resolution-invalid', 'No displayed findings require conflict resolution.', [selected.id])] }
  }

  const unsigned: Omit<ConfirmedPlanScale, 'digest'> = {
    proposalDigest: input.proposal.digest,
    selectedDimensionId: selected.id,
    correctedText: input.correctedText ?? null,
    conflictResolution: input.conflictResolution,
    confirmedBy: input.confirmedBy,
    confirmedAt: input.confirmedAt,
    checks,
    findings,
    ...values,
  }
  return { ...unsigned, digest: await contentDigest(unsigned) }
}
