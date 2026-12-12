import { expect, it } from 'vitest'
import { monthKey, monthLabel, monthlyActivity } from './activity'
import { demoJournal } from './demo'

it('counts observed calendar months, including approximate dates, apart from undated events', () => {
  const events = [...demoJournal.events, {
    ...demoJournal.events[2]!, id: 'another', observedDate: { precision: 'month' as const, value: '2026-11' },
  }]
  const { counts, keys, undated, maximum } = monthlyActivity(events)
  expect(keys).toEqual(['2026-11', '2026-10'])
  expect(counts.get('2026-11')).toEqual({ skin: 2, product: 0, environment: 1 })
  expect(counts.get('2026-10')).toEqual({ skin: 0, product: 1, environment: 0 })
  expect(maximum).toBe(2)
  expect(undated).toBe(1)
  expect(monthKey({ precision: 'day', value: '2024-02-29' })).toBe('2024-02')
  expect(monthLabel('2024-02')).toBe('February 2024')
})

it('leaves empty and completely undated journals without month buckets', () => {
  expect(monthlyActivity([]).keys).toEqual([])
  expect(monthlyActivity([demoJournal.events[3]!])).toMatchObject({ keys: [], maximum: 0, undated: 1 })
})
