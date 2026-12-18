import { createEngine, type EngineName } from './engines'
import { conditions, labels, type Condition } from './labels'
import { renderPhoto } from './render'
import { score, type Score } from './score'

export interface Result extends Score {
  label: string
  condition: Condition
  ms: number
  text: string
}

async function photos(only?: { labels?: string[], conditions?: Condition[] }) {
  const set: { label: (typeof labels)[number], condition: Condition, blob: Blob }[] = []
  let seed = 1
  for (const label of labels) {
    if (only?.labels && !only.labels.includes(label.id)) continue
    for (const condition of conditions) {
      if (only?.conditions && !only.conditions.includes(condition)) continue
      set.push({ label, condition, blob: await renderPhoto(label, condition, seed++) })
    }
  }
  return set
}

async function run(name: EngineName, options: { threads?: number, labels?: string[], conditions?: Condition[] } = {}) {
  await document.fonts.ready
  const set = await photos(options)
  const started = performance.now()
  const engine = await createEngine(name, options.threads)
  const initMs = Math.round(performance.now() - started)
  const results: Result[] = []
  for (const { label, condition, blob } of set) {
    // Decoding is included: in the app the photo arrives as an encoded file too.
    const begin = performance.now()
    const bitmap = await createImageBitmap(blob)
    const text = await engine.read(bitmap)
    const ms = Math.round(performance.now() - begin)
    bitmap.close()
    results.push({ label: label.id, condition, ms, text, ...score(text, label.ingredients) })
    console.info(`bench ${name} ${label.id}/${condition} ${ms} ms`)
  }
  await engine.dispose()
  return { name, initMs, results }
}

async function sample(labelId: string, condition: Condition) {
  const label = labels.find(item => item.id === labelId)!
  const blob = await renderPhoto(label, condition, 1)
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

Object.assign(window, { bench: { run, sample } })
