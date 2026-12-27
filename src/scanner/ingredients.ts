// Turns the text read from a label into a list of ingredient names. Each character keeps
// the reader's confidence in it, so a name can be flagged when any part of it was a guess.

import { nameKey } from '../checker/catalog'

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
  // Some labels, mostly medicines, list active and other ingredients apart, and only one
  // of the lists is read. Names the part that is not in `ingredients`, so that no result
  // built on it is treated as the whole label.
  unread?: 'active' | 'other'
  // What was read under the active heading, for the person to correct and add.
  unreadNames?: string[]
  // Text after the full stop that ended the list. It may be more ingredients, misread.
  leftOver?: string
  // Lines above a list that has no heading. Usually the product's name.
  before?: string
  // Names from another ingredient list on the same label, as on a set of two products.
  otherList?: string
}

interface Text { chars: string, confidence: number[], lineStarts: Set<number> }

const HEADING = /((?:\b|(?<=active|medicinal))ingr[eé]dients?(?:\s+(?:in)?actifs?)?|\b(?:ingredi[eé]nts|composition|inci)|\b(?:in)?actives?(?=\s*:))\b\s*[:;.\-–]?\s*/gi
// Medicine-style labels list active and other ingredients apart. These match the end of a
// heading together with the words before it. "In-active" may be hyphenated by a line break.
const INACTIVE = /(?<!\p{L})(?:in|in[-–] ?|non[-– ]?)(?:actives?|medicinal)(?:[\s,–-]*ingr[eé]dients?)?$|inactifs?$/iu
const ACTIVE = /(?<!\p{L})(?:actives?|medicinal)(?:[\s,–-]*ingr[eé]dients?)?$|(?<!in)actifs?$/iu
// Warnings and slogans mention ingredients too: "Do not use if allergic to any of the
// ingredients", "Rich in active ingredients", "Ingredients may change without notice".
const LEADS_SENTENCE = /\b(?:any|these|those|the|its|to|no|in|with|or)\s+(?:(?:of|the|these|its|other|listed)\s+)*$/i
const CONTINUES_SENTENCE = /^\s+(?:may|are|is|can|will|have|has|that|which|to|in\s+th(?:is|e))\b/i
// Sections that commonly follow the ingredient list on cosmetic packaging.
const NEXT_SECTION = /\b(?:directions?|how to use|use:|warnings?|cautions?|precautions?|net\s*(?:wt|weight|contents?)|made in|distributed by|dist\.? by|manufactured (?:for|by)|mfd\.? (?:for|by)|for external use|keep out of reach|store (?:in|at|below)|storage|questions\?|www\.)/i
const SEPARATOR = /[,;•·|]/
// "Water (and) Glycerin", "Methylchloroisothiazolinone and Methylisothiazolinone". The word
// is part of the name in "D and C Red No. 33" and "Mono and Diglycerides".
const JOINING_WORD = /\s*[([]\s*and\s*[)\]]\s*|(?<!\bmono-?)\s+and\s+(?!C\s)/iy
// Word endings that a position number follows, as in "Propane-1,3-Diol". Other endings, such
// as "Steareth-2", "Tripeptide-1", "Polyglyceryl-3" and "Polyurethane-1", take a number that
// ends the name.
const CHEMICAL_STEM = /(?:(?<!ureth)ane|(?<!polybut)ene|yne|idine|(?<!glycer)yl|methylol|nitro|amino|amido|hydroxy|oxy|chloro|bromo)[-–]$/i
const MARK = String.raw`(?:may\s+contain|\+\s*\/\s*[-–])`
// "May contain", "+/-", or both in either order, sometimes bracketed: "+/- (May Contain):".
const MAY_CONTAIN = new RegExp(String.raw`^[(\[]?\s*${MARK}\s*[)\]]?(?:\s*[(\[]?\s*${MARK}\s*[)\]]?)?\s*[:;]?\s*`, 'i')
const BRACKETED_MAY_CONTAIN = new RegExp(String.raw`^\s*${MARK}`, 'i')
// Words that end in a full stop inside a name: "St. John's Wort", "C.I. 77491", "Rosa sp.".
const ABBREVIATION = /^(?:st|sp|spp|ssp|subsp|var|ext|no|ci|c\.i)$/i

// Chemical names number their positions with commas: "1,2-Hexanediol", "Toluene-2,5-Diamine".
// Such a comma belongs to the name. Lists printed without spaces make this ambiguous, as in
// "HC Yellow No. 2,4-Amino-2-Hydroxytoluene", which is two ingredients. A comma separates
// names unless the text around it clearly numbers positions.
function numbersPositions(chars: string, comma: number) {
  const before = chars.slice(Math.max(0, comma - 40), comma)
  // Allow one space, which a line break after the comma leaves behind.
  const after = chars.slice(comma + 1, comma + 20)
  if (/(?:^|[^\p{L}])N$/u.test(before) && /^ ?N['’]?[-–]/.test(after)) return true
  const left = /(?<!\d)\d{1,2}['’]?$/.exec(before)
  const right = /^( ?)(\d{1,2})(['’]?)(?:,\d{1,2}['’]?)*[-–]/.exec(after)
  // Positions never count down: "Ceteareth-20,1,2-Hexanediol".
  if (!left || !right || Number(right[2]) < parseInt(left[0])) return false
  const lead = before.slice(0, left.index)
  // A number on its own is not a name, so it belongs to what follows. A prime mark is only
  // used for positions: "Disodium 2,2'-...".
  return /(?:^|[,;:•·|([])\s*$/.test(lead) || (!right[1] && !!right[3]) || CHEMICAL_STEM.test(lead)
}

function separatesAt(chars: string, i: number) {
  return SEPARATOR.test(chars.charAt(i)) && !(chars.charAt(i) === ',' && numbersPositions(chars, i))
}

// The parts of a text around its separators, leaving "1,2-Hexanediol" whole.
export function splitAtSeparators(chars: string) {
  const parts: string[] = []
  let start = 0
  for (let i = 0; i < chars.length; i++) {
    if (!separatesAt(chars, i)) continue
    parts.push(chars.slice(start, i))
    start = i + 1
  }
  return [...parts, chars.slice(start)]
}

function hasSeparator(chars: string) {
  for (let i = 0; i < chars.length; i++) if (separatesAt(chars, i)) return true
  return false
}

interface Heading {
  // Offsets of the heading, including "Active" or "Inactive", and of the list after it.
  at: number
  from: number
  kind: 'inactive' | 'plain' | 'active' | 'sentence'
  // Whether another list ends here. "Fragrance ingredients (Linalool)" and "natural ingredients"
  // inside a list or a sentence do not start one, so nothing after them is cut off.
  ends: boolean
}

function findHeadings({ chars, lineStarts }: Text): Heading[] {
  return [...chars.matchAll(HEADING)].map(match => {
    const word = match[1] ?? ''
    const from = match.index + match[0].length
    const windowStart = Math.max(0, match.index - 60)
    const label = chars.slice(windowStart, match.index + word.length)
    const inactive = INACTIVE.exec(label)
    const named = inactive ?? ACTIVE.exec(label)
    let at = named ? Math.min(windowStart + named.index, match.index) : match.index
    let kind: Heading['kind'] = inactive ? 'inactive' : named ? 'active' : 'plain'
    // A product name can end in "Active" on the line above, and "Key active ingredients" is
    // a highlight box, like "Key ingredients".
    if ((at < match.index && lineStarts.has(match.index) && !lineStarts.has(at)) || /\bkey\s+$/i.test(chars.slice(windowStart, at))) {
      at = match.index
      kind = 'plain'
    }
    const before = chars.slice(windowStart, at)
    const after = chars.slice(match.index + word.length)
    const colon = /^\s*:/.test(after)
    // "Salicylic Acid (Active Ingredient), Glycerin" is a remark about one name.
    const remark = /[([]\s*$/.test(before) || (!colon && !lineStarts.has(at) && /^\s*[,;)\]]/.test(after))
    const sentence = !colon && (LEADS_SENTENCE.test(before) || CONTINUES_SENTENCE.test(after))
    const bracketed = /[([][^()[\]]*$/.test(chars.slice(0, at)) && /^[^()[\]]*[)\]]/.test(after)
    const ownLine = lineStarts.has(from) || lineStarts.has(match.index)
    if (remark || sentence) kind = 'sentence'
    const ends = kind === 'plain' ? !bracketed && (/^\s*[:;]/.test(after) || ownLine) : kind !== 'sentence'
    return { at, from, kind, ends }
  })
}

function join(lines: TextLine[], lineBreak: string): Text {
  let chars = ''
  const confidence: number[] = []
  const lineStarts = new Set<number>()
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
    } else {
      if (chars) {
        chars += lineBreak
        for (let unit = 0; unit < lineBreak.length; unit++) confidence.push(1)
      }
      lineStarts.add(chars.length)
    }
    chars += text
    confidence.push(...confidences)
  }
  return { chars, confidence, lineStarts }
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

// "May contain" starts a new name even when no comma comes before it.
const MAY_CONTAIN_NEXT = new RegExp(String.raw`^\s+(?=${MARK})`, 'i')

const MAY_CONTAIN_LATER = new RegExp(MARK, 'i')

function split(chars: string, ignoreBrackets: boolean) {
  const ranges: [number, number][] = []
  let depth = 0
  let lowest = 0
  let start = 0
  for (let i = 0; i < chars.length; i++) {
    JOINING_WORD.lastIndex = i
    const joining = depth === 0 ? JOINING_WORD.exec(chars) : null
    if (joining) {
      ranges.push([start, i])
      start = i + joining[0].length
      i = start - 1
      continue
    }
    if (depth === 0 && i > start && MAY_CONTAIN_NEXT.test(chars.slice(i))) {
      ranges.push([start, i])
      start = i + 1
    }
    const c = chars.charAt(i)
    if (!ignoreBrackets && (c === '(' || c === '[')) depth++
    if (!ignoreBrackets && (c === ')' || c === ']')) lowest = Math.min(lowest, --depth)
    if (depth === 0 && separatesAt(chars, i)) {
      ranges.push([start, i])
      start = i + 1
    }
  }
  ranges.push([start, chars.length])
  return { ranges, balanced: depth === 0 && lowest === 0 }
}

// Reads the list between two offsets of the joined text. With `all`, nothing ends the list.
function readList(text: Text, from: number, to?: number, all = false): { ingredients: Ingredient[], leftOver?: string } {
  const body = unwrapMayContain(text.chars.slice(from, to))
  const end = (ignoreBrackets: boolean) => (all ? body.length : listEnd(body, ignoreBrackets))
  let panel = body.slice(0, end(false))
  const bracketed = split(panel, false)
  let ranges = bracketed.ranges
  if (!bracketed.balanced) {
    // OCR sometimes drops a bracket. Splitting by brackets would then swallow the rest of
    // the list, and anything after it, into one name, so ignore brackets instead.
    panel = body.slice(0, end(true))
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
    // A name that wrapped after a position's comma gets its printed form back: "1,3-Diol".
    const printed = cleaned.replace(/\s+/g, ' ').replace(/(?<![\p{L}\d])(\d{1,2}|N), (?=(?:\d{1,2}|N)['’,–-])/gu, '$1,')
    ingredients.push({ name: printed, confidence: values.length ? Math.min(...values) : 1, mayContain })
  }
  // What the full stop cut off, up to the next section of the package.
  // A list that ends at a heading has nothing cut off.
  const rest = body.charAt(panel.length) === '.' ? body.slice(panel.length + 1) : ''
  const section = rest.search(NEXT_SECTION)
  // A later section can still name ingredients: "Made in USA. May contain: Lanolin".
  const tail = section < 0 ? body.slice(rest ? body.length : panel.length) : rest.slice(section)
  const later = tail.search(MAY_CONTAIN_LATER)
  const more = later < 0 ? '' : tail.slice(later)
  // After a comma the list was still going on: "Glycerin, Made in USA Lanolin, Parfum".
  const cut = panel.length < body.length && !rest && separatesAt(panel.trimEnd(), panel.trimEnd().length - 1) ? body.slice(panel.length) : ''
  const leftOver = [section < 0 ? rest : rest.slice(0, section), cut || more].map(part => part.trim()).filter(Boolean).join(' ')
  return { ingredients, ...(/\p{L}{2}/u.test(leftOver) && { leftOver }) }
}

// Reads every name in a text that holds only names, such as a medicine's active ingredients.
// Nothing is left out: sentences and headings only separate names. Undefined when the text
// has both of a medicine's lists, since they cannot be told apart once joined.
export function readNames(text: string): Ingredient[] | undefined {
  // An amount at the end of a line ends a name; any other line break may be a wrapped name.
  const lines = text.replace(/(%|\b(?:mg|mcg|g|iu|units?))[ \t]*\n/gi, '$1,\n').split('\n').map(line => ({ text: line }))
  const joined = join(lines, lines.some(line => hasSeparator(line.text)) ? ' ' : ', ')
  const headings = findHeadings(joined).filter(heading => heading.kind !== 'sentence')
  if (headings.some(heading => heading.kind === 'active') && headings.some(heading => heading.kind === 'inactive')) return
  const chars = [...Array(joined.chars.length).keys()].map(i => {
    if (headings.some(heading => i >= heading.at && i < heading.from)) return ','
    const c = joined.chars.charAt(i)
    return c === '.' && endsSentence(joined.chars, i) ? ',' : c
  }).join('')
  return readList({ ...joined, chars }, 0, undefined, true).ingredients
}

export function readPanel(lines: TextLine[]): Panel {
  // A list with no separators at all is usually one name per line.
  const lineBreak = lines.some(line => hasSeparator(line.text)) ? ' ' : ', '
  const text = join(lines, lineBreak)
  const headings = findHeadings(text)
  const parts = headings.filter(heading => heading.kind === 'active' || heading.kind === 'inactive')
  const medicine = parts.length > 0 || /\bdrug\s+facts\b/i.test(text.chars)
  if (!headings.length) {
    // Without a heading, skip a product name or other lines above the first list line.
    const first = lineBreak === ' ' ? lines.findIndex(line => hasSeparator(line.text)) : 0
    // One line without a separator is a phrase, such as "Soft and gentle", not a list.
    if (lineBreak !== ' ' && lines.filter(line => line.text.trim()).length < 2) return { heading: false, ingredients: [] }
    const { ingredients, leftOver } = readList(join(lines.slice(first), lineBreak), 0)
    const before = lines.slice(0, Math.max(first, 0)).map(line => line.text.trim()).filter(Boolean).join(' ')
    return { heading: false, ingredients: ingredients.length >= 2 ? ingredients : [], ...(leftOver && { leftOver }), ...(before && { before }), ...(medicine && { unread: 'active' as const }) }
  }
  const reads = headings.map(({ kind, from }) => {
    const next = headings.find(heading => heading.ends && heading.at >= from)
    return { kind, ...readList(text, from, next?.at) }
  })
  // The active list is used only when there is no other, as on a photo of that half.
  for (const kind of ['inactive', 'plain', 'active', 'sentence'] as const) {
    // Packaging often mentions ingredients before the full list ("Key ingredients: …",
    // "made with gentle ingredients."). The full list is the longest; on a tie, the later.
    const best = reads.filter(read => read.kind === kind).reduce<typeof reads[number] | undefined>(
      (longest, read) => (longest && longest.ingredients.length > read.ingredients.length ? longest : read), undefined)
    if (!best?.ingredients.length) continue
    const { ingredients, leftOver } = best
    const isActive = (read: typeof reads[number]) => medicine && kind !== 'active' && read.kind === 'active'
    // Everything else that was read is quoted, even when it may be a slogan. Only a sentence
    // with no list in it, such as "made with gentle ingredients for soft skin", is not.
    const others = reads.filter(read => read !== best && !isActive(read) && (read.kind !== 'sentence' || read.ingredients.length > 1))
    const otherList = [
      namesBeside(ingredients, others.flatMap(read => read.ingredients)).filter(name => !leftOver?.includes(name)).join(', '),
      ...others.map(read => read.leftOver ?? '').filter(text => !leftOver?.includes(text)),
    ].filter(Boolean).join('; ')
    const active = namesBeside([], reads.filter(isActive).flatMap(read => [...read.ingredients, ...(read.leftOver && readNames(read.leftOver)) || []]))
    return {
      heading: true, ingredients, ...(leftOver && { leftOver }), ...(otherList && { otherList }),
      ...(medicine && { unread: kind === 'active' ? 'other' as const : 'active' as const }), ...(active.length && { unreadNames: active }),
    }
  }
  return { heading: true, ingredients: [] }
}

// The names in `others` that `read` does not have, each once. "Water (Aqua)" covers "Aqua".
function namesBeside(read: Ingredient[], others: Ingredient[]) {
  const partsOf = (name: string) => name.split(/[()[\]]/).map(nameKey).filter(Boolean)
  // "Mica [Fragrance Ingredients: Linalool]" is one name in the list, and read again on its own.
  const withHeading = read.map(item => item.name).filter(name => name.search(HEADING) >= 0)
  const known = new Set(read.flatMap(item => [nameKey(item.name), ...partsOf(item.name)]))
  return others.map(item => item.name).filter(name => {
    if (known.has(nameKey(name)) || partsOf(name).every(part => known.has(part)) || withHeading.some(whole => whole.includes(name.replace(/[)\]]$/, '')))) return false
    known.add(nameKey(name))
    return true
  })
}
