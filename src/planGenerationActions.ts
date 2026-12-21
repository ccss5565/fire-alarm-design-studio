import { canonicalize } from '../shared/canonical.ts'
import type { CompanyTemplate } from '../shared/companyTemplate.ts'
import type { Project } from '../shared/design.ts'
import type { GenerationEquipmentSelection } from '../shared/generationRequirements.ts'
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
  readOnly: boolean
  onClose: () => void
  onGenerate: (draft: ReadyPlanGenerationDraft) => Promise<PlanGenerationCommitResult>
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
