// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { ConfirmDelete } from './ConfirmDelete'

afterEach(cleanup)

it('asks inline, moves focus to Cancel, and returns focus to Delete after cancelling', async () => {
  const user = userEvent.setup()
  const onConfirm = vi.fn().mockResolvedValue(undefined)
  render(<ConfirmDelete label="Delete" prompt="Delete this fictional entry?" disabled={false} onConfirm={onConfirm} />)
  await user.click(screen.getByRole('button', { name: 'Delete' }))

  expect(screen.getByRole('group', { name: 'Delete this fictional entry?' })).toBeTruthy()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }))
  await user.keyboard('{Enter}')
  expect(onConfirm).not.toHaveBeenCalled()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Delete' }))
})

it('deletes only after the second, explicit confirmation', async () => {
  const user = userEvent.setup()
  const onConfirm = vi.fn().mockResolvedValue(undefined)
  render(<ConfirmDelete label="Delete question" prompt="Delete this saved question?" disabled={false} onConfirm={onConfirm} />)
  await user.click(screen.getByRole('button', { name: 'Delete question' }))
  expect(onConfirm).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
  expect(onConfirm).toHaveBeenCalledOnce()
})

it('cancels with Escape', async () => {
  const user = userEvent.setup()
  const onConfirm = vi.fn()
  render(<ConfirmDelete label="Delete" prompt="Delete this fictional entry?" disabled={false} onConfirm={onConfirm} />)
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('group')).toBeNull()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Delete' }))
  expect(onConfirm).not.toHaveBeenCalled()
})

it('returns focus to Delete when a confirmed delete fails and the row stays', async () => {
  const user = userEvent.setup()
  // Mirrors Timeline.remove: disable while deleting, catch the failure, keep the row.
  function FailingRow() {
    const [deleting, setDeleting] = useState(false)
    const [error, setError] = useState('')
    return (
      <>
        <ConfirmDelete label="Delete" prompt="Delete this fictional entry?" disabled={deleting} onConfirm={async () => {
          setDeleting(true)
          try { await Promise.reject(new Error('Fictional storage failure')) }
          catch { setError('Could not delete.') }
          finally { setDeleting(false) }
        }} />
        <p role="alert">{error}</p>
      </>
    )
  }
  render(<FailingRow />)
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
  expect(screen.getByRole('alert').textContent).toBe('Could not delete.')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Delete' }))
})
