// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
