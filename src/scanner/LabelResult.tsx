import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { catalog, nameKey } from '../checker/catalog'
import { Findings } from '../checker/Findings'
import { matchLabel, type Match } from '../checker/match'
import { entryKey, originNames, type SavedList } from '../list/list'
import { corrected, doubtsOf, isFullyChecked, isUnsettled, mentionDoubt, mentionsOf, typedItem, withItems, withRest, type Label, type LabelItem } from './label'

export function LabelResult({ label, list, listDoubt, heading, onChange, onAgain, extra }: {
  label: Label, list: SavedList, listDoubt?: string, heading: RefObject<HTMLHeadingElement | null>,
  // May say later that the change could not be saved.
  onChange: (label: Label) => void | Promise<boolean>,
  // Leaves for a new label. Without it there is no such button.
  onAgain?: () => void,
  // Shown after the confirmation. Told whether text typed into the list is still unsaved.
  extra?: (typing: boolean) => ReactNode,
}) {
  // `text` is what the field opens with: the name, or what was typed when saving it failed.
  const [edited, setEdited] = useState<{ id: number, text: string } | undefined>()
  const [rest, setRest] = useState<string>()
  const [adding, setAdding] = useState('')
  const [copied, setCopied] = useState<'yes' | 'no' | undefined>()
  const [focusAfter, setFocusAfter] = useState<{ id: number, button: 'Edit' | 'Remove' } | 'heading' | undefined>()
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const addId = useId()
  const { items } = label
  // A name can be removed in another tab while it is being edited here.
  const editing = items.some(item => item.id === edited?.id) ? edited : undefined
  const found = matchLabel(items, catalog, list)
  const mentions = mentionsOf(label, list, found.matches)
  const hasList = list.added.length + list.terms.length > 0
  // Text the person has typed but not saved is not part of the check yet.
  const typing = editing !== undefined || !!adding.trim()
  const notReady = typing ? 'Save, add or clear what you are typing first. Then you can confirm the list.'
    : listDoubt ? 'The list can be confirmed once your own list is part of the check.'
      : isUnsettled(label, found) ? 'Settle what is marked above first. Then you can confirm the list.'
        : undefined
  const originOf = (id: string) => {
    const origin = (list.details[entryKey(id)] ?? list.details[id])?.origin
    return origin && originNames[origin]
  }

  function settle(match: Match, rename: boolean) {
    // The matcher's positions are positions in `items`. Ruling a possible match out leaves
    // the name as it is, so a confirmed list stays confirmed.
    // Settling one part says nothing about the rest of a name that was hard to read.
    const checked = (item: LabelItem) => item.checked || (!match.inside && nameKey(match.part ?? match.found) === nameKey(item.name))
    if (rename) update(items.map((item, at) => (at === match.index ? { ...item, name: corrected(item.name, match.part, match.name), checked: checked(item) } : item)))
    else change({ ...label, items: items.map((item, at) => (at === match.index ? { ...item, checked: checked(item), kept: [...item.kept ?? [], match.id] } : item)) })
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

  function change(next: Label) {
    setCopied(undefined)
    return onChange(next)
  }
  const update = (next: LabelItem[]) => change(withItems(label, next))

  function remove(id: number) {
    const at = items.findIndex(item => item.id === id)
    const next = items.filter(item => item.id !== id)
    const neighbour = next[at] ?? next[at - 1]
    update(next)
    setFocusAfter(neighbour ? { id: neighbour.id, button: 'Remove' } : 'heading')
  }

  function save(id: number, name: string) {
    setEdited(undefined)
    const trimmed = name.trim()
    if (!trimmed) {
      remove(id)
      return
    }
    const saving = update(items.map(item => (item.id === id ? { ...item, name: trimmed, checked: true, kept: undefined } : item)))
    setFocusAfter({ id, button: 'Edit' })
    void Promise.resolve(saving).then(saved => { if (saved === false) setEdited(current => current ?? { id, text: name }) })
  }

  function cancel(id: number) {
    setEdited(undefined)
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
      <Findings {...found} hasList={hasList} fullyChecked={!notReady && !mentions.length && isFullyChecked(label, found)} heading={heading} originOf={originOf}
        doubts={[...(listDoubt ? [listDoubt] : []), ...doubtsOf(label), ...(mentions.length ? [mentionDoubt(mentions)] : [])]}
        onRename={match => settle(match, true)} onKeep={match => settle(match, false)} />
      {mentions.length > 0 && (
        <div className="add-rest">
          <p>Compare the text outside the list with the package:</p>
          {[label.before, label.otherList, label.leftOver].filter(Boolean).map(text => <p key={text}>“{text}”</p>)}
          <p>If the product may contain {mentions.map(({ name }) => name).join(', ')}, add the name to the list below.</p>
          <div className="form-actions"><button className="button secondary" onClick={() => {
            change({ ...label, ruledOut: [...label.ruledOut ?? [], ...mentions.map(({ id }) => id)] })
            setFocusAfter('heading')
          }}>I checked, it is not an ingredient</button></div>
        </div>
      )}
      {label.unread && <AddRest key={label.unread} label={label} typed={rest} onAdd={(next, text) => {
        // Kept until it is saved, because the form is gone in the meantime.
        setRest(text)
        void Promise.resolve(change(next)).then(saved => { if (saved !== false) setRest(undefined) })
        setFocusAfter('heading')
      }} />}
      <h3 className="all-ingredients">{items.length} {items.length === 1 ? 'ingredient' : 'ingredients'}</h3>
      <p>Compare the list with the package. Edit or remove anything that does not match. Saving an empty name removes it.</p>
      {items.length > 0 && (
        // Safari stops announcing a list once its markers are hidden, unless the role is explicit.
        <ol className="ingredient-list" role="list">
          {items.map(item => (
            <li key={item.id} className={item.checked ? undefined : 'to-check'}>
              {editing?.id === item.id
                ? <EditName text={editing.text} onSave={name => save(item.id, name)} onCancel={() => cancel(item.id)} />
                : <>
                    <span className="ingredient-name">
                      {item.name}
                      {!item.checked && <span className="ingredient-tag strong">Check</span>}
                      {item.active && <span className="ingredient-tag">Active</span>}
                      {item.mayContain && <span className="ingredient-tag">May contain</span>}
                    </span>
                    <span className="entry-actions">
                      {!item.checked && (
                        <button className="button secondary" aria-label={`${item.name} matches the package`}
                          onClick={() => {
                            change({ ...label, items: items.map(other => (other.id === item.id ? { ...other, checked: true } : other)) })
                            setFocusAfter({ id: item.id, button: 'Edit' })
                          }}>Matches</button>
                      )}
                      <button ref={keep(`Edit ${item.id}`)} className="button secondary" onClick={() => setEdited({ id: item.id, text: item.name })} aria-label={`Edit ${item.name}`}>Edit</button>
                      <button ref={keep(`Remove ${item.id}`)} className="button secondary" onClick={() => remove(item.id)} aria-label={`Remove ${item.name}`}>Remove</button>
                    </span>
                  </>}
            </li>
          ))}
        </ol>
      )}
      <form className="add-ingredient" onSubmit={event => {
        event.preventDefault()
        setAdding('')
        void Promise.resolve(update([...items, typedItem(adding.trim())])).then(saved => { if (saved === false) setAdding(typed => typed || adding) })
      }}>
        <label htmlFor={addId}>Add a missing ingredient</label>
        <div className="inline-field">
          <input id={addId} value={adding} onChange={event => setAdding(event.target.value)} />
          <button className="button secondary" type="submit" disabled={!adding.trim()}>Add</button>
        </div>
      </form>
      <div className="confirm-list">
        {label.confirmed && !notReady ? <p>You confirmed that this list is complete and matches the package. Changing it means confirming again.</p>
          : <>
              <p>{notReady ?? 'Is every ingredient on the package in this list, spelled the same way?'}</p>
              <button className="button primary" disabled={!!notReady} onClick={() => { change({ ...label, confirmed: true }); setFocusAfter('heading') }}>Yes, the list is complete</button>
            </>}
      </div>
      {extra?.(typing)}
      <div className="form-actions">
        {onAgain && <button className="button secondary" onClick={onAgain}>{label.source === 'photo' ? 'Scan another label' : 'Start a new list'}</button>}
        <button className="button secondary" onClick={() => void copy()} disabled={!items.length}>Copy the list</button>
        <span role="status" className={copied === 'no' ? 'error' : 'status'}>
          {copied === 'yes' ? 'Copied' : copied === 'no' ? 'This browser did not allow copying.' : ''}
        </span>
      </div>
    </div>
  )
}

function EditName({ text, onSave, onCancel }: { text: string, onSave: (name: string) => void, onCancel: () => void }) {
  const [name, setName] = useState(text)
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

// Asks for the part of a medicine-style label that was not read.
function AddRest({ label, typed, onAdd }: { label: Label, typed?: string, onAdd: (label: Label, text: string) => void }) {
  const [text, setText] = useState(typed ?? label.unreadNames?.join(', ') ?? '')
  const [problem, setProblem] = useState(false)
  const id = useId()
  return (
    <form className="add-rest" onSubmit={event => {
      event.preventDefault()
      const next = withRest(label, text)
      setProblem(!next)
      if (next) onAdd(next, text)
    }}>
      <label htmlFor={id}>{label.unread === 'active' ? 'Active ingredients on the package' : 'Other ingredients on the package'}</label>
      <p className="field-hint" id={id + 'hint'}>{label.unreadNames ? 'This was read from the label. Correct it, and leave out what is not an ingredient.' : 'Type or paste them, with commas between names.'}</p>
      <textarea id={id} rows={2} value={text} aria-describedby={id + 'hint'} onChange={event => setText(event.target.value)} />
      {problem && <p className="error" role="alert">{/inactive|other/i.test(text) ? 'Put only the missing part of the label here, without the rest of its ingredients.' : 'No ingredient name was found in that text.'}</p>}
      <div className="form-actions">
        <button className="button primary" type="submit" disabled={!text.trim()}>Add to the list</button>
        <button className="button secondary" type="button" onClick={() => onAdd({ ...label, unread: undefined, unreadNames: undefined, confirmed: false }, text)}>There are none to add</button>
      </div>
    </form>
  )
}

export function ReadText({ text }: { text: string }) {
  return (
    <details className="raw-text">
      <summary>Show all the text that was read</summary>
      <pre>{text}</pre>
    </details>
  )
}
