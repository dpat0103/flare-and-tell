import { useMemo, useRef, useState } from 'react'
import { entryKey, termKey, type SavedList } from '../list/list'
import { statusNames, typeNames, type Product } from './product'
import { MIN_SEARCH, searchProducts, type Hit } from './search'

export function SearchResults({ products, query, list, onAdd }: {
  products: Product[], query: string, list?: SavedList, onAdd: (query: string) => Promise<void>,
}) {
  const result = useMemo(() => searchProducts(products, query), [products, query])
  if (!result) return <p className="products-note" role="status">Type at least {MIN_SEARCH} letters.</p>
  const { name, listed, maybe, unsure } = result
  const onList = !!list && [...list.added.map(entryKey), ...list.terms.map(termKey)].includes(result.key)
  return (
    <section className="panel recheck" aria-labelledby="search-title">
      <h2 id="search-title">{name}</h2>
      <p role="status" className="recheck-summary">{listed.length === 0 ? `Not found in ${count(products.length - maybe.length - unsure.length)}.` : `Listed in ${listed.length} of your ${count(products.length)}.`}</p>
      <Hits hits={listed} query={query} />
      {maybe.length > 0 && (
        <>
          <h3>May be the same</h3>
          <p>The label has a name that is close to it, or that includes it.</p>
          <Hits hits={maybe} query={query} />
        </>
      )}
      {unsure.length > 0 && (
        <>
          <h3>Could not fully check</h3>
          <p>{unsure.length === 1 ? 'This list is' : 'These lists are'} incomplete or not confirmed, so {name} may be in {unsure.length === 1 ? 'it' : 'them'} too.</p>
          <Hits hits={unsure.map(product => ({ product, names: [] }))} query={query} />
        </>
      )}
      {list && <AddToList key={result.key} name={name} onList={onList} onAdd={() => onAdd(query)} />}
    </section>
  )
}

const count = (products: number) => (products === 1 ? '1 product' : `${products} products`)

function Hits({ hits, query }: { hits: Hit[], query: string }) {
  if (!hits.length) return null
  return (
    <ul className="recheck-list">
      {hits.map(({ product, names }) => (
        <li key={product.id}>
          <p><a href={`#product/${product.id}`}>{product.name}</a> <span className="field-hint">{typeNames[product.type]} · {statusNames[product.status]}</span></p>
          {names.length > 0 && <p>On the label: {names.map((name, at) => <span key={name}>{at > 0 && ', '}<Highlighted name={name} query={query} /></span>)}</p>}
        </li>
      ))}
    </ul>
  )
}

// Marks the words that were typed, or the whole name when it is another name for them.
function Highlighted({ name, query }: { name: string, query: string }) {
  const typed = query.trim()
  const at = name.toLowerCase().indexOf(typed.toLowerCase())
  if (at < 0) return <mark>{name}</mark>
  return <>{name.slice(0, at)}<mark>{name.slice(at, at + typed.length)}</mark>{name.slice(at + typed.length)}</>
}

function AddToList({ name, onList, onAdd }: { name: string, onList: boolean, onAdd: () => Promise<void> }) {
  const [failed, setFailed] = useState(false)
  const done = useRef<HTMLParagraphElement>(null)
  return (
    <div className="search-add">
      <p ref={done} tabIndex={-1} role="status">{onList && <>{name} is on <a href="#my-list">your list</a>.</>}</p>
      {failed && <p className="error" role="alert">That change could not be saved.</p>}
      {!onList && (
        <button className="button secondary" onClick={() => {
          setFailed(false)
          // The button is gone once the name is on the list.
          onAdd().then(() => done.current?.focus(), () => setFailed(true))
        }}>Add {name} to my list</button>
      )}
    </div>
  )
}
