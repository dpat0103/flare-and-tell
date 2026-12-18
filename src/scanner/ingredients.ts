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

const HEADING = /\b(?:ingr[eé]dients?|ingredi[eé]nts|composition|inci)\b\s*[:;.\-–]?\s*/i
// Sections that commonly follow the ingredient list on cosmetic packaging.
const NEXT_SECTION = /\b(?:directions?|how to use|use:|warnings?|cautions?|precautions?|net\s*(?:wt|weight|contents?)|made in|distributed by|dist\.? by|manufactured (?:for|by)|mfd\.? (?:for|by)|for external use|keep out of reach|store (?:in|at|below)|storage|questions\?|www\.)/i
const MAY_CONTAIN = /^(?:may contain|\[?\+\s*\/\s*[-–]\]?)\s*[:;]?\s*/i

function join(lines: TextLine[]): Text {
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
    if (chars.endsWith('-')) {
      // A word broken across lines. Drop the hyphen when the word continues in lower case
      // ("Methyl-" + "paraben"); keep it when a number or capital follows ("PEG-" + "100").
      if (/^[a-z]/.test(text)) {
        chars = chars.slice(0, -1)
        confidence.pop()
      }
    } else if (chars) {
      chars += ' '
      confidence.push(1)
    }
    chars += text
    confidence.push(...confidences)
  }
  return { chars, confidence }
}

// Finds where the list ends: the next section heading, or a full stop outside brackets
// that ends a sentence rather than a number such as "0.5%".
function listEnd(chars: string) {
  const section = chars.search(NEXT_SECTION)
  let depth = 0
  for (let i = 0; i < chars.length; i++) {
    const c = chars.charAt(i)
    if (c === '(' || c === '[') depth++
    if ((c === ')' || c === ']') && depth > 0) depth--
    if (section >= 0 && i >= section) return section
    if (c === '.' && depth === 0 && !/\d/.test(chars[i + 1] ?? '') && !/\d/.test(chars[i - 1] ?? '')) return i
  }
  return chars.length
}

function split(chars: string, ignoreBrackets: boolean) {
  const ranges: [number, number][] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < chars.length; i++) {
    const c = chars.charAt(i)
    if (!ignoreBrackets && (c === '(' || c === '[')) depth++
    if (!ignoreBrackets && (c === ')' || c === ']')) depth--
    if (depth === 0 && /[,;•·|]/.test(c)) {
      ranges.push([start, i])
      start = i + 1
    }
  }
  ranges.push([start, chars.length])
  return { ranges, balanced: depth === 0 }
}

export function readPanel(lines: TextLine[]): Panel {
  const text = join(lines)
  const match = HEADING.exec(text.chars)
  const heading = !!match
  const from = match ? match.index + match[0].length : 0
  const body = text.chars.slice(from)
  if (!heading && (body.match(/,/g) ?? []).length < 2) return { heading, ingredients: [] }
  const end = listEnd(body)
  const panel = body.slice(0, end)
  // OCR sometimes drops a bracket. Splitting would then swallow the rest of the list into
  // one name, so ignore brackets when they do not pair up.
  const bracketed = split(panel, false)
  const ranges = bracketed.balanced ? bracketed.ranges : split(panel, true).ranges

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
    // Footnote marks (organic, natural origin) are not part of the name.
    const cleaned = name.replace(/^[\s*†‡.:-]+/, '').replace(/[\s*†‡.:]+$/, '')
    if (!/\p{L}/u.test(cleaned)) continue
    const at = offset + name.indexOf(cleaned)
    const values = text.confidence.slice(at, at + cleaned.length).filter((_, i) => cleaned[i] !== ' ')
    ingredients.push({ name: cleaned.replace(/\s+/g, ' '), confidence: values.length ? Math.min(...values) : 1, mayContain })
  }
  return { heading, ingredients }
}
