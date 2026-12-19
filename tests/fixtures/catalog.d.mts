import type { CatalogPackage, EquipmentModel, Fact, SourceDocument } from '../../shared/catalog.ts'

export function syntheticFact(overrides?: Record<string, unknown>): Fact
export function syntheticModel(overrides?: Record<string, unknown>): EquipmentModel
export function syntheticSource(overrides?: Record<string, unknown>): SourceDocument
export const syntheticPackage: CatalogPackage
export const syntheticAppliancePackage: CatalogPackage
export function syntheticHornStrobe(): {
  id: string
  kind: 'HS'
  angle: number
  label: string
  at: { x: number; y: number }
  locked: boolean
}
