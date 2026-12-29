import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { dateText } from '../dates'
import { reactionOf, reactionText, validReaction } from './reaction'

beforeEach(() => { vi.useFakeTimers({ now: new Date(2026, 11, 28, 12) }) })
afterEach(() => { vi.useRealTimers() })

test('keeps only the dates, and no end that was not entered', () => {
  expect(reactionOf('a', { began: '2026-12-01', ended: '' })).toEqual({ id: 'a', began: '2026-12-01' })
  expect(reactionOf('a', { began: '2026-12-28', ended: '2026-12-28' })).toEqual({ id: 'a', began: '2026-12-28', ended: '2026-12-28' })
  expect(validReaction({ id: 'a', began: '2026-12-01', notes: 'Fictional' })).toEqual({ id: 'a', began: '2026-12-01' })
})

test('refuses dates that cannot be right, and says why', () => {
  const save = (began: string, ended?: string) => () => reactionOf('a', { began, ended })
  expect(save('')).toThrow(/Enter the day/)
  expect(save('2026-12-29')).toThrow(/in the future/)
  expect(save('2026-12-01', '2026-12-29')).toThrow(/in the future/)
  expect(save('2026-12-02', '2026-12-01')).toThrow(/cannot have ended/)
  expect(save('2026-02-30')).toThrow(/does not exist/)
})

test('does not read a damaged record', () => {
  for (const bad of [null, 'text', {}, { id: 'a' }, { id: '', began: '2026-12-01' }, { id: 'a', began: '2026-02-30' }, { id: 'a', began: '2026-12-02', ended: '2026-12-01' }, { id: 'a', began: '2026-12-02', ended: null }]) {
    expect(validReaction(bad), JSON.stringify(bad)).toBeUndefined()
  }
})

test('never says that a reaction without an end is still going on', () => {
  expect(reactionText({ id: 'a', began: '2026-12-01' })).toBe(`Started ${dateText('2026-12-01')}, end not recorded`)
  expect(reactionText({ id: 'a', began: '2026-12-01', ended: '2026-12-04' })).toBe(`${dateText('2026-12-01')} to ${dateText('2026-12-04')}`)
  expect(reactionText({ id: 'a', began: '2026-12-01', ended: '2026-12-01' })).toBe(dateText('2026-12-01'))
})
