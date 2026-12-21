import { z } from 'zod'
import Decimal from 'decimal.js'
import {
  factSchema,
  sha256Schema,
  signedDecimalSchema,
  sourceDocumentSchema,
  sourceLocatorSchema,
  unsignedDecimalSchema,
  verificationStateSchema,
  type Fact,
} from './catalog.ts'
import {
  batteryCapacity,
  continuousCapacity,
  discreteCapacity,
  radialNacDrop,
} from './electricalOperations.ts'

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

export const placementConstraintSchema = z.strictObject({
  value: unsignedDecimalSchema,
  unit: z.literal('ft'),
  fact: factSchema,
})

export const placementOperationSchema = z.enum([
  'rectangular-smoke-grid',
  'rectangular-heat-grid',
  'wall-strobe-coverage',
  'ceiling-strobe-coverage',
  'exit-adjacent-pull-station',
  'documented-device-anchor',
])
export type PlacementOperation = z.infer<typeof placementOperationSchema>

export const GRID_PLACEMENT_OPERATIONS: PlacementOperation[] = ['rectangular-smoke-grid', 'rectangular-heat-grid']
const GRID_CONSTRAINT_KEYS = ['spacingU', 'spacingV', 'wallU', 'wallV'] as const

export const placementDefinitionSchema = z.strictObject({
  id: requiredText(160),
  packageId,
  revision: z.int().positive(),
  digest: sha256Schema,
  title: requiredText(300),
  kind: z.enum(['manufacturer-constraint', 'adopted-code', 'studio-policy']),
  operation: placementOperationSchema,
  operationVersion: z.literal(1),
  constraints: z.strictObject({
    spacingU: placementConstraintSchema.optional(),
    spacingV: placementConstraintSchema.optional(),
    wallU: placementConstraintSchema.optional(),
    wallV: placementConstraintSchema.optional(),
    adjacencyRadius: placementConstraintSchema.optional(),
  }),
  sources: z.array(sourceDocumentSchema),
  applicability: applicabilitySchema,
  exceptions: z.array(z.strictObject({ description: requiredText(500), resolved: z.boolean() })),
  unresolvedConditions: z.array(requiredText(500)),
  explanation: requiredText(4000),
  professionalReview: z.enum(['none', 'required']),
  verification: verificationStateSchema,
  jurisdiction: nullableText(160),
  adoptedEdition: nullableText(160),
  amendments: z.array(requiredText(500)),
  effectiveApplicability: nullableText(500),
}).superRefine((definition, context) => {
  for (const [name, constraint] of Object.entries(definition.constraints)) {
    if (!constraint) continue
    if (constraint.fact.value !== constraint.value || constraint.fact.unit !== 'ft') {
      context.addIssue({ code: 'custom', message: `Constraint ${name} must exactly match its sourced fact` })
    }
  }
  const constraints = definition.constraints
  if (GRID_PLACEMENT_OPERATIONS.includes(definition.operation)) {
    if (GRID_CONSTRAINT_KEYS.some((key) => !constraints[key]) || constraints.adjacencyRadius) {
      context.addIssue({
        code: 'custom',
        message: `Operation ${definition.operation} requires exactly the four spacing constraints`,
      })
    }
  } else if (definition.operation === 'exit-adjacent-pull-station') {
    if (!constraints.adjacencyRadius || GRID_CONSTRAINT_KEYS.some((key) => constraints[key])) {
      context.addIssue({ code: 'custom', message: 'Pull-station placement requires exactly adjacencyRadius' })
    }
  } else if (GRID_CONSTRAINT_KEYS.some((key) => constraints[key]) || constraints.adjacencyRadius) {
    context.addIssue({ code: 'custom', message: 'Strobe coverage placement takes no rule constraints' })
  }
})
export type PlacementDefinition = z.infer<typeof placementDefinitionSchema>

export const roomRequirementDefinitionSchema = z.strictObject({
  id: requiredText(160),
  packageId,
  revision: z.int().positive(),
  digest: sha256Schema,
  title: requiredText(300),
  kind: z.enum(['manufacturer-constraint', 'adopted-code', 'studio-policy']),
  operation: z.literal('room-device-requirement'),
  operationVersion: z.literal(1),
  applicability: applicabilitySchema,
  inputs: z.record(z.string(), ruleInputDefinitionSchema),
  requirement: z.strictObject({
    scope: z.enum(['room', 'system']),
    family: z.enum(['S', 'H', 'F', 'HS', 'V', 'M', 'P']),
    semantic: requiredText(240),
    mounting: z.enum(['wall', 'ceiling', 'floor', 'not-applicable']),
    quantity: z.enum(['coverage-derived', 'one-per-room', 'one-per-marked-exit', 'one-per-system']),
    configurationConstraints: z.record(z.string(), requiredText(500)),
  }),
  exceptions: z.array(z.strictObject({ description: requiredText(500), resolved: z.boolean() })),
  unresolvedConditions: z.array(requiredText(500)),
  explanation: requiredText(4000),
  sources: z.array(sourceDocumentSchema),
  sourceLocators: z.array(sourceLocatorSchema),
  professionalReview: z.enum(['none', 'required']),
  verification: verificationStateSchema,
  jurisdiction: nullableText(160),
  adoptedEdition: nullableText(160),
  amendments: z.array(requiredText(500)),
  effectiveApplicability: nullableText(500),
})
export type RoomRequirementDefinition = z.infer<typeof roomRequirementDefinitionSchema>

export const rulePackageSchema = z.strictObject({
  kind: z.literal('rules'),
  id: packageId,
  revision: z.int().positive(),
  definitions: z.array(ruleDefinitionSchema),
  placementDefinitions: z.array(placementDefinitionSchema).optional(),
  requirementDefinitions: z.array(roomRequirementDefinitionSchema).optional(),
  codeProfile: codeProfileSchema.nullable(),
  createdAt: z.iso.datetime(),
  createdBy: requiredText(240),
  reason: requiredText(1000),
  rollbackOf: z.int().positive().nullable(),
  digest: sha256Schema,
})
export type RulePackage = z.infer<typeof rulePackageSchema>
export const ruleDraftContentSchema = rulePackageSchema.pick({
  definitions: true,
  placementDefinitions: true,
  requirementDefinitions: true,
  codeProfile: true,
})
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

type ApplicabilityBasis = boolean | 'unknown'
type OperationValues = Record<string, string | number | null>

function contextValue(context: Record<string, unknown>, path: string) {
  let current: unknown = context
  for (const part of path.split('.')) {
    if (typeof current !== 'object' || current === null || !Object.hasOwn(current, part)) {
      return { present: false, value: undefined }
    }
    current = (current as Record<string, unknown>)[part]
  }
  return { present: true, value: current }
}

export function evaluateApplicability(
  expression: Applicability,
  context: Record<string, unknown>,
): ApplicabilityBasis {
  switch (expression.op) {
    case 'always': return true
    case 'never': return false
    case 'eq': {
      const actual = contextValue(context, expression.path)
      return actual.present ? actual.value === expression.value : 'unknown'
    }
    case 'not': {
      const value = evaluateApplicability(expression.arg, context)
      return value === 'unknown' ? 'unknown' : !value
    }
    case 'and': {
      const values = expression.args.map((arg) => evaluateApplicability(arg, context))
      return values.includes(false) ? false : values.includes('unknown') ? 'unknown' : true
    }
    case 'or': {
      const values = expression.args.map((arg) => evaluateApplicability(arg, context))
      return values.includes(true) ? true : values.includes('unknown') ? 'unknown' : false
    }
  }
}

const operationDependencies: Record<RuleDefinition['operation'], Record<string, string[]>> = {
  'battery-capacity': {
    standbyAh: ['standbyA', 'standbyHours'],
    alarmAh: ['alarmA', 'alarmMinutes'],
    rawAh: ['standbyA', 'standbyHours', 'alarmA', 'alarmMinutes'],
    adjustedAh: ['standbyA', 'standbyHours', 'alarmA', 'alarmMinutes', 'factor'],
    studioReserveAh: ['standbyA', 'standbyHours', 'alarmA', 'alarmMinutes', 'factor'],
    requiredAh: ['standbyA', 'standbyHours', 'alarmA', 'alarmMinutes', 'factor'],
  },
  'continuous-capacity': {
    used: ['used'], limit: ['limit'], reserve: ['limit'], usable: ['limit'], remaining: ['used', 'limit'],
  },
  'discrete-capacity': {
    used: ['used'], limit: ['limit'], reserve: ['limit'], usable: ['limit'], remaining: ['used', 'limit'],
  },
  'radial-nac-drop': {
    oneWayFt: ['planFt', 'extraFt', 'radialConfirmed', 'assignmentsResolved'],
    loopOhms: ['planFt', 'extraFt', 'ohmsPer1000Ft', 'radialConfirmed', 'assignmentsResolved'],
    dropV: ['planFt', 'extraFt', 'ohmsPer1000Ft', 'loadmA', 'radialConfirmed', 'assignmentsResolved'],
    endV: ['planFt', 'extraFt', 'ohmsPer1000Ft', 'loadmA', 'sourceV', 'radialConfirmed', 'assignmentsResolved'],
    marginV: ['planFt', 'extraFt', 'ohmsPer1000Ft', 'loadmA', 'sourceV', 'minimumV', 'radialConfirmed', 'assignmentsResolved'],
  },
}

function invokeOperation(rule: RuleDefinition, inputs: Record<string, RuleInput>) {
  const raw = Object.fromEntries(Object.keys(rule.inputs).map((path) => [path, inputs[path]?.value ?? null]))
  switch (rule.operation) {
    case 'battery-capacity':
      return batteryCapacity(raw as unknown as Parameters<typeof batteryCapacity>[0])
    case 'continuous-capacity':
      return continuousCapacity({
        ...raw,
        unit: rule.inputs.used?.unit ?? null,
      } as unknown as Parameters<typeof continuousCapacity>[0])
    case 'discrete-capacity':
      return discreteCapacity(raw as unknown as Parameters<typeof discreteCapacity>[0])
    case 'radial-nac-drop':
      return radialNacDrop(raw as unknown as Parameters<typeof radialNacDrop>[0])
  }
}

function numericOutputs(values: OperationValues) {
  return Object.fromEntries(Object.entries(values).flatMap(([key, value]) => {
    if (value === null || typeof value === 'boolean') return []
    if (typeof value !== 'number' && (typeof value !== 'string' || !signedDecimalSchema.safeParse(value).success)) return []
    return [[key, String(value)]]
  }))
}

function compare(actual: string, comparison: RuleDefinition['threshold']['comparison'], expected: string) {
  const left = new Decimal(actual)
  const right = new Decimal(expected)
  switch (comparison) {
    case 'lt': return left.lt(right)
    case 'lte': return left.lte(right)
    case 'eq': return left.eq(right)
    case 'gte': return left.gte(right)
    case 'gt': return left.gt(right)
  }
}

function sourceReferences(rule: RuleDefinition, inputs: Record<string, RuleInput>) {
  const locators = rule.sourceLocators.map((locator) =>
    Object.entries(locator)
      .filter((entry): entry is [string, string | number] => entry[1] !== null)
      .map(([key, value]) => `${key}=${value}`)
      .join(';'))
  return [...new Set([
    ...rule.sourceFactIds,
    ...Object.values(inputs).flatMap((input) => input.factId ? [input.factId] : []),
    ...locators,
  ])]
}

function findingBase(rule: RuleDefinition, inputs: Record<string, RuleInput>, applicabilityBasis: ApplicabilityBasis) {
  return {
    ruleId: rule.id,
    outputs: {},
    missing: [],
    conflicts: [],
    applicabilityBasis,
    explanation: rule.explanation,
    sourceReferences: sourceReferences(rule, inputs),
    reviewReferences: [],
  }
}

export function evaluateRule(
  rule: RuleDefinition,
  inputs: Record<string, RuleInput>,
  context: Record<string, unknown> = {},
  sourceFacts?: Fact[],
): RuleFinding {
  const applicabilityBasis = evaluateApplicability(rule.applicability, context)
  const base = findingBase(rule, inputs, applicabilityBasis)
  if (applicabilityBasis === false) return { ...base, outcome: 'Not Applicable' }
  if (rule.operationVersion !== 1) {
    return {
      ...base, code: 'unsupported-operation-version', outcome: 'Requires Professional Review',
      reviewReferences: [`Operation ${rule.operation} version ${rule.operationVersion} is not supported.`],
    }
  }
  if (!Object.hasOwn(operationDependencies, rule.operation)) {
    return {
      ...base, code: 'unsupported-operation', outcome: 'Requires Professional Review',
      reviewReferences: [`Operation ${rule.operation} is not registered.`],
    }
  }

  const missing: string[] = []
  const conflicts: string[] = []
  const problemPaths = new Set<string>()
  const conflictPaths = new Set<string>()
  let sourceFactConflict = false
  let sourceReviewRequired = rule.verification !== 'source-checked' && rule.verification !== 'engineering-reviewed'
  for (const [path, definition] of Object.entries(rule.inputs)) {
    const input = inputs[path]
    if (!input) {
      missing.push(`${path} is required.`)
      problemPaths.add(path)
      continue
    }
    if (input.unit !== definition.unit) {
      missing.push(`${path} unit must be ${definition.unit ?? 'none'}.`)
      problemPaths.add(path)
    }
    if (input.value === null || input.value === undefined) {
      problemPaths.add(path)
    } else if (definition.type === 'decimal' && (typeof input.value !== 'string' || !signedDecimalSchema.safeParse(input.value).success)) {
      missing.push(`${path} must be a decimal string.`)
      problemPaths.add(path)
    } else if (definition.type === 'integer' && !Number.isSafeInteger(input.value)) {
      missing.push(`${path} must be a safe integer.`)
      problemPaths.add(path)
    } else if (definition.type === 'boolean' && typeof input.value !== 'boolean') {
      missing.push(`${path} must be boolean.`)
      problemPaths.add(path)
    }
    if (input.verification === 'conflicting') {
      conflicts.push(`${path} has conflicting evidence.`)
      conflictPaths.add(path)
    }
    if (definition.sourceRequired && input.verification !== 'source-checked' && input.verification !== 'engineering-reviewed') {
      sourceReviewRequired = true
    }
    if (input.factId && sourceFacts) {
      const fact = sourceFacts.find((candidate) => candidate.id === input.factId)
      if (!fact) {
        conflicts.push(`${path} source fact ${input.factId} is unavailable.`)
        conflictPaths.add(path)
        sourceFactConflict = true
      } else if (fact.value !== String(input.value) || fact.unit !== input.unit || fact.verification === 'conflicting') {
        conflicts.push(`${path} does not match source fact ${input.factId} revision ${fact.revision}.`)
        conflictPaths.add(path)
        sourceFactConflict = true
      }
    }
  }

  const result = invokeOperation(rule, inputs)
  const outputs = numericOutputs(result.values)
  for (const finding of result.findings) {
    if (finding.code === 'unsupported-condition') continue
    if (!missing.includes(finding.message)) missing.push(finding.message)
    problemPaths.add(finding.path)
  }
  const unsupported = result.findings.filter((finding) => finding.code === 'unsupported-condition')
  const reviewReferences = [
    ...rule.exceptions.filter((exception) => !exception.resolved).map((exception) => exception.description),
    ...rule.unresolvedConditions,
    ...unsupported.map((finding) => finding.message),
  ]
  const dependencies = operationDependencies[rule.operation][rule.threshold.output]
  const thresholdValue = outputs[rule.threshold.output]
  if (!dependencies) {
    missing.push(`${rule.threshold.output} is not an output of ${rule.operation} version 1.`)
  } else if (thresholdValue === undefined) {
    missing.push(`${rule.threshold.output} could not be calculated.`)
  }
  const thresholdReady = dependencies !== undefined && thresholdValue !== undefined &&
    !dependencies.some((path) => problemPaths.has(path) || conflictPaths.has(path))
  const knownFail = thresholdReady && !compare(thresholdValue, rule.threshold.comparison, rule.threshold.value)

  let outcome: RuleOutcome
  let code: string | undefined
  if (knownFail) {
    outcome = 'Fail'
  } else if (applicabilityBasis === 'unknown') {
    outcome = 'Requires Professional Review'
    code = 'unresolved-applicability'
  } else if (conflicts.length) {
    outcome = 'Requires Professional Review'
    code = sourceFactConflict ? 'source-fact-conflict' : 'conflicting-source'
  } else if (unsupported.length) {
    outcome = 'Requires Professional Review'
    code = 'unsupported-condition'
  } else if (missing.length) {
    outcome = 'Insufficient Information'
    code = result.findings.some((finding) => finding.code === 'invalid-input') ||
      Object.entries(rule.inputs).some(([path, definition]) => inputs[path]?.unit !== definition.unit)
      ? 'invalid-input' : 'missing-input'
  } else if (reviewReferences.length || sourceReviewRequired) {
    outcome = 'Requires Professional Review'
    code = reviewReferences.length ? 'unresolved-exception' : 'source-review-required'
  } else if (rule.professionalReview === 'required') {
    outcome = 'Requires Professional Review'
    code = 'professional-review-required'
    reviewReferences.push('Professional review is required for this rule.')
  } else if (thresholdReady && compare(thresholdValue, rule.threshold.comparison, rule.threshold.value)) {
    outcome = 'Pass'
  } else {
    outcome = 'Requires Professional Review'
    code = 'unresolved-predicate'
  }
  return {
    ...base,
    ...(code ? { code } : {}),
    outcome,
    outputs,
    missing,
    conflicts,
    reviewReferences,
  }
}

export const ruleOutcomeCountsSchema = z.strictObject({
  Pass: z.int().nonnegative(),
  Fail: z.int().nonnegative(),
  'Not Applicable': z.int().nonnegative(),
  'Insufficient Information': z.int().nonnegative(),
  'Requires Professional Review': z.int().nonnegative(),
})
export type RuleOutcomeCounts = z.infer<typeof ruleOutcomeCountsSchema>

export function evaluateRulePackage(input: {
  definitions: RuleDefinition[]
  inputs: Record<string, RuleInput>
  sourceFacts: Fact[]
  context?: Record<string, unknown>
}): {
  outputs: Record<string, string>
  findings: RuleFinding[]
  counts: RuleOutcomeCounts
} {
  const findings = input.definitions.map((definition) =>
    evaluateRule(definition, input.inputs, input.context ?? {}, input.sourceFacts))
  const counts: RuleOutcomeCounts = {
    Pass: 0,
    Fail: 0,
    'Not Applicable': 0,
    'Insufficient Information': 0,
    'Requires Professional Review': 0,
  }
  for (const finding of findings) counts[finding.outcome]++
  const outputs: Record<string, string> = {}
  for (const finding of findings) {
    for (const [key, value] of Object.entries(finding.outputs)) {
      outputs[input.definitions.length === 1 ? key : `${finding.ruleId}.${key}`] = value
    }
  }
  return { outputs, findings, counts }
}

function profileFinding(
  code: string,
  explanation: string,
  missing: string[],
  sourceReferences: string[],
): RuleFinding {
  return {
    ruleId: `studio.code-profile.${code}`,
    code,
    outcome: 'Requires Professional Review',
    outputs: {},
    missing,
    conflicts: [],
    applicabilityBasis: 'unknown',
    explanation,
    sourceReferences,
    reviewReferences: ['Resolve this code-profile gap with the responsible design professional and AHJ as applicable.'],
  }
}

export function codeProfileFindings(profile: CodeProfile | null): RuleFinding[] {
  if (profile && profile.verification === 'engineering-reviewed' && profile.jurisdiction !== null &&
      profile.projectDate !== null && profile.adoptedEdition !== null && profile.effectiveDates.length > 0 &&
      profile.evidence.length > 0) return []
  const findings: RuleFinding[] = []
  const adoptionMissing = [
    profile?.jurisdiction ? [] : ['Jurisdiction is not recorded.'],
    profile?.projectDate ? [] : ['Project date is not recorded.'],
    profile?.adoptedEdition ? [] : ['The adopted edition is not established.'],
    profile?.effectiveDates.length ? [] : ['Applicable effective dates are not established.'],
  ].flat()
  if (adoptionMissing.length) {
    findings.push(profileFinding(
      'code-profile-adoption-unresolved',
      'The jurisdiction, project date, adopted edition, and effective dates require resolution before adopted-code evaluation.',
      adoptionMissing,
      profile?.evidence ?? [],
    ))
  }
  if (!profile?.evidence.length || profile.verification === 'incomplete' || profile.verification === 'unverified') {
    findings.push(profileFinding(
      'code-profile-lawful-source-unresolved',
      'Lawfully accessed adoption evidence is unavailable or has not been source-checked; no substantive code requirement is inferred.',
      profile?.evidence.length ? ['Adoption evidence requires source checking.'] : ['Lawfully accessed adoption evidence is required.'],
      profile?.evidence ?? [],
    ))
  }
  if (profile?.verification === 'conflicting') {
    findings.push({
      ...profileFinding(
        'code-profile-lawful-source-conflict',
        'Code-profile evidence conflicts and cannot establish an adopted requirement.',
        [],
        profile.evidence,
      ),
      conflicts: ['Resolve conflicting jurisdiction, edition, amendment, or effective-date evidence.'],
    })
  }
  if (profile?.verification !== 'engineering-reviewed') {
    findings.push(profileFinding(
      'code-profile-professional-mapping-unresolved',
      'Professional mapping of the adopted edition, amendments, and effective dates to this project remains unresolved.',
      ['Engineering-reviewed project code mapping is required.'],
      profile?.evidence ?? [],
    ))
  }
  return findings
}
