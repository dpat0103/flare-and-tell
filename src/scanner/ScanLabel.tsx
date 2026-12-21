import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { readPanel, type Ingredient } from './ingredients'
import './scanner.css'

interface Item extends Ingredient { id: number }

type State =
  // `problem` counts failed attempts, so a repeated failure is announced again.
  | { step: 'start', problem?: number, again?: boolean }
  | { step: 'result', items: Item[] }

let nextId = 1
const withIds = (ingredients: Ingredient[]): Item[] => ingredients.map(item => ({ ...item, id: nextId++ }))

export function ScanLabel() {
  const [state, setState] = useState<State>({ step: 'start' })
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (state.step === 'result') heading.current?.focus()
  }, [state.step])

  function fromText(text: string) {
    const panel = readPanel(text.split('\n').map(line => ({ text: line })))
    setState(current => (panel.ingredients.length
      ? { step: 'result', items: withIds(panel.ingredients) }
      : { step: 'start', problem: (current.step === 'start' ? current.problem ?? 0 : 0) + 1 }))
  }

  return (
    <section className="scanner" aria-labelledby="page-title">
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>Scan a label</h1>
        <p>Turn a product's ingredient panel into a clear list you can read and check. Nothing you enter here is saved.</p>
      </div>
      {state.step === 'start' && <Paste onRead={fromText} problem={state.problem} focus={state.again} />}
      {state.step === 'result' && (
        <Result items={state.items} heading={heading}
          onChange={items => setState({ ...state, items })} onAgain={() => setState({ step: 'start', again: true })} />
      )}
    </section>
  )
}

function Paste({ onRead, problem, focus }: { onRead: (text: string) => void, problem?: number, focus?: boolean }) {
  const [text, setText] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const hint = useId()
  const error = useId()

  // After "Start a new list", continue where the next list goes.
  useEffect(() => {
    if (focus) box.current?.focus()
  }, [focus])

  return (
    <form className="panel scan-paste" onSubmit={event => { event.preventDefault(); onRead(text) }}>
      <label htmlFor={id}>Ingredient list</label>
      <p className="field-hint" id={hint}>Type or paste the list from the package, with commas between ingredients. On iPhone, tap the box and choose <strong>Scan Text</strong> to copy it with the camera.</p>
      <textarea ref={box} id={id} rows={6} value={text} onChange={event => setText(event.target.value)}
        aria-describedby={problem ? `${hint} ${error}` : hint} aria-invalid={!!problem || undefined}
        placeholder="Ingredients: Water, Glycerin, Cetearyl Alcohol, …" />
      {!!problem && <p key={problem} className="error" id={error} role="alert">No ingredient list was found. Put a comma between names, as in "Water, Glycerin, Lanolin", or put each name on its own line.</p>}
      <div className="form-actions">
        <button className="button primary" type="submit" disabled={!text.trim()}>Make the list</button>
      </div>
    </form>
  )
}

function Result({ items, heading, onChange, onAgain }: {
  items: Item[], heading: RefObject<HTMLHeadingElement | null>,
  onChange: (items: Item[]) => void, onAgain: () => void,
}) {
  const [editing, setEditing] = useState<number | undefined>()
  const [adding, setAdding] = useState('')
  const [copied, setCopied] = useState<'yes' | 'no' | undefined>()
  const [focusAfter, setFocusAfter] = useState<{ id: number, button: 'Edit' | 'Remove' } | 'heading' | undefined>()
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const addId = useId()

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
    update(items.map(item => (item.id === id ? { ...item, name: trimmed, confidence: 1 } : item)))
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
      <h2 ref={heading} tabIndex={-1}>{items.length} {items.length === 1 ? 'ingredient' : 'ingredients'}</h2>
      <p>Compare the list with the package before relying on it. Edit or remove anything that does not match. Saving an empty name removes it.</p>
      {items.length > 0 && (
        // Safari stops announcing a list once its markers are hidden, unless the role is explicit.
        <ol className="ingredient-list" role="list">
          {items.map(item => (
            <li key={item.id}>
              {editing === item.id
                ? <EditName item={item} onSave={name => save(item.id, name)} onCancel={() => cancel(item.id)} />
                : <>
                    <span className="ingredient-name">
                      {item.name}
                      {item.mayContain && <span className="ingredient-tag">May contain</span>}
                    </span>
                    <span className="entry-actions">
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
        update([...items, { name: adding.trim(), confidence: 1, mayContain: false, id: nextId++ }])
        setAdding('')
      }}>
        <label htmlFor={addId}>Add a missing ingredient</label>
        <div className="inline-field">
          <input id={addId} value={adding} onChange={event => setAdding(event.target.value)} />
          <button className="button secondary" type="submit" disabled={!adding.trim()}>Add</button>
        </div>
      </form>
      <div className="form-actions">
        <button className="button primary" onClick={onAgain}>Start a new list</button>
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
