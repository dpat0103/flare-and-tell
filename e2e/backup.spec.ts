import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { localOnly } from './localOnly'

async function saveProduct(page: Page, name: string, text: string) {
  await page.goto('/#check')
  await page.getByLabel('Or type the ingredient list').fill(text)
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await page.getByRole('button', { name: 'Yes, the list is complete' }).click()
  await page.getByRole('button', { name: 'Save to My products' }).click()
  await page.getByLabel('Product name').fill(name)
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(page.getByText(`Saved ${name}.`)).toBeVisible()
}

async function addTerm(page: Page, term: string) {
  await page.getByRole('navigation').getByRole('link', { name: 'My list' }).click()
  await page.getByLabel('Your own term').fill(term)
  await page.getByRole('button', { name: 'Add term' }).click()
  await expect(page.getByText(`Added ${term}.`)).toBeVisible()
}

async function backUp(page: Page, file: string) {
  await page.goto('/#backup')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download backup' }).click()
  await (await download).saveAs(file)
}

test('moves a list and products to another browser', async ({ page, browser }, info) => {
  const noOtherRequests = await localOnly(page)
  await saveProduct(page, 'Calmleaf Daily Cream', 'Water, Shea Butter')
  await addTerm(page, 'Shea Butter')
  const file = info.outputPath('fictional-backup.json')
  await backUp(page, file)
  await expect(page.getByText('with your list and 1 product.')).toBeVisible()
  expect(readFileSync(file, 'utf8')).toContain('Calmleaf Daily Cream')
  noOtherRequests()

  const phone = await browser.newContext()
  const fresh = await phone.newPage()
  await fresh.goto('/#backup')
  await fresh.getByLabel('Restore from a file').setInputFiles(file)
  await expect(fresh.getByText('This file has 1 item on the list, 1 product.')).toBeFocused()
  await fresh.getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(fresh.getByText('Backup restored.')).toBeFocused()
  await fresh.reload()
  await fresh.getByRole('link', { name: 'My products' }).click()
  await expect(fresh.getByText('1 match with your list: Shea Butter')).toBeVisible()
  await phone.close()
})

test('adds a backup to what is here, or replaces it', async ({ page }, info) => {
  await saveProduct(page, 'Calmleaf Daily Cream', 'Water, Glycerin')
  await addTerm(page, 'Shea Butter')
  const file = info.outputPath('fictional-backup.json')
  await backUp(page, file)
  await saveProduct(page, 'Brightfield Gel', 'Water, Squalane')
  await addTerm(page, 'Squalane')

  await page.goto('/#backup')
  await page.getByLabel('Restore from a file').setInputFiles(file)
  await page.getByRole('button', { name: 'Add to what is here' }).click()
  await expect(page.getByText('Backup restored. 1 product was already here and kept as it is.')).toBeVisible()
  await page.getByRole('link', { name: 'My products' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(2)

  await page.goto('/#backup')
  await page.getByLabel('Restore from a file').setInputFiles(file)
  await page.getByRole('button', { name: 'Replace what is here' }).click()
  await expect(page.getByText('Backup restored.')).toBeVisible()
  await page.reload()
  await page.getByRole('link', { name: 'My products' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Calmleaf Daily Cream'])
  await page.getByRole('navigation').getByRole('link', { name: 'My list' }).click()
  await expect(page.getByRole('button', { name: 'Remove Shea Butter' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Squalane' })).toHaveCount(0)
})

test('changes nothing when the file or the browser fails', async ({ page }, info) => {
  await saveProduct(page, 'Calmleaf Daily Cream', 'Water, Glycerin')
  const file = info.outputPath('fictional-backup.json')
  await backUp(page, file)
  await saveProduct(page, 'Brightfield Gel', 'Water, Squalane')
  await page.goto('/#backup')
  const damaged = readFileSync(file, 'utf8').replace('"using"', '"gone"')
  await page.getByLabel('Restore from a file').setInputFiles({ name: 'damaged.json', mimeType: 'application/json', buffer: Buffer.from(damaged) })
  await expect(page.getByRole('alert')).toContainText('Nothing was changed.')

  // The products are written first. When the list then fails, they are put back.
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === 'list') throw new DOMException('Broken', 'UnknownError')
      return key === undefined ? put.call(this, value) : put.call(this, value, key)
    }
  })
  await page.getByLabel('Restore from a file').setInputFiles(file)
  // Tapped twice, which must not start a second restore on top of the first.
  await page.getByRole('button', { name: 'Replace what is here' }).dblclick()
  await expect(page.getByRole('alert')).toContainText('what was saved before is unchanged.')
  await page.reload()
  await page.getByRole('link', { name: 'My products' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Brightfield Gel', 'Calmleaf Daily Cream'])
})

test('restores a list backup from before products, and keeps the products', async ({ page }) => {
  await saveProduct(page, 'Calmleaf Daily Cream', 'Water, Lanolin')
  await page.goto('/#backup')
  await page.getByLabel('Restore from a file').setInputFiles({
    name: 'flare-and-tell-list.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'flare-and-tell-list', version: 1, added: ['lanolin'], terms: [], muted: [] })),
  })
  await expect(page.getByText('your products stay as they are')).toBeVisible()
  await page.getByRole('button', { name: 'Replace what is here' }).click()
  await page.getByRole('link', { name: 'My products' }).click()
  await expect(page.getByText('1 match with your list: Lanolin')).toBeVisible()
})

test('keeps a product saved in another tab while a restore is undone', async ({ page }, info) => {
  await saveProduct(page, 'Calmleaf Daily Cream', 'Water, Glycerin')
  const file = info.outputPath('fictional-backup.json')
  await backUp(page, file)
  await saveProduct(page, 'Brightfield Gel', 'Water, Squalane')
  await page.goto('/#backup')
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    // The other tab saves after the products are restored and before the list fails.
    const open = indexedDB.open.bind(indexedDB)
    let raced = false
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === 'list') throw new DOMException('Broken', 'UnknownError')
      return key === undefined ? put.call(this, value) : put.call(this, value, key)
    }
    const announce = BroadcastChannel.prototype.postMessage
    BroadcastChannel.prototype.postMessage = function (message) {
      announce.call(this, message)
      if (raced || this.name !== 'flare-and-tell-products') return
      raced = true
      const request = open('flare-and-tell-products')
      request.onsuccess = () => {
        const store = request.result.transaction('products', 'readwrite').objectStore('products')
        const all = store.getAll()
        all.onsuccess = () => { store.put({ ...all.result[0], id: 'from-another-tab', name: 'Calmleaf Soap' }) }
        store.transaction.oncomplete = () => { request.result.close() }
      }
    }
  })
  await page.getByLabel('Restore from a file').setInputFiles(file)
  await page.getByRole('button', { name: 'Replace what is here' }).click()
  await expect(page.getByRole('alert')).toContainText('what was saved before is unchanged.')
  await page.reload()
  await page.getByRole('link', { name: 'My products' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Brightfield Gel', 'Calmleaf Daily Cream', 'Calmleaf Soap'])
})

test('keeps the products when the list cannot be read', async ({ page }, info) => {
  await page.goto('/')
  await addTerm(page, 'Shea Butter')
  await saveProduct(page, 'Calmleaf Daily Cream', 'Water, Shea Butter')
  const file = info.outputPath('fictional-backup.json')
  await backUp(page, file)
  await saveProduct(page, 'Brightfield Gel', 'Water, Squalane')
  await page.evaluate(() => new Promise<void>(resolve => {
    const request = indexedDB.open('flare-and-tell-list')
    request.onsuccess = () => {
      const transaction = request.result.transaction('list', 'readwrite')
      transaction.objectStore('list').put({ added: ['an-entry-that-is-gone'], terms: [], muted: [] }, 'mine')
      transaction.oncomplete = () => { request.result.close(); resolve() }
    }
  }))
  await page.goto('/#backup')
  await page.reload()
  const products = info.outputPath('fictional-products.json')
  await backUp(page, products)
  await expect(page.getByText('with 2 products.')).toBeVisible()
  expect(JSON.parse(readFileSync(products, 'utf8'))).not.toHaveProperty('list')

  await page.getByLabel('Restore from a file').setInputFiles(file)
  await page.getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(page.getByText('Backup restored.')).toBeVisible()
  await page.getByRole('link', { name: 'My products' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Brightfield Gel', 'Calmleaf Daily Cream'])
  await expect(page.getByText('1 match with your list: Shea Butter')).toBeVisible()
})

test('restores the list when the products cannot be opened', async ({ page }, info) => {
  await saveProduct(page, 'Calmleaf Daily Cream', 'Water, Glycerin')
  await addTerm(page, 'Shea Butter')
  const file = info.outputPath('fictional-backup.json')
  await backUp(page, file)
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (name, version) {
      if (name === 'flare-and-tell-products') throw new DOMException('Broken', 'UnknownError')
      return open.call(this, name, version)
    }
  })
  await page.reload()
  await expect(page.getByText('so the file will have only your list')).toBeVisible()
  await page.getByLabel('Restore from a file').setInputFiles(file)
  await expect(page.getByText('only the list can be restored now')).toBeVisible()
  await page.getByRole('button', { name: 'Add to what is here' }).click()
  await expect(page.getByText('Backup restored.')).toBeVisible()
})
