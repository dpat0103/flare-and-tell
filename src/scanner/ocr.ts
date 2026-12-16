import { createWorker, OEM } from 'tesseract.js'

export async function recognizeLabel(photoUrl: string, signal: AbortSignal) {
  const started = performance.now()
  const image = new Image()
  image.src = photoUrl
  await image.decode()
  signal.throwIfAborted()

  // Limit the OCR bitmap to keep large phone photos from exhausting worker memory.
  const scale = Math.min(1, 3600 / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Image processing is unavailable')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)

  const assets = new URL(`${import.meta.env.BASE_URL}ocr/`, location.href).href
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined
  let stop: () => void = () => {}
  let reportError: (error: Error) => void = () => {}
  const interrupted = new Promise<never>((_, reject) => {
    reportError = reject
    stop = () => reject(signal.reason)
    signal.addEventListener('abort', stop, { once: true })
  })
  const result = async () => {
    worker = await createWorker('eng', OEM.LSTM_ONLY, {
      workerPath: assets + 'worker.min.js',
      corePath: assets,
      langPath: assets,
      workerBlobURL: false,
      cacheMethod: 'none',
      errorHandler: () => reportError(new Error('The OCR worker could not read the image')),
    })
    // Worker initialization has no cancel API. Dispose when it settles after cancellation.
    if (signal.aborted) {
      await worker.terminate()
      signal.throwIfAborted()
    }
    const { data } = await worker.recognize(canvas)
    return { text: data.text.trim(), elapsed: Math.round(performance.now() - started) }
  }

  try {
    return await Promise.race([result(), interrupted])
  } finally {
    signal.removeEventListener('abort', stop)
    await worker?.terminate()
  }
}
