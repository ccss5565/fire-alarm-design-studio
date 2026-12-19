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

const unavailable = new Map<string, string>()

function recoveryKey(accountId: string, projectId: string): string {
  return `${accountId}:${projectId}`
}

function recoveryError(cause: unknown): Error {
  const detail = cause instanceof Error && cause.message ? ` ${cause.message}` : ''
  return new Error(
    `Reload recovery unavailable.${detail} Do not reload this project; export a backup and preserve the open window.`,
  )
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
  return record as WizardRecoveryRecord
}

export async function loadWizardRecovery(
  accountId: string,
  projectId: string,
): Promise<string | undefined> {
  const key = recoveryKey(accountId, projectId)
  const priorFailure = unavailable.get(key)
  if (priorFailure) throw new Error(priorFailure)
  const value = await requestInTransaction<unknown>('readonly', (store) => store.get(key))
  if (value === undefined) return undefined
  return parseRecord(value, accountId, projectId).serialized
}

export async function saveWizardRecovery(
  accountId: string,
  projectId: string,
  serialized: string | undefined,
): Promise<void> {
  const key = recoveryKey(accountId, projectId)
  const priorFailure = unavailable.get(key)
  if (priorFailure) throw new Error(priorFailure)
  try {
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
    const failure = recoveryError(cause)
    unavailable.set(key, failure.message)
    throw failure
  }
}

export async function clearWizardRecovery(accountId: string): Promise<void> {
  const prefix = `${accountId}:`
  try {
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
          if (record.accountId === accountId && typeof record.key === 'string') {
            store.delete(record.key)
          }
        }
      }
      await completed
    } finally {
      database.close()
    }
  } finally {
    for (const key of unavailable.keys()) {
      if (key.startsWith(prefix)) unavailable.delete(key)
    }
  }
}

export async function clearWizardRecoveryAfterSignOut(
  accountId: string,
  signOut: () => Promise<unknown>,
): Promise<void> {
  await signOut()
  await clearWizardRecovery(accountId)
}
