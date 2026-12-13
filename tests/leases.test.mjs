import { signedIn } from './local-user.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { start } from '../server/api.ts'
import { makeProject, uid } from '../shared/design.ts'

test('one writer per project across two local services, including expiry and stale clients', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-lease-'))
  const path = join(dir, 'projects.sqlite')
  let now = Date.now()
  const a = await start(0, path, () => now)
  const b = await start(0, path, () => now)
  t.after(async () => {
    await Promise.all([a.close(), b.close()])
    rmSync(dir, { recursive: true, force: true })
  })
  const fetch = await signedIn(a, b)
  const p = makeProject('Synthetic lease')
  const other = makeProject('Independent')
  const first = uid(),
    second = uid()
  const url = (app, project = p) => app.url + '/api/v1/projects/' + project.id
  function lease(app, editor, method = 'POST', revision = 1, project = p, origin = app.url) {
    return fetch(url(app, project) + '/lease', {
      method,
      headers: { origin, 'x-studio-editor': editor, 'x-studio-revision': String(revision) },
    })
  }
  const save = (app, editor, revision, project = p) =>
    fetch(url(app, project), {
      method: 'PUT',
      headers: {
        origin: app.url,
        'content-type': 'application/json',
        ...(editor ? { 'x-studio-editor': editor } : {}),
      },
      body: JSON.stringify({ project, revision }),
    })
  assert.equal((await lease(a, first)).status, 404)
  assert.equal((await save(a, null, 0)).status, 200)
  assert.equal((await save(a, null, 1)).status, 423)
  assert.equal((await lease(a, first, 'POST', 1, p, b.url)).status, 403)
  assert.equal((await lease(a, 'invalid')).status, 400)
  const results = await Promise.all([lease(a, first), lease(b, second)])
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 423])
  const [owner, viewer, own, view] = results[0].ok ? [a, b, first, second] : [b, a, second, first]
  const { ttl } = await results.find((r) => r.ok).json()
  assert.ok(ttl > 1000)
  assert.equal((await save(viewer, null, 0, other)).status, 200)
  assert.equal((await lease(viewer, view, 'POST', 1, other)).status, 200)
  assert.equal((await save(viewer, view, 1)).status, 423)
  assert.equal((await lease(viewer, view, 'PUT')).status, 423)
  assert.equal((await lease(viewer, view, 'DELETE')).status, 423)
  assert.equal((await save(owner, own, 1, { ...p, name: 'Revised' })).status, 200)
  assert.equal((await save(owner, own, 1)).status, 409)
  for (const suffix of ['', '/1']) {
    const result = await (await fetch(url(viewer) + suffix)).json()
    assert.equal(result.project.name, suffix ? p.name : 'Revised')
    assert.ok(!JSON.stringify(result).includes(own))
  }
  now += ttl - 1
  assert.equal((await lease(owner, own, 'PUT')).status, 200)
  now += 1
  assert.equal((await lease(viewer, view, 'POST', 2)).status, 423)
  now += ttl - 1
  assert.equal((await lease(owner, own, 'PUT')).status, 423)
  assert.equal((await save(owner, own, 2)).status, 423)
  assert.equal((await lease(viewer, view, 'POST', 1)).status, 409)
  assert.equal((await lease(viewer, view, 'POST', 2)).status, 200)
  assert.equal((await lease(owner, own, 'DELETE')).status, 423)
  assert.equal((await save(owner, own, 2)).status, 423)
  assert.equal((await save(viewer, view, 2)).status, 200)
  assert.equal((await lease(viewer, view, 'DELETE')).status, 200)
  assert.equal((await lease(owner, own, 'POST', 3)).status, 200)
  const leave = (value, origin = owner.url) =>
    fetch(url(owner) + '/lease/release', {
      method: 'POST',
      headers: { origin },
      body: value,
    })
  assert.equal((await leave(own, viewer.url)).status, 403)
  assert.equal((await leave('x'.repeat(37))).status, 413)
  assert.equal((await leave(view)).status, 423)
  assert.equal((await leave(own)).status, 200)
  assert.equal((await lease(viewer, view, 'POST', 3)).status, 200)
  const next = uid()
  const rotate = (previous) =>
    fetch(url(viewer) + '/lease', {
      method: 'POST',
      headers: {
        origin: viewer.url,
        'x-studio-editor': next,
        'x-studio-previous': previous,
        'x-studio-revision': '3',
      },
    })
  assert.equal((await rotate(own)).status, 423)
  assert.equal((await rotate(view)).status, 200)
  assert.equal((await leave(view)).status, 423)
  assert.equal((await save(viewer, view, 3)).status, 423)
  assert.equal((await save(viewer, next, 3)).status, 200)
})
