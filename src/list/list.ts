import { catalog, nameKey, namesOf } from '../checker/catalog'
import { emptyList, type PersonalList } from '../checker/match'

export const MAX_TERM = 100

export const entryById = (id: string) => catalog.entries.find(entry => entry.id === id)

const without = (values: string[], remove: string[]) => values.filter(value => !remove.includes(value))

// Adding and muting an entry are opposites, so each undoes the other.
export function addEntries(list: PersonalList, ids: string[]): PersonalList {
  return { ...list, added: [...new Set([...list.added, ...ids])], muted: without(list.muted, ids) }
}

export function mute(list: PersonalList, id: string): PersonalList {
  return { ...list, added: without(list.added, [id]), muted: [...new Set([...list.muted, id])] }
}

export const removeEntry = (list: PersonalList, id: string): PersonalList => ({ ...list, added: without(list.added, [id]) })
export const unmute = (list: PersonalList, id: string): PersonalList => ({ ...list, muted: without(list.muted, [id]) })
export const removeTerm = (list: PersonalList, term: string): PersonalList => ({ ...list, terms: without(list.terms, [term]) })

// A term that is a catalog name is added as that entry, so that all its other names match too.
export function addTerm(list: PersonalList, typed: string): { list: PersonalList, added: string } | undefined {
  const term = typed.trim().slice(0, MAX_TERM)
  const key = nameKey(term)
  if (!key) return
  const entry = catalog.entries.find(candidate => namesOf(candidate).some(name => nameKey(name) === key))
  if (entry) return { list: addEntries(list, [entry.id]), added: entry.name }
  if (list.terms.some(other => nameKey(other) === key)) return { list, added: term }
  return { list: { ...list, terms: [...list.terms, term] }, added: term }
}

const isStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string')

// Checks a stored or restored list in full. Anything unexpected rejects the whole list: a
// list read in part would quietly stop checking for some of a person's allergens.
export function validList(value: unknown): PersonalList | undefined {
  if (typeof value !== 'object' || value === null) return
  const { added, terms, muted } = value as Record<string, unknown>
  if (!isStrings(added) || !isStrings(terms) || !isStrings(muted)) return
  if (![...added, ...muted].every(entryById)) return
  if (!terms.every(term => term.length <= MAX_TERM && nameKey(term))) return
  return { ...emptyList, added, terms, muted }
}
