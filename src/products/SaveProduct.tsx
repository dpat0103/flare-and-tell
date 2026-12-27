import { useState } from 'react'
import { toSaved, type Label } from '../scanner/label'
import { DetailsFields } from './DetailsFields'
import { today, type Product, type ProductDetails } from './product'
import { saveProblem } from './storage'
import './products.css'

export function SaveProduct({ label, typing, onSave }: { label: Label, typing: boolean, onSave: (product: Product) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState<ProductDetails>({ name: '', brand: '', type: 'skincare', size: '', claims: '', status: 'using', medicated: false })
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')

  if (!open) {
    return (
      <div className="save-product">
        <button className="button secondary" onClick={() => {
          // A label with active ingredients is probably a medicated product. The person can say otherwise.
          setDetails({ ...details, medicated: label.items.some(item => item.active) || !!label.unread })
          setOpen(true)
        }} disabled={!label.items.length}>Save to My products</button>
      </div>
    )
  }

  async function save() {
    setSaving(true)
    setProblem('')
    const date = today()
    try {
      await onSave({ ...details, name: details.name.trim(), brand: details.brand.trim(), size: details.size.trim(), claims: details.claims.trim(), id: crypto.randomUUID(), added: date, checked: date, label: toSaved(label) })
    } catch (error) {
      setProblem(saveProblem(error))
      setSaving(false)
    }
  }

  return (
    <form className="save-product" aria-labelledby="save-product-title" onSubmit={event => { event.preventDefault(); void save() }}>
      <h3 id="save-product-title" tabIndex={-1} ref={title => title?.focus()}>Save to My products</h3>
      <p>The text of the ingredient list and what you enter here are saved in this browser only. The photo is not saved.</p>
      {!label.confirmed && <p>You have not confirmed this list, so the product will be marked as not fully checked.</p>}
      <DetailsFields details={details} onChange={setDetails} />
      {typing && <p className="field-hint">Save, add or clear what you are typing in the ingredient list first.</p>}
      {problem && <p className="error" role="alert">{problem}</p>}
      <div className="form-actions">
        <button className="button primary" type="submit" disabled={saving || typing || !details.name.trim()}>Save product</button>
        <button className="button secondary" type="button" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  )
}
