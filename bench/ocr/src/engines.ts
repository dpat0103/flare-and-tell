import { PaddleOCR } from '@paddleocr/paddleocr-js'
import { createWorker, OEM } from 'tesseract.js'
import { readPanel } from '../../../src/scanner/ingredients'
import { readingOrder } from '../../../src/scanner/layout'
import { createReader } from '../../../src/scanner/paddle'
import { decodePhoto } from '../../../src/scanner/photo'
import { readDictionary, readTar } from './archive'
import { binarize } from './preprocess'

export interface Reading {
  text: string
  // From the app's own parser: each name and its lowest character confidence.
  names?: { name: string, confidence: number }[]
}

export interface Engine {
  read(photo: Blob): Promise<Reading>
  dispose(): Promise<void>
}

export type EngineName = 'tesseract' | 'tesseract-clean' | 'paddle-v5-mobile' | 'paddle-v6-tiny' | 'paddle-v6-small' | 'own-v6-tiny' | 'own-v6-small' | 'own-v5-mobile'

async function tesseract(clean: boolean): Promise<Engine> {
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: '/tesseract/worker.min.js',
    corePath: '/tesseract/',
    langPath: '/tesseract/',
    workerBlobURL: false,
    cacheMethod: 'none',
  })
  return {
    async read(photo) {
      const bitmap = await createImageBitmap(photo)
      const { data } = await worker.recognize(clean ? binarize(bitmap) : toCanvas(bitmap))
      bitmap.close()
      return { text: data.text }
    },
    dispose: async () => { await worker.terminate() },
  }
}

function toCanvas(photo: ImageBitmap) {
  const canvas = document.createElement('canvas')
  canvas.width = photo.width
  canvas.height = photo.height
  canvas.getContext('2d')!.drawImage(photo, 0, 0)
  return canvas
}

interface Item { poly: number[][], text: string, score: number }

// Paddle returns one item per detected line in no guaranteed order. Undo the label's
// overall tilt, group boxes whose centres share a row, then read each row left to right.
// The app's own layout step (src/scanner/layout.ts) does the same.
function order(items: Item[]) {
  if (!items.length) return ''
  const angles = items.map(({ poly: [a, b] }) => Math.atan2(b[1] - a[1], b[0] - a[0])).sort((a, b) => a - b)
  const tilt = angles[Math.floor(angles.length / 2)]
  const cos = Math.cos(-tilt)
  const sin = Math.sin(-tilt)
  const boxes = items.map(item => {
    const points = item.poly.map(([x, y]) => [x * cos - y * sin, x * sin + y * cos])
    const ys = points.map(point => point[1])
    return { text: item.text, x: Math.min(...points.map(point => point[0])), y: (Math.min(...ys) + Math.max(...ys)) / 2, h: Math.max(...ys) - Math.min(...ys) }
  }).sort((a, b) => a.y - b.y)
  const lines: typeof boxes[] = []
  for (const box of boxes) {
    const line = lines.at(-1)
    if (line && Math.abs(line[0].y - box.y) < Math.min(line[0].h, box.h) * 0.5) line.push(box)
    else lines.push([box])
  }
  return lines.map(line => line.sort((a, b) => a.x - b.x).map(box => box.text).join(' ')).join('\n')
}

async function paddle(det: string, rec: string, threads: number): Promise<Engine> {
  const ocr = await PaddleOCR.create({
    textDetectionModelName: det,
    textDetectionModelAsset: { url: `/models/${det}.tar` },
    textRecognitionModelName: rec,
    textRecognitionModelAsset: { url: `/models/${rec}.tar` },
    ortOptions: { backend: 'wasm', wasmPaths: '/ort/', numThreads: threads },
  })
  return {
    async read(photo) {
      const bitmap = await createImageBitmap(photo)
      const [result] = await ocr.predict(bitmap)
      bitmap.close()
      return { text: order(result.items as Item[]) }
    },
    dispose: async () => ocr.dispose(),
  }
}

async function archive(name: string) {
  return readTar(new Uint8Array(await (await fetch(`/models/${name}.tar`)).arrayBuffer()))
}

// The same models through the app's own pipeline (src/scanner), exactly as the scanner
// runs it, minus the worker.
async function own(det: string, rec: string, threads: number): Promise<Engine> {
  const detection = await archive(det)
  const recognition = await archive(rec)
  const dictionary = readDictionary(new TextDecoder().decode(recognition.get('inference.yml')))
  const reader = await createReader(detection.get('inference.onnx')!, recognition.get('inference.onnx')!, dictionary, { wasm: '/ort/', threads })
  return {
    async read(photo) {
      const lines = readingOrder(await reader.read(await decodePhoto(photo)))
      return { text: lines.map(line => line.text).join('\n'), names: readPanel(lines).ingredients }
    },
    dispose: async () => { await reader.dispose() },
  }
}

export function createEngine(name: EngineName, threads = 1): Promise<Engine> {
  switch (name) {
    case 'tesseract': return tesseract(false)
    case 'tesseract-clean': return tesseract(true)
    case 'paddle-v5-mobile': return paddle('PP-OCRv5_mobile_det', 'PP-OCRv5_mobile_rec', threads)
    case 'paddle-v6-tiny': return paddle('PP-OCRv6_tiny_det', 'PP-OCRv6_tiny_rec', threads)
    case 'paddle-v6-small': return paddle('PP-OCRv6_small_det', 'PP-OCRv6_small_rec', threads)
    case 'own-v6-tiny': return own('PP-OCRv6_tiny_det', 'PP-OCRv6_tiny_rec', threads)
    case 'own-v6-small': return own('PP-OCRv6_small_det', 'PP-OCRv6_small_rec', threads)
    case 'own-v5-mobile': return own('PP-OCRv5_mobile_det', 'PP-OCRv5_mobile_rec', threads)
  }
}
