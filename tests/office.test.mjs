import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { request } from 'node:https'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { start } from '../server/api.ts'
import { officeConfig, privateHost } from '../server/office.ts'
import { independentOtp } from './totpFixture.ts'
import { makeProject } from '../shared/design.ts'
import { syntheticPackage } from './fixtures/catalog.mjs'
import { sealedSourcedCalculationRun } from './fixtures/saved-run.mjs'
import { reproduceCalculationRun } from '../shared/savedCalculations.ts'
import { canonicalize } from '../shared/canonical.ts'
import { signedIn } from './local-user.mjs'

function officeCertificate(dir) {
  execFileSync(
    'pwsh',
    [
      '-NoProfile', '-NonInteractive', '-Command',
      `
 $ErrorActionPreference='Stop'
 $rsa=[Security.Cryptography.RSA]::Create(2048)
 $req=[Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=Studio Test',$rsa,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
 $san=[Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
 $san.AddIpAddress([ipaddress]::Loopback)
 $req.CertificateExtensions.Add($san.Build())
 $cert=$req.CreateSelfSigned([datetimeoffset]::UtcNow.AddMinutes(-5),[datetimeoffset]::UtcNow.AddHours(1))
 [IO.File]::WriteAllText('cert.pem',$cert.ExportCertificatePem())
 [IO.File]::WriteAllText('key.pem',$rsa.ExportPkcs8PrivateKeyPem())
 `,
    ],
    { cwd: dir, windowsHide: true },
  )
}

function privateClient(app, ca) {
  return function client() {
    const jar = new Map()
    function saveCookies(values) {
      for (const value of values || []) {
        const pair = value.split(';')[0]
        jar.set(pair.split('=')[0], pair)
      }
    }
    return function call(path, body, method = body ? 'POST' : 'GET', extra = {}) {
      return new Promise((ok, fail) => {
        const r = request(
          app.url + '/api/v1/' + path,
          {
            method,
            ca,
            headers: {
              cookie: [...jar.values()].join('; '), origin: app.url,
              'content-type': 'application/json', ...extra,
            },
          },
          (res) => {
            let data = ''
            res.on('data', (chunk) => { data += chunk })
            res.on('end', () => {
              saveCookies(res.headers['set-cookie'])
              ok({ status: res.statusCode, data: JSON.parse(data) })
            })
          },
        )
        r.on('error', fail)
        r.end(body ? JSON.stringify(body) : undefined)
      })
    }
  }
}

async function authenticatePrivate(call, app) {
  await call('session')
  await call('session')
  const { data } = await call('setup', {
    username: 'Owner', password: randomUUID(), code: app.setupCode,
  })
  assert.equal((await call('factor', {
    ticket: data.ticket, factor: independentOtp(data.secret, Math.floor(Date.now() / 30000)),
  })).status, 200)
}
test('standalone never inherits office mode and office requires explicit private configuration', async () => {
  assert.equal(officeConfig(['--desktop'], { STUDIO_BIND: '10.0.0.1' }), undefined)
  assert.throws(() => officeConfig(['--desktop', '--office'], {}))
  assert.throws(() => officeConfig(['--office'], {}))
  for (const ip of ['0.0.0.0', '203.0.113.1', '127.0.0.2', '::', '100.128.0.1', '172.32.0.1'])
    assert.equal(privateHost(ip), false)
  for (const ip of ['127.0.0.1', '10.0.1.10', '172.31.1.2', '192.168.10.2', '100.127.1.1'])
    assert.ok(privateHost(ip))
  await assert.rejects(
    start(0, ':memory:', Date.now, undefined, officeConfig(['--office'], { STUDIO_DATA: 'example' })),
    /certificate/,
  )
})
test('private HTTPS serves the same authenticated project and conflict contract', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-office-'))
  const office = { host: '127.0.0.1', certFile: join(dir, 'cert.pem'), keyFile: join(dir, 'key.pem') }
  officeCertificate(dir)
  const app = await start(0, join(dir, 'studio.sqlite'), Date.now, undefined, office)
  t.after(() => app.close())
  assert.match(app.url, /^https:/)
  const ca = readFileSync(office.certFile)
  const client = privateClient(app, ca)
  const call = client()
  assert.equal((await call('projects')).status, 401)
  await authenticatePrivate(call, app)
  const project = makeProject('Office profile'),
    path = 'projects/' + project.id
  assert.equal((await call(path, { project, revision: 0 }, 'PUT')).status, 200)
  assert.deepEqual((await call(path)).data.project, project)
  assert.equal((await call('catalog/status')).status, 200)
  assert.equal((await call('catalog/packages/import', syntheticPackage)).status, 200)
  const viewerPassword = randomUUID()
  assert.equal((await call('accounts', {
    username: 'OfficeViewer', password: viewerPassword, role: 'User', create: false, edit: false,
  })).status, 201)
  const viewer = client()
  await viewer('session')
  await viewer('session')
  const login = await viewer('login', { username: 'OfficeViewer', password: viewerPassword })
  assert.equal(login.status, 202)
  assert.equal((await viewer('factor', {
    ticket: login.data.ticket,
    factor: independentOtp(login.data.secret, Math.floor(Date.now() / 30000)),
  })).status, 200)
  const pinned = await viewer('catalog/packages/catalog/synthetic.catalog/1')
  assert.equal(pinned.status, 200)
  assert.equal(pinned.data.digest, syntheticPackage.digest)
  assert.equal((await viewer('catalog/drafts', {
    kind: 'catalog', packageId: 'synthetic.denied', baseRevision: 0, reason: 'Denied office mutation',
  })).status, 403)
  for (let count = 2; count <= 60; count++)
    assert.equal((await call('catalog/packages/import', syntheticPackage)).status, 200)
  const limited = await call('catalog/packages/import', syntheticPackage)
  assert.equal(limited.status, 429)
  assert.equal(limited.data.error.code, 'rate-limited')
  assert.equal((await viewer('catalog/packages/catalog/synthetic.catalog/1')).status, 200)
  const lease = () =>
    call(path + '/lease', {}, 'POST', { 'x-studio-editor': randomUUID(), 'x-studio-revision': '1' })
  assert.equal((await lease()).status, 200)
  assert.equal((await lease()).status, 423)
  assert.equal(
    (await call('projects', undefined, 'GET', { origin: 'https://example.invalid' })).status,
    403,
  )
  await assert.rejects(
    start(0, ':memory:', Date.now, undefined, { ...office, host: '10.0.0.2' }),
    /office address/,
  )
})


test('standalone and private HTTPS historical imports reproduce byte-identical evidence', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-saved-parity-'))
  officeCertificate(dir)
  const office = { host: '127.0.0.1', certFile: join(dir, 'cert.pem'), keyFile: join(dir, 'key.pem') }
  const standalone = await start(0, ':memory:')
  const secure = await start(0, ':memory:', Date.now, undefined, office)
  t.after(async () => {
    await standalone.close()
    await secure.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const local = await signedIn(standalone)
  const remote = privateClient(secure, readFileSync(office.certFile))()
  await authenticatePrivate(remote, secure)

  const original = makeProject('Deployment parity')
  const { engineering, run } = await sealedSourcedCalculationRun(original, 'Fixture')
  const exported = { ...original, engineering }
  const localResponse = await local(standalone.url + '/api/v1/projects/import', {
    method: 'POST', headers: { origin: standalone.url, 'content-type': 'application/json' },
    body: JSON.stringify({ project: exported }),
  })
  assert.equal(localResponse.status, 200)
  const localSnapshot = await localResponse.json()
  const remoteResponse = await remote('projects/import', { project: exported })
  assert.equal(remoteResponse.status, 200)
  const remoteSnapshot = remoteResponse.data
  assert.notEqual(localSnapshot.project.id, remoteSnapshot.project.id)
  assert.equal(
    canonicalize(localSnapshot.project.engineering.calculationRuns),
    canonicalize(remoteSnapshot.project.engineering.calculationRuns),
  )
  assert.equal(localSnapshot.project.engineering.calculationRuns[0].digest, run.digest)

  const localReplay = await reproduceCalculationRun(localSnapshot.project.engineering.calculationRuns[0])
  const remoteReplay = await reproduceCalculationRun(remoteSnapshot.project.engineering.calculationRuns[0])
  assert.equal(canonicalize(localReplay), canonicalize(remoteReplay))
  assert.equal(canonicalize(localReplay.outputs), canonicalize(run.content.outputs))
  assert.equal(canonicalize(localReplay.findings), canonicalize(run.content.findings))
  assert.deepEqual(await (await local(standalone.url + '/api/v1/catalog/packages')).json(), [])
  assert.deepEqual((await remote('catalog/packages')).data, [])
})
