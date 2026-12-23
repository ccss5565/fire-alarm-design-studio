import type { PlanPoint } from '../../shared/planGeneration.ts'
import type {
  ReferenceObservationSet,
  ReferenceTargetIndex,
} from '../../shared/referenceComparison.ts'

export const syntheticReferenceSourceSha256: string
export function syntheticReferenceTarget(): ReferenceTargetIndex
export function syntheticReferenceMatch(): ReferenceObservationSet
export function transformSyntheticPointForMatch(point: PlanPoint): PlanPoint
export function sealSyntheticReferenceTarget(target: ReferenceTargetIndex): ReferenceTargetIndex
