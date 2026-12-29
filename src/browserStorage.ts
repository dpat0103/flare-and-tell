// One IndexedDB database holding one object store. Each kind of data has its own, so that a
// change to one can never stop an older build from opening another.
export interface Store {
  database: string
  store: string
  // Raise this only for a change an older build cannot read: it would then refuse to open
  // the data at all. New optional fields belong in the data's own validation instead.
  schema: number
  options?: IDBObjectStoreParameters
}

function open({ database, store, schema, options }: Store) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(database, schema)
    request.onupgradeneeded = () => { request.result.createObjectStore(store, options) }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// `act` queues its requests and returns how to read the result once they are committed.
export async function transact<T>(where: Store, mode: IDBTransactionMode, act: (store: IDBObjectStore) => () => T) {
  const database = await open(where)
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(where.store, mode)
      const result = act(transaction.objectStore(where.store))
      // Resolve once the write is committed, not merely accepted.
      transaction.oncomplete = () => resolve(result())
      transaction.onabort = () => reject(transaction.error ?? new Error('The saved data could not be changed'))
    })
  } finally {
    database.close()
  }
}

// Tells every open tab, this one included, to read the data again.
export function announce(channelName: string) {
  const channel = new BroadcastChannel(channelName)
  channel.postMessage('saved')
  channel.close()
  // Ask the browser not to clear the data to free space. It may decline.
  void navigator.storage?.persist?.().catch(() => {})
}

// A change that was turned down for a reason the person can act on. The message is shown.
export class Refused extends Error {}

export const isFull = (error: unknown) => error instanceof DOMException && error.name === 'QuotaExceededError'
