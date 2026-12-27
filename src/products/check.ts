import { catalog } from '../checker/catalog'
import { matchLabel, type Matches } from '../checker/match'
import type { SavedList } from '../list/list'
import { fromSaved, isFullyChecked } from '../scanner/label'
import type { Product } from './product'

export interface ProductCheck extends Matches {
  // Nothing about the list is in doubt, so finding nothing means something.
  full: boolean
  // Found on the person's own list. Only these count across products (ADR 0007).
  yours: Matches['matches']
  relatedToYours: Matches['related']
}

// Always worked out afresh, so an old result can never look current.
export function checkProduct(product: Product, list: SavedList): ProductCheck {
  const label = fromSaved(product.label)
  const found = matchLabel(label.items, catalog, list)
  return {
    ...found,
    full: isFullyChecked(label, found),
    yours: found.matches.filter(match => match.onYourList),
    relatedToYours: found.related.filter(match => match.onYourList),
  }
}
