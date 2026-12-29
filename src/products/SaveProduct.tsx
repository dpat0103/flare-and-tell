import { useEffect, useRef, useState } from 'react'
import { DateField } from '../DateField'
import { today } from '../dates'
import { toSaved, type Label } from '../scanner/label'
import { DetailsFields } from './DetailsFields'
import { askForActives, type Product, type ProductDetails } from './product'
import { saveProblem } from './storage'
import { changeStatus, inUse } from './use'
import './products.css'

export function SaveProduct({ label, typing, onSave }: { label: Label, typing: boolean, onSave: (product: Product) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState<ProductDetails>({ name: '', brand: '', type: 'skincare', size: '', claims: '', status: 'using', medicated: false })
  const [started, setStarted] = useState('')
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const suggested = useRef(false)
  const title = useRef<HTMLHeadingElement>(null)
  const saved = details.medicated ? askForActives(toSaved(label)) : toSaved(label)

  // Once, when the form opens. Typing in it must not move focus again.
  useEffect(() => { if (open) title.current?.focus() }, [open])

  if (!open) {
    return (
      <div className="save-product">
        <button className="button secondary" onClick={() => {
          // A label with active ingredients is probably a medicated product. The person can say otherwise.
          if (!suggested.current) setDetails({ ...details, medicated: label.items.some(item => item.active) || !!label.unread })
          suggested.current = true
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
      const { history } = changeStatus({ status: 'on-hand' }, details.status, inUse(details.status) ? started : '')
      await onSave({ ...details, name: details.name.trim(), brand: details.brand.trim(), size: details.size.trim(), claims: details.claims.trim(), id: crypto.randomUUID(), added: date, checked: date, label: saved, ...(history !== undefined && { history }) })
    } catch (error) {
      setProblem(saveProblem(error))
      setSaving(false)
    }
  }

  return (
    <form className="save-product" aria-labelledby="save-product-title" onSubmit={event => { event.preventDefault(); void save() }}>
      <h3 id="save-product-title" ref={title} tabIndex={-1}>Save to My products</h3>
      <p>The text of the ingredient list and what you enter here are saved in this browser only. The photo is not saved.</p>
      {!label.confirmed && <p>You have not confirmed this list, so the product will be marked as not fully checked.</p>}
      <DetailsFields details={details} onChange={setDetails}
        underStatus={inUse(details.status) && <DateField label="Started using (optional)" hint="Leave it blank if you do not know." value={started} onChange={setStarted} />} />
      {label.confirmed && !saved.confirmed && <p>This list has no active ingredients marked, so the product will be marked as not fully checked until you add them.</p>}
      {typing && <p className="field-hint">Save, add or clear what you are typing in the ingredient list first.</p>}
      {problem && <p className="error" role="alert">{problem}</p>}
      <div className="form-actions">
        <button className="button primary" type="submit" disabled={saving || typing || !details.name.trim()}>Save product</button>
        <button className="button secondary" type="button" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  )
}
