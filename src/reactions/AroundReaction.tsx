import { useMemo } from 'react'
import { dateText } from '../dates'
import type { SavedList } from '../list/list'
import { checkProduct } from '../products/check'
import { Outcome, type ProductsState } from '../products/MyProducts'
import { MEDICATED_ADVICE, statusNames, typeNames, type Product } from '../products/product'
import type { Products } from '../products/storage'
import { datesText, inUse, spanText, usesOf } from '../products/use'
import { around, daysBefore, WINDOW_DAYS } from './around'
import { reactionText, type Reaction } from './reaction'
import type { ReactionsState } from './ReactionsPage'
import './reactions.css'

interface Props {
  // Undefined while the person's list is not available, when nothing can be checked.
  list?: SavedList
  // Why the list is not available.
  listDoubt?: string
}

export function AroundReaction({ id, reactions, products, ...rest }: Props & { id?: string, reactions: ReactionsState, products: ProductsState }) {
  const reaction = reactions.state === 'ready' ? reactions.reactions.find(candidate => candidate.id === id) : undefined
  return (
    <section className="around" aria-labelledby="page-title">
      <p><a className="back-link" href="#reactions">Reactions and flares</a></p>
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>What was in use</h1>
        {reaction && <p>Reaction or flare: {reactionText(reaction)}</p>}
      </div>
      {!reaction ? <p role="status">{reactions.state === 'loading' ? 'Opening your reactions…'
        : reactions.state === 'error' ? 'Your reactions could not be opened. Check that this browser allows site storage, then reload.'
          : 'This reaction is not saved in this browser.'}</p> : (
        <>
          <div className="panel">
            <p>This lists what you recorded. It cannot tell what caused a reaction.</p>
            <ul className="around-limits">
              <li>A product you have used for a long time can still be involved.</li>
              <li>Things that are not recorded here matter too.</li>
              <li>A dermatologist can do a patch test to look for contact allergies.</li>
            </ul>
          </div>
          {products.state === 'loading' && <p role="status">Opening your products…</p>}
          {products.state === 'error' && <p className="error" role="alert">Your products could not be opened, so none are listed here. Check that this browser allows site storage, then reload.</p>}
          {products.state === 'ready' && <Groups reaction={reaction} data={products} {...rest} />}
        </>
      )}
    </section>
  )
}

function Groups({ reaction: { began }, data, list, listDoubt }: Props & { reaction: Reaction, data: Products }) {
  const groups = useMemo(() => around(data.products, began), [data, began])
  const hasList = !!list && list.added.length + list.terms.length > 0
  const since = dateText(daysBefore(began, WINDOW_DAYS))
  const rows = (products: Product[]) => products.map(product => <Row key={product.id} product={product} list={list} hasList={hasList} />)
  const shown = [
    ['changed', `Started or stopped in the ${WINDOW_DAYS} days before`, `From ${since} to ${dateText(began)}, the day the reaction started.`],
    ['using', 'Already in use', `Started before ${since}, and in use when the reaction started.`],
    ['unknown', 'Dates not recorded', 'The dates you recorded do not say whether these were in use.'],
  ] as const

  return (
    <>
      {data.damaged > 0 && <p className="error" role="alert">{data.damaged === 1 ? '1 saved product' : `${data.damaged} saved products`} could not be read, so {data.damaged === 1 ? 'it is' : 'they are'} not in any group here. Nothing was deleted.</p>}
      {!list && <p className="error" role="status">{listDoubt}</p>}
      {list && !hasList && data.products.length > 0 && <p>Your list is empty, so there is nothing of your own to compare these with. <a href="#my-list">Add what you react to</a>.</p>}
      {!data.products.length && !data.damaged && <p>You have no saved products. <a href="#check">Check a label</a>, then save it to My products.</p>}
      {data.products.length > 0 && shown.map(([group, title, hint]) => (
        <section key={group} className="around-group" aria-labelledby={'around-' + group}>
          <h2 id={'around-' + group}>{title}</h2>
          <p className="field-hint">{hint}</p>
          {groups[group].length ? <ul className="product-list">{rows(groups[group])}</ul> : <p>None.</p>}
        </section>
      ))}
      {groups.outside.length > 0 && (
        <section className="around-group" aria-labelledby="around-outside">
          <h2 id="around-outside">Outside that time</h2>
          <details className="around-outside">
            <summary>{groups.outside.length === 1 ? '1 product' : `${groups.outside.length} products`} with recorded dates outside that time</summary>
            <ul className="product-list">{rows(groups.outside)}</ul>
          </details>
        </section>
      )}
    </>
  )
}

function Row({ product, list, hasList }: { product: Product, list?: SavedList, hasList: boolean }) {
  const check = useMemo(() => (list ? checkProduct(product, list) : undefined), [product, list])
  const uses = usesOf(product)
  const dates = uses === 'unreadable' ? []
    // Without the first line, a product in use whose start is unknown would look as if it had stopped.
    : [...(inUse(product.status) ? [spanText(uses.current ?? { id: '' }, true)] : []), ...uses.past.map(use => spanText(use, false))]
  return (
    <li className="panel">
      <h3><a href={`#product/${product.id}`}>{product.name}</a></h3>
      <p className="product-facts">{[product.brand, typeNames[product.type], statusNames[product.status]].filter(Boolean).join(' · ')}</p>
      {(dates.length ? dates : [datesText(product) || 'Dates not recorded']).map((text, at) => <p key={at} className="product-facts">{text}</p>)}
      {check && <Outcome product={product} check={check} hasList={hasList} />}
      {/* Outcome says this only beside a match, but any product listed here can look like a suspect. */}
      {product.medicated && !check?.yours.length && <p className="outcome">{MEDICATED_ADVICE}</p>}
    </li>
  )
}
