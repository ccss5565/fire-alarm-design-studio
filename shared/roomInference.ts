import Decimal from 'decimal.js'
import { contentDigest } from './canonical.ts'
import { normalizeDecimalText, type PlanPoint } from './planGeneration.ts'
import type {
  DetectedRoom,
  RoomDetectionResult,
} from './roomDetection.ts'
import type {
  VectorExtraction,
  VectorPathRecord,
  VectorTextRecord,
} from './vectorPlan.ts'

export const ROOM_TYPES = [
  'bedroom', 'living-room', 'kitchen', 'bathroom', 'closet',
  'corridor', 'stair', 'garage', 'mechanical', 'electrical',
  'office', 'retail', 'storage', 'other-unresolved',
] as const
export type RoomType = typeof ROOM_TYPES[number]

export const ROOM_TYPE_CATALOGUE = Object.freeze({
  algorithm: 'room-type-catalogue@1',
  labels: Object.freeze({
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
  } satisfies Record<RoomType, string>),
})

export type RoomTypeSuggestion = {
  type: RoomType
  label: string
  confidence: 'low' | 'medium' | 'high'
  evidence: string[]
  alternatives: { type: RoomType; evidence: string[] }[]
}
export type RoomReviewDecision = {
  detectionId: string
  detectionDigest: string
  state: 'pending' | 'confirmed' | 'skipped'
  type: RoomType | null
  displayLabel: string
  evidence: string[]
}
export type RoomReviewState = {
  algorithm: 'room-review@1'
  rooms: RoomReviewDecision[]
  cursor: number
  digest: string
}
export type RoomCrop = {
  detectionId: string
  viewBox: { x: string; y: string; width: string; height: string }
  paths: VectorPathRecord[]
  labels: VectorTextRecord[]
  highlight: PlanPoint[]
}

type ProjectUse = 'Residential' | 'Commercial' | 'Mixed Use'
type Candidate = { type: RoomType; evidence: string[] }

const ExactDecimal = Decimal.clone({ precision: 40, toExpNeg: -1000, toExpPos: 1000 })
const CROP_MARGIN_PT = new ExactDecimal(12)
const ZERO = new ExactDecimal(0)

const LABEL_ALIASES: Readonly<Record<string, RoomType>> = Object.freeze({
  bedroom: 'bedroom',
  'bed room': 'bedroom',
  bed: 'bedroom',
  'primary bedroom': 'bedroom',
  'master bedroom': 'bedroom',
  'living room': 'living-room',
  living: 'living-room',
  den: 'living-room',
  'family room': 'living-room',
  kitchen: 'kitchen',
  kitchenette: 'kitchen',
  bathroom: 'bathroom',
  bath: 'bathroom',
  restroom: 'bathroom',
  'rest room': 'bathroom',
  'powder room': 'bathroom',
  wc: 'bathroom',
  toilet: 'bathroom',
  closet: 'closet',
  clo: 'closet',
  wardrobe: 'closet',
  corridor: 'corridor',
  hallway: 'corridor',
  hall: 'corridor',
  stair: 'stair',
  stairs: 'stair',
  staircase: 'stair',
  stairwell: 'stair',
  'stair room': 'stair',
  garage: 'garage',
  mechanical: 'mechanical',
  'mechanical room': 'mechanical',
  mech: 'mechanical',
  'mech rm': 'mechanical',
  'mech room': 'mechanical',
  electrical: 'electrical',
  'electrical room': 'electrical',
  elec: 'electrical',
  'elec room': 'electrical',
  office: 'office',
  'office room': 'office',
  retail: 'retail',
  'retail sales': 'retail',
  sales: 'retail',
  store: 'retail',
  storage: 'storage',
  'store room': 'storage',
  storeroom: 'storage',
  unresolved: 'other-unresolved',
  'unresolved other': 'other-unresolved',
  'other unresolved': 'other-unresolved',
  other: 'other-unresolved',
  unknown: 'other-unresolved',
})

function normalizedLabel(value: string): { type: RoomType | null; normalized: string } {
  // Synthetic fixtures may expose stable semantic text IDs. Arbitrary UUIDs or
  // custom drafting text deliberately have no catalogue mapping.
  const withoutFixturePrefix = /^text-/i.test(value.trim()) ? value.trim().slice(5) : value
  const normalized = withoutFixturePrefix
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/(?:\b(?:number|no)\b\s*)?\d+[a-z]?$/i, '')
    .trim()
  return { type: LABEL_ALIASES[normalized] ?? null, normalized }
}

function unique<T extends string>(values: T[]): T[] {
  return [...new Set(values)]
}

function candidateOrder(left: Candidate, right: Candidate): number {
  return ROOM_TYPES.indexOf(left.type) - ROOM_TYPES.indexOf(right.type)
}

function featureEvidence(room: DetectedRoom): { kinds: Set<string>; evidence: string[] } {
  const observations = [...room.openings, ...room.features]
  const kinds = new Set(observations.map(observation => observation.kind))
  const evidence: string[] = []
  for (const kind of ['door', 'window', 'closet', 'plumbing', 'appliance', 'stair', 'corridor', 'elevator', 'exterior-wall'] as const) {
    if (kinds.has(kind)) evidence.push(`${kind} observed`)
  }
  return { kinds, evidence }
}

function featureCandidates(kinds: Set<string>, projectUse: ProjectUse): Candidate[] {
  const candidates: Candidate[] = []
  if (kinds.has('window') && kinds.has('closet') && projectUse !== 'Commercial') {
    candidates.push({
      type: 'bedroom',
      evidence: [
        'window observed',
        'closet observed',
        projectUse === 'Mixed Use'
          ? 'Mixed Use project use; residential interpretation requires confirmation'
          : 'Residential project use',
      ],
    })
  }
  if (kinds.has('appliance')) candidates.push({ type: 'kitchen', evidence: ['appliance observed'] })
  if (kinds.has('plumbing')) candidates.push({ type: 'bathroom', evidence: ['plumbing observed'] })
  if (kinds.has('stair')) candidates.push({ type: 'stair', evidence: ['stair observed'] })
  if (kinds.has('corridor')) candidates.push({ type: 'corridor', evidence: ['corridor observed'] })
  return candidates.sort(candidateOrder)
}

function polygonArea(points: PlanPoint[]): Decimal {
  let twiceArea = new ExactDecimal(0)
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index]
    const next = points[(index + 1) % points.length]
    twiceArea = twiceArea.plus(
      new ExactDecimal(current.x).times(next.y).minus(new ExactDecimal(current.y).times(next.x)),
    )
  }
  return twiceArea.abs().div(2)
}

function supportingEvidence(room: DetectedRoom, adjacency: { detectionId: string; type: RoomType }[]): string[] {
  const evidence: string[] = []
  if (room.polygon.length > 0) {
    evidence.push(`area ${normalizeDecimalText(polygonArea(room.polygon).toFixed())} square source pt; supporting only`)
    evidence.push(`${room.polygon.length === 4 ? 'four-sided' : 'polygon'} shape observed; supporting only`)
  }
  const ordered = [...adjacency].sort((left, right) =>
    left.detectionId.localeCompare(right.detectionId) || left.type.localeCompare(right.type))
  for (const adjacent of ordered) {
    evidence.push(`adjacency ${adjacent.detectionId}: ${adjacent.type}; supporting only`)
  }
  return evidence
}

function suggestion(
  type: RoomType,
  confidence: RoomTypeSuggestion['confidence'],
  evidence: string[],
  candidates: Candidate[],
): RoomTypeSuggestion {
  return {
    type,
    label: ROOM_TYPE_CATALOGUE.labels[type],
    confidence,
    evidence: unique(evidence),
    alternatives: candidates
      .filter(candidate => candidate.type !== type && candidate.type !== 'other-unresolved')
      .sort(candidateOrder)
      .map(candidate => ({ type: candidate.type, evidence: unique([...candidate.evidence]) })),
  }
}

export function inferRoomType(input: {
  room: DetectedRoom
  projectUse: ProjectUse
  adjacency: { detectionId: string; type: RoomType }[]
}): RoomTypeSuggestion {
  const { room, projectUse, adjacency } = input
  // Multiple-label alternatives retain actual text. A single detected room has
  // only source text IDs, so unknown production IDs fail closed as custom text.
  const labels = room.alternatives.length > 0
    ? room.alternatives.map(alternative => alternative.label)
    : [...room.labelTextIds]
  const normalized = labels.map(label => ({ label, ...normalizedLabel(label) }))
  const known = normalized.filter(item => item.type !== null)
  const custom = normalized.filter(item => item.type === null)
  const knownTypes = unique(known.map(item => item.type as RoomType))
  const { kinds, evidence: observed } = featureEvidence(room)
  const features = featureCandidates(kinds, projectUse)
  const supporting = supportingEvidence(room, adjacency)
  const labelEvidence = known.map(item => `normalized label "${item.label}" -> ${item.type}`)
  const customEvidence = custom.map(item => `custom unmapped label: ${item.label}`)

  if (custom.length > 0 || knownTypes.length > 1) {
    const labelCandidates: Candidate[] = knownTypes.map(type => ({
      type,
      evidence: known.filter(item => item.type === type).map(item => `normalized label "${item.label}" -> ${type}`),
    }))
    const combined = [...labelCandidates, ...features]
      .filter((candidate, index, all) => all.findIndex(item => item.type === candidate.type) === index)
    const conflict = knownTypes.length > 1 || (knownTypes.length > 0 && custom.length > 0)
    return suggestion('other-unresolved', 'low', [
      ...labelEvidence,
      ...customEvidence,
      ...(conflict ? ['conflicting label evidence; review required'] : []),
      ...observed,
      ...supporting,
    ], combined)
  }

  if (knownTypes.length === 1) {
    const type = knownTypes[0]
    return suggestion(type, type === 'other-unresolved' ? 'low' : 'high', [
      ...labelEvidence,
      ...observed,
      ...supporting,
    ], features)
  }

  const useEvidence = projectUse === 'Commercial' && kinds.has('window') && kinds.has('closet')
    ? ['Commercial project use does not support bedroom inference from window/closet alone']
    : []
  if (features.length > 1) {
    return suggestion('other-unresolved', 'low', [
      'conflicting feature evidence; review required',
      ...observed,
      ...useEvidence,
      ...supporting,
    ], features)
  }
  if (features.length === 1) {
    const candidate = features[0]
    return suggestion(candidate.type, candidate.type === 'bedroom' && projectUse === 'Mixed Use' ? 'low' : 'medium', [
      ...candidate.evidence,
      ...observed,
      ...useEvidence,
      ...supporting,
    ], features)
  }
  return suggestion('other-unresolved', 'low', [
    labels.length === 0 ? 'no known room label' : 'no catalogue-supported room label',
    'no type-defining feature evidence',
    ...observed,
    ...useEvidence,
    ...supporting,
  ], [])
}

function initialDisplayLabel(room: DetectedRoom): string {
  if (room.alternatives.length > 0) return room.alternatives.map(alternative => alternative.label).join(' / ')
  return room.labelTextIds[0] ?? 'Unlabelled room'
}

function initialEvidence(room: DetectedRoom): string[] {
  return unique([
    room.confidence,
    ...room.labelTextIds.map(id => `source-text:${id}`),
    ...room.alternatives.flatMap(alternative => alternative.evidence),
    ...room.unresolved,
  ])
}

type UnsignedRoomReview = Omit<RoomReviewState, 'digest'>

async function reviewDigest(state: UnsignedRoomReview): Promise<string> {
  // Ordered decisions and cursor are a review concern. Detection geometry is
  // represented only by each decision's independent detection digest.
  return contentDigest({
    algorithm: state.algorithm,
    rooms: state.rooms,
    cursor: state.cursor,
  })
}

async function sealReview(state: UnsignedRoomReview): Promise<RoomReviewState> {
  return { ...state, digest: await reviewDigest(state) }
}

function cloneDecision(decision: RoomReviewDecision): RoomReviewDecision {
  return { ...decision, evidence: [...decision.evidence] }
}

export async function createRoomReview(rooms: DetectedRoom[]): Promise<RoomReviewState> {
  return sealReview({
    algorithm: 'room-review@1',
    rooms: rooms.map(room => ({
      detectionId: room.detectionId,
      detectionDigest: room.digest,
      state: 'pending',
      type: null,
      displayLabel: initialDisplayLabel(room),
      evidence: initialEvidence(room),
    })),
    cursor: 0,
  })
}

export async function reviewRoom(
  state: RoomReviewState,
  action:
    | { type: 'next'; roomType: RoomType; displayLabel: string }
    | { type: 'back' }
    | { type: 'skip' },
): Promise<RoomReviewState> {
  if (state.algorithm !== 'room-review@1') throw new Error('Unsupported room review algorithm.')
  if (!Number.isInteger(state.cursor) || state.cursor < 0 ||
    (state.rooms.length === 0 ? state.cursor !== 0 : state.cursor >= state.rooms.length)) {
    throw new Error('Room review cursor is outside the stable room order.')
  }
  const digestMatches = state.digest === await reviewDigest(state)
  const rooms = state.rooms.map(cloneDecision)
  let cursor = state.cursor
  if (!digestMatches) {
    // A changed detection digest (or any other stale sealed state) invalidates
    // all prior choices fail-closed while preserving reviewable source labels.
    for (const room of rooms) {
      room.state = 'pending'
      room.type = null
    }
  }

  if (action.type === 'back') {
    cursor = Math.max(0, cursor - 1)
  } else if (rooms.length > 0) {
    const current = rooms[cursor]
    if (action.type === 'next') {
      if (!ROOM_TYPES.includes(action.roomType)) throw new Error('Next requires a catalogued room type.')
      if (typeof action.displayLabel !== 'string' || action.displayLabel.trim().length === 0) {
        throw new Error('Next requires a nonblank display label.')
      }
      current.state = 'confirmed'
      current.type = action.roomType
      current.displayLabel = action.displayLabel
    } else {
      current.state = 'skipped'
      current.type = null
    }
    cursor = Math.min(rooms.length - 1, cursor + 1)
  }
  return sealReview({ algorithm: 'room-review@1', rooms, cursor })
}

function decimalText(value: Decimal): string {
  return normalizeDecimalText(value.toFixed())
}

function boundsIntersect(
  bounds: VectorPathRecord['sourceBounds'],
  minimumX: Decimal,
  minimumY: Decimal,
  maximumX: Decimal,
  maximumY: Decimal,
): boolean {
  return new ExactDecimal(bounds.min.x).lte(maximumX) && new ExactDecimal(bounds.max.x).gte(minimumX) &&
    new ExactDecimal(bounds.min.y).lte(maximumY) && new ExactDecimal(bounds.max.y).gte(minimumY)
}

export function buildRoomCrop(
  extraction: VectorExtraction,
  result: RoomDetectionResult,
  detectionId: string,
): RoomCrop {
  const room = result.rooms.find(candidate => candidate.detectionId === detectionId)
  if (!room) throw new Error(`Unknown room detection: ${detectionId}`)
  if (room.polygon.length === 0) throw new Error('Cannot crop a room without a polygon.')
  if (room.page !== extraction.source.page) throw new Error('Room detection and extraction pages differ.')

  let minimumX = new ExactDecimal(room.polygon[0].x)
  let minimumY = new ExactDecimal(room.polygon[0].y)
  let maximumX = minimumX
  let maximumY = minimumY
  for (const point of room.polygon.slice(1)) {
    const x = new ExactDecimal(point.x)
    const y = new ExactDecimal(point.y)
    minimumX = Decimal.min(minimumX, x)
    minimumY = Decimal.min(minimumY, y)
    maximumX = Decimal.max(maximumX, x)
    maximumY = Decimal.max(maximumY, y)
  }
  const pageWidth = new ExactDecimal(extraction.source.widthPt)
  const pageHeight = new ExactDecimal(extraction.source.heightPt)
  minimumX = Decimal.max(ZERO, minimumX.minus(CROP_MARGIN_PT))
  minimumY = Decimal.max(ZERO, minimumY.minus(CROP_MARGIN_PT))
  maximumX = Decimal.min(pageWidth, maximumX.plus(CROP_MARGIN_PT))
  maximumY = Decimal.min(pageHeight, maximumY.plus(CROP_MARGIN_PT))
  if (maximumX.lt(minimumX) || maximumY.lt(minimumY)) throw new Error('Room polygon does not intersect the source page.')

  const paths = extraction.paths.filter(path =>
    boundsIntersect(path.sourceBounds, minimumX, minimumY, maximumX, maximumY))
    .sort((left, right) => left.id.localeCompare(right.id))
    .map(path => structuredClone(path))
  const labels = extraction.text.filter(label => {
    const x = new ExactDecimal(label.planPosition.x)
    const y = new ExactDecimal(label.planPosition.y)
    return x.gte(minimumX) && x.lte(maximumX) && y.gte(minimumY) && y.lte(maximumY)
  })
    .sort((left, right) => left.id.localeCompare(right.id))
    .map(label => structuredClone(label))

  return {
    detectionId,
    viewBox: {
      x: decimalText(minimumX),
      y: decimalText(minimumY),
      width: decimalText(maximumX.minus(minimumX)),
      height: decimalText(maximumY.minus(minimumY)),
    },
    paths,
    labels,
    highlight: structuredClone(room.polygon),
  }
}
