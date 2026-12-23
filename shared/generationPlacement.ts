import { z } from 'zod'
import {
  catalogPackageSchema,
  configurationConditions,
  type CatalogPackage,
  type ConfigurationPin,
  type PackagePin,
} from './catalog.ts'
import { canonicalize, contentDigest } from './canonical.ts'
import { projectSchema, type Floor, type Point, type Project, type Route } from './design.ts'
import type { ResolvedEquipmentGroup } from './equipmentResolution.ts'
import { verifyGenerationIdentityAllocation, type GenerationIdentityAllocation } from './generationIdentity.ts'
import type { GenerationRequirement, resolveGenerationEquipment } from './generationRequirements.ts'
import {
  buildPlacementIntermediate,
  finalizePlacementAcceptance,
  type PlacementIntermediate,
} from './placementDecisions.ts'
import {
  anyPlacementProposalSchema,
  generatePlacement,
  generationDetectedRoomSchema,
  geometryConfirmationDigest,
  placementGenerationEvidenceSchema,
  rectangleFrame,
  type GenerationEquipmentBinding,
  type PlacementDecisionV3,
  type PlacementFinding,
  type PlacementGenerationEvidence,
  type PlacementPackageEvidence,
  type PlacementProposalV3,
  type ResolvedPlacementConfiguration,
} from './placement.ts'
import {
  deterministicUuid,
  generationSeedDigest,
  generationSeedSchema,
  type GenerationSeed,
} from './planGeneration.ts'
import type { ConfirmedPlanScale } from './planScale.ts'
import type { DetectedRoom, RoomDetectionResult } from './roomDetection.ts'
import type { RoomReviewDecision, RoomReviewState } from './roomInference.ts'
import type { PlacementOperation } from './rules.ts'
import type { Engineering, SnapshotEnvelope } from './engineering.ts'

export type GeneratedPlacement = {
  proposal: PlacementProposalV3
  deviceIds: string[]
  decisionId: string
  bindings: GenerationEquipmentBinding[]
}

type GenerationEquipment = Awaited<ReturnType<typeof resolveGenerationEquipment>>

type GenerateInput = {
  project: Project
  floorId: string
  detection: RoomDetectionResult
  review: RoomReviewState
  scale: ConfirmedPlanScale
  requirements: GenerationRequirement[]
  equipment: GenerationEquipment
  placementEvidence: PlacementPackageEvidence[]
  catalogPackages: CatalogPackage[]
  seed: GenerationSeed
  generatedBy: string
  generatedAt: string
}

const same = (left: unknown, right: unknown) => canonicalize(left) === canonicalize(right)
const checked = (verification: string) => verification === 'source-checked' || verification === 'engineering-reviewed'

function finding(code: string, message: string, detectionId?: string): PlacementFinding {
  return { code, message, ...(detectionId ? { details: { detectionId } } : {}) }
}

function numericPoint(point: { x: string; y: string }): Point {
  const converted = { x: Number(point.x), y: Number(point.y) }
  if (!Number.isFinite(converted.x) || !Number.isFinite(converted.y) ||
      Math.abs(converted.x) > 10000 || Math.abs(converted.y) > 10000) {
    throw new Error('Detected Room coordinates must be finite supported numbers.')
  }
  return converted
}

function normalizedPolygon(detection: DetectedRoom): Point[] {
  const points = detection.polygon.map(numericPoint)
  if (points.length > 1 && same(points[0], points[points.length - 1])) points.pop()
  return points
}

function confirmedScale(scale: ConfirmedPlanScale): NonNullable<Floor['scale']> {
  const numerator = Number(scale.planFeetPerPdfPoint.numerator)
  const denominator = Number(scale.planFeetPerPdfPoint.denominator)
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || numerator <= 0 || denominator <= 0) {
    throw new Error('Confirmed plan scale must be a positive exact ratio.')
  }
  return {
    a: { x: 0, y: 0 },
    b: { x: denominator / numerator, y: 0 },
    feet: 1,
    confirmed: true,
    reference: `confirmed-scale:${scale.digest}`,
  }
}

export async function prepareGenerationRoomGeometry(input: {
  floorId: string
  detection: DetectedRoom
  review: RoomReviewDecision & { state: 'confirmed' }
  scale: ConfirmedPlanScale
  roomRouteId: string
  generatedBy: string
  generatedAt: string
}): Promise<{ room: Route }> {
  if (!z.uuid().safeParse(input.floorId).success || !z.uuid().safeParse(input.roomRouteId).success) {
    throw new Error('Generation Room and floor IDs must be UUIDs.')
  }
  generationDetectedRoomSchema.parse(input.detection)
  if (input.review.detectionId !== input.detection.detectionId ||
      input.review.detectionDigest !== input.detection.digest ||
      await contentDigest(input.scale) !== input.scale.digest) {
    throw new Error('Confirmed detection, review, and scale evidence must match their exact digests.')
  }
  const points = normalizedPolygon(input.detection)
  return {
    room: {
      id: input.roomRouteId,
      label: input.review.displayLabel,
      kind: 'Room',
      points,
      locked: false,
      geometryConfirmation: {
        polygonDigest: await geometryConfirmationDigest(points),
        confirmedBy: input.generatedBy,
        confirmedAt: input.generatedAt,
      },
    },
  }
}

function requirementOrder(left: GenerationRequirement, right: GenerationRequirement): number {
  return canonicalize([
    left.detectionId === null ? 1 : 0,
    left.detectionId ?? '', left.definition.id, left.requirementId,
  ]).localeCompare(canonicalize([
    right.detectionId === null ? 1 : 0,
    right.detectionId ?? '', right.definition.id, right.requirementId,
  ]))
}

function operationFor(requirement: GenerationRequirement): PlacementOperation {
  const family = requirement.definition.requirement.family
  if (family === 'S') return 'rectangular-smoke-grid'
  if (family === 'H') return 'rectangular-heat-grid'
  if (family === 'F') return 'exit-adjacent-pull-station'
  if (family === 'M' || family === 'P') return 'documented-device-anchor'
  return requirement.definition.requirement.mounting === 'wall' ? 'wall-strobe-coverage' : 'ceiling-strobe-coverage'
}

function familyMatches(requirement: GenerationRequirement, group: ResolvedEquipmentGroup): boolean {
  const family = requirement.definition.requirement.family
  const deviceClass = group.model.deviceClass
  if (family === 'S' || family === 'H' || family === 'F') return deviceClass === 'initiating-device'
  if (family === 'V' || family === 'HS') return deviceClass === 'notification-appliance'
  if (family === 'M') return deviceClass === 'module'
  return deviceClass === 'panel' || deviceClass === 'power-supply'
}

function exactEquipment(
  requirement: GenerationRequirement,
  groups: ResolvedEquipmentGroup[],
): ResolvedEquipmentGroup | null {
  const expected = requirement.definition.requirement
  const matches = groups.filter((group) => {
    if (!familyMatches(requirement, group) || group.configuration.completeness !== 'complete' ||
        group.findings.some((row) => row.blocking)) return false
    const conditions = configurationConditions(group.configuration)
    if (!conditions || !Object.entries(expected.configurationConstraints).every(([key, value]) => conditions[key] === value) ||
        conditions.mounting !== expected.mounting) return false
    return group.model.facts.some((fact) => fact.fieldPath === 'placement.requirement' &&
      fact.unit === expected.semantic && fact.conditions?.family === expected.family &&
      fact.conditions?.mounting === expected.mounting && checked(fact.verification) &&
      fact.source !== null && fact.locator !== null && fact.unresolvedQuestions.length === 0 &&
      Object.entries(conditions).every(([key, value]) => fact.conditions?.[key] === value))
  })
  return matches.length === 1 ? matches[0] : null
}

function exactPackage(packages: CatalogPackage[], pin: PackagePin): CatalogPackage {
  const matches = packages.filter((pkg) => pkg.id === pin.packageId && pkg.revision === pin.revision && pkg.digest === pin.digest)
  if (matches.length !== 1) throw new Error('The exact resolved equipment catalog package is unavailable or ambiguous.')
  return matches[0]
}

async function resolvedConfiguration(
  group: ResolvedEquipmentGroup,
  packages: CatalogPackage[],
): Promise<{ pin: ConfigurationPin; resolved: ResolvedPlacementConfiguration }> {
  const pkg = catalogPackageSchema.parse(exactPackage(packages, group.package))
  if (await contentDigest(pkg) !== pkg.digest || await contentDigest(group) !== group.digest ||
      await contentDigest(group.configuration) !== group.configuration.digest) {
    throw new Error('Resolved equipment, catalog, or configuration digest does not match its exact content.')
  }
  const model = pkg.models.find((candidate) => candidate.id === group.model.id && candidate.revision === group.model.revision)
  if (!model || !same(model, group.model)) throw new Error('Resolved equipment differs from the exact pinned catalog model.')
  const content = {
    package: group.package,
    modelId: group.model.id,
    modelRevision: group.model.revision,
    configuration: group.configuration,
    facts: group.model.facts,
    sources: pkg.sources,
  }
  return {
    pin: {
      id: group.configuration.id,
      revision: group.configuration.revision,
      digest: group.configuration.digest,
    },
    resolved: { content, digest: await contentDigest({ content }) },
  }
}

function cardinalWallSupported(requirement: GenerationRequirement, points: Point[]): boolean {
  if (requirement.definition.requirement.mounting !== 'wall') return true
  const frame = rectangleFrame(points)
  if (frame.kind === 'failure') return false
  return (((frame.axisU.x === '1' || frame.axisU.x === '-1') && frame.axisU.y === '0') ||
      (frame.axisU.x === '0' && (frame.axisU.y === '1' || frame.axisU.y === '-1'))) &&
    ((frame.axisV.x === '0' && (frame.axisV.y === '1' || frame.axisV.y === '-1')) ||
      ((frame.axisV.x === '1' || frame.axisV.x === '-1') && frame.axisV.y === '0'))
}

function doorRoutes(detection: DetectedRoom, seedDigest: string): Route[] {
  return detection.openings.filter((opening) => opening.kind === 'door').map((opening, index) => {
    const at = numericPoint(opening.at)
    return {
      id: deterministicUuid(seedDigest, `opening:${detection.detectionId}:${index}:${canonicalize(opening.at)}`),
      label: `Detected opening ${index + 1}`,
      kind: 'Door',
      points: [at, { ...at }],
      locked: false,
    }
  })
}

async function canonicalEquipmentDigest(equipment: GenerationEquipment): Promise<string> {
  return contentDigest({
    ...equipment,
    groups: [...equipment.groups].sort((left, right) => canonicalize(left).localeCompare(canonicalize(right))),
  })
}

async function validateSeals(input: GenerateInput): Promise<void> {
  const equipmentDigest = await contentDigest(input.equipment)
  const reorderedEquipmentDigest = await canonicalEquipmentDigest(input.equipment)
  if (await contentDigest(input.detection) !== input.detection.digest || input.detection.findings.length ||
      await contentDigest(input.review) !== input.review.digest || await contentDigest(input.scale) !== input.scale.digest ||
      (equipmentDigest !== input.equipment.digest && reorderedEquipmentDigest !== input.equipment.digest)) {
    throw new Error('Detection, review, scale, or equipment digest is stale or contains blocking detection findings.')
  }
  if (input.seed.scaleDigest !== input.scale.digest || input.seed.roomReviewDigest !== input.review.digest ||
      input.seed.equipmentDigest !== reorderedEquipmentDigest) {
    throw new Error('The generation seed does not match the confirmed scale, room review, or resolver evidence.')
  }
  // detectRooms seals each room with internal geometry provenance and the
  // recognizer manifest that are intentionally not exposed in DetectedRoom.
  // Validate the public room shape here; the enclosing detection digest seals
  // every room, and independent reconstruction reruns detection from the PDF.
  for (const room of input.detection.rooms) generationDetectedRoomSchema.parse(room)
  for (const group of input.equipment.groups) {
    if (await contentDigest(group) !== group.digest) throw new Error('Resolver group digest does not match its content.')
  }
}

export async function generateRequirementPlacements(input: GenerateInput): Promise<{
  placements: GeneratedPlacement[]
  findings: PlacementFinding[]
  digest: string
}> {
  const seed = generationSeedSchema.parse(input.seed)
  if (seed.floorId !== input.floorId || seed.baseRevision < 1) throw new Error('Generation seed floor or base revision is invalid.')
  await validateSeals(input)
  const project = projectSchema.parse(input.project)
  const sourceFloor = project.floors.find((floor) => floor.id === input.floorId)
  if (!sourceFloor) throw new Error('The generation floor is unavailable.')
  const seedDigest = await generationSeedDigest(seed)
  const requirements = [...input.requirements].sort(requirementOrder)
  const placements: GeneratedPlacement[] = []
  const findings: PlacementFinding[] = []
  const unsupportedRooms = new Set<string>()

  for (const requirement of requirements) {
    if (await contentDigest(requirement) !== requirement.digest) {
      throw new Error('Generation requirement digest does not match its content.')
    }
    if (!requirement.placementEligible || requirement.outcome !== 'Pass' || requirement.applicabilityBasis !== true) {
      findings.push(finding(
        'generation-requirement-not-eligible',
        'Only conclusively applicable passing requirements marked placement-eligible can generate devices.',
        requirement.detectionId ?? undefined,
      ))
      continue
    }
    const resolvedRooms = input.detection.rooms.filter(room => input.review.rooms.some(review =>
      review.detectionId === room.detectionId && review.detectionDigest === room.digest &&
      review.state === 'confirmed' && review.type !== null && review.type !== 'other-unresolved'))
    const detection = requirement.detectionId === null
      ? resolvedRooms.length === 1 ? resolvedRooms[0] : undefined
      : resolvedRooms.find((room) => room.detectionId === requirement.detectionId)
    if (!detection) {
      findings.push(finding('generation-detection-required', 'The requirement does not resolve to one confirmed detected Room.', requirement.detectionId ?? undefined))
      continue
    }
    if (unsupportedRooms.has(detection.detectionId)) continue
    const review = input.review.rooms.find((room) => room.detectionId === detection.detectionId)
    if (!review || review.state !== 'confirmed' || review.detectionDigest !== detection.digest) {
      throw new Error('Detected Room review is not confirmed against the exact detection digest.')
    }
    const confirmedReview: RoomReviewDecision & { state: 'confirmed' } = { ...review, state: 'confirmed' }
    const points = normalizedPolygon(detection)
    if (rectangleFrame(points).kind === 'failure') {
      unsupportedRooms.add(detection.detectionId)
      findings.push(finding(
        'generation-room-shape-unsupported',
        'Version-3 placement supports only the exact rectangular geometry accepted by rectangleFrame; no bounding box is substituted.',
        detection.detectionId,
      ))
      continue
    }
    if (!cardinalWallSupported(requirement, points)) {
      findings.push(finding(
        'generation-rotation-unsupported',
        'Wall-oriented generation requires an exact cardinal Room axis; no angle is rounded.',
        detection.detectionId,
      ))
      continue
    }
    const group = exactEquipment(requirement, input.equipment.groups)
    if (!group) {
      findings.push(finding(
        'generation-equipment-exact-required',
        'Exactly one complete resolved equipment group must semantically match the family, mounting, semantic, and every configuration constraint.',
        detection.detectionId,
      ))
      continue
    }
    const operation = operationFor(requirement)
    const evidenceRows = input.placementEvidence.filter((evidence) =>
      evidence.package.placementDefinitions?.length === 1 && evidence.package.placementDefinitions[0].operation === operation)
    if (evidenceRows.length !== 1) {
      findings.push(finding('generation-placement-evidence-required', 'Exactly one placement evidence package must match the requirement operation.', detection.detectionId))
      continue
    }
    const evidence = evidenceRows[0]
    const roomRouteId = deterministicUuid(seedDigest, `room-route:${detection.detectionId}`)
    const { room } = await prepareGenerationRoomGeometry({
      floorId: input.floorId, detection, review: confirmedReview, scale: input.scale, roomRouteId,
      generatedBy: input.generatedBy, generatedAt: input.generatedAt,
    })
    const floor: Floor = {
      ...sourceFloor,
      scale: confirmedScale(input.scale),
      routes: [room, ...doorRoutes(detection, seedDigest)],
    }
    const configuration = await resolvedConfiguration(group, input.catalogPackages)
    const generation: PlacementGenerationEvidence = placementGenerationEvidenceSchema.parse({
      generationSeedDigest: seedDigest,
      templateDigest: seed.templateDigest, panel: input.equipment.panel,
      detection, review: confirmedReview, scale: input.scale,
      requirementIds: [requirement.requirementId], roomRouteId,
      requirements: [requirement], equipment: [group],
    })
    const modelPin = { package: group.package, modelId: group.model.id, modelRevision: group.model.revision }
    const generated = await generatePlacement({
      baseRevision: seed.baseRevision,
      floor, room,
      evidence,
      codeProfile: (project.engineering as Engineering | undefined)?.codeProfile ?? null,
      ceiling: 'flat-smooth-unobstructed',
      family: requirement.definition.requirement.family,
      catalogModel: modelPin,
      sleepingArea: review.type === 'bedroom' && requirement.definition.requirement.family === 'HS',
      proposalId: deterministicUuid(seedDigest, `placement-proposal:${requirement.requirementId}`),
      generatedAt: input.generatedAt,
      generatedBy: input.generatedBy,
      algorithmVersion: 3,
      configuration: configuration.pin,
      resolvedConfiguration: configuration.resolved,
      generation,
    })
    if (generated.kind === 'failure') {
      findings.push(...generated.findings)
      continue
    }
    const proposal = anyPlacementProposalSchema.parse(generated)
    if (proposal.algorithmVersion !== 3) throw new Error('Version-3 generation returned an unexpected proposal version.')
    const deviceIds = proposal.outputs.points.map((point) =>
      deterministicUuid(seedDigest, `device:${requirement.requirementId}:${point.proposalPointId}`))
    const bindings: GenerationEquipmentBinding[] = deviceIds.map((deviceId) => ({
      requirementId: requirement.requirementId,
      deviceId,
      package: group.package,
      modelId: group.model.id,
      modelRevision: group.model.revision,
      configuration: configuration.pin,
      resolverDigest: group.digest,
      sourceReferences: requirement.finding.sourceReferences,
    }))
    placements.push({
      proposal, deviceIds, bindings,
      decisionId: deterministicUuid(seedDigest, `placement-decision:${requirement.requirementId}`),
    })
  }
  const unsigned = { placements, findings }
  return { ...unsigned, digest: await contentDigest(unsigned) }
}

export async function finalizeGenerationPlacement(
  prepared: PlacementIntermediate & { proposal: PlacementProposalV3 },
  bindings: GenerationEquipmentBinding[],
): Promise<{ project: Project; decision: SnapshotEnvelope<PlacementDecisionV3> }> {
  if (prepared.generation !== true || !prepared.identityAllocation) {
    throw new Error('Generation finalization requires the generation-only intermediate and explicit identities.')
  }
  const accepted = await finalizePlacementAcceptance(prepared, bindings)
  if (accepted.decision.content.algorithmVersion !== 3) throw new Error('Generation finalization requires a version-3 decision.')
  return { project: accepted.project, decision: accepted.decision as SnapshotEnvelope<PlacementDecisionV3> }
}

function addRoute(routes: Route[], route: Route): Route[] {
  const existing = routes.find((candidate) => candidate.id === route.id)
  if (existing) {
    if (!same(existing, route)) throw new Error('An existing route collides with a generated Room or Door route.')
    return routes
  }
  return [...routes, route]
}

export async function materializeGenerationPlacements(input: {
  project: Project
  baseRevision: number
  placements: GeneratedPlacement[]
  generatedBy: string
  generatedAt: string
  catalogPackages: CatalogPackage[]
  identities: GenerationIdentityAllocation
}): Promise<{ project: Project; decisions: SnapshotEnvelope<PlacementDecisionV3>[] }> {
  let base = projectSchema.parse(input.project)
  await verifyGenerationIdentityAllocation({
    allocation: input.identities, placements: input.placements, project: base,
  })
  for (const pkg of input.catalogPackages) {
    const parsed = catalogPackageSchema.parse(pkg)
    if (await contentDigest(parsed) !== parsed.digest) throw new Error('A generation catalog package digest is stale.')
  }
  const placements = [...input.placements].sort((left, right) =>
    requirementOrder(left.proposal.generation.requirements[0], right.proposal.generation.requirements[0]))
  for (const placement of placements) {
    const generation = placement.proposal.generation
    const { room } = await prepareGenerationRoomGeometry({
      floorId: placement.proposal.floorId,
      detection: generation.detection,
      review: generation.review,
      scale: generation.scale,
      roomRouteId: generation.roomRouteId,
      generatedBy: input.generatedBy,
      generatedAt: input.generatedAt,
    })
    const doors: Route[] = (placement.proposal.exitDoors ?? []).map((door) => ({
      id: door.id, label: 'Detected generation opening', kind: 'Door',
      points: door.points.map(numericPoint), locked: false,
    }))
    base = projectSchema.parse({
      ...base,
      floors: base.floors.map((floor) => floor.id === placement.proposal.floorId ? {
        ...floor,
        scale: {
          a: numericPoint(placement.proposal.scale.a),
          b: numericPoint(placement.proposal.scale.b),
          feet: Number(placement.proposal.scale.feet),
          confirmed: true as const,
          ...(placement.proposal.scale.reference === null ? {} : { reference: placement.proposal.scale.reference }),
        },
        routes: [room, ...doors].reduce(addRoute, floor.routes),
      } : floor),
    })
  }
  const decisions: SnapshotEnvelope<PlacementDecisionV3>[] = []
  const acceptedDevices = new Map<string, Project['floors'][number]['devices']>()
  const rulePackages = new Map<string, Engineering['rulePackages'][number]>()
  for (const placement of placements) {
    const prepared = await buildPlacementIntermediate({
      currentProject: base,
      baseRevision: input.baseRevision,
      proposal: placement.proposal,
      actor: input.generatedBy,
      acceptedAt: input.generatedAt,
      generation: true,
      identities: { decisionId: placement.decisionId, deviceIds: placement.deviceIds },
      identityAllocation: input.identities,
    })
    const accepted = await finalizeGenerationPlacement(
      prepared as PlacementIntermediate & { proposal: PlacementProposalV3 }, placement.bindings,
    )
    decisions.push(accepted.decision)
    const floor = accepted.project.floors.find((candidate) => candidate.id === placement.proposal.floorId)!
    acceptedDevices.set(placement.proposal.floorId, [
      ...(acceptedDevices.get(placement.proposal.floorId) ?? []),
      ...floor.devices.filter((device) => placement.deviceIds.includes(device.id)),
    ])
    for (const pin of (accepted.project.engineering as Engineering | undefined)?.rulePackages ?? []) {
      const key = canonicalize(pin)
      rulePackages.set(key, pin)
    }
  }
  const baseEngineering = base.engineering as Engineering | undefined
  for (const pin of baseEngineering?.rulePackages ?? []) {
    const key = canonicalize(pin)
    if (!rulePackages.has(key)) rulePackages.set(key, pin)
  }
  const project = projectSchema.parse({
    ...base,
    floors: base.floors.map((floor) => ({
      ...floor,
      devices: [...floor.devices, ...(acceptedDevices.get(floor.id) ?? [])],
    })),
    engineering: baseEngineering ? {
      ...baseEngineering,
      rulePackages: [...rulePackages.values()],
      placementDecisions: [...(baseEngineering.placementDecisions ?? []), ...decisions],
    } : base.engineering,
  })
  return { project, decisions }
}
