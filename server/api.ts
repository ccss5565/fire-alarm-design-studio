import { archives, backupSettings } from './archives.ts'
import { accounts } from './accounts.ts'
import { editorHash, editorLeases } from './leases.ts'
import { settings, preferences } from './profile.ts'
import { createServer, type RequestListener } from 'node:http'
import { createServer as createTLS } from 'node:https'
import { officeOptions, privateHost, type Office } from './office.ts'
import { DatabaseSync } from 'node:sqlite'
import { readFile } from 'node:fs/promises'
import { resolve, extname, dirname, join } from 'node:path'
import { once } from 'node:events'
import { z } from 'zod'
import { projectSchema, storedProjectSchema, uid, type Source } from '../shared/design.ts'
import { canonicalize, contentDigest } from '../shared/canonical.ts'
import { verifyEngineeringIntegrity, type Engineering } from '../shared/engineering.ts'
import { reproduceCalculationRun } from '../shared/savedCalculations.ts'
import { verifyRoomConfirmations } from '../shared/placement.ts'
import { buildProjectUpgrade, comparePackageRevisions } from '../shared/upgrades.ts'
import { CatalogError, openCatalog, type CatalogStore } from './catalog.ts'
import { handleCatalog, sendCatalogError, type CatalogRateLimits } from './catalogApi.ts'
import {
  validateEngineeringTransition,
  validateEquipmentAcceptance,
  validatePlacementAcceptance,
  validateSurveyAcceptance,
  type EngineeringCatalog,
} from './engineering.ts'
import { equipmentIntentSchema } from '../shared/equipment.ts'
import { placementEquipmentIntentSchema } from '../shared/placementEquipment.ts'
import { generationIntentSchema } from '../shared/generationAcceptance.ts'
import { validateGenerationAcceptance } from './generation.ts'
import { validatePlacementEquipmentAcceptance } from './placementEquipment.ts'
import { surveyIntentSchema } from '../shared/survey.ts'
import {
  AcceptanceConflictError,
  AcceptanceLedger,
  acceptanceIntentDigest,
} from './acceptanceLedger.ts'

const upgradeIntent = z.strictObject({
  kind: z.enum(['catalog', 'rules']),
  packageId: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,99}$/),
  fromRevision: z.int().positive(),
  toRevision: z.int().positive(),
  fromDigest: z.string().regex(/^[a-f0-9]{64}$/),
  toDigest: z.string().regex(/^[a-f0-9]{64}$/),
})
const placementIntent = z.strictObject({
  decisionId: z.uuid(),
  proposalId: z.string().trim().min(1).max(160),
  baseRevision: z.int().positive(),
  inputDigest: z.string().regex(/^[a-f0-9]{64}$/),
  decisionDigest: z.string().regex(/^[a-f0-9]{64}$/),
})
const command = z.strictObject({
  revision: z.int().nonnegative(),
  project: projectSchema,
  upgrade: upgradeIntent.optional(),
  placement: placementIntent.optional(),
  equipment: equipmentIntentSchema.optional(),
  placementEquipment: placementEquipmentIntentSchema.optional(),
  generation: generationIntentSchema.optional(),
  survey: surveyIntentSchema.optional(),
}).superRefine((input, context) => {
  if ([input.upgrade, input.placement, input.equipment, input.placementEquipment, input.generation, input.survey].filter(Boolean).length > 1) {
    context.addIssue({ code: 'custom', message: 'A project save permits at most one engineering command' })
  }
})

function engineeringAuthorityFields(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { catalogPackages: [], rulePackages: [], selections: [], placementDecisions: [] }
  }
  const engineering = value as Record<string, unknown>
  return {
    catalogPackages: engineering.catalogPackages ?? [],
    rulePackages: engineering.rulePackages ?? [],
    selections: engineering.selections ?? [],
    placementDecisions: engineering.placementDecisions ?? [],
  }
}

function comparableUpgrade(project: import('../shared/design.ts').Project, historicalRuns: number) {
  const { engineering: value, ...drawing } = project
  const engineering = value as Engineering | undefined
  if (!engineering) return JSON.stringify(drawing)
  return JSON.stringify(drawing) + canonicalize({
    ...engineering,
    calculationRuns: engineering.calculationRuns.map((envelope, index) => index < historicalRuns
      ? envelope
      : {
          digest: 'appended-upgrade-run',
          content: { ...envelope.content, runId: `appended-${index}`, createdAt: 'appended-at-acceptance' },
        }),
  })
}

const historicalIntegrityCodes = new Set([
  'engineering-schema-invalid',
  'snapshot-digest-mismatch',
  'input-digest-mismatch',
  'unsupported-operation-version',
  'replay-mismatch',
])
const knownEngineeringValidationMessages = new Set([
  'Only Room routes can carry geometry confirmation.',
  'Room geometry confirmation does not match the current polygon.',
  'Room geometry confirmation must be attributed to the authenticated actor.',
  'Submitted generation does not match the independently reconstructed candidate.',
])

function engineeringError(error: unknown) {
  let code: string
  if (error instanceof CatalogError) {
    code = error.code
  } else if (error instanceof Error && knownEngineeringValidationMessages.has(error.message)) {
    code = 'validation-failed'
  } else if (typeof error === 'object' && error && 'code' in error &&
      historicalIntegrityCodes.has(String(error.code))) {
    code = String(error.code)
  } else {
    throw error
  }
  const status = code === 'digest-conflict' || code === 'revision-conflict' || code === 'acceptance-conflict'
    ? 409
    : code === 'source-unavailable' || code === 'storage-unavailable'
      ? 503
      : 400
  return { status, body: { error: { code, message: 'Engineering evidence could not be validated.' } } }
}
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.gz': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
}
const limit = 24 * 1024 * 1024
async function startService(
  port: number,
  path: string,
  clock = Date.now,
  setupCode?: string,
  office?: Office,
  catalogPath?: string,
) {
  const tls = office && officeOptions(office)
  const scheme = office ? 'https://' : 'http://'
  const host = office?.host ?? '127.0.0.1'
  const db = new DatabaseSync(path)
  const version = db.prepare('PRAGMA user_version').get()?.user_version
  if (version !== 0 && version !== 1) {
    db.close()
    throw Error('Unsupported project database version. Restore a compatible copy.')
  }
  db.exec('PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000')
  if (version === 0)
    db.exec(`BEGIN IMMEDIATE;
CREATE TABLE projects(id TEXT, revision INTEGER, updated TEXT, snapshot TEXT NOT NULL, PRIMARY KEY(id,revision));
CREATE TABLE originals(project TEXT, id TEXT, data TEXT NOT NULL, PRIMARY KEY(project,id));
PRAGMA user_version=1; COMMIT;`)
  const latest = db.prepare(
    'SELECT revision,updated,snapshot FROM projects WHERE id=? ORDER BY revision DESC LIMIT 1',
  )
  const snapshot = db.prepare('SELECT revision,updated,snapshot FROM projects WHERE id=? AND revision=?')
  const list = db.prepare(`SELECT p.id,p.revision,p.updated,json_extract(p.snapshot,'$.name') name,
json_extract(p.snapshot,'$.work') work,json_extract(p.snapshot,'$.address') address,
json_array_length(p.snapshot,'$.floors') count
FROM projects p WHERE revision=(SELECT MAX(revision) FROM projects WHERE id=p.id) ORDER BY updated DESC`)
  const original = db.prepare('SELECT data FROM originals WHERE project=? AND id=?')
  const insert = db.prepare('INSERT INTO projects VALUES(?,?,?,?)')
  const addFile = db.prepare('INSERT INTO originals VALUES(?,?,?)')
  const historicalProjects = db.prepare(
    'SELECT snapshot FROM projects WHERE id=? AND revision<? ORDER BY revision DESC LIMIT 100',
  )
  function exactHistoricalRestore(id: string, revision: number, project: import('../shared/design.ts').Project) {
    for (const row of historicalProjects.iterate(id, revision)) {
      const stored = JSON.parse(String(row.snapshot))
      stored.sources = stored.sources.map((source: Source) => ({
        ...source,
        base64: original.get(id, source.id)?.data,
      }))
      if (JSON.stringify(storedProjectSchema.parse(stored)) === JSON.stringify(project)) return true
    }
    return false
  }
  const leases = editorLeases(db, path, clock)
  const auth = accounts(db, path, clock, setupCode)
  const acceptanceLedger = new AcceptanceLedger(db)
  acceptanceLedger.recoverInterrupted()
  db.exec(
    'CREATE TABLE IF NOT EXISTS coordination.sessions(project TEXT PRIMARY KEY, holder TEXT, session TEXT)',
  )
  function adjustLease(
    id: string,
    holder: string,
    verb: string,
    rev: number,
    previous: string | null,
    session: string,
    actor: string,
  ) {
    return auth.atomic(() => {
      if (!db.prepare('SELECT 1 FROM identity.online WHERE id=? AND expires>?').get(session, clock()))
        return 401
      const removed = db
        .prepare(
          `DELETE FROM coordination.leases WHERE project=? AND (expires<=? OR EXISTS (
      SELECT 1 FROM coordination.sessions s WHERE s.project=leases.project AND s.holder=leases.holder AND NOT EXISTS
      (SELECT 1 FROM identity.online WHERE id=s.session AND expires>?)
    ))`,
        )
        .run(id, clock(), clock())
      if (removed.changes) auth.audit('', 'Expired editor cleared', id)
      const status = leases.update(verb, id, holder, rev, previous)
      if (status === 200 && verb !== 'PUT') {
        if (verb === 'POST')
          db.prepare('INSERT OR REPLACE INTO coordination.sessions VALUES(?,?,?)').run(
            id,
            holder,
            session,
          )
        else db.prepare('DELETE FROM coordination.sessions WHERE project=? AND holder=?').run(id, holder)
        auth.audit(actor, verb === 'POST' ? 'Editor acquired' : 'Editor released', id)
      }
      return status
    })
  }
  db.exec(
    'CREATE TABLE IF NOT EXISTS identity.drafts(account TEXT,project TEXT,base INTEGER,updated TEXT,holder TEXT,sequence INTEGER,content TEXT,PRIMARY KEY(account,project))',
  )
  db.prepare('DELETE FROM identity.drafts WHERE updated<?').run(
    new Date(clock() - 7 * 86400000).toISOString(),
  )
  const pending = db.prepare(
    'SELECT base,updated,content FROM identity.drafts WHERE account=? AND project=?',
  )
  const clear = db.prepare('DELETE FROM identity.drafts WHERE account=? AND project=?')
  const copies =
    path === ':memory:' ? undefined : archives(db, path, clock, process.env.STUDIO_BACKUP_DIR)
  const prefs = settings(path)
  const separateCatalogPath = catalogPath ?? (path === ':memory:' ? ':memory:' : join(dirname(path), 'studio.catalog.sqlite'))
  let catalog: CatalogStore | null = null
  let catalogFailure: string | null = null
  const catalogLimits: CatalogRateLimits = new Map()
  try {
    catalog = openCatalog(separateCatalogPath)
  } catch {
    catalogFailure = 'Catalog storage or its integrity check is unavailable.'
  }
  const exactCatalog: EngineeringCatalog = {
    getPackage(kind, id, revision) {
      if (!catalog) throw new CatalogError('source-unavailable', 'Exact catalog storage is unavailable')
      return catalog.getPackage(kind, id, revision)
    },
    listAttestations(kind, id, revision, gate) {
      if (!catalog) throw new CatalogError('source-unavailable', 'Exact catalog storage is unavailable')
      return catalog.listAttestations(kind, id, revision, gate)
    },
  }
  let url = ''
  const handle: RequestListener = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:",
    )
    function send(status: number, body: unknown = {}) {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(body))
    }
    try {
      const raw = req.url?.split('?')[0] ?? ''
      if (office && !privateHost(req.socket.remoteAddress || '')) return send(403)
      if (scheme + req.headers.host !== url) return send(403)
      const catalogRequest = raw === '/api/v1/catalog' || raw.startsWith('/api/v1/catalog/')
      if (!catalogRequest && req.headers.origin && req.headers.origin !== url) return send(403)
      const authPath =
        /^\/api\/v1\/(session|login|logout|accounts|setup|factor|recover|activity|access|revoke)$/.exec(
          raw,
        )
      if (authPath) return await auth.handle(authPath[1], req, res, url, send)
      const actor = auth.current(
        req,
        catalogRequest || (raw.startsWith('/api/v1/projects') && !raw.endsWith('/lease')),
      )
      if (catalogRequest) {
        if (!actor) return sendCatalogError(res, 'unauthenticated')
        const handled = await handleCatalog(req, res, {
          url,
          actor,
          current: () => auth.current(req),
          store: catalog,
          failure: catalogFailure,
          audit: auth.audit,
          clock,
          limits: catalogLimits,
          compare: async (input) => {
            if (!auth.visible(actor, input.projectId)) throw new CatalogError('not-found', 'Project not-found')
            const row = latest.get(input.projectId)
            if (!row) throw new CatalogError('not-found', 'Project not-found')
            if (Number(row.revision) !== input.projectRevision) {
              throw new CatalogError('revision-conflict', 'Project revision changed')
            }
            if (!catalog) throw new CatalogError('source-unavailable', 'Comparison evidence is unavailable')
            const stored = JSON.parse(String(row.snapshot))
            stored.sources = stored.sources.map((source: Source) => ({
              ...source,
              base64: original.get(input.projectId, source.id)?.data,
            }))
            const project = projectSchema.parse(stored)
            const integrity = await verifyEngineeringIntegrity(project.engineering)
            if (integrity.length) throw new CatalogError('source-unavailable', 'Project evidence is unavailable')
            const before = catalog.getPackage(input.kind, input.packageId, input.fromRevision)
            const after = catalog.getPackage(input.kind, input.packageId, input.toRevision)
            if (await contentDigest(before) !== before.digest || await contentDigest(after) !== after.digest) {
              throw new CatalogError('source-unavailable', 'Package evidence is unavailable')
            }
            const reviews = [
              ...catalog.listAttestations(input.kind, input.packageId, input.fromRevision, 'G3'),
              ...catalog.listAttestations(input.kind, input.packageId, input.fromRevision, 'G4'),
            ]
            return comparePackageRevisions(before, after, {
              revision: input.projectRevision,
              project,
            }, reviews)
          },
        })
        if (!handled) sendCatalogError(res, 'not-found')
        return
      }
      if (raw.startsWith('/api/') && !actor) return send(401)
      if (raw === '/api/v1/backups') {
        if (actor?.role !== 'Admin') return send(403)
        if (!copies) return send(503)
        if (req.method === 'GET') return send(200, copies.status())
        if (
          req.method !== 'POST' ||
          req.headers.origin !== url ||
          req.headers['content-type'] !== 'application/json'
        )
          return send(403)
        let body = ''
        for await (const chunk of req) {
          body += chunk.toString()
          if (body.length > 256) return send(413)
        }
        let input
        try {
          input = backupSettings.parse(JSON.parse(body))
        } catch {
          return send(400)
        }
        if (auth.current(req)?.role !== 'Admin') return send(403)
        auth.audit(
          actor.id,
          'Backup settings',
          '',
          JSON.stringify({
            before: { hours: copies.status().hours, keep: copies.status().keep },
            after: input,
          }),
        )
        const result = await copies.configure(input)
        if (!auth.current(req)) return send(401)
        return send(200, result)
      }
      if (raw === '/api/v1/preferences' && actor) {
        if (req.method === 'GET') {
          if (actor.role === 'Admin') return send(200, prefs.get() ?? {})
          const saved = db.prepare('SELECT preferences FROM identity.users WHERE id=?').get(actor.id)
          return send(200, JSON.parse(String(saved?.preferences ?? '{}')))
        }
        if (
          req.method !== 'PUT' ||
          req.headers.origin !== url ||
          req.headers['content-type'] !== 'application/json'
        )
          return send(403)
        const chunks: Buffer[] = []
        let size = 0
        for await (const c of req) {
          size += c.length
          if (size > 512) return send(413)
          chunks.push(c)
        }
        let value
        try {
          value = preferences.parse(JSON.parse(Buffer.concat(chunks).toString('utf8')))
        } catch {
          return send(400)
        }
        if (auth.current(req)?.id !== actor.id) return send(401)
        if (actor.role === 'Admin') prefs.put(value)
        else
          db.prepare('UPDATE identity.users SET preferences=? WHERE id=?').run(
            JSON.stringify(value),
            actor.id,
          )
        return send(200, value)
      }
      if (req.method === 'GET' && raw === '/api/v1/projects')
        return send(
          200,
          list.all().filter((row) => actor && auth.visible(actor, String(row.id))),
        )
      if (raw === '/api/v1/projects/import') {
        if (req.method !== 'POST') return send(405)
        if (req.headers.origin !== url) return send(403)
        if (req.headers['content-type'] !== 'application/json') return send(415)
        if (!actor?.create) return send(403)
        let size = 0
        const chunks: Buffer[] = []
        for await (const chunk of req) {
          size += chunk.length
          if (size > limit) return send(413)
          chunks.push(chunk)
        }
        let body: unknown
        try {
          body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        } catch {
          return send(400)
        }
        if (!auth.current(req)?.create) return send(401)
        const parsed = z.strictObject({ project: projectSchema }).safeParse(body)
        if (!parsed.success || !parsed.data.project.engineering) {
          return send(400, { error: { code: 'validation-failed', message: 'Historical project evidence could not be validated.' } })
        }
        const source = parsed.data.project
        const sourceEngineering = source.engineering as Engineering
        const id = uid()
        const historicalWorksheetIds = [...new Set([
          ...(sourceEngineering.historicalWorksheetIds ?? []), source.id,
        ])]
        const project = {
          ...source,
          id,
          engineering: { ...sourceEngineering, historicalWorksheetIds },
        }
        try {
          const integrity = await verifyEngineeringIntegrity(project.engineering)
          if (integrity.length) throw Object.assign(
            new Error('Imported evidence failed integrity verification'),
            { code: integrity[0].code },
          )
          for (const envelope of project.engineering.calculationRuns) {
            const replayed = await reproduceCalculationRun(envelope)
            const reviewReferences = [...new Set(replayed.findings.flatMap((finding) => finding.reviewReferences))]
            if (canonicalize(replayed.outputs) !== canonicalize(envelope.content.outputs) ||
                canonicalize(replayed.findings) !== canonicalize(envelope.content.findings) ||
                canonicalize(reviewReferences) !== canonicalize(envelope.content.reviewReferences)) {
              const code = replayed.findings.map((finding) => finding.code).find((code): code is string =>
                typeof code === 'string' && [
                  'engineering-schema-invalid', 'snapshot-digest-mismatch', 'input-digest-mismatch',
                  'unsupported-operation-version', 'replay-mismatch',
                ].includes(code)) ?? 'replay-mismatch'
              throw Object.assign(new Error('Imported calculation evidence could not be reproduced'), { code })
            }
          }
          const devices = project.floors.flatMap((floor) => floor.devices)
          const routes = project.floors.flatMap((floor) => floor.routes)
          for (const selection of project.engineering.selections) {
            const target = selection.content.target
            const found = target.kind === 'worksheet'
              ? target.id === 'worksheet' || historicalWorksheetIds.includes(target.id)
              : target.kind === 'device'
                ? devices.some((device) => device.id === target.id)
                : routes.some((route) => route.id === target.id)
            if (!found) throw new CatalogError('validation-failed', 'Imported selection target is outside the project')
          }
        } catch (error) {
          const failure = engineeringError(error)
          return send(failure.status, failure.body)
        }
        const updated = new Date(clock()).toISOString()
        db.exec('BEGIN IMMEDIATE')
        try {
          const current = auth.current(req)
          if (!current) {
            db.exec('ROLLBACK')
            return send(401)
          }
          if (!current.create) {
            db.exec('ROLLBACK')
            return send(403)
          }
          if (latest.get(id)) {
            db.exec('ROLLBACK')
            return send(409)
          }
          for (const file of project.sources) addFile.run(id, file.id, file.base64)
          const compact = {
            ...project,
            sources: project.sources.map(({ id, name, type }) => ({ id, name, type })),
          }
          insert.run(id, 1, updated, JSON.stringify(compact))
          if (current.role !== 'Admin') db.prepare('INSERT INTO identity.sharing VALUES(?,?)').run(id, current.id)
          auth.audit(current.id, 'Historical project imported', id, JSON.stringify({
            before: 0, after: 1, sourceWorksheetId: source.id,
          }))
          db.exec('COMMIT')
        } catch (error) {
          db.exec('ROLLBACK')
          throw error
        }
        return send(200, {
          revision: 1, updated, project, engineeringIntegrity: [], engineeringReadOnly: false,
        })
      }
      const resource = /^\/api\/v1\/projects\/([a-f0-9-]{36})/.exec(raw)
      if (
        resource &&
        actor &&
        !auth.visible(actor, resource[1]) &&
        (req.method !== 'PUT' || raw.endsWith('/lease') || latest.get(resource[1]))
      )
        return send(404)
      const acceptanceResource = /^\/api\/v1\/projects\/([a-f0-9-]{36})\/acceptances\/([a-f0-9-]{36})$/.exec(raw)
      if (acceptanceResource) {
        if (req.method !== 'GET') return send(405)
        if (!latest.get(acceptanceResource[1])) return send(404)
        return send(200, acceptanceLedger.get(acceptanceResource[1], acceptanceResource[2]))
      }
      if (raw.endsWith('/lease') || raw.endsWith('/lease/release')) {
        if (!actor?.edit) return send(403)
      }
      const scoped = (key: unknown) => editorHash(key, actor?.id)
      // Unloading documents use a same-origin beacon since a page can disappear
      // before its regular fetch completes. Accept only the one editor UUID.
      const releasing = /^\/api\/v1\/projects\/([a-f0-9-]{36})\/lease\/release$/.exec(raw)
      if (releasing) {
        if (req.method !== 'POST' || req.headers.origin !== url) return send(403)
        let value = ''
        for await (const chunk of req) {
          value += chunk.toString('utf8')
          if (value.length > 36) return send(413)
        }
        if (!auth.current(req)) return send(401)
        const holder = scoped(value)
        if (!holder) return send(400)
        return send(
          adjustLease(releasing[1], holder, 'DELETE', 0, null, auth.sessionId(req)!, actor!.id),
        )
      }
      const lock = /^\/api\/v1\/projects\/([a-f0-9-]{36})\/lease$/.exec(raw)
      if (lock) {
        if (req.headers.origin !== url) return send(403)
        const holder = scoped(req.headers['x-studio-editor'])
        if (!holder) return send(400)
        const status = adjustLease(
          lock[1],
          holder,
          req.method || '',
          Number(req.headers['x-studio-revision']),
          scoped(req.headers['x-studio-previous']),
          auth.sessionId(req)!,
          actor!.id,
        )
        return send(status, status === 200 ? { ttl: leases.ttl } : {})
      }
      if (resource && raw.endsWith('/history') && req.method === 'GET') {
        const id = resource[1]
        const rows = db
          .prepare(
            `SELECT p.revision,p.updated,json_extract(p.snapshot,'$.name') name,
       json_array_length(p.snapshot,'$.floors') floors,(SELECT sum(json_array_length(value,'$.devices')) FROM json_each(p.snapshot,'$.floors')) devices,
       (SELECT sum(json_array_length(value,'$.routes')) FROM json_each(p.snapshot,'$.floors')) routes
       FROM projects p WHERE p.id=? ORDER BY revision DESC LIMIT 100`,
          )
          .all(id)
        const authors = new Map(
          db
            .prepare(
              `SELECT json_extract(detail,'$.after') revision,username FROM identity.activity JOIN identity.users ON actor=users.id
       WHERE subject=? AND event='Revision saved' ORDER BY seq DESC LIMIT 100`,
            )
            .all(id)
            .map((r) => [r.revision, r.username]),
        )
        return send(
          200,
          rows.map((row) => ({ ...row, author: authors.get(row.revision) ?? 'Not recorded' })),
        )
      }
      const staging = resource && raw === '/api/v1/projects/' + resource[1] + '/draft'
      if (staging && (!actor?.edit || req.headers.origin !== url)) return send(403)
      if (staging && req.method === 'DELETE') {
        const id = resource[1]
        return send(
          auth.atomic(() => {
            if (!leases.canWrite(id, scoped(req.headers['x-studio-editor']))) return 423
            clear.run(actor!.id, id)
            auth.audit(actor!.id, 'Discarded pending edit', id)
            return 200
          }),
        )
      }
      if (staging && req.method !== 'PUT') return send(405)
      const match = staging ? resource : /^\/api\/v1\/projects\/([a-f0-9-]{36})(?:\/(\d+))?$/.exec(raw)
      if (match) {
        const [, id, rev] = match
        if (req.method === 'GET') {
          const row = rev ? snapshot.get(id, Number(rev)) : latest.get(id)
          if (!row) return send(404)
          const stored = JSON.parse(String(row.snapshot))
          stored.sources = stored.sources.map((s: Source) => ({
            ...s,
            base64: original.get(id, s.id)?.data,
          }))
          const project = storedProjectSchema.parse(stored)
          const engineeringIntegrity = await verifyEngineeringIntegrity(project.engineering)
          const draft = actor?.edit && !rev ? pending.get(actor.id, id) : undefined
          const interrupted = draft
            ? {
                revision: draft.base,
                updated: draft.updated,
                project: storedProjectSchema.parse(JSON.parse(String(draft.content))),
              }
            : undefined
          return send(200, {
            revision: row.revision,
            updated: row.updated,
            project,
            interrupted,
            engineeringIntegrity,
            engineeringReadOnly: engineeringIntegrity.length > 0,
          })
        }
        if (req.method !== 'PUT' || rev) return send(405)
        if (req.headers.origin !== url) return send(403)
        if (req.headers['content-type'] !== 'application/json') return send(415)
        let size = 0
        const chunks: Buffer[] = []
        for await (const chunk of req) {
          size += chunk.length
          if (size > limit) return send(413)
          chunks.push(chunk)
        }
        let body: unknown
        try {
          body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        } catch {
          return send(400)
        }
        const parsed = await command.safeParseAsync(body)
        if (!parsed.success || parsed.data.project.id !== id) return send(400)
        const { revision, project, upgrade, placement, equipment, placementEquipment, generation, survey } = parsed.data
        const wizardIntent = generation ?? placementEquipment ?? (equipment && 'acceptanceId' in equipment ? equipment : undefined)
        if (!actor || auth.current(req)?.id !== actor.id) return send(401)
        if (wizardIntent && (staging || !revision)) return send(400)
        if (wizardIntent && (!actor.edit || !['Admin', 'Manager'].includes(actor.role) || !auth.visible(actor, id))) {
          return send(403)
        }
        if (revision === 0 ? !actor.create : !actor.edit) return send(403)
        if ((staging && (!revision || upgrade || placement || equipment || placementEquipment || generation || survey)) ||
            (placement && !revision) || (equipment && !revision) || (placementEquipment && !revision) ||
            (generation && !revision) || (survey && !revision)) return send(400)
        if (wizardIntent && !leases.canWrite(id, scoped(req.headers['x-studio-editor']))) return send(423)
        const baseRow = latest.get(id)
        let baseProject
        if (baseRow) {
          const stored = JSON.parse(String(baseRow.snapshot))
          stored.sources = stored.sources.map((source: Source) => ({
            ...source,
            base64: original.get(id, source.id)?.data,
          }))
          baseProject = storedProjectSchema.parse(stored)
        }
        let intentDigest: string | undefined
        let executingAcceptance = false
        if (wizardIntent) {
          intentDigest = await acceptanceIntentDigest(wizardIntent)
          let decision: ReturnType<AcceptanceLedger['begin']>
          try {
            decision = acceptanceLedger.begin({
              projectId: id, acceptanceId: wizardIntent.acceptanceId,
              kind: wizardIntent.kind, intentDigest,
            })
          } catch (error) {
            if (error instanceof AcceptanceConflictError) {
              return send(409, {
                error: { code: 'acceptance-conflict', message: 'Engineering evidence could not be validated.' },
              })
            }
            if ((error instanceof CatalogError && error.code === 'storage-unavailable') ||
                (typeof error === 'object' && error && 'code' in error && error.code === 'ERR_SQLITE_ERROR')) {
              return send(503, {
                error: { code: 'storage-unavailable', message: 'Engineering evidence could not be validated.' },
              })
            }
            throw error
          }
          if (decision.action === 'return') {
            if (decision.status.state === 'committed') {
              return send(200, {
                revision: decision.status.revision,
                updated: decision.status.updated,
              })
            }
            return send(202, { acceptance: decision.status })
          }
          executingAcceptance = true
        }
        const rejectAcceptance = (code: string, message: string) => {
          if (!wizardIntent || !executingAcceptance) return
          acceptanceLedger.reject({
            projectId: id, acceptanceId: wizardIntent.acceptanceId, code, message,
          })
          executingAcceptance = false
        }
        let engineeringChanged: boolean
        let replacementSelections: string[] = []
        try {
          const historicalRestore = !upgrade && !placement && !equipment && !placementEquipment && !generation && !survey && baseRow &&
            (canonicalize(baseProject?.engineering ?? null) !== canonicalize(project.engineering ?? null) ||
              canonicalize(baseProject?.survey ?? null) !== canonicalize(project.survey ?? null)) &&
            exactHistoricalRestore(id, revision, project)
          await verifyRoomConfirmations(baseProject, project, actor.id, historicalRestore)
          if (upgrade) {
            if (!baseRow || Number(baseRow.revision) !== revision) {
              throw new CatalogError('revision-conflict', 'Upgrade base revision changed')
            }
            if (!catalog) throw new CatalogError('source-unavailable', 'Upgrade evidence is unavailable')
            const beforePackage = catalog.getPackage(upgrade.kind, upgrade.packageId, upgrade.fromRevision)
            const targetPackage = catalog.getPackage(upgrade.kind, upgrade.packageId, upgrade.toRevision)
            if (beforePackage.digest !== upgrade.fromDigest || targetPackage.digest !== upgrade.toDigest ||
                await contentDigest(beforePackage) !== beforePackage.digest ||
                await contentDigest(targetPackage) !== targetPackage.digest) {
              throw new CatalogError('digest-conflict', 'Upgrade package identity does not match the comparison')
            }
            const authoritativeBase = projectSchema.parse(baseProject)
            const integrity = await verifyEngineeringIntegrity(authoritativeBase.engineering)
            if (integrity.length) throw new CatalogError('source-unavailable', 'Upgrade base evidence is unavailable')
            const reviews = [
              ...catalog.listAttestations(upgrade.kind, upgrade.packageId, upgrade.fromRevision, 'G3'),
              ...catalog.listAttestations(upgrade.kind, upgrade.packageId, upgrade.fromRevision, 'G4'),
            ]
            const comparison = comparePackageRevisions(beforePackage, targetPackage, {
              revision, project: authoritativeBase,
            }, reviews)
            if (comparison.oldPin.digest !== upgrade.fromDigest || comparison.newPin.digest !== upgrade.toDigest) {
              throw new CatalogError('digest-conflict', 'Upgrade pins do not match the comparison')
            }
            replacementSelections = comparison.affectedSelections
            const expected = await buildProjectUpgrade({
              revision, project: authoritativeBase,
            }, comparison, targetPackage, actor.id)
            const historicalRuns = (authoritativeBase.engineering as Engineering | undefined)?.calculationRuns.length ?? 0
            if (comparableUpgrade(expected, historicalRuns) !== comparableUpgrade(project, historicalRuns)) {
              throw new CatalogError('validation-failed', 'Submitted project differs from the reproduced upgrade candidate')
            }
          }
          if (placement) {
            if (!baseProject || Number(baseRow?.revision) !== revision) {
              throw new CatalogError('revision-conflict', 'Placement acceptance base revision changed')
            }
            await validatePlacementAcceptance(
              projectSchema.parse(baseProject), project, placement, exactCatalog, actor.id, revision,
            )
          }
          if (equipment) {
            if (!baseProject || Number(baseRow?.revision) !== revision) {
              throw new CatalogError('revision-conflict', 'Equipment acceptance base revision changed')
            }
            replacementSelections.push(...await validateEquipmentAcceptance(
              projectSchema.parse(baseProject), project, equipment, exactCatalog, actor.id, revision,
            ))
          }
          if (placementEquipment) {
            if (!baseProject || Number(baseRow?.revision) !== revision) {
              throw new CatalogError('revision-conflict', 'Combined placement and Equipment acceptance base revision changed')
            }
            replacementSelections.push(...await validatePlacementEquipmentAcceptance(
              projectSchema.parse(baseProject), project, placementEquipment, exactCatalog, actor.id, revision,
            ))
          }
          if (generation) {
            if (!baseProject || Number(baseRow?.revision) !== revision) {
              throw new CatalogError('revision-conflict', 'Generation acceptance base revision changed')
            }
            await validateGenerationAcceptance(
              projectSchema.parse(baseProject), project, generation, exactCatalog, actor.id, revision,
              sourceId => original.get(id, sourceId)?.data as string | undefined,
            )
          }
          if (survey) {
            if (!baseProject || Number(baseRow?.revision) !== revision) {
              throw new CatalogError('revision-conflict', 'Survey acceptance base revision changed')
            }
            await validateSurveyAcceptance(
              projectSchema.parse(baseProject), project, survey, exactCatalog, actor.id, revision,
            )
          }
          if (canonicalize(baseProject?.survey ?? null) !== canonicalize(project.survey ?? null) &&
              !survey && !historicalRestore) {
            throw new CatalogError('validation-failed', 'Survey evidence can only change through a survey acceptance intent')
          }
          engineeringChanged = await validateEngineeringTransition(
            baseProject?.engineering,
            project.engineering,
            exactCatalog,
            {
              project, actor: actor.id, replacementSelections, historicalRestore,
              acceptedPlacementDecisionId: placement?.decisionId ?? placementEquipment?.decisionId,
              acceptedGeneration: generation ? {
                generationId: generation.generationId,
                decisionIds: generation.decisionIds,
              } : undefined,
            },
          )
          if (upgrade && !engineeringChanged) {
            throw new CatalogError('validation-failed', 'Explicit upgrade did not change engineering evidence')
          }
        } catch (error) {
          const failure = engineeringError(error)
          rejectAcceptance(failure.body.error.code, failure.body.error.message)
          return send(failure.status, failure.body)
        }
        if (engineeringChanged && revision === 0) return send(403)
        const authorityChanged = canonicalize(engineeringAuthorityFields(baseProject?.engineering)) !==
          canonicalize(engineeringAuthorityFields(project.engineering))
        if (engineeringChanged && authorityChanged && !['Admin', 'Manager'].includes(actor.role)) {
          return send(403)
        }
        const updated = new Date(clock()).toISOString()
        db.exec('BEGIN IMMEDIATE')
        try {
          const current = auth.current(req)
          if (!current || current.id !== actor.id || (revision > 0 && !auth.visible(current, id)) ||
              (revision === 0 ? !current.create : !current.edit) ||
              (wizardIntent && !['Admin', 'Manager'].includes(current.role)) ||
              (engineeringChanged && authorityChanged && !['Admin', 'Manager'].includes(current.role))) {
            db.exec('ROLLBACK')
            rejectAcceptance('forbidden', 'The current account is not authorized for acceptance.')
            return send(403)
          }
          if (revision > 0 && !leases.canWrite(id, scoped(req.headers['x-studio-editor']))) {
            db.exec('ROLLBACK')
            rejectAcceptance('lease-required', 'The required editing lease is not held.')
            return send(423)
          }
          const currentBase = latest.get(id)
          if ((currentBase?.revision ?? 0) !== revision) {
            db.exec('ROLLBACK')
            rejectAcceptance('revision-conflict', 'The project revision changed before commit.')
            return send(409)
          }
          if ((currentBase?.snapshot ?? null) !== (baseRow?.snapshot ?? null) ||
              (currentBase?.updated ?? null) !== (baseRow?.updated ?? null)) {
            db.exec('ROLLBACK')
            rejectAcceptance('revision-conflict', 'The stored base project changed before commit.')
            return send(409)
          }
          if (staging) {
            const seq = Number(req.headers['x-studio-sequence'])
            if (!Number.isSafeInteger(seq) || seq < 1) {
              db.exec('ROLLBACK')
              return send(400)
            }
            db.prepare(
              `INSERT INTO identity.drafts VALUES(?,?,?,?,?,?,?) ON CONFLICT(account,project)
            DO UPDATE SET base=excluded.base,updated=excluded.updated,holder=excluded.holder,sequence=excluded.sequence,content=excluded.content
            WHERE holder<>excluded.holder OR sequence<excluded.sequence`,
            ).run(
              actor.id,
              id,
              revision,
              updated,
              scoped(req.headers['x-studio-editor']),
              seq,
              JSON.stringify(project),
            )
            db.exec('COMMIT')
            return send(200)
          }
          for (const file of project.sources) {
            const existing = original.get(id, file.id)
            if (!existing) addFile.run(id, file.id, file.base64)
            else if (existing.data !== file.base64) {
              db.exec('ROLLBACK')
              rejectAcceptance('digest-conflict', 'A stored source attachment differs from its original bytes.')
              return send(409)
            }
          }
          const compact = {
            ...project,
            sources: project.sources.map(({ id, name, type }) => ({ id, name, type })),
          }
          insert.run(id, revision + 1, updated, JSON.stringify(compact))
          clear.run(actor.id, id)
          if (!revision && actor.role !== 'Admin')
            db.prepare('INSERT INTO identity.sharing VALUES(?,?)').run(id, actor.id)
          auth.audit(
            actor.id,
            'Revision saved',
            id,
            JSON.stringify({
              before: revision,
              after: revision + 1,
              ...(wizardIntent && intentDigest ? {
                acceptanceId: wizardIntent.acceptanceId,
                intentDigest,
              } : {}),
            }),
          )
          if (upgrade) {
            const beforeEngineering = baseProject?.engineering as Engineering | undefined
            const afterEngineering = project.engineering as Engineering | undefined
            auth.audit(actor.id, 'Project engineering upgraded', id, JSON.stringify({
              before: revision,
              after: revision + 1,
              catalogBefore: beforeEngineering?.catalogPackages ?? [],
              catalogAfter: afterEngineering?.catalogPackages ?? [],
              rulesBefore: beforeEngineering?.rulePackages ?? [],
              rulesAfter: afterEngineering?.rulePackages ?? [],
            }))
          }
          if (placement) {
            const afterEngineering = project.engineering as Engineering
            const accepted = afterEngineering.placementDecisions?.find((envelope) =>
              envelope.content.decisionId === placement.decisionId)!
            auth.audit(actor.id, 'Project smoke placement accepted', id, JSON.stringify({
              decisionId: placement.decisionId,
              before: revision,
              after: revision + 1,
              package: {
                packageId: accepted.content.package.id,
                revision: accepted.content.package.revision,
                digest: accepted.content.package.digest,
              },
            }))
          }
          if (survey) {
            auth.audit(actor.id, 'Project survey evidence captured', id, JSON.stringify({
              before: revision,
              after: revision + 1,
              surveyDigest: survey.surveyDigest,
            }))
          }
          if (wizardIntent) {
            acceptanceLedger.commit({
              projectId: id,
              acceptanceId: wizardIntent.acceptanceId,
              revision: revision + 1,
              updated,
            })
          }
          db.exec('COMMIT')
          executingAcceptance = false
        } catch (err) {
          db.exec('ROLLBACK')
          throw err
        }
        return send(200, { revision: revision + 1, updated })
      }
      if (req.method !== 'GET') return send(405)
      const file = raw === '/' ? 'index.html' : raw.slice(1)
      if (!/^(assets\/)?[\w.-]+$/.test(file) || !Object.hasOwn(types, extname(file))) return send(404)
      const data = await readFile(resolve('dist', file)).catch(() => null)
      if (!data) return send(404)
      res.writeHead(200, { 'Content-Type': types[extname(file)] })
      res.end(data)
    } catch {
      send(500, { error: 'Local storage unavailable. Preserve a project copy and check the database.' })
    }
  }
  const server = tls ? createTLS(tls, handle) : createServer(handle)
  try {
    server.listen(port, host)
    await once(server, 'listening')
  } catch (e) {
    await copies?.close()
    catalog?.close()
    db.close()
    throw e
  }
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('No loopback address')
  url = scheme + host + ':' + address.port
  return {
    url,
    setupCode: auth.setupCode,
    close: async () => {
      server.close()
      await once(server, 'close')
      await copies?.close()
      auth.close()
      db.close()
      catalog?.close()
    },
  }
}

function acquireService(path: string): DatabaseSync | undefined {
  if (path === ':memory:') return undefined
  const owner = new DatabaseSync(path + '.service.sqlite')
  try {
    owner.exec(
      'PRAGMA busy_timeout=0; PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; BEGIN EXCLUSIVE',
    )
    return owner
  } catch (error) {
    owner.close()
    if (error instanceof Error && /locked|busy/i.test(error.message)) {
      throw Error('The project database is already in use by another service.')
    }
    throw error
  }
}

function releaseService(owner: DatabaseSync | undefined): void {
  if (!owner) return
  try {
    if (owner.isTransaction) owner.exec('ROLLBACK')
  } finally {
    owner.close()
  }
}

export async function start(
  port: number,
  path: string,
  clock = Date.now,
  setupCode?: string,
  office?: Office,
  catalogPath?: string,
) {
  const owner = acquireService(path)
  try {
    const service = await startService(port, path, clock, setupCode, office, catalogPath)
    return {
      ...service,
      close: async () => {
        try {
          await service.close()
        } finally {
          releaseService(owner)
        }
      },
    }
  } catch (error) {
    releaseService(owner)
    throw error
  }
}
