import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { dateText } from '../dates'
import { changeStatus, datesText, editUse, readHistory, usesOf } from './use'

beforeEach(() => { vi.useFakeTimers({ now: new Date(2026, 11, 28, 12) }) })
afterEach(() => { vi.useRealTimers() })

const id = expect.any(String)
const current = { id: 'now', from: '2026-10-05', often: 'daily' as const }
const earlier = { id: 'before', from: '2026-01-10', to: '2026-03-01' }

test('starts a use, with the date only when it is known', () => {
  for (const before of ['on-hand', 'stopped'] as const) {
    for (const status of ['using', 'testing'] as const) {
      expect(changeStatus({ status: before }, status, '2026-12-01')).toEqual({ status, history: { current: { id, from: '2026-12-01' }, past: [] } })
      expect(changeStatus({ status: before }, status)).toEqual({ status, history: { current: { id }, past: [] } })
    }
  }
})

test('ends a use and keeps what was known about it', () => {
  for (const before of ['using', 'testing'] as const) {
    for (const status of ['on-hand', 'stopped'] as const) {
      const after = (history: unknown, date?: string) => changeStatus({ status: before, history }, status, date).history
      expect(after({ current, past: [earlier] }, '2026-12-01')).toEqual({ past: [earlier, { ...current, to: '2026-12-01' }] })
      expect(after({ current, past: [] })).toEqual({ past: [current] })
      // Saved before there was a history.
      expect(after(undefined, '2026-12-01')).toEqual({ past: [{ id, to: '2026-12-01' }] })
      expect(after(undefined)).toEqual({ past: [{ id }] })
    }
  }
})

test('starting again keeps the earlier use, also on the day it stopped', () => {
  expect(changeStatus({ status: 'stopped', history: { past: [earlier] } }, 'using', '2026-03-01').history).toEqual({ current: { id, from: '2026-03-01' }, past: [earlier] })
})

test('leaves the history alone when the product stays in use, or out of use', () => {
  const history = { current, past: [earlier] }
  expect(changeStatus({ status: 'using', history }, 'testing')).toEqual({ status: 'testing', history })
  expect(changeStatus({ status: 'testing', history }, 'using')).toEqual({ status: 'using', history })
  expect(changeStatus({ status: 'on-hand', history: { past: [earlier] } }, 'stopped').history).toEqual({ past: [earlier] })
  expect(changeStatus({ status: 'stopped' }, 'on-hand').history).toBeUndefined()
})

test('ends a use left open on a product that is not in use, without a date', () => {
  expect(changeStatus({ status: 'stopped', history: { current, past: [] } }, 'on-hand').history).toEqual({ past: [current] })
  expect(changeStatus({ status: 'stopped', history: { current, past: [] } }, 'using', '2026-12-01').history).toEqual({ current: { id, from: '2026-12-01' }, past: [current] })
})

test('refuses a date that cannot be right, and says why', () => {
  const start = (date: string, history?: unknown) => () => changeStatus({ status: 'stopped', history }, 'using', date)
  const stop = (date: string, history?: unknown) => () => changeStatus({ status: 'using', history }, 'stopped', date)
  expect(start('2026-12-28')).not.toThrow()
  for (const act of [start, stop]) {
    expect(act('2026-12-29')).toThrow(/in the future/)
    expect(act('0026-12-01')).toThrow(/too long ago/)
    expect(act('2026-02-30')).toThrow(/does not exist/)
    expect(act('2026-02-28', { past: [earlier] })).toThrow(/earlier use has the date/)
    expect(act('2026-12-01', { past: [{}] })).toThrow(/cannot be read/)
  }
  expect(start('2026-02-01', { past: [{ id: 'a', from: '2026-05-01' }] })).toThrow(/earlier use has the date/)
  expect(stop('2026-10-04', { current, past: [] })).toThrow(/cannot have stopped before/)
  expect(stop('2026-10-05', { current, past: [] })).not.toThrow()
})

test('refuses a change made while looking at a status that another tab has changed', () => {
  // With a date and without one. The person was not asked about starting or stopping.
  expect(() => changeStatus({ status: 'stopped' }, 'stopped', '2026-12-01', 'using')).toThrow(/another tab/)
  expect(() => changeStatus({ status: 'stopped' }, 'testing', '', 'using')).toThrow(/another tab/)
  expect(() => changeStatus({ status: 'using' }, 'on-hand', '', 'stopped')).toThrow(/another tab/)
  expect(changeStatus({ status: 'testing', history: { current, past: [] } }, 'stopped', '2026-12-01', 'using').status).toBe('stopped')
})

test('reads only a history that makes sense', () => {
  expect(readHistory(undefined)).toBeUndefined()
  expect(readHistory({ past: [] })).toEqual({ past: [] })
  expect(readHistory({ current: { id: 'a' }, past: [{ id: 'b' }] })).toEqual({ current: { id: 'a' }, past: [{ id: 'b' }] })
  for (const bad of [null, 'text', [], {}, { past: {} }, { past: [null] }, { past: [{ from: '2026-01-01' }] }, { current: null, past: [] }, { current: { id: 'a', to: '2026-01-01' }, past: [] },
    { past: [{ id: 'a', from: '2026-02-30' }] }, { past: [{ id: 'a', from: '2026-02-02', to: '2026-02-01' }] }, { past: [{ id: 'a', often: 'toString' }] }]) {
    expect(readHistory(bad), JSON.stringify(bad)).toBe('unreadable')
  }
})

test('leaves a history it cannot read as it is, whatever the status becomes', () => {
  const history = { past: 'broken' }
  expect(changeStatus({ status: 'using', history }, 'stopped')).toEqual({ status: 'stopped', history })
})

test('says what is known, and no more', () => {
  const past = (...uses: object[]) => ({ past: uses })
  expect(datesText({ status: 'using' })).toBe('Start date not recorded')
  expect(datesText({ status: 'testing', history: { current, past: [] } })).toBe(`Using since ${dateText('2026-10-05')}`)
  expect(datesText({ status: 'on-hand' })).toBe('')
  expect(datesText({ status: 'stopped' })).toBe('Stop date not recorded')
  expect(datesText({ status: 'stopped', history: past({ id: 'a' }) })).toBe('Stop date not recorded')
  expect(datesText({ status: 'stopped', history: past({ id: 'a', to: '2026-05-01' }, earlier) })).toBe(`Stopped ${dateText('2026-05-01')}`)
  expect(datesText({ status: 'stopped', history: past(earlier, { id: 'a' }) })).toBe(`Last recorded stop ${dateText('2026-03-01')}`)
  expect(datesText({ status: 'using', history: 7 })).toMatch(/could not be read/)
})

test('adds, corrects and removes one use, and leaves the others alone', () => {
  const other = { id: 'other', to: '2026-05-01' }
  const product = { status: 'using' as const, history: { current, past: [earlier, other] } }
  expect(editUse(product, { next: { from: '2026-06-01', to: '2026-07-01', often: 'weekly' }, now: false }).history)
    .toEqual({ current, past: [earlier, other, { id, from: '2026-06-01', to: '2026-07-01', often: 'weekly' }] })
  expect(editUse(product, { opened: earlier, next: { from: '', to: '2026-03-02' }, now: false }).history).toEqual({ current, past: [other, { id: 'before', to: '2026-03-02' }] })
  expect(editUse(product, { opened: earlier, now: false }).history).toEqual({ current, past: [other] })
  expect(editUse(product, { opened: current, next: { from: '2026-05-01', often: 'sometimes' }, now: true }).history)
    .toEqual({ current: { id: 'now', from: '2026-05-01', often: 'sometimes' }, past: [earlier, other] })
  expect(editUse(product, { opened: current, now: true }).history).toEqual({ past: [earlier, other] })
  expect(editUse({ status: 'using', history: { current, past: [] } }, { opened: current, now: true }).history).toBeUndefined()
})

test('corrects and removes a use left open on a product that is not in use, which is listed as ended', () => {
  const product = { status: 'stopped' as const, history: { current, past: [earlier] } }
  expect(editUse(product, { opened: current, next: { from: '2026-10-05', to: '2026-11-01' }, now: false }).history).toEqual({ past: [earlier, { id: 'now', from: '2026-10-05', to: '2026-11-01' }] })
  expect(editUse(product, { opened: current, now: false }).history).toEqual({ past: [earlier] })
})

test('gives a start date to a product in use that has none, without a change of status', () => {
  const next = { from: '2026-12-01', often: 'daily' as const }
  expect(editUse({ status: 'using' }, { next, now: true }).history).toEqual({ current: { id, ...next }, past: [] })
  expect(editUse({ status: 'testing', history: { past: [earlier] } }, { next, now: true }).history).toEqual({ current: { id, ...next }, past: [earlier] })
  expect(() => editUse({ status: 'stopped' }, { next, now: true })).toThrow(/have changed since/)
})

test('refuses dates that cannot be right, and says which', () => {
  const product = { status: 'using' as const, history: { current, past: [earlier] } }
  const past = (from: string, to: string) => () => editUse(product, { next: { from, to }, now: false })
  const start = (from: string) => () => editUse(product, { opened: current, next: { from }, now: true })
  expect(past('2026-12-29', '')).toThrow(/in the future/)
  expect(past('2026-05-02', '2026-05-01')).toThrow(/cannot have stopped/)
  expect(past('2026-02-28', '2026-04-01')).toThrow(/overlap with another use/)
  expect(past('2026-01-01', '2026-04-01')).toThrow(/overlap with another use/)
  expect(past('2026-09-01', '2026-10-06')).toThrow(/You are using it since/)
  expect(past('', '')).toThrow(/Enter a date/)
  expect(start('2026-02-28')).toThrow(/earlier use ended/)
  // Touching on a day is fine, and a use with a missing date cannot be compared.
  for (const fine of [past('2026-03-01', '2026-10-05'), past('2026-01-01', '2026-01-10'), past('2026-02-01', ''), past('', '2026-02-01'), start('2026-03-01')]) expect(fine).not.toThrow()
  // Correcting a use does not make it overlap with itself.
  expect(() => editUse(product, { opened: earlier, next: { from: '2026-01-11', to: '2026-03-01' }, now: false })).not.toThrow()
})

test('refuses to change a use that is not as the form showed it', () => {
  const next = { from: '2026-01-11' }
  for (const [opened, now] of [[{ ...earlier, to: '2026-03-02' }, false], [{ ...earlier, id: 'gone' }, false], [{ ...current, often: undefined }, true], [current, false]] as const) {
    expect(() => editUse({ status: 'using', history: { current, past: [earlier] } }, { opened, next, now })).toThrow(/have changed since/)
    expect(() => editUse({ status: 'using', history: { current, past: [earlier] } }, { opened, now })).toThrow(/have changed since/)
  }
  // Two tabs both add the start.
  expect(() => editUse({ status: 'using', history: { current, past: [] } }, { next, now: true })).toThrow(/have changed since/)
  expect(() => editUse({ status: 'using', history: 'broken' }, { next, now: false })).toThrow(/cannot be read/)
})

test('lists the newest use first and those without a date last', () => {
  const uses = usesOf({ status: 'stopped', history: { current: { id: 'left', from: '2026-08-01' }, past: [{ id: 'none' }, earlier, { id: 'late', to: '2026-09-01' }] } })
  expect(uses === 'unreadable' || [uses.current, uses.past.map(use => use.id)]).toEqual([undefined, ['late', 'left', 'before', 'none']])
  expect(usesOf({ status: 'using', history: 1 })).toBe('unreadable')
})
