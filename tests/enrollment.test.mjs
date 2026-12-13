import test from 'node:test'
import assert from 'node:assert/strict'
import { start } from '../server/api.ts'
import { base32, enrollmentUri } from '../server/factors.ts'
import { decodeBase32, independentOtp } from './totpFixture.ts'

test('canonical Base32 round-trips independent 20-byte vectors', () => {
  const vectors = [Buffer.alloc(20), Buffer.alloc(20, 255), Buffer.from([...Array(20).keys()])]
  assert.equal(base32(vectors[0]), 'A'.repeat(32))
  assert.equal(base32(vectors[1]), '7'.repeat(32))
  for (const vector of vectors) {
    const secret = base32(vector)
    assert.match(secret, /^[A-Z2-7]{32}$/)
    assert.deepEqual(decodeBase32(secret), vector)
  }
  assert.throws(() => base32(Buffer.alloc(19)), /20 bytes/)
  assert.equal(
    enrollmentUri('Owner.Name', 'A'.repeat(32)),
    'otpauth://totp/Fire%20Alarm%20Design%20Studio%3AOwner.Name?secret=' +
      'A'.repeat(32) +
      '&issuer=Fire%20Alarm%20Design%20Studio&algorithm=SHA1&digits=6&period=30',
  )
})

async function enrollment(t) {
  let now = 60000
  const app = await start(0, ':memory:', () => now, 'enrollment-test')
  t.after(() => app.close())
  const first = await fetch(app.url + '/api/v1/session')
  const probe = first.headers.get('set-cookie').split(';')[0]
  const call = (path, data) =>
    fetch(app.url + '/api/v1/' + path, {
      method: data ? 'POST' : 'GET',
      headers: { origin: app.url, 'content-type': 'application/json', cookie: probe },
      body: data && JSON.stringify(data),
    })
  await call('session')
  const response = await call('setup', {
    username: 'Owner',
    password: 'synthetic-password-123',
    code: 'enrollment-test',
  })
  assert.equal(response.status, 202)
  const body = await response.json()
  return {
    call,
    body,
    setNow: (value) => {
      now = value
    },
  }
}

test('independent authenticator calculations enroll in all accepted time steps', async (t) => {
  for (const offset of [-1, 0, 1]) {
    const fixture = await enrollment(t)
    const { ticket, secret, uri } = fixture.body
    assert.equal(decodeBase32(secret).length, 20)
    const parsed = new URL(uri)
    assert.equal(parsed.protocol, 'otpauth:')
    assert.equal(parsed.host, 'totp')
    assert.equal(decodeURIComponent(parsed.pathname.slice(1)), 'Fire Alarm Design Studio:Owner')
    assert.equal(parsed.searchParams.get('secret'), secret)
    assert.equal(parsed.searchParams.get('issuer'), 'Fire Alarm Design Studio')
    assert.equal(parsed.searchParams.get('algorithm'), 'SHA1')
    assert.equal(parsed.searchParams.get('digits'), '6')
    assert.equal(parsed.searchParams.get('period'), '30')
    const factor = independentOtp(secret, 2 + offset)
    const result = await fixture.call('factor', { ticket, factor })
    assert.equal(result.status, 200)
    const login = await fixture.call('login', {
      username: 'Owner',
      password: 'synthetic-password-123',
    })
    const existing = await login.json()
    assert.equal(existing.secret, '')
    assert.equal(existing.uri, undefined)
  }
})

test('outside-window, expired, and exhausted challenges are rejected', async (t) => {
  const outside = await enrollment(t)
  assert.equal(
    (
      await outside.call('factor', {
        ticket: outside.body.ticket,
        factor: independentOtp(outside.body.secret, 4),
      })
    ).status,
    401,
  )

  const expired = await enrollment(t)
  expired.setNow(240001)
  assert.equal(
    (
      await expired.call('factor', {
        ticket: expired.body.ticket,
        factor: independentOtp(expired.body.secret, 2),
      })
    ).status,
    401,
  )

  const exhausted = await enrollment(t)
  const correct = independentOtp(exhausted.body.secret, 2)
  const wrong = String((Number(correct) + 1) % 1000000).padStart(6, '0')
  for (let attempt = 0; attempt < 5; attempt++)
    assert.equal(
      (
        await exhausted.call('factor', {
          ticket: exhausted.body.ticket,
          factor: wrong,
        })
      ).status,
      401,
    )
  assert.equal(
    (
      await exhausted.call('factor', {
        ticket: exhausted.body.ticket,
        factor: independentOtp(exhausted.body.secret, 2),
      })
    ).status,
    401,
  )
})
