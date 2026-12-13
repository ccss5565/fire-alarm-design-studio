import test from 'node:test'
import assert from 'node:assert/strict'
import { identifyText, layerKind } from '../shared/architecture.ts'

test('explicit architectural text becomes editable evidence with provenance', () => {
  const found = identifyText(
    [
      'LEVEL 2',
      'LOBBY 201',
      'CORRIDOR 220',
      'STAIR A',
      'DOOR 204',
      "CEILING HEIGHT 10'-0\"",
      'OCCUPANCY: BUSINESS',
      'FULLY SPRINKLERED',
      'BEAM OBSTRUCTION',
      "ELEVATION 100'-0\"",
      "12'-6\"",
    ],
    'PDF',
    2,
  )
  for (const kind of [
    'Floor',
    'Room',
    'Corridor',
    'Stair',
    'Door',
    'Ceiling height',
    'Occupancy',
    'Sprinkler status',
    'Obstruction',
    'Elevation',
    'Dimension',
  ])
    assert.ok(found.some((item) => item.kind === kind && item.status === 'suggested'), kind)
  assert.ok(found.every((item) => item.confidence === 0.85))
  assert.ok(found.every((item) => item.provenance.includes('PDF text · page 2')))
  assert.ok(found.every((item) => item.points === undefined))
  assert.deepEqual(identifyText(['North arrow', '2026-12-13'], 'PDF'), [])
})

test('OCR remains low-confidence and retains reviewed coordinates', () => {
  const at = { x: 25, y: 40 }
  const [room] = identifyText([{ text: 'LOBBY 201', at }], 'OCR')
  assert.equal(room.kind, 'Room')
  assert.equal(room.confidence, 0.45)
  assert.deepEqual(room.at, at)
  assert.match(room.provenance, /OCR/)
})

test('DXF layer names identify geometry without assigning dimensions', () => {
  assert.equal(layerKind('A-WALL-EXTR'), 'Wall')
  assert.equal(layerKind('A-DOOR'), 'Door')
  assert.equal(layerKind('A-AREA-ROOM'), 'Room')
  assert.equal(layerKind('A-CORRIDOR'), 'Corridor')
  assert.equal(layerKind('A-STAIR'), 'Stair')
  assert.equal(layerKind('A-BOUNDARY'), 'Boundary')
  assert.equal(layerKind('A-RESTRICTED-PATH'), 'Restricted path')
  assert.equal(layerKind('A-COLS'), 'Obstruction')
  assert.equal(layerKind('0'), undefined)
})
