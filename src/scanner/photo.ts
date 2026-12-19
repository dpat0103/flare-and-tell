import type { Pixels } from './paddle'

// Phone photos are up to about 50 megapixels. Reading needs far fewer, and the pixels are
// held in memory twice while reading, so larger photos are scaled down first.
const MAX_PHOTO_SIDE = 3072

// Decodes a photo on the page, where every browser can draw it, turned the way the camera
// held it. Throws when the file is not an image the browser can open.
export async function decodePhoto(file: Blob): Promise<Pixels> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch (error) {
    // Older Safari rejects 'from-image' as an unknown option, but already turns photos
    // upright by default. A file that is not an image fails again here.
    if (!(error instanceof TypeError)) throw error
    bitmap = await createImageBitmap(file)
  }
  const canvas = document.createElement('canvas')
  try {
    const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('2D canvas is unavailable')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return context.getImageData(0, 0, canvas.width, canvas.height)
  } finally {
    bitmap.close()
    // Safari limits the total canvas memory of a page and frees it late. Shrinking the
    // canvas releases it now, so repeated scans do not run out.
    canvas.width = 0
    canvas.height = 0
  }
}
