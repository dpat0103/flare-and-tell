import { emptySaved, validList, type SavedList } from './list'

// A database of its own: the removed journal used "flare-and-tell" (ADR 0005).
const DATABASE = 'flare-and-tell-list'
const STORE = 'list'
const KEY = 'mine'
// Raise this only for a change an older build cannot read: it would then refuse to open the
// list at all. New optional fields are checked in `validList` instead.
const SCHEMA = 1

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, SCHEMA)
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE) }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// `act` queues its requests and returns how to read the result once they are committed.
async function transact<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => () => T) {
  const database = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode)
      const result = act(transaction.objectStore(STORE))
      // Resolve once the write is committed, not merely accepted.
      transaction.oncomplete = () => resolve(result())
      transaction.onabort = () => reject(transaction.error ?? new Error('The saved list could not be changed'))
    })
  } finally {
    database.close()
  }
}

function parse(stored: unknown) {
  return stored === undefined ? emptySaved : validList(stored)
}

// Whatever is saved, readable or not, so that it can still be downloaded.
export const loadStored = () => transact('readonly', store => {
  const request = store.get(KEY)
  return () => request.result as unknown
})

export async function loadList(): Promise<SavedList> {
  const list = parse(await loadStored())
  if (!list) throw new Error('The saved list could not be read')
  return list
}

// Tells other open tabs to read the list again.
export const CHANGES = 'flare-and-tell-list'

function saved() {
  const channel = new BroadcastChannel(CHANGES)
  channel.postMessage('saved')
  channel.close()
  // Ask the browser not to clear the list to free space. It may decline.
  void navigator.storage?.persist?.().catch(() => {})
}

// Writes over whatever is there. For a confirmed restore or a fresh start only.
export async function replaceList(list: SavedList) {
  await transact('readwrite', store => {
    store.put(list, KEY)
    return () => undefined
  })
  saved()
}

// Applies a change to what is stored now, not to what this tab last read, so that a tab
// left open cannot write over additions made in another.
export async function updateList(change: (list: SavedList) => SavedList) {
  const next = await transact('readwrite', store => {
    let changed = emptySaved
    const request = store.get(KEY)
    request.onsuccess = () => {
      const current = parse(request.result)
      if (!current) return store.transaction.abort()
      changed = change(current)
      // A list that could not be read back would lock the person out of all of it.
      if (!validList(changed)) return store.transaction.abort()
      store.put(changed, KEY)
    }
    return () => changed
  })
  saved()
  return next
}
