/** How the model is drawn. Standard suits the graphics built into most processors; HD asks for a strong graphics card. */
export type Quality = 'hd' | 'standard' | 'low'
export type Settings = {
  /** Samples per pixel in one frame. The other levels gather their samples over several frames. */
  samples: number
  /** Contact shade and glow. */
  effects: boolean
  shadow: number
  softness: number
  /** Highest number of canvas pixels per CSS pixel. */
  density: number
  /** Average time between frames, in milliseconds, above which the resolution drops while the picture moves. */
  late: number
}
export const settings: Record<Quality, Settings> = {
  hd: { samples: 4, effects: true, shadow: 3072, softness: 3.5, density: 2, late: 34 },
  standard: { samples: 0, effects: true, shadow: 2048, softness: 2.4, density: 2, late: 20 },
  low: { samples: 0, effects: false, shadow: 1024, softness: 2, density: 1.75, late: 20 },
}

const steps = [1, .8, .64]
/** Chooses the resolution of moving pictures from the time between frames. Pictures at rest are always drawn in full. */
export class Pace {
  private level = 0
  private average = 0
  private frames = 0
  private first = 0
  private wait = 120
  private off = false
  private failures = 0
  constructor(private late: number) {}
  get scale() { return steps[this.level] }
  /** Another view may cost less, so a higher resolution is worth trying again soon. */
  renew() { this.wait = 120; this.frames = 0; if (this.failures < 2) this.off = false }
  step(gap: number) {
    if (this.off || gap <= 0 || gap > 220) return
    // The first frames after a change carry the cost of the change itself.
    this.average = this.frames < 4 ? gap : this.average + (gap - this.average) * .12
    if (++this.frames < 16) return
    if (this.average > this.late) {
      if (this.level < steps.length - 1) { if (!this.level) this.first = this.average; this.level++; this.frames = 0 }
      // Something other than the number of pixels sets the speed, such as a screen that saves power.
      else if (this.average > this.first * .9) { this.level = 0; this.off = true; this.failures++ }
    } else if (this.level && this.frames > this.wait) { this.level--; this.frames = 0; this.wait *= 2 }
  }
}
