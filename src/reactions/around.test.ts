import { expect, test } from 'vitest'
import type { Product, Status } from '../products/product'
import type { Use } from '../products/use'
import { around, daysBefore, groupOf } from './around'

// Fourteen days before is 18 February and fifteen is 17 February.
const R = '2026-03-04'
const past = (...uses: Partial<Use>[]) => ({ past: uses.map((use, at) => ({ id: String(at), ...use })) })
const now = (from: string | undefined, ...uses: Partial<Use>[]) => ({ current: { id: 'now', ...(from && { from }) }, ...past(...uses) })
const group = (history: unknown, status: Status = 'stopped') => groupOf({ status, history }, R)

test('counts days on the calendar, across months, leap days and clock changes', () => {
  expect(daysBefore(R, 14)).toBe('2026-02-18')
  expect(daysBefore('2028-03-01', 1)).toBe('2028-02-29')
  expect(daysBefore('2026-01-05', 14)).toBe('2025-12-22')
  expect(daysBefore('2026-03-30', 14)).toBe('2026-03-16')
  expect(daysBefore('2026-11-08', 14)).toBe('2026-10-25')
})

test('finds a start or a stop from 14 days before up to the day itself', () => {
  for (const date of [R, '2026-02-18', '2026-02-25']) {
    expect(group(now(date), 'using'), date).toBe('changed')
    expect(group(past({ to: date })), date).toBe('changed')
    expect(group(past({ from: '2025-01-01', to: date })), date).toBe('changed')
  }
  // A known date inside the time says more than what is missing.
  expect(group(past({ from: '2026-02-20' }))).toBe('changed')
  expect(group(now(undefined, { to: '2026-02-20' }), 'using')).toBe('changed')
})

test('finds what was already in use', () => {
  expect(group(now('2026-02-17'), 'using')).toBe('using')
  expect(group(now('2016-01-01'), 'testing')).toBe('using')
  expect(group(past({ from: '2026-02-17', to: '2026-03-05' }))).toBe('using')
  expect(group(past({ from: '2025-01-01', to: '2026-12-01' }, {}))).toBe('using')
})

test('says that dates are not recorded whenever they leave it open', () => {
  expect(group(undefined)).toBe('unknown')
  expect(group(undefined, 'on-hand')).toBe('unknown')
  expect(group(undefined, 'using')).toBe('unknown')
  expect(group('broken', 'using')).toBe('unknown')
  expect(group(past())).toBe('unknown')
  // In use now, with no start, also when an earlier use is known.
  expect(group(now(undefined), 'using')).toBe('unknown')
  expect(group(past({ from: '2025-01-01', to: '2025-02-01' }), 'using')).toBe('unknown')
  // Stopped later, or at an unknown time, with an unknown start.
  expect(group(past({ to: '2026-03-05' }))).toBe('unknown')
  expect(group(past({}))).toBe('unknown')
  expect(group(past({ from: '2025-01-01', to: '2025-02-01' }, {}))).toBe('unknown')
  // Started before, with an unknown end, or left open on a product that is not in use.
  expect(group(past({ from: '2026-02-17' }))).toBe('unknown')
  expect(group(now('2025-01-01'), 'stopped')).toBe('unknown')
})

test('leaves the rest outside that time', () => {
  expect(group(past({ from: '2025-01-01', to: '2026-02-17' }))).toBe('outside')
  expect(group(past({ to: '2026-02-17' }))).toBe('outside')
  expect(group(now('2026-03-05'), 'using')).toBe('outside')
  expect(group(past({ from: '2026-03-05' }))).toBe('outside')
  expect(group(past({ from: '2026-03-05', to: '2026-04-01' }))).toBe('outside')
})

test('follows a product that was started again', () => {
  const earlier = { from: '2025-01-01', to: '2025-06-01' }
  expect(group(now('2026-02-20', earlier), 'using')).toBe('changed')
  expect(group(now('2026-01-01', earlier), 'using')).toBe('using')
  expect(group(now('2026-04-01', earlier), 'using')).toBe('outside')
  expect(group(now('2026-04-01', { from: '2025-01-01', to: '2026-03-10' }), 'using')).toBe('using')
})

test('shows every product exactly once, in the order of the alphabet', () => {
  const dates = [undefined, '2025-01-01', '2026-02-17', '2026-02-18', R, '2026-03-05', '2026-12-01']
  const uses = dates.flatMap(from => dates.filter(to => !from || !to || from <= to).map(to => ({ ...(from && { from }), ...(to && { to }) })))
  const histories: unknown[] = [undefined, 'broken', past(), ...uses.map(use => past(use)), ...dates.flatMap(from => uses.map(use => now(from, use)))]
  const products = histories.flatMap((history, at) => (['using', 'stopped'] as const).map(status => ({ id: `${at}-${status}`, name: `Fictional ${(at * 37) % 101}`, status, history }) as Product))
  const groups = Object.values(around(products, R))
  expect(groups.flat().map(({ id }) => id).sort()).toEqual(products.map(({ id }) => id).sort())
  for (const group of groups) {
    expect(group.length).toBeGreaterThan(0)
    expect(group.map(({ name }) => name)).toEqual(group.map(({ name }) => name).sort((a, b) => a.localeCompare(b)))
  }
})
