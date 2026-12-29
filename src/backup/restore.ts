import { replaceList, updateList } from '../list/storage'
import { restoreProducts } from '../products/storage'
import { restoreReactions } from '../reactions/storage'
import { mergeLists, type Backup } from './backup'

type How = 'merge' | 'replace'

// A part could not be saved, and the ones before it could not all be put back.
export class HalfRestored extends Error {}

// The products, the reactions and the list are three databases, which no single transaction can
// cover. The list goes last. When a part fails, the ones before it are put back. Resolves to
// how many products and reactions were already here and kept.
export async function restore({ list, products, reactions }: Backup, how: { list: How, records: How }) {
  const replace = how.records === 'replace'
  const kept = { products: 0, reactions: 0 }
  const undo: (() => Promise<void>)[] = []
  try {
    if (products) {
      const done = await restoreProducts(products, replace)
      undo.push(done.undo)
      kept.products = done.kept
    }
    if (reactions) {
      const done = await restoreReactions(reactions, replace)
      undo.push(done.undo)
      kept.reactions = done.kept
    }
    if (list && how.list === 'merge') await updateList(here => mergeLists(here, list))
    else if (list) await replaceList(list)
  } catch (error) {
    // Each on its own, so that one that fails does not keep the other from being put back.
    const undone = await Promise.allSettled(undo.map(putBack => putBack()))
    if (undone.some(({ status }) => status === 'rejected')) throw new HalfRestored()
    throw error
  }
  return kept
}
