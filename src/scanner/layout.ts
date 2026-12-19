import type { TextLine } from './ingredients'
import type { Line } from './paddle'

// The detector returns text boxes in no particular order. Put them in reading order: undo
// the label's overall tilt, group boxes that share a row, then read each row left to right.
export function readingOrder(lines: Line[]): TextLine[] {
  const angles = lines.map(({ box: [a, b] }) => (a && b ? Math.atan2(b[1] - a[1], b[0] - a[0]) : 0)).sort((a, b) => a - b)
  const tilt = angles[Math.floor(angles.length / 2)] ?? 0
  const cos = Math.cos(-tilt)
  const sin = Math.sin(-tilt)
  const placed = lines.map(line => {
    const points = line.box.map(([x, y]) => [x * cos - y * sin, x * sin + y * cos] as const)
    const ys = points.map(([, y]) => y)
    const top = Math.min(...ys)
    const bottom = Math.max(...ys)
    return { line, x: Math.min(...points.map(([x]) => x)), y: (top + bottom) / 2, height: bottom - top }
  }).sort((a, b) => a.y - b.y)

  const rows: (typeof placed)[] = []
  for (const box of placed) {
    const row = rows.at(-1)
    // Same row when the centres are closer than half the shorter box's height.
    if (row?.[0] && Math.abs(row[0].y - box.y) < Math.min(row[0].height, box.height) / 2) row.push(box)
    else rows.push([box])
  }
  return rows.map(row => {
    const parts = row.sort((a, b) => a.x - b.x).map(box => box.line)
    return {
      text: parts.map(part => part.text).join(' '),
      confidence: parts.flatMap((part, i) => (i ? [1, ...part.confidence] : part.confidence)),
    }
  })
}
