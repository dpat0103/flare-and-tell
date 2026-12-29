import { Refused } from '../browserStorage'
import { checkDate, dateText, isRealDate } from '../dates'
import type { Product, Status } from './product'

export const oftenNames = { daily: 'Daily', 'most-days': 'Most days', weekly: 'Weekly', sometimes: 'Now and then' } as const
export type Often = keyof typeof oftenNames

// One period of using a product. A date that is missing is not known.
export interface Use { id: string, from?: string, to?: string, often?: Often }

// `current` is the use going on now and never has `to`. `past` has ended, in no particular order.
export interface History { current?: Use, past: Use[] }

export const inUse = (status: Status) => status === 'using' || status === 'testing'

function readUse(value: unknown): Use | undefined {
  if (typeof value !== 'object' || value === null) return
  const { id, from, to, often } = value as Record<string, unknown>
  if (typeof id !== 'string' || !id) return
  if (from !== undefined && !isRealDate(from) || to !== undefined && !isRealDate(to)) return
  if (from !== undefined && to !== undefined && from > to) return
  if (often !== undefined && !(typeof often === 'string' && Object.hasOwn(oftenNames, often))) return
  return { id, ...(from !== undefined && { from }), ...(to !== undefined && { to }), ...(often !== undefined && { often: often as Often }) }
}

// Undefined when a product has no history, as when it was saved before there was one.
export function readHistory(value: unknown): History | 'unreadable' | undefined {
  if (value === undefined) return
  if (typeof value !== 'object' || value === null) return 'unreadable'
  const { current, past } = value as Record<string, unknown>
  if (!Array.isArray(past)) return 'unreadable'
  const ended = past.map(readUse).filter(use => use !== undefined)
  const now = current === undefined ? undefined : readUse(current)
  if (ended.length !== past.length || current !== undefined && !now || now?.to) return 'unreadable'
  return { ...(now && { current: now }), past: ended }
}

// A use left open on a product that is not in use was not written by this app. It has ended,
// and nobody knows when.
function settled(status: Status, history: History | undefined): History {
  const { current, past } = history ?? { past: [] }
  return current && !inUse(status) ? { past: [...past, current] } : { ...(current && { current }), past }
}

// What could not be read back would be lost to the person. An empty history is none.
function storable(history: History) {
  if (!history.current && !history.past.length) return undefined
  if (readHistory(history) === 'unreadable') throw new Refused('Those dates do not fit together. Nothing was saved.')
  return history
}

const newUse = (dates: Omit<Use, 'id'>): Use => ({ id: crypto.randomUUID(), ...dates })

// The history of a product, as it is stored now, once its status becomes `status`. A `date`
// is when the person started or stopped using it, or blank. One that does not fit is refused.
// `opened` is the status the person was looking at.
export function changeStatus({ status: before, history: stored }: Pick<Product, 'status' | 'history'>, status: Status, date = '', opened = before): Pick<Product, 'status' | 'history'> {
  const turns = inUse(before) !== inUse(status)
  // What was asked, or not asked, about a date no longer fits. Going on would start or end a
  // use that the person knows nothing about.
  if (inUse(opened) !== inUse(before)) throw new Refused('The status was already changed in another tab. Nothing was saved. Cancel, check the product, then try again.')
  const history = readHistory(stored)
  if (history === 'unreadable') {
    if (date) throw new Refused('The dates of this product cannot be read, so a new one cannot be added. Nothing was saved.')
    return { status, history: stored }
  }
  let { current, past } = settled(before, history)
  if (turns) {
    if (date) {
      checkDate(date)
      if (current?.from && date < current.from) throw new Refused(`You started using it on ${dateText(current.from)}, so it cannot have stopped before that. Nothing was saved.`)
      const latest = past.map(({ from, to }) => to ?? from ?? '').sort().at(-1)
      if (latest && date < latest) throw new Refused(`An earlier use has the date ${dateText(latest)}, so this date cannot be before that. Nothing was saved.`)
    }
    if (inUse(status)) current = newUse(date ? { from: date } : {})
    else {
      past = [...past, { ...current ?? newUse({}), ...(date && { to: date }) }]
      current = undefined
    }
  }
  return { status, history: storable({ ...(current && { current }), past }) }
}

// What is known about using a product, for its page and its card.
export function datesText({ status, history: stored }: Pick<Product, 'status' | 'history'>) {
  const history = readHistory(stored)
  if (history === 'unreadable') return 'The dates you used it could not be read. They were not changed.'
  if (inUse(status)) return history?.current?.from ? `Using since ${dateText(history.current.from)}` : 'Start date not recorded'
  const ended = settled(status, history).past
  if (!ended.length) return status === 'stopped' ? 'Stop date not recorded' : ''
  const last = ended.map(({ to }) => to ?? '').sort().at(-1)
  if (!last) return 'Stop date not recorded'
  // A use without an end may be the latest one.
  return `${ended.every(({ to }) => to) ? 'Stopped' : 'Last recorded stop'} ${dateText(last)}`
}

// Every use as the page shows it: the one going on now, then the ended ones, newest first and
// those without a date last.
export function usesOf({ status, history: stored }: Pick<Product, 'status' | 'history'>): History | 'unreadable' {
  const history = readHistory(stored)
  if (history === 'unreadable') return history
  const { current, past } = settled(status, history)
  const when = ({ from, to }: Use) => to ?? from ?? ''
  return { ...(current && { current }), past: [...past].sort((a, b) => when(b).localeCompare(when(a))) }
}

// The dates of one use. `now` says whether it is still going on.
export function spanText({ from, to }: Use, now: boolean) {
  if (now) return from ? `Since ${dateText(from)}` : 'Start date not recorded'
  if (from && to) return `${dateText(from)} to ${dateText(to)}`
  if (to) return `Until ${dateText(to)}, start not recorded`
  return from ? `From ${dateText(from)}, end not recorded` : 'Dates not recorded'
}

const sameUse = (a: Use, b: Use) => a.id === b.id && a.from === b.from && a.to === b.to && a.often === b.often

// Adds, corrects or removes one use of a product, as it is stored now. `opened` is the use as
// the form showed it, and is missing for a new one. `next` is missing to remove it. `now` says
// whether it is the use going on now. Ending that one is a change of status.
export function editUse({ status, history: stored }: Pick<Product, 'status' | 'history'>, { opened, next, now }: { opened?: Use, next?: Omit<Use, 'id'>, now: boolean }): Pick<Product, 'history'> {
  const history = readHistory(stored)
  if (history === 'unreadable') throw new Refused('The dates of this product cannot be read, so they cannot be changed. Nothing was saved.')
  const { current, past } = settled(status, history)
  const here = now ? current : past.find(({ id }) => id === opened?.id)
  if (opened ? !here || !sameUse(here, opened) : now && (current || !inUse(status))) {
    throw new Refused('These dates have changed since you opened them. Nothing was saved. Cancel, check them, then try again.')
  }
  const rest = past.filter(use => use !== here)
  let use: Use | undefined
  if (next) {
    const { from, to, often } = next
    if (!opened && !from && !to && !often) throw new Refused('Enter a date or how often you used it. Nothing was saved.')
    for (const date of [from, to]) if (date) checkDate(date)
    if (from && to && from > to) throw new Refused(`It cannot have stopped on ${dateText(to)}, before it was started on ${dateText(from)}. Nothing was saved.`)
    use = { id: opened?.id ?? crypto.randomUUID(), ...(from && { from }), ...(to && { to }), ...(often && { often }) }
    // Uses with a missing date cannot be compared. Stopping and starting on one day is fine.
    const clash = now ? rest.find(other => from && other.to && from < other.to)
      : rest.find(other => from && to && other.from && other.to && from < other.to && other.from < to)
    if (clash) throw new Refused(now ? `An earlier use ended on ${dateText(clash.to!)}, after that start. Nothing was saved.` : `Those dates overlap with another use, ${spanText(clash, false)}. Nothing was saved.`)
    if (!now && to && current?.from && current.from < to) throw new Refused(`You are using it since ${dateText(current.from)}, so an earlier use cannot end after that. Nothing was saved.`)
  }
  const kept: History = now ? { ...(use && { current: use }), past } : { ...(current && { current }), past: [...rest, ...(use ? [use] : [])] }
  return { history: storable(kept) }
}
