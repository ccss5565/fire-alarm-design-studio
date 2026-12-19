import { z } from 'zod'
import Decimal from 'decimal.js'
import {
  catalogPackageSchema,
  compatibilitySettingsSchema,
  configurationPinSchema,
  evaluateCompatibility,
  modelGate,
  packagePinSchema,
  sha256Schema,
  verifyModelConfigurations,
  type CatalogConfiguration,
  type CatalogPackage,
  type CompatibilityAssertion,
  type CompatibilityQuery,
  type CompatibilityResult,
  type EquipmentModel,
  type Fact,
  type PackagePin,
} from './catalog.ts'
import { canonicalize, contentDigest } from './canonical.ts'
import {
  resolveConfiguredGroup,
  resolvePanelEvidence,
  type ResolvedPanelEvidence,
  type ResolverFinding,
} from './equipmentResolution.ts'
import {
  acceptanceIdSchema,
  type NacRouteBinding,
  type SelectionIdentity,
} from './acceptance.ts'
import { placementLinkedReconfigurationFindings } from './placementDecisions.ts'
export { placementLinkedReconfigurationFindings } from './placementDecisions.ts'
import { evaluateWizardRoute } from './wizardElectrical.ts'
import {
  runContextSchema,
  sealSnapshot,
  selectionContentSchema,
  settingsContext,
  type Engineering,
  type RunContext,
  type SelectionContent,
  type SnapshotEnvelope,
} from './engineering.ts'
import { projectSchema, type Device, type Project } from './design.ts'
import { calculate } from './electrical.ts'
import { isCircuit } from './geometry.ts'
import type { RuleDefinition } from './rules.ts'

const requiredText = (maximum: number) => z.string().trim().min(1).max(maximum)

export const fieldAliases: Record<string, string> = {
  nacCurrent: 'nacMa',
  slcCurrent: 'slcMa',
  standbyCurrent: 'standby',
  alarmCurrent: 'alarm',
  auxiliaryCurrent: 'aux',
  otherCurrent: 'other',
}

export const allowedTargetPaths: Record<'device' | 'worksheet' | 'route', Set<string>> = {
  device: new Set(['standby', 'alarm', 'aux', 'other', 'nacMa', 'slcMa', 'addresses']),
  worksheet: new Set(['standby', 'alarm', 'aux', 'other', 'hours', 'minutes', 'factor', 'battery', 'charger', 'supplyLimit', 'auxLimit']),
  route: new Set(['ampacity', 'limit', 'extra', 'ohms', 'volts', 'minimum', 'addresses']),
}

export const equipmentGroupSchema = z.strictObject({
  id: requiredText(160),
  package: packagePinSchema,
  modelId: requiredText(160),
  modelRevision: z.int().positive(),
  intendedUse: requiredText(80),
  settings: z.record(z.string(), requiredText(80)),
  configuration: configurationPinSchema.optional(),
  modules: z.array(requiredText(160)),
  endOfLineConditions: z.array(requiredText(240)),
  deviceIds: z.array(z.uuid()).min(1).max(1000),
})
export type EquipmentGroup = z.infer<typeof equipmentGroupSchema>

export const configuredEquipmentGroupSchema = equipmentGroupSchema.extend({
  settings: compatibilitySettingsSchema,
  configuration: configurationPinSchema,
})
export type ConfiguredEquipmentGroup = EquipmentGroup & {
  settings: z.infer<typeof compatibilitySettingsSchema>
  configuration: z.infer<typeof configurationPinSchema>
}

export const equipmentCandidateSchema = z.strictObject({
  baseRevision: z.int().positive(),
  panel: z.strictObject({
    package: packagePinSchema,
    modelId: requiredText(160),
    modelRevision: z.int().positive(),
  }).nullable(),
  groups: z.array(equipmentGroupSchema).max(100),
})
export type EquipmentCandidate = z.infer<typeof equipmentCandidateSchema>

const nacRouteBindingSchema = z.strictObject({
  floorId: z.uuid(),
  routeId: z.uuid(),
  kind: z.literal('NAC'),
  membershipDigest: sha256Schema,
})
export const configuredEquipmentCandidateSchema = equipmentCandidateSchema.extend({
  route: nacRouteBindingSchema,
  groups: z.array(configuredEquipmentGroupSchema).min(1).max(100),
})
export type ConfiguredEquipmentCandidate = EquipmentCandidate & {
  route: NacRouteBinding
  groups: ConfiguredEquipmentGroup[]
}

export const legacyEquipmentIntentSchema = z.strictObject({
  baseRevision: z.int().positive(),
  candidateDigest: sha256Schema,
  candidate: equipmentCandidateSchema,
})
export type LegacyEquipmentIntent = z.infer<typeof legacyEquipmentIntentSchema>

const selectionIdentitySchema = z.strictObject({
  target: z.strictObject({
    kind: z.enum(['worksheet', 'device', 'route']),
    id: requiredText(160),
  }),
  selectionId: z.uuid(),
})
export const wizardEquipmentIntentSchema = z.strictObject({
  kind: z.literal('equipment'),
  acceptanceId: acceptanceIdSchema,
  baseRevision: z.int().positive(),
  candidateDigest: sha256Schema,
  candidate: configuredEquipmentCandidateSchema,
  selectionIdentities: z.array(selectionIdentitySchema).min(1).max(1001),
  candidateTimestamp: z.iso.datetime(),
})
export type WizardEquipmentIntent = z.infer<typeof wizardEquipmentIntentSchema>
export const equipmentIntentSchema = z.union([wizardEquipmentIntentSchema, legacyEquipmentIntentSchema])
export type EquipmentIntent = WizardEquipmentIntent | LegacyEquipmentIntent

export async function candidateDigest(
  candidate: EquipmentCandidate | ConfiguredEquipmentCandidate,
): Promise<string> {
  const configured = configuredEquipmentCandidateSchema.safeParse(candidate)
  return contentDigest(configured.success
    ? configured.data
    : equipmentCandidateSchema.parse(candidate))
}

const checkedFact = (fact: Fact) =>
  ['source-checked', 'engineering-reviewed'].includes(fact.verification)

export function panelOptions(packages: CatalogPackage[]): { package: CatalogPackage; model: EquipmentModel }[] {
  const result: { package: CatalogPackage; model: EquipmentModel }[] = []
  for (const pkg of packages) {
    for (const model of pkg.models) {
      if (model.deviceClass !== 'panel') continue
      if (modelGate(model, model.facts.filter(checkedFact).map((fact) => fact.id)) >= 2) {
        result.push({ package: pkg, model })
      }
    }
  }
  return result
}

export function shortlistModels(
  pkg: CatalogPackage,
  panel: EquipmentModel,
  intendedUse: string,
): { model: EquipmentModel; assertions: CompatibilityAssertion[] }[] {
  const result: { model: EquipmentModel; assertions: CompatibilityAssertion[] }[] = []
  for (const model of pkg.models) {
    if (model.deviceClass === 'panel' || model.id === panel.id) continue
    const assertions = pkg.compatibility.filter((assertion) =>
      assertion.circuitType === intendedUse &&
      assertion.participants.some((participant) =>
        participant.role === 'panel' && participant.manufacturer === panel.manufacturer &&
        participant.model === panel.model && participant.modelRevision === panel.revision) &&
      assertion.participants.some((participant) =>
        participant.role !== 'panel' && participant.manufacturer === model.manufacturer &&
        participant.model === model.model && participant.modelRevision === model.revision))
    if (assertions.length) result.push({ model, assertions })
  }
  return result
}

export type InstalledModelBrowserRow = {
  package: PackagePin
  model: EquipmentModel
  configurations: CatalogConfiguration[]
  assertions: CompatibilityAssertion[]
  evidenceState: 'complete' | 'evidence-preview' | 'missing'
  compatibility: CompatibilityResult
  findings: ResolverFinding[]
}

export async function browseInstalledModels(
  packages: CatalogPackage[],
  panel: EquipmentModel,
  intendedUse: string,
): Promise<InstalledModelBrowserRow[]> {
  const installed: CatalogPackage[] = []
  for (const candidate of packages) {
    const pkg = catalogPackageSchema.parse(candidate)
    if (await contentDigest(pkg) !== pkg.digest) {
      throw Error('Catalog package digest does not match its content')
    }
    installed.push(pkg)
  }
  const panelPkg = installed.find((pkg) => pkg.models.some((model) =>
    model.deviceClass === 'panel' && canonicalize(model) === canonicalize(panel)))
  if (!panelPkg) throw Error('Exact panel model revision is not installed')

  const rows: InstalledModelBrowserRow[] = []
  for (const pkg of installed) {
    for (const model of pkg.models) {
      if (model.deviceClass === 'panel' || (pkg === panelPkg && model.id === panel.id)) continue
      const assertions = installed.flatMap((assertionPkg) => assertionPkg.compatibility)
        .filter((assertion) => assertion.circuitType === intendedUse &&
          assertion.participants.some((participant) =>
            participant.role === 'panel' && participant.manufacturer === panel.manufacturer &&
            participant.model === panel.model && participant.modelRevision === panel.revision) &&
          assertion.participants.some((participant) =>
            participant.role !== 'panel' && participant.manufacturer === model.manufacturer &&
            participant.model === model.model && participant.modelRevision === model.revision))
      const configurations = model.configurations ?? []
      const findings: ResolverFinding[] = []
      let configurationsVerified = true
      try {
        await verifyModelConfigurations(model)
      } catch (error) {
        configurationsVerified = false
        findings.push({
          code: 'configuration-verification-failed',
          message: `Configuration verification failed: ${error instanceof Error ? error.message : String(error)}`,
          blocking: true,
        })
      }
      if (!['source-checked', 'engineering-reviewed'].includes(model.verification)) {
        findings.push({
          code: 'model-review-missing',
          message: `Model ${model.id}@${model.revision} is not source-checked`,
          blocking: true,
        })
      }
      for (const configuration of configurations.filter((item) =>
        item.completeness === 'evidence-preview')) {
        findings.push({
          code: 'configuration-evidence-preview',
          message: `Configuration ${configuration.id}@${configuration.revision} is evidence preview and cannot be selected`,
          blocking: true,
        })
      }
      if (!assertions.length) {
        findings.push({
          code: 'exact-model-evidence-missing',
          message: 'Unknown — exact model evidence missing',
          blocking: true,
        })
      } else {
        findings.push({
          code: 'configuration-selection-required',
          message: 'Select an exact complete configuration to resolve compatibility',
          blocking: false,
        })
      }
      const evidenceState = configurationsVerified && configurations.some((configuration) =>
        configuration.completeness === 'complete') &&
        ['source-checked', 'engineering-reviewed'].includes(model.verification)
        ? 'complete'
        : configurations.length ? 'evidence-preview' : 'missing'
      if (!configurations.length) {
        findings.push({
          code: 'configuration-evidence-missing',
          message: 'No exact configuration records are installed for this model',
          blocking: true,
        })
      }
      rows.push({
        package: { packageId: pkg.id, revision: pkg.revision, digest: pkg.digest },
        model,
        configurations,
        assertions,
        evidenceState,
        compatibility: { state: 'unknown', assertionIds: [] },
        findings,
      })
    }
  }
  return rows
}

export function settingChoices(
  pkg: CatalogPackage,
  panel: EquipmentModel,
  model: EquipmentModel,
  intendedUse: string,
): Record<string, string[]> {
  const choices = new Map<string, Set<string>>()
  const add = (key: string, value: string) => {
    const set = choices.get(key) ?? new Set<string>()
    set.add(value)
    choices.set(key, set)
  }
  const entry = shortlistModels(pkg, panel, intendedUse).find((candidate) => candidate.model.id === model.id)
  for (const assertion of entry?.assertions ?? []) {
    for (const [key, value] of Object.entries(assertion.settings)) add(key, value)
  }
  for (const fact of model.facts) {
    for (const [key, value] of Object.entries(fact.conditions ?? {})) add(key, value)
  }
  return Object.fromEntries([...choices.entries()].map(([key, set]) => [key, [...set].sort()]))
}

export function resolveModelFacts(
  model: EquipmentModel,
  settings: Record<string, string>,
  targetKind: 'device' | 'worksheet',
): { fact: Fact; path: string }[] {
  const seen = new Map<string, { fact: Fact; path: string }>()
  for (const fact of model.facts) {
    if (!checkedFact(fact)) continue
    if (!Object.entries(fact.conditions ?? {}).every(([key, value]) => settings[key] === value)) continue
    const path = fieldAliases[fact.fieldPath] ?? fact.fieldPath
    if (!allowedTargetPaths[targetKind].has(path)) continue
    if (seen.has(path)) throw Error(`Duplicate catalog mapping for ${path}`)
    seen.set(path, { fact, path })
  }
  return [...seen.values()]
}

export function evaluateGroup(
  pkg: CatalogPackage,
  panel: EquipmentModel,
  group: EquipmentGroup,
): {
  state: 'compatible' | 'prohibited' | 'conflicting' | 'unknown'
  assertionIds: string[]
  mappings: { fact: Fact; path: string }[]
} {
  const model = pkg.models.find((candidate) =>
    candidate.id === group.modelId && candidate.revision === group.modelRevision)
  if (!model) return { state: 'unknown', assertionIds: [], mappings: [] }
  const mappings = resolveModelFacts(model, group.settings, 'device')
  const currentFact = mappings.find((mapping) =>
    mapping.path === (group.intendedUse === 'SLC' ? 'slcMa' : 'nacMa'))
  const result = evaluateCompatibility(pkg.compatibility, {
    circuitType: group.intendedUse,
    settings: group.settings as CompatibilityQuery['settings'],
    participants: [
      { role: 'panel', manufacturer: panel.manufacturer, model: panel.model, modelRevision: panel.revision },
      { role: 'appliance', manufacturer: model.manufacturer, model: model.model, modelRevision: model.revision },
    ],
    modules: group.modules,
    endOfLineConditions: group.endOfLineConditions,
    count: group.deviceIds.length,
    current: currentFact?.fact.value && currentFact.fact.unit
      ? { value: currentFact.fact.value, unit: currentFact.fact.unit }
      : null,
  })
  return { state: result.state, assertionIds: result.assertionIds, mappings }
}

function sourceLabel(
  pkg: CatalogPackage,
  model: EquipmentModel,
  fact: Fact,
): string {
  const source = pkg.sources.find((candidate) =>
    candidate.id === fact.source?.documentId && candidate.revision === fact.source.revision)
  if (!source || !fact.locator) throw Error('Selected fact source is unavailable')
  const pinpoint = Object.entries(fact.locator)
    .filter((entry): entry is [string, string | number] => entry[1] !== null)
    .map(([key, value]) => `${key}=${value}`).join(';')
  return `${model.manufacturer} ${model.model} rev ${model.revision} · ${source.documentNumber} ${source.revision} · ${pinpoint}`
}

async function exactPackage(packages: CatalogPackage[], pin: EquipmentGroup['package']): Promise<CatalogPackage> {
  const pkg = packages.find((candidate) => candidate.id === pin.packageId && candidate.revision === pin.revision)
  if (!pkg) throw Error('Exact catalog package is unavailable')
  const parsed = catalogPackageSchema.parse(pkg)
  const { digest, ...withoutDigest } = parsed
  if (await contentDigest(withoutDigest) !== parsed.digest) {
    throw Error('Catalog package digest does not match its content')
  }
  if (parsed.digest !== pin.digest) throw Error('Catalog package pin does not match the installed package')
  return parsed
}

function exactModel(pkg: CatalogPackage, modelId: string, modelRevision: number): EquipmentModel {
  const model = pkg.models.find((candidate) => candidate.id === modelId && candidate.revision === modelRevision)
  if (!model) throw Error('Selected model revision was not found')
  if (modelGate(model, model.facts.filter(checkedFact).map((fact) => fact.id)) < 2) {
    throw Error('The selected model does not meet the G2 source gate')
  }
  return model
}

async function buildTargetSelection(input: {
  pkg: CatalogPackage
  model: EquipmentModel
  compatibilityRecords: { assertion: CompatibilityAssertion; sourcePackage: CatalogPackage }[]
  target: SelectionContent['target']
  mappings: { fact: Fact; path: string }[]
  current: Record<string, unknown> | undefined
  actor: string
  identity?: SelectionIdentity
  candidateTimestamp?: string
  configuration?: import('./catalog.ts').CatalogConfiguration
}): Promise<{ selection: SnapshotEnvelope<SelectionContent>; values: Record<string, unknown> }> {
  const compatibility = input.compatibilityRecords.map((record) => record.assertion)
  const compatibilitySources = input.compatibilityRecords.some((record) =>
    record.sourcePackage.id !== input.pkg.id || record.sourcePackage.revision !== input.pkg.revision ||
    record.sourcePackage.digest !== input.pkg.digest)
    ? input.compatibilityRecords.map((record) => ({
      package: {
        packageId: record.sourcePackage.id,
        revision: record.sourcePackage.revision,
        digest: record.sourcePackage.digest,
      },
      assertionId: record.assertion.id,
      assertionRevision: record.assertion.revision,
    }))
    : undefined
  const nextValues: Record<string, unknown> = { ...input.current }
  const appliedFields: SelectionContent['appliedFields'] = []
  const paths = new Set<string>()
  let source: string | undefined
  for (const { fact, path } of input.mappings) {
    if (!allowedTargetPaths[input.target.kind].has(path)) continue
    if (paths.has(path)) throw Error('A field can only be applied once per target')
    paths.add(path)
    const previous = input.current?.[path]
    appliedFields.push({
      path,
      factId: fact.id,
      previousValue: previous === undefined || previous === null ? null : String(previous),
      previousSource: (input.current as { source?: string } | undefined)?.source ?? null,
    })
    nextValues[path] = new Decimal(fact.value!).toNumber()
    source = sourceLabel(input.pkg, input.model, fact)
  }
  if (source !== undefined) nextValues.source = source
  const selection = await sealSnapshot(selectionContentSchema.parse({
    selectionId: input.identity?.selectionId ?? crypto.randomUUID(),
    package: { packageId: input.pkg.id, revision: input.pkg.revision, digest: input.pkg.digest },
    model: input.model,
    sources: input.pkg.sources.filter((source) => input.model.facts.some((fact) =>
      fact.source?.documentId === source.id && fact.source.revision === source.revision)),
    compatibility,
    ...(compatibilitySources ? { compatibilitySources } : {}),
    target: input.target,
    appliedFields,
    appliedAt: input.candidateTimestamp ?? new Date().toISOString(),
    appliedBy: input.actor,
    ...(input.configuration ? { configuration: input.configuration } : {}),
  }))
  return { selection, values: nextValues }
}

function exactCompatibilityRecords(
  assertions: CompatibilityAssertion[],
  appliancePackage: CatalogPackage,
  panelPackage: CatalogPackage,
): { assertion: CompatibilityAssertion; sourcePackage: CatalogPackage }[] {
  return assertions.map((assertion) => {
    for (const sourcePackage of [appliancePackage, panelPackage]) {
      const exact = sourcePackage.compatibility.find((candidate) =>
        candidate.id === assertion.id && candidate.revision === assertion.revision &&
        canonicalize(candidate) === canonicalize(assertion))
      if (exact) return { assertion: exact, sourcePackage }
    }
    throw Error(`Compatibility assertion ${assertion.id}@${assertion.revision} has no exact installed package owner`)
  })
}

function acceptanceTargetKey(target: SelectionContent['target']): string {
  return `${target.kind}:${target.id}`
}

function assertConfiguredExistingTargets(project: Project, candidate: ConfiguredEquipmentCandidate): void {
  const floor = project.floors.find((item) => item.id === candidate.route.floorId)
  const route = floor?.routes.find((item) => item.id === candidate.route.routeId)
  if (!floor || !route || route.kind !== 'NAC') {
    throw Error('The configured Equipment route must be one existing NAC on the selected floor')
  }
  const membership = new Set<string>()
  for (const group of candidate.groups) {
    if (group.intendedUse !== 'NAC') {
      throw Error(`Configured group ${group.id} has the wrong use family for the NAC route`)
    }
    for (const id of group.deviceIds) {
      if (membership.has(id)) throw Error(`Device ${id} is a duplicate selected Equipment target`)
      membership.add(id)
      const device = floor.devices.find((item) => item.id === id)
      if (!device) {
        const elsewhere = project.floors.some((item) => item.devices.some((candidateDevice) => candidateDevice.id === id))
        throw Error(elsewhere
          ? `Selected device ${id} is on the wrong floor`
          : `Selected device ${id} was not found or was deleted`)
      }
      if (device.kind !== 'HS' && device.kind !== 'V') {
        throw Error(`Selected device ${device.label} has the wrong kind for NAC Equipment`)
      }
      if (device.load?.nac !== candidate.route.routeId) {
        throw Error(`Selected device ${device.label} must already belong to the one bound NAC route`)
      }
    }
  }
}

function validateExplicitIdentities(
  project: Project,
  candidate: EquipmentCandidate | ConfiguredEquipmentCandidate,
  identities: { selectionIdentities: SelectionIdentity[]; candidateTimestamp: string } | undefined,
): Map<string, SelectionIdentity> {
  const result = new Map<string, SelectionIdentity>()
  if (!identities) return result
  z.iso.datetime().parse(identities.candidateTimestamp)
  const supplied = z.array(selectionIdentitySchema).parse(identities.selectionIdentities)
  const expected = [
    ...(candidate.panel ? [{ kind: 'worksheet', id: project.id } as SelectionContent['target']] : []),
    ...candidate.groups.flatMap((group) => group.deviceIds.map((id) =>
      ({ kind: 'device', id }) as SelectionContent['target'])),
  ]
  if (supplied.length !== expected.length ||
      new Set(supplied.map((identity) => identity.selectionId)).size !== supplied.length) {
    throw Error('Explicit Equipment selection identities must be unique and match every target exactly')
  }
  for (const identity of supplied) {
    const key = acceptanceTargetKey(identity.target)
    if (result.has(key)) throw Error('Explicit Equipment selection target identities must be unique')
    result.set(key, identity)
  }
  for (const target of expected) {
    if (!result.has(acceptanceTargetKey(target))) {
      throw Error('An explicit Equipment selection identity is missing or targets an unrelated object')
    }
  }
  return result
}

function placementBinding(project: Project, deviceId: string) {
  const engineering = project.engineering as Engineering | undefined
  for (const envelope of engineering?.placementDecisions ?? []) {
    const decision = envelope.content
    if (decision.algorithmVersion !== 2) continue
    const binding = decision.equipmentSelections.find((selection) =>
      selection.target.kind === 'device' && selection.target.id === deviceId)
    if (binding) return binding
  }
  return undefined
}

export async function applyEquipmentCandidate(input: {
  project: Project
  candidate: EquipmentCandidate | ConfiguredEquipmentCandidate
  packages: CatalogPackage[]
  actor: string
  identities?: {
    selectionIdentities: SelectionIdentity[]
    candidateTimestamp: string
  }
}): Promise<{ project: Project; selections: SnapshotEnvelope<SelectionContent>[] }> {
  const configuredResult = configuredEquipmentCandidateSchema.safeParse(input.candidate)
  const configured = configuredResult.success ? configuredResult.data : null
  const candidate: EquipmentCandidate | ConfiguredEquipmentCandidate = configured ??
    equipmentCandidateSchema.parse(input.candidate)
  const project = projectSchema.parse(input.project)
  const devices = new Map(project.floors.flatMap((floor) => floor.devices.map((device) => [device.id, device])))
  const membership = new Set<string>()
  for (const group of candidate.groups) {
    for (const id of group.deviceIds) {
      if (!devices.has(id)) throw Error(`Selected device ${id} was not found in the project`)
      if (membership.has(id)) throw Error(`Device ${id} already belongs to one group in this action`)
      membership.add(id)
    }
  }
  if (configured) {
    if (!configured.panel) throw Error('Configured Equipment acceptance requires an exact panel')
    if (!input.identities) {
      throw Error('Configured Equipment acceptance requires explicit selection identities and candidate timestamp')
    }
    assertConfiguredExistingTargets(project, configured)
    const linked = placementLinkedReconfigurationFindings(project, configured)
    if (linked.length) throw Error(linked[0].message)
  }
  const identities = validateExplicitIdentities(project, candidate, input.identities)
  const existing = project.engineering as Engineering | undefined

  const selections: SnapshotEnvelope<SelectionContent>[] = []
  const loads = new Map<string, Record<string, unknown>>()
  let worksheet = project.worksheet ? { ...project.worksheet } as Record<string, unknown> : undefined

  const panelModelByPin = new Map<string, EquipmentModel>()
  let panelEvidence: ResolvedPanelEvidence | undefined
  if (candidate.panel) {
    const pkg = await exactPackage(input.packages, candidate.panel.package)
    const panel = exactModel(pkg, candidate.panel.modelId, candidate.panel.modelRevision)
    panelModelByPin.set(`${pkg.id}:${pkg.revision}`, panel)
    if (configured) {
      panelEvidence = await resolvePanelEvidence({ pkg, panel })
      const blocking = panelEvidence.findings.find((finding) => finding.blocking)
      if (blocking) throw Error(blocking.message)
    }
    const mappings = configured ? [] : resolveModelFacts(panel, {}, 'worksheet')
    const target = { kind: 'worksheet', id: project.id } as const
    const built = await buildTargetSelection({
      pkg, model: panel, compatibilityRecords: [], target,
      mappings, current: worksheet, actor: input.actor,
      identity: identities.get(acceptanceTargetKey(target)),
      candidateTimestamp: input.identities?.candidateTimestamp,
    })
    selections.push(built.selection)
    worksheet = built.values
  }

  for (const group of candidate.groups) {
    const pkg = await exactPackage(input.packages, group.package)
    if (!candidate.panel) throw Error('Device groups require a selected exact panel')
    const panelPkg = await exactPackage(input.packages, candidate.panel.package)
    const panel = panelModelByPin.get(`${panelPkg.id}:${panelPkg.revision}`)!
    let model: EquipmentModel
    let mappings: { fact: Fact; path: string }[]
    let compatibilityRecords: { assertion: CompatibilityAssertion; sourcePackage: CatalogPackage }[]
    let configuration: import('./catalog.ts').CatalogConfiguration | undefined
    if (configured) {
      const resolved = await resolveConfiguredGroup({ pkg, panelPkg, panel, group: group as ConfiguredEquipmentGroup })
      const blocking = resolved.findings.find((finding) => finding.blocking)
      if (blocking || resolved.compatibility.state !== 'compatible' || !resolved.assertions.length) {
        throw Error(blocking?.message ?? `Group ${group.id} failed final compatibility validation`)
      }
      model = resolved.model
      if (model.deviceClass !== 'notification-appliance') {
        throw Error('The selected model family is not a notification appliance')
      }
      mappings = resolved.mappings
      compatibilityRecords = exactCompatibilityRecords(resolved.assertions, pkg, panelPkg)
      configuration = resolved.configuration
    } else {
      model = exactModel(pkg, group.modelId, group.modelRevision)
      const evaluation = evaluateGroup(pkg, panel, group)
      if (evaluation.state !== 'compatible' || !evaluation.assertionIds.length) {
        throw Error(`Group ${group.id} failed final compatibility validation (${evaluation.state})`)
      }
      mappings = evaluation.mappings
      compatibilityRecords = pkg.compatibility
        .filter((assertion) => evaluation.assertionIds.includes(assertion.id))
        .map((assertion) => ({ assertion, sourcePackage: pkg }))
    }
    for (const id of group.deviceIds) {
      const device = devices.get(id)!
      const target = { kind: 'device', id } as const
      const identity = identities.get(acceptanceTargetKey(target))
      const built = await buildTargetSelection({
        pkg, model, compatibilityRecords, target, mappings,
        current: device.load as Record<string, unknown> | undefined, actor: input.actor,
        identity, candidateTimestamp: input.identities?.candidateTimestamp, configuration,
      })
      let selection = built.selection
      if (configured) {
        const binding = placementBinding(project, id)
        if (binding) {
          if (identity?.selectionId !== binding.selectionId) {
            throw Error('A placement-linked refresh requires the exact existing bound selection identity')
          }
          const bound = existing?.selections.find((item) => item.content.selectionId === binding.selectionId)
          if (!bound || bound.digest !== binding.digest) {
            throw Error('The placement-linked bound selection is stale or unavailable')
          }
          selection = bound
        }
      }
      selections.push(selection)
      loads.set(id, built.values)
    }
  }

  const next: Project = {
    ...project,
    worksheet: worksheet as Project['worksheet'],
    floors: project.floors.map((floor) => ({
      ...floor,
      devices: floor.devices.map((device) =>
        loads.has(device.id) ? { ...device, load: loads.get(device.id) as Device['load'] } : device),
    })),
  }
  if (configured && panelEvidence) {
    const route = evaluateWizardRoute(
      next,
      configured.route,
      configured.groups.flatMap((group) => group.deviceIds),
      panelEvidence,
    )
    if (route.acceptBlocked) {
      throw Error(route.findings.find((finding) => finding.blocking)?.message ??
        'The configured NAC route does not pass wizard evaluation')
    }
  }
  const engineering: Engineering = existing ?? {
    catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [],
  }
  // A re-Apply supersedes the previous selection for each affected target;
  // history remains available through project revisions.
  const supersededTargets = new Set(selections.map((selection) => acceptanceTargetKey(selection.content.target)))
  const retained = engineering.selections.filter(
    (selection) => !supersededTargets.has(acceptanceTargetKey(selection.content.target)),
  )
  const pins = [...engineering.catalogPackages]
  for (const selection of selections) {
    const requiredPins = [
      selection.content.package,
      ...(selection.content.compatibilitySources ?? []).map((source) => source.package),
    ]
    for (const requiredPin of requiredPins) {
      if (!pins.some((pin) => pin.packageId === requiredPin.packageId)) pins.push(requiredPin)
      const pinned = pins.find((pin) => pin.packageId === requiredPin.packageId)!
      if (await contentDigest(pinned) !== await contentDigest(requiredPin)) {
        throw Error('The project already pins a different revision of this catalog package')
      }
    }
  }
  return {
    project: projectSchema.parse({
      ...next,
      engineering: { ...engineering, catalogPackages: pins, selections: [...retained, ...selections] },
    }),
    selections,
  }
}

export function previewEquipment(project: Project): ReturnType<typeof calculate> {
  return calculate(project)
}

export async function equipmentRunContext(input: {
  project: Project
  selections: SnapshotEnvelope<SelectionContent>[]
  rulePackages: { packageId: string; revision: number; digest: string }[]
  definitions: RuleDefinition[]
  sourceFacts: Fact[]
}): Promise<RunContext> {
  const { settings, settingGroups } = await settingsContext(input.selections.map((s) => s.content))
  const engineering = input.project.engineering as Engineering | undefined
  return runContextSchema.parse({
    catalogPackages: engineering?.catalogPackages ?? [],
    rulePackages: input.rulePackages,
    selections: input.selections.map((s) => ({ selectionId: s.content.selectionId, digest: s.digest })),
    models: [...new Map(input.sourceFacts.map((f) => {
      const selection = input.selections.find((s) => s.content.model.facts.some((fact) => fact.id === f.id))
      return selection ? [`${selection.content.model.id}@${selection.content.model.revision}`, {
        id: selection.content.model.id, revision: selection.content.model.revision,
      }] as const : null
    }).filter((entry): entry is NonNullable<typeof entry> => entry !== null)).values()],
    facts: input.sourceFacts.map((f) => ({ id: f.id, revision: f.revision })),
    sources: [...new Set(input.sourceFacts.map((f) => f.source!.digest))],
    assertions: input.selections.flatMap((s) =>
      s.content.compatibility.map((a) => ({ id: a.id, revision: a.revision }))),
    settings,
    ...(settingGroups ? { settingGroups } : {}),
    selectionBasis: 'referenced-selections',
    assignments: await Promise.all(input.project.floors.flatMap((floor) => floor.devices)
      .filter((device) => device.load?.nac || device.load?.slc)
      .map(async (device) => ({ id: device.id, digest: await contentDigest(device) }))),
    routes: await Promise.all(input.project.floors.flatMap((floor) => floor.routes)
      .filter(isCircuit)
      .map(async (route) => ({ id: route.id, digest: await contentDigest(route) }))),
    calibration: await Promise.all(input.project.floors
      .filter((floor) => floor.scale || floor.details?.length)
      .map(async (floor) => ({
        id: floor.id,
        digest: await contentDigest({ id: floor.id, scale: floor.scale, details: floor.details ?? [] }),
      }))),
    codeProfile: engineering?.codeProfile ?? null,
    operationVersions: [...new Set(input.definitions.map((d) => `${d.operation}@${d.operationVersion}`))],
  })
}
