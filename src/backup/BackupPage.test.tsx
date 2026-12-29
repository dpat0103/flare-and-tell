// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'
import { emptySaved } from '../list/list'
import { backupText } from './backup'
import { BackupPage } from './BackupPage'

afterEach(cleanup)

const damaged = { products: 0, reactions: 0 }

it('restores the rest when the reactions here cannot be opened', async () => {
  render(<BackupPage list={emptySaved} saved={[]} damaged={damaged} failed={{ list: false, products: false, reactions: true }} />)
  const text = backupText({ list: emptySaved, products: [], reactions: [{ id: 'r', began: '2026-03-04' }] })
  await userEvent.upload(screen.getByLabelText('Restore from a file'), new File([text], 'fictional.json', { type: 'application/json' }))
  expect(await screen.findByText('Your reactions could not be opened here, so they cannot be restored now.')).toBeTruthy()
  expect(screen.getByText(/removes the list and products you have here/)).toBeTruthy()
})

it('says once that there is nothing to put in a file', () => {
  render(<BackupPage damaged={damaged} failed={{ list: true, products: true, reactions: true }} />)
  expect(screen.getByText(/could not be opened, so there is nothing to put in a file/)).toBeTruthy()
  expect(screen.queryByText(/not be in the file/)).toBeNull()
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Download backup' }).disabled).toBe(true)
})
