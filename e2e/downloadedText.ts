import { readFile } from 'node:fs/promises'
import { inflateSync } from 'node:zlib'
import { expect } from '@playwright/test'
import type { Page, TestInfo } from '@playwright/test'

// Only for our single embedded NotoSans font and jsPDF's compressed hex text streams.
export async function downloadedText(page: Page, info: TestInfo) {
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF' }).click()
  const prepared = page.getByRole('button', { name: 'Save prepared PDF' })
  await expect(page.getByRole('status').or(prepared)).toBeVisible()
  if (await prepared.isVisible()) await prepared.click()
  const path = info.outputPath('visit.pdf')
  await (await pending).saveAs(path)
  const pdf = (await readFile(path)).toString('latin1')
  expect(pdf.startsWith('%PDF-')).toBe(true)
  const streams = Array.from(pdf.matchAll(/<<(.*?)>>\nstream\n([\s\S]*?)\nendstream/gs), ([,header,data]) =>
    header!.includes('/FlateDecode') ? inflateSync(Buffer.from(data!, 'latin1')).toString('latin1') : data!)
  const cmap = streams.find(stream => stream.includes('beginbfchar'))
  if (!cmap) throw new Error('Missing PDF character map')
  const chars = new Map(Array.from(cmap.matchAll(/<([\da-f]{4})>\s*<([\da-f]{4})>/gi), match =>
    [match[1]!.toLowerCase(), String.fromCharCode(parseInt(match[2]!, 16))]))
  return Array.from(streams.join('\n').matchAll(/<([\da-f]+)>\s*Tj/gi), match =>
    match[1]!.replace(/[\da-f]{4}/gi, key => chars.get(key.toLowerCase()) ?? '�')).join(' ')
}
