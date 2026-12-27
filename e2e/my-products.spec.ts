import { expect, test, type Page } from '@playwright/test'
import { localOnly } from './localOnly'

async function check(page: Page, text: string) {
  await page.goto('/#check')
  await page.getByLabel('Or type the ingredient list').fill(text)
  await page.getByRole('button', { name: 'Check ingredients' }).click()
}

const card = (page: Page, name: string) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) })

test('saves a checked product and still has it after a reload', async ({ page }) => {
  const noOtherRequests = await localOnly(page)
  await page.goto('/#my-list')
  await page.getByLabel('Search the catalog').fill('lanolin')
  await page.getByRole('button', { name: 'Add Lanolin', exact: true }).click()
  await expect(page.getByText('Added Lanolin.')).toBeVisible()

  await check(page, 'Water, Glycerin, Lanolin')
  await page.getByRole('button', { name: 'Yes, the list is complete' }).click()
  await page.getByRole('button', { name: 'Save to My products' }).click()
  await expect(page.getByRole('heading', { name: 'Save to My products' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Save product' })).toBeDisabled()
  await page.getByLabel('Product name').fill('Calmleaf Daily Cream')
  await page.getByLabel('Brand (optional)').fill('Calmleaf')
  await page.getByLabel('Type').selectOption('Body wash')
  await page.getByLabel('Status').selectOption('On hand')
  await page.getByRole('button', { name: 'Save product' }).click()

  await expect(page.getByRole('heading', { name: 'My products', level: 1 })).toBeFocused()
  await expect(page.getByText('Saved Calmleaf Daily Cream.')).toBeVisible()
  await page.reload()
  await expect(card(page, 'Calmleaf Daily Cream')).toContainText('Calmleaf · Body wash · On hand')
  await expect(card(page, 'Calmleaf Daily Cream')).toContainText('1 match with your list: Lanolin')

  // Not saved with the product: the result follows the list.
  await page.getByRole('navigation').getByRole('link', { name: 'My list' }).click()
  await page.getByRole('button', { name: 'Remove Lanolin' }).click()
  await page.getByLabel('Your own term').fill('Shea Butter')
  await page.getByRole('button', { name: 'Add term' }).click()
  await page.getByRole('navigation').getByRole('link', { name: 'My products' }).click()
  await expect(card(page, 'Calmleaf Daily Cream')).toContainText('No match found with your list')
  noOtherRequests()
})

test('marks an unconfirmed medicated product, and never says that nothing was found in it', async ({ page }) => {
  await check(page, 'Active ingredient: Pramoxine Hydrochloride 1%\nInactive ingredients: Water, Glycerin')
  await page.getByRole('button', { name: 'Save to My products' }).click()
  await expect(page.getByLabel('Prescription or medicated product')).toBeChecked()
  await page.getByLabel('Product name').fill('Brightfield Itch Lotion')
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(card(page, 'Brightfield Itch Lotion')).toContainText('Could not fully check: its active ingredients have not been added')
  await expect(card(page, 'Brightfield Itch Lotion')).not.toContainText('No match found')
})

test('says when the browser is full and keeps what was entered', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => { throw new DOMException('Full', 'QuotaExceededError') }
  })
  await page.getByLabel('Or type the ingredient list').fill('Water, Glycerin')
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await page.getByRole('button', { name: 'Save to My products' }).click()
  await page.getByLabel('Product name').fill('Calmleaf Daily Cream')
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(page.getByRole('alert')).toContainText('no room left')
  await expect(page.getByLabel('Product name')).toHaveValue('Calmleaf Daily Cream')
})

test('says how many saved products could not be read and still shows the rest', async ({ page }) => {
  await check(page, 'Water, Glycerin')
  await page.getByRole('button', { name: 'Save to My products' }).click()
  await page.getByLabel('Product name').fill('Calmleaf Daily Cream')
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(page.getByText('Saved Calmleaf Daily Cream.')).toBeVisible()
  await page.evaluate(() => new Promise<void>((resolve) => {
    const request = indexedDB.open('flare-and-tell-products')
    request.onsuccess = () => {
      const transaction = request.result.transaction('products', 'readwrite')
      transaction.objectStore('products').put({ id: 'broken', name: 'Fictional' })
      transaction.oncomplete = () => { request.result.close(); resolve() }
    }
  }))
  await page.reload()
  await expect(page.getByRole('alert').filter({ hasText: 'could not be read' })).toContainText('1 saved product could not be read')
  await expect(card(page, 'Calmleaf Daily Cream')).toBeVisible()
})

test('takes typing in every field, and asks for the active ingredients of a medicated product', async ({ page }) => {
  await check(page, 'Water, Glycerin')
  await page.getByRole('button', { name: 'Yes, the list is complete' }).click()
  await page.getByRole('button', { name: 'Save to My products' }).click()
  const name = page.getByLabel('Product name')
  await name.pressSequentially('Calmleaf Balm')
  await expect(name).toBeFocused()
  await page.getByLabel('Brand (optional)').pressSequentially('Calmleaf')
  await page.getByLabel('Prescription or medicated product').check()
  await expect(page.getByText('until you add them')).toBeVisible()
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(card(page, 'Calmleaf Balm')).toContainText('Calmleaf · Skincare')
  await expect(card(page, 'Calmleaf Balm')).toContainText('its active ingredients have not been added')
  await expect(card(page, 'Calmleaf Balm')).not.toContainText('No match found')
})
