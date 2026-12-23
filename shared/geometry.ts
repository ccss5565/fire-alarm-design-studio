import type { Floor, Point, Route } from './design.ts'
import { activeScale, insideBox } from './scales.ts'

export const shapes = [
  'Room',
  'Wall',
  'Door',
  'Corridor',
  'Stair',
  'Boundary',
  'Restricted path',
  'Obstacle',
] as const
export const circuits = ['SLC', 'NAC', 'P-Link'] as const
// The legacy electrical engine evaluates only NAC/SLC routes. P-Link remains
// persisted design geometry and contributes resolved loads through load.other.
export const isCircuit = (r: { kind: string }) => r.kind === 'SLC' || r.kind === 'NAC'
export const isCircuitContract = (r: { kind: string }) => circuits.includes(r.kind as typeof circuits[number])
export const isArea = (kind: string) =>
  ['Room', 'Boundary', 'Corridor', 'Stair', 'Obstacle'].includes(kind)
export const layerFor = (kind: string) => {
  if (kind === 'NAC' || kind === 'SLC' || kind === 'P-Link') return 'routes'
  if (kind === 'Wall' || kind === 'Door') return 'walls'
  if (kind === 'Obstacle' || kind === 'Restricted path') return 'restrictions'
  return 'rooms'
}
export const pathOf = (r: Pick<Route, 'kind' | 'points'>) =>
  isArea(r.kind) ? [...r.points, r.points[0]] : r.points
export function dimensionedRoom(center: Point, widthPx: number, depthPx: number): Point[] {
  return [
    { x: center.x - widthPx / 2, y: center.y - depthPx / 2 },
    { x: center.x + widthPx / 2, y: center.y - depthPx / 2 },
    { x: center.x + widthPx / 2, y: center.y + depthPx / 2 },
    { x: center.x - widthPx / 2, y: center.y + depthPx / 2 },
  ]
}
const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
export function intersects(a: Point, b: Point, c: Point, d: Point) {
  for (const k of ['x', 'y'] as const)
    if (Math.max(a[k], b[k]) < Math.min(c[k], d[k]) || Math.max(c[k], d[k]) < Math.min(a[k], b[k]))
      return false
  return cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0
}
function twice(points: Point[]) {
  return Math.abs(
    points.reduce((sum, p, i) => sum + cross(points[0], p, points[(i + 1) % points.length]), 0),
  )
}
export function validShape(kind: string, points: Point[]) {
  const closed = isArea(kind)
  if (
    points.length < (closed ? 3 : 2) ||
    points.length > 500 ||
    (kind === 'Door' && points.length !== 2)
  )
    return false
  if (closed && twice(points) < 1e-6) return false
  const n = points.length
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = points[i],
      b = points[(i + 1) % n],
      c = points[(i + 2) % n]
    if (Math.hypot(a.x - b.x, a.y - b.y) < 1e-6) return false
    if (!closed) continue
    if (cross(a, b, c) === 0 && (a.x - b.x) * (c.x - b.x) + (a.y - b.y) * (c.y - b.y) > 0) return false
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue
      if (intersects(a, b, points[j], points[(j + 1) % n])) return false
    }
  }
  return true
}
export function contains(points: Point[], p: Point) {
  let inside = false
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length]
    if (a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y))
      inside = !inside
  }
  return inside
}
export function areaFeet(f: Floor, r: Route) {
  if (!isArea(r.kind) || !validShape(r.kind, r.points)) return null
  const scale = activeScale(f, pathOf(r))
  if (!scale || f.details?.some((d) => !insideBox(r.points[0], d) && contains(r.points, d.a)))
    return null
  const unit = scale.feet / Math.hypot(scale.a.x - scale.b.x, scale.a.y - scale.b.y)
  return (twice(r.points) * unit * unit) / 2
}
