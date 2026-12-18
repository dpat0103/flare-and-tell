import { describe, expect, it } from 'vitest'
import { readIngredients, watchedIngredients } from './ingredients'

describe('cosmetic label prototype', () => {
  it('keeps wrapped names and commas inside nested ingredient details together', () => {
    expect(readIngredients('INGREDIENTS: Water, Botanical Blend (Leaf (A, B), Root),\nSodium\nCitrate.'))
      .toEqual(['Water', 'Botanical Blend (Leaf (A, B), Root)', 'Sodium Citrate'])
  })

  it.each(['', 'Ingredients:', 'Water,', 'Water, (Lanolin', 'Water), Lanolin'])(
    'asks for review of a missing or malformed panel (%s)',
    text => expect(readIngredients(text)).toBeUndefined(),
  )

  it('matches whole names and keeps the spelling shown on the package', () => {
    const names = ['Methylchloroisothiazolinone', 'Sodium Citrate', 'Fragrance']
    expect(watchedIngredients(names, 'methylisothiazolinone, sodium   citrate\nLimonene'))
      .toEqual(['Sodium Citrate'])
  })
})
