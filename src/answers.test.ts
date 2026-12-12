import { expect, it } from 'vitest'
import { answers, searchAnswers } from './answers'

it('matches local aliases, normalizes punctuation and distinguishes empty from missing', () => {
  for (const [query, title] of Object.entries({
    'What is a PATCH-test?': 'Patch testing', 'AD': 'Eczema and atopic dermatitis',
    'flare-up': 'Flares', moisturiser: 'Emollients', diary: 'What to record',
    appointment: 'Visit preparation', 'contact rash': 'Contact dermatitis', topicals: 'Topical treatments',
  })) expect(searchAnswers(query).map(item => item.title)).toContain(title)
  expect(searchAnswers('  ')).toEqual(answers)
  expect(searchAnswers('unknown fictional term')).toEqual([])
  expect(searchAnswers('!?')).toEqual([])
  for (const answer of answers) {
    const url = new URL(answer.url)
    expect(url.protocol).toBe('https:')
    expect(['medlineplus.gov', 'www.aad.org', 'www.nhs.uk', 'nationaleczema.org']).toContain(url.host)
    expect(url.search + url.hash).toBe('')
  }
})
