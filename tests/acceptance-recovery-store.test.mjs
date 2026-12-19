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
const storageKey = (id) => `studio-wizard-acceptance-${id}`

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

function memoryStorage() {
  const values = new Map()
  return {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    clear: () => values.clear(),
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
  const storage = memoryStorage()
  const calls = { query: [], load: [], save: [] }
  const reloads = []
  const retries = []
  installGlobal(t, 'sessionStorage', storage)
  installGlobal(t, 'location', { reload: () => reloads.push('reload') })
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

  function mount(snapshot) {
    const states = []
    const refs = []
    let stateCursor = 0
    let refCursor = 0
    let current
    let harness
    const render = () => {
      stateCursor = 0
      refCursor = 0
      globalThis.__task10StoreHarness = harness
      current = useProject(snapshot, () => {})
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
          states[index].value = typeof next === 'function' ? next(states[index].value) : next
          render()
        }
        return [states[index].value, set]
      },
      useRef(initial) {
        const index = refCursor++
        if (!refs[index]) refs[index] = { current: initial }
        return refs[index]
      },
      useEffect() {},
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
    harness = { react, lease, save }
    render()
    return {
      get current() { return current },
      lease,
    }
  }
  return { mount, calls, reloads, retries, storage }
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
    const store = w.mount(f.snapshot)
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
    const store = w.mount(f.snapshot)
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
    const store = w.mount(f.snapshot)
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
    const store = w.mount(f.snapshot)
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
      const store = w.mount(f.snapshot)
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
    const store = w.mount(f.snapshot)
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
      const store = w.mount(f.snapshot)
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
    const first = w.mount(f.snapshot)
    await assert.rejects(accept(first, kind, f.candidate, f.intent), TypeError)
    first.current.retryEditing()
    assert.equal(w.reloads.length, 0)
    const retained = w.storage.getItem(storageKey(f.before.id))
    assert.equal(typeof retained, 'string')
    assert.equal(retained.includes(ID), true)
    assert.equal(retained.includes(TIME), true)
    assert.equal(w.calls.save.length, 1)

    committed = true
    const restored = w.mount(f.snapshot)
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
