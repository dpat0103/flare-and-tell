// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { dateText, today } from '../dates'
import { emptySaved } from '../list/list'
import { BackupPage } from './BackupPage'
import { inPhoneBrowser } from './StorageWarning'

const NONE = 'No backup download is recorded here.'

beforeEach(() => {
  URL.createObjectURL = () => 'blob:fictional'
  URL.revokeObjectURL = () => {}
  // jsdom cannot follow the download link.
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const open = () => render(<BackupPage list={emptySaved} saved={[]} reactions={[]} damaged={{ products: 0, reactions: 0 }} failed={{ list: false, products: false, reactions: false }} />)

it('shows the date of the last download, also after opening the page again', async () => {
  const { unmount } = open()
  expect(screen.getByText(NONE)).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Download backup' }))
  const text = `Last backup download from this browser: ${dateText(today())}.`
  expect(screen.getByText(text)).toBeTruthy()
  unmount()
  open()
  expect(screen.getByText(text)).toBeTruthy()
})

it.each(['products', 'reactions'] as const)('does not record a file that leaves out the %s', async part => {
  render(<BackupPage list={emptySaved} saved={part === 'products' ? undefined : []} reactions={part === 'reactions' ? undefined : []}
    damaged={{ products: 0, reactions: 0 }} failed={{ list: false, products: part === 'products', reactions: part === 'reactions' }} />)
  await userEvent.click(screen.getByRole('button', { name: 'Download backup' }))
  expect(screen.getByText(/^Backup made.*It does not have everything/)).toBeTruthy()
  expect(screen.getByText(NONE)).toBeTruthy()
})

it('says that none is recorded when the saved date cannot be read', () => {
  localStorage.setItem('flare-and-tell-last-backup', 'yesterday')
  open()
  expect(screen.getByText(NONE)).toBeTruthy()
})

it('still makes the backup when the browser refuses to keep the date', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError') })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError') })
  open()
  await userEvent.click(screen.getByRole('button', { name: 'Download backup' }))
  expect(screen.getByText(/^Backup made/)).toBeTruthy()
  expect(screen.getByText(NONE)).toBeTruthy()
})

it.each([
  ['an iPhone or iPad browser', { standalone: false, maxTouchPoints: 5 }, true],
  ['the home screen app', { standalone: true, maxTouchPoints: 5 }, false],
  ['Safari on a Mac', { standalone: false, maxTouchPoints: 0 }, false],
  ['an Android phone', { maxTouchPoints: 5 }, false],
])('recognizes %s', (_name, device, expected) => {
  vi.stubGlobal('navigator', device)
  expect(inPhoneBrowser()).toBe(expected)
})
