import test from 'node:test'
import assert from 'node:assert/strict'
import { start } from '../server/api.ts'
import { makeProject, uid } from '../shared/design.ts'

test('first admin, local roles, logout, expiry and lockout are enforced on the service', async (t) => {
  let now = 10
  const app = await start(0, ':memory:', () => now)
  t.after(() => app.close())
  const base = app.url + '/api/v1/'
  const call = (path, cookie = '', data, method = data ? 'POST' : 'GET', extra = {}) =>
    fetch(base + path, {
      method,
      headers: { origin: app.url, 'content-type': 'application/json', cookie, ...extra },
      body: data && JSON.stringify(data),
    })
  const account = { username: 'Owner', password: uid() }
  const viewer = { username: 'Observer', password: uid() }
  const credentials = { ...account, code: app.setupCode }
  for (const path of ['projects', 'preferences', 'accounts'])
    assert.equal((await call(path)).status, 401)
  assert.equal((await call('setup', '', { ...credentials, code: uid() })).status, 403)
  assert.equal((await call('setup', '', { ...credentials, password: 'short' })).status, 400)
  const first = await call('setup', '', credentials)
  assert.equal(first.status, 200)
  const header = first.headers.get('set-cookie')
  for (const attr of ['HttpOnly', 'Secure', 'SameSite=Strict']) assert.ok(header.includes(attr))
  const admin = header.split(';')[0]
  assert.equal((await call('setup', '', credentials)).status, 409)
  const p = makeProject('Private draft')
  const path = 'projects/' + p.id
  assert.equal((await call(path, admin, { revision: 0, project: p }, 'PUT')).status, 200)
  const add = { ...viewer, role: 'User', create: false, edit: false }
  assert.equal((await call('accounts', admin, add)).status, 201)
  assert.equal((await call('accounts', admin, { ...add, username: 'observer' })).status, 409)
  const list = await (await call('accounts', admin)).json()
  assert.equal(list.length, 2)
  assert.deepEqual(Object.keys(list[0]).sort(), ['create', 'edit', 'id', 'role', 'username'])
  const login = await call('login', '', viewer)
  assert.equal(login.status, 200)
  const reader = login.headers.get('set-cookie').split(';')[0]
  assert.equal((await call('accounts', reader)).status, 403)
  assert.equal((await call('accounts', reader, add)).status, 403)
  assert.equal((await call(path, reader)).status, 200)
  assert.equal(
    (
      await call(path + '/lease', reader, {}, 'POST', {
        'x-studio-editor': uid(),
        'x-studio-revision': '1',
      })
    ).status,
    403,
  )
  assert.equal((await call(path, reader, { revision: 1, project: p }, 'PUT')).status, 403)
  const another = makeProject('Other')
  assert.equal(
    (await call('projects/' + another.id, reader, { revision: 0, project: another }, 'PUT')).status,
    403,
  )
  assert.equal(
    (await call('logout', reader, {}, 'POST', { origin: 'https://example.invalid' })).status,
    403,
  )
  assert.equal((await call('logout', reader, {})).status, 200)
  assert.equal((await call(path, reader)).status, 401)
  assert.equal((await call(path, admin)).status, 200)
  now += 31 * 60000
  assert.equal((await call(path, admin)).status, 401)
  for (let i = 0; i < 5; i++)
    assert.equal((await call('login', '', { ...viewer, password: uid() })).status, 401)
  assert.equal((await call('login', '', viewer)).status, 429)
  now += 61 * 1000
  assert.equal((await call('login', '', viewer)).status, 200)
})
