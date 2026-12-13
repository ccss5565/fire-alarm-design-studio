import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { start } from '../server/api.ts'
import { signedIn } from './local-user.mjs'
import { makeProject, uid } from '../shared/design.ts'
test('interruption between staging and autosave survives restart without bypassing locks or overwriting newer work', async (t) => {
  let now = Date.now()
  const path = join(mkdtempSync(join(tmpdir(), 'interrupt-')), 'studio.sqlite')
  let app = await start(0, path, () => now)
  t.after(() => app.close())
  let fetch = await signedIn(app)
  const p = makeProject('Committed')
  const headers = {
    'content-type': 'application/json',
    'x-studio-editor': uid(),
    'x-studio-revision': '1',
  }
  const request = (suffix = '', method = 'GET', body, extra = {}) =>
    fetch(app.url + '/api/v1/projects/' + p.id + suffix, {
      method,
      headers: { ...headers, origin: app.url, ...extra },
      body: body && JSON.stringify(body),
    })
  assert.equal((await request('', 'PUT', { project: p, revision: 0 })).status, 200)
  const draft = (seq, name) =>
    request(
      '/draft',
      'PUT',
      { project: { ...p, name }, revision: 1 },
      { 'x-studio-sequence': String(seq) },
    )
  assert.equal((await draft(1, 'Not held')).status, 423)
  assert.equal((await request('/lease', 'POST')).status, 200)
  assert.equal((await draft(2, 'Unsaved')).status, 200)
  assert.equal((await draft(1, 'Delayed')).status, 200)
  await app.close()
  now += 91000
  app = await start(0, path, () => now)
  fetch = await signedIn(app)
  const saved = await (await request()).json()
  assert.equal(saved.revision, 1)
  assert.equal(saved.project.name, 'Committed')
  assert.equal(saved.interrupted.project.name, 'Unsaved')
  assert.equal((await (await request('/1')).json()).interrupted, undefined)
  headers['x-studio-editor'] = uid()
  assert.equal((await request('/lease', 'POST')).status, 200)
  assert.equal(
    (await request('', 'PUT', { project: saved.interrupted.project, revision: 1 })).status,
    200,
  )
  assert.equal((await draft(3, 'Stale')).status, 409)
  const after = await (await request()).json()
  assert.equal(after.interrupted, undefined)
  assert.equal(after.revision, 2)
  assert.equal(after.project.name, 'Unsaved')
  assert.equal((await (await request('/1')).json()).project.name, 'Committed')
  const events = await (await fetch(app.url + '/api/v1/activity')).json()
  assert.ok(events.events.some((e) => e.event === 'Editor acquired'))
  assert.equal(events.events.filter((e) => e.event === 'Revision saved').length, 2)
})
