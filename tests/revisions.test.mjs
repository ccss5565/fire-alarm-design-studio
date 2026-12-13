import test from 'node:test'
import assert from 'node:assert/strict'
import { makeProject, projectSchema, uid } from '../shared/design.ts'
import { identifyText } from '../shared/architecture.ts'
import {
  alignmentByText,
  changeRegions,
  markRevision,
  reviewRevision,
} from '../shared/revisions.ts'

function fixture() {
  const floor = makeProject('Revision fixture').floors[0]
  floor.width = 300
  floor.height = 100
  floor.devices = [
    { id: uid(), label: 'S-01', kind: 'S', at: { x: 225, y: 50 }, angle: 0, locked: false },
  ]
  floor.routes = [
    {
      id: uid(),
      label: 'Existing circuit',
      kind: 'SLC',
      points: [
        { x: 0, y: 50 },
        { x: 300, y: 50 },
      ],
      locked: false,
    },
  ]
  return floor
}

test('pixel difference cells join into bounded revision regions', () => {
  const boxes = changeRegions({ columns: 3, rows: 1, values: [0, 80, 80] }, 300, 100)
  assert.equal(boxes.length, 1)
  assert.ok(boxes[0].a.x < 100)
  assert.equal(boxes[0].b.x, 300)
  assert.deepEqual(changeRegions({ columns: 2, rows: 2, values: [0, 0, 0, 0] }, 300, 100), [])
})

test('revision marks affected items and suggestions without changing geometry', () => {
  const floor = fixture()
  const originalPoints = floor.routes[0].points
  const marked = markRevision(floor, uid(), [{ a: { x: 100, y: 0 }, b: { x: 300, y: 100 } }])
  assert.ok(marked.devices[0].affected)
  assert.ok(marked.routes[0].affected)
  assert.equal(marked.routes[0].points, originalPoints)
  assert.equal(marked.changes?.filter((change) => change.kind === 'cloud').length, 1)
  assert.equal(marked.changes?.filter((change) => change.kind === 'suggestion').length, 2)
  assert.ok(projectSchema.safeParse({ ...makeProject('Valid'), floors: [marked] }).success)
})

test('reviewing a suggestion records a decision and clears its affected marker', () => {
  const floor = fixture()
  const marked = markRevision(floor, uid(), [{ a: { x: 100, y: 0 }, b: { x: 300, y: 100 } }])
  const suggestion = marked.changes.find((change) => change.target === floor.devices[0].id)
  const reviewed = reviewRevision(marked, suggestion.id, 'accepted')
  assert.equal(reviewed.devices[0].affected, undefined)
  assert.equal(reviewed.changes.find((change) => change.id === suggestion.id).status, 'accepted')
  assert.ok(reviewed.routes[0].affected)
})

test('matching architectural text supplies bounded alignment evidence', () => {
  const base = fixture()
  const revised = fixture()
  base.candidates = identifyText([{ text: 'LOBBY 101', at: { x: 20, y: 30 } }])
  revised.candidates = identifyText([{ text: 'LOBBY 101', at: { x: 35, y: 45 } }])
  assert.deepEqual(alignmentByText(base, revised), { x: 15, y: 15, matches: 1 })
  revised.candidates = []
  assert.deepEqual(alignmentByText(base, revised), { x: 0, y: 0, matches: 0 })
})
