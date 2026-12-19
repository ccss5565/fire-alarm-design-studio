import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Worker } from 'node:worker_threads'
import { DatabaseSync } from 'node:sqlite'
import { AcceptanceLedger, acceptanceIntentDigest } from '../server/acceptanceLedger.ts'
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

function addAudit(db, id, intentDigest, revision, event = 'Revision saved') {
  db.prepare('INSERT INTO identity.activity(at,actor,event,subject,detail) VALUES(?,?,?,?,?)').run(
    1,
    'actor',
    event,
    projectId,
    JSON.stringify({ acceptanceId: id, intentDigest, after: revision }),
  )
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

test('rejection stores only bounded sanitized metadata and permits an explicit identical retry', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  ledger.begin(input())
  ledger.reject({
    projectId,
    acceptanceId,
    code: '  Validation\nFailed  ',
    message: '  Invalid\r\nintent\u0000  ' + 'x'.repeat(1000),
  })
  const rejected = ledger.get(projectId, acceptanceId)
  assert.equal(rejected.state, 'rejected')
  assert.equal(rejected.code, 'validation-failed')
  assert.ok(!/[\u0000-\u001f\u007f]/.test(rejected.message))
  assert.ok(rejected.message.length <= 500)
  assert.deepEqual(ledger.begin(input()), { action: 'execute' })
  assert.equal(ledger.get(projectId, acceptanceId).state, 'pending')
  db.close()
})

test('restart reconciles a matching stored revision and acceptance audit to committed', () => {
  const db = openDatabase()
  const ledger = new AcceptanceLedger(db)
  ledger.begin(input())
  addRevision(db, 5)
  addAudit(db, acceptanceId, digest, 5, 'Project equipment accepted')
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
  assert.equal(check.prepare('PRAGMA user_version').get().user_version, 1)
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
  while (Atomics.load(gate, 0) < 2) Atomics.wait(gate, 0, Atomics.load(gate, 0), 5000)
  Atomics.store(gate, 1, 1)
  Atomics.notify(gate, 1, 2)
  const decisions = await Promise.all(workers.map((worker) => new Promise((resolve, reject) => {
    worker.once('message', resolve)
    worker.once('error', reject)
  })))
  await Promise.all(workers.map((worker) => worker.terminate()))
  assert.ok(decisions.every((decision) => !decision.error), JSON.stringify(decisions))
  const check = openDatabase(path)
  const revisions = check.prepare('SELECT COUNT(*) count FROM projects WHERE id=?').get(id).count
  check.close()
  return { decisions, revisions }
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
