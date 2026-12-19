import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { AcceptanceLedger } from '../server/acceptanceLedger.ts'
import { start } from '../server/api.ts'

const projectId = '11111111-1111-4111-8111-111111111111'
const acceptanceId = '22222222-2222-4222-8222-222222222222'
const digest = 'a'.repeat(64)
const updated = '2026-12-19T12:00:00.000Z'
const childFixture = join(process.cwd(), 'tests/fixtures/acceptance-crash-child.mjs')

function prepare(path) {
  const db = new DatabaseSync(path)
  db.exec(`CREATE TABLE projects(
    id TEXT, revision INTEGER, updated TEXT, snapshot TEXT NOT NULL, PRIMARY KEY(id,revision)
  );
  CREATE TABLE originals(
    project TEXT, id TEXT, data TEXT NOT NULL, PRIMARY KEY(project,id)
  );
  PRAGMA user_version=1`)
  db.prepare('ATTACH DATABASE ? AS identity').run(path + '.accounts.sqlite')
  db.exec(`CREATE TABLE identity.activity(
    seq INTEGER PRIMARY KEY, at INTEGER, actor TEXT, event TEXT, subject TEXT, detail TEXT
  )`)
  new AcceptanceLedger(db)
  db.close()
}

function open(path) {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA busy_timeout=5000')
  db.prepare('ATTACH DATABASE ? AS identity').run(path + '.accounts.sqlite')
  return db
}

async function terminateAtMarker(path, mode) {
  const child = spawn(process.execPath, [childFixture, path, mode], {
    cwd: process.cwd(),
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  let errors = ''
  let exited = false
  let exitStatus
  const exitedResult = new Promise((resolve) => {
    child.once('error', (error) => {
      exited = true
      exitStatus = { error }
      resolve(exitStatus)
    })
    child.once('exit', (code, signal) => {
      exited = true
      exitStatus = { code, signal }
      resolve(exitStatus)
    })
  })
  child.stdout.setEncoding('utf8')
  child.stderr.setEncoding('utf8')
  child.stdout.on('data', (chunk) => { output += chunk })
  child.stderr.on('data', (chunk) => { errors += chunk })
  const ready = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('Crash child readiness timed out: ' + errors)), 20000)
    const check = () => {
      if (!output.includes('ready\n')) return
      clearTimeout(timeout)
      resolve()
    }
    child.stdout.on('data', check)
    child.once('error', (error) => {
      clearTimeout(timeout)
      reject(error)
    })
    child.once('exit', () => {
      clearTimeout(timeout)
      reject(Error('Crash child exited before readiness: ' + errors))
    })
  })
  try {
    await ready
    child.kill('SIGKILL')
    const status = await exitedResult
    assert.ok(status.signal || status.code !== 0, JSON.stringify(status))
  } catch (error) {
    if (!exited) child.kill('SIGKILL')
    await exitedResult
    throw error
  }
  return exitStatus
}

async function recovered(t, path) {
  const app = await start(0, path, Date.now, undefined, undefined, join(dirname(path), 'catalog.sqlite'))
  t.after(() => app.close())
  const db = open(path)
  t.after(() => db.close())
  return { ledger: new AcceptanceLedger(db), db }
}

function revisionCount(db) {
  return db.prepare('SELECT COUNT(*) count FROM projects WHERE id=?').get(projectId).count
}

function commitRetry(ledger, db) {
  assert.deepEqual(ledger.begin({ projectId, acceptanceId, kind: 'equipment', intentDigest: digest }), {
    action: 'execute',
  })
  db.exec('BEGIN IMMEDIATE')
  db.prepare('INSERT INTO projects VALUES(?,?,?,?)').run(projectId, 2, updated, '{}')
  db.prepare('INSERT INTO identity.activity(at,actor,event,subject,detail) VALUES(?,?,?,?,?)').run(
    1, 'actor', 'Revision saved', projectId,
    JSON.stringify({ acceptanceId, intentDigest: digest, before: 1, after: 2 }),
  )
  ledger.commit({ projectId, acceptanceId, revision: 2, updated })
  db.exec('COMMIT')
}

test('crash fault project commit without identity commit recovers the one real revision without duplication', async (t) => {
  const path = join(mkdtempSync(join(tmpdir(), 'acceptance-project-only-')), 'studio.sqlite')
  prepare(path)
  await terminateAtMarker(path, 'project-only')
  const { ledger, db } = await recovered(t, path)
  assert.deepEqual(ledger.begin({ projectId, acceptanceId, kind: 'equipment', intentDigest: digest }), {
    action: 'return', status: { state: 'committed', revision: 2, updated },
  })
  assert.equal(revisionCount(db), 1)
})

test('crash fault identity commit without project commit blocks nonexistent committed replay', async (t) => {
  const path = join(mkdtempSync(join(tmpdir(), 'acceptance-identity-only-')), 'studio.sqlite')
  prepare(path)
  await terminateAtMarker(path, 'identity-only')
  const { ledger, db } = await recovered(t, path)
  assert.deepEqual(ledger.begin({ projectId, acceptanceId, kind: 'equipment', intentDigest: digest }), {
    action: 'return', status: { state: 'pending', recovery: 'integrity-blocked' },
  })
  assert.equal(revisionCount(db), 0)
})

test('actual subprocess termination before commit recovers retryable and permits one identical retry', async (t) => {
  const path = join(mkdtempSync(join(tmpdir(), 'acceptance-before-commit-')), 'studio.sqlite')
  prepare(path)
  await terminateAtMarker(path, 'before-commit')
  const { ledger, db } = await recovered(t, path)
  assert.deepEqual(ledger.get(projectId, acceptanceId), {
    state: 'retryable', code: 'acceptance-interrupted',
  })
  assert.equal(revisionCount(db), 0)
  assert.equal(db.prepare("SELECT COUNT(*) count FROM identity.activity WHERE event='Revision saved'").get().count, 0)
  commitRetry(ledger, db)
  assert.equal(revisionCount(db), 1)
  assert.deepEqual(ledger.begin({ projectId, acceptanceId, kind: 'equipment', intentDigest: digest }), {
    action: 'return', status: { state: 'committed', revision: 2, updated },
  })
})

test('actual subprocess termination after commit recovers committed replay without a duplicate revision', async (t) => {
  const path = join(mkdtempSync(join(tmpdir(), 'acceptance-after-commit-')), 'studio.sqlite')
  prepare(path)
  await terminateAtMarker(path, 'after-commit')
  const { ledger, db } = await recovered(t, path)
  assert.deepEqual(ledger.begin({ projectId, acceptanceId, kind: 'equipment', intentDigest: digest }), {
    action: 'return', status: { state: 'committed', revision: 2, updated },
  })
  assert.equal(revisionCount(db), 1)
})
