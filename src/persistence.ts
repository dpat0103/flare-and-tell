// Browsers may evict site storage under pressure, and Safari deletes it for sites
// left unvisited for seven days unless they are persistent or installed. A journal
// used between visits weeks apart needs the browser's explicit agreement to keep it.

export type StorageState = 'persistent' | 'best-effort' | 'unknown'
type PersistenceApi = Pick<StorageManager, 'persist' | 'persisted'>

function api(): PersistenceApi | undefined {
  return typeof navigator === 'undefined' ? undefined : navigator.storage
}

export async function storageState(storage = api()): Promise<StorageState> {
  if (typeof storage?.persisted !== 'function') return 'unknown'
  try {
    return await storage.persisted() ? 'persistent' : 'best-effort'
  } catch {
    return 'unknown'
  }
}

export async function requestPersistence(storage = api()): Promise<StorageState> {
  if (typeof storage?.persist !== 'function') return storageState(storage)
  try {
    if (await storage.persisted()) return 'persistent'
    return await storage.persist() ? 'persistent' : 'best-effort'
  } catch {
    return storageState(storage)
  }
}
