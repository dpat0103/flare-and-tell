import type { Condition, Label } from './labels'

const PHOTO_WIDTH = 2000
const PHOTO_HEIGHT = 1500

// Deterministic noise so every run scores the same pixels.
function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

export function panelText(label: Label) {
  return `INGREDIENTS: ${label.ingredients.join(', ')}.`
}

function wrap(context: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (context.measureText(next).width > width && line) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  lines.push(line)
  return lines
}

function drawCard(label: Label, condition: Condition) {
  const fontSize = { small: 14, clean: 30 }[condition as 'small' | 'clean'] ?? 22
  const width = condition === 'small' ? 760 : 1400
  const ink = condition === 'lowContrast' ? '#8c8778' : condition === 'inverted' ? '#f4f1ea' : '#1f1f1f'
  const paper = condition === 'lowContrast' ? '#e9e3d2' : condition === 'inverted' ? '#1d2a44' : '#fbfaf7'
  const padding = fontSize * 1.5

  const measure = document.createElement('canvas').getContext('2d')!
  measure.font = `${fontSize}px "${label.font}", sans-serif`
  const body = wrap(measure, panelText(label), width - padding * 2)
  const lineHeight = fontSize * 1.3
  const height = padding * 2 + lineHeight * (body.length + 3.5)

  const card = document.createElement('canvas')
  card.width = width
  card.height = Math.ceil(height)
  const context = card.getContext('2d')!
  context.fillStyle = paper
  context.fillRect(0, 0, width, card.height)
  context.fillStyle = ink
  context.textBaseline = 'top'
  context.font = `bold ${Math.round(fontSize * 1.4)}px "${label.font}", sans-serif`
  context.fillText(label.product, padding, padding)
  context.font = `${fontSize}px "${label.font}", sans-serif`
  let y = padding + lineHeight * 1.8
  for (const line of body) {
    context.fillText(line, padding, y)
    y += lineHeight
  }
  context.fillText(`Directions: ${label.directions}`, padding, y + lineHeight * 0.5)
  return card
}

// Maps the flat card onto a cylinder seen from the front: text bunches up and darkens
// toward the edges, and lines bow, as on a bottle.
function curve(card: HTMLCanvasElement) {
  const maxAngle = 1.1
  const out = document.createElement('canvas')
  out.width = Math.round(card.width * Math.sin(maxAngle) / maxAngle)
  out.height = card.height + 60
  const context = out.getContext('2d')!
  for (let x = 0; x < out.width; x++) {
    const u = (x / out.width) * 2 - 1
    const angle = Math.asin(u * Math.sin(maxAngle))
    const source = ((angle / maxAngle) + 1) / 2 * card.width
    const bow = 60 * (1 - Math.cos(angle))
    context.drawImage(card, source, 0, 1, card.height, x, bow, 1, card.height)
  }
  const shade = context.createLinearGradient(0, 0, out.width, 0)
  shade.addColorStop(0, 'rgba(0,0,0,0.45)')
  shade.addColorStop(0.5, 'rgba(0,0,0,0)')
  shade.addColorStop(1, 'rgba(0,0,0,0.45)')
  context.globalCompositeOperation = 'source-atop'
  context.fillStyle = shade
  context.fillRect(0, 0, out.width, out.height)
  return out
}

export async function renderPhoto(label: Label, condition: Condition, seed: number): Promise<Blob> {
  let card = drawCard(label, condition)
  if (condition === 'curved') card = curve(card)

  const photo = document.createElement('canvas')
  photo.width = PHOTO_WIDTH
  photo.height = PHOTO_HEIGHT
  const context = photo.getContext('2d')!
  const table = context.createLinearGradient(0, 0, PHOTO_WIDTH, PHOTO_HEIGHT)
  table.addColorStop(0, '#8a7a66')
  table.addColorStop(1, '#5e5244')
  context.fillStyle = table
  context.fillRect(0, 0, PHOTO_WIDTH, PHOTO_HEIGHT)

  const x = condition === 'partial' ? PHOTO_WIDTH - card.width * 0.78 : (PHOTO_WIDTH - card.width) / 2
  const y = (PHOTO_HEIGHT - card.height) / 2
  context.save()
  if (condition === 'blur') context.filter = 'blur(2px)'
  if (condition === 'rotated') {
    context.translate(PHOTO_WIDTH / 2, PHOTO_HEIGHT / 2)
    context.rotate((8 * Math.PI) / 180)
    context.translate(-PHOTO_WIDTH / 2, -PHOTO_HEIGHT / 2)
  }
  context.drawImage(card, x, y)
  context.restore()

  if (condition === 'glare') {
    const cx = x + card.width * 0.6
    const cy = y + card.height * 0.55
    const glare = context.createRadialGradient(cx, cy, 0, cx, cy, card.width * 0.22)
    glare.addColorStop(0, 'rgba(255,255,255,0.92)')
    glare.addColorStop(0.6, 'rgba(255,255,255,0.55)')
    glare.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = glare
    context.fillRect(0, 0, PHOTO_WIDTH, PHOTO_HEIGHT)
  }

  if (condition === 'dim') {
    const pixels = context.getImageData(0, 0, PHOTO_WIDTH, PHOTO_HEIGHT)
    const next = random(seed)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const noise = (next() - 0.5) * 40
      for (let c = 0; c < 3; c++) pixels.data[i + c] = pixels.data[i + c] * 0.42 + 12 + noise
    }
    context.putImageData(pixels, 0, 0)
  }

  const quality = condition === 'dim' ? 0.5 : condition === 'small' ? 0.75 : 0.85
  return new Promise((resolve, reject) => photo.toBlob(blob => blob ? resolve(blob) : reject(new Error('encode failed')), 'image/jpeg', quality))
}
