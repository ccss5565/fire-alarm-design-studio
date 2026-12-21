import type { Project } from '../../shared/design.ts'
import type { PlanSourceIdentity } from '../../shared/planGeneration.ts'
import type { CompanyTemplate } from '../../shared/companyTemplate.ts'
import type { SheetSymbolDefinition } from '../../shared/sheetSymbols.ts'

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
