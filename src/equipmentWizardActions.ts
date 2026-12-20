import type { NacRouteBinding, SelectionIdentity } from '../shared/acceptance.ts'
import {
  compatibilitySettingsSchema,
  type CatalogPackage,
  type ConfigurationPin,
} from '../shared/catalog.ts'
import { uid, type Project, type Snapshot } from '../shared/design.ts'
import type { Engineering } from '../shared/engineering.ts'
import { contentDigest } from '../shared/canonical.ts'
import {
  generatePlacement,
  type PlacementPackageEvidence,
  type PlacementProposalV2,
} from '../shared/placement.ts'
import {
  buildPlacementIntermediate,
} from '../shared/placementDecisions.ts'
import {
  buildPlacementEquipmentAcceptance,
  type PlacementEquipmentIntent,
} from '../shared/placementEquipment.ts'
import {
  allowedTargetPaths,
  applyEquipmentCandidate,
  candidateDigest,
  type ConfiguredEquipmentCandidate,
  type EquipmentCandidate,
  type WizardEquipmentIntent,
} from '../shared/equipment.ts'
import {
  resolveConfiguredGroup,
  resolvePanelEvidence,
  type ResolvedEquipmentGroup,
  type ResolvedPanelEvidence,
  type ResolverFinding,
} from '../shared/equipmentResolution.ts'
import {
  evaluateWizardRoute,
  routeMembershipDigest,
  type WizardRouteSummary,
} from '../shared/wizardElectrical.ts'
import { catalogRequest } from './catalogApi.ts'

export type WizardScope =
  | { kind: 'existing'; deviceIds: string[]; route: NacRouteBinding }
  | { kind: 'generated'; roomId: string; route: NacRouteBinding }
export type PackageModelPin = NonNullable<EquipmentCandidate['panel']>
export type WizardDraft = {
  acceptanceId: string
  baseRevision: number
  scope: WizardScope
  panel: PackageModelPin
  appliance: PackageModelPin
  configuration: ConfigurationPin
  candidateTimestamp: string
}

export type GeneratedWizardPlacement = {
  proposal: PlacementProposalV2
  decisionId: string
  deviceIds: string[]
  acceptance?: Awaited<ReturnType<typeof buildPlacementEquipmentAcceptance>>
}

export type WizardStaging = {
  draft: WizardDraft
  baseProject: Project
  candidate: ConfiguredEquipmentCandidate
  candidateDigest: string
  selectionIdentities: SelectionIdentity[]
  panelEvidence: ResolvedPanelEvidence
  groupEvidence: ResolvedEquipmentGroup
  route: WizardRouteSummary
  previewProject: Project
  findings: ResolverFinding[]
  acceptable: boolean
  placement?: GeneratedWizardPlacement
}

type Summary = { id: string; revision: number; kind: string }

export async function loadWizardCatalog(): Promise<CatalogPackage[]> {
  const summaries = await catalogRequest<Summary[]>('/packages')
  return Promise.all(summaries
    .filter((summary) => summary.kind === 'catalog')
    .map((summary) => catalogRequest<CatalogPackage>(
      `/packages/catalog/${summary.id}/${summary.revision}`)))
}

function finding(code: string, message: string): ResolverFinding {
  return { code, message, blocking: true }
}

export function existingScopeFindings(
  project: Project,
  deviceIds: readonly string[],
  routeId: string,
): ResolverFinding[] {
  const findings: ResolverFinding[] = []
  const locatedRoute = project.floors.flatMap((floor) => floor.routes
    .filter((route) => route.id === routeId)
    .map((route) => ({ floor, route })))[0]
  if (!routeId) findings.push(finding('route-required', 'Choose one existing NAC route.'))
  else if (!locatedRoute) findings.push(finding('route-not-found', 'The selected NAC route is missing or was deleted.'))
  else if (locatedRoute.route.kind !== 'NAC') {
    findings.push(finding('route-kind-mismatch', 'The selected route kind is not a NAC route.'))
  }
  if (!deviceIds.length) findings.push(finding('targets-required', 'Select at least one existing appliance.'))
  if (new Set(deviceIds).size !== deviceIds.length) {
    findings.push(finding('target-duplicate', 'Each selected target must be unique.'))
  }
  const routeMembership = new Set<string>()
  for (const id of deviceIds) {
    const located = project.floors.flatMap((floor) => floor.devices
      .filter((device) => device.id === id)
      .map((device) => ({ floor, device })))[0]
    if (!located) {
      findings.push(finding('target-not-found', `Selected device ${id} is missing or was deleted.`))
      continue
    }
    if (locatedRoute && located.floor.id !== locatedRoute.floor.id) {
      findings.push(finding('target-floor-mismatch', `${located.device.label} is on the wrong floor for the selected route.`))
    }
    if (located.device.kind !== 'HS' && located.device.kind !== 'V') {
      findings.push(finding('target-kind-ineligible', `${located.device.label} has the wrong kind; only horn/strobe or strobe targets are eligible.`))
    }
    if (locatedRoute && located.device.load?.nac !== routeId) {
      findings.push(finding('target-route-mismatch', `${located.device.label} must already belong to the selected NAC; mixed route assignments are not changed by this wizard.`))
    }
    if (routeMembership.has(id)) findings.push(finding('target-duplicate', `${located.device.label} is selected more than once.`))
    routeMembership.add(id)
  }
  return findings
}

function exactPackage(packages: CatalogPackage[], pin: PackageModelPin['package']): CatalogPackage {
  const pkg = packages.find((candidate) => candidate.id === pin.packageId &&
    candidate.revision === pin.revision && candidate.digest === pin.digest)
  if (!pkg) throw new Error('The exact pinned catalog package is unavailable.')
  return pkg
}

function exactModel(pkg: CatalogPackage, pin: PackageModelPin) {
  const model = pkg.models.find((candidate) => candidate.id === pin.modelId &&
    candidate.revision === pin.modelRevision)
  if (!model) throw new Error('The exact pinned model revision is unavailable.')
  return model
}

export async function createExistingDraft(input: {
  baseRevision: number
  project: Project
  deviceIds: string[]
  routeId: string
  panel: PackageModelPin
  appliance: PackageModelPin
  configuration: ConfigurationPin
}): Promise<WizardDraft> {
  return {
    acceptanceId: uid(),
    baseRevision: input.baseRevision,
    scope: {
      kind: 'existing',
      deviceIds: [...input.deviceIds],
      route: {
        floorId: input.project.floors.find((floor) => floor.routes.some((route) => route.id === input.routeId))!.id,
        routeId: input.routeId,
        kind: 'NAC',
        membershipDigest: await routeMembershipDigest(
          input.project,
          input.project.floors.find((floor) => floor.routes.some((route) => route.id === input.routeId))!.id,
          input.routeId,
        ),
      },
    },
    panel: input.panel,
    appliance: input.appliance,
    configuration: input.configuration,
    candidateTimestamp: new Date().toISOString(),
  }
}

function configuredCandidate(
  draft: WizardDraft,
  settings: ConfiguredEquipmentCandidate['groups'][number]['settings'],
  generatedDeviceIds: string[] = [],
): ConfiguredEquipmentCandidate {
  const deviceIds = draft.scope.kind === 'existing' ? draft.scope.deviceIds : generatedDeviceIds
  return {
    baseRevision: draft.baseRevision,
    panel: draft.panel,
    route: draft.scope.route,
    groups: [{
      id: `wizard-${draft.appliance.modelId}`,
      package: draft.appliance.package,
      modelId: draft.appliance.modelId,
      modelRevision: draft.appliance.modelRevision,
      intendedUse: 'NAC',
      settings,
      configuration: draft.configuration,
      modules: [],
      endOfLineConditions: [],
      deviceIds: [...deviceIds],
    }],
  }
}

function selectionIdentities(
  project: Project,
  draft: WizardDraft,
  generatedDeviceIds: string[] = [],
): SelectionIdentity[] {
  const deviceIds = draft.scope.kind === 'existing' ? draft.scope.deviceIds : generatedDeviceIds
  return [
    { target: { kind: 'worksheet', id: project.id }, selectionId: uid() },
    ...deviceIds.map((id) => ({
      target: { kind: 'device' as const, id }, selectionId: uid(),
    })),
  ]
}

function unresolvedPreview(project: Project, candidate: ConfiguredEquipmentCandidate, resolved: ResolvedEquipmentGroup): Project {
  const updates = new Map<string, Record<string, unknown>>()
  for (const id of candidate.groups[0].deviceIds) {
    const device = project.floors.flatMap((floor) => floor.devices).find((candidateDevice) => candidateDevice.id === id)!
    const load: Record<string, unknown> = { ...(device.load ?? {}) }
    for (const mapping of resolved.mappings) {
      if (!allowedTargetPaths.device.has(mapping.path) || mapping.fact.value === null) continue
      load[mapping.path] = Number(mapping.fact.value)
    }
    updates.set(id, load)
  }
  return {
    ...project,
    floors: project.floors.map((floor) => ({
      ...floor,
      devices: floor.devices.map((device) => updates.has(device.id)
        ? { ...device, load: updates.get(device.id) as typeof device.load }
        : device),
    })),
  }
}

export async function stageExistingWizard(input: {
  project: Project
  draft: WizardDraft
  packages: CatalogPackage[]
  actor: string
}): Promise<WizardStaging> {
  const { project, draft, packages, actor } = input
  if (draft.scope.kind !== 'existing') throw new Error('Generated placement is reserved for Task 12.')
  const scopeProblems = existingScopeFindings(project, draft.scope.deviceIds, draft.scope.route.routeId)
  if (scopeProblems.length) throw new Error(scopeProblems[0].message)
  const panelPkg = exactPackage(packages, draft.panel.package)
  const appliancePkg = exactPackage(packages, draft.appliance.package)
  const panel = exactModel(panelPkg, draft.panel)
  const configuration = exactModel(appliancePkg, draft.appliance).configurations?.find((item) =>
    item.id === draft.configuration.id && item.revision === draft.configuration.revision &&
    item.digest === draft.configuration.digest)
  if (!configuration) throw new Error('The exact pinned configuration is unavailable.')
  const candidate = configuredCandidate(draft, compatibilitySettingsSchema.parse(configuration.settings))

  const [panelEvidence, groupEvidence] = await Promise.all([
    resolvePanelEvidence({ pkg: panelPkg, panel }),
    resolveConfiguredGroup({
      pkg: appliancePkg,
      panelPkg,
      panel,
      group: candidate.groups[0],
    }),
  ])
  const identities = selectionIdentities(project, draft)
  const evidencePass = !panelEvidence.findings.some((item) => item.blocking) &&
    !groupEvidence.findings.some((item) => item.blocking) &&
    groupEvidence.compatibility.state === 'compatible' && groupEvidence.assertions.length > 0
  let previewProject: Project
  let applyFailure: ResolverFinding[] = []
  if (evidencePass) {
    try {
      previewProject = (await applyEquipmentCandidate({
        project,
        candidate,
        packages,
        actor,
        identities: {
          selectionIdentities: identities,
          candidateTimestamp: draft.candidateTimestamp,
        },
      })).project
    } catch (cause) {
      previewProject = unresolvedPreview(project, candidate, groupEvidence)
      applyFailure = [finding('preview-rejected', cause instanceof Error ? cause.message : 'Equipment preview could not be resolved.')]
    }
  } else {
    previewProject = unresolvedPreview(project, candidate, groupEvidence)
  }
  const route = evaluateWizardRoute(
    previewProject,
    candidate.route,
    candidate.groups[0].deviceIds,
    panelEvidence,
  )
  const findings = [...panelEvidence.findings, ...groupEvidence.findings, ...applyFailure, ...route.findings]
  return {
    draft,
    baseProject: project,
    candidate,
    candidateDigest: await candidateDigest(candidate),
    selectionIdentities: identities,
    panelEvidence,
    groupEvidence,
    route,
    previewProject,
    findings,
    acceptable: evidencePass && !applyFailure.length && !route.acceptBlocked,
  }
}

export async function stageGeneratedWizard(input: {
  project: Project
  baseRevision: number
  roomId: string
  routeId: string
  panel: PackageModelPin
  appliance: PackageModelPin
  configuration: ConfigurationPin
  packages: CatalogPackage[]
  evidence: PlacementPackageEvidence
  actor: string
}): Promise<WizardStaging> {
  const { project, baseRevision, roomId, routeId, packages, evidence, actor } = input
  const engineering = project.engineering as Engineering | undefined
  const floor = project.floors.find((candidate) => candidate.routes.some((route) => route.id === roomId))
  const room = floor?.routes.find((route) => route.id === roomId && route.kind === 'Room')
  const nac = floor?.routes.find((route) => route.id === routeId && route.kind === 'NAC')
  if (!floor || !room || !nac) throw new Error('Choose one confirmed Room and one exact same-floor NAC route.')
  const pin = {
    packageId: evidence.package.id,
    revision: evidence.package.revision,
    digest: evidence.package.digest,
  }
  const pinned = engineering?.rulePackages.filter((candidate) =>
    candidate.packageId === pin.packageId && candidate.revision === pin.revision && candidate.digest === pin.digest) ?? []
  if (pinned.length !== 1 || engineering?.rulePackages.filter((candidate) =>
    candidate.packageId === pin.packageId).length !== 1) {
    throw new Error('Generated placement requires exactly one exact reviewed rule package pinned in the project.')
  }
  const panelPkg = exactPackage(packages, input.panel.package)
  const appliancePkg = exactPackage(packages, input.appliance.package)
  const panel = exactModel(panelPkg, input.panel)
  const model = exactModel(appliancePkg, input.appliance)
  const configuration = model.configurations?.find((item) =>
    item.id === input.configuration.id && item.revision === input.configuration.revision &&
    item.digest === input.configuration.digest)
  if (!configuration) throw new Error('The exact pinned configuration is unavailable.')
  const configurationContent = {
    package: input.appliance.package,
    modelId: model.id,
    modelRevision: model.revision,
    configuration,
    facts: structuredClone(model.facts),
    sources: structuredClone(appliancePkg.sources),
  }
  const resolvedConfiguration = {
    content: configurationContent,
    digest: await contentDigest({ content: configurationContent }),
  }
  const draft: WizardDraft = {
    acceptanceId: uid(),
    baseRevision,
    scope: {
      kind: 'generated', roomId,
      route: {
        floorId: floor.id, routeId, kind: 'NAC',
        membershipDigest: await routeMembershipDigest(project, floor.id, routeId),
      },
    },
    panel: input.panel,
    appliance: input.appliance,
    configuration: input.configuration,
    candidateTimestamp: new Date().toISOString(),
  }
  const mounting = configuration.supplementalConditions.mounting
  const operation = mounting === 'wall' || mounting === 'synthetic-wall'
    ? 'wall-strobe-coverage'
    : mounting === 'ceiling' || mounting === 'synthetic-ceiling'
      ? 'ceiling-strobe-coverage'
      : null
  if (!operation || evidence.package.placementDefinitions?.[0]?.operation !== operation) {
    throw new Error('Generated v2 placement supports only an exact wall or ceiling strobe coverage configuration and matching reviewed rule package.')
  }
  const generated = await generatePlacement({
    baseRevision, floor, room, evidence,
    codeProfile: engineering?.codeProfile ?? null,
    ceiling: 'flat-smooth-unobstructed',
    family: configuration.settings.mode?.includes('horn') ? 'HS' : 'V',
    catalogModel: { ...input.appliance, model },
    algorithmVersion: 2,
    configuration: input.configuration,
    resolvedConfiguration,
    proposalId: `wizard-placement-${uid()}`,
    generatedAt: draft.candidateTimestamp,
    generatedBy: actor,
  })
  if (generated.kind !== 'proposal') {
    throw new Error(generated.findings.map((finding) => `${finding.code}: ${finding.message}`).join(' '))
  }
  const deviceIds = generated.outputs.points.map(() => uid())
  const decisionId = uid()
  const candidate = configuredCandidate(draft, compatibilitySettingsSchema.parse(configuration.settings), deviceIds)
  const identities = selectionIdentities(project, draft, deviceIds)
  const [panelEvidence, groupEvidence] = await Promise.all([
    resolvePanelEvidence({ pkg: panelPkg, panel }),
    resolveConfiguredGroup({ pkg: appliancePkg, panelPkg, panel, group: candidate.groups[0] }),
  ])
  const evidencePass = !panelEvidence.findings.some((item) => item.blocking) &&
    !groupEvidence.findings.some((item) => item.blocking) &&
    groupEvidence.compatibility.state === 'compatible' && groupEvidence.assertions.length > 0
  const prepared = await buildPlacementIntermediate({
    currentProject: project,
    baseRevision,
    proposal: generated,
    actor,
    acceptedAt: draft.candidateTimestamp,
    identities: { decisionId, deviceIds },
    route: candidate.route,
  })
  const generatedGroup = candidate.groups[0]
  const generatedLoadSource = `Equipment ${generatedGroup.configuration.id}@${generatedGroup.configuration.revision}; package ${generatedGroup.package.packageId} revision ${generatedGroup.package.revision} digest ${generatedGroup.package.digest}`
  const placedProject: Project = {
    ...project,
    floors: project.floors.map((candidateFloor) => candidateFloor.id === floor.id ? {
      ...candidateFloor,
      devices: [...candidateFloor.devices, ...prepared.devices.map((entry) => ({
        ...entry.device,
        load: {
          standby: 0, alarm: 0, aux: 0, other: 0, slcMa: 0, addresses: 0,
          ...entry.device.load,
          source: generatedLoadSource,
        },
      }))],
    } : candidateFloor),
  }
  let previewProject = unresolvedPreview(placedProject, candidate, groupEvidence)
  let applyFailure: ResolverFinding[] = []
  let acceptance: GeneratedWizardPlacement['acceptance']
  if (evidencePass) {
    try {
      acceptance = await buildPlacementEquipmentAcceptance({
        project, proposal: generated, candidate, packages, actor,
        acceptanceId: draft.acceptanceId, decisionId, deviceIds,
        selectionIdentities: identities, candidateTimestamp: draft.candidateTimestamp,
      })
      previewProject = acceptance.project
    } catch (cause) {
      applyFailure = [finding('preview-rejected', cause instanceof Error ? cause.message : 'Combined placement and Equipment preview could not be resolved.')]
    }
  }
  const placedRoute = {
    ...candidate.route,
    membershipDigest: await routeMembershipDigest(previewProject, floor.id, routeId),
  }
  const route = evaluateWizardRoute(previewProject, placedRoute, deviceIds, panelEvidence)
  const findings = [...panelEvidence.findings, ...groupEvidence.findings, ...applyFailure, ...route.findings]
  return {
    draft, baseProject: project, candidate,
    candidateDigest: await candidateDigest(candidate),
    selectionIdentities: identities, panelEvidence, groupEvidence, route, previewProject, findings,
    acceptable: evidencePass && !applyFailure.length && !route.acceptBlocked && !!acceptance,
    placement: { proposal: generated, decisionId, deviceIds, ...(acceptance ? { acceptance } : {}) },
  }
}

export async function acceptGeneratedWizard(input: {
  staging: WizardStaging
  accept: (
    project: Project,
    intent: PlacementEquipmentIntent,
    onAccepted?: (snapshot: Snapshot) => void,
  ) => Promise<boolean>
  onAccepted?: (snapshot: Snapshot) => void
  reconcile?: boolean
}): Promise<Snapshot | null> {
  const acceptance = input.staging.placement?.acceptance
  if (!input.staging.acceptable || !acceptance || input.staging.baseProject === undefined) {
    throw new Error('The staged combined candidate is blocked. Review and restage every finding before Accept.')
  }
  let acceptedSnapshot: Snapshot | undefined
  const accepted = await input.accept(acceptance.project, acceptance.intent, (snapshot) => {
    acceptedSnapshot = snapshot
    input.onAccepted?.(snapshot)
  })
  if (!accepted) {
    if (input.reconcile) return null
    throw new Error('Combined Accept did not commit. The identical staged candidate remains available for reconciliation.')
  }
  if (!acceptedSnapshot) throw new Error('The accepted transaction did not provide its validated Snapshot.')
  return acceptedSnapshot
}

export async function acceptExistingWizard(input: {
  staging: WizardStaging
  packages: CatalogPackage[]
  actor: string
  accept: (
    project: Project,
    intent: WizardEquipmentIntent,
    onAccepted?: (snapshot: Snapshot) => void,
  ) => Promise<boolean>
  onAccepted?: (snapshot: Snapshot) => void
  reconcile?: boolean
}): Promise<Snapshot | null> {
  const { staging, packages, actor, accept } = input
  if (!staging.acceptable || staging.baseProject === undefined) {
    throw new Error('The staged candidate is blocked. Review and restage every finding before Accept.')
  }
  const applied = await applyEquipmentCandidate({
    project: staging.baseProject,
    candidate: staging.candidate,
    packages,
    actor,
    identities: {
      selectionIdentities: staging.selectionIdentities,
      candidateTimestamp: staging.draft.candidateTimestamp,
    },
  })
  const intent: WizardEquipmentIntent = {
    kind: 'equipment',
    acceptanceId: staging.draft.acceptanceId,
    baseRevision: staging.draft.baseRevision,
    candidateDigest: staging.candidateDigest,
    candidate: staging.candidate,
    selectionIdentities: staging.selectionIdentities,
    candidateTimestamp: staging.draft.candidateTimestamp,
  }
  let acceptedSnapshot: Snapshot | undefined
  const accepted = await accept(applied.project, intent, (snapshot) => {
    acceptedSnapshot = snapshot
    input.onAccepted?.(snapshot)
  })
  if (!accepted) {
    if (input.reconcile) return null
    throw new Error('Equipment Accept did not commit. The staged candidate remains available for reconciliation.')
  }
  if (!acceptedSnapshot) throw new Error('The accepted transaction did not provide its validated Snapshot.')
  return acceptedSnapshot
}
