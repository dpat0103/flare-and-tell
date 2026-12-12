import { expect, it } from 'vitest'
import { makeBackup, parseBackup } from './backup'
import { demoJournal } from './demo'

it('round-trips the full journal, retaining date precision and links', () => {
  expect(JSON.parse(makeBackup(parseBackup(makeBackup(demoJournal))))).toEqual(JSON.parse(makeBackup(demoJournal)))
})

it('rejects missing references, malformed dates, duplicate IDs, and unsupported backup versions', () => {
  const sample = JSON.parse(makeBackup(demoJournal))
  expect(() => parseBackup('not JSON')).toThrow('valid JSON')
  expect(() => parseBackup(JSON.stringify({ ...sample, version: 2 }))).toThrow('not supported')
  expect(() => parseBackup(makeBackup({ ...demoJournal, products: [] }))).toThrow('missing product')
  expect(() => parseBackup(makeBackup({ ...demoJournal, questions: [...demoJournal.questions, ...demoJournal.questions] }))).toThrow('duplicate')
  sample.journal.events[0].observedDate = { precision: 'day', value: '2026-02-31' }
  expect(() => parseBackup(JSON.stringify(sample))).toThrow('observed date')
})
