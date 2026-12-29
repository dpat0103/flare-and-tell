import { expect, test, type Page } from '@playwright/test'
import { localOnly } from './localOnly'

const rows = (page: Page) => page.locator('.reaction-list li')
const started = (page: Page) => page.getByLabel('Started', { exact: true })
const ended = (page: Page) => page.getByLabel('Ended (optional)', { exact: true })

async function add(page: Page, began: string, end = '') {
  await page.getByRole('button', { name: 'Add a reaction or flare' }).press('Enter')
  await expect(started(page)).toBeFocused()
  await started(page).fill(began)
  await ended(page).fill(end)
  await page.getByRole('button', { name: 'Save', exact: true }).press('Enter')
  await expect(page.getByText('Reaction saved.')).toBeVisible()
}

test('adds, edits and deletes a reaction with a keyboard, on the device only', async ({ page }) => {
  const noOtherRequests = await localOnly(page)
  await page.goto('/#my-products')
  await page.getByRole('link', { name: 'Reactions and flares' }).press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Reactions and flares' })).toBeFocused()
  await expect(page.getByRole('navigation').getByRole('link', { name: 'My products' })).toHaveAttribute('aria-current', 'true')
  await expect(page.getByText('Nothing recorded yet.')).toBeVisible()

  await add(page, '2026-03-04')
  await expect(page.getByRole('button', { name: 'Add a reaction or flare' })).toBeFocused()
  await add(page, '2026-06-01', '2026-06-05')
  await expect(rows(page)).toHaveText([/Jun 1, 2026 to Jun 5, 2026/, /Started Mar 4, 2026, end not recorded/])

  await page.reload()
  await page.getByRole('button', { name: 'Edit: Started Mar 4, 2026' }).press('Enter')
  await ended(page).fill('2026-03-01')
  await page.getByRole('button', { name: 'Save', exact: true }).press('Enter')
  await expect(page.getByRole('alert')).toContainText('It cannot have ended on Mar 1, 2026')
  await started(page).fill('2999-01-01')
  await page.getByRole('button', { name: 'Save', exact: true }).press('Enter')
  await expect(page.getByRole('alert')).toContainText('in the future')
  await started(page).fill('2026-03-04')
  await ended(page).fill('2026-03-09')
  await page.getByRole('button', { name: 'Save', exact: true }).press('Enter')
  await expect(page.getByRole('button', { name: 'Edit: Mar 4, 2026 to Mar 9, 2026' })).toBeFocused()

  await page.getByRole('button', { name: 'Edit: Jun 1, 2026' }).press('Enter')
  await page.getByRole('button', { name: 'Delete this reaction' }).press('Enter')
  await expect(page.getByText('Reaction deleted.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your reactions' })).toBeFocused()
  await page.reload()
  await expect(rows(page)).toHaveText([/Mar 4, 2026 to Mar 9, 2026/])
  noOtherRequests()
})

test('needs a start date, and saves once when the button is tapped twice', async ({ page }) => {
  await page.goto('/#reactions')
  await page.getByRole('button', { name: 'Add a reaction or flare' }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(started(page)).toBeFocused()
  await page.getByRole('button', { name: 'Today, for Started' }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).evaluate((button: HTMLButtonElement) => { button.click(); button.click() })
  await expect(page.getByText('Reaction saved.')).toBeVisible()
  await page.reload()
  await expect(rows(page)).toHaveCount(1)
})

test('keeps the form open until a save that has begun is finished', async ({ page }) => {
  await page.goto('/#reactions')
  await page.getByRole('button', { name: 'Add a reaction or flare' }).click()
  await started(page).fill('2026-03-04')
  const stillOpen = await page.getByRole('form').evaluate(async form => {
    const button = (name: string) => [...form.querySelectorAll('button')].find(({ textContent }) => textContent === name)!
    button('Save').click()
    button('Cancel').click()
    // Long enough to draw the page again, and too short for the save to finish.
    for (let turn = 0; turn < 5; turn++) await Promise.resolve()
    return form.isConnected
  })
  expect(stillOpen).toBe(true)
  await expect(page.getByText('Reaction saved.')).toBeVisible()
  await expect(rows(page)).toHaveCount(1)
})

test('counts a reaction that cannot be read, and never removes it', async ({ page }) => {
  await page.goto('/#reactions')
  await add(page, '2026-03-04')
  const store = (value?: object) => page.evaluate(value => new Promise<unknown[]>(resolve => {
    const request = indexedDB.open('flare-and-tell-reactions')
    request.onsuccess = () => {
      const store = request.result.transaction('reactions', 'readwrite').objectStore('reactions')
      if (value) store.put(value)
      const all = store.getAll()
      store.transaction.oncomplete = () => { request.result.close(); resolve(all.result) }
    }
  }), value)
  await store({ id: 'broken', began: 'spring' })
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('1 saved reaction could not be read')
  await page.getByRole('button', { name: 'Edit: Started Mar 4, 2026' }).click()
  await page.getByRole('button', { name: 'Delete this reaction' }).click()
  await expect(page.getByText('Reaction deleted.')).toBeVisible()
  expect(await store()).toEqual([{ id: 'broken', began: 'spring' }])
})

test('follows another tab, and does not write over its change', async ({ page }) => {
  await page.goto('/#reactions')
  await add(page, '2026-03-04')
  const other = await page.context().newPage()
  await other.goto('/#reactions')
  await page.getByRole('button', { name: 'Edit: Started Mar 4, 2026' }).click()
  await ended(page).fill('2026-03-20')
  await other.getByRole('button', { name: 'Edit: Started Mar 4, 2026' }).click()
  await ended(other).fill('2026-03-09')
  await other.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(rows(page)).toHaveText([/Mar 4, 2026 to Mar 9, 2026/])
  await expect(ended(page)).toHaveValue('2026-03-20')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('changed or deleted in another tab')
  await page.reload()
  await expect(rows(page)).toHaveText([/Mar 4, 2026 to Mar 9, 2026/])
})

test('says when reactions cannot be opened, and still shows the products', async ({ page }) => {
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (name, version) {
      if (name === 'flare-and-tell-reactions') throw new DOMException('Broken', 'UnknownError')
      return open.call(this, name, version)
    }
  })
  await page.goto('/#reactions')
  await expect(page.getByRole('alert')).toContainText('Your reactions could not be opened')
  await page.getByRole('main').getByRole('link', { name: 'My products' }).click()
  await expect(page.getByText('Nothing saved yet.')).toBeVisible()
})
