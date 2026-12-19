// Reads label photos off the main thread, so the page stays responsive while the models
// run. The models load on the first photo and stay loaded for the next one. Cancelling a
// scan terminates this worker.
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import detectionModel from './models/PP-OCRv6_tiny_det.onnx?url'
import recognitionModel from './models/PP-OCRv6_tiny_rec.onnx?url'
import dictionary from './models/PP-OCRv6_tiny_rec_dict.json'
import { createReader, type Line, type Pixels, type ReadStage } from './paddle'

// Every reply carries its request's id, so the page can ignore a reply to a photo it has
// since replaced.
export type ReaderRequest = { id: number, photo: Pixels }
export type ReaderResponse = { id: number } & (
  | { type: 'stage', stage: 'loading' | ReadStage, lines?: number }
  | { type: 'done', lines: Line[] }
  | { type: 'error', reason: 'load' | 'read' }
)

let reader: ReturnType<typeof createReader> | undefined

async function download(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return new Uint8Array(await response.arrayBuffer())
}

function load() {
  reader ??= Promise.all([download(detectionModel), download(recognitionModel)])
    .then(([detection, recognition]) => createReader(detection, recognition, dictionary, { wasm: { wasm } }))
  // A failed download is retried on the next photo rather than remembered.
  reader.catch(() => { reader = undefined })
  return reader
}

const post = (message: ReaderResponse) => self.postMessage(message)

self.onmessage = async ({ data: { id, photo } }: MessageEvent<ReaderRequest>) => {
  post({ id, type: 'stage', stage: 'loading' })
  let ready: Awaited<ReturnType<typeof createReader>>
  try {
    ready = await load()
  } catch {
    post({ id, type: 'error', reason: 'load' })
    return
  }
  try {
    post({ id, type: 'done', lines: await ready.read(photo, (stage, lines) => post({ id, type: 'stage', stage, lines })) })
  } catch {
    post({ id, type: 'error', reason: 'read' })
  }
}
