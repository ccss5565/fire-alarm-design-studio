import { canonicalize, contentDigest } from './canonical.ts'
import type { CatalogPackage, EquipmentModel } from './catalog.ts'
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
import {
  canonicalPoint,
  generatePlacement,
  modifySmokeGrid,
  placementCanonicalInput,
  placementDecisionInputDigest,
  placementDecisionSchema,
  placementDecisionSnapshotSchema,
  placementProposalSchema,
  type CanonicalPoint,
  type PlacementCatalogModelPin,
  type PlacementDecision,
  type PlacementFamily,
  type PlacementFinding,
  type PlacementOutputs,
  type PlacementProposal,
} from './placement.ts'
import {
  GRID_PLACEMENT_OPERATIONS,
  placementOperationSchema,
} from './rules.ts'

export type PlacementCatalogContext = { catalogPackage?: CatalogPackage | null }

export function familyLabelPrefix(family: PlacementFamily): 'S' | 'H' | 'V' | 'HS' | 'F' {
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

export type PlacementReplay = {
  outputs: PlacementOutputs | null
  findings: (PlacementFinding | IntegrityFinding)[]
  inputDigest: string
}

function same(left: unknown, right: unknown): boolean {
  return canonicalize(left) === canonicalize(right)
}

export async function sealPlacementDecision(
  content: PlacementDecision,
): Promise<SnapshotEnvelope<PlacementDecision>> {
  return placementDecisionSnapshotSchema.parse(await sealSnapshot(placementDecisionSchema.parse(content)))
}

function blocked(inputDigest: string, code: string, message: string): PlacementReplay {
  return { outputs: null, findings: [integrityFinding(code, message)], inputDigest }
}

async function savedInputDigest(content: unknown): Promise<string> {
  try {
    return await placementDecisionInputDigest(content as PlacementDecision)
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

function replayInputs(decision: PlacementDecision): { floor: Floor; room: Route } {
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

function deviceLinksMatch(content: PlacementDecision): boolean {
  return content.devices.length === content.acceptedOutputs.points.length &&
    content.devices.every((device, index) => {
      const point = content.acceptedOutputs.points[index]
      return device.proposalPointId === point.proposalPointId && same(device.acceptedPlan, point.plan)
    })
}

export async function reproducePlacementDecision(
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
      return { outputs: saved.content.acceptedOutputs, findings: saved.content.findings, inputDigest }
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
    return { outputs: saved.content.acceptedOutputs, findings: saved.content.findings, inputDigest }
  } catch {
    return blocked(inputDigest, 'replay-mismatch', 'Saved placement evidence cannot be canonically reproduced.')
  }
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
  if (!Number.isSafeInteger(baseRevision) || baseRevision < 1) throw new Error('A positive base revision is required.')
  const project = projectSchema.parse(currentProject)
  const proposal = placementProposalSchema.parse(proposalValue)
  if (proposal.baseRevision !== baseRevision) throw new Error('The proposal base revision does not match Accept.')
  if (!proposal.acceptable) throw new Error('A proposal with blocking findings is not acceptable.')
  const floor = project.floors.find((candidate) => candidate.id === proposal.floorId)
  const room = floor?.routes.find((candidate) => candidate.id === proposal.roomId)
  if (!floor || !room) throw new Error('The proposal floor or Room is unavailable.')
  const codeProfile = (project.engineering as Engineering | undefined)?.codeProfile ?? null
  const family: PlacementFamily = proposal.family ?? 'S'
  const strobe = proposal.operation === 'wall-strobe-coverage' || proposal.operation === 'ceiling-strobe-coverage'
  let catalogModel: (PlacementCatalogModelPin & { model: EquipmentModel }) | undefined
  if (strobe) {
    if (!proposal.catalogModel) throw new Error('Strobe placement acceptance requires the catalog model pin.')
    const resolved = await resolveStrobeModel(proposal.catalogModel, context)
    if (!resolved) throw new Error('Strobe placement acceptance requires the pinned catalog package.')
    catalogModel = resolved
  }
  if (proposal.modifications.length && !(GRID_PLACEMENT_OPERATIONS as readonly string[]).includes(proposal.operation)) {
    throw new Error('Placement modifications are only supported for grid operations.')
  }
  const generated = await generatePlacement({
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
  })
  if (generated.kind !== 'proposal') throw new Error('The current project cannot reproduce the placement proposal.')
  assertProposalMatchesGeneration(proposal, generated)

  const prefix = familyLabelPrefix(family)
  const usedLabels = new Set(floor.devices.map((device) => device.label))
  let sequence = 1
  const devices = proposal.outputs.points.map((point) => {
    while (usedLabels.has(`${prefix}-${String(sequence).padStart(2, '0')}`)) sequence++
    const label = `${prefix}-${String(sequence).padStart(2, '0')}`
    usedLabels.add(label)
    return {
      deviceId: uid(),
      proposalPointId: point.proposalPointId,
      acceptedPlan: point.plan,
      device: {
        id: '',
        label,
        kind: family,
        at: numericPoint(point.plan),
        angle: 0,
        locked: false,
      } satisfies Device,
    }
  })
  for (const entry of devices) entry.device.id = entry.deviceId

  const engineering = project.engineering! as Engineering
  const pin = {
    packageId: proposal.package.id,
    revision: proposal.package.revision,
    digest: proposal.package.digest,
  }
  const existingPin = engineering.rulePackages.find((candidate) => candidate.packageId === pin.packageId)
  if (existingPin && !same(existingPin, pin)) throw new Error('A different revision of the placement package is already pinned.')
  const decisionContent: PlacementDecision = {
    decisionId: uid(),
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
    algorithmVersion: proposal.algorithmVersion,
    inputDigest: proposal.inputDigest,
    constraints: proposal.constraints,
    assumptions: proposal.assumptions,
    generatedOutputs: proposal.generatedOutputs,
    acceptedOutputs: proposal.outputs,
    modifications: proposal.modifications,
    findings: proposal.findings,
    reviewReferences: proposal.reviewReferences,
    devices: devices.map(({ deviceId, proposalPointId, acceptedPlan }) => ({
      deviceId, proposalPointId, acceptedPlan,
    })),
    generatedAt: proposal.generatedAt,
    generatedBy: proposal.generatedBy,
    acceptedAt,
    acceptedBy: actor,
  }
  const decision = await sealPlacementDecision(decisionContent)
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
  const replayed = await reproducePlacementDecision(decision, context)
  if (!replayed.outputs || !same(replayed.outputs, decision.content.acceptedOutputs) ||
      !same(replayed.findings, decision.content.findings)) {
    throw new Error('The accepted placement failed independent snapshot replay.')
  }
  return {
    project: acceptedProject,
    decision,
    intent: {
      decisionId: decision.content.decisionId,
      proposalId: proposal.proposalId,
      baseRevision,
      inputDigest: proposal.inputDigest,
      decisionDigest: decision.digest,
    },
  }
}

export function placementStaleness(
  project: Project,
  decision: PlacementDecision,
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
  return findings
}
