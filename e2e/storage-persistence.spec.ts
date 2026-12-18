import { expect, test } from '@playwright/test'

// Replace the browser's answer so the test does not depend on site engagement heuristics.
async function fakeStorage(page: import('@playwright/test').Page, grant: boolean) {
  await page.addInitScript(granted => {
    const calls = { persist: 0 }
    let kept = false
    Object.assign(window, { persistenceCalls: calls })
    // Patch the prototype: WebKit can hand out a fresh navigator.storage wrapper,
    // which drops properties set on an earlier instance.
    StorageManager.prototype.persisted = async () => kept
    StorageManager.prototype.persist = async () => { calls.persist++; kept = granted; return granted }
  }, grant)
}
const persistCalls = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as { persistenceCalls: { persist: number } }).persistenceCalls.persist)

test('asks the browser to keep the journal after the first save, not on load', async ({ page }) => {
  await fakeStorage(page, true)
  await page.goto('/#my-timeline')
  await expect(page.getByRole('heading', { name: 'Record an update' })).toBeVisible()
  expect(await persistCalls(page)).toBe(0)

  await page.getByLabel('Product name').fill('Fictional kept cream')
  await page.getByLabel('Date', { exact: true }).fill('2026-04-01')
  await page.getByRole('button', { name: 'Save product update' }).click()
  await expect(page.getByRole('status')).toHaveText('Product update saved.')
  await expect.poll(() => persistCalls(page)).toBe(1)

  await page.getByRole('navigation').getByRole('link', { name: 'My Data' }).click()
  await expect(page.getByRole('heading', { name: 'Journal kept by this browser' })).toBeVisible()
})

test('warns and offers to ask again when storage is best-effort', async ({ page }) => {
  await fakeStorage(page, false)
  await page.goto('/#my-data')
  await expect(page.getByRole('heading', { name: 'Your journal could be deleted' })).toBeVisible()
  await expect(page.getByText('Download a backup regularly.')).toBeVisible()
  await page.getByRole('button', { name: 'Ask this browser to keep my journal' }).click()
  await expect.poll(() => persistCalls(page)).toBe(1)
  await expect(page.getByRole('status')).toHaveText('This browser did not agree. Keep downloading backups.')
  await expect(page.getByRole('heading', { name: 'Your journal could be deleted' })).toBeVisible()
})

test('does not ask to keep a journal that was just cleared', async ({ page }) => {
  await fakeStorage(page, true)
  await page.goto('/#my-data')
  await page.getByRole('button', { name: 'Clear personal data' }).click()
  await page.getByRole('button', { name: 'Confirm clear' }).click()
  await expect(page.getByText('Personal journal cleared.')).toBeVisible()
  expect(await persistCalls(page)).toBe(0)
})
