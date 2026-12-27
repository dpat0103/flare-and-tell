import { expect, test } from '@playwright/test'
import { deployedHeaders, withDeployedHeaders } from './securityHeaders'

test('declares a strict policy for every page', () => {
  const headers = deployedHeaders()
  expect(headers['Content-Security-Policy']).toContain("default-src 'none'")
  expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'")
  for (const name of ['Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy']) {
    expect(headers[name], name).toBeTruthy()
  }
})

test('runs the core flow under the deployed headers without violations', async ({ page }) => {
  const violations = await withDeployedHeaders(page)
  const response = await page.goto('/')
  expect(response?.headers()['content-security-policy']).toContain("script-src 'self'")
  await page.getByLabel('Or type the ingredient list').fill('Water, Glycerin, Lanolin')
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await expect(page.getByRole('heading', { name: '3 ingredients', exact: true })).toBeVisible()
  await page.getByRole('contentinfo').getByRole('link', { name: 'About and privacy' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'About and privacy' })).toBeVisible()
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
