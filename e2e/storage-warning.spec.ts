import { expect, test, type Page } from '@playwright/test'
import { localOnly } from './localOnly'

// Neither test browser reports `standalone` the way an iPhone does.
async function device(page: Page, standalone: boolean | undefined, maxTouchPoints: number) {
  await page.addInitScript(([standalone, maxTouchPoints]) => {
    if (standalone === undefined) Reflect.deleteProperty(Navigator.prototype, 'standalone')
    else Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => standalone })
    Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { configurable: true, get: () => maxTouchPoints })
  }, [standalone, maxTouchPoints] as const)
}

const warning = (page: Page) => page.getByRole('region', { name: 'This browser may delete what you saved' })
const open = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name }).click()

async function addTerm(page: Page) {
  await page.goto('/#my-list')
  await page.getByLabel('Your own term').fill('Shea Butter')
  await page.getByRole('button', { name: 'Add term' }).click()
  await expect(page.getByText('Added Shea Butter.')).toBeVisible()
}

async function saveProduct(page: Page) {
  await page.goto('/#check')
  await page.getByLabel('Or type the ingredient list').fill('Water, Glycerin')
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await page.getByRole('button', { name: 'Save to My products' }).click()
  await page.getByLabel('Product name').fill('Calmleaf Daily Cream')
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(page.getByText('Saved Calmleaf Daily Cream.')).toBeVisible()
}

test('warns in an iPhone browser once something is saved, and leads to a backup', async ({ page }) => {
  const noOtherRequests = await localOnly(page)
  await device(page, false, 5)
  await page.goto('/#my-list')
  await expect(page.getByText('Nothing yet.')).toBeVisible()
  await expect(warning(page)).toHaveCount(0)
  await open(page, 'My products')
  await expect(page.getByText('Nothing saved yet.')).toBeVisible()
  await expect(warning(page)).toHaveCount(0)

  // Each page warns about both, since either can be lost.
  await saveProduct(page)
  await expect(warning(page)).toBeVisible()
  await expect(page.getByText('No backup download is recorded here.')).toBeVisible()
  await open(page, 'My list')
  await expect(warning(page)).toBeVisible()
  await warning(page).getByText('How to keep it').click()
  await expect(warning(page).getByRole('listitem')).toHaveCount(3)

  await warning(page).getByRole('link', { name: 'Download a backup' }).click()
  await expect(page.getByText('No backup download is recorded here.')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download backup' }).click()
  await download
  await expect(page.getByText('Last backup download from this browser:')).toBeVisible()
  await open(page, 'My products')
  await page.reload()
  await expect(page.getByText('Last backup download from this browser:')).toBeVisible()
  noOtherRequests()
})

test('warns when only the list has something in it', async ({ page }) => {
  await device(page, false, 5)
  await addTerm(page)
  await expect(warning(page)).toBeVisible()
  await open(page, 'My products')
  await expect(warning(page)).toBeVisible()
  await expect(page.getByText('No backup download is recorded here.')).toBeVisible()
})

test('does not push the list down when the first thing is added', async ({ page }) => {
  await device(page, false, 5)
  await page.goto('/#my-list')
  const heading = page.getByRole('heading', { name: 'On your list' })
  await expect(heading).toBeVisible()
  const top = () => heading.evaluate(element => element.getBoundingClientRect().top + window.scrollY)
  const before = await top()
  await page.getByLabel('Search the catalog').fill('lanolin')
  await page.getByRole('button', { name: 'Add Lanolin', exact: true }).click()
  await expect(warning(page)).toBeVisible()
  // The "Added" message takes one line. The notice is far taller.
  expect(await top() - before).toBeLessThan(60)
  // It is the first thing on the page from the next visit on.
  await page.reload()
  await expect(warning(page)).toBeVisible()
  expect(await top() - before).toBeGreaterThan(100)
})

for (const [name, standalone, touch] of [['the home screen app', true, 5], ['Safari on a Mac', false, 0], ['an Android phone', undefined, 5]] as const) {
  test(`does not warn in ${name}`, async ({ page }) => {
    await device(page, standalone, touch)
    await addTerm(page)
    await expect(warning(page)).toHaveCount(0)
    await saveProduct(page)
    await expect(warning(page)).toHaveCount(0)
  })
}

test('fits a narrow screen with text at twice its size', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await device(page, false, 5)
  await addTerm(page)
  await page.addStyleTag({ content: ':root { font-size: 200% !important; }' })
  await warning(page).getByText('How to keep it').click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('warns when only a reaction is saved', async ({ page }) => {
  await device(page, false, 5)
  await page.goto('/#reactions')
  await page.getByRole('button', { name: 'Add a reaction or flare' }).click()
  await page.getByLabel('Started', { exact: true }).fill('2026-03-04')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Reaction saved.')).toBeVisible()
  await open(page, 'My products')
  await expect(warning(page)).toBeVisible()
})
