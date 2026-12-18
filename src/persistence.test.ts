import { expect, it, vi } from 'vitest'
import { requestPersistence, storageState } from './persistence'

const storage = (persisted: boolean, granted = false) => ({
  persisted: vi.fn().mockResolvedValue(persisted),
  persist: vi.fn().mockResolvedValue(granted),
})

it('reports each storage state', async () => {
  expect(await storageState(storage(true))).toBe('persistent')
  expect(await storageState(storage(false))).toBe('best-effort')
  expect(await storageState(undefined)).toBe('unknown')
  expect(await storageState({ persisted: vi.fn().mockRejectedValue(new Error('Denied')), persist: vi.fn() })).toBe('unknown')
})

it('asks only when storage is not yet persistent and reports the answer', async () => {
  const kept = storage(true)
  expect(await requestPersistence(kept)).toBe('persistent')
  expect(kept.persist).not.toHaveBeenCalled()
  expect(await requestPersistence(storage(false, true))).toBe('persistent')
  expect(await requestPersistence(storage(false, false))).toBe('best-effort')
})

it('falls back without the Storage API or when the request fails', async () => {
  expect(await requestPersistence(undefined)).toBe('unknown')
  const failing = { persisted: vi.fn().mockResolvedValue(false), persist: vi.fn().mockRejectedValue(new Error('Blocked')) }
  expect(await requestPersistence(failing)).toBe('best-effort')
})
