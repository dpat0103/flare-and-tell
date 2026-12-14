import { expect, test } from '@playwright/test'
import { downloadedText } from './downloadedText'
import { localOnly } from './localOnly'

test('serves home-screen metadata, branded icons, and phone setup instructions', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/#visit-prep')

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
  await expect(page.getByText('If the icon opens an empty journal', { exact: false })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('opens Start Here at the launch URL and can restore a journal in separate storage', async ({ page, browser, baseURL }, info) => {
  const verify = await localOnly(page)
  const question = 'What should I bring to my fictional follow-up?'
  await page.goto('/')
  const manifest = await (await page.request.get('/manifest.webmanifest')).json()
  const startUrl: string = manifest.start_url
  const saveQuestion = page.getByRole('textbox', { name: 'Your question' })
  await saveQuestion.fill(question)
  await page.getByRole('button', { name: 'Save question' }).click()
  await expect(page.getByText('Question saved.', { exact: true })).toBeVisible()

  await page.getByRole('navigation').getByText('My Data').click()
  const pendingBackup = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download JSON backup' }).click()
  const backup = info.outputPath('fictional-backup.json')
  await (await pendingBackup).saveAs(backup)

  await page.goto(startUrl)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Newly diagnosed.*with eczema/)
  await page.getByRole('navigation').getByText('Visit Prep').click()
  await page.reload()
  await expect(page.getByRole('article')).toContainText(question)
  verify()

  const separate = await browser.newContext({
    baseURL,
    viewport: page.viewportSize() ?? undefined,
    isMobile: info.project.use.isMobile,
    hasTouch: info.project.use.hasTouch,
  })
  try {
    const freshLaunch = await separate.newPage()
    const verifySeparate = await localOnly(freshLaunch)
    await freshLaunch.goto(startUrl)
    await expect(freshLaunch.getByRole('heading', { level: 1 })).toHaveText(/Newly diagnosed.*with eczema/)
    await freshLaunch.getByRole('navigation').getByText('Visit Prep').click()
    await expect(freshLaunch.getByRole('link', { name: 'Write a question in Start Here' })).toBeVisible()

    await freshLaunch.getByRole('navigation').getByText('My Data').click()
    await freshLaunch.getByLabel('Backup file').setInputFiles(backup)
    await freshLaunch.getByRole('button', { name: 'Replace my journal' }).click()
    await expect(freshLaunch.getByText('Backup restored.')).toBeVisible()
    await freshLaunch.getByRole('navigation').getByText('Visit Prep').click()
    await freshLaunch.reload()
    await expect(freshLaunch.getByRole('article')).toContainText(question)
    expect(await downloadedText(freshLaunch, info)).toContain(question)
    verifySeparate()
  } finally {
    await separate.close()
  }
})
