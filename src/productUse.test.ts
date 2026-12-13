import { expect, it } from 'vitest'
import { productSummaries } from './productUse'
import { demoJournal } from './demo'
import { emptyJournal } from './records'
import type { ProductAction, ProductEvent } from './records'

function action(value: string, action: ProductAction): ProductEvent {
  return {
    id: action + value, category: 'product', productId: 'cream', action, savedAt: '2026-12-01T12:00:00.000Z',
    observedDate: value ? { precision: value.length === 7 ? 'month' : 'day', value } : { precision: 'unknown' },
  }
}

const summarize = (...events: ProductEvent[]) =>
  productSummaries({ ...emptyJournal, products: [{ id: 'cream', name: 'Fictional cream' }], events })[0]

it('uses observed actions, never write order, and drops products without remaining history', () => {
  const start = action('2025-12-30', 'started')
  const stop = action('2026-01', 'stopped')
  const resume = action('2026-02-02', 'resumed')
  expect(summarize(resume, stop, start)).toMatchObject({ status: 'Last recorded in use', timing: 'February 2, 2026' })
  expect(summarize(stop, start)).toMatchObject({ status: 'Last recorded stopped', timing: 'January 2026 (approximate)' })
  expect(summarize(start)?.status).toBe('Last recorded in use')
  expect(summarize(action('', 'already-using'))).toMatchObject({ status: 'Last recorded in use', timing: 'Date unknown' })
  expect(summarize()).toBeUndefined()
})

it('preserves competing latest actions but rules out earlier days and earlier months', () => {
  const stop = action('2026-03-12', 'stopped')
  for (const when of ['', '2026-03', '2026-03-12']) {
    const resume = { ...action(when, 'resumed'), editedAt: '2026-12-12T12:00:00.000Z' }
    expect(summarize(stop, resume)?.status).toBe('Unclear')
    expect(summarize(resume, stop)?.status).toBe('Unclear')
  }
  expect(summarize(stop, action('2026-03-11', 'resumed'), action('2026-03', 'stopped'))?.status).toBe('Last recorded stopped')
  expect(summarize(stop, action('2026-03', 'resumed'), action('2026-04', 'started'))?.status).toBe('Last recorded in use')
  expect(summarize(action('', 'already-using'), action('2026-03', 'started'))?.timing).toBe('Latest date uncertain')
  expect(productSummaries(demoJournal)[0]?.status).toBe('Unclear')
})
