import { expect, test } from '@playwright/test'
import { downloadedText } from './downloadedText'

test('opens and works offline after one online visit', async ({ page, context, browserName }, info) => {
  await page.goto('/')
  const supported = await page.evaluate(() => 'serviceWorker' in navigator)
  test.skip(!supported, 'This browser build has no service worker support')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) {
      await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }))
    }
  })
  const cached = await page.evaluate(async () => {
    const names = await caches.keys()
    const cache = await caches.open(names.find(name => name.startsWith('flare-and-tell-'))!)
    return (await cache.keys()).map(request => new URL(request.url).pathname)
  })
  // Only build files are cached: no query strings, no journal data, no worker script.
  expect(cached).toContain('/')
  expect(cached.some(path => path.includes('pdfExport'))).toBe(true)
  expect(cached.every(path => path === '/' || /^\/(assets|icons|licenses)\/|^\/manifest\.webmanifest$/.test(path))).toBe(true)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Newly diagnosed')
  await page.getByRole('navigation').getByRole('link', { name: 'My Timeline' }).click()
  await page.getByLabel('Product name').fill('Fictional offline cream')
  await page.getByLabel('Date', { exact: true }).fill('2026-07-01')
  await page.getByRole('button', { name: 'Save product update' }).click()
  await expect(page.getByRole('status')).toHaveText('Product update saved.')
  await page.getByRole('navigation').getByRole('link', { name: 'Visit Prep' }).click()
  expect(await downloadedText(page, info)).toContain('Fictional offline cream')
  test.info().annotations.push({ type: 'browser', description: browserName })
})
