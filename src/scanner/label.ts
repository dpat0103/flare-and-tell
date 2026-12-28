import { catalog, nameKey, namesOf } from '../checker/catalog'
import { matchLabel, type Matches } from '../checker/match'
import type { SavedList } from '../list/list'
import { readNames, type Ingredient, type Panel } from './ingredients'

// Names containing a character read with less confidence than this are marked "Check".
// On the fictional photos in bench/ocr (results/summary.md) 0.7 marks two thirds of
// misread names and one correct name in six; higher values mark many more correct names.
const CHECK_BELOW = 0.7

export interface LabelItem {
  id: number
  name: string
  mayContain: boolean
  // Easy to read, or compared with the package by the person.
  checked: boolean
  active?: boolean
  // Possible matches the person has ruled out for this name (see `LabelName`).
  kept?: string[]
}

// An ingredient list as it stands now, with what is still in doubt about it.
export interface Label {
  source: 'photo' | 'text'
  // Everything that was read or typed, before any correction.
  original: string
  items: LabelItem[]
  // The person said that the list is complete and matches the package.
  confirmed: boolean
  unread?: Panel['unread']
  unreadNames?: string[]
  // A photo with no "Ingredients" heading may have missed part of the list.
  noHeading?: boolean
  leftOver?: string
  before?: string
  otherList?: string
  // Ids from `mentionsOf` that the person looked at and ruled out. By id, so that something
  // added to the list later is still raised.
  ruledOut?: string[]
}

// A label as it is stored: the same, without the ids that only this page needs.
export type SavedLabel = Omit<Label, 'items'> & { items: Omit<LabelItem, 'id'>[] }

let nextId = 1
const toItem = ({ name, mayContain, confidence }: Ingredient): LabelItem => ({ id: nextId++, name, mayContain, checked: confidence >= CHECK_BELOW })

export const typedItem = (name: string): LabelItem => ({ id: nextId++, name, mayContain: false, checked: true })

export function toLabel(panel: Panel, source: Label['source'], original: string): Label {
  const { ingredients, unread, unreadNames, leftOver, before, otherList, heading } = panel
  return { source, original, items: ingredients.map(toItem), confirmed: false, unread, unreadNames, leftOver, before, otherList, noHeading: source === 'photo' && !heading }
}

// A changed list is a different list, so it has to be confirmed again.
export const withItems = (label: Label, items: LabelItem[]): Label => ({ ...label, items, confirmed: false })

// Puts a possible match in place of the part of the name that was misread, and keeps the rest.
export function corrected(name: string, part: string | undefined, listed: string) {
  if (part && name.includes(part)) return name.replace(part, () => listed)
  return `${listed} (${name})`
}

// Adds the part of a medicine-style label that was not read. Undefined when the text has no
// name in it, or has both parts of the label.
export function withRest(label: Label, text: string): Label | undefined {
  const names = readNames(text)
  if (!names?.length) return
  const rest = names.map(name => ({ ...toItem(name), ...(label.unread === 'active' && { active: true }) }))
  return { ...withItems(label, label.unread === 'active' ? [...rest, ...label.items] : [...label.items, ...rest]), unread: undefined, unreadNames: undefined }
}

export interface Mention {
  id: string
  name: string
}

// Words with a space on each side, to look for one name in a longer text whatever its commas,
// brackets and slashes. "Propane-1,2-diol" cannot be found by splitting the text at commas.
const inWords = (text: string) => ` ${text.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(' ') ?? ''} `
const listedWords = catalog.entries.flatMap(entry => namesOf(entry).map(name => ({ name, words: inWords(name) })))
const listedNames = new Set(catalog.entries.flatMap(entry => namesOf(entry).map(nameKey)))

// Whether words from a sentence are a name the catalog can say something about: a listed one, or
// one its wider rules cover, such as any word that ends in "paraben".
function isNameLike(words: string) {
  const [first = '', ...rest] = words.split(' ').map(nameKey)
  return listedNames.has(nameKey(words)) || catalog.rules.some(({ wordEnds, firstWords }) => (
    (wordEnds !== undefined && !rest.length && first !== wordEnds && first.endsWith(wordEnds)) || firstWords?.some(word => nameKey(word) === first)))
}

// What the person's list may name in text that was on the label but is not in the checked
// list. It was quoted when the list was confirmed, but the entry may be newer than that.
// `matches` are those of the checked list, where a name needs no second question.
export function mentionsOf({ items, before, leftOver, otherList, ruledOut }: Pick<Label, 'items' | 'before' | 'leftOver' | 'otherList' | 'ruledOut'>, list: SavedList, matches: Matches['matches']): Mention[] {
  const texts = [before, leftOver, otherList].filter(text => text !== undefined)
  const parts = texts.flatMap(text => text.split(/[^\p{L}\p{N}\s'’-]+/u)).filter(part => part.trim())
  if (!parts.length) return []
  // This text can be sentences, so every one to three words in a row could be a name.
  const groups = [...new Set(parts.flatMap(part => {
    const words = part.trim().split(/\s+/)
    return words.flatMap((_, at) => [1, 2, 3].filter(size => at + size <= words.length).map(size => words.slice(at, at + size).join(' ')))
  }))]
  const outside = texts.map(inWords)
  const listed = listedWords.filter(({ words }) => outside.some(text => text.includes(words))).map(({ name }) => name)
  const terms = list.terms.filter(term => inWords(term).trim() && outside.some(text => text.includes(inWords(term))))
  const search = (names: string[], muted: string[]) => matchLabel(names.map(name => ({ name })), catalog, { ...list, muted })
  // Leaving out all that is not on the list keeps this quick.
  const others = catalog.entries.map(entry => entry.id).filter(id => !list.added.includes(id))
  const direct = search([...parts, ...groups, ...listed, ...terms], others)
  const named = [...direct.matches, ...direct.possible].filter(match => match.onYourList)
  const { related } = search([...new Set([...listed, ...groups.filter(isNameLike)])], list.muted)
  // A misspelling can also look like a relative of the name it stands for.
  const linked = related.filter(match => match.onYourList && !named.some(other => nameKey(other.found) === nameKey(match.found)))
    // "Artemisia" is enough. "Artemisia vulgaris oil" in the same text says the same.
    .filter((match, _, all) => !all.some(other => other.found.length < match.found.length && match.found.startsWith(other.found + ' ')))
  const inList = new Set(items.map(item => nameKey(item.name)))
  const found = new Map([
    ...named.filter(({ id }) => !matches.some(match => match.id === id)).map(({ id, name }) => [id, name] as const),
    // By its own words, so that ruling one out says nothing about another.
    ...linked.filter(match => !inList.has(nameKey(match.found)))
      .map(({ found, to }) => [`${nameKey(found)} ${to.join(', ')}`, `${found} (related to ${to.join(', ')})`] as const),
  ])
  return [...found].filter(([id]) => !ruledOut?.includes(id)).map(([id, name]) => ({ id, name }))
}

export const mentionDoubt = (mentions: Mention[]) => `Text on the label that is not part of this list may mention ${mentions.map(({ name }) => name).join(', ')}.`

// What has to be settled, name by name, before the list can be confirmed as a whole.
export function isUnsettled(label: Label, found: Matches) {
  return !label.items.length || !!label.unread || label.items.some(item => !item.checked) || found.possible.length > 0
}

// "No match found" may only be said of a label for which this is true.
export const isFullyChecked = (label: Label, found: Matches) => label.confirmed && !isUnsettled(label, found)

const unreadText = {
  active: 'The active ingredients of this product are not in this list yet. Add them below.',
  other: 'This may be only part of the label. These look like its active ingredients, so add the rest below.',
}

// The quoted text is never shortened: the name that was cut off could be the one that matters.
export function doubtsOf(label: Label): string[] {
  const toCheck = label.items.filter(item => !item.checked).length
  return [
    ...(label.unread ? [unreadText[label.unread]] : []),
    // The person has since compared the whole list with the package.
    ...(label.noHeading && !label.confirmed ? ['No "Ingredients" heading was read, so part of the list may be missing.'] : []),
    ...(label.before && !label.confirmed ? [`This text came before the list and was not checked: “${label.before}”`] : []),
    ...(label.otherList && !label.confirmed ? [`Another ingredient list on this label was not checked: “${label.otherList}”`] : []),
    ...(label.leftOver && !label.confirmed ? [`This text came after the list and was not checked: “${label.leftOver}”`] : []),
    ...(toCheck ? [`${toCheck} ${toCheck === 1 ? 'name was' : 'names were'} hard to read. Check ${toCheck === 1 ? 'it' : 'them'} in the list below.`] : []),
  ]
}

export const toSaved = ({ items, ...label }: Label): SavedLabel => ({
  ...label, items: items.map(({ name, mayContain, checked, active, kept }) => ({ name, mayContain, checked, active, kept })),
})
export const fromSaved = ({ items, ...label }: SavedLabel): Label => ({ ...label, items: items.map(item => ({ ...item, id: nextId++ })) })

// Gives the names that `next` shares with `shown` the ids they have there, so that a list
// read again from storage does not close what the person is typing or lose their place.
export function keepIds(shown: Label, next: Label): Label {
  const free = [...shown.items]
  const named = next.items.map(item => {
    const at = free.findIndex(candidate => candidate.name === item.name)
    return at < 0 ? undefined : free.splice(at, 1)[0]!.id
  })
  // With as many names as before, one without a namesake is the name in its place, renamed.
  const renamed = (at: number) => (next.items.length === shown.items.length ? free.find(item => item === shown.items[at])?.id : undefined)
  return { ...next, items: next.items.map((item, at) => ({ ...item, id: named[at] ?? renamed(at) ?? item.id })) }
}

const isText = (value: unknown) => value === undefined || typeof value === 'string'
const isTexts = (value: unknown) => value === undefined || (Array.isArray(value) && value.every(item => typeof item === 'string'))
const isFlag = (value: unknown) => value === undefined || typeof value === 'boolean'

function isSavedItem(value: unknown) {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return typeof item.name === 'string' && !!item.name.trim() && typeof item.mayContain === 'boolean' && typeof item.checked === 'boolean'
    && isFlag(item.active) && isTexts(item.kept)
}

// Checks a stored label in full. One that is read in part could look complete.
export function isSavedLabel(value: unknown): value is SavedLabel {
  if (typeof value !== 'object' || value === null) return false
  const label = value as Record<string, unknown>
  return (label.source === 'photo' || label.source === 'text') && typeof label.original === 'string' && typeof label.confirmed === 'boolean'
    && Array.isArray(label.items) && label.items.every(isSavedItem)
    && (label.unread === undefined || label.unread === 'active' || label.unread === 'other')
    && isTexts(label.unreadNames) && isTexts(label.ruledOut) && isFlag(label.noHeading) && isText(label.leftOver) && isText(label.before) && isText(label.otherList)
}
