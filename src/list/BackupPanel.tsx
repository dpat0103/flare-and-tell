import { useState } from 'react'
import type { PersonalList } from '../checker/match'
import { backupText, readBackup } from './backup'

export function BackupPanel({ list, save }: { list: PersonalList, save: (list: PersonalList) => Promise<void> }) {
  const [pending, setPending] = useState<PersonalList>()
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')

  function download() {
    const url = URL.createObjectURL(new Blob([backupText(list)], { type: 'application/json' }))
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
      await save(next)
      setPending(undefined)
      setMessage('List restored.')
    } catch {
      setProblem('The list could not be saved. Your current list is unchanged.')
    }
  }

  return (
    <div className="panel">
      <h2>Back up and restore</h2>
      <p>The file holds health information. Keep it private.</p>
      <div className="form-actions">
        <button className="button secondary" onClick={download}>Download my list</button>
      </div>
      <label className="list-file" htmlFor="list-restore">Restore from a file</label>
      <input id="list-restore" type="file" accept="application/json,.json" onChange={event => {
        void choose(event.target.files?.[0])
        event.target.value = ''
      }} />
      {pending && (
        <div className="list-confirm" role="group" aria-label="Confirm restore">
          <p role="alert">This replaces your current list with {pending.added.length + pending.terms.length} items on it and {pending.muted.length} tolerated.</p>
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
