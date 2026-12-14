import { z } from 'zod'
import { canonicalize } from './canonical.ts'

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

const factShape = {
  id: requiredText(160),
  revision: z.int().positive(),
  subjectId: requiredText(160),
  fieldPath: requiredText(240),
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

export const catalogPackageSchema = z.strictObject({
  kind: z.literal('catalog'),
  id: packageId,
  revision: z.int().positive(),
  sources: z.array(sourceDocumentSchema),
  models: z.array(z.unknown()),
  compatibility: z.array(z.unknown()),
  createdAt: dateTime,
  createdBy: requiredText(240),
  reason: requiredText(1000),
  rollbackOf: z.int().positive().nullable(),
  digest: sha256Schema,
})
export type CatalogPackage = z.infer<typeof catalogPackageSchema>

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
