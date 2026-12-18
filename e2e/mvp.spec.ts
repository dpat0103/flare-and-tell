import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { makeBackup } from '../src/backup'
import { demoJournal } from '../src/demo'

const go = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name, exact: true }).click()

test('edits a mixed timeline and downloads only selected visit records', async ({ page }, testInfo) => {
  await page.goto('/#my-timeline')
  const kind = page.getByLabel('Entry type', { exact: true })
  const entries = page.getByRole('region', { name: 'Timeline entries' })
  await kind.selectOption('environment')
  await page.getByLabel('What changed?').fill('Changed fictional work gloves')
  await page.getByLabel('Frequency').selectOption('recurring')
  await page.getByRole('radio', { name: 'Approximate month' }).check()
  await page.getByLabel('Month', { exact: true }).selectOption('02')
  await page.getByLabel('Year').fill('2026')
  await page.getByRole('button', { name: 'Save entry' }).click()
  const environment = entries.getByRole('listitem').filter({ hasText: 'Changed fictional work gloves' })
  await expect(environment).toContainText('February 2026 (approximate)')
  await environment.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('What changed?').fill('Changed gloves at the café')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(entries.getByText('Changed gloves at the café')).toBeVisible()

  await kind.selectOption('skin')
  await page.getByLabel('What did you notice?').fill('Fictional dry patch')
  await page.getByLabel('Body area').fill('Hands')
  await page.getByLabel('Effect on sleep').fill('Woke up once')
  await page.getByLabel('Date', { exact: true }).fill('2026-02-27')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(entries.getByText('Fictional dry patch')).toBeVisible()
  await page.getByLabel('What did you notice?').fill('Fictional entry to delete')
  await page.getByRole('radio', { name: 'Date unknown' }).check()
  await page.getByRole('button', { name: 'Save entry' }).click()
  const discarded = entries.getByRole('listitem').filter({ hasText: 'Fictional entry to delete' })
  await expect(discarded).toBeVisible()
  await discarded.getByRole('button', { name: 'Delete' }).click()
  await discarded.getByRole('button', { name: 'Yes, delete' }).click()
  await expect(discarded).toHaveCount(0)

  await page.reload()
  await expect(entries.getByText('Changed gloves at the café')).toBeVisible()
  await expect(discarded).toHaveCount(0)
  await page.getByLabel('Filter by entry type').selectOption('environment')
  await page.getByLabel('From', { exact: true }).fill('2026-02-26')
  await page.getByLabel('Through', { exact: true }).fill('2026-02-28')
  await expect(entries.getByText('Changed gloves at the café')).toBeVisible()
  await expect(entries.getByText('Fictional dry patch')).toHaveCount(0)

  await go(page, 'Visit Prep')
  await page.getByLabel('From', { exact: true }).fill('2026-02-26')
  await page.getByLabel('Through', { exact: true }).fill('2026-02-28')
  await page.getByRole('checkbox', { name: /Fictional dry patch/ }).uncheck()
  const preview = page.getByRole('article', { name: 'Visit summary preview' })
  await expect(preview.getByText('Changed gloves at the café')).toBeVisible()
  await expect(preview.getByText('Fictional dry patch')).toHaveCount(0)

  const transfers: { url: string; method: string; body: string | null }[] = []
  page.on('request', (request) => transfers.push({ url: request.url(), method: request.method(), body: request.postData() }))
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF' }).click()
  const prepared = page.getByRole('button', { name: 'Save prepared PDF' })
  await expect(page.getByRole('status').or(prepared)).toBeVisible()
  if (await prepared.isVisible()) await prepared.click()
  const download = await pending
  const path = testInfo.outputPath('selected-visit.pdf')
  await download.saveAs(path)
  expect((await readFile(path)).subarray(0, 5).toString()).toBe('%PDF-')
  expect(download.suggestedFilename()).toBe('flare-and-tell-visit-summary.pdf')
  const origin = new URL(page.url()).origin
  expect(transfers.every((request) =>
    request.url.startsWith(origin + '/assets/') && request.method === 'GET' && !request.body,
  )).toBe(true)
})

test('restores a full backup, rejects a corrupt one, and keeps demo writes separate', async ({ page }) => {
  const personal = { ...demoJournal, questions: [{ id: 'private-fixture', text: 'Fictional personal question', editedAt: '2026-11-16T12:00:00.000Z' }] }
  await page.goto('/#my-data')
  const file = page.getByLabel('Backup file')
  await file.setInputFiles({ name: 'fictional-backup.json', mimeType: 'application/json', buffer: Buffer.from(makeBackup(personal)) })
  await expect(page.getByRole('button', { name: 'Replace my journal' })).toBeVisible()
  await page.getByRole('button', { name: 'Replace my journal' }).click()
  await expect(page.getByText('Backup restored.')).toBeVisible()

  await file.setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from(makeBackup({ ...personal, products: [] })) })
  await expect(page.getByRole('alert')).toHaveText('A product entry refers to a missing product.')
  await expect(page.getByRole('button', { name: 'Replace my journal' })).toHaveCount(0)
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download JSON backup' }).click()
  const backup = await pending
  const path = await backup.path()
  expect(JSON.parse(await readFile(path, 'utf8')).journal.questions).toEqual(personal.questions)

  await page.goto('/#demo/start-here')
  await expect(page.getByText('Fictional demo', { exact: true })).toBeVisible()
  await page.getByLabel('Your question').fill('Fictional demo-only question')
  await page.getByRole('button', { name: 'Save question' }).click()
  await expect(page.getByText('Fictional demo-only question', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Reset demo' }).click()
  await expect(page.getByText('Fictional demo-only question', { exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Exit demo' }).click()
  await go(page, 'Visit Prep')
  const preview = page.getByRole('article', { name: 'Visit summary preview' })
  await expect(preview.getByText('Fictional personal question')).toBeVisible()
  await expect(preview.getByText('Fictional demo-only question')).toHaveCount(0)

  await go(page, 'My Data')
  await page.getByRole('button', { name: 'Clear personal data' }).click()
  await page.getByRole('button', { name: 'Cancel clear' }).click()
  await go(page, 'Visit Prep')
  await expect(preview.getByText('Fictional personal question')).toBeVisible()
  await go(page, 'My Data')
  await page.getByRole('button', { name: 'Clear personal data' }).click()
  await page.getByRole('button', { name: 'Confirm clear' }).click()
  await expect(page.getByText('Personal journal cleared.')).toBeVisible()
  await page.reload()
  await go(page, 'Visit Prep')
  await expect(preview.getByText('Fictional personal question')).toHaveCount(0)
})
