import { useDeferredValue, useMemo, useRef } from 'react'
import { lastBackup, lastBackupText } from '../backup/lastBackup'
import { StorageWarning } from '../backup/StorageWarning'
import { dateText } from '../dates'
import type { SavedList } from '../list/list'
import { checkProduct, doubtOf, type ProductCheck } from './check'
import { MEDICATED_ADVICE, statusNames, typeNames, type Product, type ProductType, type Status } from './product'
import { SearchResults } from './SearchResults'
import type { Products } from './storage'
import { datesText } from './use'
import './products.css'

export type ProductsState = { state: 'loading' | 'error' } | { state: 'ready' } & Products

// What the person is looking for. Kept while they open a product and come back.
export interface ProductsView { query: string, type: ProductType | '', status: Status | '' }
export const wholeView: ProductsView = { query: '', type: '', status: '' }

interface Props {
  data: ProductsState
  // Undefined while the person's list is not available, when nothing can be checked.
  list?: SavedList
  // Why the list is not available.
  listDoubt?: string
  notice?: string
  // Whether this browser may delete what is saved.
  atRisk?: boolean
  view: ProductsView
  setView: (view: ProductsView) => void
  addToList: (name: string) => Promise<void>
}

export function MyProducts({ data, notice, atRisk, ...rest }: Props) {
  return (
    <section className="my-products" aria-labelledby="page-title">
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>My products</h1>
        <p>Products you have checked. They stay in this browser.</p>
      </div>
      <p><a className="reactions-link" href="#reactions">Reactions and flares</a></p>
      <p role="status" className="status">{notice}</p>
      {atRisk && <StorageWarning />}
      {data.state === 'loading' && <p role="status">Opening your products…</p>}
      {data.state === 'error' && <p className="error" role="alert">Your products could not be opened. Check that this browser allows site storage, then reload.</p>}
      {data.state === 'ready' && <ProductList data={data} {...rest} />}
    </section>
  )
}

function ProductList({ data, list, listDoubt, view, setView, addToList }: { data: Products } & Omit<Props, 'data' | 'notice' | 'atRisk'>) {
  const checks = useMemo(() => new Map(list ? data.products.map(product => [product.id, checkProduct(product, list)]) : []), [data, list])
  const { type, status } = view
  // Typing stays quick while a large cabinet is searched.
  const query = useDeferredValue(view.query)
  const field = useRef<HTMLInputElement>(null)
  // The suggestion that was used is gone from the results, so focus goes to the search.
  function search(name: string) {
    setView({ ...view, query: name })
    field.current?.focus()
  }
  const shown = data.products.filter(product => (!type || product.type === type) && (!status || product.status === status))
  const hasList = !!list && list.added.length + list.terms.length > 0

  return (
    <>
      {data.damaged > 0 && <p className="error" role="alert">{data.damaged === 1 ? '1 saved product' : `${data.damaged} saved products`} could not be read, so {data.damaged === 1 ? 'it is' : 'they are'} not shown or checked. Nothing was deleted.</p>}
      {!list && <p className="error" role="status">{listDoubt}</p>}
      {list && !hasList && data.products.length > 0 && <p className="products-note">Your list is empty, so there is nothing of your own to compare these with. <a href="#my-list">Add what you react to</a>.</p>}
      {hasList && data.products.length > 0 && (
        <p className="products-note">
          <Overview checks={[...checks.values()]} />
        </p>
      )}
      {!data.products.length && !data.damaged && (
        <div className="panel">
          <p>Nothing saved yet. <a href="#check">Check a label</a>, then save it here. When your list changes, every saved product is checked again.</p>
        </div>
      )}
      {data.products.length > 0 && (
        <div className="product-search">
          <label htmlFor="product-search">Find an ingredient</label>
          <input ref={field} id="product-search" type="search" value={view.query} autoComplete="off" onChange={event => setView({ ...view, query: event.target.value })} />
        </div>
      )}
      {query.trim() && data.products.length > 0 ? <SearchResults products={data.products} query={query} list={list} onAdd={addToList} onSearch={search} /> : <>
      {data.products.length > 0 && (
        <div className="product-filters">
          <div>
            <label htmlFor="filter-type">Type</label>
            <select id="filter-type" value={type} onChange={event => setView({ ...view, type: event.target.value as ProductType | '' })}>
              <option value="">All types</option>
              {Object.entries(typeNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="filter-status">Status</label>
            <select id="filter-status" value={status} onChange={event => setView({ ...view, status: event.target.value as Status | '' })}>
              <option value="">Any status</option>
              {Object.entries(statusNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </div>
        </div>
      )}
      <p role="status" className="products-note">{(type || status) && data.products.length > 0 && `Showing ${shown.length} of ${data.products.length} products.`}</p>
      {shown.length === 0 && data.products.length > 0 && <button className="button secondary" onClick={() => setView(wholeView)}>Show all products</button>}
      <ul className="product-list">
        {shown.map(product => {
          const check = checks.get(product.id)
          return (
            <li key={product.id} className="panel">
              <h2><a href={`#product/${product.id}`}>{product.name}</a></h2>
              <p className="product-facts">{[product.brand, typeNames[product.type], product.size, statusNames[product.status]].filter(Boolean).join(' · ')}</p>
              {datesText(product) && <p className="product-facts">{datesText(product)}</p>}
              {check && <Outcome product={product} check={check} hasList={hasList} />}
              <p className="field-hint">Added {dateText(product.added)} · Label last checked {dateText(product.checked)}</p>
            </li>
          )
        })}
      </ul>
      </>}
      <p className="backup-link">{data.products.length > 0 ? <>These products are only in this browser. <a href="#backup">Back them up</a>.</> : <><a href="#backup">Backup</a>:</>} {lastBackupText(lastBackup())}</p>
    </>
  )
}

// Never leads with a count of nothing found when that is not known.
function Overview({ checks }: { checks: ProductCheck[] }) {
  const affected = checks.filter(check => check.yours.length)
  const unsure = checks.filter(check => !check.yours.length && !check.full).length
  const sure = checks.length - unsure
  const products = (count: number) => (count === 1 ? '1 product' : `${count} products`)
  if (!sure) return <strong>None of your products could be fully checked.</strong>
  const verb = affected.length === 1 ? 'contains' : 'contain'
  const orMay = affected.some(({ yours }) => yours.every(match => match.mayContain)) ? ' or may contain' : ''
  return (
    <>
      <strong>{affected.length ? `${affected.length} of your ${products(checks.length)} ${verb}${orMay} something on your list.` : `No match with your list in the ${products(sure)} that could be fully checked.`}</strong>
      {unsure > 0 && ` ${unsure}${affected.length ? ' more' : ''} could not be fully checked.`}
    </>
  )
}

// What the check against the person's list found in one product.
export function Outcome({ product, check, hasList }: { product: Product, check: ProductCheck, hasList: boolean }) {
  const count = new Set(check.yours.map(match => match.index)).size
  const names = (found: { found: string }[]) => [...new Set(found.map(match => match.found))].join(', ')
  return (
    <>
      {count > 0 && <p className="outcome match">{count === 1 ? '1 match' : `${count} matches`} with your list: <strong>{names(check.yours)}</strong></p>}
      {count > 0 && product.medicated && <p className="outcome">{MEDICATED_ADVICE}</p>}
      {check.relatedToYours.length > 0 && <p className="outcome">Related to your list: {names(check.relatedToYours)}</p>}
      {!check.full && <p className="outcome unsure">Could not fully check. {doubtOf(product, check)}</p>}
      {check.full && !count && !check.relatedToYours.length && hasList && <p className="outcome">No match found with your list. That does not mean the product is safe for you.</p>}
    </>
  )
}
