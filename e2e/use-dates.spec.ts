import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { localOnly } from './localOnly'

async function openForm(page: Page) {
  await page.goto('/#check')
  await page.getByLabel('Or type the ingredient list').fill('Water, Glycerin')
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await page.getByRole('button', { name: 'Yes, the list is complete' }).click()
  await page.getByRole('button', { name: 'Save to My products' }).click()
  await page.getByLabel('Product name').fill('Calmleaf Daily Cream')
}

async function save(page: Page, started = '') {
  await openForm(page)
  await page.getByLabel('Started using (optional)', { exact: true }).fill(started)
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(page.getByText('Saved Calmleaf Daily Cream.')).toBeVisible()
}

async function changeStatus(page: Page, status: string, field?: string, date = '') {
  await page.getByRole('button', { name: 'Edit details' }).click()
  await page.getByLabel('Status').selectOption(status)
  if (field) {
    await expect(page.getByLabel(field, { exact: true })).toHaveValue('')
    await page.getByLabel(field, { exact: true }).fill(date)
  }
  await page.getByRole('button', { name: 'Save details' }).click()
}

const STARTED = 'Started using (optional)'
const STOPPED = 'Stopped using (optional)'

// What is stored, so that a test can also see earlier uses.
const stored = (page: Page) => page.evaluate(() => new Promise<{ status: string, history?: unknown }>(resolve => {
  const request = indexedDB.open('flare-and-tell-products')
  request.onsuccess = () => {
    const all = request.result.transaction('products').objectStore('products').getAll()
    all.onsuccess = () => { request.result.close(); resolve(all.result[0]) }
  }
}))

const setHistory = (page: Page, history: unknown) => page.evaluate(value => new Promise<void>(resolve => {
  const request = indexedDB.open('flare-and-tell-products')
  request.onsuccess = () => {
    const store = request.result.transaction('products', 'readwrite').objectStore('products')
    const all = store.getAll()
    all.onsuccess = () => {
      const product = { ...all.result[0], history: value }
      if (value === undefined) delete product.history
      store.put(product)
    }
    store.transaction.oncomplete = () => { request.result.close(); resolve() }
  }
}), history)

test('keeps when a product was started, stopped and started again, through a backup', async ({ page, browser }, info) => {
  const noOtherRequests = await localOnly(page)
  await save(page, '2026-01-10')
  await expect(page.getByText('Using since Jan 10, 2026')).toBeVisible()
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  await changeStatus(page, 'Stopped', STOPPED, '2026-03-01')
  await expect(page.getByText('Stopped Mar 1, 2026')).toBeVisible()
  await changeStatus(page, 'Testing', STARTED, '2026-05-02')
  await expect(page.getByText('Using since May 2, 2026')).toBeVisible()
  // Still in use, so there is nothing to ask.
  await page.getByRole('button', { name: 'Edit details' }).click()
  await page.getByLabel('Status').selectOption('Using')
  await expect(page.getByLabel(STARTED, { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Save details' }).click()
  const history = { current: { id: expect.any(String), from: '2026-05-02' }, past: [{ id: expect.any(String), from: '2026-01-10', to: '2026-03-01' }] }
  await expect(page.getByText('Details saved.')).toBeVisible()
  expect((await stored(page)).history).toEqual(history)

  await page.goto('/#backup')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download backup' }).click()
  const file = info.outputPath('fictional-backup.json')
  await (await download).saveAs(file)
  expect(JSON.parse(readFileSync(file, 'utf8')).version).toBe(3)
  noOtherRequests()

  const phone = await browser.newContext()
  const fresh = await phone.newPage()
  await fresh.goto('/#backup')
  await fresh.getByLabel('Restore from a file').setInputFiles(file)
  await fresh.getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(fresh.getByText('Backup restored.')).toBeVisible()
  expect((await stored(fresh)).history).toEqual(history)
  await phone.close()
})

test('invents no date, for a new product or one saved before there was a history', async ({ page }) => {
  await openForm(page)
  await expect(page.getByLabel(STARTED, { exact: true })).toHaveValue('')
  await page.getByLabel('Status').selectOption('On hand')
  await expect(page.getByLabel(STARTED, { exact: true })).toHaveCount(0)
  await page.getByLabel('Status').selectOption('Using')
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(page.getByText('Start date not recorded')).toBeVisible()

  await setHistory(page, undefined)
  await page.reload()
  await expect(page.getByText('Start date not recorded')).toBeVisible()
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  await changeStatus(page, 'Stopped')
  await expect(page.getByText('Stop date not recorded')).toBeVisible()
  expect((await stored(page)).history).toEqual({ past: [{ id: expect.any(String) }] })
})

test('refuses a date that does not fit, says why and keeps the form', async ({ page }) => {
  await save(page, '2026-03-10')
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  await changeStatus(page, 'Stopped', STOPPED, '2026-03-09')
  await expect(page.getByRole('alert')).toContainText('You started using it on Mar 10, 2026')
  await expect(page.getByLabel(STOPPED, { exact: true })).toHaveValue('2026-03-09')
  await page.getByLabel(STOPPED, { exact: true }).fill('2999-01-01')
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByRole('alert')).toContainText('in the future')
  expect(await stored(page)).toMatchObject({ status: 'using', history: { past: [] } })
  await page.getByRole('button', { name: 'Today, for Stopped using' }).click()
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByText('Details saved.')).toBeVisible()
  await expect(page.getByText(/^Stopped \w+ \d+, \d{4}$/)).toBeVisible()
})

test('refuses a date when another tab has already changed the status', async ({ page }) => {
  await save(page, '2026-01-10')
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  const other = await page.context().newPage()
  await other.goto(page.url())
  await page.getByRole('button', { name: 'Edit details' }).click()
  await page.getByLabel('Status').selectOption('Stopped')
  await page.getByLabel(STOPPED, { exact: true }).fill('2026-04-01')
  await changeStatus(other, 'Stopped', STOPPED, '2026-03-01')
  await expect(other.getByText('Details saved.')).toBeVisible()
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByRole('alert')).toContainText('already changed in another tab')
  // Also without a date: this must not start a use that nobody asked about.
  await page.getByLabel('Status').selectOption('Testing')
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByRole('alert')).toContainText('already changed in another tab')
  const { status, history } = await stored(page)
  expect(status).toBe('stopped')
  expect(history).toEqual({ past: [{ id: expect.any(String), from: '2026-01-10', to: '2026-03-01' }] })
})

test('saves once when the button is tapped twice', async ({ page }) => {
  await save(page, '2026-01-10')
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  await page.getByRole('button', { name: 'Edit details' }).click()
  await page.getByLabel('Status').selectOption('Stopped')
  await page.getByLabel(STOPPED, { exact: true }).fill('2026-03-01')
  // Two clicks before the first save can finish.
  await page.getByRole('button', { name: 'Save details' }).evaluate((button: HTMLButtonElement) => { button.click(); button.click() })
  await expect(page.getByText('Details saved.')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect((await stored(page)).history).toMatchObject({ past: [{ to: '2026-03-01' }] })
})

test('still checks a product whose dates cannot be read, and never writes over them', async ({ page }) => {
  await save(page)
  const broken = { past: [{ id: 'a', from: '2026-02-30' }] }
  await setHistory(page, broken)
  await page.goto('/#my-list')
  await page.reload()
  await page.getByLabel('Your own term').fill('Glycerin')
  await page.getByRole('button', { name: 'Add term' }).click()
  await expect(page.getByText('Added Glycerin.')).toBeVisible()
  await page.getByRole('navigation').getByRole('link', { name: 'My products' }).click()
  await expect(page.getByText('1 match with your list: Glycerin')).toBeVisible()
  await expect(page.getByText('dates you used it could not be read')).toBeVisible()
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  await page.getByRole('button', { name: 'Edit details' }).click()
  await page.getByLabel('Brand (optional)').fill('Calmleaf')
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByText('Calmleaf · Skincare · Using')).toBeVisible()
  expect((await stored(page)).history).toEqual(broken)
  await page.getByRole('button', { name: 'Edit details' }).click()
  await page.getByLabel('Status').selectOption('Stopped')
  await expect(page.getByLabel(STOPPED, { exact: true })).toHaveCount(0)
  await expect(page.getByText('so a date cannot be added')).toBeVisible()
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByText('Details saved.')).toBeVisible()
  expect(await stored(page)).toMatchObject({ status: 'stopped', history: broken })
})

const history = (page: Page) => page.locator('.use-history')

async function openHistory(page: Page) {
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  await history(page).getByText('When you used it').click()
}

test('adds, corrects and removes earlier uses with a keyboard', async ({ page }) => {
  const noOtherRequests = await localOnly(page)
  await save(page, '2026-06-01')
  await openHistory(page)
  await expect(history(page).getByRole('listitem')).toHaveText([/Now: Since Jun 1, 2026/])

  await page.getByRole('button', { name: 'Add an earlier use' }).press('Enter')
  await expect(page.getByLabel(STARTED, { exact: true })).toBeFocused()
  await page.getByLabel(STARTED, { exact: true }).fill('2026-01-10')
  await page.getByLabel(STOPPED, { exact: true }).fill('2026-06-02')
  await page.getByRole('button', { name: 'Save dates' }).press('Enter')
  await expect(page.getByRole('alert')).toContainText('You are using it since Jun 1, 2026')
  await page.getByLabel(STOPPED, { exact: true }).fill('2026-03-01')
  await page.getByLabel('How often (optional)').selectOption('Most days')
  await page.getByRole('button', { name: 'Save dates' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Add an earlier use' })).toBeFocused()
  await expect(page.getByRole('status').filter({ hasText: 'Dates saved.' })).toBeVisible()
  await expect(history(page).getByRole('listitem')).toHaveText([/Now: Since Jun 1, 2026/, /Jan 10, 2026 to Mar 1, 2026.*Most days/])

  await page.getByRole('button', { name: 'Edit: Jan 10, 2026 to Mar 1, 2026' }).press('Enter')
  await page.getByLabel(STARTED, { exact: true }).fill('')
  await page.getByRole('button', { name: 'Save dates' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Edit: Until Mar 1, 2026, start not recorded' })).toBeFocused()

  await page.getByRole('button', { name: 'Edit: Until Mar 1, 2026' }).press('Enter')
  await page.getByRole('button', { name: 'Remove these dates' }).press('Enter')
  await expect(page.getByText('Dates removed.')).toBeVisible()
  await expect(page.locator('.use-history summary')).toBeFocused()
  await page.reload()
  await history(page).getByText('When you used it').click()
  await expect(history(page).getByRole('listitem')).toHaveCount(1)
  noOtherRequests()
})

test('gives a start date to a product saved before there was a history', async ({ page }) => {
  await save(page)
  await setHistory(page, undefined)
  await page.reload()
  await openHistory(page)
  await page.getByRole('button', { name: 'Add start date' }).click()
  await page.getByLabel(STARTED, { exact: true }).fill('2026-02-03')
  await page.getByLabel('How often (optional)').selectOption('Daily')
  // Two clicks before the first save can finish.
  await page.getByRole('button', { name: 'Save dates' }).evaluate((button: HTMLButtonElement) => { button.click(); button.click() })
  await expect(page.getByText('Using since Feb 3, 2026')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(await stored(page)).toMatchObject({ status: 'using', history: { current: { from: '2026-02-03', often: 'daily' }, past: [] } })
  await page.getByRole('button', { name: 'Delete this product' }).click()
  await expect(page.getByText('The dates you used it are deleted too.')).toBeVisible()
})

test('does not write over dates that another tab has changed, and keeps what was typed', async ({ page }) => {
  await save(page, '2026-01-10')
  await openHistory(page)
  const other = await page.context().newPage()
  await other.goto(page.url())
  await page.getByRole('button', { name: 'Edit: Since Jan 10, 2026' }).click()
  await page.getByLabel(STARTED, { exact: true }).fill('2026-01-15')
  await changeStatus(other, 'Stopped', STOPPED, '2026-03-01')
  await expect(page.getByText('Stopped Mar 1, 2026')).toBeVisible()
  await expect(page.getByLabel(STARTED, { exact: true })).toHaveValue('2026-01-15')
  await page.getByRole('button', { name: 'Save dates' }).click()
  await expect(page.getByRole('alert')).toContainText('have changed since you opened them')
  expect((await stored(page)).history).toMatchObject({ past: [{ from: '2026-01-10', to: '2026-03-01' }] })
})
