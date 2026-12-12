import { Fragment, useEffect, useRef, useState } from 'react'
import { DataControls } from './DataControls'
import { demoJournal } from './demo'
import { Explore } from './Explore'
import { Guides } from './Guides'
import type { ChangeJournal, Journal } from './records'
import { loadJournal, updateJournal } from './storage'
import { Timeline } from './Timeline'
import { VisitPrep } from './VisitPrep'

const pages = {
  'start-here': 'Start Here',
  explore: 'Explore',
  'my-timeline': 'My Timeline',
  'visit-prep': 'Visit Prep',
  'my-data': 'My Data',
} as const

type Page = keyof typeof pages
type LoadResult = { state: 'loading' | 'error' } | { state: 'ready'; journal: Journal }

function currentRoute(): { page: Page; demo: boolean } {
  const fragment = window.location.hash.slice(1)
  const demo = fragment === 'demo' || fragment.startsWith('demo/')
  const link = demo ? fragment.slice(5) : fragment
  if (link === 'explore' || link === 'my-timeline' || link === 'visit-prep' || (link === 'my-data' && !demo)) return { page: link, demo }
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
  const journal = route.demo ? demo : data.state === 'ready' ? data.journal : undefined
  const href = (page: string) => '#' + (route.demo ? 'demo/' : '') + page

  useEffect(() => {
    function onHashChange() { setRoute(currentRoute()) }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    document.title = pages[route.page] + ' · Flare & Tell'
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
          {route.page === 'my-data' && <DataControls available={!!journal} apply={apply} />}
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
        {route.demo
          ? 'This journal contains fictional records.'
          : <>Your entries stay in this browser. Clearing browser storage may remove them. <a href="#my-data">Back up your data</a></>}
      </footer>
    </>
  )
}
