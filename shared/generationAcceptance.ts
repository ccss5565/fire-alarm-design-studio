import { z } from 'zod'
import { packagePinSchema, sha256Schema } from './catalog.ts'
import { projectSchema } from './design.ts'
import type { GenerationIntent } from './generation.ts'
import type { Engineering } from './engineering.ts'
import { referenceTargetIndexSchema } from './referenceComparison.ts'
import { structuralDigest } from './planGeneration.ts'

const intentObject = z.strictObject({
  kind: z.literal('generation'),
  acceptanceId: z.uuid(),
  baseRevision: z.int().positive(),
  candidateTimestamp: z.iso.datetime(),
  candidate: projectSchema,
  floorId: z.uuid(),
  sourceSha256: sha256Schema,
  page: z.int().min(1).max(100),
  extractionDigest: sha256Schema,
  scaleDigest: sha256Schema,
  roomReviewDigest: sha256Schema,
  codePackagePins: z.array(packagePinSchema).max(100),
  catalogPackagePins: z.array(packagePinSchema).max(100),
  configurationDigest: sha256Schema,
  templateDigest: sha256Schema,
  symbolRegistryDigest: sha256Schema,
  generationSeedDigest: sha256Schema,
  candidateStructuralDigest: sha256Schema,
  expectedSceneDigest: sha256Schema,
  expectedOutputDigest: sha256Schema,
  expectedPdfSha256: sha256Schema,
  generationId: z.uuid(),
  decisionIds: z.array(z.uuid()).max(2000),
  comparison: z.strictObject({
    target: referenceTargetIndexSchema,
    intentionalTemplateFields: z.array(z.string().max(240)).max(1000),
  }).nullable(),
})

export const generationIntentSchema: z.ZodType<GenerationIntent> = intentObject.superRefine(async (intent, context) => {
  const records = (intent.candidate.engineering as Engineering | undefined)?.generations ?? []
  const matches = records.filter(record => record.generationId === intent.generationId)
  const fail = (message: string) => context.addIssue({ code: 'custom', message })
  if (matches.length !== 1) {
    fail('The candidate must contain exactly one matching generation record.')
    return
  }
  const record = matches[0]
  if (new Set(records.map(item => item.generationId)).size !== records.length) fail('Generation IDs must be unique.')
  if (record.acceptanceId !== intent.acceptanceId || record.baseRevision !== intent.baseRevision ||
      record.generatedAt !== intent.candidateTimestamp || record.request.floorId !== intent.floorId ||
      record.request.source.sha256 !== intent.sourceSha256 || record.request.source.page !== intent.page ||
      record.request.extraction.digest !== intent.extractionDigest || record.request.scale.digest !== intent.scaleDigest ||
      record.request.review.digest !== intent.roomReviewDigest || record.request.template.digest !== intent.templateDigest ||
      record.request.symbols.digest !== intent.symbolRegistryDigest || record.scene.digest !== intent.expectedSceneDigest ||
      record.output.outputDigest !== intent.expectedOutputDigest || record.output.sha256 !== intent.expectedPdfSha256 ||
      JSON.stringify(record.decisionIds) !== JSON.stringify(intent.decisionIds)) {
    fail('Generation record and acceptance identities or output seals do not match.')
  }
  if (intent.candidate.id.length === 0 || intent.candidate.schema !== 1) fail('Generation candidate identity is invalid.')
  if (new Set(intent.decisionIds).size !== intent.decisionIds.length) fail('Generation decision IDs must be unique and ordered.')
  if (await structuralDigest(intent.candidate) !== intent.candidateStructuralDigest) fail('The generation candidate structural digest does not match.')
  const unsigned: Record<string, unknown> = { ...record }
  delete unsigned.digest
  if (await structuralDigest(unsigned) !== record.digest) fail('The generation record digest does not match.')
}) as z.ZodType<GenerationIntent>

export const generationSaveCommandSchema: z.ZodType<{ generation: GenerationIntent }> = z.strictObject({
  generation: generationIntentSchema,
})
