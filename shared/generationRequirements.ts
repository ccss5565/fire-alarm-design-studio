import { z } from 'zod'
import {
  reviewAttestationSchema,
  signedDecimalSchema,
  type CatalogPackage,
  type Fact,
  type ReviewAttestation,
} from './catalog.ts'
import { canonicalize, contentDigest } from './canonical.ts'
import {
  configuredEquipmentGroupSchema,
  resolveConfiguredGroup,
  resolvePanelEvidence,
  type ConfiguredEquipmentGroup,
  type ResolvedEquipmentGroup,
  type ResolvedPanelEvidence,
  type ResolverFinding,
} from './equipmentResolution.ts'
import type { ConfiguredEquipmentCandidate } from './equipment.ts'
import {
  deterministicUuid,
  generationSeedDigest,
  type GenerationSeed,
} from './planGeneration.ts'
import type { RoomDetectionResult } from './roomDetection.ts'
import type { RoomReviewState, RoomType } from './roomInference.ts'
import {
  codeProfileSchema,
  evaluateApplicability,
  roomRequirementDefinitionSchema,
  rulePackageSchema,
  type CodeProfile,
  type RoomRequirementDefinition,
  type RuleFinding,
  type RuleInput,
  type RuleOutcome,
  type RulePackage,
} from './rules.ts'

export type GenerationRequirement = {
  requirementId: string
  detectionId: string | null
  roomType: RoomType | null
  definition: RoomRequirementDefinition
  inputs: Record<string, RuleInput>
  applicabilityBasis: boolean | 'unknown'
  outcome: RuleOutcome
  finding: RuleFinding
  placementEligible: boolean
  digest: string
}

export type GenerationEquipmentSelection = {
  panel: ConfiguredEquipmentCandidate['panel']
  groups: ConfiguredEquipmentGroup[]
}

type EvaluationInput = {
  pkg: RulePackage
  seed: GenerationSeed
  codeProfile: CodeProfile | null
  review: { comparisons: ReviewAttestation[]; reviews: ReviewAttestation[] }
  detection: RoomDetectionResult
  reviewState: RoomReviewState
  projectFacts: Record<string, unknown>
  inputsByRoom: Record<string, Record<string, RuleInput>>
  systemInputs: Record<string, RuleInput>
  sourceFacts: Fact[]
}

type RuntimeDefinition = Omit<RoomRequirementDefinition, 'operationVersion'> & { operationVersion: number }
type RuntimePackage = Omit<RulePackage, 'requirementDefinitions'> & {
  requirementDefinitions?: RuntimeDefinition[]
}

// Evaluation can retain an unsupported version as a reviewable finding. The
// public package schema remains literal-versioned, so publication cannot add it.
const runtimeDefinitionSchema = roomRequirementDefinitionSchema.extend({
  operationVersion: z.int().positive(),
})
const runtimePackageSchema = rulePackageSchema.extend({
  requirementDefinitions: z.array(runtimeDefinitionSchema).optional(),
})

const checked = (verification: string) =>
  verification === 'source-checked' || verification === 'engineering-reviewed'

function exactReview(
  rows: ReviewAttestation[],
  pkg: Pick<RulePackage, 'id' | 'revision' | 'digest'>,
  gate: 'G3' | 'G4',
  decision: 'reconciled' | 'reviewed',
): boolean {
  return rows.some((row) => {
    const parsed = reviewAttestationSchema.safeParse(row)
    return parsed.success && parsed.data.kind === 'rules' &&
      parsed.data.packageId === pkg.id && parsed.data.revision === pkg.revision &&
      parsed.data.digest === pkg.digest && parsed.data.subjectDigest === pkg.digest &&
      parsed.data.gate === gate && parsed.data.decision === decision &&
      parsed.data.scope === 'room-device-requirement@1'
  })
}

function locatorReferences(definition: RuntimeDefinition): string[] {
  return definition.sourceLocators.map((locator) => Object.entries(locator)
    .filter((entry): entry is [string, string | number] => entry[1] !== null)
    .map(([key, value]) => `${key}=${value}`)
    .join(';'))
}

async function baseFinding(
  definition: RuntimeDefinition,
  inputs: Record<string, RuleInput>,
  applicabilityBasis: boolean | 'unknown',
): Promise<Omit<RuleFinding, 'outcome' | 'code'>> {
  const sourceReferences = await Promise.all(definition.sources.map(async (source) =>
    `${source.id}@${source.revision};document=${source.documentNumber};digest=${await contentDigest(source)}`))
  return {
    ruleId: definition.id,
    outputs: {},
    missing: [],
    conflicts: [],
    applicabilityBasis,
    explanation: definition.explanation,
    sourceReferences: [...new Set([
      ...sourceReferences,
      ...locatorReferences(definition),
      ...Object.values(inputs).flatMap((input) => input.factId ? [input.factId] : []),
    ])],
    reviewReferences: [],
  }
}

function unresolvedRoomFinding(detectionId: string, detectionDigest: string): RuleFinding {
  return {
    ruleId: `studio.room-review.${detectionId}`,
    code: 'room-review-unresolved',
    outcome: 'Requires Professional Review',
    outputs: {},
    missing: ['A confirmed catalogue-supported room type is required before room requirements can be evaluated.'],
    conflicts: [],
    applicabilityBasis: 'unknown',
    explanation: 'Pending, skipped, and custom-unresolved rooms produce no requirement, device, address, or load contribution.',
    sourceReferences: [`detection=${detectionId};digest=${detectionDigest}`],
    reviewReferences: ['Confirm or explicitly resolve this room in the room-review record.'],
  }
}

function resolvedProfile(profile: CodeProfile | null): profile is CodeProfile {
  return !!profile && codeProfileSchema.safeParse(profile).success &&
    profile.verification === 'engineering-reviewed' && profile.jurisdiction !== null &&
    profile.projectDate !== null && profile.adoptedEdition !== null &&
    profile.effectiveDates.length > 0 && profile.evidence.length > 0
}

function profileMatches(definition: RuntimeDefinition, pkg: RuntimePackage, profile: CodeProfile | null): boolean {
  if (definition.kind !== 'adopted-code') return true
  return resolvedProfile(profile) && pkg.codeProfile !== null &&
    canonicalize(pkg.codeProfile) === canonicalize(profile) &&
    definition.jurisdiction === profile.jurisdiction &&
    definition.adoptedEdition === profile.adoptedEdition &&
    canonicalize(definition.amendments) === canonicalize(profile.amendments) &&
    definition.effectiveApplicability !== null
}

async function sourceBindingMatchesDefinition(
  definition: RuntimeDefinition,
  fact: Fact,
  path: string,
  contextRoom: { detectionId: string; type: RoomType } | null,
): Promise<{ identity: boolean; field: boolean; context: boolean; locator: boolean; exact: boolean }> {
  let identity = false
  if (fact.source) {
    for (const source of definition.sources) {
      if (source.id === fact.source.documentId && source.revision === fact.source.revision &&
          await contentDigest(source) === fact.source.digest) {
        identity = true
        break
      }
    }
  }
  const expectedConditions = contextRoom
    ? { scope: 'room', detectionId: contextRoom.detectionId, roomType: contextRoom.type }
    : { scope: 'system' }
  const field = fact.fieldPath === path
  const context = fact.subjectId === (contextRoom?.detectionId ?? 'system') &&
    canonicalize(fact.conditions) === canonicalize(expectedConditions)
  const locator = fact.locator !== null && definition.sourceLocators.some((expected) =>
    canonicalize(expected) === canonicalize(fact.locator))
  return { identity, field, context, locator, exact: identity && field && context && locator }
}

async function evaluateDefinition(input: {
  definition: RuntimeDefinition
  pkg: RuntimePackage
  codeProfile: CodeProfile | null
  review: EvaluationInput['review']
  projectFacts: Record<string, unknown>
  contextRoom: { detectionId: string; type: RoomType } | null
  inputs: Record<string, RuleInput>
  sourceFacts: Fact[]
}): Promise<Omit<GenerationRequirement, 'requirementId' | 'detectionId' | 'roomType' | 'definition' | 'digest'>> {
  const { definition, pkg, inputs, sourceFacts } = input
  const context = {
    ...input.projectFacts,
    ...(input.contextRoom ? { room: input.contextRoom } : {}),
    codeProfile: input.codeProfile,
  }
  const applicabilityBasis = evaluateApplicability(definition.applicability, context)
  const finding = await baseFinding(definition, inputs, applicabilityBasis)
  if (applicabilityBasis === false) {
    return { inputs, applicabilityBasis, outcome: 'Not Applicable', finding: { ...finding, outcome: 'Not Applicable' }, placementEligible: false }
  }

  const reviewReferences = [
    ...definition.exceptions.filter((exception) => !exception.resolved).map((exception) => exception.description),
    ...definition.unresolvedConditions,
  ]
  const missing: string[] = []
  const conflicts: string[] = []
  let invalidInput = false
  let inputConflict = false
  let sourceReviewRequired = !checked(definition.verification)
  let sourceFactConflict = false
  let sourceFactUnavailable = false
  let sourceDigestMismatch = false
  let sourceFieldMismatch = false
  let sourceContextMismatch = false
  let sourceLocatorMismatch = false
  let knownFail = false

  for (const source of definition.sources) {
    if (source.packageId !== pkg.id || !checked(source.verification)) sourceReviewRequired = true
  }
  if (!definition.sources.length || !definition.sourceLocators.length) sourceReviewRequired = true

  for (const [path, inputDefinition] of Object.entries(definition.inputs)) {
    const value = inputs[path]
    if (!value) {
      missing.push(`${path} is required.`)
      continue
    }
    if (value.unit !== inputDefinition.unit) {
      missing.push(`${path} unit must be ${inputDefinition.unit ?? 'none'}.`)
      invalidInput = true
    }
    if (value.value === null || value.value === undefined) {
      missing.push(`${path} has no recorded value.`)
    } else if (inputDefinition.type === 'decimal' &&
        (typeof value.value !== 'string' || !signedDecimalSchema.safeParse(value.value).success)) {
      missing.push(`${path} must be a decimal string.`)
      invalidInput = true
    } else if (inputDefinition.type === 'integer' && !Number.isSafeInteger(value.value)) {
      missing.push(`${path} must be a safe integer.`)
      invalidInput = true
    } else if (inputDefinition.type === 'boolean' && typeof value.value !== 'boolean') {
      missing.push(`${path} must be boolean.`)
      invalidInput = true
    } else if (inputDefinition.type === 'text' && typeof value.value !== 'string') {
      missing.push(`${path} must be text.`)
      invalidInput = true
    }
    if (value.verification === 'conflicting') {
      conflicts.push(`${path} has conflicting evidence.`)
      inputConflict = true
    }
    if (inputDefinition.sourceRequired && !checked(value.verification)) sourceReviewRequired = true
    if (!value.factId) continue

    const matches = sourceFacts.filter((fact) => fact.id === value.factId)
    if (matches.length !== 1) {
      conflicts.push(`${path} source fact ${value.factId} is unavailable or ambiguous.`)
      sourceFactConflict = true
      sourceFactUnavailable = true
      continue
    }
    const fact = matches[0]
    finding.sourceReferences.push(`${fact.id}@${fact.revision};source=${fact.source?.documentId ?? 'none'};digest=${fact.source?.digest ?? 'none'}`)
    const binding = await sourceBindingMatchesDefinition(definition, fact, path, input.contextRoom)
    if (!binding.identity) {
      conflicts.push(`${path} does not reference an exact retained source revision and digest.`)
      sourceFactConflict = true
      sourceDigestMismatch = true
    }
    if (!binding.field) {
      conflicts.push(`${path} source fact fieldPath ${fact.fieldPath} does not match the required input.`)
      sourceFactConflict = true
      sourceFieldMismatch = true
    }
    if (!binding.context) {
      conflicts.push(`${path} source fact subject or conditions do not match the exact ${input.contextRoom ? `room ${input.contextRoom.detectionId}` : 'system'} context.`)
      sourceFactConflict = true
      sourceContextMismatch = true
    }
    if (!binding.locator) {
      conflicts.push(`${path} source fact locator does not exactly match a retained definition locator.`)
      sourceFactConflict = true
      sourceLocatorMismatch = true
    }
    if (fact.verification === 'conflicting') {
      conflicts.push(`${path} source fact ${fact.id}@${fact.revision} is conflicting.`)
      sourceFactConflict = true
    } else if (!checked(fact.verification)) {
      sourceReviewRequired = true
    }
    if (fact.value !== String(value.value) || fact.unit !== value.unit) {
      conflicts.push(`${path} does not match source fact ${fact.id} revision ${fact.revision}.`)
      // Only an exact source/input/context/locator binding can conclusively
      // contradict the submitted value. Drift and unrelated facts stay unresolved.
      if (binding.exact && checked(fact.verification) && fact.unresolvedQuestions.length === 0) knownFail = true
    }
    if (fact.unresolvedQuestions.length) {
      reviewReferences.push(...fact.unresolvedQuestions)
    }
  }
  finding.missing = [...new Set(missing)]
  finding.conflicts = [...new Set(conflicts)]
  finding.sourceReferences = [...new Set(finding.sourceReferences)]
  finding.reviewReferences = [...new Set(reviewReferences)]

  let outcome: RuleOutcome
  let code: string | undefined
  if (definition.operationVersion !== 1) {
    outcome = 'Requires Professional Review'
    code = 'unsupported-operation-version'
    finding.reviewReferences.push(`Operation room-device-requirement version ${definition.operationVersion} is not supported.`)
  } else if (applicabilityBasis === 'unknown') {
    outcome = 'Requires Professional Review'
    code = 'unresolved-applicability'
  } else if (!profileMatches(definition, pkg, input.codeProfile)) {
    outcome = 'Requires Professional Review'
    code = 'code-profile-mismatch'
    finding.reviewReferences.push('Exact adopted-code profile evidence does not match this requirement definition.')
  } else if (!exactReview(input.review.comparisons, pkg, 'G3', 'reconciled')) {
    outcome = 'Requires Professional Review'
    code = 'g3-review-required'
    finding.reviewReferences.push('An exact reconciled G3 review for room-device-requirement@1 is required.')
  } else if (!exactReview(input.review.reviews, pkg, 'G4', 'reviewed')) {
    outcome = 'Requires Professional Review'
    code = 'g4-review-required'
    finding.reviewReferences.push('An exact reviewed G4 attestation for room-device-requirement@1 is required.')
  } else if (sourceFactUnavailable || sourceDigestMismatch || sourceFieldMismatch ||
      sourceContextMismatch || sourceLocatorMismatch || sourceFactConflict || inputConflict) {
    outcome = 'Requires Professional Review'
    code = sourceFactUnavailable ? 'source-fact-unavailable'
      : sourceDigestMismatch ? 'source-digest-mismatch'
        : sourceFieldMismatch ? 'source-field-mismatch'
          : sourceContextMismatch ? 'source-context-mismatch'
            : sourceLocatorMismatch ? 'source-locator-mismatch'
              : sourceFactConflict ? 'source-fact-conflict' : 'conflicting-source'
  } else if (missing.length) {
    outcome = 'Insufficient Information'
    code = invalidInput ? 'invalid-input' : 'missing-input'
  } else if (reviewReferences.length) {
    outcome = 'Requires Professional Review'
    code = 'unresolved-exception'
  } else if (sourceReviewRequired) {
    outcome = 'Requires Professional Review'
    code = 'source-review-required'
  } else if (definition.professionalReview === 'required') {
    outcome = 'Requires Professional Review'
    code = 'professional-review-required'
    finding.reviewReferences.push('Professional review is required for this requirement.')
  } else if (knownFail) {
    outcome = 'Fail'
    code = 'source-fact-conflict'
  } else {
    outcome = 'Pass'
  }
  const finalFinding = { ...finding, ...(code ? { code } : {}), outcome }
  return {
    inputs,
    applicabilityBasis,
    outcome,
    finding: finalFinding,
    placementEligible: outcome === 'Pass',
  }
}

export async function evaluateGenerationRequirements(input: EvaluationInput): Promise<{
  requirements: GenerationRequirement[]
  findings: RuleFinding[]
  digest: string
}> {
  const pkg = runtimePackageSchema.parse(input.pkg) as RuntimePackage
  if (await contentDigest(pkg) !== pkg.digest) throw new Error('Rule package digest does not match its exact content')
  const definitions = [...(pkg.requirementDefinitions ?? [])]
  const identities = definitions.map((definition) => canonicalize({
    id: definition.id, packageId: definition.packageId, revision: definition.revision,
  }))
  if (new Set(identities).size !== identities.length) {
    throw new Error('Room requirement definition identities must be unique')
  }
  for (const definition of definitions) {
    if (definition.packageId !== pkg.id) {
      throw new Error('A room requirement definition belongs to a different package')
    }
    if (await contentDigest(definition) !== definition.digest) {
      throw new Error('Room requirement definition digest does not match its exact content')
    }
  }
  definitions.sort((left, right) => left.id.localeCompare(right.id) ||
    left.revision - right.revision || left.digest.localeCompare(right.digest))

  const seedDigest = await generationSeedDigest(input.seed)
  const confirmed = new Map(input.reviewState.rooms
    .filter((room) => room.state === 'confirmed' && room.type !== null && room.type !== 'other-unresolved')
    .map((room) => [room.detectionId, room]))
  const requirements: GenerationRequirement[] = []
  for (const definition of definitions) {
    const anchors = definition.requirement.scope === 'system'
      ? [{ detectionId: null, roomType: null, contextRoom: null, inputs: input.systemInputs }]
      : input.detection.rooms.flatMap((room) => {
        const review = confirmed.get(room.detectionId)
        if (!review?.type || review.detectionDigest !== room.digest) return []
        return [{
          detectionId: room.detectionId,
          roomType: review.type,
          contextRoom: { detectionId: room.detectionId, type: review.type },
          inputs: input.inputsByRoom[room.detectionId] ?? {},
        }]
      })
    anchors.sort((left, right) => String(left.detectionId).localeCompare(String(right.detectionId)))
    for (const anchor of anchors) {
      const evaluated = await evaluateDefinition({
        definition,
        pkg,
        codeProfile: input.codeProfile,
        review: input.review,
        projectFacts: input.projectFacts,
        contextRoom: anchor.contextRoom,
        inputs: anchor.inputs,
        sourceFacts: input.sourceFacts,
      })
      const anchorKey = anchor.detectionId ?? 'system'
      const requirementId = deterministicUuid('studio.generation-requirement@1', canonicalize({
        seedDigest,
        anchor: anchorKey,
        definition: { id: definition.id, revision: definition.revision, digest: definition.digest },
      }))
      const unsigned = {
        requirementId,
        detectionId: anchor.detectionId,
        roomType: anchor.roomType,
        definition: definition as RoomRequirementDefinition,
        ...evaluated,
      }
      requirements.push({ ...unsigned, digest: await contentDigest(unsigned) })
    }
  }

  const unresolved = input.detection.rooms.filter((room) => {
    const review = input.reviewState.rooms.find((candidate) => candidate.detectionId === room.detectionId)
    return !review || review.state !== 'confirmed' || review.type === null ||
      review.type === 'other-unresolved' || review.detectionDigest !== room.digest
  }).sort((left, right) => left.detectionId.localeCompare(right.detectionId))
  const findings = [
    ...requirements.map((requirement) => requirement.finding),
    ...unresolved.map((room) => unresolvedRoomFinding(room.detectionId, room.digest)),
  ]
  const result = { requirements, findings }
  return { ...result, digest: await contentDigest(result) }
}

function exactPackage(packages: CatalogPackage[], selectionPin: { packageId: string; revision: number; digest: string }): CatalogPackage {
  const matches = packages.filter((pkg) => pkg.id === selectionPin.packageId && pkg.revision === selectionPin.revision)
  if (matches.length !== 1 || matches[0].digest !== selectionPin.digest) {
    throw new Error('Exact catalog package pin is unavailable or ambiguous')
  }
  return matches[0]
}

export async function resolveGenerationEquipment(input: {
  selection: GenerationEquipmentSelection
  packages: CatalogPackage[]
}): Promise<{
  panel: ResolvedPanelEvidence | null
  groups: ResolvedEquipmentGroup[]
  findings: ResolverFinding[]
  digest: string
}> {
  const findings: ResolverFinding[] = []
  if (!input.selection.panel) {
    if (input.selection.groups.length) throw new Error('Generation equipment groups require an exact selected panel')
    const empty = { panel: null, groups: [], findings }
    return { ...empty, digest: await contentDigest(empty) }
  }
  const panelPkg = exactPackage(input.packages, input.selection.panel.package)
  const panelModel = panelPkg.models.find((model) =>
    model.id === input.selection.panel!.modelId && model.revision === input.selection.panel!.modelRevision)
  if (!panelModel) throw new Error('Exact panel model revision was not found in the selected package')
  const panel = await resolvePanelEvidence({ pkg: panelPkg, panel: panelModel })
  findings.push(...panel.findings)

  const groups: ResolvedEquipmentGroup[] = []
  for (const submitted of input.selection.groups) {
    const group = configuredEquipmentGroupSchema.parse(submitted)
    const pkg = exactPackage(input.packages, group.package)
    const resolved = await resolveConfiguredGroup({ pkg, panelPkg, panel: panelModel, group })
    groups.push(resolved)
    findings.push(...resolved.findings)
    if (resolved.compatibility.state !== 'compatible') {
      findings.push({
        code: 'generation-equipment-not-compatible',
        message: `Generation group ${group.id} is ${resolved.compatibility.state}; exact compatible evidence is required`,
        blocking: true,
      })
    }
  }
  const result = { panel, groups, findings }
  return { ...result, digest: await contentDigest(result) }
}
