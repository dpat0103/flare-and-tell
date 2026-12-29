import { useEffect, useId, useRef, useState } from 'react'
import { DateField } from '../DateField'
import { dateText } from '../dates'
import type { Product } from './product'
import { inUse, oftenNames, usesOf, type Often, type Use } from './use'

export interface UseEdit { opened?: Use, next?: Omit<Use, 'id'>, now: boolean }

function spanText({ from, to }: Use, now: boolean) {
  if (now) return from ? `Since ${dateText(from)}` : 'Start date not recorded'
  if (from && to) return `${dateText(from)} to ${dateText(to)}`
  if (to) return `Until ${dateText(to)}, start not recorded`
  return from ? `From ${dateText(from)}, end not recorded` : 'Dates not recorded'
}

export function UseHistory({ product, onSave }: { product: Product, onSave: (edit: UseEdit, done: string) => Promise<boolean> }) {
  const [editing, setEditing] = useState<{ use?: Use, now: boolean }>()
  const [closed, setClosed] = useState<string>()
  const summary = useRef<HTMLElement>(null)
  const id = useId()
  const uses = usesOf(product)

  // Focus goes back to the button that opened the form, or to the title when that button goes
  // with the use that was removed.
  useEffect(() => {
    if (closed === undefined) return
    (document.getElementById(closed) ?? summary.current)?.focus()
    setClosed(undefined)
  }, [closed])

  const button = (use: Use | undefined, now: boolean) => id + (use?.id ?? (now ? 'now' : 'add'))
  function close(removed: boolean) {
    if (editing) setClosed(removed ? '' : button(editing.use, editing.now))
    setEditing(undefined)
  }

  function row(use: Use | undefined, now: boolean) {
    const text = use ? spanText(use, now) : 'Start date not recorded'
    return (
      <>
        <div className="use-dates">
          <span>{now && <strong>Now: </strong>}{text}</span>
          {use?.often && <p className="field-hint">{oftenNames[use.often]}</p>}
        </div>
        <button id={button(use, now)} className="button secondary" disabled={!!editing} aria-label={use ? `Edit: ${text}` : undefined} onClick={() => setEditing({ use, now })}>{use ? 'Edit' : 'Add start date'}</button>
      </>
    )
  }

  const using = inUse(product.status)
  return (
    <details className="panel use-history">
      <summary ref={summary}>When you used it</summary>
      {uses === 'unreadable' ? <p>The dates you used it could not be read, so they cannot be shown or changed. Nothing was deleted.</p> : (
        <>
          <ul className="use-list">
            {using && <li key="now">{row(uses.current, true)}</li>}
            {uses.past.map(use => <li key={use.id}>{row(use, false)}</li>)}
          </ul>
          {!using && !uses.past.length && !editing && <p>Nothing recorded yet.</p>}
          {/* Apart from the list, so that what is typed stays when another tab changes the list. */}
          {editing && <UseForm {...editing} onSave={onSave} onClose={close} />}
          {!editing && <div className="form-actions"><button id={button(undefined, false)} className="button secondary" onClick={() => setEditing({ now: false })}>Add an earlier use</button></div>}
          <p className="field-hint">To start or end a use, change the status under Edit details.</p>
        </>
      )}
    </details>
  )
}

function UseForm({ use, now, onSave, onClose }: { use?: Use, now: boolean, onSave: (edit: UseEdit, done: string) => Promise<boolean>, onClose: (removed: boolean) => void }) {
  const [from, setFrom] = useState(use?.from ?? '')
  const [to, setTo] = useState(use?.to ?? '')
  const [often, setOften] = useState<Often | ''>(use?.often ?? '')
  const saving = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const id = useId()
  useEffect(() => { form.current?.querySelector('input')?.focus() }, [])

  function save(next: UseEdit['next'], done: string) {
    // A second tap would find the use already changed, and report that as another tab's doing.
    if (saving.current) return
    saving.current = true
    void onSave({ opened: use, next, now }, done).then(saved => {
      // Left on after a save: the form is on its way out, and a tap can still reach it.
      saving.current = saved
      if (saved) onClose(!next)
    })
  }

  return (
    <form ref={form} className="use-form" aria-label={use ? `Edit: ${spanText(use, now)}` : now ? 'Add start date' : 'Add an earlier use'} onSubmit={event => {
      event.preventDefault()
      save({ from, ...(!now && { to }), ...(often && { often }) }, 'Dates saved.')
    }}>
      {use && <p><strong>{spanText(use, now)}</strong></p>}
      <p className="field-hint">Leave blank what you do not know.</p>
      <DateField label="Started using (optional)" value={from} onChange={setFrom} />
      {!now && <DateField label="Stopped using (optional)" value={to} onChange={setTo} />}
      <div>
        <label htmlFor={id}>How often (optional)</label>
        <select id={id} value={often} onChange={event => setOften(event.target.value as Often | '')}>
          <option value="">Not recorded</option>
          {Object.entries(oftenNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </div>
      <div className="form-actions">
        <button className="button primary" type="submit">Save dates</button>
        <button className="button secondary" type="button" onClick={() => onClose(false)}>Cancel</button>
        {use && <button className="button secondary" type="button" onClick={() => save(undefined, 'Dates removed.')}>Remove these dates</button>}
      </div>
    </form>
  )
}
