import { useId } from 'react'
import { today } from './dates'

// Starts blank wherever it is used: a date filled in for the person would be an invented one.
export function DateField({ label, hint, required, value, onChange }: { label: string, hint?: string, required?: boolean, value: string, onChange: (date: string) => void }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      {hint && <p className="field-hint" id={id + 'hint'}>{hint}</p>}
      <div className="date-field">
        <input id={id} type="date" max="9999-12-31" required={required} value={value} aria-describedby={hint ? id + 'hint' : undefined} onChange={event => onChange(event.target.value)} />
        <button className="button secondary" type="button" aria-label={`Today, for ${label}`} onClick={() => onChange(today())}>Today</button>
      </div>
    </div>
  )
}
