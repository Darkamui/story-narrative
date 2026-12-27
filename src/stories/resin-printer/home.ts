import type { Stream } from '../../ui/model/particles'
import { drawBack, leaves, through, type Spot } from '../../ui/model/opening'
import type { Vec3, View } from '../../ui/model/types'
import { exploded, filmTop, fullDrop, rides, sectionOf, type Section } from './model'
import { middle, sliceHeight, sliceImage } from './views'

/** When each section leaves: the machine opens from the top. */
const turns: Partial<Record<Section, number>> = { rides: .3, deck: .3, vat: .3, mask: .52, engine: .72, front: .9, rear: .9, left: .9, right: .9 }
const dipped = (value: number) => 1 - through(value, .04, .34)
const beams = [-9.4, -3.1, 3.1, 9.4].flatMap(x => [-.9, 5.9].map(z => [x, z] as const))
/** How far the light source and the screen have risen, as in the taken-apart view of the story. */
const screenUp = (value: number) => 18 * leaves(value, turns.mask!)

/** The printer on the homepage: a layer hardening under the amber cover, then the machine opening around its light. */
export const home: { view: View; spots: Spot[] } = {
  view: {
    place: (part, value) => {
      const section = sectionOf(part)
      if (section === 'cover') {
        // Beside the machine, a little nearer and higher than in the story.
        const k = through(value, .14, .62) * .8, { p } = exploded(part, k)
        return { p: [part.at[0] + (p[0] - part.at[0]) * .94, p[1] + 14 * k, p[2]] }
      }
      const end = exploded(part, 1).p, k = leaves(value, turns[section] ?? .9), at = part.at
      return { p: [at[0] + (end[0] - at[0]) * k, at[1] + (end[1] - at[1]) * k - (rides(part) ? fullDrop * dipped(value) : 0), at[2] + (end[2] - at[2]) * k] }
    },
    tone: 1, parts: [],
    camera: drawBack({
      near: { az: -34, el: 16, fov: 30, box: [[-11, 18, -3], [11, 32, 9]], aside: [.2, .02] }, far: { az: -30, el: 16, fov: 24, box: [[-21, 3, -16], [57, 84, 16]] },
      tall: { near: { az: -34, el: 16, fov: 30, box: [[-9, 17, -3], [9, 34, 9]], aside: [0, .14] }, far: { az: -58, el: 18, fov: 26, box: [[-21, 3, -16], [57, 84, 16]] } },
      drift: 10,
    }),
    light: value => {
      const on = through(value, .6, .84), lit = (k: number): Vec3 => [.12 * k * on, .04 * k * on, .42 * k * on]
      return { diffuser: lit(.8), collimator: lit(.5), lenses: lit(1), leds: lit(1) }
    },
    decals: value => [
      sliceImage('layer', [0, filmTop + .02, middle], sliceHeight(2.4), 1.6 * dipped(value)),
      sliceImage('mask', [0, 17.8 + screenUp(value), middle], sliceHeight(2.4), 2.2 * through(value, .66, .86)),
    ],
    streams: value => {
      const on = through(value, .7, .9)
      return on ? beams.map(([x, z]): Stream => ({ kind: 'uv', path: [[x, 32.5, z], [x, 43.5, z]], count: 24, size: .42, spread: 1.6, speed: .45, fade: .2, amount: on })) : []
    },
  },
  spots: [
    { id: 'tower', part: 'z_axis_tower', at: [.2, .85, 1] }, { id: 'plate', part: 'build_plate', at: [.5, .4, 1] }, { id: 'vat', part: 'vat', at: [.05, .5, 1] },
    { id: 'cover', part: 'cover', at: [.6, .75, 1] }, { id: 'engine-box', part: 'light_engine_housing', at: [.8, .5, 1] }, { id: 'chassis', part: 'front_panel', at: [.7, .5, 1] },
  ],
}
