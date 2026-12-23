import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { start } from '../../server/api.ts'
import { signedIn } from '../local-user.mjs'
import { syntheticGenerationCandidateInput } from './generation-acceptance.mjs'

async function importPackage(request, app, pkg) {
  const response = await request(app.url + '/api/v1/catalog/packages/import', {
    method: 'POST',
    headers: { origin: app.url, 'content-type': 'application/json' },
    body: JSON.stringify(pkg),
  })
  assert.equal(response.status, 200, `${pkg.kind}:${pkg.id}: ${await response.text()}`)
}

export async function harness(t) {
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
        const response = await request(
          app.url +
            `/api/v1/catalog/packages/rules/${row.packageId}/${fixture.packages.find((pkg) => pkg.id === row.packageId).revision}/attestations`,
          {
            method: 'POST',
            headers: { origin: app.url, 'content-type': 'application/json' },
            body: JSON.stringify({
              digest: row.digest,
              reviewer: row.reviewer,
              subjectDigest: row.subjectDigest,
              scope: row.scope,
              decision: row.decision,
              note: row.note,
              gate: row.gate,
            }),
          },
        )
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
  const compact = {
    ...fixture.base,
    sources: fixture.base.sources.map(({ id, name, type }) => ({ id, name, type })),
  }
  seed
    .prepare('INSERT INTO projects VALUES(?,?,?,?)')
    .run(fixture.base.id, 1, '2026-12-21T00:00:00.000Z', JSON.stringify(compact))
  for (const source of fixture.base.sources) {
    seed.prepare('INSERT INTO originals VALUES(?,?,?)').run(fixture.base.id, source.id, source.base64)
  }
  seed.close()
  const lease = await request(endpoint + '/lease', {
    method: 'POST',
    headers: { origin: app.url, 'x-studio-editor': editor, 'x-studio-revision': '1' },
  })
  assert.equal(lease.status, 200, await lease.text())
  async function rows() {
    const db = new DatabaseSync(path)
    db.prepare('ATTACH DATABASE ? AS identity').run(path + '.accounts.sqlite')
    const result = {
      projects: db
        .prepare('SELECT revision,updated,snapshot FROM projects WHERE id=? ORDER BY revision')
        .all(fixture.base.id),
      history: db
        .prepare(
          "SELECT seq,event,detail FROM identity.activity WHERE subject=? AND event='Revision saved' ORDER BY seq",
        )
        .all(fixture.base.id),
    }
    db.close()
    return result
  }
  async function acceptance(acceptanceId) {
    const db = new DatabaseSync(path)
    db.prepare('ATTACH DATABASE ? AS identity').run(path + '.accounts.sqlite')
    const row = db
      .prepare(
        'SELECT state,error_code FROM identity.generation_acceptances WHERE project=? AND acceptance_id=?',
      )
      .get(fixture.base.id, acceptanceId)
    db.close()
    return row ? { ...row } : undefined
  }
  async function save(candidate, intent, extra = {}) {
    return request(endpoint, {
      method: 'PUT',
      headers: { origin: app.url, 'content-type': 'application/json', 'x-studio-editor': editor },
      body: JSON.stringify({ revision: 1, project: candidate, generation: intent, ...extra }),
    })
  }
  return { ...fixture, app, request, endpoint, editor, actor, path, save, rows, acceptance }
}

export async function commitSyntheticGeneration(t, comparison = null) {
  const context = await harness(t)
  const { buildGenerationCandidate } = await import('../../shared/generation.ts')
  const built = await buildGenerationCandidate({ ...context.input, comparison, evidence: context.evidence })
  const response = await context.save(built.candidate, built.intent)
  assert.equal(response.status, 200, await response.text())
  const snapshot = await (await context.request(context.endpoint)).json()
  assert.deepEqual(snapshot.project, built.candidate)
  return { ...context, ...built, snapshot }
}
