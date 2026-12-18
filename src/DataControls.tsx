import { useEffect, useRef, useState } from 'react'
import { makeBackup, parseBackup } from './backup'
import { downloadFile } from './download'
import { requestPersistence, storageState } from './persistence'
import type { StorageState } from './persistence'
import { emptyJournal } from './records'
import type { Journal } from './records'
import { loadJournal } from './storage'
import type { ApplyChange } from './Timeline'

export function DataControls({ available, apply }: { available: boolean; apply: ApplyChange }) {
  const input = useRef<HTMLInputElement>(null)
  const [replacement, setReplacement] = useState<Journal>()
  const [clear, setClear] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [kept, setKept] = useState<StorageState>()

  useEffect(() => {
    let active = true
    void storageState().then(state => { if (active) setKept(state) })
    return () => { active = false }
  }, [])

  async function backup() {
    setBusy(true)
    setStatus('')
    setError('')
    try {
      const current = await loadJournal()
      downloadFile(new Blob([makeBackup(current)], { type: 'application/json' }), 'flare-and-tell-backup.json')
      setStatus('Backup sent to your browser for download. Keep it somewhere private.')
    } catch {
      setError('The backup could not be downloaded. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function read(file?: File) {
    setReplacement(undefined)
    setClear(false)
    setStatus('')
    setError('')
    if (!file) return
    setBusy(true)
    try {
      setReplacement(parseBackup(await file.text()))
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The backup could not be read.')
      if (input.current) input.current.value = ''
    } finally {
      setBusy(false)
    }
  }

  function cancelRestore() {
    setReplacement(undefined)
    if (input.current) input.current.value = ''
  }

  async function replace(journal: Journal, success: string) {
    setBusy(true)
    setError('')
    setStatus('')
    try {
      await apply(() => journal)
      setClear(false)
      cancelRestore()
      setStatus(success)
      // A restored journal is worth keeping; refresh the notice with the browser's answer.
      if (journal.events.length || journal.questions.length || journal.products.length) setKept(await requestPersistence())
    } catch {
      setError('Your browser could not update the journal. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <header className="page-intro">
        <h1 id="page-title" tabIndex={-1}>My Data</h1>
        <p>Your journal lives in this browser. Save a backup before clearing browser data or moving to another device.</p>
      </header>
      {available && (
        <>
          {kept && <StorageNotice state={kept} onRequest={async () => {
            const answer = await requestPersistence()
            setKept(answer)
            return answer
          }} />}
          <div className="content-grid">
            <section className="panel">
              <h2>Download a backup</h2>
              <p>The JSON file contains your full journal, including records you left out of a visit summary.</p>
              <button className="button primary panel-link" onClick={() => void backup()} disabled={busy}>Download JSON backup</button>
            </section>
            <section className="panel">
              <h2>Restore a backup</h2>
              <p>Choose a Flare &amp; Tell JSON backup to check what it contains.</p>
              <label className="panel-link" htmlFor="backup-file">Backup file</label>
              <input id="backup-file" ref={input} type="file" accept=".json,application/json" disabled={busy}
                onChange={(event) => void read(event.target.files?.[0])} />
              {replacement && (
                <div className="confirm-box">
                  <p>The backup contains {replacement.events.length} timeline entries, {replacement.products.length} products, and {replacement.questions.length} questions. Restoring it replaces the journal in this browser.</p>
                  <div className="form-actions">
                    <button className="button primary" disabled={busy} onClick={() => void replace(replacement, 'Backup restored.')}>Replace my journal</button>
                    <button className="button secondary" disabled={busy} onClick={cancelRestore}>Cancel restore</button>
                  </div>
                </div>
              )}
            </section>
            <section className="panel">
              <h2>Clear personal data</h2>
              <p>Remove the entries, products, and questions saved in this browser.</p>
              {clear ? (
                <div className="confirm-box">
                  <p>Delete the entire journal from this browser?</p>
                  <div className="form-actions">
                    <button className="button primary" disabled={busy} onClick={() => void replace(emptyJournal, 'Personal journal cleared.')}>Confirm clear</button>
                    <button className="button secondary" disabled={busy} onClick={() => setClear(false)}>Cancel clear</button>
                  </div>
                </div>
              ) : <button className="button secondary panel-link" disabled={busy} onClick={() => { cancelRestore(); setClear(true) }}>Clear personal data</button>}
            </section>
          </div>
          {status && <p className="status data-status" role="status">{status}</p>}
          {error && <p className="error data-status" role="alert">{error}</p>}
        </>
      )}
    </>
  )
}

const storageMessages: Record<StorageState, string> = {
  persistent: 'This browser has agreed to keep your journal. It stays until you clear this site’s data or use Clear personal data.',
  'best-effort': 'This browser may delete your journal to free up space, or in Safari after a week without a visit. Download a backup regularly.',
  unknown: 'This browser doesn’t say whether it will keep your journal. Download a backup regularly.',
}

function StorageNotice({ state, onRequest }: { state: StorageState; onRequest: () => Promise<StorageState> }) {
  const [answer, setAnswer] = useState('')
  return (
    <section className="panel storage-notice" aria-labelledby="storage-heading">
      <h2 id="storage-heading">{state === 'persistent' ? 'Journal kept by this browser' : 'Your journal could be deleted'}</h2>
      <p>{storageMessages[state]}</p>
      {state === 'best-effort' && (
        <button className="button secondary" onClick={async () => {
          setAnswer('')
          const result = await onRequest()
          setAnswer(result === 'persistent' ? 'This browser agreed to keep your journal.' : 'This browser did not agree. Keep downloading backups.')
        }}>Ask this browser to keep my journal</button>
      )}
      {/* Announce only the result of asking, not the notice itself on every visit. */}
      <p className="status" role="status">{answer}</p>
    </section>
  )
}
