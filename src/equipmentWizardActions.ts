import type { NacRouteBinding, SelectionIdentity } from '../shared/acceptance.ts'
import {
  compatibilitySettingsSchema,
  type CatalogPackage,
  type ConfigurationPin,
} from '../shared/catalog.ts'
import { uid, type Project, type Snapshot } from '../shared/design.ts'
import type { Engineering, SelectionContent, SnapshotEnvelope } from '../shared/engineering.ts'
import { contentDigest } from '../shared/canonical.ts'
import {
  generatePlacement,
  inspectEvidencePreviewCoverage,
  type PlacementPackageEvidence,
  type PlacementProposalV2,
} from '../shared/placement.ts'
import {
  buildPlacementEquipmentAcceptance,
  prepareGeneratedPlacementEquipment,
  previewGeneratedPlacementEquipment,
  type PlacementEquipmentIntent,
} from '../shared/placementEquipment.ts'
import {
  allowedTargetPaths,
  applyEquipmentCandidate,
  candidateDigest,
  placementLinkedReconfigurationFindings,
  type ConfiguredEquipmentCandidate,
  type EquipmentCandidate,
  type WizardEquipmentIntent,
} from '../shared/equipment.ts'
import {
  inspectConfiguredGroup,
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
}

export type WizardStaging = {
  draft: WizardDraft | null
  restored?: 'existing' | 'generated'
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
    if (!resolved.mappings.some((mapping) => mapping.path === 'nacMa') && resolved.derivedCurrent) {
      load.nacMa = Number(resolved.derivedCurrent.value)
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
  const inspection = configuration.completeness === 'evidence-preview'
  // Only this nonpersisted diagnostic candidate may carry the raw null-bearing tuple.
  // Accept continues to use the strict candidate and intent schemas.
  const settings = inspection
    ? configuration.settings as ConfiguredEquipmentCandidate['groups'][number]['settings']
    : compatibilitySettingsSchema.parse(configuration.settings)
  const candidate = configuredCandidate(draft, settings)
  const placementFindings = placementLinkedReconfigurationFindings(project, candidate)
    .map((item) => finding(item.code, item.message))
  const resolveGroup = inspection ? inspectConfiguredGroup : resolveConfiguredGroup

  const [panelEvidence, groupEvidence] = await Promise.all([
    resolvePanelEvidence({ pkg: panelPkg, panel }),
    resolveGroup({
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
  const findings = [...panelEvidence.findings, ...groupEvidence.findings, ...placementFindings, ...applyFailure, ...route.findings]
  return {
    draft,
    baseProject: project,
    candidate,
    candidateDigest: inspection ? await contentDigest(candidate) : await candidateDigest(candidate),
    selectionIdentities: identities,
    panelEvidence,
    groupEvidence,
    route,
    previewProject,
    findings,
    acceptable: !inspection && evidencePass && !placementFindings.length && !applyFailure.length && !route.acceptBlocked,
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
  const placementInput = {
    baseRevision, floor, room, evidence,
    codeProfile: engineering?.codeProfile ?? null,
    ceiling: 'flat-smooth-unobstructed' as const,
    family: (configuration.settings.mode?.includes('horn') ? 'HS' : 'V') as 'HS' | 'V',
    catalogModel: { ...input.appliance, model },
    algorithmVersion: 2 as const,
    configuration: input.configuration,
    resolvedConfiguration,
    proposalId: `wizard-placement-${uid()}`,
    generatedAt: draft.candidateTimestamp,
    generatedBy: actor,
  }
  const generated = await generatePlacement(placementInput)
  if (generated.kind !== 'proposal') {
    const coverageExplanation = configuration.completeness === 'evidence-preview' &&
      generated.findings.some((item) => item.code === 'placement-configuration-incomplete')
      ? await inspectEvidencePreviewCoverage(placementInput)
      : null
    const explained = coverageExplanation ?? generated
    throw new Error(explained.findings.map((finding) => `${finding.code}: ${finding.message}`).join(' '))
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
  const preparationInput = {
    project, proposal: generated, candidate, actor, decisionId, deviceIds,
    selectionIdentities: identities, candidateTimestamp: draft.candidateTimestamp,
  }
  const { placedProject, applicationCandidate } = await prepareGeneratedPlacementEquipment(preparationInput)
  let previewProject = unresolvedPreview(placedProject, applicationCandidate, groupEvidence)
  let applyFailure: ResolverFinding[] = []
  if (evidencePass) {
    try {
      previewProject = (await previewGeneratedPlacementEquipment({
        ...preparationInput, packages,
      })).applied.project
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
    acceptable: evidencePass && !applyFailure.length && !route.acceptBlocked,
    placement: { proposal: generated, decisionId, deviceIds },
  }
}

export type WizardRestoration = {
  staging: WizardStaging
  panel: PackageModelPin
  appliance: PackageModelPin
  configuration: ConfigurationPin
  deviceIds: string[]
  routeId: string
  roomId?: string
}

function selectionModelPin(selection: SelectionContent): PackageModelPin {
  return {
    package: structuredClone(selection.package),
    modelId: selection.model.id,
    modelRevision: selection.model.revision,
  }
}

function configurationPin(configuration: NonNullable<SelectionContent['configuration']>): ConfigurationPin {
  return { id: configuration.id, revision: configuration.revision, digest: configuration.digest }
}

function restoredPanelSelection(
  project: Project,
  selections: SnapshotEnvelope<SelectionContent>[],
  appliedAt: string,
  appliedBy: string,
): SnapshotEnvelope<SelectionContent> | null {
  const panels = selections.filter((selection) =>
    selection.content.target.kind === 'worksheet' && selection.content.target.id === project.id &&
    selection.content.model.deviceClass === 'panel' && selection.content.appliedAt === appliedAt &&
    selection.content.appliedBy === appliedBy)
  return panels.length === 1 ? panels[0] : null
}

function restoredCandidate(input: {
  revision: number
  panel: PackageModelPin
  appliance: PackageModelPin
  configuration: ConfigurationPin
  route: NacRouteBinding
  deviceIds: string[]
  settings: ConfiguredEquipmentCandidate['groups'][number]['settings']
}): ConfiguredEquipmentCandidate {
  return {
    baseRevision: input.revision,
    panel: input.panel,
    route: input.route,
    groups: [{
      id: `wizard-${input.appliance.modelId}`,
      package: input.appliance.package,
      modelId: input.appliance.modelId,
      modelRevision: input.appliance.modelRevision,
      intendedUse: 'NAC',
      settings: input.settings,
      configuration: input.configuration,
      modules: [], endOfLineConditions: [], deviceIds: [...input.deviceIds],
    }],
  }
}

async function resolveRestoredStaging(input: {
  project: Project
  packages: CatalogPackage[]
  candidate: ConfiguredEquipmentCandidate
  selectionIdentities: SelectionIdentity[]
  placement?: GeneratedWizardPlacement
}): Promise<WizardStaging> {
  const panelPkg = exactPackage(input.packages, input.candidate.panel!.package)
  const appliancePkg = exactPackage(input.packages, input.candidate.groups[0].package)
  const panel = exactModel(panelPkg, input.candidate.panel!)
  const [panelEvidence, groupEvidence] = await Promise.all([
    resolvePanelEvidence({ pkg: panelPkg, panel }),
    resolveConfiguredGroup({
      pkg: appliancePkg, panelPkg, panel, group: input.candidate.groups[0],
    }),
  ])
  const route = evaluateWizardRoute(
    input.project, input.candidate.route, input.candidate.groups[0].deviceIds, panelEvidence,
  )
  return {
    draft: null,
    restored: input.placement ? 'generated' : 'existing',
    baseProject: input.project,
    candidate: input.candidate,
    candidateDigest: await candidateDigest(input.candidate),
    selectionIdentities: input.selectionIdentities,
    panelEvidence, groupEvidence, route,
    previewProject: input.project,
    findings: [...panelEvidence.findings, ...groupEvidence.findings, ...route.findings],
    acceptable: false,
    ...(input.placement ? { placement: input.placement } : {}),
  }
}

export async function restoreExistingWizard(input: {
  project: Project
  revision: number
  packages: CatalogPackage[]
}): Promise<WizardRestoration | null> {
  const engineering = input.project.engineering as Engineering | undefined
  const selections = engineering?.selections ?? []
  const linked = new Set((engineering?.placementDecisions ?? []).flatMap((decision) =>
    decision.content.algorithmVersion === 2
      ? decision.content.equipmentSelections.map((binding) => binding.selectionId)
      : []))
  const configured = selections.filter((selection) =>
    selection.content.target.kind === 'device' && selection.content.configuration &&
    !linked.has(selection.content.selectionId))
  const latest = [...configured].sort((left, right) =>
    left.content.appliedAt.localeCompare(right.content.appliedAt) ||
    left.content.selectionId.localeCompare(right.content.selectionId)).at(-1)
  if (!latest?.content.configuration) return null
  const related = configured.filter((selection) => {
    const content = selection.content
    return content.appliedAt === latest.content.appliedAt && content.appliedBy === latest.content.appliedBy &&
      content.package.packageId === latest.content.package.packageId &&
      content.package.revision === latest.content.package.revision &&
      content.package.digest === latest.content.package.digest &&
      content.model.id === latest.content.model.id && content.model.revision === latest.content.model.revision &&
      content.configuration?.id === latest.content.configuration!.id &&
      content.configuration.revision === latest.content.configuration!.revision &&
      content.configuration.digest === latest.content.configuration!.digest
  })
  const deviceIds = related.map((selection) => selection.content.target.id)
  if (new Set(deviceIds).size !== deviceIds.length) return null
  const located = related.map((selection) => {
    for (const floor of input.project.floors) {
      const device = floor.devices.find((candidate) => candidate.id === selection.content.target.id)
      if (device) return { floor, device }
    }
    return null
  })
  if (located.some((entry) => !entry)) return null
  const routeIds = new Set(located.map((entry) => entry!.device.load?.nac))
  const floorIds = new Set(located.map((entry) => entry!.floor.id))
  if (routeIds.size !== 1 || floorIds.size !== 1) return null
  const routeId = [...routeIds][0]
  const floorId = [...floorIds][0]
  if (!routeId || !floorId) return null
  const worksheet = restoredPanelSelection(
    input.project, selections, latest.content.appliedAt, latest.content.appliedBy,
  )
  if (!worksheet) return null
  const panel = selectionModelPin(worksheet.content)
  const appliance = selectionModelPin(latest.content)
  const configuration = configurationPin(latest.content.configuration)
  const route: NacRouteBinding = {
    floorId, routeId, kind: 'NAC',
    membershipDigest: await routeMembershipDigest(input.project, floorId, routeId),
  }
  const candidate = restoredCandidate({
    revision: input.revision, panel, appliance, configuration, route, deviceIds,
    settings: compatibilitySettingsSchema.parse(latest.content.configuration.settings),
  })
  const selectionIdentities: SelectionIdentity[] = [
    { target: structuredClone(worksheet.content.target), selectionId: worksheet.content.selectionId },
    ...related.map((selection) => ({
      target: structuredClone(selection.content.target), selectionId: selection.content.selectionId,
    })),
  ]
  return {
    staging: await resolveRestoredStaging({
      project: input.project, packages: input.packages, candidate, selectionIdentities,
    }),
    panel, appliance, configuration, deviceIds, routeId,
  }
}

export async function restoreGeneratedWizard(input: {
  project: Project
  revision: number
  packages: CatalogPackage[]
}): Promise<WizardRestoration | null> {
  const engineering = input.project.engineering as Engineering | undefined
  const selections = engineering?.selections ?? []
  const decisions = (engineering?.placementDecisions ?? [])
    .filter((decision) => decision.content.algorithmVersion === 2)
    .sort((left, right) => left.content.acceptedAt.localeCompare(right.content.acceptedAt) ||
      left.content.decisionId.localeCompare(right.content.decisionId))
  const envelope = decisions.at(-1)
  if (!envelope || envelope.content.algorithmVersion !== 2) return null
  const decision = envelope.content
  const bound = decision.equipmentSelections.map((binding) => {
    const selection = selections.find((candidate) =>
      candidate.content.selectionId === binding.selectionId && candidate.digest === binding.digest &&
      candidate.content.target.kind === binding.target.kind && candidate.content.target.id === binding.target.id)
    return selection ?? null
  })
  if (bound.some((selection) => !selection?.content.configuration)) return null
  const boundSelections = bound as SnapshotEnvelope<SelectionContent>[]
  const deviceIds = decision.devices.map((device) => device.deviceId)
  if (deviceIds.some((id) => !input.project.floors.some((floor) => floor.devices.some((device) => device.id === id)))) {
    return null
  }
  const worksheet = restoredPanelSelection(
    input.project, selections, decision.acceptedAt, decision.acceptedBy,
  )
  if (!worksheet || !decision.catalogModel) return null
  const panel = selectionModelPin(worksheet.content)
  const appliance: PackageModelPin = {
    package: structuredClone(decision.catalogModel.package),
    modelId: decision.catalogModel.modelId,
    modelRevision: decision.catalogModel.modelRevision,
  }
  const configuration = configurationPin(decision.resolvedConfiguration.content.configuration)
  const route: NacRouteBinding = {
    floorId: decision.floorId,
    routeId: '',
    kind: 'NAC', membershipDigest: '',
  }
  // The accepted proposal does not mirror the wizard NAC; recover it from the
  // retained generated device assignments and require one unambiguous route.
  const generatedDevices = input.project.floors.flatMap((floor) => floor.devices)
    .filter((device) => deviceIds.includes(device.id))
  const routeIds = new Set(generatedDevices.map((device) => device.load?.nac))
  if (routeIds.size !== 1) return null
  route.routeId = [...routeIds][0]!
  route.membershipDigest = await routeMembershipDigest(input.project, route.floorId, route.routeId)
  const candidate = restoredCandidate({
    revision: input.revision, panel, appliance, configuration, route, deviceIds,
    settings: compatibilitySettingsSchema.parse(decision.resolvedConfiguration.content.configuration.settings),
  })
  const selectionIdentities: SelectionIdentity[] = [
    { target: structuredClone(worksheet.content.target), selectionId: worksheet.content.selectionId },
    ...boundSelections.map((selection) => ({
      target: structuredClone(selection.content.target), selectionId: selection.content.selectionId,
    })),
  ]
  return {
    staging: await resolveRestoredStaging({
      project: input.project, packages: input.packages, candidate, selectionIdentities,
      placement: { proposal: decision.placementInputs, decisionId: decision.decisionId, deviceIds },
    }),
    panel, appliance, configuration, deviceIds, routeId: route.routeId, roomId: decision.roomId,
  }
}

export async function acceptGeneratedWizard(input: {
  staging: WizardStaging
  packages: CatalogPackage[]
  actor: string
  accept: (
    project: Project,
    intent: PlacementEquipmentIntent,
    onAccepted?: (snapshot: Snapshot) => void,
  ) => Promise<boolean>
  onAccepted?: (snapshot: Snapshot) => void
  reconcile?: boolean
}): Promise<Snapshot | null> {
  const placement = input.staging.placement
  if (!input.staging.acceptable || !placement || !input.staging.draft || input.staging.baseProject === undefined) {
    throw new Error('The staged combined candidate is blocked. Review and restage every finding before Accept.')
  }
  const acceptance = await buildPlacementEquipmentAcceptance({
    project: input.staging.baseProject,
    proposal: placement.proposal,
    candidate: input.staging.candidate,
    packages: input.packages,
    actor: input.actor,
    acceptanceId: input.staging.draft.acceptanceId,
    decisionId: placement.decisionId,
    deviceIds: placement.deviceIds,
    selectionIdentities: input.staging.selectionIdentities,
    candidateTimestamp: input.staging.draft.candidateTimestamp,
  })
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
  if (!staging.acceptable || !staging.draft || staging.baseProject === undefined) {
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
