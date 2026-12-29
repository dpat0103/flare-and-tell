import { Refused } from './browserStorage'

// As the person's device writes dates, such as "Dec 27, 2026".
export function dateText(date: string) {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(undefined, { dateStyle: 'medium' })
}

export function today() {
  const now = new Date()
  // The date where the person is, not in UTC.
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-')
}

// A day that exists, written as YYYY-MM-DD. `Date.parse` alone turns 30 February into March.
// A year before 1900 is a slip in typing, such as 0026, which would be shown as 1926.
export function isRealDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900') return false
  const time = Date.parse(value + 'T00:00:00Z')
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value)
}

// Refuses a date that the person cannot have meant.
export function checkDate(date: string) {
  if (!isRealDate(date)) throw new Refused('That date does not exist or is too long ago. Nothing was saved.')
  if (date > today()) throw new Refused(`${dateText(date)} is in the future. Nothing was saved.`)
}
