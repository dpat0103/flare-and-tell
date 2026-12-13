import { dateLabel, productOptions } from './records'
import type { Journal, ProductEvent } from './records'

export interface ProductSummary {
  id: string
  label: string
  status: 'Last recorded in use' | 'Last recorded stopped' | 'Unclear'
  timing: string
}

function observedKey(event: ProductEvent) {
  return event.observedDate.precision === 'unknown' ? '' : event.observedDate.value
}

function summarize(events: ProductEvent[]): Pick<ProductSummary, 'status' | 'timing'> {
  // In the latest known month, only the latest exact day and month-only
  // records can be last. Every undated record could also be last.
  const latest = events.reduce((key, event) => observedKey(event) > key ? observedKey(event) : key, '')
  const candidates = events.filter(event => {
    const key = observedKey(event)
    return !key || key === latest || key === latest.slice(0, 7)
  })
  const states = new Set<ProductSummary['status']>(candidates.map(event => event.action === 'stopped' ? 'Last recorded stopped' : 'Last recorded in use'))
  const dates = new Set(candidates.map(event => dateLabel(event.observedDate)))
  return {
    status: states.size === 1 ? [...states][0]! : 'Unclear',
    timing: dates.size === 1 ? [...dates][0]! : 'Latest date uncertain',
  }
}

export function productSummaries(journal: Journal): ProductSummary[] {
  const histories = new Map<string, ProductEvent[]>()
  for (const event of journal.events) {
    if (event.category !== 'product') continue
    const history = histories.get(event.productId) ?? []
    history.push(event)
    histories.set(event.productId, history)
  }
  return productOptions(journal.products).flatMap(product => {
    const events = histories.get(product.id)
    return events ? [{ ...product, ...summarize(events) }] : []
  })
}
