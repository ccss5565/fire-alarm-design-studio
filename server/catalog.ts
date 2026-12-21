import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { canonicalize, contentDigest } from '../shared/canonical.ts'
import {
  catalogContentSchema,
  catalogDraftContentSchema,
  catalogPackageSchema,
  equipmentModelDraftSchema,
  factDraftSchema,
  modelGate,
  reviewAttestationSchema,
  reviseFact,
  summarizeVerification,
  verifyModelConfigurations,
  type CatalogDraftContent,
  type CatalogPackage,
  type EquipmentModel,
  type EquipmentModelDraft,
  type Fact,
  type ReviewAttestation,
} from '../shared/catalog.ts'
import {
  ruleDraftContentSchema,
  rulePackageSchema,
  type RuleDraftContent,
  type RulePackage,
} from '../shared/rules.ts'

export type CatalogErrorCode =
  | 'validation-failed'
  | 'source-unavailable'
  | 'storage-unavailable'
  | 'revision-conflict'
  | 'digest-conflict'
  | 'not-found'

export class CatalogError extends Error {
  readonly code: CatalogErrorCode

  constructor(code: CatalogErrorCode, message: string) {
    super(message)
    this.name = 'CatalogError'
    this.code = code
  }
}

export type AttachmentState = 'staging' | 'ready' | 'unavailable'

export interface Attachment {
  id: string
  sourceId: string
  state: AttachmentState
  fileName: string
  sha256: string
  byteCount: number
  mediaType: string
  createdAt: string
}

export interface StageAttachmentInput {
  sourceId: string
  bytes: Uint8Array
  mediaType?: string
}

const maximumAttachmentBytes = 16 * 1024 * 1024
const pdfSignature = Buffer.from('%PDF-')
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const requiredTables = ['packages', 'drafts', 'attachments', 'attestations', 'audit']

export type PackageKind = 'catalog' | 'rules'
export type PublishedPackage = CatalogPackage | RulePackage
export type DraftContent = CatalogDraftContent | RuleDraftContent

export interface PackageDraft {
  id: string
  kind: PackageKind
  packageId: string
  baseRevision: number
  revision: number
  content: DraftContent
  updatedAt: string
  updatedBy: string
  reason: string
}

export interface CreateDraftInput {
  kind: PackageKind
  packageId: string
  baseRevision: number
  actor: string
  reason: string
}

export interface AttestPackageInput {
  kind: PackageKind
  packageId: string
  revision: number
  digest: string
  reviewer: string
  subjectDigest: string
  scope: string
  decision: string
  note: string
  gate?: 'G3' | 'G4'
}

interface DraftRow extends Omit<PackageDraft, 'content'> {
  content: string
}

interface PreparedPublication {
  content: DraftContent
  remainder: DraftContent | null
  facts: Fact[]
}

const editableFactKeys = [
  'subjectId', 'fieldPath', 'value', 'unit', 'conditions', 'source', 'locator',
  'applicability', 'exceptions', 'unresolvedQuestions', 'extraction',
] as const

function validation(message: string): CatalogError {
  return new CatalogError('validation-failed', 'validation-failed: ' + message)
}

function required(value: unknown, label: string, maximum = 240): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maximum) {
    throw validation(label + ' is required')
  }
  return value.trim()
}

function completeFact(fact: EquipmentModelDraft['facts'][number]): boolean {
  return fact.value !== null && fact.unit !== null && fact.conditions !== null && fact.source !== null &&
    fact.locator !== null && fact.subjectId !== null && fact.fieldPath !== null
}

function factPatch(fact: EquipmentModelDraft['facts'][number]): Parameters<typeof reviseFact>[1] {
  return Object.fromEntries(editableFactKeys.map((key) => [key, fact[key]])) as Parameters<typeof reviseFact>[1]
}

function normalizeFact(
  submitted: EquipmentModelDraft['facts'][number],
  previous?: EquipmentModelDraft['facts'][number],
): EquipmentModelDraft['facts'][number] {
  if (previous) {
    const unchanged = editableFactKeys.every((key) => canonicalize(submitted[key]) === canonicalize(previous[key])) &&
      submitted.reviewNote === previous.reviewNote
    if (unchanged) return previous
    if (completeFact(previous)) {
      return factDraftSchema.parse(reviseFact(previous as Fact, factPatch(submitted)))
    }
  }
  const next = {
    ...submitted,
    revision: previous ? previous.revision + 1 : 1,
    supersedes: previous ? { id: previous.id, revision: previous.revision } : null,
    supersededBy: null,
    verification: completeFact(submitted)
      ? (submitted.verification === 'conflicting' ? 'conflicting' as const : 'unverified' as const)
      : 'incomplete' as const,
    verifier: null,
    verifiedAt: null,
  }
  return factDraftSchema.parse(next)
}

function modelVerification(model: EquipmentModelDraft): EquipmentModelDraft['verification'] {
  return summarizeVerification(model.facts.map((fact) => fact.verification))
}

function normalizeCatalogContent(value: unknown, previous?: CatalogDraftContent): CatalogDraftContent {
  const input = value as CatalogDraftContent
  if (!input || !Array.isArray(input.models)) throw validation('Catalog draft content is invalid')
  const models = input.models.map((model) => {
    const priorModel = previous?.models.find((candidate) => candidate.id === model.id)
    const normalized = {
      ...model,
      facts: model.facts.map((fact) => normalizeFact(fact, priorModel?.facts.find((candidate) => candidate.id === fact.id))),
    }
    return equipmentModelDraftSchema.parse({ ...normalized, verification: modelVerification(normalized) })
  })
  const content = catalogDraftContentSchema.parse({ ...input, models })
  const sourceIds = content.sources.map((source) => source.id)
  const modelIds = content.models.map((model) => model.id)
  const factIds = content.models.flatMap((model) => model.facts.map((fact) => fact.id))
  const assertionIds = content.compatibility.map((assertion) => assertion.id)
  for (const ids of [sourceIds, modelIds, factIds, assertionIds]) {
    if (new Set(ids).size !== ids.length) throw validation('Catalog draft identities must be unique')
  }
  return content
}

function normalizeDraftContent(kind: PackageKind, value: unknown, previous?: DraftContent): DraftContent {
  if (kind === 'catalog') return normalizeCatalogContent(value, previous as CatalogDraftContent | undefined)
  return ruleDraftContentSchema.parse(value)
}

function draftFromRow(row: DraftRow): PackageDraft {
  const value = JSON.parse(row.content)
  const content = row.kind === 'catalog' ? catalogDraftContentSchema.parse(value) : ruleDraftContentSchema.parse(value)
  return { ...row, content }
}

function packageFromRow(row: { content: string; kind: PackageKind }): PublishedPackage {
  const value = JSON.parse(row.content)
  return row.kind === 'catalog' ? catalogPackageSchema.parse(value) : rulePackageSchema.parse(value)
}

function transaction<T>(db: DatabaseSync, action: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = action()
    db.exec('COMMIT')
    return result
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  }
}

function maximumRevision(db: DatabaseSync, kind: PackageKind, packageId: string): number {
  return Number(db.prepare('SELECT COALESCE(MAX(revision),0) AS revision FROM packages WHERE kind=? AND id=?').get(kind, packageId)?.revision)
}

function insertAudit(
  db: DatabaseSync,
  actor: string,
  action: string,
  subject: string,
  reason: string,
  detail: object,
) {
  db.prepare('INSERT INTO audit(at,actor,action,subject,reason,outcome,detail) VALUES(?,?,?,?,?,?,?)')
    .run(new Date().toISOString(), actor, action, subject, reason, 'success', JSON.stringify(detail))
}

function insertDraft(db: DatabaseSync, draft: PackageDraft) {
  db.prepare('INSERT INTO drafts(id,kind,packageId,baseRevision,revision,content,updatedAt,updatedBy,reason) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(draft.id, draft.kind, draft.packageId, draft.baseRevision, draft.revision, JSON.stringify(draft.content),
      draft.updatedAt, draft.updatedBy, draft.reason)
}

function insertPackage(db: DatabaseSync, published: PublishedPackage) {
  db.prepare('INSERT INTO packages(kind,id,revision,content,digest,createdAt,createdBy,rollbackOf) VALUES(?,?,?,?,?,?,?,?)')
    .run(published.kind, published.id, published.revision, JSON.stringify(published), published.digest,
      published.createdAt, published.createdBy, published.rollbackOf)
}

function ensureImmutability(db: DatabaseSync) {
  db.exec(`CREATE TRIGGER IF NOT EXISTS packages_immutable_update BEFORE UPDATE ON packages
    BEGIN SELECT RAISE(ABORT,'immutable packages'); END;
  CREATE TRIGGER IF NOT EXISTS packages_immutable_delete BEFORE DELETE ON packages
    BEGIN SELECT RAISE(ABORT,'immutable packages'); END;`)
}

function storageFailure(error: unknown): CatalogError {
  return error instanceof CatalogError
    ? error
    : new CatalogError('storage-unavailable', 'Catalog storage or integrity check failed')
}

function checkIntegrity(db: DatabaseSync) {
  const rows = db.prepare('PRAGMA integrity_check').all() as unknown as Array<{ integrity_check: string }>
  if (rows.length !== 1 || rows[0]?.integrity_check !== 'ok') {
    throw new CatalogError('storage-unavailable', 'Catalog integrity check failed')
  }
}

function checkVersionOne(db: DatabaseSync) {
  checkIntegrity(db)
  const version = db.prepare('PRAGMA user_version').get()?.user_version
  if (version !== 1) throw new CatalogError('storage-unavailable', 'Unsupported catalog user version')
  const tables = new Set(
    db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((row) => String(row.name)),
  )
  if (requiredTables.some((table) => !tables.has(table))) {
    throw new CatalogError('storage-unavailable', 'Catalog schema is incomplete')
  }
}

function initialize(db: DatabaseSync) {
  db.exec('BEGIN IMMEDIATE')
  try {
    db.exec(`CREATE TABLE packages(
      kind TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL,
      content TEXT NOT NULL, digest TEXT NOT NULL UNIQUE,
      createdAt TEXT NOT NULL, createdBy TEXT NOT NULL, rollbackOf INTEGER,
      PRIMARY KEY(kind,id,revision)
    );
    CREATE TABLE drafts(
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, packageId TEXT NOT NULL,
      baseRevision INTEGER NOT NULL, revision INTEGER NOT NULL,
      content TEXT NOT NULL, updatedAt TEXT NOT NULL, updatedBy TEXT NOT NULL, reason TEXT NOT NULL
    );
    CREATE TABLE attachments(
      id TEXT PRIMARY KEY, sourceId TEXT NOT NULL, state TEXT NOT NULL,
      fileName TEXT NOT NULL, sha256 TEXT NOT NULL, byteCount INTEGER NOT NULL,
      mediaType TEXT NOT NULL, createdAt TEXT NOT NULL
    );
    CREATE TABLE attestations(
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, packageId TEXT NOT NULL,
      revision INTEGER NOT NULL, digest TEXT NOT NULL, reviewer TEXT NOT NULL,
      gate TEXT NOT NULL CHECK(gate IN ('G3','G4')), subjectDigest TEXT NOT NULL,
      decision TEXT NOT NULL,
      scope TEXT NOT NULL, at TEXT NOT NULL, note TEXT NOT NULL
    );
    CREATE TABLE audit(
      seq INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT NOT NULL,
      action TEXT NOT NULL, subject TEXT NOT NULL, reason TEXT NOT NULL,
      outcome TEXT NOT NULL, detail TEXT NOT NULL
    );
    PRAGMA user_version=1;`)
    db.exec('COMMIT')
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  }
}

async function validateFactEvidence(fact: Fact, sources: CatalogDraftContent['sources']) {
  if (fact.verification !== 'source-checked' || !fact.verifier || !fact.verifiedAt || !fact.reviewNote || !fact.source) {
    throw validation('Published facts require a recorded human source comparison')
  }
  const source = sources.find((candidate) => candidate.id === fact.source?.documentId)
  if (!source || source.revision !== fact.source.revision || fact.source.digest !== await contentDigest(source)) {
    throw validation('Fact source identity, revision or digest does not resolve exactly')
  }
}

function assertSourceAttachments(store: CatalogStore, sources: CatalogDraftContent['sources']) {
  for (const source of sources) {
    if (source.attachmentId === null) continue
    const attachment = store.listAttachments().find((candidate) => candidate.id === source.attachmentId)
    if (!attachment || attachment.state !== 'ready') {
      throw new CatalogError('source-unavailable', 'source-unavailable: A referenced source attachment is unavailable')
    }
    if (source.originalSha256 !== attachment.sha256 || source.byteCount !== attachment.byteCount ||
        source.mediaType !== attachment.mediaType) {
      throw validation('Source original-byte metadata does not match its attachment')
    }
    const bytes = readFileSync(store.attachmentPath(attachment.id))
    if (createHash('sha256').update(bytes).digest('hex') !== attachment.sha256 || bytes.length !== attachment.byteCount) {
      throw new CatalogError('source-unavailable', 'A referenced source attachment failed byte verification')
    }
  }
}

async function prepareCatalogPublication(store: CatalogStore, draft: PackageDraft): Promise<PreparedPublication> {
  const content = catalogDraftContentSchema.parse(draft.content)
  if (content.sources.some((source) => source.packageId !== draft.packageId)) {
    throw validation('Source package identity does not match the enclosing package')
  }
  if (content.sources.some((source) => source.verification === 'engineering-reviewed')) {
    throw validation('Source review labels require an exact external attestation')
  }
  for (const model of content.models) {
    try {
      await verifyModelConfigurations(model as unknown as EquipmentModel)
    } catch (error) {
      if (error instanceof CatalogError) throw error
      throw validation(error instanceof Error ? error.message : 'Configuration verification failed')
    }
  }
  const eligibleModels = content.models.filter((model) =>
    model.verification === 'source-checked' && modelGate(model as unknown as EquipmentModel, model.factIds) >= 2)
  const publishedModels = content.models.filter((model) => eligibleModels.includes(model) ||
    model.configurations !== undefined || model.capabilityEvidence !== undefined)
  const facts = eligibleModels.flatMap((model) => model.facts) as Fact[]
  for (const fact of facts) await validateFactEvidence(fact, content.sources)
  const modelMatches = (participant: { role: string; manufacturer: string; model: string; modelRevision: number }) =>
    eligibleModels.some((model) => model.manufacturer === participant.manufacturer && model.model === participant.model &&
      model.revision === participant.modelRevision && !eligibleModels.some((other) => other !== model && model.id === other.id))
  const compatibility = content.compatibility.filter((assertion) => {
    if (assertion.verification !== 'source-checked' || assertion.conflicts.length ||
        new Set(assertion.factIds).size !== assertion.factIds.length) return false
    if (!assertion.participants.every(modelMatches)) return false
    const evidence = assertion.factIds.map((id) => facts.find((fact) => fact.id === id))
    if (evidence.some((fact) => !fact)) return false
    return new Set(evidence.map((fact) => fact?.verifier)).size >= 2
  })
  const published = catalogContentSchema.parse({ sources: content.sources, models: publishedModels, compatibility })
  if (!published.sources.length && !published.models.length && !published.compatibility.length) {
    throw validation('No publishable catalog content is present')
  }
  assertSourceAttachments(store, published.sources)
  const remainingModels = content.models.filter((model) => !publishedModels.includes(model))
  const remainingCompatibility = content.compatibility.filter((assertion) => !compatibility.includes(assertion))
  const remainder = remainingModels.length || remainingCompatibility.length ? {
    sources: content.sources,
    models: remainingModels,
    compatibility: remainingCompatibility,
  } : null
  return { content: published, remainder, facts }
}

function ruleContent(
  definitions: RulePackage['definitions'],
  codeProfile: RulePackage['codeProfile'],
  placementDefinitions?: RulePackage['placementDefinitions'],
  requirementDefinitions?: RulePackage['requirementDefinitions'],
): RuleDraftContent {
  return {
    definitions,
    ...(placementDefinitions === undefined ? {} : { placementDefinitions }),
    ...(requirementDefinitions === undefined ? {} : { requirementDefinitions }),
    codeProfile,
  }
}

async function prepareRulePublication(draft: PackageDraft): Promise<PreparedPublication> {
  const content = ruleDraftContentSchema.parse(draft.content)
  for (const definition of [...content.definitions, ...content.placementDefinitions ?? [], ...content.requirementDefinitions ?? []]) {
    if (definition.packageId !== draft.packageId) throw validation('Rule package identity does not match its definition')
    if (definition.digest !== await contentDigest(definition)) {
      throw new CatalogError('digest-conflict', 'Rule definition digest does not match its content')
    }
  }
  const requirementIdentities = (content.requirementDefinitions ?? []).map((definition) => canonicalize({
    id: definition.id, packageId: definition.packageId, revision: definition.revision,
  }))
  const requirementDigests = (content.requirementDefinitions ?? []).map((definition) => definition.digest)
  if (new Set(requirementIdentities).size !== requirementIdentities.length ||
      new Set(requirementDigests).size !== requirementDigests.length) {
    throw validation('Requirement definition identities and digests must be unique')
  }
  const profileResolved = content.codeProfile?.verification === 'engineering-reviewed' &&
    content.codeProfile.jurisdiction !== null && content.codeProfile.projectDate !== null &&
    content.codeProfile.adoptedEdition !== null && content.codeProfile.evidence.length > 0
  const definitions = content.definitions.filter((definition) =>
    definition.verification === 'source-checked' && (definition.kind !== 'adopted-code' || profileResolved))
  const remaining = content.definitions.filter((definition) => !definitions.includes(definition))
  const submittedPlacement = content.placementDefinitions
  const placementDefinitions = submittedPlacement?.filter((definition) =>
    ['source-checked', 'engineering-reviewed'].includes(definition.verification) &&
    (definition.kind !== 'adopted-code' || profileResolved))
  const remainingPlacement = submittedPlacement?.filter((definition) => !placementDefinitions?.includes(definition))
  const submittedRequirements = content.requirementDefinitions
  const requirementDefinitions = submittedRequirements?.filter((definition) =>
    ['source-checked', 'engineering-reviewed'].includes(definition.verification) &&
    definition.sources.length > 0 && definition.sources.every((source) =>
      source.packageId === draft.packageId && ['source-checked', 'engineering-reviewed'].includes(source.verification)) &&
    (definition.kind !== 'adopted-code' || profileResolved))
  const remainingRequirements = submittedRequirements?.filter((definition) => !requirementDefinitions?.includes(definition))
  if (!definitions.length && !placementDefinitions?.length && !requirementDefinitions?.length && content.codeProfile === null) {
    throw validation('No publishable rule content is present')
  }
  return {
    content: ruleContent(definitions, content.codeProfile, placementDefinitions, requirementDefinitions),
    remainder: remaining.length || remainingPlacement?.length || remainingRequirements?.length
      ? ruleContent(remaining, content.codeProfile, remainingPlacement, remainingRequirements)
      : null,
    facts: [],
  }
}

async function preparePublication(store: CatalogStore, draft: PackageDraft, imported = false): Promise<PreparedPublication> {
  const prepared = draft.kind === 'catalog'
    ? await prepareCatalogPublication(store, draft)
    : await prepareRulePublication(draft)
  if (imported && prepared.remainder) {
    throw validation('Imported verification claims lack local publication evidence')
  }
  return prepared
}

async function sourceComparisons(published: PublishedPackage, facts: Fact[]): Promise<ReviewAttestation[]> {
  const rows: ReviewAttestation[] = []
  for (const fact of facts) {
    if (!fact.verifier || !fact.verifiedAt || !fact.reviewNote) throw validation('Source comparison evidence is incomplete')
    rows.push(reviewAttestationSchema.parse({
      id: randomUUID(), kind: published.kind, packageId: published.id, revision: published.revision,
      digest: published.digest, reviewer: fact.verifier, gate: 'G3',
      subjectDigest: await contentDigest(fact), decision: 'source-checked',
      scope: `Fact ${fact.id} revision ${fact.revision}`, at: fact.verifiedAt, note: fact.reviewNote,
    }))
  }
  return rows
}

function insertAttestation(db: DatabaseSync, attestation: ReviewAttestation) {
  db.prepare('INSERT INTO attestations(id,kind,packageId,revision,digest,reviewer,gate,subjectDigest,decision,scope,at,note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(attestation.id, attestation.kind, attestation.packageId, attestation.revision, attestation.digest,
      attestation.reviewer, attestation.gate, attestation.subjectDigest, attestation.decision,
      attestation.scope, attestation.at, attestation.note)
}

export class CatalogStore {
  readonly db: DatabaseSync
  readonly path: string
  private readonly sourcesPath: string | null

  constructor(path: string, db: DatabaseSync) {
    this.path = path
    this.db = db
    this.sourcesPath = path === ':memory:' ? null : path + '.sources'
  }

  createDraft(input: CreateDraftInput): PackageDraft {
    if (!['catalog', 'rules'].includes(input.kind)) throw validation('Draft kind is invalid')
    const packageId = required(input.packageId, 'Package ID', 100)
    if (!/^[a-z0-9][a-z0-9.-]{1,99}$/.test(packageId)) throw validation('Package ID is invalid')
    const actor = required(input.actor, 'Actor')
    const reason = required(input.reason, 'Reason', 1000)
    if (!Number.isSafeInteger(input.baseRevision) || input.baseRevision < 0) throw validation('Base revision is invalid')
    let content: DraftContent
    if (input.baseRevision === 0) {
      if (maximumRevision(this.db, input.kind, packageId) !== 0) {
        throw new CatalogError('revision-conflict', 'The package already has published revisions')
      }
      content = input.kind === 'catalog'
        ? { sources: [], models: [], compatibility: [] }
        : { definitions: [], codeProfile: null }
    } else {
      const base = this.getPackage(input.kind, packageId, input.baseRevision)
      content = base.kind === 'catalog'
        ? { sources: base.sources, models: base.models, compatibility: base.compatibility }
        : ruleContent(base.definitions, base.codeProfile, base.placementDefinitions, base.requirementDefinitions)
    }
    const now = new Date().toISOString()
    const draft: PackageDraft = {
      id: randomUUID(), kind: input.kind, packageId, baseRevision: input.baseRevision,
      revision: 1, content, updatedAt: now, updatedBy: actor, reason,
    }
    insertDraft(this.db, draft)
    insertAudit(this.db, actor, 'draft-create', `${input.kind}:${packageId}`, reason, { baseRevision: input.baseRevision })
    return draft
  }

  getDraft(id: string): PackageDraft {
    const row = this.db.prepare('SELECT * FROM drafts WHERE id=?').get(id) as unknown as DraftRow | undefined
    if (!row) throw new CatalogError('not-found', 'Draft not-found')
    return draftFromRow(row)
  }

  listDrafts(): PackageDraft[] {
    const rows = this.db.prepare('SELECT * FROM drafts ORDER BY updatedAt,id').all() as unknown as DraftRow[]
    return rows.map(draftFromRow)
  }

  updateDraft(id: string, expectedRevision: number, value: DraftContent, actor: string): PackageDraft {
    const draft = this.getDraft(id)
    if (draft.revision !== expectedRevision) throw new CatalogError('revision-conflict', 'Draft revision-conflict')
    let content: DraftContent
    try {
      content = normalizeDraftContent(draft.kind, value, draft.content)
    } catch (error) {
      if (error instanceof CatalogError) throw error
      throw validation('Draft content validation failed')
    }
    const updatedAt = new Date().toISOString()
    const result = this.db.prepare('UPDATE drafts SET revision=?,content=?,updatedAt=?,updatedBy=? WHERE id=? AND revision=?')
      .run(expectedRevision + 1, JSON.stringify(content), updatedAt, required(actor, 'Actor'), id, expectedRevision)
    if (result.changes !== 1) throw new CatalogError('revision-conflict', 'Draft revision-conflict')
    return this.getDraft(id)
  }

  verifyDraftFact(id: string, expectedRevision: number, factId: string, verifier: string, note: string): PackageDraft {
    const draft = this.getDraft(id)
    if (draft.revision !== expectedRevision) throw new CatalogError('revision-conflict', 'Draft revision-conflict')
    if (draft.kind !== 'catalog') throw validation('Only catalog facts can be source compared here')
    const content = structuredClone(draft.content) as CatalogDraftContent
    let found = false
    for (const model of content.models) {
      const fact = model.facts.find((candidate) => candidate.id === factId)
      if (!fact) continue
      if (!completeFact(fact)) throw validation('Incomplete facts cannot be source checked')
      fact.verification = 'source-checked'
      fact.verifier = required(verifier, 'Verifier')
      fact.verifiedAt = new Date().toISOString()
      fact.reviewNote = required(note, 'Source comparison note', 1000)
      model.verification = modelVerification(model)
      found = true
    }
    if (!found) throw new CatalogError('not-found', 'Draft fact not-found')
    catalogDraftContentSchema.parse(content)
    const result = this.db.prepare('UPDATE drafts SET revision=?,content=?,updatedAt=?,updatedBy=? WHERE id=? AND revision=?')
      .run(expectedRevision + 1, JSON.stringify(content), new Date().toISOString(), verifier.trim(), id, expectedRevision)
    if (result.changes !== 1) throw new CatalogError('revision-conflict', 'Draft revision-conflict')
    return this.getDraft(id)
  }

  getPackage(kind: PackageKind, id: string, revision: number): PublishedPackage {
    const row = this.db.prepare('SELECT kind,content FROM packages WHERE kind=? AND id=? AND revision=?').get(kind, id, revision) as
      | { kind: PackageKind; content: string }
      | undefined
    if (!row) throw new CatalogError('not-found', 'Package not-found')
    return packageFromRow(row)
  }

  listPackages(kind?: PackageKind) {
    const rows = kind
      ? this.db.prepare('SELECT kind,id,revision,digest,createdAt,createdBy,rollbackOf FROM packages WHERE kind=? ORDER BY id,revision').all(kind)
      : this.db.prepare('SELECT kind,id,revision,digest,createdAt,createdBy,rollbackOf FROM packages ORDER BY kind,id,revision').all()
    return rows
  }

  async publishDraft(id: string, expectedRevision: number, actor: string, reason: string): Promise<PublishedPackage> {
    const draft = this.getDraft(id)
    if (draft.revision !== expectedRevision) throw new CatalogError('revision-conflict', 'Draft revision-conflict')
    const prepared = await preparePublication(this, draft)
    const envelope = {
      kind: draft.kind,
      id: draft.packageId,
      revision: draft.baseRevision + 1,
      ...prepared.content,
      createdAt: new Date().toISOString(),
      createdBy: required(actor, 'Actor'),
      reason: required(reason, 'Publication reason', 1000),
      rollbackOf: null,
    }
    const digest = await contentDigest(envelope)
    const published = (draft.kind === 'catalog'
      ? catalogPackageSchema.parse({ ...envelope, digest })
      : rulePackageSchema.parse({ ...envelope, digest })) as PublishedPackage
    const comparisons = await sourceComparisons(published, prepared.facts)
    return transaction(this.db, () => {
      const current = this.getDraft(id)
      if (current.revision !== expectedRevision || current.baseRevision !== draft.baseRevision ||
          canonicalize(current.content) !== canonicalize(draft.content) ||
          maximumRevision(this.db, draft.kind, draft.packageId) !== draft.baseRevision) {
        throw new CatalogError('revision-conflict', 'revision-conflict: Draft or package base changed during publication')
      }
      if (published.kind === 'catalog') assertSourceAttachments(this, published.sources)
      insertPackage(this.db, published)
      for (const comparison of comparisons) insertAttestation(this.db, comparison)
      const removed = this.db.prepare('DELETE FROM drafts WHERE id=? AND revision=?').run(id, expectedRevision)
      if (removed.changes !== 1) throw new CatalogError('revision-conflict', 'Draft revision-conflict')
      if (prepared.remainder) {
        insertDraft(this.db, {
          id: randomUUID(), kind: draft.kind, packageId: draft.packageId, baseRevision: published.revision,
          revision: 1, content: prepared.remainder, updatedAt: new Date().toISOString(), updatedBy: actor,
          reason: 'Unpublished capabilities require further evidence',
        })
      }
      insertAudit(this.db, actor, 'publish', `${draft.kind}:${draft.packageId}:${published.revision}`, reason,
        { digest: published.digest })
      return published
    })
  }

  async importPackage(input: PublishedPackage): Promise<PublishedPackage> {
    let published: PublishedPackage
    try {
      const value = input as { kind?: PackageKind }
      published = value.kind === 'catalog' ? catalogPackageSchema.parse(input) : rulePackageSchema.parse(input)
    } catch {
      throw validation('Imported package validation failed')
    }
    if (published.digest !== await contentDigest(published)) {
      throw new CatalogError('digest-conflict', 'Imported package digest-conflict')
    }
    const existing = this.db.prepare('SELECT kind,content FROM packages WHERE kind=? AND id=? AND revision=?')
      .get(published.kind, published.id, published.revision) as { kind: PackageKind; content: string } | undefined
    if (existing) {
      const stored = packageFromRow(existing)
      if (stored.digest !== published.digest) throw new CatalogError('digest-conflict', 'Package identity digest-conflict')
      return stored
    }
    const content: DraftContent = published.kind === 'catalog'
      ? { sources: published.sources, models: published.models, compatibility: published.compatibility }
      : ruleContent(published.definitions, published.codeProfile, published.placementDefinitions, published.requirementDefinitions)
    const draft: PackageDraft = {
      id: randomUUID(), kind: published.kind, packageId: published.id, baseRevision: published.revision - 1,
      revision: 1, content, updatedAt: published.createdAt, updatedBy: published.createdBy, reason: published.reason,
    }
    let prepared: PreparedPublication
    try {
      prepared = await preparePublication(this, draft, true)
    } catch (error) {
      if (error instanceof CatalogError && ['validation-failed', 'source-unavailable'].includes(error.code)) {
        insertDraft(this.db, {
          ...draft, id: randomUUID(), baseRevision: maximumRevision(this.db, published.kind, published.id),
          updatedAt: new Date().toISOString(), reason: 'Imported package requires evidence review',
        })
      }
      throw error
    }
    const comparisons = await sourceComparisons(published, prepared.facts)
    return transaction(this.db, () => {
      const conflict = this.db.prepare('SELECT digest FROM packages WHERE kind=? AND id=? AND revision=?')
        .get(published.kind, published.id, published.revision)
      if (conflict) throw new CatalogError('digest-conflict', 'Package identity changed during import')
      if (published.kind === 'catalog') assertSourceAttachments(this, published.sources)
      insertPackage(this.db, published)
      for (const comparison of comparisons) insertAttestation(this.db, comparison)
      insertAudit(this.db, published.createdBy, 'import', `${published.kind}:${published.id}:${published.revision}`,
        published.reason, { digest: published.digest })
      return published
    })
  }

  async rollbackPackage(input: { kind: PackageKind; packageId: string; targetRevision: number; actor: string; reason: string }): Promise<PublishedPackage> {
    const target = this.getPackage(input.kind, input.packageId, input.targetRevision)
    const latest = maximumRevision(this.db, input.kind, input.packageId)
    const content: DraftContent = target.kind === 'catalog'
      ? { sources: target.sources, models: target.models, compatibility: target.compatibility }
      : ruleContent(target.definitions, target.codeProfile, target.placementDefinitions, target.requirementDefinitions)
    const draft: PackageDraft = {
      id: randomUUID(), kind: target.kind, packageId: target.id, baseRevision: latest,
      revision: 1, content, updatedAt: new Date().toISOString(), updatedBy: input.actor, reason: input.reason,
    }
    const prepared = await preparePublication(this, draft, true)
    const envelope = {
      kind: target.kind,
      id: target.id,
      revision: latest + 1,
      ...prepared.content,
      createdAt: new Date().toISOString(),
      createdBy: required(input.actor, 'Actor'),
      reason: required(input.reason, 'Rollback reason', 1000),
      rollbackOf: input.targetRevision,
    }
    const digest = await contentDigest(envelope)
    const published = (target.kind === 'catalog'
      ? catalogPackageSchema.parse({ ...envelope, digest })
      : rulePackageSchema.parse({ ...envelope, digest })) as PublishedPackage
    return transaction(this.db, () => {
      if (maximumRevision(this.db, input.kind, input.packageId) !== latest) {
        throw new CatalogError('revision-conflict', 'Package changed during rollback')
      }
      if (published.kind === 'catalog') assertSourceAttachments(this, published.sources)
      insertPackage(this.db, published)
      insertAudit(this.db, input.actor, 'rollback', `${target.kind}:${target.id}:${published.revision}`, input.reason,
        { targetRevision: input.targetRevision, digest: published.digest })
      return published
    })
  }

  attestPackage(input: AttestPackageInput): ReviewAttestation {
    const published = this.getPackage(input.kind, input.packageId, input.revision)
    if (published.digest !== input.digest || published.digest !== input.subjectDigest) {
      throw new CatalogError('digest-conflict', 'Attestation digest-conflict')
    }
    const attestation = reviewAttestationSchema.parse({
      ...input,
      id: randomUUID(),
      gate: input.gate ?? 'G4',
      at: new Date().toISOString(),
    })
    return transaction(this.db, () => {
      insertAttestation(this.db, attestation)
      insertAudit(this.db, input.reviewer, 'attest', `${input.kind}:${input.packageId}:${input.revision}`,
        input.note, { gate: attestation.gate, digest: attestation.digest, scope: attestation.scope })
      return attestation
    })
  }

  listAttestations(kind: PackageKind, packageId: string, revision: number, gate: 'G3' | 'G4' = 'G4'): ReviewAttestation[] {
    const rows = this.db.prepare('SELECT * FROM attestations WHERE kind=? AND packageId=? AND revision=? AND gate=? ORDER BY at,id')
      .all(kind, packageId, revision, gate)
    return rows.map((row) => reviewAttestationSchema.parse(row))
  }

  integrity(): 'ok' {
    try {
      checkVersionOne(this.db)
      return 'ok'
    } catch (error) {
      throw storageFailure(error)
    }
  }

  close() {
    this.db.close()
  }

  private get(id: string): Attachment {
    const row = this.db.prepare('SELECT * FROM attachments WHERE id=?').get(id) as unknown as Attachment | undefined
    if (!row) throw new CatalogError('not-found', 'Attachment not found')
    return row
  }

  private pathFor(attachment: Attachment): string {
    if (!this.sourcesPath) throw new CatalogError('source-unavailable', 'In-memory catalogs have no file attachments')
    if (!uuidPattern.test(attachment.id) || attachment.fileName !== attachment.id + '.pdf') {
      throw new CatalogError('validation-failed', 'Attachment identity or filename is invalid')
    }
    return join(this.sourcesPath, attachment.fileName)
  }

  attachmentPath(id: string): string {
    return this.pathFor(this.get(id))
  }

  listAttachments(): Attachment[] {
    return this.db.prepare('SELECT * FROM attachments ORDER BY createdAt,id').all() as unknown as Attachment[]
  }

  recoverAttachments() {
    if (!this.sourcesPath) return
    try {
      const rows = this.db.prepare("SELECT * FROM attachments WHERE state IN ('staging','unavailable')").all() as unknown as Attachment[]
      for (const row of rows) {
        let ready = false
        try {
          const path = this.pathFor(row)
          if (statSync(path).size === row.byteCount) {
            const bytes = readFileSync(path)
            ready = bytes.length === row.byteCount && createHash('sha256').update(bytes).digest('hex') === row.sha256
          }
        } catch {
          ready = false
        }
        const state = ready ? 'ready' : 'unavailable'
        if (row.state !== state) {
          this.db.prepare("UPDATE attachments SET state=? WHERE id=? AND state IN ('staging','unavailable')").run(state, row.id)
        }
      }
    } catch (error) {
      throw storageFailure(error)
    }
  }

  async stageAttachment(input: StageAttachmentInput): Promise<Attachment> {
    const sourceId = typeof input.sourceId === 'string' ? input.sourceId.trim() : ''
    const mediaType = input.mediaType ?? 'application/pdf'
    const bytes = input.bytes instanceof Uint8Array ? Buffer.from(input.bytes) : Buffer.alloc(0)
    if (!sourceId || sourceId.length > 160) {
      throw new CatalogError('validation-failed', 'A valid source ID is required')
    }
    if (mediaType !== 'application/pdf') {
      throw new CatalogError('validation-failed', 'PDF validation requires application/pdf')
    }
    if (bytes.length === 0 || bytes.length > maximumAttachmentBytes) {
      throw new CatalogError('validation-failed', 'PDF attachment size must be between 1 byte and 16 MiB')
    }
    if (bytes.length < pdfSignature.length || !bytes.subarray(0, pdfSignature.length).equals(pdfSignature)) {
      throw new CatalogError('validation-failed', 'Attachment does not have a PDF signature')
    }
    if (!this.sourcesPath) throw new CatalogError('source-unavailable', 'In-memory catalogs have no file attachments')

    const id = randomUUID()
    const fileName = id + '.pdf'
    const pending = join(this.sourcesPath, id + '.pending')
    const final = join(this.sourcesPath, fileName)
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    const createdAt = new Date().toISOString()
    try {
      mkdirSync(this.sourcesPath, { recursive: true, mode: 0o700 })
      writeFileSync(pending, bytes, { flag: 'wx', mode: 0o600 })
      this.db.prepare('INSERT INTO attachments(id,sourceId,state,fileName,sha256,byteCount,mediaType,createdAt) VALUES(?,?,?,?,?,?,?,?)')
        .run(id, sourceId, 'staging', fileName, sha256, bytes.length, mediaType, createdAt)
      renameSync(pending, final)
      this.db.exec('BEGIN IMMEDIATE')
      try {
        const result = this.db.prepare("UPDATE attachments SET state='ready' WHERE id=? AND state='staging'").run(id)
        if (result.changes !== 1) throw new CatalogError('revision-conflict', 'Attachment staging state changed')
        this.db.exec('COMMIT')
      } catch (error) {
        if (this.db.isTransaction) this.db.exec('ROLLBACK')
        throw error
      }
      return this.get(id)
    } catch (error) {
      throw storageFailure(error)
    }
  }
}

export function openCatalog(path: string): CatalogStore {
  let db: DatabaseSync | undefined
  try {
    db = new DatabaseSync(path)
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON;')
    checkIntegrity(db)
    const version = db.prepare('PRAGMA user_version').get()?.user_version
    if (version !== 0 && version !== 1) throw new CatalogError('storage-unavailable', 'Unsupported catalog user version')
    if (version === 0) initialize(db)
    checkVersionOne(db)
    ensureImmutability(db)
    if (path !== ':memory:') mkdirSync(path + '.sources', { recursive: true, mode: 0o700 })
    const store = new CatalogStore(path, db)
    store.recoverAttachments()
    return store
  } catch (error) {
    db?.close()
    throw storageFailure(error)
  }
}

export function checkCatalog(path: string): void {
  let db: DatabaseSync | undefined
  try {
    db = new DatabaseSync(path, { readOnly: true })
    db.exec('PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON;')
    checkVersionOne(db)
  } catch (error) {
    throw storageFailure(error)
  } finally {
    db?.close()
  }
}
