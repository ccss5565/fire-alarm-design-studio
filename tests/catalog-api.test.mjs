import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { start } from '../server/api.ts'
import { contentDigest } from '../shared/canonical.ts'
import { makeProject } from '../shared/design.ts'
import { signedIn, signedInAs } from './local-user.mjs'
import {
  syntheticCatalogContent,
  syntheticPackage,
  syntheticSource,
} from './fixtures/catalog.mjs'
import {
  syntheticPlacementCodeProfile,
  syntheticPlacementDefinition,
} from './fixtures/placement-rules.mjs'

const mutation = (app, body, method = 'POST') => ({
  method,
  headers: { origin: app.url, 'content-type': 'application/json' },
  body: JSON.stringify(body),
})

async function error(response, status, code) {
  assert.equal(response.status, status)
  const body = await response.json()
  assert.equal(body.error.code, code)
  assert.equal(typeof body.error.message, 'string')
  assert.ok(!/stack|sqlite|password|secret|(?:[A-Za-z]:\\|\/tmp\/)/i.test(JSON.stringify(body)))
  return body
}

async function fixture(t, memory = false) {
  const dir = memory ? null : mkdtempSync(join(tmpdir(), 'studio-catalog-api-'))
  const app = await start(0, memory ? ':memory:' : join(dir, 'studio.sqlite'))
  t.after(async () => {
    await app.close()
    if (dir) rmSync(dir, { recursive: true, force: true })
  })
  const admin = await signedIn(app)
  const username = 'CatalogViewer'
  const password = randomUUID()
  assert.equal((await admin(app.url + '/api/v1/accounts', mutation(app, {
    username, password, role: 'User', create: false, edit: false,
  }))).status, 201)
  const viewer = await signedInAs(app, username, password)
  return { app, admin, viewer, dir, password }
}

test('catalog reads require authentication and mutations require an administrator, exact Origin and JSON', async (t) => {
  const { app, admin, viewer } = await fixture(t, true)
  const status = await admin(app.url + '/api/v1/catalog/status')
  assert.equal(status.status, 200)
  const state = await status.json()
  assert.equal(state.available, true)
  assert.equal(state.integrity, 'ok')
  assert.equal(state.failure, null)
  assert.ok(!Number.isNaN(Date.parse(state.lastCheck)))
  assert.deepEqual(await (await viewer(app.url + '/api/v1/catalog/packages')).json(), [])
  await error(await fetch(app.url + '/api/v1/catalog/packages'), 401, 'unauthenticated')
  await error(await viewer(app.url + '/api/v1/catalog/drafts', mutation(app, {
    kind: 'catalog', packageId: 'synthetic.catalog', baseRevision: 0, reason: 'Denied',
  })), 403, 'forbidden')
  await error(await admin(app.url + '/api/v1/catalog/drafts', {
    ...mutation(app, { kind: 'catalog', packageId: 'synthetic.catalog', baseRevision: 0, reason: 'Bad Origin' }),
    headers: { origin: 'https://other.invalid', 'content-type': 'application/json' },
  }), 403, 'forbidden')
  await error(await admin(app.url + '/api/v1/catalog/drafts', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'text/plain' }, body: '{}',
  }), 415, 'content-type')
  await error(await admin(app.url + '/api/v1/catalog/drafts', {
    ...mutation(app, {}), body: '{broken',
  }), 400, 'validation-failed')
  await error(await admin(app.url + '/api/v1/catalog/status', mutation(app, {})), 405, 'method')
  await error(await admin(app.url + '/api/v1/catalog/not-a-route'), 404, 'not-found')
  const coverage = await viewer(app.url + '/api/v1/catalog/coverage')
  assert.equal(coverage.status, 200)
  const research = await coverage.json()
  assert.equal(research.candidates.length, 5)
  assert.ok(research.candidates.every((candidate) => candidate.enabled === false && candidate.gate === 0))
  assert.deepEqual(research.capabilities, [])
})

test('versioned draft, publication, import, attestation, rollback and audit APIs preserve exact evidence', async (t) => {
  const { app, admin, viewer } = await fixture(t, true)
  const content = syntheticCatalogContent()
  content.models[0].facts[0].excerpt = 'SYNTHETIC-LICENSED-EXCERPT-DO-NOT-AUDIT'
  const created = await admin(app.url + '/api/v1/catalog/drafts', mutation(app, {
    kind: 'catalog', packageId: 'synthetic.catalog', baseRevision: 0, reason: 'Synthetic API test',
  }))
  assert.equal(created.status, 200)
  const draft = await created.json()
  await error(await viewer(app.url + '/api/v1/catalog/drafts/' + draft.id), 403, 'forbidden')
  assert.equal((await admin(app.url + '/api/v1/catalog/drafts/' + draft.id)).status, 200)
  const update = mutation(app, { revision: 1, content }, 'PUT')
  assert.equal((await admin(app.url + '/api/v1/catalog/drafts/' + draft.id, update)).status, 200)
  await error(await admin(app.url + '/api/v1/catalog/drafts/' + draft.id, update), 409, 'revision-conflict')
  assert.equal((await admin(app.url + '/api/v1/catalog/drafts/' + draft.id + '/verify', mutation(app, {
    revision: 2, factId: 'synthetic-current', verifier: 'Reviewer A', note: 'Compared the synthetic source row',
  }))).status, 200)
  const response = await admin(app.url + '/api/v1/catalog/drafts/' + draft.id + '/publish', mutation(app, {
    revision: 3, reason: 'Publish the reviewed synthetic fixture',
  }))
  assert.equal(response.status, 200)
  const published = await response.json()
  const exact = app.url + '/api/v1/catalog/packages/catalog/synthetic.catalog/1'
  const pinned = await viewer(exact)
  assert.equal(pinned.status, 200)
  assert.equal((await pinned.json()).digest, published.digest)
  assert.equal((await viewer(app.url + '/api/v1/catalog/packages?kind=catalog')).status, 200)
  assert.equal((await viewer(app.url + '/api/v1/catalog/packages?kind=rules')).status, 200)
  await error(await viewer(app.url + '/api/v1/catalog/packages/catalog/synthetic.catalog/99'), 404, 'not-found')
  await error(await admin(app.url + '/api/v1/catalog/packages/import', mutation(app, syntheticPackage)), 409, 'digest-conflict')
  const history = await admin(exact + '/attestations')
  assert.equal(history.status, 200)
  assert.deepEqual(Object.keys(await history.json()).sort(), ['comparisons', 'reviews'])
  const initialHistory = await admin(exact + '/attestations')
  assert.equal((await initialHistory.json()).comparisons.length, 1)
  assert.equal((await admin(exact + '/attestations', mutation(app, {
    digest: published.digest, subjectDigest: published.digest, reviewer: 'Qualified synthetic reviewer',
    scope: 'Synthetic fixture only', decision: 'reviewed', note: 'No real product approval', gate: 'G4',
  }))).status, 200)
  const reviewed = await (await admin(exact + '/attestations')).json()
  assert.equal(reviewed.reviews.length, 1)
  assert.equal(reviewed.reviews[0].digest, published.digest)
  await error(await viewer(exact + '/attestations'), 403, 'forbidden')
  const rollback = await admin(exact + '/rollback', mutation(app, { reason: 'Synthetic rollback API check' }))
  assert.equal(rollback.status, 200)
  assert.equal((await rollback.json()).revision, 2)
  assert.equal((await viewer(exact)).status, 200)
  const coverage = await (await viewer(app.url + '/api/v1/catalog/coverage')).json()
  assert.equal(coverage.capabilities.length, 1)
  assert.equal(coverage.capabilities[0].packageRevision, 2)
  assert.ok(coverage.capabilities.every((capability) => capability.gate === 2 && capability.verification === 'source-checked'))
  const activity = await (await admin(app.url + '/api/v1/activity')).json()
  assert.ok(!JSON.stringify(activity).includes('SYNTHETIC-LICENSED-EXCERPT-DO-NOT-AUDIT'))
  assert.ok(!JSON.stringify(activity).includes('password'))
})

test('source references and PDF uploads are bounded, verified and downloadable only by administrators', async (t) => {
  const { app, admin, viewer } = await fixture(t)
  const reference = syntheticSource({
    originalSha256: null, mediaType: null, byteCount: null, attachmentId: null,
  })
  const metadata = await admin(app.url + '/api/v1/catalog/sources', mutation(app, { source: reference }))
  assert.equal(metadata.status, 200)
  assert.equal((await metadata.json()).attachment, null)
  const invalidBytes = Buffer.from('not a PDF')
  const invalidSource = syntheticSource({
    originalSha256: createHash('sha256').update(invalidBytes).digest('hex'),
    byteCount: invalidBytes.length,
  })
  await error(await admin(app.url + '/api/v1/catalog/sources', mutation(app, {
    source: invalidSource, pdfBase64: invalidBytes.toString('base64'),
  })), 400, 'validation-failed')
  const large = Buffer.alloc(16 * 1024 * 1024 + 1, 65)
  large.write('%PDF-', 0)
  const largeSource = syntheticSource({
    originalSha256: createHash('sha256').update(large).digest('hex'), byteCount: large.length,
  })
  await error(await admin(app.url + '/api/v1/catalog/sources', mutation(app, {
    source: largeSource, pdfBase64: large.toString('base64'),
  })), 413, 'source-too-large')
  const pdf = Buffer.from('%PDF-1.7\n%%EOF')
  const source = syntheticSource({
    originalSha256: createHash('sha256').update(pdf).digest('hex'), byteCount: pdf.length,
  })
  const uploaded = await admin(app.url + '/api/v1/catalog/sources', mutation(app, {
    source, pdfBase64: pdf.toString('base64'),
  }))
  assert.equal(uploaded.status, 200)
  const staged = await uploaded.json()
  assert.match(staged.source.attachmentId, /^[a-f0-9-]{36}$/)
  assert.equal(staged.source.originalSha256, source.originalSha256)
  const download = await admin(app.url + '/api/v1/catalog/attachments/' + staged.source.attachmentId)
  assert.equal(download.status, 200)
  assert.equal(download.headers.get('content-type'), 'application/pdf')
  assert.equal(download.headers.get('cache-control'), 'no-store')
  assert.equal(download.headers.get('x-content-type-options'), 'nosniff')
  assert.match(download.headers.get('content-disposition'), /^attachment; filename="[a-f0-9-]{36}\.pdf"$/)
  assert.equal(Buffer.from(await download.arrayBuffer()).toString(), pdf.toString())
  await error(await viewer(app.url + '/api/v1/catalog/attachments/' + staged.source.attachmentId), 403, 'forbidden')
})

test('publication reports missing source bytes without enabling a package', async (t) => {
  const { app, admin } = await fixture(t, true)
  const source = syntheticSource({ attachmentId: randomUUID() })
  const content = syntheticCatalogContent()
  content.sources = [source]
  content.models[0].facts[0].source.digest = await contentDigest(source)
  const created = await (await admin(app.url + '/api/v1/catalog/drafts', mutation(app, {
    kind: 'catalog', packageId: 'synthetic.catalog', baseRevision: 0, reason: 'Missing source check',
  }))).json()
  assert.equal((await admin(app.url + '/api/v1/catalog/drafts/' + created.id, mutation(app, {
    revision: 1, content,
  }, 'PUT'))).status, 200)
  assert.equal((await admin(app.url + '/api/v1/catalog/drafts/' + created.id + '/verify', mutation(app, {
    revision: 2, factId: 'synthetic-current', verifier: 'Reviewer A', note: 'Compared claimed missing source',
  }))).status, 200)
  await error(await admin(app.url + '/api/v1/catalog/drafts/' + created.id + '/publish', mutation(app, {
    revision: 3, reason: 'Must reject unavailable source bytes',
  })), 503, 'source-unavailable')
  assert.deepEqual(await (await admin(app.url + '/api/v1/catalog/packages')).json(), [])
})

test('only the sixty-first accepted mutation is rate limited and reads remain available', async (t) => {
  const { app, admin, viewer } = await fixture(t, true)
  for (let count = 1; count <= 60; count++) {
    const response = await admin(app.url + '/api/v1/catalog/packages/import', mutation(app, syntheticPackage))
    assert.equal(response.status, 200, 'Accepted mutation ' + count)
  }
  await error(await admin(app.url + '/api/v1/catalog/packages/import', mutation(app, syntheticPackage)), 429, 'rate-limited')
  assert.equal((await admin(app.url + '/api/v1/catalog/packages')).status, 200)
  assert.equal((await viewer(app.url + '/api/v1/catalog/packages/catalog/synthetic.catalog/1')).status, 200)
})

test('catalog corruption leaves projects available and reports only sanitized storage failure', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-catalog-startup-'))
  let app = await start(0, join(dir, 'studio.sqlite'))
  t.after(async () => {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  })
  let admin = await signedIn(app)
  const project = makeProject('Survives catalog failure')
  assert.equal((await admin(app.url + '/api/v1/projects/' + project.id, {
    method: 'PUT', headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify({ revision: 0, project }),
  })).status, 200)
  await app.close()
  writeFileSync(join(dir, 'studio.catalog.sqlite'), 'deliberately corrupt disposable catalog')
  app = await start(0, join(dir, 'studio.sqlite'))
  admin = await signedIn(app)
  const projects = await admin(app.url + '/api/v1/projects')
  assert.equal(projects.status, 200)
  assert.equal((await projects.json())[0].name, project.name)
  const status = await admin(app.url + '/api/v1/catalog/status')
  assert.equal(status.status, 200)
  const state = await status.json()
  assert.equal(state.available, false)
  assert.equal(state.integrity, 'unavailable')
  assert.ok(!state.failure.includes(dir))
  await error(await admin(app.url + '/api/v1/catalog/packages'), 503, 'storage-unavailable')
})


test('placement evidence is an exact authenticated read and viewer mutations stay denied', async (t) => {
  const { app, admin, viewer } = await fixture(t, true)
  const placementDefinition = await syntheticPlacementDefinition()
  const created = await admin(app.url + '/api/v1/catalog/drafts', mutation(app, {
    kind: 'rules', packageId: 'synthetic.placement', baseRevision: 0, reason: 'Synthetic placement API test',
  }))
  assert.equal(created.status, 200)
  const draft = await created.json()
  const updated = await admin(app.url + '/api/v1/catalog/drafts/' + draft.id, mutation(app, {
    revision: 1,
    content: {
      definitions: [], placementDefinitions: [placementDefinition], codeProfile: syntheticPlacementCodeProfile(),
    },
  }, 'PUT'))
  assert.equal(updated.status, 200)
  const publishedResponse = await admin(app.url + '/api/v1/catalog/drafts/' + draft.id + '/publish', mutation(app, {
    revision: 2, reason: 'Publish synthetic placement evidence',
  }))
  assert.equal(publishedResponse.status, 200)
  const published = await publishedResponse.json()
  const exact = app.url + '/api/v1/catalog/packages/rules/synthetic.placement/1'
  const evidenceUrl = exact + '/placement-evidence'
  await error(await fetch(evidenceUrl), 401, 'unauthenticated')
  const initial = await viewer(evidenceUrl)
  assert.equal(initial.status, 200)
  const initialEvidence = await initial.json()
  assert.equal(initialEvidence.package.digest, published.digest)
  assert.deepEqual(initialEvidence.comparisons, [])
  assert.deepEqual(initialEvidence.reviews, [])

  for (const [gate, decision] of [['G3', 'reconciled'], ['G4', 'reviewed']]) {
    const attested = await admin(exact + '/attestations', mutation(app, {
      digest: published.digest, subjectDigest: published.digest, reviewer: 'Synthetic ' + gate + ' reviewer',
      scope: 'rectangular-smoke-grid@1', decision, note: 'Synthetic review only', gate,
    }))
    assert.equal(attested.status, 200)
  }
  const evidence = await (await viewer(evidenceUrl)).json()
  assert.equal(evidence.comparisons.length, 1)
  assert.equal(evidence.reviews.length, 1)
  assert.equal(evidence.comparisons[0].decision, 'reconciled')
  assert.equal(evidence.reviews[0].decision, 'reviewed')
  await error(await viewer(exact + '/attestations', mutation(app, {
    digest: published.digest, subjectDigest: published.digest, reviewer: 'Viewer',
    scope: 'rectangular-smoke-grid@1', decision: 'reviewed', note: 'Denied', gate: 'G4',
  })), 403, 'forbidden')
  await error(await viewer(app.url + '/api/v1/catalog/packages/rules/synthetic.placement/99/placement-evidence'), 404, 'not-found')

  assert.equal((await admin(app.url + '/api/v1/catalog/packages/import', mutation(app, syntheticPackage))).status, 200)
  await error(await viewer(app.url + '/api/v1/catalog/packages/rules/synthetic.catalog/1/placement-evidence'), 404, 'not-found')
})
