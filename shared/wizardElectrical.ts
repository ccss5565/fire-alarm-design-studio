import Decimal from 'decimal.js'
import type { NacRouteBinding } from './acceptance.ts'
import { canonicalize, contentDigest } from './canonical.ts'
import type { Project } from './design.ts'
import { calculate, continuousCapacity } from './electrical.ts'
import type { ResolvedPanelEvidence, ResolverFinding } from './equipmentResolution.ts'

export type WizardCapacitySummary = {
  state: 'Pass' | 'Fail' | 'Unavailable'
  ratingA: string | null
  usedA: string | null
  reserveA: string | null
  usableA: string | null
  remainingA: string | null
}

export type WizardRouteSummary = {
  selectedDeviceContributionMa: string | null
  selectedDeviceContributionLabel: 'Partial — selected devices only'
  fullRoute: ReturnType<typeof calculate>['circuits'][number] | null
  membershipDigest: string
  membershipCurrent: boolean
  perNac: WizardCapacitySummary
  sharedSupply: WizardCapacitySummary
  acceptBlocked: boolean
  findings: ResolverFinding[]
}

function membershipContent(project: Project, floorId: string, routeId: string) {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  return {
    floorId,
    routeId,
    kind: 'NAC' as const,
    memberIds: (floor?.devices ?? [])
      .filter((device) => device.load?.nac === routeId)
      .map((device) => device.id)
      .sort(),
  }
}

export async function routeMembershipDigest(
  project: Project,
  floorId: string,
  routeId: string,
): Promise<string> {
  return contentDigest(membershipContent(project, floorId, routeId))
}

function addFinding(
  findings: ResolverFinding[],
  code: string,
  message: string,
  blocking = true,
) {
  if (!findings.some((finding) => finding.code === code && finding.message === message)) {
    findings.push({ code, message, blocking })
  }
}

function panelCapacity(usedMa: number | null, ratingA: string | null): WizardCapacitySummary {
  const usedA = usedMa === null ? null : new Decimal(usedMa).div(1000).toFixed()
  const result = continuousCapacity({ used: usedA, limit: ratingA, unit: 'A' })
  const values = result.values
  const state = result.findings.length || values.remaining === null
    ? 'Unavailable'
    : new Decimal(values.remaining).isNegative() ? 'Fail' : 'Pass'
  return {
    state,
    ratingA,
    usedA,
    reserveA: values.reserve,
    usableA: values.usable,
    remainingA: values.remaining,
  }
}

function evaluateWizardBinding(
  project: Project,
  binding: NacRouteBinding,
  selectedDeviceIds: readonly string[],
  panel: ResolvedPanelEvidence,
  calculation: ReturnType<typeof calculate>,
): WizardRouteSummary {
  const findings: ResolverFinding[] = panel.findings.map((finding) => ({ ...finding }))
  const floor = project.floors.find((candidate) => candidate.id === binding.floorId)
  const route = floor?.routes.find((candidate) => candidate.id === binding.routeId)
  const routeOnAnotherFloor = project.floors.some((candidate) =>
    candidate.id !== binding.floorId && candidate.routes.some((item) => item.id === binding.routeId))

  if (binding.kind !== 'NAC') {
    addFinding(findings, 'binding-kind-mismatch', 'The wizard route binding must be for a NAC.')
  }
  if (!route) {
    addFinding(
      findings,
      routeOnAnotherFloor ? 'route-floor-mismatch' : 'route-not-found',
      routeOnAnotherFloor
        ? 'The selected route is on a different floor; choose the route on the bound floor.'
        : 'The selected NAC route is missing or was deleted; choose an existing route.',
    )
  } else if (route.kind !== 'NAC') {
    addFinding(findings, 'route-kind-mismatch', 'The selected route is not a NAC route.')
  }

  const membershipDigest = synchronousContentDigest(membershipContent(
    project,
    binding.floorId,
    binding.routeId,
  ))
  const membershipCurrent = membershipDigest === binding.membershipDigest
  if (!membershipCurrent) {
    addFinding(
      findings,
      'stale-route-membership',
      'Route membership changed after the binding was created; review and restage the selection.',
    )
  }

  if (!selectedDeviceIds.length) {
    addFinding(findings, 'selected-devices-empty', 'Select at least one existing appliance.')
  }
  if (new Set(selectedDeviceIds).size !== selectedDeviceIds.length) {
    addFinding(findings, 'selected-device-duplicate', 'Each selected device ID must be unique.')
  }

  let selectedCurrentAvailable = selectedDeviceIds.length > 0
  let selectedContribution = new Decimal(0)
  for (const deviceId of new Set(selectedDeviceIds)) {
    const device = floor?.devices.find((candidate) => candidate.id === deviceId)
    if (!device) {
      const onAnotherFloor = project.floors.some((candidate) =>
        candidate.id !== binding.floorId && candidate.devices.some((item) => item.id === deviceId))
      addFinding(
        findings,
        onAnotherFloor ? 'selected-device-floor-mismatch' : 'selected-device-not-found',
        onAnotherFloor
          ? `Selected device ${deviceId} is on another floor.`
          : `Selected device ${deviceId} is missing or was deleted.`,
      )
      selectedCurrentAvailable = false
      continue
    }
    if (device.kind !== 'HS' && device.kind !== 'V') {
      addFinding(
        findings,
        'selected-device-kind-ineligible',
        `${device.label} is not a NAC-eligible horn/strobe or strobe symbol.`,
      )
    }
    if (device.load?.nac !== binding.routeId) {
      addFinding(
        findings,
        'selected-device-route-mismatch',
        `${device.label} must already be assigned to the selected NAC route; no assignment was changed.`,
      )
    }
    if (device.load?.nacMa == null) {
      addFinding(
        findings,
        'selected-device-current-unavailable',
        `${device.label} has no resolved NAC current; the partial subtotal is unavailable.`,
      )
      selectedCurrentAvailable = false
    } else {
      selectedContribution = selectedContribution.plus(device.load.nacMa)
    }
  }

  const calculatedRoute = calculation.circuits.find((circuit) => circuit.id === binding.routeId)
  const fullRoute = route?.kind === 'NAC' && binding.kind === 'NAC' && calculatedRoute?.kind === 'NAC'
    ? calculatedRoute
    : null
  if (fullRoute?.load.used === null) {
    addFinding(
      findings,
      'full-route-current-unavailable',
      'Every current route member needs resolved NAC current; unselected members are not omitted.',
    )
  }
  if (fullRoute && (fullRoute.loop === null || fullRoute.drop === null ||
      fullRoute.end === null || fullRoute.margin === null)) {
    addFinding(
      findings,
      'route-drop-unavailable',
      'Full-route voltage drop is unavailable until route and member inputs are resolved.',
    )
  }

  const routeMemberIds = new Set((floor?.devices ?? [])
    .filter((device) => device.load?.nac === binding.routeId)
    .map((device) => device.id))
  for (const issue of calculation.issues) {
    if (issue.target !== binding.routeId && !routeMemberIds.has(issue.target)) continue
    addFinding(
      findings,
      issue.exceeded ? 'electrical-limit-exceeded' : 'electrical-input-unresolved',
      `${issue.label}: ${issue.problem}`,
    )
  }

  const perNac = panelCapacity(fullRoute?.load.used ?? null, panel.perNacRatingA)
  const sharedSupply = panelCapacity(calculation.supply.used, panel.sharedSupplyRatingA)
  if (perNac.state === 'Unavailable') {
    addFinding(findings, 'per-nac-unavailable', 'The panel per-NAC capacity result is unavailable.')
  }
  if (sharedSupply.state === 'Unavailable') {
    addFinding(
      findings,
      'shared-supply-unavailable',
      'Aggregate NAC, I/O and P-Link inputs or the shared-supply rating are unavailable; this is not a Pass.',
    )
  }

  return {
    selectedDeviceContributionMa: selectedCurrentAvailable ? selectedContribution.toFixed() : null,
    selectedDeviceContributionLabel: 'Partial — selected devices only',
    fullRoute,
    membershipDigest,
    membershipCurrent,
    perNac,
    sharedSupply,
    acceptBlocked: findings.some((finding) => finding.blocking) ||
      perNac.state !== 'Pass' || sharedSupply.state !== 'Pass',
    findings,
  }
}

export function evaluateWizardRoutes(
  project: Project,
  bindings: readonly NacRouteBinding[],
  selectedDeviceIdsByRoute: Readonly<Record<string, readonly string[]>>,
  panel: ResolvedPanelEvidence,
): {
  routes: Record<string, WizardRouteSummary>
  calculation: ReturnType<typeof calculate>
  findings: ResolverFinding[]
} {
  const calculation = calculate(project)
  const routes: Record<string, WizardRouteSummary> = {}
  for (const binding of bindings) {
    routes[binding.routeId] = evaluateWizardBinding(
      project, binding, selectedDeviceIdsByRoute[binding.routeId] ?? [], panel, calculation,
    )
  }
  const findings: ResolverFinding[] = []
  for (const finding of panel.findings) addFinding(findings, finding.code, finding.message, finding.blocking)
  return { routes, calculation, findings }
}

export function evaluateWizardRoute(
  project: Project,
  binding: NacRouteBinding,
  selectedDeviceIds: readonly string[],
  panel: ResolvedPanelEvidence,
): WizardRouteSummary {
  return evaluateWizardRoutes(project, [binding], { [binding.routeId]: selectedDeviceIds }, panel)
    .routes[binding.routeId]
}

// evaluateWizardRoute is deliberately synchronous. This small SHA-256 adapter is the
// synchronous counterpart of contentDigest(), using the same canonical UTF-8 bytes.
function synchronousContentDigest(content: object): string {
  return sha256(canonicalize(content))
}

const roundConstants = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

function rotateRight(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits))
}

function sha256(text: string): string {
  const bytes = new TextEncoder().encode(text)
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64
  const padded = new Uint8Array(paddedLength)
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const bitLength = bytes.length * 8
  const view = new DataView(padded.buffer)
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000))
  view.setUint32(paddedLength - 4, bitLength >>> 0)

  const hash = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ])
  const words = new Uint32Array(64)
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let index = 0; index < 16; index += 1) words[index] = view.getUint32(offset + index * 4)
    for (let index = 16; index < 64; index += 1) {
      const previous = words[index - 15]
      const next = words[index - 2]
      const sigma0 = rotateRight(previous, 7) ^ rotateRight(previous, 18) ^ (previous >>> 3)
      const sigma1 = rotateRight(next, 17) ^ rotateRight(next, 19) ^ (next >>> 10)
      words[index] = (words[index - 16] + sigma0 + words[index - 7] + sigma1) >>> 0
    }
    let [a, b, c, d, e, f, g, h] = hash
    for (let index = 0; index < 64; index += 1) {
      const sum1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25)
      const choice = (e & f) ^ (~e & g)
      const temporary1 = (h + sum1 + choice + roundConstants[index] + words[index]) >>> 0
      const sum0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22)
      const majority = (a & b) ^ (a & c) ^ (b & c)
      const temporary2 = (sum0 + majority) >>> 0
      h = g
      g = f
      f = e
      e = (d + temporary1) >>> 0
      d = c
      c = b
      b = a
      a = (temporary1 + temporary2) >>> 0
    }
    hash[0] = (hash[0] + a) >>> 0
    hash[1] = (hash[1] + b) >>> 0
    hash[2] = (hash[2] + c) >>> 0
    hash[3] = (hash[3] + d) >>> 0
    hash[4] = (hash[4] + e) >>> 0
    hash[5] = (hash[5] + f) >>> 0
    hash[6] = (hash[6] + g) >>> 0
    hash[7] = (hash[7] + h) >>> 0
  }
  return [...hash].map((word) => word.toString(16).padStart(8, '0')).join('')
}
