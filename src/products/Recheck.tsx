import { useEffect, useMemo, useRef } from 'react'
import type { Match } from '../checker/match'
import type { SavedList } from '../list/list'
import { doubtOf, recheck, type Recheck as Result } from './check'
import { MEDICATED_ADVICE, statusNames, typeNames, type Product } from './product'
import './products.css'

const products = (count: number) => (count === 1 ? '1 product' : `${count} products`)

// What the person's saved products have to do with what was just added to the list. `announce`
// gets the summary for a live region that is already on the page: one that arrives with its
// text is often not read out.
export function Recheck({ saved, damaged, list, keys, name, announce }: { saved: Product[], damaged: number, list: SavedList, keys: string[], name: string, announce: (summary: string) => void }) {
  const result = useMemo(() => recheck(saved, list, keys), [saved, list, keys])
  const { affected, related, unsure, others } = result
  const text = summary(result, saved.length, damaged, name)
  const headline = useRef<HTMLParagraphElement>(null)
  useEffect(() => { announce(text) }, [announce, text])
  // The button that was used can be near the bottom of the screen.
  useEffect(() => { headline.current?.scrollIntoView({ block: 'nearest' }) }, [keys])
  if (!keys.length || !(saved.length + damaged)) return null
  return (
    <section className="recheck" aria-labelledby="recheck-title">
      <h2 id="recheck-title">In your products</h2>
      <p className="recheck-summary" ref={headline}>{text}</p>
      {affected.length > 0 && (
        <ul className="recheck-list">
          {affected.map(({ product, found, check }) => (
            <li key={product.id}>
              <Name product={product} />
              <p>On the label: {found.map((match, at) => <span key={match.index + match.id}>{at > 0 && ', '}<Wording match={match} /></span>)}</p>
              {product.medicated && <p className="recheck-advice">{MEDICATED_ADVICE}</p>}
              {!check.full && <p>It could not be fully checked. {doubtOf(product, check)}</p>}
            </li>
          ))}
        </ul>
      )}
      {related.length > 0 && (
        <>
          <h3>Something related, not a match for {name}</h3>
          <ul className="recheck-list">
            {related.map(({ product, found }) => <li key={product.id}><Name product={product} /><p>On the label: {[...new Set(found.map(match => match.found))].join(', ')}</p></li>)}
          </ul>
        </>
      )}
      {unsure.length > 0 && (
        <>
          <h3>Could not fully check</h3>
          <p>{unsure.length === 1 ? 'This product' : 'These products'} may contain it too.</p>
          <ul className="recheck-list">
            {unsure.map(({ product, check }) => <li key={product.id}><Name product={product} /><p>{doubtOf(product, check)}</p></li>)}
          </ul>
        </>
      )}
      {damaged > 0 && <p className="error">{products(damaged)} could not be read, so {damaged === 1 ? 'it was' : 'they were'} not checked.</p>}
      {others.length > 0 && (
        <>
          <h3>Others you own with no match found</h3>
          <p>The same type of product, with nothing found from your whole list. That does not mean they are safe for you.</p>
          <ul className="recheck-list">
            {others.map(product => <li key={product.id}><Name product={product} /></li>)}
          </ul>
        </>
      )}
    </section>
  )
}

function Name({ product }: { product: Product }) {
  return <p><a href={`#product/${product.id}`}>{product.name}</a> <span className="field-hint">{typeNames[product.type]} · {statusNames[product.status]}</span></p>
}

function Wording({ match }: { match: Match }) {
  return <><strong>{match.found}</strong>{match.found !== match.name && ` (${match.name})`}{match.mayContain && ', listed under “may contain”'}</>
}

// Says everything that is in doubt too. This sentence can be all that a person hears or reads.
function summary({ affected, related, unsure }: Result, total: number, damaged: number, name: string) {
  const inDoubt = unsure.length + damaged
  const sure = total - unsure.length
  const more = affected.length ? ' more' : ''
  const rest = [
    ...(related.length ? [`${related.length}${more} ${related.length === 1 ? 'has' : 'have'} something related to it.`] : []),
    ...(inDoubt ? [`${inDoubt}${more} could not be fully checked.`] : []),
  ]
  if (affected.length) return [`${affected.length} of your ${products(total)} ${contains(affected)} ${name}.`, ...rest].join(' ')
  if (!sure) return `None of your products could be fully checked for ${name}.`
  return [`No match for ${name} in the ${products(sure)} that could be fully checked.`, ...rest].join(' ')
}

function contains(affected: Result['affected']) {
  const verb = affected.length === 1 ? 'contains' : 'contain'
  return affected.some(({ found }) => found.every(match => match.mayContain)) ? `${verb} or may contain` : verb
}
