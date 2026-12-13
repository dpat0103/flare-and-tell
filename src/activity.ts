import { months } from './records'
import type { Category, JournalEvent, ObservedDate } from './records'

export type ActivityFilter = { month: string; category?: Category }

export function monthKey(date: ObservedDate) {
  return date.precision === 'unknown' ? '' : date.value.slice(0, 7)
}

export function monthLabel(key: string) {
  return key ? months[Number(key.slice(5)) - 1] + ' ' + key.slice(0, 4) : 'Undated entries'
}

export function monthlyActivity(events: JournalEvent[]) {
  const counts = new Map<string, Record<Category, number>>()
  let undated = 0
  let maximum = 0
  for (const event of events) {
    const key = monthKey(event.observedDate)
    if (!key) {
      undated++
      continue
    }
    const row = counts.get(key) ?? { skin: 0, product: 0, environment: 0 }
    row[event.category]++
    maximum = Math.max(maximum, row[event.category])
    counts.set(key, row)
  }
  return { counts, keys: [...counts.keys()].sort().reverse(), undated, maximum }
}
