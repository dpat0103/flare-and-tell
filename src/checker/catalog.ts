import data from './catalog.json'

export interface Source { title: string, url: string, section: string }

export interface Entry {
  id: string
  name: string
  family: string
  kind: 'allergen' | 'irritant'
  reason: string
  // Other names found on the cited source.
  aliases: string[]
  // Spellings used on labels (INCI) that the cited source does not list. They were written
  // by hand and need the owner's review; see docs/CATALOG.md.
  labelNames: string[]
  source: Source
  reviewed: string
}

// A wider match for names no entry lists, such as a paraben the catalog does not name.
export interface Rule {
  id: string
  family: string
  wordEnds?: string
  firstWords?: string[]
  reason: string
  source: Source
}

export interface Catalog {
  version: string
  families: { id: string, name: string }[]
  entries: Entry[]
  rules: Rule[]
}

export const catalog = data as Catalog

// Two spellings are the same name when their letters and digits match, so that hyphens,
// spaces, accents and a label's capital letters never hide an ingredient.
export function nameKey(name: string) {
  return name.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

export function namesOf(entry: Entry) {
  return [entry.name, ...entry.aliases, ...entry.labelNames]
}
