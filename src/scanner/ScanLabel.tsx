import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { readPanel, type Ingredient } from './ingredients'
import './scanner.css'

interface Item extends Ingredient { id: number }

type State =
  | { step: 'start', problem?: boolean }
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
    setState(panel.ingredients.length ? { step: 'result', items: withIds(panel.ingredients) } : { step: 'start', problem: true })
  }

  return (
    <section className="scanner" aria-labelledby="page-title">
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>Scan a label</h1>
        <p>Turn a product's ingredient panel into a clear list you can read and check. Nothing you enter here is saved.</p>
      </div>
      {state.step === 'start' && <Paste onRead={fromText} problem={state.problem} />}
      {state.step === 'result' && (
        <Result items={state.items} heading={heading}
          onChange={items => setState({ ...state, items })} onAgain={() => setState({ step: 'start' })} />
      )}
    </section>
  )
}

function Paste({ onRead, problem }: { onRead: (text: string) => void, problem?: boolean }) {
  const [text, setText] = useState('')
  const id = useId()
  const hint = useId()
  const error = useId()
  return (
    <form className="panel scan-paste" onSubmit={event => { event.preventDefault(); onRead(text) }}>
      <label htmlFor={id}>Ingredient list</label>
      <p className="field-hint" id={hint}>Type or paste the list from the package, with commas between ingredients. On iPhone, tap the box and choose <strong>Scan Text</strong> to copy it with the camera.</p>
      <textarea id={id} rows={6} value={text} onChange={event => setText(event.target.value)}
        aria-describedby={problem ? `${hint} ${error}` : hint} aria-invalid={problem || undefined}
        placeholder="Ingredients: Water, Glycerin, Cetearyl Alcohol, …" />
      {problem && <p className="error" id={error} role="alert">No ingredients were found. Separate the names with commas, for example "Water, Glycerin, Lanolin".</p>}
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
  const addId = useId()

  function save(id: number, name: string) {
    const trimmed = name.trim()
    onChange(trimmed ? items.map(item => (item.id === id ? { ...item, name: trimmed, confidence: 1 } : item)) : items.filter(item => item.id !== id))
    setEditing(undefined)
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
      <p>Compare the list with the package before relying on it. Edit or remove anything that does not match.</p>
      {items.length > 0 && (
        <ol className="ingredient-list">
          {items.map(item => (
            <li key={item.id}>
              {editing === item.id
                ? <EditName item={item} onSave={name => save(item.id, name)} onCancel={() => setEditing(undefined)} />
                : <>
                    <span className="ingredient-name">
                      {item.name}
                      {item.mayContain && <span className="tag">May contain</span>}
                    </span>
                    <span className="entry-actions">
                      <button className="button secondary" onClick={() => setEditing(item.id)} aria-label={`Edit ${item.name}`}>Edit</button>
                      <button className="button secondary" onClick={() => onChange(items.filter(other => other.id !== item.id))} aria-label={`Remove ${item.name}`}>Remove</button>
                    </span>
                  </>}
            </li>
          ))}
        </ol>
      )}
      <form className="add-ingredient" onSubmit={event => {
        event.preventDefault()
        onChange([...items, { name: adding.trim(), confidence: 1, mayContain: false, id: nextId++ }])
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
      {/* Focus moves into the field the person just asked to edit. */}
      <input id={id} value={name} autoFocus onChange={event => setName(event.target.value)}
        onKeyDown={event => { if (event.key === 'Escape') onCancel() }} />
      <button className="button primary" type="submit">Save</button>
      <button className="button secondary" type="button" onClick={onCancel}>Cancel</button>
    </form>
  )
}
