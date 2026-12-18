export function normalize(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim()
}

// Deliberately simple: the same splitting for every engine, so differences come from
// what each engine read, not from parsing.
export function parsePanel(text: string): string[] {
  const flat = text.replace(/\s*\n\s*/g, ' ')
  const start = flat.search(/ingredients?\s*[:;.]?/i)
  if (start < 0) return []
  let panel = flat.slice(start).replace(/^ingredients?\s*[:;.]?\s*/i, '')
  const end = panel.search(/directions\s*[:;]/i)
  if (end >= 0) panel = panel.slice(0, end)
  const names: string[] = []
  let depth = 0
  let from = 0
  for (let i = 0; i < panel.length; i++) {
    if (panel[i] === '(') depth++
    if (panel[i] === ')') depth = Math.max(0, depth - 1)
    if (depth === 0 && (panel[i] === ',' || panel[i] === ';')) {
      names.push(panel.slice(from, i))
      from = i + 1
    }
  }
  names.push(panel.slice(from))
  return names.map(name => normalize(name.replace(/\.\s*$/, ''))).filter(Boolean)
}

export function distance(a: string, b: string) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    previous = current
  }
  return previous[b.length]
}

export interface Score {
  exact: number
  near: number
  total: number
  cer: number
  found: boolean
}

// exact: names read character-for-character. near: names within a small edit distance,
// which a dictionary of known ingredient names could repair. cer: character error rate of
// the whole panel.
export function score(text: string, truth: string[]): Score {
  const read = parsePanel(text)
  const expected = truth.map(normalize)
  const unused = [...read]
  let exact = 0
  for (const name of expected) {
    const index = unused.indexOf(name)
    if (index >= 0) {
      exact++
      unused.splice(index, 1)
    }
  }
  let near = 0
  const pool = [...read]
  for (const name of expected) {
    const limit = Math.max(1, Math.floor(name.length * 0.15))
    const index = pool.findIndex(candidate => distance(candidate, name) <= limit)
    if (index >= 0) {
      near++
      pool.splice(index, 1)
    }
  }
  const panel = expected.join(', ')
  const cer = read.length ? Math.min(1, distance(read.join(', '), panel) / panel.length) : 1
  return { exact, near, total: expected.length, cer, found: read.length > 0 }
}
