import { expect, test } from 'vitest'
import { catalog } from './catalog'
import { emptyList, matchLabel, type LabelName, type PersonalList } from './match'

const run = (names: (string | LabelName)[], list: PersonalList = emptyList) =>
  matchLabel(names.map(name => (typeof name === 'string' ? { name } : name)), catalog, list)
const related = (names: (string | LabelName)[], list?: PersonalList) => run(names, list).related.map(match => match.found)
const matched = (names: (string | LabelName)[], list?: PersonalList) => run(names, list).matches.map(match => match.name)

test('matches names and aliases whatever their case, hyphens and brackets', () => {
  expect(matched(['Water (Aqua)', 'Glycerin', 'Fragrance/Parfum'])).toEqual(['Fragrance'])
  expect(matched(['LANOLIN ALCOHOL', 'Coco Glucoside', 'Parfum (Fragrance)', 'Myroxylon Pereirae (Balsam of Peru) Resin']))
    .toEqual(['Lanolin', 'Coco-Glucoside', 'Fragrance', 'Myroxylon Pereirae'])
  expect(matched(['2-Bromo-2-Nitropropane-1,3-Diol', 'Propylene Glycol 5%'])).toEqual(['2-Bromo-2-Nitropropane-1,3-Diol', 'Propylene Glycol'])
})

test('never matches part of a word or a longer name', () => {
  expect(run(['Cetyl Alcohol', 'Cetearyl Alcohol', 'Butylene Glycol', 'Polyethylene Glycol', 'Sodium Citrate', 'Citric Acid']))
    .toEqual({ matches: [], related: [], possible: [], skipped: [] })
})

test('keeps lookalikes apart', () => {
  expect(matched(['Methylisothiazolinone'])).toEqual(['Methylisothiazolinone'])
  expect(matched(['Methylchloroisothiazolinone'])).toEqual(['Methylchloroisothiazolinone'])
  expect(matched(['Benzyl Alcohol', 'Benzyl Benzoate'])).toEqual(['Benzyl Alcohol', 'Benzyl Benzoate'])
})

test('family rules give a related ingredient, not a match, and leave their false positives alone', () => {
  const names = ['Octylisothiazolinone', 'Isobutylparaben', 'Calendula Officinalis Oil']
  expect(matched(names)).toEqual([])
  expect(related(names)).toEqual(names)
  // Not parabens, not isothiazolinones, and sunflower oil is left out of the daisy rule.
  const others = run(['Parabenzoquinone', 'Thiazolinone', 'Helianthus Annuus Seed Oil', 'Paraffin'])
  expect([others.matches, others.related]).toEqual([[], []])
})

test('keeps an ingredient related to the person’s list apart from its matches', () => {
  const list = { ...emptyList, added: ['formaldehyde'] }
  const result = run(['Quaternium-15', 'Formaldehyde', 'DMDM Hydantoin', 'Lanolin'], list)
  expect(result.matches.map(match => [match.name, match.onYourList])).toEqual([['Formaldehyde', true], ['Lanolin', false]])
  expect(result.related.map(match => [match.found, match.to])).toEqual([['Quaternium-15', ['Formaldehyde']], ['DMDM Hydantoin', ['Formaldehyde']]])
  expect(result.related.every(match => match.source && match.reason)).toBe(true)
  // Without a list the same names are common allergens.
  expect(matched(['Quaternium-15'])).toEqual(['Quaternium-15'])
  // Releasers are linked to formaldehyde, not to each other.
  expect(related(['Quaternium-15'], { ...emptyList, added: ['bronopol'] })).toEqual([])
  expect(related(['Quaternium-15'], { ...list, muted: ['quaternium-15'] })).toEqual([])
})

test('links work in both directions', () => {
  expect(run(['Formaldehyde'], { ...emptyList, added: ['quaternium-15'] }).related[0]?.to).toEqual(['Quaternium-15'])
  expect(run(['Cinnamal'], { ...emptyList, added: ['balsam-of-peru'] }).related[0]?.to).toEqual(['Myroxylon Pereirae'])
})

test('matches another extract of a plant on the list, and only links other plants', () => {
  const list = { ...emptyList, added: ['chamomile'] }
  const result = run(['Chamomilla Recutita Extract', 'Calendula Officinalis Oil'], list)
  expect(result.matches.map(match => [match.found, match.name, match.onYourList])).toEqual([['Chamomilla Recutita Extract', 'Chamomile', true]])
  expect(result.related.map(match => [match.found, match.to])).toEqual([['Calendula Officinalis Oil', ['Chamomile']]])
})

test('links a different species of a listed plant instead of matching it', () => {
  const result = run(['Artemisia Absinthium Extract', 'Artemisia Vulgaris Oil'], { ...emptyList, added: ['mugwort'] })
  expect(result.related.map(match => [match.found, match.to])).toEqual([['Artemisia Absinthium Extract', ['Mugwort']]])
  expect(result.matches.map(match => [match.found, match.name])).toEqual([['Artemisia Vulgaris Oil', 'Mugwort']])
})

test('never drops a name without saying so when its family or plant is tolerated', () => {
  expect(related(['Octylisothiazolinone'], { ...emptyList, added: ['formaldehyde'], muted: ['mi', 'mci'] })).toEqual(['Octylisothiazolinone'])
  const plants = run(['Echinacea Angustifolia Extract'], { ...emptyList, added: ['arnica'], muted: ['echinacea'] })
  expect([plants.related, plants.skipped]).toEqual([[], ['Echinacea Angustifolia Extract']])
})

test('shows a name once when it is the person’s own term, and keeps a link beside a misread part', () => {
  const list = { ...emptyList, added: ['methylparaben'], terms: ['Isobutylparaben'] }
  const own = run(['Isobutylparaben'], list)
  expect([own.matches.length, own.related]).toEqual([1, []])
  const both = run(['Isobutylparaben (Linalol)'], { ...list, terms: [] })
  expect([both.related.length, both.possible.map(match => match.name)]).toEqual([1, ['Linalool']])
})

test('settles a misread name before calling it related', () => {
  const list = { ...emptyList, added: ['methylparaben'] }
  const result = run(['Methylparahen', 'Metylparaben'], list)
  expect([result.related, result.possible.map(match => match.name)]).toEqual([[], ['Methylparaben', 'Methylparaben']])
  expect(related([{ name: 'Metylparaben', kept: catalog.entries.map(entry => entry.id) }], list)).toEqual(['Metylparaben'])
})

test('reports a near miss as possible, never as a match, until the person rules it out', () => {
  const misread = run(['Methylisothiazolinoue', 'Lanol1n'])
  expect(misread.matches).toEqual([])
  expect(misread.possible.map(match => [match.found, match.name]))
    .toEqual([['Methylisothiazolinoue', 'Methylisothiazolinone'], ['Lanol1n', 'Lanolin']])
  expect(run([{ name: 'Lanol1n', kept: ['lanolin'] }]).possible).toEqual([])
})

test('marks ingredients that may be present', () => {
  expect(run([{ name: 'Lanolin', mayContain: true }]).matches[0]?.mayContain).toBe(true)
})

test('leaves irritants out until they are added', () => {
  expect(matched(['Sodium Lauryl Sulfate'])).toEqual([])
  expect(matched(['Sodium Lauryl Sulfate'], { ...emptyList, added: ['sls'] })).toEqual(['Sodium Lauryl Sulfate'])
})

test('puts the person’s list first, matches their own terms whole and honours muting', () => {
  const list = { added: ['lanolin'], terms: ['Shea Butter'], muted: ['fragrance'] }
  const result = run(['Parfum', 'Butyrospermum Parkii (Shea Butter)', 'Shea Butter Extract', 'Lanolin'], list)
  expect(result.matches.map(match => [match.name, match.kind, match.onYourList]))
    .toEqual([['Shea Butter', 'term', true], ['Lanolin', 'allergen', true]])
})

test('reads names in brackets, after a label, around a dash and beside amounts', () => {
  expect(matched(['Fragrance (Linalool, Limonene)'])).toEqual(['Fragrance', 'Limonene', 'Linalool'])
  expect(matched(['Preservative: Quaternium-15', 'Water - Lanolin and/or Parfum'])).toEqual(['Quaternium-15', 'Lanolin', 'Fragrance'])
  expect(matched(['Neomycin Sulfate 3.5 mg', 'Bacitracin Zinc 400 units', 'Matricaria Chamomilla Flower Extract', 'Natural Fragrance']))
    .toEqual(['Neomycin', 'Bacitracin', 'Chamomile', 'Fragrance'])
})

test('asks about a listed name inside a longer one, without counting it', () => {
  const result = run(['Glycerin Lanolin', 'PEG-75 Lanolin', 'Fragrance Free'])
  expect(result.matches).toEqual([])
  expect(result.possible.map(match => [match.found, match.name, match.inside]))
    .toEqual([['Glycerin Lanolin', 'Lanolin', true], ['PEG-75 Lanolin', 'Lanolin', true]])
  expect(related(['Paraben Free'])).toEqual([])
})

test('reports what is on the label but not being checked, and applies choices to plant extracts', () => {
  expect(run(['Sodium Lauryl Sulfate', 'Parfum'], { ...emptyList, muted: ['fragrance'] }).skipped).toEqual(['Sodium Lauryl Sulfate', 'Fragrance'])
  expect(related(['Calendula Officinalis Oil'], { ...emptyList, muted: ['calendula'] })).toEqual([])
  expect(run(['Arnica Montana Oil'], { ...emptyList, added: ['arnica'] }).matches[0]?.onYourList).toBe(true)
})

test('splits on a full stop read for a comma', () => {
  expect(matched(['Glycerin.Lanolin'])).toEqual(['Lanolin'])
})

test('does not let one listed part hide another name run into it', () => {
  const tolerated = run(['Parfum (Fragrance) Methylisothiazolinone'], { ...emptyList, muted: ['fragrance'] })
  expect(tolerated.possible.map(match => match.name)).toEqual(['Methylisothiazolinone'])
  expect(run(['Fragrance (Linalool) Lanolin']).possible.map(match => match.name)).toEqual(['Fragrance', 'Lanolin'])
  const ruled = run(['Lanolin Isobutylparaben'])
  expect(ruled.related.map(match => match.name)).toEqual(['Lanolin Isobutylparaben'])
  expect(ruled.possible.map(match => match.name)).toEqual(['Lanolin'])
  expect(related(['Fragrance (Linalool) Isobutylparaben'])).toContain('Fragrance (Linalool) Isobutylparaben')
})

test('asks about a near miss of the person’s own term, but not of the shortest ones', () => {
  const list = { ...emptyList, terms: ['Shea Butter', 'Talc', 'BHA'] }
  const result = run(['Shea Buttcr', 'Ta1c', 'BHT', 'Mica'], list)
  expect(result.matches).toEqual([])
  expect(result.possible.map(match => [match.found, match.name, match.onYourList]))
    .toEqual([['Shea Buttcr', 'Shea Butter', true], ['Ta1c', 'Talc', true]])
})

test('asks about the person’s own term inside a longer or listed name, their list first', () => {
  const list = { ...emptyList, terms: ['Rosa', 'Zinc'] }
  const result = run(['PEG-75 Lanolin', 'Rosa Damascena Flower Oil', 'Zinc Oxide', 'Zincum'], list)
  expect(result.possible.map(match => [match.found, match.name]))
    .toEqual([['Rosa Damascena Flower Oil', 'Rosa'], ['Zinc Oxide', 'Zinc'], ['PEG-75 Lanolin', 'Lanolin']])
})

test('raises an allergen added after another was ruled out for the same name', () => {
  const name = { name: 'PEG-75 Lanolin', kept: ['lanolin'] }
  expect(run([name]).possible).toEqual([])
  expect(run([name], { ...emptyList, terms: ['PEG-75'] }).possible.map(match => match.name)).toEqual(['PEG-75'])
})

test('separates names whatever stands between them, but not numbered positions', () => {
  const list = { ...emptyList, added: ['linalool'] }
  for (const name of ['Parfum (Linalool,Limonene)', 'Parfum (Linalool•Limonene)', 'Linalool,Limonene', 'Limonene|Linalool']) {
    expect(run([name], list).matches[0]?.name, name).toBe('Linalool')
  }
  expect(run(['1,2-Hexanediol'], { ...emptyList, terms: ['1,2-Hexanediol'] }).matches).toHaveLength(1)
})

test('asks about a misread part even when another part is recognised', () => {
  const list = { added: ['linalool'], terms: ['Squalane'], muted: ['fragrance'] }
  expect(run(['Parfum (Linalol)', 'Parfum (Squalne)'], list).possible.map(match => [match.part, match.name]))
    .toEqual([['Linalol', 'Linalool'], ['Squalne', 'Squalane']])
  expect(run(['Linalol / Limonen'], list).possible.map(match => match.name)).toEqual(['Linalool', 'Limonene'])
})

test('matches a term written with an amount', () => {
  expect(matched(['Urea 10%'], { ...emptyList, terms: ['Urea 10%'] })).toEqual(['Urea 10%'])
})

test('asks about a term beside a part that already matches the list, but not inside that part', () => {
  const list = { ...emptyList, added: ['linalool'], terms: ['Zinc', 'Shea', 'Shea Butter', '100%'] }
  const result = run(['Linalool / Zinc Oxide', 'Butyrospermum Parkii (Shea Butter)', 'Water'], list)
  expect(result.matches.map(match => match.name)).toEqual(['Linalool', 'Shea Butter'])
  expect(result.possible.map(match => [match.found, match.name])).toEqual([['Linalool / Zinc Oxide', 'Zinc']])
  const oils = { ...emptyList, terms: ['Lavender Oil', 'Tea Tree Oil'] }
  expect(run(['Lavender Oil / Tea Tree Oil Blend'], oils).possible.map(match => match.name)).toEqual(['Tea Tree Oil'])
})
