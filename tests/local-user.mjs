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
    assert.equal(response.status, 200)
    cookies.set(url, response.headers.get('set-cookie').split(';')[0])
  }
  return (url, init = {}) =>
    fetch(url, { ...init, headers: { ...init.headers, cookie: cookies.get(new URL(url).origin) } })
}
