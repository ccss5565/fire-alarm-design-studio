import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { cpSync, mkdtempSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { signedIn } from './local-user.mjs'
import { commitSyntheticGeneration } from './fixtures/generation-server.mjs'

assert.ok(process.env.STUDIO_M7_PACKAGE, 'Set STUDIO_M7_PACKAGE to the fresh unpacked M7 build.')
const previous = resolve(process.env.STUDIO_M7_PACKAGE)
const root = mkdtempSync(join(tmpdir(), 'studio-previous-'))
const folder = join(root, 'bundle')
cpSync(previous, folder, { recursive: true })
assert.match(readFileSync(join(folder, 'START.txt'), 'utf8'), /^Fire Alarm Design Studio 0\.10\.0\b/)
const cleanup = []
const h = await commitSyntheticGeneration({ after: (fn) => cleanup.push(fn) }).finally(async () => {
  for (const fn of cleanup) await fn()
})
const file = join(root, 'studio.sqlite')
cpSync(h.path, file)
const contents = () => {
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    return ['projects', 'originals'].map((table) =>
      db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all(),
    )
  } finally {
    db.close()
  }
}
const before = contents()
const setupCode = randomUUID()
const child = spawn(join(folder, 'node.exe'), ['service.mjs', '--desktop'], {
  cwd: folder,
  windowsHide: true,
  env: {
    ...process.env,
    STUDIO_LEGACY: '',
    NODE_PATH: '',
    STUDIO_SETUP_CODE: setupCode,
    STUDIO_DATA: root,
    PORT: '0',
  },
})
const exit = once(child, 'exit')
const timer = setTimeout(() => child.kill(), 30000)
try {
  const [ready] = await Promise.race([once(child.stdout, 'data'), exit])
  const url = String(ready).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
  assert.ok(url)
  const request = await signedIn({ url, setupCode })
  const endpoint = url + '/api/v1/projects/' + h.base.id
  const r = await request(endpoint)
  assert.equal(r.status, 500)
  assert.match((await r.json()).error, /Local storage unavailable. Preserve a project copy/)
  const headers = {
    origin: url,
    'content-type': 'application/json',
    'x-studio-editor': randomUUID(),
    'x-studio-revision': '2',
  }
  const lease = await request(endpoint + '/lease', { method: 'POST', headers })
  assert.equal(lease.status, 200)
  const save = await request(endpoint, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ revision: 2, project: h.candidate }),
  })
  const imp = await request(url + '/api/v1/projects/import', {
    method: 'POST',
    headers,
    body: JSON.stringify({ project: h.candidate }),
  })
  console.log('Save, import statuses:', save.status, imp.status)
  assert.equal(save.status, 400)
  assert.equal(imp.status, 400)
} finally {
  child.stdin.end()
  const [code] = await exit
  clearTimeout(timer)
  assert.equal(code, 0)
  assert.deepEqual(contents(), before)
  console.log('Project snapshots and original bytes preserved after previous service shutdown.')
}
