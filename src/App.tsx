import { useCallback, useEffect, useRef, useState } from 'react'
import { About } from './About'
import { BackupPage } from './backup/BackupPage'
import { inPhoneBrowser } from './backup/StorageWarning'
import { addTerm, emptySaved } from './list/list'
import { MyList, type ListChange, type ListState } from './list/MyList'
import { CHANGES, loadList, updateList } from './list/storage'
import { MyProducts, wholeView, type ProductsState } from './products/MyProducts'
import { Recheck } from './products/Recheck'
import type { Product } from './products/product'
import { ProductView } from './products/ProductView'
import { loadProducts, PRODUCT_CHANGES, saveProduct } from './products/storage'
import { AroundReaction } from './reactions/AroundReaction'
import { ReactionsPage, type ReactionsState } from './reactions/ReactionsPage'
import { loadReactions, REACTION_CHANGES } from './reactions/storage'
import { ScanLabel } from './scanner/ScanLabel'

const titles = { check: 'Check a label', 'my-products': 'My products', 'my-list': 'My list', backup: 'Backup', about: 'About and privacy', product: 'Product', reactions: 'Reactions and flares', reaction: 'What was in use' } as const

type Page = keyof typeof titles

// The icons are a label under a lens, a bottle and a checklist.
const tabs = [
  { link: 'check', name: 'Check', icon: 'M6 3h9l3 3v4M6 3v18h5M9 8h5M9 12h3M20.5 20.5l-2.6-2.6M19 15.5a3.5 3.5 0 1 1-7 0a3.5 3.5 0 0 1 7 0' },
  { link: 'my-products', name: 'My products', icon: 'M9.5 3h5v3.5h-5zM8 21h8a1.5 1.5 0 0 0 1.5-1.5V11a4.5 4.5 0 0 0-3-4.5h-5a4.5 4.5 0 0 0-3 4.5v8.500A1.5 1.5 0 0 0 8 21M6.500 12.500h11M6.500 17h11' },
  { link: 'my-list', name: 'My list', icon: 'M4 6l1.500 1.500L8 5M4 12l1.500 1.500L8 11M4 18l1.500 1.500L8 17M11.500 6.500H20M11.500 12.500H20M11.500 18.500H20' },
] as const

// Pages about something saved, which is named in the address.
const belongsTo = { product: 'my-products', reaction: 'reactions' } as const

interface Route { page: Page, id?: string }

// Every other address, including links into the retired journal, opens the label check.
function currentRoute(): Route {
  const [link = '', id] = window.location.hash.slice(1).split('/')
  if (link === 'product' || link === 'reaction') return id ? { page: link, id } : { page: belongsTo[link] }
  return { page: Object.hasOwn(titles, link) ? link as Page : 'check' }
}

export function App() {
  const [{ page, id }, setRoute] = useState(currentRoute)
  const lastPage = useRef(page)
  const nav = useRef<HTMLElement>(null)
  const [list, setList] = useState<ListState>({ state: 'loading' })
  const read = useCallback(() => loadList().then(
    loaded => setList({ state: 'ready', list: loaded }),
    () => setList({ state: 'error' }),
  ), [])
  const [products, setProducts] = useState<ProductsState>({ state: 'loading' })
  const [view, setView] = useState(wholeView)
  const [notice, setNotice] = useState('')
  const readProducts = useCallback(() => loadProducts().then(
    loaded => setProducts({ state: 'ready', ...loaded }),
    () => setProducts({ state: 'error' }),
  ), [])

  const [reactions, setReactions] = useState<ReactionsState>({ state: 'loading' })
  const readReactions = useCallback(() => loadReactions().then(
    loaded => setReactions({ state: 'ready', ...loaded }),
    () => setReactions({ state: 'error' }),
  ), [])

  useEffect(() => {
    const following = [[CHANGES, read], [PRODUCT_CHANGES, readProducts], [REACTION_CHANGES, readReactions]] as const
    const channels = following.map(([name, readAgain]) => {
      void readAgain()
      const channel = new BroadcastChannel(name)
      channel.onmessage = () => void readAgain()
      return channel
    })
    return () => channels.forEach(channel => channel.close())
  }, [read, readProducts, readReactions])

  // The page scrolls a focused control clear of the bar (`scroll-padding-bottom`), but Safari
  // leaves text fields, and larger text, partly behind it.
  useEffect(() => {
    // Only for the Tab key. A page that moves while a mouse or finger is down makes it miss.
    let tabbing = false
    const onKey = ({ key }: KeyboardEvent) => { tabbing = key === 'Tab' }
    const onPointer = () => { tabbing = false }
    function clearBar({ target }: FocusEvent) {
      const bar = nav.current
      if (!tabbing || !bar || !(target instanceof HTMLElement) || bar.contains(target) || getComputedStyle(bar).position !== 'fixed') return
      requestAnimationFrame(() => {
        const { top, bottom } = target.getBoundingClientRect()
        const hidden = bottom + 12 - bar.getBoundingClientRect().top
        // One taller than the space starts at the top of it.
        if (hidden > 0 && top > 12) window.scrollBy(0, Math.min(hidden, top - 12))
      })
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('focusin', clearBar)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('focusin', clearBar)
    }
  }, [])

  async function save(change: ListChange) {
    // Show the change at once, so the next tap or download builds on it rather than on the
    // list as it was. If the write fails, go back to what is stored.
    setList(shown => shown.state === 'ready' ? { state: 'ready', list: change(shown.list) } : shown)
    try {
      setList({ state: 'ready', list: await updateList(change) })
    } catch (error) {
      await read()
      throw error
    }
  }

  async function addProduct(product: Product) {
    // A search or filter could hide what was just saved.
    setView(wholeView)
    await saveProduct(product)
    await readProducts()
    setNotice(`Saved ${product.name}.`)
    window.location.hash = 'my-products'
  }

  const shownList = list.state === 'ready' ? list.list : emptySaved
  const hasSaved = shownList.added.length + shownList.terms.length + shownList.muted.length > 0 || (products.state === 'ready' && products.products.length > 0)
    || (reactions.state === 'ready' && reactions.reactions.length > 0)
  const atRisk = hasSaved && inPhoneBrowser()
  const product = products.state === 'ready' ? products.products.find(candidate => candidate.id === id) : undefined

  function afterAdding(keys: string[], name: string, announce: (summary: string) => void) {
    if (products.state !== 'ready') {
      return products.state === 'loading' ? <p role="status">Opening your products…</p>
        : <p className="error" role="alert">Your products could not be opened, so they were not checked for {name}.</p>
    }
    return <Recheck saved={products.products} damaged={products.damaged} list={shownList} keys={keys} name={name} announce={announce} />
  }

  async function afterDeleting(name: string) {
    // Leave first, so that the page does not say that the product is missing.
    window.location.hash = 'my-products'
    setNotice(`Deleted ${name}.`)
    await readProducts()
  }

  // A result must not look clean while the person's own list is not part of it.
  const listDoubt = list.state === 'loading' ? 'Your list is still opening, so it is not part of this check yet.'
    : list.state === 'error' ? 'Your list could not be opened, so it is not part of this check.'
      : undefined

  useEffect(() => {
    function onHashChange() { setRoute(currentRoute()) }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    document.title = titles[page] + ' · Flare & Tell'
    if (lastPage.current !== page) {
      document.getElementById('page-title')?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
      // What was said about the page being left no longer applies.
      if (lastPage.current === 'my-products') setNotice('')
      lastPage.current = page
    }
  }, [page])

  return (
    <>
      <a className="skip-link" href="#main-content" onClick={(event) => {
        event.preventDefault()
        document.getElementById('main-content')?.focus()
      }}>Skip to main content</a>
      <header className="site-header">
        <div className="shell header-layout">
          <a className="brand" href="#check">
            Flare &amp; Tell
          </a>
          <nav ref={nav} aria-label="Main navigation">
            {tabs.map(({ link, name, icon }) => (
              <a key={link} href={'#' + link} aria-current={page === link ? 'page' : link === 'my-products' && ['product', 'reactions', 'reaction'].includes(page) ? true : undefined}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
                {name}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main className="shell" id="main-content" tabIndex={-1}>
        {page === 'about' && <About />}
        {page === 'backup' && <BackupPage list={list.state === 'ready' ? list.list : undefined} saved={products.state === 'ready' ? products.products : undefined}
          reactions={reactions.state === 'ready' ? reactions.reactions : undefined}
          damaged={{ products: products.state === 'ready' ? products.damaged : 0, reactions: reactions.state === 'ready' ? reactions.damaged : 0 }}
          failed={{ list: list.state === 'error', products: products.state === 'error', reactions: reactions.state === 'error' }} />}
        {page === 'my-list' && <MyList data={list} save={save} atRisk={atRisk} afterAdding={afterAdding} />}
        {page === 'my-products' && <MyProducts data={products} list={list.state === 'ready' ? list.list : undefined} listDoubt={listDoubt} notice={notice} atRisk={atRisk} view={view} setView={setView}
          addToList={name => save(current => addTerm(current, name)?.list ?? current)} />}
        {page === 'reactions' && <ReactionsPage data={reactions} />}
        {page === 'reaction' && <AroundReaction id={id} reactions={reactions} products={products} list={list.state === 'ready' ? list.list : undefined} listDoubt={listDoubt} />}
        {page === 'product' && product && <ProductView key={product.id} product={product} list={shownList} listDoubt={listDoubt} onDeleted={name => void afterDeleting(name)} />}
        {page === 'product' && !product && (
          <section aria-labelledby="page-title">
            <div className="page-intro"><h1 id="page-title" tabIndex={-1}>Product</h1></div>
            <p role="status">{products.state === 'loading' ? 'Opening your products…'
              : products.state === 'error' ? 'Your products could not be opened. Check that this browser allows site storage, then reload.'
                : 'This product is not saved in this browser.'}</p>
            <p><a className="back-link" href="#my-products">My products</a></p>
          </section>
        )}
        {page === 'check' && <ScanLabel list={shownList} listDoubt={listDoubt} saveProduct={addProduct} />}
      </main>
      <footer className="shell site-footer">
        <p className="disclaimer">Flare &amp; Tell does not give medical advice. <a href="#about">About and privacy</a></p>
        <details className="home-screen-help">
          <summary>Add to home screen</summary>
          <p><strong>iPhone Safari</strong><br />
            Open Share and tap <strong>Add to Home Screen</strong>. Turn on <strong>Open as Web App</strong> if you see it, then tap <strong>Add</strong>.
          </p>
          <p><strong>Android Chrome</strong><br />
            Open the Chrome menu and choose <strong>Install and create shortcut</strong> or <strong>Add to home screen</strong>.
            Choose <strong>Install</strong> to open in its own window, or <strong>Create shortcut</strong> to open in Chrome.
          </p>
        </details>
      </footer>
    </>
  )
}
