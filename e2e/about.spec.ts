import { expect, test } from '@playwright/test'
import { localOnly } from './localOnly'

test('states the app is not medical advice and explains what stays on the device', async ({ page }) => {
  const verify = await localOnly(page)
  await page.goto('/')
  await page.getByRole('contentinfo').getByRole('link', { name: 'About and privacy' }).press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'About and privacy' })).toBeFocused()
  await expect(page).toHaveTitle('About and privacy · Flare & Tell')
  await expect(page.getByText('It does not check for food or drug allergies.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'It is not medical advice' })).toBeVisible()
  await expect(page.getByText('no analytics or tracking')).toBeVisible()
  await expect(page.getByText('Only a patch test')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'If you used the earlier journal' })).toBeVisible()
  verify()
})

test('shows the photo button and the paste box without scrolling on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Take a photo' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByLabel('Or type the ingredient list')).toBeInViewport({ ratio: 1 })
})

test('opens the label check from the start page and from old journal links', async ({ page }) => {
  for (const address of ['/', '/#start-here', '/#visit-prep', '/#my-timeline', '/#demo/visit-prep', '/#scan-label']) {
    // A blank page first, so each address is a fresh load, as a bookmark would be.
    await page.goto('about:blank')
    await page.goto(address)
    await expect(page.getByRole('heading', { level: 1 }), address).toHaveText('Check a label')
  }
  await expect(page.getByRole('navigation').getByRole('link')).toHaveText(['Check', 'My products', 'My list'])
})
