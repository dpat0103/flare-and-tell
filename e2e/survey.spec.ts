import { expect, test } from '@playwright/test'
import { localOnly } from './localOnly'
import { percent, scale, survey } from '../src/survey'

test('reads the same NHIS values in bars, prose and age rows without external requests', async ({ page }) => {
  const verify = await localOnly(page)
  await page.setViewportSize({ width: 320, height: 760 })
  await page.goto('/#explore')
  await page.getByRole('button', { name: 'Eczema in numbers' }).press('Enter')
  const panel = page.getByRole('region', { name: 'Diagnosed eczema' })
  await expect(panel).toContainText('7.7% of U.S. adults and 12.7% of children')
  await expect(panel.locator('.bar-axis span')).toHaveText(['0%', '5%', '10%', '15%'])
  await panel.locator('summary').press('Enter')
  for (const [index, group] of survey.groups.entries()) {
    const bar = panel.locator('.bar-track').nth(index)
    const ratio = await bar.evaluate(el => el.firstElementChild!.getBoundingClientRect().width / el.getBoundingClientRect().width)
    expect(ratio).toBeCloseTo(group.total.estimate / scale, 2)
    await expect(panel.locator('.bar-label strong').nth(index)).toHaveText(percent(group.total.estimate))
    await expect(panel.getByRole('link').nth(index)).toHaveAttribute('href', group.url)
    for (const row of [group.total, ...group.ages]) {
      const tr = panel.getByRole('rowheader', { name: row.age, exact: true }).locator('..')
      await expect(tr.getByRole('cell')).toHaveText([percent(row.estimate), percent(row.low) + '–' + percent(row.high)])
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.getByRole('button', { name: 'All topics' }).click()
  await expect(panel).toHaveCount(0)
  verify()
})
