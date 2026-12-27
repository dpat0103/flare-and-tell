import { describe, expect, it } from 'vitest'
import { readNames, readPanel } from './ingredients'
import { doubtsOf, toLabel } from './label'

const names = (text: string) => readPanel(text.split('\n').map(line => ({ text: line }))).ingredients.map(item => item.name)

describe('readPanel', () => {
  it('reads the list after the heading and stops at the next section', () => {
    expect(names('Calmleaf Daily Cream\nINGREDIENTS: Water (Aqua), Glycerin, Cetearyl Alcohol.\nDirections: Apply twice daily.'))
      .toEqual(['Water (Aqua)', 'Glycerin', 'Cetearyl Alcohol'])
  })

  it('stops at a section heading even without a full stop', () => {
    expect(names('Ingredients: Water, Glycerin, Lanolin\nWarnings: For external use only'))
      .toEqual(['Water', 'Glycerin', 'Lanolin'])
  })

  it('rejoins names broken across lines', () => {
    expect(names('Ingredients: Water, Methyl-\nparaben, PEG-\n100 Stearate, Sodium\nHydroxide.'))
      .toEqual(['Water', 'Methylparaben', 'PEG-100 Stearate', 'Sodium Hydroxide'])
  })

  it('keeps commas inside brackets with their ingredient', () => {
    expect(names('Ingredients: Fragrance (Parfum, Aroma), Iron Oxides [CI 77491, CI 77492], Water.'))
      .toEqual(['Fragrance (Parfum, Aroma)', 'Iron Oxides [CI 77491, CI 77492]', 'Water'])
  })

  it('splits everything when OCR drops a bracket', () => {
    expect(names('Ingredients: Water (Aqua, Glycerin, Lanolin.'))
      .toEqual(['Water (Aqua', 'Glycerin', 'Lanolin'])
  })

  it('does not end the list at decimals or full stops inside brackets', () => {
    expect(names('Ingredients: Water, Salicylic Acid 0.5%, Extract (Leaf. Root), Glycerin.'))
      .toEqual(['Water', 'Salicylic Acid 0.5%', 'Extract (Leaf. Root)', 'Glycerin'])
  })

  it('marks names after "may contain"', () => {
    const { ingredients } = readPanel([{ text: 'Ingredients: Talc, Mica, May Contain: CI 77491, CI 77891.' }])
    expect(ingredients.map(item => [item.name, item.mayContain])).toEqual([['Talc', false], ['Mica', false], ['CI 77491', true], ['CI 77891', true]])
  })

  it('drops footnote marks', () => {
    expect(names('Ingredients: Aloe Barbadensis Leaf Juice*, Glycerin†. *Organic')).toEqual(['Aloe Barbadensis Leaf Juice', 'Glycerin'])
  })

  it('accepts a pasted list without a heading', () => {
    const panel = readPanel([{ text: 'Water, Glycerin, Lanolin' }])
    expect(panel.heading).toBe(false)
    expect(panel.ingredients.map(item => item.name)).toEqual(['Water', 'Glycerin', 'Lanolin'])
  })

  it('finds nothing in text that is not an ingredient list', () => {
    expect(readPanel([{ text: 'Calmleaf Daily Cream' }, { text: 'Net Wt 50 g' }]).ingredients).toEqual([])
  })

  it('takes the lowest character confidence of each name', () => {
    const text = 'Ingredients: Water, Glycerln'
    const confidence = [...text].map((_, i) => (i === text.length - 2 ? 0.41 : 0.99))
    const { ingredients } = readPanel([{ text, confidence }])
    expect(ingredients.map(item => [item.name, item.confidence])).toEqual([['Water', 0.99], ['Glycerln', 0.41]])
  })

  it('reads the full list when a shorter ingredient mention comes first', () => {
    expect(names('Key Ingredients: Colloidal Oatmeal, Ceramides.\nIngredients: Water, Glycerin, Lanolin.'))
      .toEqual(['Water', 'Glycerin', 'Lanolin'])
    expect(names('Made with gentle ingredients. Ingredients: Water, Glycerin, Lanolin.'))
      .toEqual(['Water', 'Glycerin', 'Lanolin'])
    expect(names('Drug Facts\nActive ingredient Colloidal oatmeal 1%. Purpose Skin protectant\nInactive ingredients Water, Glycerin, Petrolatum, Dimethicone'))
      .toEqual(['Water', 'Glycerin', 'Petrolatum', 'Dimethicone'])
  })

  it('ends the list at a full stop when OCR drops a bracket', () => {
    expect(names('Ingredients: Water (Aqua, Glycerin, Lanolin. *Organic. Made with care'))
      .toEqual(['Water (Aqua', 'Glycerin', 'Lanolin'])
    expect(names('Ingredients: Water (Aqua)), Glycerin (Glycerol, Lanolin.'))
      .toEqual(['Water (Aqua))', 'Glycerin (Glycerol', 'Lanolin'])
  })

  it('keeps full stops that belong to a name', () => {
    expect(names("Ingredients: Water, St. John's Wort Extract, C.I. 77491, Rosa sp. Oil, Glycerin."))
      .toEqual(['Water', "St. John's Wort Extract", 'C.I. 77491', 'Rosa sp. Oil', 'Glycerin'])
  })

  it('accepts short lists, other separators and one name per line without a heading', () => {
    expect(names('Water, Glycerin')).toEqual(['Water', 'Glycerin'])
    expect(names('Water; Glycerin; Lanolin')).toEqual(['Water', 'Glycerin', 'Lanolin'])
    expect(names('Water\nGlycerin\nLanolin')).toEqual(['Water', 'Glycerin', 'Lanolin'])
    expect(names('Ingredients:\nWater\nGlycerin')).toEqual(['Water', 'Glycerin'])
    expect(names('Calmleaf Daily Cream\nWater, Glycerin, Lanolin')).toEqual(['Water', 'Glycerin', 'Lanolin'])
    expect(names('Water')).toEqual([])
  })

  it('reads bracketed and combined may-contain markers', () => {
    const read = (text: string) => readPanel([{ text }]).ingredients.map(item => [item.name, item.mayContain])
    expect(read('Ingredients: Talc, Mica, [+/-: CI 77891, CI 77491].'))
      .toEqual([['Talc', false], ['Mica', false], ['CI 77891', true], ['CI 77491', true]])
    expect(read('Ingredients: Talc, [+/- (May Contain): CI 77891, CI 77491]'))
      .toEqual([['Talc', false], ['CI 77891', true], ['CI 77491', true]])
    expect(read('Ingredients: Talc, May contain (+/-): CI 77891'))
      .toEqual([['Talc', false], ['CI 77891', true]])
  })

  it('does not join a line to a "+/-" marker or keep a stray dash', () => {
    expect(names('Ingredients: Talc, Lanolin, +/-\nmica, Sodium Benzoate -')).toEqual(['Talc', 'Lanolin', 'mica', 'Sodium Benzoate'])
  })

  it('keeps commas that number positions inside a chemical name', () => {
    expect(names('Ingredients: Water, 2-Bromo-2-Nitropropane-1,3-Diol, Toluene-2,5-Diamine, 1,2-Hexanediol, Glycerin.'))
      .toEqual(['Water', '2-Bromo-2-Nitropropane-1,3-Diol', 'Toluene-2,5-Diamine', '1,2-Hexanediol', 'Glycerin'])
    expect(names("Ingredients: 2,4,5-Trimethylaniline, N,N-Bis(2-Hydroxyethyl)-p-Phenylenediamine Sulfate, Water"))
      .toEqual(['2,4,5-Trimethylaniline', 'N,N-Bis(2-Hydroxyethyl)-p-Phenylenediamine Sulfate', 'Water'])
    const list = ['6-Methoxypyridine-2,3-Diamine HCl', 'Imidazolidine-2,4-Dione', '1,3-Dimethylol-5,5-Dimethylhydantoin']
    expect(names(`Ingredients: ${list.join(', ')}`)).toEqual(list)
    expect(names('1,2-Hexanediol\nWater\nGlycerin')).toEqual(['1,2-Hexanediol', 'Water', 'Glycerin'])
  })

  it('keeps such a name whole when it wraps after the comma', () => {
    expect(names('Ingredients: Water, 2-Bromo-2-Nitropropane-1,\n3-Diol, 1,\n2-Hexanediol, Glycerin.'))
      .toEqual(['Water', '2-Bromo-2-Nitropropane-1,3-Diol', '1,2-Hexanediol', 'Glycerin'])
    expect(names('Ingredients: 5-Bromo-5-Nitro-1,\n3-Dioxane, Hydroxyethyl-3,\n4-Methylenedioxyaniline HCl, N,\nN-Bis(2-Hydroxyethyl)-p-Phenylenediamine Sulfate'))
      .toEqual(['5-Bromo-5-Nitro-1,3-Dioxane', 'Hydroxyethyl-3,4-Methylenedioxyaniline HCl', 'N,N-Bis(2-Hydroxyethyl)-p-Phenylenediamine Sulfate'])
  })

  it('still splits after a name that ends in a number', () => {
    expect(names('Ingredients: Water,Ceteareth-20,1,2-Hexanediol,Steareth-2,3-O-Ethyl Ascorbic Acid,CI 77491,CI 77492'))
      .toEqual(['Water', 'Ceteareth-20', '1,2-Hexanediol', 'Steareth-2', '3-O-Ethyl Ascorbic Acid', 'CI 77491', 'CI 77492'])
    expect(names('Ingredients: Steareth-2, 3-O-Ethyl Ascorbic Acid, Polysorbate 20, 2-Oleamido-1,3-Octadecanediol'))
      .toEqual(['Steareth-2', '3-O-Ethyl Ascorbic Acid', 'Polysorbate 20', '2-Oleamido-1,3-Octadecanediol'])
  })

  it.each([
    ['HC Yellow No. 2', '4-Amino-2-Hydroxytoluene'],
    ['HC Red No. 1', '4-Hydroxypropylamino-3-Nitrophenol'],
    ['Palmitoyl Tripeptide-1', '3-O-Ethyl Ascorbic Acid'],
    ['Copper Tripeptide-1', '1,2-Hexanediol'],
    ['Polyglyceryl-3', '4-Butylresorcinol'],
    ['Polyurethane-1', '1,2-Hexanediol'],
    ['Nonoxynol-9', '10-Hydroxydecanoic Acid'],
    ['Ceramide 3', '3-O-Ethyl Ascorbic Acid'],
    ['PEG-8', '10-Hydroxydecanoic Acid'],
    ['Polybutene-8', '10-Hydroxydecanoic Acid'],
  ])('splits %s from %s, with or without a space', (first, second) => {
    expect(names(`Ingredients: Water,${first},${second},Glycerin`)).toEqual(['Water', first, second, 'Glycerin'])
    expect(names(`Ingredients: Water, ${first}, ${second}, Glycerin`)).toEqual(['Water', first, second, 'Glycerin'])
  })

  it('keeps "and" that is part of a name', () => {
    const list = ['D and C Red No. 33', 'FD & C Yellow No. 5', 'Mono and Diglycerides', 'Hydrolyzed Wheat & Soy Protein', "Disodium 2,2'-Dihydroxybenzophenone"]
    expect(names(`Ingredients: ${list.join(', ')}`)).toEqual(list)
    expect(names('Ingredients: Vitamin D and C12-15 Alkyl Benzoate and Water')).toEqual(['Vitamin D', 'C12-15 Alkyl Benzoate', 'Water'])
  })

  it('separates names joined by "and"', () => {
    expect(names('Ingredients: Water (and) Glycerin(and)Lanolin, Methylchloroisothiazolinone and Methylisothiazolinone, and Fragrance.'))
      .toEqual(['Water', 'Glycerin', 'Lanolin', 'Methylchloroisothiazolinone', 'Methylisothiazolinone', 'Fragrance'])
    expect(names('Ingredients: Fragrance (Parfum and Aroma), Candelilla Wax, Sandalwood Oil'))
      .toEqual(['Fragrance (Parfum and Aroma)', 'Candelilla Wax', 'Sandalwood Oil'])
    expect(names('Soft and gentle')).toEqual([])
  })

  it('keeps confidence and may-contain marks with names around "and" and numbered positions', () => {
    const text = 'Ingredients: Lanolin and Glycerln, May contain: Mica and Toluene-2,5-Diamine'
    const doubtful = [text.indexOf('ln,'), text.lastIndexOf('5')]
    const { ingredients } = readPanel([{ text, confidence: [...text].map((_, i) => (doubtful.includes(i) ? 0.4 : 0.99)) }])
    expect(ingredients.map(item => [item.name, item.confidence, item.mayContain])).toEqual([
      ['Lanolin', 0.99, false], ['Glycerln', 0.4, false], ['Mica', 0.99, true], ['Toluene-2,5-Diamine', 0.4, true],
    ])
  })

  it('says when the active ingredients of a medicine-style label are not in the list', () => {
    const read = (text: string) => {
      const { ingredients, unread } = readPanel(text.split('\n').map(line => ({ text: line })))
      return [ingredients.map(item => item.name), unread]
    }
    expect(read('Active ingredient: Pramoxine Hydrochloride 1%\nInactive ingredients: Water, Glycerin, Petrolatum'))
      .toEqual([['Water', 'Glycerin', 'Petrolatum'], 'active'])
    // More active than inactive ingredients.
    expect(read('ACTIVE INGREDIENTS: Neomycin Sulfate, Bacitracin Zinc, Polymyxin B Sulfate\nIN-\nACTIVE INGREDIENTS: Petrolatum'))
      .toEqual([['Petrolatum'], 'active'])
    // Only half of the panel is in the photo.
    expect(read('Inactive ingredients Water, Glycerin')).toEqual([['Water', 'Glycerin'], 'active'])
    expect(read('Active ingredient: Pramoxine Hydrochloride 1%')).toEqual([['Pramoxine Hydrochloride 1%'], 'other'])
    // A warning that mentions ingredients is not a list.
    const warning = 'Warnings Do not use if allergic to any of the ingredients\n• in the eyes • on large areas'
    const actives = ['Bacitracin zinc', 'Neomycin sulfate', 'Polymyxin B sulfate']
    expect(read(`Drug Facts\nActive ingredients ${actives.join(', ')}\n${warning}`)).toEqual([actives, 'other'])
    expect(read(`Active ingredients ${actives.join(', ')}\n${warning}\nInactive ingredient: White Petrolatum`)).toEqual([['White Petrolatum'], 'active'])
    expect(read(`Active ingredients ${actives.join(', ')}\nWarnings Do not use if allergic to any ingredient in this product.`)).toEqual([actives, 'other'])
    // The inactive list printed first ends where the active one starts.
    expect(read('Inactive ingredients: Water, Lanolin\nActive ingredients: Neomycin, Bacitracin, Lidocaine')).toEqual([['Water', 'Lanolin'], 'active'])
    expect(read('Drug Facts\nWater, Glycerin')).toEqual([['Water', 'Glycerin'], 'active'])
  })

  it.each([
    'Active ingredient: Pramoxine 1%\nNon-active ingredients: Water, Lanolin',
    'Medicinal ingredients: Neomycin Sulfate, Bacitracin, Lidocaine.\nNon-medicinal ingredients: Water, Lanolin',
    'Ingrédient actif : Pramoxine 1%\nIngrédients inactifs : Water, Lanolin',
    'Active: Zinc Oxide 20%\nIngredients: Water, Lanolin',
    'Active: Avobenzone 3%, Homosalate 10%\nInactive: Water, Lanolin',
    'Ingredients: Active: Zinc Oxide 20%; Inactive: Water, Lanolin',
    'Drug Facts Active ingredient Pramoxine 1% Inactive ingredients Water, Lanolin',
    'Nonmedicinal ingredients: Water, Lanolin',
    'Activeingredient: Pramoxine 1%\nInactiveingredients: Water, Lanolin',
    'Active\nIngredient\nPramoxine 1%\nInactive\nIngredients\nWater\nLanolin',
  ])('recognizes another way of printing it: %j', text => {
    const { ingredients, unread } = readPanel(text.split('\n').map(line => ({ text: line })))
    expect([ingredients.map(item => item.name), unread]).toEqual([['Water', 'Lanolin'], 'active'])
  })

  it.each([
    'neomycin or any other ingredient in this product',
    'neomycin or other ingredients • in the eyes • on children',
    'any of the other ingredients • in the eyes • on children',
    'any of the listed ingredients • in the eyes • on children',
    'any of the inactive ingredients • in the eyes • on children',
    'any of the\ningredients • in the eyes • on children',
  ])('does not read a warning as the list: %j', warning => {
    const read = (text: string) => {
      const { ingredients, unread } = readPanel(text.split('\n').map(line => ({ text: line })))
      return [ingredients.map(item => item.name), unread]
    }
    const active = `Active ingredients: Neomycin, Bacitracin\nWarnings Do not use if allergic to ${warning}`
    expect(read(active)).toEqual([['Neomycin', 'Bacitracin'], 'other'])
    expect(read(`${active}\nInactive ingredients: Water`)).toEqual([['Water'], 'active'])
  })

  it.each(['Stop use and ask a doctor if any rash develops', 'Other information discard any unused product'])(
    'finds the inactive list below a line without a full stop: %j', line => {
      const text = `Drug Facts\nActive ingredient Hydrocortisone 1%\nWarnings For external use only\n${line}\nInactive ingredients water, lanolin, glycerin`
      const { ingredients, unread } = readPanel(text.split('\n').map(text => ({ text })))
      expect([ingredients.map(item => item.name), unread]).toEqual([['water', 'lanolin', 'glycerin'], 'active'])
    })

  it.each([
    ['Ingredients: Water, Salicylic Acid (Active Ingredient), Lanolin', ['Water', 'Salicylic Acid (Active Ingredient)', 'Lanolin']],
    ['Ingredients: Water, Zinc Oxide 20% - active ingredient, Lanolin', ['Water', 'Zinc Oxide 20% - active ingredient', 'Lanolin']],
    ['Ingredients: Water, Lanolin. Inactive ingredients may change without notice.', ['Water', 'Lanolin']],
    ['Stay active! Ingredients: Water, Lanolin', ['Water', 'Lanolin']],
    ['Meadow Men Active\nIngredients: Water, Lanolin', ['Water', 'Lanolin']],
    ['Contains no active ingredients. Ingredients: Water, Lanolin', ['Water', 'Lanolin']],
    ['Key Active Ingredients: Retinol.\nIngredients: Water, Retinol', ['Water', 'Retinol']],
  ])('keeps the whole list when "active" is only mentioned: %j', (text, expected) => {
    const { ingredients, unread } = readPanel(text.split('\n').map(line => ({ text: line })))
    expect([ingredients.map(item => item.name), unread]).toEqual([expected, undefined])
  })

  it('treats a cosmetic label as complete', () => {
    expect(readPanel([{ text: 'Rich in active ingredients. Ingredients: Water, Glycerin, Lanolin.' }]))
      .toMatchObject({ ingredients: [{ name: 'Water' }, { name: 'Glycerin' }, { name: 'Lanolin' }] })
    expect(readPanel([{ text: 'Rich in active ingredients. Ingredients: Water, Glycerin, Lanolin.' }]).unread).toBeUndefined()
    expect(readPanel([{ text: 'Key Ingredients: Oatmeal, Ceramides. Ingredients: Water, Glycerin, Lanolin.' }]).unread).toBeUndefined()
    expect(readPanel([{ text: 'Water, Glycerin, Lanolin' }]).unread).toBeUndefined()
    expect(readPanel([{ text: 'Ingredients: Water, Interactive Ingredient Blend, Lanolin' }]).unread).toBeUndefined()
  })

  it('keeps confidence aligned through collapsed spaces, wide characters and joined words', () => {
    const first = 'Ingredients:  𝒢lycerin,  Methyl-'
    const second = 'parabn, Water'
    const score = (text: string, low: number) => [...text].map((_, i) => (i === low ? 0.3 : 0.95))
    const lines = [
      { text: first, confidence: score(first, [...first].indexOf('c')) },
      { text: second, confidence: score(second, [...second].indexOf('n')) },
    ]
    expect(readPanel(lines).ingredients.map(item => [item.name, item.confidence]))
      .toEqual([['𝒢lycerin', 0.3], ['Methylparabn', 0.3], ['Water', 0.95]])
  })
})

it('keeps the text a full stop cut off, and splits at "may contain" with no comma before it', () => {
  const cut = readPanel([{ text: 'Ingredients: Water, Mineral Oil. Parfum, Lanolin' }])
  expect(cut.leftOver).toBe('Parfum, Lanolin')
  expect(readPanel([{ text: 'Ingredients: Water, Glycerin. Directions: apply.' }]).leftOver).toBeUndefined()
  // A heading with no full stop before it cuts nothing off.
  expect(readPanel([{ text: 'Ingredients: Water, Glycerin' }, { text: 'Directions: apply daily' }]).leftOver).toBeUndefined()
  expect(readPanel([{ text: 'Ingredients: Water, Glycerin Made in France' }]).leftOver).toBeUndefined()
  const lines = readPanel([{ text: 'Ingredients: Water, Lanolin' }, { text: 'May contain: CI 77891' }])
  expect(lines.ingredients.map(item => item.name)).toEqual(['Water', 'Lanolin', 'CI 77891'])
})

describe('readNames', () => {
  const all = (text: string) => readNames(text)?.map(item => item.name)

  it('leaves nothing out', () => {
    expect(all('Active ingredients: Avobenzone 3%. Benzocaine 10%')).toEqual(['Avobenzone 3%', 'Benzocaine 10%'])
    expect(all('Zinc Oxide 20%\nMenthol 1%, Titanium\nDioxide 2%')).toEqual(['Zinc Oxide 20%', 'Menthol 1%', 'Titanium Dioxide 2%'])
    expect(all('Pramoxine Hydrochloride')).toEqual(['Pramoxine Hydrochloride'])
  })

  it('refuses text with both of a medicine’s lists', () => {
    expect(all('Active ingredients: Benzocaine 5%\nInactive ingredients: Water, Glycerin')).toBeUndefined()
  })
})

it('keeps what follows a later section when it names ingredients', () => {
  const read = (text: string) => readPanel([{ text }]).leftOver
  expect(read('Ingredients: Water, Glycerin. Made in USA. May contain: Lanolin, Mica')).toBe('May contain: Lanolin, Mica')
  expect(read('Ingredients: Water, Glycerin. Directions: Apply daily.')).toBeUndefined()
})

it('says what another ingredient list on the label named', () => {
  const read = (text: string) => readPanel([{ text }])
  const set = read('Shampoo Ingredients: Water, Lanolin. Conditioner Ingredients: Water, Glycerin, Mica.')
  expect([set.ingredients.map(item => item.name), set.otherList]).toEqual([['Water', 'Glycerin', 'Mica'], 'Lanolin; Conditioner'])
  expect(read('Key Ingredients: Glycerin. Ingredients: Water, Glycerin, Mica.').otherList).toBeUndefined()
})

it('reports text after a section word when the list was still going on', () => {
  const read = (text: string) => readPanel([{ text }]).leftOver
  expect(read('Ingredients: Water, Glycerin, Made in USA Lanolin, Parfum')).toBe('Made in USA Lanolin, Parfum')
  expect(read('Ingredients: Water, Glycerin Directions: Apply daily, then rinse')).toBeUndefined()
})

it('says everything that the other lists on a label named', () => {
  const read = (text: string) => readPanel([{ text }])
  expect(read('Shampoo Ingredients: Water, Mica. Lanolin, Parfum. Conditioner Ingredients: Water, Glycerin, Mica.').otherList).toBe('Lanolin, Parfum. Conditioner')
  expect(read('Shampoo Ingredients: Water, Mica. May contain: Lanolin. Conditioner Ingredients: Water, Glycerin, Mica.').otherList).toContain('Lanolin')
  expect(read('Shampoo Ingredients: Water, Made in USA Lanolin, Parfum. Conditioner Ingredients: Water, Glycerin, Mica.').otherList).toContain('Lanolin, Parfum')
  const kit = read('Moisturizer Ingredients: Water, Lanolin, Parfum. Sunscreen Active ingredients: Zinc Oxide 10%. Inactive ingredients: Water, Glycerin, Mica.')
  expect([kit.ingredients.length, kit.otherList, kit.unreadNames]).toEqual([3, 'Lanolin, Parfum; Sunscreen', ['Zinc Oxide 10%']])
  const twice = read('Day Active ingredients: Avobenzone 3%, Octocrylene 5%. Inactive ingredients: Water, Glycerin. Night Active ingredient: Benzoyl Peroxide 5%. Inactive ingredients: Water, Lanolin, Mica.')
  expect(twice.unreadNames).toEqual(['Avobenzone 3%', 'Octocrylene 5%', 'Benzoyl Peroxide 5%'])
  expect(twice.otherList).toContain('Glycerin')
})

it.each([
  '98% natural ingredients. Ingredients: Water, Glycerin, Mica.',
  'Ingredients: Water, Glycerin, Mica [Fragrance Ingredients: Linalool, Limonene].',
  'Ingredients: Aqua, Glycerin, Coco Glucoside. Ingredients: Water (Aqua), Glycerin, Coco-Glucoside.',
  'Ingredients: Water, Glycerin, Mica. *Organic ingredients. Dermatologist tested.',
])('does not take a slogan or a repeated list for another list: %s', text => {
  const read = readPanel([{ text }])
  expect([read.ingredients.length, read.otherList]).toEqual([3, undefined])
})

it('keeps two lists apart when no full stop ends the first', () => {
  const read = readPanel([{ text: 'Shampoo Ingredients: Water, Lanolin' }, { text: 'Conditioner Ingredients: Aqua, Glycerin, Parfum' }])
  expect([read.ingredients.map(item => item.name), read.otherList]).toEqual([['Aqua', 'Glycerin', 'Parfum'], 'Water, Lanolin Conditioner'])
})

it.each([
  [['SHAMPOO INGREDIENTS', 'Water, Lanolin', 'CONDITIONER INGREDIENTS', 'Water, Glycerin, Mica']],
  [['Ingredients: Water, Glycerin, Mica, Fragrance Ingredients (Linalool, Limonene), Lanolin.']],
  [['Ingredients: Water, Glycerin, Mica [Fragrance Ingredients: Linalool, Limonene], Lanolin.']],
  [['Shampoo Ingredients Water, Lanolin. Conditioner Ingredients Water, Glycerin, Mica.']],
  [['SHAMPOO INGREDIENTS; Water. Lanolin, Parfum. Conditioner Ingredients: Water, Glycerin, Mica.']],
  [['Ingredients: Water, Glycerin, Mica. Zinc Oxide Ingredients: Water, Sorbitol.']],
])('shows every name on a label with more than one heading: %s', lines => {
  expect(missing(lines)).toEqual([])
})

const NAMES = ['Water', 'Glycerin', 'Lanolin', 'Parfum', 'Mica', 'Linalool', 'Limonene', 'Squalane', 'Sorbitol', 'Zinc Oxide']

// Names on the label that are neither in the list nor quoted as unread.
function missing(lines: string[]) {
  const { ingredients, unreadNames, otherList, leftOver } = readPanel(lines.map(text => ({ text })))
  const shown = [...ingredients.map(item => item.name), ...unreadNames ?? [], otherList, leftOver].join(' ')
  return NAMES.filter(name => lines.join(' ').includes(name) && !shown.includes(name))
}

it('never leaves a name out without saying so, however two lists are joined', () => {
  const headings = ['Ingredients: ', 'Ingredients ', 'INGREDIENTS - ', 'Active ingredients: ', 'Inactive ingredients: ', 'Key Ingredients: ', 'Fragrance ingredients ', 'INCI: ']
  const lost: string[] = []
  for (const first of headings) for (const second of headings) for (const list of ['Water, Glycerin, Mica', 'Water, Glycerin. Squalane']) {
    for (const between of ['. ', ', ', ' ', '. Conditioner ']) for (const other of ['Lanolin', 'Lanolin, Parfum', 'Lanolin. Parfum', 'Lanolin, Parfum, Linalool']) {
      const label = `${first}${list}${between}${second}${other}.`
      if (missing([label]).length) lost.push(label)
    }
    for (const other of ['Lanolin', 'Lanolin, Parfum']) if (missing([first, list, second, other]).length) lost.push([first, list, second, other].join(' / '))
  }
  expect(lost).toEqual([])
})

it('quotes a long second list to its end', () => {
  const names = Array.from({ length: 20 }, (_, at) => `Fictional Plant Extract ${String.fromCharCode(65 + at)}`)
  const text = `Shampoo Ingredients: Squalane, ${names.join(', ')}, Lanolin. Conditioner Ingredients: Water, Mica, ${names.map(name => name + ' Oil').join(', ')}.`
  expect(doubtsOf(toLabel(readPanel([{ text }]), 'text', text)).join(' ')).toContain('Lanolin')
})
