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
  await user.click(screen.getByRole('button', { name: 'Check ingredients' }))
  return user
}

it('keeps keyboard focus in the list after removing, saving and cancelling', async () => {
  const user = await makeList()
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }))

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
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }))
})

it('says with the result when active ingredients were not read, and not for other labels', async () => {
  const user = await makeList('Active ingredient: Pramoxine 1%. Inactive ingredients: Water, Glycerin')
  const heading = screen.getByRole('heading', { level: 2 })
  const notice = screen.getByText(/lists its active ingredients separately/)
  expect(document.activeElement).toBe(heading)
  expect(notice.closest('#' + heading.getAttribute('aria-describedby'))).toBeTruthy()

  await user.click(screen.getByRole('button', { name: 'Start a new list' }))
  await user.type(screen.getByLabelText('Ingredient list'), 'Water, Glycerin')
  await user.click(screen.getByRole('button', { name: 'Check ingredients' }))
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
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Check a label', level: 1 }))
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
  await user.click(screen.getByRole('button', { name: 'Check ingredients' }))
  expect(screen.getByRole('alert')).not.toBe(first)
})

it('puts matches first with their reason and source', async () => {
  await makeList('Water, Glycerin, Lanolin')
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('1 match in 3 ingredients')
  const matches = screen.getByRole('list', { name: 'Matches' })
  expect(matches.textContent).toContain('Lanolin')
  expect(matches.textContent).toContain('Allergen')
  expect(screen.getByRole('link', { name: /DermNet: Contact reactions to lanolin/ })).toBeTruthy()
})

it('says a clean result is not a safety verdict', async () => {
  await makeList('Water, Glycerin')
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('No matches in 2 ingredients')
  expect(screen.getByText(/does not mean the product is safe/)).toBeTruthy()
})

it('never leads with "No matches" when part of the label was not read', async () => {
  await makeList('Active ingredient: Pramoxine 1%. Inactive ingredients: Water, Glycerin')
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Check the list before relying on it')
  expect(screen.queryByText(/does not mean the product is safe/)).toBeNull()
})

it('holds back a near miss until it is confirmed or kept', async () => {
  const user = await makeList('Water, Lanol1n, Parfun')
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Check the list before relying on it')

  await user.click(screen.getByRole('button', { name: 'It says Lanolin' }))
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('1 match in 3 ingredients')
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }))

  await user.click(screen.getByRole('button', { name: 'Parfun is right as read' }))
  expect(screen.queryByText('Possible matches')).toBeNull()
})

it('does not call a list clean when a full stop cut it short', async () => {
  await makeList('Water, Mineral Oil. Parfum, Lanolin')
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Check the list before relying on it')
  expect(screen.getByText(/was not checked: “Parfum, Lanolin”/)).toBeTruthy()
})

it('names what is on the label but not checked for', async () => {
  await makeList('Water, Sodium Lauryl Sulfate')
  expect(screen.getByText(/not checked for.*Sodium Lauryl Sulfate/)).toBeTruthy()
})

it('shows every possible match on one name without repeating a key', async () => {
  const errors = vi.spyOn(console, 'error')
  await makeList('Water, Fragrance (Linalool) Lanolin')
  expect(screen.getAllByRole('button', { name: 'Fragrance (Linalool) Lanolin is right as read' })).toHaveLength(2)
  expect(errors).not.toHaveBeenCalled()
})
