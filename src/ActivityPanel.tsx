import { useState } from 'react'
import { monthLabel, monthlyActivity } from './activity'
import type { ActivityFilter } from './activity'
import { categories } from './records'
import type { JournalEvent } from './records'
import './activity.css'

export function ActivityPanel({ events, onInspect }: {
  events: JournalEvent[]
  onInspect: (filter: ActivityFilter) => void
}) {
  const [selected, setSelected] = useState('')
  const { counts, keys, undated, maximum } = monthlyActivity(events)
  const month = counts.has(selected) ? selected : keys[0] ?? ''
  const row = counts.get(month)

  return (
    <details className="activity panel">
      <summary>Monthly activity</summary>
      <p>Your journal · Counts reflect recordings across your full journal. They don’t measure how often you had flares.</p>
      {row ? (
        <>
          <label htmlFor="activity-month">Observation month</label>
          <select id="activity-month" value={month} onChange={event => setSelected(event.target.value)}>
            {keys.map(key => <option key={key} value={key}>{monthLabel(key)}</option>)}
          </select>
          <p>Months with no entries are omitted. Approximate dates count in the month you chose.</p>
          <table>
            <caption>Entries recorded · {monthLabel(month)}</caption>
            <thead><tr><th scope="col">Entry type</th><th scope="col">Count</th></tr></thead>
            <tbody>
              {(['skin', 'product', 'environment'] as const).map(category => (
                <tr key={category}>
                  <th scope="row">{categories[category]}
                    <div className="count-track" aria-hidden="true"><div style={{ width: row[category] / maximum * 100 + '%' }} /></div>
                  </th>
                  <td>{row[category] ? (
                    <button className="button secondary" aria-label={'View ' + categories[category] + ' entries, ' + row[category]}
                      onClick={() => onInspect({ month, category })}>{row[category]} →</button>
                  ) : '0'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>Bars run from 0 to {maximum}, the largest count for one type in any month. Select a count to see its entries.</p>
        </>
      ) : <p>{undated ? 'No entries have a known month yet.' : 'Your first dated entry will start the chart.'}</p>}
      <div className="activity-undated">
        <strong>Undated entries · {undated}</strong>
        {undated > 0 && <button className="button secondary" onClick={() => onInspect({ month: '' })}>View undated entries</button>}
      </div>
    </details>
  )
}
