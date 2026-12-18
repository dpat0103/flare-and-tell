import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'

// Parses the single "/*" block of public/_headers into header pairs.
export function deployedHeaders(): Record<string, string> {
  const lines = readFileSync('public/_headers', 'utf8').split(/\r?\n/)
  const start = lines.indexOf('/*')
  if (start < 0) throw new Error('public/_headers has no /* block')
  const headers: Record<string, string> = {}
  for (const line of lines.slice(start + 1)) {
    if (!/^\s+\S/.test(line)) break
    const separator = line.indexOf(':')
    headers[line.slice(0, separator).trim()] = line.slice(separator + 1).trim()
  }
  return headers
}

// Serves every same-origin response with the deployed headers and records CSP violations.
export async function withDeployedHeaders(page: Page) {
  const headers = deployedHeaders()
  const violations: string[] = []
  await page.exposeFunction('reportViolation', (detail: string) => { violations.push(detail) })
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', event => {
      (window as unknown as { reportViolation: (detail: string) => void })
        .reportViolation(event.violatedDirective + ' ' + event.blockedURI)
    })
  })
  await page.route('http://127.0.0.1:4173/**', async route => {
    const response = await route.fetch()
    await route.fulfill({ response, headers: { ...response.headers(), ...headers } })
  })
  return violations
}
