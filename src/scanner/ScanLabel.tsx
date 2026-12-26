import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { catalog } from '../checker/catalog'
import { Findings } from '../checker/Findings'
import { emptyList, matchLabel, type PersonalList } from '../checker/match'
import { readPanel, type Ingredient, type Panel } from './ingredients'
import { readingOrder } from './layout'
import { decodePhoto } from './photo'
import { canReadPhotos, ReadError, useLabelReader, type Stage } from './useLabelReader'
import './scanner.css'

// Names containing a character read with less confidence than this are marked "Check".
// On the fictional photos in bench/ocr (results/summary.md) 0.7 marks two thirds of
// misread names and one correct name in six; higher values mark many more correct names.
const CHECK_BELOW = 0.7

interface Item extends Ingredient { id: number, checked: boolean, verified?: boolean }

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
  // `noHeading`: a photo with no "Ingredients" heading may have missed part of the list.
  | { step: 'result', attempt: number, photo?: string, items: Item[], unread?: Panel['unread'], noHeading?: boolean, leftOver?: string, text?: string }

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

const unreadText = {
  active: 'This label lists its active ingredients separately, and they were not read into this list. Check them on the package.',
  other: 'This may be only part of the label. These look like its active ingredients, so check the package for the rest.',
}

let nextId = 1
function toItems(ingredients: Ingredient[]): Item[] {
  return ingredients.map(item => ({ ...item, id: nextId++, checked: item.confidence >= CHECK_BELOW }))
}

export function ScanLabel({ list = emptyList, listDoubt }: { list?: PersonalList, listDoubt?: string }) {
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
      const { ingredients, unread, heading, leftOver } = readPanel(lines)
      current(state => (ingredients.length
        ? { step: 'result', attempt, photo: state.photo, items: toItems(ingredients), unread, noHeading: !heading, leftOver, text }
        : { ...state, step: 'problem', file, problem: 'empty', text }))
    } catch (error) {
      const reason = error instanceof ReadError ? error.reason : 'read'
      if (reason !== 'cancelled') current(state => ({ ...state, step: 'problem', file, problem: reason }))
    }
  }

  function fromText(text: string) {
    const { ingredients, unread, leftOver } = readPanel(text.split('\n').map(line => ({ text: line })))
    const attempt = ++latest.current
    setState(ingredients.length ? { step: 'result', attempt, items: toItems(ingredients), unread, leftOver } : { step: 'start', attempt, typedProblem: true })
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
        <p>{photos ? 'Photograph or paste an ingredient list.' : "Paste or type a product's ingredient list."} It is compared with common contact allergens. Photos and text stay on this device and are not saved.</p>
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
          <Result items={state.items} unread={state.unread} noHeading={state.noHeading} leftOver={state.leftOver} list={list} listDoubt={listDoubt} heading={heading} photo={!!state.photo}
            onChange={items => setState({ ...state, items })} onAgain={() => startOver()} />
          {state.photo && (
            <aside className="panel" aria-label="What was read">
              <img className="scan-photo" src={state.photo} alt="The photo that was read" />
              {state.text && <ReadText text={state.text} />}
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

function Result({ items, unread, noHeading, leftOver, list, listDoubt, heading, photo, onChange, onAgain }: {
  items: Item[], unread?: Panel['unread'], noHeading?: boolean, leftOver?: string, list: PersonalList, listDoubt?: string, heading: RefObject<HTMLHeadingElement | null>, photo: boolean,
  onChange: (items: Item[]) => void, onAgain: () => void,
}) {
  const [editing, setEditing] = useState<number | undefined>()
  const [adding, setAdding] = useState('')
  const [copied, setCopied] = useState<'yes' | 'no' | undefined>()
  const [focusAfter, setFocusAfter] = useState<{ id: number, button: 'Edit' | 'Remove' } | 'heading' | undefined>()
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const addId = useId()
  const toCheck = items.filter(item => !item.checked).length
  const found = matchLabel(items, catalog, list)
  const doubts = [
    ...(listDoubt ? [listDoubt] : []),
    ...(unread ? [unreadText[unread]] : []),
    ...(noHeading ? ['No "Ingredients" heading was read, so part of the list may be missing.'] : []),
    ...(leftOver ? [`This text came after the list and was not checked: “${leftOver.slice(0, 120)}”`] : []),
    ...(toCheck ? [`${toCheck} ${toCheck === 1 ? 'name was' : 'names were'} hard to read. Check ${toCheck === 1 ? 'it' : 'them'} in the list below.`] : []),
  ]
  // The matcher's positions are positions in `items`.
  const settle = (index: number, name?: string) => {
    update(items.map((item, at) => (at === index ? { ...item, name: name ?? item.name, checked: true, verified: true } : item)))
    setFocusAfter('heading')
  }

  // The button or field that had focus is gone after Remove, Save or Cancel. Move focus
  // to the matching place in the list so keyboard and screen reader users keep their place.
  useEffect(() => {
    if (!focusAfter) return
    if (focusAfter === 'heading') heading.current?.focus()
    else buttons.current.get(`${focusAfter.button} ${focusAfter.id}`)?.focus()
    setFocusAfter(undefined)
  }, [focusAfter, heading])

  function update(next: Item[]) {
    setCopied(undefined)
    onChange(next)
  }

  function remove(id: number) {
    const at = items.findIndex(item => item.id === id)
    const next = items.filter(item => item.id !== id)
    const neighbour = next[at] ?? next[at - 1]
    update(next)
    setFocusAfter(neighbour ? { id: neighbour.id, button: 'Remove' } : 'heading')
  }

  function save(id: number, name: string) {
    setEditing(undefined)
    const trimmed = name.trim()
    if (!trimmed) {
      remove(id)
      return
    }
    update(items.map(item => (item.id === id ? { ...item, name: trimmed, confidence: 1, checked: true, verified: false } : item)))
    setFocusAfter({ id, button: 'Edit' })
  }

  function cancel(id: number) {
    setEditing(undefined)
    setFocusAfter({ id, button: 'Edit' })
  }

  const keep = (key: string) => (button: HTMLButtonElement | null) => {
    if (button) buttons.current.set(key, button)
    else buttons.current.delete(key)
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(items.map(item => item.name).join(', '))
      setCopied('yes')
    } catch {
      setCopied('no')
    }
  }

  return (
    <div className="panel scan-result">
      <Findings {...found} ingredients={items.length} doubts={doubts} heading={heading}
        onRename={settle} onKeep={index => settle(index)} />
      <h3 className="all-ingredients">{items.length} {items.length === 1 ? 'ingredient' : 'ingredients'}</h3>
      <p>Compare the list with the package. Edit or remove anything that does not match. Saving an empty name removes it.</p>
      {items.length > 0 && (
        // Safari stops announcing a list once its markers are hidden, unless the role is explicit.
        <ol className="ingredient-list" role="list">
          {items.map(item => (
            <li key={item.id} className={item.checked ? undefined : 'to-check'}>
              {editing === item.id
                ? <EditName item={item} onSave={name => save(item.id, name)} onCancel={() => cancel(item.id)} />
                : <>
                    <span className="ingredient-name">
                      {item.name}
                      {!item.checked && <span className="ingredient-tag strong">Check</span>}
                      {item.mayContain && <span className="ingredient-tag">May contain</span>}
                    </span>
                    <span className="entry-actions">
                      {!item.checked && (
                        <button className="button secondary" aria-label={`${item.name} matches the package`}
                          onClick={() => {
                            update(items.map(other => (other.id === item.id ? { ...other, checked: true, verified: true } : other)))
                            setFocusAfter({ id: item.id, button: 'Edit' })
                          }}>Matches</button>
                      )}
                      <button ref={keep(`Edit ${item.id}`)} className="button secondary" onClick={() => setEditing(item.id)} aria-label={`Edit ${item.name}`}>Edit</button>
                      <button ref={keep(`Remove ${item.id}`)} className="button secondary" onClick={() => remove(item.id)} aria-label={`Remove ${item.name}`}>Remove</button>
                    </span>
                  </>}
            </li>
          ))}
        </ol>
      )}
      <form className="add-ingredient" onSubmit={event => {
        event.preventDefault()
        update([...items, { name: adding.trim(), confidence: 1, mayContain: false, id: nextId++, checked: true }])
        setAdding('')
      }}>
        <label htmlFor={addId}>Add a missing ingredient</label>
        <div className="inline-field">
          <input id={addId} value={adding} onChange={event => setAdding(event.target.value)} />
          <button className="button secondary" type="submit" disabled={!adding.trim()}>Add</button>
        </div>
      </form>
      <div className="form-actions">
        <button className="button primary" onClick={onAgain}>{photo ? 'Scan another label' : 'Start a new list'}</button>
        <button className="button secondary" onClick={() => void copy()} disabled={!items.length}>Copy the list</button>
        <span role="status" className={copied === 'no' ? 'error' : 'status'}>
          {copied === 'yes' ? 'Copied' : copied === 'no' ? 'This browser did not allow copying.' : ''}
        </span>
      </div>
    </div>
  )
}

function EditName({ item, onSave, onCancel }: { item: Item, onSave: (name: string) => void, onCancel: () => void }) {
  const [name, setName] = useState(item.name)
  const id = useId()
  return (
    <form className="edit-name" onSubmit={event => { event.preventDefault(); onSave(name) }}>
      <label className="visually-hidden" htmlFor={id}>Ingredient name</label>
      <input id={id} value={name} autoFocus onChange={event => setName(event.target.value)}
        onKeyDown={event => { if (event.key === 'Escape') onCancel() }} />
      <button className="button primary" type="submit">Save</button>
      <button className="button secondary" type="button" onClick={onCancel}>Cancel</button>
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
