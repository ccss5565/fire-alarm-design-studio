import Decimal from 'decimal.js'
import type { NacRouteBinding } from './acceptance.ts'
import { canonicalize, contentDigest } from './canonical.ts'
import { projectSchema, type Floor, type Point, type Project } from './design.ts'
import type { ResolvedPanelEvidence, ResolverFinding } from './equipmentResolution.ts'
import type { GenerationRouteEvidence } from './generationRouting.ts'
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

function strictElectricalInput(
  project: Project,
  floorId: string,
  routeEvidence: GenerationRouteEvidence[],
  panel: ResolvedPanelEvidence,
) {
  const floor = project.floors.find(candidate => candidate.id === floorId)
  return {
    floorId,
    routeEvidence: [...routeEvidence].sort((left, right) => left.routeId.localeCompare(right.routeId)),
    panel: {
      perNacRatingA: panel.perNacRatingA,
      sharedSupplyRatingA: panel.sharedSupplyRatingA,
      findings: panel.findings,
    },
    worksheet: project.worksheet ?? null,
    routes: (floor?.routes ?? []).map(route => ({
      id: route.id, kind: route.kind, points: route.points, circuit: route.circuit ?? null,
    })),
    devices: project.floors.flatMap(candidate => candidate.devices.map(device => ({
      id: device.id, floorId: candidate.id, kind: device.kind, load: device.load ?? null,
    }))),
  }
}

export async function evaluateGenerationElectrical(input: {
  project: Project
  floorId: string
  routeEvidence: GenerationRouteEvidence[]
  panel: ResolvedPanelEvidence
}): Promise<GenerationElectricalResult> {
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
    for (const finding of evidenceFindings.get(routeId) ?? []) {
      addFinding(summary.findings, finding.code, finding.message)
    }
    summary.acceptBlocked = summary.acceptBlocked || summary.findings.some(finding => finding.blocking) ||
      summary.perNac.state !== 'Pass' || summary.sharedSupply.state !== 'Pass'
  }
  for (const summary of Object.values(evaluated.routes)) {
    for (const finding of summary.findings) addFinding(findings, finding.code, finding.message)
  }

  const inputDigest = await contentDigest(digestRecord(
    strictElectricalInput(project, input.floorId, input.routeEvidence, input.panel),
  ))
  const unsignedResult = {
    calculation: evaluated.calculation,
    routes: evaluated.routes,
    findings,
    inputDigest,
  }
  return { ...unsignedResult, resultDigest: await contentDigest(digestRecord(unsignedResult)) }
}
