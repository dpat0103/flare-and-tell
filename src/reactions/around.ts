import type { Product } from '../products/product'
import { inUse, usesOf } from '../products/use'

// How far back to look for products that were started or stopped. This is a choice about what
// to show first, not a medical fact: a contact allergy can begin after years of use, and
// nothing outside the window is ruled out.
export const WINDOW_DAYS = 14

// Works in UTC, where every day has 24 hours, so that daylight saving cannot shift a day.
export function daysBefore(date: string, days: number) {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10)
}

export type Group = 'changed' | 'using' | 'unknown' | 'outside'

// The one group a product belongs to for a reaction that began on `began`. The first rule that
// fits wins, and anything that the recorded dates leave open is unknown.
export function groupOf(product: Pick<Product, 'status' | 'history'>, began: string): Group {
  const uses = usesOf(product)
  if (uses === 'unreadable') return 'unknown'
  const { current, past } = uses
  const all = current ? [current, ...past] : past
  const since = daysBefore(began, WINDOW_DAYS)
  if (all.some(({ from, to }) => [from, to].some(date => date && date >= since && date <= began))) return 'changed'
  if (all.some(use => use.from && use.from < since && (use === current || use.to && use.to > began))) return 'using'
  if (!all.length || inUse(product.status) && !current?.from) return 'unknown'
  if (past.some(({ from, to }) => (from ? !to && from <= began : !to || to >= since))) return 'unknown'
  return 'outside'
}

// Every product, in exactly one group. Alphabetical, because any other order would look like a
// ranking of what to suspect.
export function around(products: Product[], began: string): Record<Group, Product[]> {
  const groups: Record<Group, Product[]> = { changed: [], using: [], unknown: [], outside: [] }
  for (const product of [...products].sort((a, b) => a.name.localeCompare(b.name))) groups[groupOf(product, began)].push(product)
  return groups
}
