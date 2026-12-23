import Decimal from 'decimal.js'
import { canonicalize, contentDigest } from './canonical.ts'
import { configurationConditions, type Fact } from './catalog.ts'
import type { CompanyTemplate } from './companyTemplate.ts'
import { projectSchema, type Device, type Point, type Project, type Route } from './design.ts'
import type { ResolvedEquipmentGroup, ResolvedPanelEvidence } from './equipmentResolution.ts'
import type { GeneratedPlacement } from './generationPlacement.ts'
import type { GenerationIdentityAllocation } from './generationIdentity.ts'
import type { PlacementFinding } from './placement.ts'
import {
  deterministicUuid,
  generationSeedDigest,
  normalizeDecimalText,
  type GenerationSeed,
  type PlanPoint,
} from './planGeneration.ts'
import type { ConfirmedPlanScale } from './planScale.ts'
import type { DetectedRoom, RoomDetectionResult } from './roomDetection.ts'
import type { RoomReviewState } from './roomInference.ts'
import { REFERENCE_SYMBOL_REGISTRY, resolveSheetSymbol } from './sheetSymbols.ts'
import type { resolveGenerationEquipment } from './generationRequirements.ts'

const ExactDecimal = Decimal.clone({ precision: 40, toExpNeg: -1000, toExpPos: 1000 })
type CircuitKind = 'NAC' | 'SLC' | 'P-Link'
type CrossReference = { detectionId: string; openingId: string | null; crossing: PlanPoint }
export type GenerationRouteEvidence = {
  routeId: string
  sourceDeviceIds: string[]
  targetDeviceIds: string[]
  kind: CircuitKind
  orderedVertices: PlanPoint[]
  crossedGeometry: {
    detectionId: string | null
    openingId: string | null
    segmentIndex: number
    crossing: PlanPoint
  }[]
  exactLengthFeet: string
  conductorInputs: {
    wire: string | null
    ohmsPerThousandFeet: string | null
    sourceVolts: string | null
    minimumVolts: string | null
    ampacityA: string | null
    limitA: string | null
    extraOhms: string | null
  }
  eolDeviceId: string | null
  assumptions: string[]
  digest: string
}

type RoutingInput = {
  project: Project
  floorId: string
  detection: RoomDetectionResult
  review: RoomReviewState
  scale: ConfirmedPlanScale
  placements: GeneratedPlacement[]
  identities: GenerationIdentityAllocation
  equipment: Awaited<ReturnType<typeof resolveGenerationEquipment>>
  template: CompanyTemplate
  seed: GenerationSeed
  generatedBy: string
  generatedAt: string
}

type Target = {
  device: Device
  placement: GeneratedPlacement
  group: ResolvedEquipmentGroup
  kind: CircuitKind
  anchor: PlanPoint
}
type Wall = {
  a: PlanPoint
  b: PlanPoint
  detectionId: string
  openings: { id: string; at: PlanPoint }[]
}
type GraphEdge = { to: string; cost: Decimal; crossings: CrossReference[] }
type GraphNode = { id: string; at: PlanPoint; edges: GraphEdge[] }
export type GenerationRouteTermination = { deviceId: string; anchor: PlanPoint }
type RouteTerminations = {
  source: GenerationRouteTermination | null
  target: GenerationRouteTermination | null
}

const decimal = (value: string | number) => new ExactDecimal(value)
const pointKey = (point: PlanPoint) => `${point.x},${point.y}`
const nodeId = (point: PlanPoint) => `node:${pointKey(point)}`
const samePoint = (left: PlanPoint, right: PlanPoint) => left.x === right.x && left.y === right.y
const checked = (fact: Fact | null) => fact !== null &&
  ['source-checked', 'engineering-reviewed'].includes(fact.verification) && fact.value !== null &&
  fact.unresolvedQuestions.length === 0 && fact.source !== null && fact.locator !== null

function normalizedPoint(point: { x: string | number; y: string | number }): PlanPoint {
  return { x: normalizeDecimalText(point.x), y: normalizeDecimalText(point.y) }
}

function numericPoint(point: PlanPoint): Point {
  const converted = { x: Number(point.x), y: Number(point.y) }
  if (!Number.isFinite(converted.x) || !Number.isFinite(converted.y) ||
      converted.x < 0 || converted.y < 0 || converted.x > 10000 || converted.y > 10000) {
    throw new Error('Generated route coordinates must be finite supported plan numbers.')
  }
  return converted
}

function finding(code: string, message: string, details?: Record<string, string>): PlacementFinding {
  return { code, message, ...(details ? { details } : {}) }
}

function exactModelFact(placement: GeneratedPlacement, fieldPath: string): Fact | null {
  const group = placement.proposal.generation.equipment[0]
  const conditions = configurationConditions(group.configuration)
  if (!conditions) return null
  const matches = group.model.facts.filter(fact => fact.fieldPath === fieldPath && checked(fact) &&
    Object.entries(conditions).every(([key, value]) => fact.conditions?.[key] === value))
  return matches.length === 1 ? matches[0] : null
}

function exactPanelFact(panel: ResolvedPanelEvidence, fieldPath: string, protocol?: string): Fact | null {
  const matches = panel.model.facts.filter(fact => fact.fieldPath === fieldPath && checked(fact) &&
    (protocol === undefined || fact.conditions?.protocol === protocol))
  return matches.length === 1 ? matches[0] : null
}

function deviceAnchor(device: Device, placement: GeneratedPlacement, circuitKind?: CircuitKind): PlanPoint | null {
  const requirement = placement.proposal.generation.requirements[0]
  const group = placement.proposal.generation.equipment[0]
  const symbol = resolveSheetSymbol({
    registry: REFERENCE_SYMBOL_REGISTRY,
    semantic: requirement.definition.requirement.semantic,
    mounting: requirement.definition.requirement.mounting,
    manufacturer: group.model.manufacturer,
    model: group.model.model,
  })
  if ('finding' in symbol) return null
  const kind: CircuitKind = circuitKind ?? (device.kind === 'HS' || device.kind === 'V' ? 'NAC'
    : device.kind === 'P' && requirement.definition.requirement.semantic === 'remote-nac-power-supply' ? 'P-Link'
      : device.kind === 'P' ? 'NAC' : 'SLC')
  const connection = symbol.connections.find(candidate => candidate.circuit === kind)
  if (!connection) return null
  const x = decimal(connection.at.x)
  const y = decimal(connection.at.y)
  const rotated = device.angle === 0 ? { x, y }
    : device.angle === 90 ? { x: y.neg(), y: x }
      : device.angle === 180 ? { x: x.neg(), y: y.neg() }
        : device.angle === 270 ? { x: y, y: x.neg() } : null
  if (!rotated) return null
  return normalizedPoint({
    x: decimal(device.at.x).plus(rotated.x).toFixed(),
    y: decimal(device.at.y).plus(rotated.y).toFixed(),
  })
}

export function wallMountedDeviceAnchor(
  device: Device,
  placement: GeneratedPlacement,
  circuitKind: CircuitKind,
): PlanPoint | null {
  const requirement = placement.proposal.generation.requirements[0]
  if (requirement.definition.requirement.mounting !== 'wall') return null
  const group = placement.proposal.generation.equipment[0]
  const symbol = resolveSheetSymbol({
    registry: REFERENCE_SYMBOL_REGISTRY,
    semantic: requirement.definition.requirement.semantic,
    mounting: requirement.definition.requirement.mounting,
    manufacturer: group.model.manufacturer,
    model: group.model.model,
  })
  if ('finding' in symbol || symbol.mounting !== 'wall') return null
  return deviceAnchor(device, placement, circuitKind)
}

export function isGenerationRouteDeviceTermination(
  crossing: PlanPoint,
  segmentIndex: number,
  vertices: PlanPoint[],
  terminations: RouteTerminations,
): boolean {
  const source = terminations.source
  if (source && segmentIndex === 0 && samePoint(vertices[0], source.anchor) &&
      samePoint(crossing, source.anchor)) return true
  const target = terminations.target
  return target !== null && segmentIndex === vertices.length - 2 &&
    samePoint(vertices[vertices.length - 1], target.anchor) && samePoint(crossing, target.anchor)
}

function onSegment(point: PlanPoint, a: PlanPoint, b: PlanPoint): boolean {
  const px = decimal(point.x), py = decimal(point.y)
  const ax = decimal(a.x), ay = decimal(a.y), bx = decimal(b.x), by = decimal(b.y)
  const cross = px.minus(ax).times(by.minus(ay)).minus(py.minus(ay)).times(bx.minus(ax))
  return cross.isZero() && px.gte(ExactDecimal.min(ax, bx)) && px.lte(ExactDecimal.max(ax, bx)) &&
    py.gte(ExactDecimal.min(ay, by)) && py.lte(ExactDecimal.max(ay, by))
}

function segmentIntersections(a: PlanPoint, b: PlanPoint, wall: Wall): PlanPoint[] {
  const rx = decimal(b.x).minus(a.x), ry = decimal(b.y).minus(a.y)
  const sx = decimal(wall.b.x).minus(wall.a.x), sy = decimal(wall.b.y).minus(wall.a.y)
  const qpx = decimal(wall.a.x).minus(a.x), qpy = decimal(wall.a.y).minus(a.y)
  const denominator = rx.times(sy).minus(ry.times(sx))
  if (denominator.isZero()) {
    if (!qpx.times(ry).minus(qpy.times(rx)).isZero()) return []
    return [wall.a, wall.b].filter(point => onSegment(point, a, b)).map(normalizedPoint)
  }
  const t = qpx.times(sy).minus(qpy.times(sx)).div(denominator)
  const u = qpx.times(ry).minus(qpy.times(rx)).div(denominator)
  if (t.lt(0) || t.gt(1) || u.lt(0) || u.gt(1)) return []
  return [normalizedPoint({
    x: decimal(a.x).plus(rx.times(t)).toFixed(),
    y: decimal(a.y).plus(ry.times(t)).toFixed(),
  })]
}

function buildGraph(
  anchors: PlanPoint[],
  rooms: DetectedRoom[],
  review: RoomReviewState,
  seedDigest: string,
  terminations: RouteTerminations,
  panel: Device,
  destination: Device,
): Map<string, GraphNode> {
  const walls: Wall[] = []
  const openingPoints: PlanPoint[] = []
  const initialPoints = [...anchors]
  // Facing side connections need a jog between symbols when their heights
  // differ. Following the symbol edge itself would overlap the printed glyph.
  const start = terminations.source?.anchor
  const end = terminations.target?.anchor
  const facing = start && end && start.y !== end.y &&
    decimal(start.y).eq(panel.at.y) && decimal(end.y).eq(destination.at.y) &&
    decimal(start.x).minus(panel.at.x).times(decimal(end.x).minus(start.x)).gt(0) &&
    decimal(end.x).minus(destination.at.x).times(decimal(start.x).minus(end.x)).gt(0)
  if (facing) {
    const x = decimal(start.x).plus(end.x).div(2).toFixed()
    initialPoints.push({ x, y: start.y }, { x, y: end.y })
  }
  for (const room of rooms) {
    const polygon = room.polygon.map(normalizedPoint)
    const openings = room.openings.map(opening => {
      const at = normalizedPoint(opening.at)
      const sourcePathIds = [...opening.sourcePathIds].sort()
      return {
        id: sourcePathIds.length === 1 ? sourcePathIds[0]
          : deterministicUuid(seedDigest, `opening:${room.detectionId}:${canonicalize({ sourcePathIds, at })}`),
        at,
      }
    })
    for (const opening of openings) {
      openingPoints.push(opening.at)
      initialPoints.push(opening.at)
    }
    for (let index = 0; index < polygon.length; index += 1) {
      const a = polygon[index], b = polygon[(index + 1) % polygon.length]
      if (samePoint(a, b)) continue
      walls.push({ a, b, detectionId: room.detectionId, openings: openings.filter(opening => onSegment(opening.at, a, b)) })
      initialPoints.push(a)
    }
  }

  // Connect non-collinear anchors through deterministic orthogonal bend
  // candidates. Wall intersections below still split and validate every edge.
  const bendPointKeys = new Set(initialPoints.map(pointKey))
  const bendOrigins = [...initialPoints]
  for (let leftIndex = 0; leftIndex < bendOrigins.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < bendOrigins.length; rightIndex += 1) {
      const left = bendOrigins[leftIndex], right = bendOrigins[rightIndex]
      for (const at of [{ x: left.x, y: right.y }, { x: right.x, y: left.y }]) {
        if (bendPointKeys.has(pointKey(at))) continue
        bendPointKeys.add(pointKey(at))
        initialPoints.push(at)
      }
    }
  }

  const nodes = new Map<string, GraphNode>()
  for (const at of initialPoints) {
    const id = nodeId(at)
    if (!nodes.has(id)) nodes.set(id, { id, at, edges: [] })
  }
  const ordered = [...nodes.values()].sort((left, right) => left.id.localeCompare(right.id))
  const terminationAnchors = [terminations.source, terminations.target]
    .filter((termination): termination is GenerationRouteTermination => termination !== null)
    .map(termination => termination.anchor)

  for (let leftIndex = 0; leftIndex < ordered.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < ordered.length; rightIndex += 1) {
      const left = ordered[leftIndex], right = ordered[rightIndex]
      if (left.at.x !== right.at.x && left.at.y !== right.at.y) continue
      const split = new Map<string, PlanPoint>([[pointKey(left.at), left.at], [pointKey(right.at), right.at]])
      for (const wall of walls) {
        for (const point of segmentIntersections(left.at, right.at, wall)) split.set(pointKey(point), point)
      }
      for (const opening of openingPoints) {
        if (onSegment(opening, left.at, right.at)) split.set(pointKey(opening), opening)
      }
      const horizontal = left.at.y === right.at.y
      const points = [...split.values()].sort((a, b) => {
        const comparison = horizontal ? decimal(a.x).comparedTo(decimal(b.x)) : decimal(a.y).comparedTo(decimal(b.y))
        return comparison || pointKey(a).localeCompare(pointKey(b))
      })

      for (let index = 1; index < points.length; index += 1) {
        const a = points[index - 1], b = points[index]
        if (samePoint(a, b)) continue
        if (facing && !horizontal && [a, b].some(point => samePoint(point, start) || samePoint(point, end))) continue
        const midpoint = normalizedPoint({
          x: decimal(a.x).plus(b.x).div(2).toFixed(), y: decimal(a.y).plus(b.y).div(2).toFixed(),
        })
        if (walls.some(wall => onSegment(midpoint, wall.a, wall.b))) continue
        let rejected = false
        const crossings = new Map<string, CrossReference>()
        for (const wall of walls) {
          for (const crossing of segmentIntersections(a, b, wall)) {
            const isDeviceEndpoint = terminationAnchors.some(anchor => samePoint(crossing, anchor) &&
              (samePoint(crossing, a) || samePoint(crossing, b)))
            if (isDeviceEndpoint) continue
            const opening = wall.openings.find(candidate => samePoint(candidate.at, crossing))
            const reviewState = review.rooms.find(room => room.detectionId === wall.detectionId)?.state
            if (opening) {
              crossings.set(`${wall.detectionId}\0${opening.id}\0${pointKey(crossing)}`, {
                detectionId: wall.detectionId, openingId: opening.id, crossing,
              })
            } else if (reviewState && reviewState !== 'confirmed') {
              crossings.set(`${wall.detectionId}\0\0${pointKey(crossing)}`, {
                detectionId: wall.detectionId, openingId: null, crossing,
              })
            } else {
              rejected = true
            }
          }
        }
        if (rejected) continue
        const aId = nodeId(a), bId = nodeId(b)
        if (!nodes.has(aId)) nodes.set(aId, { id: aId, at: a, edges: [] })
        if (!nodes.has(bId)) nodes.set(bId, { id: bId, at: b, edges: [] })
        const cost = decimal(b.x).minus(a.x).abs().plus(decimal(b.y).minus(a.y).abs())
        const crossingRows = [...crossings.values()].sort((x, y) => canonicalize(x).localeCompare(canonicalize(y)))
        nodes.get(aId)!.edges.push({ to: bId, cost, crossings: crossingRows })
        nodes.get(bId)!.edges.push({ to: aId, cost, crossings: crossingRows })
      }
    }
  }
  for (const node of nodes.values()) {
    node.edges.sort((left, right) => left.to.localeCompare(right.to))
  }
  return nodes
}

function shortestPath(
  graph: Map<string, GraphNode>,
  source: PlanPoint,
  target: PlanPoint,
): { points: PlanPoint[]; edges: { from: string; edge: GraphEdge }[] } | null {
  const sourceId = nodeId(source), targetId = nodeId(target)
  if (!graph.has(sourceId) || !graph.has(targetId)) return null
  if (sourceId === targetId) return { points: [source], edges: [] }
  const distances = new Map<string, Decimal>([[sourceId, decimal(0)]])
  const previous = new Map<string, { from: string; edge: GraphEdge }>()
  const visited = new Set<string>()
  while (true) {
    const current = [...distances.keys()].filter(id => !visited.has(id)).sort((left, right) => {
      const comparison = distances.get(left)!.comparedTo(distances.get(right)!)
      return comparison || left.localeCompare(right)
    })[0]
    if (!current) return null
    if (current === targetId) break
    visited.add(current)
    for (const edge of graph.get(current)?.edges ?? []) {
      if (visited.has(edge.to)) continue
      const candidate = distances.get(current)!.plus(edge.cost)
      const existing = distances.get(edge.to)
      const prior = previous.get(edge.to)
      if (existing === undefined || candidate.lt(existing) ||
          (candidate.eq(existing) && (prior === undefined || current.localeCompare(prior.from) < 0))) {
        distances.set(edge.to, candidate)
        previous.set(edge.to, { from: current, edge })
      }
    }
  }
  const edges: { from: string; edge: GraphEdge }[] = []
  let current = targetId
  while (current !== sourceId) {
    const step = previous.get(current)
    if (!step) return null
    edges.push(step)
    current = step.from
  }
  edges.reverse()
  return { points: [source, ...edges.map(step => graph.get(step.edge.to)!.at)], edges }
}

function routeGeometry(
  graph: Map<string, GraphNode>,
  source: PlanPoint,
  targets: Target[],
  terminations: RouteTerminations,
): { vertices: PlanPoint[]; crossings: GenerationRouteEvidence['crossedGeometry'] } | null {
  const vertices: PlanPoint[] = [source]
  const crossings: GenerationRouteEvidence['crossedGeometry'] = []
  let current = source
  for (const target of [...targets].sort((left, right) => left.device.id.localeCompare(right.device.id))) {
    const path = shortestPath(graph, current, target.anchor)
    if (!path) return null
    for (const step of path.edges) {
      const segmentIndex = vertices.length - 1
      vertices.push(graph.get(step.edge.to)!.at)
      for (const crossing of step.edge.crossings) crossings.push({ ...crossing, segmentIndex })
    }
    if (!path.edges.length && !samePoint(vertices[vertices.length - 1], target.anchor)) vertices.push(target.anchor)
    current = target.anchor
  }
  if (terminations.source && (!samePoint(vertices[0], terminations.source.anchor) ||
      vertices.slice(1).some(vertex => samePoint(vertex, terminations.source!.anchor)))) return null
  if (terminations.target && (!samePoint(vertices[vertices.length - 1], terminations.target.anchor) ||
      vertices.slice(0, -1).some(vertex => samePoint(vertex, terminations.target!.anchor)))) return null
  return { vertices, crossings }
}

function exactLength(vertices: PlanPoint[], scale: ConfirmedPlanScale): string {
  let length = decimal(0)
  for (let index = 1; index < vertices.length; index += 1) {
    length = length.plus(decimal(vertices[index].x).minus(vertices[index - 1].x).abs())
      .plus(decimal(vertices[index].y).minus(vertices[index - 1].y).abs())
  }
  return normalizeDecimalText(length.times(scale.planFeetPerPdfPoint.numerator)
    .div(scale.planFeetPerPdfPoint.denominator).toFixed())
}

function optionalNumber(fact: Fact | null): number | undefined {
  if (!checked(fact)) return undefined
  const value = Number(fact!.value)
  return Number.isFinite(value) && value >= 0 && value <= 1e8 ? value : undefined
}

function exactPositiveInteger(fact: Fact | null): number | null {
  if (!fact || fact.value === null) return null
  const value = Number(fact.value)
  return Number.isSafeInteger(value) && value > 0 ? value : null
}

function conductorEvidence(targets: Target[], panel: ResolvedPanelEvidence) {
  const facts = targets.map(target => ({
    wire: exactModelFact(target.placement, 'circuit.wire'),
    ohms: exactModelFact(target.placement, 'circuit.ohmsPer1000Ft'),
    volts: exactModelFact(target.placement, 'circuit.sourceVolts'),
    minimum: exactModelFact(target.placement, 'circuit.minimumVolts'),
    ampacity: exactModelFact(target.placement, 'circuit.ampacity'),
    radial: exactModelFact(target.placement, 'circuit.radial'),
    eol: exactModelFact(target.placement, 'endOfLine.device'),
  }))
  // Different fact IDs may carry the same exact value across equivalent groups.
  const common = (key: keyof typeof facts[number], value: (fact: Fact) => string | null): string | null => {
    const rows = facts.map(row => row[key])
    if (rows.some(fact => !checked(fact))) return null
    const values = rows.map(fact => value(fact!))
    return values.every(item => item === values[0]) ? values[0] : null
  }
  const wireFact = facts.map(row => row.wire).find(checked) ?? null
  const wire = common('wire', fact => fact.unit)
  const ohms = common('ohms', fact => fact.value)
  const volts = common('volts', fact => fact.value)
  const minimum = common('minimum', fact => fact.value)
  const ampacity = common('ampacity', fact => fact.value)
  const radial = facts.every(row => checked(row.radial) && row.radial!.unit === 'true')
  const eol = common('eol', fact => fact.unit)
  return {
    inputs: {
      wire,
      ohmsPerThousandFeet: ohms,
      sourceVolts: volts,
      minimumVolts: minimum,
      ampacityA: ampacity,
      limitA: panel.perNacRatingA,
      extraOhms: radial ? '0' : null,
    },
    circuit: {
      ...(wireFact?.source ? { source: `${wireFact.source.documentId}@${wireFact.source.revision};digest=${wireFact.source.digest}` } : {}),
      ...(wire ? { wire } : {}),
      ...(optionalNumber(facts[0]?.ampacity ?? null) !== undefined && ampacity !== null ? { ampacity: decimal(ampacity).times(1000).toNumber() } : {}),
      ...(panel.perNacRatingA !== null ? { limit: decimal(panel.perNacRatingA).times(1000).toNumber() } : {}),
      ...(radial ? { extra: 0, radial: true } : {}),
      ...(ohms !== null ? { ohms: Number(ohms) } : {}),
      ...(volts !== null ? { volts: Number(volts) } : {}),
      ...(minimum !== null ? { minimum: Number(minimum) } : {}),
    },
    eol,
  }
}

function assertionLimits(target: Target): { count: number; current: Decimal | null } {
  const assertions = target.group.assertions.filter(assertion => assertion.circuitType === 'NAC' &&
    !assertion.prohibition && ['source-checked', 'engineering-reviewed'].includes(assertion.verification))
  return {
    count: assertions.reduce((limit, assertion) => Math.min(limit, assertion.countLimit ?? limit), Number.POSITIVE_INFINITY),
    current: assertions.reduce<Decimal | null>((limit, assertion) => {
      if (!assertion.currentLimit || assertion.currentLimit.unit !== 'mA') return limit
      const value = decimal(assertion.currentLimit.value)
      return limit === null || value.lt(limit) ? value : limit
    }, null),
  }
}

function allocateNac(targets: Target[], panel: ResolvedPanelEvidence): Target[][] | null {
  const circuits: Target[][] = []
  let current: Target[] = []
  const counts = new Map<string, number>()
  const currents = new Map<string, Decimal>()
  let currentTotal = decimal(0)
  const panelLimit = panel.perNacRatingA === null ? null : decimal(panel.perNacRatingA).times(1000)
  const canAdd = (target: Target) => {
    const limits = assertionLimits(target)
    const count = counts.get(target.group.digest) ?? 0
    const prior = currents.get(target.group.digest) ?? decimal(0)
    const load = target.device.load?.nacMa
    if (load === undefined || !Number.isFinite(load)) return false
    return count + 1 <= limits.count &&
      (limits.current === null || prior.plus(load).lte(limits.current)) &&
      (panelLimit === null || currentTotal.plus(load).lte(panelLimit))
  }
  for (const target of [...targets].sort((left, right) => left.device.id.localeCompare(right.device.id))) {
    if (current.length && !canAdd(target)) {
      circuits.push(current)
      current = []
      counts.clear()
      currents.clear()
      currentTotal = decimal(0)
    }
    if (!canAdd(target)) return null
    current.push(target)
    counts.set(target.group.digest, (counts.get(target.group.digest) ?? 0) + 1)
    currents.set(target.group.digest, (currents.get(target.group.digest) ?? decimal(0)).plus(target.device.load!.nacMa!))
    currentTotal = currentTotal.plus(target.device.load!.nacMa!)
  }
  if (current.length) circuits.push(current)
  return circuits
}

export async function routeGenerationCircuits(input: RoutingInput): Promise<{
  project: Project
  routes: GenerationRouteEvidence[]
  findings: PlacementFinding[]
  digest: string
}> {
  const base = projectSchema.parse(input.project)
  const floor = base.floors.find(candidate => candidate.id === input.floorId)
  if (!floor) throw new Error('The generation routing floor is unavailable.')
  if (await contentDigest(input.detection) !== input.detection.digest ||
      await contentDigest(input.review) !== input.review.digest ||
      await contentDigest(input.scale) !== input.scale.digest) {
    throw new Error('Generation routing detection, review, or scale evidence has a stale digest.')
  }
  const seedDigest = await generationSeedDigest(input.seed)
  const findings: PlacementFinding[] = []
  const resolvedPanel = input.equipment.panel
  if (!resolvedPanel) {
    findings.push(finding('generation-route-panel-unresolved', 'Exact generated panel evidence is required before routing.'))
    const result = { project: base, routes: [], findings }
    return { ...result, digest: await contentDigest({ routes: result.routes, findings: result.findings }) }
  }
  const devices = new Map(floor.devices.map(device => [device.id, device]))
  const placements = [...input.placements].sort((left, right) =>
    left.proposal.generation.requirements[0].requirementId.localeCompare(right.proposal.generation.requirements[0].requirementId))

  let panelPlacement: GeneratedPlacement | undefined
  let panelDevice: Device | undefined
  const panelAnchors: Partial<Record<CircuitKind, PlanPoint>> = {}
  const candidates: Target[] = []
  const unresolvedRooms = new Set<string>()
  let sharedCircuitUnresolved = false
  for (const placement of placements) {
    const requirement = placement.proposal.generation.requirements[0]
    const group = placement.proposal.generation.equipment[0]
    const review = input.review.rooms.find(room => room.detectionId === requirement.detectionId)
    if (requirement.detectionId !== null && review?.state !== 'confirmed') unresolvedRooms.add(requirement.detectionId)
    if (requirement.inputs.sharedCircuitResolved?.value !== undefined &&
        requirement.inputs.sharedCircuitResolved.value !== true) sharedCircuitUnresolved = true
    for (const deviceId of placement.deviceIds) {
      const device = devices.get(deviceId)
      if (!device) {
        findings.push(finding('generation-route-device-missing', 'A generated placement device is missing from the materialized project.', { deviceId }))
        continue
      }
      const isPanel = device.kind === 'P' && requirement.definition.requirement.semantic === 'fire-alarm-control-panel'
      if (isPanel) {
        if (panelPlacement && panelDevice?.id !== device.id) {
          findings.push(finding('generation-route-panel-ambiguous', 'Exactly one generated fire alarm control panel is required.'))
        }
        panelPlacement = placement
        panelDevice = device
        for (const kind of ['NAC', 'SLC', 'P-Link'] as const) {
          const anchor = deviceAnchor(device, placement, kind)
          if (anchor) panelAnchors[kind] = anchor
          else delete panelAnchors[kind]
        }
        continue
      }
      const anchor = deviceAnchor(device, placement)
      if (!anchor) {
        findings.push(finding('generation-route-anchor-unresolved', 'An exact reviewed symbol connection anchor is unavailable.', { deviceId }))
        continue
      }
      const kind: CircuitKind = device.kind === 'HS' || device.kind === 'V' ? 'NAC'
        : device.kind === 'P' && requirement.definition.requirement.semantic === 'remote-nac-power-supply' ? 'P-Link' : 'SLC'
      candidates.push({ device, placement, group, kind, anchor })
    }
  }
  for (const detectionId of unresolvedRooms) {
    findings.push(finding('generation-route-unresolved-room', 'Pending or skipped room geometry blocks generated routes for that room.', { detectionId }))
  }
  if (sharedCircuitUnresolved) {
    findings.push(finding('generation-route-shared-circuit-unresolved', 'The shared-circuit dependency is not resolved; generated assignments remain unresolved.'))
  }
  const lockedRouteIds = new Set(floor.routes.filter(route => route.locked).map(route => route.id))
  const preservedLockedMemberIds = new Set<string>()
  const allowedCandidates = candidates.filter(target => {
    const detectionId = target.placement.proposal.generation.requirements[0].detectionId
    return (detectionId === null || !unresolvedRooms.has(detectionId)) && !sharedCircuitUnresolved
  })
  for (const target of [...allowedCandidates]) {
    const lockedRouteId = [target.device.load?.nac, target.device.load?.slc, target.device.load?.pLink]
      .find(routeId => routeId !== undefined && lockedRouteIds.has(routeId))
    if (!lockedRouteId) continue
    preservedLockedMemberIds.add(target.device.id)
    allowedCandidates.splice(allowedCandidates.indexOf(target), 1)
    findings.push(finding('generation-route-locked',
      'A generated device already assigned to a locked route was preserved and excluded from replanning.',
      { deviceId: target.device.id, routeId: lockedRouteId }))
  }

  if (!panelPlacement || !panelDevice) {
    if (allowedCandidates.length) findings.push(finding('generation-route-panel-unresolved', 'A generated panel connection anchor is required as the circuit source.'))
  }
  for (const kind of ['SLC', 'P-Link'] as const) {
    const rows = allowedCandidates.filter(target => target.kind === kind)
    if (!rows.length) continue
    const protocols = new Map<string, string>()
    for (const target of rows) {
      const protocol = exactModelFact(target.placement, 'addressing.protocol')?.unit ?? null
      const assignment = input.identities.addresses.find(row => row.deviceId === target.device.id)
      if (!protocol || !exactPanelFact(resolvedPanel, 'addressing.protocol', protocol) ||
          target.group.compatibility.state !== 'compatible' || (kind === 'SLC' && assignment?.basis !== 'documented-addressable')) {
        findings.push(finding('generation-route-protocol-unresolved', `Exact ${kind} protocol, compatibility, and assignment evidence are required.`, { deviceId: target.device.id }))
      } else {
        protocols.set(target.device.id, protocol)
      }
    }
    if (protocols.size !== rows.length) allowedCandidates.splice(0, allowedCandidates.length, ...allowedCandidates.filter(target => target.kind !== kind))
  }

  const generatedIds = new Set(placements.flatMap(placement => placement.deviceIds))
  const project = structuredClone(base)
  const outputFloor = project.floors.find(candidate => candidate.id === input.floorId)!
  for (const device of outputFloor.devices) {
    if (!generatedIds.has(device.id) || device.locked || preservedLockedMemberIds.has(device.id) || !device.load) continue
    const load = device.load
    if (load.nac && !lockedRouteIds.has(load.nac)) delete load.nac
    if (load.slc && !lockedRouteIds.has(load.slc)) delete load.slc
    if (load.pLink && !lockedRouteIds.has(load.pLink)) delete load.pLink
  }

  const outputRoutes: GenerationRouteEvidence[] = []
  const planned: { kind: CircuitKind; sequence: number; targets: Target[] }[] = []
  for (const kind of ['NAC', 'SLC', 'P-Link'] as const) {
    const rows = allowedCandidates.filter(target => target.kind === kind)
    if (!rows.length) continue
    if (!panelAnchors[kind]) {
      findings.push(finding('generation-route-anchor-unresolved', 'An exact reviewed panel connection anchor is unavailable for this circuit kind.', { kind }))
      continue
    }
    if (rows.some(target => target.group.compatibility.state !== 'compatible')) {
      findings.push(finding('generation-route-compatibility-unresolved', `Exact ${kind} compatibility evidence is required.`))
      continue
    }
    if (kind === 'NAC') {
      const allocations = allocateNac(rows, resolvedPanel)
      const capacityFact = exactPanelFact(resolvedPanel, 'circuitCapacity.nac')
      const documentedCircuits = exactPositiveInteger(capacityFact)
      if (!allocations || documentedCircuits === null || allocations.length > documentedCircuits) {
        findings.push(finding('generation-route-capacity-exhausted', 'Documented NAC count/current/circuit capacity is exhausted; no partial generated NAC assignment was made.'))
        continue
      }
      allocations.forEach((targets, index) => planned.push({ kind, sequence: index + 1, targets }))
    } else if (kind === 'SLC') {
      const protocols = new Set(rows.map(target => exactModelFact(target.placement, 'addressing.protocol')?.unit))
      const protocol = protocols.size === 1 ? [...protocols][0] : undefined
      const capacity = protocol ? exactPositiveInteger(exactPanelFact(resolvedPanel, 'addressCapacity', protocol)) : null
      let requiredAddresses = 0
      for (const target of rows) {
        const use = target.device.load?.addresses
        if (use === undefined || !Number.isSafeInteger(use) || use <= 0) {
          requiredAddresses = Number.POSITIVE_INFINITY
          break
        }
        requiredAddresses += use
      }
      if (capacity === null || !Number.isSafeInteger(requiredAddresses) || requiredAddresses > capacity) {
        findings.push(finding('generation-route-address-capacity-exhausted',
          'Documented positive SLC address capacity is missing, invalid, or exhausted; no generated SLC assignment was made.'))
        continue
      }
      planned.push({ kind, sequence: 1, targets: rows })
    } else {
      planned.push({ kind, sequence: 1, targets: rows })
    }
  }

  const graphAnchors = [...Object.values(panelAnchors), ...allowedCandidates.map(target => target.anchor)]
  for (const plan of planned) {
    const routeId = deterministicUuid(seedDigest, `circuit-route:${plan.kind}:${plan.sequence}`)
    const existingIndex = outputFloor.routes.findIndex(route => route.id === routeId)
    const existing = existingIndex >= 0 ? outputFloor.routes[existingIndex] : undefined
    if (existing?.locked) {
      findings.push(finding('generation-route-locked', 'A locked generated route and its membership were preserved without modification.', { routeId }))
      continue
    }
    const finalTarget = [...plan.targets].sort((left, right) => left.device.id.localeCompare(right.device.id)).at(-1)!
    const sourceAnchor = wallMountedDeviceAnchor(panelDevice!, panelPlacement!, plan.kind)
    const targetAnchor = wallMountedDeviceAnchor(finalTarget.device, finalTarget.placement, plan.kind)
    const terminations: RouteTerminations = {
      source: sourceAnchor ? { deviceId: panelDevice!.id, anchor: sourceAnchor } : null,
      target: targetAnchor ? { deviceId: finalTarget.device.id, anchor: targetAnchor } : null,
    }
    const graph = buildGraph(graphAnchors, input.detection.rooms, input.review, seedDigest, terminations, panelDevice!, finalTarget.device)
    const geometry = routeGeometry(graph, panelAnchors[plan.kind]!, plan.targets, terminations)
    if (!geometry) {
      findings.push(finding('generation-route-wall-crossing', 'No orthogonal path reaches every generated target through recorded openings without crossing a wall.', { routeId }))
      if (existingIndex >= 0) outputFloor.routes.splice(existingIndex, 1)
      continue
    }
    const labelPrefix = input.template.identityConvention.circuitPrefixes[plan.kind]
    const label = `${labelPrefix}-${String(plan.sequence).padStart(2, '0')}`
    let conductorInputs: GenerationRouteEvidence['conductorInputs'] = {
      wire: null, ohmsPerThousandFeet: null, sourceVolts: null, minimumVolts: null,
      ampacityA: null, limitA: null, extraOhms: null,
    }
    let circuit: Route['circuit']
    let eolDeviceId: string | null = null
    const assumptions = [
      'Orthogonal exact-Decimal shortest path with stable node-ID tie-breaking.',
      `Confirmed scale ${input.scale.planFeetPerPdfPoint.numerator}/${input.scale.planFeetPerPdfPoint.denominator} plan feet per source point.`,
    ]
    if (plan.kind === 'NAC') {
      const conductor = conductorEvidence(plan.targets, resolvedPanel)
      conductorInputs = conductor.inputs
      circuit = conductor.circuit
      if (conductor.eol) {
        eolDeviceId = deterministicUuid(seedDigest, `eol:${routeId}`)
        assumptions.push(`EOL marker evidence: ${conductor.eol}; deterministic ID ${eolDeviceId}.`)
      }
      if (conductor.inputs.extraOhms === '0') assumptions.push('Zero additional one-way route length; the retained extraOhms contract field is zero for this fixture boundary.')
    } else if (plan.kind === 'SLC') {
      const protocol = exactModelFact(plan.targets[0].placement, 'addressing.protocol')?.unit
      const capacity = protocol ? exactPanelFact(resolvedPanel, 'addressCapacity', protocol) : null
      const addresses = exactPositiveInteger(capacity)
      circuit = addresses !== null ? { addresses } : {}
      assumptions.push('SLC address capacity is panel evidence; unresolved conductor and current inputs remain absent.')
    } else {
      assumptions.push('P-Link geometry is retained separately; no NAC/SLC calculation identity is assigned.')
    }
    const route: Route = {
      id: routeId, label, kind: plan.kind, points: geometry.vertices.map(numericPoint), locked: false,
      ...(circuit && Object.keys(circuit).length ? { circuit } : {}),
    }
    if (existingIndex >= 0) outputFloor.routes[existingIndex] = route
    else outputFloor.routes.push(route)
    for (const target of plan.targets) {
      const device = outputFloor.devices.find(candidate => candidate.id === target.device.id)!
      if (device.locked) continue
      device.load = { ...(device.load ?? {}) }
      if (plan.kind === 'NAC') device.load.nac = routeId
      else if (plan.kind === 'SLC') device.load.slc = routeId
      else device.load.pLink = routeId
    }
    const unsigned = {
      routeId,
      sourceDeviceIds: [panelDevice!.id],
      targetDeviceIds: plan.targets.map(target => target.device.id).sort(),
      kind: plan.kind,
      orderedVertices: geometry.vertices,
      crossedGeometry: geometry.crossings,
      exactLengthFeet: exactLength(geometry.vertices, input.scale),
      conductorInputs,
      eolDeviceId,
      assumptions,
    }
    outputRoutes.push({ ...unsigned, digest: await contentDigest(unsigned) })
  }

  findings.sort((left, right) => canonicalize(left).localeCompare(canonicalize(right)))
  outputRoutes.sort((left, right) => left.kind.localeCompare(right.kind) || left.routeId.localeCompare(right.routeId))
  const result = { project: projectSchema.parse(project), routes: outputRoutes, findings }
  return { ...result, digest: await contentDigest({ routes: result.routes, findings: result.findings }) }
}
