import { signedIn } from './local-user.mjs'
import { strict as assert } from 'node:assert'
import { execFileSync, spawn } from 'node:child_process'
import { onePageVectorPdf } from './fixtures/vectorDocuments.mjs'
import { cpSync, mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { makeProject } from '../shared/design.ts'
import { syntheticCatalogContent } from './fixtures/catalog.mjs'
import { sealedSourcedCalculationRun } from './fixtures/saved-run.mjs'

const sourceFolder = resolve(process.argv[2] || 'artifacts/portable')
const profile = process.argv[3] || mkdtempSync(join(tmpdir(), 'studio-runtime-'))
const expected = process.argv[4] || 'clean'
for (const name of ['Studio.exe', 'node.exe', 'service.mjs', 'dist/sw.js', 'Third-party notices.txt']) {
  assert.ok(existsSync(join(sourceFolder, name)), 'Missing runtime component ' + name)
}
if (expected !== 'baseline') assert.ok(existsSync(join(sourceFolder, 'dist/coverage.json')), 'Missing packaged coverage')

// The child must not resolve omitted runtime dependencies from the checkout.
const isolated = mkdtempSync(join(tmpdir(), 'studio-isolated-bundle-'))
const folder = join(isolated, 'bundle')
cpSync(sourceFolder, folder, { recursive: true })
assert.ok(!folder.startsWith(resolve('.') + sep), 'Packaged backend must run outside the checkout')
assert.equal(existsSync(join(isolated, 'node_modules')), false)

// PDF.js loads its worker and native geometry support lazily. A service
// startup check alone cannot prove they were copied into the installation.
if (expected !== 'baseline') {
  execFileSync(join(folder, 'node.exe'), ['--input-type=module', '-e', `
    import assert from 'node:assert/strict'
    import { readFileSync } from 'node:fs'
    import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
    assert.equal(typeof globalThis.DOMMatrix, 'function')
    const loading = getDocument({ data: new Uint8Array(readFileSync(0)), useWasm: false, stopAtErrors: true })
    try {
      const pdf = await loading.promise
      const page = await pdf.getPage(1)
      assert.ok((await page.getOperatorList()).fnArray.length > 0)
    } finally {
      await loading.destroy()
    }
  `], {
    cwd: folder,
    windowsHide: true,
    env: { ...process.env, NODE_PATH: '' },
    timeout: 20000,
    input: onePageVectorPdf({ widthPt: 400, heightPt: 400, operators: '10 10 50 50 re S' }),
  })
}

const engineeringName = 'Packaged sealed engineering'
let sealedRun

async function json(response, status = 200) {
  const text = await response.text()
  assert.equal(response.status, status, text)
  return JSON.parse(text)
}

function mutation(url, body, method = 'POST', editor) {
  return {
    method,
    headers: {
      origin: url,
      'content-type': 'application/json',
      ...(editor ? { 'x-studio-editor': editor } : {}),
    },
    body: JSON.stringify(body),
  }
}

async function publishAndCalculate(url, request) {
  const created = await json(await request(url + '/api/v1/catalog/drafts', mutation(url, {
    kind: 'catalog', packageId: 'synthetic.catalog', baseRevision: 0, reason: 'Packaged synthetic publication',
  })))
  assert.equal((await request(url + '/api/v1/catalog/drafts/' + created.id, mutation(url, {
    revision: 1, content: syntheticCatalogContent(),
  }, 'PUT'))).status, 200)
  assert.equal((await request(url + '/api/v1/catalog/drafts/' + created.id + '/verify', mutation(url, {
    revision: 2, factId: 'synthetic-current', verifier: 'Packaged fixture reviewer',
    note: 'Compared the synthetic source row in the packaged service',
  }))).status, 200)
  const published = await json(await request(url + '/api/v1/catalog/drafts/' + created.id + '/publish', mutation(url, {
    revision: 3, reason: 'Publish packaged synthetic fixture',
  })))
  assert.equal(published.revision, 1)
  assert.match(published.digest, /^[a-f0-9]{64}$/)

  const project = makeProject(engineeringName)
  const actor = (await json(await request(url + '/api/v1/session'))).user.id
  const { catalogPackage, rulePackage, run, engineering } = await sealedSourcedCalculationRun(project, actor)
  for (const exact of [catalogPackage, rulePackage]) {
    await json(await request(url + '/api/v1/catalog/packages/import', mutation(url, exact)))
  }
  const coverage = await json(await request(url + '/api/v1/catalog/coverage'))
  assert.equal(coverage.candidates.length, 5)
  assert.ok(coverage.candidates.every((candidate) => candidate.enabled === false))
  assert.ok(coverage.capabilities.some((capability) => capability.packageId === 'synthetic.catalog'))

  const endpoint = url + '/api/v1/projects/' + project.id
  await json(await request(endpoint, mutation(url, { revision: 0, project }, 'PUT')))
  const editor = randomUUID()
  assert.equal((await request(endpoint + '/lease', {
    method: 'POST',
    headers: { origin: url, 'x-studio-editor': editor, 'x-studio-revision': '1' },
  })).status, 200)
  assert.equal(run.content.outputs.remaining, '1300')
  const saved = await json(await request(endpoint, mutation(url, {
    revision: 1, project: { ...project, engineering },
  }, 'PUT', editor)))
  assert.equal(saved.revision, 2)
  const persisted = await json(await request(endpoint))
  assert.equal(persisted.project.engineering.calculationRuns[0].digest, run.digest)
  assert.deepEqual(persisted.project.engineering.calculationRuns[0].content.outputs, run.content.outputs)
  assert.deepEqual(persisted.engineeringIntegrity, [])
  sealedRun = run
}

async function replayAfterRestart(url, request) {
  const rows = await json(await request(url + '/api/v1/projects'))
  const calculated = rows.find((row) => row.name === engineeringName)
  assert.ok(calculated, 'A calculated project must persist before restart')
  const latest = await json(await request(url + '/api/v1/projects/' + calculated.id))
  assert.equal(latest.project.name, engineeringName)
  assert.deepEqual(latest.engineeringIntegrity, [])
  assert.equal(latest.engineeringReadOnly, false)
  const stored = latest.project.engineering.calculationRuns[0]
  assert.match(stored.digest, /^[a-f0-9]{64}$/)
  assert.equal(stored.content.outputs.remaining, '1300')
  assert.equal(stored.content.findings[0].outcome, 'Pass')
  if (sealedRun) {
    assert.equal(stored.digest, sealedRun.digest)
    assert.deepEqual(stored.content.outputs, sealedRun.content.outputs)
  }

  // Historical import is the packaged API's validated snapshot-only replay path.
  const imported = await json(await request(url + '/api/v1/projects/import', mutation(url, {
    project: latest.project,
  })))
  assert.notEqual(imported.project.id, calculated.id)
  assert.equal(imported.project.engineering.historicalWorksheetIds.includes(calculated.id), true)
  assert.equal(imported.project.engineering.calculationRuns[0].digest, stored.digest)
  assert.deepEqual(imported.project.engineering.calculationRuns[0].content.outputs, stored.content.outputs)
  assert.deepEqual(imported.engineeringIntegrity, [])
  if (expected === 'reinstall') {
    assert.deepEqual(await json(await request(url + '/api/v1/catalog/packages')), [])
  }
}

async function run(action) {
  const setupCode = crypto.randomUUID()
  const child = spawn(join(folder, 'node.exe'), ['service.mjs', '--desktop'], {
    cwd: folder,
    windowsHide: true,
    env: { ...process.env, NODE_PATH: '', STUDIO_SETUP_CODE: setupCode, STUDIO_DATA: profile, PORT: '0' },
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
      url,
    )
  } finally {
    child.stdin.end()
    const [code] = await stopped
    clearTimeout(timeout)
    assert.equal(code, 0)
  }
}

const p = makeProject('Populated baseline')
if (expected === 'clean' || expected === 'baseline' || expected === 'upgrade') {
  await run(async (api, request, url) => {
    if (expected !== 'upgrade') assert.deepEqual(await (await request(api)).json(), [])
    assert.equal(
      (
        await request(api + '/' + p.id, {
          method: 'PUT',
          headers: { origin: new URL(api).origin, 'content-type': 'application/json' },
          body: JSON.stringify({ project: p, revision: 0 }),
        })
      ).status,
      200,
    )
    if (expected !== 'baseline') await publishAndCalculate(url, request)
  })
}
await run(async (api, request, url) => {
  const rows = await (await request(api)).json()
  const baseline = rows.find((row) => row.name === 'Populated baseline')
  assert.equal(baseline.name, 'Populated baseline')
  assert.equal(baseline.revision, 1)
  if (expected !== 'baseline') await replayAfterRestart(url, request)
})
console.log(expected === 'baseline'
  ? 'Legacy packaged service, static assets, orderly shutdown and persisted project verified.'
  : 'Packaged service, isolated dependencies, PDF worker, static assets, orderly shutdown, project persistence, synthetic publication, Decimal calculation and restart replay verified.')
