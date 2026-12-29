import { nameKey } from '../checker/catalog'
import { validList, type SavedList } from '../list/list'
import { validProduct, type Product } from '../products/product'

const FORMAT = 'flare-and-tell-backup'
// Version 2 added the history of each product. A build that reads only version 1 refuses the
// file, where it would otherwise drop the history without a word.
const VERSION = 2
// Files from before products could be saved. Version 1 had no details. Both are still read.
const LIST_FORMAT = 'flare-and-tell-list'

export interface Backup {
  // Undefined when the list could not be read when the backup was made.
  list?: SavedList
  // Undefined when they could not be read, or the file is from before products could be saved.
  products?: Product[]
}

export function backupText({ list, products }: Backup) {
  return JSON.stringify({ format: FORMAT, version: VERSION, list, products })
}

const damaged = { problem: 'That backup is damaged, or was made by a newer version of the app. Nothing was changed.' }

// Checks the whole file before anything is changed. A product that cannot be read rejects it:
// leaving it out quietly would lose it. A history that cannot be read comes along as it is, so
// that a backup of this device can always be restored.
export function readBackup(text: string): Backup | { problem: string } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { problem: 'That file is not a Flare & Tell backup.' }
  }
  const fields = typeof data === 'object' && data !== null ? data as Record<string, unknown> : {}
  if (fields.format === LIST_FORMAT) {
    const list = fields.version === 1 || fields.version === 2 ? validList(fields) : undefined
    return list ? { list } : damaged
  }
  if (fields.format !== FORMAT) {
    // The removed journal's backups have records under these names.
    return { problem: 'events' in fields || 'questions' in fields
      ? 'That is a backup of the earlier journal, which this app no longer has.'
      : 'That file is not a Flare & Tell backup.' }
  }
  if (fields.version !== 1 && fields.version !== VERSION || !('list' in fields || 'products' in fields)) return damaged
  const backup: Backup = {}
  if ('list' in fields) {
    backup.list = validList(fields.list)
    if (!backup.list) return damaged
  }
  if ('products' in fields) {
    const given = Array.isArray(fields.products) ? fields.products : [undefined]
    backup.products = given.map(validProduct).filter(product => product !== undefined)
    if (backup.products.length !== given.length || new Set(backup.products.map(({ id }) => id)).size !== given.length) return damaged
  }
  return backup
}

// Adds what the file has to what is here. When the two disagree, being checked for an
// ingredient wins over tolerating it, and the details kept are the ones already here.
export function mergeLists(here: SavedList, file: SavedList): SavedList {
  const known = new Set(here.terms.map(nameKey))
  const added = [...new Set([...here.added, ...file.added])]
  return validList({
    added,
    terms: [...here.terms, ...file.terms.filter(term => !known.has(nameKey(term)))],
    muted: [...new Set([...here.muted, ...file.muted])].filter(id => !added.includes(id)),
    details: { ...file.details, ...here.details },
  })!
}
