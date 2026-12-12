import { limits, observedDate, productActions } from './records'
import type { Journal, JournalEvent, ObservedDate, Product, ProductAction, Question } from './records'

const format = 'flare-and-tell'
const version = 1

function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid ' + label + ' in the backup.')
  return value as Record<string, unknown>
}

function text(value: unknown, max: number, label: string): string {
  if (typeof value !== 'string' || value.length > max || !value.trim()) throw new Error('Invalid ' + label + ' in the backup.')
  return value
}

function optional(value: unknown, max: number, label: string): string | undefined {
  return value === undefined ? undefined : text(value, max, label)
}

function id(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(value)) throw new Error('Invalid record ID in the backup.')
  return value
}

function timestamp(value: unknown): string {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value)) || new Date(value).toISOString() !== value) {
    throw new Error('Invalid saved or edited time in the backup.')
  }
  return value
}

function date(value: unknown): ObservedDate {
  const raw = object(value, 'observed date')
  if (raw.precision === 'unknown' && raw.value === undefined) return { precision: 'unknown' }
  if ((raw.precision === 'day' || raw.precision === 'month') && typeof raw.value === 'string') {
    const parsed = observedDate(raw.precision, raw.value)
    if (parsed) return parsed
  }
  throw new Error('Invalid observed date in the backup.')
}

function records<T extends { id: string }>(source: unknown, label: string, parse: (record: Record<string, unknown>) => T): T[] {
  if (!Array.isArray(source)) throw new Error('Missing ' + label + ' in the backup.')
  const items = source.map((item) => parse(object(item, label)))
  if (new Set(items.map((item) => item.id)).size !== items.length) throw new Error('The backup contains duplicate record IDs.')
  return items
}

function parseEvent(raw: Record<string, unknown>, products: Set<string>): JournalEvent {
  const base = {
    id: id(raw.id),
    observedDate: date(raw.observedDate),
    savedAt: timestamp(raw.savedAt),
    editedAt: raw.editedAt === undefined ? undefined : timestamp(raw.editedAt),
    notes: optional(raw.notes, limits.notes, 'notes'),
  }
  if (raw.category === 'product') {
    const productId = id(raw.productId)
    if (!products.has(productId)) throw new Error('A product entry refers to a missing product.')
    if (typeof raw.action !== 'string' || !Object.hasOwn(productActions, raw.action)) throw new Error('Invalid product action in the backup.')
    return { ...base, category: 'product', productId, action: raw.action as ProductAction, whereUsed: optional(raw.whereUsed, limits.whereUsed, 'use area') }
  }
  if (raw.category === 'environment') {
    if (raw.recurrence !== 'one-time' && raw.recurrence !== 'recurring') throw new Error('Invalid environment frequency in the backup.')
    return { ...base, category: 'environment', title: text(raw.title, limits.title, 'entry title'), recurrence: raw.recurrence }
  }
  if (raw.category === 'skin') {
    return {
      ...base, category: 'skin', title: text(raw.title, limits.title, 'entry title'),
      bodyArea: optional(raw.bodyArea, limits.whereUsed, 'body area'),
      sleepImpact: optional(raw.sleepImpact, limits.impact, 'sleep impact'),
      activityImpact: optional(raw.activityImpact, limits.impact, 'activity impact'),
    }
  }
  throw new Error('Unrecognized entry type in the backup.')
}

export function makeBackup(journal: Journal): string {
  return JSON.stringify({ format, version, journal }, null, 2)
}

export function parseBackup(contents: string): Journal {
  let value: unknown
  try { value = JSON.parse(contents) } catch { throw new Error('This file does not contain valid JSON.') }
  const envelope = object(value, 'file')
  if (envelope.format !== format) throw new Error('This file is not a Flare & Tell backup.')
  if (envelope.version !== version) throw new Error('This backup version is not supported.')
  const data = object(envelope.journal, 'journal')
  const products = records<Product>(data.products, 'products', (product) => ({
    id: id(product.id), name: text(product.name, limits.productName, 'product name'),
  }))
  const productIds = new Set(products.map((product) => product.id))
  const events = records(data.events, 'entries', (event) => parseEvent(event, productIds))
  const questions = records<Question>(data.questions, 'questions', (question) => ({
    id: id(question.id), text: text(question.text, limits.question, 'question'), editedAt: timestamp(question.editedAt),
  }))
  return { products, events, questions }
}
