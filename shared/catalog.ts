import { z } from 'zod'
import Decimal from 'decimal.js'
import { canonicalize, contentDigest } from './canonical.ts'

export const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/)
export const unsignedDecimalSchema = z.string().regex(/^(?:0|[1-9]\d*)(?:\.\d+)?$/)
export const signedDecimalSchema = z.string().regex(/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/)
export const verificationStateSchema = z.enum([
  'incomplete',
  'unverified',
  'source-checked',
  'conflicting',
  'engineering-reviewed',
])
export type VerificationState = z.infer<typeof verificationStateSchema>

const requiredText = (maximum: number) => z.string().trim().min(1).max(maximum)
const nullableText = (maximum: number) => requiredText(maximum).nullable()
const packageId = z.string().regex(/^[a-z0-9][a-z0-9.-]{1,99}$/)
const httpsUrl = z.string().max(2048).refine((value) => {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}, 'Expected an HTTPS URL').nullable()
const dateTime = z.iso.datetime()
const revisionReferenceSchema = z.strictObject({
  id: requiredText(160),
  revision: z.int().positive(),
})

export const sourceLocatorSchema = z.strictObject({
  pageLabel: nullableText(40),
  pdfPageIndex: z.int().positive().nullable(),
  section: nullableText(240),
  table: nullableText(240),
  figure: nullableText(240),
  row: nullableText(240),
  column: nullableText(240),
  note: nullableText(240),
}).refine(
  (value) => [value.pageLabel, value.pdfPageIndex, value.section, value.table, value.figure, value.note]
    .some((item) => item !== null),
  'A pinpoint is required',
)

const sourceReferenceSchema = z.strictObject({
  documentId: requiredText(160),
  revision: requiredText(100),
  digest: sha256Schema,
})

export const packagePinSchema = z.strictObject({
  packageId,
  revision: z.int().positive(),
  digest: sha256Schema,
})
export type PackagePin = z.infer<typeof packagePinSchema>

export const sourceDocumentSchema = z.strictObject({
  id: requiredText(160),
  packageId,
  publisher: requiredText(240),
  title: requiredText(300),
  documentNumber: requiredText(160),
  revision: requiredText(100),
  publishedAt: z.iso.date().nullable(),
  effectiveAt: z.iso.date().nullable(),
  ecn: nullableText(160),
  landingUrl: httpsUrl,
  downloadUrl: httpsUrl,
  region: nullableText(160),
  applicability: z.array(requiredText(300)),
  originalSha256: sha256Schema.nullable(),
  mediaType: nullableText(160),
  byteCount: z.int().positive().nullable(),
  attachmentId: nullableText(240),
  retrievedAt: dateTime,
  retrievalMethod: requiredText(160),
  lawfulCacheBasis: nullableText(500),
  currentnessCheckedAt: z.iso.date().nullable(),
  currentness: z.enum(['current', 'superseded', 'not-current', 'unknown']),
  verification: verificationStateSchema,
  reviewer: nullableText(240),
  reviewReference: nullableText(300),
}).superRefine((source, context) => {
  const originalFields = [source.originalSha256, source.mediaType, source.byteCount]
  const completeOriginal = originalFields.every((value) => value !== null)
  if (originalFields.some((value) => value !== null) && !completeOriginal) {
    context.addIssue({ code: 'custom', message: 'Original hash, media type and byte count must be recorded together' })
  }
  if (source.attachmentId !== null && !completeOriginal) {
    context.addIssue({ code: 'custom', message: 'An attachment requires complete original-byte metadata' })
  }
  if (['source-checked', 'engineering-reviewed'].includes(source.verification) &&
      (source.reviewer === null || source.reviewReference === null)) {
    context.addIssue({ code: 'custom', message: 'Source checking requires a reviewer and review reference' })
  }
})
export type SourceDocument = z.infer<typeof sourceDocumentSchema>

export const factFieldPathSchema = z.string().regex(/^[a-z][A-Za-z0-9]*(?:\.[a-z][A-Za-z0-9]*)*$/).max(240)

const factShape = {
  id: requiredText(160),
  revision: z.int().positive(),
  subjectId: requiredText(160),
  fieldPath: factFieldPathSchema,
  value: unsignedDecimalSchema.nullable(),
  unit: nullableText(60),
  conditions: z.record(z.string(), z.string()).nullable(),
  source: sourceReferenceSchema.nullable(),
  locator: sourceLocatorSchema.nullable(),
  excerpt: z.string().max(2000).nullable(),
  applicability: z.array(requiredText(300)),
  exceptions: z.array(requiredText(500)),
  unresolvedQuestions: z.array(requiredText(500)),
  extraction: z.enum(['manual-transcription', 'structured-extraction', 'user-entry']),
  verification: verificationStateSchema,
  verifier: nullableText(240),
  verifiedAt: dateTime.nullable(),
  reviewNote: z.string().max(4000).nullable(),
  supersedes: revisionReferenceSchema.nullable(),
  supersededBy: revisionReferenceSchema.nullable(),
}

function validateFact(fact: {
  value: string | null
  unit: string | null
  conditions: Record<string, string> | null
  source: unknown
  locator: unknown
  subjectId: string | null
  fieldPath: string | null
  verification: VerificationState
  verifier: string | null
  verifiedAt: string | null
}, context: z.RefinementCtx) {
  if (fact.value === null && fact.verification !== 'incomplete') {
    context.addIssue({ code: 'custom', message: 'A null value must remain Incomplete' })
  }
  const complete = fact.value !== null && fact.unit !== null && fact.conditions !== null &&
    fact.source !== null && fact.locator !== null && fact.subjectId !== null && fact.fieldPath !== null
  if (['unverified', 'source-checked', 'engineering-reviewed'].includes(fact.verification) && !complete) {
    context.addIssue({ code: 'custom', message: 'A complete value, unit, conditions, source and pinpoint are required' })
  }
  if (['source-checked', 'engineering-reviewed'].includes(fact.verification) &&
      (fact.verifier === null || fact.verifiedAt === null)) {
    context.addIssue({ code: 'custom', message: 'Source checking requires a verifier and verification timestamp' })
  }
}

export const factSchema = z.strictObject(factShape).superRefine(validateFact)
const missingAsNull = <T extends z.ZodType>(schema: T) => z.preprocess(
  (value) => value === undefined ? null : value,
  schema.nullable(),
)
export const factDraftSchema = z.strictObject({
  ...factShape,
  subjectId: missingAsNull(factShape.subjectId),
  fieldPath: missingAsNull(factShape.fieldPath),
  value: missingAsNull(factShape.value),
  unit: missingAsNull(factShape.unit),
  conditions: missingAsNull(factShape.conditions),
  source: missingAsNull(factShape.source),
  locator: missingAsNull(factShape.locator),
  verifier: missingAsNull(factShape.verifier),
  verifiedAt: missingAsNull(factShape.verifiedAt),
}).superRefine(validateFact)
export type Fact = z.infer<typeof factSchema>

export type CompatibilitySettings = {
  waveform: string
  candela: string
  tone: string
  mode: string
  sync: string
  voltage: string
}
export type EvidencePreviewSettings = {
  [K in keyof CompatibilitySettings]: string | null
}

export const compatibilitySettingsSchema = z.strictObject({
  waveform: requiredText(80),
  candela: requiredText(80),
  tone: requiredText(80),
  mode: requiredText(80),
  sync: requiredText(80),
  voltage: requiredText(80),
})
export const evidencePreviewSettingsSchema = z.strictObject({
  waveform: requiredText(80).nullable(),
  candela: requiredText(80).nullable(),
  tone: requiredText(80).nullable(),
  mode: requiredText(80).nullable(),
  sync: requiredText(80).nullable(),
  voltage: requiredText(80).nullable(),
})
export const switchPositionsSchema = z.record(
  z.string().regex(/^[A-Za-z0-9][A-Za-z0-9 _-]{0,39}$/),
  requiredText(80),
)
export const supplementalConditionsSchema = z.strictObject({
  volume: requiredText(80).optional(),
  selectorPosition: requiredText(80).optional(),
  mounting: requiredText(80).optional(),
  switchPositions: switchPositionsSchema.optional(),
})
export type SupplementalConditions = z.infer<typeof supplementalConditionsSchema>

export function flattenSupplementalConditions(
  supplementalConditions: SupplementalConditions,
): Record<string, string> {
  const conditions: Record<string, string> = {}
  for (const key of ['volume', 'selectorPosition', 'mounting'] as const) {
    const value = supplementalConditions[key]
    if (value !== undefined) conditions[key] = value
  }
  for (const [position, value] of Object.entries(supplementalConditions.switchPositions ?? {})) {
    conditions[`switch.${position}`] = value
  }
  return conditions
}

export const configurationFactReferenceSchema = z.strictObject({
  id: requiredText(160),
  revision: z.int().positive(),
})
export type ConfigurationFactReference = z.infer<typeof configurationFactReferenceSchema>
export const configurationPinSchema = z.strictObject({
  id: requiredText(160),
  revision: z.int().positive(),
  digest: sha256Schema,
})
export type ConfigurationPin = z.infer<typeof configurationPinSchema>
const configurationEvidenceSchema = z.strictObject({
  factId: requiredText(160),
  factRevision: z.int().positive(),
  source: sourceReferenceSchema,
  locator: sourceLocatorSchema,
  verification: verificationStateSchema,
})
export const catalogConfigurationSchema = z.strictObject({
  id: requiredText(160),
  revision: z.int().positive(),
  label: requiredText(300),
  completeness: z.enum(['complete', 'evidence-preview']),
  settings: z.union([compatibilitySettingsSchema, evidencePreviewSettingsSchema]),
  supplementalConditions: supplementalConditionsSchema,
  facts: z.array(configurationFactReferenceSchema).min(1),
  evidence: z.array(configurationEvidenceSchema).min(1),
  digest: sha256Schema,
}).superRefine((configuration, context) => {
  if (configuration.completeness === 'complete' && !compatibilitySettingsSchema.safeParse(configuration.settings).success) {
    context.addIssue({ code: 'custom', message: 'Complete configurations require all six non-null settings' })
  }
  const references = configuration.facts.map((reference) => `${reference.id}\0${reference.revision}`)
  const evidence = configuration.evidence.map((item) => `${item.factId}\0${item.factRevision}`)
  if (new Set(references).size !== references.length || new Set(evidence).size !== evidence.length ||
      references.length !== evidence.length || references.some((reference) => !evidence.includes(reference))) {
    context.addIssue({ code: 'custom', message: 'Configuration facts and evidence must be unique exact revision pairs' })
  }
})
export type CatalogConfiguration = z.infer<typeof catalogConfigurationSchema>

export function configurationConditions(
  configuration: CatalogConfiguration,
): Record<string, string> | null {
  const parsed = catalogConfigurationSchema.parse(configuration)
  if (parsed.completeness === 'evidence-preview') return null
  const conditions: Record<string, string> = { ...compatibilitySettingsSchema.parse(parsed.settings) }
  return Object.assign(conditions, flattenSupplementalConditions(parsed.supplementalConditions))
}

type ConfigurationModel = {
  facts: Array<Pick<Fact, 'id' | 'revision' | 'conditions'>>
  configurations?: CatalogConfiguration[]
}

function validateModelConfigurationRecords(model: ConfigurationModel, context: z.RefinementCtx) {
  const configurations = model.configurations ?? []
  const identities = configurations.map((configuration) => `${configuration.id}\0${configuration.revision}`)
  if (new Set(identities).size !== identities.length) {
    context.addIssue({ code: 'custom', message: 'Configuration ID/revision pairs must be unique within a model' })
  }
  const requiredConditions = new Set<string>()
  for (const conditions of model.facts.map((fact) => fact.conditions ?? {})) {
    for (const key of Object.keys(conditions)) {
      if (['volume', 'selectorPosition', 'mounting'].includes(key) || key.startsWith('switch.')) {
        requiredConditions.add(key)
      }
    }
  }
  for (const configuration of configurations) {
    const referenced = configuration.facts.map((reference) => model.facts.find((fact) =>
      fact.id === reference.id && fact.revision === reference.revision))
    if (referenced.some((fact) => !fact)) {
      context.addIssue({ code: 'custom', message: 'Configuration fact references must resolve to exact model fact revisions' })
      continue
    }
    if (configuration.completeness !== 'complete') continue
    if (!catalogConfigurationSchema.safeParse(configuration).success) continue
    const selected = configurationConditions(configuration) ?? {}
    const missing = [...requiredConditions].filter((key) => {
      if (key.startsWith('switch.')) return selected[key] === undefined
      return selected[key] === undefined
    })
    if (missing.length) {
      context.addIssue({ code: 'custom', message: `Complete configuration lacks model-required conditions: ${missing.join(', ')}` })
    }
    for (const fact of referenced) {
      if (!fact?.conditions || Object.entries(selected).some(([key, value]) => fact.conditions?.[key] !== value)) {
        context.addIssue({ code: 'custom', message: 'Complete configuration conditions must match every referenced fact exactly' })
      }
    }
  }
}

export const equipmentModelSchema = z.strictObject({
  id: requiredText(160),
  revision: z.int().positive(),
  manufacturer: requiredText(240),
  family: requiredText(240),
  model: requiredText(240),
  deviceClass: z.enum(['panel', 'notification-appliance', 'initiating-device', 'module', 'power-supply', 'accessory']),
  lifecycle: requiredText(80),
  region: requiredText(160),
  hardwareRevisions: z.array(requiredText(160)),
  firmwareRevisions: z.array(requiredText(160)),
  manualRevisions: z.array(requiredText(240)),
  listingFactIds: z.array(requiredText(160)),
  factIds: z.array(requiredText(160)),
  facts: z.array(factSchema),
  configurations: z.array(catalogConfigurationSchema).optional(),
  capabilityEvidence: requiredText(4000).optional(),
  customOrigin: revisionReferenceSchema.nullable(),
  verification: verificationStateSchema,
}).superRefine((model, context) => {
  const unique = (values: string[]) => new Set(values).size === values.length
  if (!unique(model.factIds) || !unique(model.listingFactIds) || !unique(model.facts.map((fact) => fact.id))) {
    context.addIssue({ code: 'custom', message: 'Model fact identities must be unique' })
  }
  if (model.factIds.length !== model.facts.length ||
      model.factIds.some((id) => !model.facts.some((fact) => fact.id === id)) ||
      model.listingFactIds.some((id) => !model.factIds.includes(id))) {
    context.addIssue({ code: 'custom', message: 'Model fact references must resolve exactly' })
  }
  if (model.facts.some((fact) => fact.subjectId !== model.id)) {
    context.addIssue({ code: 'custom', message: 'A model cannot inherit facts from another subject' })
  }
  validateModelConfigurationRecords(model, context)
})
export type EquipmentModel = z.infer<typeof equipmentModelSchema>

export const equipmentModelDraftSchema = z.strictObject({
  id: requiredText(160),
  revision: z.int().positive(),
  manufacturer: requiredText(240),
  family: requiredText(240),
  model: requiredText(240),
  deviceClass: z.enum(['panel', 'notification-appliance', 'initiating-device', 'module', 'power-supply', 'accessory']),
  lifecycle: requiredText(80),
  region: requiredText(160),
  hardwareRevisions: z.array(requiredText(160)),
  firmwareRevisions: z.array(requiredText(160)),
  manualRevisions: z.array(requiredText(240)),
  listingFactIds: z.array(requiredText(160)),
  factIds: z.array(requiredText(160)),
  facts: z.array(factDraftSchema),
  configurations: z.array(catalogConfigurationSchema).optional(),
  capabilityEvidence: requiredText(4000).optional(),
  customOrigin: revisionReferenceSchema.nullable(),
  verification: verificationStateSchema,
}).superRefine((model, context) => {
  const unique = (values: string[]) => new Set(values).size === values.length
  if (!unique(model.factIds) || !unique(model.listingFactIds) || !unique(model.facts.map((fact) => fact.id))) {
    context.addIssue({ code: 'custom', message: 'Model fact identities must be unique' })
  }
  if (model.factIds.length !== model.facts.length ||
      model.factIds.some((id) => !model.facts.some((fact) => fact.id === id)) ||
      model.listingFactIds.some((id) => !model.factIds.includes(id))) {
    context.addIssue({ code: 'custom', message: 'Model fact references must resolve exactly' })
  }
  if (model.facts.some((fact) => fact.subjectId !== null && fact.subjectId !== model.id)) {
    context.addIssue({ code: 'custom', message: 'A model cannot inherit facts from another subject' })
  }
  validateModelConfigurationRecords(model as ConfigurationModel, context)
})
export type EquipmentModelDraft = z.infer<typeof equipmentModelDraftSchema>

export async function verifyModelConfigurations(model: EquipmentModel): Promise<void> {
  if (model.configurations === undefined) return
  const parsed = equipmentModelSchema.parse(model)
  for (const configuration of parsed.configurations ?? []) {
    if (configuration.digest !== await contentDigest(configuration)) {
      throw Error('Configuration digest does not match its sealed content')
    }
    for (const evidence of configuration.evidence) {
      const fact = parsed.facts.find((candidate) => candidate.id === evidence.factId &&
        candidate.revision === evidence.factRevision)
      if (!fact) throw Error('Configuration evidence does not resolve to an exact model fact revision')
      const expected = {
        factId: fact.id,
        factRevision: fact.revision,
        source: fact.source,
        locator: fact.locator,
        verification: fact.verification,
      }
      if (!fact.source || !fact.locator || canonicalize(evidence) !== canonicalize(expected)) {
        throw Error('Configuration evidence/fact/source/locator/verification mismatch')
      }
      if (configuration.completeness === 'complete' &&
          !['source-checked', 'engineering-reviewed'].includes(fact.verification)) {
        throw Error('Complete configurations require source-checked exact evidence')
      }
    }
  }
}
const compatibilityParticipantSchema = z.strictObject({
  role: requiredText(80),
  manufacturer: requiredText(240),
  model: requiredText(240),
  modelRevision: z.int().positive(),
})
const compatibilityParticipantsSchema = z.array(compatibilityParticipantSchema).min(2).refine(
  (participants) => new Set(participants.map((participant) => participant.role)).size === participants.length,
  'Participant roles must be unique',
)
const compatibilityCurrentSchema = z.strictObject({
  value: unsignedDecimalSchema,
  unit: requiredText(60),
})

export const compatibilityAssertionSchema = z.strictObject({
  id: requiredText(160),
  revision: z.int().positive(),
  circuitType: requiredText(80),
  settings: compatibilitySettingsSchema,
  prohibition: z.boolean(),
  participants: compatibilityParticipantsSchema,
  requiredModules: z.array(requiredText(160)),
  endOfLineConditions: z.array(requiredText(240)),
  countLimit: z.int().nonnegative().nullable(),
  currentLimit: compatibilityCurrentSchema.nullable(),
  factIds: z.array(requiredText(160)).min(1),
  verification: verificationStateSchema,
  conflicts: z.array(requiredText(300)),
})
export type CompatibilityAssertion = z.infer<typeof compatibilityAssertionSchema>

export const catalogContentSchema = z.strictObject({
  sources: z.array(sourceDocumentSchema),
  models: z.array(equipmentModelSchema),
  compatibility: z.array(compatibilityAssertionSchema),
})
export type CatalogContent = z.infer<typeof catalogContentSchema>
export const catalogDraftContentSchema = z.strictObject({
  sources: z.array(sourceDocumentSchema),
  models: z.array(equipmentModelDraftSchema),
  compatibility: z.array(compatibilityAssertionSchema),
})
export type CatalogDraftContent = z.infer<typeof catalogDraftContentSchema>

export const catalogPackageSchema = z.strictObject({
  kind: z.literal('catalog'),
  id: packageId,
  revision: z.int().positive(),
  sources: z.array(sourceDocumentSchema),
  models: z.array(equipmentModelSchema),
  compatibility: z.array(compatibilityAssertionSchema),
  createdAt: dateTime,
  createdBy: requiredText(240),
  reason: requiredText(1000),
  rollbackOf: z.int().positive().nullable(),
  digest: sha256Schema,
})
export type CatalogPackage = z.infer<typeof catalogPackageSchema>

export const reviewAttestationSchema = z.strictObject({
  id: requiredText(160),
  kind: z.enum(['catalog', 'rules']),
  packageId,
  revision: z.int().positive(),
  digest: sha256Schema,
  reviewer: requiredText(240),
  gate: z.enum(['G3', 'G4']),
  subjectDigest: sha256Schema,
  decision: requiredText(160),
  scope: requiredText(500),
  at: dateTime,
  note: requiredText(1000),
})
export type ReviewAttestation = z.infer<typeof reviewAttestationSchema>

const exactRevisionAttestationSchema = z.strictObject({
  subjectId: requiredText(160),
  revision: z.int().positive(),
  scope: z.enum(['model', 'compatibility']),
  reviewer: requiredText(240),
  at: dateTime,
})
export type ExactRevisionAttestation = z.infer<typeof exactRevisionAttestationSchema>

function matchingAttestation(
  attestation: ExactRevisionAttestation | undefined,
  subjectId: string,
  revision: number,
  scope: 'model' | 'compatibility',
) {
  const parsed = exactRevisionAttestationSchema.safeParse(attestation)
  return parsed.success && parsed.data.subjectId === subjectId &&
    parsed.data.revision === revision && parsed.data.scope === scope
}

export function assertionGate(
  assertion: CompatibilityAssertion,
  attestation?: ExactRevisionAttestation,
): 0 | 3 | 4 {
  const parsed = compatibilityAssertionSchema.safeParse(assertion)
  if (!parsed.success || !['source-checked', 'engineering-reviewed'].includes(parsed.data.verification)) return 0
  return matchingAttestation(attestation, assertion.id, assertion.revision, 'compatibility') ? 4 : 3
}

export function modelGate(
  model: EquipmentModel,
  requiredFactIds: string[],
  attestation?: ExactRevisionAttestation,
): 0 | 1 | 2 | 4 {
  const parsed = equipmentModelSchema.safeParse(model)
  if (!parsed.success || !parsed.data.manualRevisions.length ||
      !['source-checked', 'engineering-reviewed'].includes(parsed.data.verification)) return 0
  if (!requiredFactIds.length || new Set(requiredFactIds).size !== requiredFactIds.length ||
      requiredFactIds.some((id) => !parsed.data.factIds.includes(id))) return 0
  const required = requiredFactIds.map((id) => parsed.data.facts.find((fact) => fact.id === id))
  if (required.some((fact) => !fact || !['source-checked', 'engineering-reviewed'].includes(fact.verification) ||
      fact.locator === null)) return 1
  return matchingAttestation(attestation, model.id, model.revision, 'model') ? 4 : 2
}

export const compatibilityQuerySchema = z.strictObject({
  circuitType: requiredText(80),
  settings: compatibilitySettingsSchema,
  participants: compatibilityParticipantsSchema,
  modules: z.array(requiredText(160)),
  endOfLineConditions: z.array(requiredText(240)),
  count: z.int().nonnegative().nullable(),
  current: compatibilityCurrentSchema.nullable(),
})
export type CompatibilityQuery = z.infer<typeof compatibilityQuerySchema>
export type CompatibilityResult = {
  state: 'compatible' | 'prohibited' | 'conflicting' | 'unknown'
  assertionIds: string[]
}

function sameParticipants(
  left: CompatibilityAssertion['participants'],
  right: CompatibilityQuery['participants'],
) {
  return left.length === right.length && left.every((a) => right.some((b) =>
    a.role === b.role && a.manufacturer === b.manufacturer && a.model === b.model &&
    a.modelRevision === b.modelRevision))
}

function checkLimits(assertion: CompatibilityAssertion, query: CompatibilityQuery) {
  if (assertion.countLimit !== null) {
    if (query.count === null) return 'unknown' as const
    if (query.count > assertion.countLimit) return 'exceeded' as const
  }
  if (assertion.currentLimit !== null) {
    if (query.current === null || query.current.unit !== assertion.currentLimit.unit) return 'unknown' as const
    if (new Decimal(query.current.value).greaterThan(assertion.currentLimit.value)) return 'exceeded' as const
  }
  return 'within' as const
}

export function evaluateCompatibility(
  assertions: CompatibilityAssertion[],
  query: CompatibilityQuery,
): CompatibilityResult {
  const parsedQuery = compatibilityQuerySchema.safeParse(query)
  if (!parsedQuery.success) return { state: 'unknown', assertionIds: [] }
  const parsedAssertions = assertions.map((assertion) => compatibilityAssertionSchema.safeParse(assertion))
  const valid = parsedAssertions.filter((result) => result.success).map((result) => result.data)
  const exact = valid.filter((assertion) =>
    sameParticipants(assertion.participants, parsedQuery.data.participants) &&
    assertion.circuitType === parsedQuery.data.circuitType &&
    canonicalize(assertion.settings) === canonicalize(parsedQuery.data.settings) &&
    canonicalize(assertion.requiredModules.slice().sort()) === canonicalize(parsedQuery.data.modules.slice().sort()) &&
    canonicalize(assertion.endOfLineConditions.slice().sort()) === canonicalize(parsedQuery.data.endOfLineConditions.slice().sort()))
  const ids = (rows: CompatibilityAssertion[]) => rows.map((row) => row.id).sort()
  const assertionIds = ids(exact)
  const checked = exact.filter((assertion) => assertionGate(assertion) >= 3)
  if (exact.some((assertion) => assertion.verification === 'conflicting' || assertion.conflicts.length) ||
      (checked.some((assertion) => assertion.prohibition) && checked.some((assertion) => !assertion.prohibition))) {
    return { state: 'conflicting', assertionIds }
  }
  if (!checked.length) return { state: 'unknown', assertionIds }
  if (checked.some((assertion) => assertion.prohibition)) return { state: 'prohibited', assertionIds }
  const limitScopes = new Set(checked.map((assertion) => canonicalize({
    countLimit: assertion.countLimit,
    currentLimit: assertion.currentLimit,
  })))
  if (limitScopes.size > 1) return { state: 'conflicting', assertionIds }
  const limits = checked.map((assertion) => checkLimits(assertion, parsedQuery.data))
  if (limits.includes('exceeded')) return { state: 'prohibited', assertionIds }
  if (limits.includes('unknown')) return { state: 'unknown', assertionIds }
  return { state: 'compatible', assertionIds: ids(checked) }
}

const engineeringKeys = [
  'subjectId',
  'fieldPath',
  'value',
  'unit',
  'conditions',
  'source',
  'locator',
  'applicability',
  'exceptions',
  'unresolvedQuestions',
  'extraction',
] as const

type FactPatch = Partial<Pick<Fact, typeof engineeringKeys[number] | 'reviewNote'>>

export function reviseFact(fact: Fact, patch: FactPatch): Fact {
  if (typeof patch !== 'object' || patch === null || Array.isArray(patch) ||
      Object.keys(patch).some((key) => ![...engineeringKeys, 'reviewNote'].includes(key))) {
    throw Error('Fact patch contains keys outside the strict allowlist')
  }
  const next = {
    ...fact,
    ...patch,
    revision: fact.revision + 1,
    supersedes: { id: fact.id, revision: fact.revision },
    supersededBy: null,
  } as Fact
  const changed = engineeringKeys.some((key) => canonicalize(next[key]) !== canonicalize(fact[key]))
  if (!changed) {
    return factSchema.parse({
      ...next,
      verification: fact.verification === 'engineering-reviewed' ? 'source-checked' : fact.verification,
    })
  }
  const incomplete = next.value === null || !next.locator || !next.unit || !next.source || !next.conditions ||
    !next.subjectId || !next.fieldPath
  return factSchema.parse({
    ...next,
    verification: incomplete ? 'incomplete' : 'unverified',
    verifier: null,
    verifiedAt: null,
  })
}

export function summarizeVerification(
  states: VerificationState[],
  exactRevisionReviewed = false,
): VerificationState {
  if (states.includes('conflicting')) return 'conflicting'
  if (!states.length || states.includes('incomplete')) return 'incomplete'
  if (states.includes('unverified')) return 'unverified'
  if (exactRevisionReviewed && states.every((state) =>
    state === 'source-checked' || state === 'engineering-reviewed')) return 'engineering-reviewed'
  return 'source-checked'
}
