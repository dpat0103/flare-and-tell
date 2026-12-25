import { useState } from 'react'
import { emptyList, type PersonalList } from '../checker/match'
import { backupText, readBackup } from './backup'
import { loadStored } from './storage'

// Without `list`, the saved one could not be read: it can still be downloaded or replaced.
export function BackupPanel({ list, replace }: { list?: PersonalList, replace: (list: PersonalList) => Promise<void> }) {
  const [pending, setPending] = useState<PersonalList>()
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')

  async function download() {
    setProblem('')
    let text
    try {
      text = list ? backupText(list) : JSON.stringify(await loadStored(), null, 2)
    } catch {
      setProblem('The saved list could not be read from this browser.')
      return
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'flare-and-tell-list.json'
    link.click()
    // Revoking at once can cancel the download in some browsers.
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function choose(file: File | undefined) {
    if (!file) return
    setPending(undefined)
    setMessage('')
    setProblem('')
    const result = readBackup(await file.text().catch(() => ''))
    if ('problem' in result) setProblem(result.problem)
    else setPending(result.list)
  }

  async function restore(next: PersonalList) {
    try {
      await replace(next)
      setPending(undefined)
      setMessage(next === emptyList ? 'New list started.' : 'List restored.')
    } catch {
      setProblem('The list could not be saved. What was saved before is unchanged.')
    }
  }

  return (
    <div className="panel">
      <h2>{list ? 'Back up and restore' : 'Recover your list'}</h2>
      <p>The file holds health information. Keep it private.</p>
      <div className="form-actions">
        <button className="button secondary" onClick={() => void download()}>{list ? 'Download my list' : 'Download what is saved'}</button>
        {!list && <button className="button secondary" onClick={() => setPending(emptyList)}>Start a new list</button>}
      </div>
      <label className="list-file" htmlFor="list-restore">Restore from a file</label>
      <input id="list-restore" type="file" accept="application/json,.json" onChange={event => {
        void choose(event.target.files?.[0])
        event.target.value = ''
      }} />
      {pending && (
        <div className="list-confirm" role="group" aria-label="Confirm restore">
          <p role="alert">This replaces {list ? 'your current list' : 'what is saved'} with {pending.added.length + pending.terms.length} items on it and {pending.muted.length} tolerated.</p>
          <div className="form-actions">
            <button className="button primary" onClick={() => void restore(pending)}>Replace my list</button>
            <button className="button secondary" onClick={() => setPending(undefined)}>Cancel</button>
          </div>
        </div>
      )}
      {problem && <p className="error" role="alert">{problem}</p>}
      <p role="status" className="status">{message}</p>
    </div>
  )
}
