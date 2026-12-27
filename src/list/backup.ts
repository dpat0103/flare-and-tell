import { validList, type SavedList } from './list'

const FORMAT = 'flare-and-tell-list'
// Version 1 had no details. It is still read.
const VERSION = 2

export function backupText(list: SavedList) {
  return JSON.stringify({ format: FORMAT, version: VERSION, ...list }, null, 2)
}

export function readBackup(text: string): { list: SavedList } | { problem: string } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { problem: 'That file is not a list backup.' }
  }
  const fields = typeof data === 'object' && data !== null ? data as Record<string, unknown> : {}
  if (fields.format !== FORMAT) {
    // The removed journal's backups have records under these names.
    return { problem: 'events' in fields || 'questions' in fields
      ? 'That is a backup of the earlier journal, not of an allergen list.'
      : 'That file is not a list backup.' }
  }
  if (fields.version !== 1 && fields.version !== VERSION) return { problem: 'That backup was made by a different version of the app.' }
  const list = validList(fields)
  return list ? { list } : { problem: 'That backup is damaged or names ingredients this version does not know. Your current list is unchanged.' }
}
