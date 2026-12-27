import type { RefObject } from 'react'
import { catalog, type Source } from './catalog'
import type { Match, Matches, Related } from './match'

const familyName = (id: string) => catalog.families.find(family => family.id === id)?.name
const plural = (count: number, one: string, many = one + 's') => `${count} ${count === 1 ? one : many}`

interface Props extends Matches {
  // The person has entries of their own, so their matches lead and the rest are quieter.
  hasList: boolean
  // The list is confirmed and nothing in it is in doubt.
  fullyChecked: boolean
  // Why the list may not be the whole label, or may be misread.
  doubts: string[]
  heading: RefObject<HTMLHeadingElement | null>
  // Where an entry on the person's list came from, such as "Patch test".
  originOf: (id: string) => string | undefined
  onRename: (match: Match) => void
  onKeep: (match: Match) => void
}

const countNames = (matches: Match[]) => new Set(matches.map(match => match.index)).size

export function Findings({ matches, related, possible, skipped, hasList, fullyChecked, doubts, heading, originOf, onRename, onKeep }: Props) {
  const yours = matches.filter(match => match.onYourList)
  const common = matches.filter(match => !match.onYourList)
  const relatedToYours = related.filter(match => match.onYourList)
  const relatedToCommon = related.filter(match => !match.onYourList)
  // Which related ingredients the headline speaks about.
  const headlined = countNames(hasList ? relatedToYours : related)
  // A doubtful or unconfirmed list must never look like a clean result.
  const title = yours.length ? `${plural(countNames(yours), 'match', 'matches')} with your list`
    : common.length && !hasList ? `${plural(countNames(common), 'common allergen')} found`
      : !fullyChecked ? 'Not fully checked yet'
        : headlined ? `No exact match, but ${plural(headlined, 'related ingredient')}`
        : hasList ? 'No match found with your list' : 'No match found'

  return (
    <div className="findings">
      {/* Focus lands here after a scan, and what is in doubt is read out with it. It is a live
          region because editing the list further down can change it. */}
      <h2 ref={heading} tabIndex={-1} aria-live="polite" aria-describedby="findings-status">{title}</h2>
      <div id="findings-status">
        {!fullyChecked && <p>This label could not be fully checked{matches.length > 0 && ', so there may be more to find'}. Compare the list below with the package, then confirm it.</p>}
        {doubts.length > 0 && (
          <ul className="scan-unread">
            {doubts.map(doubt => <li key={doubt}>{doubt}</li>)}
          </ul>
        )}
        {fullyChecked && !yours.length && (hasList || !common.length) && (
          headlined ? <p>None of these names is {hasList ? 'on your list' : 'one you are checking for'}. What is related to {hasList ? 'your list' : 'common allergens'} is shown below and is not counted as a match.</p>
            : <p>None of these names is {common.length ? 'on your list' : 'one you are checking for'}. That does not mean the product is safe for you.</p>
        )}
      </div>

      {yours.length > 0 && (
        <>
          <h3>On your list</h3>
          <ul className="match-list" aria-label="Matches with your list">
            {yours.map(match => <Found key={`${match.index} ${match.id}`} match={match} origin={originOf(match.id)} />)}
          </ul>
        </>
      )}

      {relatedToYours.length > 0 && (
        <>
          <h3>Related to your list</h3>
          <p>The app did not find these on your list, but they are linked to something that is. It cannot tell whether you would react to them. Ask a dermatologist if you are unsure.</p>
          <ul className="match-list quiet" aria-label="Related to your list">
            {relatedToYours.map(match => <Linked key={`${match.index} ${match.id}`} match={match} />)}
          </ul>
        </>
      )}

      {possible.length > 0 && (
        <>
          <h3>Possible matches</h3>
          <p>These may have been misread or run together. Compare each with the package.</p>
          <ul className="match-list">
            {possible.map(match => (
              <li key={`${match.index} ${match.id}`} className="possible">
                <p><strong>{match.part ?? match.found}</strong>{match.part && match.part !== match.found && <> in {match.found}</>} {match.inside ? 'includes' : 'looks like'} <strong>{match.name}</strong>{match.onYourList && <> <span className="ingredient-tag strong">Your list</span></>}</p>
                {match.inside && <p>If these are two ingredients, edit the list below to separate them.</p>}
                <div className="entry-actions">
                  {!match.inside && <button className="button secondary" onClick={() => onRename(match)}>It says {match.name}</button>}
                  <button className="button secondary" onClick={() => onKeep(match)} aria-label={`Right as read: ${match.found}, not ${match.name}`}>Right as read</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {common.length > 0 && (
        <>
          <h3>{hasList ? 'Common allergens not on your list' : 'Common contact allergens'}</h3>
          {hasList && <p>These cause reactions in some people. Your list does not say that you are one of them.</p>}
          <ul className={hasList ? 'match-list quiet' : 'match-list'} aria-label="Common allergens">
            {common.map(match => <Found key={`${match.index} ${match.id}`} match={match} />)}
          </ul>
        </>
      )}

      {relatedToCommon.length > 0 && (
        <>
          <h3>Related to common allergens</h3>
          <ul className="match-list quiet" aria-label="Related to common allergens">
            {relatedToCommon.map(match => <Linked key={`${match.index} ${match.id}`} match={match} />)}
          </ul>
        </>
      )}

      {skipped.length > 0 && <p className="findings-skipped">On the label but not checked for, as irritants or ones you tolerate: {skipped.join(', ')}.</p>}

      <p className="findings-limits">The catalog is a starting set that no clinician has reviewed. Irritants are checked only if you add them to your list.</p>
    </div>
  )
}

function Found({ match, origin }: { match: Match, origin?: string }) {
  return (
    <li>
      <p className="match-name">
        <strong>{match.found}</strong>
        {match.onYourList && <span className="ingredient-tag strong">{match.kind === 'term' ? 'Your term' : 'Your list'}</span>}
        {match.mayContain && <span className="ingredient-tag">May contain</span>}
      </p>
      <p className="match-kind">
        {match.name}{match.family && <>{familyName(match.family) !== match.name && <> · {familyName(match.family)}</>} · {match.kind === 'irritant' ? 'Irritant' : 'Allergen'}</>}{origin && <> · {origin}</>}
      </p>
      <p>{match.reason}</p>
      <SourceLink source={match.source} />
    </li>
  )
}

function Linked({ match }: { match: Related }) {
  return (
    <li>
      <p className="match-name">
        <strong>{match.found}</strong>
        <span className="ingredient-tag">Related</span>
        {match.mayContain && <span className="ingredient-tag">May contain</span>}
      </p>
      <p className="match-kind">{match.to.length ? <>Related to {match.to.join(', ')} on your list</> : familyName(match.family)}</p>
      <p>{match.reason}</p>
      <SourceLink source={match.source} />
    </li>
  )
}

function SourceLink({ source }: { source?: Source }) {
  if (!source) return null
  return (
    <p className="match-source">
      <a href={source.url} target="_blank" rel="noreferrer">{source.title}<span aria-hidden="true"> ↗</span><span className="visually-hidden"> (opens in a new tab)</span></a>
    </p>
  )
}
