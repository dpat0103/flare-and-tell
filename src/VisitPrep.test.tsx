// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'
import { demoJournal } from './demo'
import { VisitPrep } from './VisitPrep'

afterEach(cleanup)

const renderPrep = (journal = demoJournal) =>
  render(<VisitPrep journal={journal} demo={false} timelineHref="#my-timeline" guideHref="#start-here" />)
const preview = () => screen.getByRole('article', { name: 'Visit summary preview' })

it('leaves an unchecked entry out of the preview', async () => {
  const user = userEvent.setup()
  renderPrep()
  expect(preview().textContent).toContain('Changed gloves at work')
  await user.click(screen.getByRole('checkbox', { name: /Changed gloves at work/ }))
  expect(preview().textContent).not.toContain('Changed gloves at work')
  expect(preview().textContent).toContain('Noticed dry, itchy patches')
})

it('includes entries with unknown dates only on request', async () => {
  const user = userEvent.setup()
  renderPrep()
  expect(preview().textContent).not.toContain('Entries with unknown dates')
  await user.click(screen.getByRole('checkbox', { name: 'Include entries with unknown dates' }))
  const undated = within(preview()).getByRole('heading', { name: 'Entries with unknown dates' }).parentElement!
  expect(undated.textContent).toContain('Stopped Meadow Hand Cream')
})

it('adds a product status only after opting in', async () => {
  const user = userEvent.setup()
  renderPrep()
  expect(within(preview()).queryByRole('heading', { name: 'Product use snapshot' })).toBeNull()
  await user.click(screen.getByRole('checkbox', { name: /^Meadow Hand Cream/ }))
  expect(within(preview()).getByRole('heading', { name: 'Product use snapshot' })).toBeTruthy()
})

it('reorders selected questions in the preview', async () => {
  const user = userEvent.setup()
  renderPrep({
    ...demoJournal,
    questions: [
      { id: 'first', text: 'Fictional first question?', editedAt: '2026-11-16T12:00:00.000Z' },
      { id: 'second', text: 'Fictional second question?', editedAt: '2026-11-15T12:00:00.000Z' },
    ],
  })
  const order = () => within(preview()).getAllByRole('listitem').map(item => item.textContent).filter(text => text?.startsWith('Fictional'))
  expect(order()).toEqual(['Fictional first question?', 'Fictional second question?'])
  await user.click(screen.getByRole('button', { name: 'Move up Fictional second question?' }))
  expect(order()).toEqual(['Fictional second question?', 'Fictional first question?'])
})
