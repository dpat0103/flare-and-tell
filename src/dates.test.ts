import { expect, test } from 'vitest'
import { dateText } from './dates'

test('writes the same day that was saved, whatever the time zone', () => {
  expect(dateText('2026-11-02')).toBe(new Date(2026, 10, 2).toLocaleDateString(undefined, { dateStyle: 'medium' }))
})
