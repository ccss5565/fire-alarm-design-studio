import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Worker } from 'node:worker_threads'
import { DatabaseSync } from 'node:sqlite'
import { AcceptanceConflictError, AcceptanceLedger, acceptanceIntentDigest } from '../server/acceptanceLedger.ts'
import { start } from '../server/api.ts'

const projectId = '11111111-1111-4111-8111-111111111111'
const acceptanceId = '22222222-2222-4222-8222-222222222222'
const otherAcceptanceId = '33333333-3333-4333-8333-333333333333'
const digest = 'a'.repeat(64)
const otherDigest = 'b'.repeat(64)
const updated = '2026-12-19T12:00:00.000Z'

function openDatabase(path = ':memory:') {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA busy_timeout=5000')
  db.prepare('ATTACH DATABASE ? AS identity').run(path === ':memory:' ? ':memory:' : path + '.accounts.sqlite')
  db.exec(`CREATE TABLE IF NOT EXISTS projects(
    id TEXT, revision INTEGER, updated TEXT, snapshot TEXT NOT NULL, PRIMARY KEY(id,revision)
  );
  CREATE TABLE IF NOT EXISTS originals(
    project TEXT, id TEXT, data TEXT NOT NULL, PRIMARY KEY(project,id)
  );
  CREATE TABLE IF NOT EXISTS identity.activity(
    seq INTEGER PRIMARY KEY, at INTEGER, actor TEXT, event TEXT, subject TEXT, detail TEXT
  );`)
  return db
}

function input(overrides = {}) {
  return { projectId, acceptanceId, kind: 'equipment', intentDigest: digest, ...overrides }
}

function addRawAudit(db, event, detail) {
  db.prepare('INSERT INTO identity.activity(at,actor,event,subject,detail) VALUES(?,?,?,?,?)').run(
    1,
    'actor',
    event,
    projectId,
    detail,
  )
}

function addAudit(db, id, intentDigest, revision, event = 'Revision saved') {
  addRawAudit(db, event, JSON.stringify({
    acceptanceId: id,
    intentDigest,
    before: revision - 1,
    after: revision,
  }))
}

function addRevision(db, revision, at = updated) {
  db.prepare('INSERT INTO projects VALUES(?,?,?,?)').run(projectId, revision, at, '{}')
}

test('acceptanceIntentDigest seals the complete canonical intent', async () => {
  const { acceptanceIntentDigest: sharedDigest } = await import('../shared/acceptance.ts')
  const intent = {
    kind: 'equipment',
    acceptanceId,
    baseRevision: 4,
    candidate: { route: { routeId: 'route', kind: 'NAC' }, candela: 15 },
  }
  const reordered = {
    candidate: { candela: 15, route: { kind: 'NAC', routeId: 'route' } },
    baseRevision: 4,
    acceptanceId,
    kind: 'equipment',
  }
  assert.equal(await sharedDigest(intent), await sharedDigest(reordered))
  assert.equal(await sharedDigest(intent), await acceptanceIntentDigest(intent))
  assert.notEqual(await sharedDigest(intent), await sharedDigest({ ...intent, kind: 'placementEquipment' }))
  assert.match(await sharedDigest(intent), /^[a-f0-9]{64}$/)
})

test('absent and identical rejected or retryable intents register once; pending and identity conflicts block', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  assert.deepEqual(ledger.get(projectId, acceptanceId), { state: 'absent' })
  assert.deepEqual(ledger.begin(input()), { action: 'execute' })
  assert.deepEqual(ledger.get(projectId, acceptanceId), {
    state: 'pending', recovery: 'awaiting-executor',
  })
  assert.deepEqual(ledger.begin(input()), {
    action: 'return', status: { state: 'pending', recovery: 'awaiting-executor' },
  })
  assert.throws(() => ledger.begin(input({ intentDigest: otherDigest })), /conflict/i)
  assert.throws(() => ledger.begin(input({ kind: 'placementEquipment' })), /conflict/i)
  assert.equal(db.prepare('SELECT COUNT(*) count FROM identity.acceptances').get().count, 1)

  ledger.reject({ projectId, acceptanceId, code: 'validation-failed', message: 'Invalid intent' })
  assert.deepEqual(ledger.begin(input()), { action: 'execute' })
  ledger.reject({ projectId, acceptanceId, code: 'validation-failed', message: 'Invalid intent' })
  db.prepare("UPDATE identity.acceptances SET state='retryable',recovery=NULL WHERE project=? AND acceptance_id=?")
    .run(projectId, acceptanceId)
  assert.deepEqual(ledger.begin(input()), { action: 'execute' })
  assert.deepEqual(ledger.begin(input()), {
    action: 'return', status: { state: 'pending', recovery: 'awaiting-executor' },
  })
  db.close()
})

test('committed IDs return the original revision without reapplying and reject cannot overwrite them', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  assert.deepEqual(ledger.begin(input()), { action: 'execute' })
  assert.throws(
    () => ledger.commit({ projectId, acceptanceId, revision: 7, updated }),
    /transaction/i,
  )
  assert.equal(ledger.get(projectId, acceptanceId).state, 'pending')
  db.exec('BEGIN IMMEDIATE')
  ledger.commit({ projectId, acceptanceId, revision: 7, updated })
  db.exec('COMMIT')
  assert.deepEqual(ledger.begin(input()), {
    action: 'return', status: { state: 'committed', revision: 7, updated },
  })
  ledger.reject({ projectId, acceptanceId, code: 'late-failure', message: 'Must not overwrite commit' })
  assert.deepEqual(ledger.get(projectId, acceptanceId), { state: 'committed', revision: 7, updated })
  assert.throws(() => ledger.begin(input({ intentDigest: otherDigest })), /conflict/i)
  db.close()
})

test('committed replay remains available during an unrelated project integrity block', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  ledger.begin(input())
  db.exec('BEGIN IMMEDIATE')
  addRevision(db, 7)
  addAudit(db, acceptanceId, digest, 7)
  ledger.commit({ projectId, acceptanceId, revision: 7, updated })
  db.exec('COMMIT')

  ledger.begin(input({ acceptanceId: otherAcceptanceId }))
  db.prepare(
    "UPDATE identity.acceptances SET recovery='integrity-blocked' WHERE project=? AND acceptance_id=?",
  ).run(projectId, otherAcceptanceId)
  assert.deepEqual(ledger.begin(input()), {
    action: 'return',
    status: { state: 'committed', revision: 7, updated },
  })
  assert.deepEqual(ledger.begin(input({ acceptanceId: '44444444-4444-4444-8444-444444444444' })), {
    action: 'return',
    status: { state: 'pending', recovery: 'integrity-blocked' },
  })
  db.close()
})

test('rejection persists only allowlisted server messages and never credentials, customer data, source text or paths', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  const sensitive = [
    'C:\\Users\\Customer\\Private Project\\studio.sqlite',
    'password=correct-horse-battery-staple',
    'Proprietary manufacturer source text',
    'credential-token-12345',
  ]
  ledger.begin(input())
  ledger.reject({
    projectId,
    acceptanceId,
    code: '  Validation\nFailed  ',
    message: '  Invalid\r\nintent\u0000  ' + sensitive.join(' ; ') + ' ; ' + 'x'.repeat(1000),
  })
  const rejected = ledger.get(projectId, acceptanceId)
  assert.deepEqual(rejected, {
    state: 'rejected',
    code: 'validation-failed',
    message: 'The acceptance request or evidence is invalid.',
  })
  const stored = db.prepare(
    'SELECT error_code,error_message FROM identity.acceptances WHERE project=? AND acceptance_id=?',
  ).get(projectId, acceptanceId)
  assert.equal(stored.error_message, rejected.message)
  for (const value of sensitive) {
    assert.ok(!rejected.message.includes(value))
    assert.ok(!stored.error_message.includes(value))
  }

  ledger.begin(input({ acceptanceId: otherAcceptanceId }))
  ledger.reject({
    projectId,
    acceptanceId: otherAcceptanceId,
    code: 'unexpected-private-code',
    message: sensitive.join(' ; '),
  })
  assert.deepEqual(ledger.get(projectId, otherAcceptanceId), {
    state: 'rejected',
    code: 'acceptance-rejected',
    message: 'Acceptance failed before any project change.',
  })
  assert.deepEqual(ledger.begin(input()), { action: 'execute' })
  assert.equal(ledger.get(projectId, acceptanceId).state, 'pending')
  db.close()
})

test('restart reconciles a matching stored revision and acceptance audit to committed', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  ledger.begin(input())
  addRevision(db, 5)
  addAudit(db, acceptanceId, digest, 5)
  ledger.recoverInterrupted()
  assert.deepEqual(ledger.get(projectId, acceptanceId), {
    state: 'committed', revision: 5, updated,
  })
  assert.deepEqual(ledger.begin(input()), {
    action: 'return', status: { state: 'committed', revision: 5, updated },
  })
  assert.equal(db.prepare('SELECT COUNT(*) count FROM projects').get().count, 1)
  db.close()
})

test('restart without a matching commit becomes retryable and retains identity, digest and attempt audit', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  ledger.begin(input())
  db.prepare('INSERT INTO identity.activity(at,actor,event,subject,detail) VALUES(?,?,?,?,?)').run(
    1, 'actor', 'Acceptance started', projectId, JSON.stringify({ acceptanceId, intentDigest: digest }),
  )
  ledger.recoverInterrupted()
  assert.deepEqual(ledger.get(projectId, acceptanceId), {
    state: 'retryable', code: 'acceptance-interrupted',
  })
  const stored = db.prepare('SELECT kind,intent_digest FROM identity.acceptances WHERE project=? AND acceptance_id=?')
    .get(projectId, acceptanceId)
  assert.equal(stored.kind, 'equipment')
  assert.equal(stored.intent_digest, digest)
  assert.equal(db.prepare('SELECT COUNT(*) count FROM identity.activity').get().count, 1)
  assert.deepEqual(ledger.begin(input()), { action: 'execute' })
  assert.deepEqual(ledger.begin(input()), {
    action: 'return', status: { state: 'pending', recovery: 'awaiting-executor' },
  })
  db.exec('BEGIN IMMEDIATE')
  addRevision(db, 2)
  addAudit(db, acceptanceId, digest, 2)
  ledger.commit({ projectId, acceptanceId, revision: 2, updated })
  db.exec('COMMIT')
  assert.deepEqual(ledger.begin(input()), {
    action: 'return', status: { state: 'committed', revision: 2, updated },
  })
  assert.equal(db.prepare('SELECT COUNT(*) count FROM projects').get().count, 1)
  db.close()
})

test('ambiguous or partial evidence remains integrity-blocked and blocks new wizard writes', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  ledger.begin(input())
  addAudit(db, acceptanceId, digest, 3)
  ledger.recoverInterrupted()
  assert.deepEqual(ledger.get(projectId, acceptanceId), {
    state: 'pending', recovery: 'integrity-blocked',
  })
  assert.deepEqual(ledger.begin(input({ acceptanceId: otherAcceptanceId })), {
    action: 'return', status: { state: 'pending', recovery: 'integrity-blocked' },
  })
  ledger.reject({ projectId, acceptanceId, code: 'unsafe', message: 'Must not reject ambiguity' })
  assert.equal(ledger.get(projectId, acceptanceId).recovery, 'integrity-blocked')

  ledger.begin(input({ acceptanceId: otherAcceptanceId, projectId: 'other-project' }))
  db.prepare("UPDATE identity.acceptances SET revision=8 WHERE project='other-project'").run()
  ledger.recoverInterrupted()
  assert.deepEqual(ledger.get('other-project', otherAcceptanceId), {
    state: 'pending', recovery: 'integrity-blocked',
  })
  ledger.recoverInterrupted()
  assert.equal(ledger.get(projectId, acceptanceId).recovery, 'integrity-blocked')
  db.prepare('DELETE FROM identity.activity WHERE subject=?').run(projectId)
  ledger.recoverInterrupted()
  assert.deepEqual(ledger.get(projectId, acceptanceId), {
    state: 'pending', recovery: 'integrity-blocked',
  })
  db.close()
})

test('mismatched or conflicting recovery evidence is never blanket-rejected or auto-retried', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  ledger.begin(input())
  addRevision(db, 2)
  addAudit(db, acceptanceId, otherDigest, 2)
  ledger.recoverInterrupted()
  assert.deepEqual(ledger.get(projectId, acceptanceId), {
    state: 'pending', recovery: 'integrity-blocked',
  })
  assert.equal(db.prepare('SELECT COUNT(*) count FROM projects').get().count, 1)
  db.close()
})

test('recovery requires a successful revision event with exact identity and adjacent transition', async (t) => {
  await t.test('attempt-only history is retryable but never committed', (t) => {
    const db = openDatabase()
    t.after(() => db.close())
    const ledger = new AcceptanceLedger(db)
    ledger.begin(input())
    addRawAudit(db, 'Acceptance started', JSON.stringify({ acceptanceId, intentDigest: digest }))
    ledger.recoverInterrupted()
    assert.deepEqual(ledger.get(projectId, acceptanceId), {
      state: 'retryable', code: 'acceptance-interrupted',
    })
  })

  for (const [name, event, detail] of [
    ['rejected event', 'Acceptance rejected', JSON.stringify({
      acceptanceId, intentDigest: digest, before: 1, after: 2,
    })],
    ['partial success evidence', 'Revision saved', JSON.stringify({
      acceptanceId, intentDigest: digest, after: 2,
    })],
    ['malformed evidence', 'Revision saved', `{"acceptanceId":"${acceptanceId}"`],
    ['wrong revision transition', 'Revision saved', JSON.stringify({
      acceptanceId, intentDigest: digest, before: 0, after: 2,
    })],
  ]) {
    await t.test(name + ' becomes integrity-blocked', (t) => {
      const db = openDatabase()
      t.after(() => db.close())
      const ledger = new AcceptanceLedger(db)
      ledger.begin(input())
      addRevision(db, 2)
      addRawAudit(db, event, detail)
      ledger.recoverInterrupted()
      assert.deepEqual(ledger.get(projectId, acceptanceId), {
        state: 'pending', recovery: 'integrity-blocked',
      })
      assert.equal(db.prepare('SELECT COUNT(*) count FROM projects').get().count, 1)
    })
  }
})

test('revision, audit and pending-to-committed transitions roll back or commit atomically', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  ledger.begin(input())
  db.exec('BEGIN IMMEDIATE')
  addRevision(db, 2)
  addAudit(db, acceptanceId, digest, 2)
  ledger.commit({ projectId, acceptanceId, revision: 2, updated })
  db.exec('ROLLBACK')
  assert.equal(ledger.get(projectId, acceptanceId).state, 'pending')
  assert.equal(db.prepare('SELECT COUNT(*) count FROM projects').get().count, 0)
  assert.equal(db.prepare('SELECT COUNT(*) count FROM identity.activity').get().count, 0)

  db.exec('BEGIN IMMEDIATE')
  addRevision(db, 2)
  addAudit(db, acceptanceId, digest, 2)
  ledger.commit({ projectId, acceptanceId, revision: 2, updated })
  db.exec('COMMIT')
  assert.equal(ledger.get(projectId, acceptanceId).state, 'committed')
  assert.equal(db.prepare('SELECT COUNT(*) count FROM projects').get().count, 1)
  assert.equal(db.prepare('SELECT COUNT(*) count FROM identity.activity').get().count, 1)

  ledger.begin(input({ acceptanceId: otherAcceptanceId }))
  ledger.reject({ projectId, acceptanceId: otherAcceptanceId, code: 'invalid', message: 'Pre-commit failure' })
  assert.equal(ledger.get(projectId, otherAcceptanceId).state, 'rejected')
  assert.equal(db.prepare('SELECT COUNT(*) count FROM projects').get().count, 1)
  assert.equal(db.prepare("SELECT COUNT(*) count FROM identity.activity WHERE event='Revision saved'").get().count, 1)
  db.close()
})

test('rejection inside a project transaction throws and rollback leaves no revision or success audit', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  ledger.begin(input())
  db.exec('BEGIN IMMEDIATE')
  addRevision(db, 2)
  addAudit(db, acceptanceId, digest, 2)
  assert.throws(
    () => ledger.reject({ projectId, acceptanceId, code: 'validation-failed', message: 'Unsafe after entry' }),
    /rolled back|outside.*transaction/i,
  )
  db.exec('ROLLBACK')
  assert.equal(ledger.get(projectId, acceptanceId).state, 'pending')
  assert.equal(db.prepare('SELECT COUNT(*) count FROM projects').get().count, 0)
  assert.equal(db.prepare("SELECT COUNT(*) count FROM identity.activity WHERE event='Revision saved'").get().count, 0)

  ledger.reject({ projectId, acceptanceId, code: 'validation-failed', message: 'Known after rollback' })
  assert.equal(ledger.get(projectId, acceptanceId).state, 'rejected')
  assert.equal(db.prepare('SELECT COUNT(*) count FROM projects').get().count, 0)
  assert.equal(db.prepare("SELECT COUNT(*) count FROM identity.activity WHERE event='Revision saved'").get().count, 0)
  db.close()
})

test('service initialization recovers durable acceptances without changing the project schema version', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'acceptance-startup-'))
  const path = join(directory, 'studio.sqlite')
  const db = openDatabase(path)
  db.exec('PRAGMA user_version=1')
  const ledger = new AcceptanceLedger(db)
  ledger.begin(input())
  db.close()

  const app = await start(0, path, Date.now, undefined, undefined, join(directory, 'catalog.sqlite'))
  t.after(() => app.close())
  const check = new DatabaseSync(path, { readOnly: true })
  check.prepare('ATTACH DATABASE ? AS identity').run(path + '.accounts.sqlite')
  check.prepare('ATTACH DATABASE ? AS coordination').run(path + '.leases.sqlite')
  for (const schema of ['main', 'identity', 'coordination']) {
    assert.equal(check.prepare(`PRAGMA ${schema}.journal_mode`).get().journal_mode, 'delete')
    assert.equal(check.prepare(`PRAGMA ${schema}.synchronous`).get().synchronous, 2)
  }
  assert.equal(check.prepare('PRAGMA user_version').get().user_version, 1)
  assert.equal(
    check.prepare('SELECT state FROM identity.acceptances WHERE project=? AND acceptance_id=?')
      .get(projectId, acceptanceId).state,
    'retryable',
  )
  check.close()
})

test('exclusive service ownership leaves live pending work untouched and permits legitimate restart', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'acceptance-owner-'))
  const path = join(directory, 'studio.sqlite')
  let app = await start(0, path, Date.now, undefined, undefined, join(directory, 'catalog.sqlite'))
  let executor
  let restarted
  t.after(async () => {
    executor?.close()
    if (app) await app.close()
    if (restarted) await restarted.close()
  })

  executor = openDatabase(path)
  const original = new AcceptanceLedger(executor)
  assert.deepEqual(original.begin(input()), { action: 'execute' })
  let second
  let ownershipError
  try {
    second = await start(0, path, Date.now, undefined, undefined, join(directory, 'catalog.sqlite'))
  } catch (error) {
    ownershipError = error
  }
  if (second) await second.close()
  assert.match(String(ownershipError), /already in use/i)
  assert.deepEqual(original.get(projectId, acceptanceId), {
    state: 'pending', recovery: 'awaiting-executor',
  })
  assert.deepEqual(original.begin(input()), {
    action: 'return',
    status: { state: 'pending', recovery: 'awaiting-executor' },
  })

  executor.close()
  executor = undefined
  await app.close()
  app = undefined
  restarted = await start(0, path, Date.now, undefined, undefined, join(directory, 'catalog.sqlite'))
  const check = new DatabaseSync(path, { readOnly: true })
  check.prepare('ATTACH DATABASE ? AS identity').run(path + '.accounts.sqlite')
  assert.equal(
    check.prepare('SELECT state FROM identity.acceptances WHERE project=? AND acceptance_id=?')
      .get(projectId, acceptanceId).state,
    'retryable',
  )
  check.close()
})

async function concurrentFirstRequests(useLedger) {
  const directory = mkdtempSync(join(tmpdir(), useLedger ? 'acceptance-race-' : 'acceptance-control-'))
  const path = join(directory, 'studio.sqlite')
  const db = openDatabase(path)
  db.exec('CREATE TABLE identity.control(project TEXT,acceptance_id TEXT)')
  const id = useLedger ? projectId : 'control-project'
  if (useLedger) new AcceptanceLedger(db)
  db.close()

  const gateBuffer = new SharedArrayBuffer(8)
  const gate = new Int32Array(gateBuffer)
  const module = pathToFileURL(join(process.cwd(), 'server/acceptanceLedger.ts')).href
  const source = `
    const { parentPort, workerData } = require('node:worker_threads')
    const { DatabaseSync } = require('node:sqlite')
    const { setTimeout: delay } = require('node:timers/promises')
    ;(async () => {
      const db = new DatabaseSync(workerData.path)
      db.exec('PRAGMA busy_timeout=5000')
      db.prepare('ATTACH DATABASE ? AS identity').run(workerData.path + '.accounts.sqlite')
      const input = { projectId: workerData.projectId, acceptanceId: workerData.acceptanceId,
        kind: 'equipment', intentDigest: workerData.digest }
      let decision = { action: 'execute' }
      if (workerData.useLedger) {
        const { AcceptanceLedger } = await import(workerData.module)
        const ledger = new AcceptanceLedger(db)
        decision = ledger.begin(input)
      } else {
        if (db.prepare('SELECT 1 FROM identity.control WHERE project=? AND acceptance_id=?')
          .get(input.projectId, input.acceptanceId)) decision = { action: 'return' }
      }
      Atomics.add(workerData.gate, 0, 1)
      Atomics.notify(workerData.gate, 0)
      while (Atomics.load(workerData.gate, 1) === 0) Atomics.wait(workerData.gate, 1, 0)
      if (!workerData.useLedger && decision.action === 'execute') {
        db.prepare('INSERT INTO identity.control VALUES(?,?)').run(input.projectId, input.acceptanceId)
      }
      if (decision.action === 'execute') {
        await delay(100)
        db.exec('BEGIN IMMEDIATE')
        const revision = (db.prepare('SELECT MAX(revision) revision FROM projects WHERE id=?')
          .get(input.projectId).revision ?? 0) + 1
        const updated = '2026-12-19T12:00:00.000Z'
        db.prepare('INSERT INTO projects VALUES(?,?,?,?)').run(input.projectId, revision, updated, '{}')
        db.prepare('INSERT INTO identity.activity(at,actor,event,subject,detail) VALUES(?,?,?,?,?)').run(
          1, 'actor', 'Revision saved', input.projectId,
          JSON.stringify({ acceptanceId: input.acceptanceId, intentDigest: input.intentDigest, after: revision }),
        )
        if (workerData.useLedger) {
          const { AcceptanceLedger } = await import(workerData.module)
          new AcceptanceLedger(db).commit({ projectId: input.projectId,
            acceptanceId: input.acceptanceId, revision, updated })
        }
        db.exec('COMMIT')
      }
      parentPort.postMessage(decision)
      db.close()
    })().catch((error) => { parentPort.postMessage({ error: String(error) }); process.exitCode = 1 })
  `
  const workers = [0, 1].map(() => new Worker(source, {
    eval: true,
    workerData: { path, projectId: id, acceptanceId, digest, gate, module, useLedger },
  }))
  const outcomes = workers.map((worker) => new Promise((resolve) => {
    let settled = false
    const finish = (value) => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      resolve(value)
    }
    const timeout = setTimeout(() => finish({ error: 'Worker result timed out' }), 15000)
    worker.once('message', finish)
    worker.once('error', (error) => finish({ error: String(error) }))
    worker.once('exit', (code) => {
      if (code !== 0) finish({ error: `Worker exited with code ${code}` })
    })
  }))
  try {
    const deadline = Date.now() + 15000
    while (Atomics.load(gate, 0) < 2) {
      const remaining = deadline - Date.now()
      if (remaining <= 0) throw Error('Worker barrier timed out')
      Atomics.wait(gate, 0, Atomics.load(gate, 0), remaining)
    }
    Atomics.store(gate, 1, 1)
    Atomics.notify(gate, 1, 2)
    const decisions = await Promise.all(outcomes)
    assert.ok(decisions.every((decision) => !decision.error), JSON.stringify(decisions))
    const check = openDatabase(path)
    const revisions = check.prepare('SELECT COUNT(*) count FROM projects WHERE id=?').get(id).count
    check.close()
    return { decisions, revisions }
  } finally {
    await Promise.all(workers.map((worker) => worker.terminate()))
  }
}

test('concurrent-first-request control duplicates without coordination, while the ledger permits at most one revision', async () => {
  const control = await concurrentFirstRequests(false)
  assert.equal(control.decisions.filter((decision) => decision.action === 'execute').length, 2)
  assert.equal(control.revisions, 2)

  const coordinated = await concurrentFirstRequests(true)
  assert.equal(coordinated.decisions.filter((decision) => decision.action === 'execute').length, 1)
  assert.equal(coordinated.decisions.filter((decision) => decision.action === 'return').length, 1)
  assert.equal(coordinated.revisions, 1)
})


test('one coordinated ledger rejects same-ID cross-table kind and digest conflicts', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  assert.deepEqual(ledger.begin(input()), { action: 'execute' })
  assert.throws(() => ledger.begin(input({ kind: 'generation' })), AcceptanceConflictError)
  assert.equal(db.prepare('SELECT COUNT(*) count FROM identity.generation_acceptances').get().count, 0)
  assert.throws(() => ledger.begin(input({ kind: 'generation', intentDigest: otherDigest })), AcceptanceConflictError)
  assert.deepEqual(ledger.get(projectId, acceptanceId), { state: 'pending', recovery: 'awaiting-executor' })
  db.close()
})

test('generation pending, rejected, retryable, committed and interrupted recovery use the same transaction authority', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  const generation = input({ kind: 'generation' })
  assert.deepEqual(ledger.begin(generation), { action: 'execute' })
  assert.deepEqual(ledger.begin(generation), {
    action: 'return', status: { state: 'pending', recovery: 'awaiting-executor' },
  })
  ledger.reject({ projectId, acceptanceId, code: 'validation-failed', message: 'known rejection' })
  assert.equal(ledger.get(projectId, acceptanceId).state, 'rejected')
  assert.deepEqual(ledger.begin(generation), { action: 'execute' })
  db.prepare("UPDATE identity.generation_acceptances SET state='retryable',recovery=NULL WHERE project=? AND acceptance_id=?")
    .run(projectId, acceptanceId)
  assert.deepEqual(ledger.begin(generation), { action: 'execute' })
  db.exec('BEGIN IMMEDIATE')
  addRevision(db, 2)
  addAudit(db, acceptanceId, digest, 2)
  ledger.commit({ projectId, acceptanceId, revision: 2, updated })
  db.exec('COMMIT')
  assert.deepEqual(ledger.begin(generation), {
    action: 'return', status: { state: 'committed', revision: 2, updated },
  })
  assert.equal(db.prepare('SELECT COUNT(*) count FROM identity.acceptances').get().count, 0)
  assert.equal(db.prepare('SELECT COUNT(*) count FROM projects').get().count, 1)
  db.close()
})

test('generation recovery without a matching commit is retryable and an unrelated generation integrity block stops new writes globally', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  const generation = input({ kind: 'generation' })
  ledger.begin(generation)
  addRawAudit(db, 'Acceptance started', JSON.stringify({ acceptanceId, intentDigest: digest }))
  ledger.recoverInterrupted()
  assert.deepEqual(ledger.get(projectId, acceptanceId), { state: 'retryable', code: 'acceptance-interrupted' })
  ledger.begin(generation)
  db.prepare("UPDATE identity.generation_acceptances SET recovery='integrity-blocked' WHERE project=? AND acceptance_id=?")
    .run(projectId, acceptanceId)
  assert.deepEqual(ledger.begin(input({ acceptanceId: otherAcceptanceId })), {
    action: 'return', status: { state: 'pending', recovery: 'integrity-blocked' },
  })
  db.close()
})
