import { isSavedLabel, type SavedLabel } from '../scanner/label'

export const statusNames = { using: 'Using', testing: 'Testing', 'on-hand': 'On hand', stopped: 'Stopped' } as const
export type Status = keyof typeof statusNames

export const typeNames = {
  skincare: 'Skincare', soap: 'Soap', 'body-wash': 'Body wash', hair: 'Hair care',
  toothpaste: 'Toothpaste', mouthwash: 'Mouthwash', other: 'Other personal care',
} as const
export type ProductType = keyof typeof typeNames

// The app never tells anyone to stop one of these (ADR 0007).
export const MEDICATED_ADVICE = 'This is a prescription or medicated product. Check with a doctor or pharmacist before you stop using it.'

export const MAX_FIELD = 200

// What the person says about a product.
export interface ProductDetails {
  name: string
  brand: string
  type: ProductType
  size: string
  // What the brand says, such as "fragrance free". Never treated as a fact.
  claims: string
  status: Status
  // Prescription or medicated: the app then points to a doctor or pharmacist.
  medicated: boolean
}

export interface Product extends ProductDetails {
  id: string
  // Dates without a time, as YYYY-MM-DD.
  added: string
  checked: string
  label: SavedLabel
}

// A medicated product is fully checked only with its active ingredients in the list (ADR 0007).
export const askForActives = (label: SavedLabel): SavedLabel => (label.unread || label.items.some(item => item.active) ? label
  : { ...label, unread: 'active', confirmed: false })

export function today() {
  const now = new Date()
  // The date where the person is, not in UTC.
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-')
}

// As the person's device writes dates, such as "Dec 27, 2026".
export function dateText(date: string) {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(undefined, { dateStyle: 'medium' })
}

const isDate = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))

// Checks a stored product in full, and leaves out anything this build does not know. Check
// results are not part of it: they are worked out from the current list and catalog (ADR 0007).
export function validProduct(value: unknown): Product | undefined {
  if (typeof value !== 'object' || value === null) return
  const { id, name, brand, type, size, claims, status, medicated, added, checked, label } = value as Record<string, unknown>
  if (typeof id !== 'string' || !id || typeof name !== 'string' || !name.trim()) return
  if (typeof brand !== 'string' || typeof size !== 'string' || typeof claims !== 'string' || typeof medicated !== 'boolean') return
  if (typeof type !== 'string' || !Object.hasOwn(typeNames, type) || typeof status !== 'string' || !Object.hasOwn(statusNames, status)) return
  if (!isDate(added) || !isDate(checked) || !isSavedLabel(label)) return
  return { id, name, brand, type: type as ProductType, size, claims, status: status as Status, medicated, added: added as string, checked: checked as string, label }
}
