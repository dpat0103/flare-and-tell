import { useMemo, useRef, useState } from 'react'
import { entryKey, termKey, type SavedList } from '../list/list'
import { statusNames, typeNames, type Product } from './product'
import { MIN_SEARCH, searchProducts, type Hit, type Search } from './search'

export function SearchResults({ products, query, list, onAdd, onSearch }: {
  products: Product[], query: string, list?: SavedList, onAdd: (query: string) => Promise<void>, onSearch: (query: string) => void,
}) {
  const result = useMemo(() => searchProducts(products, query), [products, query])
  if (!result) return <p className="products-note" role="status">Type at least {MIN_SEARCH} letters.</p>
  const { name, known, suggestions, listed, maybe, related, unsure } = result
  const onList = !!list && [...list.added.map(entryKey), ...list.terms.map(termKey)].includes(result.key)
  return (
    <section className="panel recheck" aria-labelledby="search-title">
      <h2 id="search-title">{name}</h2>
      <p role="status" className="recheck-summary">{summary(result, products.length)}</p>
      {!known && <p>Only this spelling was searched, not other names for it.</p>}
      {suggestions.length > 0 && (
        <div className="search-suggestions">
          <p>These have it in one of their names. Search for one to find its other names too.</p>
          <div className="entry-actions">{suggestions.map(suggestion => <button key={suggestion} className="button secondary" onClick={() => onSearch(suggestion)}>{suggestion}</button>)}</div>
        </div>
      )}
      <Hits hits={listed} query={query} />
      {maybe.length > 0 && (
        <>
          <h3>May be the same</h3>
          <p>The label has a name that is close to it, or that includes it.</p>
          <Hits hits={maybe} query={query} />
        </>
      )}
      {related.length > 0 && (
        <>
          <h3>Related, not the same</h3>
          <p>A label check reports these as related to {name}.</p>
          <Hits hits={related} query={query} />
        </>
      )}
      {unsure.length > 0 && (
        <>
          <h3>Could not fully check</h3>
          <p>{unsure.length === 1 ? 'This list is' : 'These lists are'} incomplete, not confirmed or missing some of the label’s text, so {name} may be in {unsure.length === 1 ? 'it' : 'them'} too.</p>
          <Hits hits={unsure.map(product => ({ product, names: [] }))} query={query} />
        </>
      )}
      {list?.muted.some(id => entryKey(id) === result.key) && <p>You said you tolerate {name}. Adding it to your list flags it again.</p>}
      {list && <AddToList key={result.key} name={name} onList={onList} onAdd={() => onAdd(query)} />}
    </section>
  )
}

function summary({ name, known, listed, without }: Search, total: number) {
  if (listed.length) return known ? `${name} is listed in ${listed.length} of your ${count(total)}.` : `${listed.length} of your ${count(total)} ${listed.length === 1 ? 'has' : 'have'} a name with “${name}” in it.`
  if (!without) return `No label lists “${name}”, but check the products below.`
  return known ? `${name} was not found in ${count(without)}.` : `No name with “${name}” in it was found in ${count(without)}.`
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
