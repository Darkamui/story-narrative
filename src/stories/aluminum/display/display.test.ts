import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { countOf, movingIn, type FreeSettings } from '../../../ui/model/story'
import { kindById, kinds } from '../cell/kinds'
import { readParts, type LayoutFile } from '../cell/layout'
import { views } from '../cell/views'
import { story } from '../content'
import { tourIds } from '../data/tour'
import { cutPosition, cutsFor, free, freeView, opening, presets } from './free'
import { motions } from './motion'

const parts = readParts(JSON.parse(readFileSync('public/assets/cell-v2/layout.json', 'utf8')) as LayoutFile)
const view = (id: string) => views[tourIds.indexOf(id)]

describe('free view', () => {
  it('moves a cut through the whole cell, over a wider range when it is apart', () => {
    const axes = ['x', 'y', 'z'] as const
    axes.forEach((axis, index) => {
      const middles = parts.map(part => part.at[index])
      expect(cutPosition(axis, 0, 0)).toBeLessThanOrEqual(Math.min(...middles))
      expect(cutPosition(axis, 1, 0)).toBeGreaterThanOrEqual(Math.max(...middles))
      expect(cutPosition(axis, 0, 1)).toBeLessThan(cutPosition(axis, 0, 0))
      expect(cutPosition(axis, 1, 1)).toBeGreaterThan(cutPosition(axis, 1, 0))
    })
    expect(free.cuts.map(cut => cut.axis).sort()).toEqual(axes)
    for (const { start } of free.cuts) { expect(start).toBeGreaterThan(0); expect(start).toBeLessThan(1) }
    expect(cutsFor({ cut: null, cutAt: .5 }, 0)).toEqual([])
    expect(cutsFor({ cut: 'x', cutAt: .5 }, 0)).toHaveLength(1)
  })
  it('hides only known components in every preset and always leaves some', () => {
    for (const { id, settings } of presets) {
      expect([...settings.hidden].filter(kind => !kindById.has(kind)), id).toEqual([])
      expect(settings.hidden.size, id).toBeLessThan(kinds.length)
    }
  })
  it('raises only the anodes', () => {
    const live: { current: FreeSettings } = { current: { ...opening, explode: 0 } }, whole = freeView(live)
    const heights = () => parts.map(part => whole.place(part, 0)!.p[1])
    const before = heights()
    live.current = { ...live.current, lift: 1 }
    heights().forEach((height, index) => expect(height - before[index], parts[index].name).toBeCloseTo(parts[index].family === 'anodes' ? 1.6 : 0))
  })
})

describe('part facts', () => {
  it('counts the pieces of a component, and gives no count for assorted small ones', () => {
    const count = (id: string) => countOf(story, kindById.get(id)!, parts)
    expect(count('stem')).toBe(36)
    expect(count('yoke')).toBe(36)
    expect(count('seal')).toBeNull()
  })
})

describe('what is moving', () => {
  it('names each motion once and covers charge with current', () => {
    views.forEach((entry, index) => {
      const moving = movingIn(entry, entry.control?.initial ?? 0)
      expect(new Set(moving).size, tourIds[index]).toBe(moving.length)
      expect(moving.filter(kind => !(kind in motions)), tourIds[index]).toEqual([])
      if (entry.current) expect(moving, tourIds[index]).not.toContain('charge')
    })
    expect(movingIn(view('current'), 1)).toContain('current')
    expect(movingIn(view('reveal'), 0)).toEqual([])
  })
})
