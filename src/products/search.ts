import { catalog, nameKey, namesOf } from '../checker/catalog'
import { matchLabel } from '../checker/match'
import { addTerm, emptySaved, entryKey } from '../list/list'
import { fromSaved, isFullyChecked, mentionsOf } from '../scanner/label'
import type { Product } from './product'

export interface Hit {
  product: Product
  // The names on its label, as printed.
  names: string[]
}

export interface Search {
  // What the name would be added to the list as, and its `entryKey` or `termKey`.
  name: string
  key: string
  // The catalog has it, so its other names were looked for too.
  known: boolean
  // For a name the catalog does not have: names in the catalog that include it.
  suggestions: string[]
  listed: Hit[]
  // Names that may be the same: a near miss, or one with it inside. A product can be here and
  // in `listed`, under different names.
  maybe: Hit[]
  // Linked to it, but not the same ingredient.
  related: Hit[]
  // Not found, but the list is incomplete or not confirmed, so it may be in them.
  unsure: Product[]
  // How many products were fully checked and have none of the above.
  without: number
}

export const MIN_SEARCH = 3

// Finds a name in the saved labels. A cataloged name gives what a label check gives, other
// names included. Anything else is looked for as part of a name, by its spelling alone.
export function searchProducts(products: Product[], query: string): Search | undefined {
  const wanted = nameKey(query)
  const target = addTerm(emptySaved, query)
  if (!target || wanted.length < MIN_SEARCH) return
  const known = target.list.added.length > 0
  const result: Search = {
    name: target.added, key: target.key, known, listed: [], maybe: [], related: [], unsure: [], without: 0,
    suggestions: known ? [] : catalog.entries.filter(entry => namesOf(entry).some(name => nameKey(name).includes(wanted))).slice(0, 5).map(entry => entry.name),
  }
  for (const product of products) {
    const label = fromSaved(product.label)
    const { matches, possible, related, skipped } = matchLabel(label.items, catalog, target.list)
    const named = new Set(matches.filter(match => match.onYourList).map(match => match.index))
    const listed = label.items.filter((item, at) => named.has(at) || (!known && nameKey(item.name).includes(wanted)))
    const near = possible.filter(match => (match.id === target.key || entryKey(match.id) === target.key) && !listed.includes(label.items[match.index]!))
    const linked = related.filter(match => match.onYourList)
    if (listed.length) result.listed.push({ product, names: unique(listed.map(item => item.name)) })
    if (near.length) result.maybe.push({ product, names: unique(near.map(match => match.found)) })
    if (linked.length) result.related.push({ product, names: unique(linked.map(match => match.found)) })
    if (listed.length || near.length) continue
    // Possible matches with something else are no reason to doubt this answer.
    const outside = !known && [label.before, label.leftOver, label.otherList].some(text => text && nameKey(text).includes(wanted))
    if (outside || mentionsOf(label, target.list, matches).length || !isFullyChecked(label, { matches, related, skipped, possible: [] })) result.unsure.push(product)
    else if (!linked.length) result.without++
  }
  return result
}

const unique = (names: string[]) => [...new Set(names)]
