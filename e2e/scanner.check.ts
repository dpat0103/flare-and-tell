import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const label = ['INGREDIENTS: WATER, GLYCERIN,', 'LANOLIN, FRAGRANCE.']

async function chooseFictionalPhoto(page: Page) {
  const png = await page.evaluate(lines => {
    const canvas = document.createElement('canvas')
    canvas.width = 820
    canvas.height = 200
    const drawing = canvas.getContext('2d')!
    drawing.fillStyle = '#fff'
    drawing.fillRect(0, 0, canvas.width, canvas.height)
    drawing.fillStyle = '#111'
    drawing.font = '40px Arial'
    lines.forEach((line, index) => drawing.fillText(line, 24, 75 + 58 * index))
    return canvas.toDataURL('image/png').split(',')[1]!
  }, label)
  await page.getByLabel('Choose a photo').setInputFiles({
    name: 'fictional-ingredients.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64'),
  })
}

test.beforeEach(async ({ page }) => {
  if (process.env.SCANNER_DEMO_URL) {
    await page.goto('/')
    await expect(page.getByRole('link', { name: 'Scan a label' })).toHaveCount(0)
    await page.getByRole('link', { name: 'Try the fictional demo' }).click()
    await page.getByRole('link', { name: 'Scan a label' }).click()
    await expect(page.getByRole('link', { name: 'Back to the fictional demo' })).toBeVisible()
    return
  }
  await page.goto('/scanner-prototype.html')
})

test('reads a synthetic photo locally and checks confirmed terms', async ({ page, context }) => {
  const requests: string[] = []
  const failed: string[] = []
  const origin = new URL(page.url()).origin
  context.on('request', request => {
    const url = new URL(request.url())
    if (url.origin !== origin || request.method() !== 'GET' || url.search) {
      failed.push(request.method() + ' ' + url.origin)
    }
    requests.push(url.pathname)
  })
  await chooseFictionalPhoto(page)
  await expect(page.getByRole('status')).toContainText('Compare the text', { timeout: 20_000 })
  const panel = page.getByLabel('Ingredient list', { exact: true })
  await expect(panel).toHaveValue(label.join('\n'), { timeout: 2000 })
  await page.getByLabel('Enter exact label names').fill('Lanolin\nLimonene')
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await expect(page.getByRole('status')).toContainText('Incomplete panel')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'LANOLIN' })).toContainText('Watch term found')
  await expect(page.getByRole('listitem').filter({ hasText: 'FRAGRANCE' })).toHaveText('FRAGRANCE')
  expect(requests).toContain('/ocr/worker.min.js')
  expect(failed).toEqual([])
  await page.reload()
  await expect(panel).toBeEmpty()
  await expect(page.getByLabel('Enter exact label names')).toBeEmpty()
  await expect(page.getByRole('img')).toHaveCount(0)
})

test('uses manual entry when the photo cannot be decoded', async ({ page }) => {
  await page.getByLabel('Choose a photo').setInputFiles({
    name: 'invalid.png', mimeType: 'image/png', buffer: Buffer.from('invalid image'),
  })
  await expect(page.getByRole('status')).toContainText('could not be read')
  await page.getByLabel('Ingredient list', { exact: true }).fill('Water, Fragrance')
  await page.getByLabel('Enter exact label names').fill('Lanolin')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await expect(page.getByText('No watch terms found in the text you confirmed.')).toBeVisible()
  await page.getByRole('button', { name: 'Clear session' }).click()
  await expect(page.getByLabel('Ingredient list', { exact: true })).toBeEmpty()
})

test('keeps manual entry available after canceling OCR', async ({ page }) => {
  let finishLoading = () => {}
  const paused = new Promise<void>(resolve => { finishLoading = resolve })
  await page.route('**/assets/ocr-*.js', async route => {
    await paused
    await route.continue()
  })
  try {
    await chooseFictionalPhoto(page)
    await page.getByRole('button', { name: 'Cancel scan' }).click()
    await expect(page.getByRole('img')).toHaveCount(0)
    const panel = page.getByLabel('Ingredient list', { exact: true })
    await panel.fill('Water, Glycerin')
    finishLoading()
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Check ingredients' }).click()
    await expect(page.getByRole('listitem')).toHaveText(['Water', 'Glycerin'])
  } finally {
    finishLoading()
  }
})
