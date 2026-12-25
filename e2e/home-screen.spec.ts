import { expect, test } from '@playwright/test'

test('serves home-screen metadata, branded icons, and phone setup instructions', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/')

  const manifestLink = page.locator('link[rel="manifest"]')
  await expect(manifestLink).toHaveAttribute('href', '/manifest.webmanifest')
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Flare & Tell')
  const appleIcon = page.locator('link[rel="apple-touch-icon"]')
  await expect(appleIcon).toHaveAttribute('sizes', '180x180')
  await expect(appleIcon).toHaveAttribute('href', '/icons/apple-touch-icon.png')

  const manifestResponse = await page.request.get('/manifest.webmanifest')
  expect(manifestResponse.ok()).toBe(true)
  expect(manifestResponse.headers()['content-type']).toMatch(/application\/(manifest\+)?json/)
  const manifest = await manifestResponse.json()
  expect(manifest).toMatchObject({
    id: '/', start_url: '/', scope: '/', display: 'standalone', name: 'Flare & Tell', short_name: 'Flare & Tell',
    icons: [
      expect.objectContaining({ sizes: '192x192', type: 'image/png', purpose: 'any' }),
      expect.objectContaining({ sizes: '512x512', type: 'image/png', purpose: 'any' }),
      expect.objectContaining({ sizes: '512x512', type: 'image/png', purpose: 'maskable' }),
    ],
  })

  const icons: { src: string; sizes: string }[] = [
    ...manifest.icons,
    { src: '/icons/apple-touch-icon.png', sizes: '180x180' },
  ]
  for (const { src, sizes } of icons) {
    expect(src).toMatch(/^\/icons\/[\w.-]+\.png$/)
    const response = await page.request.get(src)
    expect(response.ok()).toBe(true)
    expect(response.headers()['content-type']).toMatch(/^image\/png\b/)
    const png = await response.body()
    expect(png.subarray(12, 16).toString('ascii')).toBe('IHDR')
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(sizes)
  }

  const setup = page.getByRole('contentinfo').locator('summary')
  await expect(setup).toHaveText('Add to home screen')
  await setup.press('Enter')
  await expect(page.getByText('iPhone Safari', { exact: true })).toBeVisible()
  await expect(page.getByText('Android Chrome', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
