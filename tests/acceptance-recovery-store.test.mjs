import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'
import { makeProject } from '../shared/design.ts'
import { acceptanceIntentDigest } from '../shared/acceptance.ts'

const ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const NEXT_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const TIME = '2026-12-19T12:30:00.000Z'
const UPDATED = '2026-12-19T12:31:00.000Z'
const KINDS = ['equipment', 'placementEquipment']
const ACCOUNT = 'account-a'
const OTHER_ACCOUNT = 'account-b'
const recoveryKey = (accountId, projectId) => `${accountId}:${projectId}`

let vite
let useProject
let ApiError

before(async () => {
  const harnessPath = fileURLToPath(new URL('./fixtures/acceptance-store-harness.mjs', import.meta.url))
  vite = await createServer({
    root: process.cwd(),
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true },
    optimizeDeps: { noDiscovery: true, include: [] },
    resolve: {
      alias: [
        { find: 'react', replacement: harnessPath },
        { find: './useEditorLease.ts', replacement: harnessPath },
        { find: './ui.tsx', replacement: harnessPath },
      ],
    },
  })
  ;({ useProject } = await vite.ssrLoadModule('/src/useProject.ts'))
  ;({ ApiError } = await vite.ssrLoadModule('/src/acceptanceRecovery.ts'))
})

after(async () => {
  await vite?.close()
})

function intentFor(kind, overrides = {}) {
  return {
    kind,
    acceptanceId: ID,
    baseRevision: 1,
    candidateTimestamp: TIME,
    candidate: { value: 'original' },
    ...overrides,
  }
}

function memoryIndexedDB() {
  const records = new Map()
  const database = {
    objectStoreNames: { contains: () => true },
    createObjectStore: () => ({}),
    transaction: () => {
      const transaction = { oncomplete: null, onerror: null, onabort: null }
      const complete = (request, result) => queueMicrotask(() => {
        request.result = result
        request.onsuccess?.()
        queueMicrotask(() => { transaction.oncomplete?.() })
      })
      const fail = (request, error) => queueMicrotask(() => {
        request.error = error
        request.onerror?.()
        transaction.onerror?.()
      })
      transaction.objectStore = () => ({
        get(key) {
          const request = { onsuccess: null, onerror: null }
          complete(request, records.get(key))
          return request
        },
        getAll() {
          const request = { onsuccess: null, onerror: null }
          complete(request, [...records.values()])
          return request
        },
        put(value) {
          const request = { onsuccess: null, onerror: null }
          if (database.writeError) fail(request, database.writeError)
          else {
            const commit = () => {
              records.set(value.key, structuredClone(value))
              complete(request, value.key)
            }
            if (database.blockPuts) database.pendingPuts.push(commit)
            else commit()
          }
          return request
        },
        delete(key) {
          const request = { onsuccess: null, onerror: null }
          records.delete(key)
          complete(request, undefined)
          return request
        },
      })
      return transaction
    },
    writeError: undefined,
    blockPuts: false,
    pendingPuts: [],
    releaseAllPuts: () => {
      database.blockPuts = false
      for (const commit of database.pendingPuts.splice(0)) commit()
    },
    close: () => {},
  }
  return {
    records,
    database,
    open() {
      const request = { onsuccess: null, onerror: null, onupgradeneeded: null }
      queueMicrotask(() => {
        request.result = database
        request.onupgradeneeded?.()
        request.onsuccess?.()
      })
      return request
    },
  }
}

function installGlobal(t, name, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, name)
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, name, previous)
    else delete globalThis[name]
  })
}

function world(t, options = {}) {
  const indexedDB = memoryIndexedDB()
  const calls = { query: [], load: [], save: [] }
  const reloads = []
  const retries = []
  installGlobal(t, 'indexedDB', indexedDB)
  installGlobal(t, 'location', { reload: () => reloads.push('reload') })
  installGlobal(t, 'window', { addEventListener: () => {}, removeEventListener: () => {} })
  t.mock.method(globalThis, 'fetch', async (input) => {
    const path = String(input)
    if (path.includes('/acceptances/')) {
      calls.query.push(path)
      const status = options.query ? await options.query(calls.query.length) : { state: 'absent' }
      return Response.json(status)
    }
    calls.load.push(path)
    const snapshot = options.load ? await options.load(calls.load.length) : undefined
    return Response.json(snapshot)
  })

  async function mount(snapshot, accountId = ACCOUNT) {
    const states = []
    const refs = []
    const effects = []
    let pendingEffects = []
    let stateCursor = 0
    let refCursor = 0
    let effectCursor = 0
    let current
    let harness
    let unmounted = false
    const render = () => {
      if (unmounted) return
      stateCursor = 0
      refCursor = 0
      effectCursor = 0
      globalThis.__task10StoreHarness = harness
      current = useProject(snapshot, () => {}, accountId)
    }
    const lease = {
      access: 'editing',
      editor: 'store-test-editor',
      canEdit: () => true,
      lost: () => {},
      retry: (revision) => retries.push(revision),
    }
    const react = {
      useState(initial) {
        const index = stateCursor++
        if (!states[index]) states[index] = { value: typeof initial === 'function' ? initial() : initial }
        const set = (next) => {
          const value = typeof next === 'function' ? next(states[index].value) : next
          if (Object.is(value, states[index].value)) return
          states[index].value = value
          render()
        }
        return [states[index].value, set]
      },
      useRef(initial) {
        const index = refCursor++
        if (!refs[index]) refs[index] = { current: initial }
        return refs[index]
      },
      useEffect(fn, deps) {
        const index = effectCursor++
        const previous = effects[index]
        const changed = !previous || !deps || deps.length !== previous.deps?.length ||
          deps.some((value, position) => !Object.is(value, previous.deps[position]))
        effects[index] = { deps, cleanup: previous?.cleanup }
        if (changed) pendingEffects.push({ index, fn })
      },
    }
    const save = async (candidate, revision, editor, intent) => {
      const record = {
        candidate,
        revision,
        editor,
        intent,
        candidateBytes: JSON.stringify(candidate),
        intentBytes: JSON.stringify(intent),
      }
      calls.save.push(record)
      if (options.save) return options.save(record, calls.save.length)
      return { revision: revision + 1, updated: UPDATED }
    }
    const flushEffects = async () => {
      const batch = pendingEffects
      pendingEffects = []
      for (const { index, fn } of batch) {
        effects[index]?.cleanup?.()
        const cleanup = fn()
        effects[index].cleanup = typeof cleanup === 'function' ? cleanup : undefined
      }
      await new Promise((resolve) => setImmediate(resolve))
    }
    harness = { react, lease, save }
    render()
    for (let count = 0; count < 50; count += 1) {
      await flushEffects()
      if (current.wizardRecoveryState !== 'loading' && pendingEffects.length === 0) break
    }
    return {
      get current() { return current },
      lease,
      unmount() {
        unmounted = true
        pendingEffects = []
        for (const effect of effects) effect?.cleanup?.()
      },
    }
  }
  return { mount, calls, reloads, retries, indexedDB }
}

function fixture(kind, revision = 1) {
  const before = makeProject(`${kind} stored base`)
  const candidate = { ...before, name: `${kind} local candidate` }
  const committed = { ...before, name: `${kind} server committed` }
  return {
    before,
    candidate,
    committed,
    intent: intentFor(kind),
    snapshot: { project: before, revision, updated: UPDATED },
  }
}

function accept(store, kind, candidate, intent) {
  return kind === 'equipment'
    ? store.current.acceptEquipment(candidate, intent)
    : store.current.acceptPlacementEquipment(candidate, intent)
}

for (const kind of KINDS) {
  test(`${kind} production store commits once, installs stored base and synchronously locks all competing actions`, async (t) => {
    const f = fixture(kind)
    let release
    const blocked = new Promise((resolve) => { release = resolve })
    const w = world(t, {
      save: async (record, count) => {
        if (count === 2) await blocked
        return { revision: record.revision + 1, updated: UPDATED }
      },
    })
    const store = await w.mount(f.snapshot)
    assert.equal(store.current.canUndo, false)
    assert.equal(await accept(store, kind, f.candidate, f.intent), true)
    assert.deepEqual(store.current.project, f.candidate)
    assert.equal(store.current.rev, 2)
    assert.equal(store.current.saving, false, 'accepted project is also the stored base')
    assert.equal(store.current.canUndo, true)
    assert.equal(w.calls.save.length, 1)

    store.current.undo()
    assert.deepEqual(store.current.project, f.before)
    assert.equal(store.current.canUndo, false, 'exactly one Undo entry was added')
    assert.equal(store.current.saving, true, 'Undo differs from the installed stored base')
    store.current.redo()
    assert.deepEqual(store.current.project, f.candidate)
    assert.equal(store.current.saving, false)
    assert.equal(store.current.dismissWizardAcceptance(ID), true)

    const second = { ...f.candidate, name: `${kind} second candidate` }
    const secondIntent = intentFor(kind, {
      acceptanceId: NEXT_ID,
      baseRevision: 2,
      candidateTimestamp: '2026-12-19T13:00:00.000Z',
    })
    const pending = accept(store, kind, second, secondIntent)
    const lockedProject = store.current.project
    assert.equal(store.current.wizardPhase, 'pending')
    assert.equal(store.current.readOnly, true)
    assert.equal(store.current.edit({ ...lockedProject, name: 'blocked edit' }), false)
    assert.equal(store.current.dismissWizardAcceptance(NEXT_ID), false)
    store.current.undo()
    store.current.redo()
    assert.deepEqual(store.current.project, lockedProject)
    assert.equal(store.current.canUndo, false)
    release()
    assert.equal(await pending, true)
    assert.equal(store.current.rev, 3)
    assert.equal(w.calls.save.length, 2)
    store.current.undo()
    store.current.undo()
    assert.deepEqual(store.current.project, f.before)
    assert.equal(store.current.canUndo, false, 'two successful accepts created exactly two Undo entries')
  })

  test(`${kind} production store known rejection preserves bytes and never mutates project or Undo`, async (t) => {
    const f = fixture(kind)
    const rejection = new ApiError(400, 'validation-failed', 'Known rejection')
    const w = world(t, { save: async () => { throw rejection } })
    const store = await w.mount(f.snapshot)
    const candidateBytes = JSON.stringify(f.candidate)
    const intentBytes = JSON.stringify(f.intent)
    await assert.rejects(accept(store, kind, f.candidate, f.intent), rejection)
    assert.equal(JSON.stringify(f.candidate), candidateBytes)
    assert.equal(JSON.stringify(f.intent), intentBytes)
    assert.equal(w.calls.save[0].candidateBytes, candidateBytes)
    assert.equal(w.calls.save[0].intentBytes, intentBytes)
    assert.deepEqual(store.current.project, f.before)
    assert.equal(store.current.rev, 1)
    assert.equal(store.current.canUndo, false)
    assert.equal(store.current.wizardPhase, 'idle')
    store.current.retryEditing()
    assert.equal(w.reloads.length, 0, 'retained rejected recovery is not discarded by reload')
  })

  test(`${kind} production store committed recovery adopts only the server snapshot with one Undo`, async (t) => {
    const f = fixture(kind)
    const serverSnapshot = { project: f.committed, revision: 2, updated: UPDATED }
    const w = world(t, {
      query: async () => ({ state: 'committed', revision: 2, updated: UPDATED }),
      load: async () => serverSnapshot,
    })
    const store = await w.mount(f.snapshot)
    assert.equal(await accept(store, kind, f.candidate, f.intent), true)
    assert.deepEqual(store.current.project, f.committed)
    assert.notDeepEqual(store.current.project, f.candidate)
    assert.equal(store.current.rev, 2)
    assert.equal(store.current.saving, false)
    assert.equal(store.current.canUndo, true)
    assert.equal(w.calls.save.length, 0)
    store.current.undo()
    assert.deepEqual(store.current.project, f.before)
    assert.equal(store.current.canUndo, false)
  })

  test(`${kind} production store revision three cannot readopt committed revision two`, async (t) => {
    const f = fixture(kind, 3)
    const w = world(t, {
      query: async () => ({ state: 'committed', revision: 2, updated: UPDATED }),
      load: async () => ({ project: f.committed, revision: 2, updated: UPDATED }),
    })
    const store = await w.mount(f.snapshot)
    await assert.rejects(accept(store, kind, f.candidate, f.intent), /revision|current/i)
    assert.deepEqual(store.current.project, f.before)
    assert.equal(store.current.rev, 3)
    assert.equal(store.current.canUndo, false)
    assert.equal(w.calls.load.length, 0)
    assert.equal(w.calls.save.length, 0)
    assert.equal(store.current.wizardPhase, 'outcome-unknown')
  })

  test(`${kind} production store rejects same-ID concurrent changes and pre-registration mutation`, async (t) => {
    for (const change of ['intent', 'candidate']) {
      const f = fixture(kind)
      let release
      const blocked = new Promise((resolve) => { release = resolve })
      const w = world(t, {
        save: async (record) => {
          await blocked
          return { revision: record.revision + 1, updated: UPDATED }
        },
      })
      const store = await w.mount(f.snapshot)
      const first = accept(store, kind, f.candidate, f.intent)
      const duplicate = assert.rejects(
        change === 'intent'
          ? accept(store, kind, f.candidate, intentFor(kind, { candidate: { value: 'changed' } }))
          : accept(store, kind, { ...f.candidate, name: 'changed candidate' }, f.intent),
        /identity|candidate|intent|changed/i,
      )
      release()
      assert.equal(await first, true)
      await duplicate
      assert.equal(w.calls.save.length, 1)
      assert.equal(store.current.rev, 2)
    }

    const f = fixture(kind)
    const w = world(t)
    const store = await w.mount(f.snapshot)
    const candidateBytes = JSON.stringify(f.candidate)
    const intentBytes = JSON.stringify(f.intent)
    const digest = await acceptanceIntentDigest(f.intent)
    const first = accept(store, kind, f.candidate, f.intent)
    f.candidate.name = 'mutated before registration'
    f.intent.candidate.value = 'mutated before registration'
    assert.equal(await first, true)
    assert.equal(w.calls.save[0].candidateBytes, candidateBytes)
    assert.equal(w.calls.save[0].intentBytes, intentBytes)
    assert.equal(await acceptanceIntentDigest(w.calls.save[0].intent), digest)
  })

  test(`${kind} production store malformed fresh, reconciliation and snapshot responses stay locked`, async (t) => {
    for (const scenario of ['fresh', 'reconciliation', 'snapshot']) {
      const f = fixture(kind)
      const w = world(t, {
        query: async (count) => {
          if (scenario === 'reconciliation' && count === 1) return { state: 'absent' }
          if (scenario === 'snapshot') return { state: 'committed', revision: 2, updated: UPDATED }
          return { state: 'unexpected' }
        },
        save: async () => { throw new TypeError('dropped response') },
        load: async () => ({
          project: f.committed,
          revision: 2,
          updated: UPDATED,
          interrupted: { revision: 'invalid', project: f.committed, updated: UPDATED },
        }),
      })
      const store = await w.mount(f.snapshot)
      if (scenario === 'reconciliation') {
        await assert.rejects(accept(store, kind, f.candidate, f.intent), TypeError)
      }
      await assert.rejects(accept(store, kind, f.candidate, f.intent), /ledger|acceptance|state|snapshot|interrupted|revision/i)
      assert.deepEqual(store.current.project, f.before)
      assert.equal(store.current.rev, 1)
      assert.equal(store.current.canUndo, false)
      assert.equal(store.current.wizardPhase, 'outcome-unknown')
      assert.equal(store.current.readOnly, true)
      assert.equal(w.calls.save.length, scenario === 'reconciliation' ? 1 : 0)
    }
  })

  test(`${kind} production store rehydrates retained recovery without reload loss or automatic save`, async (t) => {
    const f = fixture(kind)
    let committed = false
    const w = world(t, {
      query: async () => committed
        ? { state: 'committed', revision: 2, updated: UPDATED }
        : { state: 'absent' },
      save: async () => { throw new TypeError('response lost') },
      load: async () => ({ project: f.committed, revision: 2, updated: UPDATED }),
    })
    const first = await w.mount(f.snapshot)
    await assert.rejects(accept(first, kind, f.candidate, f.intent), TypeError)
    first.current.retryEditing()
    assert.equal(w.reloads.length, 0)
    const retained = w.indexedDB.records.get(recoveryKey(ACCOUNT, f.before.id))?.serialized
    assert.equal(typeof retained, 'string')
    assert.equal(retained.includes(ID), true)
    assert.equal(retained.includes(TIME), true)
    assert.equal(w.calls.save.length, 1)

    committed = true
    const restored = await w.mount(f.snapshot)
    assert.equal(restored.current.wizardPhase, 'outcome-unknown')
    assert.equal(restored.current.readOnly, true)
    assert.equal(w.calls.save.length, 1, 'rehydration performs no automatic save')
    assert.equal(w.calls.query.length, 1, 'rehydration performs no automatic query')
    await assert.rejects(
      accept(restored, kind, { ...f.candidate, name: 'changed after reconstruction' }, f.intent),
      /identity|candidate|intent|changed/i,
    )
    assert.equal(w.calls.save.length, 1)
    assert.equal(w.calls.query.length, 1)

    assert.equal(await accept(restored, kind, f.candidate, f.intent), true)
    assert.equal(w.calls.save.length, 1)
    assert.deepEqual(restored.current.project, f.committed)
    assert.equal(restored.current.rev, 2)
    assert.equal(restored.current.canUndo, true)
  })
}


for (const kind of KINDS) {
  test(`${kind} store rehydrated committed and installed claims reconcile actual absent and pending states`, async (t) => {
    for (const actual of ['absent', 'pending']) {
      const f = fixture(kind)
      const w = world(t, {
        query: async (count) => count === 1
          ? { state: 'absent' }
          : actual === 'pending'
            ? { state: 'pending', recovery: 'awaiting-executor' }
            : { state: 'absent' },
        save: async () => { throw new TypeError('dropped response') },
      })
      const first = await w.mount(f.snapshot)
      await assert.rejects(accept(first, kind, f.candidate, f.intent), TypeError)
      const key = recoveryKey(ACCOUNT, f.before.id)
      const record = w.indexedDB.records.get(key)
      const serialized = JSON.parse(record.serialized)
      serialized.phase = 'idle'
      serialized.retained.status = { state: 'committed', revision: 2, updated: UPDATED }
      serialized.installed = {
        acceptanceId: ID,
        kind,
        digest: serialized.retained.digest,
        revision: 2,
      }
      w.indexedDB.records.set(key, { ...record, serialized: JSON.stringify(serialized) })

      const restored = await w.mount(f.snapshot)
      assert.equal(restored.current.wizardRecoveryState, 'ready')
      assert.equal(restored.current.wizardPhase, 'outcome-unknown')
      assert.equal(restored.current.readOnly, true)
      assert.equal(await accept(restored, kind, f.candidate, f.intent), false)
      assert.equal(w.calls.query.length, 2)
      assert.equal(w.calls.load.length, 0)
      assert.equal(w.calls.save.length, 1)
      assert.equal(restored.current.canUndo, false)
      assert.deepEqual(restored.current.project, f.before)
      assert.equal(restored.current.wizardPhase, actual === 'pending' ? 'outcome-unknown' : 'idle')
    }
  })

  test(`${kind} store genuine restored committed state reconciles once without duplicate Undo`, async (t) => {
    const f = fixture(kind)
    const w = world(t, {
      query: async (count) => count === 1
        ? { state: 'absent' }
        : { state: 'committed', revision: 2, updated: UPDATED },
      load: async () => ({ project: f.candidate, revision: 2, updated: UPDATED }),
    })
    const first = await w.mount(f.snapshot)
    assert.equal(await accept(first, kind, f.candidate, f.intent), true)
    assert.equal(first.current.canUndo, true)

    const restored = await w.mount({ project: f.candidate, revision: 2, updated: UPDATED })
    assert.equal(restored.current.wizardPhase, 'outcome-unknown')
    assert.equal(restored.current.canUndo, false)
    assert.equal(await accept(restored, kind, f.candidate, f.intent), true)
    assert.equal(w.calls.query.length, 2)
    assert.equal(w.calls.load.length, 1)
    assert.equal(w.calls.save.length, 1)
    assert.equal(restored.current.canUndo, false, 'reconciliation adds no duplicate Undo entry')
    assert.equal(await accept(restored, kind, f.candidate, f.intent), true)
    assert.equal(w.calls.query.length, 2)
    assert.equal(w.calls.load.length, 1)
    assert.equal(restored.current.canUndo, false)
  })

  test(`${kind} store persistence failure is explicit, locked, and never reloads or returns idle`, async (t) => {
    const f = fixture(kind)
    const w = world(t, {
      save: async () => { throw new ApiError(400, 'validation-failed', 'Known rejection') },
    })
    w.indexedDB.database.writeError = new DOMException('Quota exceeded', 'QuotaExceededError')
    const first = await w.mount(f.snapshot)
    await assert.rejects(
      accept(first, kind, f.candidate, f.intent),
      /reload recovery unavailable|persistence|storage|quota/i,
    )
    assert.equal(first.current.wizardRecoveryState, 'unavailable')
    assert.equal(first.current.wizardPhase, 'outcome-unknown')
    assert.equal(first.current.readOnly, true)
    assert.match(first.current.error, /reload recovery unavailable/i)
    assert.equal(first.current.edit({ ...f.before, name: 'must remain blocked' }), false)
    first.current.retryEditing()
    assert.equal(w.reloads.length, 0)

    const remounted = await w.mount(f.snapshot)
    assert.equal(remounted.current.wizardRecoveryState, 'unavailable')
    assert.equal(remounted.current.wizardPhase, 'outcome-unknown')
    assert.equal(remounted.current.readOnly, true)
    assert.match(remounted.current.error, /reload recovery unavailable/i)
    assert.equal(first.current.rev, 1)
    assert.deepEqual(first.current.project, f.before)
    assert.equal(w.calls.query.length, 0, 'initial write failure performs no authoritative query')
    assert.equal(w.calls.save.length, 0, 'initial write failure performs no save or revision')
  })

  test(`${kind} store durably recovers a valid project larger than session quota`, async (t) => {
    const f = fixture(kind)
    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(6 * 1024 * 1024, 0x5a),
    ]).toString('base64')
    const candidate = {
      ...f.candidate,
      sources: [{
        id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        name: 'large-plan.png',
        type: 'png',
        base64: png,
      }],
    }
    const w = world(t)
    const store = await w.mount(f.snapshot)
    assert.equal(await accept(store, kind, candidate, f.intent), true)
    const record = w.indexedDB.records.get(recoveryKey(ACCOUNT, f.before.id))
    assert.ok(record)
    assert.ok(Buffer.byteLength(record.serialized) > 5 * 1024 * 1024)
    assert.ok(Buffer.byteLength(JSON.stringify(candidate)) < 24 * 1024 * 1024)
    assert.deepEqual(Object.keys(record).sort(), ['accountId', 'key', 'projectId', 'serialized'])
    assert.equal(w.indexedDB.records.size, 1, 'only the recovery payload is persisted')

    const restored = await w.mount({ project: candidate, revision: 2, updated: UPDATED })
    assert.equal(restored.current.wizardRecoveryState, 'ready')
    assert.equal(restored.current.wizardPhase, 'outcome-unknown')
    assert.equal(w.calls.query.length, 1, 'large-record rehydration performs no automatic query')
    assert.equal(w.calls.save.length, 1)
  })

  test(`${kind} store corruption and ownership mismatch fail closed without transport`, async (t) => {
    for (const scenario of ['corrupt', 'ownership']) {
      const f = fixture(kind)
      f.before.address = 'Synthetic private address'
      f.candidate.address = f.before.address
      const w = world(t, { save: async () => { throw new TypeError('dropped response') } })
      const first = await w.mount(f.snapshot)
      await assert.rejects(accept(first, kind, f.candidate, f.intent), TypeError)
      const key = recoveryKey(ACCOUNT, f.before.id)
      const record = w.indexedDB.records.get(key)
      w.indexedDB.records.set(key, scenario === 'corrupt'
        ? { ...record, serialized: '{not-json' }
        : { ...record, accountId: OTHER_ACCOUNT })
      const restored = await w.mount(f.snapshot)
      assert.equal(restored.current.wizardRecoveryState, 'unavailable')
      assert.equal(restored.current.wizardPhase, 'outcome-unknown')
      assert.equal(restored.current.readOnly, true)
      assert.equal(restored.current.error.includes(f.candidate.name), false)
      assert.equal(restored.current.error.includes(f.candidate.address), false)
      assert.equal(w.calls.query.length, 1, 'failed restoration performs no automatic query')
      assert.equal(w.calls.save.length, 1, 'failed restoration performs no automatic save')
      assert.ok(w.indexedDB.records.has(key), 'invalid recovery is preserved for diagnosis')
    }
  })

  test(`${kind} store scopes identical project recovery to its account`, async (t) => {
    const f = fixture(kind)
    const w = world(t, { save: async () => { throw new TypeError('dropped response') } })
    const first = await w.mount(f.snapshot)
    await assert.rejects(accept(first, kind, f.candidate, f.intent), TypeError)

    const other = await w.mount(f.snapshot, OTHER_ACCOUNT)
    assert.equal(other.current.wizardRecoveryState, 'ready')
    assert.equal(other.current.wizardPhase, 'idle')
    assert.equal(other.current.error, '')
    assert.equal(other.current.edit({ ...f.before, name: 'other account draft' }), true)
    assert.equal(w.calls.query.length, 1)
    assert.equal(w.calls.save.length, 1)

    const same = await w.mount(f.snapshot, ACCOUNT)
    assert.equal(same.current.wizardRecoveryState, 'ready')
    assert.equal(same.current.wizardPhase, 'outcome-unknown')
    assert.equal(same.current.edit({ ...f.before, name: 'blocked until reconciliation' }), false)
    assert.equal(w.calls.query.length, 1)
    assert.equal(w.calls.save.length, 1)
  })
}


test('confirmed sign-out clears only its account recovery after logout succeeds', async (t) => {
  const w = world(t)
  const recovery = await vite.ssrLoadModule('/src/wizardRecoveryStore.ts').catch(() => null)
  assert.ok(recovery, 'the real account-bound recovery store must be available')
  await recovery.saveWizardRecovery(ACCOUNT, ID, 'account-a-recovery')
  await recovery.saveWizardRecovery(OTHER_ACCOUNT, ID, 'account-b-recovery')
  let release
  const blocked = new Promise((resolve) => { release = resolve })
  let loggedOut = false
  const pending = recovery.clearWizardRecoveryAfterSignOut(ACCOUNT, async () => {
    await blocked
    loggedOut = true
  })
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(loggedOut, false)
  assert.ok(w.indexedDB.records.has(recoveryKey(ACCOUNT, ID)))
  release()
  await pending
  assert.equal(loggedOut, true)
  assert.equal(w.indexedDB.records.has(recoveryKey(ACCOUNT, ID)), false)
  assert.equal(w.indexedDB.records.has(recoveryKey(OTHER_ACCOUNT, ID)), true)

  await recovery.saveWizardRecovery(ACCOUNT, ID, 'retained-after-rejected-logout')
  await assert.rejects(
    recovery.clearWizardRecoveryAfterSignOut(ACCOUNT, async () => { throw new Error('logout failed') }),
    /logout failed/,
  )
  assert.ok(w.indexedDB.records.has(recoveryKey(ACCOUNT, ID)))
})


async function settleAsync() {
  for (let count = 0; count < 5; count += 1) {
    await new Promise((resolve) => setImmediate(resolve))
  }
}

for (const kind of KINDS) {
  test(`${kind} initial retained record completes before query and exactly one save`, async (t) => {
    const f = fixture(kind)
    const durableAtQuery = []
    const w = world(t, {
      query: async () => {
        durableAtQuery.push(w.indexedDB.records.has(recoveryKey(ACCOUNT, f.before.id)))
        return { state: 'absent' }
      },
    })
    const store = await w.mount(f.snapshot)
    w.indexedDB.database.blockPuts = true
    const pending = accept(store, kind, f.candidate, f.intent)
    await settleAsync()
    const early = {
      query: w.calls.query.length,
      save: w.calls.save.length,
      phase: store.current.wizardPhase,
      readOnly: store.current.readOnly,
    }
    w.indexedDB.database.releaseAllPuts()
    assert.equal(await pending, true)
    assert.deepEqual(early, { query: 0, save: 0, phase: 'pending', readOnly: true })
    assert.deepEqual(durableAtQuery, [true])
    assert.equal(w.calls.query.length, 1)
    assert.equal(w.calls.save.length, 1)
    assert.equal(store.current.rev, 2)
    assert.equal(store.current.canUndo, true)
  })
}

test('delayed and multiple queued puts cannot recreate recovery after confirmed sign-out', async (t) => {
  const w = world(t)
  const recovery = await vite.ssrLoadModule('/src/wizardRecoveryStore.ts')
  await recovery.saveWizardRecovery(OTHER_ACCOUNT, ID, 'other-account-recovery')
  w.indexedDB.database.blockPuts = true
  const first = recovery.saveWizardRecovery(ACCOUNT, ID, 'first-old-recovery')
  const second = recovery.saveWizardRecovery(ACCOUNT, ID, 'second-old-recovery')
  let cleaned = false
  const cleanup = recovery.clearWizardRecoveryAfterSignOut(ACCOUNT, async () => {})
    .then(() => { cleaned = true })
  await settleAsync()
  const clearedBeforePuts = cleaned
  w.indexedDB.database.releaseAllPuts()
  await Promise.all([first, second])
  await cleanup
  assert.equal(clearedBeforePuts, false, 'clear waits for all previously queued writes')
  assert.equal(w.indexedDB.records.has(recoveryKey(ACCOUNT, ID)), false)
  assert.equal(w.indexedDB.records.has(recoveryKey(OTHER_ACCOUNT, ID)), true)

  await recovery.saveWizardRecovery(ACCOUNT, ID, 'new-same-account-session')
  assert.equal(await recovery.loadWizardRecovery(ACCOUNT, ID), 'new-same-account-session')
})

test('old controller completion after unmount cannot recreate cleared recovery or block a new session', async (t) => {
  const f = fixture('equipment')
  const w = world(t)
  const recovery = await vite.ssrLoadModule('/src/wizardRecoveryStore.ts')
  const old = await w.mount(f.snapshot, ACCOUNT)
  w.indexedDB.database.blockPuts = true
  const oldAcceptance = accept(old, 'equipment', f.candidate, f.intent)
  oldAcceptance.catch(() => {})
  await settleAsync()
  old.unmount()
  const cleanup = recovery.clearWizardRecovery(ACCOUNT)
  w.indexedDB.database.releaseAllPuts()
  await oldAcceptance.catch(() => {})
  await cleanup
  assert.equal(w.indexedDB.records.has(recoveryKey(ACCOUNT, f.before.id)), false)

  const current = await w.mount(f.snapshot, ACCOUNT)
  assert.equal(current.current.wizardRecoveryState, 'ready')
  assert.equal(current.current.wizardPhase, 'idle')
  assert.equal(current.current.error, '')
  assert.equal(await accept(current, 'equipment', f.candidate, f.intent), true)
  assert.equal(current.current.rev, 2)
  assert.ok(w.indexedDB.records.has(recoveryKey(ACCOUNT, f.before.id)))
})
