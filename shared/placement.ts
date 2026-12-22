import Decimal from 'decimal.js'
import { z } from 'zod'
import { canonicalize, contentDigest } from './canonical.ts'
import {
  catalogConfigurationSchema,
  compatibilityAssertionSchema,
  configurationConditions,
  configurationFactReferenceSchema,
  configurationPinSchema,
  equipmentModelSchema,
  factSchema,
  packagePinSchema,
  reviewAttestationSchema,
  sha256Schema,
  signedDecimalSchema,
  sourceDocumentSchema,
  unsignedDecimalSchema,
  type CatalogConfiguration,
  type ConfigurationPin,
  type EquipmentModel,
  type Fact,
  type ReviewAttestation,
  type SourceDocument,
} from './catalog.ts'
import type { Device, Floor, Point, Project, Route } from './design.ts'
import { companyTemplateSchema } from './companyTemplate.ts'
import { generationSeedSchema, sourcePointSchema } from './planGeneration.ts'
import { studioAllowanceSchema } from './studioAllowances.ts'
import { activeScale } from './scales.ts'
import {
  codeProfileSchema,
  evaluateApplicability,
  GRID_PLACEMENT_OPERATIONS,
  placementConstraintSchema,
  placementOperationSchema,
  roomRequirementDefinitionSchema,
  ruleFindingSchema,
  ruleInputSchema,
  ruleOutcomeSchema,
  rulePackageSchema,
  type CodeProfile,
  type PlacementDefinition,
  type PlacementOperation,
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

function failure(code: string, message: string, details?: Record<string, string>): PlacementFailure {
  return { kind: 'failure', findings: [{ code, message, ...(details ? { details } : {}) }] }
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
  scope: string,
): boolean {
  return rows.some((row) => {
    const parsed = reviewAttestationSchema.safeParse(row)
    return parsed.success && parsed.data.kind === 'rules' && parsed.data.packageId === rulePackage.id &&
      parsed.data.revision === rulePackage.revision && parsed.data.digest === rulePackage.digest &&
      parsed.data.subjectDigest === rulePackage.digest && parsed.data.gate === gate &&
      parsed.data.decision === decision && parsed.data.scope === scope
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
    if (!(placementOperationSchema.options as readonly string[]).includes(String(definition.operation)) ||
        definition.operationVersion !== 1) {
      evidenceFailure('placement-operation-unsupported', 'Only the documented placement operations at version 1 are supported.')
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
    if (definition.operationVersion !== 1) {
      evidenceFailure('placement-operation-unsupported', 'Only the documented placement operations at version 1 are supported.')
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
  const reviewScope = `${definitions[0].operation}@${definitions[0].operationVersion}`
  if (!exactReview(evidence.comparisons, rulePackage, 'G3', 'reconciled', reviewScope)) {
    evidenceFailure('placement-g3-review-required', 'An exact reconciled G3 review is required for this placement package.')
  }
  if (!exactReview(evidence.reviews, rulePackage, 'G4', 'reviewed', reviewScope)) {
    evidenceFailure('placement-g4-review-required', 'An exact reviewed G4 attestation is required for this placement package.')
  }
  const [first, ...others] = definitions
  for (const definition of others) {
    if (definition.operation !== first.operation) {
      evidenceFailure('placement-operation-mixed', 'A placement package must not mix placement operations.')
    }
  }
  if ((GRID_PLACEMENT_OPERATIONS as readonly string[]).includes(first.operation)) {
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
  } else if (first.operation === 'exit-adjacent-pull-station') {
    const firstRadius = first.constraints.adjacencyRadius
    if (!firstRadius) {
      evidenceFailure('placement-constraint-incomplete', 'The pull-station operation requires the adjacencyRadius constraint.')
    }
    for (const definition of others) {
      const radius = definition.constraints.adjacencyRadius
      if (!radius) {
        evidenceFailure('placement-constraint-incomplete', 'The pull-station operation requires the adjacencyRadius constraint.')
      }
      if (radius.value !== firstRadius.value || radius.unit !== firstRadius.unit) {
        evidenceFailure('placement-constraint-conflict', 'Applicable definitions conflict for adjacencyRadius.')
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
  spacingU: placementConstraintSchema.optional(),
  spacingV: placementConstraintSchema.optional(),
  wallU: placementConstraintSchema.optional(),
  wallV: placementConstraintSchema.optional(),
  adjacencyRadius: placementConstraintSchema.optional(),
})
export const placementFamilySchema = z.enum(['S', 'H', 'V', 'HS', 'F', 'M', 'P'])
export type PlacementFamily = z.infer<typeof placementFamilySchema>
export const placementCatalogModelPinSchema = z.strictObject({
  package: packagePinSchema,
  modelId: z.string().trim().min(1).max(160),
  modelRevision: z.int().positive(),
})
export type PlacementCatalogModelPin = z.infer<typeof placementCatalogModelPinSchema>
export const placementExitDoorSchema = z.strictObject({
  id: z.uuid(),
  points: z.array(canonicalPointSchema).min(2).max(500),
})
export type PlacementExitDoor = z.infer<typeof placementExitDoorSchema>
export const placementFindingSchema = z.strictObject({
  code: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(2000),
  details: z.record(z.string(), z.string()).optional(),
})
export const placementOutputsSchema = z.strictObject({
  countU: z.int().positive().max(100),
  countV: z.int().nonnegative().max(100),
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
function placementOperationRefinement(
  value: {
    operation: PlacementOperation
    algorithmVersion: 1 | 2 | 3
    ceiling?: 'flat-smooth-unobstructed'
    family?: PlacementFamily
    catalogModel?: PlacementCatalogModelPin
  },
  context: z.RefinementCtx,
  legacyGridDecisions: boolean,
): void {
  if ((GRID_PLACEMENT_OPERATIONS as readonly PlacementOperation[]).includes(value.operation)) {
    if (value.ceiling !== undefined && value.ceiling !== 'flat-smooth-unobstructed') {
      context.addIssue({ code: 'custom', message: 'Grid placement requires the confirmed flat, smooth, unobstructed ceiling' })
    }
    if (!legacyGridDecisions && value.ceiling === undefined) {
      context.addIssue({ code: 'custom', message: 'Grid placement requires the confirmed flat, smooth, unobstructed ceiling' })
    }
    if (value.family !== undefined && value.family !== 'S' && value.family !== 'H') {
      context.addIssue({ code: 'custom', message: 'Grid placement requires the smoke or heat family' })
    }
    if (!legacyGridDecisions && value.family === undefined) {
      context.addIssue({ code: 'custom', message: 'Grid placement requires the smoke or heat family' })
    }
  } else if (value.operation === 'exit-adjacent-pull-station') {
    if (value.family !== 'F') {
      context.addIssue({ code: 'custom', message: 'Pull-station placement requires the pull-station family' })
    }
  } else if (value.operation === 'documented-device-anchor') {
    if (value.algorithmVersion !== 3) {
      context.addIssue({ code: 'custom', message: 'Documented device anchors require generation algorithm version 3' })
    }
    if (value.family !== 'M' && value.family !== 'P') {
      context.addIssue({ code: 'custom', message: 'Documented anchors require the module or panel/power family' })
    }
  } else {
    if (value.family !== 'V' && value.family !== 'HS') {
      context.addIssue({ code: 'custom', message: 'Strobe coverage placement requires the strobe or horn/strobe family' })
    }
    if (!value.catalogModel) {
      context.addIssue({ code: 'custom', message: 'Strobe coverage placement requires a pinned catalog model' })
    }
  }
}

export const resolvedPlacementConfigurationContentSchema = z.strictObject({
  package: packagePinSchema,
  modelId: z.string().trim().min(1).max(160),
  modelRevision: z.int().positive(),
  configuration: catalogConfigurationSchema,
  facts: z.array(factSchema),
  sources: z.array(sourceDocumentSchema),
})
export const resolvedPlacementConfigurationSchema = z.strictObject({
  content: resolvedPlacementConfigurationContentSchema,
  digest: sha256Schema,
})
export type ResolvedPlacementConfiguration = z.infer<typeof resolvedPlacementConfigurationSchema>

const generationText = (maximum: number) => z.string().trim().min(1).max(maximum)
const generationObservationSchema = z.strictObject({
  kind: z.enum(['door', 'window', 'closet', 'corridor', 'stair', 'elevator', 'exterior-wall', 'plumbing', 'appliance']),
  sourcePathIds: z.array(generationText(240)),
  sourceTextIds: z.array(generationText(240)),
  at: sourcePointSchema,
  evidence: z.array(generationText(1000)),
})
export const generationDetectedRoomSchema = z.strictObject({
  detectionId: generationText(240),
  algorithm: z.literal('planar-wall-faces@1'),
  sourceSha256: sha256Schema,
  page: z.int().positive().max(100),
  sourcePathIds: z.array(generationText(240)),
  labelTextIds: z.array(generationText(240)),
  labelEvidence: z.array(z.strictObject({ textId: generationText(240), label: generationText(500) })),
  polygon: z.array(sourcePointSchema).min(3).max(201),
  openings: z.array(generationObservationSchema),
  features: z.array(generationObservationSchema),
  confidence: generationText(1000),
  alternatives: z.array(z.strictObject({ label: generationText(500), evidence: z.array(generationText(1000)) })),
  unresolved: z.array(generationText(1000)),
  digest: sha256Schema,
})
export const generationRoomReviewSchema = z.strictObject({
  detectionId: generationText(240),
  detectionDigest: sha256Schema,
  state: z.literal('confirmed'),
  type: z.enum(['bedroom', 'living-room', 'kitchen', 'bathroom', 'closet', 'corridor', 'stair', 'garage', 'mechanical', 'electrical', 'office', 'retail', 'storage', 'other-unresolved']),
  displayLabel: generationText(500),
  evidence: z.array(generationText(1000)),
})
const generationFractionSchema = z.strictObject({
  numerator: signedDecimalSchema,
  denominator: signedDecimalSchema,
})
export const generationConfirmedScaleSchema = z.strictObject({
  proposalDigest: sha256Schema,
  selectedDimensionId: generationText(240),
  correctedText: generationText(500).nullable(),
  conflictResolution: z.strictObject({
    findingCodes: z.array(generationText(160)),
    action: z.enum(['use-selected-dimension', 'use-corrected-dimension']),
    note: generationText(1000),
  }).nullable(),
  confirmedBy: generationText(240),
  confirmedAt: z.iso.datetime(),
  checks: z.array(z.strictObject({
    source: z.enum(['dimension', 'title-hint']),
    id: generationText(240),
    paperInchesPerPlanFoot: generationFractionSchema,
    state: z.enum(['agrees', 'conflicts']),
  })),
  findings: z.array(z.strictObject({
    code: generationText(160), message: generationText(2000), dimensionIds: z.array(generationText(240)),
  })),
  planFeetPerPdfPoint: generationFractionSchema,
  paperInchesPerPlanFoot: generationFractionSchema,
  ratioDenominator: generationFractionSchema,
  digest: sha256Schema,
})
export const generationRequirementEvidenceSchema = z.strictObject({
  requirementId: z.uuid(),
  detectionId: generationText(240).nullable(),
  roomType: z.enum(['bedroom', 'living-room', 'kitchen', 'bathroom', 'closet', 'corridor', 'stair', 'garage', 'mechanical', 'electrical', 'office', 'retail', 'storage', 'other-unresolved']).nullable(),
  definition: roomRequirementDefinitionSchema,
  inputs: z.record(z.string(), ruleInputSchema),
  applicabilityBasis: z.union([z.boolean(), z.literal('unknown')]),
  outcome: ruleOutcomeSchema,
  finding: ruleFindingSchema,
  placementEligible: z.boolean(),
  digest: sha256Schema,
})
const resolverFindingSchema = z.strictObject({
  code: generationText(160), message: generationText(2000), blocking: z.boolean(),
})
export const resolvedGenerationEquipmentSchema = z.strictObject({
  package: packagePinSchema,
  model: equipmentModelSchema,
  configuration: catalogConfigurationSchema,
  mappings: z.array(z.strictObject({ fact: factSchema, path: generationText(160) })),
  compatibility: z.strictObject({
    state: z.enum(['compatible', 'prohibited', 'conflicting', 'unknown']),
    assertionIds: z.array(generationText(160)),
  }),
  assertions: z.array(compatibilityAssertionSchema),
  derivedCurrent: z.strictObject({
    operation: z.literal('decimal-sum@1'),
    componentFacts: z.tuple([configurationFactReferenceSchema, configurationFactReferenceSchema]),
    value: signedDecimalSchema,
    unit: z.literal('mA'),
  }).nullable(),
  allowance: studioAllowanceSchema.nullable(),
  findings: z.array(resolverFindingSchema),
  digest: sha256Schema,
})
export const resolvedGenerationPanelSchema = z.strictObject({
  package: packagePinSchema,
  model: equipmentModelSchema,
  perNacRatingA: signedDecimalSchema.nullable(),
  sharedSupplyRatingA: signedDecimalSchema.nullable(),
  capabilityEvidence: generationText(4000),
  findings: z.array(resolverFindingSchema),
})
export const placementGenerationEvidenceSchema = z.strictObject({
  generationSeedDigest: sha256Schema,
  templateDigest: sha256Schema,
  panel: resolvedGenerationPanelSchema,
  detection: generationDetectedRoomSchema,
  review: generationRoomReviewSchema,
  scale: generationConfirmedScaleSchema,
  requirementIds: z.array(z.uuid()).min(1),
  roomRouteId: z.uuid(),
  requirements: z.array(generationRequirementEvidenceSchema).min(1),
  equipment: z.array(resolvedGenerationEquipmentSchema).min(1),
})
export const generationEquipmentBindingSchema = z.strictObject({
  requirementId: z.uuid(),
  deviceId: z.uuid(),
  package: packagePinSchema,
  modelId: generationText(160),
  modelRevision: z.int().positive(),
  configuration: configurationPinSchema,
  resolverDigest: sha256Schema,
  sourceReferences: z.array(generationText(300)),
})
export type GenerationEquipmentBinding = z.infer<typeof generationEquipmentBindingSchema>
export type PlacementGenerationEvidence = z.infer<typeof placementGenerationEvidenceSchema>

const placementProposalShape = {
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
  ceiling: z.literal('flat-smooth-unobstructed').optional(),
  existingSmokeDetectors: z.array(canonicalPointSchema).max(0),
  operation: placementOperationSchema,
  operationVersion: z.literal(1),
  algorithmVersion: z.literal(1),
  family: placementFamilySchema.optional(),
  catalogModel: placementCatalogModelPinSchema.optional(),
  sleepingArea: z.boolean().optional(),
  exitDoors: z.array(placementExitDoorSchema).max(500).optional(),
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
}
const placementProposalV1Object = z.strictObject(placementProposalShape)
const placementProposalV2Object = z.strictObject({
  ...placementProposalShape,
  algorithmVersion: z.literal(2),
  configuration: configurationPinSchema,
  resolvedConfiguration: resolvedPlacementConfigurationSchema,
})
const placementProposalV3Object = z.strictObject({
  ...placementProposalV2Object.shape,
  algorithmVersion: z.literal(3),
  generation: placementGenerationEvidenceSchema,
})
const proposalRefinement = (proposal: AnyPlacementProposal, context: z.RefinementCtx) => {
  placementOperationRefinement(proposal, context, false)
  if (proposal.algorithmVersion === 3) {
    if (!proposal.catalogModel) context.addIssue({ code: 'custom', message: 'Generation placement requires an exact model pin' })
    if (proposal.generation.roomRouteId !== proposal.roomId ||
        canonicalize(proposal.generation.requirementIds) !== canonicalize(proposal.generation.requirements.map((row) => row.requirementId))) {
      context.addIssue({ code: 'custom', message: 'Generation requirement and Room identities must match exactly' })
    }
  }
}
export const placementProposalSchema = placementProposalV1Object.superRefine(proposalRefinement)
export const placementProposalV2Schema = placementProposalV2Object.superRefine(proposalRefinement)
export const placementProposalV3Schema = placementProposalV3Object.superRefine(proposalRefinement)
export const anyPlacementProposalSchema = z.discriminatedUnion('algorithmVersion', [
  placementProposalV1Object, placementProposalV2Object, placementProposalV3Object,
]).superRefine(proposalRefinement)
export type CanonicalPlacementGeometry = z.infer<typeof canonicalPlacementGeometrySchema>
export type CanonicalPlacementScale = z.infer<typeof canonicalPlacementScaleSchema>
export type PlacementOutputs = z.infer<typeof placementOutputsSchema>
export type PlacementModification = z.infer<typeof placementModificationSchema>
export type PlacementProposal = z.infer<typeof placementProposalSchema>
export type PlacementProposalV2 = z.infer<typeof placementProposalV2Schema>
export type PlacementProposalV3 = z.infer<typeof placementProposalV3Schema>
export type AnyPlacementProposal = PlacementProposal | PlacementProposalV2 | PlacementProposalV3

const generationDeviceAmount = z.number().nonnegative().max(1e8).optional()
export const generationDeviceSnapshotSchema = z.strictObject({
  load: z.strictObject({
    standby: generationDeviceAmount, alarm: generationDeviceAmount, aux: generationDeviceAmount,
    other: generationDeviceAmount, source: z.string().max(240).optional(),
    nacMa: generationDeviceAmount, slcMa: generationDeviceAmount,
    addresses: z.int().min(0).max(1e8).optional(), address: z.int().positive().max(1e8).optional(),
    nac: z.uuid().optional(), slc: z.uuid().optional(), pLink: z.uuid().optional(),
  }).optional(),
  id: z.uuid(), label: generationText(100), locked: z.boolean(),
  at: z.strictObject({ x: z.number().min(0).max(10000), y: z.number().min(0).max(10000) }),
  kind: placementFamilySchema,
  angle: z.number().int().min(0).max(359),
  affected: z.string().max(400).optional(),
})
export const generatedPlacementEvidenceSchema = z.strictObject({
  proposal: placementProposalV3Schema,
  deviceIds: z.array(z.uuid()).min(1).max(500),
  decisionId: z.uuid(),
  bindings: z.array(generationEquipmentBindingSchema).min(1).max(500),
})
export const generationAddressAssignmentSchema = z.strictObject({
  deviceId: z.uuid(),
  address: z.int().positive().nullable(),
  basis: z.enum(['documented-addressable', 'documented-non-addressable', 'unresolved']),
  capacityEvidence: z.array(generationText(300)),
})
export const generationIdentityEvidenceSchema = z.strictObject({
  generationSeedDigest: sha256Schema,
  seed: generationSeedSchema,
  floorId: z.uuid(),
  placements: z.array(generatedPlacementEvidenceSchema).min(1).max(500),
  template: companyTemplateSchema,
  panel: resolvedGenerationPanelSchema,
  projectDevices: z.array(generationDeviceSnapshotSchema).max(200000),
})
export const generationIdentityAllocationSchema = z.strictObject({
  evidence: generationIdentityEvidenceSchema,
  labels: z.record(z.uuid(), generationText(240)),
  addresses: z.array(generationAddressAssignmentSchema).max(250000),
  findings: z.array(placementFindingSchema).max(250000),
  digest: sha256Schema,
})
export type GenerationIdentityEvidence = z.infer<typeof generationIdentityEvidenceSchema>
export type VerifiedGenerationIdentityAllocation = z.infer<typeof generationIdentityAllocationSchema>

const placementRequiredText = (maximum: number) => z.string().trim().min(1).max(maximum)
export const placementDeviceLinkSchema = z.strictObject({
  deviceId: z.uuid(),
  proposalPointId: placementRequiredText(160),
  acceptedPlan: canonicalPointSchema,
})
const placementDecisionShape = {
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
  ceiling: z.literal('flat-smooth-unobstructed').optional(),
  existingSmokeDetectors: z.array(canonicalPointSchema).max(0),
  operation: placementOperationSchema,
  operationVersion: z.literal(1),
  algorithmVersion: z.literal(1),
  family: placementFamilySchema.optional(),
  catalogModel: placementCatalogModelPinSchema.optional(),
  sleepingArea: z.boolean().optional(),
  exitDoors: z.array(placementExitDoorSchema).max(500).optional(),
  inputDigest: sha256Schema,
  constraints: resolvedPlacementConstraintsSchema,
  assumptions: z.array(placementRequiredText(1000)),
  generatedOutputs: placementOutputsSchema,
  acceptedOutputs: placementOutputsSchema,
  modifications: z.array(placementModificationSchema),
  findings: z.array(placementFindingSchema),
  reviewReferences: z.array(placementRequiredText(300)),
  devices: z.array(placementDeviceLinkSchema).min(1).max(500),
  generatedAt: z.iso.datetime(),
  generatedBy: placementRequiredText(240),
  acceptedAt: z.iso.datetime(),
  acceptedBy: placementRequiredText(240),
}
export const equipmentSelectionBindingSchema = z.strictObject({
  selectionId: placementRequiredText(160),
  digest: sha256Schema,
  target: z.strictObject({
    kind: z.enum(['worksheet', 'device', 'route']),
    id: placementRequiredText(160),
  }),
})
const placementDecisionV1Object = z.strictObject(placementDecisionShape)
const placementDecisionV2Object = z.strictObject({
  ...placementDecisionShape,
  algorithmVersion: z.literal(2),
  configuration: configurationPinSchema,
  resolvedConfiguration: resolvedPlacementConfigurationSchema,
  placementInputs: placementProposalV2Schema,
  placementOutputs: z.strictObject({
    acceptedOutputs: placementOutputsSchema,
    modifications: z.array(placementModificationSchema),
    devices: z.array(placementDeviceLinkSchema).min(1).max(500),
  }),
  equipmentSelections: z.array(equipmentSelectionBindingSchema).min(1).max(500),
})
const placementDecisionV3Object = z.strictObject({
  ...placementDecisionShape,
  algorithmVersion: z.literal(3),
  configuration: configurationPinSchema,
  resolvedConfiguration: resolvedPlacementConfigurationSchema,
  placementInputs: placementProposalV3Schema,
  placementOutputs: z.strictObject({
    acceptedOutputs: placementOutputsSchema,
    modifications: z.array(placementModificationSchema),
    devices: z.array(placementDeviceLinkSchema).min(1).max(500),
  }),
  generation: placementGenerationEvidenceSchema,
  generationEquipment: z.array(generationEquipmentBindingSchema).min(1).max(500),
  generationIdentity: generationIdentityAllocationSchema,
  generationDevices: z.array(generationDeviceSnapshotSchema).min(1).max(500),
})
function sameMirroredField(left: unknown, right: unknown): boolean {
  if (left === undefined || right === undefined) return left === right
  return canonicalize(left) === canonicalize(right)
}

function sealedDecisionMirrorsMatch(decision: PlacementDecisionV2 | PlacementDecisionV3): boolean {
  const proposal = decision.placementInputs
  const mirroredFields = [
    'proposalId', 'floorId', 'roomId', 'geometry', 'scale', 'package', 'reviewEvidence', 'codeProfile',
    'ceiling', 'existingSmokeDetectors', 'operation', 'operationVersion', 'algorithmVersion', 'family',
    'catalogModel', 'sleepingArea', 'exitDoors', 'inputDigest', 'constraints', 'assumptions', 'generatedOutputs',
    'modifications', 'findings', 'reviewReferences', 'generatedAt', 'generatedBy', 'configuration',
    'resolvedConfiguration',
    ...(decision.algorithmVersion === 3 ? ['generation' as const] : []),
  ]
  return decision.acceptedRevision === proposal.baseRevision + 1 &&
    mirroredFields.every((field) => sameMirroredField(
      (decision as unknown as Record<string, unknown>)[field],
      (proposal as unknown as Record<string, unknown>)[field],
    )) &&
    sameMirroredField(decision.acceptedOutputs, proposal.outputs) &&
    sameMirroredField(decision.placementOutputs.acceptedOutputs, decision.acceptedOutputs) &&
    sameMirroredField(decision.placementOutputs.modifications, decision.modifications) &&
    sameMirroredField(decision.placementOutputs.devices, decision.devices)
}

const decisionRefinement = (decision: AnyPlacementDecision, context: z.RefinementCtx) => {
  const deviceIds = decision.devices.map((device) => device.deviceId)
  const pointIds = decision.devices.map((device) => device.proposalPointId)
  if (new Set(deviceIds).size !== deviceIds.length || new Set(pointIds).size !== pointIds.length) {
    context.addIssue({ code: 'custom', message: 'Placement device and proposal-point links must be unique' })
  }
  // Legacy smoke decisions sealed before the family generalization carry no family;
  // the non-grid operations always require their family and strobe decisions their model pin.
  placementOperationRefinement(decision, context, true)
  if (decision.algorithmVersion !== 1 && !sealedDecisionMirrorsMatch(decision)) {
    context.addIssue({ code: 'custom', message: 'Sealed placement inputs, outputs and top-level seals must match exactly' })
  }
  if (decision.algorithmVersion === 3) {
    const keys = decision.generationEquipment.map((binding) => `${binding.requirementId}\0${binding.deviceId}`)
    if (new Set(keys).size !== keys.length || decision.generationEquipment.length !== decision.devices.length ||
        decision.generationEquipment.some((binding, index) => binding.deviceId !== decision.devices[index].deviceId)) {
      context.addIssue({ code: 'custom', message: 'Generation equipment bindings must exactly match ordered devices' })
    }
    if (decision.generationDevices.length !== decision.devices.length ||
        decision.generationDevices.some((device, index) => device.id !== decision.devices[index].deviceId)) {
      context.addIssue({ code: 'custom', message: 'Generation device snapshots must exactly match ordered device links' })
    }
  }
}
export const placementDecisionSchema = placementDecisionV1Object.superRefine(decisionRefinement)
export const placementDecisionV2Schema = placementDecisionV2Object.superRefine(decisionRefinement)
export const placementDecisionV3Schema = placementDecisionV3Object.superRefine(decisionRefinement)
export const anyPlacementDecisionSchema = z.discriminatedUnion('algorithmVersion', [
  placementDecisionV1Object, placementDecisionV2Object, placementDecisionV3Object,
]).superRefine(decisionRefinement)
export const placementDecisionSnapshotSchema = z.strictObject({
  content: placementDecisionSchema,
  digest: sha256Schema,
})
export const placementDecisionV2SnapshotSchema = z.strictObject({
  content: placementDecisionV2Schema,
  digest: sha256Schema,
})
export const placementDecisionV3SnapshotSchema = z.strictObject({
  content: placementDecisionV3Schema,
  digest: sha256Schema,
})
export const anyPlacementDecisionSnapshotSchema = z.strictObject({
  content: anyPlacementDecisionSchema,
  digest: sha256Schema,
})
export type PlacementDecision = z.infer<typeof placementDecisionSchema>
export type PlacementDecisionV2 = z.infer<typeof placementDecisionV2Schema>
export type PlacementDecisionV3 = z.infer<typeof placementDecisionV3Schema>
export type AnyPlacementDecision = PlacementDecision | PlacementDecisionV2 | PlacementDecisionV3
export type EquipmentSelectionBinding = z.infer<typeof equipmentSelectionBindingSchema>
export type PlacementDecisionSnapshot = z.infer<typeof placementDecisionSnapshotSchema>
export type AnyPlacementDecisionSnapshot = z.infer<typeof anyPlacementDecisionSnapshotSchema>

export type PlacementGenerationInput = {
  baseRevision: number
  floor: Floor
  room: Route
  evidence: PlacementPackageEvidence
  codeProfile: CodeProfile | null
  ceiling: 'flat-smooth-unobstructed' | 'unknown' | 'unsupported'
  family?: PlacementFamily
  catalogModel?: PlacementCatalogModelPin & { model?: EquipmentModel }
  sleepingArea?: boolean
  proposalId: string
  generatedAt: string
  generatedBy: string
  algorithmVersion?: 1
}

export type PlacementGenerationInputV2 = Omit<PlacementGenerationInput, 'algorithmVersion'> & {
  algorithmVersion: 2
  configuration: ConfigurationPin
  resolvedConfiguration: ResolvedPlacementConfiguration
}

export type PlacementGenerationInputV3 = Omit<PlacementGenerationInputV2, 'algorithmVersion'> & {
  algorithmVersion: 3
  generation: PlacementGenerationEvidence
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
  ceiling?: 'flat-smooth-unobstructed'
  operation: PlacementOperation
  operationVersion: 1
  algorithmVersion: 1
  assumptions: string[]
  catalogModel?: PlacementCatalogModelPin
  sleepingArea?: boolean
  exitDoors?: PlacementExitDoor[]
}

export type PlacementCanonicalInputV2 = Omit<PlacementCanonicalInput, 'algorithmVersion'> & {
  algorithmVersion: 2
  configuration: ConfigurationPin
  resolvedConfiguration: ResolvedPlacementConfiguration
}
export type PlacementCanonicalInputV3 = Omit<PlacementCanonicalInputV2, 'algorithmVersion'> & {
  algorithmVersion: 3
  generation: PlacementGenerationEvidence
}

export function placementCanonicalInput(
  input: AnyPlacementProposal | AnyPlacementDecision,
): PlacementCanonicalInput | PlacementCanonicalInputV2 | PlacementCanonicalInputV3 {
  if (input.algorithmVersion === 1) {
    const grid = (GRID_PLACEMENT_OPERATIONS as readonly PlacementOperation[]).includes(input.operation)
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
      ...(grid || input.ceiling ? { ceiling: input.ceiling ?? 'flat-smooth-unobstructed' } : {}),
      operation: input.operation,
      operationVersion: input.operationVersion,
      algorithmVersion: input.algorithmVersion,
      assumptions: input.assumptions,
      ...(input.catalogModel ? { catalogModel: input.catalogModel } : {}),
      ...(input.sleepingArea !== undefined ? { sleepingArea: input.sleepingArea } : {}),
      ...(input.exitDoors ? { exitDoors: input.exitDoors } : {}),
    }
  }
  const proposal = 'placementInputs' in input ? input.placementInputs : input
  const grid = (GRID_PLACEMENT_OPERATIONS as readonly PlacementOperation[]).includes(proposal.operation)
  return {
    floorId: proposal.floorId,
    roomId: proposal.roomId,
    geometry: proposal.geometry,
    scale: proposal.scale,
    package: proposal.package,
    reviewEvidence: proposal.reviewEvidence,
    codeProfile: proposal.codeProfile,
    constraints: proposal.constraints,
    existingSmokeDetectors: proposal.existingSmokeDetectors,
    ...(grid || proposal.ceiling ? { ceiling: proposal.ceiling ?? 'flat-smooth-unobstructed' } : {}),
    operation: proposal.operation,
    operationVersion: proposal.operationVersion,
    algorithmVersion: proposal.algorithmVersion,
    assumptions: proposal.assumptions,
    ...(proposal.catalogModel ? { catalogModel: proposal.catalogModel } : {}),
    ...(proposal.sleepingArea !== undefined ? { sleepingArea: proposal.sleepingArea } : {}),
    ...(proposal.exitDoors ? { exitDoors: proposal.exitDoors } : {}),
    configuration: proposal.configuration,
    resolvedConfiguration: proposal.resolvedConfiguration,
    ...(proposal.algorithmVersion === 3 ? { generation: proposal.generation } : {}),
  } as PlacementCanonicalInputV2 | PlacementCanonicalInputV3
}

export async function placementInputDigest(
  input: PlacementCanonicalInput | PlacementCanonicalInputV2 | PlacementCanonicalInputV3,
): Promise<string> {
  return contentDigest(input as unknown as Record<string, unknown>)
}

export async function placementDecisionInputDigest(
  input: AnyPlacementProposal | AnyPlacementDecision,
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

const heatGridAssumptions = [
  'Only the confirmed rectangular Room boundary is used.',
  'The ceiling is confirmed flat, smooth, and unobstructed.',
  'No heat detector was inside or on the Room boundary at generation.',
  'Heat detectors only; routing, circuit assignment, and other devices are excluded.',
]

const wallStrobeAssumptions = [
  'Only the confirmed rectangular Room boundary is used.',
  'Device count derives only from the model documented visible coverage rating; no audibility is claimed.',
  'Devices are centered along the two longer walls, offset the lesser of 5% of the wall length or 0.5 ft inside the Room (Studio policy).',
  'Strobe devices only; routing, circuit assignment, and other devices are excluded.',
]

const ceilingStrobeAssumptions = [
  'Only the confirmed rectangular Room boundary is used.',
  'Device count derives only from the model documented visible coverage rating; no audibility is claimed.',
  'Devices are centered on the most-square coverage grid for the Room (Studio policy).',
  'Strobe devices only; routing, circuit assignment, and other devices are excluded.',
]

const pullStationAssumptions = [
  'Only the confirmed rectangular Room boundary is used.',
  'One pull station is placed at each Door route crossing the Room boundary, inset the rule adjacency radius inside the Room.',
  'Pull stations only; routing, circuit assignment, and other devices are excluded.',
]

const checkedFactVerification = ['source-checked', 'engineering-reviewed']

export function coverageFact(model: Pick<EquipmentModel, 'facts'>): { value: string; unit: 'sq ft' } | null {
  const fact = model.facts.find((candidate) =>
    candidate.fieldPath === 'coverage.visibleAreaSqFt' && candidate.unit === 'sq ft' &&
    candidate.value !== null && checkedFactVerification.includes(candidate.verification))
  return fact?.value != null ? { value: fact.value, unit: 'sq ft' } : null
}

export function mountingFact(model: EquipmentModel): 'wall' | 'ceiling' | null {
  const declared = new Set<string>()
  for (const fact of model.facts) {
    if (!checkedFactVerification.includes(fact.verification)) continue
    const mounting = fact.conditions?.mounting
    if (mounting === 'wall' || mounting === 'ceiling') declared.add(mounting)
  }
  return declared.size === 1 ? ([...declared][0] as 'wall' | 'ceiling') : null
}

export function toneFact(model: EquipmentModel): string | null {
  const tones: string[] = []
  for (const fact of model.facts) {
    if (!checkedFactVerification.includes(fact.verification)) continue
    const tone = fact.conditions?.tone
    if (tone && !tones.includes(tone)) tones.push(tone)
  }
  if (tones.includes('low-frequency-520hz')) return 'low-frequency-520hz'
  return tones[0] ?? null
}

export type CoverageGeometry =
  | { kind: 'rect'; center: Point; widthFt: string; heightFt: string }
  | { kind: 'unknown' }

// Overlay geometry is presentation only: grid families use the accepted pitch
// box; strobes use the documented visible-coverage rating as a centered square
// of side sqrt(rating). Missing or unresolvable evidence is never guessed.
export function coverageGeometry(
  device: Device,
  decision: AnyPlacementDecision,
  model: Pick<EquipmentModel, 'facts'> | null,
): CoverageGeometry {
  const family = decision.family ?? 'S'
  if (family === 'S' || family === 'H') {
    return {
      kind: 'rect',
      center: { ...device.at },
      widthFt: decision.generatedOutputs.pitchU,
      heightFt: decision.generatedOutputs.pitchV,
    }
  }
  if (family === 'V' || family === 'HS') {
    const rating = decision.algorithmVersion === 2
      ? resolveV2Coverage({
          configuration: decision.resolvedConfiguration.content.configuration,
          facts: decision.resolvedConfiguration.content.facts,
          geometry: decision.geometry,
        })
      : model ? coverageFact(model) : null
    if (!rating) return { kind: 'unknown' }
    const side = 'sideFt' in rating
      ? new ExactDecimal(String(rating.sideFt))
      : new ExactDecimal((rating as { value: string }).value).sqrt()
    if (!side.isFinite() || side.lte(0)) return { kind: 'unknown' }
    return {
      kind: 'rect',
      center: { ...device.at },
      widthFt: side.toFixed(),
      heightFt: side.toFixed(),
    }
  }
  return { kind: 'unknown' }
}

type PreparedRoom = {
  frame: RectangleFrame
  scale: NonNullable<ReturnType<typeof activeScale>>
  polygonDigest: string
}

async function prepareRoomGeometry(
  input: PlacementGenerationInput | PlacementGenerationInputV2 | PlacementGenerationInputV3,
): Promise<PreparedRoom | PlacementFailure> {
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
  return { frame, scale, polygonDigest }
}

async function resolveDefinitions(
  input: PlacementGenerationInput | PlacementGenerationInputV2 | PlacementGenerationInputV3,
  definitions?: PlacementDefinition[],
): Promise<PlacementDefinition[] | PlacementFailure> {
  if (definitions) return definitions
  if (!input.codeProfile) {
    return failure('placement-code-profile-unresolved', 'A resolved project code profile is required.')
  }
  try {
    return await validatePlacementPackage(input.evidence, input.codeProfile)
  } catch (error) {
    if (error instanceof PlacementEvidenceError) {
      return {
        kind: 'failure',
        findings: [{ code: 'placement-evidence-invalid', message: error.message, details: { reason: error.code } }],
      }
    }
    return failure('placement-evidence-invalid', 'Placement evidence could not be validated.')
  }
}

function finishPlanPoint(
  planDecimal: DecimalPoint,
  prepared: PreparedRoom,
): { local: { u: string; v: string }; plan: CanonicalPoint } | PlacementFailure {
  const lengthU = scaleLength(prepared.frame.lengthU, prepared.scale)
  const lengthV = scaleLength(prepared.frame.lengthV, prepared.scale)
  const planNumber = { x: Number(planDecimal.x.toFixed(9)), y: Number(planDecimal.y.toFixed(9)) }
  if (!Number.isFinite(planNumber.x) || !Number.isFinite(planNumber.y) ||
      Math.abs(planNumber.x) > Number.MAX_SAFE_INTEGER || Math.abs(planNumber.y) > Number.MAX_SAFE_INTEGER) {
    return failure('placement-coordinate-conversion', 'A generated plan coordinate is not finite or safe.')
  }
  const plan = canonicalPoint(planNumber)
  const actualLocal = localFromPlan(
    plan, prepared.frame.origin, prepared.frame.axisU, prepared.frame.axisV, scaleFactor(prepared.scale),
  )
  if (!actualLocal.u.isFinite() || !actualLocal.v.isFinite() || actualLocal.u.lt(0) || actualLocal.v.lt(0) ||
      actualLocal.u.gt(lengthU) || actualLocal.v.gt(lengthV)) {
    return failure('placement-postcondition', 'A converted generated point is outside the Room.', {
      u: actualLocal.u.toFixed(), v: actualLocal.v.toFixed(),
      lengthU: lengthU.toFixed(), lengthV: lengthV.toFixed(),
      planX: plan.x, planY: plan.y,
    })
  }
  return { local: { u: actualLocal.u.toFixed(), v: actualLocal.v.toFixed() }, plan }
}

function localPlanPoint(
  u: Decimal,
  v: Decimal,
  prepared: PreparedRoom,
): { local: { u: string; v: string }; plan: CanonicalPoint } | PlacementFailure {
  const feetPerPixel = scaleFactor(prepared.scale)
  const pixelU = u.div(feetPerPixel)
  const pixelV = v.div(feetPerPixel)
  return finishPlanPoint({
    x: decimal(prepared.frame.origin.x).plus(pixelU.times(prepared.frame.axisU.x)).plus(pixelV.times(prepared.frame.axisV.x)),
    y: decimal(prepared.frame.origin.y).plus(pixelU.times(prepared.frame.axisU.y)).plus(pixelV.times(prepared.frame.axisV.y)),
  }, prepared)
}

async function finalizeProposal(
  input: PlacementGenerationInput,
  prepared: PreparedRoom,
  spec: {
    operation: PlacementOperation
    family: PlacementFamily
    constraints: PlacementDefinition['constraints']
    assumptions: string[]
    outputs: PlacementOutputs
    ceiling?: 'flat-smooth-unobstructed'
    catalogModel?: PlacementCatalogModelPin
    sleepingArea?: boolean
    exitDoors?: PlacementExitDoor[]
  },
): Promise<PlacementProposal> {
  const lengthU = scaleLength(prepared.frame.lengthU, prepared.scale)
  const lengthV = scaleLength(prepared.frame.lengthV, prepared.scale)
  const geometry: CanonicalPlacementGeometry = {
    polygon: input.room.points.map(canonicalPoint), polygonDigest: prepared.polygonDigest,
    origin: prepared.frame.origin, axisU: prepared.frame.axisU, axisV: prepared.frame.axisV,
    lengthU: lengthU.toFixed(), lengthV: lengthV.toFixed(),
  }
  const canonicalScale: CanonicalPlacementScale = {
    a: canonicalPoint(prepared.scale.a), b: canonicalPoint(prepared.scale.b),
    feet: decimal(String(prepared.scale.feet)).toFixed(),
    confirmed: true, reference: prepared.scale.reference ?? null,
  }
  const reviewEvidence = {
    comparisons: input.evidence.comparisons,
    reviews: input.evidence.reviews,
  }
  const codeProfile = input.codeProfile!
  const canonicalInput: PlacementCanonicalInput = {
    floorId: input.floor.id, roomId: input.room.id, geometry, scale: canonicalScale,
    package: input.evidence.package, reviewEvidence, codeProfile,
    constraints: spec.constraints, existingSmokeDetectors: [],
    ...(spec.ceiling ? { ceiling: spec.ceiling } : {}),
    operation: spec.operation, operationVersion: 1, algorithmVersion: 1,
    assumptions: [...spec.assumptions],
    ...(spec.catalogModel ? { catalogModel: spec.catalogModel } : {}),
    ...(spec.sleepingArea !== undefined ? { sleepingArea: spec.sleepingArea } : {}),
    ...(spec.exitDoors ? { exitDoors: spec.exitDoors } : {}),
  }
  return {
    kind: 'proposal', proposalId: input.proposalId, baseRevision: input.baseRevision,
    floorId: input.floor.id, roomId: input.room.id, geometry, scale: canonicalScale,
    package: input.evidence.package, reviewEvidence, codeProfile,
    ...(spec.ceiling ? { ceiling: spec.ceiling } : {}),
    existingSmokeDetectors: [], operation: spec.operation,
    operationVersion: 1, algorithmVersion: 1,
    family: spec.family,
    ...(spec.catalogModel ? { catalogModel: spec.catalogModel } : {}),
    ...(spec.sleepingArea !== undefined ? { sleepingArea: spec.sleepingArea } : {}),
    ...(spec.exitDoors ? { exitDoors: spec.exitDoors } : {}),
    constraints: spec.constraints,
    assumptions: [...spec.assumptions], generatedOutputs: spec.outputs, outputs: spec.outputs,
    modifications: [], findings: [],
    reviewReferences: [...input.evidence.comparisons, ...input.evidence.reviews].map((row) => row.id),
    acceptable: true, inputDigest: await placementInputDigest(canonicalInput),
    generatedAt: input.generatedAt, generatedBy: input.generatedBy,
  }
}

async function finalizeProposalV2(
  input: PlacementGenerationInputV2,
  prepared: PreparedRoom,
  spec: {
    operation: PlacementOperation
    family: PlacementFamily
    constraints: PlacementDefinition['constraints']
    assumptions: string[]
    outputs: PlacementOutputs
    catalogModel: PlacementCatalogModelPin
    sleepingArea?: boolean
  },
): Promise<PlacementProposalV2> {
  const lengthU = scaleLength(prepared.frame.lengthU, prepared.scale)
  const lengthV = scaleLength(prepared.frame.lengthV, prepared.scale)
  const geometry: CanonicalPlacementGeometry = {
    polygon: input.room.points.map(canonicalPoint), polygonDigest: prepared.polygonDigest,
    origin: prepared.frame.origin, axisU: prepared.frame.axisU, axisV: prepared.frame.axisV,
    lengthU: lengthU.toFixed(), lengthV: lengthV.toFixed(),
  }
  const canonicalScale: CanonicalPlacementScale = {
    a: canonicalPoint(prepared.scale.a), b: canonicalPoint(prepared.scale.b),
    feet: decimal(String(prepared.scale.feet)).toFixed(),
    confirmed: true, reference: prepared.scale.reference ?? null,
  }
  const reviewEvidence = {
    comparisons: input.evidence.comparisons,
    reviews: input.evidence.reviews,
  }
  const codeProfile = input.codeProfile!
  const configuration = input.configuration!
  const resolvedConfiguration = input.resolvedConfiguration!
  const canonicalInput: PlacementCanonicalInputV2 = {
    floorId: input.floor.id, roomId: input.room.id, geometry, scale: canonicalScale,
    package: input.evidence.package, reviewEvidence, codeProfile,
    constraints: spec.constraints, existingSmokeDetectors: [],
    operation: spec.operation, operationVersion: 1, algorithmVersion: 2,
    assumptions: [...spec.assumptions], catalogModel: spec.catalogModel,
    ...(spec.sleepingArea !== undefined ? { sleepingArea: spec.sleepingArea } : {}),
    configuration, resolvedConfiguration,
  }
  return {
    kind: 'proposal', proposalId: input.proposalId, baseRevision: input.baseRevision,
    floorId: input.floor.id, roomId: input.room.id, geometry, scale: canonicalScale,
    package: input.evidence.package, reviewEvidence, codeProfile,
    existingSmokeDetectors: [], operation: spec.operation,
    operationVersion: 1, algorithmVersion: 2, family: spec.family,
    catalogModel: spec.catalogModel,
    ...(spec.sleepingArea !== undefined ? { sleepingArea: spec.sleepingArea } : {}),
    constraints: spec.constraints,
    assumptions: [...spec.assumptions], generatedOutputs: spec.outputs, outputs: spec.outputs,
    modifications: [], findings: [],
    reviewReferences: [...input.evidence.comparisons, ...input.evidence.reviews].map((row) => row.id),
    acceptable: true, inputDigest: await placementInputDigest(canonicalInput),
    generatedAt: input.generatedAt, generatedBy: input.generatedBy,
    configuration, resolvedConfiguration,
  }
}

export function generationSleepingArea(evidence: PlacementGenerationEvidence): boolean {
  const requirement = evidence.requirements.length === 1 ? evidence.requirements[0] : null
  return evidence.review.state === 'confirmed' && evidence.review.type === 'bedroom' &&
    evidence.review.detectionId === evidence.detection.detectionId &&
    evidence.review.detectionDigest === evidence.detection.digest &&
    requirement?.detectionId === evidence.detection.detectionId && requirement.roomType === 'bedroom' &&
    requirement.definition.requirement.scope === 'room' && requirement.definition.requirement.family === 'HS'
}

export function generationRequirementSemanticsValid(proposal: PlacementProposalV3): boolean {
  const { generation } = proposal
  const requirement = generation.requirements[0]
  const expected = requirement.definition.requirement
  const group = generation.equipment[0]
  const roomScope = expected.scope === 'room'
  const sleepingFlagMatches = expected.family === 'HS'
    ? proposal.sleepingArea === generationSleepingArea(generation)
    : proposal.sleepingArea !== true
  if (requirement.outcome !== 'Pass' || !requirement.placementEligible || requirement.applicabilityBasis !== true ||
      requirement.finding.ruleId !== requirement.definition.id || requirement.finding.outcome !== requirement.outcome ||
      requirement.finding.applicabilityBasis !== requirement.applicabilityBasis ||
      (roomScope
        ? requirement.detectionId !== generation.detection.detectionId || requirement.roomType !== generation.review.type
        : requirement.detectionId !== null || requirement.roomType !== null) ||
      evaluateApplicability(requirement.definition.applicability, {
        ...(roomScope ? { room: { detectionId: generation.review.detectionId, type: generation.review.type } } : {}),
        codeProfile: proposal.codeProfile,
      }) !== true || proposal.family !== expected.family || !sleepingFlagMatches) {
    return false
  }
  const operation = expected.family === 'S' ? 'rectangular-smoke-grid'
    : expected.family === 'H' ? 'rectangular-heat-grid'
      : expected.family === 'F' ? 'exit-adjacent-pull-station'
        : expected.family === 'M' || expected.family === 'P' ? 'documented-device-anchor'
          : expected.mounting === 'wall' ? 'wall-strobe-coverage' : 'ceiling-strobe-coverage'
  if (proposal.operation !== operation || group.configuration.completeness !== 'complete' ||
      group.findings.some((finding) => finding.blocking)) return false
  const conditions = configurationConditions(group.configuration)
  if (!conditions || conditions.mounting !== expected.mounting ||
      !Object.entries(expected.configurationConstraints).every(([key, value]) => conditions[key] === value)) return false
  if (generationSleepingArea(generation) &&
      !['low-frequency-520hz', 'synthetic-low-frequency-520hz'].includes(expected.configurationConstraints.tone ?? '')) {
    return false
  }
  const deviceClass = group.model.deviceClass
  const familyMatches = expected.family === 'S' || expected.family === 'H' || expected.family === 'F'
    ? deviceClass === 'initiating-device'
    : expected.family === 'V' || expected.family === 'HS' ? deviceClass === 'notification-appliance'
      : expected.family === 'M' ? deviceClass === 'module'
        : deviceClass === 'panel' || deviceClass === 'power-supply'
  return familyMatches && group.model.facts.some((fact) => fact.fieldPath === 'placement.requirement' &&
    fact.unit === expected.semantic && fact.conditions?.family === expected.family &&
    fact.conditions?.mounting === expected.mounting &&
    ['source-checked', 'engineering-reviewed'].includes(fact.verification) &&
    fact.source !== null && fact.locator !== null && fact.unresolvedQuestions.length === 0 &&
    Object.entries(conditions).every(([key, value]) => fact.conditions?.[key] === value))
}

async function finalizeProposalV3(
  input: PlacementGenerationInputV3,
  base: PlacementProposal | PlacementProposalV2,
): Promise<PlacementProposalV3> {
  const canonicalInput: PlacementCanonicalInputV3 = {
    ...placementCanonicalInput(base),
    algorithmVersion: 3,
    catalogModel: input.catalogModel!,
    configuration: input.configuration,
    resolvedConfiguration: input.resolvedConfiguration,
    generation: input.generation,
  }
  return placementProposalV3Schema.parse({
    ...base,
    algorithmVersion: 3,
    catalogModel: input.catalogModel,
    configuration: input.configuration,
    resolvedConfiguration: input.resolvedConfiguration,
    generation: input.generation,
    inputDigest: await placementInputDigest(canonicalInput),
  })
}

async function gridStrategy(
  input: PlacementGenerationInput,
  operation: 'rectangular-smoke-grid' | 'rectangular-heat-grid',
  family: 'S' | 'H',
  definitions?: PlacementDefinition[],
): Promise<PlacementProposal | PlacementFailure> {
  if (input.room.kind !== 'Room') {
    return failure('placement-room-required', family === 'S'
      ? 'Select a Room route for smoke-detector placement.'
      : 'Select a Room route for heat-detector placement.')
  }
  if (input.ceiling !== 'flat-smooth-unobstructed') {
    return failure('placement-ceiling-unsupported', 'Confirm a flat, smooth, unobstructed ceiling before generation.')
  }
  const prepared = await prepareRoomGeometry(input)
  if ('findings' in prepared) return prepared
  const resolved = await resolveDefinitions(input, definitions)
  if (!Array.isArray(resolved)) return resolved
  if (resolved[0].operation !== operation) {
    return failure('placement-operation-unsupported', `The validated placement operation ${resolved[0].operation} does not match ${operation}.`)
  }
  const { frame, scale } = prepared
  for (const device of input.floor.devices) {
    if (device.kind !== family) continue
    const feetPerPixel = scaleFactor(scale)
    const local = localFromPlan(device.at, frame.origin, frame.axisU, frame.axisV, feetPerPixel)
    const tolerance = decimal('1e-7').times(feetPerPixel)
    const lengthU = scaleLength(frame.lengthU, scale)
    const lengthV = scaleLength(frame.lengthV, scale)
    if (local.u.gte(tolerance.neg()) && local.u.lte(lengthU.plus(tolerance)) &&
        local.v.gte(tolerance.neg()) && local.v.lte(lengthV.plus(tolerance))) {
      return failure('placement-existing-smoke', family === 'S'
        ? 'An existing smoke detector is inside or on the Room boundary.'
        : 'An existing heat detector is inside or on the Room boundary.')
    }
  }

  try {
    const lengthU = scaleLength(frame.lengthU, scale)
    const lengthV = scaleLength(frame.lengthV, scale)
    if (!lengthU.isFinite() || !lengthV.isFinite() || !lengthU.gt(0) || !lengthV.gt(0)) {
      return failure('placement-arithmetic-invalid', 'Scaled Room dimensions must be finite and positive.')
    }
    const constraints = requireGridConstraints(resolved[0])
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
    for (const v of centersV) {
      for (const u of centersU) {
        const converted = localPlanPoint(u, v, prepared)
        if ('findings' in converted) return converted
        points.push({
          proposalPointId: `point-${points.length + 1}`,
          local: converted.local,
          plan: converted.plan,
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
    return finalizeProposal(input, prepared, {
      operation, family, constraints,
      assumptions: family === 'S' ? scopeAssumptions : heatGridAssumptions,
      outputs, ceiling: 'flat-smooth-unobstructed',
    })
  } catch {
    return failure('placement-arithmetic-invalid', 'Placement arithmetic or coordinate conversion failed; no coordinates were generated.')
  }
}

export async function generateSmokeGrid(
  input: PlacementGenerationInput,
): Promise<PlacementProposal | PlacementFailure> {
  return gridStrategy(input, 'rectangular-smoke-grid', 'S')
}

export async function generateHeatGrid(
  input: PlacementGenerationInput,
): Promise<PlacementProposal | PlacementFailure> {
  return gridStrategy(input, 'rectangular-heat-grid', 'H')
}

async function strobeStrategy(
  input: PlacementGenerationInput,
  operation: 'wall-strobe-coverage' | 'ceiling-strobe-coverage',
  expectedMounting: 'wall' | 'ceiling',
  definitions?: PlacementDefinition[],
): Promise<PlacementProposal | PlacementFailure> {
  if (input.room.kind !== 'Room') {
    return failure('placement-room-required', 'Select a Room route for strobe placement.')
  }
  const prepared = await prepareRoomGeometry(input)
  if ('findings' in prepared) return prepared
  const resolved = await resolveDefinitions(input, definitions)
  if (!Array.isArray(resolved)) return resolved
  if (resolved[0].operation !== operation) {
    return failure('placement-operation-unsupported', `The validated placement operation ${resolved[0].operation} does not match ${operation}.`)
  }
  if (input.family !== 'V' && input.family !== 'HS') {
    return failure('placement-family-unsupported', 'Strobe coverage placement requires a strobe or horn/strobe family selection.')
  }
  const pin = input.catalogModel
  if (!pin?.model) {
    return failure('placement-catalog-model-required', 'Strobe coverage placement requires a pinned catalog model selection.')
  }
  if (pin.model.id !== pin.modelId || pin.model.revision !== pin.modelRevision) {
    return failure('placement-catalog-model-mismatch', 'The pinned catalog model identity does not match the resolved model.')
  }
  const coverage = coverageFact(pin.model)
  if (!coverage) {
    return failure('placement-coverage-rating-missing', 'The selected model has no verified visible coverage rating (coverage.visibleAreaSqFt, sq ft).')
  }
  const rating = decimal(coverage.value)
  if (!rating.isFinite() || !rating.gt(0)) {
    return failure('placement-coverage-rating-invalid', 'The model visible coverage rating must be a positive exact square-foot value.')
  }
  const mounting = mountingFact(pin.model)
  if (!mounting) {
    return failure('placement-mounting-unknown', 'The selected model has no verified mounting declaration; wall or ceiling mounting cannot be inferred.')
  }
  if (mounting !== expectedMounting) {
    return failure('placement-mounting-mismatch', `The selected model is documented for ${mounting} mounting, not ${expectedMounting} mounting.`)
  }
  if (input.sleepingArea === true && input.family === 'HS' && toneFact(pin.model) !== 'low-frequency-520hz') {
    return failure('placement-low-frequency-required', 'Sleeping-area horn/strobe placement requires a model with a documented low-frequency (520 Hz) tone.')
  }
  const catalogModel: PlacementCatalogModelPin = {
    package: pin.package, modelId: pin.modelId, modelRevision: pin.modelRevision,
  }
  try {
    const lengthU = scaleLength(prepared.frame.lengthU, prepared.scale)
    const lengthV = scaleLength(prepared.frame.lengthV, prepared.scale)
    if (!lengthU.isFinite() || !lengthV.isFinite() || !lengthU.gt(0) || !lengthV.gt(0)) {
      return failure('placement-arithmetic-invalid', 'Scaled Room dimensions must be finite and positive.')
    }
    const area = lengthU.times(lengthV)
    const countDecimal = area.div(rating).ceil()
    if (!countDecimal.isFinite() || countDecimal.gt(500)) {
      return failure('placement-count-bound', 'The required coverage count exceeds the supported calculation bounds.')
    }
    const count = countDecimal.toNumber()
    if (!Number.isSafeInteger(count) || count < 1) {
      return failure('placement-count-bound', 'The required coverage count exceeds the supported calculation bounds.')
    }
    const points: PlacementOutputs['points'] = []
    let outputs: PlacementOutputs
    if (expectedMounting === 'wall') {
      const alongU = lengthU.gte(lengthV)
      const wallLength = alongU ? lengthU : lengthV
      const wallOffset = Decimal.min(wallLength.times('0.05'), decimal('0.5'))
      const first = Math.ceil(count / 2)
      const second = count - first
      if (first > 100 || second > 100) {
        return failure('placement-count-bound', 'The required coverage count exceeds the supported calculation bounds.')
      }
      const place = async (index: number, total: number, secondWall: boolean) => {
        const center = new ExactDecimal(index).plus('0.5').times(wallLength).div(total)
        const u = alongU ? center : (secondWall ? lengthU.minus(wallOffset) : wallOffset)
        const v = alongU ? (secondWall ? lengthV.minus(wallOffset) : wallOffset) : center
        return localPlanPoint(u, v, prepared)
      }
      for (let index = 0; index < first; index++) {
        const converted = await place(index, first, false)
        if ('findings' in converted) return converted
        points.push({ proposalPointId: `point-${points.length + 1}`, ...converted })
      }
      for (let index = 0; index < second; index++) {
        const converted = await place(index, second, true)
        if ('findings' in converted) return converted
        points.push({ proposalPointId: `point-${points.length + 1}`, ...converted })
      }
      const pitchFirst = wallLength.div(first)
      const pitchSecond = second > 0 ? wallLength.div(second) : null
      outputs = {
        countU: first, countV: second, count: points.length,
        pitchU: pitchFirst.toFixed(), pitchV: pitchSecond ? pitchSecond.toFixed() : '0',
        wallUStart: pitchFirst.div(2).toFixed(),
        wallUEnd: pitchSecond ? pitchSecond.div(2).toFixed() : '0',
        wallVStart: wallOffset.toFixed(), wallVEnd: wallOffset.toFixed(),
        points,
      }
    } else {
      const countUDecimal = countDecimal.times(lengthU.div(lengthV)).sqrt().ceil()
      const countVDecimal = countDecimal.div(countUDecimal).ceil()
      if (!countUDecimal.isFinite() || !countVDecimal.isFinite() ||
          countUDecimal.gt(100) || countVDecimal.gt(100) ||
          countUDecimal.times(countVDecimal).gt(500)) {
        return failure('placement-count-bound', 'The required coverage grid exceeds the supported calculation bounds.')
      }
      const countU = countUDecimal.toNumber()
      const countV = countVDecimal.toNumber()
      if (!Number.isSafeInteger(countU) || !Number.isSafeInteger(countV) || countU < 1 || countV < 1) {
        return failure('placement-count-bound', 'The required coverage grid exceeds the supported calculation bounds.')
      }
      const pitchU = lengthU.div(countU)
      const pitchV = lengthV.div(countV)
      const centersU = Array.from({ length: countU }, (_, index) =>
        new ExactDecimal(index).plus('0.5').times(lengthU).div(countU))
      const centersV = Array.from({ length: countV }, (_, index) =>
        new ExactDecimal(index).plus('0.5').times(lengthV).div(countV))
      for (const v of centersV) {
        for (const u of centersU) {
          const converted = localPlanPoint(u, v, prepared)
          if ('findings' in converted) return converted
          points.push({ proposalPointId: `point-${points.length + 1}`, ...converted })
        }
      }
      if (points.length !== countU * countV) {
        return failure('placement-postcondition', 'The generated point count does not match the calculated coverage grid.')
      }
      outputs = {
        countU, countV, count: points.length,
        pitchU: pitchU.toFixed(), pitchV: pitchV.toFixed(),
        wallUStart: pitchU.div(2).toFixed(), wallUEnd: pitchU.div(2).toFixed(),
        wallVStart: pitchV.div(2).toFixed(), wallVEnd: pitchV.div(2).toFixed(),
        points,
      }
    }
    return finalizeProposal(input, prepared, {
      operation, family: input.family, constraints: resolved[0].constraints,
      assumptions: expectedMounting === 'wall' ? wallStrobeAssumptions : ceilingStrobeAssumptions,
      outputs, catalogModel,
      ...(input.sleepingArea !== undefined ? { sleepingArea: input.sleepingArea } : {}),
    })
  } catch {
    return failure('placement-arithmetic-invalid', 'Placement arithmetic or coordinate conversion failed; no coordinates were generated.')
  }
}

export async function generateStrobeCoverage(
  input: PlacementGenerationInput,
): Promise<PlacementProposal | PlacementFailure> {
  return strobeStrategy(input, 'wall-strobe-coverage', 'wall')
}

export async function generateCeilingStrobeCoverage(
  input: PlacementGenerationInput,
): Promise<PlacementProposal | PlacementFailure> {
  return strobeStrategy(input, 'ceiling-strobe-coverage', 'ceiling')
}

async function pullStrategy(
  input: PlacementGenerationInput,
  definitions?: PlacementDefinition[],
): Promise<PlacementProposal | PlacementFailure> {
  if (input.room.kind !== 'Room') {
    return failure('placement-room-required', 'Select a Room route for pull-station placement.')
  }
  const prepared = await prepareRoomGeometry(input)
  if ('findings' in prepared) return prepared
  const resolved = await resolveDefinitions(input, definitions)
  if (!Array.isArray(resolved)) return resolved
  if (resolved[0].operation !== 'exit-adjacent-pull-station') {
    return failure('placement-operation-unsupported', `The validated placement operation ${resolved[0].operation} does not match exit-adjacent-pull-station.`)
  }
  const radiusConstraint = resolved[0].constraints.adjacencyRadius
  if (!radiusConstraint) {
    return failure('placement-constraint-incomplete', 'The pull-station operation requires the adjacencyRadius constraint.')
  }
  const radiusFeet = decimal(radiusConstraint.value)
  if (!radiusFeet.isFinite() || !radiusFeet.gt(0)) {
    return failure('placement-constraint-incomplete', 'The pull-station adjacency radius must be a positive exact foot value.')
  }
  try {
    const lengthU = scaleLength(prepared.frame.lengthU, prepared.scale)
    const lengthV = scaleLength(prepared.frame.lengthV, prepared.scale)
    if (!lengthU.isFinite() || !lengthV.isFinite() || !lengthU.gt(0) || !lengthV.gt(0)) {
      return failure('placement-arithmetic-invalid', 'Scaled Room dimensions must be finite and positive.')
    }
    const offsetPixels = radiusFeet.div(scaleFactor(prepared.scale))
    const { frame } = prepared
    const center = {
      x: decimal(frame.origin.x)
        .plus(decimal(frame.axisU.x).times(decimal(frame.lengthU).div(2)))
        .plus(decimal(frame.axisV.x).times(decimal(frame.lengthV).div(2))),
      y: decimal(frame.origin.y)
        .plus(decimal(frame.axisU.y).times(decimal(frame.lengthU).div(2)))
        .plus(decimal(frame.axisV.y).times(decimal(frame.lengthV).div(2))),
    }
    const polygon = input.room.points.map((point) => ({ x: decimal(point.x), y: decimal(point.y) }))
    const edges = polygon.map((point, index) =>
      [point, polygon[(index + 1) % polygon.length]] as [DecimalPoint, DecimalPoint])
    const points: PlacementOutputs['points'] = []
    const exitDoors: PlacementExitDoor[] = []
    const doors = input.floor.routes.filter((route) => route.kind === 'Door' && route.id !== input.room.id)
    for (const door of doors) {
      let crossing: { mid: DecimalPoint; normal: DecimalPoint } | null = null
      for (let index = 0; index < door.points.length - 1 && !crossing; index++) {
        const a = { x: decimal(door.points[index].x), y: decimal(door.points[index].y) }
        const b = { x: decimal(door.points[index + 1].x), y: decimal(door.points[index + 1].y) }
        for (const [c, d] of edges) {
          if (!segmentsIntersect(a, b, c, d)) continue
          const mid = { x: a.x.plus(b.x).div(2), y: a.y.plus(b.y).div(2) }
          const edge = subtract(d, c)
          const edgeLength = length(edge)
          let normal = { x: edge.y.neg().div(edgeLength), y: edge.x.div(edgeLength) }
          const towardCenter = subtract(center, mid)
          if (normal.x.times(towardCenter.x).plus(normal.y.times(towardCenter.y)).isNegative()) {
            normal = { x: normal.x.neg(), y: normal.y.neg() }
          }
          crossing = { mid, normal }
          break
        }
      }
      if (!crossing) continue
      const converted = finishPlanPoint({
        x: crossing.mid.x.plus(crossing.normal.x.times(offsetPixels)),
        y: crossing.mid.y.plus(crossing.normal.y.times(offsetPixels)),
      }, prepared)
      if ('findings' in converted) return converted
      points.push({ proposalPointId: `point-${points.length + 1}`, ...converted })
      exitDoors.push({ id: door.id, points: door.points.map(canonicalPoint) })
    }
    if (!points.length) {
      return failure('placement-exit-unmarked', 'No Door route crosses the Room boundary; mark the Room exits before pull-station placement.')
    }
    if (points.length > 100) {
      return failure('placement-count-bound', 'The required pull stations exceed the supported calculation bounds.')
    }
    const outputs: PlacementOutputs = {
      countU: points.length, countV: 0, count: points.length,
      pitchU: '0', pitchV: '0',
      wallUStart: '0', wallUEnd: '0', wallVStart: '0', wallVEnd: '0',
      points,
    }
    return finalizeProposal(input, prepared, {
      operation: 'exit-adjacent-pull-station', family: 'F', constraints: resolved[0].constraints,
      assumptions: pullStationAssumptions, outputs, exitDoors,
    })
  } catch {
    return failure('placement-arithmetic-invalid', 'Placement arithmetic or coordinate conversion failed; no coordinates were generated.')
  }
}

export async function generatePullStationPlacement(
  input: PlacementGenerationInput,
): Promise<PlacementProposal | PlacementFailure> {
  return pullStrategy(input)
}

type V2ConfigurationEvidence = {
  pin: PlacementCatalogModelPin
  configurationPin: ConfigurationPin
  resolved: ResolvedPlacementConfiguration
  conditions: Record<string, string>
}

async function resolveV2ConfigurationEvidence(
  input: PlacementGenerationInputV2 | PlacementGenerationInputV3,
): Promise<V2ConfigurationEvidence | PlacementFailure> {
  const pin = input.catalogModel
  if (!pin) return failure('placement-catalog-model-required', 'Version-2 strobe placement requires a pinned catalog model.')
  if (!input.configuration || !input.resolvedConfiguration) {
    return failure('placement-configuration-required', 'Version-2 placement requires a configuration pin and sealed resolved evidence.')
  }
  const parsed = resolvedPlacementConfigurationSchema.safeParse(input.resolvedConfiguration)
  if (!parsed.success) return failure('placement-configuration-evidence-invalid', 'The sealed resolved configuration does not match its strict schema.')
  const resolved = parsed.data
  const content = resolved.content
  try {
    if (await contentDigest({ content }) !== resolved.digest) {
      return failure('placement-configuration-seal-mismatch', 'The resolved configuration seal does not match its exact content.')
    }
    if (await contentDigest(content.configuration) !== content.configuration.digest) {
      return failure('placement-configuration-digest-mismatch', 'The complete configuration digest does not match its content.')
    }
  } catch {
    return failure('placement-configuration-evidence-invalid', 'The resolved configuration cannot be canonically encoded.')
  }
  if (content.configuration.completeness !== 'complete') {
    return failure('placement-configuration-incomplete', 'Placement requires a complete configuration, not an evidence preview.')
  }
  const configurationPin = input.configuration
  if (configurationPin.id !== content.configuration.id || configurationPin.revision !== content.configuration.revision ||
      configurationPin.digest !== content.configuration.digest) {
    return failure('placement-configuration-pin-mismatch', 'The configuration pin does not match the sealed configuration.')
  }
  if (content.modelId !== pin.modelId || content.modelRevision !== pin.modelRevision ||
      !sameCanonical(content.package, pin.package)) {
    return failure('placement-configuration-model-mismatch', 'The sealed model and package identity do not match the placement model pin.')
  }
  const factKeys = new Set<string>()
  const sources = new Map<string, SourceDocument>()
  for (const source of content.sources) {
    const key = `${source.id}\0${source.revision}`
    if (sources.has(key) || source.packageId !== content.package.packageId) {
      return failure('placement-configuration-source-mismatch', 'Resolved sources must be unique and belong to the pinned package.')
    }
    sources.set(key, source)
  }
  for (const fact of content.facts) {
    const key = `${fact.id}\0${fact.revision}`
    if (factKeys.has(key) || fact.subjectId !== content.modelId) {
      return failure('placement-configuration-fact-mismatch', 'Resolved facts must be unique and belong to the pinned model.')
    }
    factKeys.add(key)
    if (!fact.source) continue
    const source = sources.get(`${fact.source.documentId}\0${fact.source.revision}`)
    if (!source || fact.source.digest !== await contentDigest(source)) {
      return failure('placement-configuration-source-mismatch', 'A fact does not reference the exact sealed source revision and digest.')
    }
  }
  for (const reference of content.configuration.facts) {
    const fact = content.facts.find((candidate) => candidate.id === reference.id && candidate.revision === reference.revision)
    const evidence = content.configuration.evidence.find((candidate) =>
      candidate.factId === reference.id && candidate.factRevision === reference.revision)
    if (!fact || !evidence || !fact.source || !fact.locator ||
        !sameCanonical(evidence.source, fact.source) || !sameCanonical(evidence.locator, fact.locator) ||
        evidence.verification !== fact.verification) {
      return failure('placement-configuration-fact-mismatch', 'Configuration fact references and evidence must match the sealed facts exactly.')
    }
  }
  const conditions = configurationConditions(content.configuration)
  if (!conditions) return failure('placement-configuration-incomplete', 'Placement requires all complete configuration conditions.')
  return {
    pin: { package: pin.package, modelId: pin.modelId, modelRevision: pin.modelRevision },
    configurationPin, resolved, conditions,
  }
}

function sameCanonical(left: unknown, right: unknown): boolean {
  return canonicalize(left) === canonicalize(right)
}

export type V2RoomShape = 'square' | 'encompassing-square'

export function v2GeometryRoomShape(geometry: { lengthU: string; lengthV: string }): V2RoomShape {
  return decimal(geometry.lengthU).eq(decimal(geometry.lengthV)) ? 'square' : 'encompassing-square'
}

function isV2FactApplicable(
  fact: Fact,
  selectedConditions: Record<string, string>,
  roomShape: V2RoomShape,
): boolean {
  const conditions = fact.conditions ?? {}
  const placementConditions: Record<string, string> = {
    lights: 'one', roomShape, measurement: 'lens-height',
  }
  if (!Object.entries(selectedConditions).every(([key, value]) => conditions[key] === value)) return false
  if (!Object.entries(conditions).every(([key, value]) =>
    selectedConditions[key] === value || placementConditions[key] === value)) return false
  return fact.fieldPath !== 'coverage.squareSideMax' ||
    (conditions.lights === 'one' && conditions.roomShape === roomShape)
}

function sortedEvidenceIdentities(entries: Array<{ id: string; revision: string | number }>): string[] {
  return entries.map((entry) => `${entry.id}\0${entry.revision}`).sort()
}

function sameCanonicalEvidence<T extends { id: string; revision: string | number }>(
  sealed: T[],
  retained: T[],
): boolean {
  return canonicalize(sortedEvidenceIdentities(sealed)) === canonicalize(sortedEvidenceIdentities(retained)) &&
    canonicalize(sealed.map((entry) => canonicalize(entry)).sort()) ===
      canonicalize(retained.map((entry) => canonicalize(entry)).sort())
}

export function v2ApplicableEvidenceMatches(
  sealed: { facts: Fact[]; sources: SourceDocument[] },
  retained: { facts: Fact[]; sources: SourceDocument[] },
  configuration: CatalogConfiguration,
  roomShape: V2RoomShape,
): boolean {
  const selectedConditions = configuration.completeness === 'complete' ? configurationConditions(configuration) : null
  if (!selectedConditions) return false
  const applicable = retained.facts.filter((fact) => isV2FactApplicable(fact, selectedConditions, roomShape))
  const sealedApplicable = sealed.facts.filter((fact) =>
    isV2FactApplicable(fact, selectedConditions, roomShape))
  if (!sameCanonicalEvidence(sealedApplicable, applicable)) return false
  const referencedSources = new Map<string, SourceDocument>()
  const sealedSources = new Map<string, SourceDocument>()
  for (const fact of applicable) {
    if (!fact.source) continue
    const key = `${fact.source.documentId}\0${fact.source.revision}`
    const source = retained.sources.find((candidate) =>
      candidate.id === fact.source!.documentId && candidate.revision === fact.source!.revision)
    const sealedSource = sealed.sources.find((candidate) =>
      candidate.id === fact.source!.documentId && candidate.revision === fact.source!.revision)
    if (!source || !sealedSource) return false
    referencedSources.set(key, source)
    sealedSources.set(key, sealedSource)
  }
  return sameCanonicalEvidence([...sealedSources.values()], [...referencedSources.values()])
}

export type V2CoverageRating = { value: string; unit: 'sq ft'; sideFt: string; fact: Fact }

// Presentation resolves only the exact sealed configuration and accepted Room shape.
// It deliberately has no first/last-fact fallback and never dispatches to legacy v1.
export function resolveV2Coverage(input: {
  configuration: CatalogConfiguration
  facts: Fact[]
  geometry: { lengthU: string; lengthV: string }
}): V2CoverageRating | null {
  const conditions = input.configuration.completeness === 'complete'
    ? configurationConditions(input.configuration)
    : null
  if (!conditions) return null
  const coverage = selectV2Fact(
    'coverage', ['coverage.visibleAreaSqFt', 'coverage.squareSideMax'], input.facts,
    conditions, v2GeometryRoomShape(input.geometry),
  )
  if ('kind' in coverage || coverage.value === null) return null
  try {
    if (coverage.fieldPath === 'coverage.visibleAreaSqFt') {
      if (coverage.unit !== 'sq ft' && coverage.unit !== 'ft2') return null
      const area = decimal(coverage.value)
      if (!area.isFinite() || !area.gt(0)) return null
      return { value: area.toFixed(), unit: 'sq ft', sideFt: area.sqrt().toFixed(), fact: coverage }
    }
    if (coverage.unit !== 'ft') return null
    const side = decimal(coverage.value)
    if (!side.isFinite() || !side.gt(0)) return null
    return { value: side.pow(2).toFixed(), unit: 'sq ft', sideFt: side.toFixed(), fact: coverage }
  } catch {
    return null
  }
}

function selectV2Fact(
  role: string,
  fieldPaths: string[],
  facts: Fact[],
  selectedConditions: Record<string, string>,
  roomShape: V2RoomShape,
  placementConditions: Record<string, string> = {},
): Fact | PlacementFailure {
  const applicable = facts.filter((fact) => fieldPaths.includes(fact.fieldPath) &&
    isV2FactApplicable(fact, selectedConditions, roomShape) &&
    Object.entries(placementConditions).every(([key, value]) => fact.conditions?.[key] === value))
  if (!applicable.length) {
    return failure(`placement-${role}-fact-missing`, `No exact applicable ${role} fact exists for the complete configuration and placement preconditions.`)
  }
  const checked = applicable.filter((fact) => checkedFactVerification.includes(fact.verification) &&
    fact.value !== null && fact.unresolvedQuestions.length === 0 && fact.source !== null && fact.locator !== null)
  if (checked.length !== applicable.length) {
    return failure(`placement-${role}-fact-unchecked`, `An applicable ${role} fact is unchecked, unresolved, or lacks a complete source pinpoint.`)
  }
  if (checked.length > 1) {
    const values = new Set(checked.map((fact) => canonicalize({ value: fact.value, unit: fact.unit })))
    return values.size > 1
      ? failure(`placement-${role}-fact-conflict`, `Conflicting applicable ${role} facts block placement.`)
      : failure(`placement-${role}-fact-duplicate`, `Duplicate applicable ${role} facts block placement.`)
  }
  return checked[0]
}

async function strobeStrategyV2(
  input: PlacementGenerationInputV2,
  operation: 'wall-strobe-coverage' | 'ceiling-strobe-coverage',
  expectedMounting: 'wall' | 'ceiling',
  definitions: PlacementDefinition[],
): Promise<PlacementProposalV2 | PlacementFailure> {
  if (input.room.kind !== 'Room') return failure('placement-room-required', 'Select a Room route for strobe placement.')
  if (input.family !== 'V' && input.family !== 'HS') {
    return failure('placement-family-unsupported', 'Version-2 strobe placement requires a strobe or horn/strobe family.')
  }
  const prepared = await prepareRoomGeometry(input)
  if ('findings' in prepared) return prepared
  const resolvedDefinitions = await resolveDefinitions(input, definitions)
  if (!Array.isArray(resolvedDefinitions)) return resolvedDefinitions
  if (resolvedDefinitions[0].operation !== operation) {
    return failure('placement-operation-unsupported', 'The validated placement operation does not match the requested v2 operation.')
  }
  const evidence = await resolveV2ConfigurationEvidence(input)
  if ('findings' in evidence) return evidence
  if (input.sleepingArea === true && input.family === 'HS') {
    return failure('placement-sleeping-area-unsupported', 'Sleeping-area HS placement blocks: pillow and ceiling-to-lens geometry and required higher-candela evidence are not captured.')
  }
  const lengthU = scaleLength(prepared.frame.lengthU, prepared.scale)
  const lengthV = scaleLength(prepared.frame.lengthV, prepared.scale)
  if (!lengthU.isFinite() || !lengthV.isFinite() || !lengthU.gt(0) || !lengthV.gt(0)) {
    return failure('placement-arithmetic-invalid', 'Scaled Room dimensions must be finite and positive.')
  }
  const roomShape = v2GeometryRoomShape({ lengthU: lengthU.toFixed(), lengthV: lengthV.toFixed() })
  const coverage = selectV2Fact(
    'coverage', ['coverage.visibleAreaSqFt', 'coverage.squareSideMax'], evidence.resolved.content.facts,
    evidence.conditions, roomShape,
  )
  if ('kind' in coverage) return coverage
  const mounting = selectV2Fact('mounting', ['mounting'], evidence.resolved.content.facts, evidence.conditions, roomShape)
  if ('kind' in mounting) return mounting
  const declaredMounting = mounting.conditions?.mounting
  if (declaredMounting !== expectedMounting && declaredMounting !== `synthetic-${expectedMounting}`) {
    return failure('placement-mounting-mismatch', 'The configuration-bound mounting fact does not match the requested strobe operation.')
  }
  const tone = selectV2Fact('tone', ['tone'], evidence.resolved.content.facts, evidence.conditions, roomShape)
  if ('kind' in tone) return tone
  if (!tone.conditions?.tone) return failure('placement-tone-fact-missing', 'The exact tone declaration is unavailable.')

  try {
    let outputs: PlacementOutputs
    let assumptions: string[]
    if (coverage.fieldPath === 'coverage.squareSideMax') {
      if (coverage.unit !== 'ft' || coverage.value === null) {
        return failure('placement-coverage-rating-invalid', 'Square-side coverage must be an exact foot value.')
      }
      const side = decimal(coverage.value)
      if (!side.isFinite() || !side.gt(0)) {
        return failure('placement-coverage-rating-invalid', 'Square-side coverage must be positive and finite.')
      }
      if (Decimal.max(lengthU, lengthV).gt(side)) {
        return failure('placement-coverage-boundary', 'The Room exceeds the exact one-light square-side or permitted encompassing-square maximum.')
      }
      const lensConditions = { measurement: 'lens-height' }
      const lensMin = selectV2Fact('lens-min', ['mounting.lensMin'], evidence.resolved.content.facts, evidence.conditions, roomShape, lensConditions)
      if ('kind' in lensMin) return lensMin
      const lensMax = selectV2Fact('lens-max', ['mounting.lensMax'], evidence.resolved.content.facts, evidence.conditions, roomShape, lensConditions)
      if ('kind' in lensMax) return lensMax
      if (lensMin.unit !== 'in' || lensMax.unit !== 'in' || lensMin.value === null || lensMax.value === null ||
          !decimal(lensMin.value).isFinite() || !decimal(lensMax.value).isFinite() ||
          decimal(lensMin.value).gt(decimal(lensMax.value))) {
        return failure('placement-lens-range-invalid', 'Wall lens minimum and maximum must be an ordered exact inch range.')
      }
      const alongU = lengthU.gte(lengthV)
      const wallLength = alongU ? lengthU : lengthV
      const wallOffset = Decimal.min(wallLength.times('0.05'), decimal('0.5'))
      const wallCenter = wallLength.div(2)
      const converted = localPlanPoint(
        alongU ? wallCenter : wallOffset,
        alongU ? wallOffset : wallCenter,
        prepared,
      )
      if ('findings' in converted) return converted
      outputs = {
        countU: 1, countV: 0, count: 1,
        pitchU: wallLength.toFixed(), pitchV: '0',
        wallUStart: wallCenter.toFixed(), wallUEnd: '0',
        wallVStart: wallOffset.toFixed(), wallVEnd: wallOffset.toFixed(),
        points: [{ proposalPointId: 'point-1', ...converted }],
      }
      assumptions = [
        'Only the confirmed rectangular Room boundary and exact one-light coverage evidence are used.',
        `The one light is centered on a longer wall, offset inward by ${wallOffset.toFixed()} ft, and within the documented ${side.toFixed()} ft square-side or explicitly permitted encompassing-square maximum.`,
        `Wall lens mounting evidence is ${lensMin.value}–${lensMax.value} in; no unrecorded mounting height is inferred.`,
        'Four-light NA entries are not converted into a layout, and no automatic Room subdivision is performed.',
        'Table A remains NFPA 72 2013 source context, not adopted project code or a compliance conclusion.',
        'Horn/strobe devices only; audibility, routing, circuit assignment, and other devices are excluded.',
      ]
    } else {
      if (coverage.value === null || (coverage.unit !== 'sq ft' && coverage.unit !== 'ft2')) {
        return failure('placement-coverage-rating-invalid', 'Visible-area coverage must use exact sq ft or ft2 units.')
      }
      const rating = decimal(coverage.value)
      if (!rating.isFinite() || !rating.gt(0)) {
        return failure('placement-coverage-rating-invalid', 'Visible-area coverage must be positive and finite.')
      }
      const area = lengthU.times(lengthV)
      const countDecimal = area.div(rating).ceil()
      if (!countDecimal.isFinite() || countDecimal.gt(500)) {
        return failure('placement-count-bound', 'The required coverage count exceeds the supported calculation bounds.')
      }
      const count = countDecimal.toNumber()
      if (!Number.isSafeInteger(count) || count < 1) {
        return failure('placement-count-bound', 'The required coverage count exceeds the supported calculation bounds.')
      }
      const points: PlacementOutputs['points'] = []
      if (expectedMounting === 'wall') {
        const alongU = lengthU.gte(lengthV)
        const wallLength = alongU ? lengthU : lengthV
        const wallOffset = Decimal.min(wallLength.times('0.05'), decimal('0.5'))
        const first = Math.ceil(count / 2)
        const second = count - first
        const place = (index: number, total: number, secondWall: boolean) => {
          const center = new ExactDecimal(index).plus('0.5').times(wallLength).div(total)
          return localPlanPoint(
            alongU ? center : (secondWall ? lengthU.minus(wallOffset) : wallOffset),
            alongU ? (secondWall ? lengthV.minus(wallOffset) : wallOffset) : center,
            prepared,
          )
        }
        for (let index = 0; index < first; index++) {
          const converted = place(index, first, false)
          if ('findings' in converted) return converted
          points.push({ proposalPointId: `point-${points.length + 1}`, ...converted })
        }
        for (let index = 0; index < second; index++) {
          const converted = place(index, second, true)
          if ('findings' in converted) return converted
          points.push({ proposalPointId: `point-${points.length + 1}`, ...converted })
        }
        const pitchFirst = wallLength.div(first)
        const pitchSecond = second > 0 ? wallLength.div(second) : null
        outputs = {
          countU: first, countV: second, count: points.length,
          pitchU: pitchFirst.toFixed(), pitchV: pitchSecond ? pitchSecond.toFixed() : '0',
          wallUStart: pitchFirst.div(2).toFixed(), wallUEnd: pitchSecond ? pitchSecond.div(2).toFixed() : '0',
          wallVStart: wallOffset.toFixed(), wallVEnd: wallOffset.toFixed(), points,
        }
      } else {
        const countUDecimal = countDecimal.times(lengthU.div(lengthV)).sqrt().ceil()
        const countVDecimal = countDecimal.div(countUDecimal).ceil()
        if (!countUDecimal.isFinite() || !countVDecimal.isFinite() || countUDecimal.gt(100) || countVDecimal.gt(100) ||
            countUDecimal.times(countVDecimal).gt(500)) {
          return failure('placement-count-bound', 'The required coverage grid exceeds the supported calculation bounds.')
        }
        const countU = countUDecimal.toNumber()
        const countV = countVDecimal.toNumber()
        const pitchU = lengthU.div(countU)
        const pitchV = lengthV.div(countV)
        for (let row = 0; row < countV; row++) {
          for (let column = 0; column < countU; column++) {
            const converted = localPlanPoint(
              new ExactDecimal(column).plus('0.5').times(lengthU).div(countU),
              new ExactDecimal(row).plus('0.5').times(lengthV).div(countV), prepared,
            )
            if ('findings' in converted) return converted
            points.push({ proposalPointId: `point-${points.length + 1}`, ...converted })
          }
        }
        outputs = {
          countU, countV, count: points.length,
          pitchU: pitchU.toFixed(), pitchV: pitchV.toFixed(),
          wallUStart: pitchU.div(2).toFixed(), wallUEnd: pitchU.div(2).toFixed(),
          wallVStart: pitchV.div(2).toFixed(), wallVEnd: pitchV.div(2).toFixed(), points,
        }
      }
      assumptions = [
        ...wallStrobeAssumptions,
        'Coverage, mounting and tone facts exactly match the sealed complete configuration; no other configuration is substituted.',
      ]
    }
    return finalizeProposalV2(input, prepared, {
      operation, family: input.family, constraints: resolvedDefinitions[0].constraints,
      assumptions, outputs, catalogModel: evidence.pin,
      ...(input.sleepingArea !== undefined ? { sleepingArea: input.sleepingArea } : {}),
    })
  } catch {
    return failure('placement-arithmetic-invalid', 'Version-2 placement arithmetic or coordinate conversion failed; no coordinates were generated.')
  }
}

// Diagnostic-only explanation after the strict generator rejects an evidence preview.
// It never returns points or converts an incomplete configuration into a proposal.
export async function inspectEvidencePreviewCoverage(
  input: PlacementGenerationInputV2,
): Promise<PlacementFailure | null> {
  const configuration = input.resolvedConfiguration?.content.configuration
  if (!configuration || configuration.completeness === 'complete') return null
  const prepared = await prepareRoomGeometry(input)
  if ('findings' in prepared) return null
  const conditions: Record<string, string> = {}
  for (const [key, value] of Object.entries(configuration.settings)) {
    if (value !== null) conditions[key] = value
  }
  for (const key of ['volume', 'selectorPosition', 'mounting'] as const) {
    const value = configuration.supplementalConditions[key]
    if (value !== undefined) conditions[key] = value
  }
  for (const [position, value] of Object.entries(configuration.supplementalConditions.switchPositions ?? {})) {
    conditions[`switch.${position}`] = value
  }
  const lengthU = scaleLength(prepared.frame.lengthU, prepared.scale)
  const lengthV = scaleLength(prepared.frame.lengthV, prepared.scale)
  const roomShape = v2GeometryRoomShape({ lengthU: lengthU.toFixed(), lengthV: lengthV.toFixed() })
  const coverage = selectV2Fact(
    'coverage', ['coverage.visibleAreaSqFt', 'coverage.squareSideMax'],
    input.resolvedConfiguration!.content.facts, conditions, roomShape,
  )
  if (!('kind' in coverage)) return null
  if (coverage.findings[0]?.code === 'placement-coverage-fact-missing') {
    return failure(
      'placement-coverage-fact-missing',
      `No exact applicable coverage fact exists for the sealed evidence-preview configuration and Room shape${roomShape === 'encompassing-square' ? '; square-only coverage cannot be applied to this non-square Room' : ''}.`,
    )
  }
  return coverage
}

async function documentedAnchorStrategy(
  input: PlacementGenerationInputV3,
  definitions: PlacementDefinition[],
): Promise<PlacementProposalV3 | PlacementFailure> {
  if (input.room.kind !== 'Room') return failure('placement-room-required', 'Select a Room route for documented device placement.')
  if (input.family !== 'M' && input.family !== 'P') {
    return failure('placement-family-unsupported', 'Documented anchors support only module and panel/power families.')
  }
  const prepared = await prepareRoomGeometry(input)
  if ('findings' in prepared) return prepared
  if (definitions[0]?.operation !== 'documented-device-anchor') {
    return failure('placement-operation-unsupported', 'The validated placement operation is not documented-device-anchor.')
  }
  const evidence = await resolveV2ConfigurationEvidence(input)
  if ('findings' in evidence) return evidence
  const requirement = input.generation.requirements[0]
  const x = requirement.inputs.generationAnchorX
  const y = requirement.inputs.generationAnchorY
  const association = requirement.inputs.generationAnchorAssociation
  const checkedAnchor = (value: typeof x) => value && value.unit === 'pt' &&
    ['source-checked', 'engineering-reviewed'].includes(value.verification) && value.factId &&
    (typeof value.value === 'string' || typeof value.value === 'number')
  if (!checkedAnchor(x) || !checkedAnchor(y) || !association || association.value !== true ||
      !['source-checked', 'engineering-reviewed'].includes(association.verification) || !association.factId) {
    return failure('generation-anchor-required', 'A documented, associated source anchor is required; no Room center is inferred.')
  }
  try {
    const converted = finishPlanPoint({ x: decimal(String(x.value)), y: decimal(String(y.value)) }, prepared)
    if ('findings' in converted) return converted
    const outputs: PlacementOutputs = {
      countU: 1, countV: 0, count: 1, pitchU: '0', pitchV: '0',
      wallUStart: '0', wallUEnd: '0', wallVStart: '0', wallVEnd: '0',
      points: [{ proposalPointId: 'point-1', ...converted }],
    }
    const base = await finalizeProposal({ ...input, algorithmVersion: 1 }, prepared, {
      operation: 'documented-device-anchor', family: input.family, constraints: definitions[0].constraints,
      assumptions: [
        'Only the confirmed rectangular Room boundary and explicitly sourced associated anchor are used.',
        'No Room center, arbitrary offset, routing, circuit assignment, or other device is inferred.',
      ],
      outputs, catalogModel: evidence.pin,
    })
    return finalizeProposalV3(input, base)
  } catch {
    return failure('generation-anchor-required', 'The documented device anchor is not a finite coordinate inside the Room.')
  }
}

export function generatePlacement(
  input: PlacementGenerationInputV3,
): Promise<PlacementProposalV3 | PlacementFailure>
export function generatePlacement(
  input: PlacementGenerationInputV2,
): Promise<PlacementProposalV2 | PlacementFailure>
export function generatePlacement(
  input: PlacementGenerationInput,
): Promise<PlacementProposal | PlacementFailure>
export function generatePlacement(
  input: PlacementGenerationInput | PlacementGenerationInputV2 | PlacementGenerationInputV3,
): Promise<AnyPlacementProposal | PlacementFailure>
export async function generatePlacement(
  input: PlacementGenerationInput | PlacementGenerationInputV2 | PlacementGenerationInputV3,
): Promise<AnyPlacementProposal | PlacementFailure> {
  const resolved = await resolveDefinitions(input)
  if (!Array.isArray(resolved)) return resolved
  if (input.algorithmVersion === 3) {
    if (!placementGenerationEvidenceSchema.safeParse(input.generation).success ||
        input.generation.roomRouteId !== input.room.id) {
      return failure('generation-evidence-invalid', 'Version-3 generation evidence does not match its strict schema and Room identity.')
    }
    const sleepingArea = generationSleepingArea(input.generation)
    const sleepingRequirement = input.generation.requirements[0].definition.requirement.family === 'HS'
    if ((sleepingRequirement && input.sleepingArea !== sleepingArea) || (!sleepingRequirement && input.sleepingArea === true)) {
      return failure(
        'generation-sleeping-area-mismatch',
        'The version-3 sleeping-area flag must equal the confirmed bedroom and applicable horn/strobe requirement context.',
      )
    }
    const numerator = decimal(input.generation.scale.planFeetPerPdfPoint.numerator)
    const denominator = decimal(input.generation.scale.planFeetPerPdfPoint.denominator)
    if (!numerator.isFinite() || !denominator.isFinite() || !numerator.gt(0) || !denominator.gt(0)) {
      return failure('placement-scale-unresolved', 'The retained confirmed generation scale is not positive and finite.')
    }
    input = {
      ...input,
      floor: {
        ...input.floor,
        scale: {
          a: { x: 0, y: 0 }, b: { x: Number(denominator.div(numerator).toFixed()), y: 0 }, feet: 1,
          confirmed: true, reference: `confirmed-scale:${input.generation.scale.digest}`,
        },
      },
    }
    if (resolved[0].operation === 'documented-device-anchor') return documentedAnchorStrategy(input, resolved)
    const evidence = await resolveV2ConfigurationEvidence(input)
    if ('findings' in evidence) return evidence
    let base: PlacementProposal | PlacementProposalV2 | PlacementFailure
    if (resolved[0].operation === 'rectangular-smoke-grid') {
      base = await gridStrategy({ ...input, algorithmVersion: 1 }, 'rectangular-smoke-grid', 'S', resolved)
    } else if (resolved[0].operation === 'rectangular-heat-grid') {
      base = await gridStrategy({ ...input, algorithmVersion: 1 }, 'rectangular-heat-grid', 'H', resolved)
    } else if (resolved[0].operation === 'exit-adjacent-pull-station') {
      base = await pullStrategy({ ...input, algorithmVersion: 1 }, resolved)
    } else if (resolved[0].operation === 'wall-strobe-coverage' || resolved[0].operation === 'ceiling-strobe-coverage') {
      const mounting = resolved[0].operation === 'wall-strobe-coverage' ? 'wall' : 'ceiling'
      base = await strobeStrategyV2({ ...input, algorithmVersion: 2, sleepingArea: false }, resolved[0].operation, mounting, resolved)
    } else {
      return failure('placement-operation-unsupported', 'The validated operation is not supported by version 3.')
    }
    if (base.kind === 'failure') return base
    if (sleepingArea) {
      if (input.family !== 'HS') return failure('placement-low-frequency-required', 'Sleeping-area generation requires a horn/strobe family.')
      const tone = selectV2Fact('tone', ['tone'], evidence.resolved.content.facts, evidence.conditions, v2GeometryRoomShape(base.geometry))
      if ('kind' in tone) return tone
      if (!['low-frequency-520hz', 'synthetic-low-frequency-520hz'].includes(tone.conditions?.tone ?? '')) {
        return failure('placement-low-frequency-required', 'Sleeping-area generation requires exact documented low-frequency tone evidence.')
      }
      base = { ...base, sleepingArea: true }
    }
    return finalizeProposalV3(input, base)
  }
  if (input.algorithmVersion === 2) {
    if (resolved[0].operation === 'wall-strobe-coverage') {
      return strobeStrategyV2(input, 'wall-strobe-coverage', 'wall', resolved)
    }
    if (resolved[0].operation === 'ceiling-strobe-coverage') {
      return strobeStrategyV2(input, 'ceiling-strobe-coverage', 'ceiling', resolved)
    }
    return failure('placement-operation-unsupported', 'Algorithm version 2 currently supports only configuration-bound strobe coverage.')
  }
  switch (resolved[0].operation) {
    case 'rectangular-smoke-grid':
      return gridStrategy(input, 'rectangular-smoke-grid', 'S', resolved)
    case 'rectangular-heat-grid':
      return gridStrategy(input, 'rectangular-heat-grid', 'H', resolved)
    case 'wall-strobe-coverage':
      return strobeStrategy(input, 'wall-strobe-coverage', 'wall', resolved)
    case 'ceiling-strobe-coverage':
      return strobeStrategy(input, 'ceiling-strobe-coverage', 'ceiling', resolved)
    case 'exit-adjacent-pull-station':
      return pullStrategy(input, resolved)
    default:
      return failure('placement-operation-unsupported', 'The validated placement operation is not supported.')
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
  const gridConstraints = parsedProposal.constraints
  if (!gridConstraints.wallU || !gridConstraints.wallV || !gridConstraints.spacingU || !gridConstraints.spacingV) {
    throw new Error('A modifiable grid proposal requires the four spacing constraints.')
  }
  const wallU = decimal(gridConstraints.wallU.value)
  const wallV = decimal(gridConstraints.wallV.value)
  const spacingU = decimal(gridConstraints.spacingU.value)
  const spacingV = decimal(gridConstraints.spacingV.value)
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
