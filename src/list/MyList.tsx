import { useEffect, useRef, useState, type ReactNode } from 'react'
import { StorageWarning } from '../backup/StorageWarning'
import { catalog, nameKey, namesOf } from '../checker/catalog'
import { DetailsForm, DetailsText } from './EntryDetails'
import { addEntries, addTerm, entryById, entryKey, MAX_TERM, mute, originNames, removeEntry, removeTerm, setDetails, setOrigin, termKey, unmute, type Origin, type SavedList } from './list'
import './list.css'

export type ListState = { state: 'loading' | 'error' } | { state: 'ready', list: SavedList }

export type ListChange = (list: SavedList) => SavedList

interface Props {
  data: ListState
  save: (change: ListChange) => Promise<void>
  // Whether this browser may delete what is saved.
  atRisk?: boolean
  // What the newest additions, by `entryKey` or `termKey`, mean for saved products.
  // `announce` gets a short version to read out.
  afterAdding?: (keys: string[], name: string, announce: (summary: string) => void) => ReactNode
}

export function MyList({ data, save, atRisk, afterAdding }: Props) {
  // When the first thing is saved on this visit, the notice comes in below, so that it does
  // not push away the button that was just used.
  const [below, setBelow] = useState(false)
  function saveChange(change: ListChange) {
    if (!atRisk) setBelow(true)
    return save(change)
  }
  return (
    <section className="my-list" aria-labelledby="page-title">
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>My list</h1>
        <p>Ingredients you want every label checked for. Your list stays in this browser.</p>
      </div>
      {atRisk && !below && <StorageWarning />}
      {data.state === 'loading' && <p role="status">Opening your list…</p>}
      {data.state === 'error' && <p className="error" role="alert">Your list could not be opened, so labels are not being checked against it. Check that this browser allows site storage, then reload. If it still fails, <a href="#backup">recover it on the Backup page</a>.</p>}
      {data.state === 'ready' && <Editor list={data.list} save={saveChange} afterAdding={afterAdding} />}
      {atRisk && below && <StorageWarning />}
    </section>
  )
}

function Editor({ list, save, afterAdding }: { list: SavedList } & Omit<Props, 'data' | 'atRisk'>) {
  const [query, setQuery] = useState('')
  const [term, setTerm] = useState('')
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [origin, setOriginOfNew] = useState<Origin | ''>('')
  const [editing, setEditing] = useState<string>()
  const [closed, setClosed] = useState<string>()
  const [recent, setRecent] = useState<{ keys: string[], name: string, from: string }>()
  const [summary, setSummary] = useState('')
  const yours = useRef<HTMLHeadingElement>(null)

  async function change(next: ListChange, done: string) {
    setFailed(false)
    setSummary('')
    try {
      await save(next)
      setMessage(done)
      return true
    } catch {
      setMessage('')
      setFailed(true)
      return false
    }
  }
  // `from` says which button was used, so that the answer can go right under it.
  function adding(from: string, keys: string[], added: string, next: ListChange, name = added) {
    void change(next, `Added ${added}.`).then(done => { if (done) setRecent({ keys, name, from }) })
  }
  // The button that was used disappears, so focus moves to the list it changed.
  function removed(next: ListChange, done: string) {
    void change(next, done)
    yours.current?.focus()
  }

  // Focus goes back to the button that opened the form, once it is on the page again.
  useEffect(() => {
    if (!closed) return
    document.getElementById('details-' + closed)?.focus()
    setClosed(undefined)
  }, [closed])

  // The button that was used can be near the bottom of the screen. Once for each addition.
  useEffect(() => { if (recent) document.getElementById('recheck-summary')?.scrollIntoView({ block: 'nearest' }) }, [recent])

  function closeDetails(key: string) {
    setEditing(undefined)
    setClosed(key)
  }

  function addIds(from: string, ids: string[], added: string, name?: string) {
    adding(from, ids.map(entryKey), added, current => {
      const fresh = ids.filter(id => !current.added.includes(id))
      return setOrigin(addEntries(current, ids), fresh.map(entryKey), origin || undefined)
    }, name)
  }

  const items = [
    ...list.added.map(id => ({ key: entryKey(id), name: entryById(id)?.name ?? id, term: false, remove: (current: SavedList) => removeEntry(current, id) })),
    ...list.terms.map(term => ({ key: termKey(term), name: term, term: true, remove: (current: SavedList) => removeTerm(current, term) })),
  ]
  // Removing what was just added makes the summary about it out of date.
  const listed = new Set(items.map(item => item.key))
  const shown = recent?.keys.every(added => listed.has(added)) ? recent : undefined
  const key = nameKey(query)
  const results = key ? catalog.entries.filter(entry => namesOf(entry).some(name => nameKey(name).includes(key))).slice(0, 8) : []
  const answer = shown && afterAdding?.(shown.keys, shown.name, setSummary)
  // The row that was used can be gone after another search.
  const inRow = shown?.from === 'term' || shown?.from.startsWith('family') || results.some(entry => entry.id === shown?.from)
  const familyIds = (family: string) => catalog.entries.filter(entry => entry.family === family).map(entry => entry.id)

  return (
    <>
      <p role="status" className="status">{message}</p>
      {/* Apart from the message, so that its arrival does not move the page. */}
      <p role="status" className="visually-hidden">{summary}</p>
      {failed && <p className="error" role="alert">That change could not be saved.</p>}

      <div className="panel">
        <h2 ref={yours} tabIndex={-1}>On your list</h2>
        {!list.added.length && !list.terms.length && <p className="list-empty">Nothing yet. Common contact allergens are still checked. Add what a patch test found, or what you avoid.</p>}
        <ul className="list-items">
          {items.map(item => (
            <li key={item.key}>
              <div className="list-entry">
                <span>{item.name}{item.term && <> <span className="ingredient-tag">Your term</span></>}</span>
                <DetailsText details={list.details[item.key]} />
                {item.term && <p className="field-hint">Other names for this ingredient are not checked.</p>}
              </div>
              {editing !== item.key && (
                <span className="list-actions">
                  <button id={'details-' + item.key} className="button secondary" aria-label={`Details of ${item.name}`} disabled={editing !== undefined} onClick={() => setEditing(item.key)}>Details</button>
                  <button className="button secondary" aria-label={`Remove ${item.name}`} onClick={() => removed(item.remove, `Removed ${item.name}.`)}>Remove</button>
                </span>
              )}
              {editing === item.key && (
                <DetailsForm name={item.name} details={list.details[item.key] ?? {}} onCancel={() => closeDetails(item.key)}
                  onSave={details => {
                    // After a failed save the form stays open, with what was typed.
                    void change(current => setDetails(current, item.key, details), `Saved the details of ${item.name}.`)
                      .then(done => { if (done) closeDetails(item.key) })
                  }} />
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="panel">
        <h2>Add to your list</h2>
        <label htmlFor="list-origin">Where do these come from?</label>
        <p className="field-hint" id="list-origin-hint">Saved with each entry or term you add next. You can change it later.</p>
        <select id="list-origin" aria-describedby="list-origin-hint" value={origin} onChange={event => setOriginOfNew(event.target.value as Origin | '')}>
          <option value="">Not recorded</option>
          {Object.entries(originNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
        <label className="list-search" htmlFor="list-search">Search the catalog</label>
        <input id="list-search" type="search" value={query} onChange={event => setQuery(event.target.value)} />
        {key && !results.length && <p className="list-empty">Nothing in the catalog matches. You can add it as your own term below.</p>}
        <ul className="list-items">
          {results.map(entry => (
            <li key={entry.id}>
              <span>{entry.name}{entry.kind === 'irritant' && <> <span className="ingredient-tag">Irritant</span></>}</span>
              <span className="list-actions">
                <button className="button secondary" aria-label={`Add ${entry.name}`} disabled={list.added.includes(entry.id)}
                  onClick={() => addIds(entry.id, [entry.id], entry.name)}>{list.added.includes(entry.id) ? 'Added' : 'Add'}</button>
                {entry.kind === 'allergen' && !list.added.includes(entry.id) && !list.muted.includes(entry.id) && (
                  <button className="button secondary" aria-label={`I tolerate ${entry.name}`} onClick={() => void change(current => mute(current, entry.id), `${entry.name} will not be flagged.`)}>I tolerate it</button>
                )}
              </span>
              {shown?.from === entry.id && answer}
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
                  onClick={() => addIds('family ' + family.id, familyIds(family.id), family.name, `anything in “${family.name}”`)}>Add all</button>
                {shown?.from === 'family ' + family.id && answer}
              </li>
            ))}
          </ul>
        </details>
        {!inRow && answer}
      </div>

      <form className="panel" onSubmit={event => {
        event.preventDefault()
        const result = addTerm(list, term)
        if (!result) return
        setTerm('')
        adding('term', [result.key], result.added, current => {
          const next = addTerm(current, term)
          // Typing something already on the list must not relabel it.
          const fresh = next && next.list.added.length + next.list.terms.length > current.added.length + current.terms.length
          return next && !fresh ? next.list : next ? setOrigin(next.list, [next.key], origin || undefined) : current
        })
      }}>
        <label htmlFor="list-term">Your own term</label>
        <p className="field-hint">For something the catalog does not have. Only the name you write is checked, so add each other name it goes by as its own term.</p>
        <input id="list-term" value={term} maxLength={MAX_TERM} onChange={event => setTerm(event.target.value)} />
        <div className="form-actions"><button className="button primary" type="submit" disabled={!nameKey(term)}>Add term</button></div>
        {shown?.from === 'term' && answer}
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

      <p className="backup-link">This list is only in this browser. <a href="#backup">Back it up</a></p>
    </>
  )
}
