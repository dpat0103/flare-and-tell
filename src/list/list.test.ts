import { expect, test } from 'vitest'
import { emptyList } from '../checker/match'
import { addEntries, addTerm, mute, validList } from './list'

test('adding and muting an entry undo each other', () => {
  const muted = mute(addEntries(emptyList, ['lanolin']), 'lanolin')
  expect(muted).toEqual({ added: [], terms: [], muted: ['lanolin'] })
  expect(addEntries(muted, ['lanolin'])).toEqual({ added: ['lanolin'], terms: [], muted: [] })
})

test('adds a catalog name as its entry and anything else as a term, once', () => {
  expect(addTerm(emptyList, ' wool fat ')?.list.added).toEqual(['lanolin'])
  const once = addTerm(emptyList, 'Shea Butter')!.list
  expect(addTerm(once, 'shea-butter')!.list.terms).toEqual(['Shea Butter'])
  expect(addTerm(emptyList, ' - ')).toBeUndefined()
})

test('rejects a list with anything unexpected in it', () => {
  expect(validList({ added: ['lanolin'], terms: ['Shea Butter'], muted: [] })).toBeTruthy()
  for (const bad of [null, [], {}, { added: ['nothing'], terms: [], muted: [] }, { added: [], terms: [3], muted: [] },
    { added: [], terms: ['x'.repeat(101)], muted: [] }, { added: [], terms: [''], muted: [] }]) {
    expect(validList(bad), JSON.stringify(bad)).toBeUndefined()
  }
})
