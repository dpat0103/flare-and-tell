import { useState } from 'react'
import { productSummaries } from './productUse'
import { productActions, timelineEntries } from './records'
import type { Journal } from './records'
import './products.css'

export function ProductSummaryPanel({ journal }: { journal: Journal }) {
  const [selected, setSelected] = useState('')
  const products = productSummaries(journal)
  if (!products.length) return null
  const history = selected ? timelineEntries({
    ...journal, events: journal.events.filter(event => event.category === 'product' && event.productId === selected),
  }) : []

  return (
    <details className="panel product-summary">
      <summary>Product use</summary>
      <p>Based on all your entries. Use is unclear when different actions could be last. Check the history before sharing.</p>
      {products.map(product => (
        <section key={product.id}>
          <h3>{product.label}</h3>
          <p><strong>{product.status}</strong> · {product.timing}</p>
          <button className="button secondary" aria-expanded={selected === product.id}
            aria-label={'History for ' + product.label}
            onClick={() => setSelected(selected === product.id ? '' : product.id)}>
            {selected === product.id ? 'Hide history' : 'View history'}
          </button>
          {selected === product.id && (
            <ul className="entry-list">
              {history.map(({ event, date }) => event.category === 'product' && (
                <li key={event.id}>
                  <strong>{productActions[event.action]}</strong> · {date}
                  {event.whereUsed && <p>{event.whereUsed}</p>}
                  {event.notes && <p className="record-notes">{event.notes}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </details>
  )
}
