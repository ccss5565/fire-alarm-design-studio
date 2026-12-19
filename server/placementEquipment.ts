import { canonicalize, contentDigest } from '../shared/canonical.ts'
import type { CatalogPackage, PackagePin } from '../shared/catalog.ts'
import { projectSchema, type Project } from '../shared/design.ts'
import { candidateDigest } from '../shared/equipment.ts'
import {
  engineeringSchema,
  verifyEngineeringIntegrity,
  verifySnapshot,
  type Engineering,
} from '../shared/engineering.ts'
import {
  placementDecisionInputDigest,
  v2ApplicableEvidenceMatches,
  v2GeometryRoomShape,
} from '../shared/placement.ts'
import {
  buildPlacementEquipmentAcceptance,
  placementEquipmentIntentSchema,
  type PlacementEquipmentIntent,
} from '../shared/placementEquipment.ts'
import { CatalogError, type PublishedPackage } from './catalog.ts'
import { projectEqual, type EngineeringCatalog } from './engineering.ts'

function validation(message: string): never {
  throw new CatalogError('validation-failed', 'validation-failed: ' + message)
}
function same(left: unknown, right: unknown): boolean {
  return canonicalize(left) === canonicalize(right)
}
function engineering(value: Project['engineering']): Engineering {
  const parsed = engineeringSchema.safeParse(value ?? {
    catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [],
  })
  if (!parsed.success) return validation('Combined acceptance requires strict valid engineering evidence')
  return parsed.data
}

export async function validatePlacementEquipmentAcceptance(
  beforeValue: Project,
  afterValue: Project,
  intentValue: PlacementEquipmentIntent,
  catalog: EngineeringCatalog,
  actor: string,
  revision: number,
): Promise<string[]> {
  if (!Number.isSafeInteger(revision) || revision < 1) {
    return validation('Combined placement and Equipment acceptance requires a positive existing-project revision')
  }
  const parsedIntent = placementEquipmentIntentSchema.safeParse(intentValue)
  const beforeResult = projectSchema.safeParse(beforeValue)
  const afterResult = projectSchema.safeParse(afterValue)
  if (!parsedIntent.success || !beforeResult.success || !afterResult.success) {
    return validation('Combined placement and Equipment acceptance requires strict valid intent and projects')
  }
  const intent = parsedIntent.data
  if (intent.baseRevision !== revision || intent.placement.baseRevision !== revision ||
      intent.equipment.baseRevision !== revision) {
    throw new CatalogError('revision-conflict', 'revision-conflict: Combined placement and Equipment base revision changed')
  }
  if (await contentDigest(intent.placement) !== intent.placementDigest ||
      await placementDecisionInputDigest(intent.placement) !== intent.placement.inputDigest) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Combined placement digest does not match its content')
  }
  if (await candidateDigest(intent.equipment) !== intent.equipmentDigest) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Combined Equipment digest does not match its content')
  }
  if (intent.placement.resolvedConfiguration.digest !== intent.resolvedConfigurationDigest) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Resolved configuration digest does not match the combined intent')
  }
  const resolvedIntegrity = await verifySnapshot(intent.placement.resolvedConfiguration)
  if (!resolvedIntegrity.valid) return validation('Resolved configuration snapshot integrity failed')

  const before = beforeResult.data
  const after = afterResult.data
  if (before.id !== after.id) return validation('Combined acceptance cannot change project identity')
  if ((await verifyEngineeringIntegrity(before.engineering)).length) {
    return validation('Combined acceptance requires a clean stored engineering base')
  }
  const beforeEngineering = engineering(before.engineering)
  const afterEngineering = engineering(after.engineering)
  if (!projectEqual(afterEngineering.calculationRuns, beforeEngineering.calculationRuns)) {
    return validation('Combined acceptance cannot add, remove, or reorder calculation runs')
  }
  const beforeDecisions = beforeEngineering.placementDecisions ?? []
  const afterDecisions = afterEngineering.placementDecisions ?? []
  if (afterDecisions.length !== beforeDecisions.length + 1 ||
      afterDecisions[afterDecisions.length - 1]?.content.decisionId !== intent.decisionId ||
      !projectEqual(afterDecisions.slice(0, beforeDecisions.length), beforeDecisions)) {
    return validation('Combined acceptance must append exactly one matching decision without changing history')
  }

  let installedRule: PublishedPackage
  try {
    installedRule = catalog.getPackage(
      'rules', intent.placement.package.id, intent.placement.package.revision,
    )
  } catch (error) {
    if (error instanceof CatalogError) throw error
    throw new CatalogError('source-unavailable', 'source-unavailable: Exact combined placement rule package is unavailable')
  }
  if (installedRule.kind !== 'rules' || installedRule.digest !== intent.placement.package.digest ||
      await contentDigest(installedRule) !== installedRule.digest ||
      !same(installedRule, intent.placement.package)) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Combined placement rule bytes differ from the installed package')
  }
  const comparisons = catalog.listAttestations(
    'rules', installedRule.id, installedRule.revision, 'G3',
  )
  const reviews = catalog.listAttestations(
    'rules', installedRule.id, installedRule.revision, 'G4',
  )
  if (!same(intent.placement.reviewEvidence.comparisons, comparisons) ||
      !same(intent.placement.reviewEvidence.reviews, reviews)) {
    return validation('Combined placement G3/G4 evidence differs from the exact installed attestations')
  }

  const catalogPackages = new Map<string, CatalogPackage>()
  const loadCatalog = async (pin: PackagePin): Promise<CatalogPackage> => {
    const key = `${pin.packageId}:${pin.revision}`
    const cached = catalogPackages.get(key)
    if (cached) {
      if (cached.digest !== pin.digest) {
        throw new CatalogError('digest-conflict', 'digest-conflict: Combined catalog package pin changed')
      }
      return cached
    }
    let published: PublishedPackage
    try {
      published = catalog.getPackage('catalog', pin.packageId, pin.revision)
    } catch (error) {
      if (error instanceof CatalogError) throw error
      throw new CatalogError('source-unavailable', 'source-unavailable: Exact combined catalog package is unavailable')
    }
    if (published.kind !== 'catalog' || published.digest !== pin.digest ||
        await contentDigest(published) !== published.digest) {
      throw new CatalogError('digest-conflict', 'digest-conflict: Combined catalog bytes differ from the installed package')
    }
    catalogPackages.set(key, published)
    return published
  }

  const placementPin = intent.placement.catalogModel
  if (!placementPin) return validation('Combined version-2 placement requires its catalog model pin')
  const placementPackage = await loadCatalog(placementPin.package)
  const resolved = intent.placement.resolvedConfiguration.content
  if (!same(resolved.package, placementPin.package) ||
      resolved.modelId !== placementPin.modelId || resolved.modelRevision !== placementPin.modelRevision) {
    return validation('Combined resolved configuration does not match the placement model pin')
  }
  const installedModel = placementPackage.models.find((model) =>
    model.id === resolved.modelId && model.revision === resolved.modelRevision)
  const installedConfiguration = installedModel?.configurations?.find((configuration) =>
    configuration.id === resolved.configuration.id && configuration.revision === resolved.configuration.revision)
  if (!installedModel || !installedConfiguration || !same(installedConfiguration, resolved.configuration) ||
      !same(intent.placement.configuration, {
        id: installedConfiguration.id,
        revision: installedConfiguration.revision,
        digest: installedConfiguration.digest,
      })) {
    return validation('Combined placement configuration differs from the installed model revision')
  }
  for (const fact of resolved.facts) {
    const installed = installedModel.facts.find((candidate) =>
      candidate.id === fact.id && candidate.revision === fact.revision)
    if (!installed || !same(installed, fact)) {
      return validation('Combined placement fact differs from installed evidence')
    }
  }
  for (const source of resolved.sources) {
    const installed = placementPackage.sources.find((candidate) =>
      candidate.id === source.id && candidate.revision === source.revision)
    if (!installed || !same(installed, source)) {
      return validation('Combined placement source differs from installed evidence')
    }
  }
  if (!v2ApplicableEvidenceMatches(
    resolved,
    { facts: installedModel.facts, sources: placementPackage.sources },
    resolved.configuration,
    v2GeometryRoomShape(intent.placement.geometry),
  )) {
    return validation('Combined applicable evidence differs from the complete installed model and sources')
  }
  if (intent.equipment.panel) await loadCatalog(intent.equipment.panel.package)
  for (const group of intent.equipment.groups) await loadCatalog(group.package)

  let expected: Awaited<ReturnType<typeof buildPlacementEquipmentAcceptance>>
  try {
    expected = await buildPlacementEquipmentAcceptance({
      project: before,
      proposal: intent.placement,
      candidate: intent.equipment,
      packages: [...catalogPackages.values()],
      actor,
      acceptanceId: intent.acceptanceId,
      decisionId: intent.decisionId,
      deviceIds: intent.expectedDeviceIds,
      selectionIdentities: intent.selectionIdentities,
      candidateTimestamp: intent.candidateTimestamp,
    })
  } catch (error) {
    if (error instanceof CatalogError) throw error
    return validation(error instanceof Error ? error.message : 'Combined acceptance reconstruction failed')
  }
  if (!projectEqual(expected.project, after)) {
    return validation('Submitted project differs from the exact server-derived combined placement and Equipment acceptance')
  }

  const afterIds = new Set(afterEngineering.selections.map((selection) => selection.content.selectionId))
  const expectedTargets = new Set([
    `worksheet:${before.id}`,
    ...intent.expectedDeviceIds.map((id) => `device:${id}`),
  ])
  const superseded = beforeEngineering.selections.filter((selection) =>
    !afterIds.has(selection.content.selectionId))
  for (const selection of superseded) {
    const target = `${selection.content.target.kind}:${selection.content.target.id}`
    if (!expectedTargets.has(target)) {
      return validation('Combined acceptance can only supersede selections for its exact targets')
    }
  }
  return superseded.map((selection) => selection.content.selectionId)
}
