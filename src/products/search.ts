import { catalog, nameKey } from '../checker/catalog'
import { matchLabel } from '../checker/match'
import { addTerm, emptySaved, entryKey } from '../list/list'
import { fromSaved, isFullyChecked } from '../scanner/label'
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
  listed: Hit[]
  // Names that may be the same: a near miss, or one with it inside.
  maybe: Hit[]
  // Not found, but the list is incomplete or not confirmed, so it may be in them.
  unsure: Product[]
}

export const MIN_SEARCH = 3

// Finds a name in the saved labels. A cataloged name also finds all its other names, exactly
// as a label check does; part of a name finds the labels that spell it out.
export function searchProducts(products: Product[], query: string): Search | undefined {
  const wanted = nameKey(query)
  const target = addTerm(emptySaved, query)
  if (!target || wanted.length < MIN_SEARCH) return
  const result: Search = { name: target.added, key: target.key, listed: [], maybe: [], unsure: [] }
  for (const product of products) {
    const label = fromSaved(product.label)
    const { matches, possible, related, skipped } = matchLabel(label.items, catalog, target.list)
    const named = new Set(matches.filter(match => match.onYourList).map(match => match.index))
    const spelled = label.items.filter((item, at) => named.has(at) || nameKey(item.name).includes(wanted))
    const near = possible.filter(match => match.id === target.key || entryKey(match.id) === target.key)
    if (spelled.length) result.listed.push({ product, names: unique(spelled.map(item => item.name)) })
    else if (near.length) result.maybe.push({ product, names: unique(near.map(match => match.found)) })
    // Possible matches with something else are no reason to doubt this answer.
    else if (!isFullyChecked(label, { matches, related, skipped, possible: [] })) result.unsure.push(product)
  }
  return result
}

const unique = (names: string[]) => [...new Set(names)]
