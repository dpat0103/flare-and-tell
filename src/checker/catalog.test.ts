import { expect, test } from 'vitest'
import { catalog, nameKey, namesOf, type Source } from './catalog'

test('every entry is complete and belongs to a listed family', () => {
  const families = new Set(catalog.families.map(family => family.id))
  for (const entry of catalog.entries) {
    for (const value of [entry.id, entry.name, entry.reason, entry.source.title, entry.source.section, entry.reviewed]) {
      expect(value, entry.id).toBeTruthy()
    }
    expect(entry.source.url, entry.id).toMatch(/^https:\/\//)
    expect(entry.reviewed, entry.id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(families.has(entry.family), entry.id).toBe(true)
    expect(['allergen', 'irritant'], entry.id).toContain(entry.kind)
  }
  expect(catalog.version).toBeTruthy()
})

test('covers every listed family', () => {
  for (const family of catalog.families) {
    expect(catalog.entries.some(entry => entry.family === family.id), family.name).toBe(true)
  }
})

test('no id or name is claimed by two entries', () => {
  const ids = catalog.entries.map(entry => entry.id)
  expect(new Set(ids).size).toBe(ids.length)
  const claimed = new Map<string, string>()
  for (const entry of catalog.entries) {
    for (const name of namesOf(entry)) {
      expect(claimed.get(nameKey(name)), name).toBeUndefined()
      claimed.set(nameKey(name), entry.id)
    }
  }
})

test('every related link has a source, a review date and known entries', () => {
  const ids = new Set(catalog.entries.map(entry => entry.id))
  const problems = (link: { reason?: string, source?: Partial<Source>, reviewed?: string }) => [
    ...(link.reason ? [] : ['reason']),
    ...(link.source?.title && link.source.section && link.source.url?.startsWith('https://') ? [] : ['source']),
    ...(/^\d{4}-\d{2}-\d{2}$/.test(link.reviewed ?? '') ? [] : ['review date']),
  ]
  for (const link of [...catalog.relations, ...catalog.rules]) expect(problems(link), link.id).toEqual([])
  expect(problems({ reason: 'x' })).toEqual(['source', 'review date'])
  for (const relation of catalog.relations) {
    expect(relation.between.length && relation.and.length, relation.id).toBeTruthy()
    for (const id of [...relation.between, ...relation.and]) expect(ids.has(id), `${relation.id}: ${id}`).toBe(true)
  }
  const relations = new Set(catalog.relations.map(relation => relation.id))
  for (const rule of catalog.rules) expect(relations.has(rule.relation), rule.id).toBe(true)
})
