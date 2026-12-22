import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, createHash } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { start } from '../server/api.ts'
import { signedIn } from './local-user.mjs'
import { structuralDigest } from '../shared/planGeneration.ts'
import { syntheticGenerationCandidateInput } from './fixtures/generation-acceptance.mjs'

async function importPackage(request, app, pkg) {
  const response = await request(app.url + '/api/v1/catalog/packages/import', {
    method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' }, body: JSON.stringify(pkg),
  })
  assert.equal(response.status, 200, `${pkg.kind}:${pkg.id}: ${await response.text()}`)
}

async function harness(t) {
  const directory = mkdtempSync(join(tmpdir(), 'generation-api-'))
  const path = join(directory, 'studio.sqlite')
  const app = await start(0, path, Date.now, undefined, undefined, join(directory, 'catalog.sqlite'))
  t.after(() => app.close())
  const request = await signedIn(app)
  const fixture = await syntheticGenerationCandidateInput()
  const actor = (await (await request(app.url + '/api/v1/session')).json()).user.id
  fixture.input.generatedBy = actor
  for (const pkg of fixture.packages) await importPackage(request, app, pkg)
  for (const collection of [fixture.evidence.review, ...fixture.evidence.placementEvidence]) {
    for (const gate of ['comparisons', 'reviews']) {
      const installed = []
      for (const row of collection[gate]) {
        const response = await request(app.url + `/api/v1/catalog/packages/rules/${row.packageId}/${fixture.packages.find(pkg => pkg.id === row.packageId).revision}/attestations`, {
          method: 'POST', headers: { origin: app.url, 'content-type': 'application/json' }, body: JSON.stringify({
            digest: row.digest, reviewer: row.reviewer, subjectDigest: row.subjectDigest, scope: row.scope,
            decision: row.decision, note: row.note, gate: row.gate,
          }),
        })
        const body = await response.text()
        assert.equal(response.status, 200, body)
        installed.push(JSON.parse(body))
      }
      collection[gate] = installed
    }
  }
  const endpoint = app.url + '/api/v1/projects/' + fixture.base.id
  const editor = randomUUID()
  const seed = new DatabaseSync(path)
  const compact = { ...fixture.base, sources: fixture.base.sources.map(({ id, name, type }) => ({ id, name, type })) }
  seed.prepare('INSERT INTO projects VALUES(?,?,?,?)').run(
    fixture.base.id, 1, '2026-12-21T00:00:00.000Z', JSON.stringify(compact),
  )
  for (const source of fixture.base.sources) {
    seed.prepare('INSERT INTO originals VALUES(?,?,?)').run(fixture.base.id, source.id, source.base64)
  }
  seed.close()
  const lease = await request(endpoint + '/lease', {
    method: 'POST', headers: { origin: app.url, 'x-studio-editor': editor, 'x-studio-revision': '1' },
  })
  assert.equal(lease.status, 200, await lease.text())
  async function rows() {
    const db = new DatabaseSync(path)
    db.prepare('ATTACH DATABASE ? AS identity').run(path + '.accounts.sqlite')
    const result = {
      projects: db.prepare('SELECT revision,updated,snapshot FROM projects WHERE id=? ORDER BY revision').all(fixture.base.id),
      history: db.prepare("SELECT seq,event,detail FROM identity.activity WHERE subject=? AND event='Revision saved' ORDER BY seq").all(fixture.base.id),
    }
    db.close()
    return result
  }
  async function acceptance(acceptanceId) {
    const db = new DatabaseSync(path)
    db.prepare('ATTACH DATABASE ? AS identity').run(path + '.accounts.sqlite')
    const row = db.prepare('SELECT state,error_code FROM identity.generation_acceptances WHERE project=? AND acceptance_id=?')
      .get(fixture.base.id, acceptanceId)
    db.close()
    return row ? { ...row } : undefined
  }
  async function save(candidate, intent, extra = {}) {
    return request(endpoint, {
      method: 'PUT', headers: { origin: app.url, 'content-type': 'application/json', 'x-studio-editor': editor },
      body: JSON.stringify({ revision: 1, project: candidate, generation: intent, ...extra }),
    })
  }
  return { ...fixture, app, request, endpoint, editor, actor, path, save, rows, acceptance }
}

async function mutatedAttempt(original, mutate = () => {}) {
  const candidate = structuredClone(original.candidate)
  const acceptanceId = randomUUID()
  const record = candidate.engineering.generations.find(item => item.generationId === original.intent.generationId)
  record.acceptanceId = acceptanceId
  mutate(candidate)
  for (const generation of candidate.engineering.generations) {
    const unsigned = structuredClone(generation)
    delete unsigned.digest
    generation.digest = await structuralDigest(unsigned)
  }
  const intent = { ...structuredClone(original.intent), acceptanceId, candidate }
  intent.candidateStructuralDigest = await structuralDigest(candidate)
  return { candidate, intent }
}

test('server independently reconstructs and atomically commits one generation; identical replay never double-applies', async (t) => {
  const context = await harness(t)
  const { buildGenerationCandidate, setGenerationEvidenceProvider } = await import('../shared/generation.ts')
  setGenerationEvidenceProvider(() => context.evidence)
  t.after(() => setGenerationEvidenceProvider(undefined))
  const built = await buildGenerationCandidate(context.input)
  const first = await context.save(built.candidate, built.intent)
  const firstBody = await first.text()
  assert.equal(first.status, 200, firstBody)
  const saved = JSON.parse(firstBody)
  assert.equal(saved.revision, 2)
  const committed = await context.request(context.endpoint)
  const snapshot = await committed.json()
  assert.equal(snapshot.project.engineering.generations.length, 1)
  assert.equal(snapshot.project.engineering.generations[0].output.sha256, built.intent.expectedPdfSha256)
  assert.equal(snapshot.project.engineering.selections.length, 0)
  assert.equal(snapshot.project.engineering.calculationRuns.length, 0)
  const once = await context.rows()
  const replay = await context.save(built.candidate, built.intent)
  assert.equal(replay.status, 200)
  assert.deepEqual(await replay.json(), saved)
  assert.deepEqual(await context.rows(), once)
})

test('schema-valid forged calculations, scene, PDF, unrelated fields, history and structure reach reconstruction and preserve project bytes', async (t) => {
  const context = await harness(t)
  const { buildGenerationCandidate, setGenerationEvidenceProvider } = await import('../shared/generation.ts')
  setGenerationEvidenceProvider(() => context.evidence)
  t.after(() => setGenerationEvidenceProvider(undefined))
  const original = await buildGenerationCandidate(context.input)
  const before = await context.rows()
  assert.ok(original.candidate.floors[0].devices.length > 1)
  assert.ok(original.candidate.floors[0].routes.length > 1)
  assert.ok(original.candidate.engineering.placementDecisions.length > 1)
  const mutations = [
    ['calculation', candidate => { candidate.engineering.generations[0].electrical.calculation.circuits[0].drop = 0 }],
    ['scene', candidate => { candidate.engineering.generations[0].scene.observations.sheet.title = 'Forged title' }],
    ['PDF', candidate => { candidate.engineering.generations[0].output.base64 = Buffer.from('forged').toString('base64') }],
    ['unrelated', candidate => { candidate.name = 'Unrelated edit' }],
    ['history', candidate => {
      const generatedBy = randomUUID()
      candidate.engineering.placementDecisions[0].content.generatedBy = generatedBy
      candidate.engineering.placementDecisions[0].content.placementInputs.generatedBy = generatedBy
    }],
    ['missing device', candidate => { candidate.floors[0].devices.pop() }],
    ['extra device', candidate => {
      const device = structuredClone(candidate.floors[0].devices[0])
      device.id = randomUUID()
      candidate.floors[0].devices.push(device)
    }],
    ['reordered devices', candidate => { candidate.floors[0].devices.reverse() }],
    ['missing decision', candidate => { candidate.engineering.placementDecisions.pop() }],
    ['reordered decisions', candidate => { candidate.engineering.placementDecisions.reverse() }],
    ['missing route', candidate => { candidate.floors[0].routes.pop() }],
    ['reordered routes', candidate => { candidate.floors[0].routes.reverse() }],
    ['extra generation record', candidate => {
      const record = structuredClone(candidate.engineering.generations[0])
      record.generationId = randomUUID()
      candidate.engineering.generations.push(record)
    }],
  ]
  for (const [name, mutate] of mutations) {
    await t.test(name, async () => {
      const { candidate, intent } = await mutatedAttempt(original, mutate)
      const { generationIntentSchema } = await import('../shared/generationAcceptance.ts')
      const parsed = await generationIntentSchema.safeParseAsync(intent)
      assert.ok(parsed.success, JSON.stringify(parsed.error?.issues))
      const response = await context.save(candidate, intent)
      const body = await response.text()
      assert.ok(response.status >= 400 && response.status < 500, body)
      assert.deepEqual(await context.acceptance(intent.acceptanceId), {
        state: 'rejected', error_code: 'validation-failed',
      }, body)
      assert.deepEqual(await context.rows(), before)
    })
  }
})

test('changed durable original bytes reject at the source hash without a project write', async (t) => {
  const context = await harness(t)
  const { buildGenerationCandidate, setGenerationEvidenceProvider } = await import('../shared/generation.ts')
  setGenerationEvidenceProvider(() => context.evidence)
  t.after(() => setGenerationEvidenceProvider(undefined))
  const built = await buildGenerationCandidate(context.input)
  const before = await context.rows()
  const db = new DatabaseSync(context.path)
  db.prepare('UPDATE originals SET data=? WHERE project=? AND id=?')
    .run(Buffer.from('%PDF-different').toString('base64'), context.base.id, built.record.request.source.sourceId)
  db.close()
  const response = await context.save(built.candidate, built.intent)
  const body = await response.text()
  assert.ok(response.status >= 400 && response.status < 500, body)
  assert.deepEqual(await context.acceptance(built.intent.acceptanceId), {
    state: 'rejected', error_code: 'digest-conflict',
  }, body)
  assert.deepEqual(await context.rows(), before)
})

test('mismatched source or page identities and malformed generation commands reject before a project write', async (t) => {
  const context = await harness(t)
  const { buildGenerationCandidate, setGenerationEvidenceProvider } = await import('../shared/generation.ts')
  setGenerationEvidenceProvider(() => context.evidence)
  t.after(() => setGenerationEvidenceProvider(undefined))
  const built = await buildGenerationCandidate(context.input)
  const before = await context.rows()
  const wrongHash = createHash('sha256').update('different').digest('hex')
  for (const intent of [
    { ...built.intent, sourceSha256: wrongHash },
    { ...built.intent, page: 2 },
    { ...built.intent, unknown: true },
  ]) {
    const response = await context.save(built.candidate, intent)
    assert.ok(response.status >= 400, 'expected rejection')
    assert.deepEqual(await context.rows(), before)
  }
})

test('a lost generation lease rejects before ledger execution and preserves project bytes', async (t) => {
  const context = await harness(t)
  const { buildGenerationCandidate, setGenerationEvidenceProvider } = await import('../shared/generation.ts')
  setGenerationEvidenceProvider(() => context.evidence)
  t.after(() => setGenerationEvidenceProvider(undefined))
  const built = await buildGenerationCandidate(context.input)
  const before = await context.rows()
  const response = await context.request(context.endpoint, {
    method: 'PUT',
    headers: { origin: context.app.url, 'content-type': 'application/json', 'x-studio-editor': randomUUID() },
    body: JSON.stringify({ revision: 1, project: built.candidate, generation: built.intent }),
  })
  assert.equal(response.status, 423)
  assert.equal(await context.acceptance(built.intent.acceptanceId), undefined)
  assert.deepEqual(await context.rows(), before)
})

test('a stale generation base rejects a new identity without changing the committed revision', async (t) => {
  const context = await harness(t)
  const { buildGenerationCandidate, setGenerationEvidenceProvider } = await import('../shared/generation.ts')
  setGenerationEvidenceProvider(() => context.evidence)
  t.after(() => setGenerationEvidenceProvider(undefined))
  const built = await buildGenerationCandidate(context.input)
  const first = await context.save(built.candidate, built.intent)
  assert.equal(first.status, 200, await first.text())
  const before = await context.rows()
  const stale = await mutatedAttempt(built)
  const response = await context.save(stale.candidate, stale.intent)
  assert.equal(response.status, 409)
  assert.deepEqual(await context.acceptance(stale.intent.acceptanceId), {
    state: 'rejected', error_code: 'revision-conflict',
  })
  assert.deepEqual(await context.rows(), before)
})
