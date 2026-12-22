import { canonicalize, contentDigest } from '../shared/canonical.ts'
import { catalogPackageSchema, type CatalogPackage } from '../shared/catalog.ts'
import type { CompanyTemplate } from '../shared/companyTemplate.ts'
import type { Project, Snapshot } from '../shared/design.ts'
import type { Engineering } from '../shared/engineering.ts'
import { buildGenerationCandidate, type GenerationEvidence, type GenerationIntent } from '../shared/generation.ts'
import { resolveGenerationEquipment, type GenerationEquipmentSelection } from '../shared/generationRequirements.ts'
import { REFERENCE_SYMBOL_REGISTRY } from '../shared/sheetSymbols.ts'
import { rulePackageSchema, type RulePackage } from '../shared/rules.ts'
import { catalogRequest } from './catalogApi.ts'
import type { PlacementFinding } from '../shared/placement.ts'
import type { PlanSourceIdentity } from '../shared/planGeneration.ts'
import type { ConfirmedPlanScale, ScaleProposal } from '../shared/planScale.ts'
import type { compareReferenceTarget, ReferenceTargetIndex } from '../shared/referenceComparison.ts'
import type { ResolverFinding } from '../shared/equipmentResolution.ts'
import { ROOM_TYPES, type RoomReviewState } from '../shared/roomInference.ts'
import type { RoomDetectionResult } from '../shared/roomDetection.ts'
import type { SheetScene } from '../shared/sheetScene.ts'
import type { GeneratedVectorPdf } from '../shared/vectorPdf.ts'
import type { VectorExtraction } from '../shared/vectorPlan.ts'

export type PlanGenerationBasic = {
  source: PlanSourceIdentity
  construction: 'New construction'
  use: 'Residential' | 'Commercial' | 'Mixed Use'
  panelManufacturer: string
  notificationManufacturer: string
  equipmentSelection: GenerationEquipmentSelection
  template: CompanyTemplate
  scale: ConfirmedPlanScale
  sheet: { identifier: string; title: string }
}
export type PlanGenerationDraft = {
  basic: Partial<PlanGenerationBasic>
  extraction: VectorExtraction | null
  scaleProposal: ScaleProposal | null
  detection: RoomDetectionResult | null
  review: RoomReviewState | null
  comparisonTarget: ReferenceTargetIndex | null
  result: PlanGenerationCommitResult | null
}
export type PlanGenerationCommitResult = {
  scene: SheetScene
  output: GeneratedVectorPdf
  comparison: Awaited<ReturnType<typeof compareReferenceTarget>> | null
  findings: (PlacementFinding | ResolverFinding)[]
}
export type PlanGenerationContext = {
  base: Project
  baseRevision: number
  floorId: string
}
export type PlanGenerationCommittedResult = {
  snapshot: Snapshot
  result: PlanGenerationCommitResult
}
export type PlanGenerationDelegateResult = PlanGenerationCommitResult | PlanGenerationCommittedResult | null
export type ReadyPlanGenerationDraft = PlanGenerationDraft & {
  basic: PlanGenerationBasic
  extraction: VectorExtraction
  scaleProposal: ScaleProposal
  detection: RoomDetectionResult
  review: RoomReviewState
  result: null
}
export type PlanGenerationWizardProps = {
  base: Project
  baseRevision: number
  floorId: string
  readOnly: boolean
  onClose: () => void
  onSaveSetup?: (project: Project, revision: number) => Promise<Snapshot>
  onGenerate: (
    draft: ReadyPlanGenerationDraft,
    context: PlanGenerationContext,
  ) => Promise<PlanGenerationDelegateResult>
}

const SHA256 = /^[0-9a-f]{64}$/
const USES = ['Residential', 'Commercial', 'Mixed Use']

function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function completeBasic(basic: Partial<PlanGenerationBasic>): basic is PlanGenerationBasic {
  return !!basic.source && basic.construction === 'New construction' && USES.includes(basic.use ?? '') &&
    text(basic.panelManufacturer) && text(basic.notificationManufacturer) && !!basic.equipmentSelection &&
    !!basic.template && SHA256.test(basic.template.digest) && !!basic.scale && !!basic.sheet &&
    text(basic.sheet.identifier) && text(basic.sheet.title)
}

export function planGenerationStage(draft: PlanGenerationDraft | null): 'basic' | 'rooms' | 'result' {
  if (draft?.result) return 'result'
  if (draft && completeBasic(draft.basic) && draft.extraction && draft.detection && draft.review) return 'rooms'
  return 'basic'
}

// This synchronous guard checks every identity relationship available in the
// Task 12 draft. It does not claim to recompute sealed content digests: cache
// reads and scale/review transitions perform their own asynchronous verification.
export function canGenerateDraft(draft: PlanGenerationDraft | null): draft is ReadyPlanGenerationDraft {
  if (!draft || draft.result !== null || !completeBasic(draft.basic) ||
    !draft.extraction || !draft.scaleProposal || !draft.detection || !draft.review) return false
  const { source, scale, equipmentSelection } = draft.basic
  const { extraction, scaleProposal, detection, review } = draft
  if (!SHA256.test(source.sha256) || !Number.isInteger(source.page) || source.page < 1 ||
    canonicalize(source) !== canonicalize(extraction.source) || extraction.algorithm !== 'pdfjs-operator-text@1' ||
    !SHA256.test(extraction.digest) || detection.policy.algorithm !== 'planar-wall-faces@1' ||
    !SHA256.test(detection.digest) || detection.rooms.length === 0 || detection.rooms.length > 1000) return false
  if (!SHA256.test(scale.digest) || !SHA256.test(scale.proposalDigest) || !text(scale.selectedDimensionId) ||
    !text(scale.confirmedBy) || !text(scale.confirmedAt) || !Array.isArray(scale.checks) || !Array.isArray(scale.findings) ||
    scaleProposal.algorithm !== 'exterior-dimension-scale@1' || !SHA256.test(scaleProposal.digest) ||
    !Array.isArray(scaleProposal.dimensions) || scale.proposalDigest !== scaleProposal.digest ||
    !scaleProposal.dimensions.some(dimension => dimension.id === scale.selectedDimensionId && dimension.exteriorEvidence.length > 0)) return false
  if (!equipmentSelection.panel || !Array.isArray(equipmentSelection.groups) ||
    review.algorithm !== 'room-review@1' || !SHA256.test(review.digest) ||
    review.rooms.length !== detection.rooms.length || review.rooms.length === 0 ||
    !Number.isInteger(review.cursor) || review.cursor < 0 || review.cursor >= review.rooms.length) return false
  return detection.rooms.every((room, index) => {
    const decision = review.rooms[index]
    if (room.algorithm !== 'planar-wall-faces@1' || room.sourceSha256 !== source.sha256 || room.page !== source.page ||
      !SHA256.test(room.digest) || decision.detectionId !== room.detectionId ||
      decision.detectionDigest !== room.digest) return false
    if (decision.state === 'confirmed') return ROOM_TYPES.includes(decision.type!) && text(decision.displayLabel)
    return decision.state === 'skipped' && decision.type === null
  })
}

export function invalidateGenerationDraft(
  draft: PlanGenerationDraft,
  change: 'source' | 'scale' | 'rooms' | 'equipment' | 'configuration' | 'template',
): PlanGenerationDraft {
  const next = structuredClone(draft)
  next.result = null
  if (change === 'source') {
    delete next.basic.source
    delete next.basic.scale
    next.extraction = null
    next.scaleProposal = null
    next.detection = null
    next.review = null
    next.comparisonTarget = null
  } else if (change === 'scale') {
    delete next.basic.scale
  } else if (change === 'rooms') {
    next.detection = null
    next.review = null
  } else if (change === 'equipment' || change === 'configuration') {
    delete next.basic.equipmentSelection
  } else {
    delete next.basic.template
  }
  return next
}

type PackageSummary = { kind: 'catalog' | 'rules'; id: string; revision: number }
type AttestationHistory = GenerationEvidence['review']

function packagePin(pkg: CatalogPackage | RulePackage) {
  return { packageId: pkg.id, revision: pkg.revision, digest: pkg.digest }
}

/** Loads only exact installed packages. No rule input or manufacturer rating is inferred here. */
export async function loadInstalledGenerationEvidence(
  base: Project,
  draft: ReadyPlanGenerationDraft,
): Promise<GenerationEvidence> {
  const selection = draft.basic.equipmentSelection
  const catalogPins = new Map([
    ...(selection.panel ? [selection.panel.package] : []),
    ...selection.groups.map(group => group.package),
  ].map(pin => [canonicalize(pin), pin]))
  if (!catalogPins.size) throw new Error('Exact installed generation equipment is unavailable.')
  const summaries = await catalogRequest<PackageSummary[]>('/packages')
  if (!Array.isArray(summaries)) throw new Error('The installed generation package list is invalid.')
  const exactSummary = (kind: 'catalog' | 'rules', pin: { packageId: string; revision: number }) => {
    const matches = summaries.filter(item => item.kind === kind && item.id === pin.packageId && item.revision === pin.revision)
    if (matches.length !== 1) throw new Error(`Installed ${kind} package ${pin.packageId}@${pin.revision} is unavailable or ambiguous.`)
    return matches[0]
  }
  const catalogPackages: CatalogPackage[] = []
  for (const pin of [...catalogPins.values()].sort((left, right) => canonicalize(left).localeCompare(canonicalize(right)))) {
    exactSummary('catalog', pin)
    const pkg = catalogPackageSchema.parse(await catalogRequest(`/packages/catalog/${pin.packageId}/${pin.revision}`))
    if (pkg.digest !== pin.digest || await contentDigest(pkg) !== pkg.digest) {
      throw new Error('Installed generation equipment differs from its pinned package digest.')
    }
    catalogPackages.push(pkg)
  }
  const engineering = base.engineering as Engineering | undefined
  const rulePins = [...(engineering?.rulePackages ?? [])]
    .sort((left, right) => canonicalize(left).localeCompare(canonicalize(right)))
  if (!rulePins.length) throw new Error('Exact installed room-requirement and placement evidence is unavailable.')
  const rules: RulePackage[] = []
  const histories = new Map<string, AttestationHistory>()
  for (const pin of rulePins) {
    exactSummary('rules', pin)
    const path = `/packages/rules/${pin.packageId}/${pin.revision}`
    const [pkg, history] = await Promise.all([
      catalogRequest<RulePackage>(path),
      catalogRequest<AttestationHistory>(path + '/attestations'),
    ])
    const parsed = rulePackageSchema.parse(pkg)
    if (parsed.digest !== pin.digest || await contentDigest(parsed) !== parsed.digest) {
      throw new Error('Installed generation rules differ from their pinned package digest.')
    }
    rules.push(parsed)
    histories.set(canonicalize(packagePin(parsed)), history)
  }
  const requirementPackages = rules.filter(pkg => pkg.requirementDefinitions?.length)
  if (requirementPackages.length !== 1) {
    throw new Error('Exactly one exact installed room-requirement package is required.')
  }
  const requirementPackage = requirementPackages[0]
  const placementEvidence = rules.filter(pkg => pkg.placementDefinitions?.length).map(pkg => ({
    package: pkg,
    ...histories.get(canonicalize(packagePin(pkg)))!,
  }))
  return {
    requirementPackage,
    catalogPackages,
    placementEvidence,
    review: histories.get(canonicalize(packagePin(requirementPackage)))!,
    projectFacts: { project: {
      id: base.id, name: base.name,
      construction: draft.basic.construction, use: draft.basic.use,
    } },
    // Generation never converts an absent value to zero or guesses an owner/code input.
    // Packages requiring additional facts therefore fail closed in the strict evaluator.
    inputsByRoom: {}, systemInputs: {}, sourceFacts: [],
  }
}

export async function commitPlanGeneration(
  draft: ReadyPlanGenerationDraft,
  options: PlanGenerationContext & {
    actor: string
    evidence?: GenerationEvidence
    accept: (
      candidate: Project,
      intent: GenerationIntent,
      onAccepted?: (snapshot: Snapshot) => void,
    ) => Promise<boolean>
  },
): Promise<PlanGenerationCommittedResult | null> {
  const evidence = options.evidence ?? await loadInstalledGenerationEvidence(options.base, draft)
  const equipment = await resolveGenerationEquipment({
    selection: draft.basic.equipmentSelection, packages: evidence.catalogPackages,
  })
  const symbols = structuredClone(REFERENCE_SYMBOL_REGISTRY)
  const request = {
    floorId: options.floorId,
    source: draft.basic.source,
    extraction: draft.extraction,
    scale: draft.basic.scale,
    detection: draft.detection,
    review: draft.review,
    construction: draft.basic.construction,
    use: draft.basic.use,
    equipmentSelection: draft.basic.equipmentSelection,
    template: draft.basic.template,
    symbols,
    sheet: draft.basic.sheet,
    seed: {
      algorithm: 'studio-plan-generation@1' as const,
      baseRevision: options.baseRevision,
      floorId: options.floorId,
      sourceSha256: draft.basic.source.sha256,
      extractionDigest: draft.extraction.digest,
      scaleDigest: draft.basic.scale.digest,
      roomReviewDigest: draft.review.digest,
      equipmentDigest: await contentDigest({
        ...equipment,
        groups: [...equipment.groups].sort((left, right) => canonicalize(left).localeCompare(canonicalize(right))),
      }),
      templateDigest: draft.basic.template.digest,
      symbolRegistryDigest: symbols.digest,
    },
  }
  const comparison = draft.comparisonTarget ? {
    target: draft.comparisonTarget, intentionalTemplateFields: [],
  } : null
  const built = await buildGenerationCandidate({
    base: options.base,
    baseRevision: options.baseRevision,
    acceptanceId: crypto.randomUUID(),
    request,
    comparison,
    generatedBy: options.actor,
    generatedAt: new Date().toISOString(),
    evidence,
  })
  let acceptedSnapshot: Snapshot | undefined
  const accepted = await options.accept(built.candidate, built.intent, snapshot => { acceptedSnapshot = snapshot })
  if (!accepted || !acceptedSnapshot) return null
  const committed = acceptedSnapshot as Snapshot
  if (committed.revision !== options.baseRevision + 1 ||
      await (await import('../shared/planGeneration.ts')).structuralDigest(committed.project) !==
        built.intent.candidateStructuralDigest) {
    throw new Error('The accepted generation snapshot does not match the staged candidate.')
  }
  const engineering = committed.project.engineering as Engineering | undefined
  const record = engineering?.generations?.find(item => item.generationId === built.intent.generationId)
  if (!record || record.digest !== built.record.digest) {
    throw new Error('The committed generation record is unavailable or different.')
  }
  const binary = atob(record.output.base64)
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0))
  return {
    snapshot: committed,
    result: {
      scene: structuredClone(record.scene),
      output: {
        sha256: record.output.sha256,
        sceneDigest: record.output.sceneDigest,
        outputDigest: record.output.outputDigest,
        generatorVersion: record.output.generatorVersion,
        pdfLibVersion: record.output.pdfLibVersion,
        bytes,
      },
      comparison: structuredClone(record.comparison),
      findings: structuredClone(record.findings),
    },
  }
}
