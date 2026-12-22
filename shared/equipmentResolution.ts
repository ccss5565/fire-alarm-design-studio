import Decimal from 'decimal.js'
import {
  catalogPackageSchema,
  compatibilitySettingsSchema,
  configurationConditions,
  evaluateCompatibility,
  type CatalogConfiguration,
  type CatalogPackage,
  type CompatibilityAssertion,
  type CompatibilityResult,
  type ConfigurationFactReference,
  type EquipmentModel,
  type Fact,
  type PackagePin,
} from './catalog.ts'
import { canonicalize, contentDigest } from './canonical.ts'
import {
  configuredEquipmentGroupSchema,
  fieldAliases,
  type ConfiguredEquipmentGroup,
} from './equipment.ts'
export { configuredEquipmentGroupSchema } from './equipment.ts'
export type { ConfiguredEquipmentGroup } from './equipment.ts'
import {
  hs15StudioAllowance,
  type StudioAllowance,
} from './studioAllowances.ts'

export type ResolverFinding = { code: string; message: string; blocking: boolean }
export type DerivedCurrent = {
  operation: 'decimal-sum@1'
  componentFacts: [ConfigurationFactReference, ConfigurationFactReference]
  value: string
  unit: 'mA'
}
export type ResolvedPanelEvidence = {
  package: PackagePin
  model: EquipmentModel
  perNacRatingA: string | null
  sharedSupplyRatingA: string | null
  capabilityEvidence: NonNullable<EquipmentModel['capabilityEvidence']>
  findings: ResolverFinding[]
}
export type ResolvedEquipmentGroup = {
  package: PackagePin
  model: EquipmentModel
  configuration: CatalogConfiguration
  mappings: { fact: Fact; path: string }[]
  compatibility: CompatibilityResult
  assertions: CompatibilityAssertion[]
  derivedCurrent: DerivedCurrent | null
  allowance: StudioAllowance | null
  findings: ResolverFinding[]
  digest: string
}

const checked = (verification: string) =>
  verification === 'source-checked' || verification === 'engineering-reviewed'

function addFinding(
  findings: ResolverFinding[],
  code: string,
  message: string,
  blocking = true,
) {
  if (!findings.some((item) => item.code === code && item.message === message)) {
    findings.push({ code, message, blocking })
  }
}

function pin(pkg: CatalogPackage): PackagePin {
  return { packageId: pkg.id, revision: pkg.revision, digest: pkg.digest }
}

async function verifiedPackage(pkg: CatalogPackage): Promise<CatalogPackage> {
  const parsed = catalogPackageSchema.parse(pkg)
  if (await contentDigest(parsed) !== parsed.digest) {
    throw Error('Catalog package digest does not match its content')
  }
  return parsed
}

function requirePackagePin(pkg: CatalogPackage, packagePin: PackagePin) {
  if (pkg.id !== packagePin.packageId || pkg.revision !== packagePin.revision ||
      pkg.digest !== packagePin.digest) {
    throw Error('Catalog package pin does not match the installed package digest and revision')
  }
}

function exactPanel(pkg: CatalogPackage, panel: EquipmentModel): EquipmentModel {
  const installed = pkg.models.find((model) =>
    model.id === panel.id && model.revision === panel.revision)
  if (!installed || canonicalize(installed) !== canonicalize(panel)) {
    throw Error('Exact panel model revision was not found in the panel package')
  }
  return installed
}

async function sourceAvailable(pkg: CatalogPackage, fact: Fact): Promise<boolean> {
  if (!fact.source || !fact.locator) return false
  const source = pkg.sources.find((candidate) =>
    candidate.id === fact.source!.documentId && candidate.revision === fact.source!.revision)
  return !!source && await contentDigest(source) === fact.source.digest
}

async function validateFactSource(
  pkg: CatalogPackage,
  fact: Fact,
  findings: ResolverFinding[],
) {
  if (!await sourceAvailable(pkg, fact)) {
    addFinding(findings, 'fact-source-unavailable',
      `Source or pinpoint for fact ${fact.id}@${fact.revision} is unavailable or drifted`)
  }
}

function validateFactReview(fact: Fact, findings: ResolverFinding[]) {
  if (fact.verification === 'conflicting') {
    addFinding(findings, 'conflicting-applicable-fact',
      `Applicable fact ${fact.id}@${fact.revision} is marked conflicting`)
  } else if (!checked(fact.verification)) {
    addFinding(findings, 'unchecked-applicable-fact',
      `Applicable fact ${fact.id}@${fact.revision} is not source-checked`)
  }
}

function flattenedConditions(configuration: CatalogConfiguration): Record<string, string> {
  const complete = configurationConditions(configuration)
  if (complete) return complete
  const conditions: Record<string, string> = {}
  for (const [key, value] of Object.entries(configuration.settings)) {
    if (value !== null) conditions[key] = value
  }
  for (const key of ['volume', 'selectorPosition', 'mounting'] as const) {
    const value = configuration.supplementalConditions[key]
    if (value !== undefined) conditions[key] = value
  }
  for (const [position, value] of Object.entries(
    configuration.supplementalConditions.switchPositions ?? {},
  )) {
    conditions[`switch.${position}`] = value
  }
  return conditions
}

const documentaryQualifiers = new Set(['voltageRange', 'lights', 'roomShape', 'measurement'])

function conditionsMatch(fact: Fact, conditions: Record<string, string>): boolean {
  return fact.conditions !== null && Object.entries(fact.conditions)
    .every(([key, value]) => Object.hasOwn(conditions, key)
      ? conditions[key] === value
      : documentaryQualifiers.has(key))
}

function requiredCurrentConditionsMatch(fact: Fact, conditions: Record<string, string>): boolean {
  return conditionsMatch(fact, conditions) && Object.entries(conditions)
    .every(([key, value]) => fact.conditions?.[key] === value)
}

const placementPaths = new Set([
  'coverage.visibleAreaSqFt',
  'coverage.squareSideMax',
  'mounting',
  'mounting.lensMin',
  'mounting.lensMax',
  'tone',
])
const mappingPaths = new Set([
  'standby', 'alarm', 'aux', 'other', 'nacMa', 'slcMa', 'addresses',
  ...placementPaths,
])

function mappingPath(fact: Fact): string | null {
  const path = fieldAliases[fact.fieldPath] ?? fact.fieldPath
  return mappingPaths.has(path) ? path : null
}

function unitAllowed(path: string, unit: string | null): boolean {
  if (unit === null) return false
  if (path === 'nacMa' || path === 'slcMa') return unit === 'mA' || unit === 'mA RMS'
  if (['standby', 'alarm', 'aux', 'other'].includes(path)) return unit === 'mA'
  if (path === 'coverage.visibleAreaSqFt') return unit === 'ft2' || unit === 'sq ft'
  if (path === 'coverage.squareSideMax') return unit === 'ft'
  if (path === 'mounting.lensMin' || path === 'mounting.lensMax') return unit === 'in'
  return true
}

async function validateConfiguration(
  pkg: CatalogPackage,
  model: EquipmentModel,
  configuration: CatalogConfiguration,
  findings: ResolverFinding[],
) {
  for (const reference of configuration.facts) {
    const fact = model.facts.find((candidate) =>
      candidate.id === reference.id && candidate.revision === reference.revision)
    if (!fact) {
      addFinding(findings, 'configuration-evidence-missing',
        `Configuration fact ${reference.id}@${reference.revision} is missing`)
      continue
    }
    const evidence = configuration.evidence.find((item) =>
      item.factId === fact.id && item.factRevision === fact.revision)
    const expected = fact.source && fact.locator ? {
      factId: fact.id,
      factRevision: fact.revision,
      source: fact.source,
      locator: fact.locator,
      verification: fact.verification,
    } : null
    if (!expected || !evidence || canonicalize(evidence) !== canonicalize(expected)) {
      addFinding(findings, 'configuration-evidence-mismatch',
        `Configuration evidence for ${fact.id}@${fact.revision} does not match the exact fact`)
    }
    await validateFactSource(pkg, fact, findings)
    if (configuration.completeness === 'complete' && !checked(fact.verification)) {
      addFinding(findings, 'configuration-verification-failed',
        `Complete configuration references unchecked fact ${fact.id}@${fact.revision}`)
    }
  }
}

async function resolveMappings(
  pkg: CatalogPackage,
  model: EquipmentModel,
  configuration: CatalogConfiguration,
  requiredPath: 'nacMa' | 'slcMa',
  findings: ResolverFinding[],
): Promise<{ fact: Fact; path: string }[]> {
  const conditions = flattenedConditions(configuration)
  const candidates = new Map<string, Fact[]>()
  for (const fact of model.facts) {
    const path = mappingPath(fact)
    if (!path) continue
    const matches = path === requiredPath
      ? requiredCurrentConditionsMatch(fact, conditions)
      : conditionsMatch(fact, conditions)
    if (!matches) continue
    const applicable = candidates.get(path) ?? []
    applicable.push(fact)
    candidates.set(path, applicable)
  }

  const mappings: { fact: Fact; path: string }[] = []
  for (const path of mappingPaths) {
    const applicable = candidates.get(path) ?? []
    if (!applicable.length) {
      if (path === requiredPath) {
        addFinding(findings, 'required-current-missing',
          `Required ${requiredPath} current evidence is missing for ${configuration.id}`)
      }
      continue
    }
    if (applicable.length !== 1) {
      addFinding(findings, 'duplicate-applicable-facts',
        `Multiple applicable facts resolve to ${path}; no first/last fallback is permitted`)
      continue
    }
    const fact = applicable[0]
    validateFactReview(fact, findings)
    await validateFactSource(pkg, fact, findings)
    if (fact.value === null) {
      if (path === requiredPath) {
        addFinding(findings, 'required-current-missing',
          `Required ${requiredPath} current evidence is null for ${configuration.id}`)
      }
      continue
    }
    if (!unitAllowed(path, fact.unit)) {
      addFinding(findings, 'mapping-unit-incompatible',
        `Fact ${fact.id}@${fact.revision} unit ${fact.unit ?? 'null'} is incompatible with ${path}`)
      continue
    }
    mappings.push({ fact, path })
  }
  return mappings
}

export function resolveDerivedCurrent(
  model: EquipmentModel,
  configuration: CatalogConfiguration,
  findings: ResolverFinding[],
): DerivedCurrent | null {
  if (model.manufacturer !== 'Potter' || model.model !== 'HS-24WR') return null
  const referenced = configuration.facts.map((reference) => ({
    reference,
    fact: model.facts.find((candidate) =>
      candidate.id === reference.id && candidate.revision === reference.revision),
  }))
  const strobes = referenced.filter((item) => item.fact?.fieldPath === 'strobeCurrent')
  const horns = referenced.filter((item) => item.fact?.fieldPath === 'hornCurrent')
  const strobe = strobes.length === 1 ? strobes[0] : undefined
  const horn = horns.length === 1 ? horns[0] : undefined
  if (!strobe?.fact || !horn?.fact || strobe.fact.value === null || horn.fact.value === null ||
      strobe.fact.unit !== 'mA' || horn.fact.unit !== 'mA') {
    addFinding(findings, 'derived-current-unavailable',
      'HS component evidence cannot support the labelled decimal-sum derivation')
    return null
  }
  const conditions = flattenedConditions(configuration)
  for (const item of [strobe, horn]) {
    if (!conditionsMatch(item.fact!, conditions)) {
      addFinding(findings, 'configuration-condition-mismatch',
        `Derived component ${item.fact!.id}@${item.fact!.revision} does not match every selected condition`)
    }
  }
  return {
    operation: 'decimal-sum@1',
    componentFacts: [strobe.reference, horn.reference],
    value: new Decimal(strobe.fact.value).plus(horn.fact.value).toString(),
    unit: 'mA',
  }
}

export function resolveAllowance(
  model: EquipmentModel,
  configuration: CatalogConfiguration,
  derivedCurrent: DerivedCurrent | null,
): StudioAllowance | null {
  if (!derivedCurrent || model.manufacturer !== 'Potter' || model.model !== 'HS-24WR') return null
  const settings = configuration.settings
  const scope = hs15StudioAllowance.scope
  if (settings.waveform !== scope.waveform || settings.voltage !== scope.voltage ||
      settings.candela !== scope.candela || configuration.supplementalConditions.volume !== scope.volume ||
      !['2400 Hz Temporal 3', 'mechanical Temporal 3'].includes(settings.tone ?? '')) return null
  return hs15StudioAllowance
}

export async function resolvePanelEvidence(input: {
  pkg: CatalogPackage
  panel: EquipmentModel
}): Promise<ResolvedPanelEvidence> {
  const pkg = await verifiedPackage(input.pkg)
  const panel = exactPanel(pkg, input.panel)
  const findings: ResolverFinding[] = []
  if (!checked(panel.verification)) {
    addFinding(findings, 'model-review-missing',
      `Panel model ${panel.id}@${panel.revision} is not source-checked`)
  }

  async function rating(fieldPath: 'perNacRatingA' | 'sharedSupplyRatingA'): Promise<string | null> {
    const facts = panel.facts.filter((fact) => fact.fieldPath === fieldPath)
    if (!facts.length) {
      addFinding(findings, 'panel-rating-missing', `Panel ${fieldPath} evidence is missing`)
      return null
    }
    if (facts.length !== 1) {
      addFinding(findings, 'panel-rating-duplicate', `Panel ${fieldPath} evidence is ambiguous`)
      return null
    }
    const fact = facts[0]
    await validateFactSource(pkg, fact, findings)
    if (!checked(fact.verification)) {
      addFinding(findings, 'panel-rating-unchecked',
        `Panel ${fieldPath} fact ${fact.id}@${fact.revision} is not source-checked`)
    }
    if (fact.value === null) {
      addFinding(findings, 'panel-rating-missing', `Panel ${fieldPath} value is missing`)
      return null
    }
    if (fact.unit !== 'A') {
      addFinding(findings, 'panel-rating-unit-incompatible',
        `Panel ${fieldPath} must use A, not ${fact.unit ?? 'null'}`)
      return null
    }
    return fact.value
  }

  const perNacRatingA = await rating('perNacRatingA')
  const sharedSupplyRatingA = await rating('sharedSupplyRatingA')
  if (!panel.capabilityEvidence) {
    addFinding(findings, 'panel-capability-missing', 'Panel capability evidence is missing')
  }
  return {
    package: pin(pkg),
    model: panel,
    perNacRatingA,
    sharedSupplyRatingA,
    capabilityEvidence: panel.capabilityEvidence ?? '',
    findings,
  }
}

export async function resolveConfiguredGroup(input: {
  pkg: CatalogPackage
  panelPkg: CatalogPackage
  panel: EquipmentModel
  group: ConfiguredEquipmentGroup
}): Promise<ResolvedEquipmentGroup> {
  return resolveConfiguredGroupInternal(input, false)
}

// Real evidence-preview configurations may contain a null synchronization setting.
// This inspection path resolves labelled arithmetic only; it cannot create a ConfiguredEquipmentGroup
// or pass the strict candidate/intent schemas used by Accept.
export async function inspectConfiguredGroup(input: {
  pkg: CatalogPackage
  panelPkg: CatalogPackage
  panel: EquipmentModel
  group: ConfiguredEquipmentGroup
}): Promise<ResolvedEquipmentGroup> {
  return resolveConfiguredGroupInternal(input, true)
}

async function resolveConfiguredGroupInternal(input: {
  pkg: CatalogPackage
  panelPkg: CatalogPackage
  panel: EquipmentModel
  group: ConfiguredEquipmentGroup
}, inspection: boolean): Promise<ResolvedEquipmentGroup> {
  const group = inspection ? input.group : configuredEquipmentGroupSchema.parse(input.group)
  const pkg = await verifiedPackage(input.pkg)
  const panelPkg = await verifiedPackage(input.panelPkg)
  requirePackagePin(pkg, group.package)
  const panel = exactPanel(panelPkg, input.panel)
  const model = pkg.models.find((candidate) =>
    candidate.id === group.modelId && candidate.revision === group.modelRevision)
  if (!model) throw Error('Exact selected model revision was not found')
  const configuration = model.configurations?.find((candidate) =>
    candidate.id === group.configuration.id && candidate.revision === group.configuration.revision)
  if (!configuration) throw Error('Exact selected configuration revision was not found')
  if (await contentDigest(configuration) !== configuration.digest ||
      configuration.digest !== group.configuration.digest) {
    throw Error('Configuration digest or configuration pin does not match the sealed record')
  }

  const findings: ResolverFinding[] = []
  if (!checked(model.verification)) {
    addFinding(findings, 'model-review-missing',
      `Model ${model.id}@${model.revision} is not source-checked`)
  }
  if (configuration.completeness === 'evidence-preview') {
    addFinding(findings, 'configuration-evidence-preview',
      `Configuration ${configuration.id}@${configuration.revision} is evidence preview and cannot be selected`)
  }
  if (canonicalize(group.settings) !== canonicalize(configuration.settings)) {
    addFinding(findings, 'configuration-settings-mismatch',
      'Submitted settings do not equal the sealed configuration settings')
  }
  await validateConfiguration(pkg, model, configuration, findings)
  const requiredPath = group.intendedUse === 'SLC' ? 'slcMa' : 'nacMa'
  const mappings = await resolveMappings(pkg, model, configuration, requiredPath, findings)
  const derivedCurrent = resolveDerivedCurrent(model, configuration, findings)
  const allowance = resolveAllowance(model, configuration, derivedCurrent)

  const assertionPool = [...new Map(
    [...panelPkg.compatibility, ...pkg.compatibility]
      .map((assertion) => [canonicalize(assertion), assertion]),
  ).values()]
  const strictSettings = compatibilitySettingsSchema.safeParse(configuration.settings)
  const current = mappings.find((mapping) => mapping.path === requiredPath)
  const evaluated = strictSettings.success ? evaluateCompatibility(assertionPool, {
    circuitType: group.intendedUse,
    settings: strictSettings.data,
    participants: [
      { role: 'panel', manufacturer: panel.manufacturer, model: panel.model, modelRevision: panel.revision },
      { role: 'appliance', manufacturer: model.manufacturer, model: model.model, modelRevision: model.revision },
    ],
    modules: group.modules,
    endOfLineConditions: group.endOfLineConditions,
    count: group.deviceIds.length,
    current: current ? { value: current.fact.value!, unit: current.fact.unit! } : null,
  }) : { state: 'unknown' as const, assertionIds: [] }
  const assertions = assertionPool.filter((assertion) => evaluated.assertionIds.includes(assertion.id))
  if (!assertions.length) {
    addFinding(findings, 'exact-model-evidence-missing', 'Unknown — exact model evidence missing')
  }
  for (const assertion of assertions) {
    if (!checked(assertion.verification)) {
      addFinding(findings, 'assertion-review-missing',
        `Compatibility assertion ${assertion.id}@${assertion.revision} is not source-checked`)
    }
    for (const factId of assertion.factIds) {
      const panelFacts = panel.facts.filter((fact) => fact.id === factId)
      // A generated fire-alarm-panel device can be the selected system panel.
      // In that exact case the shared model's fact is one item, not two sources.
      const sameModel = panelPkg.digest === pkg.digest && panel.id === model.id && panel.revision === model.revision
      const applianceFacts = sameModel ? [] : model.facts.filter((fact) => fact.id === factId)
      if (panelFacts.length + applianceFacts.length !== 1) {
        addFinding(findings, 'assertion-evidence-missing',
          `Assertion ${assertion.id} fact ${factId} does not resolve exactly once`)
        continue
      }
      const fact = panelFacts[0] ?? applianceFacts[0]
      const factPkg = panelFacts.length ? panelPkg : pkg
      await validateFactSource(factPkg, fact, findings)
      if (!checked(fact.verification)) {
        addFinding(findings, 'assertion-evidence-unchecked',
          `Assertion ${assertion.id} references unchecked fact ${fact.id}@${fact.revision}`)
      }
    }
  }

  const compatibility: CompatibilityResult = findings.some((finding) => finding.blocking)
    ? { state: 'unknown', assertionIds: evaluated.assertionIds }
    : evaluated
  const unsigned = {
    package: pin(pkg),
    model,
    configuration,
    mappings,
    compatibility,
    assertions,
    derivedCurrent,
    allowance,
    findings,
  }
  return { ...unsigned, digest: await contentDigest(unsigned) }
}
