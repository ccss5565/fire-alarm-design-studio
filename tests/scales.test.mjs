import test from 'node:test'
import assert from 'node:assert/strict'
import { inches, scaleHints } from '../shared/scales.ts'
import { makeProject, lengthFeet, projectSchema } from '../shared/design.ts'
test('convert decimal and fractional inches once, reject ambiguous or invalid lengths', () => {
  for (const [text, value] of [
    ['38.28', 38.28],
    ['36 1/2', 36.5],
    ['1/4"', 0.25],
    ['34-3/8', 34.375],
    ['3 ½', 3.5],
  ])
    assert.equal(inches(text), value)
  for (const text of ['0', '1/0', '-2', '2/1/3', '1e9', '3 ft', '3 4/3', ''])
    assert.equal(inches(text), null)
})
test('recognize architectural, ratio, graphical scale and dimension evidence without combining conflicting details', () => {
  const hints = scaleHints([
    'SCALE: 1/4" = 1\'-0"',
    'Detail A 1 : 100',
    'Scale 1/4” = 1’ - 0”',
    'GRAPHIC SCALE   0   4   8 FT',
    '12\'-6"',
    'DATE: 3/11/26',
  ])
  assert.deepEqual(
    hints.filter((x) => x.ratio).map((x) => x.ratio),
    [48, 100],
  )
  assert.ok(hints.some((x) => x.kind === 'bar'))
  assert.ok(hints.some((x) => x.kind === 'dimension'))
  assert.deepEqual(scaleHints(['DOOR 104', '11:45 AM', '1:45 PM']), [])
  assert.equal(scaleHints(['NTS'])[0].kind, 'no-scale')
  assert.equal(
    scaleHints([...Array.from({ length: 22 }, (_, i) => i + `'-4"`), 'Scale 1:100']).at(-1).ratio,
    100,
  )
})
test('keep 0.1.0 feet, use independent detail scales, block crossing or assumed geometry', () => {
  const p = makeProject('Example'),
    f = p.floors[0]
  f.scale = { a: { x: 0, y: 0 }, b: { x: 10, y: 0 }, feet: 3.19 }
  const line = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
  ]
  assert.equal(lengthFeet(f, line), 3.19)
  f.details = [
    {
      a: { x: 20, y: 0 },
      b: { x: 40, y: 30 },
      scale: { a: { x: 20, y: 0 }, b: { x: 30, y: 0 }, feet: 6 },
    },
  ]
  assert.ok(projectSchema.safeParse(p).success)
  assert.equal(
    lengthFeet(f, [
      { x: 20, y: 1 },
      { x: 30, y: 1 },
    ]),
    6,
  )
  assert.equal(
    lengthFeet(f, [
      { x: 0, y: 2 },
      { x: 60, y: 2 },
    ]),
    null,
  )
  f.scale.confirmed = false
  assert.equal(lengthFeet(f, line), null)
})
