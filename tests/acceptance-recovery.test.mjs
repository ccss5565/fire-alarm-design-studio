import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as immediate } from 'node:timers/promises'
import { createServer } from 'vite'
import { makeProject } from '../shared/design.ts'
import { acceptanceIntentDigest } from '../shared/acceptance.ts'
import {
  ApiError,
  WizardAcceptanceController,
  decideAcceptanceRecovery,
  loadCommittedAcceptance,
  queryAcceptance,
} from '../src/acceptanceRecovery.ts'

const ACCEPTANCE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const NEW_ACCEPTANCE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const TIMESTAMP = '2026-12-19T12:30:00.000Z'
const UPDATED = '2026-12-19T12:31:00.000Z'

function wizardIntent(overrides = {}) {
  return {
    kind: 'equipment',
    acceptanceId: ACCEPTANCE_ID,
    baseRevision: 1,
    candidateTimestamp: TIMESTAMP,
    candidate: { value: 'original' },
    ...overrides,
  }
}

function fixture() {
  const before = makeProject('Stored base')
  const candidate = { ...before, name: 'Local candidate' }
  const committed = { ...before, name: 'Server committed result' }
  const intent = wizardIntent()
  const commits = []
  const errors = []
  const calls = { query: [], save: [], load: [] }
  const context = {
    before,
    revision: 1,
    clean: true,
    leaseCurrent: true,
    available: true,
    onSuccess: (snapshot) => commits.push(snapshot),
    onError: (message, outcomeUnknown) => errors.push({ message, outcomeUnknown }),
  }
  const transport = {
    query: async (projectId, acceptanceId) => {
      calls.query.push({ projectId, acceptanceId })
      return { state: 'absent' }
    },
    save: async (next, intent, revision) => {
      calls.save.push({ next, intent, revision })
      return { project: next, revision: 2, updated: UPDATED }
    },
    load: async (projectId, acceptanceId) => {
      calls.load.push({ projectId, acceptanceId })
      return { project: committed, revision: 2, updated: UPDATED }
    },
  }
  return { before, candidate, committed, intent, commits, errors, calls, context, transport }
}

function identity(intent, intentDigest) {
  return { acceptanceId: intent.acceptanceId, kind: intent.kind, intentDigest }
}

test('received HTTP errors are ApiError while network failures retain their transport identity', async (t) => {
  let calls = 0
  let networkMode = false
  const network = new TypeError('fetch failed')
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1
    if (networkMode) throw network
    return new Response(JSON.stringify({ error: { code: 'validation-failed', message: 'Known rejection' } }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    })
  })
  await assert.rejects(queryAcceptance('project-one', ACCEPTANCE_ID), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.status, 400)
    assert.equal(error.code, 'validation-failed')
    assert.equal(error.message, 'Known rejection')
    return true
  })
  assert.equal(calls, 1)

  networkMode = true
  await assert.rejects(queryAcceptance('project-one', ACCEPTANCE_ID), (error) => {
    assert.equal(error, network)
    assert.equal(error instanceof ApiError, false)
    return true
  })
  assert.equal(calls, 2)
})

test('the shared project API preserves received HTTP details and transport failures', async (t) => {
  const vite = await createServer({
    root: process.cwd(), appType: 'custom', logLevel: 'silent', server: { middlewareMode: true },
  })
  t.after(() => vite.close())
  const { api } = await vite.ssrLoadModule('/src/ui.tsx')
  const { ApiError: LoadedApiError } = await vite.ssrLoadModule('/src/acceptanceRecovery.ts')
  const network = new TypeError('connection reset')
  let mode = 'http'
  t.mock.method(globalThis, 'fetch', async () => {
    if (mode === 'network') throw network
    return Response.json({ error: { code: 'acceptance-conflict', message: 'Known conflict' } }, { status: 409 })
  })
  await assert.rejects(api('/project'), (error) => {
    assert.ok(error instanceof LoadedApiError)
    assert.equal(error.status, 409)
    assert.equal(error.code, 'acceptance-conflict')
    assert.equal(error.message, 'Known conflict')
    return true
  })
  mode = 'network'
  await assert.rejects(api('/project'), (error) => error === network)
})

test('committed snapshot transport loads the ledger revision and never saves', async (t) => {
  const project = makeProject('Stored server result')
  const snapshot = { project, revision: 7, updated: UPDATED }
  const requests = []
  t.mock.method(globalThis, 'fetch', async (input) => {
    requests.push(String(input))
    if (requests.length === 1) {
      return Response.json({ state: 'committed', revision: 7, updated: UPDATED })
    }
    return Response.json(snapshot)
  })
  const loaded = await loadCommittedAcceptance(project.id, ACCEPTANCE_ID)
  assert.deepEqual(loaded, snapshot)
  assert.deepEqual(requests, [
    `/api/v1/projects/${project.id}/acceptances/${ACCEPTANCE_ID}`,
    `/api/v1/projects/${project.id}/7`,
  ])
})

test('pure recovery decisions cover terminal, pending, integrity and new-draft transitions', async () => {
  const original = wizardIntent()
  const digest = await acceptanceIntentDigest(original)
  const retained = identity(original, digest)
  const identical = identity(original, digest)
  assert.equal(decideAcceptanceRecovery({ retained, candidate: identical, status: { state: 'pending' } }), 'wait')
  assert.equal(decideAcceptanceRecovery({
    retained, candidate: identical, status: { state: 'pending', recovery: 'integrity-blocked' },
  }), 'block-integrity')
  assert.equal(decideAcceptanceRecovery({
    retained, candidate: identical, status: { state: 'committed', revision: 2, updated: UPDATED },
  }), 'adopt-committed')
  for (const status of [
    { state: 'absent' },
    { state: 'retryable', code: 'acceptance-interrupted' },
    { state: 'rejected', code: 'validation-failed', message: 'No revision' },
  ]) {
    assert.equal(decideAcceptanceRecovery({ retained, candidate: identical, status }), 'allow-identical-retry')
  }

  const changed = wizardIntent({ candidate: { value: 'changed' } })
  const changedIdentity = identity(changed, await acceptanceIntentDigest(changed))
  const rejected = { state: 'rejected', code: 'validation-failed', message: 'No revision' }
  assert.equal(decideAcceptanceRecovery({ retained, candidate: changedIdentity, status: rejected }), 'block-integrity')
  assert.equal(decideAcceptanceRecovery({
    retained,
    candidate: identity(wizardIntent({ acceptanceId: NEW_ACCEPTANCE_ID }), digest),
    status: rejected,
  }), 'block-integrity')
  assert.equal(decideAcceptanceRecovery({
    retained, candidate: changedIdentity, status: rejected, discarded: true,
  }), 'block-integrity')
  const changedNew = wizardIntent({ acceptanceId: NEW_ACCEPTANCE_ID, candidate: { value: 'changed' } })
  assert.equal(decideAcceptanceRecovery({
    retained,
    candidate: identity(changedNew, await acceptanceIntentDigest(changedNew)),
    status: rejected,
    discarded: true,
  }), 'allow-new-draft')
})

for (const kind of ['equipment', 'placementEquipment']) {
  test(`${kind} known success installs the returned snapshot and exactly one Undo transaction`, async () => {
    const f = fixture()
    f.intent = wizardIntent({ kind })
    const controller = new WizardAcceptanceController()
    const originalDigest = await acceptanceIntentDigest(f.intent)
    assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), true)
    assert.equal(f.calls.query.length, 1)
    assert.equal(f.calls.save.length, 1)
    assert.equal(f.calls.load.length, 0)
    assert.equal(f.commits.length, 1)
    assert.equal(f.commits[0].project, f.candidate)
    assert.equal(f.commits[0].revision, 2)
    assert.equal(controller.phase, 'idle')
    assert.equal(controller.locked, false)
    assert.equal(controller.canDismiss, true)
    assert.equal(f.calls.save[0].intent, f.intent)
    assert.equal(f.calls.save[0].intent.acceptanceId, ACCEPTANCE_ID)
    assert.equal(f.calls.save[0].intent.candidateTimestamp, TIMESTAMP)
    assert.equal(await acceptanceIntentDigest(f.calls.save[0].intent), originalDigest)
    assert.deepEqual(f.errors, [])
  })
}

test('duplicate completed calls neither reapply nor add Undo and always release the lock', async () => {
  const f = fixture()
  const controller = new WizardAcceptanceController()
  assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), true)
  assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), true)
  assert.equal(f.calls.save.length, 1)
  assert.equal(f.calls.query.length, 1)
  assert.equal(f.commits.length, 1)
  assert.equal(controller.phase, 'idle')

  f.context.before = f.candidate
  f.context.revision = 2
  assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), true)
  assert.equal(f.calls.save.length, 1)
  assert.equal(f.calls.query.length, 1)
  assert.equal(f.commits.length, 1)
  assert.equal(controller.phase, 'idle')
})

test('explicit committed dismissal closes the old draft and permits a genuinely new acceptance', async () => {
  const f = fixture()
  const controller = new WizardAcceptanceController()
  assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), true)
  assert.equal(controller.dismiss(NEW_ACCEPTANCE_ID), false)
  assert.equal(controller.dismiss(ACCEPTANCE_ID), true)
  assert.equal(controller.phase, 'idle')

  const nextIntent = wizardIntent({ acceptanceId: NEW_ACCEPTANCE_ID, candidate: { value: 'next operation' } })
  const nextCandidate = { ...f.committed, name: 'Next operation' }
  f.context.before = f.committed
  f.context.revision = 2
  nextIntent.baseRevision = 2
  assert.equal(await controller.accept(nextCandidate, nextIntent, f.context, f.transport), true)
  assert.equal(f.calls.save.length, 2)
  assert.equal(f.calls.save[1].intent, nextIntent)
  assert.equal(f.calls.save[1].revision, 2)
  assert.equal(f.commits.length, 2)
})

test('known HTTP rejection preserves the exact draft and does not retry or commit automatically', async () => {
  const f = fixture()
  const rejection = new ApiError(400, 'validation-failed', 'Known rejection')
  f.transport.save = async (next, intent, revision) => {
    f.calls.save.push({ next, intent, revision })
    throw rejection
  }
  const controller = new WizardAcceptanceController()
  const candidateBytes = JSON.stringify(f.candidate)
  const intentBytes = JSON.stringify(f.intent)
  await assert.rejects(controller.accept(f.candidate, f.intent, f.context, f.transport), rejection)
  await immediate()
  assert.equal(f.calls.save.length, 1)
  assert.equal(f.calls.query.length, 1)
  assert.equal(f.commits.length, 0)
  assert.equal(JSON.stringify(f.candidate), candidateBytes)
  assert.equal(JSON.stringify(f.intent), intentBytes)
  assert.equal(controller.phase, 'idle')
  assert.equal(controller.locked, false)
  assert.deepEqual(f.errors, [{ message: 'Known rejection', outcomeUnknown: false }])
})

test('a received generic server failure remains outcome-unknown instead of unlocking as a rejection', async () => {
  const f = fixture()
  f.transport.save = async () => { throw new ApiError(500, null, 'Storage outcome unknown') }
  const controller = new WizardAcceptanceController()
  await assert.rejects(controller.accept(f.candidate, f.intent, f.context, f.transport), ApiError)
  assert.equal(controller.phase, 'outcome-unknown')
  assert.equal(controller.locked, true)
  assert.equal(controller.canDismiss, false)
  assert.equal(f.commits.length, 0)
  assert.deepEqual(f.errors, [{ message: 'Storage outcome unknown', outcomeUnknown: true }])
})

test('network loss retains locks, queries pending without restaging, then adopts committed without reapplying', async () => {
  const f = fixture()
  const network = new TypeError('response lost')
  let status = { state: 'pending' }
  f.transport.query = async (...args) => {
    f.calls.query.push(args)
    return f.calls.query.length === 1 ? { state: 'absent' } : status
  }
  f.transport.save = async (...args) => {
    f.calls.save.push(args)
    throw network
  }
  const controller = new WizardAcceptanceController()
  await assert.rejects(controller.accept(f.candidate, f.intent, f.context, f.transport), network)
  await immediate()
  assert.equal(f.calls.save.length, 1)
  assert.equal(f.calls.query.length, 1)
  assert.equal(controller.phase, 'outcome-unknown')
  assert.equal(controller.locked, true)
  assert.equal(controller.canDismiss, false)
  assert.equal(controller.discard(ACCEPTANCE_ID), false)
  assert.equal(f.commits.length, 0)

  assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), false)
  assert.equal(f.calls.query.length, 2)
  assert.equal(f.calls.save.length, 1)
  assert.equal(f.calls.load.length, 0)
  assert.equal(controller.phase, 'outcome-unknown')
  assert.equal(controller.locked, true)

  status = { state: 'committed', revision: 9, updated: UPDATED }
  f.committed = { ...f.before, name: 'Authoritative revision nine' }
  f.transport.load = async (...args) => {
    f.calls.load.push(args)
    return { project: f.committed, revision: 9, updated: UPDATED }
  }
  assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), true)
  assert.equal(f.calls.query.length, 3)
  assert.equal(f.calls.save.length, 1)
  assert.equal(f.calls.load.length, 1)
  assert.equal(f.commits.length, 1)
  assert.equal(f.commits[0].project, f.committed)
  assert.notEqual(f.commits[0].project, f.candidate)
  assert.equal(f.commits[0].revision, 9)
  assert.equal(controller.phase, 'idle')
  assert.equal(controller.locked, false)
})

test('an initially pending ledger entry waits without save, snapshot adoption, or unlock', async () => {
  const f = fixture()
  f.transport.query = async () => ({ state: 'pending', recovery: 'awaiting-executor' })
  const controller = new WizardAcceptanceController()
  assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), false)
  assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), false)
  assert.equal(f.calls.save.length, 0)
  assert.equal(f.calls.load.length, 0)
  assert.equal(f.commits.length, 0)
  assert.equal(controller.phase, 'outcome-unknown')
  assert.equal(controller.locked, true)
})

test('integrity-blocked recovery never saves or dismisses the retained draft', async () => {
  const f = fixture()
  f.transport.query = async () => ({ state: 'pending', recovery: 'integrity-blocked' })
  const controller = new WizardAcceptanceController()
  await assert.rejects(controller.accept(f.candidate, f.intent, f.context, f.transport), /integrity/i)
  assert.equal(f.calls.save.length, 0)
  assert.equal(f.calls.load.length, 0)
  assert.equal(f.commits.length, 0)
  assert.equal(controller.phase, 'outcome-unknown')
  assert.equal(controller.canDismiss, false)
})

test('retryable recovery reconciles first, then permits only an explicit byte-identical same-ID retry', async () => {
  const f = fixture()
  let queries = 0
  f.transport.query = async (...args) => {
    f.calls.query.push(args)
    queries += 1
    return queries === 1
      ? { state: 'absent' }
      : { state: 'retryable', code: 'acceptance-interrupted' }
  }
  let attempts = 0
  f.transport.save = async (...args) => {
    attempts += 1
    f.calls.save.push(args)
    if (attempts === 1) throw new TypeError('dropped response')
    return { project: args[0], revision: 2, updated: UPDATED }
  }
  const controller = new WizardAcceptanceController()
  await assert.rejects(controller.accept(f.candidate, f.intent, f.context, f.transport), TypeError)
  const intentBytes = JSON.stringify(f.intent)
  const digest = await acceptanceIntentDigest(f.intent)

  assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), false)
  assert.equal(attempts, 1)
  assert.equal(controller.phase, 'idle')
  assert.equal(f.commits.length, 0)

  assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), true)
  assert.equal(attempts, 2)
  assert.equal(f.calls.save.length, 2)
  assert.equal(f.calls.save[0][1], f.intent)
  assert.equal(f.calls.save[1][1], f.intent)
  assert.equal(JSON.stringify(f.calls.save[1][1]), intentBytes)
  assert.equal(f.calls.save[1][1].candidateTimestamp, TIMESTAMP)
  assert.equal(await acceptanceIntentDigest(f.calls.save[1][1]), digest)
  assert.equal(f.commits.length, 1)
})

test('absent reconciliation requires a separate explicit identical retry and never changes identity fields', async () => {
  const f = fixture()
  f.transport.query = async () => ({ state: 'absent' })
  f.transport.save = async () => { throw new TypeError('network absent before registration') }
  const controller = new WizardAcceptanceController()
  await assert.rejects(controller.accept(f.candidate, f.intent, f.context, f.transport), TypeError)
  f.transport.save = async (...args) => {
    f.calls.save.push(args)
    return { project: args[0], revision: 2, updated: UPDATED }
  }
  assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), false)
  assert.equal(f.calls.save.length, 0)
  assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), true)
  assert.equal(f.calls.save.length, 1)
  assert.equal(f.calls.save[0][1], f.intent)
  assert.equal(f.calls.save[0][1].acceptanceId, ACCEPTANCE_ID)
  assert.equal(f.calls.save[0][1].candidateTimestamp, TIMESTAMP)
})

test('rejection permits a discarded changed draft only under a new acceptance ID', async () => {
  const f = fixture()
  f.transport.save = async (...args) => {
    f.calls.save.push(args)
    throw new ApiError(409, 'revision-conflict', 'Rejected base')
  }
  const controller = new WizardAcceptanceController()
  await assert.rejects(controller.accept(f.candidate, f.intent, f.context, f.transport), ApiError)

  const changedOld = wizardIntent({ candidate: { value: 'changed' } })
  await assert.rejects(
    controller.accept({ ...f.candidate, name: 'Changed old ID' }, changedOld, f.context, f.transport),
    (error) => error instanceof Error && !(error instanceof ApiError) && /acceptance ID/i.test(error.message),
  )
  assert.equal(f.calls.save.length, 1)

  const newIntent = wizardIntent({
    acceptanceId: NEW_ACCEPTANCE_ID,
    candidateTimestamp: '2026-12-19T13:00:00.000Z',
    candidate: { value: 'changed' },
  })
  const newCandidate = { ...f.candidate, name: 'Changed new ID' }
  await assert.rejects(controller.accept(newCandidate, newIntent, f.context, f.transport), /discard/i)
  assert.equal(f.calls.save.length, 1)
  assert.equal(controller.discard(ACCEPTANCE_ID), true)

  f.transport.save = async (...args) => {
    f.calls.save.push(args)
    return { project: args[0], revision: 2, updated: UPDATED }
  }
  assert.equal(await controller.accept(newCandidate, newIntent, f.context, f.transport), true)
  assert.equal(f.calls.save.length, 2)
  assert.equal(f.calls.save[1][1], newIntent)
  assert.equal(f.calls.save[1][1].acceptanceId, NEW_ACCEPTANCE_ID)
  assert.equal(f.calls.save[1][1].candidateTimestamp, '2026-12-19T13:00:00.000Z')
  assert.notEqual(
    await acceptanceIntentDigest(newIntent),
    await acceptanceIntentDigest(f.intent),
  )
})

test('one in-flight save is shared; competing IDs cannot start another transaction', async () => {
  const f = fixture()
  let release
  const blocked = new Promise((resolve) => { release = resolve })
  f.transport.save = async (...args) => {
    f.calls.save.push(args)
    await blocked
    return { project: args[0], revision: 2, updated: UPDATED }
  }
  const controller = new WizardAcceptanceController()
  const first = controller.accept(f.candidate, f.intent, f.context, f.transport)
  assert.equal(controller.phase, 'pending')
  assert.equal(controller.locked, true)
  assert.equal(controller.canDismiss, false)
  const duplicate = controller.accept(f.candidate, f.intent, f.context, f.transport)
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(f.calls.save.length, 1)
  await assert.rejects(
    controller.accept(f.candidate, wizardIntent({ acceptanceId: NEW_ACCEPTANCE_ID }), f.context, f.transport),
    /already in flight/i,
  )
  assert.equal(f.calls.save.length, 1)
  release()
  assert.equal(await first, true)
  assert.equal(await duplicate, true)
  assert.equal(f.calls.save.length, 1)
  assert.equal(f.commits.length, 1)
})

test('a save response that reports pending does not commit or automatically issue another save', async () => {
  const f = fixture()
  f.transport.save = async (...args) => {
    f.calls.save.push(args)
    return { acceptance: { state: 'pending', recovery: 'awaiting-executor' } }
  }
  const controller = new WizardAcceptanceController()
  assert.equal(await controller.accept(f.candidate, f.intent, f.context, f.transport), false)
  await immediate()
  assert.equal(f.calls.save.length, 1)
  assert.equal(f.calls.query.length, 1)
  assert.equal(f.commits.length, 0)
  assert.equal(controller.phase, 'outcome-unknown')
  assert.equal(controller.locked, true)
})

test('committed snapshot revision or project mismatch blocks adoption', async () => {
  const f = fixture()
  f.transport.query = async () => ({ state: 'committed', revision: 2, updated: UPDATED })
  f.transport.load = async () => ({ project: f.committed, revision: 3, updated: UPDATED })
  const controller = new WizardAcceptanceController()
  await assert.rejects(controller.accept(f.candidate, f.intent, f.context, f.transport), /revision/i)
  assert.equal(f.calls.save.length, 0)
  assert.equal(f.commits.length, 0)
  assert.equal(controller.phase, 'outcome-unknown')
  assert.equal(controller.locked, true)
})

test('clean-base, current-lease, candidate-validity and competing-action gates run before transport', async () => {
  for (const gate of ['clean', 'leaseCurrent', 'available']) {
    const f = fixture()
    f.context[gate] = false
    const controller = new WizardAcceptanceController()
    await assert.rejects(controller.accept(f.candidate, f.intent, f.context, f.transport))
    assert.equal(f.calls.query.length, 0)
    assert.equal(f.calls.save.length, 0)
    assert.equal(f.commits.length, 0)
    assert.equal(controller.phase, 'idle')
  }
  const f = fixture()
  const controller = new WizardAcceptanceController()
  await assert.rejects(controller.accept({ ...f.candidate, schema: 2 }, f.intent, f.context, f.transport))
  assert.equal(f.calls.query.length, 0)
  assert.equal(f.calls.save.length, 0)
})
