// Turns the text read from a label into a list of ingredient names. Each character keeps
// the reader's confidence in it, so a name can be flagged when any part of it was a guess.

export interface TextLine {
  text: string
  // One value from 0 to 1 per character (code point) of text. Typed text has none.
  confidence?: number[]
}

export interface Ingredient {
  name: string
  // The lowest confidence of any character in the name.
  confidence: number
  // Listed after "may contain" or "+/-": present in some batches or shades only.
  mayContain: boolean
}

export interface Panel {
  // Whether an "Ingredients" heading was found. Without one, a comma-separated list is
  // still accepted, as typed or pasted lists often leave the heading out.
  heading: boolean
  ingredients: Ingredient[]
}

interface Text { chars: string, confidence: number[] }

const HEADING = /\b(?:ingr[eé]dients?|ingredi[eé]nts|composition|inci)\b\s*[:;.\-–]?\s*/gi
// Sections that commonly follow the ingredient list on cosmetic packaging.
const NEXT_SECTION = /\b(?:directions?|how to use|use:|warnings?|cautions?|precautions?|net\s*(?:wt|weight|contents?)|made in|distributed by|dist\.? by|manufactured (?:for|by)|mfd\.? (?:for|by)|for external use|keep out of reach|store (?:in|at|below)|storage|questions\?|www\.)/i
const SEPARATOR = /[,;•·|]/
const MARK = String.raw`(?:may\s+contain|\+\s*\/\s*[-–])`
// "May contain", "+/-", or both in either order, sometimes bracketed: "+/- (May Contain):".
const MAY_CONTAIN = new RegExp(String.raw`^[(\[]?\s*${MARK}\s*[)\]]?(?:\s*[(\[]?\s*${MARK}\s*[)\]]?)?\s*[:;]?\s*`, 'i')
const BRACKETED_MAY_CONTAIN = new RegExp(String.raw`^\s*${MARK}`, 'i')
// Words that end in a full stop inside a name: "St. John's Wort", "C.I. 77491", "Rosa sp.".
const ABBREVIATION = /^(?:st|sp|spp|ssp|subsp|var|ext|no|ci|c\.i)$/i

function join(lines: TextLine[], lineBreak: string): Text {
  let chars = ''
  const confidence: number[] = []
  for (const line of lines) {
    // Collapse runs of whitespace, carrying each kept character's confidence along.
    let text = ''
    const confidences: number[] = []
    for (const [i, character] of [...line.text].entries()) {
      if (/\s/.test(character)) {
        if (text && !text.endsWith(' ')) {
          text += ' '
          confidences.push(1)
        }
        continue
      }
      text += character
      // One value per UTF-16 unit, so offsets into the joined text line up with it.
      for (let unit = 0; unit < character.length; unit++) confidences.push(line.confidence?.[i] ?? 1)
    }
    if (text.endsWith(' ')) {
      text = text.slice(0, -1)
      confidences.pop()
    }
    if (!text) continue
    if (chars.endsWith('-') && !/[\s/]-$/.test(chars)) {
      // A word broken across lines. Drop the hyphen when the word continues in lower case
      // ("Methyl-" + "paraben"); keep it when a number or capital follows ("PEG-" + "100"),
      // which also keeps all-capital labels' "METHYL-PARABEN" as printed.
      if (/^[a-z]/.test(text)) {
        chars = chars.slice(0, -1)
        confidence.pop()
      }
    } else if (chars) {
      chars += lineBreak
      for (let unit = 0; unit < lineBreak.length; unit++) confidence.push(1)
    }
    chars += text
    confidence.push(...confidences)
  }
  return { chars, confidence }
}

// "[+/-: CI 77891, CI 77491]" lists may-contain colours inside brackets. Blank out those
// brackets, keeping every offset, so the names inside are split like the rest.
function unwrapMayContain(chars: string) {
  const out = [...chars]
  for (let i = 0; i < chars.length; i++) {
    const open = chars.charAt(i)
    if ((open !== '(' && open !== '[') || !BRACKETED_MAY_CONTAIN.test(chars.slice(i + 1))) continue
    let depth = 0
    for (let j = i; j < chars.length; j++) {
      const c = chars.charAt(j)
      if (c === '(' || c === '[') depth++
      if (c === ')' || c === ']') depth--
      if (depth === 0) {
        out[i] = ' '
        out[j] = ' '
        break
      }
    }
  }
  return out.join('')
}

// A full stop ends the list unless it belongs to a number ("0.5%") or an abbreviation.
function endsSentence(chars: string, i: number) {
  const before = chars.charAt(i - 1)
  const after = chars.charAt(i + 1)
  if (/\d/.test(before) || /\d/.test(after) || /\p{L}/u.test(after)) return false
  const word = (chars.slice(0, i).split(/\s/).pop() ?? '').replace(/^[^\p{L}]+/u, '')
  return !ABBREVIATION.test(word)
}

// Finds where the list ends: the next section heading, or a full stop outside brackets
// that ends a sentence.
function listEnd(chars: string, ignoreBrackets: boolean) {
  const section = chars.search(NEXT_SECTION)
  const limit = section < 0 ? chars.length : section
  let depth = 0
  for (let i = 0; i < limit; i++) {
    const c = chars.charAt(i)
    if (!ignoreBrackets && (c === '(' || c === '[')) depth++
    if (!ignoreBrackets && (c === ')' || c === ']') && depth > 0) depth--
    if (c === '.' && depth === 0 && endsSentence(chars, i)) return i
  }
  return limit
}

function split(chars: string, ignoreBrackets: boolean) {
  const ranges: [number, number][] = []
  let depth = 0
  let lowest = 0
  let start = 0
  for (let i = 0; i < chars.length; i++) {
    const c = chars.charAt(i)
    if (!ignoreBrackets && (c === '(' || c === '[')) depth++
    if (!ignoreBrackets && (c === ')' || c === ']')) lowest = Math.min(lowest, --depth)
    if (depth === 0 && SEPARATOR.test(c)) {
      ranges.push([start, i])
      start = i + 1
    }
  }
  ranges.push([start, chars.length])
  return { ranges, balanced: depth === 0 && lowest === 0 }
}

// Reads the list that starts at offset `from` of the joined text.
function readList(text: Text, from: number): Ingredient[] {
  const body = unwrapMayContain(text.chars.slice(from))
  let panel = body.slice(0, listEnd(body, false))
  const bracketed = split(panel, false)
  let ranges = bracketed.ranges
  if (!bracketed.balanced) {
    // OCR sometimes drops a bracket. Splitting by brackets would then swallow the rest of
    // the list, and anything after it, into one name, so ignore brackets instead.
    panel = body.slice(0, listEnd(body, true))
    ranges = split(panel, true).ranges
  }

  const ingredients: Ingredient[] = []
  let mayContain = false
  for (const [start, stop] of ranges) {
    let name = panel.slice(start, stop)
    let offset = from + start
    const lead = name.length - name.trimStart().length
    name = name.trim()
    offset += lead
    const prefix = MAY_CONTAIN.exec(name)
    if (prefix) {
      mayContain = true
      name = name.slice(prefix[0].length)
      offset += prefix[0].length
    }
    // Footnote marks (organic, natural origin) and stray dashes are not part of the name.
    const cleaned = name.replace(/^[\s*†‡.:-]+/, '').replace(/[\s*†‡.:]+$/, '').replace(/\s+[-–]$/, '')
    if (!/\p{L}/u.test(cleaned)) continue
    const at = offset + name.indexOf(cleaned)
    const values = text.confidence.slice(at, at + cleaned.length).filter((_, i) => cleaned[i] !== ' ')
    ingredients.push({ name: cleaned.replace(/\s+/g, ' '), confidence: values.length ? Math.min(...values) : 1, mayContain })
  }
  return ingredients
}

export function readPanel(lines: TextLine[]): Panel {
  // A list with no separators at all is usually one name per line.
  const lineBreak = lines.some(line => SEPARATOR.test(line.text)) ? ' ' : ', '
  const text = join(lines, lineBreak)
  const starts = [...text.chars.matchAll(HEADING)].map(match => match.index + match[0].length)
  if (!starts.length) {
    // Without a heading, skip a product name or other lines above the first list line.
    const first = lineBreak === ' ' ? lines.findIndex(line => SEPARATOR.test(line.text)) : 0
    const ingredients = readList(join(lines.slice(first), lineBreak), 0)
    return { heading: false, ingredients: ingredients.length >= 2 ? ingredients : [] }
  }
  // Packaging often mentions ingredients before the full list ("Key ingredients: …",
  // "made with gentle ingredients."). The full list is the longest; on a tie, the later.
  let best: Ingredient[] = []
  for (const from of starts) {
    const ingredients = readList(text, from)
    if (ingredients.length >= best.length) best = ingredients
  }
  return { heading: true, ingredients: best }
}
