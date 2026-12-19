import { describe, expect, it } from 'vitest'
import { convexHull, decode, minAreaRect, regions, type Point } from './paddle'

describe('minAreaRect', () => {
  it('finds a level text line', () => {
    const points: Point[] = [[10, 20], [110, 20], [110, 40], [10, 40], [60, 30]]
    const rect = minAreaRect(convexHull(points))
    expect(rect.w).toBeCloseTo(100)
    expect(rect.h).toBeCloseTo(20)
    expect(rect.cx).toBeCloseTo(60)
    expect(rect.cy).toBeCloseTo(30)
    expect(Math.abs(rect.angle) % Math.PI).toBeCloseTo(0)
  })

  it('keeps a tilted line readable left to right', () => {
    const angle = (8 * Math.PI) / 180
    const corners: Point[] = ([[0, 0], [100, 0], [100, 10], [0, 10]] as Point[]).map(([x, y]) => [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)])
    const rect = minAreaRect(convexHull(corners))
    expect(rect.w).toBeCloseTo(100)
    expect(rect.h).toBeCloseTo(10)
    expect(rect.angle).toBeCloseTo(angle)
  })

  it('treats a clearly tall box as text running along its long side', () => {
    const rect = minAreaRect(convexHull([[0, 0], [10, 0], [10, 80], [0, 80]]))
    expect(rect.w).toBeCloseTo(80)
    expect(Math.abs(rect.angle)).toBeCloseTo(Math.PI / 2)
  })

  it('keeps a nearly square word level', () => {
    const rect = minAreaRect(convexHull([[0, 0], [20, 0], [20, 24], [0, 24]]))
    expect(rect.w).toBeCloseTo(20)
    expect(rect.h).toBeCloseTo(24)
    expect(Math.abs(Math.sin(rect.angle))).toBeCloseTo(0)
  })
})

describe('regions', () => {
  // A probability map with rectangles of the given score.
  function map(width: number, height: number, boxes: [number, number, number, number, number][]) {
    const values = new Float32Array(width * height)
    for (const [left, top, right, bottom, score] of boxes) {
      for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) values[y * width + x] = score
    }
    return values
  }

  it('finds a text line and grows its box by the unclip ratio', () => {
    const [rect, ...rest] = regions(map(80, 30, [[10, 10, 70, 20, 0.9]]), 80, 30)
    expect(rest).toEqual([])
    // A 60 x 10 region grows by area x 1.4 / perimeter = 600 x 1.4 / 140 = 6 on each side.
    expect(rect!.w).toBeCloseTo(72)
    expect(rect!.h).toBeCloseTo(22)
    expect(rect!.cx).toBeCloseTo(40)
    expect(rect!.cy).toBeCloseTo(15)
  })

  it('skips faint regions and slivers', () => {
    expect(regions(map(80, 30, [[10, 10, 70, 20, 0.3], [10, 25, 70, 27, 0.9]]), 80, 30)).toEqual([])
  })

  it('keeps separate lines apart', () => {
    expect(regions(map(80, 40, [[5, 5, 75, 12, 0.8], [5, 25, 40, 32, 0.8]]), 80, 40)).toHaveLength(2)
  })
})

describe('decode', () => {
  const dictionary = ['a', 'b', 'c']
  // Classes: 0 blank, 1-3 the dictionary, 4 space.
  function steps(...best: [number, number][]) {
    const output = new Float32Array(best.length * 5)
    best.forEach(([symbol, probability], t) => { output[t * 5 + symbol] = probability })
    return output
  }

  it('collapses repeats and drops blanks', () => {
    const result = decode(steps([1, 0.9], [1, 0.9], [0, 0.9], [1, 0.8], [4, 0.95], [3, 0.6]), 6, 5, 0, dictionary)
    expect(result.text).toBe('aa c')
    expect(result.confidence.map(value => Number(value.toFixed(2)))).toEqual([0.9, 0.8, 0.95, 0.6])
  })

  it('reads one item of a batch by offset', () => {
    const output = new Float32Array([...steps([2, 0.9]), ...steps([3, 0.7])])
    expect(decode(output, 1, 5, 5, dictionary).text).toBe('c')
  })
})
