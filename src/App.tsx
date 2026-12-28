import { useCallback, useEffect, useRef, useState } from 'react'
import { About } from './About'
import { BackupPage } from './backup/BackupPage'
import { addTerm, emptySaved } from './list/list'
import { MyList, type ListChange, type ListState } from './list/MyList'
import { CHANGES, loadList, updateList } from './list/storage'
import { MyProducts, wholeView, type ProductsState } from './products/MyProducts'
import { Recheck } from './products/Recheck'
import type { Product } from './products/product'
import { ProductView } from './products/ProductView'
import { loadProducts, PRODUCT_CHANGES, saveProduct } from './products/storage'
import { ScanLabel } from './scanner/ScanLabel'

const titles = { check: 'Check a label', 'my-products': 'My products', 'my-list': 'My list', backup: 'Backup', about: 'About and privacy', product: 'Product' } as const

type Page = keyof typeof titles

interface Route { page: Page, productId?: string }

// Every other address, including links into the retired journal, opens the label check.
function currentRoute(): Route {
  const [link = '', productId] = window.location.hash.slice(1).split('/')
  if (link === 'product') return productId ? { page: link, productId } : { page: 'my-products' }
  return { page: Object.hasOwn(titles, link) ? link as Page : 'check' }
}

export function App() {
  const [{ page, productId }, setRoute] = useState(currentRoute)
  const lastPage = useRef(page)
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

  useEffect(() => {
    const following = [[CHANGES, read], [PRODUCT_CHANGES, readProducts]] as const
    const channels = following.map(([name, readAgain]) => {
      void readAgain()
      const channel = new BroadcastChannel(name)
      channel.onmessage = () => void readAgain()
      return channel
    })
    return () => channels.forEach(channel => channel.close())
  }, [read, readProducts])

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
  const product = products.state === 'ready' ? products.products.find(candidate => candidate.id === productId) : undefined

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
          <nav aria-label="Main navigation">
            <a href="#check" aria-current={page === 'check' ? 'page' : undefined}>Check</a>
            <a href="#my-products" aria-current={page === 'my-products' ? 'page' : page === 'product' ? true : undefined}>My products</a>
            <a href="#my-list" aria-current={page === 'my-list' ? 'page' : undefined}>My list</a>
          </nav>
        </div>
      </header>
      <main className="shell" id="main-content" tabIndex={-1}>
        {page === 'about' && <About />}
        {page === 'backup' && <BackupPage list={list.state === 'ready' ? list.list : undefined} saved={products.state === 'ready' ? products.products : undefined}
          damaged={products.state === 'ready' ? products.damaged : 0} failed={{ list: list.state === 'error', products: products.state === 'error' }} />}
        {page === 'my-list' && <MyList data={list} save={save} afterAdding={afterAdding} />}
        {page === 'my-products' && <MyProducts data={products} list={list.state === 'ready' ? list.list : undefined} listDoubt={listDoubt} notice={notice} view={view} setView={setView}
          addToList={name => save(current => addTerm(current, name)?.list ?? current)} />}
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
