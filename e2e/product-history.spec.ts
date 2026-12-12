import { expect, test } from '@playwright/test'

test('reuses a product saved by the foundation build and previews its continued history', async ({ page }) => {
  await page.route('**/legacy-fixture', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Fictional fixture</title>' }))
  await page.goto('/legacy-fixture')
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('flare-and-tell', 1)
    request.onupgradeneeded = () => {
      const database = request.result
      database.createObjectStore('products', { keyPath: 'id' }).add({ id: 'product-1', name: 'Fictional hand cream' })
      database.createObjectStore('events', { keyPath: 'id' }).add({
        id: 'start-1',
        productId: 'product-1',
        category: 'product',
        action: 'started',
        observedDate: { precision: 'day', value: '2026-01-03' },
        savedAt: '2026-01-03T12:00:00.000Z',
      })
      database.createObjectStore('questions', { keyPath: 'id' }).add({
        id: 'visit-question',
        text: 'What details are useful to share?',
        editedAt: '2026-01-03T12:00:00.000Z',
      })
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      request.result.close()
      resolve()
    }
  }))

  await page.goto('/#my-timeline')
  await expect(page.getByText('Started Fictional hand cream')).toBeVisible()
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))

  const product = page.getByLabel('Product', { exact: true })
  const action = page.getByLabel('Product action')
  const save = page.getByRole('button', { name: 'Save product update' })
  await product.selectOption({ label: 'Fictional hand cream' })
  await action.selectOption({ label: 'Stopped' })
  await page.getByRole('radio', { name: 'Approximate month' }).check()
  await page.getByLabel('Month', { exact: true }).selectOption('02')
  await page.getByLabel('Year').fill('2026')
  await save.click()
  await expect(page.getByText('Stopped Fictional hand cream')).toBeVisible()

  await action.selectOption({ label: 'Resumed' })
  await page.getByLabel('Date', { exact: true }).fill('2026-03-05')
  await page.getByLabel('Where used').fill('Hands')
  await save.click()
  await expect(page.getByText('Resumed Fictional hand cream')).toBeVisible()

  await product.selectOption({ label: 'Add a new product' })
  await page.getByLabel('Product name').fill('Fictional cleanser')
  await action.selectOption({ label: 'Already using' })
  await page.getByLabel('Date', { exact: true }).fill('2026-01-01')
  await save.click()
  await expect(page.getByText('Already using Fictional cleanser')).toBeVisible()
  expect(requests).toEqual([])

  await page.reload()
  const history = page.getByRole('region', { name: 'Timeline entries' })
  const filter = history.getByLabel('Filter by product')
  await expect(filter.locator('option')).toHaveText(['All products', 'Fictional cleanser', 'Fictional hand cream'])
  await filter.selectOption({ label: 'Fictional hand cream' })
  await expect(history.locator('.entry-name')).toHaveText([
    'Resumed Fictional hand cream',
    'Stopped Fictional hand cream',
    'Started Fictional hand cream',
  ])
  await expect(history.getByText('Hands', { exact: true })).toBeVisible()
  await expect(history.getByText('February 2026 (approximate)')).toBeVisible()
  await expect(history.getByText('Already using Fictional cleanser')).toHaveCount(0)

  requests.length = 0
  await page.getByRole('navigation').getByRole('link', { name: 'Visit Prep' }).click()
  const preview = page.getByRole('article', { name: 'Visit summary preview' })
  await expect(preview.locator('.entry-name')).toHaveText([
    'Resumed Fictional hand cream',
    'Stopped Fictional hand cream',
    'Started Fictional hand cream',
    'Already using Fictional cleanser',
  ])
  await expect(preview.getByText('Hands', { exact: true })).toBeVisible()
  await expect(preview.getByText('What details are useful to share?')).toBeVisible()
  expect(requests).toEqual([])
})
