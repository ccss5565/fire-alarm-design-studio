import { z } from 'zod'
import { canonicalize, contentDigest } from './canonical.ts'
import { sha256Schema, type CatalogPackage, type Fact, type PackagePin, type ReviewAttestation } from './catalog.ts'
import { companyTemplateSchema, verifyCompanyTemplate, type CompanyTemplate } from './companyTemplate.ts'
import type { Project } from './design.ts'
import type { Engineering, IntegrityFinding } from './engineering.ts'
import type { GenerationElectricalResult } from './generationElectrical.ts'
import type { GenerationIdentityAllocation } from './generationIdentity.ts'
import type { GeneratedPlacement } from './generationPlacement.ts'
import type { GenerationEquipmentSelection, GenerationRequirement } from './generationRequirements.ts'
import type { GenerationRouteEvidence } from './generationRouting.ts'
import {
  generatedPlacementEvidenceSchema,
  generationConfirmedScaleSchema,
  generationDetectedRoomSchema,
  generationDeviceSnapshotSchema,
  generationIdentityAllocationSchema,
  generationRequirementEvidenceSchema,
  placementFindingSchema,
  resolvedGenerationEquipmentSchema,
  resolvedGenerationPanelSchema,
  type PlacementFinding,
  type PlacementPackageEvidence,
} from './placement.ts'
import { decimalTextSchema, deterministicUuid, generationSeedDigest, generationSeedSchema, normalizeDecimalText, planSourceIdentitySchema, sourcePointSchema, stableStructuralStringify, structuralDigest, type PlanSourceIdentity, type GenerationSeed } from './planGeneration.ts'
import type { ConfirmedPlanScale } from './planScale.ts'
import type { compareReferenceTarget, ReferenceTargetIndex } from './referenceComparison.ts'
import { configuredEquipmentGroupSchema, type ResolverFinding } from './equipmentResolution.ts'
import type { RoomDetectionResult } from './roomDetection.ts'
import { ROOM_TYPES, type RoomReviewState } from './roomInference.ts'
import type { RuleInput, RulePackage } from './rules.ts'
import { sheetSymbolRegistrySchema, type SheetSymbolRegistry } from './sheetSymbols.ts'
import { sheetSceneSchema, type SheetScene } from './sheetScene.ts'
import type { GeneratedVectorPdf } from './vectorPdf.ts'
import type { VectorExtraction } from './vectorPlan.ts'

export type GenerationRequest = {
  floorId: string
  source: PlanSourceIdentity
  extraction: VectorExtraction
  scale: ConfirmedPlanScale
  detection: RoomDetectionResult
  review: RoomReviewState
  construction: 'New construction'
  use: 'Residential' | 'Commercial' | 'Mixed Use'
  equipmentSelection: GenerationEquipmentSelection
  template: CompanyTemplate
  symbols: SheetSymbolRegistry
  sheet: { identifier: string; title: string }
  seed: GenerationSeed
}

export type GenerationRecord = {
  generationId: string
  acceptanceId: string
  baseRevision: number
  generatedBy: string
  generatedAt: string
  request: GenerationRequest
  requirements: GenerationRequirement[]
  equipment: Awaited<ReturnType<typeof import('./generationRequirements.ts').resolveGenerationEquipment>>
  placements: GeneratedPlacement[]
  identities: GenerationIdentityAllocation
  routes: GenerationRouteEvidence[]
  electrical: GenerationElectricalResult
  scene: SheetScene
  output: Omit<GeneratedVectorPdf, 'bytes'> & { base64: string }
  comparison: Awaited<ReturnType<typeof compareReferenceTarget>> | null
  decisionIds: string[]
  findings: (PlacementFinding | ResolverFinding)[]
  complete: boolean
  digest: string
}

export type GenerationIntent = {
  kind: 'generation'
  acceptanceId: string
  baseRevision: number
  candidateTimestamp: string
  candidate: Project
  floorId: string
  sourceSha256: string
  page: number
  extractionDigest: string
  scaleDigest: string
  roomReviewDigest: string
  codePackagePins: PackagePin[]
  catalogPackagePins: PackagePin[]
  configurationDigest: string
  templateDigest: string
  symbolRegistryDigest: string
  generationSeedDigest: string
  candidateStructuralDigest: string
  expectedSceneDigest: string
  expectedOutputDigest: string
  expectedPdfSha256: string
  generationId: string
  decisionIds: string[]
  comparison: { target: ReferenceTargetIndex; intentionalTemplateFields: string[] } | null
}

export type GenerationEvidence = {
  requirementPackage: RulePackage
  catalogPackages: CatalogPackage[]
  placementEvidence: PlacementPackageEvidence[]
  review: { comparisons: ReviewAttestation[]; reviews: ReviewAttestation[] }
  projectFacts: Record<string, unknown>
  inputsByRoom: Record<string, Record<string, RuleInput>>
  systemInputs: Record<string, RuleInput>
  sourceFacts: Fact[]
}

export type GenerationEvidenceProvider = (base: Project, request: GenerationRequest) => GenerationEvidence | Promise<GenerationEvidence>

let evidenceProvider: GenerationEvidenceProvider | undefined

/** Installs the exact package/evidence adapter for the current application runtime. */
export function setGenerationEvidenceProvider(provider: GenerationEvidenceProvider | undefined): void {
  evidenceProvider = provider
}

const requiredText = (maximum: number) => z.string().trim().min(1).max(maximum)
const digest = sha256Schema
const findingSchema = z.strictObject({ code: requiredText(160), message: requiredText(2000) })
const resolverFindingSchema = z.strictObject({
  code: requiredText(160), message: requiredText(2000), blocking: z.boolean(),
})
const pathCommandSchema = z.discriminatedUnion('op', [
  z.strictObject({ op: z.enum(['move', 'line']), to: sourcePointSchema }),
  z.strictObject({ op: z.literal('curve'), c1: sourcePointSchema, c2: sourcePointSchema, to: sourcePointSchema }),
  z.strictObject({ op: z.literal('close') }),
])
const vectorExtractionSchema: z.ZodType<VectorExtraction> = z.strictObject({
  algorithm: z.literal('pdfjs-operator-text@1'), source: planSourceIdentitySchema,
  paths: z.array(z.strictObject({
    id: requiredText(240), sourceOperators: z.array(z.int().nonnegative()).max(200000),
    planCommands: z.array(pathCommandSchema).max(200000), paint: z.enum(['stroke', 'fill', 'fill-stroke']),
    stroke: z.strictObject({
      colorRgb: z.tuple([decimalTextSchema, decimalTextSchema, decimalTextSchema]),
      widthPt: decimalTextSchema, dashPt: z.array(decimalTextSchema).max(100), dashPhasePt: decimalTextSchema,
      optionalContentId: requiredText(240).nullable(),
    }),
    sourceBounds: z.strictObject({ min: sourcePointSchema, max: sourcePointSchema }),
  })).max(50000),
  text: z.array(z.strictObject({
    id: requiredText(240), text: z.string().max(10000),
    sourceTransform: z.tuple([decimalTextSchema, decimalTextSchema, decimalTextSchema, decimalTextSchema, decimalTextSchema, decimalTextSchema]),
    planPosition: sourcePointSchema, fontName: requiredText(240), sizePt: decimalTextSchema,
    orientationDegrees: decimalTextSchema,
  })).max(20000),
  findings: z.array(findingSchema).max(2000), serializedBytes: z.int().nonnegative().max(2097152), digest,
})
const roomDetectionSchema: z.ZodType<RoomDetectionResult> = z.strictObject({
  policy: z.strictObject({
    algorithm: z.literal('planar-wall-faces@1'), maxEndpointGapPt: z.literal('0.75'),
    maxCollinearOffsetPt: z.literal('0.5'), minSegmentLengthPt: z.literal('0.25'),
    maxFaces: z.literal(1000), maxRoomVertices: z.literal(200),
  }),
  rooms: z.array(generationDetectedRoomSchema).max(1000),
  findings: z.array(z.strictObject({
    code: z.enum(['room-open', 'room-duplicate', 'room-overlap', 'room-exterior-unbounded', 'room-ambiguous-partition', 'room-resource-limit']),
    message: requiredText(2000), sourcePathIds: z.array(requiredText(240)).max(2000),
    sourceTextIds: z.array(requiredText(240)).max(2000).optional(),
  })).max(4000), digest,
})
const roomReviewSchema: z.ZodType<RoomReviewState> = z.strictObject({
  algorithm: z.literal('room-review@1'),
  rooms: z.array(z.strictObject({
    detectionId: requiredText(240), detectionDigest: digest,
    state: z.enum(['pending', 'confirmed', 'skipped']), type: z.enum(ROOM_TYPES).nullable(),
    displayLabel: z.string().max(500), evidence: z.array(requiredText(1000)).max(100),
  })).min(1).max(1000),
  cursor: z.int().nonnegative().max(999), digest,
})
const equipmentSelectionSchema: z.ZodType<GenerationEquipmentSelection> = z.strictObject({
  panel: z.strictObject({
    package: z.strictObject({ packageId: requiredText(100), revision: z.int().positive(), digest }),
    modelId: requiredText(160), modelRevision: z.int().positive(),
  }).nullable(),
  groups: z.array(z.lazy(() => configuredEquipmentGroupSchema)).max(100),
})
const outputSchema = z.strictObject({
  sha256: digest, sceneDigest: digest, outputDigest: digest,
  generatorVersion: z.literal('studio-vector-pdf@1'), pdfLibVersion: z.literal('1.17.1'),
  base64: z.base64().min(4).max(6_000_000),
})
const nullableNumber = z.number().finite().nullable()
const capacitySchema = z.strictObject({
  used: nullableNumber, limit: nullableNumber, reserve: nullableNumber, usable: nullableNumber, remaining: nullableNumber,
})
const circuitSchema = z.strictObject({
  id: z.uuid(), label: z.string().max(1000), kind: z.enum(['NAC', 'SLC', 'P-Link']),
  members: z.array(generationDeviceSnapshotSchema).max(2000), plan: nullableNumber, installed: nullableNumber,
  load: capacitySchema, addresses: capacitySchema, loop: nullableNumber, drop: nullableNumber,
  end: nullableNumber, margin: nullableNumber, wireRemaining: nullableNumber,
})
const calculationSchema = z.strictObject({
  state: z.enum(['Insufficient Information', 'Requires Professional Review']),
  issues: z.array(z.strictObject({
    target: requiredText(240), label: z.string().max(1000), problem: z.string().max(4000), exceeded: z.boolean(),
  })).max(10000),
  standby: nullableNumber, alarm: nullableNumber, standbyAh: nullableNumber, alarmAh: nullableNumber,
  raw: nullableNumber, adjusted: nullableNumber, required: nullableNumber, batteryRemaining: nullableNumber,
  aux: capacitySchema, supply: capacitySchema, circuits: z.array(circuitSchema).max(2000),
})
const capacitySummarySchema = z.strictObject({
  state: z.enum(['Pass', 'Fail', 'Unavailable']), ratingA: decimalTextSchema.nullable(),
  usedA: decimalTextSchema.nullable(), reserveA: decimalTextSchema.nullable(),
  usableA: decimalTextSchema.nullable(), remainingA: decimalTextSchema.nullable(),
})
const routeSummarySchema = z.strictObject({
  selectedDeviceContributionMa: decimalTextSchema.nullable(),
  selectedDeviceContributionLabel: z.literal('Partial — selected devices only'), fullRoute: circuitSchema.nullable(),
  membershipDigest: digest, membershipCurrent: z.boolean(), perNac: capacitySummarySchema,
  sharedSupply: capacitySummarySchema, acceptBlocked: z.boolean(), findings: z.array(resolverFindingSchema).max(4000),
})
const generationElectricalSchema: z.ZodType<GenerationElectricalResult> = z.strictObject({
  calculation: calculationSchema, routes: z.record(z.uuid(), routeSummarySchema),
  findings: z.array(resolverFindingSchema).max(4000), inputDigest: digest, resultDigest: digest,
})
const generationRouteSchema: z.ZodType<GenerationRouteEvidence> = z.strictObject({
  routeId: z.uuid(), sourceDeviceIds: z.array(z.uuid()).max(500), targetDeviceIds: z.array(z.uuid()).min(1).max(2000),
  kind: z.enum(['NAC', 'SLC', 'P-Link']), orderedVertices: z.array(sourcePointSchema).min(2).max(2000),
  crossedGeometry: z.array(z.strictObject({
    detectionId: requiredText(240).nullable(), openingId: requiredText(240).nullable(),
    segmentIndex: z.int().nonnegative().max(2000), crossing: sourcePointSchema,
  })).max(4000),
  exactLengthFeet: decimalTextSchema,
  conductorInputs: z.strictObject({
    wire: requiredText(240).nullable(), ohmsPerThousandFeet: decimalTextSchema.nullable(),
    sourceVolts: decimalTextSchema.nullable(), minimumVolts: decimalTextSchema.nullable(),
    ampacityA: decimalTextSchema.nullable(), limitA: decimalTextSchema.nullable(), extraOhms: decimalTextSchema.nullable(),
  }),
  eolDeviceId: z.uuid().nullable(), assumptions: z.array(requiredText(1000)).max(100), digest,
})
const comparisonSchema: z.ZodType<GenerationRecord['comparison']> = z.strictObject({
  differences: z.array(z.strictObject({
    id: requiredText(240), category: z.enum(['devices', 'settings', 'identity-circuits', 'positions-routes', 'symbols-labels', 'title-branding', 'evidence-source']),
    classification: z.enum(['intentional-template', 'source-background', 'unresolved-evidence', 'reference-not-reproducible', 'implementation-mismatch']),
    observationId: requiredText(240).nullable(), generatedId: requiredText(240).nullable(), field: requiredText(500),
    reference: z.string().nullable(), generated: z.string().nullable(), explanation: requiredText(4000),
  })).max(10000),
  alignmentDigest: digest, digest,
}).nullable()
export const generationRequestSchema: z.ZodType<GenerationRequest> = z.strictObject({
  floorId: z.uuid(), source: planSourceIdentitySchema, extraction: vectorExtractionSchema,
  scale: generationConfirmedScaleSchema, detection: roomDetectionSchema, review: roomReviewSchema,
  construction: z.literal('New construction'), use: z.enum(['Residential', 'Commercial', 'Mixed Use']),
  equipmentSelection: equipmentSelectionSchema, template: companyTemplateSchema, symbols: sheetSymbolRegistrySchema,
  sheet: z.strictObject({ identifier: requiredText(100), title: requiredText(300) }), seed: generationSeedSchema,
})
const generationRecordObject = z.strictObject({
  generationId: z.uuid(), acceptanceId: z.uuid(), baseRevision: z.int().positive(),
  generatedBy: requiredText(240), generatedAt: z.iso.datetime(), request: generationRequestSchema,
  requirements: z.array(generationRequirementEvidenceSchema).max(2000),
  equipment: z.strictObject({
    panel: resolvedGenerationPanelSchema.nullable(), groups: z.array(resolvedGenerationEquipmentSchema).max(100),
    findings: z.array(resolverFindingSchema).max(4000), digest,
  }),
  placements: z.array(generatedPlacementEvidenceSchema).max(2000), identities: generationIdentityAllocationSchema,
  routes: z.array(generationRouteSchema).max(500), electrical: generationElectricalSchema,
  scene: sheetSceneSchema, output: outputSchema, comparison: comparisonSchema,
  decisionIds: z.array(z.uuid()).max(2000),
  findings: z.array(z.union([placementFindingSchema, resolverFindingSchema])).max(4000),
  complete: z.boolean(), digest,
})
export const generationRecordSchema = generationRecordObject.superRefine((record, context) => {
  const fail = (message: string) => context.addIssue({ code: 'custom', message })
  const rooms = record.request.detection.rooms
  if (record.request.review.cursor >= record.request.review.rooms.length ||
      record.request.review.rooms.length !== rooms.length || record.request.review.rooms.some((review, index) =>
        review.detectionId !== rooms[index]?.detectionId || review.detectionDigest !== rooms[index]?.digest ||
        review.state === 'pending')) fail('Room review must exactly resolve every detected room in order.')
  const unique = (values: string[]) => new Set(values).size === values.length
  if (!unique(record.requirements.map(row => row.requirementId)) ||
      !unique(record.decisionIds) || !unique(record.routes.map(row => row.routeId)) ||
      !unique(record.placements.flatMap(row => row.deviceIds))) fail('Generation requirement, decision, route and device references must be unique.')
  if (stableStructuralStringify(record.decisionIds) !== stableStructuralStringify(record.placements.map(row => row.decisionId))) {
    fail('Generation decision IDs must exactly match placement order.')
  }
  const deviceIds = record.placements.flatMap(row => row.deviceIds)
  if (!unique(record.identities.addresses.map(row => row.deviceId)) ||
      stableStructuralStringify([...record.identities.addresses.map(row => row.deviceId)].sort()) !==
        stableStructuralStringify([...deviceIds].sort()) ||
      record.routes.some(route => [...route.sourceDeviceIds, ...route.targetDeviceIds, ...(route.eolDeviceId ? [route.eolDeviceId] : [])]
        .some(id => id !== route.eolDeviceId && !deviceIds.includes(id)))) {
    fail('Generation identities and routes must reference only the exact generated device set.')
  }
  if (record.output.sceneDigest !== record.scene.digest) fail('Generation PDF and scene identities must match.')
  const unresolved = record.request.review.rooms.filter(room => room.state !== 'confirmed' || room.type === null || room.type === 'other-unresolved')
  if (record.findings.some(finding => finding.code !== 'room-review-unresolved') || record.findings.length !== unresolved.length) {
    fail('Only one conspicuous unresolved-room finding per explicitly unresolved room is permissible.')
  }
  if (record.complete !== (unresolved.length === 0 && record.findings.length === 0)) {
    fail('Unresolved generation scope cannot be complete or Pass.')
  }
}) as z.ZodType<GenerationRecord>

export const GENERATION_LIMITS = Object.freeze({
  requestBytes: 4 * 1024 * 1024,
  recordBytes: 20 * 1024 * 1024,
  intentBytes: 23 * 1024 * 1024,
  recoveryBytes: 64 * 1024 * 1024,
})
export function assertGenerationSize(kind: keyof typeof GENERATION_LIMITS, value: unknown): void {
  let bytes: number
  try { bytes = new TextEncoder().encode(stableStructuralStringify(value)).byteLength } catch {
    throw new Error('Generation evidence is invalid.')
  }
  if (bytes > GENERATION_LIMITS[kind]) throw new Error(`Generation ${kind.replace('Bytes', '')} exceeds the retained size limit.`)
}

function base64(bytes: Uint8Array): string {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 16384) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 16384))
  }
  return btoa(binary)
}

function pins(packages: { id: string; revision: number; digest: string }[]): PackagePin[] {
  return packages.map(pkg => ({ packageId: pkg.id, revision: pkg.revision, digest: pkg.digest }))
}

function same(left: unknown, right: unknown): boolean {
  return stableStructuralStringify(left) === stableStructuralStringify(right)
}

function uniquePins(rows: PackagePin[]): PackagePin[] {
  const values = new Map(rows.map(row => [canonicalize(row), row]))
  return [...values.values()].sort((left, right) => canonicalize(left).localeCompare(canonicalize(right)))
}

async function sealRecord(unsigned: Omit<GenerationRecord, 'digest'>): Promise<GenerationRecord> {
  // Electrical results retain finite derived numbers as well as exact decimal
  // strings. Seal their actual JSON values with the structural digest domain.
  return { ...unsigned, digest: await structuralDigest(unsigned) }
}

async function deriveGeneration(input: {
  base: Project
  baseRevision: number
  acceptanceId: string
  request: GenerationRequest
  comparison: GenerationIntent['comparison']
  generatedBy: string
  generatedAt: string
  evidence?: GenerationEvidence
}): Promise<{ candidate: Project; intent: GenerationIntent; record: GenerationRecord }> {
  const { projectSchema } = await import('./design.ts')
  const { evaluateGenerationRequirements, resolveGenerationEquipment } = await import('./generationRequirements.ts')
  const { generateRequirementPlacements, materializeGenerationPlacements } = await import('./generationPlacement.ts')
  const { allocateGenerationIdentities } = await import('./generationIdentity.ts')
  const { routeGenerationCircuits } = await import('./generationRouting.ts')
  const { evaluateGenerationElectrical } = await import('./generationElectrical.ts')
  const { buildGenerationSheet } = await import('./sheetScene.ts')
  const { writeVectorPdf } = await import('./vectorPdf.ts')
  const { compareReferenceTarget } = await import('./referenceComparison.ts')
  const { verifySymbolRegistry } = await import('./sheetSymbols.ts')

  const base = projectSchema.parse(input.base)
  const baseEngineering = base.engineering as Engineering | undefined
  const request = generationRequestSchema.parse(input.request)
  assertGenerationSize('requestBytes', request)
  if (!Number.isSafeInteger(input.baseRevision) || input.baseRevision < 1 ||
      !z.uuid().safeParse(input.acceptanceId).success || !z.iso.datetime().safeParse(input.generatedAt).success ||
      !requiredText(240).safeParse(input.generatedBy).success) throw new Error('Generation requires a positive base, exact timestamp, actor and acceptance identity.')
  if (!same(request.template, baseEngineering?.companyTemplate)) throw new Error('The generation template must exactly match the active saved company template.')
  if ((await verifyCompanyTemplate(request.template)).length || (await verifySymbolRegistry(request.symbols)).length) {
    throw new Error('Generation template or symbol registry evidence is invalid.')
  }
  if (request.seed.baseRevision !== input.baseRevision || request.seed.floorId !== request.floorId ||
      request.seed.sourceSha256 !== request.source.sha256 || request.seed.extractionDigest !== request.extraction.digest ||
      request.seed.scaleDigest !== request.scale.digest || request.seed.roomReviewDigest !== request.review.digest ||
      request.seed.templateDigest !== request.template.digest || request.seed.symbolRegistryDigest !== request.symbols.digest) {
    throw new Error('Generation seed does not match the exact source, scale, review, template and symbols.')
  }
  if (request.source.sourceId !== request.extraction.source.sourceId ||
      !same(request.source, request.extraction.source) || request.extraction.digest !== await contentDigest(request.extraction) ||
      request.detection.digest !== await contentDigest(request.detection) ||
      request.review.digest !== await contentDigest(request.review) || request.scale.digest !== await contentDigest(request.scale)) {
    throw new Error('Generation source, extraction, detection, review or scale digest is invalid.')
  }
  if (!base.floors.some(floor => floor.id === request.floorId && floor.source === request.source.sourceId && floor.page === request.source.page)) {
    throw new Error('The durable generation floor and original source/page do not match.')
  }
  if (!input.evidence && !evidenceProvider) throw new Error('Exact installed generation evidence is unavailable.')
  const evidence = input.evidence ?? await evidenceProvider!(base, request)
  if (!evidence?.requirementPackage || !evidence.catalogPackages || !evidence.placementEvidence) {
    throw new Error('Exact installed generation evidence is unavailable.')
  }
  const equipment = await resolveGenerationEquipment({ selection: request.equipmentSelection, packages: evidence.catalogPackages })
  const equipmentDigest = await contentDigest({
    ...equipment, groups: [...equipment.groups].sort((left, right) => canonicalize(left).localeCompare(canonicalize(right))),
  })
  if (equipmentDigest !== request.seed.equipmentDigest || equipment.findings.some(finding => finding.blocking) || !equipment.panel) {
    throw new Error('Exact compatible generation equipment evidence is unavailable or does not match the seed.')
  }
  const evaluated = await evaluateGenerationRequirements({
    pkg: evidence.requirementPackage, seed: request.seed, codeProfile: baseEngineering?.codeProfile ?? null,
    review: evidence.review, detection: request.detection, reviewState: request.review,
    projectFacts: evidence.projectFacts, inputsByRoom: evidence.inputsByRoom,
    systemInputs: evidence.systemInputs, sourceFacts: evidence.sourceFacts,
  })
  const unresolvedRooms = request.review.rooms.filter(room => room.state !== 'confirmed' || room.type === null || room.type === 'other-unresolved')
  if (evaluated.requirements.some(requirement => requirement.outcome === 'Fail')) {
    throw new Error('A generation requirement has independently failed; no candidate can be committed.')
  }
  const generated = await generateRequirementPlacements({
    project: base, floorId: request.floorId, detection: request.detection, review: request.review,
    scale: request.scale, requirements: evaluated.requirements, equipment,
    placementEvidence: evidence.placementEvidence, catalogPackages: evidence.catalogPackages,
    seed: request.seed, generatedBy: input.generatedBy, generatedAt: input.generatedAt,
  })
  if (generated.findings.length) {
    throw new Error(`Generation placement evidence is independently blocked: ${generated.findings.map(finding => `${finding.code}: ${finding.message}${finding.details ? ` ${JSON.stringify(finding.details)}` : ''}`).join('; ')}`)
  }
  const identities = await allocateGenerationIdentities({
    project: base, floorId: request.floorId, placements: generated.placements,
    template: request.template, panel: equipment.panel, seed: request.seed,
  })
  if (identities.findings.length) throw new Error('Generation identity or address evidence is independently blocked.')
  const materialized = await materializeGenerationPlacements({
    project: base, baseRevision: input.baseRevision, placements: generated.placements,
    generatedBy: input.generatedBy, generatedAt: input.generatedAt,
    catalogPackages: evidence.catalogPackages, identities,
  })
  const routed = await routeGenerationCircuits({
    project: materialized.project, floorId: request.floorId, detection: request.detection,
    review: request.review, scale: request.scale, placements: generated.placements,
    identities, equipment, template: request.template, seed: request.seed,
    generatedBy: input.generatedBy, generatedAt: input.generatedAt,
  })
  if (routed.findings.length) throw new Error('Generation route evidence is independently blocked.')
  const deviceGroups = new Map<string, GenerationRecord['equipment']['groups'][number]>()
  for (const placement of generated.placements) {
    const group = placement.proposal.generation.equipment[0]
    for (const deviceId of placement.deviceIds) deviceGroups.set(deviceId, group)
  }
  const electricalProject = projectSchema.parse({
    ...routed.project,
    floors: routed.project.floors.map(floor => ({
      ...floor,
      devices: floor.devices.map(device => {
        const group = deviceGroups.get(device.id)
        if (!group || !device.load) return device
        const family = group.model.deviceClass === 'notification-appliance' ? 'notification' : 'other'
        const modeFacts = group.model.facts.filter(fact => fact.fieldPath === 'addressing.mode' &&
          group.configuration.facts.some(reference => reference.id === fact.id && reference.revision === fact.revision))
        const nonAddressable = modeFacts.length === 1 && modeFacts[0].value === '1' && modeFacts[0].unit === 'non-addressable'
        const load = { ...device.load }
        load.source = `${group.model.manufacturer} ${group.model.model}; model revision ${group.model.revision}; configuration ${group.configuration.id}@${group.configuration.revision}; package ${group.package.packageId}@${group.package.revision}; digest ${group.package.digest}`
        // A zero is emitted only where the sealed circuit/family evidence makes
        // the other input inapplicable; unknown values are never defaulted.
        if (load.nacMa === undefined && family !== 'notification' && group.mappings.some(mapping => mapping.path === 'slcMa')) load.nacMa = 0
        if (load.slcMa === undefined && family === 'notification' && group.mappings.some(mapping => mapping.path === 'nacMa')) load.slcMa = 0
        if (load.addresses === undefined && nonAddressable) load.addresses = 0
        return { ...device, load }
      }),
    })),
  })
  const electrical = await evaluateGenerationElectrical({
    project: electricalProject, floorId: request.floorId, routeEvidence: routed.routes,
    panel: equipment.panel, routingFindings: routed.findings, detection: request.detection,
    review: request.review, placements: generated.placements, equipment,
  })
  if (electrical.findings.length > 0) {
    throw new Error(`Generated electrical evidence is incomplete or blocked: ${electrical.findings.map(finding => finding.code).join(', ')}`)
  }
  const builtScene = await buildGenerationSheet({
    project: electricalProject, floorId: request.floorId, extraction: request.extraction,
    detection: request.detection, review: request.review, scale: request.scale,
    placements: generated.placements, identities, routes: routed.routes, electrical,
    template: request.template, symbols: request.symbols, sheet: request.sheet, generatedAt: input.generatedAt,
  })
  const scene = builtScene.scene
  const pdf = await writeVectorPdf(scene, request.template, input.generatedAt)
  // The target is deliberately absent from every derivation above.
  const comparison = input.comparison ? await compareReferenceTarget({
    target: input.comparison.target,
    // The renderer keeps six decimal places. Normalize only the comparison
    // coordinates so the saved scene, its digest and its PDF remain unchanged.
    generated: {
      ...scene.observations,
      landmarks: scene.observations.landmarks.map(landmark => ({
        ...landmark,
        referenceAt: {
          x: normalizeDecimalText(landmark.referenceAt.x),
          y: normalizeDecimalText(landmark.referenceAt.y),
        },
      })),
    },
    intentionalTemplateFields: input.comparison.intentionalTemplateFields,
  }) : null
  const generationId = deterministicUuid('studio.generation@1', canonicalize({
    acceptanceId: input.acceptanceId, seedDigest: await generationSeedDigest(request.seed),
  }))
  const decisionIds = materialized.decisions.map(decision => decision.content.decisionId)
  const findings: (PlacementFinding | ResolverFinding)[] = [
    ...evaluated.findings.filter(finding => finding.outcome !== 'Pass' && finding.outcome !== 'Not Applicable')
      .map(finding => ({ code: finding.code ?? finding.outcome, message: finding.explanation, blocking: true })),
    ...generated.findings, ...identities.findings, ...routed.findings, ...electrical.findings,
    ...builtScene.findings.map(finding => ({
      code: finding.code, message: finding.message, blocking: true,
      ...(finding.details ? { details: finding.details } : {}),
    })),
  ]
  const independentFindings = findings.filter(finding => finding.code !== 'room-review-unresolved')
  if (independentFindings.length || unresolvedRooms.length !== findings.length) {
    const detail = independentFindings.map(finding => `${finding.code}: ${finding.message}${'details' in finding && finding.details ? ` ${JSON.stringify(finding.details)}` : ''}`).join('; ')
    throw new Error(`Generation evidence is independently blocked or has inconsistent unresolved-room scope.${detail ? ` ${detail}` : ''}`)
  }
  const record = await sealRecord({
    generationId, acceptanceId: input.acceptanceId, baseRevision: input.baseRevision,
    generatedBy: input.generatedBy, generatedAt: input.generatedAt, request,
    requirements: evaluated.requirements, equipment, placements: generated.placements,
    identities, routes: routed.routes, electrical, scene,
    output: { sha256: pdf.sha256, sceneDigest: pdf.sceneDigest, outputDigest: pdf.outputDigest,
      generatorVersion: pdf.generatorVersion, pdfLibVersion: pdf.pdfLibVersion, base64: base64(pdf.bytes) },
    comparison, decisionIds, findings, complete: unresolvedRooms.length === 0 && findings.length === 0,
  })
  assertGenerationSize('recordBytes', record)
  if (record.complete && (unresolvedRooms.length || findings.length)) throw new Error('Unresolved generation scope cannot be complete or Pass.')
  const routedEngineering = electricalProject.engineering as Engineering | undefined
  const engineering: Engineering = {
    ...(routedEngineering ?? { catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [] }),
    catalogPackages: uniquePins([...(routedEngineering?.catalogPackages ?? []), ...pins(evidence.catalogPackages)]),
    rulePackages: uniquePins([...(routedEngineering?.rulePackages ?? []),
      ...pins([evidence.requirementPackage, ...evidence.placementEvidence.map(item => item.package)])]),
    generations: [...(routedEngineering?.generations ?? []), record],
  }
  const candidate = projectSchema.parse({ ...electricalProject, engineering })
  const intent: GenerationIntent = {
    kind: 'generation', acceptanceId: input.acceptanceId, baseRevision: input.baseRevision,
    candidateTimestamp: input.generatedAt, candidate, floorId: request.floorId,
    sourceSha256: request.source.sha256, page: request.source.page, extractionDigest: request.extraction.digest,
    scaleDigest: request.scale.digest, roomReviewDigest: request.review.digest,
    codePackagePins: engineering.rulePackages, catalogPackagePins: engineering.catalogPackages,
    configurationDigest: await contentDigest({ construction: request.construction, use: request.use, equipmentSelection: request.equipmentSelection }),
    templateDigest: request.template.digest, symbolRegistryDigest: request.symbols.digest,
    generationSeedDigest: await generationSeedDigest(request.seed), candidateStructuralDigest: await structuralDigest(candidate),
    expectedSceneDigest: scene.digest, expectedOutputDigest: pdf.outputDigest, expectedPdfSha256: pdf.sha256,
    generationId, decisionIds, comparison: input.comparison,
  }
  assertGenerationSize('intentBytes', intent)
  return { candidate, intent, record }
}

export async function buildGenerationCandidate(input: {
  base: Project
  baseRevision: number
  acceptanceId: string
  request: GenerationRequest
  comparison: GenerationIntent['comparison']
  generatedBy: string
  generatedAt: string
  evidence?: GenerationEvidence
}): Promise<{ candidate: Project; intent: GenerationIntent; record: GenerationRecord }> {
  return deriveGeneration(input)
}

async function reconstruct(
  base: Project,
  intent: GenerationIntent,
  evidence?: GenerationEvidence,
): Promise<{ candidate: Project; record: GenerationRecord }> {
  const { generationIntentSchema } = await import('./generationAcceptance.ts')
  const parsed = await generationIntentSchema.parseAsync(intent)
  assertGenerationSize('intentBytes', parsed)
  const candidateEngineering = parsed.candidate.engineering as Engineering | undefined
  const record = candidateEngineering?.generations?.find(item => item.generationId === parsed.generationId)
  if (!record) throw new Error('Generation record is missing from the candidate.')
  const rebuilt = await deriveGeneration({
    base, baseRevision: parsed.baseRevision, acceptanceId: parsed.acceptanceId,
    request: record.request, comparison: parsed.comparison,
    generatedBy: record.generatedBy, generatedAt: record.generatedAt, evidence,
  })
  if (parsed.candidateTimestamp !== record.generatedAt || parsed.generationSeedDigest !== rebuilt.intent.generationSeedDigest ||
      parsed.expectedSceneDigest !== rebuilt.intent.expectedSceneDigest ||
      parsed.expectedOutputDigest !== rebuilt.intent.expectedOutputDigest ||
      parsed.expectedPdfSha256 !== rebuilt.intent.expectedPdfSha256 ||
      parsed.candidateStructuralDigest !== rebuilt.intent.candidateStructuralDigest || !same(parsed, rebuilt.intent)) {
    throw new Error('Submitted generation does not match the independently reconstructed candidate.')
  }
  return { candidate: rebuilt.candidate, record: rebuilt.record }
}

export async function reconstructGeneration(
  base: Project,
  intent: GenerationIntent,
): Promise<{ candidate: Project; record: GenerationRecord }> {
  return reconstruct(base, intent)
}

/** Server-only reconstruction with evidence loaded from installed storage. */
export async function reconstructGenerationWithEvidence(
  base: Project,
  intent: GenerationIntent,
  evidence: GenerationEvidence,
): Promise<{ candidate: Project; record: GenerationRecord }> {
  return reconstruct(base, intent, evidence)
}

export async function verifyGenerationRecord(record: GenerationRecord): Promise<IntegrityFinding[]> {
  const { integrityFinding } = await import('./engineering.ts')
  const { verifyVectorPdfIntegrity } = await import('./vectorPdf.ts')
  const parsed = generationRecordSchema.safeParse(record)
  if (!parsed.success) return [integrityFinding('generation-schema-invalid', 'Saved generation evidence does not match the strict schema.')]
  const findings: IntegrityFinding[] = []
  try {
    const unsigned: Record<string, unknown> = { ...parsed.data }
    delete unsigned.digest
    if (await structuralDigest(unsigned) !== parsed.data.digest) {
      findings.push(integrityFinding('generation-digest-mismatch', 'Saved generation record digest does not match its content.'))
    }
    if (parsed.data.output.sceneDigest !== parsed.data.scene.digest ||
        await contentDigest(parsed.data.scene) !== parsed.data.scene.digest) {
      findings.push(integrityFinding('generation-scene-mismatch', 'Saved generation scene or PDF scene identity is invalid.'))
    }
    const binary = atob(parsed.data.output.base64)
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0))
    for (const finding of await verifyVectorPdfIntegrity(parsed.data.scene, {
      bytes, sha256: parsed.data.output.sha256, sceneDigest: parsed.data.output.sceneDigest,
      outputDigest: parsed.data.output.outputDigest, generatorVersion: parsed.data.output.generatorVersion,
      pdfLibVersion: parsed.data.output.pdfLibVersion,
    })) findings.push(integrityFinding(finding.code, finding.message))
    if (parsed.data.complete && (parsed.data.findings.length ||
        parsed.data.request.review.rooms.some(room => room.state !== 'confirmed' || room.type === null || room.type === 'other-unresolved'))) {
      findings.push(integrityFinding('generation-unresolved-complete', 'Unresolved generation scope cannot be marked complete or Pass.'))
    }
  } catch {
    findings.push(integrityFinding('generation-integrity-unavailable', 'Saved generation evidence could not be canonically verified.'))
  }
  return findings
}

export type GenerationInspection = {
  record: GenerationRecord
  currentElectrical: GenerationElectricalResult | null
  integrity: IntegrityFinding[]
  replay: 'fresh-validation' | 'sealed-generation-evidence' | 'integrity-blocked'
}

async function bytesDigest(bytes: Uint8Array): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', bytes.slice())
  return Array.from(new Uint8Array(hash), value => value.toString(16).padStart(2, '0')).join('')
}

export async function inspectCommittedGeneration(input: {
  project: Project
  generationId: string
  catalogPackages?: CatalogPackage[]
  readManual?: (attachmentId: string) => Promise<Uint8Array | null>
}): Promise<GenerationInspection> {
  const { project, generationId, catalogPackages = [], readManual } = input
  const engineering = project.engineering as Engineering | undefined
  const records = engineering?.generations?.filter(item => item.generationId === generationId)
  if (records?.length !== 1) throw new Error('A unique committed generation is required.')
  const record = records[0]
  const integrity = await verifyGenerationRecord(record)
  const { integrityFinding } = await import('./engineering.ts')
  const blocked: GenerationInspection = { record, integrity, currentElectrical: null, replay: 'integrity-blocked' }
  if (integrity.length) return blocked
  const { request, equipment } = record
  try {
    const source = project.sources.find(item => item.id === request.source.sourceId)
    const floor = project.floors.find(item => item.id === request.floorId)
    if (!source || source.type !== 'pdf' || floor?.source !== source.id || floor.page !== request.source.page ||
        await bytesDigest(Uint8Array.from(atob(source.base64), c => c.charCodeAt(0))) !== request.source.sha256) {
      integrity.push(integrityFinding('generation-source-mismatch','The original plan bytes or floor page differ from the saved generation.'))
    }
    if (!equipment.panel || await contentDigest(equipment) !== equipment.digest ||
        !record.decisionIds.every(id => engineering?.placementDecisions?.some(item => item.content.decisionId === id))) {
      integrity.push(integrityFinding('generation-evidence-mismatch','The saved equipment or placement decisions are incomplete.'))
      return blocked
    }
    const { evaluateGenerationElectrical } = await import('./generationElectrical.ts')
    const currentElectrical = await evaluateGenerationElectrical({
      project, floorId: request.floorId, routeEvidence: record.routes, routingFindings: [],
      panel: equipment.panel, equipment, placements: record.placements,
      detection: request.detection, review: request.review,
    })
    if (currentElectrical.inputDigest !== record.electrical.inputDigest) {
      integrity.push(integrityFinding('generation-electrical-stale','The current electrical inputs or results differ from the saved generation.'))
    }

    if (currentElectrical.inputDigest === record.electrical.inputDigest &&
        (currentElectrical.findings.length || stableStructuralStringify(currentElectrical) !== stableStructuralStringify(record.electrical))) {
      integrity.push(integrityFinding('generation-result-mismatch','The saved electrical results do not reproduce from their sealed inputs.'))
    }

    // Resolve only the pinned revisions. Metadata alone cannot prove that the original manuals are available.
    const pins = [equipment.panel.package, ...equipment.groups.map(group => group.package)]
    const installed: CatalogPackage[] = []
    let originals = true
    const { catalogPackageSchema } = await import('./catalog.ts')
    for (const pin of pins) {
      if (installed.some(pkg => pkg.id === pin.packageId && pkg.revision === pin.revision)) continue
      const matches = catalogPackages.filter(pkg => pkg.id === pin.packageId && pkg.revision === pin.revision)
      if (!matches.length) continue
      const pkg = catalogPackageSchema.parse(matches[0])
      if (matches.length !== 1 || pkg.digest !== pin.digest || await contentDigest(pkg) !== pin.digest) {
        integrity.push(integrityFinding('generation-catalog-mismatch','An installed catalog differs from its pinned revision.'))
        return blocked
      }
      installed.push(pkg)
      if (!pkg.sources.length) originals = false
      for (const manual of pkg.sources) {
        const bytes = manual.attachmentId && readManual ? await readManual(manual.attachmentId) : null
        if (!bytes) originals = false
        else if (bytes.length !== manual.byteCount || await bytesDigest(bytes) !== manual.originalSha256) {
          integrity.push(integrityFinding('generation-manual-mismatch','An installed manual differs from the pinned original.'))
        }
      }
    }
    const complete = pins.every(pin => installed.some(pkg => pkg.id === pin.packageId && pkg.revision === pin.revision))
    if (complete) {
      const { resolveGenerationEquipment } = await import('./generationRequirements.ts')
      const resolved = await resolveGenerationEquipment({ selection: request.equipmentSelection, packages: installed })
      if (stableStructuralStringify(resolved) !== stableStructuralStringify(equipment)) {
        integrity.push(integrityFinding('generation-equipment-mismatch','Installed evidence does not reproduce the saved equipment.'))
      }
    }
    if (integrity.length) return blocked
    return { record, currentElectrical, integrity, replay: complete && originals ? 'fresh-validation' : 'sealed-generation-evidence' }
  } catch {
    integrity.push(integrityFinding('generation-inspection-failed','The saved plan evidence could not be checked. Preserve the project for diagnosis.'))
    return blocked
  }
}

export async function compareGenerationPdf(record: GenerationRecord,
  writer?: (scene: SheetScene, template: CompanyTemplate, at: string) => Promise<{
    bytes: Uint8Array; sceneDigest: string; pdfLibVersion: string; generatorVersion: string
  }>) {
  if ((await verifyGenerationRecord(record)).length) throw new Error('Cannot compare a damaged generation.')
  const write = writer ?? (await import('./vectorPdf.ts')).writeVectorPdf
  const pdf = await write(structuredClone(record.scene), structuredClone(record.request.template), record.generatedAt)
  const sha256 = await bytesDigest(pdf.bytes)
  return {
    sha256, pdfLibVersion: pdf.pdfLibVersion, generatorVersion: pdf.generatorVersion,
    bytesMatch: sha256 === record.output.sha256,
    sceneMatches: pdf.sceneDigest === record.scene.digest,
    libraryChanged: pdf.pdfLibVersion !== record.output.pdfLibVersion,
  }
}
