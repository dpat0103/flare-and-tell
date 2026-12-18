import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

export async function localOnly(page: Page) {
  let blocked = 0
  await page.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    const bundledAsset = url.pathname === '/' || url.pathname === '/manifest.webmanifest' || url.pathname === '/sw.js' || /^\/(assets|icons)\/[\w.-]+$/.test(url.pathname)
    if (url.origin === 'http://127.0.0.1:4173' && !url.search && request.method() === 'GET' && bundledAsset) return route.continue()
    blocked++
    return route.abort()
  })
  return () => expect(blocked).toBe(0)
}
