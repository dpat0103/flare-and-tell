import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

export async function localOnly(page: Page) {
  let blocked = 0
  await page.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    // WebKit routes the page's own in-memory object URLs too; they never reach a network.
    if (url.protocol === 'blob:') return route.fallback()
    const bundledAsset = url.pathname === '/' || url.pathname === '/manifest.webmanifest' || url.pathname === '/sw.js' || /^\/(assets|icons)\/[\w.-]+$/.test(url.pathname)
    // fallback() lets another handler, such as the deployed-headers one, serve it.
    if (url.origin === 'http://127.0.0.1:4173' && !url.search && request.method() === 'GET' && bundledAsset) return route.fallback()
    blocked++
    return route.abort()
  })
  return () => expect(blocked).toBe(0)
}
