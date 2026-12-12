// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { EntryForm, QuestionForm } from './JournalForms'

afterEach(cleanup)

it('keeps the draft and offers a retry after a question write fails', async () => {
  const user = userEvent.setup()
  const save = vi.fn().mockRejectedValueOnce(new Error('Storage unavailable')).mockResolvedValue(undefined)
  render(<QuestionForm onSave={save} />)
  const draft = screen.getByRole('textbox', { name: 'Your question' })
  await user.type(draft, 'What should I bring to the visit?')
  await user.keyboard('{Tab}{Enter}')

  expect((await screen.findByRole('alert')).textContent).toMatch(/could not be saved/)
  expect((draft as HTMLTextAreaElement).value).toBe('What should I bring to the visit?')
  await user.keyboard('{Enter}')
  expect((await screen.findByText('Question saved.')).textContent).toBe('Question saved.')
  expect(save).toHaveBeenCalledTimes(2)
})

it('uses the newly selected precision even if a day was already entered', async () => {
  const user = userEvent.setup()
  const save = vi.fn().mockResolvedValue(undefined)
  render(<EntryForm products={[]} onSave={save} />)
  await user.type(screen.getByLabelText('Product name'), 'Fictional hand cream')
  await user.type(screen.getByLabelText('Date', { exact: true }), '2026-02-05')
  await user.click(screen.getByRole('radio', { name: 'Date unknown' }))
  await user.click(screen.getByRole('button', { name: 'Save product update' }))

  expect(save).toHaveBeenCalledWith({
    category: 'product',
    product: { kind: 'new', name: 'Fictional hand cream' },
    action: 'started',
    observedDate: { precision: 'unknown' },
    whereUsed: undefined,
    notes: undefined,
  }, undefined)
  expect(await screen.findByText('Product update saved.')).toBeTruthy()
})
