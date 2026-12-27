import { catalog, nameKey, namesOf } from '../checker/catalog'
import { emptyList, type PersonalList } from '../checker/match'

export const MAX_TERM = 100
export const MAX_NOTES = 500

export const originNames = { 'patch-test': 'Patch test', doctor: 'Other doctor’s advice', suspicion: 'My own suspicion' } as const
export type Origin = keyof typeof originNames

// A patch test is an origin of its own, so these are the tests behind other advice.
export const testNames = { blood: 'Blood test (IgE)', prick: 'Skin prick test', other: 'Another test' } as const
export type TestType = keyof typeof testNames

// Where an entry came from. Everything is optional: lists saved before this existed have none.
export interface Details { origin?: Origin, test?: TestType, date?: string, notes?: string }

export interface SavedList extends PersonalList {
  // By `entryKey` or `termKey`. Kept apart from the entries, so that a list saved before
  // details existed is already valid and an older build can still read this one.
  details: Record<string, Details>
}

export const emptySaved: SavedList = { ...emptyList, details: {} }

export const entryKey = (id: string) => 'entry:' + id
export const termKey = (term: string) => 'term:' + nameKey(term)

export const entryById = (id: string) => catalog.entries.find(entry => entry.id === id)

const without = (values: string[], remove: string[]) => values.filter(value => !remove.includes(value))

// Adding and muting an entry are opposites, so each undoes the other.
export function addEntries(list: SavedList, ids: string[]): SavedList {
  return { ...list, added: [...new Set([...list.added, ...ids])], muted: without(list.muted, ids) }
}

function withoutDetails(list: SavedList, key: string) {
  return Object.fromEntries(Object.entries(list.details).filter(([other]) => other !== key))
}

export function setDetails(list: SavedList, key: string, details: Details): SavedList {
  const kept = withoutDetails(list, key)
  return { ...list, details: Object.keys(details).length ? { ...kept, [key]: details } : kept }
}

// Gives newly added entries an origin, without writing over what an entry already says.
export function setOrigin(list: SavedList, keys: string[], origin: Origin | undefined): SavedList {
  if (!origin) return list
  return keys.reduce((next, key) => (next.details[key]?.origin ? next : setDetails(next, key, { ...next.details[key], origin })), list)
}

export function mute(list: SavedList, id: string): SavedList {
  return { ...list, added: without(list.added, [id]), details: withoutDetails(list, entryKey(id)), muted: [...new Set([...list.muted, id])] }
}

export const removeEntry = (list: SavedList, id: string): SavedList => ({ ...list, added: without(list.added, [id]), details: withoutDetails(list, entryKey(id)) })
export const unmute = (list: SavedList, id: string): SavedList => ({ ...list, muted: without(list.muted, [id]) })
export const removeTerm = (list: SavedList, term: string): SavedList => ({ ...list, terms: without(list.terms, [term]), details: withoutDetails(list, termKey(term)) })

// A term that is a catalog name is added as that entry, so that all its other names match too.
export function addTerm(list: SavedList, typed: string): { list: SavedList, added: string, key: string } | undefined {
  const term = typed.trim().slice(0, MAX_TERM)
  const key = nameKey(term)
  if (!key) return
  const entry = catalog.entries.find(candidate => namesOf(candidate).some(name => nameKey(name) === key))
  if (entry) return { list: addEntries(list, [entry.id]), added: entry.name, key: entryKey(entry.id) }
  if (list.terms.some(other => nameKey(other) === key)) return { list, added: term, key: termKey(term) }
  return { list: { ...list, terms: [...list.terms, term] }, added: term, key: termKey(term) }
}

const isStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string')

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))

function validDetails(value: unknown): Details | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return
  const { origin, test, date, notes } = value as Record<string, unknown>
  if (origin !== undefined && !(typeof origin === 'string' && Object.hasOwn(originNames, origin))) return
  if (test !== undefined && !(typeof test === 'string' && Object.hasOwn(testNames, test))) return
  if (date !== undefined && !(typeof date === 'string' && isDate(date))) return
  if (notes !== undefined && !(typeof notes === 'string' && notes.length <= MAX_NOTES)) return
  return {
    ...(origin !== undefined && { origin: origin as Origin }), ...(test !== undefined && { test: test as TestType }),
    ...(date !== undefined && { date }), ...(notes !== undefined && { notes }),
  }
}

// Checks a stored or restored list in full. Anything unexpected rejects the whole list: a
// list read in part would quietly stop checking for some of a person's allergens.
export function validList(value: unknown): SavedList | undefined {
  if (typeof value !== 'object' || value === null) return
  const { added, terms, muted, details = {} } = value as Record<string, unknown>
  if (!isStrings(added) || !isStrings(terms) || !isStrings(muted)) return
  if (![...added, ...muted].every(entryById)) return
  if (!terms.every(term => term.length <= MAX_TERM && nameKey(term))) return
  if (typeof details !== 'object' || details === null || Array.isArray(details)) return
  const known = new Set([...added.map(entryKey), ...terms.map(termKey)])
  const checked: Record<string, Details> = {}
  for (const [key, given] of Object.entries(details)) {
    const valid = validDetails(given)
    // Details of something that is not on the list have no use. They are not worth refusing
    // the list for.
    if (!known.has(key)) continue
    if (!valid) return
    checked[key] = valid
  }
  return { added, terms, muted, details: checked }
}
