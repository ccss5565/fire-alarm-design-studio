import Decimal from 'decimal.js'
import {
  catalogPackageSchema,
  evaluateCompatibility,
  modelGate,
  type CatalogPackage,
  type CompatibilityQuery,
  type Fact,
} from '../shared/catalog.ts'
import { canonicalize, contentDigest } from '../shared/canonical.ts'
import { projectSchema, type Device, type Project, type Route } from '../shared/design.ts'
import { calculate } from '../shared/electrical.ts'
import { isCircuit } from '../shared/geometry.ts'
import {
  calculationRunSnapshotSchema,
  runInputDigest,
  sealSnapshot,
  selectionContentSchema,
  settingsContext,
  verifySnapshot,
  type CalculationRun,
  type Engineering,
  type ManualOverride,
  type RunContext,
  type SelectionContent,
  type SnapshotEnvelope,
} from '../shared/engineering.ts'
import {
  evaluateRulePackage,
  type RuleDefinition,
  type RuleInput,
} from '../shared/rules.ts'

const checked = (fact: Fact) => ['source-checked', 'engineering-reviewed'].includes(fact.verification)

function requireModelGate(model: SelectionContent['model']): void {
  const factIds = model.facts.filter(checked).map((fact) => fact.id)
  if (modelGate(model, factIds) < 2) throw Error('The selected model does not meet the G2 source gate')
}

function targetExists(project: Project, target: SelectionContent['target']): boolean {
  if (target.kind === 'worksheet') return target.id === project.id || target.id === 'worksheet'
  return project.floors.some((floor) =>
    target.kind === 'device'
      ? floor.devices.some((device) => device.id === target.id)
      : floor.routes.some((route) => route.id === target.id))
}

export async function buildSelectionSnapshot(input: {
  project: Project
  package: CatalogPackage
  modelId: string
  compatibilityIds: string[]
  pairing?: CompatibilityQuery
  target: SelectionContent['target']
  actor: string
}): Promise<SnapshotEnvelope<SelectionContent>> {
  const published = catalogPackageSchema.parse(input.package)
  const { digest, ...withoutDigest } = published
  if (await contentDigest(withoutDigest) !== digest) throw Error('Catalog package digest does not match its content')
  const model = published.models.find((candidate) => candidate.id === input.modelId)
  if (!model) throw Error('Selected model revision was not found')
  requireModelGate(model)
  if (!targetExists(input.project, input.target)) throw Error('Selection target was not found in the project')

  const sources = published.sources.filter((source) => model.facts.some((fact) =>
    fact.source?.documentId === source.id && fact.source.revision === source.revision))
  for (const fact of model.facts) {
    if (!fact.source || !fact.locator) throw Error('Every selected fact requires an exact source and pinpoint')
    const source = sources.find((candidate) => candidate.id === fact.source!.documentId &&
      candidate.revision === fact.source!.revision)
    if (!source || fact.source.digest !== await contentDigest(source)) {
      throw Error('Selected fact source is not an exact package source revision')
    }
  }

  let compatibility: SelectionContent['compatibility'] = []
  if (input.pairing) {
    const result = evaluateCompatibility(published.compatibility, input.pairing)
    if (result.state !== 'compatible' || !result.assertionIds.length) {
      throw Error('No G3 compatibility assertion matches the complete pairing query')
    }
    compatibility = published.compatibility.filter((assertion) => result.assertionIds.includes(assertion.id))
    if (input.compatibilityIds.length &&
        (input.compatibilityIds.length !== compatibility.length ||
         input.compatibilityIds.some((id) => !result.assertionIds.includes(id)))) {
      throw Error('Compatibility IDs do not match the complete pairing query')
    }
  } else if (input.compatibilityIds.length) {
    compatibility = published.compatibility.filter((assertion) => input.compatibilityIds.includes(assertion.id))
    if (compatibility.length !== new Set(input.compatibilityIds).size) {
      throw Error('A selected compatibility assertion was not found')
    }
  }

  return sealSnapshot(selectionContentSchema.parse({
    selectionId: crypto.randomUUID(),
    package: { packageId: published.id, revision: published.revision, digest: published.digest },
    model,
    sources,
    compatibility,
    target: input.target,
    appliedFields: [],
    appliedAt: new Date().toISOString(),
    appliedBy: input.actor,
  }))
}

import { fieldAliases, allowedTargetPaths } from '../shared/equipment.ts'
const aliases = fieldAliases
const allowedPaths = allowedTargetPaths

function sourceLabel(selection: SelectionContent, fact: Fact): string {
  const source = selection.sources.find((candidate) => candidate.id === fact.source?.documentId &&
    candidate.revision === fact.source.revision)
  if (!source || !fact.locator) throw Error('Selected fact source is unavailable')
  const pinpoint = Object.entries(fact.locator)
    .filter((entry): entry is [string, string | number] => entry[1] !== null)
    .map(([key, value]) => `${key}=${value}`).join(';')
  return `${selection.model.manufacturer} ${selection.model.model} rev ${selection.model.revision} · ${source.documentNumber} ${source.revision} · ${pinpoint}`
}

function locate(project: Project, target: SelectionContent['target']): {
  device?: Device
  route?: Route
} {
  for (const floor of project.floors) {
    if (target.kind === 'device') {
      const device = floor.devices.find((candidate) => candidate.id === target.id)
      if (device) return { device }
    }
    if (target.kind === 'route') {
      const route = floor.routes.find((candidate) => candidate.id === target.id)
      if (route) return { route }
    }
  }
  return {}
}

export async function applyCatalogGroup(input: {
  project: Project
  selection: SnapshotEnvelope<SelectionContent>
  mappings: { path: string; factId: string; value: string; unit: string }[]
  actor: string
}): Promise<Project> {
  const integrity = await verifySnapshot(input.selection)
  if (!integrity.valid) throw Error('Selection digest does not match its content')
  const selection = selectionContentSchema.parse(input.selection.content)
  requireModelGate(selection.model)
  if (!targetExists(input.project, selection.target)) throw Error('Selection target was not found in the project')
  const existing = input.project.engineering as Engineering | undefined
  if (existing?.selections.some((saved) => saved.content.selectionId === selection.selectionId)) {
    throw Error('This selection has already been applied')
  }
  const currentPackage = existing?.catalogPackages.find((pin) =>
    pin.packageId === selection.package.packageId)
  if (currentPackage && await contentDigest(currentPackage) !== await contentDigest(selection.package)) {
    throw Error('The project already pins a different revision of this catalog package')
  }

  const located = locate(input.project, selection.target)
  const current = selection.target.kind === 'device'
    ? located.device?.load
    : selection.target.kind === 'route'
      ? located.route?.circuit
      : input.project.worksheet
  if (selection.target.kind !== 'worksheet' && !current && !located.device && !located.route) {
    throw Error('Selection target was not found in the project')
  }
  const nextValues = { ...current } as Record<string, unknown>
  const appliedFields: SelectionContent['appliedFields'] = []
  const paths = new Set<string>()
  let source: string | undefined

  for (const mapping of input.mappings) {
    if (paths.has(mapping.path)) throw Error('A worksheet field can only be applied once per action')
    paths.add(mapping.path)
    const fact = selection.model.facts.find((candidate) => candidate.id === mapping.factId)
    if (!fact) throw Error('Selected fact not selected from the same model revision')
    if (!checked(fact)) throw Error('Conflicting or unchecked catalog evidence blocks application')
    const expectedPath = aliases[fact.fieldPath] ?? fact.fieldPath
    if (mapping.path !== expectedPath || !allowedPaths[selection.target.kind].has(mapping.path)) {
      throw Error('Catalog fact and worksheet field mapping is not allowed')
    }
    const previous = (current as Record<string, unknown> | undefined)?.[mapping.path]
    appliedFields.push({
      path: mapping.path,
      factId: fact.id,
      previousValue: previous === undefined || previous === null ? null : String(previous),
      previousSource: current?.source ?? null,
    })
    // The pinned fact, not the caller-provided mapping value, is authoritative.
    const numeric = new Decimal(fact.value!).toNumber()
    nextValues[mapping.path] = numeric
    source = sourceLabel(selection, fact)
  }
  if (source !== undefined) nextValues.source = source

  let next: Project
  if (selection.target.kind === 'device') {
    next = {
      ...input.project,
      floors: input.project.floors.map((floor) => ({
        ...floor,
        devices: floor.devices.map((device) => device.id === selection.target.id
          ? { ...device, load: nextValues as Device['load'] }
          : device),
      })),
    }
  } else if (selection.target.kind === 'route') {
    next = {
      ...input.project,
      floors: input.project.floors.map((floor) => ({
        ...floor,
        routes: floor.routes.map((route) => route.id === selection.target.id
          ? { ...route, circuit: nextValues as Route['circuit'] }
          : route),
      })),
    }
  } else {
    next = { ...input.project, worksheet: nextValues as Project['worksheet'] }
  }

  const engineering: Engineering = existing ?? {
    catalogPackages: [], rulePackages: [], selections: [], calculationRuns: [],
  }
  const catalogPackages = engineering.catalogPackages.some((pin) =>
    pin.packageId === selection.package.packageId)
    ? engineering.catalogPackages
    : [...engineering.catalogPackages, selection.package]
  const applied = await sealSnapshot({
    ...selection,
    appliedFields,
    appliedAt: new Date().toISOString(),
    appliedBy: input.actor,
  })
  return projectSchema.parse({
    ...next,
    engineering: {
      ...engineering,
      catalogPackages,
      selections: [...engineering.selections, applied],
    },
  })
}

export async function createCalculationRun(input: {
  project: Project
  actor: string
  context: RunContext
  inputs: Record<string, RuleInput>
  units: Record<string, string>
  ruleDefinitions: RuleDefinition[]
  sourceFacts: Fact[]
  manualOverrides: ManualOverride[]
  assumptions: string[]
}): Promise<SnapshotEnvelope<CalculationRun>> {
  const evaluated = evaluateRulePackage({
    definitions: input.ruleDefinitions,
    inputs: input.inputs,
    sourceFacts: input.sourceFacts,
    context: input.context,
  })
  const basis = {
    context: input.context,
    inputs: input.inputs,
    units: input.units,
    manualOverrides: input.manualOverrides,
    assumptions: input.assumptions,
  }
  const content: CalculationRun = {
    runId: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    createdBy: input.actor,
    inputDigest: await runInputDigest(basis),
    ...basis,
    formulaIds: input.ruleDefinitions.map((definition) => `${definition.operation}@${definition.operationVersion}`),
    ruleDefinitions: input.ruleDefinitions,
    sourceFacts: input.sourceFacts,
    outputs: evaluated.outputs,
    findings: evaluated.findings,
    reviewReferences: [...new Set(evaluated.findings.flatMap((finding) => finding.reviewReferences))],
  }
  return calculationRunSnapshotSchema.parse(await sealSnapshot(content))
}

export async function calculationStaleness(
  run: SnapshotEnvelope<CalculationRun>,
  current: Pick<CalculationRun, 'inputs' | 'units' | 'context' | 'manualOverrides' | 'assumptions'>,
): Promise<'current' | 'stale' | 'integrity-finding'> {
  try {
    if (!(await verifySnapshot(run)).valid) return 'integrity-finding'
    if (await runInputDigest(run.content) !== run.content.inputDigest) return 'integrity-finding'
    return await runInputDigest(current) === run.content.inputDigest ? 'current' : 'stale'
  } catch {
    return 'integrity-finding'
  }
}

function decimalWorksheetInput(value: number | undefined, unit: string, divisor = 1): RuleInput {
  return {
    value: value === undefined ? null : new Decimal(value).div(divisor).toFixed(),
    unit,
    verification: value === undefined ? 'incomplete' : 'unverified',
  }
}

export function projectRuleInputs(project: Project, definitions: RuleDefinition[]): {
  inputs: Record<string, RuleInput>
  units: Record<string, string>
} {
  const worksheet = project.worksheet ?? {}
  const result = calculate(project)
  const inputs: Record<string, RuleInput> = {}
  const units: Record<string, string> = {}
  for (const definition of definitions) {
    for (const [path, input] of Object.entries(definition.inputs)) {
      if (input.unit === null) throw Error(`Unitless run input ${path} requires a typed unit contract`)
      units[path] = input.unit
      switch (path) {
        case 'used': inputs[path] = decimalWorksheetInput(result.supply.used ?? undefined, input.unit, 1000); break
        case 'limit': inputs[path] = decimalWorksheetInput(worksheet.supplyLimit, input.unit, 1000); break
        case 'standbyA': inputs[path] = decimalWorksheetInput(worksheet.standby, input.unit, 1000); break
        case 'alarmA': inputs[path] = decimalWorksheetInput(worksheet.alarm, input.unit, 1000); break
        case 'standbyHours': inputs[path] = decimalWorksheetInput(worksheet.hours, input.unit); break
        case 'alarmMinutes': inputs[path] = decimalWorksheetInput(worksheet.minutes, input.unit); break
        case 'factor': inputs[path] = decimalWorksheetInput(worksheet.factor, input.unit); break
        default: inputs[path] = { value: null, unit: input.unit, verification: 'incomplete' }
      }
    }
  }
  return { inputs, units }
}

export function calibrationReference(floor: Project['floors'][number]) {
  return contentDigest({ id: floor.id, scale: floor.scale, details: floor.details ?? [] })
}

export async function currentRunBasis(
  project: Project,
  envelope: SnapshotEnvelope<CalculationRun>,
): Promise<Pick<CalculationRun, 'inputs' | 'units' | 'context' | 'manualOverrides' | 'assumptions'>> {
  const run = envelope.content
  const engineering = project.engineering as Engineering | undefined
  const { inputs, units } = projectRuleInputs(project, run.ruleDefinitions)
  const referencedSelections = run.context.selections
    .map((reference) => engineering?.selections.find((selection) =>
      selection.content.selectionId === reference.selectionId && selection.digest === reference.digest))
    .filter((selection): selection is NonNullable<typeof selection> => !!selection)
  const currentCatalogPackages = engineering?.catalogPackages ?? []
  const currentCatalogPins = new Set(currentCatalogPackages.map(canonicalize))
  const referenced = referencedSelections.map((selection) => selection.content)
  const derived = await settingsContext(referenced)
  const legacy = referenced.length <= 1 && !run.context.settingGroups
  const settings = !referenced.length
    ? run.context.settings
    : legacy
      ? { ...run.context.settings, ...derived.settings }
      : derived.settings
  return {
    inputs,
    units,
    context: {
      ...run.context,
      catalogPackages: run.context.selectionBasis === 'referenced-selections'
        ? run.context.catalogPackages.filter((pin) => currentCatalogPins.has(canonicalize(pin)))
        : currentCatalogPackages,
      rulePackages: engineering?.rulePackages ?? [],
      selections: run.context.selectionBasis === 'referenced-selections'
        ? referencedSelections.map((selection) => ({
            selectionId: selection.content.selectionId,
            digest: selection.digest,
          }))
        : engineering?.selections.map((selection) => ({
            selectionId: selection.content.selectionId,
            digest: selection.digest,
          })) ?? [],
      settings,
      ...(run.context.settingGroups ? { settingGroups: derived.settingGroups ?? run.context.settingGroups } : {}),
      assignments: await Promise.all(project.floors.flatMap((floor) => floor.devices)
        .filter((device) => device.load?.nac || device.load?.slc)
        .map(async (device) => ({ id: device.id, digest: await contentDigest(device) }))),
      routes: await Promise.all(project.floors.flatMap((floor) => floor.routes).filter(isCircuit)
        .map(async (route) => ({ id: route.id, digest: await contentDigest(route) }))),
      calibration: await Promise.all(project.floors.filter((floor) => floor.scale || floor.details?.length)
        .map(async (floor) => ({ id: floor.id, digest: await calibrationReference(floor) }))),
      codeProfile: engineering?.codeProfile ?? null,
    },
    manualOverrides: run.manualOverrides,
    assumptions: run.assumptions,
  }
}
