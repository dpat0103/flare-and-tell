import { describe, expect, it } from 'vitest'
import { readingOrder } from './layout'
import { corners, type Line } from './paddle'

function line(text: string, cx: number, cy: number, angle = 0): Line {
  return { text, confidence: [...text].map(() => 0.9), box: corners({ cx, cy, w: text.length * 10, h: 20, angle }) }
}

describe('readingOrder', () => {
  it('reads rows top to bottom and boxes in a row left to right', () => {
    const lines = [line('second row', 100, 60), line('right', 300, 20), line('left', 60, 22)]
    expect(readingOrder(lines).map(row => row.text)).toEqual(['left right', 'second row'])
  })

  it('keeps rows apart on a tilted label', () => {
    const angle = (10 * Math.PI) / 180
    // Two long lines on a label tilted 10 degrees: the first line's right end sits lower
    // than the second line's left end.
    const first = line('INGREDIENTS: Water, Glycerin, Lanolin', 200, 100, angle)
    const second = line('Directions: apply daily', 150 - 30 * Math.sin(angle), 100 + 30 * Math.cos(angle), angle)
    expect(readingOrder([second, first]).map(row => row.text)).toEqual(['INGREDIENTS: Water, Glycerin, Lanolin', 'Directions: apply daily'])
  })

  it('joins confidences with a confident space between boxes', () => {
    const [row] = readingOrder([line('ab', 20, 20), line('cd', 80, 20)])
    expect(row?.confidence).toEqual([0.9, 0.9, 1, 0.9, 0.9])
  })

  it('returns nothing for no lines', () => {
    expect(readingOrder([])).toEqual([])
  })
})
