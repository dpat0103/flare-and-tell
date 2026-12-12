export const limits = { productName: 120, whereUsed: 120, question: 300 } as const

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

export interface ProductEventInput {
  product: { kind: 'existing'; id: string } | { kind: 'new'; name: string }
  action: ProductAction
  observedDate: ObservedDate
  whereUsed?: string
}

export interface ProductEvent {
  id: string
  productId: string
  category: 'product'
  action: ProductAction
  observedDate: ObservedDate
  whereUsed?: string
  savedAt: string
}

export interface Question {
  id: string
  text: string
  editedAt: string
}

export interface Journal {
  products: Product[]
  events: ProductEvent[]
  question?: Question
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
    .map((event) => ({ ...event, productName: products.get(event.productId) ?? 'Product name unavailable' }))
}

export function visitPreview(journal: Journal, includeUnknown: boolean) {
  const entries = timelineEntries(journal)
  return {
    dated: entries.filter((entry) => entry.observedDate.precision !== 'unknown'),
    undated: entries.filter((entry) => includeUnknown && entry.observedDate.precision === 'unknown'),
    question: journal.question?.text,
  }
}
