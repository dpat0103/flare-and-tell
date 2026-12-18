// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { makeBackup } from './backup'
import { DataControls } from './DataControls'
import { demoJournal } from './demo'
import { emptyJournal } from './records'
import type { ChangeJournal } from './records'

afterEach(cleanup)

const backupFile = (contents: string) => new File([contents], 'fictional-backup.json', { type: 'application/json' })

it('summarizes a valid backup and restores it only after confirmation', async () => {
  const user = userEvent.setup()
  const apply = vi.fn<(change: ChangeJournal) => Promise<void>>().mockResolvedValue(undefined)
  render(<DataControls available apply={apply} />)
  await user.upload(screen.getByLabelText('Backup file'), backupFile(makeBackup(demoJournal)))

  expect((await screen.findByText(/The backup contains 4 timeline entries, 1 products, and 1 questions/)).textContent).toBeTruthy()
  expect(apply).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Replace my journal' }))
  expect(apply).toHaveBeenCalledOnce()
  expect(apply.mock.calls[0]![0](emptyJournal)).toEqual(demoJournal)
  expect((await screen.findByRole('status')).textContent).toBe('Backup restored.')
})

it('rejects a broken backup without touching the journal', async () => {
  const user = userEvent.setup()
  const apply = vi.fn()
  render(<DataControls available apply={apply} />)
  await user.upload(screen.getByLabelText('Backup file'), backupFile(makeBackup({ ...demoJournal, products: [] })))

  expect((await screen.findByRole('alert')).textContent).toBe('A product entry refers to a missing product.')
  expect(screen.queryByRole('button', { name: 'Replace my journal' })).toBeNull()
  expect(apply).not.toHaveBeenCalled()
})

it('clears the journal only after the second, explicit step', async () => {
  const user = userEvent.setup()
  const apply = vi.fn<(change: ChangeJournal) => Promise<void>>().mockResolvedValue(undefined)
  render(<DataControls available apply={apply} />)
  await user.click(screen.getByRole('button', { name: 'Clear personal data' }))
  await user.click(screen.getByRole('button', { name: 'Cancel clear' }))
  expect(apply).not.toHaveBeenCalled()

  await user.click(screen.getByRole('button', { name: 'Clear personal data' }))
  await user.click(screen.getByRole('button', { name: 'Confirm clear' }))
  expect(apply.mock.calls[0]![0](demoJournal)).toEqual(emptyJournal)
  expect((await screen.findByRole('status')).textContent).toBe('Personal journal cleared.')
})
