function normalize(name: string) {
  return name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
}

export function readIngredients(text: string): string[] | undefined {
  const panel = text.trim().replace(/^ingredients\b\s*[:.]?\s*/i, '').replace(/[.。]\s*$/, '')
  const ingredients: string[] = []
  let depth = 0
  let start = 0
  for (let index = 0; index < panel.length; index++) {
    const character = panel[index]
    if (character === '(') depth++
    if (character === ')') depth--
    if (depth < 0) return undefined
    if (depth === 0 && (character === ',' || character === ';')) {
      ingredients.push(panel.slice(start, index))
      start = index + 1
    }
  }
  ingredients.push(panel.slice(start))
  const names = ingredients.map(name => name.trim().replace(/\s+/g, ' '))
  if (depth !== 0 || names.some(name => !/[\p{L}]/u.test(name))) return undefined
  return names
}

export function watchedIngredients(ingredients: string[], watchList: string) {
  const watched = new Set(watchList.split(/[,\n]/).map(normalize))
  return [...new Set(ingredients.filter(ingredient => watched.has(normalize(ingredient))))]
}
