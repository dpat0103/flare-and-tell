import type { PersonalList } from '../checker/match'
import { validList } from './list'

const FORMAT = 'flare-and-tell-list'
const VERSION = 1

export function backupText(list: PersonalList) {
  return JSON.stringify({ format: FORMAT, version: VERSION, ...list }, null, 2)
}

export function readBackup(text: string): { list: PersonalList } | { problem: string } {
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
  if (fields.version !== VERSION) return { problem: 'That backup was made by a different version of the app.' }
  const list = validList(fields)
  return list ? { list } : { problem: 'That backup is damaged or names ingredients this version does not know. Your current list is unchanged.' }
}
