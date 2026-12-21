export type ReferenceEquipmentEntry = {
  manufacturer: 'Potter'
  model: string
  // A source citation supports inspection; it does not complete or enable evidence.
  complete: false
  source: {
    documentNumber: string
    revision: string
    sha256: string
    url: string
  } | null
  locator: {
    page: string
    table: string | null
    position: string
  } | null
  blockers: string[]
}

export function referenceEquipmentManifest(): ReferenceEquipmentEntry[]
