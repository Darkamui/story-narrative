import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { assemblies } from '../data/assemblies'
import { tourIds } from '../data/tour'
import { equipment, itemById } from './equipment'
import { kindOfType, kinds } from './kinds'
import { readParts, type LayoutFile } from './layout'
import { alongPath, maxParticles } from '../../../ui/model/particles'
import { exploded, views } from './views'

const layout = JSON.parse(readFileSync('public/assets/cell-v2/layout.json', 'utf8')) as LayoutFile
const parts = readParts(layout)
const settings = [0, .1, .25, .5, .75, .9, 1]
const valuesOf = (index: number) => { const control = views[index].control; return control?.type === 'choice' ? control.options.map((_, option) => option) : settings }

describe('delivered cell model', () => {
  it('assigns every drawn shape to one component, and every component to an assembly', () => {
    // Loose stones are scattered over the crust parts instead of being placed one by one.
    expect(Object.keys(layout.types).filter(type => !kindOfType.has(type) && !type.startsWith('crust_rock_'))).toEqual([])
    expect(new Set(parts.map(part => part.name)).size).toBe(parts.length)
    const used = new Set(parts.map(part => part.kind.id))
    expect(kinds.filter(kind => !used.has(kind.id)).map(kind => kind.id)).toEqual([])
    const families = new Set<string>(assemblies.map(assembly => assembly.id))
    expect(kinds.filter(kind => !families.has(kind.family))).toEqual([])
    const ids = [...kinds, ...equipment].map(item => item.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('guided views', () => {
  it('has one view per stop, and lists only components it shows', () => {
    expect(views).toHaveLength(tourIds.length)
    views.forEach((view, index) => {
      expect(view.parts.length, tourIds[index]).toBeGreaterThan(0)
      expect(view.parts.filter(id => !itemById(id)), tourIds[index]).toEqual([])
      const drawn = new Set(valuesOf(index).flatMap(value => parts.filter(part => view.place(part, value)).map(part => part.kind.id)))
      const listed = view.parts.filter(id => kinds.some(kind => kind.id === id))
      expect(listed.filter(id => !drawn.has(id)), tourIds[index]).toEqual([])
    })
  })
  it('starts each control inside its range', () => {
    views.forEach(({ control }, index) => {
      if (!control) return
      expect(control.initial, tourIds[index]).toBeGreaterThanOrEqual(0)
      expect(control.initial, tourIds[index]).toBeLessThanOrEqual(control.type === 'choice' ? control.options.length - 1 : 1)
    })
  })
  it('places parts from the control value alone, so moving back gives the same picture', () => {
    views.forEach((view, index) => {
      const place = (value: number) => parts.map(part => view.place(part, value))
      const values = valuesOf(index), forward = values.map(value => JSON.stringify(place(value)))
      const reverse = [...values].reverse().map(value => JSON.stringify(place(value))).reverse()
      expect(reverse, tourIds[index]).toEqual(forward)
      const numbers = values.flatMap(value => place(value).flatMap(pose => pose ? [...pose.p, ...(pose.scale ?? [])] : []))
      expect(numbers.every(Number.isFinite), tourIds[index]).toBe(true)
    })
  })
  it('keeps the moving grains within what the renderer can draw', () => {
    views.forEach((view, index) => {
      for (const value of valuesOf(index)) expect((view.streams?.(value) ?? []).reduce((sum, stream) => sum + stream.count, 0), tourIds[index]).toBeLessThanOrEqual(maxParticles)
    })
  })
})

describe('exploded cell', () => {
  it('is the assembled cell at zero, and at one has moved nearly every assembly', () => {
    const moved = new Set<string>()
    for (const part of parts) {
      expect(exploded(part, 0).p).toEqual(part.at)
      if (exploded(part, 1).p.some((value, axis) => Math.abs(value - part.at[axis]) > .01)) moved.add(part.family)
    }
    expect(moved.size).toBeGreaterThanOrEqual(assemblies.length - 2)
  })
})

describe('particle paths', () => {
  it('runs by length, clamps at the ends and reports the direction', () => {
    const bend: [number, number, number][] = [[0, 0, 0], [1, 0, 0], [1, 3, 0]]
    expect(alongPath(bend, 0)).toEqual([0, 0, 0])
    expect(alongPath(bend, .25)).toEqual([1, 0, 0])
    const direction: [number, number, number] = [0, 0, 0]
    expect(alongPath(bend, .625, [0, 0, 0], direction)).toEqual([1, 1.5, 0])
    expect(direction).toEqual([0, 1, 0])
    expect(alongPath(bend, 2)).toEqual([1, 3, 0])
    expect(alongPath([[1, 1, 1], [1, 1, 1]], .5)).toEqual([1, 1, 1])
  })
})
