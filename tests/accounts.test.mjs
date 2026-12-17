import { otp } from '../server/factors.ts'
import { independentOtp } from './totpFixture.ts'
test('RFC 6238 SHA-1 last six digits', () => {
  assert.equal(otp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 1), '287082')
})
import test from 'node:test'
import assert from 'node:assert/strict'
import { start } from '../server/api.ts'
import { makeProject, uid } from '../shared/design.ts'

test('first admin, local roles, logout, expiry and lockout are enforced on the service', async (t) => {
  let now = 10
  const app = await start(0, ':memory:', () => now)
  t.after(() => app.close())
  const base = app.url + '/api/v1/'
  let probe = ''
  const call = (path, cookie = '', data, method = data ? 'POST' : 'GET', extra = {}) =>
    fetch(base + path, {
      method,
      headers: {
        origin: app.url,
        'content-type': 'application/json',
        cookie: [probe, cookie].filter(Boolean).join('; '),
        ...extra,
      },
      body: data && JSON.stringify(data),
    })
  const firstSession = await call('session')
  assert.equal((await firstSession.json()).cookies, false)
  const probeHeader = firstSession.headers.get('set-cookie')
  assert.match(probeHeader, /^studio_probe_\d+=1;/)
  for (const attr of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api/v1/'])
    assert.ok(probeHeader.includes(attr))
  probe = probeHeader.split(';')[0]
  assert.equal((await (await call('session')).json()).cookies, true)
  assert.equal(
    (
      await call(
        'setup',
        '',
        { username: 'Owner', password: uid(), code: app.setupCode },
        'POST',
        { cookie: '' },
      )
    ).status,
    412,
  )
  assert.equal(
    (
      await call('login', '', { username: 'Owner', password: uid() }, 'POST', { cookie: '' })
    ).status,
    412,
  )
  assert.equal(
    (
      await call(
        'factor',
        '',
        { ticket: uid() + uid(), factor: '123456' },
        'POST',
        { cookie: '' },
      )
    ).status,
    412,
  )
  assert.equal((await (await call('session', '', undefined, 'GET', { cookie: '' })).json()).setup, true)
  const account = { username: 'Owner', password: uid() }
  const viewer = { username: 'Observer', password: uid() }
  const credentials = { ...account, code: app.setupCode }
  for (const path of ['projects', 'preferences', 'accounts'])
    assert.equal((await call(path)).status, 401)
  assert.equal((await call('setup', '', { ...credentials, code: uid() })).status, 403)
  assert.equal((await call('setup', '', { ...credentials, password: 'short' })).status, 400)
  async function enroll(r) {
    assert.equal(r.status, 202)
    assert.equal(r.headers.get('set-cookie'), null)
    const { ticket, secret } = await r.json()
    const factor = independentOtp(secret, Math.floor(now / 30000))
    const result = await call('factor', '', { ticket, factor })
    assert.equal(result.status, 200)
    assert.equal((await call('factor', '', { ticket, factor })).status, 401)
    return result
  }
  const first = await enroll(await call('setup', '', credentials))
  assert.equal(first.status, 200)
  const header = first.headers.get('set-cookie')
  for (const attr of ['HttpOnly', 'Secure', 'SameSite=Strict']) assert.ok(header.includes(attr))
  const admin = header.split(';')[0]
  assert.equal((await call('setup', '', credentials)).status, 409)
  const p = makeProject('Private draft')
  const path = 'projects/' + p.id
  assert.equal((await call(path, admin, { revision: 0, project: p }, 'PUT')).status, 200)
  assert.equal((await call(path, admin, undefined, 'GET', { cookie: admin })).status, 200)
  const add = { ...viewer, role: 'User', create: false, edit: false }
  assert.equal((await call('accounts', admin, add)).status, 201)
  assert.equal((await call('accounts', admin, { ...add, username: 'observer' })).status, 409)
  const list = await (await call('accounts', admin)).json()
  assert.equal(list.length, 2)
  assert.deepEqual(Object.keys(list[0]).sort(), [
    'create',
    'disabled',
    'edit',
    'id',
    'projects',
    'role',
    'username',
  ])
  const before = await enroll(await call('login', '', viewer))
  const prior = before.headers.get('set-cookie').split(';')[0]
  const { kit } = await before.json()
  assert.deepEqual(await (await call('projects', prior)).json(), [])
  for (const suffix of ['', '/1', '/history'])
    assert.equal((await call(path + suffix, prior)).status, 404)
  const grant = {
    id: list.find((r) => r.username === viewer.username).id,
    edit: false,
    create: false,
    disabled: false,
    role: 'User',
    projects: [p.id],
  }
  assert.equal((await call('access', prior, grant)).status, 403)
  assert.equal((await call('access', admin, grant)).status, 200)
  assert.equal((await call(path, prior)).status, 401)
  const { ticket } = await (await call('login', '', viewer)).json()
  const login = await call('factor', '', { ticket, factor: kit.codes[0] })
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
  const challenge = await (await call('login', '', viewer)).json()
  assert.equal(
    (await call('factor', '', { ticket: challenge.ticket, factor: kit.codes[0] })).status,
    401,
  )
  const recover = {
    username: viewer.username,
    rescue: kit.rescue,
    proof: viewer.password,
    password: uid(),
  }
  assert.equal((await call('recover', '', { ...recover, proof: uid() })).status, 401)
  assert.equal((await call('recover', '', recover)).status, 200)
  assert.equal((await call('recover', '', recover)).status, 401)
  assert.equal((await call('login', '', viewer)).status, 401)
  await enroll(await call('login', '', { username: viewer.username, password: recover.password }))
})

test('STUDIO_FACTOR=off issues a direct session without an authenticator', async (t) => {
  process.env.STUDIO_FACTOR = 'off'
  t.after(() => {
    delete process.env.STUDIO_FACTOR
  })
  let now = 10
  const app = await start(0, ':memory:', () => now)
  t.after(() => app.close())
  const base = app.url + '/api/v1/'
  let probe = ''
  const call = (path, cookie = '', data) =>
    fetch(base + path, {
      method: data ? 'POST' : 'GET',
      headers: {
        origin: app.url,
        'content-type': 'application/json',
        cookie: [probe, cookie].filter(Boolean).join('; '),
      },
      body: data && JSON.stringify(data),
    })
  probe = (await call('session')).headers.get('set-cookie').split(';')[0]
  const password = uid()
  const setup = await call('setup', '', { username: 'Solo', password, code: app.setupCode })
  assert.equal(setup.status, 200)
  const body = await setup.json()
  assert.equal(body.user.username, 'Solo')
  assert.equal(body.kit, undefined)
  const cookie = setup.headers.get('set-cookie').split(';')[0]
  const confirmed = await (await call('session', cookie)).json()
  assert.equal(confirmed.user.username, 'Solo')
  const login = await call('login', '', { username: 'Solo', password })
  assert.equal(login.status, 200)
  assert.equal((await login.json()).user.username, 'Solo')
  assert.equal((await call('login', '', { username: 'Solo', password: uid() })).status, 401)
})
