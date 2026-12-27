// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Line, Pixels } from './paddle'
import { emptySaved } from '../list/list'
import { decodePhoto } from './photo'
import type { ReaderRequest, ReaderResponse } from './reader.worker'
import { ScanLabel } from './ScanLabel'

// The page reads photos in a worker with WebAssembly, and decodes them with a canvas.
// jsdom has neither, so these tests replace them and play the worker's part by hand.
vi.mock('./photo', () => ({
  decodePhoto: vi.fn(async () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 })),
}))

class FakeWorker {
  static all: FakeWorker[] = []
  onmessage: ((event: { data: ReaderResponse }) => void) | null = null
  onerror: (() => void) | null = null
  requests: ReaderRequest[] = []
  terminated = false
  constructor(url: string | URL, options?: WorkerOptions) {
    // Like a browser with module workers: the page's support check reads the type, and its
    // invalid probe address throws before any worker starts.
    void options?.type
    if (String(url) === 'http://[') throw new SyntaxError('Invalid URL')
    FakeWorker.all.push(this)
  }
  postMessage(request: ReaderRequest) { this.requests.push(request) }
  terminate() { this.terminated = true }
  async reply(response: ReaderResponse) { await act(async () => this.onmessage?.({ data: response })) }
}

// A level line of text. Characters of `doubtful` get a low confidence.
function line(text: string, doubtful = ''): Line {
  const from = doubtful ? text.indexOf(doubtful) : -1
  const confidence = [...text].map((_, i) => (i >= from && i < from + doubtful.length ? 0.5 : 0.99))
  return { text, confidence, box: [[0, 0], [400, 0], [400, 20], [0, 20]] }
}

beforeEach(() => {
  FakeWorker.all = []
  vi.stubGlobal('Worker', FakeWorker)
  vi.spyOn(WebAssembly, 'validate').mockReturnValue(true)
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:photo-${Math.random()}`)
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const photoFile = (name: string) => new File(['fictional'], name, { type: 'image/jpeg' })

// Presses "Choose a photo", then plays the photo picker's part: the page's hidden file
// input reports the chosen file.
async function choose(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getAllByRole('button', { name: 'Choose a photo' })[0]!)
  const input = document.querySelector<HTMLInputElement>('input[type=file]:not([capture])')!
  // Let the mocked decode settle and the request reach the worker.
  await act(async () => { fireEvent.change(input, { target: { files: [photoFile(name)] } }) })
}

async function setUp() {
  const user = userEvent.setup()
  const view = render(<ScanLabel />)
  return { user, view }
}

// Holds the next photo in "decoding" until the test lets it finish.
function slowDecode() {
  let finish: () => void = () => {}
  vi.mocked(decodePhoto).mockImplementationOnce(() => new Promise<Pixels>(resolve => {
    finish = () => resolve({ data: new Uint8ClampedArray(4), width: 1, height: 1 })
  }))
  return () => act(async () => finish())
}

it('reads a photo, marks doubtful names and moves focus through each step', async () => {
  const { user } = await setUp()
  await choose(user, 'label.jpg')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.getByRole('status').textContent).toContain('Getting the reader ready')

  const worker = FakeWorker.all[0]!
  const { id } = worker.requests[0]!
  await worker.reply({ id, type: 'stage', stage: 'reading', lines: 1 })
  expect(screen.getByRole('status').textContent).toBe('Reading 1 line of text…')
  await worker.reply({ id, type: 'done', lines: [line('Ingredients: Aqua, Glycerln, Lanolin.', 'Glycerln')] })

  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }))
  expect(screen.getByText(/1 name was hard to read/)).toBeTruthy()
  expect(screen.getAllByText('Check')).toHaveLength(1)
  expect(screen.getByRole('img', { name: 'The photo that was read' })).toBeTruthy()

  await user.click(screen.getByRole('button', { name: 'Glycerln matches the package' }))
  expect(screen.queryByText('Check')).toBeNull()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit Glycerln' }))
})

it('keeps the rest of a name marked after one part of it is settled', async () => {
  const { user } = await setUp()
  await choose(user, 'label.jpg')
  const worker = FakeWorker.all[0]!
  const text = 'Ingredients: Aqua, Mlca / Linalol, Glycerin.'
  await worker.reply({ id: worker.requests[0]!.id, type: 'done', lines: [line(text, 'Mlca / Linalol')] })
  await user.click(screen.getByRole('button', { name: /^Right as read: .*Linalool$/ }))
  expect(screen.queryByRole('button', { name: /^Right as read/ })).toBeNull()
  expect(screen.getAllByText('Check')).toHaveLength(1)
})

it('keeps a name marked after ruling out a term inside another part of it', async () => {
  const user = userEvent.setup()
  render(<ScanLabel list={{ ...emptySaved, terms: ['Zinc'] }} />)
  await choose(user, 'label.jpg')
  const worker = FakeWorker.all[0]!
  await worker.reply({ id: worker.requests[0]!.id, type: 'done', lines: [line('Ingredients: Aqua, Lanqqlin / Zinc Oxide, Glycerin.', 'Lanqqlin')] })
  await user.click(screen.getByRole('button', { name: /^Right as read: .*not Zinc$/ }))
  expect(screen.getAllByText('Check')).toHaveLength(1)
})

it('says when a photographed label has active ingredients that were not read', async () => {
  const { user } = await setUp()
  await choose(user, 'label.jpg')
  const worker = FakeWorker.all[0]!
  await worker.reply({ id: worker.requests[0]!.id, type: 'done', lines: [line('Active ingredient: Pramoxine 1%. Inactive ingredients: Water, Glycerin.')] })
  expect(screen.getByRole('heading', { name: '2 ingredients' })).toBeTruthy()
  expect(screen.getByText(/active ingredients of this product are not in this list/)).toBeTruthy()
})

it('ignores the reply to a photo that was replaced by another', async () => {
  const { user } = await setUp()
  await choose(user, 'first.jpg')
  const first = FakeWorker.all[0]!
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(first.terminated).toBe(true)

  await choose(user, 'second.jpg')
  const second = FakeWorker.all[1]!
  await first.reply({ id: first.requests[0]!.id, type: 'done', lines: [line('Ingredients: Talc, Mica.')] })
  expect(screen.queryByRole('heading', { name: '2 ingredients' })).toBeNull()

  await second.reply({ id: second.requests[0]!.id, type: 'done', lines: [line('Ingredients: Aqua, Glycerin, Lanolin.')] })
  expect(screen.getByRole('heading', { name: '3 ingredients' })).toBeTruthy()
})

it('offers to try again after a failed download and keeps the same worker', async () => {
  const { user } = await setUp()
  await choose(user, 'label.jpg')
  const worker = FakeWorker.all[0]!
  await worker.reply({ id: worker.requests[0]!.id, type: 'error', reason: 'load' })
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'The reader could not be downloaded' }))

  await user.click(screen.getByRole('button', { name: 'Try again' }))
  await act(async () => {})
  expect(worker.terminated).toBe(false)
  await worker.reply({ id: worker.requests[1]!.id, type: 'done', lines: [line('Ingredients: Aqua, Glycerin.')] })
  expect(screen.getByRole('heading', { name: '2 ingredients' })).toBeTruthy()
})

it('starts a new worker after a failed read', async () => {
  const { user } = await setUp()
  await choose(user, 'label.jpg')
  const worker = FakeWorker.all[0]!
  await worker.reply({ id: worker.requests[0]!.id, type: 'error', reason: 'read' })
  expect(screen.getByRole('heading', { name: 'The photo could not be read' })).toBeTruthy()
  expect(worker.terminated).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  await act(async () => {})
  expect(FakeWorker.all).toHaveLength(2)
})

it('says so when the worker cannot start', async () => {
  const { user } = await setUp()
  await choose(user, 'label.jpg')
  await act(async () => FakeWorker.all[0]!.onerror?.())
  expect(screen.getByRole('heading', { name: 'The reader could not be downloaded' })).toBeTruthy()
})

it('stops reading and releases the photo when the page is left', async () => {
  const { user, view } = await setUp()
  await choose(user, 'label.jpg')
  const worker = FakeWorker.all[0]!
  view.unmount()
  expect(worker.terminated).toBe(true)
  expect(URL.revokeObjectURL).toHaveBeenCalledOnce()
})

it('keeps the loaded reader for the next photo', async () => {
  const { user } = await setUp()
  await choose(user, 'label.jpg')
  const worker = FakeWorker.all[0]!
  await worker.reply({ id: worker.requests[0]!.id, type: 'done', lines: [line('Ingredients: Aqua, Glycerin.')] })
  await user.click(screen.getByRole('button', { name: 'Scan another label' }))
  expect(worker.terminated).toBe(false)
  await choose(user, 'second.jpg')
  expect(FakeWorker.all).toHaveLength(1)
  expect(worker.requests).toHaveLength(2)
})

it('hides the photo buttons while a photo opens and never reads it after Cancel', async () => {
  const { user } = await setUp()
  const finish = slowDecode()
  await choose(user, 'label.jpg')
  expect(screen.queryByRole('button', { name: 'Choose a photo' })).toBeNull()
  expect(screen.getByRole('status').textContent).toBe('Opening the photo…')
  expect(screen.queryByRole('img')).toBeNull()

  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  await finish()
  expect(FakeWorker.all).toHaveLength(0)
  expect(screen.getByRole('button', { name: 'Take a photo' })).toBeTruthy()
})

it('never starts reading a photo that finishes opening after the page was left', async () => {
  const { user, view } = await setUp()
  const finish = slowDecode()
  await choose(user, 'label.jpg')
  view.unmount()
  await finish()
  expect(FakeWorker.all).toHaveLength(0)
  expect(URL.revokeObjectURL).toHaveBeenCalledOnce()
})

it('offers typing when the browser cannot start the reader', async () => {
  const { user } = await setUp()
  await choose(user, 'label.jpg')
  const worker = FakeWorker.all[0]!
  await worker.reply({ id: worker.requests[0]!.id, type: 'error', reason: 'start' })
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'This browser could not start the reader' }))
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  expect(worker.terminated).toBe(true)

  await user.click(screen.getByRole('button', { name: 'Type the list instead' }))
  expect(document.activeElement).toBe(screen.getByLabelText('Or type the ingredient list'))
})
