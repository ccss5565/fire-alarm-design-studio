import { canonicalize } from '../shared/canonical.ts'
import {
  engineeringSchema,
  verifyEngineeringIntegrity,
  type Engineering,
  type SnapshotEnvelope,
  type SelectionContent,
} from '../shared/engineering.ts'
import type { PackagePin } from '../shared/catalog.ts'
import { CatalogError, type CatalogStore, type PackageKind, type PublishedPackage } from './catalog.ts'

export type EngineeringCatalog = Pick<CatalogStore, 'getPackage'>

const emptyEngineering = (): Engineering => ({
  catalogPackages: [],
  rulePackages: [],
  selections: [],
  calculationRuns: [],
})

function validation(message: string): never {
  throw new CatalogError('validation-failed', 'validation-failed: ' + message)
}

function parse(value: unknown): Engineering {
  if (value === undefined) return emptyEngineering()
  const parsed = engineeringSchema.safeParse(value)
  if (!parsed.success) return validation('Engineering evidence is malformed')
  return parsed.data
}

function same(left: unknown, right: unknown): boolean {
  return canonicalize(left) === canonicalize(right)
}

function pinKey(pin: PackagePin): string {
  return `${pin.packageId}:${pin.revision}:${pin.digest}`
}

export async function validateEngineeringTransition(
  beforeValue: unknown,
  afterValue: unknown,
  catalog: EngineeringCatalog,
): Promise<boolean> {
  if (beforeValue === undefined && afterValue === undefined) return false
  if (beforeValue !== undefined && afterValue === undefined) {
    return validation('Engineering evidence cannot be removed by a normal save')
  }
  const before = parse(beforeValue)
  const after = parse(afterValue)
  const integrity = await verifyEngineeringIntegrity(after)
  if (integrity.length) return validation(integrity[0].code)
  if (same(before, after)) return false
  if (!same(before.calculationRuns, after.calculationRuns)) {
    return validation('Calculation runs cannot be changed at this checkpoint')
  }
  const afterSelections = new Map(after.selections.map((selection) => [selection.content.selectionId, selection]))
  for (const selection of before.selections) {
    if (!same(afterSelections.get(selection.content.selectionId), selection)) {
      return validation('Existing selections cannot be edited or removed by a normal save')
    }
  }

  const packages = new Map<string, PublishedPackage>()
  async function load(kind: PackageKind, pin: PackagePin): Promise<PublishedPackage> {
    const key = `${kind}:${pinKey(pin)}`
    const cached = packages.get(key)
    if (cached) return cached
    let published: PublishedPackage
    try {
      published = catalog.getPackage(kind, pin.packageId, pin.revision)
    } catch {
      throw new CatalogError('source-unavailable', 'source-unavailable: Exact package revision is unavailable')
    }
    if (published.kind !== kind || published.id !== pin.packageId || published.revision !== pin.revision) {
      throw new CatalogError('source-unavailable', 'source-unavailable: Exact package identity is unavailable')
    }
    if (published.digest !== pin.digest) {
      throw new CatalogError('digest-conflict', 'digest-conflict: Package pin does not match the installed package')
    }
    packages.set(key, published)
    return published
  }

  const previousPins = new Set([...before.catalogPackages, ...before.rulePackages].map(pinKey))
  for (const [kind, pins] of [
    ['catalog', after.catalogPackages],
    ['rules', after.rulePackages],
  ] as const) {
    for (const pin of pins) {
      if (!previousPins.has(pinKey(pin))) await load(kind, pin)
    }
  }

  const beforeSelections = new Map(before.selections.map((selection) => [selection.digest, selection]))
  for (const selection of after.selections) {
    if (beforeSelections.has(selection.digest)) continue
    await validateSelection(selection, after.catalogPackages, load)
  }
  return true
}

async function validateSelection(
  selection: SnapshotEnvelope<SelectionContent>,
  pins: PackagePin[],
  load: (kind: PackageKind, pin: PackagePin) => Promise<PublishedPackage>,
): Promise<void> {
  const pin = pins.find((candidate) => same(candidate, selection.content.package))
  if (!pin) return validation('Selection package is not pinned by the project')
  const published = await load('catalog', pin)
  if (published.kind !== 'catalog') return validation('Selection package is not a catalog package')
  const content = selection.content
  const model = published.models.find((candidate) =>
    candidate.id === content.model.id && candidate.revision === content.model.revision)
  if (!model || !same(model, content.model)) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Selected model revision differs from the pinned package')
  }
  for (const source of content.sources) {
    const exact = published.sources.find((candidate) =>
      candidate.id === source.id && candidate.revision === source.revision)
    if (!exact || !same(exact, source)) {
      throw new CatalogError('digest-conflict', 'digest-conflict: Selected source differs from the pinned package')
    }
  }
  for (const assertion of content.compatibility) {
    const exact = published.compatibility.find((candidate) =>
      candidate.id === assertion.id && candidate.revision === assertion.revision)
    if (!exact || !same(exact, assertion)) {
      throw new CatalogError('digest-conflict', 'digest-conflict: Selected compatibility assertion differs from the pinned package')
    }
  }
}
