# First-Run Cookies and Authenticator Reliability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. This repository requires inline execution unless the owner explicitly authorizes subagents.

**Goal:** Prevent blocked cookies from corrupting first-run state and make authenticator enrollment interoperable, QR-first, and resumable.

**Architecture:** Add a non-sensitive server-issued cookie probe and enforce it before identity mutations. Generate canonical 20-byte RFC 4648 Base32 secrets and standard `otpauth://` URIs in the identity service, then render those URIs with a pinned local SVG QR library. Keep credential, factor, recovery, and session rules intact and verify them with independent TOTP fixtures and isolated browser tests.

**Tech Stack:** Node 24.19.0, TypeScript 7, React 19, Zod 4, `qrcode` 1.5.4, Node test runner, Playwright 1.66.0.

**Approved spec:** `docs/superpowers/specs/2026-12-13-first-run-cookies-authenticator-design.md`

## Global Constraints

- Application `0.3.1`, specification `0.1.0`, project schema `1`; no SQLite migration.
- Work only on `dev/0.3.1-incomplete`; preserve earlier branches and draft PRs 1 and 2.
- NEXT-08 and NEXT-09 are in scope. NEXT-07 clipboard and NEXT-10 launcher shutdown state are separate tasks.
- Use synthetic accounts and disposable profiles only. Preserve installed 0.1.1, the interrupted 0.3.0 profile, and every existing profile.
- No authentication bypass, recovery-rule change, owner-PC installation, merge, or release.
- Cookie probes are transport checks, never authorization credentials. Preserve `HttpOnly`, `Secure`, `SameSite=Strict`, exact-origin checks, lockouts, and session rules.
- Generate QR codes locally. Never transmit, log, screenshot, or retain passwords, secrets, QR images, generated codes, or recovery material in evidence.
- Existing enrolled factors must continue to work without migration or secret rewriting.
- Expected authenticator codes in new tests must come from the independent fixture, never the production `otp` function.
- Update `CHANGELOG.md`, `KNOWN_ISSUES.md`, `PROGRESS.md`, `HANDOFF.md`, `TASKS.md`, `STATUS.md`, API/security/testing records, and evidence at the final implementation checkpoint.
- Use the workspace Node runtime and temporary directory in every shell:

```bash
export PATH="/c/Coding Projects/OnGuardBOS/.tools/node-v24.19.0-win-x64:/c/Coding Projects/OnGuardBOS/.tools/pwsh:$PATH"
export TEMP='C:\Coding Projects\OnGuardBOS\.tmp' TMP='C:\Coding Projects\OnGuardBOS\.tmp'
```

---

### Task 1: Server-verified cookie probe

**Files:**
- Modify: `server/accounts.ts:104-160,193-251`
- Test: `tests/accounts.test.mjs`
- Modify: `tests/local-user.mjs`
- Modify: `tests/office.test.mjs:53-90`

**Interfaces:**
- Produces: `GET /api/v1/session` returning `{ setup: boolean; user: Account | null; cookies: boolean }`.
- Produces: a port-specific `studio_probe_<port>=1` cookie with `Path=/api/v1/; HttpOnly; Secure; SameSite=Strict`.
- Enforces: `POST /setup`, `POST /login`, and `POST /factor` return `412` before body parsing or identity mutation when the probe is absent.
- Preserves: the existing `studio_<port>` authentication cookie and HTTP 428 administrator-reauthentication behavior.

- [ ] **Step 1: Add failing service and fixture coverage**

In `tests/accounts.test.mjs`, declare `let probe = ''` before `call` and include it in every request while allowing `extra.cookie` to override the complete header:

```js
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
```

Immediately after the `call` definition, add the probe round-trip and no-mutation checks:

```js
const firstSession = await call('session')
assert.equal((await firstSession.json()).cookies, false)
const probeHeader = firstSession.headers.get('set-cookie')
assert.match(probeHeader, /^studio_probe_\d+=1;/)
for (const attr of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api/v1/'])
  assert.ok(probeHeader.includes(attr))
probe = probeHeader.split(';')[0]
assert.equal((await (await call('session')).json()).cookies, true)
assert.equal((await call('setup', '', { username: 'Owner', password: uid(), code: app.setupCode }, 'POST', { cookie: '' })).status, 412)
assert.equal((await call('login', '', { username: 'Owner', password: uid() }, 'POST', { cookie: '' })).status, 412)
assert.equal((await call('factor', '', { ticket: uid() + uid(), factor: '123456' }, 'POST', { cookie: '' })).status, 412)
assert.equal((await (await call('session', '', undefined, 'GET', { cookie: '' })).json()).setup, true)
```

Keep the remaining existing tests and pass `probe` automatically. After creating `admin`, add an explicit check that the authentication cookie works without the probe:

```js
assert.equal((await call(path, admin, { revision: 1, project: p }, 'PUT', { cookie: admin })).status, 200)
```

In `tests/local-user.mjs`, use a cookie jar for each app so the probe survives the later session cookie:

```js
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
const factor = secret ? otp(secret, Math.floor(Date.now() / 30000)) : spares.shift()
const done = await request('factor', {
  method: 'POST',
  body: JSON.stringify({ ticket, factor }),
})
assert.equal(done.status, 200)
if (secret) spares = (await done.json()).kit.codes
if (file) writeFileSync(file, JSON.stringify(spares), { mode: 0o600 })
cookies.set(url, [...jar.values()].join('; '))
```

In `tests/office.test.mjs`, replace the single `cookie` string with a named jar and merge every `Set-Cookie` value rather than overwriting the probe:

```js
const jar = new Map()
const cookieHeader = () => [...jar.values()].join('; ')
function saveCookies(values) {
  for (const value of values || []) {
    const pair = value.split(';')[0]
    jar.set(pair.split('=')[0], pair)
  }
}
```

Use `cookie: cookieHeader()` in the request headers and `saveCookies(res.headers['set-cookie'])` in the response handler. Before `call('setup', ...)`, run `await call('session')` twice so the second request returns the probe.

- [ ] **Step 2: Run the focused tests and confirm the new assertions fail**

Run:

```bash
node --test tests/accounts.test.mjs tests/office.test.mjs tests/archives.test.mjs
```

Expected: FAIL because `cookies` is undefined, no probe cookie is issued, and the new 412 checks do not exist. Existing fixture failures are expected until the implementation is added.

- [ ] **Step 3: Implement the probe and pre-mutation guard**

In `server/accounts.ts`, generalize cookie lookup and add the probe helpers beside the existing session-cookie helpers:

```ts
const cookieName = (req: IncomingMessage) => 'studio_' + req.socket.localPort
const probeName = (req: IncomingMessage) => 'studio_probe_' + req.socket.localPort
const cookieValue = (req: IncomingMessage, name: string) =>
  req.headers.cookie
    ?.split(/; */)
    .find((s) => s.startsWith(name + '='))
    ?.slice(name.length + 1) || ''
const cookie = (req: IncomingMessage) => cookieValue(req, cookieName(req))
const probed = (req: IncomingMessage) => cookieValue(req, probeName(req)) === '1'
const setProbe = (res: ServerResponse) =>
  res.setHeader(
    'Set-Cookie',
    probeName(res.req) + '=1; Path=/api/v1/; HttpOnly; Secure; SameSite=Strict',
  )
```

Replace the session route with a response that always issues the probe and independently reports the current user:

```ts
if (route === 'session' && req.method === 'GET') {
  setProbe(res)
  return send(200, { setup: empty(), user: user ?? null, cookies: probed(req) })
}
```

After the logout route and before the `route === 'setup' && !empty()` check, add:

```ts
if (['setup', 'login', 'factor'].includes(route) && !probed(req)) return send(412)
```

Do not move or weaken the existing method, origin, content-type, credential, factor, lockout, or authorization checks.

- [ ] **Step 4: Run focused tests and type checking**

Run:

```bash
npm run check && node --test tests/accounts.test.mjs tests/office.test.mjs tests/archives.test.mjs tests/interrupt.test.mjs
```

Expected: PASS. The first session response reports false, the second true, all three unprobed POST routes return 412, and existing account/archive/interruption behavior passes.

- [ ] **Step 5: Commit the service probe**

```bash
git add server/accounts.ts tests/accounts.test.mjs tests/local-user.mjs tests/office.test.mjs
git commit -m "fix: verify cookies before identity changes"
```

---

### Task 2: Canonical secrets and independent authenticator verification

**Files:**
- Modify: `server/factors.ts:12-43,83-90`
- Modify: `server/accounts.ts:392-400`
- Create: `tests/totpFixture.ts`
- Create: `tests/enrollment.test.mjs`
- Modify: `tests/accounts.test.mjs`
- Modify: `tests/local-user.mjs`
- Modify: `tests/office.test.mjs`
- Modify: `tests/signedIn.ts`

**Interfaces:**
- Produces: `base32(bytes: Uint8Array): string`, accepting exactly 20 bytes and returning 32 canonical characters.
- Produces: `enrollmentUri(username: string, secret: string): string`.
- Changes: `challenge(id, gen, key, salt, username)` returns `{ ticket, secret, uri? }`; `uri` exists only for new enrollment.
- Test-only: `decodeBase32(secret: string): Buffer` and `independentOtp(secret: string, step: number): string`.

- [ ] **Step 1: Write the independent fixture and failing enrollment tests**

Create `tests/totpFixture.ts` with no production imports:

```ts
import { createHmac } from 'node:crypto'

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function decodeBase32(secret: string): Buffer {
  if (!/^[A-Z2-7]{32}$/.test(secret)) throw Error('Expected canonical 20-byte Base32')
  const bits = [...secret]
    .map((character) => alphabet.indexOf(character).toString(2).padStart(5, '0'))
    .join('')
  const bytes = bits.match(/.{8}/g)!.map((byte) => Number.parseInt(byte, 2))
  if (bits.length !== 160 || bytes.length !== 20) throw Error('Invalid Base32 length')
  return Buffer.from(bytes)
}

export function independentOtp(secret: string, step: number): string {
  const time = Buffer.alloc(8)
  time.writeBigUInt64BE(BigInt(step))
  const digest = createHmac('sha1', decodeBase32(secret)).update(time).digest()
  const offset = digest[19] & 15
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0')
}
```

Create `tests/enrollment.test.mjs` with isolated services, valid probes, and independent codes:

```js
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
    'otpauth://totp/Fire%20Alarm%20Design%20Studio%3AOwner.Name?secret=' + 'A'.repeat(32) + '&issuer=Fire%20Alarm%20Design%20Studio&algorithm=SHA1&digits=6&period=30',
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
  return { app, call, body, setNow: (value) => { now = value } }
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
    const login = await fixture.call('login', { username: 'Owner', password: 'synthetic-password-123' })
    const existing = await login.json()
    assert.equal(existing.secret, '')
    assert.equal(existing.uri, undefined)
  }
})

test('outside-window, expired, and exhausted challenges are rejected', async (t) => {
  const outside = await enrollment(t)
  assert.equal((await outside.call('factor', {
    ticket: outside.body.ticket,
    factor: independentOtp(outside.body.secret, 4),
  })).status, 401)

  const expired = await enrollment(t)
  expired.setNow(240001)
  assert.equal((await expired.call('factor', {
    ticket: expired.body.ticket,
    factor: independentOtp(expired.body.secret, 2),
  })).status, 401)

  const exhausted = await enrollment(t)
  const correct = independentOtp(exhausted.body.secret, 2)
  const wrong = String((Number(correct) + 1) % 1000000).padStart(6, '0')
  for (let attempt = 0; attempt < 5; attempt++)
    assert.equal((await exhausted.call('factor', {
      ticket: exhausted.body.ticket,
      factor: wrong,
    })).status, 401)
  assert.equal((await exhausted.call('factor', {
    ticket: exhausted.body.ticket,
    factor: independentOtp(exhausted.body.secret, 2),
  })).status, 401)
})
```

Replace production `otp` imports and calls with `independentOtp` in `tests/accounts.test.mjs`, `tests/local-user.mjs`, `tests/office.test.mjs`, and `tests/signedIn.ts`. Keep the existing RFC vector test in `tests/accounts.test.mjs`; it may continue importing production `otp` solely for that fixed algorithm vector.

- [ ] **Step 2: Run the new tests and confirm they fail**

Run:

```bash
node --test tests/enrollment.test.mjs
```

Expected: FAIL because `base32` and `enrollmentUri` are not exported and current challenges use 52-character secrets without a URI.

- [ ] **Step 3: Implement canonical generation and enrollment URIs**

In `server/factors.ts`, add these exports after `digest`:

```ts
export function base32(bytes: Uint8Array) {
  if (bytes.length !== 20) throw Error('Authenticator secrets require 20 bytes')
  const bits = [...bytes].map((byte) => byte.toString(2).padStart(8, '0')).join('')
  return bits.match(/.{5}/g)!.map((part) => alphabet[Number.parseInt(part, 2)]).join('')
}

export function enrollmentUri(username: string, secret: string) {
  const issuer = 'Fire Alarm Design Studio'
  return (
    'otpauth://totp/' + encodeURIComponent(issuer + ':' + username) +
    '?secret=' + secret +
    '&issuer=' + encodeURIComponent(issuer) +
    '&algorithm=SHA1&digits=6&period=30'
  )
}
```

Change `challenge` to accept `username: string` as its fifth argument and replace secret generation and return values with:

```ts
const secret = get(id) ? '' : base32(randomBytes(20))
pending.set(ticket, { id, gen, key, salt, secret, until: clock() + 180000, attempts: 0 })
return { ticket, secret, ...(secret ? { uri: enrollmentUri(username, secret) } : {}) }
```

In `server/accounts.ts`, change the challenge call to:

```ts
const challenge = f.challenge(id, state?.gen ?? 0, wrap, secondary, String(row.username))
```

Do not change `otp`, `valid`, encrypted factor storage, recovery, or replay handling; existing enrolled secrets remain valid.

- [ ] **Step 4: Run independent and existing account tests**

Run:

```bash
npm run check && node --test tests/enrollment.test.mjs tests/accounts.test.mjs tests/office.test.mjs tests/archives.test.mjs tests/interrupt.test.mjs
```

Expected: PASS. Generated secrets are canonical 32-character values, independent codes pass all three accepted time steps, invalid challenges fail, and existing account flows pass with independent codes.

- [ ] **Step 5: Commit canonical enrollment**

```bash
git add server/factors.ts server/accounts.ts tests/totpFixture.ts tests/enrollment.test.mjs tests/accounts.test.mjs tests/local-user.mjs tests/office.test.mjs tests/signedIn.ts
git commit -m "fix: enroll standard authenticator secrets"
```

---

### Task 3: Cookie continuation UI and resumable enrollment

**Files:**
- Modify: `src/Accounts.tsx:1-55,105-136,176-345`
- Modify: `src/accounts.css`
- Create: `tests/enrollment.spec.ts`

**Interfaces:**
- Consumes: the Task 1 session `{ cookies, setup, user }` contract and Task 2 enrollment challenge.
- Produces: **Allow cookies to continue**, exact-origin instructions, and **Check again** before signed-out credential/factor forms.
- Produces: signed-in-only interrupted-enrollment guidance without account-existence disclosure.

- [ ] **Step 1: Write the failing blocked-cookie and refresh browser scenario**

Create `tests/enrollment.spec.ts` using the base Playwright test, not the auto-signed-in fixture:

```ts
import { test, expect } from '@playwright/test'
import { start } from '../server/api.ts'
import { independentOtp } from './totpFixture.ts'

test('blocked cookies create no account and interrupted enrollment resumes', async ({ page, request }) => {
  const app = await start(0, ':memory:', Date.now, 'browser-cookie-test')
  try {
    let blocked = true
    await page.route('**/api/v1/**', async (route) => {
      const response = await route.fetch()
      const headers = { ...response.headers() }
      if (blocked) {
        delete headers['set-cookie']
        await page.context().clearCookies()
      }
      await route.fulfill({ response, headers })
    })
    await page.goto(app.url)
    await expect(page.getByRole('heading', { name: 'Allow cookies to continue' })).toBeVisible()
    await expect(page.getByText(app.url, { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create administrator' })).toHaveCount(0)
    const session = await (await request.get(app.url + '/api/v1/session')).json()
    expect(session.setup).toBe(true)

    blocked = false
    await page.getByRole('button', { name: 'Check again' }).click()
    await page.getByLabel('Setup code').fill('browser-cookie-test')
    await page.getByLabel('Username').fill('Owner')
    await page.getByLabel('Password', { exact: true }).fill('synthetic-password-123')
    await page.getByLabel('Confirm password').fill('synthetic-password-123')
    const setupResponse = page.waitForResponse((response) => response.url().endsWith('/setup'))
    await page.getByRole('button', { name: 'Create administrator' }).click()
    expect((await setupResponse).status()).toBe(202)

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
    await expect(page.getByText(/If administrator setup was interrupted/)).toBeVisible()
    await page.getByLabel('Username').fill('Owner')
    await page.getByLabel('Password', { exact: true }).fill('synthetic-password-123')
    const loginResponse = page.waitForResponse((response) => response.url().endsWith('/login'))
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    const challenge = await (await loginResponse).json()
    await page.getByLabel('Verification code').fill(
      independentOtp(challenge.secret, Math.floor(Date.now() / 30000)),
    )
    await page.getByRole('button', { name: 'Verify', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Save your recovery kit' })).toBeVisible()
    await page.getByRole('button', { name: 'I saved my kit' }).click()
    await expect(page.getByRole('button', { name: 'New project' })).toBeVisible()
  } finally {
    await app.close()
  }
})
```

- [ ] **Step 2: Run the scenario and confirm it fails**

Run:

```bash
npx playwright test tests/enrollment.spec.ts
```

Expected: FAIL because the cookie continuation UI and resume guidance do not exist.

- [ ] **Step 3: Implement retryable session checking and the cookie gate**

In `src/Accounts.tsx`, import `useRef`, add `cookies: boolean` to `Session`, and insert HTTP 412 handling before the existing 428 branch:

```ts
if (response.status === 412)
  throw Error('Allow cookies for this local Studio workspace, then check again.')
```

Add state for explicit retries and in-flight checks:

```ts
const [retry, refresh] = useState(0)
const [checking, setChecking] = useState(false)
const checkingRef = useRef(false)
```

Replace the initial `useEffect` with this retryable version:

```ts
useEffect(() => {
  let active = true
  async function check() {
    if (checkingRef.current) return
    checkingRef.current = true
    setChecking(true)
    try {
      let value: Session = await accountRequest('session')
      if (!value.cookies) value = await accountRequest('session')
      if (active) showKit((old) => (old?.owner === value.user?.id ? old : undefined))
      if (active)
        set((old) => (old?.user?.id === value.user?.id && old?.setup === value.setup && old?.cookies === value.cookies ? old : value))
    } catch (e) {
      if (active) fail((e as Error).message)
    } finally {
      checkingRef.current = false
      if (active) setChecking(false)
    }
  }
  void check()
  const timer = window.setInterval(check, 30000)
  const channel = new BroadcastChannel('studio-account')
  channel.onmessage = check
  window.addEventListener('focus', check)
  return () => {
    active = false
    checkingRef.current = false
    window.clearInterval(timer)
    channel.close()
    window.removeEventListener('focus', check)
  }
}, [retry])
```

After the recovery-kit and signed-in-user returns, but before `const setup = session?.setup`, add:

```tsx
if (session && !session.cookies)
  return (
    <main className="signin">
      <section>
        <div className="accountBrand"><img src="/mark.svg" width="34" height="34" alt="" />Fire Alarm Design Studio</div>
        <h1>Allow cookies to continue</h1>
        <p>Studio uses a local cookie to keep this workspace signed in. Allow cookies for this site in your browser settings:</p>
        <code className="kit">{location.origin}</code>
        <p>Then check again. You do not need to reinstall Studio or erase the workspace.</p>
        {error && <div role="alert" className="error">{error}</div>}
        <button className="primary wide" disabled={checking} onClick={() => { fail(''); refresh((value) => value + 1) }}>
          {checking ? 'Checking…' : 'Check again'}
        </button>
        <footer><ShieldCheck />Local workspace · Test data only</footer>
      </section>
    </main>
  )
```

Replace the signed-out local-account paragraph with:

```tsx
<p>
  Use your Studio account for this local workspace. If administrator setup was interrupted,
  sign in with the username and password you created to continue authenticator enrollment.
</p>
```

Keep the existing final session-cookie confirmation after factor completion.

- [ ] **Step 4: Run the browser scenario and existing account tests**

Run:

```bash
npm run check && npm run build && npx playwright test tests/enrollment.spec.ts tests/accounts.spec.ts
```

Expected: PASS. Blocked cookies show the gate without creating an account, retry enables setup, refresh resumes through sign-in, and existing account administration passes.

- [ ] **Step 5: Commit the continuation flow**

```bash
git add src/Accounts.tsx src/accounts.css tests/enrollment.spec.ts
git commit -m "fix: resume first run after cookie interruptions"
```

---

### Task 4: Local QR-first authenticator enrollment

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `scripts/package.mjs:24-56`
- Create: `src/EnrollmentQr.tsx`
- Modify: `src/Accounts.tsx:1-16,244-260`
- Modify: `src/accounts.css`
- Test: `tests/enrollment.spec.ts`
- Modify: `tests/signedIn.ts`

**Interfaces:**
- Consumes: `Ticket.uri?: string` from Task 2.
- Produces: `EnrollmentQr({ uri }: { uri: string })`, rendering a local SVG with accessible name **Authenticator enrollment QR code**.
- Preserves: the manual canonical secret under **Can’t scan the QR code?** and the existing verification field.

- [ ] **Step 1: Extend the browser assertions before QR implementation**

After capturing `challenge` in `tests/enrollment.spec.ts`, add:

```ts
expect(challenge.secret).toMatch(/^[A-Z2-7]{32}$/)
expect(challenge.uri).toContain('otpauth://totp/')
await expect(page.getByRole('img', { name: 'Authenticator enrollment QR code' })).toBeVisible()
const manual = page.locator('code.kit')
await expect(manual).toBeHidden()
await page.getByText('Can’t scan the QR code?', { exact: true }).click()
await expect(manual).toBeVisible()
await expect(manual).toHaveText(challenge.secret)
await expect(page.getByRole('button', { name: 'Verify', exact: true })).toBeVisible()
```

Track browser network requests immediately after `page.goto(app.url)` and assert at the end that every HTTP request stays on the isolated app origin:

```ts
const origins: string[] = []
page.on('request', (request) => {
  if (/^https?:/.test(request.url())) origins.push(new URL(request.url()).origin)
})
```

Final assertion:

```ts
expect([...new Set(origins)]).toEqual([app.url])
```

- [ ] **Step 2: Run the focused scenario and confirm QR assertions fail**

Run:

```bash
npx playwright test tests/enrollment.spec.ts
```

Expected: FAIL because no QR image or manual-entry disclosure exists.

- [ ] **Step 3: Install the pinned local QR library**

Run:

```bash
npm install --save-exact qrcode@1.5.4
npm install --save-dev --save-exact @types/qrcode@1.5.6
```

Expected: `package.json` contains `qrcode` 1.5.4 and `@types/qrcode` 1.5.6, with the lockfile updated. Review `npm install` vulnerability output and record it; do not suppress findings.

Add `'qrcode'` to the production notice package list in `scripts/package.mjs` alongside `lucide-react` and `zod`, so the Windows bundle includes its license text.

- [ ] **Step 4: Implement the QR component and enrollment presentation**

Create `src/EnrollmentQr.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { toString } from 'qrcode'

export function EnrollmentQr({ uri }: { uri: string }) {
  const [svg, setSvg] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    setSvg('')
    setFailed(false)
    void toString(uri, { type: 'svg', errorCorrectionLevel: 'M', margin: 2, width: 264 })
      .then((value) => { if (active) setSvg(value) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [uri])
  if (failed) return null
  if (!svg) return <p role="status">Preparing QR code…</p>
  return (
    <div
      className="enrollmentQr"
      role="img"
      aria-label="Authenticator enrollment QR code"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
```

Import `EnrollmentQr` in `Accounts.tsx`, add `uri?: string` to `Ticket`, and replace the enrollment-secret paragraph/code block with:

```tsx
<p>Scan with your authenticator app, then enter its six-digit code below.</p>
{ticket.uri && <EnrollmentQr uri={ticket.uri} />}
<details className="manualEnrollment">
  <summary>Can’t scan the QR code?</summary>
  <p>Enter this setup key manually in your authenticator app.</p>
  <code className="kit">{ticket.secret}</code>
</details>
```

In `tests/signedIn.ts`, open the disclosure before deriving an enrollment code so existing scenarios read the visible manual key:

```ts
if (enroll) await page.getByText('Can’t scan the QR code?', { exact: true }).click()
const factor = enroll
  ? independentOtp(await page.locator('code.kit').innerText(), Math.floor(Date.now() / 30000))
  : codes.shift()!
```

Add focused CSS:

```css
.enrollmentQr {
  display: grid;
  place-items: center;
  padding: 12px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 8px;
}
.enrollmentQr svg {
  display: block;
  width: min(264px, 100%);
  height: auto;
}
.manualEnrollment summary {
  cursor: pointer;
}
```

Do not place the URI or secret in the accessible name, logs, screenshots, or persistent browser storage.

- [ ] **Step 5: Run focused and production checks**

Run:

```bash
npm run check && npm test && npm run build && npx playwright test tests/enrollment.spec.ts tests/accounts.spec.ts
```

Expected: PASS. The QR and manual key agree, verification completes, all HTTP requests remain on the app origin, and existing account scenarios pass.

- [ ] **Step 6: Commit local QR enrollment**

```bash
git add package.json package-lock.json scripts/package.mjs src/EnrollmentQr.tsx src/Accounts.tsx src/accounts.css tests/enrollment.spec.ts
git commit -m "feat: add local QR authenticator enrollment"
```

---

### Task 5: Documentation, full verification, and private checkpoint

**Files:**
- Modify: `API.md`
- Modify: `SECURITY.md`
- Modify: `TESTING.md`
- Modify: `KNOWN_ISSUES.md`
- Modify: `CHANGELOG.md`
- Modify: `PROGRESS.md`
- Modify: `HANDOFF.md`
- Modify: `TASKS.md`
- Modify: `STATUS.md`
- Modify: `evidence/current.json`
- Review: `docs/superpowers/specs/2026-12-13-first-run-cookies-authenticator-design.md`

**Interfaces:**
- Documents the Task 1 session/probe/412 contract and Task 2 enrollment URI.
- Separates automated development verification from pending interactive Google/Microsoft owner acceptance.
- Produces a clean, privately pushed 0.3.1 checkpoint without merging or installing.

- [ ] **Step 1: Update contracts, security notes, and issue status**

In `API.md`, document `cookies` in the session response, the non-secret probe cookie, and HTTP 412 for setup/login/factor. Document `uri` only on new enrollment challenges.

In `SECURITY.md`, state that the probe is not an authorization credential, new secrets are canonical 20-byte Base32 values, QR rendering is local, and existing factor/recovery/session rules are unchanged.

In `TESTING.md`, name `tests/enrollment.test.mjs`, `tests/totpFixture.ts`, and `tests/enrollment.spec.ts`; explain the independent decoder/HMAC fixture and `Set-Cookie` interception.

In `KNOWN_ISSUES.md`, mark NEXT-08 and NEXT-09 **Implemented; awaiting interactive verification** only after the next steps pass. Retain the actual Google Authenticator, Microsoft Authenticator, QR-scan, manual-fallback, blocked-cookie, and later-sign-in acceptance checks. Do not mark them Verified.

In `CHANGELOG.md`, record the implementation and actual automated results. In `PROGRESS.md`, `HANDOFF.md`, and `TASKS.md`, identify NEXT-07 and NEXT-10 as the separate remaining 0.3.1 tasks. Run `npm run status` to regenerate `STATUS.md`, then update `evidence/current.json` with the final source checkpoint and truthful verification state; do not claim interactive results.

- [ ] **Step 2: Run the complete local verification suite**

Run:

```bash
npm ci --ignore-scripts && npm run status && npm run verify
```

Expected: clean dependency installation, TypeScript PASS, all Node tests PASS including the new independent enrollment cases, production build PASS, and all Playwright scenarios PASS with zero failures or skips. Record exact totals rather than copying earlier totals.

- [ ] **Step 3: Build and inspect the Windows development bundle**

Run:

```bash
npm run package:windows
bundle=$(< artifacts/package-path.txt)
sha256sum "$bundle/Studio.exe"
```

Expected: the packaging command completes its packaged startup/persistence test, writes the actual bundle directory to `artifacts/package-path.txt`, and the independent SHA-256 command succeeds for that bundle's `Studio.exe`. The local command does not build the installer; the hosted Windows workflow builds the unsigned development installer and its sidecar hash. Do not install the bundle on the owner PC.

- [ ] **Step 4: Run repository consistency checks and review the final diff**

Run:

```bash
git diff --check && npm run status && git status --short
```

Expected: no whitespace errors, status generation succeeds, and only intended source/docs/package files are modified. Confirm no screenshots, recovery kits, account databases, secrets, or owner profile files are untracked or staged.

- [ ] **Step 5: Commit, push privately, and verify the remote SHA**

```bash
git add API.md SECURITY.md TESTING.md KNOWN_ISSUES.md CHANGELOG.md PROGRESS.md HANDOFF.md TASKS.md STATUS.md evidence/current.json server src tests package.json package-lock.json docs/superpowers/plans/2026-12-13-first-run-cookies-authenticator.md
git commit -m "fix: complete reliable first-run enrollment"
git push origin dev/0.3.1-incomplete
printf 'LOCAL ' && git rev-parse HEAD
printf 'REMOTE ' && git ls-remote origin refs/heads/dev/0.3.1-incomplete
```

Expected: the printed local and remote commit IDs match. Keep the separate 0.3.1 draft PR unmerged and wait for hosted Windows checks. Record their actual run IDs and totals when available.

- [ ] **Step 6: Obtain interactive acceptance without retaining secrets**

Using the verified unsigned 0.3.1 development installer only in an isolated disposable profile, ask the owner to perform the approved spec's six interactive checks with Google Authenticator and Microsoft Authenticator. Record pass/fail text and any sanitized error messages only. Do not retain QR screenshots, setup keys, generated codes, passwords, recovery kits, or account databases. Leave NEXT-08/09 Awaiting verification until these checks pass; do not merge or release.

## Execution Note

Use `superpowers:executing-plans` for inline execution in this session. Do not dispatch subagents unless the owner explicitly authorizes that different execution mode.
