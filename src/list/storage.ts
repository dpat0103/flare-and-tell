import { announce, transact, type Store } from '../browserStorage'
import { emptySaved, validList, type SavedList } from './list'

// A database of its own: the removed journal used "flare-and-tell" (ADR 0005).
const LIST: Store = { database: 'flare-and-tell-list', store: 'list', schema: 1 }
const KEY = 'mine'

function parse(stored: unknown) {
  return stored === undefined ? emptySaved : validList(stored)
}

// Whatever is saved, readable or not, so that it can still be downloaded.
export const loadStored = () => transact(LIST, 'readonly', store => {
  const request = store.get(KEY)
  return () => request.result as unknown
})

export async function loadList(): Promise<SavedList> {
  const list = parse(await loadStored())
  if (!list) throw new Error('The saved list could not be read')
  return list
}

export const CHANGES = 'flare-and-tell-list'

// Writes over whatever is there. For a confirmed restore or a fresh start only.
export async function replaceList(list: SavedList) {
  await transact(LIST, 'readwrite', store => {
    store.put(list, KEY)
    return () => undefined
  })
  announce(CHANGES)
}

// Applies a change to what is stored now, not to what this tab last read, so that a tab
// left open cannot write over additions made in another.
export async function updateList(change: (list: SavedList) => SavedList) {
  const next = await transact(LIST, 'readwrite', store => {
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
  announce(CHANGES)
  return next
}
