import { expect, it } from 'vitest'
import { demoJournal } from './demo'
import { buildVisitReport, eligibleEntries } from './visitReport'

it('shares only opted-in product IDs independently of dates and excludes underlying records', () => {
  const journal = {
    ...demoJournal,
    products: [...demoJournal.products, { id: 'other', name: 'Meadow Hand Cream' }],
    events: [...demoJournal.events, { ...demoJournal.events[0]!, id: 'other-start', productId: 'other', notes: 'Private fixture' }],
  }
  const dates = { from: '2026-12-01', through: '' }
  const eligible = eligibleEntries(journal, dates)
  const selection = { dates, demo: false, includeUnknown: false, excludedEntries: new Set<string>(), excludedQuestions: new Set<string>() }
  expect(buildVisitReport(eligible, [], selection).products).toEqual([])
  const report = buildVisitReport(eligible, [], { ...selection, includedProducts: new Set(['other', 'missing']) })
  expect(report.products).toEqual([{
    id: 'other', label: 'Meadow Hand Cream (product 2)', status: 'Last recorded in use', timing: 'October 2026 (approximate)',
  }])
  expect(report.dated).toEqual([])
  expect(report.undated).toEqual([])
  expect(JSON.stringify(report)).not.toContain('Private fixture')
})
