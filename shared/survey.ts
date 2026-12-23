import { z } from 'zod'
import { contentDigest } from './canonical.ts'
import { packagePinSchema, sha256Schema } from './catalog.ts'
import { canonicalPointSchema } from './placement.ts'
import {
  integrityFinding,
  sealSnapshot,
  verifySnapshot,
  type IntegrityFinding,
} from './engineering.ts'

const requiredText = (maximum: number) => z.string().trim().min(1).max(maximum)

// Mirrors Object.keys(symbols) in design.ts. This module cannot import design.ts
// at runtime (design.ts imports surveySchema from here); a Node contract test
// pins this vocabulary against symbols so drift fails loudly.
export const surveyKinds = ['S', 'H', 'F', 'HS', 'V', 'P', 'M'] as const
export type SurveyKind = (typeof surveyKinds)[number]

export const surveyConfidenceSchema = z.enum(['verified', 'inferred'])
export type SurveyConfidence = z.infer<typeof surveyConfidenceSchema>
export const surveyDeviceStatusSchema = z.enum(['existing', 'relocated', 'demolished'])
export type SurveyDeviceStatus = z.infer<typeof surveyDeviceStatusSchema>
export const surveyPathwayStatusSchema = z.enum(['existing', 'demolished'])
export type SurveyPathwayStatus = z.infer<typeof surveyPathwayStatusSchema>

export const surveyCatalogModelSchema = z.strictObject({
  package: packagePinSchema,
  modelId: requiredText(160),
  modelRevision: z.int().positive(),
})
export type SurveyCatalogModel = z.infer<typeof surveyCatalogModelSchema>

const evidenceFields = {
  capturedAt: z.iso.datetime(),
  capturedBy: requiredText(240),
  baseRevision: z.int().positive(),
  supersedes: z.uuid().nullable(),
}

export const surveyDeviceRecordSchema = z.strictObject({
  recordId: z.uuid(),
  floorId: z.uuid(),
  at: canonicalPointSchema,
  kind: z.enum(surveyKinds),
  model: requiredText(240).optional(),
  catalogModel: surveyCatalogModelSchema.optional(),
  address: requiredText(240).optional(),
  circuitId: requiredText(240).optional(),
  notes: requiredText(1000).optional(),
  confidence: surveyConfidenceSchema,
  status: surveyDeviceStatusSchema,
  ...evidenceFields,
})
export type SurveyDeviceRecord = z.infer<typeof surveyDeviceRecordSchema>

export const surveyPathwayRecordSchema = z.strictObject({
  recordId: z.uuid(),
  floorId: z.uuid(),
  points: z.array(canonicalPointSchema).min(2).max(500),
  label: requiredText(240),
  capacityNote: requiredText(1000).optional(),
  confidence: surveyConfidenceSchema,
  status: surveyPathwayStatusSchema,
  ...evidenceFields,
})
export type SurveyPathwayRecord = z.infer<typeof surveyPathwayRecordSchema>

const envelope = <T extends z.ZodType>(content: T) =>
  z.strictObject({ content, digest: sha256Schema })
export const surveyDeviceEnvelopeSchema = envelope(surveyDeviceRecordSchema)
export const surveyPathwayEnvelopeSchema = envelope(surveyPathwayRecordSchema)
export type SurveyDeviceEnvelope = z.infer<typeof surveyDeviceEnvelopeSchema>
export type SurveyPathwayEnvelope = z.infer<typeof surveyPathwayEnvelopeSchema>

export const surveySchema = z
  .strictObject({
    devices: z.array(surveyDeviceEnvelopeSchema).max(2000),
    pathways: z.array(surveyPathwayEnvelopeSchema).max(500),
  })
  .superRefine((survey, context) => {
    const ids = [...survey.devices, ...survey.pathways].map((item) => item.content.recordId)
    if (new Set(ids).size !== ids.length) {
      context.addIssue({ code: 'custom', message: 'Survey record IDs must be unique' })
    }
  })
export type Survey = z.infer<typeof surveySchema>

export const surveyIntentSchema = z.strictObject({
  baseRevision: z.int().positive(),
  surveyDigest: sha256Schema,
})
export type SurveyIntent = z.infer<typeof surveyIntentSchema>

export async function sealSurveyDevice(content: SurveyDeviceRecord): Promise<SurveyDeviceEnvelope> {
  return surveyDeviceEnvelopeSchema.parse(await sealSnapshot(surveyDeviceRecordSchema.parse(content)))
}

export async function sealSurveyPathway(content: SurveyPathwayRecord): Promise<SurveyPathwayEnvelope> {
  return surveyPathwayEnvelopeSchema.parse(await sealSnapshot(surveyPathwayRecordSchema.parse(content)))
}

export async function surveyDigest(survey: Survey): Promise<string> {
  return contentDigest(surveySchema.parse(survey))
}

type Chained = { content: { recordId: string; supersedes: string | null } }

function reduce<T extends Chained>(records: T[]): T[] {
  const byId = new Map(records.map((item) => [item.content.recordId, item]))
  const superseded = records
    .map((item) => item.content.supersedes)
    .filter((id): id is string => id !== null)
  if (new Set(superseded).size !== superseded.length) {
    throw new Error('A survey record is superseded by more than one record.')
  }
  for (const item of records) {
    const prior = item.content.supersedes
    if (prior === null) continue
    if (prior === item.content.recordId) throw new Error('A survey record cannot supersede itself.')
    if (!byId.has(prior)) throw new Error('A survey record supersedes an unknown record.')
  }
  for (const item of records) {
    const seen = new Set<string>([item.content.recordId])
    let cursor = item
    while (cursor.content.supersedes !== null) {
      cursor = byId.get(cursor.content.supersedes)!
      if (seen.has(cursor.content.recordId)) {
        throw new Error('Survey supersede chains cannot contain cycles.')
      }
      seen.add(cursor.content.recordId)
    }
  }
  return records.filter((item) => !superseded.includes(item.content.recordId))
}

export function currentSurvey(survey: Survey): {
  devices: SurveyDeviceEnvelope[]
  pathways: SurveyPathwayEnvelope[]
} {
  const parsed = surveySchema.parse(survey)
  return { devices: reduce(parsed.devices), pathways: reduce(parsed.pathways) }
}

export async function verifySurveyIntegrity(value: unknown): Promise<IntegrityFinding[]> {
  if (value === undefined) return []
  const parsed = surveySchema.safeParse(value)
  if (!parsed.success) {
    return [integrityFinding('survey-schema-invalid', 'Saved survey evidence does not match the strict schema.')]
  }
  const findings: IntegrityFinding[] = []
  for (const item of [...parsed.data.devices, ...parsed.data.pathways]) {
    const integrity = await verifySnapshot<SurveyDeviceRecord | SurveyPathwayRecord>(item)
    if (integrity.finding) findings.push(integrity.finding)
  }
  if (findings.length) return findings
  try {
    currentSurvey(parsed.data)
  } catch (cause) {
    findings.push(integrityFinding(
      'survey-chain-invalid',
      cause instanceof Error ? cause.message : 'Survey supersede chains are invalid.',
    ))
  }
  return findings
}
