import { replaceList, updateList } from '../list/storage'
import { restoreProducts } from '../products/storage'
import { mergeLists, type Backup } from './backup'

export type How = 'merge' | 'replace'

// The products were restored but the list was not, and the products could not be put back.
export class HalfRestored extends Error {}

// The list and the products are two databases, which no single transaction can cover. The
// products go first and are put back if the list then fails.
export async function restore({ list, products }: Backup, how: How) {
  const done = products && await restoreProducts(products, how === 'replace')
  try {
    if (how === 'merge') await updateList(here => mergeLists(here, list))
    else await replaceList(list)
  } catch (error) {
    await done?.undo().catch(() => { throw new HalfRestored() })
    throw error
  }
  return done?.kept ?? 0
}
