import { useEffect, useRef, useState } from 'react'
import type { SavedList } from '../list/list'
import { fromSaved, toSaved, type Label } from '../scanner/label'
import { LabelResult, ReadText } from '../scanner/LabelResult'
import { checkProduct } from './check'
import { DetailsFields } from './DetailsFields'
import { MEDICATED_ADVICE, statusNames, today, typeNames, type Product, type ProductDetails } from './product'
import { changeProduct, deleteProduct, saveProblem } from './storage'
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
    if (saving.current === 0) setLabel(shown => (same(shown, product) ? shown : fromSaved(product.label)))
  }, [product])

  async function change(next: Partial<Product>, done: string) {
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
    if (!await change({ label: toSaved(next), checked: today() }, 'Ingredients saved.')) setLabel(fromSaved(product.label))
  }

  return (
    <article className="product-view" aria-labelledby="page-title">
      <p><a className="back-link" href="#my-products">My products</a></p>
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>{product.name}</h1>
      </div>
      <p role="status" className="status">{message}</p>
      {problem && <p className="error" role="alert">{problem}</p>}
      <Details product={product} onSave={details => change(details, 'Details saved.')} />
      {product.medicated && checkProduct(product, list).yours.length > 0 && <p className="panel">{MEDICATED_ADVICE}</p>}
      <LabelResult label={label} list={list} listDoubt={listDoubt} heading={heading} onChange={next => void changeLabel(next)}
        extra={() => label.original && <ReadText text={label.original} />} />
      <Delete product={product} onDeleted={onDeleted} onProblem={setProblem} />
    </article>
  )
}

function Details({ product, onSave }: { product: Product, onSave: (details: ProductDetails) => Promise<boolean> }) {
  const [draft, setDraft] = useState<ProductDetails>()
  const [closed, setClosed] = useState(false)
  const edit = useRef<HTMLButtonElement>(null)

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
        <p className="field-hint">Added {added} · Last checked {checked}</p>
        <div className="form-actions"><button ref={edit} className="button secondary" onClick={() => setDraft({ name: product.name, brand, type, size, claims, status, medicated })}>Edit details</button></div>
      </div>
    )
  }
  return (
    <form className="panel" aria-label="Product details" onSubmit={event => {
      event.preventDefault()
      void onSave({ ...draft, name: draft.name.trim(), brand: draft.brand.trim(), size: draft.size.trim(), claims: draft.claims.trim() }).then(done => { if (done) close() })
    }}>
      <DetailsFields details={draft} onChange={setDraft} focus />
      <div className="form-actions">
        <button className="button primary" type="submit" disabled={!draft.name.trim()}>Save details</button>
        <button className="button secondary" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  )
}

function Delete({ product, onDeleted, onProblem }: { product: Product, onDeleted: (name: string) => void, onProblem: (problem: string) => void }) {
  const [asking, setAsking] = useState(false)
  const start = useRef<HTMLButtonElement>(null)
  if (!asking) {
    return <div className="form-actions"><button ref={start} className="button secondary" onClick={() => setAsking(true)}>Delete this product</button></div>
  }
  return (
    <div className="panel delete-product" role="group" aria-labelledby="delete-title">
      <p id="delete-title" tabIndex={-1} ref={title => title?.focus()}>Delete {product.name} from this browser? This cannot be undone.</p>
      <div className="form-actions">
        <button className="button primary" onClick={() => {
          deleteProduct(product.id).then(() => onDeleted(product.name), () => {
            setAsking(false)
            onProblem('The product could not be deleted. It is still saved.')
          })
        }}>Delete</button>
        <button className="button secondary" onClick={() => {
          setAsking(false)
          requestAnimationFrame(() => start.current?.focus())
        }}>Keep it</button>
      </div>
    </div>
  )
}
