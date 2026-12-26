import { expect, test } from 'vitest'
import { backupText, readBackup } from './backup'

const list = { added: ['lanolin'], terms: ['Shea Butter'], muted: ['fragrance'] }

test('reads back what it writes', () => {
  expect(readBackup(backupText(list))).toEqual({ list })
})

test('rejects other files with a clear reason', () => {
  const problem = (text: string) => (readBackup(text) as { problem: string }).problem
  expect(problem('not json')).toMatch(/not a list backup/)
  expect(problem('null')).toMatch(/not a list backup/)
  expect(problem('{"version":1,"events":[],"questions":[]}')).toMatch(/earlier journal/)
  expect(problem(backupText(list).replace('"version": 1', '"version": 2'))).toMatch(/different version/)
  expect(problem(backupText({ ...list, added: ['nothing'] }))).toMatch(/unchanged/)
})
