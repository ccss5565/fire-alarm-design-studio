import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import { modelGate, sourceDocumentSchema } from '../shared/catalog.ts'
import { coverageSchema } from '../shared/coverage.ts'
import { CatalogError, type CatalogStore, type PackageKind } from './catalog.ts'

const catalogErrors = {
  unauthenticated: 401,
  forbidden: 403,
  'not-found': 404,
  method: 405,
  'revision-conflict': 409,
  'digest-conflict': 409,
  'validation-failed': 400,
  'source-too-large': 413,
  'content-type': 415,
  'lease-required': 423,
  'rate-limited': 429,
  'source-unavailable': 503,
  'storage-unavailable': 503,
} as const

type ErrorCode = keyof typeof catalogErrors
type Actor = { id: string; role: string }
export type CatalogRateLimits = Map<string, { start: number; count: number }>

export type CatalogComparisonInput = {
  projectId: string
  projectRevision: number
  kind: PackageKind
  packageId: string
  fromRevision: number
  toRevision: number
}

export interface CatalogContext {
  url: string
  actor: Actor
  current: () => Actor | undefined
  store: CatalogStore | null
  failure: string | null
  audit: (actor: string, event: string, subject?: string, detail?: string) => void
  clock: () => number
  limits: CatalogRateLimits
  compare: (input: CatalogComparisonInput) => Promise<unknown>
}

class RouteError extends Error {
  readonly code: ErrorCode

  constructor(code: ErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

const messages: Record<ErrorCode, string> = {
  unauthenticated: 'Authentication is required.',
  forbidden: 'This account or request is not authorized for the catalog operation.',
  'not-found': 'The requested catalog resource was not found.',
  method: 'The catalog resource does not support this method.',
  'revision-conflict': 'The draft or package revision conflicts with current catalog state.',
  'digest-conflict': 'The supplied content or identity does not match its recorded digest.',
  'validation-failed': 'The catalog request or evidence is invalid.',
  'source-too-large': 'The source request or PDF exceeds its permitted size.',
  'content-type': 'Catalog mutations require Content-Type: application/json.',
  'lease-required': 'The required editing lease is not held.',
  'rate-limited': 'The account has reached 60 accepted catalog mutations in this minute.',
  'source-unavailable': 'The required verified source bytes are unavailable.',
  'storage-unavailable': 'Catalog storage or its integrity check is unavailable.',
}

function send(res: ServerResponse, status: number, body: unknown = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(body))
}

export function sendCatalogError(res: ServerResponse, code: ErrorCode) {
  send(res, catalogErrors[code], { error: { code, message: messages[code] } })
}

function reject(code: ErrorCode): never {
  throw new RouteError(code, messages[code])
}

const identifier = z.string().uuid()
const reason = z.string().trim().min(1).max(1000)
const revision = z.int().positive()
const digest = z.string().regex(/^[a-f0-9]{64}$/)
const createSchema = z.strictObject({
  kind: z.enum(['catalog', 'rules']),
  packageId: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,99}$/),
  baseRevision: z.int().nonnegative(),
  reason,
})
const updateSchema = z.strictObject({ revision, content: z.unknown() })
const verifySchema = z.strictObject({
  revision,
  factId: z.string().trim().min(1).max(160),
  verifier: z.string().trim().min(1).max(240),
  note: z.string().trim().min(1).max(1000),
})
const publishSchema = z.strictObject({ revision, reason })
const rollbackSchema = z.strictObject({ reason })
const attestationSchema = z.strictObject({
  digest,
  reviewer: z.string().trim().min(1).max(240),
  subjectDigest: digest,
  scope: z.string().trim().min(1).max(500),
  decision: z.string().trim().min(1).max(160),
  note: z.string().trim().min(1).max(1000),
  gate: z.enum(['G3', 'G4']).optional(),
})
const sourceSchema = z.strictObject({ source: sourceDocumentSchema, pdfBase64: z.string().optional() })
const comparisonSchema = z.strictObject({
  projectId: identifier,
  projectRevision: revision,
  kind: z.enum(['catalog', 'rules']),
  packageId: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,99}$/),
  fromRevision: revision,
  toRevision: revision,
})

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success) reject('validation-failed')
  return result.data
}

async function jsonBody(req: IncomingMessage, maximum: number, source: boolean) {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const bytes = Buffer.from(chunk)
    size += bytes.length
    if (size > maximum) reject(source ? 'source-too-large' : 'validation-failed')
    chunks.push(bytes)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
  } catch {
    reject('validation-failed')
  }
}

function method(req: IncomingMessage, expected: string) {
  if (req.method !== expected) reject('method')
}

function administrator(context: CatalogContext) {
  if (context.actor.role !== 'Admin') reject('forbidden')
}

function store(context: CatalogContext): CatalogStore {
  if (!context.store) reject('storage-unavailable')
  return context.store
}

function acceptMutation(context: CatalogContext) {
  const now = context.clock()
  for (const [account, window] of context.limits) {
    if (now - window.start >= 60000) context.limits.delete(account)
  }
  const current = context.limits.get(context.actor.id)
  if (current && current.count >= 60) reject('rate-limited')
  if (current) current.count++
  else context.limits.set(context.actor.id, { start: now, count: 1 })
  const actor = context.current()
  if (!actor || actor.id !== context.actor.id) reject('unauthenticated')
  if (actor.role !== 'Admin') reject('forbidden')
}

async function mutationBody(req: IncomingMessage, context: CatalogContext, source = false) {
  administrator(context)
  if (req.headers.origin !== context.url) reject('forbidden')
  if (req.headers['content-type'] !== 'application/json') reject('content-type')
  store(context)
  const body = await jsonBody(req, source ? 23 * 1024 * 1024 : 2 * 1024 * 1024, source)
  acceptMutation(context)
  return body
}

function packageRoute(raw: string) {
  return /^\/api\/v1\/catalog\/packages\/(catalog|rules)\/([a-z0-9][a-z0-9.-]{1,99})\/([1-9][0-9]*)$/.exec(raw)
}

function audit(context: CatalogContext, event: string, subject: string, detail: object) {
  context.audit(context.actor.id, event, subject, JSON.stringify(detail))
}

async function coverage(context: CatalogContext) {
  const research = coverageSchema.parse(JSON.parse(await readFile(resolve('dist', 'coverage.json'), 'utf8')))
  const capabilities = []
  if (context.store) {
    const summaries = context.store.listPackages('catalog') as Array<{ id: string; revision: number }>
    const latest = new Map<string, number>()
    for (const summary of summaries) latest.set(summary.id, Math.max(latest.get(summary.id) ?? 0, summary.revision))
    for (const [id, packageRevision] of latest) {
      const published = context.store.getPackage('catalog', id, packageRevision)
      if (published.kind !== 'catalog') continue
      for (const model of published.models) {
        const gate = modelGate(model, model.factIds)
        if (gate < 2) continue
        capabilities.push({
          packageId: id,
          packageRevision,
          packageDigest: published.digest,
          modelId: model.id,
          modelRevision: model.revision,
          manufacturer: model.manufacturer,
          model: model.model,
          deviceClass: model.deviceClass,
          gate,
          verification: model.verification,
        })
      }
    }
  }
  return { ...research, capabilities }
}

async function source(context: CatalogContext, body: unknown) {
  const input = parse(sourceSchema, body)
  if (!input.pdfBase64) {
    audit(context, 'Catalog source reference prepared', input.source.id, { sourceId: input.source.id })
    return { source: input.source, attachment: null }
  }
  const encoded = input.pdfBase64
  if (encoded.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) reject('validation-failed')
  const bytes = Buffer.from(encoded, 'base64')
  if (bytes.toString('base64') !== encoded) reject('validation-failed')
  if (bytes.length > 16 * 1024 * 1024) reject('source-too-large')
  if (input.source.attachmentId !== null || input.source.mediaType !== 'application/pdf' ||
      input.source.originalSha256 === null || input.source.byteCount === null) reject('validation-failed')
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  if (sha256 !== input.source.originalSha256 || bytes.length !== input.source.byteCount) reject('digest-conflict')
  const attachment = await store(context).stageAttachment({ sourceId: input.source.id, bytes })
  const prepared = { ...input.source, attachmentId: attachment.id }
  audit(context, 'Catalog source attachment staged', attachment.id, {
    sourceId: attachment.sourceId, attachmentId: attachment.id, digest: attachment.sha256,
  })
  return { source: prepared, attachment }
}

export async function handleCatalog(
  req: IncomingMessage,
  res: ServerResponse,
  context: CatalogContext,
): Promise<boolean> {
  const raw = req.url?.split('?')[0] ?? ''
  try {
    if (req.headers.origin && req.headers.origin !== context.url) reject('forbidden')
    if (raw === '/api/v1/catalog/compare') {
      method(req, 'POST')
      if (req.headers.origin !== context.url) reject('forbidden')
      if (req.headers['content-type'] !== 'application/json') reject('content-type')
      const input = parse(comparisonSchema, await jsonBody(req, 4096, false))
      return send(res, 200, await context.compare(input)), true
    }
    if (raw === '/api/v1/catalog/status') {
      method(req, 'GET')
      let available = context.store !== null
      if (context.store) {
        try {
          context.store.integrity()
        } catch {
          available = false
        }
      }
      return send(res, 200, {
        available,
        integrity: available ? 'ok' : 'unavailable',
        lastCheck: new Date(context.clock()).toISOString(),
        failure: available ? null : context.failure ?? messages['storage-unavailable'],
      }), true
    }
    if (raw === '/api/v1/catalog/coverage') {
      method(req, 'GET')
      return send(res, 200, await coverage(context)), true
    }
    if (raw === '/api/v1/catalog/packages') {
      method(req, 'GET')
      const query = new URL(req.url ?? raw, context.url).searchParams
      if ([...query.keys()].some((key) => key !== 'kind') || [...query.keys()].length > 1) reject('validation-failed')
      const kind = query.get('kind')
      if (kind !== null && kind !== 'catalog' && kind !== 'rules') reject('validation-failed')
      return send(res, 200, store(context).listPackages(kind as PackageKind | null ?? undefined)), true
    }
    const placementEvidence = /^(\/api\/v1\/catalog\/packages\/rules\/[a-z0-9][a-z0-9.-]{1,99}\/[1-9][0-9]*)\/placement-evidence$/.exec(raw)
    if (placementEvidence) {
      method(req, 'GET')
      const exact = packageRoute(placementEvidence[1])!
      const [, kind, id, revision] = exact
      const catalog = store(context)
      const published = catalog.getPackage(kind as PackageKind, id, Number(revision))
      if (published.kind !== 'rules' || !published.placementDefinitions?.length) reject('not-found')
      return send(res, 200, {
        package: published,
        comparisons: catalog.listAttestations('rules', id, Number(revision), 'G3'),
        reviews: catalog.listAttestations('rules', id, Number(revision), 'G4'),
      }), true
    }
    const exactPackage = packageRoute(raw)
    if (exactPackage) {
      method(req, 'GET')
      const [, kind, id, revision] = exactPackage
      return send(res, 200, store(context).getPackage(kind as PackageKind, id, Number(revision))), true
    }
    if (raw === '/api/v1/catalog/sources') {
      method(req, 'POST')
      return send(res, 200, await source(context, await mutationBody(req, context, true))), true
    }
    if (raw === '/api/v1/catalog/drafts') {
      method(req, 'POST')
      const input = parse(createSchema, await mutationBody(req, context))
      const draft = store(context).createDraft({ ...input, actor: context.actor.id })
      audit(context, 'Catalog draft created', draft.id, { kind: draft.kind, packageId: draft.packageId, baseRevision: draft.baseRevision })
      return send(res, 200, draft), true
    }
    if (raw === '/api/v1/catalog/packages/import') {
      method(req, 'POST')
      const input = await mutationBody(req, context)
      const published = await store(context).importPackage(input as Parameters<CatalogStore['importPackage']>[0])
      audit(context, 'Catalog package imported', `${published.kind}:${published.id}:${published.revision}`, { digest: published.digest })
      return send(res, 200, published), true
    }
    const draft = /^\/api\/v1\/catalog\/drafts\/([a-f0-9-]{36})$/.exec(raw)
    if (draft) {
      const id = parse(identifier, draft[1])
      if (req.method === 'GET') {
        administrator(context)
        return send(res, 200, store(context).getDraft(id)), true
      }
      method(req, 'PUT')
      const input = parse(updateSchema, await mutationBody(req, context))
      const updated = store(context).updateDraft(id, input.revision, input.content as Parameters<CatalogStore['updateDraft']>[2], context.actor.id)
      audit(context, 'Catalog draft updated', id, { revision: updated.revision })
      return send(res, 200, updated), true
    }
    const verify = /^\/api\/v1\/catalog\/drafts\/([a-f0-9-]{36})\/verify$/.exec(raw)
    if (verify) {
      method(req, 'POST')
      const id = parse(identifier, verify[1])
      const input = parse(verifySchema, await mutationBody(req, context))
      const updated = store(context).verifyDraftFact(id, input.revision, input.factId, input.verifier, input.note)
      audit(context, 'Catalog fact comparison recorded', id, { factId: input.factId, revision: updated.revision })
      return send(res, 200, updated), true
    }
    const publish = /^\/api\/v1\/catalog\/drafts\/([a-f0-9-]{36})\/publish$/.exec(raw)
    if (publish) {
      method(req, 'POST')
      const id = parse(identifier, publish[1])
      const input = parse(publishSchema, await mutationBody(req, context))
      const published = await store(context).publishDraft(id, input.revision, context.actor.id, input.reason)
      audit(context, 'Catalog package published', `${published.kind}:${published.id}:${published.revision}`, { digest: published.digest })
      return send(res, 200, published), true
    }
    const attachment = /^\/api\/v1\/catalog\/attachments\/([a-f0-9-]{36})$/.exec(raw)
    if (attachment) {
      method(req, 'GET')
      administrator(context)
      const id = parse(identifier, attachment[1])
      const catalog = store(context)
      const metadata = catalog.listAttachments().find((candidate) => candidate.id === id)
      if (!metadata) reject('not-found')
      if (metadata.state !== 'ready') reject('source-unavailable')
      const bytes = await readFile(catalog.attachmentPath(id))
      if (bytes.length !== metadata.byteCount || createHash('sha256').update(bytes).digest('hex') !== metadata.sha256 ||
          !bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) reject('source-unavailable')
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${id}.pdf"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      res.end(bytes)
      return true
    }
    const history = /^(\/api\/v1\/catalog\/packages\/(?:catalog|rules)\/[a-z0-9][a-z0-9.-]{1,99}\/[1-9][0-9]*)\/attestations$/.exec(raw)
    if (history) {
      const exact = packageRoute(history[1])!
      const [, kind, id, revision] = exact
      if (req.method === 'GET') {
        administrator(context)
        const catalog = store(context)
        catalog.getPackage(kind as PackageKind, id, Number(revision))
        return send(res, 200, {
          comparisons: catalog.listAttestations(kind as PackageKind, id, Number(revision), 'G3'),
          reviews: catalog.listAttestations(kind as PackageKind, id, Number(revision), 'G4'),
        }), true
      }
      method(req, 'POST')
      const input = parse(attestationSchema, await mutationBody(req, context))
      const attestation = store(context).attestPackage({
        ...input, kind: kind as PackageKind, packageId: id, revision: Number(revision),
      })
      audit(context, 'Catalog review attestation recorded', attestation.id, {
        gate: attestation.gate, digest: attestation.digest, packageRevision: attestation.revision,
      })
      return send(res, 200, attestation), true
    }
    const rollback = /^(\/api\/v1\/catalog\/packages\/(?:catalog|rules)\/[a-z0-9][a-z0-9.-]{1,99}\/[1-9][0-9]*)\/rollback$/.exec(raw)
    if (rollback) {
      method(req, 'POST')
      const exact = packageRoute(rollback[1])!
      const [, kind, id, targetRevision] = exact
      const input = parse(rollbackSchema, await mutationBody(req, context))
      const published = await store(context).rollbackPackage({
        kind: kind as PackageKind, packageId: id, targetRevision: Number(targetRevision),
        actor: context.actor.id, reason: input.reason,
      })
      audit(context, 'Catalog package rolled back', `${published.kind}:${published.id}:${published.revision}`, {
        targetRevision: Number(targetRevision), digest: published.digest,
      })
      return send(res, 200, published), true
    }
    return false
  } catch (error) {
    if (error instanceof RouteError) return sendCatalogError(res, error.code), true
    if (error instanceof CatalogError) return sendCatalogError(res, error.code), true
    return sendCatalogError(res, 'storage-unavailable'), true
  }
}
