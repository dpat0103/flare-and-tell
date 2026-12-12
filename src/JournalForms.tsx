import { useState } from 'react'
import type { FormEvent } from 'react'
import { categories, limits, months, observedDate, productActions, productOptions } from './records'
import type { Category, DateWindow, EntryInput, JournalEvent, ObservedDate, Product, ProductAction, Question } from './records'

export function QuestionForm({ question, suggestion, onSave, onCancel }: {
  question?: Question
  suggestion?: string
  onSave: (text: string, id?: string) => Promise<void>
  onCancel?: () => void
}) {
  const [text, setText] = useState(question?.text ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !text.trim()) return
    setSaving(true)
    setError('')
    setStatus('')
    try {
      await onSave(text.trim(), question?.id)
      setText('')
      setStatus('Question saved.')
    } catch {
      setError('Your question could not be saved. Your text is still here. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <label htmlFor="visit-question">Your question</label>
      <textarea id="visit-question" value={text} placeholder={suggestion} maxLength={limits.question}
        required rows={3} onChange={(event) => {
          setText(event.target.value)
          setStatus('')
          setError('')
        }} readOnly={saving} />
      {suggestion && !question && !text.trim() && (
        <button className="button secondary panel-link" type="button" onClick={() => setText(suggestion)}>Use suggested question</button>
      )}
      <div className="form-actions">
        <button type="submit" className="button primary" disabled={saving || !text.trim()}>
          {question ? 'Update question' : 'Save question'}
        </button>
        {onCancel && <button type="button" className="button secondary" disabled={saving} onClick={onCancel}>Cancel edit</button>}
        <p className="status" role="status">{status}</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}

export function DateWindowFields({ id, value, onChange }: {
  id: string
  value: DateWindow
  onChange: (value: DateWindow) => void
}) {
  return (
    <fieldset className="date-window">
      <legend>Date range</legend>
      <div className="date-range">
        <div>
          <label htmlFor={id + '-from'}>From</label>
          <input id={id + '-from'} type="date" value={value.from} onChange={(event) => onChange({ ...value, from: event.target.value })} />
        </div>
        <div>
          <label htmlFor={id + '-through'}>Through</label>
          <input id={id + '-through'} type="date" value={value.through} onChange={(event) => onChange({ ...value, through: event.target.value })} />
        </div>
      </div>
    </fieldset>
  )
}

export function EntryForm({ products, entry, onSave, onCancel }: {
  products: Product[]
  entry?: JournalEvent
  onSave: (input: EntryInput, id?: string) => Promise<void>
  onCancel?: () => void
}) {
  const [category, setCategory] = useState<Category>(entry?.category ?? 'product')
  const [productId, setProductId] = useState(entry?.category === 'product' ? entry.productId : '')
  const [precision, setPrecision] = useState<ObservedDate['precision']>(entry?.observedDate.precision ?? 'day')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const initialDate = entry?.observedDate

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const text = (field: string) => String(fields.get(field) ?? '').trim()
    const date = observedDate(precision, precision === 'day' ? text('day') : text('year') + '-' + text('month'))
    if (!date) {
      setError('Enter a valid date or choose Date unknown.')
      return
    }
    const title = text('title')
    const name = text('name')
    if ((category === 'product' && !productId && !name) || (category !== 'product' && !title)) {
      setError('Enter a short name or description for the entry.')
      return
    }
    const base = { observedDate: date, notes: text('notes') || undefined }
    let input: EntryInput
    if (category === 'product') {
      input = {
        ...base, category,
        product: productId ? { kind: 'existing', id: productId } : { kind: 'new', name },
        action: text('action') as ProductAction,
        whereUsed: text('whereUsed') || undefined,
      }
    } else if (category === 'environment') {
      input = { ...base, category, title, recurrence: text('recurrence') === 'recurring' ? 'recurring' : 'one-time' }
    } else {
      input = {
        ...base, category, title, bodyArea: text('bodyArea') || undefined,
        sleepImpact: text('sleepImpact') || undefined, activityImpact: text('activityImpact') || undefined,
      }
    }
    setSaving(true)
    setError('')
    setStatus('')
    try {
      await onSave(input, entry?.id)
      form.reset()
      setPrecision('day')
      setStatus(category === 'product' ? 'Product update saved.' : 'Entry saved.')
    } catch {
      setError('Your entry could not be saved. Your details are still here. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel" aria-labelledby="entry-heading" id="entry-editor">
      <h2 id="entry-heading" tabIndex={-1}>{entry ? 'Edit entry' : 'Record an update'}</h2>
      <form onSubmit={submit} onChange={() => { setError(''); setStatus('') }}>
        <fieldset className="product-fields" disabled={saving} aria-labelledby="entry-heading">
          {!entry && (
            <>
              <label htmlFor="category">Entry type</label>
              <select id="category" value={category} onChange={(event) => setCategory(event.target.value as Category)}>
                {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </>
          )}
          {category === 'product' ? (
            <>
              {products.length > 0 && (
                <>
                  <label htmlFor="saved-product">Product</label>
                  <select id="saved-product" value={productId} onChange={(event) => setProductId(event.target.value)}>
                    <option value="">Add a new product</option>
                    {productOptions(products).map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </>
              )}
              {!productId && (
                <>
                  <label htmlFor="product-name">Product name</label>
                  <input id="product-name" name="name" maxLength={limits.productName} required placeholder="Name on the packaging" />
                </>
              )}
              <label htmlFor="product-action">Product action</label>
              <select id="product-action" name="action" defaultValue={entry?.category === 'product' ? entry.action : 'started'}>
                {Object.entries(productActions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </>
          ) : (
            <>
              <label htmlFor="entry-title">{category === 'environment' ? 'What changed?' : 'What did you notice?'}</label>
              <input key={category} id="entry-title" name="title" required maxLength={limits.title}
                defaultValue={entry && entry.category !== 'product' ? entry.title : ''} />
              {category === 'environment' && (
                <>
                  <label htmlFor="recurrence">Frequency</label>
                  <select id="recurrence" name="recurrence" defaultValue={entry?.category === 'environment' ? entry.recurrence : 'one-time'}>
                    <option value="one-time">One-time</option>
                    <option value="recurring">Recurring</option>
                  </select>
                </>
              )}
            </>
          )}
          <fieldset className="precision">
            <legend>How precise is the date?</legend>
            <div className="precision-options">
              {([['day', 'Exact day'], ['month', 'Approximate month'], ['unknown', 'Date unknown']] as const).map(([value, label]) => (
                <label key={value}>
                  <input type="radio" name="date-precision" checked={precision === value} onChange={() => setPrecision(value)} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          {precision === 'day' && (
            <>
              <label htmlFor="observed-date">Date</label>
              <input id="observed-date" name="day" type="date" required defaultValue={initialDate?.precision === 'day' ? initialDate.value : ''} />
            </>
          )}
          {precision === 'month' && (
            <div className="month-fields">
              <div>
                <label htmlFor="observed-month">Month</label>
                <select id="observed-month" name="month" required defaultValue={initialDate?.precision === 'month' ? initialDate.value.slice(5) : ''}>
                  <option value="">Select month</option>
                  {months.map((label, index) => <option key={label} value={String(index + 1).padStart(2, '0')}>{label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="observed-year">Year</label>
                <input id="observed-year" name="year" inputMode="numeric" required pattern="[0-9]{4}" maxLength={4} placeholder="YYYY"
                  defaultValue={initialDate?.precision === 'month' ? initialDate.value.slice(0, 4) : ''} />
              </div>
            </div>
          )}
          {category === 'product' && <OptionalField name="whereUsed" label="Where used" value={entry?.category === 'product' ? entry.whereUsed : undefined} />}
          {category === 'skin' && (
            <>
              <OptionalField name="bodyArea" label="Body area" value={entry?.category === 'skin' ? entry.bodyArea : undefined} />
              <OptionalField name="sleepImpact" label="Effect on sleep" value={entry?.category === 'skin' ? entry.sleepImpact : undefined} />
              <OptionalField name="activityImpact" label="Effect on daily activity" value={entry?.category === 'skin' ? entry.activityImpact : undefined} />
            </>
          )}
          <label htmlFor="entry-notes">Notes <span className="field-hint">(optional)</span></label>
          <textarea id="entry-notes" name="notes" maxLength={limits.notes} rows={2} defaultValue={entry?.notes} />
        </fieldset>
        <div className="form-actions">
          <button type="submit" className="button primary" disabled={saving}>
            {entry ? 'Save changes' : category === 'product' ? 'Save product update' : 'Save entry'}
          </button>
          {onCancel && <button type="button" className="button secondary" disabled={saving} onClick={onCancel}>Cancel edit</button>}
          <p className="status" role="status">{status}</p>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </section>
  )
}

function OptionalField({ name, label, value }: { name: string; label: string; value?: string }) {
  return (
    <>
      <label htmlFor={name}>{label} <span className="field-hint">(optional)</span></label>
      <input id={name} name={name} defaultValue={value} maxLength={name.endsWith('Impact') ? limits.impact : limits.whereUsed} />
    </>
  )
}
