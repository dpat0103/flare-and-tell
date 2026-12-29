<<<<<<< HEAD
import { announce, Refused, restoreRecords, transact, type Store } from '../browserStorage'
=======
import { announce, Refused, transact, type Store } from '../browserStorage'
>>>>>>> main
import { reactionOf, validReaction, type Reaction, type ReactionDates } from './reaction'

const REACTIONS: Store = { database: 'flare-and-tell-reactions', store: 'reactions', schema: 1, options: { keyPath: 'id' } }

export const REACTION_CHANGES = 'flare-and-tell-reactions'

export interface Reactions {
  // Newest first.
  reactions: Reaction[]
  // How many saved records could not be read. They stay in the browser untouched.
  damaged: number
}

export async function loadReactions(): Promise<Reactions> {
  const stored = await transact(REACTIONS, 'readonly', store => {
    const request = store.getAll()
    return () => request.result as unknown[]
  })
  const reactions = stored.map(validReaction).filter(reaction => reaction !== undefined)
  return { reactions: reactions.sort((a, b) => b.began.localeCompare(a.began)), damaged: stored.length - reactions.length }
}

export async function addReaction(dates: ReactionDates) {
  const reaction = reactionOf(crypto.randomUUID(), dates)
  await transact(REACTIONS, 'readwrite', store => {
    store.add(reaction)
    return () => undefined
  })
  announce(REACTION_CHANGES)
}

<<<<<<< HEAD
export const restoreReactions = (reactions: Reaction[], replace: boolean) => restoreRecords(REACTIONS, REACTION_CHANGES, validReaction, reactions, replace)

=======
>>>>>>> main
// Changes a reaction, or deletes it when `next` is missing. `opened` is the reaction as the
// form showed it: if another tab has changed it since, nothing is written over.
export async function changeReaction(opened: Reaction, next?: ReactionDates) {
  const changed = next && reactionOf(opened.id, next)
  let refused: unknown
  await transact(REACTIONS, 'readwrite', store => {
    const request = store.get(opened.id)
    request.onsuccess = () => {
      const stored = validReaction(request.result)
      if (stored?.began !== opened.began || stored.ended !== opened.ended) {
        refused = new Refused('This reaction was changed or deleted in another tab. Nothing was saved. Cancel, check it, then try again.')
        return store.transaction.abort()
      }
      if (changed) store.put(changed)
      else store.delete(opened.id)
    }
    return () => undefined
  }).catch((error: unknown) => { throw refused ?? error })
  announce(REACTION_CHANGES)
}
