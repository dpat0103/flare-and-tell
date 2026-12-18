import { expect, test } from '@playwright/test'
import { localOnly } from './localOnly'

const panel = [
  'Calmleaf Daily Cream',
  'INGREDIENTS: Water (Aqua), Glycerin, Cetearyl Alcohol, Methyl-',
  'paraben, Fragrance (Parfum), May contain: CI 77491.',
  'Directions: Apply twice daily.',
].join('\n')

test('turns a pasted ingredient panel into an editable list without saving it', async ({ page }) => {
  const noOtherRequests = await localOnly(page)
  await page.goto('/')
  await page.getByRole('navigation').getByRole('link', { name: 'Scan a Label' }).click()
  await expect(page.getByRole('heading', { name: 'Scan a label', level: 1 })).toBeVisible()

  await page.getByLabel('Ingredient list').fill('Calmleaf Daily Cream')
  await page.getByRole('button', { name: 'Make the list' }).click()
  await expect(page.getByRole('alert')).toContainText('No ingredient list was found')
  await expect(page.getByLabel('Ingredient list')).toHaveAttribute('aria-invalid', 'true')

  await page.getByLabel('Ingredient list').fill(panel)
  await page.getByRole('button', { name: 'Make the list' }).click()
  await expect(page.getByRole('heading', { name: '6 ingredients' })).toBeFocused()
  const items = page.getByRole('listitem')
  await expect(items).toHaveText([
    /Water \(Aqua\)/, /Glycerin/, /Cetearyl Alcohol/, /Methylparaben/, /Fragrance \(Parfum\)/, /CI 77491.*May contain/,
  ])

  await page.getByRole('button', { name: 'Edit Glycerin' }).click()
  await expect(page.getByLabel('Ingredient name')).toBeFocused()
  await page.getByLabel('Ingredient name').fill('Glycerine')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Remove Cetearyl Alcohol' }).click()
  await page.getByLabel('Add a missing ingredient').fill('Lanolin')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('heading', { name: '6 ingredients' })).toBeVisible()
  await expect(items).toHaveText([/Water \(Aqua\)/, /Glycerine/, /Methylparaben/, /Fragrance \(Parfum\)/, /CI 77491/, /Lanolin/])

  // Nothing typed here is kept: a reload starts with an empty box.
  await page.reload()
  await expect(page.getByLabel('Ingredient list')).toHaveValue('')
  noOtherRequests()
})
