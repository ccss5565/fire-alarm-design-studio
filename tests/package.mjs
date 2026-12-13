import { signedIn } from './local-user.mjs'
import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { once } from 'node:events'
import { makeProject } from '../shared/design.ts'
const folder = resolve(process.argv[2] || 'artifacts/portable')
const profile = process.argv[3] || mkdtempSync(join(tmpdir(), 'studio-runtime-'))
const expected = process.argv[4] || 'clean'
for (const name of ['Studio.exe', 'node.exe', 'service.mjs', 'dist/sw.js', 'Third-party notices.txt']) {
  assert.ok(existsSync(join(folder, name)), 'Missing runtime component ' + name)
}
async function run(action) {
  const setupCode = crypto.randomUUID()
  const child = spawn(join(folder, 'node.exe'), ['service.mjs', '--desktop'], {
    cwd: folder,
    windowsHide: true,
    env: { ...process.env, STUDIO_SETUP_CODE: setupCode, STUDIO_DATA: profile, PORT: '0' },
  })
  const stopped = once(child, 'exit')
  const timeout = setTimeout(() => child.kill(), 20000)
  child.stderr.on('data', (b) => process.stderr.write(b))
  try {
    const [ready] = await Promise.race([once(child.stdout, 'data'), stopped])
    const url = String(ready).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
    assert.ok(url, 'Service must publish a loopback address')
    const home = await fetch(url)
    assert.ok(home.ok)
    const resource = (await home.text()).match(/src="([^"]+\.js)"/)?.[1]
    assert.ok(resource && (await fetch(url + resource)).ok)
    const api = url + '/api/v1/projects'
    if (expected === 'baseline') return await action(api, fetch)
    assert.equal((await fetch(api)).status, 401)
    if (expected === 'reinstall')
      assert.equal((await (await fetch(url + '/api/v1/session')).json()).setup, false)
    await action(
      api,
      await signedIn({
        url,
        setupCode,
        testKit: ['upgrade', 'reinstall'].includes(expected)
          ? join(profile, 'disposable-test-kit.tmp')
          : undefined,
      }),
    )
  } finally {
    child.stdin.end()
    const [code] = await stopped
    clearTimeout(timeout)
    assert.equal(code, 0)
  }
}
const p = makeProject('Populated baseline')
if (expected === 'clean' || expected === 'baseline') {
  await run(async (api, fetch) => {
    assert.deepEqual(await (await fetch(api)).json(), [])
    assert.equal(
      (
        await fetch(api + '/' + p.id, {
          method: 'PUT',
          headers: { origin: new URL(api).origin, 'content-type': 'application/json' },
          body: JSON.stringify({ project: p, revision: 0 }),
        })
      ).status,
      200,
    )
  })
}
await run(async (api, fetch) => {
  const rows = await (await fetch(api)).json()
  assert.equal(rows[0].name, 'Populated baseline')
  assert.equal(rows[0].revision, 1)
})
console.log('Packaged service, static assets, orderly shutdown and persisted project verified.')
