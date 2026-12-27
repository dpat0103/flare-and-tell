import { announce, isFull, transact, type Store } from '../browserStorage'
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

export const saveProblem = (error: unknown) => (isFull(error)
  ? 'This browser has no room left to save it. Free some space on the device, then try again.'
  : 'It could not be saved. Check that this browser allows site storage, then try again.')
