import { expect, test, type Page } from '@playwright/test'
import { localOnly } from './localOnly'

async function save(page: Page, name: string, text: string, status: string, history?: object, medicated = false) {
  await page.goto('/#check')
  await page.getByLabel('Or type the ingredient list').fill(text)
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await page.getByRole('button', { name: 'Yes, the list is complete' }).click()
  await page.getByRole('button', { name: 'Save to My products' }).click()
  await page.getByLabel('Product name').fill(name)
  await page.getByLabel('Status').selectOption(status)
  if (medicated) await page.getByLabel('Prescription or medicated product').check()
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(page.getByText(`Saved ${name}.`)).toBeVisible()
  await page.evaluate(([name, history]) => new Promise<void>(resolve => {
    const request = indexedDB.open('flare-and-tell-products')
    request.onsuccess = () => {
      const store = request.result.transaction('products', 'readwrite').objectStore('products')
      const all = store.getAll()
      all.onsuccess = () => { store.put({ ...all.result.find(product => product.name === name), history }) }
      store.transaction.oncomplete = () => { request.result.close(); resolve() }
    }
  }), [name, history] as const)
}

async function addReaction(page: Page, began: string) {
  await page.goto('/#reactions')
  await page.getByRole('button', { name: 'Add a reaction or flare' }).click()
  await page.getByLabel('Started', { exact: true }).fill(began)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Reaction saved.')).toBeVisible()
}

const group = (page: Page, name: string) => page.getByRole('region', { name })

test('lists every product around a reaction, without naming a cause', async ({ page }) => {
  const noOtherRequests = await localOnly(page)
  await page.goto('/#my-list')
  await page.getByLabel('Your own term').fill('Squalane')
  await page.getByRole('button', { name: 'Add term' }).click()
  await expect(page.getByText('Added Squalane.')).toBeVisible()
  await save(page, 'Wellmoor Soap', 'Water, Glycerin', 'Using', { current: { id: 'a', from: '2026-02-20' }, past: [] })
  await save(page, 'Brightfield Gel', 'Water, Squalane', 'Stopped', { past: [{ id: 'a', from: '2025-01-01', to: '2026-03-01' }] }, true)
  await save(page, 'Calmleaf Daily Cream', 'Water, Glycerin', 'Using', { current: { id: 'a', from: '2020-01-01' }, past: [] })
  await save(page, 'Fernhill Shampoo', 'Water, Glycerin', 'Using')
  // In use again, with only the earlier dates recorded.
  await save(page, 'Harrow Balm', 'Water, Glycerin', 'Using', { past: [{ id: 'a', from: '2025-01-01', to: '2025-02-01' }] }, true)
  await save(page, 'Old Lotion', 'Water, Glycerin', 'Stopped', { past: [{ id: 'a', from: '2025-01-01', to: '2025-02-01' }] })
  await addReaction(page, '2026-03-04')
  await page.reload()
  await page.getByRole('link', { name: 'What was in use: Started Mar 4, 2026' }).press('Enter')

  await expect(page.getByRole('heading', { level: 1, name: 'What was in use' })).toBeFocused()
  await expect(page.getByRole('navigation').getByRole('link', { name: 'My products' })).toHaveAttribute('aria-current', 'true')
  await expect(page.getByText('It cannot tell what caused a reaction.')).toBeVisible()
  await expect(page.getByText('A product you have used for a long time can still be involved.')).toBeVisible()
  const changed = group(page, 'Started or stopped in the 14 days before')
  await expect(changed).toContainText('From Feb 18, 2026 to Mar 4, 2026')
  await expect(changed.getByRole('heading', { level: 3 })).toHaveText(['Brightfield Gel', 'Wellmoor Soap'])
  await expect(changed.getByRole('listitem').first()).toContainText('Could not fully check')
  await expect(changed.getByRole('listitem').first()).toContainText('1 match with your list: Squalane')
  await expect(changed.getByRole('listitem').first()).toContainText('Check with a doctor or pharmacist before you stop using it.')
  await expect(group(page, 'Already in use').getByRole('heading', { level: 3 })).toHaveText(['Calmleaf Daily Cream'])
  await expect(group(page, 'Dates not recorded').getByRole('heading', { level: 3 })).toHaveText(['Fernhill Shampoo', 'Harrow Balm'])
  const again = group(page, 'Dates not recorded').getByRole('listitem').last()
  await expect(again).toContainText('Skincare · Using')
  await expect(again).toContainText('Start date not recorded')
  await expect(again).toContainText('Jan 1, 2025 to Feb 1, 2025')
  // Without a match too, and once only where there is one.
  await expect(again).toContainText('Check with a doctor or pharmacist before you stop using it.')
  await expect(page.getByText('Check with a doctor or pharmacist before you stop using it.')).toHaveCount(2)
  await expect(page.getByRole('link', { name: 'Old Lotion' })).toBeHidden()
  await page.getByText('1 product with recorded dates outside that time').click()
  await expect(page.getByRole('link', { name: 'Old Lotion' })).toBeVisible()

  await page.setViewportSize({ width: 320, height: 700 })
  await page.addStyleTag({ content: ':root { font-size: 200% !important; }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  noOtherRequests()
})

test('says what is missing instead of looking complete', async ({ page }) => {
  await addReaction(page, '2026-03-04')
  await page.getByRole('link', { name: 'What was in use: Started Mar 4, 2026' }).click()
  await expect(page.getByText('You have no saved products.')).toBeVisible()
  const address = page.url()
  await save(page, 'Calmleaf Daily Cream', 'Water, Glycerin', 'Using', { past: 'broken' })
  await page.evaluate(() => new Promise<void>(resolve => {
    const request = indexedDB.open('flare-and-tell-products')
    request.onsuccess = () => {
      const transaction = request.result.transaction('products', 'readwrite')
      transaction.objectStore('products').put({ id: 'broken', name: 'Fictional' })
      transaction.oncomplete = () => { request.result.close(); resolve() }
    }
  }))
  await page.goto(address)
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('1 saved product could not be read, so it is not in any group here.')
  await expect(group(page, 'Dates not recorded')).toContainText('The dates you used it could not be read.')
  // Without a list, a product with nothing found would look checked and clean.
  await expect(page.getByText('Your list is empty, so there is nothing of your own to compare these with.')).toBeVisible()

  await page.goto('/#reaction/gone')
  await expect(page.getByText('This reaction is not saved in this browser.')).toBeVisible()
  await page.goto('/#reaction')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Reactions and flares')
})

test('says when the products cannot be opened', async ({ page }) => {
  await addReaction(page, '2026-03-04')
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (name, version) {
      if (name === 'flare-and-tell-products') throw new DOMException('Broken', 'UnknownError')
      return open.call(this, name, version)
    }
  })
  await page.reload()
  await page.getByRole('link', { name: 'What was in use: Started Mar 4, 2026' }).click()
  await expect(page.getByRole('alert')).toContainText('Your products could not be opened, so none are listed here.')
})
