import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { dateText } from '../dates'
import { changeStatus, datesText, readHistory } from './use'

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
