import { otp } from '../server/factors.ts'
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
    const { setup } = await (await fetch(base + 'session')).json()
    const response = await fetch(base + (setup ? 'setup' : 'login'), {
      method: 'POST',
      headers: { origin: url, 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'Fixture', password, ...(setup ? { code: setupCode } : {}) }),
    })
    assert.equal(response.status, 202)
    const { ticket, secret } = await response.json()
    const file = app.testKit
    if (file && !secret) spares = JSON.parse(readFileSync(file, 'utf8'))
    const factor = secret ? otp(secret, Math.floor(Date.now() / 30000)) : spares.shift()
    const done = await fetch(base + 'factor', {
      method: 'POST',
      headers: { origin: url, 'content-type': 'application/json' },
      body: JSON.stringify({ ticket, factor }),
    })
    assert.equal(done.status, 200)
    if (secret) spares = (await done.json()).kit.codes
    if (file) writeFileSync(file, JSON.stringify(spares), { mode: 0o600 })
    cookies.set(url, done.headers.get('set-cookie').split(';')[0])
  }
  return (url, init = {}) =>
    fetch(url, { ...init, headers: { ...init.headers, cookie: cookies.get(new URL(url).origin) } })
}
