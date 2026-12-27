import { only, type FreeConfig } from '../../ui/model/story'
import { matches, smooth, span, type Camera, type Cut, type Part, type Pose, type View } from '../../ui/model/types'
import { crownPerSet, exploded, isStrap, kinds, moving, slowed, swingsPerSecond, wristAt, type Motion } from './model'

export const wide = (camera: Camera, narrow: Partial<Camera>) => (_: number, aspect: number): Camera => aspect < 1 ? { ...camera, ...narrow } : camera
/** The watch as it runs: `time` in seconds, on top of any other motion. */
export const going = (part: Part, time = 0, motion: Motion = {}) => moving(part, { swings: swingsPerSecond * time, ...motion })
/** Moves a part along the axis of the watch: towards the reader above zero. */
export const shifted = ({ p, ...rest }: Pose, by: number): Pose => ({ ...rest, p: [p[0], p[1], p[2] + by] })
const is = (part: Part, ...ids: string[]) => matches(part, ids)

/** How far the wheels of the winding stand off the barrel, and the rotor off the wheels. */
const windingUp = -7, rotorUp = -15
/** What the case is made of, and what is cut with it. The movement stays whole. */
export const shell = ['case', 'bezel', 'crystal', 'case-back', 'back-crystal', 'gaskets', 'casing-ring', 'dial', 'markers', 'crown']
export const halved = (): Cut[] => [{ axis: 'y', at: 0, keep: -1, only: shell }]
/** Opens the case: the crystal and bezel to the front, the back to the rear. */
const lids: Record<string, number> = { front_crystal: 11, bezel: 6.5, crystal_gasket: 4, back_gasket: -5, case_back: -8.5, window_gasket: -11, back_crystal: -14 }
const minutesPlayed = 20 / 60

export const views: readonly View[] = [
  { // The watch
    place: (part, _, time) => going(part, time), runs: true, tone: .04, parts: ['dial', 'minute-hand', 'seconds-hand', 'crown', 'case', 'strap'],
    camera: value => ({ az: -26 + 206 * smooth(value), el: 14 - 6 * smooth(value), fov: 24, pad: 1.06, fit: part => !isStrap(part) }),
    control: { type: 'play', label: 'Turn the watch over', low: 'Dial', high: 'Movement', initial: 0 },
  },
  { // Taken apart
    place: (part, value) => isStrap(part) ? null : exploded(part, value), tone: .04, parts: ['crystal', 'dial', 'main-plate', 'barrel', 'balance', 'rotor', 'case', 'case-back'],
    camera: wide({ az: -56, el: 16, fov: 22, pad: 1.03 }, { az: -28, el: 58 }),
    control: { type: 'range', label: 'Take the watch apart', low: 'Together', high: 'Apart', initial: 1 },
  },
  { // Energy
    place: (part, value) => {
      const pose = moving(part, wristAt(value))
      if (is(part, 'rotor', 'bearing')) return shifted(pose, rotorUp)
      if (is(part, 'reversing-wheel', 'pawls', 'reduction-wheel', 'ratchet', 'click')) return shifted(pose, windingUp)
      return is(part, 'main-plate', 'mainspring') || part.type === 'barrel' || part.type === 'barrel_arbor' ? pose : null
    },
    tone: .1, parts: ['rotor', 'reversing-wheel', 'pawls', 'reduction-wheel', 'ratchet', 'click', 'mainspring', 'barrel'],
    camera: wide({ az: 146, el: 24, fov: 24, pad: 1.04 }, { az: 160, el: 40 }),
    control: { type: 'play', label: 'Move the wrist', low: 'Still', high: 'Moved', initial: 0 },
  },
  { // The gear train
    place: (part, value) => is(part, 'barrel', 'centre-wheel', 'third-wheel', 'fourth-wheel', 'escape-wheel', 'main-plate') ? going(part, 60 * minutesPlayed * value) : null,
    tone: .08, parts: ['barrel', 'centre-wheel', 'third-wheel', 'fourth-wheel', 'escape-wheel', 'main-plate'],
    camera: () => ({ az: 164, el: 28, fov: 24, pad: 1.04, box: [[-6.5, -9.5, -3.4], [9.5, 12, -.5]] }),
    control: { type: 'play', label: 'Let 20 seconds pass', low: '0 s', high: '20 s', initial: 0 },
  },
  { // One beat
    place: (part, value) => is(part, 'escape-wheel', 'pallet-fork', 'pallet-stones', 'roller') || part.type === 'balance_staff' ? moving(part, { swings: slowed(value) }) : null,
    tone: .06, parts: ['escape-wheel', 'pallet-fork', 'pallet-stones', 'roller'],
    camera: () => ({ az: 172, el: 20, fov: 22, pad: 1.02, box: [[-6.2, -7.4, -2.6], [2.2, -1.4, -1.4]] }),
    control: { type: 'play', label: 'Play one full swing', low: 'Tick', high: 'Tock', initial: 0 },
  },
  { // The balance
    place: (part, value, time = 0) => is(part, 'balance', 'roller', 'hairspring', 'regulator', 'escape-wheel', 'pallet-fork', 'pallet-stones', 'main-plate') ? moving(part, { swings: swingsPerSecond * time * (value > .5 ? 1 : .1) }) : null,
    runs: true, tone: .1, parts: ['balance', 'hairspring', 'regulator', 'roller', 'pallet-fork', 'escape-wheel'],
    camera: () => ({ az: 158, el: 26, fov: 24, pad: 1.03, box: [[-10, -11.2, -4.4], [2.6, -.6, -1.5]] }),
    control: { type: 'choice', label: 'Speed', options: ['Ten times slower', 'Real speed'], initial: 0 },
  },
  { // The hands
    place: (part, value) => {
      const pose = moving(part, setting(value))
      if (is(part, 'minute-hand', 'hour-hand')) return shifted(pose, handsUp)
      return is(part, 'cannon-pinion', 'minute-wheel', 'hour-wheel', 'setting', 'main-plate') && part.type !== 'crown_tube' ? pose : null
    },
    tone: .06, parts: ['crown', 'stem', 'sliding-pinion', 'setting-wheel', 'minute-wheel', 'cannon-pinion', 'hour-wheel', 'hour-hand', 'minute-hand'],
    camera: wide({ az: 34, el: 26, fov: 24, pad: 1.04, box: [[-13, -12, -3.4], [24, 12, 5]] }, { az: 24, el: 34, box: [[-7, -9, -3.4], [24, 9, 7]] }),
    control: { type: 'play', label: 'Pull the crown and set the hands', low: 'Crown in', high: 'Three hours later', initial: 0 },
  },
  { // The case
    place: (part, value) => isStrap(part) ? null : shifted(moving(part, {}), (lids[part.type] ?? 0) * (1 - smooth(value))), tone: .06,
    parts: ['case', 'bezel', 'crystal', 'gaskets', 'casing-ring', 'case-back', 'back-crystal', 'crown'],
    camera: wide({ az: -26, el: 27, fov: 22, pad: 1.04 }, { az: -18, el: 36 }), cuts: halved,
    control: { type: 'range', label: 'Close the case', low: 'Open', high: 'Closed', initial: 1 },
  },
]

/** The hands are lifted off their wheels, so that the wheels can be seen. */
const handsUp = 4.5
/** The crown comes out first, then turns the hands three hours on. */
export function setting(value: number): Motion {
  const set = 3 * smooth((value - .16) / .84)
  return { pulled: span(value, 0, .13), set, crown: crownPerSet * set }
}

const plain = { explode: 0, cut: null, cutAt: .5, lift: 0, hidden: new Set<string>() }
export const free: FreeConfig = {
  opening: { ...plain, explode: 1, backdrop: 'studio' },
  place: (part, explode) => exploded(part, explode),
  presets: [
    { id: 'whole', name: 'Whole', settings: plain }, { id: 'exploded', name: 'Exploded', settings: { ...plain, explode: 1 } },
    { id: 'cutaway', name: 'Cutaway', settings: { ...plain, cut: 'y', hidden: new Set(['strap', 'buckle', 'lug-bars']) } },
    { id: 'movement', name: 'Movement only', settings: { ...plain, hidden: new Set(['case', 'bezel', 'crystal', 'case-back', 'back-crystal', 'gaskets', 'casing-ring', 'strap', 'buckle', 'lug-bars', 'dial', 'markers', 'crown_tube', 'clamp_screws_0', 'clamp_screws_1', 'clamp_screws_2']) } },
    { id: 'wheels', name: 'Wheels and spring only', settings: { ...plain, hidden: only(kinds, 'train', 'beat') } },
  ],
  reach: { x: [[-19.5, 23.6], [-19.5, 36.6]], y: [[-69.1, 69], [-85, 85]], z: [[-102, 4], [-67, 59]] },
  cuts: [{ axis: 'y', name: 'Across', start: .5, keep: -1 }, { axis: 'x', name: 'Along', start: .452, keep: 1 }, { axis: 'z', name: 'Level', start: .945, keep: -1 }],
  sides: [{ name: 'Corner', az: -34, el: 16 }, { name: 'Front', az: 0, el: 4 }, { name: 'Back', az: 180, el: 4 }, { name: 'Side', az: 90, el: 4 }, { name: 'Top', az: 0, el: 80 }],
  camera: cut => ({ az: cut === 'x' ? -62 : cut === 'y' ? -24 : -38, el: cut === 'y' ? 40 : 16, fov: 22, pad: 1.05 }),
}
