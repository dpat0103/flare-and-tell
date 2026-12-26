import { useEffect, useRef, useState } from 'react'
import { About } from './About'
import { ScanLabel } from './scanner/ScanLabel'

const titles = { check: 'Check a label', about: 'About and privacy' } as const

type Page = keyof typeof titles

// Every other address, including links into the retired journal, opens the label check.
function currentPage(): Page {
  return window.location.hash === '#about' ? 'about' : 'check'
}

export function App() {
  const [page, setPage] = useState(currentPage)
  const lastPage = useRef(page)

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
            <a href="#about" aria-current={page === 'about' ? 'page' : undefined}>About</a>
          </nav>
        </div>
      </header>
      <main className="shell" id="main-content" tabIndex={-1}>
        {page === 'about' ? <About /> : <ScanLabel />}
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
