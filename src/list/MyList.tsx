import { useRef, useState } from 'react'
import { catalog, nameKey, namesOf } from '../checker/catalog'
import type { PersonalList } from '../checker/match'
import { BackupPanel } from './BackupPanel'
import { addEntries, addTerm, entryById, MAX_TERM, mute, removeEntry, removeTerm, unmute } from './list'
import './list.css'

export type ListState = { state: 'loading' | 'error' } | { state: 'ready', list: PersonalList }

export type ListChange = (list: PersonalList) => PersonalList

interface Props {
  data: ListState
  save: (change: ListChange) => Promise<void>
  replace: (list: PersonalList) => Promise<void>
}

export function MyList({ data, save, replace }: Props) {
  return (
    <section className="my-list" aria-labelledby="page-title">
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>My list</h1>
        <p>Ingredients you want every label checked for. Your list stays in this browser.</p>
      </div>
      {data.state === 'loading' && <p role="status">Opening your list…</p>}
      {data.state === 'error' && <p className="error" role="alert">Your list could not be opened, so labels are not being checked against it. Check that this browser allows site storage, then reload. If it still fails, recover the list below.</p>}
      {data.state === 'error' && <BackupPanel replace={replace} />}
      {data.state === 'ready' && <Editor list={data.list} save={save} replace={replace} />}
    </section>
  )
}

function Editor({ list, save, replace }: { list: PersonalList, save: Props['save'], replace: Props['replace'] }) {
  const [query, setQuery] = useState('')
  const [term, setTerm] = useState('')
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const yours = useRef<HTMLHeadingElement>(null)

  async function change(next: ListChange, done: string) {
    setFailed(false)
    try {
      await save(next)
      setMessage(done)
    } catch {
      setMessage('')
      setFailed(true)
    }
  }
  // The button that was used disappears, so focus moves to the list it changed.
  function removed(next: ListChange, done: string) {
    void change(next, done)
    yours.current?.focus()
  }

  const key = nameKey(query)
  const results = key ? catalog.entries.filter(entry => namesOf(entry).some(name => nameKey(name).includes(key))).slice(0, 8) : []
  const familyIds = (family: string) => catalog.entries.filter(entry => entry.family === family).map(entry => entry.id)

  return (
    <>
      <p role="status" className="status">{message}</p>
      {failed && <p className="error" role="alert">That change could not be saved.</p>}

      <div className="panel">
        <h2 ref={yours} tabIndex={-1}>On your list</h2>
        {!list.added.length && !list.terms.length && <p className="list-empty">Nothing yet. Common contact allergens are still checked. Add what a patch test found, or what you avoid.</p>}
        <ul className="list-items">
          {list.added.map(id => (
            <li key={id}>
              <span>{entryById(id)?.name}</span>
              <button className="button secondary" aria-label={`Remove ${entryById(id)?.name}`} onClick={() => removed(current => removeEntry(current, id), `Removed ${entryById(id)?.name}.`)}>Remove</button>
            </li>
          ))}
          {list.terms.map(value => (
            <li key={value}>
              <span>{value} <span className="ingredient-tag">Your term</span></span>
              <button className="button secondary" aria-label={`Remove ${value}`} onClick={() => removed(current => removeTerm(current, value), `Removed ${value}.`)}>Remove</button>
            </li>
          ))}
        </ul>
      </div>

      <div className="panel">
        <h2>Add from the catalog</h2>
        <label htmlFor="list-search">Search ingredients</label>
        <input id="list-search" type="search" value={query} onChange={event => setQuery(event.target.value)} />
        {key && !results.length && <p className="list-empty">Nothing in the catalog matches. You can add it as your own term below.</p>}
        <ul className="list-items">
          {results.map(entry => (
            <li key={entry.id}>
              <span>{entry.name}{entry.kind === 'irritant' && <> <span className="ingredient-tag">Irritant</span></>}</span>
              <span className="list-actions">
                <button className="button secondary" aria-label={`Add ${entry.name}`} disabled={list.added.includes(entry.id)}
                  onClick={() => void change(current => addEntries(current, [entry.id]), `Added ${entry.name}.`)}>{list.added.includes(entry.id) ? 'Added' : 'Add'}</button>
                {entry.kind === 'allergen' && !list.muted.includes(entry.id) && (
                  <button className="button secondary" aria-label={`I tolerate ${entry.name}`} onClick={() => void change(current => mute(current, entry.id), `${entry.name} will not be flagged.`)}>I tolerate it</button>
                )}
              </span>
            </li>
          ))}
        </ul>
        <details className="list-families">
          <summary>Add a whole family</summary>
          <ul className="list-items">
            {catalog.families.map(family => (
              <li key={family.id}>
                <span>{family.name}</span>
                <button className="button secondary" aria-label={`Add all: ${family.name}`} disabled={familyIds(family.id).every(id => list.added.includes(id))}
                  onClick={() => void change(current => addEntries(current, familyIds(family.id)), `Added ${family.name}.`)}>Add all</button>
              </li>
            ))}
          </ul>
        </details>
      </div>

      <form className="panel" onSubmit={event => {
        event.preventDefault()
        const result = addTerm(list, term)
        if (!result) return
        setTerm('')
        void change(current => addTerm(current, term)?.list ?? current, `Added ${result.added}.`)
      }}>
        <label htmlFor="list-term">Your own term</label>
        <p className="field-hint">Matched only as a whole ingredient name, exactly as you write it.</p>
        <input id="list-term" value={term} maxLength={MAX_TERM} onChange={event => setTerm(event.target.value)} />
        <div className="form-actions"><button className="button primary" type="submit" disabled={!nameKey(term)}>Add term</button></div>
      </form>

      {list.muted.length > 0 && (
        <div className="panel">
          <h2>Not flagged, because you tolerate them</h2>
          <ul className="list-items">
            {list.muted.map(id => (
              <li key={id}>
                <span>{entryById(id)?.name}</span>
                <button className="button secondary" aria-label={`Check ${entryById(id)?.name} again`} onClick={() => removed(current => unmute(current, id), `${entryById(id)?.name} is checked again.`)}>Check again</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <BackupPanel list={list} replace={replace} />
    </>
  )
}
