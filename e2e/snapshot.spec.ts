import { expect, test } from '@playwright/test'
import { makeBackup } from '../src/backup'
import { demoJournal } from '../src/demo'
import { downloadedText } from './downloadedText'
import { localOnly } from './localOnly'

test('downloads only explicitly selected product summaries outside the timeline window', async ({ page }, info) => {
  const verify = await localOnly(page)
  await page.setViewportSize({ width: 320, height: 740 })
  const fixture = {
    ...demoJournal,
    products: [...demoJournal.products, { id: 'wash', name: 'Fictional excluded wash' }],
    events: [...demoJournal.events.map(event => ({ ...event, notes: 'Private fictional note' })),
      { ...demoJournal.events[0]!, id: 'wash-start', productId: 'wash' }],
  }
  await page.goto('/#my-data')
  await page.getByLabel('Backup file').setInputFiles({
    name: 'fictional-v1.json', mimeType: 'application/json', buffer: Buffer.from(makeBackup(fixture)),
  })
  await page.getByText('Replace my journal').click()
  await expect(page.getByText('Backup restored.')).toBeVisible()
  await page.getByRole('navigation').getByText('Visit Prep').click()
  const preview = page.getByRole('article')
  await expect(preview).not.toContainText('Product use snapshot')
  await page.getByLabel('From', { exact: true }).fill('2026-12-01')
  await page.getByLabel(/Which changes/).uncheck()
  const download = page.getByRole('button', { name: 'Download PDF' })
  await expect(download).toBeDisabled()
  const products = page.getByRole('group', { name: 'Product use snapshot', exact: true })
  const excluded = products.getByLabel(/excluded wash/)
  const selected = products.getByLabel(/Meadow Hand Cream/)
  await expect(selected).not.toBeChecked()
  await excluded.check()
  await selected.press('Space')
  await excluded.uncheck()
  await expect(preview).toContainText('Meadow Hand Cream')
  await expect(preview).toContainText('Unclear')
  await expect(preview).not.toContainText('excluded wash')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  const pdf = await downloadedText(page, info)
  expect(pdf).toContain('Product use snapshot')
  expect(pdf).toContain('Meadow Hand Cream')
  expect(pdf).toContain('Unclear')
  expect(pdf).not.toMatch(/excluded wash|Private fictional note|Which changes|Started|Stopped/)
  await page.reload()
  await expect(selected).not.toBeChecked()
  await expect(preview).not.toContainText('Product use snapshot')
  verify()
})
