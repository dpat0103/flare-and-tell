import { expect, test, type Page } from '@playwright/test'

const pages = ['check', 'my-products', 'my-list', 'backup', 'about']

async function saveProduct(page: Page) {
  await page.goto('/#check')
  await page.getByLabel('Or type the ingredient list').fill('Water, Glycerin, Methylchloroisothiazolinone')
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await page.getByRole('button', { name: 'Save to My products' }).click()
  await page.getByLabel('Product name').fill('Calmleaf Daily Cream')
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(page.getByText('Saved Calmleaf Daily Cream.')).toBeVisible()
}

test('keeps the three pages at the bottom of a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await saveProduct(page)
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  for (const name of ['Check', 'My products', 'My list']) {
    const box = (await nav.getByRole('link', { name }).boundingBox())!
    expect(box.y).toBeGreaterThan(844 - 90)
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  }
  // A product belongs to My products.
  await expect(nav.getByRole('link', { name: 'My products' })).toHaveAttribute('aria-current', 'true')

  // Nothing at the end of the page, and nothing that takes focus, is hidden behind the bar.
  const bar = (await nav.boundingBox())!.y
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  const footer = (await page.getByRole('contentinfo').boundingBox())!
  expect(footer.y + footer.height).toBeLessThanOrEqual(bar + 1)
  await page.evaluate(() => window.scrollTo(0, 0))
  const last = page.getByRole('button', { name: 'Copy the list' })
  await last.focus()
  const box = (await last.boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(bar)
})

test('keeps the pages at the top of a wide or short window', async ({ page }) => {
  for (const size of [{ width: 1100, height: 800 }, { width: 600, height: 340 }]) {
    await page.setViewportSize(size)
    await page.goto('/#check')
    const box = (await page.getByRole('navigation').getByRole('link', { name: 'My list' }).boundingBox())!
    expect(box.y).toBeLessThan(120)
  }
})

test('fits a narrow screen with text at twice its size', async ({ page }) => {
  await saveProduct(page)
  const product = new URL((await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).getAttribute('href'))!, page.url()).hash.slice(1)
  await page.setViewportSize({ width: 320, height: 700 })
  for (const link of [...pages, product]) {
    await page.goto('/#' + link)
    await page.addStyleTag({ content: ':root { font-size: 200% !important; }' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth), link).toBeLessThanOrEqual(320)
  }
})
