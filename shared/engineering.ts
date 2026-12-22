import { z } from 'zod'
import { canonicalize, contentDigest } from './canonical.ts'
import {
  catalogConfigurationSchema,
  compatibilityAssertionSchema,
  compatibilitySettingsSchema,
  configurationPinSchema,
  equipmentModelSchema,
  factSchema,
  flattenSupplementalConditions,
  packagePinSchema,
  sha256Schema,
  signedDecimalSchema,
  sourceDocumentSchema,
  type CatalogConfiguration,
  type CompatibilityAssertion,
  type EquipmentModel,
  type PackagePin,
  type SourceDocument,
} from './catalog.ts'
import {
  codeProfileSchema,
  ruleDefinitionSchema,
  ruleFindingSchema,
  ruleInputSchema,
  type RuleFinding,
} from './rules.ts'
import {
  anyPlacementDecisionSnapshotSchema,
  placementDecisionInputDigest,
} from './placement.ts'
import { companyTemplateSchema, verifyCompanyTemplate } from './companyTemplate.ts'
import { generationRecordSchema } from './generation.ts'

const requiredText = (maximum: number) => z.string().trim().min(1).max(maximum)
const revisionReferenceSchema = z.strictObject({
  id: requiredText(160),
  revision: z.int().positive(),
})
const digestReferenceSchema = z.strictObject({
  id: requiredText(160),
  digest: sha256Schema,
})
const settingValueSchema = z.union([z.string(), z.int(), z.boolean(), z.null()])

export const settingGroupSchema = z.strictObject({
  id: requiredText(160),
  modelId: requiredText(160),
  modelRevision: z.int().positive(),
  settings: z.record(z.string(), settingValueSchema),
  package: packagePinSchema.optional(),
  configuration: configurationPinSchema.optional(),
  supplementalConditions: z.record(z.string(), z.string()).optional(),
  selections: z.array(z.strictObject({ selectionId: requiredText(160), digest: sha256Schema })).optional(),
}).superRefine((group, context) => {
  const fields = ['package', 'configuration', 'supplementalConditions', 'selections'] as const
  const present = fields.filter((field) => group[field] !== undefined).length
  if (present !== 0 && present !== fields.length) {
    context.addIssue({ code: 'custom', message: 'Exact configuration groups require package, configuration, conditions and membership together' })
  }
})
export type SettingGroup = z.infer<typeof settingGroupSchema>

export type SnapshotEnvelope<T> = { content: T; digest: string }
export type IntegrityFinding = RuleFinding & { code: string }

const snapshotSchema = <T extends z.ZodType>(content: T) => z.strictObject({
  content,
  digest: sha256Schema,
})

export const selectionContentSchema = z.strictObject({
  selectionId: requiredText(160),
  package: packagePinSchema,
  model: equipmentModelSchema,
  sources: z.array(sourceDocumentSchema),
  compatibility: z.array(compatibilityAssertionSchema),
  compatibilitySources: z.array(z.strictObject({
    package: packagePinSchema,
    assertionId: requiredText(160),
    assertionRevision: z.int().positive(),
  })).optional(),
  target: z.strictObject({
    kind: z.enum(['worksheet', 'device', 'route']),
    id: requiredText(160),
  }),
  appliedFields: z.array(z.strictObject({
    path: requiredText(240),
    factId: requiredText(160),
    previousValue: z.string().nullable(),
    previousSource: z.string().nullable(),
  })),
  appliedAt: z.iso.datetime(),
  appliedBy: requiredText(240),
  configuration: catalogConfigurationSchema.optional(),
}).superRefine((selection, context) => {
  if (selection.configuration && (selection.configuration.completeness !== 'complete' ||
      !compatibilitySettingsSchema.safeParse(selection.configuration.settings).success)) {
    context.addIssue({ code: 'custom', message: 'Sealed selections require a complete configuration with six non-null settings' })
  }
  if (selection.model.facts.some((fact) => fact.source === null || fact.locator === null)) {
    context.addIssue({ code: 'custom', message: 'Every selected fact requires a source and pinpoint' })
  }
})
export type SelectionContent = {
  selectionId: string
  package: PackagePin
  model: EquipmentModel
  sources: SourceDocument[]
  compatibility: CompatibilityAssertion[]
  compatibilitySources?: {
    package: PackagePin
    assertionId: string
    assertionRevision: number
  }[]
  target: { kind: 'worksheet' | 'device' | 'route'; id: string }
  appliedFields: { path: string; factId: string; previousValue: string | null; previousSource: string | null }[]
  appliedAt: string
  appliedBy: string
  configuration?: CatalogConfiguration
}
export const selectionSnapshotSchema = snapshotSchema(selectionContentSchema)

export const runContextSchema = z.strictObject({
  catalogPackages: z.array(packagePinSchema),
  rulePackages: z.array(packagePinSchema),
  selections: z.array(z.strictObject({ selectionId: requiredText(160), digest: sha256Schema })),
  models: z.array(revisionReferenceSchema),
  facts: z.array(revisionReferenceSchema),
  sources: z.array(sha256Schema),
  assertions: z.array(revisionReferenceSchema),
  settings: z.record(z.string(), settingValueSchema),
  settingGroups: z.array(settingGroupSchema).optional(),
  selectionBasis: z.literal('referenced-selections').optional(),
  assignments: z.array(digestReferenceSchema),
  routes: z.array(digestReferenceSchema),
  calibration: z.array(digestReferenceSchema),
  codeProfile: codeProfileSchema.nullable(),
  operationVersions: z.array(requiredText(160)),
})
export type RunContext = z.infer<typeof runContextSchema>

export const manualOverrideSchema = z.strictObject({
  path: requiredText(240),
  value: ruleInputSchema,
  reason: requiredText(1000),
})
export type ManualOverride = z.infer<typeof manualOverrideSchema>

export const calculationRunSchema = z.strictObject({
  runId: requiredText(160),
  createdAt: z.iso.datetime(),
  createdBy: requiredText(240),
  inputDigest: sha256Schema,
  context: runContextSchema,
  inputs: z.record(z.string(), ruleInputSchema),
  units: z.record(z.string(), requiredText(60)),
  formulaIds: z.array(requiredText(160)),
  ruleDefinitions: z.array(ruleDefinitionSchema),
  sourceFacts: z.array(factSchema),
  manualOverrides: z.array(manualOverrideSchema),
  assumptions: z.array(requiredText(1000)),
  outputs: z.record(z.string(), signedDecimalSchema),
  findings: z.array(ruleFindingSchema),
  reviewReferences: z.array(requiredText(300)),
}).superRefine((run, context) => {
  for (const [path, input] of Object.entries(run.inputs)) {
    if (!Object.hasOwn(run.units, path) || input.unit !== run.units[path]) {
      context.addIssue({ code: 'custom', message: `Input unit does not match units[${path}]` })
    }
  }
  for (const path of Object.keys(run.units)) {
    if (!Object.hasOwn(run.inputs, path)) {
      context.addIssue({ code: 'custom', message: `Unit has no matching input at ${path}` })
    }
  }
  const profile = run.context.codeProfile
  const resolved = profile !== null && profile.verification === 'engineering-reviewed' &&
    profile.jurisdiction !== null && profile.projectDate !== null && profile.adoptedEdition !== null &&
    profile.evidence.length > 0
  if (!resolved && run.ruleDefinitions.some((definition) => definition.kind === 'adopted-code')) {
    context.addIssue({ code: 'custom', message: 'An unresolved code profile cannot enable an adopted-code rule' })
  }
})
export type CalculationRun = z.infer<typeof calculationRunSchema>
export const calculationRunSnapshotSchema = snapshotSchema(calculationRunSchema)

export const engineeringSchema = z.strictObject({
  catalogPackages: z.array(packagePinSchema),
  rulePackages: z.array(packagePinSchema),
  selections: z.array(selectionSnapshotSchema),
  calculationRuns: z.array(calculationRunSnapshotSchema),
  codeProfile: codeProfileSchema.optional(),
  historicalWorksheetIds: z.array(requiredText(160)).optional(),
  placementDecisions: z.array(anyPlacementDecisionSnapshotSchema).max(500).optional(),
  companyTemplate: companyTemplateSchema.optional(),
  generations: z.array(z.lazy(() => generationRecordSchema)).max(500).optional(),
}).superRefine((engineering, context) => {
  const unique = (values: string[]) => new Set(values).size === values.length
  if (!unique(engineering.selections.map((selection) => selection.content.selectionId))) {
    context.addIssue({ code: 'custom', message: 'Selection IDs must be unique' })
  }
  if (!unique(engineering.calculationRuns.map((run) => run.content.runId))) {
    context.addIssue({ code: 'custom', message: 'Calculation run IDs must be unique' })
  }
  if (!unique((engineering.placementDecisions ?? []).map((decision) => decision.content.decisionId))) {
    context.addIssue({ code: 'custom', message: 'Placement decision IDs must be unique' })
  }
  if (!unique((engineering.generations ?? []).map((generation) => generation.generationId))) {
    context.addIssue({ code: 'custom', message: 'Generation IDs must be unique' })
  }
  if (!unique(engineering.catalogPackages.map((pin) => pin.packageId)) ||
      !unique(engineering.rulePackages.map((pin) => pin.packageId))) {
    context.addIssue({ code: 'custom', message: 'Package IDs must be unique within each package kind' })
  }
})
export type Engineering = z.infer<typeof engineeringSchema>

export type RunInputBasis = Pick<CalculationRun,
  'inputs' | 'units' | 'context' | 'manualOverrides' | 'assumptions'>

export async function runInputDigest(input: RunInputBasis): Promise<string> {
  return contentDigest({
    inputs: input.inputs,
    units: input.units,
    context: input.context,
    manualOverrides: input.manualOverrides,
    assumptions: input.assumptions,
  })
}

export function integrityFinding(code: string, explanation: string): IntegrityFinding {
  return {
    ruleId: 'studio.integrity',
    code,
    outcome: 'Requires Professional Review',
    outputs: {},
    missing: [],
    conflicts: [],
    applicabilityBasis: 'unknown',
    explanation,
    sourceReferences: [],
    reviewReferences: [],
  }
}

export async function sealSnapshot<T>(content: T): Promise<SnapshotEnvelope<T>> {
  return { content, digest: await contentDigest({ content }) }
}

export async function verifySnapshot<T>(envelope: SnapshotEnvelope<T>): Promise<{
  valid: boolean
  finding?: IntegrityFinding
}> {
  try {
    const expected = await contentDigest({ content: envelope.content })
    return expected === envelope.digest
      ? { valid: true }
      : {
          valid: false,
          finding: integrityFinding('snapshot-digest-mismatch', 'Saved evidence digest does not match its content.'),
        }
  } catch {
    return {
      valid: false,
      finding: integrityFinding('snapshot-digest-mismatch', 'Saved evidence cannot be canonically verified.'),
    }
  }
}

export async function verifyEngineeringIntegrity(value: unknown): Promise<IntegrityFinding[]> {
  if (value === undefined) return []
  const parsed = engineeringSchema.safeParse(value)
  if (!parsed.success) {
    return [integrityFinding('engineering-schema-invalid', 'Saved engineering evidence does not match the strict schema.')]
  }
  const findings: IntegrityFinding[] = []
  if (parsed.data.companyTemplate) {
    for (const code of await verifyCompanyTemplate(parsed.data.companyTemplate)) {
      findings.push(integrityFinding(code, 'Saved active company template failed content or logo integrity verification.'))
    }
  }
  for (const envelope of [...parsed.data.selections, ...parsed.data.calculationRuns]) {
    const integrity = await verifySnapshot<unknown>(envelope)
    if (integrity.finding) findings.push(integrity.finding)
  }
  for (const envelope of parsed.data.calculationRuns) {
    try {
      if (await runInputDigest(envelope.content) !== envelope.content.inputDigest) {
        findings.push(integrityFinding('input-digest-mismatch', 'Saved calculation inputs do not match their input digest.'))
      }
    } catch {
      findings.push(integrityFinding('input-digest-mismatch', 'Saved calculation inputs cannot be canonically verified.'))
    }
  }
  if (parsed.data.generations?.length) {
    const { verifyGenerationRecord } = await import('./generation.ts')
    for (const generation of parsed.data.generations) findings.push(...await verifyGenerationRecord(generation))
  }
  if (parsed.data.placementDecisions?.length) {
    // Loaded after module initialization to avoid a static design/engineering module cycle.
    const { reproducePlacementDecision } = await import('./placementDecisions.ts')
    for (const envelope of parsed.data.placementDecisions) {
      const integrity = await verifySnapshot(envelope)
      if (integrity.finding) {
        findings.push(integrity.finding)
        continue
      }
      try {
        if (await placementDecisionInputDigest(envelope.content) !== envelope.content.inputDigest) {
          findings.push(integrityFinding('input-digest-mismatch', 'Saved placement inputs do not match their input digest.'))
          continue
        }
      } catch {
        findings.push(integrityFinding('input-digest-mismatch', 'Saved placement inputs cannot be canonically verified.'))
        continue
      }
      const replay = await reproducePlacementDecision(envelope)
      if (replay.outputs === null) {
        for (const finding of replay.findings) {
          findings.push('outcome' in finding
            ? finding
            : integrityFinding('replay-mismatch', finding.message))
        }
      }
    }
  }
  return findings
}

export function selectionSettings(selection: SelectionContent): Record<string, string> {
  if (selection.configuration) {
    if (selection.configuration.completeness !== 'complete') {
      throw new Error('Evidence-preview configurations cannot supply selection settings')
    }
    return compatibilitySettingsSchema.parse(selection.configuration.settings)
  }
  const settings: Record<string, string> = { ...(selection.compatibility.at(-1)?.settings ?? {}) }
  for (const fact of selection.model.facts) Object.assign(settings, fact.conditions ?? {})
  return settings
}

type PendingSettingGroup = Omit<SettingGroup, 'id' | 'settings'> & { settings: Record<string, string> }

function settingGroupIdentity(group: PendingSettingGroup) {
  const { selections: _selections, ...identity } = group
  return identity
}

export async function settingsContext(selections: SelectionContent[]): Promise<{
  settings: Record<string, string>
  settingGroups?: SettingGroup[]
}> {
  const groups = new Map<string, PendingSettingGroup>()
  for (const selection of selections) {
    const settings = selectionSettings(selection)
    let group: PendingSettingGroup
    let membership: { selectionId: string; digest: string } | undefined
    if (selection.configuration) {
      const configuration = selection.configuration
      const supplementalConditions = flattenSupplementalConditions(configuration.supplementalConditions)
      group = {
        package: selection.package,
        modelId: selection.model.id,
        modelRevision: selection.model.revision,
        configuration: { id: configuration.id, revision: configuration.revision, digest: configuration.digest },
        settings,
        supplementalConditions,
        selections: [],
      }
      membership = {
        selectionId: selection.selectionId,
        digest: (await sealSnapshot(selection)).digest,
      }
    } else {
      group = { modelId: selection.model.id, modelRevision: selection.model.revision, settings }
    }
    const key = canonicalize(settingGroupIdentity(group))
    const existing = groups.get(key)
    if (!existing) {
      if (membership) group.selections = [membership]
      groups.set(key, group)
    } else if (membership) {
      const union = new Map([...(existing.selections ?? []), membership]
        .map((member) => [canonicalize(member), member]))
      existing.selections = [...union.values()]
    }
  }
  const ordered = [...groups.values()].sort((a, b) => {
    const left = canonicalize(settingGroupIdentity(a))
    const right = canonicalize(settingGroupIdentity(b))
    return left < right ? -1 : left > right ? 1 : 0
  })
  if (ordered.length <= 1) return { settings: ordered[0]?.settings ?? {} }
  return {
    settings: {},
    settingGroups: ordered.map((group, index) => ({
      id: `group-${index + 1}`,
      ...group,
      ...(group.selections ? {
        selections: group.selections.sort((a, b) =>
          a.selectionId < b.selectionId ? -1 : a.selectionId > b.selectionId ? 1
            : a.digest < b.digest ? -1 : a.digest > b.digest ? 1 : 0),
      } : {}),
    })),
  }
}
