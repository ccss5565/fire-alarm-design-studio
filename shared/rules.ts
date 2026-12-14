import { z } from 'zod'
import {
  sha256Schema,
  signedDecimalSchema,
  sourceLocatorSchema,
  verificationStateSchema,
} from './catalog.ts'

const requiredText = (maximum: number) => z.string().trim().min(1).max(maximum)
const nullableText = (maximum: number) => requiredText(maximum).nullable()
const packageId = z.string().regex(/^[a-z0-9][a-z0-9.-]{1,99}$/)

export type Applicability =
  | { op: 'always' }
  | { op: 'never' }
  | { op: 'eq'; path: string; value: string | number | boolean | null }
  | { op: 'and' | 'or'; args: Applicability[] }
  | { op: 'not'; arg: Applicability }

export const applicabilitySchema: z.ZodType<Applicability> = z.lazy(() => z.union([
  z.strictObject({ op: z.literal('always') }),
  z.strictObject({ op: z.literal('never') }),
  z.strictObject({
    op: z.literal('eq'),
    path: requiredText(240),
    value: z.union([z.string(), z.int(), z.boolean(), z.null()]),
  }),
  z.strictObject({
    op: z.union([z.literal('and'), z.literal('or')]),
    args: z.array(applicabilitySchema),
  }),
  z.strictObject({ op: z.literal('not'), arg: applicabilitySchema }),
]))

export const codeProfileSchema = z.strictObject({
  jurisdiction: nullableText(160),
  projectDate: z.iso.date().nullable(),
  adoptedEdition: nullableText(160),
  amendments: z.array(requiredText(500)),
  effectiveDates: z.array(z.iso.date()),
  evidence: z.array(requiredText(500)),
  verification: verificationStateSchema,
})
export type CodeProfile = z.infer<typeof codeProfileSchema>

export const ruleInputDefinitionSchema = z.strictObject({
  type: z.enum(['decimal', 'integer', 'boolean', 'text']),
  unit: nullableText(60),
  sourceRequired: z.boolean(),
})

export const ruleDefinitionSchema = z.strictObject({
  id: requiredText(160),
  packageId,
  revision: z.int().positive(),
  digest: sha256Schema,
  title: requiredText(300),
  kind: z.enum(['manufacturer-constraint', 'adopted-code', 'studio-policy']),
  operation: z.enum(['battery-capacity', 'continuous-capacity', 'discrete-capacity', 'radial-nac-drop']),
  operationVersion: z.literal(1),
  inputs: z.record(z.string(), ruleInputDefinitionSchema),
  applicability: applicabilitySchema,
  exceptions: z.array(z.strictObject({ description: requiredText(500), resolved: z.boolean() })),
  unresolvedConditions: z.array(requiredText(500)),
  threshold: z.strictObject({
    output: requiredText(160),
    comparison: z.enum(['lt', 'lte', 'eq', 'gte', 'gt']),
    value: signedDecimalSchema,
  }),
  explanation: requiredText(4000),
  sourceLocators: z.array(sourceLocatorSchema),
  professionalReview: z.enum(['none', 'required']),
  verification: verificationStateSchema,
  jurisdiction: nullableText(160),
  adoptedEdition: nullableText(160),
  amendments: z.array(requiredText(500)),
  effectiveApplicability: nullableText(500),
  sourceFactIds: z.array(requiredText(160)),
})
export type RuleDefinition = z.infer<typeof ruleDefinitionSchema>

export const rulePackageSchema = z.strictObject({
  kind: z.literal('rules'),
  id: packageId,
  revision: z.int().positive(),
  definitions: z.array(ruleDefinitionSchema),
  codeProfile: codeProfileSchema.nullable(),
  createdAt: z.iso.datetime(),
  createdBy: requiredText(240),
  reason: requiredText(1000),
  rollbackOf: z.int().positive().nullable(),
  digest: sha256Schema,
})
export type RulePackage = z.infer<typeof rulePackageSchema>
export const ruleDraftContentSchema = rulePackageSchema.pick({ definitions: true, codeProfile: true })
export type RuleDraftContent = z.infer<typeof ruleDraftContentSchema>

export const ruleOutcomeSchema = z.enum([
  'Pass',
  'Fail',
  'Not Applicable',
  'Insufficient Information',
  'Requires Professional Review',
])
export type RuleOutcome = z.infer<typeof ruleOutcomeSchema>

export const ruleInputSchema = z.strictObject({
  value: z.union([signedDecimalSchema, z.int(), z.boolean(), z.null()]),
  unit: nullableText(60),
  verification: verificationStateSchema,
  factId: requiredText(160).optional(),
})
export type RuleInput = z.infer<typeof ruleInputSchema>

export const ruleFindingSchema = z.strictObject({
  ruleId: requiredText(160),
  code: requiredText(160).optional(),
  outcome: ruleOutcomeSchema,
  outputs: z.record(z.string(), signedDecimalSchema),
  missing: z.array(requiredText(300)),
  conflicts: z.array(requiredText(300)),
  applicabilityBasis: z.union([z.boolean(), z.literal('unknown')]),
  explanation: requiredText(4000),
  sourceReferences: z.array(requiredText(300)),
  reviewReferences: z.array(requiredText(300)),
})
export type RuleFinding = z.infer<typeof ruleFindingSchema>
