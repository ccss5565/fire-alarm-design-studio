import type { CatalogPackage } from '../../shared/catalog.ts'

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
