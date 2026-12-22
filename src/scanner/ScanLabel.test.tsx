// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { ScanLabel } from './ScanLabel'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

async function makeList(text = 'Water, Glycerin, Lanolin') {
  const user = userEvent.setup()
  render(<ScanLabel />)
  await user.type(screen.getByLabelText('Ingredient list'), text)
  await user.click(screen.getByRole('button', { name: 'Make the list' }))
  return user
}

it('keeps keyboard focus in the list after removing, saving and cancelling', async () => {
  const user = await makeList()
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: '3 ingredients' }))

  await user.click(screen.getByRole('button', { name: 'Remove Glycerin' }))
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Lanolin' }))

  await user.click(screen.getByRole('button', { name: 'Edit Water' }))
  expect(document.activeElement).toBe(screen.getByLabelText('Ingredient name'))
  await user.clear(screen.getByLabelText('Ingredient name'))
  await user.type(screen.getByLabelText('Ingredient name'), 'Aqua{Enter}')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit Aqua' }))

  await user.click(screen.getByRole('button', { name: 'Edit Lanolin' }))
  await user.type(screen.getByLabelText('Ingredient name'), ' Oil{Escape}')
  expect(screen.getByRole('button', { name: 'Edit Lanolin' })).toBe(document.activeElement)

  await user.click(screen.getByRole('button', { name: 'Remove Lanolin' }))
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Aqua' }))
  await user.click(screen.getByRole('button', { name: 'Remove Aqua' }))
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: '0 ingredients' }))
})

it('says with the result when active ingredients were not read, and not for other labels', async () => {
  const user = await makeList('Active ingredient: Pramoxine 1%. Inactive ingredients: Water, Glycerin')
  const heading = screen.getByRole('heading', { name: '2 ingredients' })
  const notice = screen.getByText(/lists its active ingredients separately/)
  expect(document.activeElement).toBe(heading)
  expect(heading.getAttribute('aria-describedby')).toBe(notice.id)

  await user.click(screen.getByRole('button', { name: 'Start a new list' }))
  await user.type(screen.getByLabelText('Ingredient list'), 'Water, Glycerin')
  await user.click(screen.getByRole('button', { name: 'Make the list' }))
  expect(screen.queryByText(/active ingredients/)).toBeNull()
})

it('says when only the active ingredients were read', async () => {
  await makeList('Active ingredients: Neomycin, Bacitracin')
  expect(screen.getByText(/^This may be only part of the label/)).toBeTruthy()
})

it('removes a name saved empty', async () => {
  const user = await makeList()
  await user.click(screen.getByRole('button', { name: 'Edit Water' }))
  await user.clear(screen.getByLabelText('Ingredient name'))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByRole('heading', { name: '2 ingredients' })).toBeTruthy()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Glycerin' }))
})

it('copies the list, says when copying is blocked, and clears the message after a change', async () => {
  const user = await makeList()
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('blocked'))
  await user.click(screen.getByRole('button', { name: 'Copy the list' }))
  expect(write).toHaveBeenCalledWith('Water, Glycerin, Lanolin')
  expect(screen.getByText('Copied')).toBeTruthy()

  await user.click(screen.getByRole('button', { name: 'Copy the list' }))
  expect(screen.getByText('This browser did not allow copying.')).toBeTruthy()

  await user.click(screen.getByRole('button', { name: 'Remove Water' }))
  expect(screen.queryByText('This browser did not allow copying.')).toBeNull()
})

it('starts a new list from the top of the page with an empty box', async () => {
  const user = await makeList()
  await user.click(screen.getByRole('button', { name: 'Start a new list' }))
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Scan a label', level: 1 }))
  expect((screen.getByLabelText('Ingredient list') as HTMLTextAreaElement).value).toBe('')
})

it('offers typing only, and says why, in a browser that cannot read photos', () => {
  render(<ScanLabel />)
  expect(screen.queryByRole('button', { name: 'Take a photo' })).toBeNull()
  expect(screen.getByText(/This browser cannot read photos/)).toBeTruthy()
})

it('announces again when a second attempt also finds nothing', async () => {
  const user = await makeList('Calmleaf Daily Cream')
  const first = screen.getByRole('alert')
  expect(first.textContent).toContain('No ingredient list was found')
  await user.click(screen.getByRole('button', { name: 'Make the list' }))
  expect(screen.getByRole('alert')).not.toBe(first)
})
