import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { localOnly } from './localOnly'
import { withDeployedHeaders } from './securityHeaders'
const panel = [
  'Calmleaf Daily Cream',
  'INGREDIENTS: Water (Aqua), Glycerin, Cetearyl Alcohol, Methyl-',
  'paraben, Fragrance (Parfum), May contain: CI 77491.',
  'Directions: Apply twice daily.',
].join('\n')

// A bundled font, so the test label reads the same on every machine.
const font = readFileSync('e2e/fixtures/NotoSans-Regular.ttf').toString('base64')

// Renders HTML on a separate page and returns it as a JPEG, as a phone camera would hand
// over a photo. A separate page keeps the screenshot's own styles off the app under test.
async function photoOf(page: Page, html: string) {
  const scratch = await page.context().newPage()
  await scratch.setViewportSize({ width: 1200, height: 520 })
  await scratch.setContent(`<style>@font-face { font-family: Label; src: url(data:font/ttf;base64,${font}) }</style>
    <body style="margin:0;background:#7d6f5d;display:grid;place-items:center;height:100vh">${html}</body>`)
  await scratch.evaluate(() => document.fonts.ready)
  const photo = await scratch.screenshot({ type: 'jpeg', quality: 85 })
  await scratch.close()
  return photo
}

const fictionalLabel = `
  <div style="width:1000px;padding:32px;background:#fbfaf7;color:#1f1f1f;font:26px Label;line-height:1.35">
    <b style="font-size:34px">Brightfield Body Lotion</b>
    <p>INGREDIENTS: Aqua, Isopropyl Palmitate, Glyceryl Stearate, PEG-100 Stearate, Lanolin, Parfum (Fragrance), Limonene, Citric Acid.</p>
    <p>Directions: Massage into skin after bathing.</p>
  </div>`

async function choosePhoto(page: Page, name: string, buffer: Buffer) {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose a photo' }).first().click()
  await (await chooser).setFiles({ name, mimeType: 'image/jpeg', buffer })
}

test('turns a typed ingredient panel into an editable list without saving it', async ({ page }) => {
  const noOtherRequests = await localOnly(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Check a label', level: 1 })).toBeVisible()
  await expect(page.getByText('not food or drug allergies')).toBeVisible()

  const box = page.getByLabel('Or type the ingredient list')
  await box.fill('Calmleaf Daily Cream')
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await expect(page.getByRole('alert')).toContainText('No ingredient list was found')
  await expect(box).toHaveAttribute('aria-invalid', 'true')

  await box.fill(panel)
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toBeFocused()
  await expect(page.getByRole('heading', { name: '6 ingredients', exact: true })).toBeVisible()
  const items = page.locator('.ingredient-list').getByRole('listitem')
  await expect(items).toHaveText([
    /Water \(Aqua\)/, /Glycerin/, /Cetearyl Alcohol/, /Methylparaben/, /Fragrance \(Parfum\)/, /CI 77491.*May contain/,
  ])
  await expect(page.getByRole('list', { name: 'Common allergens' })).toContainText('Methylparaben')
  // Typed text is taken as written, so nothing is marked for checking.
  await expect(page.locator('.ingredient-list').getByText('Check', { exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Edit Glycerin' }).click()
  await expect(page.getByLabel('Ingredient name')).toBeFocused()
  await page.getByLabel('Ingredient name').fill('Glycerine')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Remove Cetearyl Alcohol' }).click()
  await page.getByLabel('Add a missing ingredient').fill('Lanolin')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(items).toHaveText([/Water \(Aqua\)/, /Glycerine/, /Methylparaben/, /Fragrance \(Parfum\)/, /CI 77491/, /Lanolin/])

  // Nothing entered here is kept: a reload starts empty.
  await page.reload()
  await expect(page.getByLabel('Or type the ingredient list')).toHaveValue('')
  noOtherRequests()
})

test('keeps numbered names whole and says when active ingredients were not read', async ({ page }) => {
  const noOtherRequests = await localOnly(page)
  await page.goto('/')
  await page.getByLabel('Or type the ingredient list').fill([
    'Active ingredient: Pramoxine Hydrochloride 1%',
    'Inactive ingredients: Water (and) Glycerin, 2-Bromo-2-Nitropropane-1,',
    '3-Diol, Petrolatum',
  ].join('\n'))
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toBeFocused()
  await expect(page.getByRole('heading', { name: '4 ingredients', exact: true })).toBeVisible()
  await expect(page.locator('.ingredient-list').getByRole('listitem')).toHaveText([/Water/, /Glycerin/, /2-Bromo-2-Nitropropane-1,3-Diol/, /Petrolatum/])
  await expect(page.getByText('The active ingredients of this product are not in this list yet')).toBeVisible()

  // Both lists in and confirmed: now the label is fully checked.
  const confirm = page.getByRole('button', { name: 'Yes, the list is complete' })
  await expect(confirm).toBeDisabled()
  await expect(page.getByLabel('Active ingredients on the package')).toHaveValue('Pramoxine Hydrochloride 1%')
  await page.getByRole('button', { name: 'Add to the list' }).click()
  await expect(page.getByRole('heading', { name: '5 ingredients', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Remove 2-Bromo-2-Nitropropane-1,3-Diol' }).click()
  await confirm.click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('No match found')
  await expect(page.getByRole('heading', { level: 2 })).toBeFocused()
  noOtherRequests()
})

test('reads a label photo on the device under the deployed security policy', async ({ page }) => {
  test.slow()
  const violations = await withDeployedHeaders(page)
  const noOtherRequests = await localOnly(page)
  // Counts the reader's files on their way through the guard above, which shows that the
  // worker's own requests are guarded too. A policy violation inside the worker is not
  // reported to the page, but it stops the reader, which this test would notice.
  const readerFiles: string[] = []
  await page.route(/\.(onnx|wasm)$/, route => {
    readerFiles.push(new URL(route.request().url()).pathname)
    return route.fallback()
  })
  const photo = await photoOf(page, fictionalLabel)
  const noText = await photoOf(page, '')
  await page.goto('/')

  await choosePhoto(page, 'label.jpg', photo)
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await expect(page.getByRole('img', { name: 'The photo being read' })).toBeVisible()

  await expect(page.getByRole('heading', { level: 2 })).toBeFocused({ timeout: 60_000 })
  await expect(page.getByRole('heading', { name: '8 ingredients', exact: true })).toBeVisible()
  // Real reading on a rendered label: check the list's shape and a few distinctive names
  // rather than every letter, which a browser's text rendering could nudge.
  const items = page.locator('.ingredient-list').getByRole('listitem')
  await expect(items.first()).toContainText('Aqua')
  await expect(items.nth(3)).toContainText('PEG-100')
  await expect(items.nth(5)).toContainText('(Fragrance)')
  await expect(items.last()).toContainText('Citric')
  await page.getByText('Show all the text that was read').click()
  await expect(page.locator('pre')).toContainText('Directions: Massage into skin after bathing.')

  // A second photo reuses the loaded reader.
  await page.getByRole('button', { name: 'Scan another label' }).click()
  await expect(page.getByRole('heading', { name: 'Check a label', level: 1 })).toBeFocused()
  await choosePhoto(page, 'blank.jpg', noText)
  await expect(page.getByRole('heading', { name: 'No ingredient list found' })).toBeFocused({ timeout: 60_000 })

  expect(readerFiles.filter(path => path.endsWith('.onnx'))).toHaveLength(2)
  expect(readerFiles.filter(path => path.endsWith('.wasm'))).toHaveLength(1)
  expect(violations).toEqual([])
  noOtherRequests()
})

test('says when the reader cannot download and reads the same photo on retry', async ({ page }) => {
  test.slow()
  const noOtherRequests = await localOnly(page)
  let offline = true
  await page.route(/\.onnx$/, route => (offline ? route.abort('internetdisconnected') : route.fallback()))
  const photo = await photoOf(page, fictionalLabel)
  await page.goto('/')

  await choosePhoto(page, 'label.jpg', photo)
  await expect(page.getByRole('heading', { name: 'The reader could not be downloaded' })).toBeFocused({ timeout: 60_000 })
  offline = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toBeFocused({ timeout: 60_000 })
  await expect(page.getByRole('heading', { name: '8 ingredients', exact: true })).toBeVisible()
  noOtherRequests()
})

test('cancels a scan and explains a file that is not a photo', async ({ page }) => {
  const noOtherRequests = await localOnly(page)
  const photo = await photoOf(page, fictionalLabel)
  await page.goto('/')

  await choosePhoto(page, 'label.jpg', photo)
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('heading', { name: 'Check a label', level: 1 })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Take a photo' })).toBeVisible()

  await choosePhoto(page, 'notes.jpg', Buffer.from('not an image'))
  await expect(page.getByRole('heading', { name: 'That file could not be opened' })).toBeFocused()
  await expect(page.getByRole('img')).toHaveCount(0)
  await page.getByRole('button', { name: 'Type the list instead' }).click()
  await expect(page.getByLabel('Or type the ingredient list')).toBeFocused()
  noOtherRequests()
})
