import test from 'node:test'
import assert from 'node:assert/strict'
import { makeProject, projectSchema, uid, lengthFeet } from '../shared/design.ts'
import { areaFeet, pathOf, validShape, shapes, dimensionedRoom } from '../shared/geometry.ts'
import { rectangleFrame } from '../shared/placement.ts'
import { calculate } from '../shared/electrical.ts'
const pt = (x, y) => ({ x, y })
const points = [pt(0, 0), pt(200, 0), pt(200, 100), pt(0, 100)]
const room = { label: 'Lobby', kind: 'Room', id: uid(), locked: false, points }
test('scaled areas, closing edge and enclosed detail uncertainty', () => {
  const f = makeProject('test').floors[0]
  assert.equal(areaFeet(f, room), null)
  f.scale = { a: pt(0, 0), b: pt(100, 0), feet: 10, confirmed: true }
  assert.equal(areaFeet(f, room), 200)
  assert.equal(lengthFeet(f, pathOf(room)), 60)
  assert.equal(areaFeet(f, { ...room, points: [...points].reverse() }), 200)
  f.details = [{ a: pt(30, 30), b: pt(40, 40), scale: null }]
  assert.equal(areaFeet(f, room), null)
  f.details = [{ a: pt(0, 30), b: pt(40, 40), scale: null }]
  assert.equal(lengthFeet(f, pathOf(room)), null)
  f.details = [{ a: pt(0, 0), b: pt(310, 310), scale: { ...f.scale, feet: 20 } }]
  assert.equal(areaFeet(f, room), 800)
})
test('invalid polygons cannot supply areas, and a door has two jambs', () => {
  for (const invalid of [
    [points[0], points[2], points[1], points[3]],
    points.slice(1, 3),
    [...points, points[0]],
    [pt(0, 0), pt(10, 0), pt(5, 0), pt(4, 10)],
  ])
    assert.equal(validShape('Room', invalid), false)
  assert.equal(validShape('Door', points), false)
  assert.equal(validShape('Door', points.slice(0, 2)), true)
})
test('architecture stays outside electrical worksheets and height is optional and bounded', () => {
  const p = makeProject('draft')
  const f = p.floors[0]
  f.routes = shapes.map((kind) => ({
    ...room,
    kind,
    id: uid(),
    points: kind === 'Door' ? points.slice(0, 2) : points,
  }))
  assert.ok(projectSchema.safeParse(p).success)
  assert.deepEqual(calculate(p).circuits, [])
  f.routes[0].ceilingFt = -1
  assert.equal(projectSchema.safeParse(p).success, false)
})

test('dimensionedRoom produces an exact placement-eligible rectangle centered on its target', () => {
  const width = 301.13
  const depth = 199.77
  const center = pt(500, 400)
  const points = dimensionedRoom(center, width, depth)
  assert.deepEqual(points, [
    pt(center.x - width / 2, center.y - depth / 2),
    pt(center.x + width / 2, center.y - depth / 2),
    pt(center.x + width / 2, center.y + depth / 2),
    pt(center.x - width / 2, center.y + depth / 2),
  ])
  const frame = rectangleFrame(points)
  assert.equal(frame.kind, 'rectangle')
  assert.ok(validShape('Room', points))
})
