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

// Puts restored records in, instead of the saved ones or beside them. When adding, a record
// that is already here stays as it is. One that cannot be read is never removed. `undo`
// touches only what this changed, so a record saved in another tab meanwhile stays.
export async function restoreRecords<T extends { id: string }>(where: Store, channelName: string, valid: (value: unknown) => T | undefined, records: T[], replace: boolean) {
  // Records that were removed or written over, and the ids of new ones.
  const old: unknown[] = []
  const fresh: string[] = []
  let kept = 0
  await transact(where, 'readwrite', store => {
    const request = store.getAll()
    request.onsuccess = () => {
      const before = request.result as { id: string }[]
      const here = new Map(before.map(record => [record.id, record]))
      const readable = new Set(before.filter(valid).map(({ id }) => id))
      if (replace) {
        for (const id of readable) {
          old.push(here.get(id))
          store.delete(id)
        }
      }
      for (const record of records) {
        if (!replace && readable.has(record.id)) {
          kept++
          continue
        }
        if (!here.has(record.id)) fresh.push(record.id)
        else if (!readable.has(record.id)) old.push(here.get(record.id))
        store.put(record)
      }
    }
    return () => undefined
  })
  announce(channelName)
  return {
    kept,
    undo: async () => {
      await transact(where, 'readwrite', store => {
        fresh.forEach(id => store.delete(id))
        old.forEach(record => store.put(record))
        return () => undefined
      })
      announce(channelName)
    },
  }
}

// A change that was turned down for a reason the person can act on. The message is shown.
export class Refused extends Error {}

export const isFull = (error: unknown) => error instanceof DOMException && error.name === 'QuotaExceededError'
