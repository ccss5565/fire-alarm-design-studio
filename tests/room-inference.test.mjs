import test from 'node:test'
import assert from 'node:assert/strict'
import {
  bedroomBathPlanExtraction,
  roomDrawingExtraction,
} from './fixtures/vectorDocuments.mjs'
import { detectRooms } from '../shared/roomDetection.ts'
import {
  ROOM_TYPES,
  ROOM_TYPE_CATALOGUE,
  inferRoomType,
  createRoomReview,
  reviewRoom,
  buildRoomCrop,
} from '../shared/roomInference.ts'

const polygon = [
  { x: '20', y: '20' }, { x: '100', y: '20' },
  { x: '100', y: '80' }, { x: '20', y: '80' },
]
const observation = kind => ({
  kind,
  sourcePathIds: [`path-${kind}`],
  sourceTextIds: [`source-${kind}`],
  at: { x: '50', y: '50' },
  evidence: [`${kind} independently drawn fixture`],
})
const makeRoom = ({
  labels = [],
  features = [],
  openings = [],
  roomPolygon = polygon,
  digest = 'a'.repeat(64),
  detectionId = 'room-independent',
  alternatives = [],
} = {}) => {
  const labelEvidence = labels.map((label, index) => ({
    textId: `00000000-0000-5000-8000-${String(index + 1).padStart(12, '0')}`,
    label,
  }))
  return {
    detectionId,
    algorithm: 'planar-wall-faces@1',
    sourceSha256: '0'.repeat(64),
    page: 1,
    sourcePathIds: ['path-room'],
    labelTextIds: labelEvidence.map(item => item.textId),
    labelEvidence,
    polygon: roomPolygon,
    openings,
    features,
    confidence: labels.length ? 'closed-geometry-with-label-evidence; review required' : 'closed-geometry; no label evidence',
    alternatives,
    unresolved: [],
    digest,
  }
}
const byRawLabel = (result, extraction, value) => {
  const text = extraction.text.find(item => item.text === value)
  assert.ok(text, `Expected extracted text ${value}`)
  assert.match(text.id, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  const room = result.rooms.find(candidate => candidate.labelTextIds.includes(text.id))
  assert.ok(room, `Expected a room containing opaque text ID ${text.id}`)
  return room
}
const suggest = (room, projectUse = 'Residential', adjacency = []) =>
  inferRoomType({ room, projectUse, adjacency })

test('versioned catalogue exposes exact stable values and plain-language labels', () => {
  assert.deepEqual(ROOM_TYPES, [
    'bedroom', 'living-room', 'kitchen', 'bathroom', 'closet',
    'corridor', 'stair', 'garage', 'mechanical', 'electrical',
    'office', 'retail', 'storage', 'other-unresolved',
  ])
  assert.equal(ROOM_TYPE_CATALOGUE.algorithm, 'room-type-catalogue@1')
  assert.deepEqual(ROOM_TYPE_CATALOGUE.labels, {
    bedroom: 'Bedroom',
    'living-room': 'Living room',
    kitchen: 'Kitchen',
    bathroom: 'Bathroom',
    closet: 'Closet',
    corridor: 'Corridor',
    stair: 'Stair',
    garage: 'Garage',
    mechanical: 'Mechanical',
    electrical: 'Electrical',
    office: 'Office',
    retail: 'Retail',
    storage: 'Storage',
    'other-unresolved': 'Unresolved / other',
  })
  assert.deepEqual(Object.keys(ROOM_TYPE_CATALOGUE.labels), [...ROOM_TYPES])
})

test('every catalogue label and drafting punctuation normalize without mapping custom text', () => {
  for (const type of ROOM_TYPES) {
    const suggestion = suggest(makeRoom({ labels: [ROOM_TYPE_CATALOGUE.labels[type]] }), 'Commercial')
    assert.equal(suggestion.type, type)
    assert.equal(suggestion.label, ROOM_TYPE_CATALOGUE.labels[type])
    assert.equal(suggestion.confidence, type === 'other-unresolved' ? 'low' : 'high')
    assert.ok(suggestion.evidence.length > 0)
  }
  const aliases = [
    ['BEDROOM', 'bedroom'],
    ['  Bed.Room - 101  ', 'bedroom'],
    ['BATH', 'bathroom'],
    ['Kitchen.', 'kitchen'],
    ['STAIR #2', 'stair'],
    ['CORRIDOR', 'corridor'],
    ['Living-Room 2', 'living-room'],
    ['MECH RM', 'mechanical'],
    ['ELEC. ROOM', 'electrical'],
  ]
  for (const [label, type] of aliases) {
    assert.equal(suggest(makeRoom({ labels: [label] })).type, type, label)
  }
  const custom = suggest(makeRoom({ labels: ['CUSTOM LOFT'] }))
  assert.equal(custom.type, 'other-unresolved')
  assert.equal(custom.label, 'Unresolved / other')
  assert.ok(custom.evidence.some(item => item.includes('custom unmapped label')))
})

test('brief bedroom/BATH sample uses raw labels and exact feature observations', async () => {
  const extraction = await bedroomBathPlanExtraction()
  const detection = await detectRooms(extraction)
  assert.equal(detection.rooms.length, 2)
  const bedroom = byRawLabel(detection, extraction, 'BEDROOM 101')
  const bedroomSuggestion = suggest(bedroom)
  assert.equal(bedroomSuggestion.type, 'bedroom')
  assert.equal(bedroomSuggestion.label, 'Bedroom')
  assert.ok(bedroomSuggestion.evidence.includes('window observed'))
  assert.ok(bedroomSuggestion.evidence.includes('closet observed'))
  assert.ok(bedroomSuggestion.alternatives.every(alternative => alternative.evidence.length > 0))

  const bath = byRawLabel(detection, extraction, 'BATH 102')
  assert.equal(suggest(bath).type, 'bathroom')
  const conflictingFeatures = makeRoom({
    labels: ['BATH'],
    features: [observation('window'), observation('closet')],
  })
  assert.equal(suggest(conflictingFeatures).type, 'bathroom')

  const labelledBathExtraction = await bedroomBathPlanExtraction({ leftLabel: 'BATH' })
  const labelledBathDetection = await detectRooms(labelledBathExtraction)
  const labelledBath = byRawLabel(labelledBathDetection, labelledBathExtraction, 'BATH')
  assert.ok(labelledBath.features.some(feature => feature.kind === 'window'))
  assert.ok(labelledBath.features.some(feature => feature.kind === 'closet'))
  assert.equal(suggest(labelledBath).type, 'bathroom')
})

test('production opaque UUID text IDs infer raw BATH over residential window and closet features', async () => {
  const extraction = await bedroomBathPlanExtraction({ leftLabel: 'BATH' })
  const detection = await detectRooms(extraction)
  const bath = byRawLabel(detection, extraction, 'BATH')
  const text = extraction.text.find(item => item.text === 'BATH')
  assert.ok(text)
  assert.deepEqual(bath.labelTextIds, [text.id])
  const suggestion = suggest(bath, 'Residential')
  assert.equal(suggestion.type, 'bathroom')
  assert.equal(suggestion.label, 'Bathroom')
  assert.ok(suggestion.evidence.includes('normalized label "BATH" -> bathroom'))
  assert.ok(suggestion.evidence.includes('window observed'))
  assert.ok(suggestion.evidence.includes('closet observed'))
  assert.deepEqual(bath.labelEvidence, [{ textId: text.id, label: 'BATH' }])
})

test('bathroom, kitchen, stair and corridor labels remain authoritative across uses', async () => {
  for (const [label, type] of [
    ['BATH', 'bathroom'], ['KITCHEN', 'kitchen'], ['STAIR', 'stair'], ['CORRIDOR', 'corridor'],
  ]) {
    const extraction = await bedroomBathPlanExtraction({ leftLabel: label })
    const detection = await detectRooms(extraction)
    const room = byRawLabel(detection, extraction, label)
    for (const projectUse of ['Residential', 'Commercial', 'Mixed Use']) {
      assert.equal(suggest(room, projectUse).type, type, `${label} / ${projectUse}`)
    }
  }
})

test('window plus closet distinguishes Residential, Mixed Use and Commercial suggestions', async () => {
  const extraction = await bedroomBathPlanExtraction({ leftLabel: null })
  const detection = await detectRooms(extraction)
  assert.equal(detection.rooms.length, 2)
  const unlabelled = detection.rooms.find(room => room.labelTextIds.length === 0)
  assert.ok(unlabelled)
  assert.ok(unlabelled.features.some(feature => feature.kind === 'window'))
  assert.ok(unlabelled.features.some(feature => feature.kind === 'closet'))

  const residential = suggest(unlabelled, 'Residential')
  assert.equal(residential.type, 'bedroom')
  assert.equal(residential.confidence, 'medium')
  assert.ok(residential.evidence.includes('window observed'))
  assert.ok(residential.evidence.includes('closet observed'))

  const mixed = suggest(unlabelled, 'Mixed Use')
  assert.equal(mixed.type, 'bedroom')
  assert.equal(mixed.confidence, 'low')
  assert.ok(mixed.evidence.some(item => item.includes('Mixed Use')))

  const commercial = suggest(unlabelled, 'Commercial')
  assert.equal(commercial.type, 'other-unresolved')
  assert.equal(commercial.confidence, 'low')
  assert.ok(commercial.evidence.includes('window observed'))
  assert.ok(commercial.evidence.includes('closet observed'))
  assert.ok(commercial.evidence.some(item => item.includes('Commercial')))
})

test('adjacency, area and shape support review but never create an occupancy alone', () => {
  const suggestion = suggest(makeRoom(), 'Residential', [
    { detectionId: 'room-adjacent-bedroom', type: 'bedroom' },
    { detectionId: 'room-adjacent-kitchen', type: 'kitchen' },
  ])
  assert.equal(suggestion.type, 'other-unresolved')
  assert.equal(suggestion.alternatives.length, 0)
  assert.ok(suggestion.evidence.some(item => item.includes('area') && item.includes('supporting only')))
  assert.ok(suggestion.evidence.some(item => item.includes('shape') && item.includes('supporting only')))
  assert.ok(suggestion.evidence.some(item => item.includes('adjacency') && item.includes('supporting only')))
})

test('multiple plausible feature types and custom labels remain unresolved with evidence-bearing alternatives', () => {
  const conflict = suggest(makeRoom({
    features: [observation('window'), observation('closet'), observation('appliance')],
  }))
  assert.equal(conflict.type, 'other-unresolved')
  assert.equal(conflict.confidence, 'low')
  assert.deepEqual(conflict.alternatives.map(alternative => alternative.type), ['bedroom', 'kitchen'])
  assert.ok(conflict.alternatives.every(alternative => alternative.evidence.length > 0))
  assert.ok(conflict.evidence.some(item => item.includes('conflicting')))

  const custom = suggest(makeRoom({
    labels: ['CUSTOM LOFT'],
    features: [observation('window'), observation('closet')],
  }))
  assert.equal(custom.type, 'other-unresolved')
  assert.deepEqual(custom.alternatives.map(alternative => alternative.type), ['bedroom'])

  const knownAndCustom = suggest(makeRoom({ labels: ['KITCHEN', 'CUSTOM PANTRY'] }))
  assert.equal(knownAndCustom.type, 'other-unresolved')
  assert.ok(knownAndCustom.evidence.some(item => item.includes('conflicting')))
})

test('review is one room at a time, editable and Skip remains unresolved', async () => {
  const extraction = await bedroomBathPlanExtraction()
  const detection = await detectRooms(extraction)
  const bedroom = byRawLabel(detection, extraction, 'BEDROOM 101')
  const suggestion = suggest(bedroom)
  assert.equal(suggestion.type, 'bedroom')

  const original = await createRoomReview(detection.rooms)
  assert.equal(original.algorithm, 'room-review@1')
  assert.equal(original.cursor, 0)
  assert.ok(original.rooms.every(room => room.state === 'pending' && room.type === null))
  assert.deepEqual(original.rooms.map(room => room.detectionId), detection.rooms.map(room => room.detectionId))

  let state = await reviewRoom(original, { type: 'next', roomType: 'bedroom', displayLabel: 'Bedroom 101' })
  assert.equal(state.rooms[0].state, 'confirmed')
  assert.equal(state.rooms[0].type, 'bedroom')
  assert.equal(state.rooms[0].displayLabel, 'Bedroom 101')
  assert.equal(state.rooms[1].state, 'pending')
  assert.equal(state.cursor, 1)
  assert.ok(original.rooms.every(room => room.state === 'pending'))

  state = await reviewRoom(state, { type: 'back' })
  assert.equal(state.cursor, 0)
  assert.equal(state.rooms[0].state, 'confirmed')
  state = await reviewRoom(state, { type: 'next', roomType: 'living-room', displayLabel: 'Edited bedroom label' })
  assert.equal(state.rooms[0].type, 'living-room')
  assert.equal(state.rooms[0].displayLabel, 'Edited bedroom label')

  const beforeSkip = structuredClone(state.rooms[1])
  state = await reviewRoom(state, { type: 'skip' })
  assert.equal(state.rooms[1].state, 'skipped')
  assert.equal(state.rooms[1].type, null)
  assert.equal(state.rooms[1].displayLabel, beforeSkip.displayLabel)
  assert.deepEqual(state.rooms[1].evidence, beforeSkip.evidence)
  assert.deepEqual(state.rooms.map(room => room.detectionId), detection.rooms.map(room => room.detectionId))
  assert.equal(state.cursor, 1)

  const crop = buildRoomCrop(extraction, detection, detection.rooms[0].detectionId)
  assert.deepEqual(crop.highlight, detection.rooms[0].polygon)
  assert.ok(crop.paths.length > 0)
})

test('Back and Next bounds never clear decisions or change detection/source digests', async () => {
  const extraction = await bedroomBathPlanExtraction()
  const detection = await detectRooms(extraction)
  const extractionBefore = structuredClone(extraction)
  const detectionDigest = detection.digest
  const roomDigests = detection.rooms.map(room => room.digest)
  const initial = await createRoomReview(detection.rooms)

  let state = await reviewRoom(initial, { type: 'back' })
  assert.equal(state.cursor, 0)
  assert.deepEqual(state.rooms, initial.rooms)
  state = await reviewRoom(state, { type: 'next', roomType: 'bedroom', displayLabel: 'Bedroom 101' })
  state = await reviewRoom(state, { type: 'next', roomType: 'bathroom', displayLabel: 'Bath 102' })
  assert.equal(state.cursor, 1)
  const completeDigest = state.digest
  state = await reviewRoom(state, { type: 'next', roomType: 'bathroom', displayLabel: 'Bath 102' })
  assert.equal(state.cursor, 1)
  assert.equal(state.digest, completeDigest)
  assert.ok(state.rooms.every(room => room.state === 'confirmed'))

  state = await reviewRoom(state, { type: 'back' })
  assert.equal(state.cursor, 0)
  assert.ok(state.rooms.every(room => room.state === 'confirmed'))
  const confirmedDecisions = structuredClone(state.rooms)
  state = await reviewRoom(state, { type: 'next', roomType: 'bedroom', displayLabel: 'Bedroom 101' })
  assert.deepEqual(state.rooms, confirmedDecisions)
  assert.equal(state.digest, completeDigest)
  assert.equal(detection.digest, detectionDigest)
  assert.deepEqual(detection.rooms.map(room => room.digest), roomDigests)
  assert.deepEqual(extraction, extractionBefore)

  const reopened = state
  assert.equal(reopened.cursor, 1)
  assert.deepEqual(reopened.rooms, confirmedDecisions)
})

test('strict ordered review digest is deterministic and changed detection invalidates decisions', async () => {
  const extraction = await bedroomBathPlanExtraction()
  const detection = await detectRooms(extraction)
  const first = await createRoomReview(detection.rooms)
  const second = await createRoomReview(detection.rooms.map(room => structuredClone(room)))
  assert.equal(first.digest, second.digest)

  const confirmedFirst = await reviewRoom(first, { type: 'next', roomType: 'bedroom', displayLabel: 'Bedroom 101' })
  const confirmedSecond = await reviewRoom(second, { type: 'next', roomType: 'bedroom', displayLabel: 'Bedroom 101' })
  assert.equal(confirmedFirst.digest, confirmedSecond.digest)
  assert.notEqual(confirmedFirst.digest, first.digest)
  const navigated = await reviewRoom(confirmedFirst, { type: 'back' })
  assert.notEqual(navigated.digest, confirmedFirst.digest)
  assert.deepEqual(navigated.rooms.map(room => room.detectionDigest), detection.rooms.map(room => room.digest))

  const changed = structuredClone(confirmedFirst)
  changed.rooms[0].detectionDigest = 'f'.repeat(64)
  const invalidated = await reviewRoom(changed, { type: 'back' })
  assert.ok(invalidated.rooms.every(room => room.state === 'pending' && room.type === null))
  assert.equal(invalidated.cursor, 0)
  assert.equal(invalidated.rooms[0].detectionDigest, 'f'.repeat(64))

  const changedDetection = detection.rooms.map((room, index) => index === 0
    ? { ...room, digest: 'e'.repeat(64) }
    : room)
  const fresh = await createRoomReview(changedDetection)
  assert.ok(fresh.rooms.every(room => room.state === 'pending' && room.type === null))
  assert.equal(fresh.rooms[0].detectionDigest, 'e'.repeat(64))
})

test('review rejects uncatalogued or blank confirmations without mutating state', async () => {
  const extraction = await bedroomBathPlanExtraction()
  const detection = await detectRooms(extraction)
  const state = await createRoomReview(detection.rooms)
  const before = structuredClone(state)
  await assert.rejects(
    reviewRoom(state, { type: 'next', roomType: 'custom-loft', displayLabel: 'Loft' }),
    /catalogued room type/,
  )
  await assert.rejects(
    reviewRoom(state, { type: 'next', roomType: 'bedroom', displayLabel: '  ' }),
    /display label/,
  )
  assert.deepEqual(state, before)

  const empty = await createRoomReview([])
  assert.deepEqual((await reviewRoom(empty, { type: 'back' })).rooms, [])
  assert.equal((await reviewRoom(empty, { type: 'skip' })).cursor, 0)
})

test('crop is exact polygon bounds plus 12 source points with stable intersecting evidence', async () => {
  const extraction = await bedroomBathPlanExtraction()
  const detection = await detectRooms(extraction)
  const bedroom = byRawLabel(detection, extraction, 'BEDROOM 101')
  const extractionBefore = structuredClone(extraction)
  const detectionBefore = structuredClone(detection)
  const crop = buildRoomCrop(extraction, detection, bedroom.detectionId)

  assert.deepEqual(crop.viewBox, { x: '8', y: '8', width: '104', height: '84' })
  assert.deepEqual(crop.highlight, bedroom.polygon)
  assert.equal(crop.detectionId, bedroom.detectionId)
  assert.ok(crop.labels.some(label => label.text === 'BEDROOM 101'))
  assert.ok(crop.labels.some(label => label.text === 'CLOSET C1'))
  assert.ok(crop.labels.some(label => label.text === 'WINDOW W1'))
  assert.deepEqual(crop.paths.map(path => path.id), [...crop.paths.map(path => path.id)].sort())
  assert.deepEqual(crop.labels.map(label => label.id), [...crop.labels.map(label => label.id)].sort())
  assert.deepEqual(Object.keys(crop), ['detectionId', 'viewBox', 'paths', 'labels', 'highlight'])
  assert.deepEqual(extraction, extractionBefore)
  assert.deepEqual(detection, detectionBefore)
})

test('crop clips exactly to page, includes boundary intersections and excludes outside evidence', async () => {
  const extraction = await roomDrawingExtraction({
    widthPt: 100,
    heightPt: 80,
    paths: [
      { points: [[0, 0], [30, 0], [30, 40], [0, 40]], close: true },
      { points: [[-5, 50], [5, 50]] },
      { points: [[80, 70], [90, 75]] },
    ],
    text: [
      { x: 10, y: 20, size: 5, value: 'ORIGIN ROOM' },
      { x: 42, y: 52, size: 5, value: 'CROP EDGE' },
      { x: 80, y: 70, size: 5, value: 'OUTSIDE TEXT' },
    ],
  })
  const detection = await detectRooms(extraction)
  const room = detection.rooms.find(candidate => candidate.polygon.length === 4)
  assert.ok(room)
  const before = structuredClone(extraction)
  const crop = buildRoomCrop(extraction, detection, room.detectionId)
  assert.deepEqual(crop.viewBox, { x: '0', y: '0', width: '42', height: '52' })
  assert.deepEqual(crop.highlight, [
    { x: '0', y: '0' }, { x: '30', y: '0' },
    { x: '30', y: '40' }, { x: '0', y: '40' },
  ])

  const roomPath = extraction.paths.find(path => path.sourceBounds.max.x === '30')
  const crossingPath = extraction.paths.find(path => path.sourceBounds.min.x === '-5')
  const outsidePath = extraction.paths.find(path => path.sourceBounds.min.x === '80')
  assert.ok(roomPath && crossingPath && outsidePath)
  assert.ok(crop.paths.some(path => path.id === roomPath.id))
  assert.ok(crop.paths.some(path => path.id === crossingPath.id))
  assert.equal(crop.paths.some(path => path.id === outsidePath.id), false)
  assert.deepEqual(crop.labels.map(label => label.text).sort(), ['CROP EDGE', 'ORIGIN ROOM'])

  const reversed = { ...extraction, paths: [...extraction.paths].reverse(), text: [...extraction.text].reverse() }
  const reversedCrop = buildRoomCrop(reversed, detection, room.detectionId)
  assert.deepEqual(reversedCrop, crop)
  assert.deepEqual(extraction, before)
  assert.throws(() => buildRoomCrop(extraction, detection, 'missing-room'), /Unknown room detection/)
})
