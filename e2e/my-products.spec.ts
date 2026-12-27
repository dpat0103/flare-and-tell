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
  await expect(card(page, 'Brightfield Itch Lotion')).toContainText('Could not fully check. Part of the label is missing')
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

async function save(page: Page, name: string, text: string, type = 'Skincare', status = 'Using') {
  await check(page, text)
  await page.getByRole('button', { name: 'Yes, the list is complete' }).click()
  await page.getByRole('button', { name: 'Save to My products' }).click()
  await page.getByLabel('Product name').fill(name)
  await page.getByLabel('Type').selectOption(type)
  await page.getByLabel('Status').selectOption(status)
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(page.getByText(`Saved ${name}.`)).toBeVisible()
}

test('edits a product, and asks to confirm changed ingredients again', async ({ page }) => {
  const noOtherRequests = await localOnly(page)
  await save(page, 'Calmleaf Daily Cream', 'Water, Glycerin')
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Calmleaf Daily Cream' })).toBeFocused()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('No match found')

  await page.getByRole('button', { name: 'Edit details' }).press('Enter')
  await expect(page.getByLabel('Product name')).toBeFocused()
  await page.getByLabel('Product name').fill('Calmleaf Night Cream')
  await page.getByLabel('Status').selectOption('Stopped')
  await page.keyboard.press('Tab')
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByRole('button', { name: 'Edit details' })).toBeFocused()

  await page.getByLabel('Add a missing ingredient').fill('Squalane')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Ingredients saved.')).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Not fully checked yet')

  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Calmleaf Night Cream')
  await expect(page.getByText('Stopped')).toBeVisible()
  await expect(page.getByRole('heading', { name: '3 ingredients', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Not fully checked yet')
  await page.getByRole('button', { name: 'Yes, the list is complete' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('No match found')
  // The text as it was first entered is kept beside the corrections.
  await page.getByText('Show all the text that was read').click()
  await expect(page.locator('pre')).toHaveText('Water, Glycerin')
  noOtherRequests()
})

test('filters by type and status, and deletes only after asking', async ({ page }) => {
  await save(page, 'Calmleaf Daily Cream', 'Water, Glycerin')
  await save(page, 'Brightfield Body Wash', 'Water, Mica', 'Body wash', 'Stopped')
  await page.getByLabel('Type').selectOption('Body wash')
  await expect(page.getByText('Showing 1 of 2 products.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Calmleaf Daily Cream' })).toHaveCount(0)
  await page.getByLabel('Status').selectOption('Using')
  await page.getByRole('button', { name: 'Show all products' }).click()

  await page.getByRole('link', { name: 'Brightfield Body Wash' }).click()
  await page.getByRole('button', { name: 'Delete this product' }).click()
  await page.getByRole('button', { name: 'Keep it' }).click()
  await expect(page.getByRole('button', { name: 'Delete this product' })).toBeFocused()
  await page.getByRole('button', { name: 'Delete this product' }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByText('Deleted Brightfield Body Wash.')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: 'Calmleaf Daily Cream' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Brightfield Body Wash' })).toHaveCount(0)
})

test('goes back to what is stored when a change cannot be saved', async ({ page }) => {
  await save(page, 'Calmleaf Daily Cream', 'Water, Glycerin')
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  await page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('Full', 'QuotaExceededError') } })
  await page.getByRole('button', { name: 'Remove Glycerin' }).click()
  await expect(page.getByRole('alert')).toContainText('could not be saved')
  await expect(page.getByRole('button', { name: 'Remove Glycerin' })).toBeVisible()
})

test('adding an allergen shows at once which products contain it', async ({ page }) => {
  const noOtherRequests = await localOnly(page)
  async function save(name: string, text: string, confirm: boolean, medicated = false) {
    await check(page, text)
    if (confirm) await page.getByRole('button', { name: 'Yes, the list is complete' }).click()
    await page.getByRole('button', { name: 'Save to My products' }).click()
    await page.getByLabel('Product name').fill(name)
    if (medicated) await page.getByLabel('Prescription or medicated product').check()
    await page.getByRole('button', { name: 'Save product' }).click()
    await expect(page.getByText(`Saved ${name}.`)).toBeVisible()
  }
  await save('Calmleaf Daily Cream', 'Water, Lanolin Alcohol', true, true)
  await save('Brightfield Gel', 'Water, Glycerin', true)
  await save('Brightfield Lotion', 'Water, Mica', false)

  await page.getByRole('navigation').getByRole('link', { name: 'My list' }).click()
  await page.getByLabel('Search the catalog').fill('lanolin')
  await page.getByRole('button', { name: 'Add Lanolin', exact: true }).click()
  const result = page.getByRole('region', { name: 'In your products' })
  await expect(result).toContainText('1 of your 3 products contains Lanolin.')
  await expect(result.getByRole('listitem').filter({ hasText: 'Calmleaf Daily Cream' })).toContainText('On the label: Lanolin Alcohol')
  await expect(result).toContainText('Check with a doctor or pharmacist before you stop using it.')
  await expect(result.getByRole('listitem').filter({ hasText: 'Brightfield Lotion' })).toContainText('The list is not confirmed.')
  await expect(result).toContainText('That does not mean they are safe for you.')
  await expect(result.getByRole('listitem').filter({ hasText: 'Brightfield Gel' })).toHaveCount(1)

  await page.getByRole('button', { name: 'Remove Lanolin' }).click()
  await expect(result).toHaveCount(0)
  noOtherRequests()
})
