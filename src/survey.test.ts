import { expect, it } from 'vitest'
import { survey, validateSurvey } from './survey'

it('reconciles the eczema row of Table 1 and the age rows of Table 3 in each brief', () => {
  expect(survey.groups.map(group => [group.total, ...group.ages].map(row =>
    [row.age, row.estimate, row.low, row.high]))).toEqual([
    [['Adults 18+', 7.7, 7.3, 8.0], ['18–44', 9.1, 8.4, 9.7], ['45–64', 6.8, 6.3, 7.4],
      ['65–74', 6.3, 5.6, 7.1], ['75+', 5.6, 4.9, 6.4]],
    [['Children 0–17', 12.7, 11.9, 13.6], ['0–5', 12.7, 11.2, 14.4],
      ['6–11', 14, 12.4, 15.6], ['12–17', 11.6, 10.3, 12.9]],
  ])
})

it('rejects misaligned, incomplete or impossible replacements', () => {
  for (const patch of [{ year: 2025 }, { unit: 'count' }, { published: '2024-01-08' }, { groups: [] }]) {
    expect(() => validateSurvey({ ...survey, ...patch })).toThrow()
  }
  for (const patch of [{ brief: 546 }, { url: 'https://example.org/' }, { ages: [] }]) {
    const copy = structuredClone(survey)
    Object.assign(copy.groups[0]!, patch)
    expect(() => validateSurvey(copy)).toThrow()
  }
  for (const patch of [{ age: '0–17' }, { estimate: null }, { low: -1 }, { low: 9 }, { high: 101 }, { high: 7 }]) {
    const copy = structuredClone(survey)
    Object.assign(copy.groups[0]!.total, patch)
    expect(() => validateSurvey(copy)).toThrow()
  }
  expect(survey.groups[0]!.total.estimate).toBe(7.7)
})
