import { expect, test } from 'vitest'
import { readPanel } from '../scanner/ingredients'
import { toLabel, toSaved } from '../scanner/label'
import type { Product } from './product'
import { searchProducts } from './search'

function product(id: string, text: string, confirmed = true): Product {
  const label = toSaved(toLabel(readPanel([{ text }]), 'text', text))
  return { id, name: id, brand: '', type: 'skincare', size: '', claims: '', status: 'using', medicated: false, added: '2026-12-01', checked: '2026-12-01', label: { ...label, confirmed } }
}

const cabinet = [
  product('cream', 'Water, Methylisothiazolinone'), product('wash', 'Water, MIT (Methylisothiazolinone), Mica'), product('gel', 'Water, Glycerin'),
  product('blurry', 'Water, Methylisothiazolin0ne'), product('open', 'Water, Squalane', false),
]
const ids = (query: string) => {
  const found = searchProducts(cabinet, query)
  return found && [found.listed.map(hit => hit.product.id), found.maybe.map(hit => hit.product.id), found.unsure.map(({ id }) => id)]
}

test('finds a cataloged ingredient by any of its names, with the label’s own wording', () => {
  expect(ids('MIT')).toEqual([['cream', 'wash'], ['blurry'], ['open']])
  const found = searchProducts(cabinet, 'mit')!
  expect(found.listed.map(hit => hit.names)).toEqual([['Methylisothiazolinone'], ['MIT (Methylisothiazolinone)']])
  expect(found.key).toBe('entry:mi')
})

test('finds part of a name, and names the catalog does not have', () => {
  expect(ids('glyc')).toEqual([['gel'], [], ['open']])
  expect(ids('squalane')).toEqual([['open'], [], []])
  expect(searchProducts(cabinet, 'Squalane')!.key).toBe('term:squalane')
})

test('waits for enough letters to look for', () => {
  expect([ids('gl'), ids('  '), ids('--- ')]).toEqual([undefined, undefined, undefined])
})
