import test from 'node:test'
import assert from 'node:assert/strict'
import {
  roomDrawingExtraction,
  twoRoomPlanExtraction,
} from './fixtures/vectorDocuments.mjs'
import {
  DEFAULT_ROOM_DETECTION_POLICY,
  detectRooms,
  pointInDetectedPolygon,
} from '../shared/roomDetection.ts'

const rectangle = (left = 20, top = 20, right = 100, bottom = 80) => ({
  points: [[left, top], [right, top], [right, bottom], [left, bottom]], close: true,
})
const label = (value, x = 50, y = 50) => ({ x, y, value, size: 6 })
const simpleRectangle = () => roomDrawingExtraction({
  paths: [rectangle()], text: [label('BEDROOM 101')],
})
const codes = result => [...new Set(result.findings.map(finding => finding.code))]
const roomByLabel = (result, extraction, value) => {
  const text = extraction.text.find(item => item.text === value)
  return result.rooms.find(room => room.labelTextIds.includes(text.id))
}

test('literal policy and two closed rooms retain labels, openings and independent polygons', async () => {
  assert.deepEqual(DEFAULT_ROOM_DETECTION_POLICY, {
    algorithm: 'planar-wall-faces@1',
    maxEndpointGapPt: '0.75',
    maxCollinearOffsetPt: '0.5',
    minSegmentLengthPt: '0.25',
    maxFaces: 1000,
    maxRoomVertices: 200,
  })
  const extraction = await twoRoomPlanExtraction()
  const result = await detectRooms(extraction)
  assert.deepEqual(result.findings, [])
  assert.equal(result.rooms.length, 2)
  assert.deepEqual(result.rooms[0].polygon, [
    { x: '20', y: '20' }, { x: '100', y: '20' },
    { x: '100', y: '80' }, { x: '20', y: '80' },
  ])
  assert.deepEqual(result.rooms[1].polygon, [
    { x: '100', y: '20' }, { x: '180', y: '20' },
    { x: '180', y: '80' }, { x: '100', y: '80' },
  ])
  assert.equal(result.rooms[0].labelTextIds.length, 1)
  assert.ok(result.rooms[0].features.some(feature => feature.kind === 'window'))
  assert.ok(result.rooms.some(room => room.openings.some(opening => opening.kind === 'door')))
  assert.equal(pointInDetectedPolygon(result.rooms[0].polygon, { x: '50', y: '50' }), true)
  assert.equal(pointInDetectedPolygon(result.rooms[0].polygon, { x: '10', y: '50' }), false)
  assert.equal('routes' in result.rooms[0], false)
  assert.equal('status' in result.rooms[0], false)
})

test('single-label rooms retain raw text provenance linked to opaque IDs in either source order', async () => {
  for (const reverseSource of [false, true]) {
    const extraction = await twoRoomPlanExtraction({ reverseSource })
    const text = extraction.text.find(item => item.text === 'BEDROOM 101')
    assert.ok(text)
    assert.match(text.id, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    const result = await detectRooms(extraction)
    const room = roomByLabel(result, extraction, 'BEDROOM 101')
    assert.ok(room)
    assert.deepEqual(room.labelTextIds, [text.id])
    assert.deepEqual(room.labelEvidence, [{ textId: text.id, label: 'BEDROOM 101' }])
  }
})

test('rectangles and an independently drawn L face retain exact nonrectangular vertices', async () => {
  const lPoints = [[20, 20], [120, 20], [120, 60], [70, 60], [70, 100], [20, 100]]
  const extraction = await roomDrawingExtraction({
    paths: [rectangle(160, 20, 220, 80), { points: lPoints, close: true }],
    text: [label('STORE 201', 185, 50), label('WORK ROOM 202', 45, 45)],
    widthPt: 260,
  })
  const result = await detectRooms(extraction)
  assert.deepEqual(result.findings, [])
  assert.equal(result.rooms.length, 2)
  const lRoom = roomByLabel(result, extraction, 'WORK ROOM 202')
  assert.deepEqual(lRoom.polygon, lPoints.map(([x, y]) => ({ x: String(x), y: String(y) })))
  assert.equal(lRoom.polygon.length, 6)
  assert.equal(pointInDetectedPolygon(lRoom.polygon, { x: '100', y: '80' }), false)
  assert.equal(pointInDetectedPolygon(lRoom.polygon, { x: '40', y: '80' }), true)
  assert.equal(pointInDetectedPolygon(lRoom.polygon, { x: '70', y: '60' }), true)
})

test('a repeated closing vertex does not duplicate the canonical room vertex', async () => {
  const extraction = await roomDrawingExtraction({
    paths: [{ points: [[20, 20], [100, 20], [100, 80], [20, 80], [20, 20]], close: true }],
    text: [label('REPEATED CLOSE')],
  })
  const result = await detectRooms(extraction)
  assert.deepEqual(result.findings, [])
  assert.deepEqual(result.rooms[0].polygon, [
    { x: '20', y: '20' }, { x: '100', y: '20' },
    { x: '100', y: '80' }, { x: '20', y: '80' },
  ])
})

test('all observation kinds require their versioned geometry and nearby-label evidence', async () => {
  const extraction = await roomDrawingExtraction({
    widthPt: 240,
    heightPt: 300,
    paths: [
      rectangle(20, 20, 200, 180),
      rectangle(30, 30, 50, 50),
      { points: [[70, 30], [100, 30]] },
      { points: [[70, 35], [100, 35]] },
      { points: [[70, 40], [100, 40]] },
      rectangle(130, 30, 150, 50),
      { points: [[130, 30], [150, 50]] },
      { points: [[130, 50], [150, 30]] },
      rectangle(30, 80, 45, 95),
      rectangle(60, 80, 75, 95),
      rectangle(20, 200, 100, 240),
    ],
    text: [
      label('MECHANICAL ROOM', 160, 150),
      label('CLOSET', 40, 40),
      label('STAIR', 112, 36),
      label('ELEVATOR', 140, 42),
      label('SINK', 37, 87),
      label('RANGE', 67, 87),
      label('EXTERIOR WALL', 110, 25),
      label('CORRIDOR', 60, 220),
    ],
  })
  const result = await detectRooms(extraction)
  const mechanical = roomByLabel(result, extraction, 'MECHANICAL ROOM')
  const corridor = roomByLabel(result, extraction, 'CORRIDOR')
  const observations = [...mechanical.features, ...mechanical.openings, ...corridor.features]
  for (const kind of ['closet', 'corridor', 'stair', 'elevator', 'exterior-wall', 'plumbing', 'appliance']) {
    const observation = observations.find(item => item.kind === kind)
    assert.ok(observation, kind)
    assert.ok(observation.sourcePathIds.length > 0, kind)
    assert.ok(observation.sourceTextIds.length > 0, kind)
    assert.ok(observation.evidence.some(item => item.includes('@1')), kind)
  }

  const withoutLabels = await roomDrawingExtraction({
    paths: [rectangle(), rectangle(30, 30, 50, 50), { points: [[70, 30], [100, 30]] }],
    text: [label('ROOM WITHOUT SYMBOL LABELS', 140, 60)],
  })
  const unlabelledResult = await detectRooms(withoutLabels)
  assert.equal(unlabelledResult.rooms[0].features.length, 0)
  assert.equal(unlabelledResult.rooms[0].openings.length, 0)
})

test('three eligible window lines preserve all unknown evidence without choosing a pair', async () => {
  const paths = [
    rectangle(20, 20, 120, 100),
    { points: [[40, 40], [70, 40]] },
    { points: [[40, 45], [70, 45]] },
    { points: [[40, 50], [70, 50]] },
  ]
  const text = [label('WINDOW CONTROL', 90, 80), label('WINDOW W-AMBIGUOUS', 85, 45)]
  const extraction = await roomDrawingExtraction({ paths, text })
  const reversedExtraction = await roomDrawingExtraction({ paths, text, reverseSource: true })
  const result = await detectRooms(extraction)
  const reversed = await detectRooms(reversedExtraction)

  for (const [current, source] of [[result, extraction], [reversed, reversedExtraction]]) {
    assert.equal(current.rooms.length, 1)
    assert.equal(current.rooms[0].features.some(feature => feature.kind === 'window'), false)
    const ambiguity = current.findings.find(finding => finding.code === 'room-ambiguous-partition' &&
      finding.message.includes('window'))
    assert.ok(ambiguity)
    const linePaths = source.paths.filter(path => path.planCommands.length === 2)
    assert.equal(linePaths.length, 3)
    assert.deepEqual(ambiguity.sourcePathIds, linePaths.map(path => path.id).sort())
    for (const path of linePaths) {
      assert.ok(current.rooms[0].unresolved.includes(`unknown-source-content:${path.id}`))
    }
  }
  assert.equal(reversed.rooms[0].detectionId, result.rooms[0].detectionId)
  assert.deepEqual(reversed.rooms[0].polygon, result.rooms[0].polygon)
})

test('two window annotations competing for one pair retain all evidence in either source and text order', async () => {
  const paths = [
    rectangle(20, 20, 120, 100),
    { points: [[40, 40], [70, 40]] },
    { points: [[40, 45], [70, 45]] },
  ]
  const text = [
    label('WINDOW CONTROL', 90, 80),
    label('WINDOW W-ALPHA', 85, 42),
    label('WINDOW W-BETA', 90, 48),
  ]
  const extraction = await roomDrawingExtraction({ paths, text })
  const reversedExtraction = await roomDrawingExtraction({ paths, text, reverseSource: true })
  const result = await detectRooms(extraction)
  const reversed = await detectRooms(reversedExtraction)

  for (const [current, source] of [[result, extraction], [reversed, reversedExtraction]]) {
    assert.equal(current.rooms.length, 1)
    assert.equal(current.rooms[0].features.some(feature => feature.kind === 'window'), false)
    const control = source.text.find(item => item.text === 'WINDOW CONTROL')
    assert.deepEqual(current.rooms[0].labelTextIds, [control.id])
    const ambiguity = current.findings.find(finding => finding.code === 'room-ambiguous-partition' &&
      finding.message.includes('window') && finding.message.includes('annotation'))
    assert.ok(ambiguity)
    const linePaths = source.paths.filter(path => path.planCommands.length === 2)
    const windowTexts = source.text.filter(item => item.text !== 'WINDOW CONTROL')
    assert.equal(linePaths.length, 2)
    assert.equal(windowTexts.length, 2)
    assert.deepEqual(ambiguity.sourcePathIds, linePaths.map(path => path.id).sort())
    assert.deepEqual(ambiguity.sourceTextIds, windowTexts.map(item => item.id).sort())
    for (const path of linePaths) {
      assert.ok(current.rooms[0].unresolved.includes(`unknown-source-content:${path.id}`))
    }
  }
  const findingSignature = (current, source) => current.findings.map(finding => ({
    code: finding.code,
    message: finding.message,
    paths: finding.sourcePathIds.map(id => source.paths.find(path => path.id === id).planCommands)
      .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right))),
    texts: (finding.sourceTextIds ?? []).map(id => source.text.find(item => item.id === id).text).sort(),
  })).sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)))
  assert.deepEqual(topologySignature(reversed), topologySignature(result))
  assert.deepEqual(reversed.rooms.map(room => room.detectionId), result.rooms.map(room => room.detectionId))
  assert.deepEqual(reversed.rooms.map(room => room.polygon), result.rooms.map(room => room.polygon))
  assert.deepEqual(findingSignature(reversed, reversedExtraction), findingSignature(result, extraction))
})

test('endpoint gaps close at 0.75 pt and stay open just outside the literal bound', async () => {
  // PDF.js exposes path coordinates as single-precision values; use a
  // representable over-bound delta rather than one rounded back to 0.75 pt.
  for (const [gap, expectedRooms] of [[0.75, 1], [0.7501, 0]]) {
    const extraction = await roomDrawingExtraction({
      paths: [
        { points: [[20, 20], [100, 20], [100, 80], [20, 80]] },
        { points: [[20, 80 - gap], [20, 20]] },
      ],
      text: [label('GAP BOUNDARY')],
    })
    const result = await detectRooms(extraction)
    assert.equal(result.rooms.length, expectedRooms)
    if (expectedRooms === 1) assert.deepEqual(result.findings, [])
    else assert.ok(codes(result).includes('room-open'))
  }
})

test('competing eligible endpoint snaps retain every source and remain ambiguous in either source order', async () => {
  const paths = [
    rectangle(),
    { points: [[150, 80], [190, 80]] },
    { points: [[150, 79.5], [150, 60]] },
    { points: [[150.5, 80], [150.5, 60]] },
  ]
  const text = [label('SNAP CONTROL')]
  const extraction = await roomDrawingExtraction({ paths, text })
  const reversedExtraction = await roomDrawingExtraction({ paths, text, reverseSource: true })
  const result = await detectRooms(extraction)
  const reversed = await detectRooms(reversedExtraction)

  for (const [current, source] of [[result, extraction], [reversed, reversedExtraction]]) {
    const ambiguity = current.findings.find(finding => finding.code === 'room-ambiguous-partition' &&
      finding.message.includes('endpoint'))
    assert.ok(ambiguity)
    const competingPaths = source.paths.filter(path => path.planCommands.some(command =>
      command.op !== 'close' && Number(command.to.x) >= 150))
    assert.equal(competingPaths.length, 3)
    assert.deepEqual(ambiguity.sourcePathIds, competingPaths.map(path => path.id).sort())
  }
  assert.deepEqual(reversed.rooms.map(room => room.detectionId), result.rooms.map(room => room.detectionId))
  assert.deepEqual(reversed.rooms.map(room => room.polygon), result.rooms.map(room => room.polygon))
  assert.equal(result.rooms.length, 1)
})

test('collinear pieces merge at 0.5 pt and disconnected over-bound pieces remain findings', async () => {
  for (const [offset, expectedFindings] of [[0.5, 0], [0.5001, 1]]) {
    const extraction = await roomDrawingExtraction({
      paths: [rectangle(), { points: [[40, 20 + offset], [80, 20 + offset]] }],
      text: [label('COLLINEAR BOUNDARY')],
    })
    const result = await detectRooms(extraction)
    assert.equal(result.rooms.length, 1)
    assert.equal(result.findings.length, expectedFindings)
    if (expectedFindings) assert.ok(codes(result).includes('room-open'))
  }

  const duplicated = await roomDrawingExtraction({
    paths: [
      { points: [[20, 20], [60, 20]] },
      { points: [[20, 20], [60, 20]] },
      { points: [[60, 20], [100, 20]] },
      { points: [[100, 20], [100, 80]] },
      { points: [[100, 80], [20, 80]] },
      { points: [[20, 80], [20, 20]] },
    ],
    text: [label('COLLINEAR DUPLICATES')],
  })
  const merged = await detectRooms(duplicated)
  assert.deepEqual(merged.findings, [])
  assert.deepEqual(merged.rooms[0].polygon, [
    { x: '20', y: '20' }, { x: '100', y: '20' },
    { x: '100', y: '80' }, { x: '20', y: '80' },
  ])
})

test('a 0.25 pt bridge participates at interior intersections while a shorter bridge is filtered', async () => {
  for (const [length, expectedRooms] of [[0.25, 1], [0.2499, 0]]) {
    const extraction = await roomDrawingExtraction({
      paths: [
        { points: [[10, 10], [100, 100]] },
        { points: [[100, 100], [10, 10 + 4.5 * length]] },
        { points: [[80, 80 + length], [80, 80]] },
      ],
      text: [label('MINIMUM SEGMENT', 82, 83)],
    })
    const result = await detectRooms(extraction)
    assert.equal(result.rooms.length, expectedRooms)
    if (expectedRooms) assert.equal(result.rooms[0].polygon.length, 3)
    else assert.ok(codes(result).includes('room-open'))
  }
})

test('remaining wall intersections split before four canonical faces are traversed', async () => {
  const extraction = await roomDrawingExtraction({
    widthPt: 180,
    paths: [
      rectangle(20, 20, 140, 100),
      { points: [[80, 20], [80, 100]] },
      { points: [[20, 60], [140, 60]] },
    ],
    text: [
      label('NORTHWEST', 45, 40), label('NORTHEAST', 110, 40),
      label('SOUTHWEST', 45, 80), label('SOUTHEAST', 110, 80),
    ],
  })
  const result = await detectRooms(extraction)
  assert.deepEqual(result.findings, [])
  assert.equal(result.rooms.length, 4)
  assert.deepEqual(result.rooms.map(room => room.polygon), [
    [{ x: '20', y: '20' }, { x: '80', y: '20' }, { x: '80', y: '60' }, { x: '20', y: '60' }],
    [{ x: '80', y: '20' }, { x: '140', y: '20' }, { x: '140', y: '60' }, { x: '80', y: '60' }],
    [{ x: '20', y: '60' }, { x: '80', y: '60' }, { x: '80', y: '100' }, { x: '20', y: '100' }],
    [{ x: '80', y: '60' }, { x: '140', y: '60' }, { x: '140', y: '100' }, { x: '80', y: '100' }],
  ])
})

test('duplicate cycles and overlapping source regions remain explicit review findings', async () => {
  const duplicateExtraction = await roomDrawingExtraction({
    paths: [rectangle(), rectangle()], text: [label('DUPLICATE ROOM')],
  })
  const duplicate = await detectRooms(duplicateExtraction)
  assert.equal(duplicate.rooms.length, 1)
  assert.ok(codes(duplicate).includes('room-duplicate'))

  const overlapExtraction = await roomDrawingExtraction({
    widthPt: 220,
    paths: [rectangle(20, 20, 100, 80), rectangle(70, 40, 150, 110)],
    text: [label('LEFT REGION', 40, 40), label('RIGHT REGION', 125, 90)],
  })
  const overlap = await detectRooms(overlapExtraction)
  assert.ok(codes(overlap).includes('room-overlap'))
  assert.ok(overlap.rooms.length >= 3)
})

test('positive-area overlap includes endpoint and collinear intersections while boundary touching does not', async () => {
  for (const paths of [
    [rectangle(20, 20, 100, 80), rectangle(20, 60, 100, 120)],
    [rectangle(20, 20, 100, 100), rectangle(40, 40, 80, 80)],
  ]) {
    const extraction = await roomDrawingExtraction({
      widthPt: 180, heightPt: 160, paths,
      text: [label('OVERLAP REGION', 50, 70)],
    })
    const result = await detectRooms(extraction)
    assert.ok(codes(result).includes('room-overlap'))
  }

  const touchingExtraction = await roomDrawingExtraction({
    widthPt: 200,
    paths: [rectangle(20, 20, 100, 80), rectangle(100, 20, 180, 80)],
    text: [label('LEFT TOUCHING', 50, 50), label('RIGHT TOUCHING', 140, 50)],
  })
  const touching = await detectRooms(touchingExtraction)
  assert.equal(touching.rooms.length, 2)
  assert.equal(codes(touching).includes('room-overlap'), false)
})

test('open and page-unbounded geometry produces findings instead of invented rooms', async () => {
  const openExtraction = await roomDrawingExtraction({
    paths: [{ points: [[20, 20], [100, 20], [100, 80], [20, 80]] }],
    text: [label('OPEN ROOM')],
  })
  const open = await detectRooms(openExtraction)
  assert.equal(open.rooms.length, 0)
  assert.ok(codes(open).includes('room-open'))

  const unboundedExtraction = await roomDrawingExtraction({
    widthPt: 200,
    heightPt: 120,
    paths: [rectangle(0, 0, 200, 120)],
    text: [label('PAGE EXTENT', 80, 60)],
  })
  const unbounded = await detectRooms(unboundedExtraction)
  assert.equal(unbounded.rooms.length, 0)
  assert.ok(codes(unbounded).includes('room-exterior-unbounded'))
})

test('closed rooms with a wall or one corner on the page edge remain bounded', async () => {
  for (const points of [
    [[0, 20], [100, 20], [100, 80], [0, 80]],
    [[0, 0], [100, 0], [100, 80], [0, 80]],
  ]) {
    const extraction = await roomDrawingExtraction({
      widthPt: 200, heightPt: 120,
      paths: [{ points, close: true }],
      text: [label('PAGE EDGE ROOM', 50, 50)],
    })
    const result = await detectRooms(extraction)
    assert.equal(result.rooms.length, 1)
    assert.deepEqual(result.rooms[0].polygon, points.map(([x, y]) => ({ x: String(x), y: String(y) })))
    assert.equal(result.rooms[0].labelTextIds.length, 1)
  }
})

test('multiple room labels make a partition ambiguous rather than selecting a winner', async () => {
  const extraction = await roomDrawingExtraction({
    paths: [rectangle()], text: [label('FIRST NAME', 40, 45), label('SECOND NAME', 65, 60)],
  })
  const result = await detectRooms(extraction)
  assert.equal(result.rooms.length, 1)
  assert.ok(codes(result).includes('room-ambiguous-partition'))
  assert.equal(result.rooms[0].labelTextIds.length, 2)
  assert.ok(result.rooms[0].unresolved.some(item => item.includes('multiple-labels')))
  assert.ok(result.rooms[0].alternatives.length >= 2)
})

test('wall text is not a room label and an unrecognized closed symbol cluster creates no face', async () => {
  const extraction = await roomDrawingExtraction({
    paths: [
      rectangle(),
      { points: [[60, 60], [70, 60]] },
      { points: [[70, 60], [65, 70]] },
      { points: [[65, 70], [60, 60]] },
    ],
    text: [label('ACTUAL ROOM', 80, 60), label('TEXT ON WALL', 50, 20)],
  })
  const originalPaths = structuredClone(extraction.paths)
  const result = await detectRooms(extraction)
  assert.equal(result.rooms.length, 1)
  assert.deepEqual(extraction.paths, originalPaths)
  assert.equal(result.rooms[0].labelTextIds.length, 1)
  assert.ok(result.rooms[0].unresolved.some(item => item.includes('text-on-wall')))
  assert.ok(result.rooms[0].unresolved.some(item => item.includes('unknown-source-content')))
})

test('malformed coordinates fail closed instead of entering geometric predicates', async () => {
  const extraction = await simpleRectangle()
  extraction.paths[0].planCommands[1].to.x = 'not-a-number'
  await assert.rejects(detectRooms(extraction), /malformed|decimal|finite/i)
})

test('face and room-vertex ceilings return resource findings without arbitrary winners', async () => {
  const crowded = await twoRoomPlanExtraction({ sharedWallDoor: false, leftWindow: false })
  const faceLimited = await detectRooms(crowded, { ...DEFAULT_ROOM_DETECTION_POLICY, maxFaces: 1 })
  assert.equal(faceLimited.rooms.length, 0)
  assert.ok(codes(faceLimited).includes('room-resource-limit'))

  const extraction = await simpleRectangle()
  const vertexLimited = await detectRooms(extraction, { ...DEFAULT_ROOM_DETECTION_POLICY, maxRoomVertices: 3 })
  assert.equal(vertexLimited.rooms.length, 0)
  assert.ok(codes(vertexLimited).includes('room-resource-limit'))
})

test('runtime policy rejects nonliteral geometric bound strings before detection', async () => {
  const extraction = await simpleRectangle()
  for (const [key, value] of [
    ['maxEndpointGapPt', '0.7500'],
    ['maxCollinearOffsetPt', '0.5000'],
    ['minSegmentLengthPt', '0.2500'],
  ]) {
    await assert.rejects(
      detectRooms(extraction, { ...DEFAULT_ROOM_DETECTION_POLICY, [key]: value }),
      /literal|policy|bound/i,
    )
  }
})

function topologySignature(result) {
  return result.rooms.map(room => {
    const lengths = room.polygon.map((point, index) => {
      const next = room.polygon[(index + 1) % room.polygon.length]
      return Math.hypot(Number(next.x) - Number(point.x), Number(next.y) - Number(point.y))
    })
    const divisor = Math.min(...lengths)
    return { vertices: room.polygon.length, edges: lengths.map(length => length / divisor).sort((a, b) => a - b) }
  }).sort((left, right) => left.vertices - right.vertices || JSON.stringify(left.edges).localeCompare(JSON.stringify(right.edges)))
}

test('translation, right-angle rotation and uniform scale preserve topology but change coordinates and digests', async () => {
  const base = await twoRoomPlanExtraction({ sharedWallDoor: false, leftWindow: false })
  const baseResult = await detectRooms(base)
  const variants = [
    { transform: { translate: [10, 15] }, widthPt: 280, heightPt: 220 },
    { transform: { rotateDegrees: 90, translate: [220, 20] }, widthPt: 300, heightPt: 300 },
    { transform: { scale: 2, translate: [5, 7] }, widthPt: 500, heightPt: 360 },
  ]
  for (const variant of variants) {
    const extraction = await twoRoomPlanExtraction({
      sharedWallDoor: false, leftWindow: false, ...variant,
    })
    const result = await detectRooms(extraction)
    assert.deepEqual(topologySignature(result), topologySignature(baseResult))
    assert.notDeepEqual(result.rooms.map(room => room.polygon), baseResult.rooms.map(room => room.polygon))
    assert.notEqual(result.digest, baseResult.digest)
    assert.notEqual(extraction.source.sha256, base.source.sha256)
    assert.equal(result.rooms.some((room, index) => room.detectionId === baseResult.rooms[index]?.detectionId), false)
  }
})

test('repeated calls and reversed source order preserve canonical order and detection identities', async () => {
  const extraction = await twoRoomPlanExtraction()
  const first = await detectRooms(extraction)
  const repeated = await detectRooms(extraction)
  assert.deepEqual(repeated, first)

  const reversedExtraction = await twoRoomPlanExtraction({ reverseSource: true })
  const reversed = await detectRooms(reversedExtraction)
  assert.deepEqual(reversed.rooms.map(room => room.polygon), first.rooms.map(room => room.polygon))
  assert.deepEqual(reversed.rooms.map(room => room.detectionId), first.rooms.map(room => room.detectionId))
  assert.deepEqual(reversed.rooms.map(room => room.openings.map(item => [item.kind, item.at])), first.rooms.map(room => room.openings.map(item => [item.kind, item.at])))
  assert.match(first.digest, /^[0-9a-f]{64}$/)
  assert.match(first.rooms[0].detectionId, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
})
