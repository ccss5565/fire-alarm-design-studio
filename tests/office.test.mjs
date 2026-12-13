import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { request } from 'node:https'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { start } from '../server/api.ts'
import { officeConfig, privateHost } from '../server/office.ts'
import { independentOtp } from './totpFixture.ts'
import { makeProject } from '../shared/design.ts'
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
  execFileSync(
    'pwsh',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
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
  const app = await start(0, join(dir, 'studio.sqlite'), Date.now, undefined, office)
  t.after(() => app.close())
  assert.match(app.url, /^https:/)
  const ca = readFileSync(office.certFile)
  const jar = new Map()
  const cookieHeader = () => [...jar.values()].join('; ')
  function saveCookies(values) {
    for (const value of values || []) {
      const pair = value.split(';')[0]
      jar.set(pair.split('=')[0], pair)
    }
  }
  function call(path, body, method = body ? 'POST' : 'GET', extra = {}) {
    return new Promise((ok, fail) => {
      const r = request(
        app.url + '/api/v1/' + path,
        {
          method,
          ca,
          headers: {
            cookie: cookieHeader(),
            origin: app.url,
            'content-type': 'application/json',
            ...extra,
          },
        },
        (res) => {
          let data = ''
          res.on('data', (b) => (data += b))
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
  assert.equal((await call('projects')).status, 401)
  await call('session')
  await call('session')
  const { data } = await call('setup', {
    username: 'Owner',
    password: randomUUID(),
    code: app.setupCode,
  })
  assert.equal(
    (
      await call('factor', {
        ticket: data.ticket,
        factor: independentOtp(data.secret, Math.floor(Date.now() / 30000)),
      })
    ).status,
    200,
  )
  const project = makeProject('Office profile'),
    path = 'projects/' + project.id
  assert.equal((await call(path, { project, revision: 0 }, 'PUT')).status, 200)
  assert.deepEqual((await call(path)).data.project, project)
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
