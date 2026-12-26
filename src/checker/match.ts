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
  // A listed name is one part of a longer unlisted one, as when two names ran together.
  inside?: boolean
}

export interface Matches {
  matches: Match[]
  // Names close to a listed one, or with a listed one inside them, to be checked by the
  // person. Never counted as matches.
  possible: Match[]
  // Catalog names on the label that are not being checked: irritants and tolerated entries.
  skipped: string[]
}

// The forms one label name can be looked up by: the whole of it, and the parts printed in
// brackets, around a slash, a dash, "and/or" or a full stop read for a comma, or after a colon ("Water (Aqua)",
// "Preservative: Quaternium-15"), without amounts.
function forms(name: string) {
  const plain = name.replace(/\d+(?:[.,]\d+)?\s*(?:%|(?:mg|mcg|g|iu|units?)\b)/gi, ' ').replace(/[*†‡]/g, ' ')
  const bracketed = [...plain.matchAll(/[([]([^()[\]]*)[)\]]/g)].map(match => match[1] ?? '')
  const outside = plain.replace(/[([][^()[\]]*[)\]]/g, ' ')
  const all = [plain, outside, ...bracketed]
  // Commas only with a space after them: "1,2-Hexanediol" is one name.
  const parts = all.flatMap(part => part.split(/\/|;|:|,\s|\s[-–]\s|\.(?=\p{L}{2})|\band\/or\b/iu))
  return [...new Set([...all, ...parts].map(part => part.trim()).filter(part => nameKey(part)))]
}

const wordsOf = (name: string) => name.split(/[\s-]+/).map(nameKey).filter(Boolean)

// Whether `part` appears in `words` as whole words.
const holds = (words: string[], part: string[]) => words.some((_, start) => part.every((word, i) => words[start + i] === word))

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
  const skipped = new Set<string>()
  names.forEach((label, index) => {
    const base = { index, found: label.name, mayContain: !!label.mayContain }
    const fromEntry = (entry: Entry): Match => ({ ...base, name: entry.name, family: entry.family, kind: entry.kind, reason: entry.reason, source: entry.source, onYourList: added.has(entry.id) })
    const lookups = forms(label.name)
    const keys = lookups.map(nameKey)
    const found = new Map<string, Match>()
    // Listed names found in this one, checked or not.
    const known: Entry[] = []

    for (const term of terms) {
      if (keys.includes(term.key)) found.set('term:' + term.key, { ...base, name: term.term, family: '', kind: 'term', reason: 'A term you added.', onYourList: true })
    }
    for (const key of keys) {
      const entry = byKey.get(key)
      if (!entry) continue
      known.push(entry)
      if (watched.includes(entry)) found.set(entry.id, fromEntry(entry))
      else skipped.add(entry.name)
    }
    // A rule must not repeat what a listed name already covers, but one listed part must
    // not hide another name run into it.
    const knownWords = new Set(lookups.filter(lookup => byKey.has(nameKey(lookup))).flatMap(wordsOf))
    // The whole name is listed, so there is nothing more to guess at.
    const whole = byKey.has(keys[0] ?? '')
    if (!whole) {
      for (const rule of catalog.rules) {
        for (const words of lookups.map(wordsOf)) {
          // "Paraben free" names what is not there.
          if (words.includes('free')) continue
          const hit = (rule.wordEnds !== undefined && words.some(word => !knownWords.has(word) && word.endsWith(rule.wordEnds!)))
            || (rule.firstWords !== undefined && !knownWords.has(words[0]!) && rule.firstWords.some(first => nameKey(first) === words[0]))
          if (!hit) continue
          // The person's choice about a plant covers its other extracts too.
          const related = catalog.entries.filter(entry => entry.family === rule.family && namesOf(entry).some(name => wordsOf(name)[0] === words[0]))
          if (related.some(entry => muted.has(entry.id))) continue
          found.set(rule.id, { ...base, name: label.name, family: rule.family, kind: 'allergen', reason: rule.reason, source: rule.source, onYourList: related.some(entry => added.has(entry.id)) })
        }
      }
    }
    matches.push(...found.values())

    if (whole || label.verified) return
    const labelWords = lookups.map(wordsOf).filter(words => !words.includes('free'))
    const inside = new Map<Entry, string>()
    for (const candidate of watchedKeys) {
      if (known.includes(candidate.entry) || inside.has(candidate.entry) || candidate.key.length < 5) continue
      if (labelWords.some(words => holds(words, wordsOf(candidate.name)))) inside.set(candidate.entry, candidate.name)
    }
    for (const [entry, name] of inside) possible.push({ ...fromEntry(entry), name, inside: true })
    if (inside.size || found.size || known.length) return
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
  return { matches, possible, skipped: [...skipped] }
}
