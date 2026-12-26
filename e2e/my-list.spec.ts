import { expect, test } from '@playwright/test'
import { localOnly } from './localOnly'

test('keeps a personal list over a reload and checks labels against it', async ({ page }) => {
  const noOtherRequests = await localOnly(page)
  await page.goto('/#my-list')
  await page.getByLabel('Search ingredients').fill('wool')
  await page.getByRole('button', { name: 'Add Lanolin', exact: true }).click()
  await expect(page.getByText('Added Lanolin.')).toBeVisible()
  await page.getByLabel('Your own term').fill('Shea Butter')
  await page.getByRole('button', { name: 'Add term' }).click()
  await page.getByLabel('Search ingredients').fill('parfum')
  await page.getByRole('button', { name: 'I tolerate Fragrance' }).click()
  await expect(page.getByText('Fragrance will not be flagged.')).toBeVisible()

  await page.reload()
  await expect(page.getByRole('button', { name: 'Remove Lanolin' })).toBeVisible()
  await page.getByRole('navigation').getByRole('link', { name: 'Check' }).click()
  await page.getByLabel('Or type the ingredient list').fill('Parfum, Butyrospermum Parkii (Shea Butter), Lanolin')
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('2 matches in 3 ingredients')
  const matches = page.getByRole('list', { name: 'Matches' })
  await expect(matches.getByRole('listitem')).toHaveText([/Shea Butter.*Your term/, /Lanolin.*Your list/])

  await page.getByRole('navigation').getByRole('link', { name: 'My list' }).click()
  await page.getByRole('button', { name: 'Check Fragrance again' }).click()
  await page.getByRole('button', { name: 'Remove Lanolin' }).click()
  await expect(page.getByRole('button', { name: 'Remove Lanolin' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'On your list' })).toBeFocused()
  noOtherRequests()
})

test('keeps two open tabs on the same list', async ({ page, context }) => {
  await page.goto('/#check')
  await page.getByLabel('Or type the ingredient list').fill('Water, Lanolin, Shea Butter')
  await page.getByRole('button', { name: 'Check ingredients' }).click()

  const other = await context.newPage()
  await other.goto('/#my-list')
  await other.getByLabel('Your own term').fill('Shea Butter')
  await other.getByRole('button', { name: 'Add term' }).click()
  await expect(other.getByText('Added Shea Butter.')).toBeVisible()

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('2 matches in 3 ingredients')
})
