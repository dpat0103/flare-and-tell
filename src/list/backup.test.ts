import { expect, test } from 'vitest'
import { backupText, readBackup } from './backup'

const list = { added: ['lanolin'], terms: ['Shea Butter'], muted: ['fragrance'], details: { 'entry:lanolin': { origin: 'patch-test' as const, date: '2026-11-02' } } }

test('reads back what it writes', () => {
  expect(readBackup(backupText(list))).toEqual({ list })
})

test('rejects other files with a clear reason', () => {
  const problem = (text: string) => (readBackup(text) as { problem: string }).problem
  expect(problem('not json')).toMatch(/not a list backup/)
  expect(problem('null')).toMatch(/not a list backup/)
  expect(problem('{"version":1,"events":[],"questions":[]}')).toMatch(/earlier journal/)
  expect(problem(backupText(list).replace('"version": 2', '"version": 3'))).toMatch(/different version/)
  expect(problem(backupText({ ...list, added: ['nothing'] }))).toMatch(/unchanged/)
})

test('still reads a version 1 backup', () => {
  const old = JSON.stringify({ format: 'flare-and-tell-list', version: 1, added: ['lanolin'], terms: ['Shea Butter'], muted: ['fragrance'] })
  expect(readBackup(old)).toEqual({ list: { ...list, details: {} } })
})
