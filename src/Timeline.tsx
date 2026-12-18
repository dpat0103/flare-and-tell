import { useEffect, useState } from 'react'
import { ActivityPanel } from './ActivityPanel'
import { ConfirmDelete } from './ConfirmDelete'
import { monthKey, monthLabel } from './activity'
import type { ActivityFilter } from './activity'
import { DateWindowFields, EntryForm } from './JournalForms'
import { anyDate, categories, productOptions, timelineEntries, validWindow, withEvent, withinWindow } from './records'
import type { Category, ChangeJournal, Journal, TimelineEntry } from './records'
import { ProductManager } from './ProductManager'
import { ProductSummaryPanel } from './ProductSummaryPanel'

export type ApplyChange = (change: ChangeJournal) => Promise<void>

export function EntryDetails({ item }: { item: TimelineEntry }) {
  return (
    <>
      <p className="entry-name">{item.title}</p>
      <p className="entry-date">{categories[item.event.category]} · {item.date}</p>
      {item.details.length > 0 && (
        <dl className="entry-detail">
          {item.details.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      )}
      {item.event.notes && <p className="record-notes">{item.event.notes}</p>}
    </>
  )
}

export function Timeline({ journal, apply, visitHref }: { journal?: Journal; apply: ApplyChange; visitHref: string }) {
  const [activity, setActivity] = useState<ActivityFilter>()
  const [editing, setEditing] = useState('')
  const [category, setCategory] = useState<Category | ''>('')
  const [productId, setProductId] = useState('')
  const [dates, setDates] = useState(anyDate)
  const [includeUnknown, setIncludeUnknown] = useState(false)
  const [deleting, setDeleting] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const valid = validWindow(dates)
  const dateRestricted = !!(dates.from || dates.through)
  const results = journal && valid ? timelineEntries(journal).filter(({ event }) =>
    (!activity || monthKey(event.observedDate) === activity.month) &&
    (!category || event.category === category) &&
    (!productId || (event.category === 'product' && event.productId === productId)) &&
    (event.observedDate.precision === 'unknown' && includeUnknown || withinWindow(event.observedDate, dates)),
  ) : []
  const entry = journal?.events.find(({ id }) => id === editing)

  useEffect(() => {
    if (editing) document.getElementById('entry-heading')?.focus()
  }, [editing])

  async function remove(id: string) {
    setDeleting(id)
    setStatus('')
    setError('')
    try {
      await apply((current) => ({ ...current, events: current.events.filter((event) => event.id !== id) }))
      if (editing === id) setEditing('')
      setStatus('Entry deleted.')
      // The row and its buttons are gone; put focus somewhere predictable.
      document.getElementById('timeline-heading')?.focus()
    } catch {
      setError('The entry could not be deleted. Try again.')
    } finally {
      setDeleting('')
    }
  }

  return (
    <>
      <header className="page-intro">
        <h1 id="page-title" tabIndex={-1}>My Timeline</h1>
        <p>Record changes to products, your routine, and what you notice about your skin.</p>
        {journal && <ProductSummaryPanel journal={journal} />}
        {journal && <ProductManager journal={journal} apply={apply} />}
      </header>
      {journal && <ActivityPanel events={journal.events} onInspect={filter => {
        setActivity(filter)
        setDates(anyDate)
        setIncludeUnknown(false)
        setProductId('')
        setCategory(filter.category ?? '')
        requestAnimationFrame(() => document.getElementById('timeline-heading')?.focus())
      }} />}
      {journal && (
        <div className="content-grid">
          <EntryForm key={entry?.id ?? 'new'} products={journal.products} entry={entry}
            onSave={async (input, id) => {
              setStatus('')
              await apply((current) => withEvent(current, input, id))
              if (id) { setEditing(''); setStatus('Entry updated.') }
            }}
            onCancel={entry ? () => setEditing('') : undefined} />
          <section className="panel" aria-labelledby="timeline-heading">
            <h2 id="timeline-heading" tabIndex={-1}>Timeline entries</h2>
            {activity && (
              <div className="activity-filter">
                <strong>{monthLabel(activity.month)}</strong>
                <div><button className="button secondary" onClick={() => {
                  setActivity(undefined)
                  setCategory('')
                  setProductId('')
                }}>Show all entries</button></div>
              </div>
            )}
            <div className="product-filter">
              <label htmlFor="category-filter">Filter by entry type</label>
              <select id="category-filter" value={category} onChange={(event) => {
                setCategory(event.target.value as Category | '')
                setProductId('')
              }}>
                <option value="">All entry types</option>
                {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            {journal.products.length > 0 && (!category || category === 'product') && (
              <div className="product-filter">
                <label htmlFor="product-filter">Filter by product</label>
                <select id="product-filter" value={productId} onChange={(event) => setProductId(event.target.value)}>
                  <option value="">All products</option>
                  {productOptions(journal.products).map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
              </div>
            )}
            {!activity && <DateWindowFields id="timeline" value={dates} onChange={setDates} />}
            {dateRestricted && (
              <label className="include-option">
                <input type="checkbox" checked={includeUnknown} onChange={(event) => setIncludeUnknown(event.target.checked)} />
                Include entries with unknown dates
              </label>
            )}
            {!valid && <p className="error" role="alert">Enter a valid date range. The start must come before or match the end.</p>}
            {valid && results.length === 0 && <p className="empty-state">{journal.events.length ? 'No entries match these filters.' : 'Your saved observations will appear here.'}</p>}
            {results.length > 0 && (
              <ul className="entry-list">
                {results.map((item) => (
                  <li key={item.event.id}>
                    <EntryDetails item={item} />
                    <div className="entry-actions">
                      <button className="button secondary" type="button" disabled={!!deleting}
                        onClick={() => { setStatus(''); setEditing(item.event.id) }}>Edit</button>
                      <ConfirmDelete label="Delete" prompt="Delete this timeline entry? This can’t be undone."
                        disabled={!!deleting} onConfirm={() => remove(item.event.id)} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {status && <p className="status" role="status">{status}</p>}
            {error && <p className="error" role="alert">{error}</p>}
            <a className="text-link panel-link" href={visitHref}>Preview my visit summary <span aria-hidden="true">→</span></a>
          </section>
        </div>
      )}
    </>
  )
}
