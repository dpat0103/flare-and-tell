import { expect, test } from 'vitest'
import { emptySaved, type SavedList } from '../list/list'
import { readPanel } from '../scanner/ingredients'
import { toLabel, toSaved } from '../scanner/label'
import { checkProduct } from './check'
import { validProduct, type Product } from './product'

function product(text: string, change: Partial<Product['label']> = {}): Product {
  const label = toSaved(toLabel(readPanel([{ text }]), 'text', text))
  return {
    id: 'a', name: 'Calmleaf Daily Cream', brand: 'Calmleaf', type: 'skincare', size: '50 ml', claims: 'Fragrance free',
    status: 'using', medicated: false, added: '2026-12-01', checked: '2026-12-01', label: { ...label, confirmed: true, ...change },
  }
}

const list: SavedList = { ...emptySaved, added: ['lanolin'] }

test('reads back a product as it was saved, original text and corrections included', () => {
  const saved = product('Ingredients: Water, Lanol1n')
  saved.label.items[1]!.name = 'Lanolin'
  const read = validProduct(structuredClone(saved))
  expect(read).toEqual(saved)
  expect([read?.label.original, read?.label.items[1]?.name]).toEqual(['Ingredients: Water, Lanol1n', 'Lanolin'])
  expect(validProduct(JSON.parse(JSON.stringify(saved)))).toEqual(JSON.parse(JSON.stringify(saved)))
})

test('refuses a product with anything missing or unexpected', () => {
  const good = product('Water, Glycerin')
  for (const bad of [null, {}, { ...good, id: '' }, { ...good, name: ' ' }, { ...good, type: 'toString' }, { ...good, status: 'gone' },
    { ...good, added: '1 May' }, { ...good, medicated: 'no' }, { ...good, label: undefined }, { ...good, label: { ...good.label, confirmed: undefined } },
    { ...good, label: { ...good.label, items: [{ name: 'Water' }] } }, { ...good, label: { ...good.label, unread: 'some' } }]) {
    expect(validProduct(bad), JSON.stringify(bad)).toBeUndefined()
  }
})

test('works a result out from the list as it is now', () => {
  const cream = product('Water, Lanolin, Parfum')
  expect(checkProduct(cream, emptySaved).yours).toEqual([])
  const now = checkProduct(cream, list)
  // A common allergen that is not on the list does not count across products.
  expect([now.full, now.yours.map(match => match.found)]).toEqual([true, ['Lanolin']])
})

test('never calls an unconfirmed or incomplete product fully checked', () => {
  expect(checkProduct(product('Water, Glycerin'), list).full).toBe(true)
  expect(checkProduct(product('Water, Glycerin', { confirmed: false }), list).full).toBe(false)
  expect(checkProduct(product('Water, Glycerin', { unread: 'active' }), list).full).toBe(false)
  expect(checkProduct(product('Water, Glycerin', { items: [] }), list).full).toBe(false)
  // A confirmed product is in doubt again when a new entry may be a misreading in it.
  expect(checkProduct(product('Water, Shea Buttcr'), { ...list, terms: ['Shea Butter'] }).full).toBe(false)
})
