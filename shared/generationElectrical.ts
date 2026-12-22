import Decimal from 'decimal.js'
import type { NacRouteBinding } from './acceptance.ts'
import { canonicalize, contentDigest } from './canonical.ts'
import { configurationConditions, type Fact } from './catalog.ts'
import { projectSchema, type Floor, type Point, type Project } from './design.ts'
import type { Engineering } from './engineering.ts'
import type { ResolvedEquipmentGroup, ResolvedPanelEvidence, ResolverFinding } from './equipmentResolution.ts'
import type { GeneratedPlacement } from './generationPlacement.ts'
import {
  isGenerationRouteDeviceTermination,
  wallMountedDeviceAnchor,
  type GenerationRouteEvidence,
  type GenerationRouteTermination,
} from './generationRouting.ts'
import type { resolveGenerationEquipment } from './generationRequirements.ts'
import { deterministicUuid, normalizeDecimalText, type PlanPoint } from './planGeneration.ts'
import { reproducePlacementDecision } from './placementDecisions.ts'
import type { PlacementFinding } from './placement.ts'
import type { DetectedRoom, RoomDetectionResult } from './roomDetection.ts'
import type { RoomReviewDecision, RoomReviewState } from './roomInference.ts'
import {
  evaluateWizardRoutes,
  routeMembershipDigest,
  type WizardRouteSummary,
} from './wizardElectrical.ts'

const ExactDecimal = Decimal.clone({ precision: 40, toExpNeg: -1000, toExpPos: 1000 })

export type GenerationElectricalResult = {
  calculation: ReturnType<typeof evaluateWizardRoutes>['calculation']
  routes: Record<string, WizardRouteSummary>
  findings: ResolverFinding[]
  inputDigest: string
  resultDigest: string
}

type GenerationEquipment = Awaited<ReturnType<typeof resolveGenerationEquipment>>

export type GenerationElectricalInput = {
  project: Project
  floorId: string
  routeEvidence: GenerationRouteEvidence[]
  panel: ResolvedPanelEvidence
  routingFindings: PlacementFinding[]
  detection: RoomDetectionResult
  review: RoomReviewState
  placements: GeneratedPlacement[]
  equipment: GenerationEquipment
}

type PlacementDeviceEvidence = {
  placement: GeneratedPlacement
  group: ResolvedEquipmentGroup
}

function addFinding(
  findings: ResolverFinding[],
  code: string,
  message: string,
) {
  if (!findings.some(finding => finding.code === code && finding.message === message)) {
    findings.push({ code, message, blocking: true })
  }
}

function sameValues(left: unknown, right: unknown): boolean {
  return canonicalize(left ?? null) === canonicalize(right ?? null)
}

function checkedFact(fact: Fact | null): fact is Fact {
  return fact !== null && ['source-checked', 'engineering-reviewed'].includes(fact.verification) &&
    fact.value !== null && fact.unresolvedQuestions.length === 0 && fact.source !== null && fact.locator !== null
}

function exactGroupFact(group: ResolvedEquipmentGroup, fieldPath: string): Fact | null {
  const conditions = configurationConditions(group.configuration)
  if (!conditions) return null
  const matches = group.model.facts.filter(fact => fact.fieldPath === fieldPath && checkedFact(fact) &&
    Object.entries(conditions).every(([key, value]) => fact.conditions?.[key] === value))
  return matches.length === 1 ? matches[0] : null
}

function expectedNacEvidence(targets: PlacementDeviceEvidence[], panel: ResolvedPanelEvidence) {
  if (!targets.length) return null
  const facts = targets.map(target => ({
    wire: exactGroupFact(target.group, 'circuit.wire'),
    ohms: exactGroupFact(target.group, 'circuit.ohmsPer1000Ft'),
    volts: exactGroupFact(target.group, 'circuit.sourceVolts'),
    minimum: exactGroupFact(target.group, 'circuit.minimumVolts'),
    ampacity: exactGroupFact(target.group, 'circuit.ampacity'),
    radial: exactGroupFact(target.group, 'circuit.radial'),
    eol: exactGroupFact(target.group, 'endOfLine.device'),
  }))
  const common = (key: keyof typeof facts[number], value: (fact: Fact) => string | null): string | null => {
    const rows = facts.map(row => row[key])
    if (rows.some(fact => !checkedFact(fact))) return null
    const values = rows.map(fact => value(fact!))
    return values.every(item => item === values[0]) ? values[0] : null
  }
  const wireFact = facts.map(row => row.wire).find(checkedFact) ?? null
  const radial = facts.every(row => checkedFact(row.radial) && row.radial.unit === 'true')
  return {
    inputs: {
      wire: common('wire', fact => fact.unit),
      ohmsPerThousandFeet: common('ohms', fact => fact.value),
      sourceVolts: common('volts', fact => fact.value),
      minimumVolts: common('minimum', fact => fact.value),
      ampacityA: common('ampacity', fact => fact.value),
      limitA: panel.perNacRatingA,
      extraOhms: radial ? '0' : null,
    },
    source: wireFact?.source ?
      `${wireFact.source.documentId}@${wireFact.source.revision};digest=${wireFact.source.digest}` : null,
    radial: radial ? true : null,
    eol: common('eol', fact => fact.unit),
  }
}

async function placementDeviceEvidence(input: GenerationElectricalInput): Promise<{
  devices: Map<string, PlacementDeviceEvidence>
  sources: string[]
  valid: boolean
}> {
  const devices = new Map<string, PlacementDeviceEvidence>()
  let valid = true
  if (!input.equipment || !Array.isArray(input.placements)) return { devices, sources: [], valid: false }
  if (await contentDigest({
    panel: input.equipment.panel, groups: input.equipment.groups, findings: input.equipment.findings,
  }) !== input.equipment.digest) valid = false
  for (const group of input.equipment.groups) {
    const unsigned = structuredClone(group) as Omit<ResolvedEquipmentGroup, 'digest'> & { digest?: string }
    delete unsigned.digest
    if (await contentDigest(unsigned) !== group.digest) valid = false
  }
  for (const placement of input.placements) {
    const group = placement.proposal.generation.equipment[0]
    if (!group || !input.equipment.groups.some(candidate => sameValues(candidate, group))) valid = false
    for (const deviceId of placement.deviceIds) {
      const bindings = placement.bindings.filter(binding => binding.deviceId === deviceId)
      if (devices.has(deviceId) || bindings.length !== 1 || !sameValues(bindings[0], {
        requirementId: placement.proposal.generation.requirements[0].requirementId,
        deviceId,
        package: group?.package,
        modelId: group?.model.id,
        modelRevision: group?.model.revision,
        configuration: {
          id: group?.configuration.id,
          revision: group?.configuration.revision,
          digest: group?.configuration.digest,
        },
        resolverDigest: group?.digest,
        sourceReferences: placement.proposal.generation.requirements[0].finding.sourceReferences,
      })) valid = false
      if (group && !devices.has(deviceId)) devices.set(deviceId, { placement, group })
      else valid = false
    }
  }
  const sources = input.placements.filter(placement =>
    placement.proposal.generation.requirements[0].definition.requirement.semantic === 'fire-alarm-control-panel')
    .flatMap(placement => placement.deviceIds).sort()
  for (const placement of input.placements.filter(placement =>
    placement.proposal.generation.requirements[0].definition.requirement.semantic === 'fire-alarm-control-panel')) {
    const group = placement.proposal.generation.equipment[0]
    if (!sameValues(placement.proposal.generation.panel, input.panel) || !group ||
        !sameValues(group.package, input.panel.package) || !sameValues(group.model, input.panel.model)) valid = false
  }
  return { devices, sources, valid }
}

function decimalNumber(value: string | null): number | undefined {
  if (value === null) return undefined
  const converted = Number(value)
  return Number.isFinite(converted) && converted >= 0 && converted <= 1e8 ? converted : undefined
}

function routeGeometryMatches(evidence: GenerationRouteEvidence, points: Point[]): boolean {
  if (evidence.orderedVertices.length !== points.length) return false
  return evidence.orderedVertices.every((vertex, index) => {
    try {
      return new ExactDecimal(vertex.x).eq(points[index].x) && new ExactDecimal(vertex.y).eq(points[index].y)
    } catch {
      return false
    }
  })
}

type RetainedRoomEvidence = {
  valid: boolean
  rooms: DetectedRoom[]
  seedDigest: string | null
  placements: Map<string, GeneratedPlacement>
}

async function retainedRoomEvidence(
  input: GenerationElectricalInput,
  project: Project,
): Promise<RetainedRoomEvidence> {
  const envelopes = ((project.engineering as Engineering | undefined)?.placementDecisions ?? []).filter(decision =>
    decision.content.algorithmVersion === 3 && decision.content.floorId === input.floorId)
  const rooms = new Map<string, DetectedRoom>()
  const confirmedReviews = new Map<string, RoomReviewDecision & { state: 'confirmed' }>()
  const matchedDecisions = new Set<string>()
  const retainedPlacements = new Map<string, GeneratedPlacement>()
  const seedDigests = new Set<string>()
  let replayValid = envelopes.length > 0
  let valid = envelopes.length > 0 && Array.isArray(input.detection?.rooms) && Array.isArray(input.review?.rooms)
  for (const envelope of envelopes) {
    if (envelope.content.algorithmVersion !== 3) continue
    const decision = envelope.content
    const replay = await reproducePlacementDecision(envelope)
    if (replay.outputs === null || replay.mode !== 'sealed-generation-evidence') {
      valid = false
      replayValid = false
    }
    const generation = decision.generation
    const identity = decision.generationIdentity.evidence
    const retainedMatches = identity.placements.filter(placement =>
      placement.proposal.proposalId === decision.proposalId)
    const retainedPlacement = retainedMatches[0]
    const proposalSeed = decision.placementInputs.generation.generationSeedDigest
    if (identity.floorId !== input.floorId || identity.seed.floorId !== input.floorId ||
        proposalSeed !== identity.generationSeedDigest || generation.generationSeedDigest !== identity.generationSeedDigest ||
        retainedMatches.length !== 1 || retainedPlacement.decisionId !== decision.decisionId ||
        !sameValues(retainedPlacement.proposal, decision.placementInputs)) {
      valid = false
      replayValid = false
    }
    seedDigests.add(identity.generationSeedDigest)
    if (retainedPlacement) {
      for (const deviceId of retainedPlacement.deviceIds) {
        const prior = retainedPlacements.get(deviceId)
        if (prior && !sameValues(prior, retainedPlacement)) {
          valid = false
          replayValid = false
        }
        retainedPlacements.set(deviceId, retainedPlacement)
      }
    }
    const priorRoom = rooms.get(generation.detection.detectionId)
    const priorReview = confirmedReviews.get(generation.review.detectionId)
    if ((priorRoom && !sameValues(priorRoom, generation.detection)) ||
        (priorReview && !sameValues(priorReview, generation.review))) {
      valid = false
      replayValid = false
    }
    rooms.set(generation.detection.detectionId, generation.detection)
    confirmedReviews.set(generation.review.detectionId, generation.review)
  }
  // Skipped rooms deliberately have no generated placement decision, but they
  // remain sealed detection/review evidence. Confirmed rooms still require an
  // exact retained decision; a retained decision on a skipped room is invalid.
  for (const room of input.detection?.rooms ?? []) {
    if (!rooms.has(room.detectionId)) rooms.set(room.detectionId, room)
  }
  if (seedDigests.size !== 1) {
    valid = false
    replayValid = false
  }
  const expectedRooms = [...rooms.values()].sort((left, right) => left.detectionId.localeCompare(right.detectionId))
  const suppliedRooms = [...(input.detection?.rooms ?? [])]
    .sort((left, right) => left.detectionId.localeCompare(right.detectionId))
  if (!sameValues(expectedRooms, suppliedRooms)) valid = false
  const reviewRows = input.review?.rooms ?? []
  if (reviewRows.length !== expectedRooms.length) valid = false
  for (const room of expectedRooms) {
    const matches = reviewRows.filter(review => review.detectionId === room.detectionId)
    const review = matches[0]
    if (matches.length !== 1 || !review || review.detectionDigest !== room.digest ||
        (review.state === 'confirmed' && !sameValues(review, confirmedReviews.get(room.detectionId))) ||
        (review.state === 'skipped' && confirmedReviews.has(room.detectionId))) valid = false
  }
  const placements = (input.placements ?? []).filter(placement => placement.proposal.floorId === input.floorId)
  if (placements.length !== envelopes.length) valid = false
  for (const placement of placements) {
    const matches = envelopes.filter(envelope => envelope.content.decisionId === placement.decisionId)
    const decision = matches[0]?.content
    if (matches.length !== 1 || !decision || decision.algorithmVersion !== 3 ||
        decision.proposalId !== placement.proposal.proposalId ||
        placement.proposal.generation.generationSeedDigest !== decision.placementInputs.generation.generationSeedDigest ||
        placement.proposal.generation.generationSeedDigest !== decision.generationIdentity.evidence.generationSeedDigest ||
        !sameValues(decision.devices.map(device => device.deviceId), placement.deviceIds)) {
      valid = false
      continue
    }
    matchedDecisions.add(decision.decisionId)
  }
  if (matchedDecisions.size !== envelopes.length) valid = false
  return {
    valid,
    rooms: expectedRooms,
    seedDigest: replayValid && seedDigests.size === 1 ? [...seedDigests][0] : null,
    placements: retainedPlacements,
  }
}

function normalizedPlanPoint(point: { x: string | number; y: string | number }): PlanPoint {
  return { x: normalizeDecimalText(point.x), y: normalizeDecimalText(point.y) }
}

function samePlanPoint(left: PlanPoint, right: PlanPoint): boolean {
  return left.x === right.x && left.y === right.y
}

function onPlanSegment(point: PlanPoint, a: PlanPoint, b: PlanPoint): boolean {
  const px = new ExactDecimal(point.x), py = new ExactDecimal(point.y)
  const ax = new ExactDecimal(a.x), ay = new ExactDecimal(a.y)
  const bx = new ExactDecimal(b.x), by = new ExactDecimal(b.y)
  const cross = px.minus(ax).times(by.minus(ay)).minus(py.minus(ay)).times(bx.minus(ax))
  return cross.isZero() && px.gte(ExactDecimal.min(ax, bx)) && px.lte(ExactDecimal.max(ax, bx)) &&
    py.gte(ExactDecimal.min(ay, by)) && py.lte(ExactDecimal.max(ay, by))
}

function wallIntersections(a: PlanPoint, b: PlanPoint, wallA: PlanPoint, wallB: PlanPoint): PlanPoint[] {
  const rx = new ExactDecimal(b.x).minus(a.x), ry = new ExactDecimal(b.y).minus(a.y)
  const sx = new ExactDecimal(wallB.x).minus(wallA.x), sy = new ExactDecimal(wallB.y).minus(wallA.y)
  const qpx = new ExactDecimal(wallA.x).minus(a.x), qpy = new ExactDecimal(wallA.y).minus(a.y)
  const denominator = rx.times(sy).minus(ry.times(sx))
  if (denominator.isZero()) {
    if (!qpx.times(ry).minus(qpy.times(rx)).isZero()) return []
    return [wallA, wallB].filter(point => onPlanSegment(point, a, b)).map(normalizedPlanPoint)
  }
  const t = qpx.times(sy).minus(qpy.times(sx)).div(denominator)
  const u = qpx.times(ry).minus(qpy.times(rx)).div(denominator)
  if (t.lt(0) || t.gt(1) || u.lt(0) || u.gt(1)) return []
  return [normalizedPlanPoint({
    x: new ExactDecimal(a.x).plus(rx.times(t)).toFixed(),
    y: new ExactDecimal(a.y).plus(ry.times(t)).toFixed(),
  })]
}

function reconstructRouteCrossings(
  vertices: PlanPoint[],
  rooms: DetectedRoom[],
  review: RoomReviewState,
  seedDigest: string,
  terminations: { source: GenerationRouteTermination | null; target: GenerationRouteTermination | null },
): {
  rows: GenerationRouteEvidence['crossedGeometry']
  unauthorizedWall: boolean
  unresolvedReview: boolean
} {
  const walls = rooms.flatMap(room => {
    const polygon = room.polygon.map(normalizedPlanPoint)
    const openings = room.openings.map(opening => {
      const at = normalizedPlanPoint(opening.at)
      const sourcePathIds = [...opening.sourcePathIds].sort()
      return {
        id: sourcePathIds.length === 1 ? sourcePathIds[0]
          : deterministicUuid(seedDigest, `opening:${room.detectionId}:${canonicalize({ sourcePathIds, at })}`),
        at,
      }
    })
    return polygon.map((a, index) => ({ a, b: polygon[(index + 1) % polygon.length], room, openings }))
      .filter(wall => !samePlanPoint(wall.a, wall.b))
      .map(wall => ({
        ...wall,
        openings: wall.openings.filter(opening => onPlanSegment(opening.at, wall.a, wall.b)),
      }))
  })
  const normalizedVertices = vertices.map(normalizedPlanPoint)
  const rows: GenerationRouteEvidence['crossedGeometry'] = []
  let unauthorizedWall = false
  let unresolvedReview = false
  for (let segmentIndex = 0; segmentIndex < normalizedVertices.length - 1; segmentIndex += 1) {
    const a = normalizedVertices[segmentIndex]
    const b = normalizedVertices[segmentIndex + 1]
    for (const wall of walls) {
      for (const crossing of wallIntersections(a, b, wall.a, wall.b)) {
        if (isGenerationRouteDeviceTermination(crossing, segmentIndex, normalizedVertices, terminations)) continue
        const opening = wall.openings.find(candidate => samePlanPoint(candidate.at, crossing))
        const roomReview = review.rooms.find(candidate => candidate.detectionId === wall.room.detectionId)
        const confirmed = roomReview?.state === 'confirmed' && roomReview.detectionDigest === wall.room.digest
        rows.push({
          detectionId: wall.room.detectionId,
          openingId: confirmed && opening ? opening.id : null,
          segmentIndex,
          crossing,
        })
        if (!confirmed) unresolvedReview = true
        else if (!opening) unauthorizedWall = true
      }
    }
  }
  return { rows, unauthorizedWall, unresolvedReview }
}

function exactRouteLengthFeet(floor: Floor, points: Point[]): Decimal | null {
  const scale = floor.scale
  if (!scale || scale.confirmed !== true || points.length < 2) return null
  const scaleX = new ExactDecimal(scale.b.x).minus(scale.a.x)
  const scaleY = new ExactDecimal(scale.b.y).minus(scale.a.y)
  const scaleLength = scaleX.times(scaleX).plus(scaleY.times(scaleY)).sqrt()
  if (scaleLength.lt(1)) return null
  let routeLength = new ExactDecimal(0)
  for (let index = 1; index < points.length; index += 1) {
    const deltaX = new ExactDecimal(points[index].x).minus(points[index - 1].x)
    const deltaY = new ExactDecimal(points[index].y).minus(points[index - 1].y)
    if (!deltaX.isZero() && !deltaY.isZero()) return null
    routeLength = routeLength.plus(deltaX.abs()).plus(deltaY.abs())
  }
  return routeLength.times(scale.feet).div(scaleLength)
}

function digestRecord(value: object): Record<string, unknown> {
  const converted = digestContent(value)
  if (typeof converted !== 'object' || converted === null || Array.isArray(converted)) {
    throw new Error('Electrical digest content must be a record.')
  }
  return converted as Record<string, unknown>
}

function digestContent(value: unknown): unknown {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || Object.is(value, -0)) throw new Error('Electrical digest numbers must be finite and nonnegative-zero.')
    return new Decimal(value).toFixed()
  }
  if (Array.isArray(value)) return value.map(digestContent)
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, digestContent(child)]))
  }
  return value
}

function strictElectricalInput(input: GenerationElectricalInput) {
  const floor = input.project.floors.find(candidate => candidate.id === input.floorId)
  const scale = floor?.scale ? {
    a: { x: new ExactDecimal(floor.scale.a.x).toFixed(), y: new ExactDecimal(floor.scale.a.y).toFixed() },
    b: { x: new ExactDecimal(floor.scale.b.x).toFixed(), y: new ExactDecimal(floor.scale.b.y).toFixed() },
    feet: new ExactDecimal(floor.scale.feet).toFixed(),
    confirmed: floor.scale.confirmed === true,
    reference: floor.scale.reference ?? null,
  } : null
  const placementDecisions = ((input.project.engineering as Engineering | undefined)?.placementDecisions ?? [])
    .filter(decision => decision.content.algorithmVersion === 3 && decision.content.floorId === input.floorId)
    .sort((left, right) => canonicalize(left).localeCompare(canonicalize(right)))
  return {
    floorId: input.floorId,
    routeEvidence: [...input.routeEvidence].sort((left, right) => left.routeId.localeCompare(right.routeId)),
    routingFindings: input.routingFindings ?? null,
    detection: input.detection ?? null,
    review: input.review ?? null,
    placements: input.placements ?? null,
    placementDecisions,
    equipment: input.equipment ?? null,
    panel: {
      perNacRatingA: input.panel.perNacRatingA,
      sharedSupplyRatingA: input.panel.sharedSupplyRatingA,
      findings: input.panel.findings,
    },
    scale,
    worksheet: input.project.worksheet ?? null,
    routes: (floor?.routes ?? []).map(route => ({
      id: route.id, kind: route.kind, points: route.points, circuit: route.circuit ?? null,
    })),
    devices: input.project.floors.flatMap(candidate => candidate.devices.map(device => ({
      id: device.id, floorId: candidate.id, kind: device.kind, load: device.load ?? null,
    }))),
  }
}

export async function evaluateGenerationElectrical(input: GenerationElectricalInput): Promise<GenerationElectricalResult> {
  const project = projectSchema.parse(input.project)
  const floor = project.floors.find(candidate => candidate.id === input.floorId)
  const findings: ResolverFinding[] = []
  const evidenceFindings = new Map<string, ResolverFinding[]>()
  const routeFinding = (routeId: string, code: string, message: string) => {
    addFinding(findings, code, message)
    const rows = evidenceFindings.get(routeId) ?? []
    addFinding(rows, code, message)
    evidenceFindings.set(routeId, rows)
  }
  if (!floor) throw new Error('The generation electrical floor is unavailable.')

  const globalFindings: ResolverFinding[] = []
  const globalFinding = (code: string, message: string) => {
    addFinding(globalFindings, code, message)
    addFinding(findings, code, message)
  }
  if (!input.routingFindings || !input.detection || !input.review || !input.placements || !input.equipment) {
    globalFinding('generation-route-context-unavailable',
      'Routing findings, detection, review, placements, and exact resolved equipment are required for generated electrical acceptance.')
  }
  for (const routingFinding of input.routingFindings ?? []) {
    globalFinding(routingFinding.code, routingFinding.message)
  }
  if (input.detection && await contentDigest(input.detection) !== input.detection.digest) {
    globalFinding('generation-route-detection-mismatch', 'Generated electrical detection evidence has a stale digest.')
  }
  if (input.review && await contentDigest(input.review) !== input.review.digest) {
    globalFinding('generation-route-review-mismatch', 'Generated electrical room-review evidence has a stale digest.')
  }
  for (const detectionFinding of input.detection?.findings ?? []) {
    globalFinding(detectionFinding.code, detectionFinding.message)
  }
  if (input.equipment) {
    if (!sameValues(input.equipment.panel, input.panel)) {
      globalFinding('generation-route-equipment-mismatch', 'The evaluated panel must exactly match the resolved generation equipment panel.')
    }
    for (const equipmentFinding of [
      ...input.equipment.findings,
      ...input.equipment.groups.flatMap(group => group.findings),
    ]) globalFinding(equipmentFinding.code, equipmentFinding.message)
  }
  const resolvedDevices = await placementDeviceEvidence(input)
  if (!resolvedDevices.valid) {
    globalFinding('generation-route-equipment-mismatch',
      'Generated placements, device bindings, and resolved equipment do not form exact sealed evidence.')
  }
  const retained = await retainedRoomEvidence(input, project)
  if (!retained.valid) {
    globalFinding('generation-route-retained-evidence-invalid',
      'Generated electrical acceptance requires intact, replayable retained v3 detection and review evidence matching the project and placements.')
  }

  const seen = new Set<string>()
  for (const evidence of input.routeEvidence) {
    if (seen.has(evidence.routeId)) {
      routeFinding(evidence.routeId, 'generation-route-duplicate', `Generated route evidence ${evidence.routeId} is duplicated.`)
    }
    seen.add(evidence.routeId)
    const unsigned = structuredClone(evidence) as Omit<GenerationRouteEvidence, 'digest'> & { digest?: string }
    delete unsigned.digest
    if (await contentDigest(unsigned) !== evidence.digest) {
      routeFinding(evidence.routeId, 'generation-route-digest-mismatch', `Generated route evidence ${evidence.routeId} has a stale digest.`)
    }
    const targetContexts = evidence.targetDeviceIds.map(deviceId => resolvedDevices.devices.get(deviceId))
    const terminationFor = (deviceId: string | undefined): GenerationRouteTermination | null => {
      if (!deviceId) return null
      const device = floor.devices.find(candidate => candidate.id === deviceId)
      const placement = retained.placements.get(deviceId)
      const anchor = device && placement ? wallMountedDeviceAnchor(device, placement, evidence.kind) : null
      return anchor ? { deviceId, anchor } : null
    }
    const terminations = {
      source: terminationFor(evidence.sourceDeviceIds.length === 1 ? evidence.sourceDeviceIds[0] : undefined),
      target: terminationFor([...evidence.targetDeviceIds].sort().at(-1)),
    }
    const suppliedCrossings = Array.isArray(evidence.crossedGeometry) ? evidence.crossedGeometry : []
    if (retained.seedDigest) {
      try {
        const expectedCrossings = reconstructRouteCrossings(
          evidence.orderedVertices, retained.rooms, input.review, retained.seedDigest, terminations,
        )
        const canonicalRows = (rows: GenerationRouteEvidence['crossedGeometry']) => [...rows]
          .sort((left, right) => canonicalize(left).localeCompare(canonicalize(right)))
        if (!sameValues(canonicalRows(expectedCrossings.rows), canonicalRows(suppliedCrossings))) {
          routeFinding(evidence.routeId, 'generation-route-crossing-completeness',
            'Generated crossed geometry must exactly equal every independently reconstructed room-wall and opening intersection for every ordered segment.')
        }
        if (expectedCrossings.unauthorizedWall) {
          routeFinding(evidence.routeId, 'generation-route-wall-crossing',
            'A generated ordered route segment crosses a confirmed room wall without a recorded opening.')
        }
        if (expectedCrossings.unresolvedReview) {
          routeFinding(evidence.routeId, 'generation-route-review-unresolved',
            'A generated ordered route segment crosses room geometry whose current review is not confirmed against retained detection.')
        }
      } catch {
        routeFinding(evidence.routeId, 'generation-route-crossing-completeness',
          'Generated ordered vertices cannot be canonically reconstructed against retained room geometry.')
      }
    }
    for (const crossing of suppliedCrossings) {
      const room = input.detection?.rooms.find(candidate => candidate.detectionId === crossing.detectionId)
      const review = input.review?.rooms.find(candidate => candidate.detectionId === crossing.detectionId)
      if (crossing.openingId === null) {
        routeFinding(evidence.routeId, 'generation-route-opening-unresolved',
          'A generated route crossing without a recorded opening can never produce a passing full-route result.')
        continue
      }
      const opening = room?.openings.find(candidate => {
        const sourcePathIds = [...candidate.sourcePathIds].sort()
        const openingId = sourcePathIds.length === 1 ? sourcePathIds[0]
          : retained.seedDigest ? deterministicUuid(retained.seedDigest,
            `opening:${room.detectionId}:${canonicalize({ sourcePathIds, at: candidate.at })}`) : null
        return openingId === crossing.openingId && sameValues(candidate.at, crossing.crossing)
      })
      if (!room || !opening) {
        routeFinding(evidence.routeId, 'generation-route-opening-unresolved',
          'Generated route crossings must exactly match a recorded opening in the sealed detection evidence.')
      }
      if (!room || !review || review.state !== 'confirmed' || review.detectionDigest !== room.digest) {
        routeFinding(evidence.routeId, 'generation-route-review-unresolved',
          'Every crossed room must have confirmed review evidence bound to the exact detected room.')
      }
    }
    if (evidence.kind !== 'NAC') continue
    const route = floor.routes.find(candidate => candidate.id === evidence.routeId)
    if (!route || route.kind !== 'NAC') {
      routeFinding(evidence.routeId, 'generation-route-not-found', 'Generated NAC route evidence does not match a route on the generation floor.')
      continue
    }
    if (!routeGeometryMatches(evidence, route.points)) {
      routeFinding(evidence.routeId, 'generation-route-geometry-mismatch', 'Generated ordered vertices do not match the project route geometry.')
    }
    const actualLength = exactRouteLengthFeet(floor, route.points)
    if (actualLength === null || !new ExactDecimal(evidence.exactLengthFeet).eq(actualLength)) {
      routeFinding(evidence.routeId, 'generation-route-length-mismatch', 'Generated route length evidence does not match the confirmed project geometry.')
    }
    const circuit = route.circuit ?? {}
    const conductorMatches =
      sameValues(evidence.conductorInputs.wire, circuit.wire) &&
      sameValues(decimalNumber(evidence.conductorInputs.ohmsPerThousandFeet), circuit.ohms) &&
      sameValues(decimalNumber(evidence.conductorInputs.sourceVolts), circuit.volts) &&
      sameValues(decimalNumber(evidence.conductorInputs.minimumVolts), circuit.minimum) &&
      sameValues(decimalNumber(evidence.conductorInputs.ampacityA) === undefined ? undefined :
        new Decimal(evidence.conductorInputs.ampacityA!).times(1000).toNumber(), circuit.ampacity) &&
      sameValues(decimalNumber(evidence.conductorInputs.limitA) === undefined ? undefined :
        new Decimal(evidence.conductorInputs.limitA!).times(1000).toNumber(), circuit.limit) &&
      sameValues(decimalNumber(evidence.conductorInputs.extraOhms), circuit.extra)
    if (!conductorMatches) {
      routeFinding(evidence.routeId, 'generation-route-conductor-mismatch', 'Generated conductor evidence does not match the project route inputs.')
    }
    const sourceDeviceIds = [...evidence.sourceDeviceIds].sort()
    const sourceValid = resolvedDevices.sources.length === 1 &&
      sameValues(sourceDeviceIds, resolvedDevices.sources) &&
      floor.devices.some(device => device.id === resolvedDevices.sources[0] && device.kind === 'P')
    const expected = targetContexts.every((target): target is PlacementDeviceEvidence => target !== undefined)
      ? expectedNacEvidence(targetContexts, input.panel) : null
    if (!expected || !sameValues(evidence.conductorInputs, expected.inputs)) {
      routeFinding(evidence.routeId, 'generation-route-equipment-mismatch',
        'Generated NAC conductor evidence must exactly match every target’s resolved model and the resolved panel.')
    }
    if (!sourceValid || !expected || !sameValues(circuit.source ?? null, expected.source) ||
        !sameValues(circuit.radial ?? null, expected.radial)) {
      routeFinding(evidence.routeId, 'generation-route-source-mismatch',
        'Generated source devices and route conductor provenance must match the actual project and exact resolved equipment.')
    }
    const expectedEol = expected?.eol && retained.seedDigest
      ? deterministicUuid(retained.seedDigest, `eol:${evidence.routeId}`) : null
    if (!expected || evidence.eolDeviceId !== expectedEol || (expected.eol !== null && !retained.seedDigest)) {
      routeFinding(evidence.routeId, 'generation-route-eol-mismatch',
        'Generated EOL identity must follow the exact target equipment evidence and deterministic route identity; missing, false, and extra EOL markers block.')
    }
    const members = floor.devices.filter(device => device.load?.nac === evidence.routeId).map(device => device.id).sort()
    if (canonicalize(members) !== canonicalize([...evidence.targetDeviceIds].sort())) {
      routeFinding(evidence.routeId, 'generation-route-membership-mismatch', 'Generated route evidence must retain the complete current NAC membership.')
    }
  }

  const bindings: NacRouteBinding[] = []
  const selectedDeviceIdsByRoute: Record<string, readonly string[]> = {}
  for (const evidence of input.routeEvidence.filter(candidate => candidate.kind === 'NAC')) {
    if (bindings.some(binding => binding.routeId === evidence.routeId)) continue
    bindings.push({
      floorId: input.floorId,
      routeId: evidence.routeId,
      kind: 'NAC',
      membershipDigest: await routeMembershipDigest(project, input.floorId, evidence.routeId),
    })
    selectedDeviceIdsByRoute[evidence.routeId] = floor.devices
      .filter(device => device.load?.nac === evidence.routeId)
      .map(device => device.id)
      .sort()
  }

  const evaluated = evaluateWizardRoutes(project, bindings, selectedDeviceIdsByRoute, input.panel)
  for (const finding of evaluated.findings) addFinding(findings, finding.code, finding.message)
  for (const [routeId, summary] of Object.entries(evaluated.routes)) {
    for (const finding of [...globalFindings, ...(evidenceFindings.get(routeId) ?? [])]) {
      addFinding(summary.findings, finding.code, finding.message)
    }
    summary.acceptBlocked = summary.acceptBlocked || summary.findings.some(finding => finding.blocking) ||
      summary.perNac.state !== 'Pass' || summary.sharedSupply.state !== 'Pass'
  }
  for (const summary of Object.values(evaluated.routes)) {
    for (const finding of summary.findings) addFinding(findings, finding.code, finding.message)
  }

  const inputDigest = await contentDigest(digestRecord(
    strictElectricalInput({ ...input, project }),
  ))
  const unsignedResult = {
    calculation: evaluated.calculation,
    routes: evaluated.routes,
    findings,
    inputDigest,
  }
  return { ...unsignedResult, resultDigest: await contentDigest(digestRecord(unsignedResult)) }
}
