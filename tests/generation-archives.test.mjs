import test from 'node:test'
import assert from 'node:assert/strict'
import { dirname, join } from 'node:path'
import { readdirSync } from 'node:fs'
import { start } from '../server/api.ts'
import { restore } from '../server/archives.ts'
import { signedIn } from './local-user.mjs'
import { commitSyntheticGeneration } from './fixtures/generation-server.mjs'
import { syntheticReferenceTarget } from './fixtures/synthetic-reference-index.mjs'
import * as generation from '../shared/generation.ts'

test('generated revision supports exact history Undo and Redo with an unchanged ledger', async (t) => {
  const h = await commitSyntheticGeneration(t)
  for (const [revision, project] of [
    [2, h.input.base],
    [3, h.candidate],
  ]) {
    const response = await h.request(h.endpoint, {
      method: 'PUT',
      headers: { origin: h.app.url, 'content-type': 'application/json', 'x-studio-editor': h.editor },
      body: JSON.stringify({ revision, project }),
    })
    assert.equal(response.status, 200, await response.text())
    const saved = await (await h.request(h.endpoint)).json()
    assert.equal(saved.revision, revision + 1)
    assert.deepEqual(saved.project, project)
  }
  assert.equal((await h.acceptance(h.intent.acceptanceId)).state, 'committed')
})

test('plaintext historical import and encrypted clean restore retain all generation evidence', async (t) => {
  const h = await commitSyntheticGeneration(t, {
    target: syntheticReferenceTarget(),
    intentionalTemplateFields: [],
  })
  assert.ok(h.record.comparison.differences.length)
  assert.ok(h.record.request.template.logo)
  const before = await h.rows()
  const post = (path, body) =>
    h.request(h.app.url + '/api/v1/' + path, {
      method: 'POST',
      headers: { origin: h.app.url, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  const response = await post('projects/import', { project: h.snapshot.project })
  const body = await response.json()
  assert.equal(response.status, 200, JSON.stringify(body.error))
  const backup = await post('backups', { hours: 1, keep: 1, now: true })
  const status = await backup.json()
  const archive = join(
    status.destination,
    readdirSync(status.destination).find((x) => x.endsWith('.fadsenc')),
  )
  const dir = join(dirname(h.path), 'restored')
  await restore(archive, status.keyPath, dir)
  const copy = await start(0, join(dir, 'studio.sqlite'))
  t.after(() => copy.close())
  const load = await signedIn(copy)
  const restored = await (await load(copy.url + '/api/v1/projects/' + h.base.id)).json()
  assert.deepEqual(restored.project, h.candidate)
  assert.equal(restored.revision, 2)
  for (const { project } of [body, restored]) {
    assert.deepEqual(project.sources, h.candidate.sources)
    assert.deepEqual(project.engineering.generations, h.candidate.engineering.generations)
    assert.deepEqual(project.engineering.placementDecisions, h.candidate.engineering.placementDecisions)
    const result = await generation.inspectCommittedGeneration({
      project,
      generationId: h.record.generationId,
      catalogPackages: [],
    })
    assert.deepEqual(result.integrity, [])
    assert.equal(result.replay, 'sealed-generation-evidence')
    assert.deepEqual(result.currentElectrical, h.record.electrical)
  }
  assert.deepEqual(await h.rows(), before)
})
