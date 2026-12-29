import { useEffect, useRef, useState } from 'react'
import { emptySaved, type SavedList } from '../list/list'
import { loadStored, replaceList } from '../list/storage'
import type { Product } from '../products/product'
import { saveProblem } from '../products/storage'
import { lastBackup, lastBackupText, recordBackup } from './lastBackup'
import { backupText, readBackup, type Backup } from './backup'
import { HalfRestored, restore } from './restore'
import './backup.css'

// More than any real cabinet needs. A larger file is something else, and could freeze the page.
const MAX_FILE = 20_000_000

const products = (count: number) => (count === 1 ? '1 product' : `${count} products`)

function send(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Revoking at once can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// `list` and `saved` are undefined while they are not available, and `failed` says that they
// could not be read.
export function BackupPage({ list, saved, damaged, failed }: { list?: SavedList, saved?: Product[], damaged: number, failed: { list: boolean, products: boolean } }) {
  const [chosen, setChosen] = useState<Backup>()
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const [last, setLast] = useState(lastBackup)
  const [busy, setBusy] = useState(false)
  const question = useRef<HTMLParagraphElement>(null)
  const status = useRef<HTMLParagraphElement>(null)
  // Products that cannot be opened cannot be written either, and must not stop the list.
  const pending = chosen && failed.products ? { list: chosen.list } : chosen
  const isEmpty = !!list && !!saved && !list.added.length && !list.terms.length && !list.muted.length && !saved.length && !damaged

  useEffect(() => { if (chosen) question.current?.focus() }, [chosen])

  function begin() {
    setChosen(undefined)
    setMessage('')
    setProblem('')
  }

  // The buttons that were used are gone, so focus moves to what happened.
  function finish(done: string) {
    setChosen(undefined)
    setMessage(done)
    status.current?.focus()
  }

  function download() {
    begin()
    const text = backupText({ list, products: saved })
    if (new Blob([text]).size > MAX_FILE) {
      setProblem('There is too much saved here for one backup file.')
      return
    }
    send(text, 'flare-and-tell-backup.json')
    // A date for a file that leaves out the list or the products would reassure falsely.
    const whole = !!list && !!saved
    if (whole) {
      recordBackup()
      setLast(lastBackup())
    }
    setMessage(`Backup made: ${Math.max(1, Math.round(text.length / 1000))} KB, with ${[list && 'your list', saved && products(saved.length)].filter(Boolean).join(' and ')}.${whole ? '' : ' It does not have everything, so its date is not recorded here.'}`)
  }

  async function choose(file: File | undefined) {
    if (!file) return
    begin()
    if (file.size > MAX_FILE) {
      setProblem('That file is too large to be a Flare & Tell backup.')
      return
    }
    const text = await file.text().catch(() => undefined)
    const result = text === undefined ? { problem: 'That file could not be read from this device. Try choosing it again.' } : readBackup(text)
    if ('problem' in result) setProblem(result.problem)
    else setChosen(result)
  }

  async function apply(backup: Backup, how: Parameters<typeof restore>[1]) {
    // A second tap would restore over a restore that is not finished.
    if (busy) return
    setBusy(true)
    setProblem('')
    try {
      const kept = await restore(backup, how)
      finish(`Backup restored.${kept ? ` ${products(kept)} ${kept === 1 ? 'was' : 'were'} already here and kept as ${kept === 1 ? 'it is' : 'they are'}.` : ''}`)
    } catch (error) {
      setProblem(error instanceof HalfRestored
        ? 'The products were restored, but the list could not be saved. Your list is as it was. Try again.'
        : `The backup was not restored, and what was saved before is unchanged. ${saveProblem(error)}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="backup" aria-labelledby="page-title">
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>Backup</h1>
        <p>Your list and products are only in this browser. Keep a copy, so that losing or changing your phone does not lose them.</p>
      </div>
      <p role="status" className="status" ref={status} tabIndex={-1}>{message}</p>
      {problem && <p className="error" role="alert">{problem}</p>}

      <div className="panel">
        <h2>Save a copy</h2>
        <p>One file with your list and your products. It holds health information, so keep it private. It has no photos, because the app does not save any.</p>
        {failed.products && <p className="error">Your products could not be opened, so the file will have only your list.</p>}
        {failed.list && <p className="error">Your list could not be opened, so the file will have only your products.</p>}
        {damaged > 0 && <p className="error">{products(damaged)} could not be read and will not be in the file.</p>}
        <div className="form-actions"><button className="button primary" onClick={download} disabled={!(list && saved) && !(list && failed.products) && !(saved && failed.list)}>Download backup</button></div>
        <p className="field-hint">{lastBackupText(last)}</p>
      </div>

      {failed.list && <RecoverList onProblem={setProblem} onDone={finish} />}

      <div className="panel">
        <h2><label htmlFor="restore-file">Restore from a file</label></h2>
        <p>Nothing changes until you choose what to do with the file.</p>
        <input id="restore-file" type="file" accept="application/json,.json" onChange={event => {
          void choose(event.target.files?.[0])
          event.target.value = ''
        }} />
        {chosen && pending && (
          <div className="restore-choice" role="group" aria-labelledby="restore-title">
            <p id="restore-title" ref={question} tabIndex={-1}>{contents(chosen)}</p>
            {failed.products && chosen.products && <p>Your products could not be opened here, so only the list can be restored now.</p>}
            {!chosen.products && <p>It has no products, so your products stay as they are.</p>}
            {!pending.list && <p>It has no list, so your list stays as it is.</p>}
            {!pending.list && !pending.products ? (
              <div className="form-actions"><button className="button secondary" onClick={() => setChosen(undefined)}>Cancel</button></div>
            ) : failed.list ? (
              <>
                <p>{pending.list ? 'The list in the file takes the place of the one that could not be read. ' : ''}{pending.products && 'Its products are added to yours. A product that is in both stays as it is here.'}</p>
                <div className="form-actions">
                  <button className="button primary" disabled={busy} onClick={() => void apply(pending, { list: 'replace', products: 'merge' })}>Restore</button>
                  <button className="button secondary" disabled={busy} onClick={() => setChosen(undefined)}>Cancel</button>
                </div>
              </>
            ) : isEmpty ? (
              <div className="form-actions">
                <button className="button primary" disabled={busy} onClick={() => void apply(pending, { list: 'replace', products: 'replace' })}>Restore</button>
                <button className="button secondary" disabled={busy} onClick={() => setChosen(undefined)}>Cancel</button>
              </div>
            ) : (
              <>
                <p><strong>Add</strong> keeps everything you have here and adds what is missing. A product, or the details of an ingredient, that is in both stays as it is here. If you tolerate something here that is on the list in the file, or the other way round, it is checked for.</p>
                <p><strong>Replace</strong> removes the {[pending.list && 'list', pending.products && 'products'].filter(Boolean).join(' and ')} you have here and uses the file instead.{pending.products && damaged > 0 && ' Products that could not be read are kept.'}</p>
                <div className="form-actions">
                  <button className="button primary" disabled={busy} onClick={() => void apply(pending, { list: 'merge', products: 'merge' })}>Add to what is here</button>
                  <button className="button secondary" disabled={busy} onClick={() => void apply(pending, { list: 'replace', products: 'replace' })}>Replace what is here</button>
                  <button className="button secondary" disabled={busy} onClick={() => setChosen(undefined)}>Cancel</button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

function contents({ list, products: saved }: Backup) {
  const items = list ? list.added.length + list.terms.length : 0
  const parts = [...(list ? [`${items} ${items === 1 ? 'item' : 'items'} on the list`] : []), ...(list?.muted.length ? [`${list.muted.length} you tolerate`] : []), ...(saved ? [products(saved.length)] : [])]
  return `This file has ${parts.join(', ')}.`
}

// The saved list cannot be read: keep a copy of it as it is, then start again.
function RecoverList({ onProblem, onDone }: { onProblem: (problem: string) => void, onDone: (message: string) => void }) {
  const [asking, setAsking] = useState(false)
  return (
    <div className="panel">
      <h2>Recover your list</h2>
      <p>Your saved list could not be read, so labels are not being checked against it. Restore a backup below, or download what is saved and start again. Your products are not affected.</p>
      <div className="form-actions">
        <button className="button secondary" onClick={() => {
          loadStored().then(stored => send(JSON.stringify(stored, null, 2), 'flare-and-tell-unreadable-list.json'), () => onProblem('The saved list could not be read from this browser.'))
        }}>Download what is saved</button>
        {!asking && <button className="button secondary" onClick={() => setAsking(true)}>Start a new list</button>}
      </div>
      {asking && (
        <div className="restore-choice" role="group" aria-label="Confirm a new list">
          <p role="alert">This removes the list that could not be read.</p>
          <div className="form-actions">
            <button className="button primary" onClick={() => {
              replaceList(emptySaved).then(() => onDone('New list started.'), () => onProblem('The list could not be saved. What was saved before is unchanged.'))
            }}>Remove it and start again</button>
            <button className="button secondary" onClick={() => setAsking(false)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}
