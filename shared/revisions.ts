import { z } from 'zod'
import type { Floor, Point } from './design.ts'
import { intersects } from './geometry.ts'
import { insideBox } from './scales.ts'

const coordinate = z.number().min(0).max(10000)
const point = z.strictObject({ x: coordinate, y: coordinate })
const boxSchema = z.strictObject({ a: point, b: point })
export const revisionChangeSchema = z.strictObject({
  id: z.uuid(),
  comparison: z.uuid(),
  kind: z.enum(['cloud', 'suggestion']),
  label: z.string().trim().min(1).max(100),
  detail: z.string().max(400),
  status: z.enum(['pending', 'accepted', 'dismissed']),
  target: z.uuid().optional(),
  box: boxSchema.optional(),
})
export const planComparisonSchema = z.strictObject({
  id: z.uuid(),
  baseFloor: z.uuid(),
  revisedFloor: z.uuid(),
  baseSource: z.uuid(),
  revisedSource: z.uuid(),
  createdAt: z.string().max(40),
  offset: z.strictObject({
    x: z.number().min(-10000).max(10000),
    y: z.number().min(-10000).max(10000),
  }),
  clouds: z.int().nonnegative().max(200),
  affected: z.int().nonnegative().max(2500),
  summary: z.string().max(240),
})
export type RevisionChange = z.infer<typeof revisionChangeSchema>
export type PlanComparison = z.infer<typeof planComparisonSchema>
export type Box = { a: Point; b: Point }
export type DifferenceGrid = { columns: number; rows: number; values: number[] }

const uid = () => crypto.randomUUID()
const clamp = (value: number, high: number) => Math.max(0, Math.min(high, value))

export function changeRegions(grid: DifferenceGrid, width: number, height: number): Box[] {
  const { columns, rows, values } = grid
  if (
    !Number.isInteger(columns) ||
    !Number.isInteger(rows) ||
    columns < 1 ||
    rows < 1 ||
    columns > 200 ||
    rows > 200 ||
    values.length !== columns * rows
  )
    throw Error('Invalid difference grid')
  const active = values.map((value) => Number.isFinite(value) && value >= 24)
  const seen = new Set<number>()
  const boxes: Box[] = []
  for (let start = 0; start < active.length && boxes.length < 80; start++) {
    if (!active[start] || seen.has(start)) continue
    const queue = [start]
    seen.add(start)
    let left = start % columns,
      right = left,
      top = Math.floor(start / columns),
      bottom = top
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const cell = queue[cursor]
      const x = cell % columns,
        y = Math.floor(cell / columns)
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      for (const next of [cell - 1, cell + 1, cell - columns, cell + columns]) {
        if (next < 0 || next >= active.length || seen.has(next) || !active[next]) continue
        if ((next === cell - 1 && x === 0) || (next === cell + 1 && x === columns - 1)) continue
        seen.add(next)
        queue.push(next)
      }
    }
    const pad = 4
    boxes.push({
      a: {
        x: clamp((left * width) / columns - pad, width),
        y: clamp((top * height) / rows - pad, height),
      },
      b: {
        x: clamp(((right + 1) * width) / columns + pad, width),
        y: clamp(((bottom + 1) * height) / rows + pad, height),
      },
    })
  }
  return boxes
}

function expanded(box: Box, amount: number): Box {
  return {
    a: { x: box.a.x - amount, y: box.a.y - amount },
    b: { x: box.b.x + amount, y: box.b.y + amount },
  }
}
function routeTouches(points: Point[], box: Box) {
  if (points.some((point) => insideBox(point, box))) return true
  const corners = [
    box.a,
    { x: box.b.x, y: box.a.y },
    box.b,
    { x: box.a.x, y: box.b.y },
  ]
  return points.slice(1).some((point, index) =>
    corners.some((corner, i) => intersects(points[index], point, corner, corners[(i + 1) % 4])),
  )
}

export function markRevision(floor: Floor, comparison: string, boxes: Box[]): Floor {
  const clouds: RevisionChange[] = boxes.slice(0, 80).map((box, index) => ({
    id: uid(),
    comparison,
    kind: 'cloud',
    label: 'Revision cloud ' + (index + 1),
    detail: 'Aligned drawing pixels changed. Visually verify the architectural cause before editing.',
    status: 'pending',
    box,
  }))
  const devices = floor.devices.map((device) => {
    const affected = boxes.some((box) => insideBox(device.at, expanded(box, 12)))
    return affected
      ? { ...device, affected: 'Architectural revision nearby. Verify location and coverage.' }
      : device
  })
  const routes = floor.routes.map((route) => {
    const affected = boxes.some((box) => routeTouches(route.points, box))
    return affected
      ? { ...route, affected: 'Architectural revision crosses this route. Verify and recalculate.' }
      : route
  })
  const suggestions: RevisionChange[] = [
    ...devices.filter((device) => device.affected),
    ...routes.filter((route) => route.affected),
  ]
    .slice(0, 200)
    .map((item) => ({
      id: uid(),
      comparison,
      kind: 'suggestion',
      label: ('points' in item ? 'Affected wiring · ' : 'Affected device · ') + item.label,
      detail:
        'points' in item
          ? 'Review the pathway against the revised architecture, then approve any manual route edit and recalculation.'
          : 'Verify this device against the revised architecture. Reposition only after review; no automatic move is suggested as fact.',
      status: 'pending',
      target: item.id,
    }))
  return {
    ...floor,
    devices,
    routes,
    changes: [
      ...(floor.changes || []).filter((change) => change.comparison !== comparison),
      ...clouds,
      ...suggestions,
    ],
  }
}

export function reviewRevision(floor: Floor, changeId: string, status: 'accepted' | 'dismissed'): Floor {
  const change = floor.changes?.find((item) => item.id === changeId)
  if (!change) return floor
  return {
    ...floor,
    changes: floor.changes?.map((item) => (item.id === changeId ? { ...item, status } : item)),
    devices: floor.devices.map((device) =>
      device.id === change.target ? { ...device, affected: undefined } : device,
    ),
    routes: floor.routes.map((route) =>
      route.id === change.target ? { ...route, affected: undefined } : route,
    ),
  }
}

export function alignmentByText(base: Floor, revised: Floor) {
  const deltas: { x: number; y: number }[] = []
  const used = new Set<string>()
  for (const candidate of base.candidates || []) {
    if (!candidate.at) continue
    const match = (revised.candidates || []).find(
      (item) =>
        item.at &&
        !used.has(item.id) &&
        item.kind === candidate.kind &&
        item.label.toUpperCase() === candidate.label.toUpperCase(),
    )
    if (!match?.at) continue
    used.add(match.id)
    deltas.push({ x: match.at.x - candidate.at.x, y: match.at.y - candidate.at.y })
  }
  const median = (values: number[]) => {
    values.sort((a, b) => a - b)
    return values.length ? values[Math.floor(values.length / 2)] : 0
  }
  return {
    x: Math.max(-10000, Math.min(10000, median(deltas.map((delta) => delta.x)))),
    y: Math.max(-10000, Math.min(10000, median(deltas.map((delta) => delta.y)))),
    matches: deltas.length,
  }
}
