import { expect, test } from 'vitest'
import { addEntries, addTerm, emptySaved, entryKey, mute, removeEntry, removeTerm, setDetails, setOrigin, termKey, validList } from './list'

test('adding and muting an entry undo each other', () => {
  const muted = mute(addEntries(emptySaved, ['lanolin']), 'lanolin')
  expect(muted).toEqual({ ...emptySaved, muted: ['lanolin'] })
  expect(addEntries(muted, ['lanolin'])).toEqual({ ...emptySaved, added: ['lanolin'] })
})

test('adds a catalog name as its entry and anything else as a term, once', () => {
  expect(addTerm(emptySaved, ' wool fat ')?.list.added).toEqual(['lanolin'])
  const once = addTerm(emptySaved, 'Shea Butter')!.list
  expect(addTerm(once, 'shea-butter')!.list.terms).toEqual(['Shea Butter'])
  expect(addTerm(emptySaved, ' - ')).toBeUndefined()
})

test('rejects a list with anything unexpected in it', () => {
  expect(validList({ added: ['lanolin'], terms: ['Shea Butter'], muted: [] })).toBeTruthy()
  for (const bad of [null, [], {}, { added: ['nothing'], terms: [], muted: [] }, { added: [], terms: [3], muted: [] },
    { added: [], terms: ['x'.repeat(101)], muted: [] }, { added: [], terms: [''], muted: [] }]) {
    expect(validList(bad), JSON.stringify(bad)).toBeUndefined()
  }
})

const lanolin = entryKey('lanolin')

test('opens a list saved before entries had details', () => {
  expect(validList({ added: ['lanolin'], terms: ['Shea Butter'], muted: ['fragrance'] }))
    .toEqual({ added: ['lanolin'], terms: ['Shea Butter'], muted: ['fragrance'], details: {} })
})

test('records where an entry came from without writing over what it says', () => {
  const added = setOrigin(addEntries(emptySaved, ['lanolin']), [lanolin], 'patch-test')
  expect(added.details).toEqual({ [lanolin]: { origin: 'patch-test' } })
  expect(setOrigin(added, [lanolin], 'suspicion').details).toEqual(added.details)
  expect(setOrigin(emptySaved, [lanolin], undefined)).toBe(emptySaved)
  expect(setDetails(added, lanolin, {}).details).toEqual({})
})

test('forgets the details of an entry that is removed or tolerated', () => {
  const list = setDetails(setDetails(addTerm(addEntries(emptySaved, ['lanolin']), 'Shea Butter')!.list, lanolin, { notes: 'a' }), termKey('Shea Butter'), { notes: 'b' })
  expect(Object.keys(removeEntry(list, 'lanolin').details)).toEqual([termKey('Shea Butter')])
  expect(Object.keys(mute(list, 'lanolin').details)).toEqual([termKey('Shea Butter')])
  expect(Object.keys(removeTerm(list, 'Shea Butter').details)).toEqual([lanolin])
})

test('checks details, and drops those of anything not on the list', () => {
  const withDetails = (details: unknown) => validList({ added: ['lanolin'], terms: [], muted: [], details })
  const full = { origin: 'doctor', test: 'blood', date: '2026-11-02', notes: 'Fictional' }
  expect(withDetails({ [lanolin]: full })?.details).toEqual({ [lanolin]: full })
  expect(withDetails({ [entryKey('mi')]: full })?.details).toEqual({})
  for (const bad of [null, [], { [lanolin]: null }, { [lanolin]: { origin: 'toString' } }, { [lanolin]: { test: 3 } },
    { [lanolin]: { date: '2026-13-40' } }, { [lanolin]: { date: '20266-11-02' } }, { [lanolin]: { notes: 'x'.repeat(501) } }]) {
    expect(withDetails(bad), JSON.stringify(bad)).toBeUndefined()
  }
})
