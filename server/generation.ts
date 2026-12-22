import { createHash } from 'node:crypto'
import { canonicalize, contentDigest } from '../shared/canonical.ts'
import type { CatalogPackage, Fact, PackagePin } from '../shared/catalog.ts'
import { projectSchema, type Project } from '../shared/design.ts'
import type { Engineering } from '../shared/engineering.ts'
import { reconstructGenerationWithEvidence, type GenerationEvidence, type GenerationIntent } from '../shared/generation.ts'
import { detectRooms } from '../shared/roomDetection.ts'
import { confirmPlanScale, proposePlanScale } from '../shared/planScale.ts'
import type { RuleInput, RulePackage } from '../shared/rules.ts'
import { CatalogError } from './catalog.ts'
import { projectEqual, type EngineeringCatalog } from './engineering.ts'
import { extractVectorPage } from './vectorPlanSource.ts'

function validation(message: string): never {
  throw new CatalogError('validation-failed', `validation-failed: ${message}`)
}

function same(left: unknown, right: unknown): boolean {
  return projectEqual(left, right)
}

async function installedPackage(
  catalog: EngineeringCatalog,
  kind: 'catalog' | 'rules',
  pin: PackagePin,
) {
  let published
  try {
    published = catalog.getPackage(kind, pin.packageId, pin.revision)
  } catch (error) {
    if (error instanceof CatalogError) throw error
    throw new CatalogError('source-unavailable', 'source-unavailable: Exact generation package is unavailable')
  }
  if (published.kind !== kind || published.id !== pin.packageId || published.revision !== pin.revision ||
      published.digest !== pin.digest || await contentDigest(published) !== published.digest) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Generation package differs from installed evidence')
  }
  return published
}

async function independentEvidence(
  base: Project,
  intent: GenerationIntent,
  catalog: EngineeringCatalog,
): Promise<GenerationEvidence> {
  const engineering = intent.candidate.engineering as Engineering | undefined
  const record = engineering?.generations?.find(item => item.generationId === intent.generationId)
  if (!record) return validation('Generation record is unavailable')
  const catalogPackages: CatalogPackage[] = []
  for (const pin of intent.catalogPackagePins) {
    catalogPackages.push(await installedPackage(catalog, 'catalog', pin) as CatalogPackage)
  }
  const rulePackages: RulePackage[] = []
  for (const pin of intent.codePackagePins) {
    rulePackages.push(await installedPackage(catalog, 'rules', pin) as RulePackage)
  }
  const requirementIds = new Set(record.requirements.map(requirement => requirement.definition.packageId))
  const requirementPackages = rulePackages.filter(pkg =>
    requirementIds.size ? requirementIds.has(pkg.id) : (pkg.requirementDefinitions?.length ?? 0) > 0)
  if (requirementPackages.length !== 1) return validation('Exactly one installed room-requirement package is required')
  const requirementPackage = requirementPackages[0]
  const placementEvidence = rulePackages.filter(pkg => (pkg.placementDefinitions?.length ?? 0) > 0).map(pkg => ({
    package: pkg,
    comparisons: catalog.listAttestations('rules', pkg.id, pkg.revision, 'G3'),
    reviews: catalog.listAttestations('rules', pkg.id, pkg.revision, 'G4'),
  }))
  const inputsByRoom: Record<string, Record<string, RuleInput>> = {}
  const systemInputs: Record<string, RuleInput> = {}
  for (const requirement of record.requirements) {
    const target = requirement.detectionId === null
      ? systemInputs
      : (inputsByRoom[requirement.detectionId] ??= {})
    for (const [path, input] of Object.entries(requirement.inputs)) {
      if (target[path] && !same(target[path], input)) return validation('Generation rule inputs are conflicting')
      target[path] = input
    }
  }
  const comparisons = catalog.listAttestations('rules', requirementPackage.id, requirementPackage.revision, 'G3')
  const sourceFacts: Fact[] = []
  for (const requirement of record.requirements) {
    const context = requirement.detectionId === null || requirement.roomType === null ? null : {
      detectionId: requirement.detectionId, type: requirement.roomType,
    }
    for (const [fieldPath, input] of Object.entries(requirement.inputs)) {
      if (!input.factId) continue
      if (requirement.definition.sources.length !== 1 || requirement.definition.sourceLocators.length !== 1) {
        return validation('A generation source fact lacks one unambiguous installed source and locator')
      }
      const source = requirement.definition.sources[0]
      const conditions = (context
        ? { scope: 'room', detectionId: context.detectionId, roomType: context.type }
        : { scope: 'system' }) as Record<string, string>
      const fact: Fact = {
        id: input.factId, revision: 1, subjectId: context?.detectionId ?? 'system', fieldPath,
        value: String(input.value), unit: input.unit, conditions,
        source: { documentId: source.id, revision: source.revision, digest: await contentDigest(source) },
        locator: requirement.definition.sourceLocators[0], excerpt: null,
        applicability: [], exceptions: [], unresolvedQuestions: [], extraction: 'manual-transcription',
        verification: 'source-checked', verifier: 'Installed package G3 reviewer', verifiedAt: record.generatedAt,
        reviewNote: 'Deterministic reconstruction from the installed reviewed rule binding.',
        supersedes: null, supersededBy: null,
      }
      const existing = sourceFacts.find(item => item.id === fact.id)
      if (existing && !same(existing, fact)) return validation('Generation source fact identities are conflicting')
      if (!existing) sourceFacts.push(fact)
    }
  }
  return {
    requirementPackage,
    catalogPackages,
    placementEvidence,
    review: {
      comparisons,
      reviews: catalog.listAttestations('rules', requirementPackage.id, requirementPackage.revision, 'G4'),
    },
    projectFacts: { project: {
      id: base.id, name: base.name, construction: record.request.construction, use: record.request.use,
    } },
    inputsByRoom,
    systemInputs,
    sourceFacts,
  }
}

async function verifySourceAndDerivation(
  base: Project,
  intent: GenerationIntent,
  originalBase64: (sourceId: string) => string | undefined,
) {
  const engineering = intent.candidate.engineering as Engineering | undefined
  const record = engineering?.generations?.find(item => item.generationId === intent.generationId)
  if (!record) return validation('Generation record is unavailable')
  const request = record.request
  const source = base.sources.find(item => item.id === request.source.sourceId)
  const encoded = originalBase64(request.source.sourceId)
  if (!source || !encoded || source.name !== request.source.filename || source.type !== 'pdf') {
    throw new CatalogError('source-unavailable', 'source-unavailable: Durable generation source is unavailable')
  }
  let bytes: Buffer
  try {
    bytes = Buffer.from(encoded, 'base64')
  } catch {
    throw new CatalogError('source-unavailable', 'source-unavailable: Durable generation source is malformed')
  }
  if (bytes.length > 25 * 1024 * 1024 ||
      createHash('sha256').update(bytes).digest('hex') !== intent.sourceSha256) {
    throw new CatalogError('digest-conflict', 'digest-conflict: Original generation bytes differ from the accepted source')
  }
  const extraction = await extractVectorPage({
    bytes: new Uint8Array(bytes), sourceId: request.source.sourceId,
    filename: request.source.filename, page: intent.page,
  })
  if (extraction.algorithm !== 'pdfjs-operator-text@1' || extraction.digest !== intent.extractionDigest ||
      !same(extraction, request.extraction) || !same(extraction.source, request.source)) {
    return validation('Server source extraction does not match the generation request')
  }
  const detection = await detectRooms(extraction)
  if (!same(detection, request.detection)) return validation('Server room detection does not match the generation request')
  const proposal = await proposePlanScale({ extraction, titleHints: extraction.text.map(item => item.text) })
  if (proposal.digest !== request.scale.proposalDigest) return validation('Server scale proposal is unavailable or different')
  const scale = await confirmPlanScale({
    proposal,
    selectedDimensionId: request.scale.selectedDimensionId,
    ...(request.scale.correctedText !== null ? { correctedText: request.scale.correctedText } : {}),
    conflictResolution: request.scale.conflictResolution,
    confirmedBy: request.scale.confirmedBy,
    confirmedAt: request.scale.confirmedAt,
  })
  if (!same(scale, request.scale) || request.scale.digest !== intent.scaleDigest) {
    return validation('Server scale confirmation does not match the generation request')
  }
  const roomIds = request.detection.rooms.map(room => room.detectionId)
  if (request.review.digest !== intent.roomReviewDigest ||
      request.review.rooms.length !== roomIds.length ||
      request.review.rooms.some((room, index) => room.detectionId !== roomIds[index] ||
        room.detectionDigest !== request.detection.rooms[index].digest)) {
    return validation('Generation room review does not match the independently detected rooms')
  }
}

export async function validateGenerationAcceptance(
  beforeValue: Project,
  afterValue: Project,
  intentValue: GenerationIntent,
  catalog: EngineeringCatalog,
  actor: string,
  revision: number,
  originalBase64: (sourceId: string) => string | undefined,
): Promise<void> {
  const before = projectSchema.parse(beforeValue)
  const after = projectSchema.parse(afterValue)
  if (revision < 1 || intentValue.baseRevision !== revision) {
    throw new CatalogError('revision-conflict', 'revision-conflict: Generation base revision changed')
  }
  if (!same(after, intentValue.candidate)) return validation('Project and generation candidate differ')
  const beforeEngineering = before.engineering as Engineering | undefined
  const afterEngineering = after.engineering as Engineering | undefined
  const records = afterEngineering?.generations ?? []
  const record = records.find(item => item.generationId === intentValue.generationId)
  if (!record || record.generatedBy !== actor || record.acceptanceId !== intentValue.acceptanceId ||
      record.baseRevision !== revision || record.generatedAt !== intentValue.candidateTimestamp) {
    return validation('Generation actor, acceptance or record identity is not authoritative')
  }
  if (await contentDigest({
    construction: record.request.construction,
    use: record.request.use,
    equipmentSelection: record.request.equipmentSelection,
  }) !== intentValue.configurationDigest || record.request.template.digest !== intentValue.templateDigest ||
      record.request.symbols.digest !== intentValue.symbolRegistryDigest) {
    return validation('Generation configuration, template or symbol identity is invalid')
  }
  await verifySourceAndDerivation(before, intentValue, originalBase64)
  const evidence = await independentEvidence(before, intentValue, catalog)
  const rebuilt = await reconstructGenerationWithEvidence(before, intentValue, evidence)
  if (!same(rebuilt.candidate, after) || !same(rebuilt.record, record) ||
      !projectEqual(rebuilt.candidate, after) || canonicalize(rebuilt.record.decisionIds) !== canonicalize(intentValue.decisionIds)) {
    return validation('Submitted generation differs from the independent server reconstruction')
  }
  const oldRecords = beforeEngineering?.generations ?? []
  if (records.length !== oldRecords.length + 1 ||
      !same(records.slice(0, oldRecords.length), oldRecords) ||
      records.at(-1)?.generationId !== intentValue.generationId) {
    return validation('Generation must append exactly one record without changing history')
  }
}
