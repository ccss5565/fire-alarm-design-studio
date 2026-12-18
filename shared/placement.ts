import Decimal from 'decimal.js'
import { z } from 'zod'
import { canonicalize, contentDigest } from './canonical.ts'
import {
  reviewAttestationSchema,
  sha256Schema,
  signedDecimalSchema,
  unsignedDecimalSchema,
  type ReviewAttestation,
} from './catalog.ts'
import type { Floor, Point, Project, Route } from './design.ts'
import { activeScale } from './scales.ts'
import {
  codeProfileSchema,
  evaluateApplicability,
  placementConstraintSchema,
  rulePackageSchema,
  type CodeProfile,
  type PlacementDefinition,
  type RulePackage,
} from './rules.ts'

const ExactDecimal = Decimal.clone({ precision: 40 })
const RECTANGLE_RELATIVE_TOLERANCE = new ExactDecimal('1e-9')

export type CanonicalPoint = { x: string; y: string }
export type PlacementFinding = {
  code: string
  message: string
  details?: Record<string, string>
}
export type PlacementFailure = { kind: 'failure'; findings: PlacementFinding[] }
export type RectangleFrame = {
  kind: 'rectangle'
  origin: CanonicalPoint
  axisU: CanonicalPoint
  axisV: CanonicalPoint
  lengthU: string
  lengthV: string
}

function decimal(value: number | string) {
  return new ExactDecimal(typeof value === 'number' ? value.toString() : value)
}

function canonicalDecimal(value: number | string) {
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new Error('Placement coordinates must be finite numbers.')
  }
  const result = decimal(value)
  if (!result.isFinite()) throw new Error('Placement coordinates must be finite numbers.')
  return result.toFixed()
}

export function canonicalPoint(point: Point): CanonicalPoint {
  return { x: canonicalDecimal(point.x), y: canonicalDecimal(point.y) }
}

export async function geometryConfirmationDigest(points: Point[]): Promise<string> {
  return contentDigest({ polygon: points.map(canonicalPoint) })
}

function failure(code: string, message: string): PlacementFailure {
  return { kind: 'failure', findings: [{ code, message }] }
}

type DecimalPoint = { x: Decimal; y: Decimal }

function subtract(a: DecimalPoint, b: DecimalPoint): DecimalPoint {
  return { x: a.x.minus(b.x), y: a.y.minus(b.y) }
}

function length(point: DecimalPoint) {
  return point.x.times(point.x).plus(point.y.times(point.y)).sqrt()
}

function cross(a: DecimalPoint, b: DecimalPoint) {
  return a.x.times(b.y).minus(a.y.times(b.x))
}

function dot(a: DecimalPoint, b: DecimalPoint) {
  return a.x.times(b.x).plus(a.y.times(b.y))
}

function relativelyNearZero(value: Decimal, scale: Decimal) {
  return value.abs().div(scale).lte(RECTANGLE_RELATIVE_TOLERANCE)
}

function relativelyEqual(a: Decimal, b: Decimal) {
  return a.minus(b).abs().div(Decimal.max(a.abs(), b.abs())).lte(RECTANGLE_RELATIVE_TOLERANCE)
}

function onSegment(a: DecimalPoint, b: DecimalPoint, point: DecimalPoint) {
  return point.x.gte(Decimal.min(a.x, b.x)) && point.x.lte(Decimal.max(a.x, b.x)) &&
    point.y.gte(Decimal.min(a.y, b.y)) && point.y.lte(Decimal.max(a.y, b.y))
}

function segmentsIntersect(a: DecimalPoint, b: DecimalPoint, c: DecimalPoint, d: DecimalPoint) {
  const abC = cross(subtract(b, a), subtract(c, a))
  const abD = cross(subtract(b, a), subtract(d, a))
  const cdA = cross(subtract(d, c), subtract(a, c))
  const cdB = cross(subtract(d, c), subtract(b, c))
  if (abC.isZero() && onSegment(a, b, c)) return true
  if (abD.isZero() && onSegment(a, b, d)) return true
  if (cdA.isZero() && onSegment(c, d, a)) return true
  if (cdB.isZero() && onSegment(c, d, b)) return true
  return abC.isNegative() !== abD.isNegative() && cdA.isNegative() !== cdB.isNegative()
}

export function rectangleFrame(points: Point[]): RectangleFrame | PlacementFailure {
  if (points.length !== 4) {
    return failure('placement-rectangle-vertices', 'A rectangular Room requires exactly four stored vertices.')
  }
  let canonical: CanonicalPoint[]
  try {
    canonical = points.map(canonicalPoint)
  } catch {
    return failure('placement-non-finite-geometry', 'Room coordinates must be finite numbers.')
  }
  if (new Set(canonical.map((point) => JSON.stringify(point))).size !== 4) {
    return failure('placement-rectangle-distinct', 'Rectangle vertices must be distinct and must not repeat a closing vertex.')
  }
  const vertices = canonical.map((point) => ({ x: decimal(point.x), y: decimal(point.y) }))
  const edges = vertices.map((point, index) => subtract(vertices[(index + 1) % 4], point))
  const lengths = edges.map(length)
  if (lengths.some((value) => value.isZero())) {
    return failure('placement-degenerate', 'Rectangle edges must have nonzero length.')
  }
  if (segmentsIntersect(vertices[0], vertices[1], vertices[2], vertices[3]) ||
      segmentsIntersect(vertices[1], vertices[2], vertices[3], vertices[0])) {
    return failure('placement-self-intersecting', 'The Room boundary must not intersect itself.')
  }
  const perpendicular = edges.every((edge, index) =>
    relativelyNearZero(dot(edge, edges[(index + 1) % 4]), lengths[index].times(lengths[(index + 1) % 4])))
  const parallel = relativelyNearZero(cross(edges[0], edges[2]), lengths[0].times(lengths[2])) &&
    relativelyNearZero(cross(edges[1], edges[3]), lengths[1].times(lengths[3]))
  const equal = relativelyEqual(lengths[0], lengths[2]) && relativelyEqual(lengths[1], lengths[3])
  if (!perpendicular || !parallel || !equal) {
    return failure('placement-not-rectangular', 'The four-sided Room is not rectangular within the geometry tolerance.')
  }
  const axisU = { x: edges[0].x.div(lengths[0]), y: edges[0].y.div(lengths[0]) }
  const towardVertex3 = subtract(vertices[3], vertices[0])
  const axisV = { x: towardVertex3.x.div(lengths[3]), y: towardVertex3.y.div(lengths[3]) }
  return {
    kind: 'rectangle',
    origin: canonical[0],
    axisU: { x: axisU.x.toFixed(), y: axisU.y.toFixed() },
    axisV: { x: axisV.x.toFixed(), y: axisV.y.toFixed() },
    lengthU: lengths[0].toFixed(),
    lengthV: lengths[3].toFixed(),
  }
}

export async function verifyRoomConfirmations(
  before: Project | undefined,
  after: Project,
  actor: string,
  historicalRestore = false,
): Promise<void> {
  for (const floor of after.floors) {
    const previousFloor = before?.floors.find((candidate) => candidate.id === floor.id)
    for (const room of floor.routes) {
      const confirmation = room.geometryConfirmation
      if (!confirmation) continue
      if (room.kind !== 'Room') throw new Error('Only Room routes can carry geometry confirmation.')
      if (confirmation.polygonDigest !== await geometryConfirmationDigest(room.points)) {
        throw new Error('Room geometry confirmation does not match the current polygon.')
      }
      const previous = previousFloor?.routes.find((candidate) => candidate.id === room.id)?.geometryConfirmation
      const changed = !previous || canonicalize(previous) !== canonicalize(confirmation)
      if (changed && !historicalRestore && confirmation.confirmedBy !== actor) {
        throw new Error('Room geometry confirmation must be attributed to the authenticated actor.')
      }
    }
  }
}


export type PlacementPackageEvidence = {
  package: RulePackage
  comparisons: ReviewAttestation[]
  reviews: ReviewAttestation[]
}

export class PlacementEvidenceError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'PlacementEvidenceError'
    this.code = code
  }
}

function evidenceFailure(code: string, message: string): never {
  throw new PlacementEvidenceError(code, message)
}

type GridConstraints = {
  spacingU: z.infer<typeof placementConstraintSchema>
  spacingV: z.infer<typeof placementConstraintSchema>
  wallU: z.infer<typeof placementConstraintSchema>
  wallV: z.infer<typeof placementConstraintSchema>
}

function requireGridConstraints(definition: PlacementDefinition): GridConstraints {
  const { spacingU, spacingV, wallU, wallV } = definition.constraints
  if (!spacingU || !spacingV || !wallU || !wallV) {
    evidenceFailure(
      'placement-constraint-incomplete',
      'A rectangular grid operation requires spacingU, spacingV, wallU, and wallV constraints.',
    )
  }
  return { spacingU, spacingV, wallU, wallV }
}

function resolvedCodeProfile(profile: CodeProfile): boolean {
  return profile.verification === 'engineering-reviewed' && profile.jurisdiction !== null &&
    profile.projectDate !== null && profile.adoptedEdition !== null && profile.effectiveDates.length > 0 &&
    profile.evidence.length > 0
}

function exactReview(
  rows: ReviewAttestation[],
  rulePackage: RulePackage,
  gate: 'G3' | 'G4',
  decision: string,
): boolean {
  return rows.some((row) => {
    const parsed = reviewAttestationSchema.safeParse(row)
    return parsed.success && parsed.data.kind === 'rules' && parsed.data.packageId === rulePackage.id &&
      parsed.data.revision === rulePackage.revision && parsed.data.digest === rulePackage.digest &&
      parsed.data.subjectDigest === rulePackage.digest && parsed.data.gate === gate &&
      parsed.data.decision === decision && parsed.data.scope === 'rectangular-smoke-grid@1'
  })
}

function precheckPlacementSchema(value: unknown): void {
  if (typeof value !== 'object' || value === null) return
  const definitions = (value as { placementDefinitions?: unknown }).placementDefinitions
  if (!Array.isArray(definitions)) return
  for (const candidate of definitions) {
    if (typeof candidate !== 'object' || candidate === null) continue
    const definition = candidate as {
      operation?: unknown
      operationVersion?: unknown
      constraints?: Record<string, { fact?: { locator?: unknown } }>
    }
    if (definition.operation !== 'rectangular-smoke-grid' || definition.operationVersion !== 1) {
      evidenceFailure('placement-operation-unsupported', 'Only rectangular-smoke-grid version 1 is supported.')
    }
    for (const constraint of Object.values(definition.constraints ?? {})) {
      if (constraint && constraint.fact && constraint.fact.locator === null) {
        evidenceFailure('placement-source-pinpoint-missing', 'Every placement fact requires an exact source pinpoint.')
      }
    }
  }
}

export async function validatePlacementPackage(
  evidence: PlacementPackageEvidence,
  expectedCodeProfile: CodeProfile,
): Promise<PlacementDefinition[]> {
  const expectedResult = codeProfileSchema.safeParse(expectedCodeProfile)
  if (!expectedResult.success || !resolvedCodeProfile(expectedResult.data)) {
    evidenceFailure('placement-code-profile-unresolved', 'The expected project code profile is not fully resolved and engineering-reviewed.')
  }
  const expected = expectedResult.data
  precheckPlacementSchema(evidence?.package)
  const packageResult = rulePackageSchema.safeParse(evidence?.package)
  if (!packageResult.success) {
    evidenceFailure('placement-schema-invalid', 'The placement package or review evidence does not match its strict schema.')
  }
  const rulePackage = packageResult.data
  let packageDigest: string
  try {
    packageDigest = await contentDigest(rulePackage)
  } catch {
    evidenceFailure('placement-schema-invalid', 'The placement package cannot be canonically encoded.')
  }
  if (packageDigest !== rulePackage.digest) {
    evidenceFailure('placement-package-digest-mismatch', 'The placement package digest does not match its exact content.')
  }
  const packageProfile = rulePackage.codeProfile
  if (packageProfile === null || !resolvedCodeProfile(packageProfile)) {
    evidenceFailure('placement-code-profile-unresolved', 'The placement package code profile is not fully resolved and engineering-reviewed.')
  }
  if (canonicalize(packageProfile) !== canonicalize(expected)) {
    evidenceFailure('placement-code-profile-mismatch', 'The placement package code profile does not exactly match the expected project profile.')
  }
  const definitions = rulePackage.placementDefinitions ?? []
  if (!definitions.length) {
    evidenceFailure('placement-definitions-missing', 'The rule package contains no placement definitions.')
  }
  const identities = definitions.map((definition) => canonicalize({
    id: definition.id, packageId: definition.packageId, revision: definition.revision,
  }))
  if (new Set(identities).size !== identities.length) {
    evidenceFailure('placement-definition-duplicate', 'Placement definition identities must be unique.')
  }
  for (const definition of definitions) {
    if (definition.packageId !== rulePackage.id) {
      evidenceFailure('placement-definition-package-mismatch', 'A placement definition belongs to a different package.')
    }
    if (definition.digest !== await contentDigest(definition)) {
      evidenceFailure('placement-definition-digest-mismatch', 'A placement definition digest does not match its exact content.')
    }
    if (definition.operation !== 'rectangular-smoke-grid' || definition.operationVersion !== 1) {
      evidenceFailure('placement-operation-unsupported', 'Only rectangular-smoke-grid version 1 is supported.')
    }
    if (!['source-checked', 'engineering-reviewed'].includes(definition.verification)) {
      evidenceFailure('placement-definition-unverified', 'Placement definitions require source-checked or engineering-reviewed evidence.')
    }
    if (definition.unresolvedConditions.length || definition.exceptions.some((exception) => !exception.resolved)) {
      evidenceFailure('placement-conditions-unresolved', 'Placement conditions and exceptions must be resolved explicitly.')
    }
    if (definition.jurisdiction !== expected.jurisdiction || definition.adoptedEdition !== expected.adoptedEdition ||
        canonicalize(definition.amendments) !== canonicalize(expected.amendments) || definition.effectiveApplicability === null) {
      evidenceFailure('placement-definition-profile-mismatch', 'Placement jurisdiction, edition, amendments, and effective applicability must match the resolved profile.')
    }
    const applicability = evaluateApplicability(definition.applicability, { ...expected, codeProfile: expected })
    if (applicability !== true) {
      evidenceFailure('placement-not-applicable', 'The placement definition is not conclusively applicable to this code profile.')
    }
    if (!definition.sources.length) {
      evidenceFailure('placement-source-evidence-missing', 'Placement definitions require exact source document evidence.')
    }
    const sourceDigests = new Map<string, string>()
    for (const source of definition.sources) {
      if (source.packageId !== rulePackage.id || !['source-checked', 'engineering-reviewed'].includes(source.verification)) {
        evidenceFailure('placement-source-evidence-missing', 'Placement sources must belong to the package and be source-checked or engineering-reviewed.')
      }
      sourceDigests.set(`${source.id}\0${source.revision}`, await contentDigest(source))
    }
    for (const [axis, constraint] of Object.entries(definition.constraints)) {
      const numeric = decimal(constraint.value)
      if (!numeric.isFinite() || !numeric.gt(0) || constraint.unit !== 'ft' ||
          constraint.fact.value !== constraint.value || constraint.fact.unit !== 'ft') {
        evidenceFailure('placement-constraint-invalid', `Constraint ${axis} must be a positive exact foot value matching its fact.`)
      }
      const fact = constraint.fact
      if (!['source-checked', 'engineering-reviewed'].includes(fact.verification) || fact.verification === 'conflicting' ||
          fact.unresolvedQuestions.length || !fact.source || !fact.locator) {
        evidenceFailure('placement-source-evidence-missing', `Constraint ${axis} lacks complete, resolved source evidence.`)
      }
      const expectedSourceDigest = sourceDigests.get(`${fact.source.documentId}\0${fact.source.revision}`)
      if (!expectedSourceDigest || fact.source.digest !== expectedSourceDigest) {
        evidenceFailure('placement-source-digest-mismatch', `Constraint ${axis} does not reference an exact retained source digest.`)
      }
    }
  }
  if (!exactReview(evidence.comparisons, rulePackage, 'G3', 'reconciled')) {
    evidenceFailure('placement-g3-review-required', 'An exact reconciled G3 review is required for this placement package.')
  }
  if (!exactReview(evidence.reviews, rulePackage, 'G4', 'reviewed')) {
    evidenceFailure('placement-g4-review-required', 'An exact reviewed G4 attestation is required for this placement package.')
  }
  const [first, ...others] = definitions
  const firstConstraints = requireGridConstraints(first)
  for (const definition of others) {
    const definitionConstraints = requireGridConstraints(definition)
    for (const axis of ['spacingU', 'spacingV', 'wallU', 'wallV'] as const) {
      if (definitionConstraints[axis].value !== firstConstraints[axis].value ||
          definitionConstraints[axis].unit !== firstConstraints[axis].unit) {
        evidenceFailure('placement-constraint-conflict', `Applicable definitions conflict for ${axis}.`)
      }
    }
  }
  return definitions
}


export const canonicalPointSchema = z.strictObject({ x: signedDecimalSchema, y: signedDecimalSchema })
export const canonicalLocalPointSchema = z.strictObject({ u: signedDecimalSchema, v: signedDecimalSchema })
export const canonicalPlacementGeometrySchema = z.strictObject({
  polygon: z.array(canonicalPointSchema).length(4),
  polygonDigest: sha256Schema,
  origin: canonicalPointSchema,
  axisU: canonicalPointSchema,
  axisV: canonicalPointSchema,
  lengthU: unsignedDecimalSchema,
  lengthV: unsignedDecimalSchema,
})
export const canonicalPlacementScaleSchema = z.strictObject({
  a: canonicalPointSchema,
  b: canonicalPointSchema,
  feet: unsignedDecimalSchema,
  confirmed: z.literal(true),
  reference: z.string().max(180).nullable(),
})
export const resolvedPlacementConstraintsSchema = z.strictObject({
  spacingU: placementConstraintSchema,
  spacingV: placementConstraintSchema,
  wallU: placementConstraintSchema,
  wallV: placementConstraintSchema,
})
export const placementFindingSchema = z.strictObject({
  code: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(2000),
  details: z.record(z.string(), z.string()).optional(),
})
export const placementOutputsSchema = z.strictObject({
  countU: z.int().positive().max(100),
  countV: z.int().positive().max(100),
  count: z.int().nonnegative().max(500),
  pitchU: unsignedDecimalSchema,
  pitchV: unsignedDecimalSchema,
  wallUStart: signedDecimalSchema,
  wallUEnd: signedDecimalSchema,
  wallVStart: signedDecimalSchema,
  wallVEnd: signedDecimalSchema,
  points: z.array(z.strictObject({
    proposalPointId: z.string().trim().min(1).max(160),
    local: canonicalLocalPointSchema,
    plan: canonicalPointSchema,
  })).max(500),
})
export const placementModificationSchema = z.strictObject({
  proposalPointId: z.string().trim().min(1).max(160),
  action: z.enum(['move', 'remove']),
  original: z.strictObject({ local: canonicalLocalPointSchema, plan: canonicalPointSchema }),
  revised: z.strictObject({ local: canonicalLocalPointSchema, plan: canonicalPointSchema }).nullable(),
  actor: z.string().trim().min(1).max(240),
  at: z.iso.datetime(),
}).superRefine((modification, context) => {
  if ((modification.action === 'move') !== (modification.revised !== null)) {
    context.addIssue({ code: 'custom', message: 'A move requires revised coordinates; a removal has none' })
  }
})
export const placementProposalSchema = z.strictObject({
  kind: z.literal('proposal'),
  proposalId: z.string().trim().min(1).max(160),
  baseRevision: z.int().positive(),
  floorId: z.uuid(),
  roomId: z.uuid(),
  geometry: canonicalPlacementGeometrySchema,
  scale: canonicalPlacementScaleSchema,
  package: rulePackageSchema,
  reviewEvidence: z.strictObject({
    comparisons: z.array(reviewAttestationSchema),
    reviews: z.array(reviewAttestationSchema),
  }),
  codeProfile: codeProfileSchema,
  ceiling: z.literal('flat-smooth-unobstructed'),
  existingSmokeDetectors: z.array(canonicalPointSchema).max(0),
  operation: z.literal('rectangular-smoke-grid'),
  operationVersion: z.literal(1),
  algorithmVersion: z.literal(1),
  constraints: resolvedPlacementConstraintsSchema,
  assumptions: z.array(z.string().trim().min(1).max(1000)),
  generatedOutputs: placementOutputsSchema,
  outputs: placementOutputsSchema,
  modifications: z.array(placementModificationSchema),
  findings: z.array(placementFindingSchema),
  reviewReferences: z.array(z.string().trim().min(1).max(300)),
  acceptable: z.boolean(),
  inputDigest: sha256Schema,
  generatedAt: z.iso.datetime(),
  generatedBy: z.string().trim().min(1).max(240),
})
export type CanonicalPlacementGeometry = z.infer<typeof canonicalPlacementGeometrySchema>
export type CanonicalPlacementScale = z.infer<typeof canonicalPlacementScaleSchema>
export type PlacementOutputs = z.infer<typeof placementOutputsSchema>
export type PlacementModification = z.infer<typeof placementModificationSchema>
export type PlacementProposal = z.infer<typeof placementProposalSchema>

const placementRequiredText = (maximum: number) => z.string().trim().min(1).max(maximum)
export const placementDecisionSchema = z.strictObject({
  decisionId: z.uuid(),
  proposalId: placementRequiredText(160),
  acceptedRevision: z.int().positive(),
  floorId: z.uuid(),
  roomId: z.uuid(),
  geometry: canonicalPlacementGeometrySchema,
  scale: canonicalPlacementScaleSchema,
  package: rulePackageSchema,
  reviewEvidence: z.strictObject({
    comparisons: z.array(reviewAttestationSchema),
    reviews: z.array(reviewAttestationSchema),
  }),
  codeProfile: codeProfileSchema,
  existingSmokeDetectors: z.array(canonicalPointSchema).max(0),
  operation: z.literal('rectangular-smoke-grid'),
  operationVersion: z.literal(1),
  algorithmVersion: z.literal(1),
  inputDigest: sha256Schema,
  constraints: resolvedPlacementConstraintsSchema,
  assumptions: z.array(placementRequiredText(1000)),
  generatedOutputs: placementOutputsSchema,
  acceptedOutputs: placementOutputsSchema,
  modifications: z.array(placementModificationSchema),
  findings: z.array(placementFindingSchema),
  reviewReferences: z.array(placementRequiredText(300)),
  devices: z.array(z.strictObject({
    deviceId: z.uuid(),
    proposalPointId: placementRequiredText(160),
    acceptedPlan: canonicalPointSchema,
  })).min(1).max(500),
  generatedAt: z.iso.datetime(),
  generatedBy: placementRequiredText(240),
  acceptedAt: z.iso.datetime(),
  acceptedBy: placementRequiredText(240),
}).superRefine((decision, context) => {
  const deviceIds = decision.devices.map((device) => device.deviceId)
  const pointIds = decision.devices.map((device) => device.proposalPointId)
  if (new Set(deviceIds).size !== deviceIds.length || new Set(pointIds).size !== pointIds.length) {
    context.addIssue({ code: 'custom', message: 'Placement device and proposal-point links must be unique' })
  }
})
export const placementDecisionSnapshotSchema = z.strictObject({
  content: placementDecisionSchema,
  digest: sha256Schema,
})
export type PlacementDecision = z.infer<typeof placementDecisionSchema>
export type PlacementDecisionSnapshot = z.infer<typeof placementDecisionSnapshotSchema>

export type PlacementGenerationInput = {
  baseRevision: number
  floor: Floor
  room: Route
  evidence: PlacementPackageEvidence
  codeProfile: CodeProfile | null
  ceiling: 'flat-smooth-unobstructed' | 'unknown' | 'unsupported'
  proposalId: string
  generatedAt: string
  generatedBy: string
}

export type PlacementCanonicalInput = {
  floorId: string
  roomId: string
  geometry: CanonicalPlacementGeometry
  scale: CanonicalPlacementScale
  package: RulePackage
  reviewEvidence: { comparisons: ReviewAttestation[]; reviews: ReviewAttestation[] }
  codeProfile: CodeProfile
  constraints: PlacementDefinition['constraints']
  existingSmokeDetectors: CanonicalPoint[]
  ceiling: 'flat-smooth-unobstructed'
  operation: 'rectangular-smoke-grid'
  operationVersion: 1
  algorithmVersion: 1
  assumptions: string[]
}

export function placementCanonicalInput(
  input: PlacementProposal | PlacementDecision,
): PlacementCanonicalInput {
  return {
    floorId: input.floorId,
    roomId: input.roomId,
    geometry: input.geometry,
    scale: input.scale,
    package: input.package,
    reviewEvidence: input.reviewEvidence,
    codeProfile: input.codeProfile,
    constraints: input.constraints,
    existingSmokeDetectors: input.existingSmokeDetectors,
    ceiling: 'flat-smooth-unobstructed',
    operation: input.operation,
    operationVersion: input.operationVersion,
    algorithmVersion: input.algorithmVersion,
    assumptions: input.assumptions,
  }
}

export async function placementInputDigest(input: PlacementCanonicalInput): Promise<string> {
  return contentDigest(input as unknown as Record<string, unknown>)
}

export async function placementDecisionInputDigest(
  input: PlacementProposal | PlacementDecision,
): Promise<string> {
  return placementInputDigest(placementCanonicalInput(input))
}

function localFromPlan(
  point: { x: number | string; y: number | string },
  origin: CanonicalPoint,
  axisU: CanonicalPoint,
  axisV: CanonicalPoint,
  feetPerPixel: Decimal | string = '1',
) {
  const dx = decimal(point.x).minus(origin.x)
  const dy = decimal(point.y).minus(origin.y)
  return {
    u: dx.times(axisU.x).plus(dy.times(axisU.y)).times(feetPerPixel),
    v: dx.times(axisV.x).plus(dy.times(axisV.y)).times(feetPerPixel),
  }
}

function scaleFactor(scale: {
  a: { x: number | string; y: number | string }
  b: { x: number | string; y: number | string }
  feet: number | string
}) {
  const dx = decimal(scale.b.x).minus(scale.a.x)
  const dy = decimal(scale.b.y).minus(scale.a.y)
  const pixels = dx.times(dx).plus(dy.times(dy)).sqrt()
  if (!pixels.isFinite() || !pixels.gt(0)) throw new Error('Scale pixel length is invalid')
  return decimal(String(scale.feet)).div(pixels)
}

export function localPointFromPlan(
  point: { x: number | string; y: number | string },
  geometry: Pick<PlacementProposal['geometry'], 'origin' | 'axisU' | 'axisV'>,
  scale: PlacementProposal['scale'],
) {
  const local = localFromPlan(point, geometry.origin, geometry.axisU, geometry.axisV, scaleFactor(scale))
  return { u: local.u.toFixed(), v: local.v.toFixed() }
}

function scaleLength(frameLength: string, scale: { a: Point; b: Point; feet: number }) {
  return decimal(frameLength).times(scaleFactor(scale))
}

const scopeAssumptions = [
  'Only the confirmed rectangular Room boundary is used.',
  'The ceiling is confirmed flat, smooth, and unobstructed.',
  'No smoke detector was inside or on the Room boundary at generation.',
  'Smoke detectors only; routing, circuit assignment, and other devices are excluded.',
]

export async function generateSmokeGrid(
  input: PlacementGenerationInput,
): Promise<PlacementProposal | PlacementFailure> {
  if (input.room.kind !== 'Room') {
    return failure('placement-room-required', 'Select a Room route for smoke-detector placement.')
  }
  if (input.ceiling !== 'flat-smooth-unobstructed') {
    return failure('placement-ceiling-unsupported', 'Confirm a flat, smooth, unobstructed ceiling before generation.')
  }
  const frame = rectangleFrame(input.room.points)
  if (frame.kind === 'failure') return frame
  const confirmation = input.room.geometryConfirmation
  if (!confirmation) {
    return failure('placement-confirmation-required', 'Confirm and save the Room geometry before generation.')
  }
  let polygonDigest: string
  try {
    polygonDigest = await geometryConfirmationDigest(input.room.points)
  } catch {
    return failure('placement-non-finite-geometry', 'Room coordinates must be finite numbers.')
  }
  if (confirmation.polygonDigest !== polygonDigest) {
    return failure('placement-confirmation-stale', 'The saved Room confirmation does not match the current polygon.')
  }
  const scale = activeScale(input.floor, [...input.room.points, input.room.points[0]])
  if (!scale) {
    return failure('placement-scale-unresolved', 'A confirmed, applicable, unambiguous scale is required.')
  }
  if (!input.codeProfile) {
    return failure('placement-code-profile-unresolved', 'A resolved project code profile is required.')
  }
  let definitions: PlacementDefinition[]
  try {
    definitions = await validatePlacementPackage(input.evidence, input.codeProfile)
  } catch (error) {
    if (error instanceof PlacementEvidenceError) {
      return {
        kind: 'failure',
        findings: [{ code: 'placement-evidence-invalid', message: error.message, details: { reason: error.code } }],
      }
    }
    return failure('placement-evidence-invalid', 'Placement evidence could not be validated.')
  }
  for (const device of input.floor.devices) {
    if (device.kind !== 'S') continue
    const feetPerPixel = scaleFactor(scale)
    const local = localFromPlan(device.at, frame.origin, frame.axisU, frame.axisV, feetPerPixel)
    const tolerance = decimal('1e-7').times(feetPerPixel)
    const lengthU = scaleLength(frame.lengthU, scale)
    const lengthV = scaleLength(frame.lengthV, scale)
    if (local.u.gte(tolerance.neg()) && local.u.lte(lengthU.plus(tolerance)) &&
        local.v.gte(tolerance.neg()) && local.v.lte(lengthV.plus(tolerance))) {
      return failure('placement-existing-smoke', 'An existing smoke detector is inside or on the Room boundary.')
    }
  }

  try {
    const lengthU = scaleLength(frame.lengthU, scale)
    const lengthV = scaleLength(frame.lengthV, scale)
    if (!lengthU.isFinite() || !lengthV.isFinite() || !lengthU.gt(0) || !lengthV.gt(0)) {
      return failure('placement-arithmetic-invalid', 'Scaled Room dimensions must be finite and positive.')
    }
    const constraints = requireGridConstraints(definitions[0])
    const spacingU = decimal(constraints.spacingU.value)
    const spacingV = decimal(constraints.spacingV.value)
    const wallU = decimal(constraints.wallU.value)
    const wallV = decimal(constraints.wallV.value)
    const effectivePitchLimit = {
      U: Decimal.min(spacingU, wallU.times(2)),
      V: Decimal.min(spacingV, wallV.times(2)),
    }
    const countUDecimal = lengthU.div(effectivePitchLimit.U).ceil()
    const countVDecimal = lengthV.div(effectivePitchLimit.V).ceil()
    if (!countUDecimal.isFinite() || !countVDecimal.isFinite() ||
        countUDecimal.gt(100) || countVDecimal.gt(100) ||
        countUDecimal.times(countVDecimal).gt(500)) {
      return failure('placement-count-bound', 'The required grid exceeds the supported calculation bounds.')
    }
    const countU = countUDecimal.toNumber()
    const countV = countVDecimal.toNumber()
    if (!Number.isSafeInteger(countU) || !Number.isSafeInteger(countV) || countU < 1 || countV < 1) {
      return failure('placement-count-bound', 'The required grid exceeds the supported calculation bounds.')
    }
    const pitchU = lengthU.div(countU)
    const pitchV = lengthV.div(countV)
    const centersU = Array.from({ length: countU }, (_, index) =>
      new ExactDecimal(index).plus('0.5').times(lengthU).div(countU))
    const centersV = Array.from({ length: countV }, (_, index) =>
      new ExactDecimal(index).plus('0.5').times(lengthV).div(countV))
    const points: PlacementOutputs['points'] = []
    const feetPerPixel = scaleFactor(scale)
    for (const v of centersV) {
      for (const u of centersU) {
        const pixelU = u.div(feetPerPixel)
        const pixelV = v.div(feetPerPixel)
        const planDecimal = {
          x: decimal(frame.origin.x).plus(pixelU.times(frame.axisU.x)).plus(pixelV.times(frame.axisV.x)),
          y: decimal(frame.origin.y).plus(pixelU.times(frame.axisU.y)).plus(pixelV.times(frame.axisV.y)),
        }
        const planNumber = { x: Number(planDecimal.x.toFixed(9)), y: Number(planDecimal.y.toFixed(9)) }
        if (!Number.isFinite(planNumber.x) || !Number.isFinite(planNumber.y) ||
            Math.abs(planNumber.x) > Number.MAX_SAFE_INTEGER || Math.abs(planNumber.y) > Number.MAX_SAFE_INTEGER) {
          return failure('placement-coordinate-conversion', 'A generated plan coordinate is not finite or safe.')
        }
        const plan = canonicalPoint(planNumber)
        const actualLocal = localFromPlan(plan, frame.origin, frame.axisU, frame.axisV, feetPerPixel)
        if (!actualLocal.u.isFinite() || !actualLocal.v.isFinite() || actualLocal.u.lt(0) || actualLocal.v.lt(0) ||
            actualLocal.u.gt(lengthU) || actualLocal.v.gt(lengthV)) {
          return failure('placement-postcondition', 'A converted generated point is outside the Room.')
        }
        points.push({
          proposalPointId: `point-${points.length + 1}`,
          local: { u: actualLocal.u.toFixed(), v: actualLocal.v.toFixed() },
          plan,
        })
      }
    }
    if (points.length !== countU * countV) {
      return failure('placement-postcondition', 'The generated point count does not match the calculated grid.')
    }
    const us = points.map((point) => decimal(point.local.u))
    const vs = points.map((point) => decimal(point.local.v))
    const wallUStart = Decimal.min(...us)
    const wallUEnd = lengthU.minus(Decimal.max(...us))
    const wallVStart = Decimal.min(...vs)
    const wallVEnd = lengthV.minus(Decimal.max(...vs))
    if (wallUStart.gt(wallU) || wallUEnd.gt(wallU) || wallVStart.gt(wallV) || wallVEnd.gt(wallV) ||
        wallUStart.lt(0) || wallUEnd.lt(0) || wallVStart.lt(0) || wallVEnd.lt(0)) {
      return failure('placement-postcondition', 'Converted generated points exceed a governing wall clearance.')
    }
    for (let row = 0; row < countV; row++) {
      for (let column = 1; column < countU; column++) {
        const left = points[row * countU + column - 1]
        const right = points[row * countU + column]
        if (decimal(right.local.u).minus(left.local.u).gt(spacingU)) {
          return failure('placement-postcondition', 'Converted adjacent U spacing exceeds its limit.')
        }
      }
    }
    for (let column = 0; column < countU; column++) {
      for (let row = 1; row < countV; row++) {
        const upper = points[(row - 1) * countU + column]
        const lower = points[row * countU + column]
        if (decimal(lower.local.v).minus(upper.local.v).gt(spacingV)) {
          return failure('placement-postcondition', 'Converted adjacent V spacing exceeds its limit.')
        }
      }
    }
    const outputs: PlacementOutputs = {
      countU, countV, count: points.length,
      pitchU: pitchU.toFixed(), pitchV: pitchV.toFixed(),
      wallUStart: wallUStart.toFixed(), wallUEnd: wallUEnd.toFixed(),
      wallVStart: wallVStart.toFixed(), wallVEnd: wallVEnd.toFixed(), points,
    }
    const geometry: CanonicalPlacementGeometry = {
      polygon: input.room.points.map(canonicalPoint), polygonDigest,
      origin: frame.origin, axisU: frame.axisU, axisV: frame.axisV,
      lengthU: lengthU.toFixed(), lengthV: lengthV.toFixed(),
    }
    const canonicalScale: CanonicalPlacementScale = {
      a: canonicalPoint(scale.a), b: canonicalPoint(scale.b), feet: decimal(String(scale.feet)).toFixed(),
      confirmed: true, reference: scale.reference ?? null,
    }
    const reviewEvidence = {
      comparisons: input.evidence.comparisons,
      reviews: input.evidence.reviews,
    }
    const canonicalInput: PlacementCanonicalInput = {
      floorId: input.floor.id, roomId: input.room.id, geometry, scale: canonicalScale,
      package: input.evidence.package, reviewEvidence, codeProfile: input.codeProfile,
      constraints, existingSmokeDetectors: [], ceiling: input.ceiling,
      operation: 'rectangular-smoke-grid', operationVersion: 1, algorithmVersion: 1,
      assumptions: [...scopeAssumptions],
    }
    return {
      kind: 'proposal', proposalId: input.proposalId, baseRevision: input.baseRevision,
      floorId: input.floor.id, roomId: input.room.id, geometry, scale: canonicalScale,
      package: input.evidence.package, reviewEvidence, codeProfile: input.codeProfile,
      ceiling: input.ceiling, existingSmokeDetectors: [], operation: 'rectangular-smoke-grid',
      operationVersion: 1, algorithmVersion: 1, constraints,
      assumptions: [...scopeAssumptions], generatedOutputs: outputs, outputs,
      modifications: [], findings: [],
      reviewReferences: [...input.evidence.comparisons, ...input.evidence.reviews].map((row) => row.id),
      acceptable: true, inputDigest: await placementInputDigest(canonicalInput),
      generatedAt: input.generatedAt, generatedBy: input.generatedBy,
    }
  } catch {
    return failure('placement-arithmetic-invalid', 'Placement arithmetic or coordinate conversion failed; no coordinates were generated.')
  }
}


function sortedBoundaries(length: Decimal, centers: Decimal[], wall: Decimal): Decimal[] {
  const values = new Map<string, Decimal>()
  const add = (value: Decimal) => {
    if (!value.isFinite()) return
    const clamped = Decimal.max(0, Decimal.min(length, value))
    values.set(clamped.toFixed(), clamped)
  }
  add(new ExactDecimal(0))
  add(length)
  for (const center of centers) {
    add(center.minus(wall))
    add(center.plus(wall))
  }
  return [...values.values()].sort((left, right) => left.cmp(right))
}

export function modifySmokeGrid(
  proposal: PlacementProposal,
  modifications: PlacementModification[],
): PlacementProposal {
  const parsedProposal = placementProposalSchema.parse(proposal)
  const parsedModifications = modifications.map((modification) => placementModificationSchema.parse(modification))
  const activePoints = parsedProposal.outputs.points.map((point) => ({
    proposalPointId: point.proposalPointId,
    local: { ...point.local },
    plan: { ...point.plan },
  }))
  const modificationFindings: PlacementFinding[] = []
  const feetPerPixel = scaleFactor({
    a: parsedProposal.scale.a, b: parsedProposal.scale.b, feet: parsedProposal.scale.feet,
  })
  for (const modification of parsedModifications) {
    const index = activePoints.findIndex((point) => point.proposalPointId === modification.proposalPointId)
    if (index < 0) throw new Error('A modification must reference an active proposal point.')
    const active = activePoints[index]
    if (canonicalize(active.local) !== canonicalize(modification.original.local) ||
        canonicalize(active.plan) !== canonicalize(modification.original.plan)) {
      throw new Error('A modification original must exactly match the active proposal point.')
    }
    if (modification.action === 'remove') {
      activePoints.splice(index, 1)
      continue
    }
    const revised = modification.revised!
    const plan = { x: canonicalDecimal(revised.plan.x), y: canonicalDecimal(revised.plan.y) }
    const actualLocal = localFromPlan(
      plan, parsedProposal.geometry.origin, parsedProposal.geometry.axisU, parsedProposal.geometry.axisV, feetPerPixel,
    )
    const local = { u: actualLocal.u.toFixed(), v: actualLocal.v.toFixed() }
    if (canonicalize(local) !== canonicalize(revised.local)) {
      modificationFindings.push({
        code: 'placement-coordinate-mismatch',
        message: 'The revised local coordinate does not match the revised plan coordinate.',
        details: { proposalPointId: modification.proposalPointId },
      })
    }
    activePoints[index] = { proposalPointId: modification.proposalPointId, local, plan }
  }

  const findings: PlacementFinding[] = [...modificationFindings]
  const lengthU = decimal(parsedProposal.geometry.lengthU)
  const lengthV = decimal(parsedProposal.geometry.lengthV)
  const wallU = decimal(parsedProposal.constraints.wallU.value)
  const wallV = decimal(parsedProposal.constraints.wallV.value)
  const spacingU = decimal(parsedProposal.constraints.spacingU.value)
  const spacingV = decimal(parsedProposal.constraints.spacingV.value)
  const localValues = activePoints.map((point) => ({
    id: point.proposalPointId,
    u: decimal(point.local.u),
    v: decimal(point.local.v),
  }))
  for (const point of localValues) {
    if (!point.u.isFinite() || !point.v.isFinite() || point.u.lt(0) || point.v.lt(0) ||
        point.u.gt(lengthU) || point.v.gt(lengthV)) {
      findings.push({
        code: 'placement-containment', message: 'A modified detector is outside the confirmed Room.',
        details: { proposalPointId: point.id, u: point.u.toFixed(), v: point.v.toFixed() },
      })
    }
  }
  const minimumCount = parsedProposal.generatedOutputs.countU * parsedProposal.generatedOutputs.countV
  if (activePoints.length < minimumCount) {
    findings.push({
      code: 'placement-count-reduced', message: 'The modified layout has fewer detectors than the deterministic minimum.',
      details: { expected: String(minimumCount), actual: String(activePoints.length) },
    })
  }

  const us = localValues.map((point) => point.u)
  const vs = localValues.map((point) => point.v)
  const wallUStart = us.length ? Decimal.min(...us) : lengthU
  const wallUEnd = us.length ? lengthU.minus(Decimal.max(...us)) : lengthU
  const wallVStart = vs.length ? Decimal.min(...vs) : lengthV
  const wallVEnd = vs.length ? lengthV.minus(Decimal.max(...vs)) : lengthV
  if (wallUStart.gt(wallU) || wallUEnd.gt(wallU) || wallVStart.gt(wallV) || wallVEnd.gt(wallV) ||
      wallUStart.lt(0) || wallUEnd.lt(0) || wallVStart.lt(0) || wallVEnd.lt(0)) {
    findings.push({
      code: 'placement-wall-clearance', message: 'A governing extreme-wall clearance exceeds its limit.',
      details: {
        uStart: wallUStart.toFixed(), uEnd: wallUEnd.toFixed(),
        vStart: wallVStart.toFixed(), vEnd: wallVEnd.toFixed(),
      },
    })
  }

  const coverage = localValues.map((point) => ({
    id: point.id,
    uStart: Decimal.max(0, point.u.minus(wallU)),
    uEnd: Decimal.min(lengthU, point.u.plus(wallU)),
    vStart: Decimal.max(0, point.v.minus(wallV)),
    vEnd: Decimal.min(lengthV, point.v.plus(wallV)),
  }))
  let evaluatedPairs = 0
  let relevantPairs = 0
  for (let left = 0; left < localValues.length; left++) {
    for (let right = left + 1; right < localValues.length; right++) {
      const a = localValues[left]
      const b = localValues[right]
      const du = a.u.minus(b.u).abs()
      const dv = a.v.minus(b.v).abs()
      const relevant = Decimal.max(coverage[left].uStart, coverage[right].uStart)
        .lte(Decimal.min(coverage[left].uEnd, coverage[right].uEnd)) &&
        Decimal.max(coverage[left].vStart, coverage[right].vStart)
        .lte(Decimal.min(coverage[left].vEnd, coverage[right].vEnd))
      evaluatedPairs++
      if (relevant) {
        relevantPairs++
        findings.push({
          code: 'placement-pairwise-measurement', message: 'Measured relevant neighboring detector-center separation.',
          details: {
            left: a.id, right: b.id, du: du.toFixed(), dv: dv.toFixed(), relevant: 'true',
          },
        })
      }
      if (relevant && (du.gt(spacingU) || dv.gt(spacingV))) {
        findings.push({
          code: 'placement-neighbor-spacing', message: 'Relevant neighboring detectors exceed an axis spacing limit.',
          details: { left: a.id, right: b.id, du: du.toFixed(), dv: dv.toFixed() },
        })
      }
    }
  }
  findings.push({
    code: 'placement-pairwise-summary', message: 'Evaluated every modified detector pair; detailed relevant-neighbor measurements are retained.',
    details: { evaluatedPairs: String(evaluatedPairs), relevantPairs: String(relevantPairs) },
  })

  const uBoundaries = sortedBoundaries(lengthU, us, wallU)
  const vBoundaries = sortedBoundaries(lengthV, vs, wallV)
  for (let ui = 1; ui < uBoundaries.length; ui++) {
    const uStart = uBoundaries[ui - 1]
    const uEnd = uBoundaries[ui]
    if (uStart.eq(uEnd)) continue
    const uMid = uStart.plus(uEnd).div(2)
    for (let vi = 1; vi < vBoundaries.length; vi++) {
      const vStart = vBoundaries[vi - 1]
      const vEnd = vBoundaries[vi]
      if (vStart.eq(vEnd)) continue
      const vMid = vStart.plus(vEnd).div(2)
      const covered = coverage.some((rectangle) =>
        uMid.gte(rectangle.uStart) && uMid.lte(rectangle.uEnd) &&
        vMid.gte(rectangle.vStart) && vMid.lte(rectangle.vEnd))
      if (!covered) {
        findings.push({
          code: 'placement-uncovered-region', message: 'A continuous elementary Room region has no conservative detector coverage.',
          details: {
            uStart: uStart.toFixed(), uEnd: uEnd.toFixed(), vStart: vStart.toFixed(), vEnd: vEnd.toFixed(),
          },
        })
      }
    }
  }

  const outputs: PlacementOutputs = {
    countU: parsedProposal.generatedOutputs.countU,
    countV: parsedProposal.generatedOutputs.countV,
    count: activePoints.length,
    pitchU: parsedProposal.generatedOutputs.pitchU,
    pitchV: parsedProposal.generatedOutputs.pitchV,
    wallUStart: wallUStart.toFixed(), wallUEnd: wallUEnd.toFixed(),
    wallVStart: wallVStart.toFixed(), wallVEnd: wallVEnd.toFixed(),
    points: activePoints,
  }
  return {
    ...parsedProposal,
    outputs,
    modifications: [...parsedProposal.modifications, ...parsedModifications],
    findings,
    acceptable: findings.every((finding) =>
      finding.code === 'placement-pairwise-measurement' || finding.code === 'placement-pairwise-summary'),
  }
}
