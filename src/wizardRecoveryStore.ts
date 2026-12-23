const DATABASE = 'fire-alarm-design-studio-recovery'
const STORE = 'wizard-acceptance'
const VERSION = 1
const MAX_SERIALIZED_BYTES = 64 * 1024 * 1024

type WizardRecoveryRecord = {
  key: string
  accountId: string
  projectId: string
  serialized: string
}

export type WizardRecoveryWriter = {
  readonly accountId: string
  readonly projectId: string
  active: boolean
  pending: Set<Promise<void>>
}

type AccountRecoveryState = {
  writers: Set<WizardRecoveryWriter>
  pending: Set<Promise<void>>
  clearing?: Promise<void>
}

const unavailable = new Map<string, string>()
const accounts = new Map<string, AccountRecoveryState>()

function accountState(accountId: string): AccountRecoveryState {
  let state = accounts.get(accountId)
  if (!state) {
    state = { writers: new Set(), pending: new Set() }
    accounts.set(accountId, state)
  }
  return state
}

function recoveryKey(accountId: string, projectId: string): string {
  return `${accountId}:${projectId}`
}

function recoveryError(cause: unknown): Error {
  const detail = cause instanceof Error && cause.message ? ` ${cause.message}` : ''
  return new Error(
    `Reload recovery unavailable.${detail} Do not reload this project; export a backup and preserve the open window.`,
  )
}

class InactiveRecoveryWriter extends Error {
  constructor() {
    super('Wizard recovery writer is no longer active.')
    this.name = 'InactiveRecoveryWriter'
  }
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available.'))
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(STORE)) {
        database.createObjectStore(STORE, { keyPath: 'key' })
      }
    }
    request.onerror = () => reject(request.error ?? new Error('Could not open recovery storage.'))
    request.onsuccess = () => resolve(request.result)
  })
}

function transactionCompletion(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Recovery transaction failed.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Recovery transaction was aborted.'))
  })
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onerror = () => reject(request.error ?? new Error('Recovery request failed.'))
    request.onsuccess = () => resolve(request.result)
  })
}

async function requestInTransaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase()
  try {
    const transaction = database.transaction(STORE, mode)
    const completed = transactionCompletion(transaction)
    const requested = requestResult(operation(transaction.objectStore(STORE)))
    const [result] = await Promise.all([requested, completed])
    return result
  } finally {
    database.close()
  }
}

function parseRecord(value: unknown, accountId: string, projectId: string): WizardRecoveryRecord {
  if (!value || typeof value !== 'object') throw new Error('Retained recovery record is invalid.')
  const record = value as Partial<WizardRecoveryRecord>
  if (record.key !== recoveryKey(accountId, projectId) ||
      record.accountId !== accountId || record.projectId !== projectId ||
      typeof record.serialized !== 'string') {
    throw new Error('Retained recovery ownership does not match this account and project.')
  }
  if (new Blob([record.serialized]).size > MAX_SERIALIZED_BYTES) {
    throw new Error('Retained wizard recovery exceeds the 64 MiB recovery limit.')
  }
  return record as WizardRecoveryRecord
}

export function createWizardRecoveryWriter(
  accountId: string,
  projectId: string,
): WizardRecoveryWriter {
  const writer: WizardRecoveryWriter = {
    accountId,
    projectId,
    active: true,
    pending: new Set(),
  }
  accountState(accountId).writers.add(writer)
  return writer
}

export function disposeWizardRecoveryWriter(writer: WizardRecoveryWriter): Promise<void> {
  writer.active = false
  accounts.get(writer.accountId)?.writers.delete(writer)
  return Promise.allSettled([...writer.pending]).then(() => undefined)
}

export async function loadWizardRecovery(
  accountId: string,
  projectId: string,
): Promise<string | undefined> {
  const state = accounts.get(accountId)
  while (state?.clearing) await state.clearing
  const key = recoveryKey(accountId, projectId)
  const priorFailure = unavailable.get(key)
  if (priorFailure) throw new Error(priorFailure)
  const value = await requestInTransaction<unknown>('readonly', (store) => store.get(key))
  if (value === undefined) return undefined
  return parseRecord(value, accountId, projectId).serialized
}

async function performSave(
  state: AccountRecoveryState,
  accountId: string,
  projectId: string,
  serialized: string | undefined,
  writer?: WizardRecoveryWriter,
): Promise<void> {
  const key = recoveryKey(accountId, projectId)
  if (writer && !writer.active) throw new InactiveRecoveryWriter()
  try {
    // A writer created for a new session may wait for the old account cleanup,
    // but the final clear never waits for these newer operations.
    while (state.clearing) await state.clearing
    if (writer && !writer.active) throw new InactiveRecoveryWriter()
    const priorFailure = unavailable.get(key)
    if (priorFailure) throw new Error(priorFailure)
    if (serialized === undefined) {
      await requestInTransaction('readwrite', (store) => store.delete(key))
      return
    }
    if (new Blob([serialized]).size > MAX_SERIALIZED_BYTES) {
      throw new Error('Retained wizard recovery exceeds the 64 MiB recovery limit.')
    }
    const record: WizardRecoveryRecord = { key, accountId, projectId, serialized }
    await requestInTransaction('readwrite', (store) => store.put(record))
  } catch (cause) {
    if (cause instanceof InactiveRecoveryWriter) throw cause
    const failure = recoveryError(cause)
    unavailable.set(key, failure.message)
    throw failure
  }
}

export async function saveWizardRecovery(
  accountId: string,
  projectId: string,
  serialized: string | undefined,
  writer?: WizardRecoveryWriter,
): Promise<void> {
  if (writer && (writer.accountId !== accountId || writer.projectId !== projectId)) {
    throw new InactiveRecoveryWriter()
  }
  const state = accountState(accountId)
  const operation = performSave(state, accountId, projectId, serialized, writer)
  state.pending.add(operation)
  writer?.pending.add(operation)
  try {
    await operation
  } finally {
    state.pending.delete(operation)
    writer?.pending.delete(operation)
  }
}

export function clearWizardRecovery(accountId: string): Promise<void> {
  const prefix = `${accountId}:`
  const state = accountState(accountId)
  // Invalidate before any await so even an unawaited React cleanup or sign-out
  // clear prevents queued old-controller writes from starting.
  for (const writer of state.writers) writer.active = false
  state.writers.clear()
  if (state.clearing) return state.clearing

  const pending = [...state.pending]
  const clearing = (async () => {
    try {
      await Promise.allSettled(pending)
      const database = await openDatabase()
      try {
        const transaction = database.transaction(STORE, 'readwrite')
        const completed = transactionCompletion(transaction)
        const store = transaction.objectStore(STORE)
        const request = store.getAll()
        request.onerror = () => {}
        request.onsuccess = () => {
          for (const value of request.result as unknown[]) {
            if (!value || typeof value !== 'object') continue
            const record = value as Partial<WizardRecoveryRecord>
            if (typeof record.key === 'string' &&
                (record.key.startsWith(prefix) || record.accountId === accountId)) {
              store.delete(record.key)
            }
          }
        }
        await completed
      } finally {
        database.close()
      }
    } finally {
      // Old failures belong to the invalidated session. Clear them only after
      // its writes settle so a legitimate same-account session can proceed.
      for (const key of unavailable.keys()) {
        if (key.startsWith(prefix)) unavailable.delete(key)
      }
    }
  })()
  state.clearing = clearing
  const finished = () => {
    if (state.clearing === clearing) state.clearing = undefined
  }
  clearing.then(finished, finished)
  return clearing
}

export async function clearWizardRecoveryAfterSignOut(
  accountId: string,
  signOut: () => Promise<unknown>,
): Promise<void> {
  await signOut()
  await clearWizardRecovery(accountId)
}
