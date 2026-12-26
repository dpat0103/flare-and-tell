import { expect, test } from 'vitest'
import { catalog, nameKey, namesOf } from './catalog'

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
