import { useEffect, useRef, useState } from 'react'
import { DateField } from '../DateField'
import { dateText, today } from '../dates'
import type { SavedList } from '../list/list'
import { fromSaved, keepIds, toSaved, type Label } from '../scanner/label'
import { LabelResult, ReadText } from '../scanner/LabelResult'
import { checkProduct } from './check'
import { DetailsFields } from './DetailsFields'
import { askForActives, MEDICATED_ADVICE, statusNames, typeNames, type Product, type ProductDetails, type Status } from './product'
import { changeProduct, deleteProduct, saveProblem } from './storage'
import { changeStatus, datesText, editUse, inUse, readHistory } from './use'
import { UseHistory } from './UseHistory'
import './products.css'

const same = (label: Label, product: Product) => JSON.stringify(toSaved(label)) === JSON.stringify(product.label)

export function ProductView({ product, list, listDoubt, onDeleted }: {
  product: Product, list: SavedList, listDoubt?: string, onDeleted: (name: string) => void,
}) {
  const [label, setLabel] = useState(() => fromSaved(product.label))
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const saving = useRef(0)
  const heading = useRef<HTMLHeadingElement>(null)

  // Follow a change made in another tab, but not this page's own while it is being written.
  useEffect(() => {
    if (saving.current === 0) setLabel(shown => (same(shown, product) ? shown : keepIds(shown, fromSaved(product.label))))
  }, [product])

  async function change(next: Parameters<typeof changeProduct>[1], done: string) {
    setProblem('')
    setMessage('')
    saving.current++
    try {
      await changeProduct(product.id, next)
      setMessage(done)
      return true
    } catch (error) {
      setProblem(saveProblem(error))
      return false
    } finally {
      saving.current--
    }
  }

  async function changeLabel(next: Label) {
    // Show it at once, and go back to what is stored if it cannot be saved.
    setLabel(next)
    const saved = await change(() => ({ label: toSaved(next), checked: today() }), 'Ingredients saved.')
    if (!saved) setLabel(shown => keepIds(shown, fromSaved(product.label)))
    return saved
  }

  return (
    <article className="product-view" aria-labelledby="page-title">
      <p><a className="back-link" href="#my-products">My products</a></p>
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>{product.name}</h1>
      </div>
      <p role="status" className="status">{message}</p>
      <Details product={product} onSave={(changed, date, opened) => change(current => ({
        ...changed, ...(changed.status && changeStatus(current, changed.status, date, opened)), ...(changed.medicated && { label: askForActives(current.label) }),
      }), 'Details saved.')} />
      <UseHistory product={product} onSave={(edit, done) => change(current => editUse(current, edit), done)} />
      {product.medicated && checkProduct(product, list).yours.length > 0 && <p className="panel">{MEDICATED_ADVICE}</p>}
      <LabelResult label={label} list={list} listDoubt={listDoubt} heading={heading} onChange={changeLabel}
        extra={() => label.original && <ReadText text={label.original} />} />
      <Delete product={product} onDeleted={onDeleted} />
      {/* Stays in view at the bottom of the window, wherever on the page the change was made. */}
      {problem && <p className="error save-problem" role="alert">{problem}</p>}
    </article>
  )
}

function Details({ product, onSave }: { product: Product, onSave: (changed: Partial<ProductDetails>, date: string, opened?: Status) => Promise<boolean> }) {
  const [draft, setDraft] = useState<ProductDetails>()
  // As the form was opened. Only what the person changed is saved.
  const [opened, setOpened] = useState<ProductDetails>()
  // When the person started or stopped, if the status changes between the two.
  const [date, setDate] = useState('')
  const [closed, setClosed] = useState(false)
  const edit = useRef<HTMLButtonElement>(null)
  const saving = useRef(false)

  // The form is gone after Save or Cancel, so focus goes back to the button that opened it.
  useEffect(() => {
    if (!closed) return
    edit.current?.focus()
    setClosed(false)
  }, [closed])

  function close() {
    setDraft(undefined)
    setClosed(true)
  }

  if (!draft) {
    const { brand, type, size, status, claims, medicated, added, checked } = product
    return (
      <div className="panel">
        <p className="product-facts">{[brand, typeNames[type], size, statusNames[status], medicated && 'Prescription or medicated'].filter(Boolean).join(' · ')}</p>
        {claims && <p className="product-facts">The label claims: {claims}</p>}
        {datesText(product) && <p className="product-facts">{datesText(product)}</p>}
        <p className="field-hint">Added {dateText(added)} · Label last checked {dateText(checked)}</p>
        <div className="form-actions"><button ref={edit} className="button secondary" onClick={() => {
          const details = { name: product.name, brand, type, size, claims, status, medicated }
          setDraft(details)
          setOpened(details)
          setDate('')
          saving.current = false
        }}>Edit details</button></div>
      </div>
    )
  }
  const turns = opened && inUse(opened.status) !== inUse(draft.status)
  const asksDate = turns && readHistory(product.history) !== 'unreadable'
  return (
    <form className="panel" aria-label="Product details" onSubmit={event => {
      event.preventDefault()
      // A second tap would try to stop a product that the first one already stopped.
      if (saving.current) return
      saving.current = true
      const next = { ...draft, name: draft.name.trim(), brand: draft.brand.trim(), size: draft.size.trim(), claims: draft.claims.trim() }
      const changed = Object.fromEntries(Object.entries(next).filter(([field, value]) => value !== opened?.[field as keyof ProductDetails])) as Partial<ProductDetails>
      void onSave(changed, asksDate ? date : '', opened?.status).then(done => {
        // Left on after a save: the form is on its way out, and a tap can still reach it.
        saving.current = !!done
        if (done) close()
      })
    }}>
      <DetailsFields details={draft} onChange={setDraft} focus underStatus={turns && (asksDate
        ? <DateField label={inUse(draft.status) ? 'Started using (optional)' : 'Stopped using (optional)'} hint="Leave it blank if you do not know." value={date} onChange={setDate} />
        : <p className="field-hint">The dates you used it could not be read, so a date cannot be added.</p>)} />
      <div className="form-actions">
        <button className="button primary" type="submit" disabled={!draft.name.trim()}>Save details</button>
        <button className="button secondary" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  )
}

function Delete({ product, onDeleted }: { product: Product, onDeleted: (name: string) => void }) {
  const [asking, setAsking] = useState(false)
  const [failed, setFailed] = useState(false)
  const start = useRef<HTMLButtonElement>(null)
  const question = useRef<HTMLParagraphElement>(null)
  useEffect(() => { if (asking) question.current?.focus() }, [asking])
  if (!asking) {
    return <div className="form-actions"><button ref={start} className="button secondary" onClick={() => setAsking(true)}>Delete this product</button></div>
  }
  return (
    <div className="panel delete-product" role="group" aria-labelledby="delete-title">
      <p id="delete-title" tabIndex={-1} ref={question}>Delete {product.name} from this browser? The dates you used it are deleted too. {product.status !== 'stopped' && 'If you no longer use it, you can mark it Stopped instead, which keeps them. '}This cannot be undone.</p>
      {failed && <p className="error" role="alert">The product could not be deleted. It is still saved.</p>}
      <div className="form-actions">
        <button className="button primary" onClick={() => {
          setFailed(false)
          deleteProduct(product.id).then(() => onDeleted(product.name), () => setFailed(true))
        }}>Delete</button>
        <button className="button secondary" onClick={() => {
          setAsking(false)
          setFailed(false)
          requestAnimationFrame(() => start.current?.focus())
        }}>Keep it</button>
      </div>
    </div>
  )
}
