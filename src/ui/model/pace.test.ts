import { describe, expect, it } from 'vitest'
import { Pace } from './pace'

const run = (pace: Pace, frames: number, gap: (scale: number) => number) => { for (let i = 0; i < frames; i++) pace.step(gap(pace.scale)) }

describe('resolution of moving pictures', () => {
  it('stays full while frames arrive on time', () => {
    const pace = new Pace(20)
    run(pace, 600, () => 16.7)
    expect(pace.scale).toBe(1)
  })
  it('drops until frames arrive on time, and goes no lower', () => {
    const pace = new Pace(20)
    run(pace, 100, scale => scale === 1 ? 26 : 16.7)
    expect(pace.scale).toBe(.8)
  })
  it('returns to full once a lighter view allows it', () => {
    const pace = new Pace(20)
    run(pace, 100, scale => 26 * scale)
    expect(pace.scale).toBeLessThan(1)
    pace.renew()
    run(pace, 400, () => 16.7)
    expect(pace.scale).toBe(1)
  })
  it('keeps the full resolution where a lower one does not help', () => {
    const pace = new Pace(20)
    run(pace, 400, () => 33.3)
    expect(pace.scale).toBe(1)
  })
  it('ignores a single long pause', () => {
    const pace = new Pace(20)
    run(pace, 60, () => 16.7)
    pace.step(900)
    run(pace, 60, () => 16.7)
    expect(pace.scale).toBe(1)
  })
})
