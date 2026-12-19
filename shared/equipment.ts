import { z } from 'zod'
import Decimal from 'decimal.js'
import {
  catalogPackageSchema,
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
import type { ResolverFinding } from './equipmentResolution.ts'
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

export const equipmentIntentSchema = z.strictObject({
  baseRevision: z.int().positive(),
  candidateDigest: sha256Schema,
  candidate: equipmentCandidateSchema,
})
export type EquipmentIntent = z.infer<typeof equipmentIntentSchema>

export async function candidateDigest(candidate: EquipmentCandidate): Promise<string> {
  return contentDigest(equipmentCandidateSchema.parse(candidate))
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
  compatibilityIds: string[]
  target: SelectionContent['target']
  mappings: { fact: Fact; path: string }[]
  current: Record<string, unknown> | undefined
  actor: string
}): Promise<{ selection: SnapshotEnvelope<SelectionContent>; values: Record<string, unknown> }> {
  const compatibility = input.pkg.compatibility.filter((assertion) =>
    input.compatibilityIds.includes(assertion.id))
  const nextValues: Record<string, unknown> = { ...input.current }
  const appliedFields: SelectionContent['appliedFields'] = []
  const paths = new Set<string>()
  let source: string | undefined
  for (const { fact, path } of input.mappings) {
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
    selectionId: crypto.randomUUID(),
    package: { packageId: input.pkg.id, revision: input.pkg.revision, digest: input.pkg.digest },
    model: input.model,
    sources: input.pkg.sources.filter((source) => input.model.facts.some((fact) =>
      fact.source?.documentId === source.id && fact.source.revision === source.revision)),
    compatibility,
    target: input.target,
    appliedFields,
    appliedAt: new Date().toISOString(),
    appliedBy: input.actor,
  }))
  return { selection, values: nextValues }
}

export async function applyEquipmentCandidate(input: {
  project: Project
  candidate: EquipmentCandidate
  packages: CatalogPackage[]
  actor: string
}): Promise<{ project: Project; selections: SnapshotEnvelope<SelectionContent>[] }> {
  const candidate = equipmentCandidateSchema.parse(input.candidate)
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

  const selections: SnapshotEnvelope<SelectionContent>[] = []
  const loads = new Map<string, Record<string, unknown>>()
  let worksheet = project.worksheet ? { ...project.worksheet } as Record<string, unknown> : undefined

  const panelModelByPin = new Map<string, EquipmentModel>()
  if (candidate.panel) {
    const pkg = await exactPackage(input.packages, candidate.panel.package)
    const panel = exactModel(pkg, candidate.panel.modelId, candidate.panel.modelRevision)
    panelModelByPin.set(`${pkg.id}:${pkg.revision}`, panel)
    const mappings = resolveModelFacts(panel, {}, 'worksheet')
    const built = await buildTargetSelection({
      pkg, model: panel, compatibilityIds: [], target: { kind: 'worksheet', id: project.id },
      mappings, current: worksheet, actor: input.actor,
    })
    selections.push(built.selection)
    worksheet = built.values
  }

  for (const group of candidate.groups) {
    const pkg = await exactPackage(input.packages, group.package)
    if (!candidate.panel) throw Error('Device groups require a selected exact panel')
    const panelPkg = await exactPackage(input.packages, candidate.panel.package)
    const panel = panelModelByPin.get(`${panelPkg.id}:${panelPkg.revision}`)!
    const model = exactModel(pkg, group.modelId, group.modelRevision)
    const evaluation = evaluateGroup(pkg, panel, group)
    if (evaluation.state !== 'compatible' || !evaluation.assertionIds.length) {
      throw Error(`Group ${group.id} failed final compatibility validation (${evaluation.state})`)
    }
    for (const id of group.deviceIds) {
      const device = devices.get(id)!
      const built = await buildTargetSelection({
        pkg, model, compatibilityIds: evaluation.assertionIds,
        target: { kind: 'device', id }, mappings: evaluation.mappings,
        current: device.load as Record<string, unknown> | undefined, actor: input.actor,
      })
      selections.push(built.selection)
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
  const existing = project.engineering as Engineering | undefined
  const engineering: Engineering = existing ?? {
    catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [],
  }
  // A re-Apply supersedes the previous selection for each affected target;
  // history remains available through project revisions.
  const supersededTargets = new Set(
    selections.map((selection) => `${selection.content.target.kind}:${selection.content.target.id}`),
  )
  const retained = engineering.selections.filter(
    (selection) => !supersededTargets.has(`${selection.content.target.kind}:${selection.content.target.id}`),
  )
  const pins = [...engineering.catalogPackages]
  for (const selection of selections) {
    if (!pins.some((pin) => pin.packageId === selection.content.package.packageId)) {
      pins.push(selection.content.package)
    }
    const pinned = pins.find((pin) => pin.packageId === selection.content.package.packageId)!
    if (await contentDigest(pinned) !== await contentDigest(selection.content.package)) {
      throw Error('The project already pins a different revision of this catalog package')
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
