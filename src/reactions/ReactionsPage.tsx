import { useEffect, useRef, useState } from 'react'
import { DateField } from '../DateField'
import { saveProblem } from '../products/storage'
import { reactionText, type Reaction, type ReactionDates } from './reaction'
import { addReaction, changeReaction, type Reactions } from './storage'
import './reactions.css'

export type ReactionsState = { state: 'loading' | 'error' } | { state: 'ready' } & Reactions

export function ReactionsPage({ data }: { data: ReactionsState }) {
  return (
    <section className="reactions" aria-labelledby="page-title">
      <p><a className="back-link" href="#my-products">My products</a></p>
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>Reactions and flares</h1>
        <p>Keep the dates of a reaction or flare, then see which products were in use around it. Only the dates are saved, and they stay in this browser.</p>
      </div>
      {data.state === 'loading' && <p role="status">Opening your reactions…</p>}
      {data.state === 'error' && <p className="error" role="alert">Your reactions could not be opened. Check that this browser allows site storage, then reload.</p>}
      {data.state === 'ready' && <Editor data={data} />}
    </section>
  )
}

function Editor({ data: { reactions, damaged } }: { data: Reactions }) {
  // The reaction that is open in the form, or an empty object for a new one.
  const [editing, setEditing] = useState<{ reaction?: Reaction }>()
  const [closed, setClosed] = useState<string>()
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)

  // Focus goes back to the button that opened the form, or to the heading when that button
  // goes with the reaction that was deleted.
  useEffect(() => {
    if (closed === undefined) return
    (document.getElementById('reaction-' + closed) ?? heading.current)?.focus()
    setClosed(undefined)
  }, [closed])

  function open(reaction?: Reaction) {
    setMessage('')
    setProblem('')
    setEditing({ reaction })
  }

  function close(deleted = false) {
    setProblem('')
    setClosed(deleted ? '' : editing?.reaction?.id ?? 'add')
    setEditing(undefined)
  }

  async function save(dates: ReactionDates | undefined) {
    const opened = editing?.reaction
    setProblem('')
    try {
      if (opened) await changeReaction(opened, dates)
      else if (dates) await addReaction(dates)
    } catch (error) {
      setProblem(saveProblem(error))
      return false
    }
    setMessage(dates ? 'Reaction saved.' : 'Reaction deleted.')
    close(!dates)
    return true
  }

  return (
    <>
      <p role="status" className="status">{message}</p>
      {damaged > 0 && <p className="error" role="alert">{damaged === 1 ? '1 saved reaction' : `${damaged} saved reactions`} could not be read, so {damaged === 1 ? 'it is' : 'they are'} not shown. Nothing was deleted.</p>}
      <div className="panel">
        <h2 ref={heading} tabIndex={-1}>Your reactions</h2>
        {!reactions.length && !damaged && <p>Nothing recorded yet.</p>}
        <ul className="reaction-list">
          {reactions.map(reaction => (
            <li key={reaction.id}>
              <span>{reactionText(reaction)}</span>
              <span className="reaction-actions">
                <a href={`#reaction/${reaction.id}`} aria-label={`What was in use: ${reactionText(reaction)}`}>What was in use</a>
                <button id={'reaction-' + reaction.id} className="button secondary" disabled={!!editing} aria-label={`Edit: ${reactionText(reaction)}`} onClick={() => open(reaction)}>Edit</button>
              </span>
            </li>
          ))}
        </ul>
        {/* Apart from the list, so that what is typed stays when another tab changes the list. */}
        {editing ? <ReactionForm {...editing} problem={problem} onSave={save} onCancel={() => close()} />
          : <div className="form-actions"><button id="reaction-add" className="button primary" onClick={() => open()}>Add a reaction or flare</button></div>}
      </div>
    </>
  )
}

function ReactionForm({ reaction, problem, onSave, onCancel }: {
  reaction?: Reaction, problem: string, onSave: (dates: ReactionDates | undefined) => Promise<boolean>, onCancel: () => void,
}) {
  const [began, setBegan] = useState(reaction?.began ?? '')
  const [ended, setEnded] = useState(reaction?.ended ?? '')
  const saving = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => { form.current?.querySelector('input')?.focus() }, [])

  function save(dates: ReactionDates | undefined) {
    // A second tap would add the reaction twice.
    if (saving.current) return
    saving.current = true
    // Left on after a save: the form is on its way out, and a tap can still reach it.
    void onSave(dates).then(saved => { saving.current = saved })
  }

  return (
    <form ref={form} className="reaction-form" aria-label={reaction ? `Edit: ${reactionText(reaction)}` : 'Add a reaction or flare'} onSubmit={event => {
      event.preventDefault()
      save({ began, ended })
    }}>
      {reaction && <p><strong>{reactionText(reaction)}</strong></p>}
      <DateField label="Started" required value={began} onChange={setBegan} />
      <DateField label="Ended (optional)" hint="Leave it blank if it has not ended or you do not know." value={ended} onChange={setEnded} />
      {problem && <p className="error" role="alert">{problem}</p>}
      <div className="form-actions">
        <button className="button primary" type="submit">Save</button>
        <button className="button secondary" type="button" onClick={() => {
          // The save would still go through, and then close whichever form is open by that time.
          if (!saving.current) onCancel()
        }}>Cancel</button>
        {reaction && <button className="button secondary" type="button" onClick={() => save(undefined)}>Delete this reaction</button>}
      </div>
    </form>
  )
}
