// Cleans up a phone photo before Tesseract reads it. Tesseract binarizes with one global
// threshold, which fails when glare, shadow or a curved bottle make one side of the label
// brighter than the other. Sauvola thresholding compares each pixel with its own
// neighbourhood instead, so uneven light stops hiding text.
export function binarize(source: CanvasImageSource & { width: number, height: number }, longSide = 3000) {
  const scale = longSide / Math.max(source.width, source.height)
  const width = Math.round(source.width * scale)
  const height = Math.round(source.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, width, height)
  const image = context.getImageData(0, 0, width, height)
  const { data } = image

  const luma = new Float64Array(width * height)
  for (let i = 0; i < luma.length; i++) luma[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]
  // A 3 x 3 average first, so sensor noise in dim photos does not become speckles that
  // Tesseract then tries to read as letters.
  const gray = new Float64Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let total = 0
      let count = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx
          const ny = y + dy
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
          total += luma[ny * width + nx]
          count++
        }
      }
      gray[y * width + x] = total / count
    }
  }

  // Integral images give each window's mean and variance in constant time.
  const stride = width + 1
  const sum = new Float64Array(stride * (height + 1))
  const squares = new Float64Array(stride * (height + 1))
  for (let y = 0; y < height; y++) {
    let row = 0
    let rowSquares = 0
    for (let x = 0; x < width; x++) {
      const value = gray[y * width + x]
      row += value
      rowSquares += value * value
      sum[(y + 1) * stride + x + 1] = sum[y * stride + x + 1] + row
      squares[(y + 1) * stride + x + 1] = squares[y * stride + x + 1] + rowSquares
    }
  }

  const radius = Math.max(8, Math.round(Math.max(width, height) / 80))
  const k = 0.2
  const MIN_CONTRAST = 8
  const range = 128
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius)
    const bottom = Math.min(height, y + radius + 1)
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius)
      const right = Math.min(width, x + radius + 1)
      const area = (bottom - top) * (right - left)
      const total = sum[bottom * stride + right] - sum[top * stride + right] - sum[bottom * stride + left] + sum[top * stride + left]
      const totalSquares = squares[bottom * stride + right] - squares[top * stride + right] - squares[bottom * stride + left] + squares[top * stride + left]
      const mean = total / area
      const deviation = Math.sqrt(Math.max(0, totalSquares / area - mean * mean))
      const threshold = mean * (1 + k * (deviation / range - 1))
      // Flat areas (no text nearby) become white rather than thresholding their noise.
      const value = deviation < MIN_CONTRAST || gray[y * width + x] > threshold ? 255 : 0
      const i = (y * width + x) * 4
      data[i] = data[i + 1] = data[i + 2] = value
    }
  }
  context.putImageData(image, 0, 0)
  return canvas
}
