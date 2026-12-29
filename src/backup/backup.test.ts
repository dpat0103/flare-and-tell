import { expect, test } from 'vitest'
import { emptySaved } from '../list/list'
import type { Product } from '../products/product'
import { readPanel } from '../scanner/ingredients'
import { toLabel, toSaved } from '../scanner/label'
import { backupText, mergeLists, readBackup } from './backup'

const list = { added: ['lanolin'], terms: ['Shea Butter'], muted: ['fragrance'], details: { 'entry:lanolin': { origin: 'patch-test' as const, date: '2026-11-02' } } }

function product(id: string, text = 'Water, Lanolin'): Product {
  return {
    id, name: 'Calmleaf Daily Cream', brand: 'Calmleaf', type: 'skincare', size: '', claims: '', status: 'using', medicated: false, added: '2026-12-01', checked: '2026-12-01',
    label: JSON.parse(JSON.stringify(toSaved(toLabel(readPanel([{ text }]), 'text', text)))),
  }
}

const problem = (text: string) => (readBackup(text) as { problem?: string }).problem

test('reads back what it writes', () => {
  const products = [product('a'), product('b', 'Water, Glycerin')]
  expect(readBackup(backupText({ list, products }))).toEqual({ list, products })
})

test('holds only the part that could be read, and says which', () => {
  expect(readBackup(backupText({ list }))).toEqual({ list })
  expect(readBackup(backupText({ products: [product('a')] }))).toEqual({ products: [product('a')] })
})

test('carries reactions, also on their own, and leaves them out of a file that has none', () => {
  const reactions = [{ id: 'r', began: '2026-03-04' }, { id: 's', began: '2026-06-01', ended: '2026-06-05' }]
  expect(readBackup(backupText({ list, products: [product('a')], reactions }))).toEqual({ list, products: [product('a')], reactions })
  expect(readBackup(backupText({ reactions }))).toEqual({ reactions })
  for (const version of [1, 2]) {
    expect(readBackup(JSON.stringify({ format: 'flare-and-tell-backup', version, list, products: [] }))).toEqual({ list, products: [] })
  }
})

test('still reads the list backups made before products, and leaves products out', () => {
  const fields = { format: 'flare-and-tell-list', added: ['lanolin'], terms: ['Shea Butter'], muted: ['fragrance'] }
  expect(readBackup(JSON.stringify({ ...fields, version: 1 }))).toEqual({ list: { ...list, details: {} } })
  expect(readBackup(JSON.stringify({ ...fields, version: 2, details: list.details }))).toEqual({ list })
})

test('carries the history of a product, even one that cannot be read, and reads files from before it', () => {
  const products = [{ ...product('a'), history: { past: [{ id: 'x', to: '2026-12-01' }] } }, { ...product('b'), history: { past: 'broken' } }]
  expect(readBackup(backupText({ list, products }))).toEqual({ list, products })
  const before = { ...JSON.parse(backupText({ list, products: [product('a')] })), version: 1 }
  expect(readBackup(JSON.stringify(before))).toEqual({ list, products: [product('a')] })
})

test('rejects other files with a clear reason', () => {
  for (const text of ['not json', 'null', '{}', '']) expect(problem(text)).toMatch(/not a Flare & Tell backup/)
  expect(problem('{"version":1,"events":[],"questions":[]}')).toMatch(/earlier journal/)
})

test('rejects the whole file when any part of it cannot be read', () => {
  const good = JSON.parse(backupText({ list, products: [product('a')] }))
  for (const bad of [
    { ...good, version: 4 }, { ...good, reactions: {} }, { ...good, reactions: [{ id: 'r', began: 'spring' }] },
    { ...good, reactions: [{ id: 'r', began: '2026-03-04' }, { id: 'r', began: '2026-06-01' }] }, { format: good.format, version: 1 }, { ...good, list: null }, { ...good, list: { ...list, added: ['nothing'] } }, { ...good, products: {} },
    { ...good, products: [good.products[0], { ...good.products[0], id: 'b', status: 'gone' }] }, { ...good, products: [good.products[0], good.products[0]] },
    { ...list, format: 'flare-and-tell-list', version: 3 },
  ]) expect(problem(JSON.stringify(bad)), JSON.stringify(bad).slice(0, 80)).toMatch(/Nothing was changed/)
})

test('adds what is missing, keeps the details that are here, and prefers checking over tolerating', () => {
  const here = { added: ['fragrance'], terms: ['shea butter'], muted: ['linalool'], details: { 'entry:fragrance': { notes: 'Here' } } }
  const file = { ...list, added: ['lanolin', 'linalool', 'fragrance'], muted: ['limonene'], details: { ...list.details, 'entry:fragrance': { notes: 'File' } } }
  expect(mergeLists(here, file)).toEqual({
    added: ['fragrance', 'lanolin', 'linalool'], terms: ['shea butter'], muted: ['limonene'],
    details: { ...list.details, 'entry:fragrance': { notes: 'Here' } },
  })
  expect(mergeLists(emptySaved, list)).toEqual(list)
  // Tolerated in the file, checked here.
  expect(mergeLists(here, list).muted).toEqual(['linalool'])
})
