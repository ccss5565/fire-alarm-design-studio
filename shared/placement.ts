import Decimal from 'decimal.js'
import { canonicalize, contentDigest } from './canonical.ts'
import type { Point, Project } from './design.ts'

const ExactDecimal = Decimal.clone({ precision: 40 })
const RECTANGLE_RELATIVE_TOLERANCE = new ExactDecimal('1e-9')

export type CanonicalPoint = { x: string; y: string }
export type PlacementFinding = {
  code: string
  message: string
  details?: Record<string, string>
}
export type PlacementFailure = { kind: 'failure'; findings: PlacementFinding[] }
export type RectangleFrame = {
  kind: 'rectangle'
  origin: CanonicalPoint
  axisU: CanonicalPoint
  axisV: CanonicalPoint
  lengthU: string
  lengthV: string
}

function decimal(value: number | string) {
  return new ExactDecimal(typeof value === 'number' ? value.toString() : value)
}

function canonicalDecimal(value: number | string) {
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new Error('Placement coordinates must be finite numbers.')
  }
  const result = decimal(value)
  if (!result.isFinite()) throw new Error('Placement coordinates must be finite numbers.')
  return result.toFixed()
}

export function canonicalPoint(point: Point): CanonicalPoint {
  return { x: canonicalDecimal(point.x), y: canonicalDecimal(point.y) }
}

export async function geometryConfirmationDigest(points: Point[]): Promise<string> {
  return contentDigest({ polygon: points.map(canonicalPoint) })
}

function failure(code: string, message: string): PlacementFailure {
  return { kind: 'failure', findings: [{ code, message }] }
}

type DecimalPoint = { x: Decimal; y: Decimal }

function subtract(a: DecimalPoint, b: DecimalPoint): DecimalPoint {
  return { x: a.x.minus(b.x), y: a.y.minus(b.y) }
}

function length(point: DecimalPoint) {
  return point.x.times(point.x).plus(point.y.times(point.y)).sqrt()
}

function cross(a: DecimalPoint, b: DecimalPoint) {
  return a.x.times(b.y).minus(a.y.times(b.x))
}

function dot(a: DecimalPoint, b: DecimalPoint) {
  return a.x.times(b.x).plus(a.y.times(b.y))
}

function relativelyNearZero(value: Decimal, scale: Decimal) {
  return value.abs().div(scale).lte(RECTANGLE_RELATIVE_TOLERANCE)
}

function relativelyEqual(a: Decimal, b: Decimal) {
  return a.minus(b).abs().div(Decimal.max(a.abs(), b.abs())).lte(RECTANGLE_RELATIVE_TOLERANCE)
}

function onSegment(a: DecimalPoint, b: DecimalPoint, point: DecimalPoint) {
  return point.x.gte(Decimal.min(a.x, b.x)) && point.x.lte(Decimal.max(a.x, b.x)) &&
    point.y.gte(Decimal.min(a.y, b.y)) && point.y.lte(Decimal.max(a.y, b.y))
}

function segmentsIntersect(a: DecimalPoint, b: DecimalPoint, c: DecimalPoint, d: DecimalPoint) {
  const abC = cross(subtract(b, a), subtract(c, a))
  const abD = cross(subtract(b, a), subtract(d, a))
  const cdA = cross(subtract(d, c), subtract(a, c))
  const cdB = cross(subtract(d, c), subtract(b, c))
  if (abC.isZero() && onSegment(a, b, c)) return true
  if (abD.isZero() && onSegment(a, b, d)) return true
  if (cdA.isZero() && onSegment(c, d, a)) return true
  if (cdB.isZero() && onSegment(c, d, b)) return true
  return abC.isNegative() !== abD.isNegative() && cdA.isNegative() !== cdB.isNegative()
}

export function rectangleFrame(points: Point[]): RectangleFrame | PlacementFailure {
  if (points.length !== 4) {
    return failure('placement-rectangle-vertices', 'A rectangular Room requires exactly four stored vertices.')
  }
  let canonical: CanonicalPoint[]
  try {
    canonical = points.map(canonicalPoint)
  } catch {
    return failure('placement-non-finite-geometry', 'Room coordinates must be finite numbers.')
  }
  if (new Set(canonical.map((point) => JSON.stringify(point))).size !== 4) {
    return failure('placement-rectangle-distinct', 'Rectangle vertices must be distinct and must not repeat a closing vertex.')
  }
  const vertices = canonical.map((point) => ({ x: decimal(point.x), y: decimal(point.y) }))
  const edges = vertices.map((point, index) => subtract(vertices[(index + 1) % 4], point))
  const lengths = edges.map(length)
  if (lengths.some((value) => value.isZero())) {
    return failure('placement-degenerate', 'Rectangle edges must have nonzero length.')
  }
  if (segmentsIntersect(vertices[0], vertices[1], vertices[2], vertices[3]) ||
      segmentsIntersect(vertices[1], vertices[2], vertices[3], vertices[0])) {
    return failure('placement-self-intersecting', 'The Room boundary must not intersect itself.')
  }
  const perpendicular = edges.every((edge, index) =>
    relativelyNearZero(dot(edge, edges[(index + 1) % 4]), lengths[index].times(lengths[(index + 1) % 4])))
  const parallel = relativelyNearZero(cross(edges[0], edges[2]), lengths[0].times(lengths[2])) &&
    relativelyNearZero(cross(edges[1], edges[3]), lengths[1].times(lengths[3]))
  const equal = relativelyEqual(lengths[0], lengths[2]) && relativelyEqual(lengths[1], lengths[3])
  if (!perpendicular || !parallel || !equal) {
    return failure('placement-not-rectangular', 'The four-sided Room is not rectangular within the geometry tolerance.')
  }
  const axisU = { x: edges[0].x.div(lengths[0]), y: edges[0].y.div(lengths[0]) }
  const towardVertex3 = subtract(vertices[3], vertices[0])
  const axisV = { x: towardVertex3.x.div(lengths[3]), y: towardVertex3.y.div(lengths[3]) }
  return {
    kind: 'rectangle',
    origin: canonical[0],
    axisU: { x: axisU.x.toFixed(), y: axisU.y.toFixed() },
    axisV: { x: axisV.x.toFixed(), y: axisV.y.toFixed() },
    lengthU: lengths[0].toFixed(),
    lengthV: lengths[3].toFixed(),
  }
}

export async function verifyRoomConfirmations(
  before: Project | undefined,
  after: Project,
  actor: string,
): Promise<void> {
  for (const floor of after.floors) {
    const previousFloor = before?.floors.find((candidate) => candidate.id === floor.id)
    for (const room of floor.routes) {
      const confirmation = room.geometryConfirmation
      if (!confirmation) continue
      if (room.kind !== 'Room') throw new Error('Only Room routes can carry geometry confirmation.')
      if (confirmation.polygonDigest !== await geometryConfirmationDigest(room.points)) {
        throw new Error('Room geometry confirmation does not match the current polygon.')
      }
      const previous = previousFloor?.routes.find((candidate) => candidate.id === room.id)?.geometryConfirmation
      const changed = !previous || canonicalize(previous) !== canonicalize(confirmation)
      if (changed && confirmation.confirmedBy !== actor) {
        throw new Error('Room geometry confirmation must be attributed to the authenticated actor.')
      }
    }
  }
}
