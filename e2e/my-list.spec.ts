import { expect, test } from '@playwright/test'
import { localOnly } from './localOnly'

test('keeps a personal list over a reload and checks labels against it', async ({ page }) => {
  const noOtherRequests = await localOnly(page)
  await page.goto('/#my-list')
  await page.getByLabel('Search the catalog').fill('wool')
  await page.getByRole('button', { name: 'Add Lanolin', exact: true }).click()
  await expect(page.getByText('Added Lanolin.')).toBeVisible()
  await page.getByLabel('Your own term').fill('Shea Butter')
  await page.getByRole('button', { name: 'Add term' }).click()
  await page.getByLabel('Search the catalog').fill('parfum')
  await page.getByRole('button', { name: 'I tolerate Fragrance' }).click()
  await expect(page.getByText('Fragrance will not be flagged.')).toBeVisible()

  await page.reload()
  await expect(page.getByRole('button', { name: 'Remove Lanolin' })).toBeVisible()
  await page.getByRole('navigation').getByRole('link', { name: 'Check' }).click()
  await page.getByLabel('Or type the ingredient list').fill('Parfum, Butyrospermum Parkii (Shea Butter), Lanolin')
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('2 matches with your list')
  const matches = page.getByRole('list', { name: 'Matches with your list' })
  await expect(matches.getByRole('listitem')).toHaveText([/Shea Butter.*Your term/, /Lanolin.*Your list/])

  await page.getByRole('navigation').getByRole('link', { name: 'My list' }).click()
  await page.getByRole('button', { name: 'Check Fragrance again' }).click()
  await page.getByRole('button', { name: 'Remove Lanolin' }).click()
  await expect(page.getByRole('button', { name: 'Remove Lanolin' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'On your list' })).toBeFocused()
  noOtherRequests()
})

test('backs the list up and restores it only after confirmation', async ({ page }, info) => {
  await page.goto('/#my-list')
  await page.getByLabel('Your own term').fill('Shea Butter')
  await page.getByRole('button', { name: 'Add term' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download my list' }).click()
  const file = info.outputPath('fictional-list.json')
  await (await download).saveAs(file)

  await page.getByRole('button', { name: 'Remove Shea Butter' }).click()
  await page.getByLabel('Restore from a file').setInputFiles(file)
  await expect(page.getByRole('button', { name: 'Remove Shea Butter' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Replace my list' }).click()
  await expect(page.getByText('List restored.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Shea Butter' })).toBeVisible()

  await page.getByLabel('Restore from a file').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(page.getByText('That file is not a list backup.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Shea Butter' })).toBeVisible()
})

test('keeps two open tabs on the same list', async ({ page, context }) => {
  await page.goto('/#check')
  await page.getByLabel('Or type the ingredient list').fill('Water, Lanolin, Shea Butter')
  await page.getByRole('button', { name: 'Check ingredients' }).click()

  const other = await context.newPage()
  await other.goto('/#my-list')
  await other.getByLabel('Your own term').fill('Shea Butter')
  await other.getByRole('button', { name: 'Add term' }).click()
  await expect(other.getByText('Added Shea Butter.')).toBeVisible()

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('1 match with your list')
})

test('lets a list that cannot be read be downloaded and replaced', async ({ page }) => {
  await page.goto('/#my-list')
  await expect(page.getByRole('heading', { name: 'On your list' })).toBeVisible()
  await page.evaluate(() => new Promise<void>((resolve) => {
    const request = indexedDB.open('flare-and-tell-list')
    request.onsuccess = () => {
      const transaction = request.result.transaction('list', 'readwrite')
      transaction.objectStore('list').put({ added: ['an-entry-that-is-gone'], terms: [], muted: [] }, 'mine')
      transaction.oncomplete = () => { request.result.close(); resolve() }
    }
  }))
  await page.reload()
  await expect(page.getByText('Your list could not be opened')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download what is saved' }).click()
  await download
  await page.getByRole('button', { name: 'Start a new list' }).click()
  await page.getByRole('button', { name: 'Replace my list' }).click()
  await expect(page.getByRole('heading', { name: 'On your list' })).toBeVisible()
})

test('opens a list from the first release and keeps new details over a reload', async ({ page }) => {
  // The database exactly as the first release created it, before this build opens it.
  await page.goto('/manifest.webmanifest')
  await page.evaluate(() => new Promise<void>((resolve) => {
    const request = indexedDB.open('flare-and-tell-list', 1)
    request.onupgradeneeded = () => { request.result.createObjectStore('list') }
    request.onsuccess = () => {
      const transaction = request.result.transaction('list', 'readwrite')
      transaction.objectStore('list').put({ added: ['lanolin'], terms: ['Shea Butter'], muted: [] }, 'mine')
      transaction.oncomplete = () => { request.result.close(); resolve() }
    }
  }))
  await page.goto('/#my-list')
  await page.getByRole('button', { name: 'Details of Lanolin' }).click()
  await page.getByLabel('Where it came from').selectOption('Other doctor’s advice')
  await page.getByLabel('Test type (optional)').selectOption('Blood test (IgE)')
  await page.getByLabel('Date (optional)').fill('2026-11-02')
  await page.getByLabel('Notes (optional)').fill('Fictional note')
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByRole('button', { name: 'Details of Lanolin' })).toBeFocused()

  await page.getByLabel('Where do these come from?').selectOption('Patch test')
  await page.getByLabel('Search the catalog').fill('formaldehyde')
  await page.getByRole('button', { name: 'Add Formaldehyde', exact: true }).click()
  await expect(page.getByText('Added Formaldehyde.')).toBeVisible()

  await page.reload()
  const entry = (name: string) => page.locator('.list-items li').filter({ has: page.getByRole('button', { name: `Details of ${name}` }) })
  await expect(entry('Lanolin')).toContainText('Other doctor’s advice · Blood test (IgE) · 2026-11-02')
  await expect(entry('Lanolin')).toContainText('Fictional note')
  await expect(entry('Formaldehyde')).toContainText('Patch test')
  await expect(entry('Shea Butter')).toContainText('Other names for this ingredient are not checked')
})

test('refuses a date it could not read back, and keeps the list and what was typed', async ({ page }) => {
  await page.goto('/#my-list')
  await page.getByLabel('Your own term').fill('Shea Butter')
  await page.getByRole('button', { name: 'Add term' }).click()
  await page.getByRole('button', { name: 'Details of Shea Butter' }).click()
  await page.getByLabel('Notes (optional)').fill('Fictional note')
  // Some browsers let a year of five digits be typed. Get past the field's own limit too.
  await page.getByLabel('Date (optional)').evaluate((input: HTMLInputElement) => {
    input.removeAttribute('max')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '20266-11-02')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const kept = await page.getByLabel('Date (optional)').inputValue()
  test.skip(kept === '', 'This browser drops such a date itself')
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByText('That change could not be saved.')).toBeVisible()
  await expect(page.getByLabel('Notes (optional)')).toHaveValue('Fictional note')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Remove Shea Butter' })).toBeVisible()
})

test('does not relabel an entry that is typed again', async ({ page }) => {
  await page.goto('/#my-list')
  const add = async (term: string) => {
    await page.getByLabel('Your own term').fill(term)
    await page.getByRole('button', { name: 'Add term' }).click()
    await expect(page.getByLabel('Your own term')).toHaveValue('')
  }
  await add('Lanolin')
  await page.getByLabel('Where do these come from?').selectOption('Patch test')
  await add('wool fat')
  await add('Shea Butter')
  await expect(page.locator('.list-items li').filter({ hasText: 'Shea Butter' })).toContainText('Patch test')
  await expect(page.locator('.list-items li').filter({ has: page.getByRole('button', { name: 'Details of Lanolin' }) })).not.toContainText('Patch test')
})
