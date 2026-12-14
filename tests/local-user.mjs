import { independentOtp } from './totpFixture.ts'
import { readFileSync, writeFileSync } from 'node:fs'
let spares = []
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

// Disposable test accounts only. Never inject a bypass into the service.
const password = process.env.STUDIO_FIXTURE_PASSWORD || randomUUID()
export async function signedIn(...apps) {
  const cookies = new Map()
  for (const app of apps) {
    const { url, setupCode } = app
    const base = url + '/api/v1/'
    const jar = new Map()
    async function request(path, init = {}) {
      const response = await fetch(base + path, {
        ...init,
        headers: {
          origin: url,
          'content-type': 'application/json',
          cookie: [...jar.values()].join('; '),
          ...init.headers,
        },
      })
      for (const value of response.headers.getSetCookie()) {
        const pair = value.split(';')[0]
        jar.set(pair.split('=')[0], pair)
      }
      return response
    }
    const first = await request('session')
    const initial = await first.json()
    if (!initial.cookies) await request('session')
    const setup = initial.setup
    const response = await request(setup ? 'setup' : 'login', {
      method: 'POST',
      body: JSON.stringify({ username: 'Fixture', password, ...(setup ? { code: setupCode } : {}) }),
    })
    assert.equal(response.status, 202)
    const { ticket, secret } = await response.json()
    const file = app.testKit
    if (file && !secret) spares = JSON.parse(readFileSync(file, 'utf8'))
    const factor = secret
      ? independentOtp(secret, Math.floor(Date.now() / 30000))
      : spares.shift()
    const done = await request('factor', {
      method: 'POST',
      body: JSON.stringify({ ticket, factor }),
    })
    assert.equal(done.status, 200)
    if (secret) spares = (await done.json()).kit.codes
    if (file) writeFileSync(file, JSON.stringify(spares), { mode: 0o600 })
    cookies.set(url, [...jar.values()].join('; '))
  }
  return (url, init = {}) =>
    fetch(url, { ...init, headers: { ...init.headers, cookie: cookies.get(new URL(url).origin) } })
}

export async function signedInAs(app, username, accountPassword) {
  const jar = new Map()
  async function request(path, init = {}) {
    const response = await fetch(app.url + '/api/v1/' + path, {
      ...init,
      headers: {
        origin: app.url,
        'content-type': 'application/json',
        cookie: [...jar.values()].join('; '),
        ...init.headers,
      },
    })
    for (const value of response.headers.getSetCookie()) {
      const pair = value.split(';')[0]
      jar.set(pair.split('=')[0], pair)
    }
    return response
  }
  const first = await request('session')
  const initial = await first.json()
  if (!initial.cookies) await request('session')
  const response = await request('login', {
    method: 'POST',
    body: JSON.stringify({ username, password: accountPassword }),
  })
  assert.equal(response.status, 202)
  const { ticket, secret } = await response.json()
  assert.ok(secret, 'A newly created test account must complete genuine factor enrollment')
  const done = await request('factor', {
    method: 'POST',
    body: JSON.stringify({ ticket, factor: independentOtp(secret, Math.floor(Date.now() / 30000)) }),
  })
  assert.equal(done.status, 200)
  assert.ok((await done.json()).kit.codes.length > 0)
  return (url, init = {}) =>
    fetch(url, { ...init, headers: { ...init.headers, cookie: [...jar.values()].join('; ') } })
}
