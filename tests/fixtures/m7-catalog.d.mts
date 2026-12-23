import type {
  CatalogDraftContent,
  CatalogPackage,
  CompatibilityQuery,
  EquipmentModel,
  SourceDocument,
} from '../../shared/catalog.ts'
import type { PlacementPackageEvidence } from '../../shared/placement.ts'

export const realHsSource: SourceDocument
export const realHsInstallationSource: SourceDocument
export const realCompatibilitySource: SourceDocument
export const realIpaSource: SourceDocument
export const realP2rledSource: SourceDocument
export const realHsModel: EquipmentModel
export const realP2rledModel: EquipmentModel
export const realIpaModel: EquipmentModel
export function realCatalogContent(): CatalogDraftContent

export const syntheticM7Source: SourceDocument
export const syntheticHs15: EquipmentModel
export const syntheticHs30: EquipmentModel
export const syntheticP2rled15: EquipmentModel
export const syntheticP2rled30: EquipmentModel
export const syntheticAbsentOptional: EquipmentModel
export const syntheticMissingRequired: EquipmentModel
export const syntheticPanel: EquipmentModel
export const syntheticCompatibilityExamples: {
  compatible: CompatibilityQuery
  prohibited: CompatibilityQuery
  unknown: CompatibilityQuery
}
export const syntheticCatalogPackage: CatalogPackage
export function syntheticCatalogContent(): CatalogDraftContent
export const reviewedSyntheticPlacement: PlacementPackageEvidence
