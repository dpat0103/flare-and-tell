import { useEffect, useRef, useState } from 'react'
import guidePhoto from './assets/start-here.jpg'
import { ProductForm, QuestionForm } from './JournalForms'
import { dateLabel, productActions, productOptions, timelineEntries, visitPreview } from './records'
import type { Journal, ProductEventInput } from './records'
import { loadJournal, saveProductEvent, saveQuestion } from './storage'

const pages = {
  'start-here': 'Start Here',
  'my-timeline': 'My Timeline',
  'visit-prep': 'Visit Prep',
} as const

type Page = keyof typeof pages
type LoadResult = { state: 'loading' | 'error' } | { state: 'ready'; journal: Journal }

function currentPage(): Page {
  const fragment = window.location.hash.slice(1)
  if (fragment === 'my-timeline' || fragment === 'visit-prep') return fragment
  return 'start-here'
}

function StartHere({ data, onSave }: { data: LoadResult; onSave: (text: string) => Promise<void> }) {
  return (
    <>
      <div className="guide-hero">
        <div className="hero-copy">
          <h1 id="page-title" tabIndex={-1}>Newly diagnosed<br className="desktop-break" /> with eczema?</h1>
          <p>Start with one question for your clinician and a record of what changed. Bring both to your next visit.</p>
          <div className="hero-actions">
            {data.state === 'ready' && <a className="button primary" href="#visit-question">Write a question</a>}
            <a className="text-link" href="#my-timeline">Open my timeline <span aria-hidden="true">→</span></a>
          </div>
        </div>
        <img src={guidePhoto} width={1080} height={720} alt="" fetchPriority="high" />
      </div>
      <div className="content-grid guide-content">
        <article className="guide">
          <h2>Get ready for your next visit</h2>
          <h3>Ask what type you have</h3>
          <p>Eczema is a name for several skin conditions. If you’re unsure what type you were diagnosed with, write down that question and bring it to your clinician.</p>
          <h3>Keep a short record</h3>
          <p>Note what changed and when, such as starting a new product. If the exact date is unclear, save the month you remember or mark the date as unknown.</p>
          <div className="sources">
            <p>Sources checked <time dateTime="2026-12-11">December 11, 2026</time></p>
            <ul>
              <li><a href="https://nationaleczema.org/new-diagnosis/" rel="noreferrer">National Eczema Association guide to a new diagnosis</a></li>
              <li><a href="https://nationaleczema.org/prepare-for-dermatology-appointment/" rel="noreferrer">National Eczema Association appointment guide</a></li>
            </ul>
          </div>
        </article>
        {data.state === 'ready' && <QuestionForm question={data.journal.question} onSave={onSave} />}
      </div>
    </>
  )
}

function EntryList({ entries }: { entries: ReturnType<typeof timelineEntries> }) {
  return (
    <ul className="entry-list">
      {entries.map((entry) => (
        <li key={entry.id}>
          <div className="entry-name">{productActions[entry.action]} {entry.productName}</div>
          <div className="entry-date">{dateLabel(entry.observedDate)}</div>
          {entry.whereUsed && (
            <dl className="entry-detail">
              <dt>Where used</dt>
              <dd>{entry.whereUsed}</dd>
            </dl>
          )}
        </li>
      ))}
    </ul>
  )
}

function Timeline({ data, onSave }: { data: LoadResult; onSave: (event: ProductEventInput) => Promise<void> }) {
  const [filterProductId, setFilterProductId] = useState('')
  const entries = data.state === 'ready' ? timelineEntries(data.journal) : []
  const visibleEntries = filterProductId ? entries.filter((entry) => entry.productId === filterProductId) : entries
  return (
    <>
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>My Timeline</h1>
        <p>Record when you use a product and see how its use changed over time.</p>
      </div>
      {data.state === 'ready' && (
        <div className="content-grid">
          <ProductForm products={data.journal.products} onSave={onSave} />
          <section className="panel" aria-labelledby="timeline-heading">
            <h2 id="timeline-heading">Product history</h2>
            {data.journal.products.length > 0 && (
              <div className="product-filter">
                <label htmlFor="product-history-filter">Filter by product</label>
                <select id="product-history-filter" value={filterProductId} onChange={(event) => setFilterProductId(event.target.value)}>
                  <option value="">All products</option>
                  {productOptions(data.journal.products).map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
              </div>
            )}
            {visibleEntries.length > 0
              ? <EntryList entries={visibleEntries} />
              : <p>{filterProductId ? 'No updates for this product.' : 'Your first product update will appear here.'}</p>}
            <a className="text-link panel-link" href="#visit-prep">Preview my visit summary <span aria-hidden="true">→</span></a>
          </section>
        </div>
      )}
    </>
  )
}

function VisitPrep({ data }: { data: LoadResult }) {
  const [includeUnknown, setIncludeUnknown] = useState(false)
  const report = data.state === 'ready' ? visitPreview(data.journal, includeUnknown) : undefined
  const hasUnknown = data.state === 'ready' && data.journal.events.some((event) => event.observedDate.precision === 'unknown')

  return (
    <>
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>Visit Prep</h1>
        <p>Review your product history and the question you want to discuss with your clinician.</p>
      </div>
      {report && (
        <article className="panel report" aria-labelledby="summary-heading">
          <h2 id="summary-heading">Visit summary preview</h2>
          <section aria-labelledby="report-entries">
            <h3 id="report-entries">Product history</h3>
            {report.dated.length > 0 && <EntryList entries={report.dated} />}
            {!report.dated.length && !report.undated.length && <p>No product updates to show. <a href="#my-timeline">Open my timeline</a></p>}
            {hasUnknown && (
              <label className="include-option">
                <input type="checkbox" checked={includeUnknown} onChange={(event) => setIncludeUnknown(event.target.checked)} />
                Include entries with unknown dates
              </label>
            )}
            {report.undated.length > 0 && (
              <>
                <h4>Unknown dates</h4>
                <EntryList entries={report.undated} />
              </>
            )}
          </section>
          <section aria-labelledby="report-question">
            <h3 id="report-question">Question for my clinician</h3>
            {report.question
              ? <p className="saved-question">{report.question}</p>
              : <p>No question saved. <a href="#start-here">Write a question in Start Here</a></p>}
          </section>
        </article>
      )}
    </>
  )
}

export function App() {
  const [page, setPage] = useState(currentPage)
  const [data, setData] = useState<LoadResult>({ state: 'loading' })
  const [loadAttempt, setLoadAttempt] = useState(0)
  const lastPage = useRef(page)

  useEffect(() => {
    function onHashChange() { setPage(currentPage()) }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    document.title = `${pages[page]} · Flare & Tell`
    if (lastPage.current !== page) {
      document.getElementById('page-title')?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
      lastPage.current = page
    }
  }, [page])

  useEffect(() => {
    let active = true
    loadJournal().then(
      (journal) => { if (active) setData({ state: 'ready', journal }) },
      () => { if (active) setData({ state: 'error' }) },
    )
    return () => { active = false }
  }, [loadAttempt])

  async function onQuestionSave(text: string) {
    const question = await saveQuestion(text)
    setData((latest) => latest.state === 'ready'
      ? { state: 'ready', journal: { ...latest.journal, question } }
      : latest)
  }

  async function onProductSave(input: ProductEventInput) {
    const { product, event } = await saveProductEvent(input)
    setData((latest) => latest.state === 'ready'
      ? {
          state: 'ready',
          journal: {
            ...latest.journal,
            products: latest.journal.products.some(({ id }) => id === product.id)
              ? latest.journal.products
              : [...latest.journal.products, product],
            events: [...latest.journal.events, event],
          },
        }
      : latest)
  }

  return (
    <>
      <a className="skip-link" href="#main-content" onClick={(event) => {
        event.preventDefault()
        document.getElementById('main-content')?.focus()
      }}>Skip to main content</a>
      <header className="site-header">
        <div className="shell header-layout">
          <a className="brand" href="#start-here">
            <span className="brand-mark" aria-hidden="true">✦</span>
            Flare &amp; Tell
          </a>
          <nav aria-label="Main navigation">
            {Object.entries(pages).map(([key, label]) => (
              <a key={key} href={`#${key}`} aria-current={key === page ? 'page' : undefined}>{label}</a>
            ))}
          </nav>
        </div>
      </header>
      <main className="shell" id="main-content" tabIndex={-1}>
        {page === 'start-here' && <StartHere data={data} onSave={onQuestionSave} />}
        {page === 'my-timeline' && <Timeline data={data} onSave={onProductSave} />}
        {page === 'visit-prep' && <VisitPrep data={data} />}
        {data.state === 'loading' && <p className="panel load-message" role="status">Opening your journal…</p>}
        {data.state === 'error' && (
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
        Your entries stay in this browser. Clearing browser storage may remove them.
      </footer>
    </>
  )
}
