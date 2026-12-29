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
  let { current, past } = history ?? { past: [] }
  if (!inUse(before) && current) {
    // Not written by this app. The use has ended, and nobody knows when.
    past = [...past, current]
    current = undefined
  }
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
  if (!current && !past.length) return { status, history: undefined }
  const next: History = { ...(current && { current }), past }
  // What could not be read back would be lost to the person.
  if (readHistory(next) === 'unreadable') throw new Refused('Those dates do not fit together. Nothing was saved.')
  return { status, history: next }
}

// What is known about using a product, for its page and its card.
export function datesText({ status, history: stored }: Pick<Product, 'status' | 'history'>) {
  const history = readHistory(stored)
  if (history === 'unreadable') return 'The dates you used it could not be read. They were not changed.'
  if (inUse(status)) return history?.current?.from ? `Using since ${dateText(history.current.from)}` : 'Start date not recorded'
  const ended = [...history?.past ?? [], ...(history?.current ? [history.current] : [])]
  if (!ended.length) return status === 'stopped' ? 'Stop date not recorded' : ''
  const last = ended.map(({ to }) => to ?? '').sort().at(-1)
  if (!last) return 'Stop date not recorded'
  // A use without an end may be the latest one.
  return `${ended.every(({ to }) => to) ? 'Stopped' : 'Last recorded stop'} ${dateText(last)}`
}
