import { expect, test } from '@playwright/test'
import { makeBackup } from '../src/backup'
import { demoJournal } from '../src/demo'
import { downloadedText } from './downloadedText'
import { localOnly } from './localOnly'

test('reorders selected visit questions in the preview and downloaded PDF', async ({ page }, info) => {
  const verify = await localOnly(page)
  await page.setViewportSize({ width: 320, height: 740 })
  const newest = 'Could we discuss fictional hand care?'
  const omitted = 'Could we review a fictional note I am keeping private?'
  const middle = 'What would help me prepare for a fictional follow-up?'
  const priority = 'What should I bring to the fictional visit?'
  const journal = {
    ...demoJournal,
    questions: [
      { id: 'middle', text: middle, editedAt: '2026-11-12T12:00:00.000Z' },
      { id: 'priority', text: priority, editedAt: '2026-11-11T12:00:00.000Z' },
      { id: 'newest', text: newest, editedAt: '2026-11-14T12:00:00.000Z' },
      { id: 'omitted', text: omitted, editedAt: '2026-11-13T12:00:00.000Z' },
    ],
  }

  await page.goto('/#visit-prep')
  const choices = page.getByRole('group', { name: 'Saved questions' })
  const moveButtons = choices.getByRole('button', { name: /^Move / })
  await expect(choices.getByRole('link', { name: 'Write a question in Start Here' })).toBeVisible()
  await expect(moveButtons).toHaveCount(0)

  await page.getByRole('navigation').getByText('My Data').click()
  await page.getByLabel('Backup file').setInputFiles({
    name: 'fictional-v1.json', mimeType: 'application/json', buffer: Buffer.from(makeBackup(journal)),
  })
  await page.getByText('Replace my journal').click()
  await expect(page.getByText('Backup restored.')).toBeVisible()
  await page.getByRole('navigation').getByText('Visit Prep').click()

  const previewQuestions = page.getByRole('article').locator('section').filter({
    has: page.getByRole('heading', { name: 'Questions for my clinician' }),
  }).getByRole('listitem')
  const omittedQuestion = choices.getByRole('checkbox', { name: omitted })
  const moveUp = choices.getByRole('button', { name: `Move up ${priority}` })
  const moveDown = choices.getByRole('button', { name: `Move down ${priority}` })

  await expect(previewQuestions).toHaveText([newest, omitted, middle, priority])
  await expect(moveDown).toBeDisabled()
  await omittedQuestion.uncheck()
  await moveUp.press('Enter')
  await expect(previewQuestions).toHaveText([newest, priority, middle])
  await expect(moveUp).toBeFocused()
  if (info.project.use.hasTouch) await moveUp.tap()
  else await moveUp.click()
  await expect(previewQuestions).toHaveText([priority, newest, middle])
  await expect(moveUp).toBeDisabled()
  await expect(moveDown).toBeFocused()
  await moveDown.press('Space')
  await expect(previewQuestions).toHaveText([newest, priority, middle])
  await moveUp.press('Enter')

  await page.getByLabel('From', { exact: true }).fill('2026-11-01')
  await omittedQuestion.check()
  await expect(previewQuestions).toHaveText([priority, omitted, newest, middle])
  await omittedQuestion.uncheck()
  await expect(previewQuestions).toHaveText([priority, newest, middle])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)

  const pdf = await downloadedText(page, info)
  expect(pdf).not.toContain(omitted)
  expect(pdf).toContain([priority, newest, middle].join(' '))

  await page.reload()
  await expect(previewQuestions).toHaveText([newest, omitted, middle, priority])
  await omittedQuestion.uncheck()
  await choices.getByRole('checkbox', { name: middle }).uncheck()
  await choices.getByRole('checkbox', { name: priority }).uncheck()
  await expect(previewQuestions).toHaveText([newest])
  await expect(moveButtons).toHaveCount(0)
  verify()
})
