import type { Journal, Product, ProductEvent, ProductEventInput, Question } from './records'

const databaseName = 'flare-and-tell'
const schemaVersion = 1
const questionId = 'visit-question'
const stores = { products: 'products', events: 'events', questions: 'questions' } as const

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, schemaVersion)
    request.onupgradeneeded = () => {
      for (const store of Object.values(stores)) request.result.createObjectStore(store, { keyPath: 'id' })
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close()
      resolve(request.result)
    }
  })
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('Storage transaction aborted'))
  })
}

export async function loadJournal(): Promise<Journal> {
  const database = await openDatabase()
  try {
    const transaction = database.transaction(Object.values(stores), 'readonly')
    const [products, events, question] = await Promise.all([
      requestResult<Product[]>(transaction.objectStore(stores.products).getAll()),
      requestResult<ProductEvent[]>(transaction.objectStore(stores.events).getAll()),
      requestResult<Question | undefined>(transaction.objectStore(stores.questions).get(questionId)),
      transactionDone(transaction),
    ])
    return { products, events, question }
  } finally {
    database.close()
  }
}

export async function saveQuestion(text: string): Promise<Question> {
  const question = { id: questionId, text, editedAt: new Date().toISOString() }
  const database = await openDatabase()
  try {
    const transaction = database.transaction(stores.questions, 'readwrite')
    transaction.objectStore(stores.questions).put(question)
    await transactionDone(transaction)
    return question
  } finally {
    database.close()
  }
}

export async function saveProductEvent({ product: selection, action, observedDate, whereUsed }: ProductEventInput) {
  const database = await openDatabase()
  try {
    const transaction = database.transaction([stores.products, stores.events], 'readwrite')
    const products = transaction.objectStore(stores.products)
    const product = selection.kind === 'new'
      ? { id: crypto.randomUUID(), name: selection.name }
      : await requestResult<Product | undefined>(products.get(selection.id))
    if (!product) throw new Error('Saved product unavailable')

    const event: ProductEvent = {
      id: crypto.randomUUID(),
      productId: product.id,
      category: 'product',
      action,
      observedDate,
      savedAt: new Date().toISOString(),
      ...(whereUsed ? { whereUsed } : {}),
    }
    try {
      if (selection.kind === 'new') products.add(product)
      transaction.objectStore(stores.events).add(event)
    } catch (error) {
      transaction.abort()
      throw error
    }
    await transactionDone(transaction)
    return { product, event }
  } finally {
    database.close()
  }
}
