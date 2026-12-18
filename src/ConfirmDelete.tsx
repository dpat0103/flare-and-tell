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
  // 'always' after Cancel; 'if-lost' after a confirmed delete, because the row stays only
  // when the delete failed, and then the disabled "Yes, delete" button has dropped focus.
  const returnFocus = useRef<'always' | 'if-lost' | null>(null)

  useEffect(() => {
    if (confirming) cancel.current?.focus()
    else if (returnFocus.current === 'always' || (returnFocus.current === 'if-lost' && isFocusLost())) trigger.current?.focus()
    returnFocus.current = null
  }, [confirming])

  const close = () => {
    returnFocus.current = 'always'
    setConfirming(false)
  }

  if (!confirming) {
    return <button ref={trigger} className="button secondary" type="button" disabled={disabled}
      onClick={() => setConfirming(true)}>{label}</button>
  }
  return (
    <div className="confirm-inline" role="group" aria-label={prompt}
      onKeyDown={event => { if (event.key === 'Escape' && !disabled) close() }}>
      <p>{prompt}</p>
      <div className="entry-actions">
        <button className="button primary" type="button" disabled={disabled} onClick={async () => {
          await onConfirm()
          returnFocus.current = 'if-lost'
          setConfirming(false)
        }}>Yes, delete</button>
        <button ref={cancel} className="button secondary" type="button" disabled={disabled} onClick={close}>Cancel</button>
      </div>
    </div>
  )
}

const isFocusLost = () => document.activeElement === null || document.activeElement === document.body
