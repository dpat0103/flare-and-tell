import { useLayoutEffect, useRef, useState } from 'react'
import { downloadFile } from './download'
import { DateWindowFields } from './JournalForms'
import { anyDate, validWindow } from './records'
import type { Journal, TimelineEntry } from './records'
import { EntryDetails } from './Timeline'
import { buildVisitReport, eligibleEntries, questionsInOrder, snapshotHeading, snapshotScope } from './visitReport'

function toggleExcluded(excluded: Set<string>, id: string, checked: boolean) {
  const next = new Set(excluded)
  if (checked) next.delete(id)
  else next.add(id)
  return next
}

function EntryChoices({ entries, excluded, onChange }: {
  entries: TimelineEntry[]
  excluded: Set<string>
  onChange: (id: string, included: boolean) => void
}) {
  return (
    <ul className="selection-list">
      {entries.map(({ event, title, date }) => (
        <li key={event.id}>
          <label className="record-choice">
            <input type="checkbox" checked={!excluded.has(event.id)} onChange={(change) => onChange(event.id, change.target.checked)} />
            <span>{title} <small>{date}</small></span>
          </label>
        </li>
      ))}
    </ul>
  )
}

export function VisitPrep({ journal, demo, timelineHref, guideHref }: {
  journal?: Journal
  demo: boolean
  timelineHref: string
  guideHref: string
}) {
  const [dates, setDates] = useState(anyDate)
  const [includeUnknown, setIncludeUnknown] = useState(false)
  const [excludedEntries, setExcludedEntries] = useState(new Set<string>())
  const [includedProducts, setIncludedProducts] = useState(new Set<string>())
  const [excludedQuestions, setExcludedQuestions] = useState(new Set<string>())
  const [questionOrder, setQuestionOrder] = useState<string[]>([])
  const [questionOrderMessage, setQuestionOrderMessage] = useState('')
  const movedQuestionButton = useRef<HTMLButtonElement>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [prepared, setPrepared] = useState<Blob>()
  const valid = validWindow(dates)
  const eligible = journal && eligibleEntries(journal, dates)
  const savedQuestions = journal?.questions ?? []
  const questions = questionsInOrder(savedQuestions, questionOrder)
  const selectedQuestions = questions.filter(({ id }) => !excludedQuestions.has(id))
  const selectedPositions = new Map(selectedQuestions.map(({ id }, index) => [id, index]))
  const report = eligible && valid && buildVisitReport(eligible, savedQuestions, {
    dates, includeUnknown, excludedEntries, excludedQuestions, includedProducts, questionOrder, demo,
  })
  const hasContent = report && !!(report.dated.length || report.undated.length || report.questions.length || report.products.length)

  useLayoutEffect(() => {
    const button = movedQuestionButton.current
    if (!button) return
    // At the end of the list, move focus to the other control in the same row.
    const target = button.disabled ? button.parentElement?.querySelector<HTMLButtonElement>('button:not(:disabled)') : button
    target?.focus()
    movedQuestionButton.current = null
  }, [questionOrder])

  function savePdf(file: Blob) {
    downloadFile(file, 'flare-and-tell-visit-summary.pdf')
    setMessage('PDF sent to your browser for download. The downloaded copy is separate from your journal.')
    setPrepared(undefined)
  }

  async function download() {
    if (!report || !hasContent || busy) return
    if (prepared) { savePdf(prepared); return }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { renderVisitPdf } = await import('./pdfExport')
      const file = await renderVisitPdf(report)
      if (navigator.userActivation?.isActive === false) setPrepared(file)
      else savePdf(file)
    } catch (problem) {
      setError(problem instanceof Error && problem.name === 'UnsupportedPdfCharacters'
        ? 'The PDF font cannot display a character in your selection. You can copy the text from the preview or change your selection.'
        : 'The PDF could not be generated. Try again.')
    } finally {
      setBusy(false)
    }
  }

  function resetDownload() {
    setPrepared(undefined)
    setMessage('')
    setError('')
  }

  const chooseEntry = (id: string, checked: boolean) => {
    setExcludedEntries((value) => toggleExcluded(value, id, checked))
    resetDownload()
  }

  function moveQuestion(position: number, direction: -1 | 1, button: HTMLButtonElement) {
    const current = selectedQuestions[position]
    const nextPosition = position + direction
    const neighbor = selectedQuestions[nextPosition]
    if (!current || !neighbor) return

    // Swap selected questions while leaving unchecked questions in their slots.
    const order = questions.map(({ id }) => id)
    const from = order.indexOf(current.id)
    const to = order.indexOf(neighbor.id)
    order[from] = neighbor.id
    order[to] = current.id
    movedQuestionButton.current = button
    setQuestionOrder(order)
    setQuestionOrderMessage(`Question moved to position ${nextPosition + 1} of ${selectedQuestions.length}.`)
    resetDownload()
  }

  return (
    <>
      <header className="page-intro">
        <h1 id="page-title" tabIndex={-1}>Visit Prep</h1>
        <p>Choose what to share with your clinician and review the summary before you download it.</p>
      </header>
      {eligible && (
        <div className="content-grid visit-layout">
          <section className="panel" aria-labelledby="selection-heading">
            <h2 id="selection-heading">Choose what to include</h2>
            <fieldset disabled={busy}>
            <DateWindowFields id="report" value={dates} onChange={(value) => {
              setDates(value)
              resetDownload()
            }} />
            {!valid && <p className="error" role="alert">Enter a valid date range. The start must come before or match the end.</p>}
            <fieldset className="selection-fieldset">
              <legend>Timeline entries</legend>
              {eligible.dated.length === 0 && valid && <p>No dated entries in this range.</p>}
              <EntryChoices entries={eligible.dated} excluded={excludedEntries} onChange={chooseEntry} />
              {eligible.undated.length > 0 && (
                <label className="include-option">
                  <input type="checkbox" checked={includeUnknown} onChange={(event) => {
                    setIncludeUnknown(event.target.checked)
                    resetDownload()
                  }} />
                  Include entries with unknown dates
                </label>
              )}
              {includeUnknown && <EntryChoices entries={eligible.undated} excluded={excludedEntries} onChange={chooseEntry} />}
            </fieldset>
            {eligible.products.length > 0 && (
              <fieldset className="selection-fieldset">
                <legend>{snapshotHeading}</legend>
                <p>{snapshotScope} Choose individual products to add their status. Select timeline entries separately to share history or notes.</p>
                <ul className="selection-list">
                  {eligible.products.map(({ id, label, status, timing }) => (
                    <li key={id}>
                      <label className="record-choice">
                        <input type="checkbox" checked={includedProducts.has(id)} onChange={event => {
                          const next = new Set(includedProducts)
                          if (event.target.checked) next.add(id)
                          else next.delete(id)
                          setIncludedProducts(next)
                          resetDownload()
                        }} />
                        <span>{label} <small>{status} · {timing}</small></span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}
            <fieldset className="selection-fieldset">
              <legend>Saved questions</legend>
              {questions.length === 0 && <p><a href={guideHref}>Write a question in Start Here</a></p>}
              {selectedQuestions.length > 1 && <p>Move selected questions up or down to set their order in this summary.</p>}
              <p className="visually-hidden" aria-live="polite">{questionOrderMessage}</p>
              <ul className="selection-list question-choices">
                {questions.map(({ id, text }) => {
                  const position = selectedPositions.get(id)
                  return (
                    <li key={id}>
                      <label className="record-choice">
                        <input type="checkbox" checked={position !== undefined} onChange={(event) => {
                          const checked = event.target.checked
                          setExcludedQuestions((value) => toggleExcluded(value, id, checked))
                          setQuestionOrderMessage('')
                          resetDownload()
                        }} />
                        <span>{text}</span>
                      </label>
                      {position !== undefined && selectedQuestions.length > 1 && (
                        <div className="question-order-actions">
                          <button type="button" className="button secondary" aria-label={`Move up ${text}`}
                            disabled={position === 0} onClick={event => moveQuestion(position, -1, event.currentTarget)}>Move up</button>
                          <button type="button" className="button secondary" aria-label={`Move down ${text}`}
                            disabled={position === selectedQuestions.length - 1} onClick={event => moveQuestion(position, 1, event.currentTarget)}>Move down</button>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </fieldset>
            </fieldset>
          </section>
          {report && (
            <article className="panel report" aria-labelledby="summary-heading">
              <h2 id="summary-heading">Visit summary preview</h2>
              <p>{report.title} · {report.range}</p>
              {report.dated.length > 0 && <ReportEntries heading="Timeline entries" entries={report.dated} />}
              {report.undated.length > 0 && <ReportEntries heading="Entries with unknown dates" entries={report.undated} />}
              {report.products.length > 0 && (
                <section>
                  <h3>{snapshotHeading}</h3>
                  <p>{snapshotScope}</p>
                  <ul className="entry-list">
                    {report.products.map(product => (
                      <li key={product.id}>
                        <strong>{product.label}</strong>
                        <p>{product.status} · {product.timing}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {report.questions.length > 0 && (
                <section>
                  <h3>Questions for my clinician</h3>
                  <ul className="questions-preview">{report.questions.map(({ id, text }) => <li key={id}>{text}</li>)}</ul>
                </section>
              )}
              {!hasContent && <p className="empty-state">Select an entry, product or question to preview it. <a href={timelineHref}>Open my timeline</a></p>}
              <div className="form-actions">
                <button className="button primary" disabled={!hasContent || busy} onClick={() => void download()}>
                  {busy ? 'Preparing PDF…' : prepared ? 'Save prepared PDF' : 'Download PDF'}
                </button>
              </div>
              {message && <p className="status" role="status">{message}</p>}
              {error && <p className="error" role="alert">{error}</p>}
            </article>
          )}
        </div>
      )}
    </>
  )
}

function ReportEntries({ heading, entries }: { heading: string; entries: TimelineEntry[] }) {
  return (
    <section>
      <h3>{heading}</h3>
      <ul className="entry-list">
        {entries.map((item) => <li key={item.event.id}><EntryDetails item={item} /></li>)}
      </ul>
    </section>
  )
}
