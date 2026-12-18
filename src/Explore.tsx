import { useState } from 'react'
import { searchAnswers } from './answers'
import { Survey } from './SurveyPanel'
import { QuestionForm } from './JournalForms'
import { withQuestion } from './records'
import type { Journal } from './records'
import type { ApplyChange } from './Timeline'
import './explore.css'

export function Explore({ journal, apply, visitHref }: {
  journal?: Journal
  apply: ApplyChange
  visitHref: string
}) {
  const [query, setQuery] = useState('')
  const [suggestion, setSuggestion] = useState('')
  const numbers = /^(eczema in numbers|how common is eczema\??|prevalence|statistics|nhis|cdc)$/i.test(query.trim())
  const results = searchAnswers(query)

  return (
    <div className="explore">
      <header className="page-intro">
        <h1 id="page-title" tabIndex={-1}>Explore</h1>
        <p>Look up an eczema term and save a question for your next visit.</p>
      </header>
      <section className="panel search-panel" aria-label="Search topics">
        <label htmlFor="lookup">Search answers on this device</label>
        <input id="lookup" type="search" autoComplete="off" spellCheck={false}
          placeholder="Try patch testing or moisturizer" maxLength={120}
          value={query} onChange={event => setQuery(event.target.value)} />
        <div className="guide-topics">
          {['Patch testing', 'Flares', 'Visit prep', 'Eczema in numbers', ''].map(term =>
            <button key={term} className="button secondary" aria-pressed={term === query}
              onClick={() => setQuery(term)}>{term || 'All topics'}</button>)}
        </div>
      </section>
      {numbers && <Survey />}
      {!numbers && <div className="answer-count" role="status">
        {results.length ? results.length + (results.length === 1 ? ' answer' : ' answers') :
          'No matches. Try a shorter term or choose All topics.'}
      </div>}
      {suggestion && journal && (
        <section className="panel question-panel" aria-labelledby="save-heading">
          <h2 id="save-heading">Save a question</h2>
          <QuestionForm suggestion={suggestion} onSave={async text => {
            await apply(current => withQuestion(current, text))
          }} />
          <a className="text-link panel-link" href={visitHref}>Review in Visit Prep →</a>
        </section>
      )}
      {!numbers && <div className="answers">
        {results.map(answer => (
          <article className="panel" key={answer.title}>
            <h2>{answer.title}</h2>
            <p>{answer.text}</p>
            <p className="answer-source"><a href={answer.url} rel="noreferrer" target="_blank">{answer.source} <span aria-hidden="true">↗</span><span className="visually-hidden"> (opens in a new tab)</span></a>
              <br />Source checked <time dateTime="2026-12-12">December 12, 2026</time></p>
            {journal && <button className="button secondary" onClick={() => {
              setSuggestion(answer.question)
              requestAnimationFrame(() => document.getElementById('visit-question')?.focus())
            }}>Save a question</button>}
          </article>
        ))}
      </div>}
    </div>
  )
}
