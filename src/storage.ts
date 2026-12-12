import type { ChangeJournal, Journal, JournalEvent, Product, Question } from './records'

const databaseName = 'flare-and-tell'
const schemaVersion = 1
const stores = ['products', 'events', 'questions'] as const

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, schemaVersion)
    request.onupgradeneeded = () => {
      for (const store of stores) request.result.createObjectStore(store, { keyPath: 'id' })
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close()
      resolve(request.result)
    }
  })
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('Storage transaction aborted'))
  })
}

async function readJournal(transaction: IDBTransaction): Promise<Journal> {
  const [products, events, questions] = await Promise.all([
    requestResult<Product[]>(transaction.objectStore('products').getAll()),
    requestResult<JournalEvent[]>(transaction.objectStore('events').getAll()),
    requestResult<Question[]>(transaction.objectStore('questions').getAll()),
  ])
  return { products, events, questions }
}

function writeChanges(store: IDBObjectStore, previous: { id: string }[], next: { id: string }[]) {
  if (previous === next) return
  const nextIds = new Set(next.map(({ id }) => id))
  const byId = new Map(previous.map((record) => [record.id, record]))
  for (const { id } of previous) {
    if (!nextIds.has(id)) store.delete(id)
  }
  for (const record of next) {
    if (byId.get(record.id) !== record) store.put(record)
  }
}

export async function loadJournal(): Promise<Journal> {
  const database = await openDatabase()
  try {
    const transaction = database.transaction(stores, 'readonly')
    const [journal] = await Promise.all([readJournal(transaction), transactionDone(transaction)])
    return journal
  } finally {
    database.close()
  }
}

export async function updateJournal(change: ChangeJournal): Promise<Journal> {
  const database = await openDatabase()
  try {
    const transaction = database.transaction(stores, 'readwrite')
    const done = transactionDone(transaction)
    const changed = readJournal(transaction).then((previous) => {
      try {
        const next = change(previous)
        for (const store of stores) writeChanges(transaction.objectStore(store), previous[store], next[store])
        return next
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'TransactionInactiveError')) transaction.abort()
        throw error
      }
    })
    const [journal] = await Promise.all([changed, done])
    return journal
  } finally {
    database.close()
  }
}
