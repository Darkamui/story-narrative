import type { Stream } from '../../ui/model/particles'
import { only, type FreeConfig } from '../../ui/model/story'
import { smooth, type Camera, type Decal, type Part, type Pose, type Vec3, type View } from '../../ui/model/types'
import { cycleAt, exploded, filmTop, grownAt, kinds, objectHeight, plateFace, rides, sectionOf, type Section } from './model'

export const rest = (part: Part): Pose => ({ p: part.at })
export const raised = (part: Part, by: number): Pose => ({ p: [part.at[0], part.at[1] + by, part.at[2]] })
const near = (part: Part, ...sections: Section[]) => sections.includes(sectionOf(part))
export const wide = (camera: Camera, narrow: Partial<Camera>) => (_: number, aspect: number): Camera => aspect < 1 ? { ...camera, ...narrow } : camera

/** The middle of the light source, screen and vat, from front to back. */
export const middle = 2.5

/** The slice being hardened, drawn from the true cross-section of the object at that height. */
export const sliceImage = (id: string, at: Vec3, height: number, power: number): Decal => ({
  id, at, size: [22, 12.4], face: 'up', pixels: [1100, 620], power,
  draw: (context, _, slice) => {
    context.save(); context.setTransform(50, 0, 0, 50, 550 - 50 * at[0], 310 - 50 * at[2])
    context.shadowColor = '#7a3cff'; context.fillStyle = '#c9a8ff'
    for (const blur of [34, 12, 0]) { context.shadowBlur = blur; slice(context, 'print_sample', height) }
    context.restore()
  },
})
/** Height of the newest layer on the object itself, kept just inside its two ends. */
export const sliceHeight = (grown: number) => Math.min(plateFace - .06, Math.max(plateFace - objectHeight + .06, plateFace - grown + .06))

/** How far each layer of the light source is lifted off the next. */
const opened: Record<string, number> = { light_engine_heat_sink: -4, heat_cutout: -4, light_engine_lenses: 3, light_engine_diffuser: 2.4, light_engine_spacer: 2.4, light_engine_collimator: 5.4 }
const ledSites = [-9.4, -5.6, -1.9, 1.9, 5.6, 9.4].flatMap(x => [-.9, 2.5, 5.9].map(z => [x, z] as const))
const engineShift = -5, screenShift = -1.5, hanging = 27

/** The height already printed while one layer is watched, and how far the platform peels away. Travel is exaggerated. */
const printed = 4.4, peel = 3.2

/** What stays still around the platform. Loose screws and what hangs below the deck would only hang in the air. */
export const surrounds = (part: Part) => near(part, 'vat', 'mask', 'deck') && !['screw', 'vat-screw', 'motor', 'end-stop', 'earthing', 'drip-tray', 'cutouts'].includes(part.kind.id)

export const views: readonly View[] = [
  { // The printer
    place: rest, tone: .04, parts: ['cover', 'plate', 'vat', 'tower', 'touchscreen', 'panels'],
    camera: value => ({ az: -28 + 208 * smooth(value), el: 10 + 5 * Math.sin(Math.PI * value), fov: 26, pad: 1.1 }),
    control: { type: 'play', label: 'Walk around the printer', low: 'Front side', high: 'Rear side', initial: 0 },
  },
  { // Under the cover
    place: (part, value) => exploded(part, value), tone: .04, parts: ['plate', 'tower', 'vat', 'panel', 'engine-box', 'main-board', 'cover'],
    camera: wide({ az: -30, el: 14, fov: 24, pad: 1.04 }, { az: -62, el: 16 }),
    control: { type: 'range', label: 'Take the printer apart', low: 'Together', high: 'Apart', initial: 1 },
  },
  { // The light source
    place: part => near(part, 'engine') && part.kind.id !== 'screw' ? raised(part, opened[part.type] ?? 0) : null,
    tone: .72, parts: ['leds', 'lenses', 'diffuser', 'collimator', 'engine-box', 'heat-sink'],
    camera: () => ({ az: -30, el: 20, fov: 26, pad: 1.05 }),
    cuts: () => [{ axis: 'z', at: middle, keep: -1, only: ['engine-box', 'diffuser', 'collimator'] }],
    light: value => ({ leds: [.12 * value, .04 * value, .4 * value], lenses: [.12 * value, .04 * value, .42 * value], diffuser: [.09 * value, .034 * value, .32 * value], collimator: [.03 * value, .012 * value, .11 * value] }),
    streams: value => ledSites.map(([x, z]): Stream => ({ kind: 'uv', path: [[x, 9, z], [x, 13, z], [x, 26, z]], count: 16, size: .11, spread: .5, speed: .5, fade: .12, amount: value })),
    control: { type: 'range', label: 'Brightness of the light', low: 'Dark', high: 'Bright', initial: .8 },
  },
  { // The mask
    place: (part, value) => {
      if (part.kind.id === 'object') return raised(part, hanging - sliceHeight(grownAt(value)))
      if (part.kind.id === 'screw') return null
      return near(part, 'engine') ? raised(part, engineShift) : near(part, 'mask') ? raised(part, screenShift) : null
    },
    tone: .8, parts: ['panel', 'object', 'polarizers', 'collimator'],
    camera: () => ({ az: -24, el: 27, fov: 26, pad: 1.03, box: [[-10, 15, -2], [4.5, 31, 7]] }),
    cuts: () => [{ axis: 'y', at: hanging, keep: 1, only: ['object'] }],
    decals: value => [sliceImage('mask', [0, filmTop + screenShift + .02, middle], sliceHeight(grownAt(value)), 2.2)],
    light: () => ({ diffuser: [.09, .034, .32], collimator: [.07, .025, .25], object: [.004, .002, .012] }),
    streams: () => ledSites.map(([x, z]): Stream => ({ kind: 'uv', path: [[x, 13.3, z], [x, 16.6, z]], count: 5, size: .1, spread: .8, speed: .8, fade: .2 })),
    control: { type: 'play', label: 'Move through the slices', low: 'First layer', high: 'Last layer', initial: .45 },
  },
  { // One layer
    place: (part, value) => {
      if (rides(part)) return raised(part, filmTop + .04 - (plateFace - printed) + peel * cycleAt(value).lift)
      return surrounds(part) || near(part, 'engine') && part.kind.id !== 'screw' ? rest(part) : null
    },
    tone: .8, parts: ['object', 'resin', 'film', 'panel', 'diffuser', 'plate', 'vat'],
    camera: () => ({ az: -20, el: 13, fov: 26, pad: 1.02, box: [[-11.5, 14, 0], [5.5, 27, 5]] }),
    cuts: value => [
      { axis: 'z', at: middle, keep: -1, only: ['vat-parts', 'mask', 'deck', 'engine'] },
      { axis: 'y', at: filmTop + .04 + peel * cycleAt(value).lift, keep: 1, only: ['object'] },
    ],
    streams: value => {
      const { exposure, lift, phase } = cycleAt(value), flow = phase === 1 || phase === 2 ? Math.min(1, lift * 2.5) : 0, z = middle + .1
      const light = [-5, -4, -3.1, -2.2, -1.2].map((x): Stream => ({ kind: 'uv', path: [[x, 16.9, z], [x, 19.6, z]], count: 16, size: .09, spread: .3, speed: .9, fade: .15, amount: exposure }))
      const fresh = ([[-11.4, -6], [5, -.4]] as const).map(([from, to]): Stream => ({ kind: 'fresh', path: [[from, 19.75, z], [to, 19.75, z]], count: 6, size: .3, spread: .1, speed: .5, fade: .2, amount: flow }))
      return [...light, ...fresh]
    },
    light: value => { const { exposure } = cycleAt(value); return { diffuser: [.1 * exposure, .035 * exposure, .35 * exposure], collimator: [.06 * exposure, .02 * exposure, .22 * exposure], resin: [.012 * exposure, .004 * exposure, .05 * exposure], object: [.008 * exposure, .003 * exposure, .03 * exposure] } },
    control: { type: 'play', label: 'Print one layer', low: 'Expose', high: 'Ready again', initial: .5 },
  },
  { // The object
    place: (part, value) => {
      if (rides(part)) return raised(part, filmTop + .02 - plateFace + grownAt(value))
      return surrounds(part) ? rest(part) : null
    },
    tone: .16, parts: ['object', 'plate', 'plate-mount', 'resin', 'lead-screw'],
    camera: () => ({ az: -28, el: 15, fov: 26, pad: 1.03, box: [[-11, 17.5, 0], [5, 32, 6]] }),
    cuts: () => [{ axis: 'z', at: 5.4, keep: -1, only: ['vat-parts'] }, { axis: 'y', at: filmTop + .02, keep: 1, only: ['object'] }],
    decals: value => [sliceImage('layer', [0, filmTop + .01, middle], sliceHeight(grownAt(value)), .5 * Math.min(1, 8 * value * (1 - value)))],
    control: { type: 'play', label: 'Grow the object', low: 'Empty plate', high: 'Finished', initial: 1 },
  },
]

const plain = { explode: 0, cut: null, cutAt: .5, lift: 0, hidden: new Set<string>() }
export const free: FreeConfig = {
  opening: { ...plain, explode: 1, backdrop: 'studio' },
  place: (part, explode, lift) => exploded(part, explode, lift),
  presets: [
    { id: 'whole', name: 'Whole', settings: plain }, { id: 'exploded', name: 'Exploded', settings: { ...plain, explode: 1 } }, { id: 'cutaway', name: 'Cutaway', settings: { ...plain, cut: 'x', cutAt: .5, lift: 1 } },
    { id: 'uncovered', name: 'Without the cover', settings: { ...plain, hidden: new Set(['cover', 'cover_screw_left', 'cover_screw_right']) } },
    { id: 'optics', name: 'Light path only', settings: { ...plain, lift: 1, hidden: only(kinds, 'engine', 'mask', 'vat-parts', 'platform') } },
  ],
  reach: { x: [[-18.2, 18.2], [-26.5, 66]], y: [[0, 68.3], [0, 75]], z: [[-18.1, 18.1], [-26, 26]] },
  cuts: [{ axis: 'x', name: 'Across', start: .5, keep: 1 }, { axis: 'z', name: 'Along', start: .57, keep: -1 }, { axis: 'y', name: 'Level', start: .3, keep: -1 }],
  lift: 'Lower the platform',
  sides: [{ name: 'Corner', az: -30, el: 14 }, { name: 'Front', az: 0, el: 4 }, { name: 'Back', az: 180, el: 4 }, { name: 'Side', az: -90, el: 4 }, { name: 'Top', az: 0, el: 80 }],
  camera: cut => ({ az: cut === 'x' ? -58 : cut === 'z' ? -24 : -30, el: cut === 'y' ? 38 : 14, fov: 24, pad: 1.06 }),
}
