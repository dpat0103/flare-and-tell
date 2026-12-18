import { expect, test } from '@playwright/test'
import { downloadedText } from './downloadedText'
import { deployedHeaders, withDeployedHeaders } from './securityHeaders'

test('declares a strict policy for every page', () => {
  const headers = deployedHeaders()
  expect(headers['Content-Security-Policy']).toContain("default-src 'none'")
  expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'")
  for (const name of ['Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy']) {
    expect(headers[name], name).toBeTruthy()
  }
})

test('runs the core flow under the deployed headers without violations', async ({ page }, info) => {
  const violations = await withDeployedHeaders(page)
  const response = await page.goto('/')
  expect(response?.headers()['content-security-policy']).toContain("script-src 'self'")
  await page.getByLabel('Your question').fill('Fictional question under the policy')
  await page.getByRole('button', { name: 'Save question' }).click()
  await expect(page.getByText('Question saved.')).toBeVisible()

  await page.getByRole('navigation').getByRole('link', { name: 'Explore' }).click()
  await page.getByRole('button', { name: 'Eczema in numbers' }).click()
  await expect(page.getByRole('heading', { name: 'Diagnosed eczema' })).toBeVisible()

  await page.getByRole('navigation').getByRole('link', { name: 'My Timeline' }).click()
  await page.getByLabel('Product name').fill('Fictional policy cream')
  await page.getByLabel('Date', { exact: true }).fill('2026-03-02')
  await page.getByRole('button', { name: 'Save product update' }).click()
  await expect(page.getByRole('status')).toHaveText('Product update saved.')
  await page.getByText('Monthly activity').click()
  await expect(page.getByRole('table')).toBeVisible()

  await page.getByRole('navigation').getByRole('link', { name: 'Visit Prep' }).click()
  expect(await downloadedText(page, info)).toContain('Fictional policy cream')

  await page.getByRole('navigation').getByRole('link', { name: 'My Data' }).click()
  const backup = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download JSON backup' }).click()
  await backup
  expect(violations).toEqual([])

  // Prove the policy is enforced here: an injected inline script must be blocked.
  await page.evaluate(() => {
    const script = document.createElement('script')
    script.textContent = 'document.title = "injected"'
    document.head.append(script)
  })
  await expect.poll(() => violations.join()).toContain('script-src')
  expect(await page.title()).not.toBe('injected')
})
