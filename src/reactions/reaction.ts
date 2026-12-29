import { Refused } from '../browserStorage'
import { checkDate, dateText, isRealDate } from '../dates'

// Dates only: no symptoms, severity, photos, notes or food (ADR 0008).
export interface Reaction {
  id: string
  began: string
  // Missing when it was not recorded, which does not mean that it is still going on.
  ended?: string
}

export type ReactionDates = Omit<Reaction, 'id'>

export function validReaction(value: unknown): Reaction | undefined {
  if (typeof value !== 'object' || value === null) return
  const { id, began, ended } = value as Record<string, unknown>
  if (typeof id !== 'string' || !id || !isRealDate(began)) return
  if (ended !== undefined && (!isRealDate(ended) || ended < began)) return
  return { id, began, ...(ended !== undefined && { ended }) }
}

// What was typed, ready to save. Refuses dates that cannot be right.
export function reactionOf(id: string, { began, ended }: ReactionDates): Reaction {
  if (!began) throw new Refused('Enter the day it started. Nothing was saved.')
  checkDate(began)
  if (ended) checkDate(ended)
  if (ended && ended < began) throw new Refused(`It cannot have ended on ${dateText(ended)}, before it started on ${dateText(began)}. Nothing was saved.`)
  return { id, began, ...(ended && { ended }) }
}

export const reactionText = ({ began, ended }: Reaction) => (ended === began ? dateText(began) : ended ? `${dateText(began)} to ${dateText(ended)}` : `Started ${dateText(began)}, end not recorded`)
