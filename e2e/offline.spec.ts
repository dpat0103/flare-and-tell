import { expect, test } from '@playwright/test'

test.use({ serviceWorkers: 'allow' })

test('opens and works offline after one online visit', async ({ page, context }) => {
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
    return (await cache.keys()).map(request => request.url.slice(location.origin.length))
  })
  // Only build files are cached: no query strings, no label data, no worker script.
  expect(cached).toContain('/')
  expect(cached.every(path => path === '/' || /^\/(assets|icons)\/[\w.-]+$|^\/manifest\.webmanifest$/.test(path))).toBe(true)

  await context.setOffline(true)
  await page.reload()
  await page.getByLabel('Or type the ingredient list').fill('Water, Glycerin, Lanolin')
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await expect(page.getByRole('heading', { name: '3 ingredients', exact: true })).toBeVisible()
})
