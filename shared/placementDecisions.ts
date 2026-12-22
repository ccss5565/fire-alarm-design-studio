import { canonicalize, contentDigest } from './canonical.ts'
import type { NacRouteBinding } from './acceptance.ts'
import { configurationConditions, type CatalogPackage, type EquipmentModel, type Fact } from './catalog.ts'
import {
  projectSchema,
  uid,
  type Device,
  type Floor,
  type Point,
  type Project,
  type Route,
} from './design.ts'
import {
  integrityFinding,
  sealSnapshot,
  verifySnapshot,
  type Engineering,
  type IntegrityFinding,
  type SnapshotEnvelope,
} from './engineering.ts'
import { activeScale } from './scales.ts'
import { routeMembershipDigest } from './wizardElectrical.ts'
import { fieldAliases, type ConfiguredEquipmentCandidate } from './equipment.ts'
import {
  anyPlacementProposalSchema,
  canonicalPoint,
  generatePlacement,
  generationDetectedRoomSchema,
  generationRequirementSemanticsValid,
  geometryConfirmationDigest,
  modifySmokeGrid,
  placementCanonicalInput,
  placementDecisionInputDigest,
  placementDecisionSchema,
  placementDecisionSnapshotSchema,
  placementDecisionV2Schema,
  placementDecisionV2SnapshotSchema,
  placementDecisionV3Schema,
  placementDecisionV3SnapshotSchema,
  placementProposalSchema,
  v2ApplicableEvidenceMatches,
  v2GeometryRoomShape,
  type AnyPlacementDecision,
  type AnyPlacementProposal,
  type CanonicalPoint,
  type EquipmentSelectionBinding,
  type GenerationEquipmentBinding,
  type PlacementCatalogModelPin,
  type PlacementDecision,
  type PlacementDecisionV2,
  type PlacementDecisionV3,
  type PlacementFamily,
  type PlacementFinding,
  type PlacementOutputs,
  type PlacementProposal,
} from './placement.ts'
import {
  verifyGenerationIdentityAllocation,
  type GenerationIdentityAllocation,
} from './generationIdentity.ts'
import {
  GRID_PLACEMENT_OPERATIONS,
  placementOperationSchema,
} from './rules.ts'

export type PlacementCatalogContext = { catalogPackage?: CatalogPackage | null }

export function familyLabelPrefix(family: PlacementFamily): 'S' | 'H' | 'V' | 'HS' | 'F' | 'M' | 'P' {
  return family
}

async function resolveStrobeModel(
  pin: PlacementCatalogModelPin,
  context: PlacementCatalogContext | undefined,
): Promise<(PlacementCatalogModelPin & { model: EquipmentModel }) | null> {
  const pkg = context?.catalogPackage
  if (!pkg) return null
  if (pkg.id !== pin.package.packageId || pkg.revision !== pin.package.revision ||
      pkg.digest !== pin.package.digest || await contentDigest(pkg) !== pkg.digest) {
    throw new Error('The pinned strobe catalog package differs from the installed package.')
  }
  const model = pkg.models.find((candidate) =>
    candidate.id === pin.modelId && candidate.revision === pin.modelRevision)
  if (!model) throw new Error('The pinned catalog model is not in the installed package.')
  return { package: pin.package, modelId: pin.modelId, modelRevision: pin.modelRevision, model }
}

export type PlacementAcceptanceIntent = {
  decisionId: string
  proposalId: string
  baseRevision: number
  inputDigest: string
  decisionDigest: string
}

export type PlacementReplayMode =
  | 'catalog-regenerated'
  | 'legacy-accepted-output'
  | 'sealed-resolved-configuration'
  | 'sealed-generation-evidence'

export type PlacementReplay = {
  outputs: PlacementOutputs | null
  findings: (PlacementFinding | IntegrityFinding)[]
  inputDigest: string
  mode: PlacementReplayMode | null
}

function same(left: unknown, right: unknown): boolean {
  return canonicalize(left) === canonicalize(right)
}

export async function sealPlacementDecision(
  content: PlacementDecision,
): Promise<SnapshotEnvelope<PlacementDecision>> {
  return placementDecisionSnapshotSchema.parse(await sealSnapshot(placementDecisionSchema.parse(content)))
}

export async function sealPlacementDecisionV2(
  content: PlacementDecisionV2,
): Promise<SnapshotEnvelope<PlacementDecisionV2>> {
  return placementDecisionV2SnapshotSchema.parse(await sealSnapshot(placementDecisionV2Schema.parse(content)))
}

export async function sealPlacementDecisionV3(
  content: PlacementDecisionV3,
): Promise<SnapshotEnvelope<PlacementDecisionV3>> {
  return placementDecisionV3SnapshotSchema.parse(await sealSnapshot(placementDecisionV3Schema.parse(content)))
}

function blocked(inputDigest: string, code: string, message: string): PlacementReplay {
  return { outputs: null, findings: [integrityFinding(code, message)], inputDigest, mode: null }
}

async function savedInputDigest(content: unknown): Promise<string> {
  try {
    return await placementDecisionInputDigest(content as AnyPlacementDecision)
  } catch {
    return ''
  }
}

function numericPoint(point: CanonicalPoint): Point {
  const converted = { x: Number(point.x), y: Number(point.y) }
  if (!Number.isFinite(converted.x) || !Number.isFinite(converted.y) ||
      converted.x < 0 || converted.y < 0 || converted.x > 10000 || converted.y > 10000 ||
      !same(canonicalPoint(converted), point)) {
    throw new Error('A saved placement coordinate cannot be converted exactly.')
  }
  return converted
}

function replayInputs(decision: AnyPlacementDecision): { floor: Floor; room: Route } {
  if (decision.acceptedRevision < 2) throw new Error('Accepted placement revision is invalid.')
  const points = decision.geometry.polygon.map(numericPoint)
  const scale = {
    a: numericPoint(decision.scale.a),
    b: numericPoint(decision.scale.b),
    feet: Number(decision.scale.feet),
    confirmed: true as const,
    ...(decision.scale.reference === null ? {} : { reference: decision.scale.reference }),
  }
  if (!Number.isFinite(scale.feet) || scale.feet <= 0 || scale.feet > 100000) {
    throw new Error('A saved placement scale cannot be converted exactly.')
  }
  const room: Route = {
    id: decision.roomId,
    label: 'Saved placement Room',
    locked: false,
    kind: 'Room',
    points,
    geometryConfirmation: {
      polygonDigest: decision.geometry.polygonDigest,
      confirmedAt: decision.generatedAt,
      confirmedBy: decision.generatedBy,
    },
  }
  const exitDoorRoutes: Route[] = (decision.exitDoors ?? []).map((door) => ({
    id: door.id,
    label: 'Saved placement Door',
    locked: false,
    kind: 'Door',
    points: door.points.map(numericPoint),
  }))
  const floor: Floor = {
    id: decision.floorId,
    name: 'Saved placement floor',
    base: 'blank',
    width: 10000,
    height: 10000,
    scale,
    devices: [],
    routes: [room, ...exitDoorRoutes],
  }
  const replayProject: Project = {
    id: decision.decisionId,
    schema: 1,
    name: 'Saved placement replay',
    address: '',
    jurisdiction: '',
    occupancy: '',
    work: 'New construction',
    sources: [],
    floors: [floor],
  }
  const parsed = projectSchema.safeParse(replayProject)
  if (!parsed.success) throw new Error('Saved placement geometry or scale is not a valid project snapshot.')
  return { floor: parsed.data.floors[0], room: parsed.data.floors[0].routes[0] }
}

async function regenerateDecision(
  decision: PlacementDecision,
  context?: PlacementCatalogContext,
): Promise<PlacementProposal | null> {
  const { floor, room } = replayInputs(decision)
  const strobe = decision.operation === 'wall-strobe-coverage' || decision.operation === 'ceiling-strobe-coverage'
  let catalogModel: (PlacementCatalogModelPin & { model: EquipmentModel }) | undefined
  if (strobe) {
    if (!decision.catalogModel) throw new Error('Saved strobe placement lacks its catalog model pin.')
    const resolved = await resolveStrobeModel(decision.catalogModel, context)
    if (!resolved) return null
    catalogModel = resolved
  }
  const generated = await generatePlacement({
    baseRevision: decision.acceptedRevision - 1,
    floor,
    room,
    evidence: {
      package: decision.package,
      comparisons: decision.reviewEvidence.comparisons,
      reviews: decision.reviewEvidence.reviews,
    },
    codeProfile: decision.codeProfile,
    ceiling: decision.ceiling ?? 'flat-smooth-unobstructed',
    family: decision.family ?? 'S',
    ...(catalogModel ? { catalogModel } : {}),
    ...(decision.sleepingArea !== undefined ? { sleepingArea: decision.sleepingArea } : {}),
    proposalId: decision.proposalId,
    generatedAt: decision.generatedAt,
    generatedBy: decision.generatedBy,
  })
  if (generated.kind !== 'proposal') throw new Error('Saved placement inputs cannot regenerate a proposal.')
  if (!same(placementCanonicalInput(decision), placementCanonicalInput(generated)) ||
      decision.inputDigest !== generated.inputDigest ||
      !same(decision.generatedOutputs, generated.generatedOutputs) ||
      !same(decision.reviewReferences, generated.reviewReferences)) {
    throw new Error('Saved placement inputs or generated outputs differ from canonical replay.')
  }
  return generated
}

function deviceLinksMatch(content: AnyPlacementDecision): boolean {
  return content.devices.length === content.acceptedOutputs.points.length &&
    content.devices.every((device, index) => {
      const point = content.acceptedOutputs.points[index]
      return device.proposalPointId === point.proposalPointId && same(device.acceptedPlan, point.plan)
    })
}

async function reproducePlacementDecisionV1(
  envelope: SnapshotEnvelope<PlacementDecision>,
  context?: PlacementCatalogContext,
): Promise<PlacementReplay> {
  const content = envelope?.content
  if (content && (!(placementOperationSchema.options as readonly string[]).includes(String(content.operation)) ||
      content.operationVersion !== 1 || content.algorithmVersion !== 1)) {
    return blocked(
      await savedInputDigest(content),
      'unsupported-operation-version',
      'A saved placement uses an unsupported operation or algorithm version.',
    )
  }
  const parsed = placementDecisionSnapshotSchema.safeParse(envelope)
  if (!parsed.success) {
    return blocked(
      await savedInputDigest(content),
      'engineering-schema-invalid',
      'Saved placement evidence does not match the strict schema.',
    )
  }
  const saved = parsed.data
  const integrity = await verifySnapshot(saved)
  const inputDigest = await savedInputDigest(saved.content)
  if (!integrity.valid) return blocked(inputDigest, integrity.finding!.code, integrity.finding!.explanation)
  if (inputDigest !== saved.content.inputDigest) {
    return blocked(inputDigest, 'input-digest-mismatch', 'Saved placement inputs differ from their digest.')
  }
  try {
    const generated = await regenerateDecision(saved.content, context)
    if (generated === null) {
      if (saved.content.modifications.length || !deviceLinksMatch(saved.content)) {
        return blocked(inputDigest, 'replay-mismatch', 'Saved placement device links differ from the accepted coordinates.')
      }
      return {
        outputs: saved.content.acceptedOutputs, findings: saved.content.findings, inputDigest,
        mode: 'legacy-accepted-output',
      }
    }
    const modified = saved.content.modifications.length
      ? modifySmokeGrid(generated, saved.content.modifications)
      : generated
    if (!modified.acceptable || !same(modified.generatedOutputs, saved.content.generatedOutputs) ||
        !same(modified.outputs, saved.content.acceptedOutputs) ||
        !same(modified.modifications, saved.content.modifications) ||
        !same(modified.findings, saved.content.findings)) {
      return blocked(inputDigest, 'replay-mismatch', 'Replayed placement modifications or findings differ from the saved decision.')
    }
    if (!deviceLinksMatch(saved.content)) {
      return blocked(inputDigest, 'replay-mismatch', 'Saved placement device links differ from the accepted coordinates.')
    }
    return {
      outputs: saved.content.acceptedOutputs, findings: saved.content.findings, inputDigest,
      mode: 'catalog-regenerated',
    }
  } catch {
    return blocked(inputDigest, 'replay-mismatch', 'Saved placement evidence cannot be canonically reproduced.')
  }
}

async function reproducePlacementDecisionV2(
  envelope: SnapshotEnvelope<PlacementDecisionV2>,
): Promise<PlacementReplay> {
  const content = envelope?.content
  const parsed = placementDecisionV2SnapshotSchema.safeParse(envelope)
  if (!parsed.success) {
    return blocked(await savedInputDigest(content), 'engineering-schema-invalid', 'Saved version-2 placement evidence does not match its strict schema.')
  }
  const saved = parsed.data
  const inputDigest = await savedInputDigest(saved.content)
  const integrity = await verifySnapshot(saved)
  if (!integrity.valid) return blocked(inputDigest, integrity.finding!.code, integrity.finding!.explanation)
  const resolvedIntegrity = await verifySnapshot(saved.content.resolvedConfiguration)
  if (!resolvedIntegrity.valid) {
    return blocked(inputDigest, resolvedIntegrity.finding!.code, resolvedIntegrity.finding!.explanation)
  }
  if (inputDigest !== saved.content.inputDigest || saved.content.placementInputs.inputDigest !== inputDigest) {
    return blocked(inputDigest, 'input-digest-mismatch', 'Saved version-2 placement inputs differ from their digest.')
  }
  const selectionIds = saved.content.equipmentSelections.map((selection) => selection.selectionId)
  const selectionDigests = saved.content.equipmentSelections.map((selection) => selection.digest)
  if (new Set(selectionIds).size !== selectionIds.length || new Set(selectionDigests).size !== selectionDigests.length ||
      saved.content.equipmentSelections.length !== saved.content.devices.length ||
      saved.content.equipmentSelections.some((selection, index) =>
        selection.target.kind !== 'device' || selection.target.id !== saved.content.devices[index].deviceId)) {
    return blocked(inputDigest, 'replay-mismatch', 'Version-2 Equipment selection bindings do not exactly match the ordered generated devices.')
  }
  try {
    const { floor, room } = replayInputs(saved.content)
    if (!saved.content.catalogModel) throw new Error('Missing version-2 catalog model pin')
    const generated = await generatePlacement({
      baseRevision: saved.content.acceptedRevision - 1,
      floor,
      room,
      evidence: {
        package: saved.content.package,
        comparisons: saved.content.reviewEvidence.comparisons,
        reviews: saved.content.reviewEvidence.reviews,
      },
      codeProfile: saved.content.codeProfile,
      ceiling: saved.content.ceiling ?? 'flat-smooth-unobstructed',
      family: saved.content.family ?? 'HS',
      catalogModel: saved.content.catalogModel,
      algorithmVersion: 2,
      configuration: saved.content.configuration,
      resolvedConfiguration: saved.content.resolvedConfiguration,
      ...(saved.content.sleepingArea !== undefined ? { sleepingArea: saved.content.sleepingArea } : {}),
      proposalId: saved.content.proposalId,
      generatedAt: saved.content.generatedAt,
      generatedBy: saved.content.generatedBy,
    })
    if (generated.kind !== 'proposal' || generated.algorithmVersion !== 2 || saved.content.modifications.length ||
        !same(generated, saved.content.placementInputs) || generated.inputDigest !== inputDigest ||
        !deviceLinksMatch(saved.content)) {
      return blocked(inputDigest, 'replay-mismatch', 'Version-2 sealed evidence cannot reproduce the accepted placement outputs.')
    }
    return {
      outputs: saved.content.acceptedOutputs,
      findings: saved.content.findings,
      inputDigest,
      mode: 'sealed-resolved-configuration',
    }
  } catch {
    return blocked(inputDigest, 'replay-mismatch', 'Version-2 sealed placement evidence cannot be canonically reproduced.')
  }
}

function expectedGenerationBindings(
  proposal: Extract<AnyPlacementProposal, { algorithmVersion: 3 }>,
  deviceIds: string[],
): GenerationEquipmentBinding[] {
  const requirement = proposal.generation.requirements[0]
  const group = proposal.generation.equipment[0]
  return deviceIds.map((deviceId) => ({
    requirementId: requirement.requirementId,
    deviceId,
    package: group.package,
    modelId: group.model.id,
    modelRevision: group.model.revision,
    configuration: {
      id: group.configuration.id,
      revision: group.configuration.revision,
      digest: group.configuration.digest,
    },
    resolverDigest: group.digest,
    sourceReferences: requirement.finding.sourceReferences,
  }))
}

const generationMappingPaths = [
  'standby', 'alarm', 'aux', 'other', 'nacMa', 'slcMa', 'addresses',
  'coverage.visibleAreaSqFt', 'coverage.squareSideMax', 'mounting',
  'mounting.lensMin', 'mounting.lensMax', 'tone',
] as const
const generationDocumentaryQualifiers = new Set(['voltageRange', 'lights', 'roomShape', 'measurement'])

function generationMappingUnitAllowed(path: string, unit: string | null): boolean {
  if (unit === null) return false
  if (path === 'nacMa' || path === 'slcMa') return unit === 'mA' || unit === 'mA RMS'
  if (['standby', 'alarm', 'aux', 'other'].includes(path)) return unit === 'mA'
  if (path === 'coverage.visibleAreaSqFt') return unit === 'ft2' || unit === 'sq ft'
  if (path === 'coverage.squareSideMax') return unit === 'ft'
  if (path === 'mounting.lensMin' || path === 'mounting.lensMax') return unit === 'in'
  return true
}

function expectedGenerationMappings(
  proposal: Extract<AnyPlacementProposal, { algorithmVersion: 3 }>,
): { fact: Fact; path: string }[] | null {
  const group = proposal.generation.equipment[0]
  const conditions = configurationConditions(group.configuration)
  if (!conditions || group.findings.some((finding) => finding.blocking)) return null
  const requiredPath = proposal.family === 'V' || proposal.family === 'HS' ? 'nacMa' : 'slcMa'
  const candidates = new Map<string, Fact[]>()
  for (const fact of group.model.facts) {
    const path = fieldAliases[fact.fieldPath] ?? fact.fieldPath
    if (!(generationMappingPaths as readonly string[]).includes(path)) continue
    const factConditions = fact.conditions ?? {}
    const conditionsMatch = Object.entries(factConditions).every(([key, value]) =>
      Object.hasOwn(conditions, key) ? conditions[key] === value : generationDocumentaryQualifiers.has(key))
    const requiredMatches = path !== requiredPath || Object.entries(conditions)
      .every(([key, value]) => factConditions[key] === value)
    if (!conditionsMatch || !requiredMatches) continue
    const rows = candidates.get(path) ?? []
    rows.push(fact)
    candidates.set(path, rows)
  }
  const mappings: { fact: Fact; path: string }[] = []
  for (const path of generationMappingPaths) {
    const applicable = candidates.get(path) ?? []
    if (!applicable.length) {
      if (path === requiredPath) return null
      continue
    }
    if (applicable.length !== 1) return null
    const fact = applicable[0]
    if (!['source-checked', 'engineering-reviewed'].includes(fact.verification) || fact.value === null ||
        fact.unresolvedQuestions.length || !fact.source || !fact.locator || !generationMappingUnitAllowed(path, fact.unit)) {
      return null
    }
    mappings.push({ fact, path })
  }
  return mappings
}

async function generationEvidenceIntegrity(
  proposal: Extract<AnyPlacementProposal, { algorithmVersion: 3 }>,
): Promise<boolean> {
  try {
    const generation = proposal.generation
    if (generation.detection.detectionId !== generation.review.detectionId ||
        generation.review.detectionDigest !== generation.detection.digest ||
        generation.requirementIds.length !== 1 || generation.requirements.length !== 1 || generation.equipment.length !== 1) return false
    generationDetectedRoomSchema.parse(generation.detection)
    if (await contentDigest(generation.scale) !== generation.scale.digest) return false
    for (const requirement of generation.requirements) {
      if (await contentDigest(requirement) !== requirement.digest ||
          await contentDigest(requirement.definition) !== requirement.definition.digest) return false
    }
    if (!generationRequirementSemanticsValid(proposal)) return false
    const group = generation.equipment[0]
    const resolved = proposal.resolvedConfiguration
    if (await contentDigest(group) !== group.digest ||
        await contentDigest(group.configuration) !== group.configuration.digest ||
        await contentDigest({ content: resolved.content }) !== resolved.digest ||
        !proposal.catalogModel || !same(group.package, proposal.catalogModel.package) ||
        group.model.id !== proposal.catalogModel.modelId || group.model.revision !== proposal.catalogModel.modelRevision ||
        !same(group.package, resolved.content.package) || group.model.id !== resolved.content.modelId ||
        group.model.revision !== resolved.content.modelRevision ||
        !same(group.configuration, resolved.content.configuration) ||
        proposal.configuration.id !== group.configuration.id || proposal.configuration.revision !== group.configuration.revision ||
        proposal.configuration.digest !== group.configuration.digest ||
        !same(group.model.facts, resolved.content.facts) || !same(group.mappings, expectedGenerationMappings(proposal))) {
      return false
    }

    const polygon = generation.detection.polygon.map((point) => canonicalPoint({ x: Number(point.x), y: Number(point.y) }))
    if (polygon.length > 1 && same(polygon[0], polygon[polygon.length - 1])) polygon.pop()
    if (!same(polygon, proposal.geometry.polygon) ||
        await geometryConfirmationDigest(polygon.map((point) => ({ x: Number(point.x), y: Number(point.y) }))) !==
          proposal.geometry.polygonDigest) return false
    const numerator = Number(generation.scale.planFeetPerPdfPoint.numerator)
    const denominator = Number(generation.scale.planFeetPerPdfPoint.denominator)
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || numerator <= 0 || denominator <= 0) return false
    const expectedScale = {
      a: { x: '0', y: '0' }, b: canonicalPoint({ x: denominator / numerator, y: 0 }),
      feet: '1', confirmed: true, reference: `confirmed-scale:${generation.scale.digest}`,
    }
    return same(expectedScale, proposal.scale)
  } catch {
    return false
  }
}

async function reproducePlacementDecisionV3(
  envelope: SnapshotEnvelope<PlacementDecisionV3>,
): Promise<PlacementReplay> {
  const content = envelope?.content
  const parsed = placementDecisionV3SnapshotSchema.safeParse(envelope)
  if (!parsed.success) return blocked(await savedInputDigest(content), 'engineering-schema-invalid', 'Saved version-3 generation placement evidence does not match its strict schema.')
  const saved = parsed.data
  const inputDigest = await savedInputDigest(saved.content)
  const integrity = await verifySnapshot(saved)
  if (!integrity.valid) return blocked(inputDigest, integrity.finding!.code, integrity.finding!.explanation)
  const resolvedIntegrity = await verifySnapshot(saved.content.resolvedConfiguration)
  if (!resolvedIntegrity.valid) return blocked(inputDigest, resolvedIntegrity.finding!.code, resolvedIntegrity.finding!.explanation)
  if (inputDigest !== saved.content.inputDigest || saved.content.placementInputs.inputDigest !== inputDigest ||
      !await generationEvidenceIntegrity(saved.content.placementInputs)) {
    return blocked(inputDigest, 'input-digest-mismatch', 'Saved version-3 generation inputs differ from their retained evidence or digest.')
  }
  try {
    const allocation = await verifyGenerationIdentityAllocation({
      allocation: saved.content.generationIdentity, proposal: saved.content.placementInputs,
    })
    const expectedDevices = reconstructGenerationDevices(saved.content.placementInputs, allocation)
    if (!same(saved.content.generationDevices, expectedDevices.map((entry) => entry.device)) ||
        !same(saved.content.devices, expectedDevices.map(({ deviceId, proposalPointId, acceptedPlan }) => ({
          deviceId, proposalPointId, acceptedPlan,
        })))) {
      return blocked(inputDigest, 'replay-mismatch', 'Version-3 retained devices differ from independently reconstructed identities, angles, addresses, or loads.')
    }
  } catch {
    return blocked(inputDigest, 'replay-mismatch', 'Version-3 retained identity evidence cannot be independently verified.')
  }
  const expectedBindings = expectedGenerationBindings(
    saved.content.placementInputs, saved.content.devices.map((device) => device.deviceId),
  )
  if (!same(expectedBindings, saved.content.generationEquipment)) {
    return blocked(inputDigest, 'replay-mismatch', 'Version-3 generation equipment bindings differ from the retained requirement and resolver evidence.')
  }
  try {
    const { floor, room } = replayInputs(saved.content)
    const generated = await generatePlacement({
      baseRevision: saved.content.acceptedRevision - 1,
      floor, room,
      evidence: { package: saved.content.package, ...saved.content.reviewEvidence },
      codeProfile: saved.content.codeProfile,
      ceiling: saved.content.ceiling ?? 'flat-smooth-unobstructed',
      family: saved.content.family,
      catalogModel: saved.content.catalogModel,
      sleepingArea: saved.content.sleepingArea,
      proposalId: saved.content.proposalId,
      generatedAt: saved.content.generatedAt,
      generatedBy: saved.content.generatedBy,
      algorithmVersion: 3,
      configuration: saved.content.configuration,
      resolvedConfiguration: saved.content.resolvedConfiguration,
      generation: saved.content.generation,
    })
    if (generated.kind !== 'proposal' || generated.algorithmVersion !== 3 || saved.content.modifications.length ||
        !same(generated, saved.content.placementInputs) || generated.inputDigest !== inputDigest || !deviceLinksMatch(saved.content)) {
      return blocked(inputDigest, 'replay-mismatch', 'Version-3 sealed generation evidence cannot reproduce the accepted placement outputs.')
    }
    return { outputs: saved.content.acceptedOutputs, findings: saved.content.findings, inputDigest, mode: 'sealed-generation-evidence' }
  } catch {
    return blocked(inputDigest, 'replay-mismatch', 'Version-3 sealed generation evidence cannot be canonically reproduced.')
  }
}

export async function reproducePlacementDecision(
  envelope: SnapshotEnvelope<AnyPlacementDecision>,
  context?: PlacementCatalogContext,
): Promise<PlacementReplay> {
  if (envelope?.content?.algorithmVersion === 3) {
    return reproducePlacementDecisionV3(envelope as SnapshotEnvelope<PlacementDecisionV3>)
  }
  if (envelope?.content?.algorithmVersion === 2) {
    return reproducePlacementDecisionV2(envelope as SnapshotEnvelope<PlacementDecisionV2>)
  }
  return reproducePlacementDecisionV1(envelope as SnapshotEnvelope<PlacementDecision>, context)
}

function assertProposalMatchesGeneration(proposal: PlacementProposal, generated: PlacementProposal): void {
  if (!same(placementCanonicalInput(proposal), placementCanonicalInput(generated)) ||
      proposal.inputDigest !== generated.inputDigest ||
      !same(proposal.generatedOutputs, generated.generatedOutputs) ||
      !same(proposal.reviewReferences, generated.reviewReferences)) {
    throw new Error('The proposal inputs or generated grid are not current.')
  }
  const modified = proposal.modifications.length
    ? modifySmokeGrid(generated, proposal.modifications)
    : generated
  if (!modified.acceptable || !proposal.acceptable ||
      !same(proposal.outputs, modified.outputs) ||
      !same(proposal.modifications, modified.modifications) ||
      !same(proposal.findings, modified.findings)) {
    throw new Error('The proposal is not acceptable or does not match conservative Modify recalculation.')
  }
}

export type PlacementIntermediateDevice = {
  deviceId: string
  proposalPointId: string
  acceptedPlan: CanonicalPoint
  device: Device
}

function reconstructGenerationDevices(
  proposal: Extract<AnyPlacementProposal, { algorithmVersion: 3 }>,
  allocation: GenerationIdentityAllocation,
): PlacementIntermediateDevice[] {
  return proposal.outputs.points.map((point, index) => {
    const deviceId = allocation.evidence.placements.find((placement) =>
      placement.proposal.proposalId === proposal.proposalId)!.deviceIds[index]
    const label = allocation.labels[deviceId]
    if (!label) throw new Error('The verified generation identity allocation lacks a device label.')
    let angle = 0
    const requirement = proposal.generation.requirements[0]
    if (requirement.definition.requirement.mounting === 'wall') {
      const axis = proposal.geometry.axisU
      if (axis.x === '1' && axis.y === '0') angle = 0
      else if (axis.x === '-1' && axis.y === '0') angle = 180
      else if (axis.x === '0' && axis.y === '1') angle = 90
      else if (axis.x === '0' && axis.y === '-1') angle = 270
      else throw new Error('Generation symbol rotation is not an exact cardinal angle.')
    }
    const generatedLoad: NonNullable<Device['load']> = {}
    for (const mapping of proposal.generation.equipment[0].mappings) {
      const value = mapping.fact.value
      if (value === null) throw new Error('A verified generation mapping cannot have a null value.')
      if (['standby', 'alarm', 'aux', 'other', 'nacMa', 'slcMa'].includes(mapping.path)) {
        const numeric = Number(value)
        if (!Number.isFinite(numeric) || numeric < 0) throw new Error('A published generation load is not numeric.')
        generatedLoad[mapping.path as 'standby' | 'alarm' | 'aux' | 'other' | 'nacMa' | 'slcMa'] = numeric
      } else if (mapping.path === 'addresses') {
        const numeric = Number(value)
        if (!Number.isSafeInteger(numeric) || numeric < 0) throw new Error('Published address consumption is not an integer.')
        generatedLoad.addresses = numeric
      }
    }
    const assignments = allocation.addresses.filter((entry) => entry.deviceId === deviceId)
    if (assignments.length !== 1) throw new Error('The verified generation identity allocation requires one address record per device.')
    const assignment = assignments[0]
    if (assignment.basis === 'documented-addressable') {
      if (assignment.address === null) throw new Error('A documented addressable assignment requires an address.')
      generatedLoad.address = assignment.address
    } else if (assignment.basis !== 'documented-non-addressable' || assignment.address !== null) {
      throw new Error('Unresolved or internally inconsistent generation addresses cannot be materialized.')
    }
    const device: Device = {
      id: deviceId, label, kind: proposal.family!, at: numericPoint(point.plan), angle, locked: false,
      ...(Object.keys(generatedLoad).length ? { load: generatedLoad } : {}),
    }
    return { deviceId, proposalPointId: point.proposalPointId, acceptedPlan: point.plan, device }
  })
}

export type PlacementIntermediate = {
  currentProject: Project
  baseRevision: number
  proposal: AnyPlacementProposal
  actor: string
  acceptedAt: string
  context?: PlacementCatalogContext
  identities: { decisionId: string; deviceIds: string[] }
  identityAllocation?: GenerationIdentityAllocation
  generation?: boolean
  route?: NacRouteBinding
  devices: PlacementIntermediateDevice[]
}

export async function buildPlacementIntermediate(input: {
  currentProject: Project
  baseRevision: number
  proposal: AnyPlacementProposal
  actor: string
  acceptedAt: string
  context?: PlacementCatalogContext
  identities: { decisionId: string; deviceIds: string[] }
  identityAllocation?: GenerationIdentityAllocation
  generation?: boolean
  route?: NacRouteBinding
}): Promise<PlacementIntermediate> {
  const { currentProject, baseRevision, actor, acceptedAt, context, identities, route } = input
  if (!Number.isSafeInteger(baseRevision) || baseRevision < 1) throw new Error('A positive base revision is required.')
  const project = projectSchema.parse(currentProject)
  const proposal = anyPlacementProposalSchema.parse(input.proposal)
  if (proposal.algorithmVersion === 3 && (input.generation !== true || !input.identityAllocation)) {
    throw new Error('Version-3 placement is available only through the generation builder with explicit identity allocation.')
  }
  if (proposal.algorithmVersion !== 3 && input.generation === true) {
    throw new Error('The generation builder accepts only version-3 proposals.')
  }
  let generationIdentity: GenerationIdentityAllocation | undefined
  if (proposal.algorithmVersion === 3) {
    generationIdentity = await verifyGenerationIdentityAllocation({
      allocation: input.identityAllocation!, project, proposal,
    })
    const retained = generationIdentity.evidence.placements.find((placement) =>
      placement.proposal.proposalId === proposal.proposalId)!
    if (!same(identities, { decisionId: retained.decisionId, deviceIds: retained.deviceIds }) ||
        !await generationEvidenceIntegrity(proposal)) {
      throw new Error('Generation identities or retained equipment, mapping, Room, and scale evidence are invalid.')
    }
  }
  if (proposal.baseRevision !== baseRevision) throw new Error('The proposal base revision does not match Accept.')
  if (!proposal.acceptable) throw new Error('A proposal with blocking findings is not acceptable.')
  const floor = project.floors.find((candidate) => candidate.id === proposal.floorId)
  const room = floor?.routes.find((candidate) => candidate.id === proposal.roomId)
  if (!floor || !room) throw new Error('The proposal floor or Room is unavailable.')
  const codeProfile = (project.engineering as Engineering | undefined)?.codeProfile ?? null
  const family: PlacementFamily = proposal.family ?? 'S'
  const strobe = proposal.operation === 'wall-strobe-coverage' || proposal.operation === 'ceiling-strobe-coverage'
  let catalogModel: (PlacementCatalogModelPin & { model?: EquipmentModel }) | undefined
  if (proposal.algorithmVersion === 3) {
    if (!proposal.catalogModel) throw new Error('Generation placement acceptance requires the exact catalog model pin.')
    catalogModel = proposal.catalogModel
  } else if (strobe) {
    if (!proposal.catalogModel) throw new Error('Strobe placement acceptance requires the catalog model pin.')
    if (proposal.algorithmVersion === 1) {
      const resolved = await resolveStrobeModel(proposal.catalogModel, context)
      if (!resolved) throw new Error('Strobe placement acceptance requires the pinned catalog package.')
      catalogModel = resolved
    } else {
      catalogModel = proposal.catalogModel
    }
  }
  if (proposal.modifications.length && !(GRID_PLACEMENT_OPERATIONS as readonly string[]).includes(proposal.operation)) {
    throw new Error('Placement modifications are only supported for grid operations.')
  }
  if (proposal.algorithmVersion !== 1 && proposal.modifications.length) {
    throw new Error('Sealed placement modifications are not supported by the one-step generator.')
  }
  const regeneration = {
    baseRevision,
    floor,
    room,
    evidence: {
      package: proposal.package,
      comparisons: proposal.reviewEvidence.comparisons,
      reviews: proposal.reviewEvidence.reviews,
    },
    codeProfile,
    ceiling: proposal.ceiling ?? 'flat-smooth-unobstructed',
    family,
    ...(catalogModel ? { catalogModel } : {}),
    ...(proposal.sleepingArea !== undefined ? { sleepingArea: proposal.sleepingArea } : {}),
    proposalId: proposal.proposalId,
    generatedAt: proposal.generatedAt,
    generatedBy: proposal.generatedBy,
  }
  const generated = proposal.algorithmVersion === 3
    ? await generatePlacement({
      ...regeneration,
      algorithmVersion: 3,
      configuration: proposal.configuration,
      resolvedConfiguration: proposal.resolvedConfiguration,
      generation: proposal.generation,
    })
    : proposal.algorithmVersion === 2
      ? await generatePlacement({
        ...regeneration,
        algorithmVersion: 2,
        configuration: proposal.configuration,
        resolvedConfiguration: proposal.resolvedConfiguration,
      })
      : await generatePlacement({ ...regeneration, algorithmVersion: 1 })
  if (generated.kind !== 'proposal' || generated.algorithmVersion !== proposal.algorithmVersion) {
    throw new Error('The current project cannot reproduce the placement proposal.')
  }
  if (proposal.algorithmVersion === 1 && generated.algorithmVersion === 1) {
    assertProposalMatchesGeneration(proposal, generated)
  } else if (proposal.algorithmVersion !== 1 && generated.algorithmVersion !== 1) {
    if (!same(proposal, generated)) {
      throw new Error('The proposal does not match sealed evidence-bound regeneration.')
    }
  }

  if (!identities || identities.deviceIds.length !== proposal.outputs.points.length ||
      new Set(identities.deviceIds).size !== identities.deviceIds.length) {
    throw new Error('Caller-supplied placement device IDs must be unique and match the ordered proposal points.')
  }
  const existingDevices = proposal.algorithmVersion === 3
    ? project.floors.flatMap((candidate) => candidate.devices)
    : floor.devices
  if (existingDevices.some((device) => identities.deviceIds.includes(device.id))) {
    throw new Error('A caller-supplied placement device ID already exists.')
  }
  if (route) {
    const boundRoute = floor.routes.find((candidate) => candidate.id === route.routeId)
    if (route.floorId !== floor.id || route.kind !== 'NAC' || boundRoute?.kind !== 'NAC') {
      throw new Error('The intermediate placement route must be an existing NAC on the proposal floor.')
    }
    if (await routeMembershipDigest(project, route.floorId, route.routeId) !== route.membershipDigest) {
      throw new Error('The NAC route membership binding is stale.')
    }
  }
  let devices: PlacementIntermediateDevice[]
  if (proposal.algorithmVersion === 3) {
    devices = reconstructGenerationDevices(proposal, generationIdentity!)
  } else {
    const prefix = familyLabelPrefix(family)
    const usedLabels = new Set(floor.devices.map((device) => device.label))
    let sequence = 1
    devices = proposal.outputs.points.map((point, index) => {
      const deviceId = identities.deviceIds[index]
      while (usedLabels.has(`${prefix}-${String(sequence).padStart(2, '0')}`)) sequence++
      const label = `${prefix}-${String(sequence).padStart(2, '0')}`
      usedLabels.add(label)
      return {
        deviceId,
        proposalPointId: point.proposalPointId,
        acceptedPlan: point.plan,
        device: {
          id: deviceId, label, kind: family, at: numericPoint(point.plan), angle: 0, locked: false,
          ...(route ? { load: { nac: route.routeId } } : {}),
        } satisfies Device,
      }
    })
  }
  return {
    currentProject: project, baseRevision, proposal, actor, acceptedAt, identities,
    ...(generationIdentity ? { identityAllocation: generationIdentity } : {}),
    ...(input.generation !== undefined ? { generation: input.generation } : {}),
    ...(context ? { context } : {}), ...(route ? { route } : {}), devices,
  }
}

function sameKeys(left: object, right: object): boolean {
  const leftKeys = Object.keys(left)
  const rightKeys = Object.keys(right)
  return leftKeys.length === rightKeys.length && leftKeys.every((key) => rightKeys.includes(key))
}

function assertPreparedDevicesMatch(
  actualDevices: PlacementIntermediateDevice[],
  expectedDevices: PlacementIntermediateDevice[],
): void {
  const matches = actualDevices.length === expectedDevices.length && expectedDevices.every((expected, index) => {
    const actual = actualDevices[index]
    const actualLoad = actual.device.load
    const expectedLoad = expected.device.load
    const loadMatches = actualLoad === undefined || expectedLoad === undefined
      ? actualLoad === expectedLoad
      : sameKeys(actualLoad, expectedLoad) &&
        Object.is(actualLoad.standby, expectedLoad.standby) &&
        Object.is(actualLoad.alarm, expectedLoad.alarm) &&
        Object.is(actualLoad.aux, expectedLoad.aux) &&
        Object.is(actualLoad.other, expectedLoad.other) &&
        Object.is(actualLoad.nacMa, expectedLoad.nacMa) &&
        Object.is(actualLoad.slcMa, expectedLoad.slcMa) &&
        Object.is(actualLoad.addresses, expectedLoad.addresses) &&
        Object.is(actualLoad.address, expectedLoad.address) &&
        actualLoad.nac === expectedLoad.nac && actualLoad.slc === expectedLoad.slc
    return actual.deviceId === expected.deviceId &&
      actual.proposalPointId === expected.proposalPointId &&
      actual.acceptedPlan.x === expected.acceptedPlan.x && actual.acceptedPlan.y === expected.acceptedPlan.y &&
      sameKeys(actual, expected) && sameKeys(actual.device, expected.device) && sameKeys(actual.device.at, expected.device.at) &&
      actual.device.id === expected.device.id && actual.device.label === expected.device.label &&
      actual.device.kind === expected.device.kind && actual.device.angle === expected.device.angle &&
      actual.device.locked === expected.device.locked && actual.device.affected === expected.device.affected &&
      Object.is(actual.device.at.x, expected.device.at.x) && Object.is(actual.device.at.y, expected.device.at.y) &&
      loadMatches
  })
  if (!matches) throw new Error('The prepared intermediate devices differ from the validated proposal reconstruction.')
}

export async function finalizePlacementAcceptance(
  prepared: PlacementIntermediate,
  bindings?: EquipmentSelectionBinding[] | GenerationEquipmentBinding[],
): Promise<{
  project: Project
  decision: SnapshotEnvelope<AnyPlacementDecision>
}> {
  // Rebuild from the retained proposal and current project so the asynchronous Equipment
  // step cannot turn an altered intermediate device, route binding, or base revision into a seal.
  const expected = await buildPlacementIntermediate(prepared)
  assertPreparedDevicesMatch(prepared.devices, expected.devices)
  const project = projectSchema.parse(expected.currentProject)
  const { baseRevision, proposal, actor, acceptedAt, identities, devices } = expected
  const floor = project.floors.find((candidate) => candidate.id === proposal.floorId)
  if (!floor) throw new Error('The prepared placement floor is unavailable.')
  const engineering = project.engineering! as Engineering
  let boundSelections: EquipmentSelectionBinding[] = []
  let boundGeneration: GenerationEquipmentBinding[] = []
  if (proposal.algorithmVersion === 3) {
    if (!await generationEvidenceIntegrity(proposal)) throw new Error('Generation requirement, configuration, or resolver evidence drifted.')
    const expectedBindings = expectedGenerationBindings(proposal, devices.map((device) => device.deviceId))
    if (!bindings?.length || !same(bindings, expectedBindings)) {
      throw new Error('Generation equipment bindings must exactly match every ordered device, requirement, configuration, source, and resolver digest.')
    }
    boundGeneration = structuredClone(expectedBindings)
  } else if (proposal.algorithmVersion === 2) {
    const equipmentSelections = bindings as EquipmentSelectionBinding[] | undefined
    if (!equipmentSelections?.length) throw new Error('Version-2 placement requires Equipment selection bindings before finalization.')
    if (equipmentSelections.length !== devices.length ||
        new Set(equipmentSelections.map((selection) => selection.selectionId)).size !== equipmentSelections.length ||
        new Set(equipmentSelections.map((selection) => selection.digest)).size !== equipmentSelections.length) {
      throw new Error('Version-2 Equipment selections must be unique and match every generated device.')
    }
    for (const [index, selection] of equipmentSelections.entries()) {
      const current = engineering.selections.find((candidate) => candidate.content.selectionId === selection.selectionId)
      if (!current) throw new Error('An Equipment selection is unavailable for the prepared device.')
      const integrity = await verifySnapshot(current)
      const resolved = proposal.resolvedConfiguration.content
      const applicableEvidenceMatches = v2ApplicableEvidenceMatches(
        resolved,
        { facts: current.content.model.facts, sources: current.content.sources },
        resolved.configuration,
        v2GeometryRoomShape(proposal.geometry),
      )
      if (!integrity.valid || current.digest !== selection.digest || !same(current.content.target, selection.target) ||
          selection.target.kind !== 'device' || selection.target.id !== devices[index].deviceId ||
          !proposal.catalogModel || !same(current.content.package, proposal.catalogModel.package) ||
          current.content.model.id !== proposal.catalogModel.modelId ||
          current.content.model.revision !== proposal.catalogModel.modelRevision ||
          !current.content.configuration || !same(current.content.configuration, resolved.configuration) ||
          !applicableEvidenceMatches) {
        throw new Error('An Equipment selection does not match the prepared device, model, package, complete configuration, or exact applicable evidence set.')
      }
      boundSelections.push(structuredClone(selection))
    }
  } else if (bindings?.length) {
    throw new Error('Version-1 placement cannot carry sealed Equipment or generation bindings.')
  }
  const pin = {
    packageId: proposal.package.id,
    revision: proposal.package.revision,
    digest: proposal.package.digest,
  }
  const existingPin = engineering.rulePackages.find((candidate) => candidate.packageId === pin.packageId)
  if (existingPin && !same(existingPin, pin)) throw new Error('A different revision of the placement package is already pinned.')
  const deviceLinks = devices.map(({ deviceId, proposalPointId, acceptedPlan }) => ({
    deviceId, proposalPointId, acceptedPlan,
  }))
  const common = {
    decisionId: identities.decisionId,
    proposalId: proposal.proposalId,
    acceptedRevision: baseRevision + 1,
    floorId: proposal.floorId,
    roomId: proposal.roomId,
    geometry: proposal.geometry,
    scale: proposal.scale,
    package: proposal.package,
    reviewEvidence: proposal.reviewEvidence,
    codeProfile: proposal.codeProfile,
    ...(proposal.ceiling ? { ceiling: proposal.ceiling } : {}),
    existingSmokeDetectors: proposal.existingSmokeDetectors,
    ...(proposal.catalogModel ? { catalogModel: proposal.catalogModel } : {}),
    ...(proposal.sleepingArea !== undefined ? { sleepingArea: proposal.sleepingArea } : {}),
    ...(proposal.exitDoors ? { exitDoors: proposal.exitDoors } : {}),
    operation: proposal.operation,
    ...(proposal.family ? { family: proposal.family } : {}),
    operationVersion: proposal.operationVersion,
    inputDigest: proposal.inputDigest,
    constraints: proposal.constraints,
    assumptions: proposal.assumptions,
    generatedOutputs: proposal.generatedOutputs,
    acceptedOutputs: proposal.outputs,
    modifications: proposal.modifications,
    findings: proposal.findings,
    reviewReferences: proposal.reviewReferences,
    devices: deviceLinks,
    generatedAt: proposal.generatedAt,
    generatedBy: proposal.generatedBy,
    acceptedAt,
    acceptedBy: actor,
  }
  const decision: SnapshotEnvelope<AnyPlacementDecision> = proposal.algorithmVersion === 3
    ? await sealPlacementDecisionV3({
      ...common,
      algorithmVersion: 3,
      configuration: proposal.configuration,
      resolvedConfiguration: proposal.resolvedConfiguration,
      placementInputs: proposal,
      placementOutputs: {
        acceptedOutputs: proposal.outputs,
        modifications: proposal.modifications,
        devices: deviceLinks,
      },
      generation: proposal.generation,
      generationEquipment: boundGeneration,
      generationIdentity: expected.identityAllocation!,
      generationDevices: devices.map((entry) => entry.device),
    })
    : proposal.algorithmVersion === 2
      ? await sealPlacementDecisionV2({
        ...common,
        algorithmVersion: 2,
        configuration: proposal.configuration,
        resolvedConfiguration: proposal.resolvedConfiguration,
        placementInputs: proposal,
        placementOutputs: {
          acceptedOutputs: proposal.outputs,
          modifications: proposal.modifications,
          devices: deviceLinks,
        },
        equipmentSelections: boundSelections,
      })
      : await sealPlacementDecision({ ...common, algorithmVersion: 1 })
  const acceptedProject = projectSchema.parse({
    ...project,
    floors: project.floors.map((candidate) => candidate.id === floor.id
      ? { ...candidate, devices: [...candidate.devices, ...devices.map((entry) => entry.device)] }
      : candidate),
    engineering: {
      ...engineering,
      rulePackages: existingPin ? engineering.rulePackages : [...engineering.rulePackages, pin],
      placementDecisions: [...(engineering.placementDecisions ?? []), decision],
    },
  })
  const replayed = await reproducePlacementDecision(decision, prepared.context)
  if (!replayed.outputs || !same(replayed.outputs, decision.content.acceptedOutputs) ||
      !same(replayed.findings, decision.content.findings)) {
    throw new Error('The accepted placement failed independent snapshot replay.')
  }
  return { project: acceptedProject, decision }
}

export async function buildPlacementAcceptance(
  currentProject: Project,
  baseRevision: number,
  proposalValue: PlacementProposal,
  actor: string,
  acceptedAt: string,
  context?: PlacementCatalogContext,
): Promise<{
  project: Project
  decision: SnapshotEnvelope<PlacementDecision>
  intent: PlacementAcceptanceIntent
}> {
  const proposal = placementProposalSchema.parse(proposalValue)
  const identities = {
    deviceIds: proposal.outputs.points.map(() => uid()),
    decisionId: uid(),
  }
  const prepared = await buildPlacementIntermediate({
    currentProject, baseRevision, proposal, actor, acceptedAt, context, identities,
  })
  const accepted = await finalizePlacementAcceptance(prepared)
  if (accepted.decision.content.algorithmVersion !== 1) throw new Error('Standalone placement requires algorithm version 1.')
  return {
    ...accepted,
    decision: accepted.decision as SnapshotEnvelope<PlacementDecision>,
    intent: {
      decisionId: accepted.decision.content.decisionId,
      proposalId: proposal.proposalId,
      baseRevision,
      inputDigest: proposal.inputDigest,
      decisionDigest: accepted.decision.digest,
    },
  }
}

export function placementLinkedReconfigurationFindings(
  project: Project,
  candidate: ConfiguredEquipmentCandidate,
): PlacementFinding[] {
  const findings: PlacementFinding[] = []
  const selectedIds = new Set(candidate.groups.flatMap((group) => group.deviceIds))
  const engineering = project.engineering as Engineering | undefined
  const decisions = (engineering?.placementDecisions ?? [])
    .map((envelope) => envelope.content)
    .filter((decision): decision is AnyPlacementDecision =>
      decision.devices.some((device) => selectedIds.has(device.deviceId)))
  for (const decision of decisions) {
    findings.push(...placementStaleness(project, decision))
    for (const accepted of decision.devices) {
      if (!selectedIds.has(accepted.deviceId)) continue
      const details = { decisionId: decision.decisionId, deviceId: accepted.deviceId }
      if (decision.algorithmVersion === 1) {
        findings.push({
          code: 'placement-equipment-reconfiguration',
          message: 'Equipment-only acceptance cannot reconfigure a device linked by a v1 placement decision because exact legacy configuration equivalence is unavailable; use placement re-acceptance.',
          details,
        })
        continue
      }
      if (decision.algorithmVersion === 3) {
        findings.push({
          code: 'placement-equipment-reconfiguration',
          message: 'Equipment-only acceptance cannot reconfigure a generation-linked device; use generation placement re-acceptance with its retained evidence.',
          details,
        })
        continue
      }
      const binding = decision.equipmentSelections.find((selection) =>
        selection.target.kind === 'device' && selection.target.id === accepted.deviceId)
      if (!binding) {
        findings.push({
          code: 'placement-selection-stale',
          message: 'The placement-linked device no longer has an exact Equipment selection binding.',
          details,
        })
      }
      const group = candidate.groups.find((item) => item.deviceIds.includes(accepted.deviceId))
      const configurationMatches = group && same(group.configuration, decision.configuration)
      const modelMatches = group && decision.catalogModel &&
        same(group.package, decision.catalogModel.package) &&
        group.modelId === decision.catalogModel.modelId &&
        group.modelRevision === decision.catalogModel.modelRevision
      if (!group || !configurationMatches || !modelMatches) {
        findings.push({
          code: 'placement-equipment-reconfiguration',
          message: 'Equipment-only acceptance cannot change a placement-linked model, configuration, candela, mounting, or package.',
          details,
        })
      }
    }
  }
  return findings
}

export function placementStaleness(
  project: Project,
  decision: AnyPlacementDecision,
): PlacementFinding[] {
  const findings: PlacementFinding[] = []
  const floor = project.floors.find((candidate) => candidate.id === decision.floorId)
  const room = floor?.routes.find((candidate) => candidate.id === decision.roomId)
  if (!floor || !room || room.kind !== 'Room') {
    return [{
      code: 'placement-room-stale',
      message: 'The accepted placement floor or Room is no longer available.',
      details: { decisionId: decision.decisionId },
    }]
  }
  if (!same(room.points.map(canonicalPoint), decision.geometry.polygon) ||
      room.geometryConfirmation?.polygonDigest !== decision.geometry.polygonDigest) {
    findings.push({
      code: 'placement-geometry-stale',
      message: 'The current Room polygon or confirmation differs from the accepted decision.',
      details: { decisionId: decision.decisionId },
    })
  }
  const scale = activeScale(floor, [...room.points, room.points[0]])
  const currentScale = scale ? {
    a: canonicalPoint(scale.a),
    b: canonicalPoint(scale.b),
    feet: canonicalPoint({ x: scale.feet, y: 0 }).x,
    confirmed: true,
    reference: scale.reference ?? null,
  } : null
  if (!same(currentScale, decision.scale)) {
    findings.push({
      code: 'placement-scale-stale',
      message: 'The current applicable confirmed scale differs from the accepted decision.',
      details: { decisionId: decision.decisionId },
    })
  }
  const engineering = project.engineering as Engineering | undefined
  if (!same(engineering?.codeProfile ?? null, decision.codeProfile)) {
    findings.push({
      code: 'placement-profile-stale',
      message: 'The current project code profile differs from the accepted decision.',
      details: { decisionId: decision.decisionId },
    })
  }
  const pin = {
    packageId: decision.package.id,
    revision: decision.package.revision,
    digest: decision.package.digest,
  }
  if (!engineering?.rulePackages.some((candidate) => same(candidate, pin))) {
    findings.push({
      code: 'placement-package-stale',
      message: 'The exact accepted rule-package pin is not present in the current project.',
      details: { decisionId: decision.decisionId },
    })
  }
  for (const accepted of decision.devices) {
    const device = floor.devices.find((candidate) => candidate.id === accepted.deviceId)
    if (!device) {
      findings.push({
        code: 'placement-device-missing',
        message: 'An accepted placement device is no longer present.',
        details: { decisionId: decision.decisionId, deviceId: accepted.deviceId },
      })
    } else if (!same(canonicalPoint(device.at), accepted.acceptedPlan)) {
      findings.push({
        code: 'placement-device-coordinate-mismatch',
        message: 'The current device coordinate differs from the accepted decision.',
        details: { decisionId: decision.decisionId, deviceId: accepted.deviceId },
      })
    }
  }
  if (decision.algorithmVersion === 2) {
    for (const binding of decision.equipmentSelections) {
      const selection = engineering?.selections.find((candidate) => candidate.content.selectionId === binding.selectionId)
      if (!selection || selection.digest !== binding.digest || !same(selection.content.target, binding.target) ||
          !decision.catalogModel || !same(selection.content.package, decision.catalogModel.package) ||
          selection.content.model.id !== decision.catalogModel.modelId ||
          selection.content.model.revision !== decision.catalogModel.modelRevision) {
        findings.push({
          code: 'placement-selection-stale',
          message: 'The linked Equipment selection identity, digest, target, model, or package differs from the accepted decision.',
          details: { decisionId: decision.decisionId, selectionId: binding.selectionId },
        })
      }
      const configuration = selection?.content.configuration
      if (!configuration || configuration.id !== decision.configuration.id ||
          configuration.revision !== decision.configuration.revision || configuration.digest !== decision.configuration.digest) {
        findings.push({
          code: 'placement-configuration-stale',
          message: 'The linked Equipment selection complete configuration differs from the accepted placement configuration.',
          details: { decisionId: decision.decisionId, selectionId: binding.selectionId },
        })
      }
    }
  }
  return findings
}
