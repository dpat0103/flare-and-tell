import { Fragment, useEffect, useRef, useState } from 'react'
import { About } from './About'
import { DataControls } from './DataControls'
import { demoJournal } from './demo'
import { Explore } from './Explore'
import { Guides } from './Guides'
import type { ChangeJournal, Journal } from './records'
import { requestPersistence } from './persistence'
import { ScanLabel } from './scanner/ScanLabel'
import { loadJournal, updateJournal } from './storage'
import { Timeline } from './Timeline'
import { VisitPrep } from './VisitPrep'

const pages = {
  'start-here': 'Start Here',
  explore: 'Explore',
  'my-timeline': 'My Timeline',
  'visit-prep': 'Visit Prep',
  'scan-label': 'Scan a Label',
  'my-data': 'My Data',
} as const

const titles = { ...pages, about: 'About and privacy' } as const

type Page = keyof typeof titles
type LoadResult = { state: 'loading' | 'error' } | { state: 'ready'; journal: Journal }

function currentRoute(): { page: Page; demo: boolean } {
  const fragment = window.location.hash.slice(1)
  const demo = fragment === 'demo' || fragment.startsWith('demo/')
  const link = demo ? fragment.slice(5) : fragment
  if (link === 'explore' || link === 'my-timeline' || link === 'visit-prep' || link === 'scan-label' || link === 'about' || (link === 'my-data' && !demo)) return { page: link, demo }
  return { page: fragment === 'demo' ? 'my-timeline' : 'start-here', demo }
}

export function App() {
  const [route, setRoute] = useState(currentRoute)
  const [data, setData] = useState<LoadResult>({ state: 'loading' })
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [demo, setDemo] = useState(demoJournal)
  const [demoReset, setDemoReset] = useState(0)
  const demoRef = useRef(demoJournal)
  const lastRoute = useRef(route)
  const persistenceRequested = useRef(false)
  const journal = route.demo ? demo : data.state === 'ready' ? data.journal : undefined
  const href = (page: string) => '#' + (route.demo ? 'demo/' : '') + page

  useEffect(() => {
    function onHashChange() { setRoute(currentRoute()) }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    document.title = titles[route.page] + ' · Flare & Tell'
    if (lastRoute.current.page !== route.page || lastRoute.current.demo !== route.demo) {
      document.getElementById('page-title')?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
      lastRoute.current = route
    }
  }, [route])

  useEffect(() => {
    if (route.demo) return
    let active = true
    loadJournal().then(
      (loaded) => { if (active) setData({ state: 'ready', journal: loaded }) },
      () => { if (active) setData({ state: 'error' }) },
    )
    return () => { active = false }
  }, [loadAttempt, route.demo])

  async function apply(change: ChangeJournal) {
    if (route.demo) {
      const next = change(demoRef.current)
      demoRef.current = next
      setDemo(next)
      return
    }
    const next = await updateJournal(change)
    setData({ state: 'ready', journal: next })
    // Ask once the person has saved something, not on a first look at the app, and not
    // right after they cleared it (Firefox shows a permission prompt).
    const hasRecords = next.events.length > 0 || next.questions.length > 0 || next.products.length > 0
    if (hasRecords && !persistenceRequested.current) {
      persistenceRequested.current = true
      void requestPersistence()
    }
  }

  function resetDemo() {
    demoRef.current = demoJournal
    setDemo(demoJournal)
    setDemoReset((value) => value + 1)
  }

  return (
    <>
      <a className="skip-link" href="#main-content" onClick={(event) => {
        event.preventDefault()
        document.getElementById('main-content')?.focus()
      }}>Skip to main content</a>
      <header className="site-header">
        <div className="shell header-layout">
          <a className="brand" href={href('start-here')}>
            <span className="brand-mark" aria-hidden="true">✦</span>
            Flare &amp; Tell
          </a>
          <nav aria-label="Main navigation">
            {Object.entries(pages).filter(([key]) => !route.demo || key !== 'my-data').map(([key, label]) => (
              <a key={key} href={href(key)} aria-current={key === route.page ? 'page' : undefined}>{label}</a>
            ))}
          </nav>
        </div>
      </header>
      <main className="shell" id="main-content" tabIndex={-1}>
        {route.demo && (
          <div className="demo-banner">
            <p><strong>Fictional demo</strong> · Changes here last until you reload or reset.</p>
            <div>
              <button className="button secondary" onClick={resetDemo}>Reset demo</button>
              <a className="button secondary" href="#my-timeline">Exit demo</a>
            </div>
          </div>
        )}
        <Fragment key={route.demo ? 'demo-' + demoReset : 'personal'}>
          {route.page === 'start-here' && <Guides journal={journal} apply={apply} timelineHref={href('my-timeline')} demo={route.demo} />}
          {route.page === 'explore' && <Explore journal={journal} apply={apply} visitHref={href('visit-prep')} />}
          {route.page === 'my-timeline' && <Timeline journal={journal} apply={apply} visitHref={href('visit-prep')} />}
          {route.page === 'visit-prep' && <VisitPrep journal={journal} demo={route.demo} timelineHref={href('my-timeline')} guideHref={href('start-here')} />}
          {route.page === 'scan-label' && <ScanLabel />}
          {route.page === 'my-data' && <DataControls available={!!journal} apply={apply} />}
          {route.page === 'about' && <About demo={route.demo} />}
        </Fragment>
        {!route.demo && data.state === 'loading' && <p className="panel load-message" role="status">Opening your journal…</p>}
        {!route.demo && data.state === 'error' && (
          <div className="panel load-message">
            <p className="error" role="alert">Your journal could not open. Check that this browser allows site storage and try again.</p>
            <button className="button primary" onClick={() => {
              setData({ state: 'loading' })
              setLoadAttempt((attempt) => attempt + 1)
            }}>Try again</button>
          </div>
        )}
      </main>
      <footer className="shell site-footer">
        <p className="disclaimer">Flare &amp; Tell organizes what you record. It does not give medical advice. <a href={href('about')}>About and privacy</a></p>
        {route.demo
          ? <p>This journal contains fictional records.</p>
          : <>
              <p>Your entries stay in this browser. Clearing browser storage may remove them. <a href="#my-data">Back up your data</a></p>
              <details className="home-screen-help">
                <summary>Add to home screen</summary>
                <p>Begin at the <a href="/">Flare &amp; Tell home page</a> so a browser shortcut opens Start Here.</p>
                <p><strong>iPhone Safari</strong><br />
                  Open Share and tap <strong>Add to Home Screen</strong>. Turn on <strong>Open as Web App</strong> if you see it, then tap <strong>Add</strong>.
                </p>
                <p><strong>Android Chrome</strong><br />
                  Open the Chrome menu and choose <strong>Install and create shortcut</strong> or <strong>Add to home screen</strong>.
                  Choose <strong>Install</strong> to open in its own window, or <strong>Create shortcut</strong> to open in Chrome.
                </p>
                <p>If the icon opens an empty journal, go back to the browser where you saved your entries.
                  Use <a href="#my-data">My Data</a> to download a JSON backup, then open <strong>My Data</strong> from the icon and restore the file.
                  Restoring replaces the journal where you open the backup.
                </p>
              </details>
            </>}
      </footer>
    </>
  )
}
