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

test('backs the list up and restores it only after confirmation', async ({ page }, info) => {
  await page.goto('/#my-list')
  await page.getByLabel('Your own term').fill('Shea Butter')
  await page.getByRole('button', { name: 'Add term' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download my list' }).click()
  const file = info.outputPath('fictional-list.json')
  await (await download).saveAs(file)

  await page.getByRole('button', { name: 'Remove Shea Butter' }).click()
  await page.getByLabel('Restore from a file').setInputFiles(file)
  await expect(page.getByRole('button', { name: 'Remove Shea Butter' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Replace my list' }).click()
  await expect(page.getByText('List restored.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Shea Butter' })).toBeVisible()

  await page.getByLabel('Restore from a file').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(page.getByText('That file is not a list backup.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Shea Butter' })).toBeVisible()
})
