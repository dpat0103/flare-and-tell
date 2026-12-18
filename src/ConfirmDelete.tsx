import { useEffect, useRef, useState } from 'react'

// An inline replacement for window.confirm: the row's Delete button turns into a short
// question with "Yes, delete" and Cancel, so the step looks the same in every browser
// and cannot be silenced the way repeated native dialogs can.
export function ConfirmDelete({ label, prompt, disabled, onConfirm }: {
  label: string
  prompt: string
  disabled: boolean
  onConfirm: () => Promise<void>
}) {
  const [confirming, setConfirming] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(false)

  useEffect(() => {
    if (confirming) cancel.current?.focus()
    else if (returnFocus.current) trigger.current?.focus()
    returnFocus.current = false
  }, [confirming])

  if (!confirming) {
    return <button ref={trigger} className="button secondary" type="button" disabled={disabled}
      onClick={() => setConfirming(true)}>{label}</button>
  }
  return (
    <div className="confirm-inline" role="group" aria-label={prompt}>
      <p>{prompt}</p>
      <div className="entry-actions">
        <button className="button primary" type="button" disabled={disabled} onClick={async () => {
          await onConfirm()
          setConfirming(false)
        }}>Yes, delete</button>
        <button ref={cancel} className="button secondary" type="button" disabled={disabled} onClick={() => {
          returnFocus.current = true
          setConfirming(false)
        }}>Cancel</button>
      </div>
    </div>
  )
}
