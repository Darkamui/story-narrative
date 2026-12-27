import { describe, expect, it } from 'vitest'
import { columnsOf, placeNames, sidesOf, type Name } from './names'

const name = (side: Name['side'], y: number): Name => ({ side, height: 50, x: 0, y })

describe('names beside a model', () => {
  it('stand level with their points when there is room', () => {
    expect(placeNames([name('left', 100), name('right', 120), name('left', 300)], 80, { left: 600, right: 600 }, 10)).toEqual([100, 120, 300])
  })
  it('never overlap or leave the window, whatever the points do', () => {
    const names = [name('left', 590), name('left', 585), name('left', -40), name('right', 900), name('right', 900), name('right', 899)]
    const tops = placeNames(names, 80, { left: 500, right: 600 }, 10)
    for (const side of ['left', 'right'] as const) {
      const column = tops.filter((_, i) => names[i].side === side).sort((a, b) => a - b)
      column.forEach((top, i) => { expect(top).toBeGreaterThanOrEqual(i ? column[i - 1] + 60 : 80) })
      expect(column.at(-1)! + 50).toBeLessThanOrEqual(side === 'left' ? 500 : 600)
    }
    expect(tops[1]).toBeLessThan(tops[0])
  })
  it('stand in two rows, each in the order of its points', () => {
    expect(columnsOf([{ x: 90 }, { x: 10 }, { x: 40 }, { x: 5 }, { x: 5 }, { x: 1 }])).toEqual([2, 0, 1, 1, 2, 0])
  })
  it('share out still points between both sides', () => {
    expect(sidesOf([{ x: 80 }, { x: 10 }, { x: 40 }, { x: 50 }])).toEqual(['right', 'left', 'left', 'right'])
  })
})
