import { useId, useState } from 'react'
import { dateText } from '../dates'
import { MAX_NOTES, originNames, testNames, type Details, type Origin, type TestType } from './list'

export function DetailsText({ details }: { details?: Details }) {
  if (!details) return null
  const { origin, test, date, notes } = details
  const facts = [origin && originNames[origin], test && testNames[test], date && dateText(date)].filter(Boolean)
  return (
    <>
      {facts.length > 0 && <p className="field-hint">{facts.join(' · ')}</p>}
      {notes && <p className="field-hint list-notes">{notes}</p>}
    </>
  )
}

export function DetailsForm({ name, details, onSave, onCancel }: {
  name: string, details: Details, onSave: (details: Details) => void, onCancel: () => void,
}) {
  const [origin, setOrigin] = useState<Origin | ''>(details.origin ?? '')
  const [test, setTest] = useState<TestType | ''>(details.test ?? '')
  const [date, setDate] = useState(details.date ?? '')
  const [notes, setNotes] = useState(details.notes ?? '')
  const id = useId()
  // A patch test already says which test it was.
  const otherTest = origin === 'patch-test' ? '' : test

  return (
    <form className="list-details" aria-label={`Details of ${name}`} onSubmit={event => {
      event.preventDefault()
      onSave({ ...(origin && { origin }), ...(otherTest && { test: otherTest }), ...(date && { date }), ...(notes.trim() && { notes: notes.trim() }) })
    }}>
      <div>
        <label htmlFor={id + 'origin'}>Where it came from</label>
        <select id={id + 'origin'} autoFocus value={origin} onChange={event => setOrigin(event.target.value as Origin | '')}>
          <option value="">Not recorded</option>
          {Object.entries(originNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {origin !== 'patch-test' && (
        <div>
          <label htmlFor={id + 'test'}>Test type (optional)</label>
          <select id={id + 'test'} value={test} onChange={event => setTest(event.target.value as TestType | '')}>
            <option value="">No test, or not recorded</option>
            {Object.entries(testNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      )}
      <div>
        <label htmlFor={id + 'date'}>Date (optional)</label>
        <input id={id + 'date'} type="date" max="9999-12-31" value={date} onChange={event => setDate(event.target.value)} />
      </div>
      <div>
        <label htmlFor={id + 'notes'}>Notes (optional)</label>
        <textarea id={id + 'notes'} rows={2} maxLength={MAX_NOTES} value={notes} onChange={event => setNotes(event.target.value)} />
      </div>
      <p className="field-hint">Patch tests look for delayed reactions on the skin, the kind this app checks products for. Blood (IgE) and skin prick tests look for immediate reactions, such as to food or pollen. Those results are never added to product checks for you.</p>
      <div className="form-actions">
        <button className="button primary" type="submit">Save details</button>
        <button className="button secondary" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
