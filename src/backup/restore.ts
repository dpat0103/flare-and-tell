import { replaceList, updateList } from '../list/storage'
import { restoreProducts } from '../products/storage'
import { mergeLists, type Backup } from './backup'

type How = 'merge' | 'replace'

// The products were restored but the list was not, and the products could not be put back.
export class HalfRestored extends Error {}

// The list and the products are two databases, which no single transaction can cover. The
// products go first and are put back if the list then fails. Resolves to how many products
// were already here and kept.
export async function restore({ list, products }: Backup, how: { list: How, products: How }) {
  const done = products && await restoreProducts(products, how.products === 'replace')
  try {
    if (list && how.list === 'merge') await updateList(here => mergeLists(here, list))
    else if (list) await replaceList(list)
  } catch (error) {
    await done?.undo().catch(() => { throw new HalfRestored() })
    throw error
  }
  return done?.kept ?? 0
}
