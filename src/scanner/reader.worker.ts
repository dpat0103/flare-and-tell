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
  | { type: 'error', reason: 'load' | 'start' | 'read' }
)

type Reader = Awaited<ReturnType<typeof createReader>>
let files: Promise<[Uint8Array, Uint8Array, Uint8Array]> | undefined
let reader: Promise<Reader> | undefined

async function download(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return new Uint8Array(await response.arrayBuffer())
}

// Downloads every file the reader needs. A failed download is retried on the next photo
// rather than remembered.
function downloadAll() {
  files ??= Promise.all([download(detectionModel), download(recognitionModel), download(wasm)])
  files.catch(() => { files = undefined })
  return files
}

// Starting the runtime fails the same way every time on a browser that cannot run it, so
// that failure is reported apart from a download that may work on the next try.
function start([detection, recognition, wasmBinary]: [Uint8Array, Uint8Array, Uint8Array]) {
  reader ??= createReader(detection, recognition, dictionary, { wasm: { wasm }, wasmBinary })
  reader.catch(() => { reader = undefined })
  return reader
}

const post = (message: ReaderResponse) => self.postMessage(message)

self.onmessage = async ({ data: { id, photo } }: MessageEvent<ReaderRequest>) => {
  post({ id, type: 'stage', stage: 'loading' })
  let downloaded: Awaited<ReturnType<typeof downloadAll>>
  try {
    downloaded = await downloadAll()
  } catch {
    post({ id, type: 'error', reason: 'load' })
    return
  }
  let ready: Reader
  try {
    ready = await start(downloaded)
  } catch {
    post({ id, type: 'error', reason: 'start' })
    return
  }
  try {
    post({ id, type: 'done', lines: await ready.read(photo, (stage, lines) => post({ id, type: 'stage', stage, lines })) })
  } catch {
    post({ id, type: 'error', reason: 'read' })
  }
}
