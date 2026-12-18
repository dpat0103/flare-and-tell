import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { limits, productOptions, productUseCounts, withProductName, withoutProduct } from './records'
import type { Journal } from './records'
import type { ApplyChange } from './Timeline'

export function ProductManager({ journal, apply }: { journal: Journal; apply: ApplyChange }) {
  const [renaming, setRenaming] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  // The control that had focus is disabled or unmounted by each change, so say where
  // focus goes next and move it once that render is on screen.
  const focusNext = useRef('')
  useEffect(() => {
    if (!focusNext.current) return
    document.getElementById(focusNext.current)?.focus()
    focusNext.current = ''
  })
  const counts = productUseCounts(journal)
  // Stay mounted after removing the last product so its status is still announced.
  if (!journal.products.length && !status) return null

  async function change(update: () => Promise<void>, success: string, focus: { done: string; failed: string }) {
    setBusy(true)
    setStatus('')
    setError('')
    try {
      await update()
      setStatus(success)
      focusNext.current = focus.done
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The product could not be updated. Try again.')
      focusNext.current = focus.failed
    } finally {
      setBusy(false)
    }
  }

  function rename(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('name') ?? '')
    void change(async () => {
      await apply((current) => withProductName(current, id, name))
      setRenaming('')
    }, 'Product renamed.', { done: 'rename-button-' + id, failed: 'rename-' + id })
  }

  return (
    <details className="panel product-manager">
      <summary id="saved-products">Saved products</summary>
      <p>Fix a product name everywhere it appears. A product can be removed once no timeline entries use it.</p>
      <ul className="entry-list">
        {productOptions(journal.products).map(({ id, label }) => {
          const name = journal.products.find((product) => product.id === id)?.name ?? ''
          const uses = counts.get(id) ?? 0
          return (
            <li key={id}>
              {renaming === id ? (
                <form onSubmit={(event) => rename(event, id)}>
                  <label htmlFor={'rename-' + id}>New name for {label}</label>
                  <input id={'rename-' + id} name="name" defaultValue={name} required maxLength={limits.productName} autoFocus disabled={busy} />
                  <div className="entry-actions">
                    <button className="button primary" type="submit" disabled={busy}>Save name</button>
                    <button className="button secondary" type="button" disabled={busy}
                      onClick={() => { focusNext.current = 'rename-button-' + id; setRenaming('') }}>Cancel</button>
                  </div>
                </form>
              ) : (
                <>
                  <strong>{label}</strong>
                  <p>{uses ? `Used in ${uses} ${uses === 1 ? 'entry' : 'entries'}` : 'Not used in any entries'}</p>
                  <div className="entry-actions">
                    <button id={'rename-button-' + id} className="button secondary" type="button" disabled={busy} aria-label={'Rename ' + label}
                      onClick={() => { setStatus(''); setError(''); setRenaming(id) }}>Rename</button>
                    {uses === 0 && (
                      <button id={'remove-button-' + id} className="button secondary" type="button" disabled={busy} aria-label={'Remove ' + label}
                        onClick={() => void change(() => apply((current) => withoutProduct(current, id)), 'Product removed.',
                          { done: 'saved-products', failed: 'remove-button-' + id })}>Remove</button>
                    )}
                  </div>
                </>
              )}
            </li>
          )
        })}
      </ul>
      {status && <p className="status" role="status">{status}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </details>
  )
}
