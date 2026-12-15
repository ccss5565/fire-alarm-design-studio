import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { makeProject, projectSchema } from '../shared/design.ts'
import {
  canonicalPoint,
  rectangleFrame,
  geometryConfirmationDigest,
} from '../shared/placement.ts'
import { clearChangedRoomConfirmations, confirmRoomGeometry } from '../src/placementActions.ts'

const fixtureDocument = JSON.parse(readFileSync('tests/fixtures/placement.json', 'utf8'))
const fixtures = fixtureDocument.fixtures
const fixture = (fixtureId) => {
  const value = fixtures.find((row) => row.fixtureId === fixtureId)
  assert.ok(value, `Missing independent fixture ${fixtureId}`)
  return value
}

test('canonical points preserve input number meaning without binary fractions', () => {
  assert.deepEqual(canonicalPoint({ x: 0.1, y: 300 }), { x: '0.1', y: '300' })
  assert.throws(() => canonicalPoint({ x: Number.NaN, y: 0 }))
})

test('independent axis-aligned rectangle frame has exact hand-derived dimensions', () => {
  const row = fixture('two-by-one-hand-derived')
  const frame = rectangleFrame(row.polygon)
  assert.equal(frame.kind, 'rectangle')
  assert.deepEqual(frame.origin, { x: '0', y: '0' })
  assert.equal(frame.axisU.x, '1')
  assert.equal(frame.axisU.y, '0')
  assert.equal(frame.axisV.x, '0')
  assert.equal(frame.axisV.y, '1')
  assert.equal(frame.lengthU, '400')
  assert.equal(frame.lengthV, '200')
})

test('independent rotated rectangle frame preserves the documented origin and axes', () => {
  const row = fixture('rotated-square-hand-derived')
  const frame = rectangleFrame(row.polygon)
  assert.equal(frame.kind, 'rectangle')
  assert.deepEqual(frame.origin, { x: '0', y: '0' })
  assert.deepEqual(frame.axisU, row.axes.u)
  assert.deepEqual(frame.axisV, row.axes.v)
  assert.equal(frame.lengthU, row.expected.unscaledLengthU)
  assert.equal(frame.lengthV, row.expected.unscaledLengthV)
})

test('near rectangles follow the explicit relative perpendicular tolerance', () => {
  const within = rectangleFrame(fixture('near-rectangle-within-relative-tolerance').polygon)
  const outside = rectangleFrame(fixture('near-rectangle-outside-relative-tolerance').polygon)
  assert.equal(within.kind, 'rectangle')
  assert.equal(outside.kind, 'failure')
  assert.equal(outside.findings[0].code, 'placement-not-rectangular')
})

test('geometry confirmation digest is canonical and polygon-specific', async () => {
  const points = fixture('two-by-one-hand-derived').polygon
  const digest = await geometryConfirmationDigest(points)
  assert.match(digest, /^[a-f0-9]{64}$/)
  assert.equal(await geometryConfirmationDigest(points), digest)
  assert.notEqual(await geometryConfirmationDigest(points.map((point, index) =>
    index === 2 ? { ...point, y: 201 } : point)), digest)
})

test('Room confirmation is additive and other route kinds cannot carry it', async () => {
  const points = fixture('two-by-one-hand-derived').polygon
  const polygonDigest = await geometryConfirmationDigest(points)
  const room = {
    id: crypto.randomUUID(), label: 'Synthetic room', locked: false, kind: 'Room',
    points, geometryConfirmation: {
      polygonDigest, confirmedAt: '2026-12-15T00:00:00.000Z', confirmedBy: 'synthetic-admin',
    },
  }
  const project = (route) => ({
    schema: 1, id: crypto.randomUUID(), name: 'Confirmation', address: '', jurisdiction: '',
    occupancy: '', work: 'New construction', sources: [],
    floors: [{ id: crypto.randomUUID(), name: 'Floor 1', base: 'blank', width: 1000, height: 800,
      scale: null, devices: [], routes: [route] }],
  })
  assert.equal(projectSchema.safeParse(project(room)).success, true)
  assert.equal(projectSchema.safeParse(project({ ...room, kind: 'Boundary' })).success, false)
})

test('confirm Room geometry returns an unsaved normal candidate without mutating the project', async () => {
  const project = makeProject('Confirmation candidate')
  const points = fixture('two-by-one-hand-derived').polygon
  const room = {
    id: crypto.randomUUID(), label: 'Synthetic room', locked: false, kind: 'Room', points,
  }
  project.floors[0].routes.push(room)
  const candidate = await confirmRoomGeometry(
    project, project.floors[0].id, room.id, 'synthetic-admin', '2026-12-15T00:00:00.000Z',
  )
  assert.equal(project.floors[0].routes[0].geometryConfirmation, undefined)
  assert.deepEqual(candidate.floors[0].routes[0].geometryConfirmation, {
    polygonDigest: await geometryConfirmationDigest(points),
    confirmedAt: '2026-12-15T00:00:00.000Z',
    confirmedBy: 'synthetic-admin',
  })
  assert.equal(projectSchema.safeParse(candidate).success, true)
  await assert.rejects(
    confirmRoomGeometry(project, project.floors[0].id, crypto.randomUUID(), 'synthetic-admin'),
    /Select a valid rectangular Room/,
  )
})

test('editor changes clear only confirmation for Room points that changed', async () => {
  const project = makeProject('Confirmation invalidation')
  const room = {
    id: crypto.randomUUID(), label: 'Synthetic room', locked: false, kind: 'Room',
    points: fixture('two-by-one-hand-derived').polygon,
  }
  project.floors[0].routes.push(room)
  const confirmed = await confirmRoomGeometry(project, project.floors[0].id, room.id, 'synthetic-admin')
  const before = confirmed.floors[0]
  const labelOnly = clearChangedRoomConfirmations(before, {
    ...before,
    routes: [{ ...before.routes[0], label: 'Renamed Room' }],
  })
  assert.equal(labelOnly.routes[0].geometryConfirmation, before.routes[0].geometryConfirmation)
  const changed = clearChangedRoomConfirmations(before, {
    ...before,
    routes: [{ ...before.routes[0], points: before.routes[0].points.map((point) => ({ ...point })) }],
  })
  assert.equal(changed.routes[0].geometryConfirmation, undefined)
  assert.deepEqual(changed.routes[0].points, before.routes[0].points)
})
