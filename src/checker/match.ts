import { nameKey, namesOf, type Catalog, type Entry, type Source } from './catalog'

export interface LabelName {
  name: string
  mayContain?: boolean
  // The person has compared this name with the package, so it is taken as written.
  verified?: boolean
}

export interface PersonalList {
  // Ids of catalog entries the person added.
  added: string[]
  // The person's own terms, matched as whole names.
  terms: string[]
  // Ids of watch list entries the person tolerates.
  muted: string[]
}

export const emptyList: PersonalList = { added: [], terms: [], muted: [] }

export interface Match {
  // Position in the list of names.
  index: number
  // As printed on the label.
  found: string
  // The catalog or personal name it matched.
  name: string
  family: string
  kind: 'allergen' | 'irritant' | 'term'
  reason: string
  source?: Source
  onYourList: boolean
  mayContain: boolean
}

export interface Matches {
  matches: Match[]
  // Names close to a listed one, which may have been misread. Never counted as matches.
  possible: Match[]
}

// The forms one label name can be looked up by: the whole of it, the common names printed in
// brackets or around a slash ("Water (Aqua)", "Fragrance/Parfum"), without amounts.
function forms(name: string) {
  const plain = name.replace(/\d+(?:[.,]\d+)?\s*%/g, ' ').replace(/[*†‡]/g, ' ')
  const bracketed = [...plain.matchAll(/[([]([^()[\]]*)[)\]]/g)].map(match => match[1] ?? '')
  const outside = plain.replace(/[([][^()[\]]*[)\]]/g, ' ')
  const all = [plain, outside, ...bracketed]
  return [...new Set([...all, ...all.flatMap(part => part.split('/'))].map(part => part.trim()).filter(part => nameKey(part)))]
}

// Edits between two keys, counting a swap of neighbours as one.
function distance(a: string, b: string) {
  let before: number[] = []
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      let cost = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cost = Math.min(cost, before[j - 2]! + 1)
      current.push(cost)
    }
    before = previous
    previous = current
  }
  return previous[b.length]!
}

// Short names are too alike to guess at: one letter turns one into another.
const allowedEdits = (length: number) => (length >= 12 ? 2 : length >= 6 ? 1 : 0)

export function matchLabel(names: LabelName[], catalog: Catalog, list: PersonalList = emptyList): Matches {
  const added = new Set(list.added)
  const muted = new Set(list.muted)
  // Irritants are checked only when the person adds them.
  const watched = catalog.entries.filter(entry => added.has(entry.id) || (entry.kind === 'allergen' && !muted.has(entry.id)))
  const byKey = new Map<string, Entry>()
  for (const entry of catalog.entries) for (const name of namesOf(entry)) byKey.set(nameKey(name), entry)
  const watchedKeys = watched.flatMap(entry => namesOf(entry).map(name => ({ key: nameKey(name), name, entry })))
  const terms = list.terms.map(term => ({ key: nameKey(term), term })).filter(term => term.key)

  const matches: Match[] = []
  const possible: Match[] = []
  names.forEach((label, index) => {
    const base = { index, found: label.name, mayContain: !!label.mayContain }
    const fromEntry = (entry: Entry): Match => ({ ...base, name: entry.name, family: entry.family, kind: entry.kind, reason: entry.reason, source: entry.source, onYourList: added.has(entry.id) })
    const lookups = forms(label.name)
    const keys = lookups.map(nameKey)
    const found = new Map<string, Match>()
    let known = false

    for (const term of terms) {
      if (keys.includes(term.key)) found.set('term:' + term.key, { ...base, name: term.term, family: '', kind: 'term', reason: 'A term you added.', onYourList: true })
    }
    for (const key of keys) {
      const entry = byKey.get(key)
      if (!entry) continue
      known = true
      if (watched.includes(entry)) found.set(entry.id, fromEntry(entry))
    }
    if (!known) {
      for (const rule of catalog.rules) {
        const hit = lookups.some(form => {
          const words = form.split(/[\s-]+/).map(nameKey)
          return (rule.wordEnds !== undefined && words.some(word => word.endsWith(rule.wordEnds!)))
            || (rule.firstWords !== undefined && rule.firstWords.some(first => nameKey(first) === words[0]))
        })
        if (hit) found.set(rule.id, { ...base, name: label.name, family: rule.family, kind: 'allergen', reason: rule.reason, source: rule.source, onYourList: false })
      }
    }
    matches.push(...found.values())

    if (found.size || known || label.verified) return
    let best: { edits: number, name: string, entry: Entry } | undefined
    for (const candidate of watchedKeys) {
      for (const key of keys) {
        const limit = allowedEdits(candidate.key.length)
        if (!limit || Math.abs(candidate.key.length - key.length) > limit) continue
        const edits = distance(key, candidate.key)
        if (edits <= limit && (!best || edits < best.edits)) best = { edits, name: candidate.name, entry: candidate.entry }
      }
    }
    if (best) possible.push({ ...fromEntry(best.entry), name: best.name })
  })
  // The person's own list comes first; otherwise label order.
  matches.sort((a, b) => Number(b.onYourList) - Number(a.onYourList) || a.index - b.index)
  return { matches, possible }
}
