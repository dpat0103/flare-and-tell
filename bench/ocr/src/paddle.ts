// PaddleOCR text detection and recognition on ONNX Runtime Web, without OpenCV.js.
// The official SDK bundles OpenCV.js, whose generated bindings need 'unsafe-eval'.
// Everything OpenCV did for the OCR pipeline here (resizing, connected regions, rotated
// boxes and crops) is done with canvas and a few small geometry routines instead.
import * as ort from 'onnxruntime-web/wasm'

export type Point = [number, number]

export interface Line {
  text: string
  score: number
  // Confidence of each character in text, 0 to 1, for flagging uncertain words.
  confidence: number[]
  box: Point[]
}

interface Rect { cx: number, cy: number, w: number, h: number, angle: number }

// Values from the models' own inference.yml files.
const DETECTION = { thresh: 0.2, boxThresh: 0.4, unclipRatio: 1.4, minSize: 3, mean: [0.485, 0.456, 0.406], std: [0.229, 0.224, 0.225] }
const LINE_HEIGHT = 48
const MIN_LINE_WIDTH = 320
const MAX_LINE_WIDTH = 3200
const BATCH = 6

export function readTar(bytes: Uint8Array) {
  const files = new Map<string, Uint8Array>()
  let offset = 0
  while (offset + 512 <= bytes.length) {
    const header = bytes.subarray(offset, offset + 512)
    if (header[0] === 0) break
    const name = new TextDecoder().decode(header.subarray(0, 100)).replace(/\0.*$/s, '')
    const size = parseInt(new TextDecoder().decode(header.subarray(124, 136)).replace(/\0.*$/s, '').trim() || '0', 8)
    files.set(name.split('/').pop()!, bytes.slice(offset + 512, offset + 512 + size))
    offset += 512 + Math.ceil(size / 512) * 512
  }
  return files
}

// Reads the character list from a recognition model's inference.yml.
export function readDictionary(yaml: string) {
  const lines = yaml.split(/\r?\n/)
  const start = lines.findIndex(line => line.trim() === 'character_dict:')
  const characters: string[] = []
  for (const line of lines.slice(start + 1)) {
    const match = /^\s*- (.*)$/.exec(line)
    if (!match) break
    const value = match[1]
    if (value.startsWith("'")) characters.push(value.slice(1, -1).replaceAll("''", "'"))
    else if (value.startsWith('"')) characters.push(JSON.parse(value))
    else characters.push(value)
  }
  return characters
}

function canvas(width: number, height: number) {
  const element = document.createElement('canvas')
  element.width = width
  element.height = height
  return element
}

function convexHull(points: Point[]) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower: Point[] = []
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop()
    lower.push(p)
  }
  const upper: Point[] = []
  for (const p of sorted.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop()
    upper.push(p)
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1))
}

// Smallest rotated rectangle around the hull: one of its sides lies along a hull edge.
function minAreaRect(hull: Point[]): Rect {
  let best: Rect = { cx: hull[0][0], cy: hull[0][1], w: 0, h: 0, angle: 0 }
  let bestArea = Infinity
  for (let i = 0; i < hull.length; i++) {
    const [x1, y1] = hull[i]
    const [x2, y2] = hull[(i + 1) % hull.length]
    const angle = Math.atan2(y2 - y1, x2 - x1)
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity
    for (const [x, y] of hull) {
      const u = x * cos + y * sin
      const v = -x * sin + y * cos
      minU = Math.min(minU, u); maxU = Math.max(maxU, u)
      minV = Math.min(minV, v); maxV = Math.max(maxV, v)
    }
    const area = (maxU - minU) * (maxV - minV)
    if (area < bestArea) {
      bestArea = area
      const u = (minU + maxU) / 2
      const v = (minV + maxV) / 2
      best = { cx: u * cos - v * sin, cy: u * sin + v * cos, w: maxU - minU, h: maxV - minV, angle }
    }
  }
  // Text runs along the long side. Keep the angle between -90 and 90 degrees so lines
  // are never read upside down.
  if (best.h > best.w) best = { ...best, w: best.h, h: best.w, angle: best.angle + Math.PI / 2 }
  if (best.angle > Math.PI / 2) best.angle -= Math.PI
  if (best.angle <= -Math.PI / 2) best.angle += Math.PI
  return best
}

function corners({ cx, cy, w, h, angle }: Rect): Point[] {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([u, v]) => [cx + u * cos - v * sin, cy + u * sin + v * cos])
}

function detectionTensor(image: CanvasImageSource & { width: number, height: number }) {
  const width = Math.max(32, Math.round(image.width / 32) * 32)
  const height = Math.max(32, Math.round(image.height / 32) * 32)
  const resized = canvas(width, height)
  const context = resized.getContext('2d', { willReadFrequently: true })!
  context.drawImage(image, 0, 0, width, height)
  const { data } = context.getImageData(0, 0, width, height)
  const plane = width * height
  const tensor = new Float32Array(plane * 3)
  // The models were trained on BGR images, normalized with these per-channel values.
  for (let i = 0; i < plane; i++) {
    for (let c = 0; c < 3; c++) tensor[c * plane + i] = (data[i * 4 + 2 - c] / 255 - DETECTION.mean[c]) / DETECTION.std[c]
  }
  return { tensor: new ort.Tensor('float32', tensor, [1, 3, height, width]), width, height }
}

// Finds text regions in the probability map (DB post-processing).
function regions(map: Float32Array, width: number, height: number) {
  const seen = new Uint8Array(width * height)
  const stack = new Int32Array(width * height)
  const found: { rect: Rect, score: number }[] = []
  for (let start = 0; start < map.length; start++) {
    if (seen[start] || map[start] <= DETECTION.thresh) continue
    let top = 0
    stack[top++] = start
    seen[start] = 1
    const points: Point[] = []
    let total = 0
    while (top) {
      const index = stack[--top]
      const x = index % width
      const y = (index - x) / width
      total += map[index]
      points.push([x, y], [x + 1, y + 1])
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx
          const ny = y + dy
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
          const next = ny * width + nx
          if (!seen[next] && map[next] > DETECTION.thresh) {
            seen[next] = 1
            stack[top++] = next
          }
        }
      }
    }
    const score = total / (points.length / 2)
    if (score < DETECTION.boxThresh) continue
    const rect = minAreaRect(convexHull(points))
    if (rect.h < DETECTION.minSize) continue
    // DB predicts a shrunken text kernel; grow it back by the trained ratio.
    const grow = (rect.w * rect.h * DETECTION.unclipRatio) / (2 * (rect.w + rect.h))
    found.push({ rect: { ...rect, w: rect.w + 2 * grow, h: rect.h + 2 * grow }, score })
  }
  return found
}

function lineWidth(rect: Rect) {
  return Math.min(MAX_LINE_WIDTH, Math.max(8, Math.ceil((LINE_HEIGHT * rect.w) / rect.h)))
}

function recognitionTensor(image: CanvasImageSource, rects: Rect[]) {
  const width = Math.max(MIN_LINE_WIDTH, ...rects.map(lineWidth))
  const plane = LINE_HEIGHT * width
  const tensor = new Float32Array(rects.length * 3 * plane)
  const strip = canvas(width, LINE_HEIGHT)
  const context = strip.getContext('2d', { willReadFrequently: true })!
  rects.forEach((rect, n) => {
    const own = lineWidth(rect)
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.clearRect(0, 0, width, LINE_HEIGHT)
    context.scale(own / rect.w, LINE_HEIGHT / rect.h)
    context.translate(rect.w / 2, rect.h / 2)
    context.rotate(-rect.angle)
    context.translate(-rect.cx, -rect.cy)
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, own, LINE_HEIGHT)
    // Padding beyond the line's own width stays 0, which is mid-grey after normalizing,
    // as in PaddleOCR's own resize step.
    for (let y = 0; y < LINE_HEIGHT; y++) {
      for (let x = 0; x < own; x++) {
        const i = (y * own + x) * 4
        for (let c = 0; c < 3; c++) tensor[n * 3 * plane + c * plane + y * width + x] = data[i + 2 - c] / 127.5 - 1
      }
    }
  })
  return new ort.Tensor('float32', tensor, [rects.length, 3, LINE_HEIGHT, width])
}

// Greedy CTC decoding: take the likeliest symbol at each step, drop repeats and blanks.
function decode(output: Float32Array, steps: number, classes: number, offset: number, dictionary: string[]) {
  let text = ''
  const confidence: number[] = []
  let previous = -1
  for (let t = 0; t < steps; t++) {
    const base = offset + t * classes
    let best = 0
    for (let c = 1; c < classes; c++) if (output[base + c] > output[base + best]) best = c
    if (best !== 0 && best !== previous) {
      text += best - 1 < dictionary.length ? dictionary[best - 1] : ' '
      confidence.push(output[base + best])
    }
    previous = best
  }
  return { text, confidence }
}

export async function createReader(detection: Uint8Array, recognition: Uint8Array, dictionary: string[], options: { wasmPaths: string, threads: number }) {
  ort.env.wasm.wasmPaths = options.wasmPaths
  ort.env.wasm.numThreads = options.threads
  const detector = await ort.InferenceSession.create(detection, { executionProviders: ['wasm'] })
  const recognizer = await ort.InferenceSession.create(recognition, { executionProviders: ['wasm'] })

  async function read(image: CanvasImageSource & { width: number, height: number }): Promise<Line[]> {
    const input = detectionTensor(image)
    const detected = await detector.run({ [detector.inputNames[0]]: input.tensor })
    const map = detected[detector.outputNames[0]].data as Float32Array
    const scaleX = image.width / input.width
    const scaleY = image.height / input.height
    const rects = regions(map, input.width, input.height).map(({ rect }) => ({
      cx: rect.cx * scaleX, cy: rect.cy * scaleY, w: rect.w * scaleX, h: rect.h * scaleY, angle: rect.angle,
    })).filter(rect => rect.h >= DETECTION.minSize + 2)

    // Similar widths share a batch, so little of each batch is padding.
    const order = rects.map((rect, index) => ({ rect, index })).sort((a, b) => a.rect.w / a.rect.h - b.rect.w / b.rect.h)
    const lines: Line[] = new Array(rects.length)
    for (let i = 0; i < order.length; i += BATCH) {
      const batch = order.slice(i, i + BATCH)
      const output = await recognizer.run({ [recognizer.inputNames[0]]: recognitionTensor(image, batch.map(item => item.rect)) })
      const result = output[recognizer.outputNames[0]]
      const [, steps, classes] = result.dims
      batch.forEach(({ rect, index }, n) => {
        const { text, confidence } = decode(result.data as Float32Array, steps, classes, n * steps * classes, dictionary)
        const score = confidence.length ? confidence.reduce((a, b) => a + b, 0) / confidence.length : 0
        lines[index] = { text, score, confidence, box: corners(rect) }
      })
    }
    return lines.filter(line => line.text.trim())
  }

  return { read, dispose: () => Promise.all([detector.release(), recognizer.release()]) }
}
