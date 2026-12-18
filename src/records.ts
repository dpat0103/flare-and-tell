export const limits = { productName: 120, title: 120, whereUsed: 120, impact: 160, notes: 600, question: 300 } as const

export type ObservedDate =
  | { precision: 'day'; value: string }
  | { precision: 'month'; value: string }
  | { precision: 'unknown' }

export interface Product {
  id: string
  name: string
}

export const productActions = {
  started: 'Started',
  stopped: 'Stopped',
  resumed: 'Resumed',
  'already-using': 'Already using',
} as const

export type ProductAction = keyof typeof productActions

interface EventDetails {
  observedDate: ObservedDate
  notes?: string
}

interface SavedEvent extends EventDetails {
  id: string
  savedAt: string
  editedAt?: string
}

export interface ProductEventInput extends EventDetails {
  category: 'product'
  product: { kind: 'existing'; id: string } | { kind: 'new'; name: string }
  action: ProductAction
  whereUsed?: string
}

export interface ProductEvent extends SavedEvent {
  productId: string
  category: 'product'
  action: ProductAction
  whereUsed?: string
}

export interface EnvironmentInput extends EventDetails {
  category: 'environment'
  title: string
  recurrence: 'one-time' | 'recurring'
}

export interface SkinInput extends EventDetails {
  category: 'skin'
  title: string
  bodyArea?: string
  sleepImpact?: string
  activityImpact?: string
}

export type EntryInput = ProductEventInput | EnvironmentInput | SkinInput
export type JournalEvent = ProductEvent | (EnvironmentInput & SavedEvent) | (SkinInput & SavedEvent)
export type Category = JournalEvent['category']

export const categories = {
  product: 'Product',
  environment: 'Environment or routine',
  skin: 'Skin update',
} as const

export interface Question {
  id: string
  text: string
  editedAt: string
}

export interface Journal {
  products: Product[]
  events: JournalEvent[]
  questions: Question[]
}

export type ChangeJournal = (journal: Journal) => Journal
export const emptyJournal: Journal = { products: [], events: [], questions: [] }

export function withEvent(journal: Journal, input: EntryInput, id?: string): Journal {
  const existing = id ? journal.events.find((entry) => entry.id === id) : undefined
  if (id && (!existing || existing.category !== input.category)) throw new Error('This entry is no longer available.')
  const now = new Date().toISOString()
  const record = existing
    ? { id: existing.id, savedAt: existing.savedAt, editedAt: now }
    : { id: crypto.randomUUID(), savedAt: now }

  let products = journal.products
  let entry: JournalEvent
  if (input.category === 'product') {
    const { product: selection, ...details } = input
    const product = selection.kind === 'new'
      ? { id: crypto.randomUUID(), name: selection.name }
      : products.find((item) => item.id === selection.id)
    if (!product) throw new Error('The selected product is no longer available.')
    if (selection.kind === 'new') products = [...products, product]
    entry = { ...details, ...record, productId: product.id }
  } else {
    entry = { ...input, ...record }
  }

  const events = existing
    ? journal.events.map((item) => item.id === existing.id ? entry : item)
    : [...journal.events, entry]
  return { ...journal, products, events }
}

export function withQuestion(journal: Journal, text: string, id?: string): Journal {
  if (id && !journal.questions.some((question) => question.id === id)) throw new Error('This question is no longer available.')
  const question = { id: id ?? crypto.randomUUID(), text, editedAt: new Date().toISOString() }
  const questions = id
    ? journal.questions.map((item) => item.id === id ? question : item)
    : [...journal.questions, question]
  return { ...journal, questions }
}

export function productUseCounts(journal: Journal): Map<string, number> {
  const counts = new Map(journal.products.map(({ id }) => [id, 0]))
  for (const event of journal.events) {
    if (event.category === 'product') counts.set(event.productId, (counts.get(event.productId) ?? 0) + 1)
  }
  return counts
}

export function withProductName(journal: Journal, id: string, name: string): Journal {
  const trimmed = name.trim()
  if (!trimmed || trimmed.length > limits.productName) throw new Error('Enter a product name of up to 120 characters.')
  if (!journal.products.some((product) => product.id === id)) throw new Error('This product is no longer available.')
  return { ...journal, products: journal.products.map((product) => product.id === id ? { ...product, name: trimmed } : product) }
}

// A product with entries is part of the recorded history, so only an unused one can go.
export function withoutProduct(journal: Journal, id: string): Journal {
  if (journal.events.some((event) => event.category === 'product' && event.productId === id)) {
    throw new Error('This product has timeline entries. Delete them first to remove the product.')
  }
  return { ...journal, products: journal.products.filter((product) => product.id !== id) }
}

export const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const

export function observedDate(precision: ObservedDate['precision'], value: string): ObservedDate | undefined {
  if (precision === 'unknown') return { precision }
  const pattern = precision === 'day' ? /^\d{4}-\d{2}-\d{2}$/ : /^\d{4}-\d{2}$/
  if (!pattern.test(value)) return

  const year = Number(value.slice(0, 4))
  const month = Number(value.slice(5, 7))
  if (year === 0 || month < 1 || month > 12) return
  if (precision === 'day') {
    const calendarDate = new Date(`${value}T00:00:00Z`)
    if (calendarDate.getUTCDate() !== Number(value.slice(8))) return
  }
  return { precision, value }
}

export function dateLabel(date: ObservedDate): string {
  if (date.precision === 'unknown') return 'Date unknown'
  const year = date.value.slice(0, 4)
  const month = months[Number(date.value.slice(5, 7)) - 1]
  if (date.precision === 'month') return `${month} ${year} (approximate)`
  return `${month} ${Number(date.value.slice(8))}, ${year}`
}

function dateKey(date: ObservedDate): string {
  return date.precision === 'unknown' ? '' : date.value
}

export interface DateWindow { from: string; through: string }
export const anyDate: DateWindow = { from: '', through: '' }

export function validWindow({ from, through }: DateWindow): boolean {
  return (!from || !!observedDate('day', from)) &&
    (!through || !!observedDate('day', through)) &&
    (!from || !through || from <= through)
}

export function withinWindow(date: ObservedDate, { from, through }: DateWindow): boolean {
  if (date.precision === 'unknown') return !from && !through
  if (date.precision === 'month') {
    const fromMonth = from.slice(0, 7)
    const throughMonth = through.slice(0, 7)
    return (!fromMonth || date.value >= fromMonth) && (!throughMonth || date.value <= throughMonth)
  }
  return (!from || date.value >= from) && (!through || date.value <= through)
}

export function windowLabel({ from, through }: DateWindow): string {
  const label = (value: string) => dateLabel({ precision: 'day', value })
  if (from && through) return `${label(from)} to ${label(through)}`
  if (from) return `From ${label(from)}`
  if (through) return `Through ${label(through)}`
  return 'All dates'
}

export function productOptions(products: Product[]) {
  const counts = new Map<string, number>()
  const labels = new Map<string, number>()
  for (const { name } of products) counts.set(name, (counts.get(name) ?? 0) + 1)

  return [...products]
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
    .map(({ id, name }) => {
      if (counts.get(name) === 1) return { id, label: name }
      const number = (labels.get(name) ?? 0) + 1
      labels.set(name, number)
      return { id, label: `${name} (product ${number})` }
    })
}

export function timelineEntries(journal: Journal) {
  const products = new Map(journal.products.map((product) => [product.id, product.name]))
  return [...journal.events]
    .sort((a, b) =>
      dateKey(b.observedDate).localeCompare(dateKey(a.observedDate)) ||
      b.savedAt.localeCompare(a.savedAt) ||
      a.id.localeCompare(b.id),
    )
    .map((event) => {
      let title: string
      let details: { label: string; value: string }[]
      if (event.category === 'product') {
        title = `${productActions[event.action]} ${products.get(event.productId) ?? 'Product name unavailable'}`
        details = event.whereUsed ? [{ label: 'Where used', value: event.whereUsed }] : []
      } else if (event.category === 'environment') {
        title = event.title
        details = [{ label: 'Frequency', value: event.recurrence === 'recurring' ? 'Recurring' : 'One-time' }]
      } else {
        title = event.title
        details = [
          { label: 'Body area', value: event.bodyArea ?? '' },
          { label: 'Sleep', value: event.sleepImpact ?? '' },
          { label: 'Daily activity', value: event.activityImpact ?? '' },
        ].filter(({ value }) => value)
      }
      return { event, title, details, date: dateLabel(event.observedDate) }
    })
}

export type TimelineEntry = ReturnType<typeof timelineEntries>[number]
