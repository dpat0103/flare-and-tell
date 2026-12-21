// PaddleOCR text detection and recognition on ONNX Runtime Web, without OpenCV.js.
// The official SDK bundles OpenCV.js, whose generated bindings need 'unsafe-eval'
// (ADR 0003). The few things OpenCV did for this pipeline (resizing, finding connected
// regions, rotated boxes and crops) are done here on raw pixels, so the worker that runs
// this needs no OffscreenCanvas, whose 2D context failed in the WebKit build the browser
// tests use.
//
// Array indexes below are in range by construction (pixel and tensor loops), hence the
// non-null assertions.
import * as ort from 'onnxruntime-web/wasm'

export type Point = [number, number]

export interface Line {
  text: string
  // Confidence of each character in text, 0 to 1, for flagging uncertain words.
  confidence: number[]
  box: Point[]
}

export interface Rect { cx: number, cy: number, w: number, h: number, angle: number }

// Values from the models' own inference.yml files.
const DETECTION = { thresh: 0.2, boxThresh: 0.4, unclipRatio: 1.4, minSize: 3, mean: [0.485, 0.456, 0.406], std: [0.229, 0.224, 0.225] }
const LINE_HEIGHT = 48
const MIN_LINE_WIDTH = 320
const MAX_LINE_WIDTH = 3200
const BATCH = 6

// RGBA pixels, row by row, as in ImageData.
export interface Pixels { data: Uint8ClampedArray, width: number, height: number }

// Writes the photo's pixels under a grid of points into a model's input tensor, in the
// BGR channel order the models were trained on. Each point averages a few bilinear
// samples when the grid is coarser than the photo, so shrinking does not alias.
function sampleInto(
  image: Pixels, tensor: Float32Array, offset: number, rowStride: number, width: number, height: number,
  at: (x: number, y: number) => Point, step: number, normalize: (value: number, channel: number) => number,
) {
  const samples = Math.min(4, Math.max(1, Math.ceil(step)))
  const plane = height * rowStride
  const { data } = image
  const value = new Float64Array(3)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      value.fill(0)
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const [px, py] = at(x + (sx + 0.5) / samples, y + (sy + 0.5) / samples)
          const fx = Math.min(image.width - 1, Math.max(0, px - 0.5))
          const fy = Math.min(image.height - 1, Math.max(0, py - 0.5))
          const x0 = Math.floor(fx), y0 = Math.floor(fy)
          const x1 = Math.min(image.width - 1, x0 + 1), y1 = Math.min(image.height - 1, y0 + 1)
          const ax = fx - x0, ay = fy - y0
          for (let c = 0; c < 3; c++) {
            const channel = 2 - c
            const top = data[(y0 * image.width + x0) * 4 + channel]! * (1 - ax) + data[(y0 * image.width + x1) * 4 + channel]! * ax
            const bottom = data[(y1 * image.width + x0) * 4 + channel]! * (1 - ax) + data[(y1 * image.width + x1) * 4 + channel]! * ax
            value[c] = value[c]! + top * (1 - ay) + bottom * ay
          }
        }
      }
      for (let c = 0; c < 3; c++) tensor[offset + c * plane + y * rowStride + x] = normalize(value[c]! / (samples * samples), c)
    }
  }
}

export function convexHull(points: Point[]) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: Point[]) => {
    const hull: Point[] = []
    for (const p of list) {
      while (hull.length >= 2 && cross(hull[hull.length - 2]!, hull[hull.length - 1]!, p) <= 0) hull.pop()
      hull.push(p)
    }
    return hull.slice(0, -1)
  }
  return half(sorted).concat(half(sorted.reverse()))
}

// The smallest rotated rectangle around a convex hull has one side along a hull edge, so
// trying each edge's direction finds it.
export function minAreaRect(hull: Point[]): Rect {
  let best: Rect = { cx: hull[0]![0], cy: hull[0]![1], w: 0, h: 0, angle: 0 }
  let bestArea = Infinity
  hull.forEach(([x1, y1], i) => {
    const [x2, y2] = hull[(i + 1) % hull.length]!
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
  })
  // Text runs along the long side, but a short word's box ("CI", "E") can be nearly
  // square. As in PaddleOCR, turn a box to vertical text only when it is clearly tall,
  // 1.5 times its width; otherwise keep the more level of the two readings. Angles stay
  // between -90 and 90 degrees so a line is never cut out upside down.
  const level = (rect: Rect) => {
    let angle = rect.angle
    if (angle > Math.PI / 2) angle -= Math.PI
    if (angle <= -Math.PI / 2) angle += Math.PI
    return { ...rect, angle }
  }
  const asFound = level(best)
  const turned = level({ ...best, w: best.h, h: best.w, angle: best.angle + Math.PI / 2 })
  if (asFound.h >= 1.5 * asFound.w) return turned
  if (turned.h >= 1.5 * turned.w) return asFound
  return Math.abs(turned.angle) < Math.abs(asFound.angle) ? turned : asFound
}

export function corners({ cx, cy, w, h, angle }: Rect): Point[] {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as Point[])
    .map(([u, v]) => [cx + u * cos - v * sin, cy + u * sin + v * cos])
}

// Detection runs on a copy no larger than maxSide, which keeps it fast enough on a phone.
// Lines are then cut from the full-size photo for recognition.
function detectionTensor(image: Pixels, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
  const width = Math.max(32, Math.round((image.width * scale) / 32) * 32)
  const height = Math.max(32, Math.round((image.height * scale) / 32) * 32)
  const tensor = new Float32Array(width * height * 3)
  const sx = image.width / width
  const sy = image.height / height
  sampleInto(image, tensor, 0, width, width, height, (x, y) => [x * sx, y * sy], Math.max(sx, sy),
    (value, c) => (value / 255 - DETECTION.mean[c]!) / DETECTION.std[c]!)
  return { tensor: new ort.Tensor('float32', tensor, [1, 3, height, width]), width, height }
}

// Finds text regions in the detector's probability map (DB post-processing): connected
// pixels above the threshold, scored by their mean probability, boxed, then grown back
// by the trained ratio because DB predicts a shrunken text kernel.
export function regions(map: Float32Array, width: number, height: number): Rect[] {
  const seen = new Uint8Array(width * height)
  const stack = new Int32Array(width * height)
  const found: Rect[] = []
  for (let start = 0; start < map.length; start++) {
    if (seen[start] || map[start]! <= DETECTION.thresh) continue
    let top = 0
    stack[top++] = start
    seen[start] = 1
    // Only edge pixels can shape the outline, so only they go to the hull. A large region
    // on a 2048-pixel map would otherwise make millions of points.
    const points: Point[] = []
    let total = 0
    let count = 0
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && map[y * width + x]! > DETECTION.thresh
    while (top) {
      const index = stack[--top]!
      const x = index % width
      const y = (index - x) / width
      total += map[index]!
      count++
      if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) points.push([x, y], [x + 1, y + 1])
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx
          const ny = y + dy
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
          const next = ny * width + nx
          if (!seen[next] && map[next]! > DETECTION.thresh) {
            seen[next] = 1
            stack[top++] = next
          }
        }
      }
    }
    if (total / count < DETECTION.boxThresh) continue
    const rect = minAreaRect(convexHull(points))
    if (rect.h < DETECTION.minSize) continue
    const grow = (rect.w * rect.h * DETECTION.unclipRatio) / (2 * (rect.w + rect.h))
    found.push({ ...rect, w: rect.w + 2 * grow, h: rect.h + 2 * grow })
  }
  return found
}

function lineWidth(rect: Rect) {
  return Math.min(MAX_LINE_WIDTH, Math.max(8, Math.ceil((LINE_HEIGHT * rect.w) / rect.h)))
}

// Cuts each line out of the full-size photo, straightened and scaled to the recognizer's
// 48-pixel height, and packs a batch into one tensor.
function recognitionTensor(image: Pixels, rects: Rect[]) {
  const width = Math.max(MIN_LINE_WIDTH, ...rects.map(lineWidth))
  const plane = LINE_HEIGHT * width
  const tensor = new Float32Array(rects.length * 3 * plane)
  rects.forEach((rect, n) => {
    const own = lineWidth(rect)
    const cos = Math.cos(rect.angle)
    const sin = Math.sin(rect.angle)
    const su = rect.w / own
    const sv = rect.h / LINE_HEIGHT
    // Beyond the line's own width the tensor stays 0, which is mid-grey after
    // normalizing, as in PaddleOCR's own resize step.
    sampleInto(image, tensor, n * 3 * plane, width, own, LINE_HEIGHT, (x, y) => {
      const u = x * su - rect.w / 2
      const v = y * sv - rect.h / 2
      return [rect.cx + u * cos - v * sin, rect.cy + u * sin + v * cos]
    }, Math.max(su, sv), value => value / 127.5 - 1)
  })
  return new ort.Tensor('float32', tensor, [rects.length, 3, LINE_HEIGHT, width])
}

// Greedy CTC decoding: take the likeliest symbol at each step, then drop repeats and the
// blank symbol (class 0). The class after the dictionary is a space.
export function decode(output: Float32Array, steps: number, classes: number, offset: number, dictionary: string[]) {
  let text = ''
  const confidence: number[] = []
  let previous = -1
  for (let t = 0; t < steps; t++) {
    const base = offset + t * classes
    let best = 0
    for (let c = 1; c < classes; c++) if (output[base + c]! > output[base + best]!) best = c
    if (best !== 0 && best !== previous) {
      text += dictionary[best - 1] ?? ' '
      confidence.push(output[base + best]!)
    }
    previous = best
  }
  return { text, confidence }
}

export interface ReaderOptions {
  // Where ONNX Runtime finds its WebAssembly file, unless its bytes are given as
  // wasmBinary, which lets the caller download every file itself and so tell a failed
  // download from a runtime that cannot start.
  wasm: ort.Env.WasmPrefixOrFilePaths
  wasmBinary?: Uint8Array
  // More than one thread needs a cross-origin isolated page, which the app is not.
  threads?: number
  maxSide?: number
}

export type ReadStage = 'finding' | 'reading'

export async function createReader(detection: Uint8Array, recognition: Uint8Array, dictionary: string[], options: ReaderOptions) {
  ort.env.wasm.wasmPaths = options.wasm
  if (options.wasmBinary) ort.env.wasm.wasmBinary = options.wasmBinary
  ort.env.wasm.numThreads = options.threads ?? 1
  const detector = await ort.InferenceSession.create(detection, { executionProviders: ['wasm'] })
  let recognizer: ort.InferenceSession
  try {
    recognizer = await ort.InferenceSession.create(recognition, { executionProviders: ['wasm'] })
  } catch (error) {
    // Free the first model's memory, or every retry would leave another copy behind.
    await detector.release()
    throw error
  }
  const [detectorInput] = detector.inputNames
  const [detectorOutput] = detector.outputNames
  const [recognizerInput] = recognizer.inputNames
  const [recognizerOutput] = recognizer.outputNames
  if (!detectorInput || !detectorOutput || !recognizerInput || !recognizerOutput) throw new Error('Unexpected model inputs')

  async function read(image: Pixels, onStage?: (stage: ReadStage, lines?: number) => void): Promise<Line[]> {
    onStage?.('finding')
    const input = detectionTensor(image, options.maxSide ?? 2048)
    const detected = await detector.run({ [detectorInput!]: input.tensor })
    const map = detected[detectorOutput!]!.data as Float32Array
    const scaleX = image.width / input.width
    const scaleY = image.height / input.height
    const rects = regions(map, input.width, input.height)
      .map(rect => ({ cx: rect.cx * scaleX, cy: rect.cy * scaleY, w: rect.w * scaleX, h: rect.h * scaleY, angle: rect.angle }))
      .filter(rect => rect.h >= DETECTION.minSize + 2)

    onStage?.('reading', rects.length)
    // Lines of similar shape share a batch, so little of each batch is padding.
    const order = rects.map((rect, index) => ({ rect, index })).sort((a, b) => a.rect.w / a.rect.h - b.rect.w / b.rect.h)
    const lines: (Line | undefined)[] = new Array(rects.length)
    for (let i = 0; i < order.length; i += BATCH) {
      const batch = order.slice(i, i + BATCH)
      const output = (await recognizer.run({ [recognizerInput!]: recognitionTensor(image, batch.map(item => item.rect)) }))[recognizerOutput!]!
      const [, steps = 0, classes = 0] = output.dims
      // A model whose character list does not match would decode to the wrong letters.
      if (classes !== dictionary.length + 2) throw new Error('Character list does not match the model')
      batch.forEach(({ rect, index }, n) => {
        lines[index] = { ...decode(output.data as Float32Array, steps, classes, n * steps * classes, dictionary), box: corners(rect) }
      })
    }
    return lines.filter((line): line is Line => !!line?.text.trim())
  }

  return { read, dispose: () => Promise.all([detector.release(), recognizer.release()]) }
}
