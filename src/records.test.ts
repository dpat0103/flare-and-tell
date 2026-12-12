import { describe, expect, it } from 'vitest'
import { dateLabel, observedDate, productOptions, visitPreview } from './records'
import type { Journal, ObservedDate, ProductEvent } from './records'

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
    question: { id: 'question', text: 'What would be useful to write down?', editedAt: '2026-12-11T03:00:00.000Z' },
  }

  const preview = visitPreview(journal, false)
  expect(preview.dated.map((entry) => entry.id)).toEqual(['a-day', 'b-day', 'month'])
  expect(preview.dated[0]?.productName).toBe('Fictional hand cream')
  expect(preview.undated).toEqual([])
  expect(preview.question).toBe(journal.question?.text)
  expect(visitPreview(journal, true).undated.map((entry) => entry.id)).toEqual(['unknown'])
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
