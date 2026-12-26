import type { RefObject } from 'react'
import { catalog } from './catalog'
import type { Match, Matches } from './match'

const familyName = (id: string) => catalog.families.find(family => family.id === id)?.name
const plural = (count: number, one: string, many = one + 's') => `${count} ${count === 1 ? one : many}`

interface Props extends Matches {
  ingredients: number
  // Why the list may not be the whole label, or may be misread. Empty when nothing is in doubt.
  doubts: string[]
  heading: RefObject<HTMLHeadingElement | null>
  onRename: (index: number, name: string) => void
  onKeep: (index: number) => void
}

export function Findings({ matches, possible, skipped, ingredients, doubts, heading, onRename, onKeep }: Props) {
  const count = new Set(matches.map(match => match.index)).size
  // A doubtful read must never look like a clean result.
  const unsure = doubts.length > 0 || possible.length > 0 || ingredients === 0
  const title = count ? `${plural(count, 'match', 'matches')} in ${plural(ingredients, 'ingredient')}`
    : unsure ? 'Check the list before relying on it'
      : `No matches in ${plural(ingredients, 'ingredient')}`

  return (
    <div className="findings">
      {/* Focus lands here after a scan, and the doubts are read out with it. */}
      <h2 ref={heading} tabIndex={-1} aria-describedby={doubts.length ? 'findings-doubts' : undefined}>{title}</h2>
      {doubts.length > 0 && (
        <ul className="scan-unread" id="findings-doubts">
          {doubts.map(doubt => <li key={doubt}>{doubt}</li>)}
        </ul>
      )}
      {!count && !unsure && <p>None of these names is one you are checking for. That does not mean the product is safe for you.</p>}

      {skipped.length > 0 && <p className="findings-skipped">On the label but not checked for, as irritants or ones you tolerate: {skipped.join(', ')}.</p>}

      {matches.length > 0 && (
        <ul className="match-list" aria-label="Matches">
          {matches.map(match => <Found key={`${match.index} ${match.name}`} match={match} />)}
        </ul>
      )}

      {possible.length > 0 && (
        <>
          <h3>Possible matches</h3>
          <p>These may have been misread or run together. Compare each with the package.</p>
          <ul className="match-list">
            {possible.map(match => (
              <li key={`${match.index} ${match.name}`} className="possible">
                <p><strong>{match.found}</strong> {match.inside ? 'includes' : 'looks like'} <strong>{match.name}</strong></p>
                {match.inside && <p>If these are two ingredients, edit the list below to separate them.</p>}
                <div className="entry-actions">
                  {!match.inside && <button className="button secondary" onClick={() => onRename(match.index, match.name)}>It says {match.name}</button>}
                  <button className="button secondary" onClick={() => onKeep(match.index)} aria-label={`${match.found} is right as read`}>It is right as read</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="findings-limits">The catalog is a starting set that no clinician has reviewed. Irritants are checked only if you add them to your list.</p>
    </div>
  )
}

function Found({ match }: { match: Match }) {
  return (
    <li>
      <p className="match-name">
        <strong>{match.found}</strong>
        {match.onYourList && <span className="ingredient-tag strong">{match.kind === 'term' ? 'Your term' : 'Your list'}</span>}
        {match.mayContain && <span className="ingredient-tag">May contain</span>}
      </p>
      <p className="match-kind">
        {match.name}{match.family && <>{familyName(match.family) !== match.name && <> · {familyName(match.family)}</>} · {match.kind === 'irritant' ? 'Irritant' : 'Allergen'}</>}
      </p>
      <p>{match.reason}</p>
      {match.source && (
        <p className="match-source">
          <a href={match.source.url} target="_blank" rel="noreferrer">{match.source.title}<span aria-hidden="true"> ↗</span><span className="visually-hidden"> (opens in a new tab)</span></a>
        </p>
      )}
    </li>
  )
}
