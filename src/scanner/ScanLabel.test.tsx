// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { emptySaved, entryKey, type SavedList } from '../list/list'
import { ScanLabel } from './ScanLabel'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const headline = () => screen.getByRole('heading', { level: 2 }).textContent
const confirm = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Yes, the list is complete' }))

async function makeList(text = 'Water, Glycerin, Lanolin', list?: SavedList) {
  const user = userEvent.setup()
  render(<ScanLabel list={list} />)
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
  const notice = screen.getByText(/active ingredients of this product are not in this list/)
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
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('1 common allergen found')
  const matches = screen.getByRole('list', { name: 'Common allergens' })
  expect(matches.textContent).toContain('Lanolin')
  expect(matches.textContent).toContain('Allergen')
  expect(screen.getByRole('link', { name: /DermNet: Contact reactions to lanolin/ })).toBeTruthy()
})

it('says "No match found" only once the list is confirmed, and that it is not a safety verdict', async () => {
  const user = await makeList('Water, Glycerin')
  expect(headline()).toBe('Not fully checked yet')
  expect(screen.getByText(/could not be fully checked/)).toBeTruthy()

  await confirm(user)
  expect(headline()).toBe('No match found')
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }))
  expect(screen.getByText(/does not mean the product is safe/)).toBeTruthy()
})

it('asks for confirmation again after any change to the list', async () => {
  const user = await makeList('Water, Glycerin, Mica')
  await confirm(user)
  await user.click(screen.getByRole('button', { name: 'Remove Mica' }))
  expect(headline()).toBe('Not fully checked yet')
  await confirm(user)
  await user.type(screen.getByLabelText('Add a missing ingredient'), 'Talc{Enter}')
  expect(headline()).toBe('Not fully checked yet')
  await confirm(user)
  await user.click(screen.getByRole('button', { name: 'Edit Water' }))
  await user.type(screen.getByLabelText('Ingredient name'), 's{Enter}')
  expect(headline()).toBe('Not fully checked yet')
})

it('puts the person’s own matches first, with where they came from, apart from common ones', async () => {
  const list = { ...emptySaved, added: ['lanolin'], details: { [entryKey('lanolin')]: { origin: 'patch-test' as const } } }
  await makeList('Parfum, Lanolin', list)
  expect(headline()).toBe('1 match with your list')
  const [yours, common] = [screen.getByRole('list', { name: 'Matches with your list' }), screen.getByRole('list', { name: 'Common allergens' })]
  expect(yours.textContent).toMatch(/Lanolin.*Your list.*Patch test/)
  expect(common.textContent).toContain('Parfum')
  expect(yours.compareDocumentPosition(common) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

it('says that a common allergen is not a match with the person’s list', async () => {
  const user = await makeList('Parfum, Water', { ...emptySaved, terms: ['Shea Butter'] })
  expect(headline()).toBe('Not fully checked yet')
  await confirm(user)
  expect(headline()).toBe('No match found with your list')
  expect(screen.getByRole('list', { name: 'Common allergens' }).textContent).toContain('Parfum')
})

it('cannot confirm while the person’s own term may have been misread', async () => {
  const user = await makeList('Water, Shea Buttcr', { ...emptySaved, terms: ['Shea Butter'] })
  expect((screen.getByRole('button', { name: 'Yes, the list is complete' }) as HTMLButtonElement).disabled).toBe(true)
  await user.click(screen.getByRole('button', { name: 'It says Shea Butter' }))
  expect(headline()).toBe('1 match with your list')
})

it('fully checks a medicated product once both lists are in and confirmed', async () => {
  const user = await makeList('Active ingredient: Pramoxine Hydrochloride 1%. Inactive ingredients: Water, Glycerin', { ...emptySaved, terms: ['Pramoxine Hydrochloride'] })
  expect((screen.getByRole('button', { name: 'Yes, the list is complete' }) as HTMLButtonElement).disabled).toBe(true)
  // Prefilled with what was read, for the person to correct.
  expect((screen.getByLabelText('Active ingredients on the package') as HTMLTextAreaElement).value).toBe('Pramoxine Hydrochloride 1%')
  await user.click(screen.getByRole('button', { name: 'Add to the list' }))
  expect(headline()).toBe('1 match with your list')
  expect(screen.getByRole('heading', { name: '3 ingredients' })).toBeTruthy()
  await confirm(user)
  expect(screen.queryByText(/could not be fully checked/)).toBeNull()
})

it('never says "No match found" when part of the label was not read', async () => {
  await makeList('Active ingredient: Pramoxine 1%. Inactive ingredients: Water, Glycerin')
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Not fully checked yet')
  expect(screen.queryByText(/does not mean the product is safe/)).toBeNull()
})

it('holds back a near miss until it is confirmed or kept', async () => {
  const user = await makeList('Water, Lanol1n, Parfun')
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Not fully checked yet')

  await user.click(screen.getByRole('button', { name: 'It says Lanolin' }))
  expect(headline()).toBe('1 common allergen found')
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }))

  await user.click(screen.getByRole('button', { name: 'Right as read: Parfun, not Parfum' }))
  expect(screen.queryByText('Possible matches')).toBeNull()
})

it('does not call a list clean when a full stop cut it short', async () => {
  await makeList('Water, Mineral Oil. Parfum, Lanolin')
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Not fully checked yet')
  expect(screen.getByText(/was not checked: “Parfum, Lanolin”/)).toBeTruthy()
})

it('names what is on the label but not checked for', async () => {
  await makeList('Water, Sodium Lauryl Sulfate')
  expect(screen.getByText(/not checked for.*Sodium Lauryl Sulfate/)).toBeTruthy()
})

it('shows every possible match on one name without repeating a key', async () => {
  const errors = vi.spyOn(console, 'error')
  await makeList('Water, Fragrance (Linalool) Lanolin')
  expect(screen.getAllByRole('button', { name: /^Right as read: Fragrance \(Linalool\) Lanolin/ })).toHaveLength(2)
  expect(errors).not.toHaveBeenCalled()
})

const linalool = { ...emptySaved, added: ['linalool'] }
const confirmButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Yes, the list is complete' })

it('cannot confirm while something typed is not in the list yet', async () => {
  const user = await makeList('Water, Glycerin', linalool)
  await user.type(screen.getByLabelText('Add a missing ingredient'), 'Linalool')
  expect(confirmButton().disabled).toBe(true)
  await user.clear(screen.getByLabelText('Add a missing ingredient'))
  await user.click(screen.getByRole('button', { name: 'Edit Glycerin' }))
  expect(confirmButton().disabled).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Cancel' }))

  // Starting to type after confirming takes the clean result back too.
  await confirm(user)
  expect(headline()).toBe('No match found with your list')
  await user.type(screen.getByLabelText('Add a missing ingredient'), 'L')
  expect(headline()).toBe('Not fully checked yet')
})

it('corrects only the misread part of a name', async () => {
  const user = await makeList('Water, Linalol / Limonen', linalool)
  await user.click(screen.getByRole('button', { name: 'It says Limonene' }))
  await user.click(screen.getByRole('button', { name: 'It says Linalool' }))
  expect(screen.getByRole('button', { name: 'Edit Linalool / Limonene' })).toBeTruthy()
  expect(headline()).toBe('1 match with your list')
})

it('adds every active ingredient, and refuses text that holds both lists', async () => {
  const label = 'Active ingredient: Avobenzone 3%. Homosalate 10%. Inactive ingredients: Water, Glycerin'
  const user = await makeList(label)
  const box = screen.getByLabelText<HTMLTextAreaElement>('Active ingredients on the package')
  expect(box.value).toBe('Avobenzone 3%, Homosalate 10%')
  await user.clear(box)
  await user.type(box, 'Active ingredients: Benzocaine 5%. Inactive ingredients: Water, Glycerin')
  await user.click(screen.getByRole('button', { name: 'Add to the list' }))
  expect(screen.getByRole('alert').textContent).toMatch(/only the missing part/)
  expect(confirmButton().disabled).toBe(true)
  await user.clear(box)
  await user.type(box, 'Avobenzone 3%. Benzocaine 10%')
  await user.click(screen.getByRole('button', { name: 'Add to the list' }))
  expect(screen.getByRole('button', { name: 'Edit Benzocaine 10%' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: '4 ingredients' })).toBeTruthy()
})

it('says what came before a list without a heading', async () => {
  await makeList('Lanolin{Enter}Water, Glycerin')
  expect(screen.getByText(/came before the list and was not checked: “Lanolin”/)).toBeTruthy()
})

it('cannot confirm while the person’s own list is not open', () => {
  render(<ScanLabel listDoubt="Your list could not be opened." />)
  fireEvent.change(screen.getByLabelText('Ingredient list'), { target: { value: 'Water, Glycerin' } })
  fireEvent.click(screen.getByRole('button', { name: 'Check ingredients' }))
  expect(confirmButton().disabled).toBe(true)
})

it('shows a related ingredient as its own state, never as a match', async () => {
  const user = await makeList('Water, Quaternium-15', { ...emptySaved, added: ['formaldehyde'] })
  expect(headline()).toBe('Not fully checked yet')
  await confirm(user)
  expect(headline()).toBe('No exact match, but 1 related ingredient')
  expect(screen.getByRole('list', { name: 'Related to your list' }).textContent).toMatch(/Quaternium-15.*Related to Formaldehyde on your list.*release formaldehyde/)
  expect(screen.queryByRole('list', { name: 'Matches with your list' })).toBeNull()
})

it('does not say a cataloged name is missing from the catalog', async () => {
  const user = await makeList('Sodium Lauryl Sulfate, Isobutylparaben')
  await confirm(user)
  expect(headline()).toBe('No exact match, but 1 related ingredient')
  expect(screen.getByText(/None of these names is one you are checking for/)).toBeTruthy()
  expect(screen.getByText(/not checked for.*Sodium Lauryl Sulfate/)).toBeTruthy()
})

it('warns about a second ingredient list on the label', async () => {
  await makeList('Shampoo Ingredients: Water, Lanolin. Conditioner Ingredients: Water, Glycerin, Mica.')
  expect(screen.getByText(/Another ingredient list on this label was not checked: “Lanolin; Conditioner”/)).toBeTruthy()
})
