import { useCallback, useEffect, useRef, useState } from 'react'
import { About } from './About'
import { emptySaved, type SavedList } from './list/list'
import { MyList, type ListChange, type ListState } from './list/MyList'
import { CHANGES, loadList, replaceList, updateList } from './list/storage'
import { MyProducts, type ProductsState } from './products/MyProducts'
import type { Product } from './products/product'
import { loadProducts, PRODUCT_CHANGES, saveProduct } from './products/storage'
import { ScanLabel } from './scanner/ScanLabel'

const titles = { check: 'Check a label', 'my-products': 'My products', 'my-list': 'My list', about: 'About and privacy' } as const

type Page = keyof typeof titles

// Every other address, including links into the retired journal, opens the label check.
function currentPage(): Page {
  const link = window.location.hash.slice(1)
  return Object.hasOwn(titles, link) ? link as Page : 'check'
}

export function App() {
  const [page, setPage] = useState(currentPage)
  const lastPage = useRef(page)
  const [list, setList] = useState<ListState>({ state: 'loading' })
  const read = useCallback(() => loadList().then(
    loaded => setList({ state: 'ready', list: loaded }),
    () => setList({ state: 'error' }),
  ), [])
  const [products, setProducts] = useState<ProductsState>({ state: 'loading' })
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

  async function replace(next: SavedList) {
    await replaceList(next)
    setList({ state: 'ready', list: next })
  }

  async function addProduct(product: Product) {
    await saveProduct(product)
    await readProducts()
    setNotice(`Saved ${product.name}.`)
    window.location.hash = 'my-products'
  }

  // A result must not look clean while the person's own list is not part of it.
  const listDoubt = list.state === 'loading' ? 'Your list is still opening, so it is not part of this check yet.'
    : list.state === 'error' ? 'Your list could not be opened, so it is not part of this check.'
      : undefined

  useEffect(() => {
    function onHashChange() { setPage(currentPage()) }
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
            <a href="#my-products" aria-current={page === 'my-products' ? 'page' : undefined}>My products</a>
            <a href="#my-list" aria-current={page === 'my-list' ? 'page' : undefined}>My list</a>
          </nav>
        </div>
      </header>
      <main className="shell" id="main-content" tabIndex={-1}>
        {page === 'about' && <About />}
        {page === 'my-list' && <MyList data={list} save={save} replace={replace} />}
        {page === 'my-products' && <MyProducts data={products} list={list.state === 'ready' ? list.list : undefined} listDoubt={listDoubt} notice={notice} />}
        {page === 'check' && <ScanLabel list={list.state === 'ready' ? list.list : emptySaved} listDoubt={listDoubt} saveProduct={addProduct} />}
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
