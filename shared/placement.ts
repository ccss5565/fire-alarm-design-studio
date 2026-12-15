import Decimal from 'decimal.js'
import { canonicalize, contentDigest } from './canonical.ts'
import { reviewAttestationSchema, type ReviewAttestation } from './catalog.ts'
import type { Point, Project } from './design.ts'
import {
  codeProfileSchema,
  evaluateApplicability,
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
      if (changed && confirmation.confirmedBy !== actor) {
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
  for (const definition of others) {
    for (const axis of ['spacingU', 'spacingV', 'wallU', 'wallV'] as const) {
      if (definition.constraints[axis].value !== first.constraints[axis].value ||
          definition.constraints[axis].unit !== first.constraints[axis].unit) {
        evidenceFailure('placement-constraint-conflict', `Applicable definitions conflict for ${axis}.`)
      }
    }
  }
  return definitions
}
