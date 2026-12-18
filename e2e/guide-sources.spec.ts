import { expect, test } from '@playwright/test'

test('opens a guide source in a new tab and keeps the demo journal', async ({ page, context }) => {
  // The source is an external site; abort it so the test needs no network.
  await context.route(url => !url.href.startsWith('http://127.0.0.1:4173/'), route => route.abort())
  await page.goto('/#demo/start-here')
  await page.getByLabel('Your question').fill('Fictional demo-only question')
  await page.getByRole('button', { name: 'Save question' }).click()
  await expect(page.getByText('Fictional demo-only question', { exact: true })).toBeVisible()

  const source = page.getByRole('link', { name: /National Eczema Association guide to a new diagnosis/ })
  await expect(source).toHaveAttribute('rel', 'noreferrer')
  const popup = page.waitForEvent('popup')
  await source.click()
  await (await popup).close()

  expect(new URL(page.url()).hash).toBe('#demo/start-here')
  await expect(page.getByText('Fictional demo-only question', { exact: true })).toBeVisible()
})
