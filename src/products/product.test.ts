import { expect, test } from 'vitest'
import { emptySaved, entryKey, termKey, type SavedList } from '../list/list'
import { readPanel } from '../scanner/ingredients'
import { toLabel, toSaved } from '../scanner/label'
import { catalog, namesOf, type Catalog } from '../checker/catalog'
import { checkProduct, doubtOf, recheck } from './check'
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

test('says which products contain a new allergen, in the label’s own words', () => {
  const named = (id: string, text: string, change: Partial<Product> = {}, label = {}) => ({ ...product(text, label), id, ...change })
  const cabinet = [
    named('cream', 'Water, Lanolin Alcohol, Parfum'), named('gel', 'Water, Glycerin'), named('soap', 'Water, Glycerin', { type: 'soap' }),
    named('open', 'Water, Glycerin', {}, { confirmed: false }), named('old', 'Water, Glycerin', { status: 'stopped' }), named('scented', 'Water, Linalool'),
  ]
  const now = { ...emptySaved, added: ['linalool', 'lanolin'] }
  const result = recheck(cabinet, now, [entryKey('lanolin')])
  expect(result.affected.map(({ product, found }) => [product.id, found.map(match => match.found)])).toEqual([['cream', ['Lanolin Alcohol']]])
  expect(result.unsure.map(({ product }) => product.id)).toEqual(['open'])
  // The same type, still owned, fully checked, and nothing found from the whole list.
  expect(result.others.map(({ id }) => id)).toEqual(['gel'])
  expect(recheck(cabinet, { ...now, terms: ['Glycerin'] }, [termKey('Glycerin')]).affected).toHaveLength(4)
})

test('does not call a product fully checked when text left out of its list names the allergen', () => {
  const cream = product('Water, Glycerin. May contain: Lanolin')
  expect(cream.label.leftOver).toContain('Lanolin')
  expect(checkProduct(cream, emptySaved).full).toBe(true)
  expect(checkProduct(cream, list)).toMatchObject({ full: false, yours: [], mentions: [{ id: 'lanolin', name: 'Lanolin' }] })
  const result = recheck([cream, { ...product('Water, Lanolin'), id: 'b' }], list, [entryKey('lanolin')])
  expect([result.unsure.length, result.others.length]).toEqual([1, 0])
  expect(doubtOf(cream, checkProduct(cream, list))).toMatch(/may mention Lanolin/)
  expect(checkProduct({ ...cream, label: { ...cream.label, leftOver: 'Dermatologist tested. Free from lanolin and parabens' } }, list).full).toBe(false)
})

test('looks for the person’s list in sentences outside the ingredient list, until it is ruled out', () => {
  const mentions = (leftOver: string, now: SavedList, ruledOut?: string[]) => checkProduct(product('Water, Glycerin', { leftOver, ruledOut }), now).mentions.map(({ name }) => name)
  expect(mentions('May contain traces of lano1in and wool.', list)).toEqual(['Lanolin'])
  expect(mentions('Lanolin free.', list)).toEqual(['Lanolin'])
  expect(mentions('Made with methyl paraben for freshness', { ...emptySaved, added: ['methylparaben'] })).toEqual(['Methylparaben'])
  expect(mentions('May contain: Bronopol.', { ...emptySaved, added: ['formaldehyde'] })[0]).toMatch(/Bronopol \(related to Formaldehyde\)/)
  expect(mentions('Dermatologist tested. Made in a small town for dry skin.', { ...list, terms: ['Shea Butter'] })).toEqual([])
  expect(mentions('Free from lanolin and fragrance.', list, ['lanolin'])).toEqual([])
  const formaldehyde = { ...emptySaved, added: ['formaldehyde'] }
  for (const text of ['Formaldehyde free. May contain: Bronopol.', 'Free of formaldehyde and bronopol']) {
    expect(mentions(text, formaldehyde), text).toHaveLength(2)
    // Ruling out formaldehyde itself leaves what releases it.
    expect(mentions(text, formaldehyde, ['formaldehyde']), text).toEqual([expect.stringMatching(/^bronopol/i)])
  }
  expect(mentions('May contain: Isobutylparaben, Phenylparaben.', { ...emptySaved, added: ['methylparaben'] })).toHaveLength(2)
  expect(mentions('Paraben free. No parabens.', { ...emptySaved, added: ['methylparaben'] })).toEqual([])
  // Already found in the list itself.
  expect(checkProduct(product('Water, Lanolin', { leftOver: 'May contain: Lanolin' }), list).mentions).toEqual([])
  // Ruling one out says nothing about what is added later.
  expect(mentions('Free from lanolin and fragrance.', { ...list, added: ['lanolin', 'fragrance'] }, ['lanolin'])).toHaveLength(1)
})

test('finds every name in the catalog outside the list, alone and in a sentence', () => {
  const mentions = (leftOver: string, added: string[]) => checkProduct(product('Water, Glycerin', { leftOver }), { ...emptySaved, added }).mentions
  for (const entry of catalog.entries) {
    for (const name of namesOf(entry)) {
      for (const text of [`May contain: ${name}.`, `Made with ${name} for freshness`, `Mica/${name}`]) {
        expect(mentions(text, [entry.id]).map(({ id }) => id), text).toContain(entry.id)
      }
    }
  }
  expect(mentions('May contain: Bronopol/Quaternium-15.', ['formaldehyde'])).toHaveLength(2)
  expect(mentions('May contain: 2-Bromo-2-Nitropropane-1,3-Diol.', ['formaldehyde'])).toHaveLength(1)
})

test('checks a product again as it is after an edit', () => {
  const keys = [entryKey('lanolin')]
  const cream = product('Water, Glycerin')
  expect(recheck([cream], list, keys).affected).toHaveLength(0)
  expect(recheck([{ ...cream, label: { ...cream.label, items: [...cream.label.items, { name: 'Lanolin', mayContain: false, checked: true }] } }], list, keys).affected).toHaveLength(1)
})

test('shows a related ingredient apart from the products that contain the allergen', () => {
  const result = recheck([product('Water, DMDM Hydantoin')], { ...emptySaved, added: ['formaldehyde'] }, [entryKey('formaldehyde')])
  expect([result.affected.length, result.related[0]?.found[0]?.found, result.others.length]).toEqual([0, 'DMDM Hydantoin', 0])
})

test('follows a change to the catalog and to the product', () => {
  const cream = product('Water, Fictional Wool Extract')
  expect(checkProduct(cream, list).yours).toEqual([])
  const later: Catalog = { ...catalog, entries: catalog.entries.map(entry => (entry.id === 'lanolin' ? { ...entry, aliases: [...entry.aliases, 'Fictional Wool Extract'] } : entry)) }
  expect(checkProduct(cream, list, later).yours).toHaveLength(1)
  expect(checkProduct(product('Water, Lanolin'), list).yours).toHaveLength(1)
})
