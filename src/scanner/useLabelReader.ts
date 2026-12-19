import { useCallback, useEffect, useRef } from 'react'
import type { Line, Pixels } from './paddle'
import type { ReaderRequest, ReaderResponse } from './reader.worker'

export type Stage = 'loading' | 'finding' | 'reading'

export class ReadError extends Error {
  constructor(readonly reason: 'load' | 'read' | 'cancelled') {
    super(reason)
  }
}

// The runtime is built for WebAssembly SIMD, which Safari has from iOS 16.4. This is the
// smallest module that uses a SIMD instruction; browsers without SIMD reject it.
const SIMD_TEST = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])

export function canReadPhotos() {
  try {
    return typeof Worker === 'function' && WebAssembly.validate(SIMD_TEST)
  } catch {
    return false
  }
}

interface Pending { id: number, settle: (reply: ReaderResponse | { type: 'cancelled' }) => void }

// Runs the reader in a worker that lives as long as the scanner page, so a second scan
// does not load the models again. One photo is read at a time: cancelling, starting
// another photo or leaving the page terminates the worker mid-read.
export function useLabelReader() {
  const worker = useRef<Worker | undefined>(undefined)
  const pending = useRef<Pending | undefined>(undefined)
  const left = useRef(false)
  const lastId = useRef(0)

  const stop = useCallback(() => {
    worker.current?.terminate()
    worker.current = undefined
    const waiting = pending.current
    pending.current = undefined
    waiting?.settle({ type: 'cancelled' })
  }, [])

  // Ends a read in progress by terminating its worker. With nothing in progress the worker
  // and its loaded models stay for the next photo.
  const cancel = useCallback(() => {
    if (pending.current) stop()
  }, [stop])

  useEffect(() => {
    left.current = false
    return () => {
      left.current = true
      stop()
    }
  }, [stop])

  const read = useCallback((photo: Pixels, onStage: (stage: Stage, lines?: number) => void) => new Promise<Line[]>((resolve, reject) => {
    // A photo that finishes decoding after the page was left is never read.
    if (left.current) return reject(new ReadError('cancelled'))
    if (pending.current) stop()
    const current = worker.current ??= new Worker(new URL('./reader.worker.ts', import.meta.url), { type: 'module' })
    const id = ++lastId.current
    pending.current = {
      id,
      settle(reply) {
        if (reply.type === 'stage') return onStage(reply.stage, reply.lines)
        pending.current = undefined
        if (reply.type === 'done') return resolve(reply.lines)
        if (reply.type === 'cancelled') return reject(new ReadError('cancelled'))
        // A failed read can leave the runtime out of memory, so the next photo gets a new
        // worker. A failed download is retried by the same worker.
        if (reply.reason === 'read') stop()
        reject(new ReadError(reply.reason))
      },
    }
    current.onmessage = ({ data }: MessageEvent<ReaderResponse>) => {
      if (data.id === pending.current?.id) pending.current.settle(data)
    }
    // A worker that fails to start (for example, its script did not download) reports
    // here rather than through a message.
    current.onerror = () => {
      if (pending.current?.id !== id) return
      pending.current = undefined
      stop()
      reject(new ReadError('load'))
    }
    current.postMessage({ id, photo } satisfies ReaderRequest, [photo.data.buffer])
  }), [stop])

  return { read, cancel }
}
