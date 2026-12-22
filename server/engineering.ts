import { canonicalize } from '../shared/canonical.ts'
import Decimal from 'decimal.js'
import {
  applyEquipmentCandidate,
  candidateDigest,
  equipmentIntentSchema,
  evaluateGroup,
  resolveModelFacts,
  type EquipmentIntent,
} from '../shared/equipment.ts'
import {
  engineeringSchema,
  verifyEngineeringIntegrity,
  verifySnapshot,
  type CalculationRun,
  type Engineering,
  type SnapshotEnvelope,
  type SelectionContent,
} from '../shared/engineering.ts'
import type { CatalogPackage, EquipmentModel, PackagePin } from '../shared/catalog.ts'
import {
  canonicalPoint,
  generatePlacement,
  placementDecisionInputDigest,
  v2ApplicableEvidenceMatches,
  v2GeometryRoomShape,
  type PlacementCatalogModelPin,
  type PlacementDecisionV2,
} from '../shared/placement.ts'
import {
  familyLabelPrefix,
  reproducePlacementDecision,
  type PlacementAcceptanceIntent,
} from '../shared/placementDecisions.ts'
import {
  surveyIntentSchema,
  surveyDigest,
  verifySurveyIntegrity,
  type SurveyIntent,
} from '../shared/survey.ts'
import { projectSchema, type Device, type Project } from '../shared/design.ts'
import { type RuleDefinition, type RulePackage } from '../shared/rules.ts'
import { contentDigest } from '../shared/canonical.ts'
import { reproduceCalculationRun } from '../shared/savedCalculations.ts'
import { CatalogError, type CatalogStore, type PackageKind, type PublishedPackage } from './catalog.ts'

export type EngineeringCatalog = Pick<CatalogStore, 'getPackage' | 'listAttestations'>

const emptyEngineering = (): Engineering => ({
  catalogPackages: [],
  rulePackages: [],
  selections: [],
  calculationRuns: [],
})

function validation(message: string): never {
  throw new CatalogError('validation-failed', 'validation-failed: ' + message)
}

// These are the explicit validation failures exposed by the shared Equipment
// builders. Unexpected exceptions must not become client validation failures.
const equipmentValidationMessages = new Set([
  'Catalog package digest does not match its content',
  'Catalog package pin does not match the installed package',
  'Catalog package pin does not match the installed package digest and revision',
  'Exact panel model revision was not found in the panel package',
  'Exact catalog package is unavailable',
  'Exact selected model revision was not found',
  'Exact selected configuration revision was not found',
  'Configuration digest or configuration pin does not match the sealed record',
  'Selected model revision was not found',
  'The selected model does not meet the G2 source gate',
  'Selected fact source is unavailable',
  'A field can only be applied once per target',
  'The configured Equipment route must be one existing NAC on the selected floor',
  'Explicit Equipment selection identities must be unique and match every target exactly',
  'Explicit Equipment selection target identities must be unique',
  'An explicit Equipment selection identity is missing or targets an unrelated object',
  'Configured Equipment acceptance requires an exact panel',
  'Configured Equipment acceptance requires explicit selection identities and candidate timestamp',
  'Device groups require a selected exact panel',
  'A placement-linked refresh requires the exact existing bound selection identity',
  'The placement-linked bound selection is stale or unavailable',
  'The selected model family is not a notification appliance',
  'The project already pins a different revision of this catalog package',
  'The configured NAC route does not pass wizard evaluation',
  'Unknown — exact model evidence missing',
  'Submitted settings do not equal the sealed configuration settings',
  'HS component evidence cannot support the labelled decimal-sum derivation',
  'Panel capability evidence is missing',
  'Equipment-only acceptance cannot reconfigure a device linked by a v1 placement decision because exact legacy configuration equivalence is unavailable; use placement re-acceptance.',
  'The placement-linked device no longer has an exact Equipment selection binding.',
  'Equipment-only acceptance cannot change a placement-linked model, configuration, candela, mounting, or package.',
  'The accepted placement floor or Room is no longer available.',
  'The current Room polygon or confirmation differs from the accepted decision.',
  'The current applicable confirmed scale differs from the accepted decision.',
  'The current project code profile differs from the accepted decision.',
  'The exact accepted rule-package pin is not present in the current project.',
  'An accepted placement device is no longer present.',
  'The current device coordinate differs from the accepted decision.',
  'The linked Equipment selection identity, digest, target, model, or package differs from the accepted decision.',
  'The linked Equipment selection complete configuration differs from the accepted placement configuration.',
  'The wizard route binding must be for a NAC.',
  'The selected route is on a different floor; choose the route on the bound floor.',
  'The selected NAC route is missing or was deleted; choose an existing route.',
  'The selected route is not a NAC route.',
  'Route membership changed after the binding was created; review and restage the selection.',
  'Select at least one existing appliance.',
  'Each selected device ID must be unique.',
  'Every current route member needs resolved NAC current; unselected members are not omitted.',
  'Full-route voltage drop is unavailable until route and member inputs are resolved.',
  'The panel per-NAC capacity result is unavailable.',
  'Aggregate NAC, I/O and P-Link inputs or the shared-supply rating are unavailable; this is not a Pass.',
])
const equipmentValidationPatterns = [
  /^Duplicate catalog mapping for .+$/,
  /^Compatibility assertion .+ has no exact installed package owner$/,
  /^Compatibility assertion .+ is not source-checked$/,
  /^Configured group .+ has the wrong use family for the NAC route$/,
  /^Device .+ (?:is a duplicate selected Equipment target|already belongs to one group in this action)$/,
  /^Selected device .+ (?:was not found or was deleted|was not found in the project|is on the wrong floor|has the wrong kind for NAC Equipment|must already belong to the one bound NAC route)$/,
  /^Selected device .+ (?:is on another floor\.|is missing or was deleted\.)$/,
  /^Group .+ failed final compatibility validation(?: \(.+\))?$/,
  /^Source or pinpoint for fact .+ is unavailable or drifted$/,
  /^Applicable fact .+ (?:is marked conflicting|is not source-checked)$/,
  /^Configuration fact .+ is missing$/,
  /^Configuration evidence for .+ does not match the exact fact$/,
  /^Complete configuration references unchecked fact .+$/,
  /^Required (?:nacMa|slcMa) current evidence is (?:missing|null) for .+$/,
  /^Multiple applicable facts resolve to .+; no first\/last fallback is permitted$/,
  /^Fact .+ unit .+ is incompatible with .+$/,
  /^Derived component .+ does not match every selected condition$/,
  /^Panel model .+ is not source-checked$/,
  /^Panel (?:perNacRatingA|sharedSupplyRatingA) (?:evidence is (?:missing|ambiguous)|fact .+ is not source-checked|value is missing|must use A, not .+)$/,
  /^Model .+ is not source-checked$/,
  /^Configuration .+ is evidence preview and cannot be selected$/,
  /^Assertion .+ fact .+ does not resolve exactly once$/,
  /^Assertion .+ references unchecked fact .+$/,
  /^.+ is not a NAC-eligible horn\/strobe or strobe symbol\.$/,
  /^.+ must already be assigned to the selected NAC route; no assignment was changed\.$/,
  /^.+ has no resolved NAC current; the partial subtotal is unavailable\.$/,
]

export function equipmentValidationMessage(error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined
  return equipmentValidationMessages.has(error.message) ||
    equipmentValidationPatterns.some((pattern) => pattern.test(error.message))
    ? error.message
    : undefined
}

function parse(value: unknown): Engineering {
  if (value === undefined) return emptyEngineering()
  const parsed = engineeringSchema.safeParse(value)
  if (!parsed.success) return validation('Engineering evidence is malformed')
  return parsed.data
}

function same(left: unknown, right: unknown): boolean {
  try {
    return canonicalize(left) === canonicalize(right)
  } catch {
    // Generated design geometry and derived electrical results may contain
    // finite fractional numbers. Retain exact, order-sensitive JSON equality
    // where the canonical numeric domain intentionally rejects those values.
    return projectEqual(left, right)
  }
}

function pinKey(pin: PackagePin): string {
  return `${pin.packageId}:${pin.revision}:${pin.digest}`
}

// Whole-project structural equality. canonicalize() rejects binary fractions
// (e.g. worksheet factor 1.2), so projects — JSON-round-tripped structures —
// compare through a key-order-insensitive deep equality instead. Arrays remain
// order-sensitive; numbers compare exactly.
export function projectEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length &&
      left.every((item, index) => projectEqual(item, right[index]))
  }
  if (left && right && typeof left === 'object' && typeof right === 'object') {
    const a = left as Record<string, unknown>
    const b = right as Record<string, unknown>
    const keys = Object.keys(a)
    return keys.length === Object.keys(b).length &&
      keys.every((key) => Object.hasOwn(b, key) && projectEqual(a[key], b[key]))
  }
  return false
}

// Set membership comparison. canonicalize() cannot see Set contents, so sets
// must never be compared with same().
function samePaths(actual: Iterable<string>, expected: ReadonlySet<string>): boolean {
  const list = [...actual]
  return list.length === expected.size && list.every((path) => expected.has(path))
}

export async function validateEngineeringTransition(
  beforeValue: unknown,
  afterValue: unknown,
  catalog: EngineeringCatalog,
  authority?: {
    project: Project
    actor: string
    replacementSelections?: string[]
    historicalRestore?: boolean
    acceptedPlacementDecisionId?: string
    acceptedGeneration?: { generationId: string; decisionIds: string[] }
  },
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
  if (authority?.historicalRestore) return true
  for (const [index, run] of before.calculationRuns.entries()) {
    if (!same(after.calculationRuns[index], run)) {
      return validation('Historical calculation runs are immutable and cannot be edited, removed, or reordered')
    }
  }
  const newRuns = after.calculationRuns.slice(before.calculationRuns.length)
  if (newRuns.length && !authority) return validation('Server project authority and actor are required for new runs')
  if (authority?.acceptedGeneration && newRuns.length) {
    return validation('Generation acceptance cannot create calculation runs')
  }
  const beforeGenerations = before.generations ?? []
  const afterGenerations = after.generations ?? []
  if (!same(afterGenerations.slice(0, beforeGenerations.length), beforeGenerations)) {
    return validation('Historical generation records are immutable and cannot be edited, removed, or reordered')
  }
  const newGenerations = afterGenerations.slice(beforeGenerations.length)
  if (newGenerations.length && (!authority?.acceptedGeneration || newGenerations.length !== 1 ||
      newGenerations[0].generationId !== authority.acceptedGeneration.generationId ||
      newGenerations[0].acceptanceId.length === 0)) {
    return validation('A new generation record requires one matching server-validated generation acceptance')
  }
  const beforeDecisions = before.placementDecisions ?? []
  const afterDecisions = after.placementDecisions ?? []
  for (const [index, decision] of beforeDecisions.entries()) {
    if (!same(afterDecisions[index], decision)) {
      return validation('Historical placement decisions are immutable and cannot be edited, removed, or reordered')
    }
  }
  const newDecisions = afterDecisions.slice(beforeDecisions.length)
  if (newDecisions.length && !authority) {
    return validation('Server project authority and actor are required for new placement decisions')
  }
  if (newDecisions.length && authority?.acceptedGeneration) {
    if (!same(newDecisions.map(decision => decision.content.decisionId), authority.acceptedGeneration.decisionIds)) {
      return validation('Generation decision IDs do not exactly match the ordered acceptance intent')
    }
  } else if (newDecisions.length && (newDecisions.length !== 1 ||
      newDecisions[0].content.decisionId !== authority?.acceptedPlacementDecisionId)) {
    return validation('A new placement decision requires one matching server-validated placement acceptance intent')
  }
  if (authority?.acceptedGeneration &&
      !same(afterGenerations.at(-1)?.decisionIds, authority.acceptedGeneration.decisionIds)) {
    return validation('Generation record decision IDs do not match the acceptance intent')
  }
  const afterSelections = new Map(after.selections.map((selection) => [selection.content.selectionId, selection]))
  for (const selection of before.selections) {
    if (authority?.replacementSelections?.includes(selection.content.selectionId)) continue
    const current = afterSelections.get(selection.content.selectionId)
    if (!current || !same(current, selection)) {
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
  for (const run of newRuns) {
    await validateCalculationRun(run, after, load, authority!)
  }
  return true
}

async function validateInstalledV2PlacementEvidence(
  envelope: SnapshotEnvelope<PlacementDecisionV2>,
  catalog: EngineeringCatalog,
): Promise<void> {
  const decision = envelope.content
  const outer = await verifySnapshot(envelope)
  const inner = await verifySnapshot(decision.resolvedConfiguration)
  if (!outer.valid || !inner.valid) return validation('Version-2 placement snapshot seals are invalid')
  if (await placementDecisionInputDigest(decision) !== decision.inputDigest) {
    return validation('Version-2 placement input digest is invalid')
  }
  const replay = await reproducePlacementDecision(envelope)
  if (!replay.outputs || replay.mode !== 'sealed-resolved-configuration') {
    return validation('Version-2 sealed placement replay failed')
  }
  const pin = decision.resolvedConfiguration.content.package
  let published: PublishedPackage
  try {
    published = catalog.getPackage('catalog', pin.packageId, pin.revision)
  } catch (error) {
    if (error instanceof CatalogError) throw error
    throw new CatalogError('source-unavailable', 'source-unavailable: Exact version-2 placement catalog is unavailable')
  }
  if (published.kind !== 'catalog') return validation('Version-2 placement pin is not a catalog package')
  if (published.digest !== pin.digest || await contentDigest(published) !== published.digest) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Version-2 placement catalog digest differs from the installed package')
  }
  const resolved = decision.resolvedConfiguration.content
  const model = published.models.find((candidate) =>
    candidate.id === resolved.modelId && candidate.revision === resolved.modelRevision)
  if (!model || !decision.catalogModel || !same(decision.catalogModel.package, pin)) {
    return validation('Version-2 placement model is absent from the exact installed package')
  }
  const configuration = model.configurations?.find((candidate) =>
    candidate.id === resolved.configuration.id && candidate.revision === resolved.configuration.revision)
  if (!configuration || !same(configuration, resolved.configuration) ||
      configuration.digest !== decision.configuration.digest) {
    return validation('Version-2 placement configuration differs from the installed model revision')
  }
  for (const fact of resolved.facts) {
    const installed = model.facts.find((candidate) => candidate.id === fact.id && candidate.revision === fact.revision)
    if (!installed || !same(installed, fact)) return validation('Version-2 placement fact differs from installed evidence')
  }
  for (const source of resolved.sources) {
    const installed = published.sources.find((candidate) => candidate.id === source.id && candidate.revision === source.revision)
    if (!installed || !same(installed, source)) return validation('Version-2 placement source differs from installed evidence')
  }
  if (!v2ApplicableEvidenceMatches(
    resolved,
    { facts: model.facts, sources: published.sources },
    resolved.configuration,
    v2GeometryRoomShape(decision.geometry),
  )) {
    return validation('Version-2 applicable evidence set differs from the complete installed model and referenced sources')
  }
}

export async function validatePlacementAcceptance(
  beforeValue: Project,
  afterValue: Project,
  intent: PlacementAcceptanceIntent,
  catalog: EngineeringCatalog,
  actor: string,
  revision: number,
): Promise<void> {
  if (!Number.isSafeInteger(revision) || revision < 1) {
    return validation('Placement acceptance requires a positive existing-project revision')
  }
  const beforeResult = projectSchema.safeParse(beforeValue)
  const afterResult = projectSchema.safeParse(afterValue)
  if (!beforeResult.success || !afterResult.success) {
    return validation('Placement acceptance requires strict valid before and after projects')
  }
  const before = beforeResult.data
  const after = afterResult.data
  if (before.id !== after.id) return validation('Placement acceptance cannot change project identity')
  if (await verifyEngineeringIntegrity(before.engineering).then((items) => items.length)) {
    return validation('Placement acceptance requires a clean stored engineering base')
  }
  const beforeEngineering = parse(before.engineering)
  const afterEngineering = parse(after.engineering)
  const beforeDecisions = beforeEngineering.placementDecisions ?? []
  const afterDecisions = afterEngineering.placementDecisions ?? []
  if (afterDecisions.length !== beforeDecisions.length + 1) {
    return validation('Placement acceptance must append exactly one decision')
  }
  for (const [index, historical] of beforeDecisions.entries()) {
    if (!same(afterDecisions[index], historical)) {
      return validation('Historical placement decisions must remain byte-identical and ordered')
    }
  }
  const envelope = afterDecisions[afterDecisions.length - 1]
  const decision = envelope.content
  if (intent.baseRevision !== revision) {
    throw new CatalogError('revision-conflict', 'revision-conflict: Placement base revision changed')
  }
  if (decision.decisionId !== intent.decisionId || decision.proposalId !== intent.proposalId ||
      decision.inputDigest !== intent.inputDigest) {
    return validation('Placement decision identity or input digest does not match the acceptance intent')
  }
  if (envelope.digest !== intent.decisionDigest) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Placement decision digest does not match the acceptance intent')
  }
  if (decision.acceptedBy !== actor || decision.acceptedRevision !== revision + 1) {
    return validation('Placement acceptance actor or accepted revision is not authoritative')
  }
  if (decision.algorithmVersion === 2) {
    await validateInstalledV2PlacementEvidence(envelope as SnapshotEnvelope<PlacementDecisionV2>, catalog)
    return validation('Version-2 placement requires the combined placement and Equipment acceptance path; standalone Accept is forbidden')
  }

  const floor = before.floors.find((candidate) => candidate.id === decision.floorId)
  const room = floor?.routes.find((candidate) => candidate.id === decision.roomId)
  if (!floor || !room || room.kind !== 'Room') {
    return validation('Placement target floor or Room is not present in the stored project')
  }
  if (room.geometryConfirmation?.polygonDigest !== decision.geometry.polygonDigest ||
      !same(room.points.map(canonicalPoint), decision.geometry.polygon)) {
    return validation('Placement Room geometry or confirmation differs from the stored project')
  }
  if (!same(beforeEngineering.codeProfile ?? null, decision.codeProfile)) {
    return validation('Placement code profile differs from the stored project')
  }

  let published: PublishedPackage
  try {
    published = catalog.getPackage('rules', decision.package.id, decision.package.revision)
  } catch (error) {
    if (error instanceof CatalogError) throw error
    throw new CatalogError('source-unavailable', 'source-unavailable: Exact placement package is unavailable')
  }
  if (published.kind !== 'rules') return validation('Placement package pin is not a rule package')
  if (published.digest !== decision.package.digest || await contentDigest(published) !== published.digest) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Placement package digest differs from the installed package')
  }
  if (!same(published, decision.package)) {
    return validation('Placement definitions, sources, and facts differ from the exact installed package')
  }
  const comparisons = catalog.listAttestations('rules', published.id, published.revision, 'G3')
  const reviews = catalog.listAttestations('rules', published.id, published.revision, 'G4')
  if (!same(decision.reviewEvidence.comparisons, comparisons) ||
      !same(decision.reviewEvidence.reviews, reviews)) {
    return validation('Placement G3/G4 review evidence differs from the exact installed attestations')
  }

  const family = decision.family ?? 'S'
  const strobe = decision.operation === 'wall-strobe-coverage' || decision.operation === 'ceiling-strobe-coverage'
  let strobePackage: PublishedPackage | null = null
  let catalogModel: (PlacementCatalogModelPin & { model: EquipmentModel }) | undefined
  if (strobe) {
    const pin = decision.catalogModel
    if (!pin) return validation('Strobe placement decision lacks its catalog model pin')
    let catalogPublished: PublishedPackage
    try {
      catalogPublished = catalog.getPackage('catalog', pin.package.packageId, pin.package.revision)
    } catch (error) {
      if (error instanceof CatalogError) throw error
      throw new CatalogError('source-unavailable', 'source-unavailable: Exact placement catalog package is unavailable')
    }
    if (catalogPublished.kind !== 'catalog') {
      return validation('Placement catalog model pin is not a catalog package')
    }
    if (catalogPublished.digest !== pin.package.digest || await contentDigest(catalogPublished) !== catalogPublished.digest) {
      throw new CatalogError('digest-conflict', 'digest-conflict: Placement catalog package digest differs from the installed package')
    }
    const model = catalogPublished.models.find((candidate) =>
      candidate.id === pin.modelId && candidate.revision === pin.modelRevision)
    if (!model) return validation('Placement catalog model pin is not present in the exact installed package')
    strobePackage = catalogPublished
    catalogModel = {
      package: pin.package,
      modelId: pin.modelId,
      modelRevision: pin.modelRevision,
      model,
    }
  }

  const current = await generatePlacement({
    baseRevision: revision,
    floor,
    room,
    evidence: { package: published, comparisons, reviews },
    codeProfile: beforeEngineering.codeProfile ?? null,
    ceiling: decision.ceiling ?? 'flat-smooth-unobstructed',
    family,
    ...(catalogModel ? { catalogModel } : {}),
    ...(decision.sleepingArea !== undefined ? { sleepingArea: decision.sleepingArea } : {}),
    proposalId: decision.proposalId,
    generatedAt: decision.generatedAt,
    generatedBy: decision.generatedBy,
  })
  if (current.kind !== 'proposal' || current.inputDigest !== decision.inputDigest ||
      !same(current.generatedOutputs, decision.generatedOutputs) ||
      !same(current.constraints, decision.constraints) ||
      !same(current.reviewReferences, decision.reviewReferences)) {
    return validation('Current Room, scale, profile, package, or placement inputs do not reproduce the proposal')
  }
  const replayed = await reproducePlacementDecision(envelope, { catalogPackage: strobePackage })
  if (!replayed.outputs || replayed.inputDigest !== decision.inputDigest ||
      !same(replayed.outputs, decision.acceptedOutputs) || !same(replayed.findings, decision.findings)) {
    return validation(replayed.findings[0]?.code ?? 'Placement snapshot replay failed')
  }

  const prefix = familyLabelPrefix(family)
  const usedLabels = new Set(floor.devices.map((device) => device.label))
  let sequence = 1
  const devices: Device[] = decision.devices.map((entry) => {
    while (usedLabels.has(`${prefix}-${String(sequence).padStart(2, '0')}`)) sequence++
    const label = `${prefix}-${String(sequence).padStart(2, '0')}`
    usedLabels.add(label)
    const at = { x: Number(entry.acceptedPlan.x), y: Number(entry.acceptedPlan.y) }
    if (!Number.isFinite(at.x) || !Number.isFinite(at.y) || !same(canonicalPoint(at), entry.acceptedPlan)) {
      return validation('Placement device coordinates cannot be converted exactly')
    }
    return { id: entry.deviceId, label, kind: family, at, angle: 0, locked: false }
  })
  const pin = {
    packageId: published.id,
    revision: published.revision,
    digest: published.digest,
  }
  const existingPin = beforeEngineering.rulePackages.find((candidate) => candidate.packageId === pin.packageId)
  if (existingPin && !same(existingPin, pin)) {
    return validation('A different placement package revision is already pinned')
  }
  const expected = projectSchema.parse({
    ...before,
    floors: before.floors.map((candidate) => candidate.id === floor.id
      ? { ...candidate, devices: [...candidate.devices, ...devices] }
      : candidate),
    engineering: {
      ...beforeEngineering,
      rulePackages: existingPin ? beforeEngineering.rulePackages : [...beforeEngineering.rulePackages, pin],
      placementDecisions: [...beforeDecisions, envelope],
    },
  })
  if (!projectEqual(expected, after)) {
    return validation('Submitted project differs from the exact server-derived placement acceptance')
  }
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
  if (content.compatibilitySources === undefined) {
    for (const assertion of content.compatibility) {
      const exact = published.compatibility.find((candidate) =>
        candidate.id === assertion.id && candidate.revision === assertion.revision)
      if (!exact || !same(exact, assertion)) {
        throw new CatalogError('digest-conflict', 'digest-conflict: Selected compatibility assertion differs from the pinned package')
      }
    }
    return
  }
  if (content.compatibilitySources.length !== content.compatibility.length) {
    return validation('Compatibility assertion sources must align with every sealed assertion')
  }
  for (const [index, assertion] of content.compatibility.entries()) {
    const source = content.compatibilitySources[index]
    if (source.assertionId !== assertion.id || source.assertionRevision !== assertion.revision) {
      return validation('Compatibility assertion source does not match the sealed assertion')
    }
    const sourcePin = pins.find((candidate) => same(candidate, source.package))
    if (!sourcePin) return validation('Compatibility assertion source package is not pinned by the project')
    const sourcePackage = await load('catalog', sourcePin)
    if (sourcePackage.kind !== 'catalog') {
      return validation('Compatibility assertion source is not a catalog package')
    }
    const exact = sourcePackage.compatibility.find((candidate) =>
      candidate.id === assertion.id && candidate.revision === assertion.revision)
    if (!exact || !same(exact, assertion)) {
      throw new CatalogError('digest-conflict', 'digest-conflict: Selected compatibility assertion differs from its pinned source package')
    }
  }
}

type LoadPackage = (kind: PackageKind, pin: PackagePin) => Promise<PublishedPackage>

function sameSet(left: unknown[], right: unknown[]): boolean {
  return same(left.map(canonicalize).sort(), right.map(canonicalize).sort())
}

async function validateCalculationRun(
  envelope: SnapshotEnvelope<CalculationRun>,
  engineering: Engineering,
  load: LoadPackage,
  authority: { project: Project; actor: string },
): Promise<void> {
  const run = envelope.content
  if (run.createdBy !== authority.actor) return validation('Calculation run actor does not match the authenticated account')
  if (!run.ruleDefinitions.length) return validation('A calculation run requires at least one exact rule definition')

  const ruleDefinitions: RuleDefinition[] = []
  for (const pin of run.context.rulePackages) {
    if (!engineering.rulePackages.some((candidate) => same(candidate, pin))) {
      return validation('Calculation rule package is not pinned by the project')
    }
    const published = await load('rules', pin)
    if (published.kind !== 'rules') return validation('Calculation pin is not a rule package')
    ruleDefinitions.push(...(published as RulePackage).definitions)
  }
  for (const definition of run.ruleDefinitions) {
    const exact = ruleDefinitions.find((candidate) => candidate.id === definition.id &&
      candidate.revision === definition.revision && candidate.packageId === definition.packageId)
    if (!exact || !same(exact, definition) || await contentDigest(definition) !== definition.digest) {
      return validation('Calculation rule definition differs from its exact pinned package')
    }
  }
  const formulas = run.ruleDefinitions.map((definition) => `${definition.operation}@${definition.operationVersion}`)
  if (!same(run.formulaIds, formulas) || !sameSet(run.context.operationVersions, [...new Set(formulas)])) {
    return validation('Calculation operation versions do not match the pinned definitions')
  }

  const catalogPackages: CatalogPackage[] = []
  for (const pin of run.context.catalogPackages) {
    if (!engineering.catalogPackages.some((candidate) => same(candidate, pin))) {
      return validation('Calculation catalog package is not pinned by the project')
    }
    const published = await load('catalog', pin)
    if (published.kind !== 'catalog') return validation('Calculation pin is not a catalog package')
    catalogPackages.push(published)
  }
  const models = catalogPackages.flatMap((published) => published.models)
  const facts = models.flatMap((model) => model.facts)
  const sources = catalogPackages.flatMap((published) => published.sources)
  const assertions = catalogPackages.flatMap((published) => published.compatibility)
  for (const fact of run.sourceFacts) {
    const exact = facts.find((candidate) => candidate.id === fact.id && candidate.revision === fact.revision)
    if (!exact || !same(exact, fact)) return validation('Calculation source fact differs from its exact pinned package')
  }
  if (!sameSet(run.context.facts, run.sourceFacts.map((fact) => ({ id: fact.id, revision: fact.revision })))) {
    return validation('Calculation fact references do not match the saved source snapshots')
  }
  const expectedModels = run.sourceFacts.map((fact) => {
    const model = models.find((candidate) => candidate.id === fact.subjectId &&
      candidate.facts.some((candidateFact) => candidateFact.id === fact.id && candidateFact.revision === fact.revision))
    if (!model) return validation('Calculation model reference is unavailable')
    return { id: model.id, revision: model.revision }
  })
  const distinctModels = expectedModels.filter((model, index) => expectedModels.findIndex((candidate) =>
    same(candidate, model)) === index)
  if (!sameSet(run.context.models, distinctModels)) {
    return validation('Calculation model references do not match the source snapshots')
  }
  const expectedSources: string[] = []
  for (const fact of run.sourceFacts) {
    if (!fact.source) return validation('Calculation source fact has no source')
    const source = sources.find((candidate) => candidate.id === fact.source!.documentId &&
      candidate.revision === fact.source!.revision)
    if (!source || await contentDigest(source) !== fact.source.digest) {
      return validation('Calculation source document differs from the fact reference')
    }
    if (!expectedSources.includes(fact.source.digest)) expectedSources.push(fact.source.digest)
  }
  if (!sameSet(run.context.sources, expectedSources)) {
    return validation('Calculation source references do not match the source snapshots')
  }
  for (const reference of run.context.assertions) {
    if (!assertions.some((assertion) => assertion.id === reference.id && assertion.revision === reference.revision)) {
      return validation('Calculation compatibility assertion is unavailable')
    }
  }
  for (const reference of run.context.selections) {
    const selection = engineering.selections.find((candidate) => candidate.content.selectionId === reference.selectionId)
    if (!selection || selection.digest !== reference.digest) {
      return validation('Calculation selection reference does not match saved evidence')
    }
    await load('catalog', selection.content.package)
  }
  for (const input of Object.values(run.inputs)) {
    if (input.factId && !run.sourceFacts.some((fact) => fact.id === input.factId)) {
      return validation('Calculation input source is not included in the source snapshots')
    }
  }
  for (const definition of run.ruleDefinitions) {
    if (definition.sourceFactIds.some((id) => !run.sourceFacts.some((fact) => fact.id === id))) {
      return validation('Calculation rule source is not included in the source snapshots')
    }
  }
  for (const fact of run.sourceFacts) {
    const groups = (run.context.settingGroups ?? []).filter((group) => group.modelId === fact.subjectId)
    for (const [key, value] of Object.entries(fact.conditions ?? {})) {
      const matches = groups.length
        ? groups.some((group) => group.settings[key] === value)
        : run.context.settings[key] === value
      if (!matches) return validation('Calculation settings do not match source-fact conditions')
    }
  }

  const projectEngineering = authority.project.engineering as Engineering | undefined
  if (!same(run.context.codeProfile, projectEngineering?.codeProfile ?? null)) {
    return validation('Calculation code profile differs from the current project')
  }
  for (const reference of run.context.assignments) {
    const device = authority.project.floors.flatMap((floor) => floor.devices).find((candidate) => candidate.id === reference.id)
    if (!device || await contentDigest(device) !== reference.digest) {
      return validation('Calculation device assignment is not current')
    }
  }
  for (const reference of run.context.routes) {
    const route = authority.project.floors.flatMap((floor) => floor.routes).find((candidate) => candidate.id === reference.id)
    if (!route || await contentDigest(route) !== reference.digest) {
      return validation('Calculation route is not current')
    }
  }
  for (const reference of run.context.calibration) {
    const floor = authority.project.floors.find((candidate) => candidate.id === reference.id)
    const projection = floor && { id: floor.id, scale: floor.scale, details: floor.details ?? [] }
    if (!projection || await contentDigest(projection) !== reference.digest) {
      return validation('Calculation calibration is not current')
    }
  }

  const replayed = await reproduceCalculationRun(envelope)
  if (replayed.inputDigest !== run.inputDigest ||
      !same(run.outputs, replayed.outputs) || !same(run.findings, replayed.findings)) {
    return validation('Calculation inputs, outputs or findings do not match canonical reproduction')
  }
  const reviewReferences = [...new Set(replayed.findings.flatMap((finding) => finding.reviewReferences))]
  if (!same(run.reviewReferences, reviewReferences)) {
    return validation('Calculation review references do not match canonical findings')
  }
}

export async function validateEquipmentAcceptance(
  beforeValue: Project,
  afterValue: Project,
  intent: EquipmentIntent,
  catalog: EngineeringCatalog,
  actor: string,
  revision: number,
): Promise<string[]> {
  if (!Number.isSafeInteger(revision) || revision < 1) {
    return validation('Equipment acceptance requires a positive existing-project revision')
  }
  const parsedIntent = equipmentIntentSchema.safeParse(intent)
  const beforeResult = projectSchema.safeParse(beforeValue)
  const afterResult = projectSchema.safeParse(afterValue)
  if (!parsedIntent.success || !beforeResult.success || !afterResult.success) {
    return validation('Equipment acceptance requires strict valid intent and projects')
  }
  if (parsedIntent.data.baseRevision !== revision ||
      ('kind' in parsedIntent.data && parsedIntent.data.kind === 'equipment' &&
        parsedIntent.data.candidate.baseRevision !== parsedIntent.data.baseRevision)) {
    throw new CatalogError('revision-conflict', 'revision-conflict: Equipment base revision changed')
  }
  if (await candidateDigest(parsedIntent.data.candidate) !== parsedIntent.data.candidateDigest) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Equipment candidate digest does not match its content')
  }
  const before = beforeResult.data
  const after = afterResult.data
  if (before.id !== after.id) return validation('Equipment acceptance cannot change project identity')
  if (await verifyEngineeringIntegrity(before.engineering).then((items) => items.length)) {
    return validation('Equipment acceptance requires a clean stored engineering base')
  }
  const candidate = parsedIntent.data.candidate
  if (!candidate.panel) return validation('Equipment acceptance requires a selected exact panel')

  // Load exact installed packages (authoritative).
  const loadPackage = async (pin: { packageId: string; revision: number; digest: string }) => {
    let published: PublishedPackage
    try {
      published = catalog.getPackage('catalog', pin.packageId, pin.revision)
    } catch {
      throw new CatalogError('source-unavailable', 'source-unavailable: Exact equipment package is unavailable')
    }
    if (published.kind !== 'catalog' || published.digest !== pin.digest) {
      throw new CatalogError('digest-conflict', 'digest-conflict: Equipment package pin differs from the installed package')
    }
    // Deviation from the plan: the digest is computed over content without the
    // digest field, so it must be stripped before recomputation.
    const { digest, ...withoutDigest } = published
    if (await contentDigest(withoutDigest) !== digest) {
      throw new CatalogError('digest-conflict', 'digest-conflict: Equipment package content does not match its digest')
    }
    return published as CatalogPackage
  }

  if ('kind' in parsedIntent.data && parsedIntent.data.kind === 'equipment') {
    const wizard = parsedIntent.data
    const beforeEngineering = parse(before.engineering)
    const afterEngineering = parse(after.engineering)
    if (afterEngineering.calculationRuns.length > beforeEngineering.calculationRuns.length) {
      return validation('Wizard acceptance cannot create calculation runs')
    }
    const packages: CatalogPackage[] = [await loadPackage(wizard.candidate.panel!.package)]
    for (const group of wizard.candidate.groups) packages.push(await loadPackage(group.package))
    let expected: Project
    try {
      expected = (await applyEquipmentCandidate({
        project: before,
        candidate: wizard.candidate,
        packages,
        actor,
        identities: {
          selectionIdentities: wizard.selectionIdentities,
          candidateTimestamp: wizard.candidateTimestamp,
        },
      })).project
    } catch (error) {
      if (error instanceof CatalogError) throw error
      const message = equipmentValidationMessage(error)
      if (message === undefined) throw error
      return validation(message)
    }
    if (!projectEqual(expected, after)) {
      return validation('Submitted project differs from the exact server-derived wizard equipment acceptance')
    }
    const afterIds = new Set(afterEngineering.selections.map((selection) => selection.content.selectionId))
    const expectedTargets = new Set([
      before.id,
      ...wizard.candidate.groups.flatMap((group) => group.deviceIds),
    ])
    const superseded = beforeEngineering.selections.filter((selection) =>
      !afterIds.has(selection.content.selectionId))
    for (const selection of superseded) {
      const key = selection.content.target.kind === 'worksheet' ? before.id : selection.content.target.id
      if (!expectedTargets.has(key)) {
        return validation('Wizard acceptance can only supersede selections for its exact targets')
      }
    }
    return superseded.map((selection) => selection.content.selectionId)
  }

  const panelPkg = await loadPackage(candidate.panel.package)
  const panel = panelPkg.models.find((model) =>
    model.id === candidate.panel!.modelId && model.revision === candidate.panel!.modelRevision)
  if (!panel) return validation('Selected panel model revision is not in the installed package')

  // Expected field-level results, computed server-side only from installed evidence.
  const expectedWorksheet: Record<string, unknown> = { ...(before.worksheet ?? {}) }
  const panelMappings = resolveModelFacts(panel, {}, 'worksheet')
  for (const { fact, path } of panelMappings) {
    expectedWorksheet[path] = new Decimal(fact.value!).toNumber()
  }
  if (panelMappings.length) {
    const first = panelMappings[0].fact
    const source = panelPkg.sources.find((candidateSource) =>
      candidateSource.id === first.source?.documentId && candidateSource.revision === first.source.revision)
    if (source) {
      expectedWorksheet.source = `${panel.manufacturer} ${panel.model} rev ${panel.revision} · ${source.documentNumber} ${source.revision} · ${Object.entries(first.locator ?? {}).filter((entry) => entry[1] !== null).map(([key, value]) => `${key}=${value}`).join(';')}`
    }
  }

  const beforeDevices = new Map(before.floors.flatMap((floor) => floor.devices.map((device) => [device.id, device])))
  const membership = new Set<string>()
  const expectedLoads = new Map<string, Record<string, unknown>>()
  const groupAssertionIds = new Map<string, string[]>()
  for (const group of candidate.groups) {
    const pkg = await loadPackage(group.package)
    const model = pkg.models.find((candidateModel) =>
      candidateModel.id === group.modelId && candidateModel.revision === group.modelRevision)
    if (!model) return validation('Selected device model revision is not in the installed package')
    const evaluation = evaluateGroup(pkg, panel, group)
    if (evaluation.state !== 'compatible' || !evaluation.assertionIds.length) {
      return validation(`Equipment group ${group.id} failed final compatibility validation (${evaluation.state})`)
    }
    groupAssertionIds.set(group.id, evaluation.assertionIds)
    for (const id of group.deviceIds) {
      const device = beforeDevices.get(id)
      if (!device) return validation('Equipment target device is not present in the stored project')
      if (membership.has(id)) return validation('A device can belong to only one equipment group')
      membership.add(id)
      const nextLoad: Record<string, unknown> = { ...(device.load ?? {}) }
      let label: string | undefined
      for (const { fact, path } of evaluation.mappings) {
        nextLoad[path] = new Decimal(fact.value!).toNumber()
        const source = pkg.sources.find((candidateSource) =>
          candidateSource.id === fact.source?.documentId && candidateSource.revision === fact.source.revision)
        if (!source || !fact.locator) return validation('Applied fact lacks an exact source or pinpoint')
        label = `${model.manufacturer} ${model.model} rev ${model.revision} · ${source.documentNumber} ${source.revision} · ${Object.entries(fact.locator).filter((entry) => entry[1] !== null).map(([key, value]) => `${key}=${value}`).join(';')}`
      }
      if (label) nextLoad.source = label
      expectedLoads.set(id, nextLoad)
    }
  }

  // New selections must be exactly one per target with matching model/compatibility/previous values.
  const beforeEngineering = parse(before.engineering)
  const afterEngineering = parse(after.engineering)
  const beforeIds = new Set(beforeEngineering.selections.map((selection) => selection.content.selectionId))
  const afterIds = new Set(afterEngineering.selections.map((selection) => selection.content.selectionId))
  const newSelections = afterEngineering.selections.filter(
    (selection) => !beforeIds.has(selection.content.selectionId))
  const expectedTargets = new Set<string>([...expectedLoads.keys()])
  if (panelMappings.length) expectedTargets.add(before.id)
  if (newSelections.length !== expectedTargets.size) {
    return validation('Equipment acceptance must add exactly one sealed selection per affected target')
  }
  const seenTargets = new Set<string>()
  for (const envelope of newSelections) {
    const content = envelope.content
    if (content.appliedBy !== actor) return validation('Equipment selection actor is not authoritative')
    const key = content.target.kind === 'worksheet' ? before.id : content.target.id
    if (!expectedTargets.has(key) || seenTargets.has(key)) {
      return validation('Equipment selection targets do not match the candidate exactly')
    }
    seenTargets.add(key)
    if (content.target.kind === 'worksheet') {
      if (content.model.id !== panel.id || content.model.revision !== panel.revision) {
        return validation('Worksheet selection does not reference the candidate panel')
      }
      const expectedPaths = new Set(panelMappings.map((mapping) => mapping.path))
      if (!samePaths(content.appliedFields.map((field) => field.path), expectedPaths)) {
        return validation('Worksheet applied fields do not match the exact panel evidence')
      }
      continue
    }
    const group = candidate.groups.find((candidateGroup) => candidateGroup.deviceIds.includes(content.target.id))
    if (!group) return validation('Device selection does not belong to any candidate group')
    if (content.model.id !== group.modelId || content.model.revision !== group.modelRevision) {
      return validation('Device selection does not reference the candidate group model')
    }
    const assertionIds = groupAssertionIds.get(group.id)!
    if (!same([...content.compatibility.map((assertion) => assertion.id)].sort(), [...assertionIds].sort())) {
      return validation('Device selection compatibility evidence does not match the final group evaluation')
    }
    const expectedPaths = new Set(
      resolveModelFacts(content.model, group.settings, 'device').map((mapping) => mapping.path),
    )
    if (!samePaths(content.appliedFields.map((field) => field.path), expectedPaths)) {
      return validation('Device applied fields do not match the exact group evidence')
    }
    const device = beforeDevices.get(content.target.id)!
    for (const field of content.appliedFields) {
      const previous = (device.load as Record<string, unknown> | undefined)?.[field.path]
      const expected = previous === undefined || previous === null ? null : String(previous)
      if (field.previousValue !== expected) {
        return validation('Selection previous-value evidence does not match the stored project')
      }
    }
  }

  // Whole-project structural equality with the server-derived expectation. The
  // engineering bytes are taken from the submitted project: selections/runs carry
  // client-generated UUIDs and timestamps already validated field-by-field above
  // and by validateEngineeringTransition; every other byte must match exactly.
  const expected = projectSchema.parse({
    ...before,
    worksheet: Object.keys(expectedWorksheet).length ? expectedWorksheet : before.worksheet,
    floors: before.floors.map((floor) => ({
      ...floor,
      devices: floor.devices.map((device) =>
        expectedLoads.has(device.id) ? { ...device, load: expectedLoads.get(device.id) } : device),
    })),
    engineering: after.engineering,
  })
  if (!projectEqual(expected, after)) {
    return validation('Submitted project differs from the exact server-derived equipment acceptance')
  }

  // A re-Apply may supersede only selections whose targets this acceptance applies.
  const superseded = beforeEngineering.selections.filter(
    (selection) => !afterIds.has(selection.content.selectionId))
  for (const selection of superseded) {
    const key = selection.content.target.kind === 'worksheet' ? before.id : selection.content.target.id
    if (!expectedTargets.has(key)) {
      return validation('Equipment acceptance can only supersede selections for the targets it applies')
    }
  }
  return superseded.map((selection) => selection.content.selectionId)
}

export async function validateSurveyAcceptance(
  beforeValue: Project,
  afterValue: Project,
  intent: SurveyIntent,
  catalog: EngineeringCatalog,
  actor: string,
  revision: number,
): Promise<void> {
  if (!Number.isSafeInteger(revision) || revision < 1) {
    return validation('Survey acceptance requires a positive existing-project revision')
  }
  const parsedIntent = surveyIntentSchema.safeParse(intent)
  const beforeResult = projectSchema.safeParse(beforeValue)
  const afterResult = projectSchema.safeParse(afterValue)
  if (!parsedIntent.success || !beforeResult.success || !afterResult.success) {
    return validation('Survey acceptance requires strict valid intent and projects')
  }
  if (parsedIntent.data.baseRevision !== revision) {
    throw new CatalogError('revision-conflict', 'revision-conflict: Survey base revision changed')
  }
  const before = beforeResult.data
  const after = afterResult.data
  if (before.id !== after.id) return validation('Survey acceptance cannot change project identity')
  if (await verifySurveyIntegrity(before.survey).then((items) => items.length)) {
    return validation('Survey acceptance requires a clean stored survey base')
  }
  if (await verifySurveyIntegrity(after.survey).then((items) => items.length)) {
    return validation('Submitted survey evidence failed integrity verification')
  }
  const beforeDevices = before.survey?.devices ?? []
  const beforePathways = before.survey?.pathways ?? []
  const afterDevices = after.survey?.devices ?? []
  const afterPathways = after.survey?.pathways ?? []
  for (const [index, record] of beforeDevices.entries()) {
    if (!same(afterDevices[index], record)) {
      return validation('Historical survey device records are immutable and must remain ordered')
    }
  }
  for (const [index, record] of beforePathways.entries()) {
    if (!same(afterPathways[index], record)) {
      return validation('Historical survey pathway records are immutable and must remain ordered')
    }
  }
  const newDevices = afterDevices.slice(beforeDevices.length)
  const newPathways = afterPathways.slice(beforePathways.length)
  if (!newDevices.length && !newPathways.length) {
    return validation('Survey acceptance must append at least one record')
  }
  const floors = new Map(before.floors.map((floor) => [floor.id, floor]))
  const numeric = (value: { x: string; y: string }, floor: { width: number; height: number }) => {
    const at = { x: Number(value.x), y: Number(value.y) }
    if (!Number.isFinite(at.x) || !Number.isFinite(at.y) ||
        at.x < 0 || at.y < 0 || at.x > floor.width || at.y > floor.height ||
        !same(canonicalPoint(at), value)) {
      return validation('Survey coordinates cannot be converted exactly')
    }
    return at
  }
  const catalogModelChecks: { package: PackagePin; modelId: string; modelRevision: number }[] = []
  for (const envelope of newDevices) {
    const record = envelope.content
    if (record.capturedBy !== actor) return validation('Survey record actor is not authoritative')
    if (record.baseRevision !== revision) return validation('Survey record base revision is not current')
    const floor = floors.get(record.floorId)
    if (!floor) return validation('Survey record floor is not present in the stored project')
    if (!floor.scale || floor.scale.confirmed === false) {
      return validation('Survey capture requires a calibrated floor')
    }
    numeric(record.at, floor)
    if (record.supersedes !== null &&
        !beforeDevices.some((prior) => prior.content.recordId === record.supersedes)) {
      return validation('Survey record supersedes a record that is not in the stored project')
    }
    if (record.catalogModel) catalogModelChecks.push(record.catalogModel)
  }
  for (const envelope of newPathways) {
    const record = envelope.content
    if (record.capturedBy !== actor) return validation('Survey record actor is not authoritative')
    if (record.baseRevision !== revision) return validation('Survey record base revision is not current')
    const floor = floors.get(record.floorId)
    if (!floor) return validation('Survey record floor is not present in the stored project')
    if (!floor.scale || floor.scale.confirmed === false) {
      return validation('Survey capture requires a calibrated floor')
    }
    for (const point of record.points) numeric(point, floor)
    if (record.supersedes !== null &&
        !beforePathways.some((prior) => prior.content.recordId === record.supersedes)) {
      return validation('Survey record supersedes a record that is not in the stored project')
    }
  }
  for (const link of catalogModelChecks) {
    let published: PublishedPackage
    try {
      published = catalog.getPackage('catalog', link.package.packageId, link.package.revision)
    } catch {
      throw new CatalogError('source-unavailable', 'source-unavailable: Exact survey catalog package is unavailable')
    }
    if (published.kind !== 'catalog' || published.digest !== link.package.digest) {
      throw new CatalogError('digest-conflict', 'digest-conflict: Survey catalog package pin differs from the installed package')
    }
    // Mirrors the equipment validator: package digests are computed over
    // digest-less content, so the digest field is stripped before recomputation.
    const { digest, ...withoutDigest } = published
    if (await contentDigest(withoutDigest) !== digest) {
      throw new CatalogError('digest-conflict', 'digest-conflict: Survey catalog package content does not match its digest')
    }
    if (!published.models.some((model) =>
      model.id === link.modelId && model.revision === link.modelRevision)) {
      return validation('Survey catalog model revision is not in the installed package')
    }
  }
  const afterSurvey = after.survey ?? { devices: [], pathways: [] }
  if (await surveyDigest(afterSurvey) !== parsedIntent.data.surveyDigest) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Survey section digest does not match the survey intent')
  }
  const expected = projectSchema.parse({ ...before, survey: after.survey })
  if (!projectEqual(expected, after)) {
    return validation('Submitted project differs from the exact server-derived survey acceptance')
  }
}
