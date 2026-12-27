import { describe, expect, it } from 'vitest'
import { beatFromHash, cycleAt, groupOpacity, growthAt, lightRiseAt, mixPose, poseFor, shots } from './state'
import { beatIds, copy } from './content'

describe('resin guided tour', () => {
  it('settles every beat on the same pose whichever way the reader arrives', () => {
    for (let a = 0; a < shots.length; a++) for (let b = 0; b < shots.length; b++) {
      const forward = mixPose(poseFor(a), poseFor(b), .37)
      const reverse = mixPose(poseFor(b), poseFor(a), .63)
      forward.direction.forEach((value, index) => expect(value).toBeCloseTo(reverse.direction[index], 10))
      expect(forward.span).toBeCloseTo(reverse.span, 10)
      mixPose(poseFor(a), poseFor(b), 1).target.forEach((value, index) => expect(value).toBeCloseTo(poseFor(b).target[index], 10))
    }
    expect(poseFor(1).explosion).toBe(.62)
    expect(poseFor(0, 2).explosion).toBe(1)
    expect(poseFor(0, .5, 0, 2).span).toBeCloseTo(shots[0].span / 2)
    expect(poseFor(0, 0, 360).direction.map(n => n.toFixed(6))).toEqual(poseFor(0).direction.map(n => n.toFixed(6)))
  })
  it('maps hashes to beats and focuses assemblies by fading the rest', () => {
    expect(beatFromHash('#mask')).toBe(3)
    expect(beatFromHash('#unknown')).toBe(0)
    expect(groupOpacity('Cover', 0)).toBe(1)
    expect(groupOpacity('Cover', 2)).toBe(0)
    expect(groupOpacity('LightEngine', 2)).toBe(1)
  })
  it('exposes only while the platform is down, then lifts and returns', () => {
    expect(cycleAt(.14)).toMatchObject({ phase: 0, exposure: 1, lift: 0 })
    expect(cycleAt(.6)).toMatchObject({ phase: 2, exposure: 0, lift: 1 })
    expect(cycleAt(1)).toEqual({ phase: 3, exposure: 0, lift: 0 })
    for (let t = .28; t <= 1; t += .01) expect(cycleAt(t).exposure).toBe(0)
  })
  it('grows the object in whole layers and lets light reach the film', () => {
    expect(growthAt(0)).toBe(0)
    expect(growthAt(1)).toBe(1)
    expect(growthAt(.5) * 48).toBe(24)
    expect(lightRiseAt(0)).toBe(0)
    expect(lightRiseAt(1)).toBe(1)
  })
  it('includes every beat with an action and an observation in both languages', () => {
    for (const locale of ['en', 'fr'] as const) {
      expect(copy[locale].beats).toHaveLength(beatIds.length)
      for (const beat of copy[locale].beats) for (const field of ['label', 'title', 'body', 'look', 'action', 'detail', 'scene'] as const) expect(beat[field].length).toBeGreaterThan(3)
      expect(Object.keys(copy[locale].labels).sort()).toEqual(Object.keys(copy.en.labels).sort())
    }
    for (const shot of shots) for (const marker of shot.markers) expect(copy.en.labels).toHaveProperty(marker.part)
  })
})
