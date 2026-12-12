import { describe, expect, it } from 'vitest'
import { anyDate, dateLabel, observedDate, productOptions, withinWindow } from './records'
import type { Journal, ObservedDate, ProductEvent } from './records'
import { buildVisitReport, eligibleEntries } from './visitReport'

describe('observed dates', () => {
  it('validates calendar dates and keeps the exact precision', () => {
    expect(observedDate('day', '2024-02-29')).toEqual({ precision: 'day', value: '2024-02-29' })
    expect(observedDate('day', '2026-02-29')).toBeUndefined()
    expect(observedDate('day', '2026-04-31')).toBeUndefined()
    expect(observedDate('day', '0000-04-05')).toBeUndefined()
    expect(observedDate('month', '2026-02')).toEqual({ precision: 'month', value: '2026-02' })
    expect(observedDate('month', '2026-00')).toBeUndefined()
    expect(observedDate('month', '2026-02-01')).toBeUndefined()
    expect(observedDate('unknown', '')).toEqual({ precision: 'unknown' })
  })

  it('displays a month without presenting a day and labels unknown dates', () => {
    expect(dateLabel({ precision: 'day', value: '2026-02-05' })).toBe('February 5, 2026')
    expect(dateLabel({ precision: 'month', value: '2026-02' })).toBe('February 2026 (approximate)')
    expect(dateLabel({ precision: 'unknown' })).toBe('Date unknown')
  })
})

it('orders entries consistently and keeps unknown dates out unless requested', () => {
  function start(id: string, observedDate: ObservedDate): ProductEvent {
    return { id, productId: 'product', observedDate, category: 'product', action: 'started', savedAt: '2026-12-11T03:00:00.000Z' }
  }
  const day = { precision: 'day', value: '2026-02-05' } as const
  const journal: Journal = {
    products: [{ id: 'product', name: 'Fictional hand cream' }],
    events: [
      start('month', { precision: 'month', value: '2026-02' }),
      start('unknown', { precision: 'unknown' }),
      start('b-day', day),
      start('a-day', day),
    ],
    questions: [{ id: 'question', text: 'What would be useful to write down?', editedAt: '2026-12-11T03:00:00.000Z' }],
  }

  const eligible = eligibleEntries(journal, anyDate)
  const selection = { dates: anyDate, includeUnknown: false, excludedEntries: new Set<string>(), excludedQuestions: new Set<string>(), demo: false }
  const preview = buildVisitReport(eligible, journal.questions, selection)
  expect(preview.dated.map(({ event }) => event.id)).toEqual(['a-day', 'b-day', 'month'])
  expect(preview.dated[0]?.title).toBe('Started Fictional hand cream')
  expect(preview.undated).toEqual([])
  expect(preview.questions).toEqual(journal.questions)
  const filtered = buildVisitReport(eligible, journal.questions, {
    ...selection, includeUnknown: true, excludedEntries: new Set(['a-day']), excludedQuestions: new Set(['question']),
  })
  expect(filtered.dated.map(({ event }) => event.id)).toEqual(['b-day', 'month'])
  expect(filtered.undated.map(({ event }) => event.id)).toEqual(['unknown'])
  expect(filtered.questions).toEqual([])
})

it('matches an approximate month when any part overlaps the selected days', () => {
  const february = { precision: 'month', value: '2026-02' } as const
  expect(withinWindow(february, { from: '2026-02-28', through: '2026-03-02' })).toBe(true)
  expect(withinWindow(february, { from: '', through: '2026-01-31' })).toBe(false)
  expect(withinWindow({ precision: 'unknown' }, { from: '', through: '2026-03-01' })).toBe(false)
})

it('allows separately saved products with the same name to be distinguished', () => {
  const products = [
    { id: 'b', name: 'Fictional lotion' },
    { id: 'other', name: 'Fictional cleanser' },
    { id: 'a', name: 'Fictional lotion' },
  ]
  expect(productOptions(products)).toEqual([
    { id: 'other', label: 'Fictional cleanser' },
    { id: 'a', label: 'Fictional lotion (product 1)' },
    { id: 'b', label: 'Fictional lotion (product 2)' },
  ])
})
