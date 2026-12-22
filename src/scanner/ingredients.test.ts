import { describe, expect, it } from 'vitest'
import { readPanel } from './ingredients'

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
