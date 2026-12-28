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
  // The page scrolls to the answer, so a click made before that could miss.
  await expect(page.getByRole('region', { name: 'In your products' })).toBeVisible()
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
  await expect(card(page, 'Brightfield Itch Lotion')).toContainText('Could not fully check. Its active ingredients have not been added')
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
  await expect(result).toContainText('1 of your 3 products contains Lanolin. 1 more could not be fully checked.')
  // The same sentence is read out from a live region that was already on the page.
  await expect(page.getByRole('status').filter({ hasText: '1 of your 3 products contains Lanolin.' })).toHaveCount(1)
  await expect(result.getByRole('listitem').filter({ hasText: 'Calmleaf Daily Cream' })).toContainText('On the label: Lanolin Alcohol')
  await expect(result).toContainText('Check with a doctor or pharmacist before you stop using it.')
  await expect(result.getByRole('listitem').filter({ hasText: 'Brightfield Lotion' })).toContainText('The list is not confirmed.')
  await expect(result).toContainText('That does not mean they are safe for you.')
  await expect(result.getByRole('listitem').filter({ hasText: 'Brightfield Gel' })).toHaveCount(1)

  await page.getByRole('button', { name: 'Remove Lanolin' }).click()
  await expect(result).toHaveCount(0)
  noOtherRequests()
})

test('shows the answer where the button was, for a long search and a family', async ({ page }) => {
  await save(page, 'Calmleaf Daily Cream', 'Water, Glycerin')
  await page.getByRole('link', { name: 'My list' }).click()
  await page.getByLabel('Search the catalog').fill('ben')
  await page.getByRole('button', { name: /^Add / }).first().click()
  const answer = page.getByRole('region', { name: 'In your products' }).getByText('could be fully checked')
  await expect(answer).toBeInViewport({ ratio: 1 })
  // Typing the next search leaves the page where it is.
  const field = page.getByLabel('Search the catalog')
  await field.scrollIntoViewIfNeeded()
  const before = await page.evaluate(() => window.scrollY)
  await field.fill('b')
  await expect(answer).toBeVisible()
  expect(Math.abs(await page.evaluate(() => window.scrollY) - before)).toBeLessThan(30)
  await page.getByText('Add a whole family').click()
  await page.getByRole('button', { name: /^Add all: / }).last().click()
  await expect(answer).toContainText('anything in')
  await expect(answer).toBeInViewport({ ratio: 1 })
})

test('asks about label text outside the list, and settles it', async ({ page }) => {
  await page.goto('/#my-list')
  await page.getByLabel('Search the catalog').fill('lanolin')
  await page.getByRole('button', { name: 'Add Lanolin', exact: true }).click()
  await expect(page.getByText('Added Lanolin.')).toBeVisible()
  await check(page, 'Ingredients: Water, Glycerin. Lanolin free.')
  await page.getByRole('button', { name: 'Yes, the list is complete' }).click()
  await expect(page.getByText('may mention Lanolin')).toBeVisible()
  await expect(page.getByText('No match found')).toHaveCount(0)
  await page.getByRole('button', { name: 'I checked, it is not an ingredient' }).click()
  await expect(page.getByRole('heading', { name: /No match found/ })).toBeFocused()
})

test('never leads with nothing found when nothing could be checked', async ({ page }) => {
  await check(page, 'Water, Glycerin')
  await page.getByRole('button', { name: 'Save to My products' }).click()
  await page.getByLabel('Product name').fill('Calmleaf Daily Cream')
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(page.getByText('Saved Calmleaf Daily Cream.')).toBeVisible()
  await page.getByRole('link', { name: 'My list' }).click()
  await page.getByLabel('Your own term').fill('Squalane')
  await page.getByRole('button', { name: 'Add term' }).click()
  await expect(page.getByRole('region', { name: 'In your products' })).toContainText('None of your products could be fully checked for Squalane.')
  await page.getByRole('link', { name: 'My products' }).click()
  await expect(page.getByText('None of your products could be fully checked.')).toBeVisible()
  await expect(page.getByText('0 of your')).toHaveCount(0)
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
  await expect(card(page, 'Calmleaf Balm')).toContainText('Its active ingredients have not been added')
  await expect(card(page, 'Calmleaf Balm')).not.toContainText('No match found')
})

async function twoTabs(page: Page) {
  await save(page, 'Calmleaf Daily Cream', 'Water, Glycerin')
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  const other = await page.context().newPage()
  await other.goto(page.url())
  return other
}

test('keeps details saved in another tab when only one field changes here', async ({ page }) => {
  const other = await twoTabs(page)
  await page.getByRole('button', { name: 'Edit details' }).click()
  await other.getByRole('button', { name: 'Edit details' }).click()
  await other.getByLabel('Product name').fill('Calmleaf Night Cream')
  await other.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Calmleaf Night Cream')
  await page.getByLabel('Status').selectOption('Stopped')
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByText('Details saved.')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Calmleaf Night Cream')
  await expect(page.getByText('Skincare · Stopped')).toBeVisible()
})

test('keeps a name being typed when another tab changes the ingredients', async ({ page }) => {
  const other = await twoTabs(page)
  await page.getByRole('button', { name: 'Edit Glycerin' }).click()
  await page.getByRole('textbox', { name: 'Ingredient name' }).fill('Glycerin X')
  await other.getByLabel('Add a missing ingredient').fill('Squalane')
  await other.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: '3 ingredients', exact: true })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Ingredient name' })).toHaveValue('Glycerin X')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Ingredients saved.')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Edit Glycerin X' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Edit Squalane' })).toBeVisible()
  // The name being edited is removed elsewhere: nothing is left open here to block confirming.
  await page.getByRole('button', { name: 'Edit Glycerin X' }).click()
  await other.getByRole('button', { name: 'Remove Glycerin X' }).click()
  await expect(page.getByRole('button', { name: 'Yes, the list is complete' })).toBeEnabled()
})

test('shows a failed change where the person is, and keeps what was typed', async ({ page }) => {
  const names = Array.from({ length: 25 }, (_, at) => `Fictional Extract ${String.fromCharCode(65 + at)}`)
  await save(page, 'Calmleaf Daily Cream', ['Water', ...names, 'Mica'].join(', '))
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  await page.evaluate(() => {
    const fail = () => { throw new DOMException('Broken', 'UnknownError') }
    IDBObjectStore.prototype.put = fail
    IDBObjectStore.prototype.delete = fail
  })
  await page.getByRole('button', { name: 'Remove Fictional Extract Y' }).click()
  await expect(page.getByRole('alert')).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Remove Fictional Extract Y' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Mica' })).toBeFocused()

  await page.getByLabel('Add a missing ingredient').fill('Squalane')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Add a missing ingredient')).toHaveValue('Squalane')
  await page.getByLabel('Add a missing ingredient').fill('')

  await page.getByRole('button', { name: 'Edit Mica' }).click()
  await page.getByLabel('Ingredient name').fill('Squalane')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Ingredient name')).toHaveValue('Squalane')
  await expect(page.getByLabel('Ingredient name')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Edit Mica' })).toBeFocused()

  await page.getByRole('button', { name: 'Delete this product' }).click()
  // Safari does not focus a button that is clicked, so this uses the keyboard.
  await page.getByRole('button', { name: 'Delete', exact: true }).press('Enter')
  await expect(page.getByText('could not be deleted')).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toBeFocused()
})

test('keeps typed active ingredients when they cannot be saved', async ({ page }) => {
  await save(page, 'Calmleaf Daily Cream', 'Water, Glycerin')
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  await page.getByRole('button', { name: 'Edit details' }).click()
  await page.getByLabel('Prescription or medicated product').check()
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByText('Details saved.')).toBeVisible()
  await page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('Broken', 'UnknownError') } })
  await page.getByLabel('Active ingredients on the package').fill('Hydrocortisone 1%, Pramoxine 1%')
  await page.getByRole('button', { name: 'Add to the list' }).click()
  await expect(page.getByRole('alert')).toBeInViewport()
  await expect(page.getByLabel('Active ingredients on the package')).toHaveValue('Hydrocortisone 1%, Pramoxine 1%')
})

test('asks for active ingredients when a saved product turns out to be medicated', async ({ page }) => {
  await save(page, 'Calmleaf Daily Cream', 'Water, Glycerin')
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  await page.getByRole('button', { name: 'Edit details' }).click()
  await page.getByLabel('Prescription or medicated product').check()
  await page.getByRole('button', { name: 'Save details' }).click()
  await page.getByLabel('Active ingredients on the package').fill('Hydrocortisone 1%')
  await page.getByRole('button', { name: 'Add to the list' }).click()
  await page.getByRole('button', { name: 'Yes, the list is complete' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('No match found')
})

test('finds products by any name of an ingredient, adds it to the list, and works offline', async ({ page, context }) => {
  await save(page, 'Calmleaf Daily Cream', 'Water, Lanolin Alcohol')
  await save(page, 'Brightfield Gel', 'Water, Glycerin')
  await context.setOffline(true)
  await page.getByLabel('Find an ingredient').pressSequentially('lanolin')
  const result = page.getByRole('region', { name: 'Lanolin' })
  await expect(result).toContainText('Lanolin is listed in 1 of your 2 products.')
  await expect(result.locator('mark')).toHaveText('Lanolin')
  await result.getByRole('button', { name: 'Add Lanolin to my list' }).click()
  await expect(result.getByText('Lanolin is on your list.')).toBeFocused()

  // The search is still there after a look at the product.
  await result.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('1 match with your list')
  await page.getByRole('main').getByRole('link', { name: 'My products' }).click()
  await expect(page.getByLabel('Find an ingredient')).toHaveValue('lanolin')
  await page.getByLabel('Find an ingredient').fill('wool')
  const wool = page.getByRole('region', { name: 'wool' })
  await expect(wool).toContainText('No name with “wool” in it was found in 2 products.')
  await expect(wool).toContainText('Only this spelling was searched')
  await wool.getByRole('button', { name: 'Lanolin', exact: true }).press('Enter')
  await expect(page.getByLabel('Find an ingredient')).toBeFocused()
  await expect(result).toContainText('Lanolin is listed in 1 of your 2 products.')
  await page.getByLabel('Find an ingredient').clear()
  await expect(page.getByRole('link', { name: 'Brightfield Gel' })).toBeVisible()
})
