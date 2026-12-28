import { catalog, type Catalog } from '../checker/catalog'
import { matchLabel, type Match, type Matches } from '../checker/match'
import { entryKey, termKey, type SavedList } from '../list/list'
import { fromSaved, isFullyChecked, mentionDoubt, mentionsOf, type Mention } from '../scanner/label'
import type { Product } from './product'

export interface ProductCheck extends Matches {
  // Nothing about the list is in doubt, so finding nothing means something.
  full: boolean
  // Found on the person's own list. Only these count across products (ADR 0007).
  yours: Matches['matches']
  relatedToYours: Matches['related']
  // Names from the list in label text that was never part of the check.
  mentions: Mention[]
}

// Always worked out afresh, so an old result can never look current.
export function checkProduct(product: Product, list: SavedList, against: Catalog = catalog): ProductCheck {
  const label = fromSaved(product.label)
  const found = matchLabel(label.items, against, list)
  const mentions = mentionsOf(label, list, found.matches)
  return {
    ...found,
    mentions,
    full: !mentions.length && isFullyChecked(label, found),
    yours: found.matches.filter(match => match.onYourList),
    relatedToYours: found.related.filter(match => match.onYourList),
  }
}

// Why a product could not be fully checked.
export function doubtOf({ label }: Product, check: ProductCheck) {
  if (!label.items.length) return 'The ingredient list is empty.'
  if (label.unread) return label.unread === 'active' ? 'Its active ingredients have not been added.' : 'Part of the label is missing.'
  if (label.items.some(item => !item.checked)) return 'Some names were hard to read.'
  if (check.possible.length) return `Possible match to settle: ${check.possible.map(match => `${match.found} (${match.name})`).join(', ')}.`
  if (!label.confirmed) return 'The list is not confirmed.'
  return mentionDoubt(check.mentions)
}

export interface Recheck {
  // Products that contain what was added, with the label's own words.
  affected: { product: Product, found: Match[], check: ProductCheck }[]
  // Products with something linked to it, which is never counted as a match.
  related: { product: Product, found: Match[] }[]
  // Not affected as far as the app can tell, but it could not check them in full.
  unsure: { product: Product, check: ProductCheck }[]
  // Owned products of an affected type, fully checked, with nothing found from the whole list.
  others: Product[]
}

// Checks every product for the list entries in `keys` alone, and also against the whole list
// to know which products are in doubt.
export function recheck(products: Product[], list: SavedList, keys: string[]): Recheck {
  const only = { ...list, added: list.added.filter(id => keys.includes(entryKey(id))), terms: list.terms.filter(term => keys.includes(termKey(term))) }
  const checked = products.map(product => ({ product, check: checkProduct(product, list), added: checkProduct(product, only) }))
  const affected = checked.filter(({ added }) => added.yours.length)
  const rest = checked.filter(({ added }) => !added.yours.length)
  const types = new Set(affected.map(({ product }) => product.type))
  return {
    affected: affected.map(({ product, check, added }) => ({ product, check, found: added.yours })),
    related: rest.filter(({ added }) => added.relatedToYours.length).map(({ product, added }) => ({ product, found: added.relatedToYours })),
    unsure: rest.filter(({ check }) => !check.full).map(({ product, check }) => ({ product, check })),
    others: rest.filter(({ product, check }) => types.has(product.type) && product.status !== 'stopped' && check.full && !check.yours.length && !check.relatedToYours.length)
      .map(({ product }) => product),
  }
}
