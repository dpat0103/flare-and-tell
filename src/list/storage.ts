import { emptyList, type PersonalList } from '../checker/match'
import { validList } from './list'

// A database of its own: the removed journal used "flare-and-tell" (ADR 0005).
const DATABASE = 'flare-and-tell-list'
const STORE = 'list'
const KEY = 'mine'

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE) }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>) {
  const database = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode)
      const request = act(transaction.objectStore(STORE))
      // Resolve once the write is committed, not merely accepted.
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    database.close()
  }
}

export async function loadList(): Promise<PersonalList> {
  const stored: unknown = await run('readonly', store => store.get(KEY))
  if (stored === undefined) return emptyList
  const list = validList(stored)
  if (!list) throw new Error('The saved list could not be read')
  return list
}

export async function saveList(list: PersonalList) {
  await run('readwrite', store => store.put(list, KEY))
  // Ask the browser not to clear the list to free space. It may decline.
  void navigator.storage?.persist?.().catch(() => {})
}
