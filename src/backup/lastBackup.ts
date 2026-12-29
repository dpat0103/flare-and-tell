import { dateText, today } from '../dates'
import { isDate } from '../products/product'

const KEY = 'flare-and-tell-last-backup'

// Only that a download was started: a page is not told whether the file was kept.
export function recordBackup() {
  try {
    localStorage.setItem(KEY, today())
  } catch {
    // The file matters more than the note about it, which then says that none is recorded.
  }
}

// The date as YYYY-MM-DD, or undefined when there is none that can be read.
export function lastBackup() {
  try {
    const date = localStorage.getItem(KEY)
    return isDate(date) ? date : undefined
  } catch {
    return undefined
  }
}

export const lastBackupText = (date?: string) => (date ? `Last backup download from this browser: ${dateText(date)}.` : 'No backup download is recorded here.')
