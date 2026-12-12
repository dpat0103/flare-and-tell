import { useState } from 'react'
import type { FormEvent } from 'react'
import { limits, months, observedDate, productActions, productOptions } from './records'
import type { ObservedDate, Product, ProductAction, ProductEventInput, Question } from './records'

export function QuestionForm({ question, onSave }: {
  question?: Question
  onSave: (text: string) => Promise<void>
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const text = draft ?? question?.text ?? ''
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setError('')
    setStatus('')
    setSaving(true)
    try {
      await onSave(text.trim())
      setDraft(null)
      setStatus('Question saved.')
    } catch {
      setError('Your question could not be saved. Your text is still here. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel question-panel" aria-labelledby="question-heading">
      <h2 id="question-heading">A question for your visit</h2>
      <p>You can update this question any time before your appointment.</p>
      <form onSubmit={submit}>
        <label htmlFor="visit-question">Your question</label>
        <textarea
          id="visit-question"
          value={text}
          placeholder="What type of eczema do I have?"
          maxLength={limits.question}
          required
          rows={3}
          onChange={(event) => {
            setDraft(event.target.value)
            setStatus('')
            setError('')
          }}
          readOnly={saving}
        />
        <div className="form-actions">
          <button type="submit" className="button primary" disabled={saving || !text.trim()}>
            {question ? 'Update question' : 'Save question'}
          </button>
          <p className="status" role="status">{status}</p>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </section>
  )
}

export function ProductForm({ products, onSave }: {
  products: Product[]
  onSave: (event: ProductEventInput) => Promise<void>
}) {
  const [productId, setProductId] = useState('')
  const [name, setName] = useState('')
  const [action, setAction] = useState<ProductAction>('started')
  const [whereUsed, setWhereUsed] = useState('')
  const [precision, setPrecision] = useState<ObservedDate['precision']>('day')
  const [day, setDay] = useState('')
  const [month, setMonth] = useState('')
  const [year, setYear] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setError('')
    setStatus('')

    const date = observedDate(precision, precision === 'day' ? day : `${year}-${month}`)
    if (!date) {
      setError('Enter a valid calendar date or choose Date unknown.')
      return
    }

    setSaving(true)
    try {
      await onSave({
        product: productId ? { kind: 'existing', id: productId } : { kind: 'new', name: name.trim() },
        action,
        observedDate: date,
        whereUsed: whereUsed.trim() || undefined,
      })
      setName('')
      setAction('started')
      setWhereUsed('')
      setPrecision('day')
      setDay('')
      setMonth('')
      setYear('')
      setStatus('Product update saved.')
    } catch {
      setError('Your entry could not be saved. Your details are still here. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel" aria-labelledby="product-heading">
      <h2 id="product-heading">Record a product update</h2>
      <form onSubmit={submit} onChange={() => { setError(''); setStatus('') }}>
        <fieldset className="product-fields" disabled={saving} aria-labelledby="product-heading">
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
              <input
                id="product-name"
                value={name}
                maxLength={limits.productName}
                required
                onChange={(event) => setName(event.target.value)}
                placeholder="Name on the packaging"
              />
            </>
          )}
          <label htmlFor="product-action">Product action</label>
          <select id="product-action" value={action} onChange={(event) => setAction(event.target.value as ProductAction)}>
            {Object.entries(productActions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <fieldset className="precision">
            <legend>How precise is the date?</legend>
            <div className="precision-options">
              {([
                ['day', 'Exact day'],
                ['month', 'Approximate month'],
                ['unknown', 'Date unknown'],
              ] as const).map(([value, label]) => (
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
              <input id="observed-date" type="date" required value={day} onChange={(event) => setDay(event.target.value)} />
            </>
          )}
          {precision === 'month' && (
            <div className="month-fields">
              <div>
                <label htmlFor="observed-month">Month</label>
                <select id="observed-month" required value={month} onChange={(event) => setMonth(event.target.value)}>
                  <option value="">Select month</option>
                  {months.map((label, index) => <option key={label} value={String(index + 1).padStart(2, '0')}>{label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="observed-year">Year</label>
                <input id="observed-year" inputMode="numeric" required pattern="[0-9]{4}" maxLength={4} placeholder="YYYY" value={year} onChange={(event) => setYear(event.target.value)} />
              </div>
            </div>
          )}
          <label htmlFor="where-used">Where used <span className="field-hint">(optional)</span></label>
          <input id="where-used" value={whereUsed} maxLength={limits.whereUsed} onChange={(event) => setWhereUsed(event.target.value)} />
        </fieldset>
        <div className="form-actions">
          <button type="submit" className="button primary" disabled={saving || (!productId && !name.trim())}>Save product update</button>
          <p className="status" role="status">{status}</p>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </section>
  )
}
