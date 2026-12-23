import Decimal from 'decimal.js'
import { canonicalize, contentDigest } from './canonical.ts'
import {
  deterministicUuid,
  normalizeDecimalText,
  type PlanPoint,
} from './planGeneration.ts'
import type {
  VectorExtraction,
  VectorPathCommand,
  VectorPathRecord,
  VectorTextRecord,
} from './vectorPlan.ts'

export type RoomDetectionPolicy = {
  algorithm: 'planar-wall-faces@1'
  maxEndpointGapPt: '0.75'
  maxCollinearOffsetPt: '0.5'
  minSegmentLengthPt: '0.25'
  maxFaces: 1000
  maxRoomVertices: 200
}

export const DEFAULT_ROOM_DETECTION_POLICY: RoomDetectionPolicy = Object.freeze({
  algorithm: 'planar-wall-faces@1',
  maxEndpointGapPt: '0.75',
  maxCollinearOffsetPt: '0.5',
  minSegmentLengthPt: '0.25',
  maxFaces: 1000,
  maxRoomVertices: 200,
})

export type GeometryObservation = {
  kind: 'door' | 'window' | 'closet' | 'corridor' | 'stair' | 'elevator' | 'exterior-wall' | 'plumbing' | 'appliance'
  sourcePathIds: string[]
  sourceTextIds: string[]
  at: PlanPoint
  evidence: string[]
}

export type DetectedRoomLabelEvidence = {
  textId: string
  label: string
}

export type DetectedRoom = {
  detectionId: string
  algorithm: 'planar-wall-faces@1'
  sourceSha256: string
  page: number
  sourcePathIds: string[]
  labelTextIds: string[]
  labelEvidence: DetectedRoomLabelEvidence[]
  polygon: PlanPoint[]
  openings: GeometryObservation[]
  features: GeometryObservation[]
  confidence: string
  alternatives: { label: string; evidence: string[] }[]
  unresolved: string[]
  digest: string
}

export type RoomDetectionFinding = {
  code: 'room-open' | 'room-duplicate' | 'room-overlap' | 'room-exterior-unbounded' | 'room-ambiguous-partition' | 'room-resource-limit'
  message: string
  sourcePathIds: string[]
  sourceTextIds?: string[]
}

export type RoomDetectionResult = {
  policy: RoomDetectionPolicy
  rooms: DetectedRoom[]
  findings: RoomDetectionFinding[]
  digest: string
}

// All topological predicates use these local arbitrary-precision rationals.
// Decimal is used only for the specified canonical room ordering.
const ExactDecimal = Decimal.clone({ precision: 40, toExpNeg: -1000, toExpPos: 1000 })
type Rational = { n: bigint; d: bigint }
type RPoint = { x: Rational; y: Rational }
type Provenance = {
  kind: 'snap' | 'merge'
  sourcePathIds: string[]
  detail: string
}
type Segment = {
  a: RPoint
  b: RPoint
  sourcePathIds: string[]
  provenance: Provenance[]
}
type ClosedFace = {
  pathId: string
  points: RPoint[]
}
type PathInfo = {
  path: VectorPathRecord
  segments: Segment[]
  closedFaces: ClosedFace[]
  points: RPoint[]
  curved: boolean
}
type RuntimePolicy = {
  maxGap: Rational
  maxOffset: Rational
  minLength: Rational
  maxFaces: number
  maxRoomVertices: number
}
type ObservationR = Omit<GeometryObservation, 'at'> & { atR: RPoint }

const RECOGNIZER_MANIFEST = [
  { algorithm: 'door-arc-label@1', requires: ['curved path', 'nearby DOOR label'], limitation: 'No door is recognized from an arc or text alone.' },
  { algorithm: 'window-pair-label@1', requires: ['equal parallel line pair', 'nearby WINDOW label'], limitation: 'Unpaired or unlabelled linework remains unknown.' },
  { algorithm: 'closed-feature-label@1', requires: ['smallest enclosing closed face', 'kind-specific enclosed label'], limitation: 'A label without enclosing geometry is not a feature.' },
  { algorithm: 'stair-repetition-label@1', requires: ['three equal parallel lines', 'nearby STAIR label'], limitation: 'Repetition without a nearby label remains unknown.' },
  { algorithm: 'exterior-wall-label@1', requires: ['explicit wall segment', 'nearby EXTERIOR WALL label'], limitation: 'Exterior status is evidence for review, not a site survey.' },
  { algorithm: 'unknown-interior-cluster@1', requires: ['disconnect from the labelled outer boundary'], limitation: 'Unknown content is quarantined and surfaced, never erased from extraction.' },
] as const

function gcd(left: bigint, right: bigint): bigint {
  let a = left < 0n ? -left : left
  let b = right < 0n ? -right : right
  while (b !== 0n) {
    const remainder = a % b
    a = b
    b = remainder
  }
  return a || 1n
}

function rational(numerator: bigint, denominator = 1n): Rational {
  if (denominator === 0n) throw new Error('Malformed rational with zero denominator.')
  let n = numerator
  let d = denominator
  if (d < 0n) {
    n = -n
    d = -d
  }
  const divisor = gcd(n, d)
  return { n: n / divisor, d: d / divisor }
}

function decimalRational(value: string): Rational {
  if (typeof value !== 'string' || !/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) {
    throw new Error(`Malformed finite decimal coordinate: ${String(value)}`)
  }
  const negative = value.startsWith('-')
  const unsigned = negative ? value.slice(1) : value
  const [whole, fraction = ''] = unsigned.split('.')
  const numerator = BigInt((whole || '0') + fraction) * (negative ? -1n : 1n)
  return rational(numerator, 10n ** BigInt(fraction.length))
}

function add(left: Rational, right: Rational): Rational {
  return rational(left.n * right.d + right.n * left.d, left.d * right.d)
}
function subtract(left: Rational, right: Rational): Rational {
  return rational(left.n * right.d - right.n * left.d, left.d * right.d)
}
function multiply(left: Rational, right: Rational): Rational {
  return rational(left.n * right.n, left.d * right.d)
}
function divide(left: Rational, right: Rational): Rational {
  return rational(left.n * right.d, left.d * right.n)
}
function compare(left: Rational, right: Rational): number {
  const difference = left.n * right.d - right.n * left.d
  return difference < 0n ? -1 : difference > 0n ? 1 : 0
}
function equal(left: Rational, right: Rational): boolean {
  return compare(left, right) === 0
}
function zero(): Rational {
  return { n: 0n, d: 1n }
}
function one(): Rational {
  return { n: 1n, d: 1n }
}
function point(x: string, y: string): RPoint {
  return { x: decimalRational(x), y: decimalRational(y) }
}
function pointKey(value: RPoint): string {
  return `${value.x.n}/${value.x.d},${value.y.n}/${value.y.d}`
}
function samePoint(left: RPoint, right: RPoint): boolean {
  return equal(left.x, right.x) && equal(left.y, right.y)
}
function comparePoints(left: RPoint, right: RPoint): number {
  return compare(left.y, right.y) || compare(left.x, right.x)
}
function vector(left: RPoint, right: RPoint): RPoint {
  return { x: subtract(right.x, left.x), y: subtract(right.y, left.y) }
}
function cross(left: RPoint, right: RPoint): Rational {
  return subtract(multiply(left.x, right.y), multiply(left.y, right.x))
}
function dot(left: RPoint, right: RPoint): Rational {
  return add(multiply(left.x, right.x), multiply(left.y, right.y))
}
function lengthSquared(value: RPoint): Rational {
  return dot(value, value)
}
function distanceSquared(left: RPoint, right: RPoint): Rational {
  return lengthSquared(vector(left, right))
}
function interpolate(a: RPoint, b: RPoint, amount: Rational): RPoint {
  const direction = vector(a, b)
  return { x: add(a.x, multiply(direction.x, amount)), y: add(a.y, multiply(direction.y, amount)) }
}

function rationalText(value: Rational): string {
  let denominator = value.d
  let twos = 0
  let fives = 0
  while (denominator % 2n === 0n) {
    denominator /= 2n
    twos += 1
  }
  while (denominator % 5n === 0n) {
    denominator /= 5n
    fives += 1
  }
  if (denominator !== 1n) throw new Error('Non-terminating exact intersection requires review.')
  const places = Math.max(twos, fives)
  let numerator = value.n
  if (twos < places) numerator *= 2n ** BigInt(places - twos)
  if (fives < places) numerator *= 5n ** BigInt(places - fives)
  const negative = numerator < 0n
  const absolute = (negative ? -numerator : numerator).toString().padStart(places + 1, '0')
  const whole = places === 0 ? absolute : absolute.slice(0, -places)
  const fraction = places === 0 ? '' : '.' + absolute.slice(-places)
  return normalizeDecimalText((negative ? '-' : '') + whole + fraction)
}

function planPoint(value: RPoint): PlanPoint {
  return { x: rationalText(value.x), y: rationalText(value.y) }
}

function orientation(a: RPoint, b: RPoint, c: RPoint): Rational {
  return cross(vector(a, b), vector(a, c))
}

function onSegment(a: RPoint, b: RPoint, candidate: RPoint): boolean {
  if (!equal(orientation(a, b, candidate), zero())) return false
  const minimumX = compare(a.x, b.x) <= 0 ? a.x : b.x
  const maximumX = compare(a.x, b.x) >= 0 ? a.x : b.x
  const minimumY = compare(a.y, b.y) <= 0 ? a.y : b.y
  const maximumY = compare(a.y, b.y) >= 0 ? a.y : b.y
  return compare(candidate.x, minimumX) >= 0 && compare(candidate.x, maximumX) <= 0 &&
    compare(candidate.y, minimumY) >= 0 && compare(candidate.y, maximumY) <= 0
}

function pointInR(polygon: RPoint[], candidate: RPoint, includeBoundary: boolean): boolean {
  let inside = false
  for (let index = 0; index < polygon.length; index += 1) {
    const a = polygon[index]
    const b = polygon[(index + 1) % polygon.length]
    if (onSegment(a, b, candidate)) return includeBoundary
    const crosses = compare(a.y, candidate.y) > 0 !== (compare(b.y, candidate.y) > 0)
    if (!crosses) continue
    const amount = divide(subtract(candidate.y, a.y), subtract(b.y, a.y))
    const intersectionX = add(a.x, multiply(subtract(b.x, a.x), amount))
    if (compare(candidate.x, intersectionX) < 0) inside = !inside
  }
  return inside
}

export function pointInDetectedPolygon(polygon: PlanPoint[], candidate: PlanPoint): boolean {
  if (!Array.isArray(polygon) || polygon.length < 3) return false
  return pointInR(polygon.map(item => point(item.x, item.y)), point(candidate.x, candidate.y), true)
}

function areaTwice(polygon: RPoint[]): Rational {
  let area = zero()
  for (let index = 0; index < polygon.length; index += 1) {
    const a = polygon[index]
    const b = polygon[(index + 1) % polygon.length]
    area = add(area, subtract(multiply(a.x, b.y), multiply(a.y, b.x)))
  }
  return area
}

function centroid(points: RPoint[]): RPoint {
  const count = rational(BigInt(points.length))
  let x = zero()
  let y = zero()
  for (const item of points) {
    x = add(x, item.x)
    y = add(y, item.y)
  }
  return { x: divide(x, count), y: divide(y, count) }
}

function segmentParameter(segment: Segment, value: RPoint): Rational {
  const direction = vector(segment.a, segment.b)
  const delta = vector(segment.a, value)
  const denominator = lengthSquared(direction)
  return divide(dot(delta, direction), denominator)
}

function projectToSegment(segment: Segment, value: RPoint): { at: RPoint; distance2: Rational } {
  const amount = segmentParameter(segment, value)
  const clamped = compare(amount, zero()) < 0 ? zero() : compare(amount, one()) > 0 ? one() : amount
  const at = interpolate(segment.a, segment.b, clamped)
  return { at, distance2: distanceSquared(at, value) }
}

function pathInfo(path: VectorPathRecord): PathInfo {
  const segments: Segment[] = []
  const closedFaces: ClosedFace[] = []
  const points: RPoint[] = []
  let current: RPoint | null = null
  let start: RPoint | null = null
  let chain: RPoint[] = []
  let curved = false

  const appendSegment = (a: RPoint, b: RPoint) => {
    if (samePoint(a, b)) return
    segments.push({ a, b, sourcePathIds: [path.id], provenance: [] })
  }
  const finishClosed = () => {
    if (!current || !start || chain.length === 0) return
    appendSegment(current, start)
    const unique = [...chain]
    if (unique.length > 1 && samePoint(unique[0], unique[unique.length - 1])) unique.pop()
    if (unique.length >= 3 && !equal(areaTwice(unique), zero())) {
      closedFaces.push({ pathId: path.id, points: unique })
    }
    chain = []
  }

  for (const command of path.planCommands as VectorPathCommand[]) {
    if (command.op === 'move') {
      current = point(command.to.x, command.to.y)
      start = current
      chain = [current]
      points.push(current)
    } else if (command.op === 'line') {
      const to = point(command.to.x, command.to.y)
      if (current) appendSegment(current, to)
      current = to
      chain.push(to)
      points.push(to)
    } else if (command.op === 'curve') {
      curved = true
      for (const control of [command.c1, command.c2, command.to]) {
        const parsed = point(control.x, control.y)
        points.push(parsed)
      }
      current = point(command.to.x, command.to.y)
      chain = []
    } else {
      finishClosed()
      current = start
    }
  }
  return { path, segments, closedFaces, points, curved }
}

function nearestText(
  texts: VectorTextRecord[],
  at: RPoint,
  pattern: RegExp,
  maximumDistance: string,
  consumed: Set<string>,
): VectorTextRecord | null {
  const maximum = decimalRational(maximumDistance)
  const maximum2 = multiply(maximum, maximum)
  return texts
    .filter(text => !consumed.has(text.id) && pattern.test(text.text))
    .map(text => ({ text, distance2: distanceSquared(point(text.planPosition.x, text.planPosition.y), at) }))
    .filter(item => compare(item.distance2, maximum2) <= 0)
    .sort((left, right) => compare(left.distance2, right.distance2) || left.text.text.localeCompare(right.text.text))
    .at(0)?.text ?? null
}

function observation(
  kind: GeometryObservation['kind'],
  paths: PathInfo[],
  texts: VectorTextRecord[],
  at: RPoint,
  algorithm: string,
  geometry: string,
): ObservationR {
  return {
    kind,
    sourcePathIds: [...new Set(paths.map(item => item.path.id))].sort(),
    sourceTextIds: [...new Set(texts.map(item => item.id))].sort(),
    atR: at,
    evidence: [
      `${algorithm};geometry=${geometry}`,
      ...texts.map(text => `nearby-label=${text.text}`),
      'Evidence observation only; geometry and label recognition limitations are sealed in the room digest.',
    ],
  }
}

function strictTextInside(face: ClosedFace, texts: VectorTextRecord[], consumed: Set<string>): VectorTextRecord[] {
  return texts.filter(text => text.text.trim().length > 0 && !consumed.has(text.id) &&
    pointInR(face.points, point(text.planPosition.x, text.planPosition.y), false))
}

function allPointsStrictlyInside(points: RPoint[], face: ClosedFace): boolean {
  return points.length > 0 && points.every(item => pointInR(face.points, item, false))
}

function recognizeObservations(
  infos: PathInfo[],
  texts: VectorTextRecord[],
  maximumOffset: Rational,
): {
  observations: ObservationR[]
  quarantined: Set<string>
  unknown: Set<string>
  consumedText: Set<string>
  ambiguities: RoomDetectionFinding[]
} {
  const observations: ObservationR[] = []
  const maximumOffset2 = multiply(maximumOffset, maximumOffset)
  const quarantined = new Set<string>()
  const unknown = new Set<string>()
  const consumedText = new Set<string>()
  const ambiguities: RoomDetectionFinding[] = []

  for (const info of infos.filter(item => item.curved)) {
    const at = centroid(info.points)
    const text = nearestText(texts, at, /\b(?:DOOR|DR)\b/i, '40', consumedText)
    if (!text) continue
    observations.push(observation('door', [info], [text], centroid([info.points[0], info.points.at(-1)!]), 'door-arc-label@1', 'curved-path'))
    consumedText.add(text.id)
    quarantined.add(info.path.id)
  }

  const singleLines = infos.filter(info => !info.curved && info.segments.length === 1)
  const windowCandidates = texts.filter(item => /\bWINDOW\b/i.test(item.text))
    .sort((left, right) => left.id.localeCompare(right.id))
    .map(text => {
      const textAt = point(text.planPosition.x, text.planPosition.y)
      const candidates = singleLines.filter(info => {
        const at = centroid([info.segments[0].a, info.segments[0].b])
        return compare(distanceSquared(at, textAt), rational(1600n)) <= 0
      })
      const eligible: [PathInfo, PathInfo][] = []
      for (let left = 0; left < candidates.length; left += 1) {
        for (let right = left + 1; right < candidates.length; right += 1) {
          const a = candidates[left].segments[0]
          const b = candidates[right].segments[0]
          const directionA = vector(a.a, a.b)
          const directionB = vector(b.a, b.b)
          if (!equal(cross(directionA, directionB), zero()) ||
              !equal(lengthSquared(directionA), lengthSquared(directionB))) continue
          const separation = projectToSegment(a, b.a).distance2
          if (compare(separation, zero()) <= 0 || compare(separation, rational(36n)) > 0) continue
          eligible.push([candidates[left], candidates[right]])
        }
      }
      const participating = [...new Map(eligible.flat().map(info => [info.path.id, info])).values()]
        .sort((left, right) => left.path.id.localeCompare(right.path.id))
      return { text, eligible, participating }
    })
    .filter(candidate => candidate.eligible.length > 0)

  const annotationAdjacency = new Map<number, Set<number>>()
  for (let left = 0; left < windowCandidates.length; left += 1) {
    for (let right = left + 1; right < windowCandidates.length; right += 1) {
      const rightPaths = new Set(windowCandidates[right].participating.map(info => info.path.id))
      if (!windowCandidates[left].participating.some(info => rightPaths.has(info.path.id))) continue
      if (!annotationAdjacency.has(left)) annotationAdjacency.set(left, new Set())
      if (!annotationAdjacency.has(right)) annotationAdjacency.set(right, new Set())
      annotationAdjacency.get(left)!.add(right)
      annotationAdjacency.get(right)!.add(left)
    }
  }
  const visitedAnnotations = new Set<number>()
  for (let start = 0; start < windowCandidates.length; start += 1) {
    if (visitedAnnotations.has(start)) continue
    const pending = [start]
    const component: number[] = []
    visitedAnnotations.add(start)
    while (pending.length > 0) {
      const current = pending.shift()!
      component.push(current)
      for (const neighbour of [...(annotationAdjacency.get(current) ?? [])].sort((a, b) => a - b)) {
        if (visitedAnnotations.has(neighbour)) continue
        visitedAnnotations.add(neighbour)
        pending.push(neighbour)
      }
    }
    component.sort((a, b) => a - b)
    const competingAnnotations = component.length > 1
    if (!competingAnnotations && windowCandidates[component[0]].eligible.length === 1) {
      const { text, eligible } = windowCandidates[component[0]]
      const matched = eligible[0]
      const at = centroid(matched.flatMap(info => [info.segments[0].a, info.segments[0].b]))
      observations.push(observation('window', matched, [text], at, 'window-pair-label@1', 'equal-parallel-pair-with-positive-separation-at-most-6pt'))
      consumedText.add(text.id)
      for (const info of matched) quarantined.add(info.path.id)
      continue
    }

    const participating = [...new Map(component.flatMap(index => windowCandidates[index].participating)
      .map(info => [info.path.id, info])).values()].sort((left, right) => left.path.id.localeCompare(right.path.id))
    const competingTexts = component.map(index => windowCandidates[index].text)
      .sort((left, right) => left.id.localeCompare(right.id))
    for (const text of competingTexts) consumedText.add(text.id)
    for (const info of participating) {
      quarantined.add(info.path.id)
      unknown.add(info.path.id)
    }
    ambiguities.push({
      code: 'room-ambiguous-partition',
      message: competingAnnotations
        ? 'Competing window annotations share eligible geometry; no window winner was selected.'
        : 'Competing window line pairs require review; no window winner was selected.',
      sourcePathIds: participating.map(info => info.path.id),
      sourceTextIds: competingTexts.map(text => text.id),
    })
  }

  const stairPaths = new Set<string>()
  for (const text of texts.filter(item => /\bSTAIR\b/i.test(item.text) && !consumedText.has(item.id))) {
    const textAt = point(text.planPosition.x, text.planPosition.y)
    const candidates = singleLines.filter(info => {
      const at = centroid([info.segments[0].a, info.segments[0].b])
      return compare(distanceSquared(at, textAt), rational(1600n)) <= 0
    })
    const parallel = candidates.filter(info => equal(cross(vector(candidates[0]?.segments[0].a ?? zeroPoint(), candidates[0]?.segments[0].b ?? zeroPoint()), vector(info.segments[0].a, info.segments[0].b)), zero()))
    const firstLength = parallel[0] ? lengthSquared(vector(parallel[0].segments[0].a, parallel[0].segments[0].b)) : zero()
    const repeated = parallel.filter(info => equal(lengthSquared(vector(info.segments[0].a, info.segments[0].b)), firstLength))
    if (repeated.length < 3) continue
    const at = centroid(repeated.flatMap(info => [info.segments[0].a, info.segments[0].b]))
    observations.push(observation('stair', repeated, [text], at, 'stair-repetition-label@1', 'three-or-more-equal-parallel-lines'))
    consumedText.add(text.id)
    for (const info of repeated) {
      stairPaths.add(info.path.id)
      quarantined.add(info.path.id)
    }
  }

  const closed = infos.flatMap(info => info.closedFaces.map(face => ({ info, face })))
  const featurePatterns: [GeometryObservation['kind'], RegExp][] = [
    ['closet', /\bCLOSET\b/i],
    ['elevator', /\bELEVATOR\b/i],
    ['plumbing', /\b(?:SINK|TOILET|LAVATORY|PLUMBING)\b/i],
    ['appliance', /\b(?:RANGE|OVEN|REFRIGERATOR|APPLIANCE)\b/i],
    ['corridor', /\b(?:CORRIDOR|HALLWAY)\b/i],
  ]
  for (const [kind, pattern] of featurePatterns) {
    const matchingTexts = texts.filter(text => !consumedText.has(text.id) && pattern.test(text.text))
    for (const text of matchingTexts) {
      const at = point(text.planPosition.x, text.planPosition.y)
      const enclosing = closed
        .filter(item => pointInR(item.face.points, at, false))
        .sort((left, right) => compare(areaTwice(left.face.points), areaTwice(right.face.points)) || left.info.path.id.localeCompare(right.info.path.id))[0]
      if (!enclosing) continue
      const associated = infos.filter(info => info.path.id === enclosing.info.path.id ||
        (info.path.id !== enclosing.info.path.id && allPointsStrictlyInside(info.points, enclosing.face)))
      observations.push(observation(kind, associated, [text], at, 'closed-feature-label@1', 'smallest-enclosing-closed-face'))
      if (kind !== 'corridor') {
        consumedText.add(text.id)
        for (const info of associated) quarantined.add(info.path.id)
      }
    }
  }

  for (const text of texts.filter(item => /\bEXTERIOR\s+WALL\b/i.test(item.text) && !consumedText.has(item.id))) {
    const at = point(text.planPosition.x, text.planPosition.y)
    const candidates = infos.flatMap(info => info.segments.map(segment => ({ info, segment, projection: projectToSegment(segment, at) })))
      .filter(item => compare(item.projection.distance2, rational(900n)) <= 0)
      .sort((left, right) => compare(left.projection.distance2, right.projection.distance2) || pointKey(left.segment.a).localeCompare(pointKey(right.segment.a)))
    const nearest = candidates[0]
    if (!nearest) continue
    observations.push(observation('exterior-wall', [nearest.info], [text], nearest.projection.at, 'exterior-wall-label@1', 'explicit-segment-within-30pt'))
    consumedText.add(text.id)
  }

  // A disconnected, unlabelled component inside a labelled closed boundary is
  // source content, not a wall face. Connected partitions and labelled nested
  // rooms remain in the planar graph and produce their own review evidence.
  const labelledOuter = closed.filter(item => strictTextInside(item.face, texts, consumedText).length > 0)
  const protectedPaths = new Set(labelledOuter.map(item => item.info.path.id))
  for (const info of infos) {
    if (quarantined.has(info.path.id) || protectedPaths.has(info.path.id)) continue
    const enclosing = labelledOuter.find(item => item.info.path.id !== info.path.id && allPointsStrictlyInside(info.points, item.face))
    if (enclosing) {
      const mergeable = info.segments.length > 0 && info.segments.every(candidate =>
        enclosing.info.segments.some(boundary =>
          equal(cross(vector(candidate.a, candidate.b), vector(boundary.a, boundary.b)), zero()) &&
          compare(projectToSegment(boundary, candidate.a).distance2, maximumOffset2) <= 0 &&
          compare(projectToSegment(boundary, candidate.b).distance2, maximumOffset2) <= 0))
      if (mergeable) continue
      quarantined.add(info.path.id)
      unknown.add(info.path.id)
    }
  }

  observations.sort((left, right) => left.kind.localeCompare(right.kind) || comparePoints(left.atR, right.atR) ||
    canonicalize(left.evidence).localeCompare(canonicalize(right.evidence)))
  return { observations, quarantined, unknown, consumedText, ambiguities }
}

function zeroPoint(): RPoint {
  return { x: zero(), y: zero() }
}

function canonicalSegment(segment: Segment): Segment {
  return comparePoints(segment.a, segment.b) <= 0 ? segment : { ...segment, a: segment.b, b: segment.a }
}

function snapEndpoints(
  segments: Segment[],
  maximum: Rational,
): { segments: Segment[]; ambiguities: RoomDetectionFinding[] } {
  const unique = new Map<string, RPoint>()
  const owners = new Map<string, Set<number>>()
  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index]
    for (const endpoint of [segment.a, segment.b]) {
      const key = pointKey(endpoint)
      unique.set(key, endpoint)
      const segmentOwners = owners.get(key) ?? new Set<number>()
      segmentOwners.add(index)
      owners.set(key, segmentOwners)
    }
  }
  const pairs: { left: RPoint; right: RPoint; distance2: Rational }[] = []
  const values = [...unique.values()]
  const maximum2 = multiply(maximum, maximum)
  for (let left = 0; left < values.length; left += 1) {
    for (let right = left + 1; right < values.length; right += 1) {
      const leftOwners = owners.get(pointKey(values[left]))!
      const rightOwners = owners.get(pointKey(values[right]))!
      if ([...leftOwners].some(index => rightOwners.has(index))) continue
      const distance2 = distanceSquared(values[left], values[right])
      if (compare(distance2, zero()) > 0 && compare(distance2, maximum2) <= 0) {
        pairs.push({ left: values[left], right: values[right], distance2 })
      }
    }
  }
  pairs.sort((left, right) => compare(left.distance2, right.distance2) ||
    pointKey(left.left).localeCompare(pointKey(right.left)) || pointKey(left.right).localeCompare(pointKey(right.right)))

  const pairKey = (left: RPoint, right: RPoint) => [pointKey(left), pointKey(right)].sort().join('>')
  const adjacency = new Map<string, Set<string>>()
  for (const pair of pairs) {
    const leftKey = pointKey(pair.left)
    const rightKey = pointKey(pair.right)
    if (!adjacency.has(leftKey)) adjacency.set(leftKey, new Set())
    if (!adjacency.has(rightKey)) adjacency.set(rightKey, new Set())
    adjacency.get(leftKey)!.add(rightKey)
    adjacency.get(rightKey)!.add(leftKey)
  }
  const visited = new Set<string>()
  const ambiguousPairs = new Set<string>()
  const ambiguities: RoomDetectionFinding[] = []
  for (const start of [...adjacency.keys()].sort()) {
    if (visited.has(start)) continue
    const pending = [start]
    const component = new Set<string>([start])
    visited.add(start)
    while (pending.length > 0) {
      const current = pending.shift()!
      for (const neighbour of [...adjacency.get(current)!].sort()) {
        if (visited.has(neighbour)) continue
        visited.add(neighbour)
        component.add(neighbour)
        pending.push(neighbour)
      }
    }
    if (![...component].some(key => adjacency.get(key)!.size > 1)) continue
    const sourcePathIds = new Set<string>()
    for (const key of [...component].sort()) {
      for (const owner of owners.get(key)!) {
        for (const sourcePathId of segments[owner].sourcePathIds) sourcePathIds.add(sourcePathId)
      }
    }
    for (const pair of pairs) {
      if (component.has(pointKey(pair.left)) && component.has(pointKey(pair.right))) {
        ambiguousPairs.add(pairKey(pair.left, pair.right))
      }
    }
    ambiguities.push({
      code: 'room-ambiguous-partition',
      message: 'Competing endpoint snaps require review; no snap winner was selected.',
      sourcePathIds: [...sourcePathIds].sort(),
    })
  }

  const mapping = new Map<string, RPoint>()
  const used = new Set<string>()
  for (const pair of pairs) {
    const leftKey = pointKey(pair.left)
    const rightKey = pointKey(pair.right)
    if (ambiguousPairs.has(pairKey(pair.left, pair.right)) || used.has(leftKey) || used.has(rightKey)) continue
    const ordered = [pair.left, pair.right].sort(comparePoints)
    mapping.set(pointKey(ordered[1]), ordered[0])
    used.add(leftKey)
    used.add(rightKey)
  }
  return {
    segments: segments.map(segment => {
      const a = mapping.get(pointKey(segment.a)) ?? segment.a
      const b = mapping.get(pointKey(segment.b)) ?? segment.b
      const provenance = [...segment.provenance]
      if (!samePoint(a, segment.a) || !samePoint(b, segment.b)) {
        provenance.push({
          kind: 'snap',
          sourcePathIds: [...segment.sourcePathIds],
          detail: `${pointKey(segment.a)}>${pointKey(a)};${pointKey(segment.b)}>${pointKey(b)}`,
        })
      }
      return { ...segment, a, b, provenance }
    }).filter(segment => !samePoint(segment.a, segment.b)),
    ambiguities,
  }
}

function mergeCollinear(segments: Segment[], maximumOffset: Rational): Segment[] {
  const ordered = segments.map(canonicalSegment).sort((left, right) =>
    comparePoints(left.a, right.a) || comparePoints(left.b, right.b) || left.sourcePathIds[0].localeCompare(right.sourcePathIds[0]))
  const used = new Set<number>()
  const output: Segment[] = []
  const maximum2 = multiply(maximumOffset, maximumOffset)
  for (let index = 0; index < ordered.length; index += 1) {
    if (used.has(index)) continue
    const reference = ordered[index]
    const direction = vector(reference.a, reference.b)
    const members: { segment: Segment; start: Rational; end: Rational; index: number }[] = []
    for (let other = index; other < ordered.length; other += 1) {
      if (used.has(other)) continue
      const candidate = ordered[other]
      if (!equal(cross(direction, vector(candidate.a, candidate.b)), zero())) continue
      const lineDistance2 = (value: RPoint) => {
        const offset = cross(direction, vector(reference.a, value))
        return divide(multiply(offset, offset), lengthSquared(direction))
      }
      if (compare(lineDistance2(candidate.a), maximum2) > 0 ||
          compare(lineDistance2(candidate.b), maximum2) > 0) continue
      const start = segmentParameter(reference, candidate.a)
      const end = segmentParameter(reference, candidate.b)
      members.push({
        segment: candidate,
        start: compare(start, end) <= 0 ? start : end,
        end: compare(start, end) <= 0 ? end : start,
        index: other,
      })
    }
    members.sort((left, right) => compare(left.start, right.start) || compare(left.end, right.end) ||
      pointKey(left.segment.a).localeCompare(pointKey(right.segment.a)))
    let current: typeof members[number] | null = null
    const flush = () => {
      if (!current) return
      const sources = members.filter(item => compare(item.start, current!.end) <= 0 && compare(item.end, current!.start) >= 0)
      const sourcePathIds = [...new Set(sources.flatMap(item => item.segment.sourcePathIds))].sort()
      const provenance = sources.flatMap(item => item.segment.provenance)
      if (sources.length > 1) provenance.push({ kind: 'merge', sourcePathIds, detail: `${pointKey(interpolate(reference.a, reference.b, current!.start))}>${pointKey(interpolate(reference.a, reference.b, current!.end))}` })
      output.push({
        a: interpolate(reference.a, reference.b, current.start),
        b: interpolate(reference.a, reference.b, current.end),
        sourcePathIds,
        provenance,
      })
      for (const source of sources) used.add(source.index)
      current = null
    }
    for (const member of members) {
      if (!current) {
        current = member
        continue
      }
      if (compare(member.start, current.end) <= 0) {
        if (compare(member.end, current.end) > 0) current = { ...current, end: member.end }
      } else {
        flush()
        current = member
      }
    }
    flush()
  }
  return output
}

function splitIntersections(segments: Segment[]): Segment[] {
  const points = segments.map(segment => [segment.a, segment.b])
  for (let left = 0; left < segments.length; left += 1) {
    for (let right = left + 1; right < segments.length; right += 1) {
      const a = segments[left]
      const b = segments[right]
      const r = vector(a.a, a.b)
      const s = vector(b.a, b.b)
      const denominator = cross(r, s)
      if (!equal(denominator, zero())) {
        const delta = vector(a.a, b.a)
        const t = divide(cross(delta, s), denominator)
        const u = divide(cross(delta, r), denominator)
        if (compare(t, zero()) >= 0 && compare(t, one()) <= 0 && compare(u, zero()) >= 0 && compare(u, one()) <= 0) {
          const at = interpolate(a.a, a.b, t)
          points[left].push(at)
          points[right].push(at)
        }
      } else if (equal(cross(r, vector(a.a, b.a)), zero())) {
        for (const candidate of [b.a, b.b]) if (onSegment(a.a, a.b, candidate)) points[left].push(candidate)
        for (const candidate of [a.a, a.b]) if (onSegment(b.a, b.b, candidate)) points[right].push(candidate)
      }
    }
  }
  const unique = new Map<string, Segment>()
  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index]
    const distinct = new Map(points[index].map(item => [pointKey(item), item]))
    const ordered = [...distinct.values()].sort((left, right) => compare(segmentParameter(segment, left), segmentParameter(segment, right)))
    for (let part = 0; part + 1 < ordered.length; part += 1) {
      const a = ordered[part]
      const b = ordered[part + 1]
      if (samePoint(a, b)) continue
      const canonical = canonicalSegment({ ...segment, a, b })
      const key = `${pointKey(canonical.a)}>${pointKey(canonical.b)}`
      const existing = unique.get(key)
      if (existing) {
        existing.sourcePathIds = [...new Set([...existing.sourcePathIds, ...segment.sourcePathIds])].sort()
        existing.provenance.push(...segment.provenance)
      } else {
        unique.set(key, { a: canonical.a, b: canonical.b, sourcePathIds: [...segment.sourcePathIds].sort(), provenance: [...segment.provenance] })
      }
    }
  }
  return [...unique.values()].sort((left, right) => comparePoints(left.a, right.a) || comparePoints(left.b, right.b))
}

function canonicalCycle(points: RPoint[]): RPoint[] {
  let cycle = points.map(item => ({ x: rational(item.x.n, item.x.d), y: rational(item.y.n, item.y.d) }))
  if (compare(areaTwice(cycle), zero()) < 0) cycle.reverse()
  let start = 0
  for (let index = 1; index < cycle.length; index += 1) {
    if (comparePoints(cycle[index], cycle[start]) < 0) start = index
  }
  return [...cycle.slice(start), ...cycle.slice(0, start)]
}

function properIntersection(a: Segment, b: Segment): boolean {
  const first = orientation(a.a, a.b, b.a)
  const second = orientation(a.a, a.b, b.b)
  const third = orientation(b.a, b.b, a.a)
  const fourth = orientation(b.a, b.b, a.b)
  return compare(first, zero()) * compare(second, zero()) < 0 && compare(third, zero()) * compare(fourth, zero()) < 0
}

function positiveAreaOverlap(a: RPoint[], b: RPoint[]): boolean {
  if (a.some(candidate => pointInR(b, candidate, false)) ||
      b.some(candidate => pointInR(a, candidate, false))) return true
  const edges = (points: RPoint[], owner: string): Segment[] => points.map((start, index) => ({
    a: start,
    b: points[(index + 1) % points.length],
    sourcePathIds: [owner],
    provenance: [],
  }))
  const pieces = splitIntersections([...edges(a, 'a'), ...edges(b, 'b')])
  return pieces.some(piece => {
    const midpoint = interpolate(piece.a, piece.b, rational(1n, 2n))
    return (piece.sourcePathIds.includes('a') && pointInR(b, midpoint, false)) ||
      (piece.sourcePathIds.includes('b') && pointInR(a, midpoint, false))
  })
}

function selfCrossing(points: RPoint[]): boolean {
  const edges = points.map((a, index) => ({ a, b: points[(index + 1) % points.length], sourcePathIds: [], provenance: [] }))
  for (let left = 0; left < edges.length; left += 1) {
    for (let right = left + 1; right < edges.length; right += 1) {
      if (right === left || right === (left + 1) % edges.length || left === (right + 1) % edges.length) continue
      if (properIntersection(edges[left], edges[right])) return true
    }
  }
  return false
}

type HalfEdge = {
  from: string
  to: string
  segment: Segment
  twin: number
  visited: boolean
}

type TraversedFace = {
  points: RPoint[]
  segments: Segment[]
  area: Rational
}

function traverseFaces(segments: Segment[]): { bounded: TraversedFace[]; exterior: TraversedFace[]; degenerate: TraversedFace[] } {
  const nodes = new Map<string, RPoint>()
  const edges: HalfEdge[] = []
  const adjacency = new Map<string, number[]>()
  for (const segment of segments) {
    const a = pointKey(segment.a)
    const b = pointKey(segment.b)
    nodes.set(a, segment.a)
    nodes.set(b, segment.b)
    const forward = edges.length
    edges.push({ from: a, to: b, segment, twin: forward + 1, visited: false })
    edges.push({ from: b, to: a, segment, twin: forward, visited: false })
    adjacency.set(a, [...(adjacency.get(a) ?? []), forward])
    adjacency.set(b, [...(adjacency.get(b) ?? []), forward + 1])
  }

  const directionCompare = (leftIndex: number, rightIndex: number) => {
    const leftEdge = edges[leftIndex]
    const rightEdge = edges[rightIndex]
    const left = vector(nodes.get(leftEdge.from)!, nodes.get(leftEdge.to)!)
    const right = vector(nodes.get(rightEdge.from)!, nodes.get(rightEdge.to)!)
    const leftHalf = compare(left.y, zero()) > 0 || (equal(left.y, zero()) && compare(left.x, zero()) >= 0) ? 0 : 1
    const rightHalf = compare(right.y, zero()) > 0 || (equal(right.y, zero()) && compare(right.x, zero()) >= 0) ? 0 : 1
    return leftHalf - rightHalf || -compare(cross(left, right), zero()) ||
      leftEdge.segment.sourcePathIds[0].localeCompare(rightEdge.segment.sourcePathIds[0]) ||
      pointKey(nodes.get(leftEdge.to)!).localeCompare(pointKey(nodes.get(rightEdge.to)!))
  }
  for (const outgoing of adjacency.values()) outgoing.sort(directionCompare)

  const bounded: TraversedFace[] = []
  const exterior: TraversedFace[] = []
  const degenerate: TraversedFace[] = []
  for (let start = 0; start < edges.length; start += 1) {
    if (edges[start].visited) continue
    const faceSegments: Segment[] = []
    const points: RPoint[] = []
    let current = start
    let steps = 0
    do {
      const edge = edges[current]
      edge.visited = true
      faceSegments.push(edge.segment)
      points.push(nodes.get(edge.from)!)
      const outgoing = adjacency.get(edge.to)!
      const twinPosition = outgoing.indexOf(edge.twin)
      current = outgoing[(twinPosition - 1 + outgoing.length) % outgoing.length]
      steps += 1
      if (steps > edges.length + 1) throw new Error('Half-edge traversal did not close within the planar graph.')
    } while (current !== start && !edges[current].visited)
    if (current !== start || points.length < 2) continue
    const area = areaTwice(points)
    const face = { points, segments: faceSegments, area }
    if (compare(area, zero()) > 0) bounded.push(face)
    else if (compare(area, zero()) < 0) exterior.push(face)
    else degenerate.push(face)
  }
  return { bounded, exterior, degenerate }
}

function addFinding(findings: Map<string, RoomDetectionFinding>, finding: RoomDetectionFinding) {
  const normalized = { ...finding, sourcePathIds: [...new Set(finding.sourcePathIds)].sort() }
  findings.set(canonicalize(normalized), normalized)
}

function runtimePolicy(policy: RoomDetectionPolicy): RuntimePolicy {
  if (policy.algorithm !== 'planar-wall-faces@1') throw new Error('Unsupported room detection algorithm.')
  if (policy.maxEndpointGapPt !== DEFAULT_ROOM_DETECTION_POLICY.maxEndpointGapPt ||
      policy.maxCollinearOffsetPt !== DEFAULT_ROOM_DETECTION_POLICY.maxCollinearOffsetPt ||
      policy.minSegmentLengthPt !== DEFAULT_ROOM_DETECTION_POLICY.minSegmentLengthPt) {
    throw new Error('Room detection geometric policy bounds are literal and cannot be changed.')
  }
  if (!Number.isSafeInteger(policy.maxFaces) || policy.maxFaces < 1 || policy.maxFaces > 1000 ||
      !Number.isSafeInteger(policy.maxRoomVertices) || policy.maxRoomVertices < 3 || policy.maxRoomVertices > 200) {
    throw new Error('Room detection resource policy exceeds its literal ceilings.')
  }
  return {
    maxGap: decimalRational(policy.maxEndpointGapPt),
    maxOffset: decimalRational(policy.maxCollinearOffsetPt),
    minLength: decimalRational(policy.minSegmentLengthPt),
    maxFaces: policy.maxFaces,
    maxRoomVertices: policy.maxRoomVertices,
  }
}

function touchesPage(points: RPoint[], extraction: VectorExtraction): boolean {
  const width = decimalRational(extraction.source.widthPt)
  const height = decimalRational(extraction.source.heightPt)
  return points.some(item => equal(item.x, zero()) || equal(item.y, zero()) || equal(item.x, width) || equal(item.y, height))
}

function boundaryKey(points: RPoint[]): string {
  return canonicalize(points.map((a, index) => {
    const b = points[(index + 1) % points.length]
    return [pointKey(a), pointKey(b)].sort()
  }).sort())
}

function provenPageExterior(face: TraversedFace, exterior: TraversedFace[], extraction: VectorExtraction): boolean {
  const width = point(extraction.source.widthPt, '0')
  const height = point('0', extraction.source.heightPt)
  const pageCorner = point(extraction.source.widthPt, extraction.source.heightPt)
  const pageBoundary = boundaryKey([zeroPoint(), width, pageCorner, height])
  const faceBoundary = boundaryKey(face.points)
  return faceBoundary === pageBoundary && exterior.some(candidate => boundaryKey(candidate.points) === faceBoundary)
}

function sourceIds(segments: Segment[]): string[] {
  return [...new Set(segments.flatMap(segment => segment.sourcePathIds))].sort()
}

function comparePlanPoints(left: PlanPoint, right: PlanPoint): number {
  const y = new ExactDecimal(left.y).comparedTo(new ExactDecimal(right.y))
  return y || new ExactDecimal(left.x).comparedTo(new ExactDecimal(right.x))
}

function observationIdentity(item: GeometryObservation): unknown {
  return { kind: item.kind, at: item.at, evidence: item.evidence }
}

function publicObservation(item: ObservationR): GeometryObservation {
  const { atR, ...unsigned } = item
  return { ...unsigned, at: planPoint(atR) }
}

export async function detectRooms(
  extraction: VectorExtraction,
  policy: RoomDetectionPolicy = DEFAULT_ROOM_DETECTION_POLICY,
): Promise<RoomDetectionResult> {
  const limits = runtimePolicy(policy)
  if (extraction.algorithm !== 'pdfjs-operator-text@1') throw new Error('Unsupported vector extraction algorithm.')
  const infos = extraction.paths.map(pathInfo)
  const recognized = recognizeObservations(infos, extraction.text, limits.maxOffset)
  const findings = new Map<string, RoomDetectionFinding>()
  for (const ambiguity of recognized.ambiguities) addFinding(findings, ambiguity)
  for (const info of infos.filter(item => recognized.unknown.has(item.path.id))) {
    const endpointDegrees = new Map<string, number>()
    for (const segment of info.segments) {
      for (const endpoint of [segment.a, segment.b]) {
        const key = pointKey(endpoint)
        endpointDegrees.set(key, (endpointDegrees.get(key) ?? 0) + 1)
      }
    }
    if ([...endpointDegrees.values()].some(degree => degree % 2 !== 0)) addFinding(findings, {
      code: 'room-open',
      message: 'Unrecognized open source geometry remains quarantined for review.',
      sourcePathIds: [info.path.id],
    })
  }

  const activeClosed = infos.flatMap(info => info.closedFaces
    .filter(() => !recognized.quarantined.has(info.path.id))
    .map(face => ({ info, face })))
  const duplicateCycles = new Map<string, { info: PathInfo; face: ClosedFace }[]>()
  for (const item of activeClosed) {
    const key = canonicalize(canonicalCycle(item.face.points).map(planPoint))
    duplicateCycles.set(key, [...(duplicateCycles.get(key) ?? []), item])
  }
  for (const duplicates of duplicateCycles.values()) {
    if (duplicates.length < 2) continue
    addFinding(findings, {
      code: 'room-duplicate',
      message: 'Identical canonical closed source cycles require duplicate review.',
      sourcePathIds: duplicates.map(item => item.info.path.id),
    })
  }
  for (let left = 0; left < activeClosed.length; left += 1) {
    for (let right = left + 1; right < activeClosed.length; right += 1) {
      const a = activeClosed[left]
      const b = activeClosed[right]
      if (canonicalize(canonicalCycle(a.face.points).map(planPoint)) === canonicalize(canonicalCycle(b.face.points).map(planPoint))) continue
      if (positiveAreaOverlap(a.face.points, b.face.points)) addFinding(findings, {
        code: 'room-overlap',
        message: 'Closed source regions overlap; no arbitrary region winner was selected.',
        sourcePathIds: [a.info.path.id, b.info.path.id],
      })
    }
  }

  const minimumLength2 = multiply(limits.minLength, limits.minLength)
  const rawSegments = infos.filter(info => !recognized.quarantined.has(info.path.id) && !info.curved)
    .flatMap(info => info.segments)
    .filter(segment => compare(lengthSquared(vector(segment.a, segment.b)), minimumLength2) >= 0)
  const snapped = snapEndpoints(rawSegments, limits.maxGap)
  for (const ambiguity of snapped.ambiguities) addFinding(findings, ambiguity)
  const merged = mergeCollinear(snapped.segments, limits.maxOffset)
  const segments = splitIntersections(merged)
  const traversed = traverseFaces(segments)

  const allSources = sourceIds(segments)
  for (const face of traversed.degenerate) {
    addFinding(findings, {
      code: 'room-open',
      message: 'Open or degenerate wall geometry did not produce a closed room.',
      sourcePathIds: sourceIds(face.segments),
    })
  }
  for (const face of traversed.exterior.filter(item => touchesPage(item.points, extraction))) {
    addFinding(findings, {
      code: 'room-exterior-unbounded',
      message: 'A face touching the page extent cannot be proven to be a bounded room.',
      sourcePathIds: sourceIds(face.segments),
    })
  }

  const boundedCandidates = traversed.bounded.filter(face => {
    if (provenPageExterior(face, traversed.exterior, extraction)) {
      addFinding(findings, {
        code: 'room-exterior-unbounded',
        message: 'The planar exterior twin and complete page perimeter prove the page exterior, not a room.',
        sourcePathIds: sourceIds(face.segments),
      })
      return false
    }
    return true
  })
  if (boundedCandidates.length > limits.maxFaces || boundedCandidates.some(face => face.points.length > limits.maxRoomVertices)) {
    addFinding(findings, {
      code: 'room-resource-limit',
      message: 'Room detection exceeded the configured face or room-vertex ceiling; no partial face set was selected.',
      sourcePathIds: allSources,
    })
    const result = { policy, rooms: [], findings: [...findings.values()].sort((a, b) => canonicalize(a).localeCompare(canonicalize(b))) }
    return { ...result, digest: await contentDigest(result) }
  }

  // Preserve crossing strokes for clipped room previews. A closed face with
  // an off-page vertex cannot be accepted as a fully visible room.
  const pageWidth = decimalRational(extraction.source.widthPt)
  const pageHeight = decimalRational(extraction.source.heightPt)
  const uniqueFaces = new Map<string, TraversedFace>()
  for (const face of boundedCandidates) {
    if (face.points.some(p => compare(p.x, zero()) < 0 || compare(p.y, zero()) < 0 ||
        compare(p.x, pageWidth) > 0 || compare(p.y, pageHeight) > 0)) {
      throw new Error('Closed room contour extends outside the visible page. Supply a plan with complete room outlines.')
    }
    if (selfCrossing(face.points)) {
      addFinding(findings, {
        code: 'room-ambiguous-partition',
        message: 'A self-crossing traversed face requires partition review.',
        sourcePathIds: sourceIds(face.segments),
      })
      continue
    }
    let canonical: TraversedFace
    try {
      const cycle = canonicalCycle(face.points)
      canonical = { ...face, points: cycle }
      const key = canonicalize(cycle.map(planPoint))
      if (uniqueFaces.has(key)) {
        addFinding(findings, {
          code: 'room-duplicate',
          message: 'Duplicate planar faces share one canonical cycle and require review.',
          sourcePathIds: [...sourceIds(uniqueFaces.get(key)!.segments), ...sourceIds(face.segments)],
        })
        continue
      }
      uniqueFaces.set(key, canonical)
    } catch {
      addFinding(findings, {
        code: 'room-ambiguous-partition',
        message: 'A non-terminating exact intersection cannot be represented as normalized decimal room geometry.',
        sourcePathIds: sourceIds(face.segments),
      })
    }
  }

  const rooms: DetectedRoom[] = []
  for (const face of uniqueFaces.values()) {
    const polygon = face.points.map(planPoint)
    const labelRecords = extraction.text.filter(text => text.text.trim().length > 0 && !recognized.consumedText.has(text.id) &&
      pointInR(face.points, point(text.planPosition.x, text.planPosition.y), false))
      .sort((left, right) => left.text.localeCompare(right.text) || left.id.localeCompare(right.id))
    const wallText = extraction.text.filter(text => text.text.trim().length > 0 && !recognized.consumedText.has(text.id) &&
      face.points.some((a, index) => onSegment(a, face.points[(index + 1) % face.points.length], point(text.planPosition.x, text.planPosition.y))))
    const roomPaths = sourceIds(face.segments)
    const roomObservation = (item: ObservationR) => pointInR(face.points, item.atR, true)
    const openings = recognized.observations.filter(item => item.kind === 'door' && roomObservation(item))
      .map(publicObservation)
    const features = recognized.observations.filter(item => item.kind !== 'door' && roomObservation(item))
      .map(publicObservation)
    const unknownPaths = infos.filter(info => recognized.unknown.has(info.path.id) &&
      info.points.some(item => pointInR(face.points, item, true)))
    const unresolved = [
      ...wallText.map(text => `text-on-wall:${text.id}`),
      ...unknownPaths.map(info => `unknown-source-content:${info.path.id}`),
    ]
    const alternatives = labelRecords.length > 1 ? labelRecords.map(text => ({
      label: text.text,
      evidence: [`source-text:${text.id}`, 'Multiple labels occupy one planar face; no label was selected automatically.'],
    })) : []
    if (labelRecords.length > 1) {
      unresolved.push('multiple-labels:room-ambiguous-partition')
      addFinding(findings, {
        code: 'room-ambiguous-partition',
        message: 'Multiple labels occupy one closed face; room identity remains reviewable.',
        sourcePathIds: roomPaths,
      })
    }

    const identityContent = {
      polygon,
      labels: labelRecords.map(text => text.text),
      openings: openings.map(observationIdentity),
      features: features.map(observationIdentity),
    }
    const detectionId = deterministicUuid('studio.room-detection@1', canonicalize(identityContent))
    const geometryProvenance = face.segments.flatMap(segment => segment.provenance)
    const unsigned: Omit<DetectedRoom, 'digest'> = {
      detectionId,
      algorithm: 'planar-wall-faces@1',
      sourceSha256: extraction.source.sha256,
      page: extraction.source.page,
      sourcePathIds: roomPaths,
      labelTextIds: labelRecords.map(text => text.id).sort(),
      labelEvidence: labelRecords.map(text => ({ textId: text.id, label: text.text }))
        .sort((left, right) => left.textId.localeCompare(right.textId)),
      polygon,
      openings,
      features,
      confidence: labelRecords.length > 0 ? 'closed-geometry-with-label-evidence; review required' : 'closed-geometry; no label evidence',
      alternatives,
      unresolved: [...new Set(unresolved)].sort(),
    }
    const digest = await contentDigest({ ...unsigned, geometryProvenance, recognizers: RECOGNIZER_MANIFEST })
    rooms.push({ ...unsigned, digest })
  }

  rooms.sort((left, right) => {
    const leftMin = [...left.polygon].sort(comparePlanPoints)[0]
    const rightMin = [...right.polygon].sort(comparePlanPoints)[0]
    return comparePlanPoints(leftMin, rightMin) || left.polygon.length - right.polygon.length || left.detectionId.localeCompare(right.detectionId)
  })
  const orderedFindings = [...findings.values()].sort((left, right) => left.code.localeCompare(right.code) ||
    left.message.localeCompare(right.message) || canonicalize(left.sourcePathIds).localeCompare(canonicalize(right.sourcePathIds)))
  const result = { policy, rooms, findings: orderedFindings }
  return { ...result, digest: await contentDigest(result) }
}
