import { splitAtSeparators } from '../scanner/ingredients'
import { nameKey, namesOf, type Catalog, type Entry, type Source } from './catalog'

export interface LabelName {
  name: string
  mayContain?: boolean
  // Ids of possible matches the person has ruled out for this name. By id, so that an
  // allergen added to the list later is still raised.
  kept?: string[]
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
  // The entry's or rule's id, or `termId` for the person's own term.
  id: string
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
  // For a near miss, the part of the label's name that looks like the listed one.
  part?: string
  // A listed name is one part of a longer unlisted one, as when two names ran together.
  inside?: boolean
}

// An ingredient linked to a listed one. Not the same ingredient, so never a match.
export interface Related extends Match {
  // The entries on the person's list it is related to. Empty when it is related only to
  // common allergens; `onYourList` says which.
  to: string[]
}

export interface Matches {
  matches: Match[]
  related: Related[]
  // Names close to a listed one, or with a listed one inside them, to be checked by the
  // person. Never counted as matches.
  possible: Match[]
  // Names on the label that are not being checked: irritants, tolerated entries, and other
  // extracts of a tolerated plant.
  skipped: string[]
}

const withoutAmounts = (name: string) => name.replace(/\d+(?:[.,]\d+)?\s*(?:%|(?:mg|mcg|g|iu|units?)\b)/gi, ' ')

// The forms one label name can be looked up by: the whole of it, and the parts printed in
// brackets, around a slash, a dash, "and/or" or a full stop read for a comma, or after a colon ("Water (Aqua)",
// "Preservative: Quaternium-15"), without amounts.
function forms(name: string) {
  const plain = withoutAmounts(name).replace(/[*†‡]/g, ' ')
  const bracketed = [...plain.matchAll(/[([]([^()[\]]*)[)\]]/g)].map(match => match[1] ?? '')
  const outside = plain.replace(/[([][^()[\]]*[)\]]/g, ' ')
  const all = [plain, outside, ...bracketed]
  const parts = all.flatMap(splitAtSeparators).flatMap(part => part.split(/\/|:|\s[-–]\s|\.(?=\p{L}{2})|\band\/or\b/iu))
  return [...new Set([...all, ...parts].map(part => part.trim()).filter(part => nameKey(part)))]
}

const wordsOf = (name: string) => name.split(/[\s-]+/).map(nameKey).filter(Boolean)

// Whether `part` appears in `words` as whole words.
const holds = (words: string[], part: string[]) => words.some((_, start) => part.every((word, i) => words[start + i] === word))

// Edits between two keys, counting a swap of neighbours as one. Stops once they are more than
// `limit` apart, because nearly every pair is, and a full cabinet makes millions of pairs.
function distance(a: string, b: string, limit: number) {
  let before: number[] = []
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j)
  let closestBefore = 0
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    let closest = i
    for (let j = 1; j <= b.length; j++) {
      let cost = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cost = Math.min(cost, before[j - 2]! + 1)
      current.push(cost)
      if (cost < closest) closest = cost
    }
    // A swap builds on the row before the last one.
    if (closest > limit && closestBefore >= limit) return Infinity
    closestBefore = closest
    before = previous
    previous = current
  }
  return previous[b.length]!
}

// Short names are too alike to guess at: one letter turns BHA into BHT. The person's own
// terms are few and matter most to them, so theirs are guessed at from four letters.
const allowedEdits = (length: number, own: boolean) => (length >= 12 ? 2 : length >= (own ? 4 : 6) ? 1 : 0)

export const termId = (term: string) => 'term:' + nameKey(term)

// A listed name to look for inside or close to a label's name.
interface Candidate { id: string, key: string, words: string[], name: string, yours: boolean, entry?: Entry }

// The names in a catalog never change, so their keys and words are worked out once.
const readCatalogs = new WeakMap<Catalog, { entry: Entry, name: string, key: string, words: string[] }[]>()
function catalogNames(catalog: Catalog) {
  const known = readCatalogs.get(catalog)
  if (known) return known
  const names = catalog.entries.flatMap(entry => namesOf(entry).map(name => ({ entry, name, key: nameKey(name), words: wordsOf(name) })))
  readCatalogs.set(catalog, names)
  return names
}

// "Artemisia Vulgaris" and "Artemisia Absinthium" are different plants, so the species has to
// agree too. A plant listed by one word, such as Echinacea, stands for the whole genus.
const isSamePlant = (listed: string[], words: string[]) => listed[0] === words[0] && (listed.length === 1 || listed[1] === words[1])

export function matchLabel(names: LabelName[], catalog: Catalog, list: PersonalList = emptyList): Matches {
  const added = new Set(list.added)
  const muted = new Set(list.muted)
  // Irritants are checked only when the person adds them.
  const watched = new Set(catalog.entries.filter(entry => added.has(entry.id) || (entry.kind === 'allergen' && !muted.has(entry.id))))
  const byKey = new Map(catalogNames(catalog).map(({ key, entry }) => [key, entry]))
  // Amounts are left out of terms as they are of label names, or "Urea 10%" would match nothing.
  const terms = list.terms.map(term => ({ key: nameKey(withoutAmounts(term)) || nameKey(term), term })).filter(term => term.key)
  const candidates: Candidate[] = [
    ...terms.map(({ key, term }) => ({ id: termId(term), key, words: wordsOf(withoutAmounts(term)), name: term, yours: true })),
    ...catalogNames(catalog).filter(({ entry }) => watched.has(entry)).map(listed => ({ ...listed, id: listed.entry.id, yours: added.has(listed.entry.id) })),
  ]

  const relationById = new Map(catalog.relations.map(relation => [relation.id, relation]))
  const entryById = new Map(catalog.entries.map(entry => [entry.id, entry]))
  const namesFrom = (ids: string[]) => ids.filter(id => added.has(id)).map(id => entryById.get(id)!.name)
  // Entries of the person's own that this one is linked to, by relation.
  const linksOf = (id: string) => catalog.relations.flatMap(relation => {
    const others = [...(relation.between.includes(id) ? relation.and : []), ...(relation.and.includes(id) ? relation.between : [])]
    const to = namesFrom([...new Set(others)].filter(other => other !== id))
    return to.length ? [{ relation, to }] : []
  })

  const matches: Match[] = []
  const related: Related[] = []
  const possible: Match[] = []
  const skipped = new Set<string>()
  names.forEach((label, index) => {
    const base = { index, found: label.name, mayContain: !!label.mayContain }
    const fromEntry = (entry: Entry): Match => ({ ...base, id: entry.id, name: entry.name, family: entry.family, kind: entry.kind, reason: entry.reason, source: entry.source, onYourList: added.has(entry.id) })
    const fromTerm = (term: string): Match => ({ ...base, id: termId(term), name: term, family: '', kind: 'term', reason: 'A term you added.', onYourList: true })
    const lookups = forms(label.name)
    const keys = lookups.map(nameKey)
    const found = new Map<string, Match>()
    // Links from listed names, and from the wider rules.
    const links = new Map<string, Related>()
    const ruled = new Map<string, { word: string, link: Related }>()
    // Listed names found in this one, checked or not.
    const known: Entry[] = []

    for (const term of terms) {
      if (keys.includes(term.key)) found.set(termId(term.term), fromTerm(term.term))
    }
    for (const key of keys) {
      const entry = byKey.get(key)
      if (!entry) continue
      known.push(entry)
      if (!watched.has(entry)) {
        skipped.add(entry.name)
        continue
      }
      const linked = added.has(entry.id) ? [] : linksOf(entry.id)
      if (!linked.length) found.set(entry.id, fromEntry(entry))
      for (const { relation, to } of linked) {
        links.set(`${relation.id} ${entry.id}`, { ...fromEntry(entry), id: `${relation.id} ${entry.id}`, reason: relation.reason, source: relation.source, onYourList: true, to })
      }
    }
    // A rule must not repeat what a listed name already covers, but one listed part must
    // not hide another name run into it.
    const knownWords = new Set(lookups.filter(lookup => byKey.has(nameKey(lookup)) || terms.some(term => term.key === nameKey(lookup))).flatMap(wordsOf))
    // The whole name is listed, so there is nothing more to guess at.
    const whole = byKey.has(keys[0] ?? '')
    if (!whole) {
      for (const rule of catalog.rules) {
        for (const words of lookups.map(wordsOf)) {
          // "Paraben free" names what is not there.
          if (words.includes('free')) continue
          const word = rule.wordEnds !== undefined ? words.find(word => !knownWords.has(word) && word.endsWith(rule.wordEnds!))
            : words.slice(0, 1).find(word => !knownWords.has(word) && rule.firstWords?.some(first => nameKey(first) === word))
          if (!word) continue
          const relation = relationById.get(rule.relation)!
          const members = [...new Set([...relation.between, ...relation.and])]
          // The person's choice about a plant covers its other extracts too, and the page says
          // what it left out. Other families are judged name by name.
          const samePlant = rule.firstWords ? members.filter(id => namesOf(entryById.get(id)!).some(name => isSamePlant(wordsOf(name), words))) : []
          if (samePlant.some(id => muted.has(id))) {
            skipped.add(label.name)
            continue
          }
          const from = { ...base, id: rule.id, name: label.name, family: rule.family, kind: 'allergen' as const, reason: rule.reason, source: rule.source }
          const plant = namesFrom(samePlant)
          if (plant.length) {
            found.set(rule.id, { ...from, name: plant.join(', '), reason: `Looks like another form of ${plant.join(', ')}, which is on your list.`, onYourList: true })
            continue
          }
          const to = namesFrom(members)
          ruled.set(rule.id, { word, link: { ...from, onYourList: to.length > 0, to } })
        }
      }
    }
    matches.push(...found.values())

    const kept = new Set(label.kept)
    const possibly = ({ name, entry }: Candidate): Match => (entry ? { ...fromEntry(entry), name } : fromTerm(name))
    // Parts already matched with the person's list. A term inside one, such as "Shea" in
    // "Shea Butter", is not asked about again.
    const yours = lookups.filter(lookup => {
      const key = nameKey(lookup)
      return terms.some(term => term.key === key) || added.has(byKey.get(key)?.id ?? '')
    }).map(wordsOf)
    const labelWords = lookups.map(wordsOf).filter(words => !words.includes('free'))
    const inside = new Map<string, Match>()
    for (const candidate of candidates) {
      if (kept.has(candidate.id) || inside.has(candidate.id)) continue
      // A term is looked for in a listed name too: "Rosa" in "Rosa Damascena Flower Oil".
      if (candidate.entry ? whole || known.includes(candidate.entry) || candidate.key.length < 5 : candidate.key.length < 3) continue
      if (!candidate.entry && yours.some(words => holds(words, candidate.words))) continue
      if (candidate.words.length && labelWords.some(words => holds(words, candidate.words))) inside.set(candidate.id, { ...possibly(candidate), inside: true })
    }
    possible.push(...inside.values())
    related.push(...links.values())
    if (whole) return
    // Each part is looked at by itself: "Parfum (Linalol)" is not settled by knowing Parfum.
    const near = new Map<string, Match>()
    for (const lookup of lookups) {
      const key = nameKey(lookup)
      if (byKey.has(key) || terms.some(term => term.key === key)) continue
      let best: { edits: number, candidate: Candidate } | undefined
      for (const candidate of candidates) {
        if (kept.has(candidate.id) || found.has(candidate.id) || inside.has(candidate.id) || (candidate.entry && known.includes(candidate.entry))) continue
        const limit = allowedEdits(candidate.key.length, !candidate.entry)
        if (!limit || Math.abs(candidate.key.length - key.length) > limit) continue
        const edits = distance(key, candidate.key, limit)
        // On a tie, what is on the person's list matters most.
        if (edits <= limit && (!best || edits < best.edits || (edits === best.edits && candidate.yours && !best.candidate.yours))) best = { edits, candidate }
      }
      if (best && !near.has(best.candidate.id)) near.set(best.candidate.id, { ...possibly(best.candidate), part: lookup })
    }
    possible.push(...near.values())
    // "Metylparaben" looks like a paraben, but the misreading has to be settled first.
    const doubtful = new Set([...near.values()].flatMap(match => wordsOf(match.part!)))
    for (const { word, link } of ruled.values()) if (!doubtful.has(word)) related.push(link)
  })
  // The person's own list comes first; otherwise label order.
  const yoursFirst = (a: Match, b: Match) => Number(b.onYourList) - Number(a.onYourList) || a.index - b.index
  matches.sort(yoursFirst)
  related.sort(yoursFirst)
  possible.sort(yoursFirst)
  return { matches, related, possible, skipped: [...skipped] }
}
