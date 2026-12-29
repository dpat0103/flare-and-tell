import { announce, isFull, Refused, restoreRecords, transact, type Store } from '../browserStorage'
import { validProduct, type Product } from './product'

const PRODUCTS: Store = { database: 'flare-and-tell-products', store: 'products', schema: 1, options: { keyPath: 'id' } }

export const PRODUCT_CHANGES = 'flare-and-tell-products'

export interface Products {
  products: Product[]
  // How many saved records could not be read. They stay in the browser untouched.
  damaged: number
}

export async function loadProducts(): Promise<Products> {
  const stored = await transact(PRODUCTS, 'readonly', store => {
    const request = store.getAll()
    return () => request.result as unknown[]
  })
  const products = stored.map(validProduct).filter(product => product !== undefined)
  return { products: products.sort((a, b) => a.name.localeCompare(b.name)), damaged: stored.length - products.length }
}

export async function saveProduct(product: Product) {
  // Never write what could not be read back.
  if (!validProduct(product)) throw new Error('The product is not complete')
  await transact(PRODUCTS, 'readwrite', store => {
    store.put(product)
    return () => undefined
  })
  announce(PRODUCT_CHANGES)
}

// Applies a change to the product as it is stored now, not as this page last read it, so that
// a tab left open does not write over a field changed in another. The ingredient list is one field.
// `change` can throw `Refused` to save nothing and say why.
export async function changeProduct(id: string, change: (current: Product) => Partial<Omit<Product, 'id'>>) {
  let refused: unknown
  await transact(PRODUCTS, 'readwrite', store => {
    const request = store.get(id)
    request.onsuccess = () => {
      const current = validProduct(request.result)
      let next: Product | undefined
      try {
        next = current && validProduct({ ...current, ...change(current) })
      } catch (error) {
        // The aborted transaction reports only that it was aborted.
        refused = error
      }
      if (!next) return store.transaction.abort()
      store.put(next)
    }
    return () => undefined
  }).catch((error: unknown) => { throw refused ?? error })
  announce(PRODUCT_CHANGES)
}

export const restoreProducts = (products: Product[], replace: boolean) => restoreRecords(PRODUCTS, PRODUCT_CHANGES, validProduct, products, replace)

export async function deleteProduct(id: string) {
  await transact(PRODUCTS, 'readwrite', store => {
    store.delete(id)
    return () => undefined
  })
  announce(PRODUCT_CHANGES)
}

export const saveProblem = (error: unknown) => (error instanceof Refused ? error.message : isFull(error)
  ? 'This browser has no room left to save it. Free some space on the device, then try again.'
  : 'It could not be saved. Check that this browser allows site storage, then try again.')
