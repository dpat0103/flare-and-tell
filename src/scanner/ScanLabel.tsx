import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { emptySaved, type SavedList } from '../list/list'
import type { Product } from '../products/product'
import { SaveProduct } from '../products/SaveProduct'
import { readPanel } from './ingredients'
import { toLabel, type Label } from './label'
import { LabelResult } from './LabelResult'
import { readingOrder } from './layout'
import { decodePhoto } from './photo'
import { canReadPhotos, ReadError, useLabelReader, type Stage } from './useLabelReader'
import './scanner.css'

type Problem = 'photo' | 'load' | 'start' | 'read' | 'empty'

// `attempt` changes with every photo and every failed typed list, so focus and
// announcements follow each new outcome, even when it matches the last one.
type State =
  // `toBox` puts focus in the typing box, for "Type the list instead".
  | { step: 'start', attempt: number, typedProblem?: boolean, toBox?: boolean }
  // `opened` turns true once the photo decodes, so a file that is not an image never shows
  // as a broken picture.
  | { step: 'reading', attempt: number, photo: string, opened: boolean, stage: Stage, lines?: number }
  | { step: 'problem', attempt: number, photo: string, file: File, problem: Problem, text?: string }
  | { step: 'result', attempt: number, photo?: string, label: Label }

const stageText = (opened: boolean, stage: Stage, lines?: number) => {
  if (!opened) return 'Opening the photo…'
  if (stage === 'loading') return 'Getting the reader ready. The first scan downloads about 10 MB.'
  if (stage === 'finding' || !lines) return 'Finding the text on the label…'
  return `Reading ${lines} ${lines === 1 ? 'line' : 'lines'} of text…`
}

const problemText: Record<Problem, { title: string, detail: string }> = {
  photo: { title: 'That file could not be opened', detail: 'Choose a photo in a common format such as JPEG, or take a new one.' },
  load: { title: 'The reader could not be downloaded', detail: 'Check your connection and try again. After the first scan your browser keeps the reader.' },
  start: { title: 'This browser could not start the reader', detail: 'Type or paste the list instead. Reading photos needs a recent browser, such as Safari on iOS 16.4 or later.' },
  read: { title: 'The photo could not be read', detail: 'Try again, or take a new photo.' },
  empty: { title: 'No ingredient list found', detail: 'Take a closer photo of the list with the word "Ingredients" in view, or type the list instead.' },
}

export function ScanLabel({ list = emptySaved, listDoubt, saveProduct }: {
  list?: SavedList, listDoubt?: string, saveProduct?: (product: Product) => Promise<void>,
}) {
  const [state, setState] = useState<State>({ step: 'start', attempt: 0 })
  const [photos] = useState(canReadPhotos)
  const reader = useLabelReader()
  const camera = useRef<HTMLInputElement>(null)
  const library = useRef<HTMLInputElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const latest = useRef(0)
  const photo = 'photo' in state ? state.photo : undefined
  const typedProblem = state.step === 'start' && !!state.typedProblem
  const toBox = state.step === 'start' && !!state.toBox

  // The photo exists only as an object URL in this tab. Release it when it is replaced or
  // the page is left.
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo) }, [photo])

  // The control that was used disappears with each step, so focus moves to the new one.
  useEffect(() => {
    if (state.step === 'reading') cancel.current?.focus()
    else if (state.step === 'result' || state.step === 'problem') heading.current?.focus()
    else if (state.attempt > 0 && !typedProblem && !toBox) title.current?.focus()
  }, [state.step, state.attempt, typedProblem, toBox])

  async function scan(file: File | undefined) {
    if (!file) return
    const attempt = ++latest.current
    // Show progress at once, so the photo buttons cannot start a second scan while this
    // one decodes.
    setState({ step: 'reading', attempt, photo: URL.createObjectURL(file), opened: false, stage: 'loading' })
    const current = (update: (state: State & { step: 'reading' }) => State) =>
      setState(state => (state.attempt === attempt && state.step === 'reading' ? update(state) : state))
    let pixels: Awaited<ReturnType<typeof decodePhoto>>
    try {
      pixels = await decodePhoto(file)
    } catch {
      current(state => ({ ...state, step: 'problem', file, problem: 'photo' }))
      return
    }
    // Cancelled, replaced or left while decoding.
    if (attempt !== latest.current) return
    current(state => ({ ...state, opened: true }))
    try {
      const lines = readingOrder(await reader.read(pixels, (stage, count) => current(state => ({ ...state, stage, lines: count }))))
      const text = lines.map(line => line.text).join('\n')
      const panel = readPanel(lines)
      current(state => (panel.ingredients.length
        ? { step: 'result', attempt, photo: state.photo, label: toLabel(panel, 'photo', text) }
        : { ...state, step: 'problem', file, problem: 'empty', text }))
    } catch (error) {
      const reason = error instanceof ReadError ? error.reason : 'read'
      if (reason !== 'cancelled') current(state => ({ ...state, step: 'problem', file, problem: reason }))
    }
  }

  function fromText(text: string) {
    const panel = readPanel(text.split('\n').map(line => ({ text: line })))
    const attempt = ++latest.current
    setState(panel.ingredients.length ? { step: 'result', attempt, label: toLabel(panel, 'text', text) } : { step: 'start', attempt, typedProblem: true })
  }

  function startOver(toBox = false) {
    reader.cancel()
    setState({ step: 'start', attempt: ++latest.current, toBox })
  }

  const choose = (input: RefObject<HTMLInputElement | null>) => () => input.current?.click()
  // The visible buttons open these inputs; the inputs themselves stay out of the way of
  // keyboard and screen reader users.
  const fileInput = (input: RefObject<HTMLInputElement | null>, capture: boolean) => (
    <input ref={input} className="visually-hidden" type="file" accept="image/*" capture={capture ? 'environment' : undefined}
      tabIndex={-1} aria-hidden="true"
      onChange={event => {
        void scan(event.target.files?.[0])
        // Clear it so choosing the same photo again still counts as a change.
        event.target.value = ''
      }} />
  )
  const photoButtons = (primary: boolean) => (
    <>
      <button className={`button ${primary ? 'primary' : 'secondary'}`} onClick={choose(camera)}>Take a photo</button>
      <button className="button secondary" onClick={choose(library)}>Choose a photo</button>
    </>
  )

  return (
    <section className="scanner" aria-labelledby="page-title">
      <div className="page-intro">
        <h1 id="page-title" ref={title} tabIndex={-1}>Check a label</h1>
        <p>{photos ? 'Photograph or paste an ingredient list.' : "Paste or type a product's ingredient list."} It is compared with your list and common contact allergens. Photos and text stay on this device, and nothing is saved unless you save the product.</p>
      </div>
      {fileInput(camera, true)}
      {fileInput(library, false)}
      {/* Always present, so screen readers announce each change of progress. */}
      <p role="status" className="visually-hidden">{state.step === 'reading' ? stageText(state.opened, state.stage, state.lines) : ''}</p>

      {state.step === 'start' && (
        <div className="panel scan-start">
          {photos && <div className="scan-actions">{photoButtons(true)}</div>}
          <Paste onRead={fromText} problem={state.typedProblem ? state.attempt : undefined} focus={state.toBox}
            label={photos ? 'Or type the ingredient list' : 'Ingredient list'}
            note={photos ? undefined : 'This browser cannot read photos, but you can type or paste the list.'} />
          {photos && (
            <details className="scan-tips">
              <summary>Tips for a clear photo</summary>
              <ul>
                <li>Fill the photo with the ingredient list, including the word "Ingredients".</li>
                <li>Tilt the package away from lights to avoid glare, and hold still.</li>
                <li>If the list wraps around a round bottle, photograph it in two halves.</li>
              </ul>
            </details>
          )}
        </div>
      )}

      {state.step === 'reading' && (
        <div className={state.opened ? 'panel scan-layout' : 'panel'}>
          {state.opened && <img className="scan-photo" src={state.photo} alt="The photo being read" />}
          <div>
            <p className="scan-status" aria-hidden="true"><span className="spinner" />{stageText(state.opened, state.stage, state.lines)}</p>
            <button ref={cancel} className="button secondary" onClick={() => startOver()}>Cancel</button>
          </div>
        </div>
      )}

      {state.step === 'problem' && (
        <div className={state.problem === 'photo' || state.problem === 'start' ? 'panel' : 'panel scan-layout'}>
          {state.problem !== 'photo' && state.problem !== 'start' && <img className="scan-photo" src={state.photo} alt="The photo that was read" />}
          <div>
            <h2 ref={heading} tabIndex={-1}>{problemText[state.problem].title}</h2>
            <p className="error" role="alert">{problemText[state.problem].detail}</p>
            <div className="form-actions">
              {(state.problem === 'load' || state.problem === 'read') && (
                <button className="button primary" onClick={() => void scan(state.file)}>Try again</button>
              )}
              {state.problem !== 'start' && photoButtons(state.problem === 'photo' || state.problem === 'empty')}
              <button className={`button ${state.problem === 'start' ? 'primary' : 'secondary'}`} onClick={() => startOver(true)}>Type the list instead</button>
            </div>
            {state.text && <ReadText text={state.text} />}
          </div>
        </div>
      )}

      {state.step === 'result' && (
        <div className={state.photo ? 'scan-layout scan-result-layout' : undefined}>
          <LabelResult label={state.label} list={list} listDoubt={listDoubt} heading={heading}
            onChange={label => setState({ ...state, label })} onAgain={() => startOver()}
            extra={saveProduct && (typing => <SaveProduct label={state.label} typing={typing} onSave={saveProduct} />)} />
          {state.photo && (
            <aside className="panel" aria-label="What was read">
              <img className="scan-photo" src={state.photo} alt="The photo that was read" />
              {state.label.original && <ReadText text={state.label.original} />}
            </aside>
          )}
        </div>
      )}
    </section>
  )
}

function Paste({ onRead, problem, focus, label, note }: {
  onRead: (text: string) => void, problem?: number, focus?: boolean, label: string, note?: string,
}) {
  const [text, setText] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const hint = useId()
  const error = useId()

  useEffect(() => {
    if (focus) box.current?.focus()
  }, [focus])

  return (
    <form className="scan-paste" onSubmit={event => { event.preventDefault(); onRead(text) }}>
      <label htmlFor={id}>{label}</label>
      <p className="field-hint" id={hint}>{note && <>{note} </>}Type or paste it, with commas between ingredients. On iPhone, tap the box and choose <strong>Scan Text</strong> to use the camera.</p>
      <textarea ref={box} id={id} rows={4} value={text} onChange={event => setText(event.target.value)}
        aria-describedby={problem ? `${hint} ${error}` : hint} aria-invalid={!!problem || undefined}
        placeholder="Ingredients: Water, Glycerin, Cetearyl Alcohol, …" />
      {!!problem && <p key={problem} className="error" id={error} role="alert">No ingredient list was found. Put a comma between names, as in "Water, Glycerin, Lanolin", or put each name on its own line.</p>}
      <div className="form-actions">
        <button className="button primary" type="submit" disabled={!text.trim()}>Check ingredients</button>
      </div>
    </form>
  )
}

function ReadText({ text }: { text: string }) {
  return (
    <details className="raw-text">
      <summary>Show all the text that was read</summary>
      <pre>{text}</pre>
    </details>
  )
}
