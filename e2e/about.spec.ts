import { expect, test } from '@playwright/test'
import { localOnly } from './localOnly'

test('states the app is not medical advice and explains where data is kept', async ({ page }) => {
  const verify = await localOnly(page)
  await page.goto('/#my-timeline')
  const footer = page.getByRole('contentinfo')
  await expect(footer).toContainText('It does not give medical advice.')
  await footer.getByRole('link', { name: 'About and privacy' }).press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'About and privacy' })).toBeFocused()
  await expect(page).toHaveTitle('About and privacy · Flare & Tell')
  await expect(page.getByRole('heading', { name: 'It is not medical advice' })).toBeVisible()
  await expect(page.getByText('no analytics or tracking')).toBeVisible()
  await expect(page.getByText('Those requests never include your journal.')).toBeVisible()
  await expect(page.getByText('In the fictional demo')).toHaveCount(0)
  verify()
})

test('keeps the notice inside the fictional demo', async ({ page }) => {
  await page.goto('/#demo/visit-prep')
  await page.getByRole('contentinfo').getByRole('link', { name: 'About and privacy' }).click()
  expect(new URL(page.url()).hash).toBe('#demo/about')
  await expect(page.getByText('Fictional demo', { exact: true })).toBeVisible()
  await expect(page.getByText('In the fictional demo, changes stay in memory')).toBeVisible()
})
