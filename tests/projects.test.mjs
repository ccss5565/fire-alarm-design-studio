import { signedIn } from './local-user.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { start } from '../server/api.ts'
import { projectSchema, makeProject, findings, lengthFeet } from '../shared/design.ts'

test('a new floor is unscaled and critical evidence cannot silently pass', () => {
  const p = makeProject('Test')
  assert.equal(p.floors.length, 1)
  assert.equal(
    lengthFeet(p.floors[0], [
      { x: 0, y: 0 },
      { x: 0, y: 10 },
    ]),
    null,
  )
  const issues = findings(p)
  for (const key of ['scale', 'profile', 'catalog', 'review'])
    assert.ok(issues.some((i) => i.code === key))
  assert.ok(issues.every((i) => i.status !== 'Pass'))
})
test('two-point scale converts the sum of legs without shortcutting corners', () => {
  const p = makeProject('Test')
  const floor = p.floors[0]
  floor.scale = { a: { x: 3, y: 4 }, b: { x: 0, y: 0 }, feet: 10 }
  assert.equal(
    lengthFeet(floor, [
      { x: 1, y: 1 },
      { x: 4, y: 1 },
      { x: 4, y: 5 },
    ]),
    14,
  )
  assert.ok(!findings(p).some((i) => i.code === 'scale'))
  assert.ok(findings(p).some((i) => i.code === 'review'))
  floor.scale.feet = 0
  assert.equal(projectSchema.safeParse(p).success, false)
  floor.scale = { a: { x: 5, y: 5 }, b: { x: 5, y: 5 }, feet: 10 }
  assert.equal(projectSchema.safeParse(p).success, false)
})
test('reject unsupported schemas, untrusted image data and invalid floor references', () => {
  const p = makeProject('Test')
  for (const invalid of [
    { schema: 2 },
    { floors: [] },
    { floors: [...p.floors, ...p.floors] },
    { name: '   ' },
    { sources: [{ id: 'x', name: 's', type: 'png', base64: 'PHN2Zz4=' }] },
    { floors: [{ ...p.floors[0], source: 'missing' }] },
  ])
    assert.equal(projectSchema.safeParse({ ...p, ...invalid }).success, false)
})
test('saved revisions survive a restart, a stale save cannot overwrite them', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-'))
  let api = await start(0, join(dir, 'projects.sqlite'))
  t.after(async () => {
    await api.close()
    rmSync(dir, { recursive: true, force: true })
  })
  let fetch = await signedIn(api)
  const p = makeProject('Original')
  const editor = crypto.randomUUID()
  const send = (revision, project = p) =>
    fetch(api.url + '/api/v1/projects/' + p.id, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', origin: api.url, 'x-studio-editor': editor },
      body: JSON.stringify({ revision, project }),
    })
  assert.equal((await send(0)).status, 200)
  const lock = await fetch(api.url + '/api/v1/projects/' + p.id + '/lease', {
    method: 'POST',
    headers: { origin: api.url, 'x-studio-editor': editor, 'x-studio-revision': '1' },
  })
  assert.equal(lock.status, 200)
  assert.equal((await send(1, { ...p, name: 'Revised' })).status, 200)
  assert.equal((await send(1)).status, 409)
  assert.equal((await send(2, { ...p, schema: 12 })).status, 400)
  await api.close()
  api = await start(0, join(dir, 'projects.sqlite'))
  fetch = await signedIn(api)
  const read = async (path) => {
    const res = await fetch(api.url + '/api/v1/projects' + path)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    return res.json()
  }
  assert.equal((await read(''))[0].name, 'Revised')
  assert.equal((await read('/' + p.id + '/1')).project.name, 'Original')
  assert.equal((await read('/' + p.id)).revision, 2)
})
test('local writes require the running app origin and valid JSON', async (t) => {
  const api = await start(0, ':memory:')
  t.after(() => api.close())
  const p = makeProject('Test')
  const fetch = await signedIn(api)
  const put = (origin, body) =>
    fetch(api.url + '/api/v1/projects/' + p.id, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', origin },
      body,
    })
  assert.equal(
    (await put('https://other.invalid', JSON.stringify({ revision: 0, project: p }))).status,
    403,
  )
  assert.equal((await put(api.url, 'broken')).status, 400)
  assert.deepEqual(await (await fetch(api.url + '/api/v1/projects')).json(), [])
})
