import type { Project } from '../../shared/design.ts'
import type { PlanSourceIdentity } from '../../shared/planGeneration.ts'
import type { CompanyTemplate } from '../../shared/companyTemplate.ts'
import type { SheetSymbolDefinition } from '../../shared/sheetSymbols.ts'
import type { CatalogPackage, EquipmentModel } from '../../shared/catalog.ts'
import type { GenerationEquipmentSelection } from '../../shared/generationRequirements.ts'
import type { RoomRequirementDefinition, RulePackage } from '../../shared/rules.ts'
import type { RoomDetectionResult } from '../../shared/roomDetection.ts'
import type { RoomReviewState } from '../../shared/roomInference.ts'
import type { CodeProfile, RuleInput } from '../../shared/rules.ts'
import type { ReviewAttestation } from '../../shared/catalog.ts'
import type { GenerationSeed } from '../../shared/planGeneration.ts'

export const syntheticPlanSourceAlpha: PlanSourceIdentity
export const syntheticPlanSourceBeta: PlanSourceIdentity
export const syntheticProjectAlpha: Project
export const syntheticProjectBeta: Project

export const expectedReferenceSymbolSelections: Array<{
  id: string
  semantic: string
  mounting: SheetSymbolDefinition['mounting']
  manufacturer: string
  model: string
}>
export function syntheticPngBase64(width?: number, height?: number): string
export function syntheticCompanyTemplateInput(): Omit<CompanyTemplate, 'digest'>

export function syntheticRequirementDefinition(overrides?: Record<string, unknown>): Promise<{
  definition: RoomRequirementDefinition
  source: RulePackage extends never ? never : import('../../shared/catalog.ts').SourceDocument
  ceilingFact: import('../../shared/catalog.ts').Fact
}>
export function syntheticBedroomRequirementFixture(options?: {
  packageId?: string
  definitionOverrides?: Record<string, unknown>
  packageOverrides?: Record<string, unknown>
  overrides?: Record<string, unknown>
}): Promise<{
  pkg: RulePackage
  seed: GenerationSeed
  codeProfile: CodeProfile
  review: { comparisons: ReviewAttestation[]; reviews: ReviewAttestation[] }
  detection: RoomDetectionResult
  reviewState: RoomReviewState
  projectFacts: Record<string, unknown>
  inputsByRoom: Record<string, Record<string, RuleInput>>
  systemInputs: Record<string, RuleInput>
  sourceFacts: import('../../shared/catalog.ts').Fact[]
}>
export function syntheticGenerationEquipmentSelection(
  model?: EquipmentModel,
  pkg?: CatalogPackage,
  overrides?: Record<string, unknown>,
): GenerationEquipmentSelection
export function realInspectionEquipmentFixture(): Promise<{
  packages: CatalogPackage[]
  selection: GenerationEquipmentSelection
}>

export function syntheticGenerationPlacementInput(options?: Record<string, unknown>): Promise<Record<string, any>>
export function syntheticIdentityTemplate(overrides?: Record<string, unknown>): Promise<CompanyTemplate>
export function syntheticPlanWizardProject(): Promise<Project>
export function syntheticGenerationRoutingInput(options?: Record<string, unknown>): Promise<Record<string, any>>
export function syntheticCompletedSheetInput(options?: Record<string, unknown>): Promise<Record<string, any>>
