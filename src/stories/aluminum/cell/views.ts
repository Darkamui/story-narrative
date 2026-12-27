import type { Stream as ModelStream, StreamLook } from '../../../ui/model/particles'
import type { Part, Vec3 } from './layout'

/** Where a part sits in a view. `null` means the part is not part of the view at all. */
export type Pose = { p: Vec3; tilt?: number; scale?: Vec3 }
export type Axis = 'x' | 'y' | 'z'
/** Keeps the side of a plane that `keep` points to. `skip` lists kinds and part names that stay whole. */
export type Cut = { axis: Axis; at: number; keep: 1 | -1; skip?: readonly string[] }
export type Camera = { az: number; el: number; fov?: number; pad?: number; fit?: (part: Part) => boolean; box?: [Vec3, Vec3] }
export type StreamKind = 'alumina' | 'bubble' | 'oxide' | 'metal' | 'charge' | 'heat' | 'air' | 'solute'
export type Stream = ModelStream<StreamKind>
export const streamLooks: Record<StreamKind, StreamLook> = {
  alumina: { color: [.96, .95, .92], alpha: 1, shape: 0 },
  bubble: { color: [1, .86, .68], alpha: .85, shape: 1 },
  oxide: { color: [.35, .75, 1], alpha: 1, shape: 0, glow: .5 },
  metal: { color: [.93, .95, 1], alpha: 1, shape: 0, glow: .35 },
  charge: { color: [1, .74, .2], alpha: 1, shape: 3, glow: 1.6 },
  heat: { color: [1, .42, .1], alpha: .95, shape: 3, glow: 1.3 },
  air: { color: [.72, .84, 1], alpha: .22, shape: 2 },
  solute: { color: [1, .9, .7], alpha: .85, shape: 0, glow: .7 },
}
export type Control =
  | { type: 'range'; label: string; low: string; high: string; initial: number }
  | { type: 'play'; label: string; low: string; high: string; initial: number }
  | { type: 'choice'; label: string; options: readonly string[]; initial: number }
export type ExtraId = 'grain' | 'film' | 'tapping' | 'casting'
export type View = {
  place: (part: Part, value: number) => Pose | null
  /** `aspect` is the width of the free area over its height, so that long subjects can be framed for a narrow screen. */
  camera: (value: number, aspect: number) => Camera
  /** 0 is a daylight studio for cold parts; 1 is darkness for the hot process. */
  tone: number
  hall?: boolean
  /** Strength of the light given off by the bath. */
  glow?: number
  /** 1 while neighbouring parts are in place, so the interior is naturally dark. */
  closed?: (value: number) => number
  cuts?: (value: number) => Cut[]
  streams?: (value: number) => Stream[]
  /** Kinds along which the current is shown travelling. */
  current?: Partial<Record<string, Vec3>>
  /** Pulses of current per metre. */
  flowScale?: number
  /** 0 is opaque, 1 lets you look into the bath. */
  clearBath?: number
  floor?: number
  extra?: { id: ExtraId; value: (value: number) => number }
  control?: Control
  /** Kinds (kinds.ts) and equipment (equipment.ts) named in the view's part list, most important first. */
  parts: readonly string[]
  /** Kinds given a quiet highlight on arrival. */
  accent?: readonly string[]
}

const narrow = (aspect: number) => aspect < 1.25
const clamp = (value: number) => Math.max(0, Math.min(1, value))
export const smooth = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t) }
/** Progress of a sub-step running from `a` to `b` of the whole. */
export const span = (value: number, a: number, b: number) => smooth((value - a) / (b - a))
const move = (part: Part, x = 0, y = 0, z = 0): Pose => ({ p: [part.at[0] + x, part.at[1] + y, part.at[2] + z] })
const side = (part: Part) => part.at[2] < -.02 ? -1 : part.at[2] > .02 ? 1 : 0
const has = (...keys: string[]) => (part: Part) => keys.includes(part.kind.id) || keys.includes(part.family)
const number = (part: Part) => Number(part.name.match(/\[(\d+)\]/)?.[1] ?? 0)
/** The 18 positions along the cell; both rows share an index. */
export const anodeSlot = (part: Part) => part.family === 'anodes' ? Math.round((part.at[0] + 7.225) / .85) : -1
const front = (part: Part) => part.at[2] > 0
const anode = (slot: number, row: 'front' | 'back') => (part: Part) => part.family === 'anodes' && anodeSlot(part) === slot && front(part) === (row === 'front')

const layerHeights: Partial<Record<string, number>> = {
  insulation: 1.3, 'brick-low': 1.85, 'brick-high': 2.4, bedding: 2.95, bar: 3.5, backing: 3.9, sidewall: 3.9, 'cathode-block': 3.9, ramming: 5, ledge: 6, pad: 6.45, bath: 7, cover: 8,
}
/** The cell taken apart: linings and layers stack upwards, conductors and the hood move outwards. Zero is assembled. */
export function exploded(part: Part, amount: number): Pose {
  if (amount <= 0) return move(part)
  const a = smooth(amount), s = side(part), id = part.kind.id
  const layer = layerHeights[id]
  if (layer !== undefined) return move(part, 0, layer * a, 0)
  switch (part.family) {
    case 'shell': return id === 'cradle' ? move(part, 0, -1.3 * a, 0) : id === 'buttress' ? move(part, Math.sign(part.at[0]) * 1.4 * a, 0, 0) : id === 'deck' ? move(part, 0, .75 * a, s * .5 * a) : id === 'bar-seal' ? move(part, 0, 0, s * .7 * a) : move(part)
    case 'anodes': return move(part, 0, (9.4 + ({ block: 0, yoke: .55, stem: 1.15, clamp: 1.15 }[id] ?? 0)) * a, (id === 'clamp' ? s * .5 : s * .25) * a)
    case 'busbars': return id === 'riser' || id === 'arm' ? move(part, 0, (id === 'arm' ? 11 : 8) * a, 1.8 * a) : id === 'flex' ? move(part, 0, 0, s * 1.6 * a) : move(part, 0, -.2 * a, s * 2.4 * a)
    case 'hardware': return id === 'pedestal' ? move(part, 0, -1.1 * a, s * 2.4 * a) : id === 'support' ? move(part, 0, -.6 * a, s * 2.2 * a) : move(part, 0, ({ base: 11.8, jack: 12.7, screw: 13.4, shaft: 13.1 }[id] ?? 12) * a, s * .5 * a)
    case 'frame': return move(part, 0, ({ beam: 11.7, column: 12.6, girder: 14, rail: 15 }[id] ?? 13) * a, id === 'beam' ? s * .3 * a : 0)
    case 'feeders': return move(part, 0, ({ chute: 15.2, chisel: 15.6, hopper: 16.4, breaker: 17.2, 'air-line': 18.2 }[id] ?? 16) * a, 0)
    case 'gas': return move(part, 2.6 * a, 15.4 * a, 0)
    case 'hood': return id === 'panel' ? move(part, 0, 9.6 * a, s * 3 * a) : id === 'end' ? move(part, Math.sign(part.at[0]) * 2.2 * a, 9.6 * a, 0) : id === 'door' ? move(part, Math.sign(part.at[0]) * 3.5 * a, 9.6 * a, 0) : id === 'roof' ? move(part, 0, 19.4 * a, 0) : move(part, 0, 10.6 * a, s * 2.2 * a)
    default: return move(part)
  }
}

const inCell = has('shell', 'lining', 'cathode', 'metal', 'bath', 'crust', 'anodes')
const middle = 9 // slot at x = 0.425
const pit = has('shell', 'lining', 'cathode', 'metal', 'bath', 'crust')
const slab = (half: number, skip?: string[]): Cut[] => [{ axis: 'x', at: half, keep: -1, skip }, { axis: 'x', at: -half, keep: 1, skip }]
const pair = (part: Part) => anode(8, 'front')(part) || anode(9, 'front')(part)

/** Conventional current: down through the anodes, across the bath, out through the bars. */
const circuit: Partial<Record<string, Vec3>> = {
  supply: [1, 0, 0], riser: [0, 1, 0], arm: [0, 0, -1], beam: [1, 0, 0], stem: [0, -1, 0], yoke: [0, -1, 0], block: [0, -1, 0],
  pad: [0, -1, 0], 'cathode-block': [0, -1, 0], bar: [0, 0, 1], flex: [0, 0, 1], collector: [1, 0, 0],
}

// ---- The interface between one anode and the metal -------------------------------------------------
const lift = .022, gapTop = .956 + lift, bathTop = 1.13, metalTop = .93
const interfacePlace = (part: Part) => pair(part) && part.kind.id !== 'clamp' && part.kind.id !== 'stem' ? move(part, 0, lift, 0) : has('bath', 'metal')(part) || part.kind.id === 'cathode-block' ? move(part) : null
const interfaceCuts = (half: number): Cut[] => [{ axis: 'z', at: 1.05, keep: -1 }, ...slab(half)]
const interfaceBox: [Vec3, Vec3] = [[-.9, .72, .9], [.9, 1.4, 1.05]], closeBox: [Vec3, Vec3] = [[-.42, .84, .95], [.92, 1.2, 1.05]]
const effect = (level: number): View => ({
  place: interfacePlace, tone: .92, glow: .55, clearBath: .82, cuts: () => interfaceCuts(1.25),
  camera: () => ({ az: 6, el: 7, fov: 26, pad: 1.04, box: closeBox }),
  extra: { id: 'film', value: value => span(value, .3, .85) },
  streams: value => {
    const good = 1 - span(value, .15, .8)
    const rise = (x: number, amount: number): Stream[] => [-1, 1].map(s => ({ kind: 'bubble', path: [[x + s * .06, gapTop - .008, .98], [x + s * .36, gapTop - .008, .98], [x + s * .405, 1.0, .99], [x + s * .415, bathTop, .99]], count: 26, size: .017, spread: .02, speed: .16, amount }))
    return [...rise(-.425, 1), ...rise(.425, .25 + .75 * good),
      { kind: 'solute', path: [[-.8, 1.0, 1.0], [-.05, .945, 1.0]], count: 46, size: .009, spread: .1, speed: .03 },
      { kind: 'solute', path: [[.05, .945, 1.0], [.8, 1.0, 1.0]], count: 46, size: .009, spread: .1, speed: .03, amount: good }]
  },
  control: { type: 'range', label: 'Dissolved alumina', low: 'Enough', high: 'Too little', initial: level },
  parts: ['block', 'bath', 'pad'],
})

// ---- The feeder ------------------------------------------------------------------------------------
const feeder = (part: Part) => part.family === 'feeders' && (part.kind.id === 'air-line' || number(part) === 2)
const feedCuts = (skip: string[]): Cut[] => [{ axis: 'z', at: .02, keep: -1, skip }, ...slab(1.7, ['hopper', 'chute', 'chisel', 'breaker'])]
export const chiselDrop = (value: number) => .34 * (span(value, .04, .2) - span(value, .3, .48))

// ---- Tapping: the same cell, cut to a slab, with the ladle beside it --------------------------------
const tapping = (camera: Camera, value: (v: number) => number, control: Control): View => ({
  place: part => pit(part) && part.kind.id !== 'cradle' && part.kind.id !== 'buttress' ? move(part) : null,
  cuts: () => [{ axis: 'z', at: .3, keep: -1 }, { axis: 'x', at: .9, keep: -1 }, { axis: 'x', at: -2.1, keep: 1 }],
  tone: .9, glow: .8, closed: () => .4, floor: -.05, camera: () => camera, extra: { id: 'tapping', value }, control, parts: ['tap-tube', 'tap-crucible', 'tap-vacuum', 'melt', 'pad', 'bath', 'cover', 'ledge'],
})
const casting = (camera: Camera, value: (v: number) => number, parts: string[], control?: Control, tone = .9): View => ({
  place: () => null, tone, floor: 0, camera: () => camera, extra: { id: 'casting', value }, control, parts,
})
const castBox: [Vec3, Vec3] = [[-4.1, 0, -1.2], [3, 2.2, 1.2]]

/** One entry per guided view, in the order of data/tour.ts. */
export const views: readonly View[] = [
  { // The grain
    place: () => null, tone: .06, floor: 0, camera: () => ({ az: 24, el: 14, fov: 28, pad: 1.1, box: [[-1.15, 0, -1.1], [1.15, 1.9, 1.1]] }),
    extra: { id: 'grain', value: value => value }, parts: ['grain', 'powder'],
    control: { type: 'range', label: 'Look closer', low: 'Powder', high: 'One grain', initial: 1 },
  },
  { // The whole pot in its hall
    place: (part, value) => part.kind.id === 'panel' && front(part) ? { ...move(part, 0, -.5 * span(value, 0, 1), 1.5 * span(value, 0, .8)), tilt: 1.05 * span(value, .2, 1) }
      : value > 0 && part.kind.id === 'seal' && front(part) && part.type === 'hood_joint' ? move(part, 0, .9 * span(value, 0, .5), 0) : move(part),
    tone: .9, hall: true, glow: .5, floor: -.44, closed: () => 1, camera: (_, aspect) => narrow(aspect) ? { az: 40, el: 7, fov: 50, pad: .92, box: [[-3, .2, -2.2], [8, 4.4, 2.6]] } : { az: 9, el: 9, fov: 46, pad: .94, box: [[-8.3, -.4, -2.6], [8.3, 4.6, 2.6]] },
    control: { type: 'range', label: 'Front panels', low: 'Closed', high: 'Open', initial: 0 }, parts: ['panel', 'tub', 'hopper', 'duct', 'riser', 'cradle'],
  },
  { // The assemblies
    place: exploded, tone: .04, camera: () => ({ az: -34, el: 14, fov: 24, pad: 1.03 }), closed: value => 1 - span(value, 0, .3),
    control: { type: 'range', label: 'Take the cell apart', low: 'Together', high: 'Apart', initial: 1 }, parts: ['roof', 'hopper', 'girder', 'beam', 'block', 'cover', 'pad', 'cathode-block', 'brick-high', 'tub'],
  },
  { // The hood
    place: (part, value) => {
      const a = smooth(value), s = side(part)
      if (part.family === 'hood') return part.kind.id === 'panel' ? { ...move(part, 0, .25 * a, s * 1.7 * a), tilt: 0 } : part.kind.id === 'roof' ? move(part, 0, 1.9 * a, 0) : part.kind.id === 'seal' ? move(part, 0, 1.05 * a, s * .5 * a)
        : part.kind.id === 'door' ? move(part, Math.sign(part.at[0]) * 1.9 * a, 0, 0) : move(part, Math.sign(part.at[0]) * .8 * a, 0, 0)
      return has('anodes', 'crust', 'beam', 'deck')(part) ? move(part) : null
    },
    tone: .06, glow: .6, closed: value => 1 - .7 * smooth(value), camera: (_, aspect) => ({ az: narrow(aspect) ? -56 : -30, el: 25, fov: 28, pad: 1.03 }),
    control: { type: 'range', label: 'Hood', low: 'Closed', high: 'Lifted away', initial: 1 }, parts: ['panel', 'roof', 'end', 'door', 'seal', 'deck'], accent: ['panel'],
  },
  { // The conductors
    place: (part, value) => {
      const a = smooth(value), s = side(part)
      if (has('beam')(part)) return move(part, 0, .55 * a, s * .35 * a)
      if (part.family === 'busbars') return part.kind.id === 'arm' ? move(part, 0, 1.3 * a, 0) : part.kind.id === 'riser' ? move(part, 0, 0, 1 * a) : part.kind.id === 'flex' ? move(part, 0, 0, s * .9 * a) : move(part, 0, 0, s * 1.8 * a)
      return has('jack', 'screw', 'shaft')(part) ? move(part, 0, 1.75 * a, s * .35 * a) : has('bar')(part) ? move(part) : null
    },
    tone: .06, camera: (_, aspect) => ({ az: narrow(aspect) ? -56 : -32, el: 24, fov: 28, pad: 1.04 }),
    control: { type: 'range', label: 'Conductors', low: 'Connected', high: 'Apart', initial: 1 }, parts: ['beam', 'arm', 'riser', 'supply', 'flex', 'collector', 'bar', 'jack'],
  },
  { // The anodes leave the crust
    place: (part, value) => {
      if (part.family === 'crust' || part.family === 'bath') return move(part)
      if (part.family !== 'anodes') return null
      const hero = anode(middle, 'front')(part), a = smooth(value)
      if (!hero) return move(part, 0, 1.05 * a, 0)
      return move(part, 0, (1.05 + ({ block: -.12, yoke: .28, stem: .72, clamp: .72 }[part.kind.id] ?? 0)) * a, (part.kind.id === 'clamp' ? 1.9 : 1.55) * a)
    },
    tone: .88, glow: 1, floor: .9, camera: () => ({ az: -24, el: 17, fov: 30, pad: 1.12, box: [[-1.9, 1.2, -.9], [2.6, 4.7, 2.9]] }),
    control: { type: 'range', label: 'Anodes', low: 'In the bath', high: 'Raised', initial: 1 }, parts: ['block', 'yoke', 'stem', 'clamp', 'cover'], accent: ['block'],
  },
  { // The layers of the pit, as a core sample
    place: (part, value) => pit(part) && !has('cradle', 'buttress', 'bar-seal', 'deck')(part) ? exploded(part, value * .52) : null,
    tone: .1, glow: .35, cuts: () => slab(1.35), camera: () => ({ az: 38, el: 15, fov: 24, pad: 1.05 }),
    control: { type: 'range', label: 'Layers', low: 'Stacked', high: 'Separated', initial: 1 }, parts: ['cover', 'bath', 'pad', 'ledge', 'ramming', 'cathode-block', 'sidewall', 'bedding', 'brick-high', 'brick-low', 'insulation', 'tub'],
  },
  { // The cut
    place: part => has('pedestal', 'support')(part) && part.at[2] > 3.5 ? null : move(part), tone: .9, glow: .9, floor: -.45, closed: () => 1,
    cuts: value => [{ axis: 'x', at: -6.4 + 12.7 * value, keep: -1 }],
    camera: value => ({ az: 66, el: 12, fov: 30, pad: 1.06, box: [[-9 + 12.7 * value, -.4, -3.1], [-6.4 + 12.7 * value, 4.8, 3.9]] }),
    control: { type: 'range', label: 'Move the cut along the cell', low: 'One end', high: 'Other end', initial: .515 }, parts: ['cover', 'block', 'bath', 'pad', 'ledge', 'cathode-block', 'bar', 'brick-high', 'tub', 'panel'],
  },
  { // The circuit alone
    place: part => has('busbars', 'beam', 'stem', 'yoke', 'block', 'pad', 'cathode-block', 'bar')(part) ? move(part) : null, tone: .95, glow: .15,
    current: circuit, camera: (_, aspect) => ({ az: narrow(aspect) ? -58 : -30, el: 17, fov: 28, pad: 1.03 }), parts: ['supply', 'riser', 'beam', 'stem', 'block', 'pad', 'bar', 'collector'],
  },
  { // Down one anode
    place: part => part.family === 'anodes' && front(part) && Math.abs(anodeSlot(part) - middle) < 2 || part.name === 'frame_beam_front' ? move(part) : null,
    tone: .9, glow: .35, current: circuit, cuts: () => slab(1.0).map(cut => ({ ...cut, at: cut.at + .425 })),
    camera: () => ({ az: 28, el: 12, fov: 28, pad: 1.12, box: [[-.95, .95, .2], [1.8, 2.75, 1.9]] }), parts: ['beam', 'clamp', 'stem', 'yoke', 'block'],
  },
  { // Across the bath
    place: interfacePlace, tone: .9, glow: .6, clearBath: .6, cuts: () => interfaceCuts(1.25), camera: () => ({ az: 12, el: 9, fov: 26, pad: 1.05, box: interfaceBox }),
    flowScale: 4, current: { block: [0, -1, 0], yoke: [0, -1, 0], pad: [0, -1, 0], 'cathode-block': [0, -1, 0] },
    streams: () => [-.425, .425].map(x => ({ kind: 'charge', path: [[x, 1.06, 1.0], [x, gapTop, 1.0], [x, metalTop, 1.0], [x, .86, 1.0]], count: 60, size: .011, spread: .36, speed: .14 })),
    parts: ['block', 'bath', 'pad', 'cathode-block'],
  },
  { // Into the metal
    place: part => has('pad', 'cathode-block', 'bar')(part) ? move(part) : has('ramming')(part) ? move(part) : null, tone: .9, glow: .3, current: circuit,
    cuts: () => [{ axis: 'z', at: 1.2, keep: -1 }, { axis: 'x', at: 2.2, keep: -1 }, { axis: 'x', at: -2.2, keep: 1 }],
    camera: () => ({ az: 30, el: 20, fov: 28, pad: 1.05 }), accent: ['pad'], parts: ['pad', 'cathode-block', 'ramming', 'bar'],
    streams: () => [-1.6, -.8, 0, .8, 1.6].map(x => ({ kind: 'charge', path: [[x, 1.5, .4], [x, .93, .4]], count: 16, size: .018, spread: .32, speed: .22 })),
  },
  { // Out of the pot
    place: part => {
      if (has('cathode-block', 'bar', 'flex')(part)) return Math.abs(part.at[0]) < 2 ? move(part) : null
      return has('collector')(part) ? move(part) : null
    },
    tone: .9, current: { bar: circuit.bar, flex: circuit.flex, collector: circuit.collector }, cuts: () => slab(2.4), camera: () => ({ az: 40, el: 24, fov: 28, pad: 1.06 }), parts: ['cathode-block', 'bar', 'flex', 'collector'],
  },
  { // Feed
    place: (part, value) => {
      if (feeder(part)) return part.kind.id === 'air-line' ? null : part.kind.id === 'chisel' ? move(part, 0, -chiselDrop(value), 0) : move(part)
      if (part.family === 'anodes') return !front(part) && Math.abs(part.at[0]) < 2 ? move(part) : null
      return has('crust', 'bath', 'metal', 'cathode-block')(part) ? move(part) : null
    },
    tone: .9, glow: 1, closed: () => .3, cuts: () => feedCuts(['hopper', 'chute', 'chisel', 'breaker']), camera: () => ({ az: 20, el: 13, fov: 28, pad: 1.02, box: [[-1.35, .5, -.6], [1.35, 5.1, .5]] }),
    streams: value => [{ kind: 'alumina', path: [[.08, 1.75, .02], [.05, 1.4, .03], [.02, 1.14, .04]], count: 110, size: .022, spread: .05, speed: .55, amount: span(value, .52, .6) - span(value, .9, 1) }],
    control: { type: 'play', label: 'Feed the pot', low: 'Break the crust', high: 'Drop the alumina', initial: .74 }, parts: ['hopper', 'breaker', 'chisel', 'chute', 'cover', 'bath'],
  },
  { // Dissolve
    place: part => feeder(part) && has('chute', 'chisel')(part) || has('crust', 'bath', 'metal', 'cathode-block')(part) || part.family === 'anodes' && !front(part) && Math.abs(part.at[0]) < 2 ? move(part) : null,
    tone: .9, glow: .9, clearBath: .72, cuts: () => feedCuts(['chute', 'chisel']), camera: () => ({ az: 14, el: 10, fov: 24, pad: 1.02, box: [[-.75, .72, -.3], [.75, 1.75, .05]] }),
    streams: value => [
      { kind: 'alumina', path: [[.04, 1.5, .0], [.02, 1.13, 0]], count: 40, size: .013, spread: .04, speed: .5, amount: 1 - span(value, .5, .8) },
      ...[-1, 1].map((s): Stream => ({ kind: 'alumina', path: [[0, 1.12, 0], [s * .12, 1.04, -.01], [s * .34, .97, -.02], [s * .62, 1.0, -.03]], count: 70, size: .013, spread: .035, speed: .1, fade: 1, amount: 1 - .75 * span(value, .3, .9) })),
      { kind: 'solute', path: [[-.9, 1.03, -.02], [.9, 1.03, -.02]], count: 150, size: .007, spread: .075, speed: .02, amount: span(value, .1, .8) },
    ],
    control: { type: 'range', label: 'Dissolving', low: 'Grains', high: 'Dissolved', initial: .4 }, parts: ['bath', 'chute', 'cover', 'pad'],
  },
  { // React
    place: interfacePlace, tone: .94, glow: .45, clearBath: .85, cuts: () => interfaceCuts(1.25),
    camera: value => ({ az: 5, el: 6, fov: 24, pad: 1.06, box: value === 1 ? [[.05, .93, .95], [.8, 1.16, 1.05]] : value === 2 ? [[.05, .84, .95], [.8, 1.02, 1.05]] : [[-.12, .8, .95], [.97, 1.2, 1.05]] }),
    streams: value => [-.425, .425].flatMap((x): Stream[] => [
      { kind: 'oxide', path: [[x, metalTop + .004, 1.02], [x, gapTop - .002, 1.02]], count: 42, size: .0055, spread: .36, speed: .16, amount: value === 2 ? .2 : 1 },
      { kind: 'metal', path: [[x, gapTop - .004, 1.02], [x, metalTop, 1.02], [x, metalTop - .02, 1.02]], count: 34, size: .0062, spread: .36, speed: .12, amount: value === 1 ? .2 : 1 },
      ...[-1, 1].map((s): Stream => ({ kind: 'bubble', path: [[x + s * .05, gapTop - .006, 1.01], [x + s * .38, gapTop - .006, 1.01], [x + s * .41, 1.0, 1.01], [x + s * .415, bathTop, 1.01]], count: 22, size: .013, spread: .012, speed: .14, amount: value === 2 ? .2 : 1 })),
    ]),
    control: { type: 'choice', label: 'Look at', options: ['Both surfaces', 'The carbon', 'The metal'], initial: 0 }, parts: ['block', 'bath', 'pad'],
  },
  { // Consume carbon
    place: part => anode(8, 'front')(part) ? move(part, -.42, 0, 0) : anode(9, 'front')(part) ? move(part, .42, 0, 0) : null, tone: .1, floor: .93,
    cuts: value => [{ axis: 'y', at: .956 + .4 * value, keep: 1, skip: ['anodes_block_front[8]'] }],
    camera: () => ({ az: 26, el: 9, fov: 24, pad: 1.06 }), control: { type: 'range', label: 'Wear on the right-hand block', low: 'New', high: 'Ready to replace', initial: .85 }, parts: ['block', 'yoke', 'stem', 'clamp'],
  },
  { // Collect gas
    place: part => has('hood', 'gas', 'anodes', 'crust', 'bath', 'metal', 'girder', 'deck')(part) ? move(part) : null, tone: .9, glow: .7, closed: () => .5,
    cuts: () => [{ axis: 'z', at: -.05, keep: -1, skip: ['duct'] }],
    camera: (value, aspect) => value === 0 ? { az: 14, el: 6, fov: 28, pad: 1.05, box: [[4.6, .85, -1.2], [6.4, 1.9, -.05]] } : value === 1 ? { az: 24, el: 10, fov: 30, pad: 1.05, box: [[1.5, .8, -2.4], [7.6, 3.3, 0]] } : { az: 22, el: 11, fov: 30, pad: 1.03, box: [[narrow(aspect) ? 2.6 : -2.6, .9, -2.6], [8.2, 4.7, 0]] },
    streams: () => [
      ...Array.from({ length: 16 }, (_, i): Stream => { const x = -6.8 + i * .85; return { kind: 'bubble', path: [[x - .32, .95, -.32], [x + .005, .96, -.18], [x + .01, 1.12, -.14]], count: 12, size: .02, spread: .03, speed: .2 } }),
      ...Array.from({ length: 8 }, (_, i): Stream => { const x = -6.2 + i * 1.6; return { kind: 'air', path: [[x, 1.75, -.35], [x + .5, 2.6, -.5], [Math.min(6.8, x + 3), 2.95, -.4], [7.2, 3.0, -.3], [7.29, 3.8, -.1], [7.29, 4.1, -1.2], [7.29, 4.2, -2.8]], count: 60, size: .1, spread: .22, speed: .06 } }),
    ],
    control: { type: 'choice', label: 'Follow the gas', options: ['Under the anode', 'Under the hood', 'Into the duct'], initial: 2 }, parts: ['block', 'cover', 'panel', 'roof', 'duct'], accent: ['duct'],
  },
  { // Retain heat
    place: part => pit(part) && !has('buttress')(part) || part.family === 'anodes' ? move(part) : null, tone: .9, glow: 1, floor: -.45, closed: () => .8,
    cuts: () => [{ axis: 'x', at: .0, keep: -1 }, { axis: 'x', at: -2.6, keep: 1 }],
    camera: value => ({ az: 76, el: 8, fov: 26, pad: 1.05, box: value === 1 ? [[-1.4, .3, 1.35], [0, 1.6, 2.85]] : [[-2.6, -.45, -2.85], [0, 2.7, 2.85]] }),
    streams: () => [-1, 1].flatMap((s): Stream[] => [
      { kind: 'heat', path: [[.03, 1.02, s * 1.75], [.03, 1.02, s * 2.95]], count: 16, size: .026, spread: .1, speed: .12 },
      { kind: 'heat', path: [[.03, 1.2, s * .9], [.03, 2.0, s * 1.9]], count: 12, size: .026, spread: .16, speed: .1 },
      { kind: 'heat', path: [[.03, .7, s * .9], [.03, -.15, s * .9]], count: 9, size: .022, spread: .3, speed: .07 }]),
    control: { type: 'choice', label: 'Look at', options: ['The whole section', 'The frozen ledge'], initial: 0 }, parts: ['bath', 'ledge', 'sidewall', 'backing', 'cover', 'brick-high', 'insulation', 'tub'], accent: ['ledge'],
  },
  { // Everything at once
    place: part => part.family === 'busbars' && has('supply')(part) || has('support')(part) && part.at[2] > 3.5 ? null : move(part), tone: .9, glow: 1, floor: -.45, closed: () => .8,
    cuts: value => [{ axis: 'z', at: -.05 + 2.95 * (1 - value), keep: -1, skip: ['hopper', 'chute', 'chisel', 'breaker', 'duct', 'riser', 'arm', 'rail', 'air-line'] }],
    camera: (_, aspect) => ({ az: 22, el: 13, fov: 30, pad: .98, box: [[narrow(aspect) ? .8 : -8.3, 0, -2.5], [8.3, 4.6, 0]] }),
    streams: value => value < .55 ? [] : [
      ...[-5.94, -2.97, 0, 2.97, 5.94].map((x): Stream => ({ kind: 'alumina', path: [[x + .05, 1.75, .02], [x + .02, 1.14, .02]], count: 26, size: .026, spread: .04, speed: .4 })),
      ...Array.from({ length: 17 }, (_, i): Stream => { const x = -6.8 + i * .85; return { kind: 'bubble', path: [[x - .32, .95, -.32], [x + .005, .96, -.18], [x + .01, 1.12, -.14]], count: 8, size: .024, spread: .03, speed: .2 } }),
      ...Array.from({ length: 7 }, (_, i): Stream => { const x = -6.2 + i * 1.8; return { kind: 'air', path: [[x, 1.8, -.4], [x + .5, 2.6, -.5], [Math.min(6.8, x + 3), 2.95, -.4], [7.2, 3.1, -.3], [7.29, 4.0, -.1]], count: 16, size: .05, spread: .16, speed: .07 } }),
    ],
    control: { type: 'range', label: 'Cut the near side away', low: 'Closed', high: 'Centre line', initial: 1 }, parts: ['hopper', 'chisel', 'block', 'cover', 'bath', 'pad', 'duct'],
  },
  effect(0), effect(.45), effect(1), effect(0),
  { // The metal
    place: (part, value) => part.kind.id === 'pad' ? { ...move(part, 0, -.1 * (1 - (.35 + .65 * value)), 0), scale: [1, .35 + .65 * value, 1] } : has('cathode-block', 'ramming')(part) ? move(part) : null,
    tone: .9, glow: .12, cuts: () => [{ axis: 'x', at: 2.6, keep: -1 }], camera: (_, aspect) => ({ az: narrow(aspect) ? 52 : 34, el: 17, fov: 26, pad: 1.04, box: [[-5, .3, -2.1], [2.6, 1.1, 2.1]] }), accent: ['pad'],
    control: { type: 'range', label: 'Metal in the pot', low: 'Just tapped', high: 'Ready to tap', initial: 1 }, parts: ['pad', 'ramming', 'cathode-block'],
  },
  tapping({ az: 16, el: 12, fov: 26, pad: 1.05, box: [[-2.1, 0, -1.8], [4.3, 3.6, 1]] }, value => value, { type: 'range', label: 'Tapping tube', low: 'Raised', high: 'In the metal', initial: 1 }),
  tapping({ az: 12, el: 9, fov: 26, pad: 1.05, box: [[-1.6, .1, -1.5], [4.3, 3.6, 1]] }, value => 1 + value, { type: 'range', label: 'Metal drawn up', low: 'None', high: 'Full crucible', initial: .7 }),
  tapping({ az: 20, el: 12, fov: 26, pad: 1.05, box: [[-2.1, 0, -1.8], [6.2, 3.8, 1]] }, value => 2 + value, { type: 'range', label: 'Crucible', low: 'At the pot', high: 'Leaving', initial: 1 }),
  casting({ az: 20, el: 17, fov: 26, pad: 1.04, box: castBox }, () => 0, ['cast-furnace', 'cast-launder', 'cast-mould', 'cast-support']),
  casting({ az: 24, el: 21, fov: 26, pad: 1.04, box: castBox }, value => value, ['melt', 'cast-mould', 'cast-launder', 'cast-furnace', 'cast-support'], { type: 'range', label: 'Metal in the mould', low: 'Empty', high: 'Full', initial: .75 }),
  casting({ az: 34, el: 22, fov: 26, pad: 1.05, box: [[.1, 0, -1.3], [3.1, 1.2, 1]] }, value => 1 + value, ['melt', 'cast-ingot', 'cast-mould', 'cast-support'], { type: 'range', label: 'Cooling', low: 'Liquid', high: 'Solid', initial: .6 }),
  casting({ az: 32, el: 15, fov: 24, pad: 1.12, box: [[.45, .7, -.6], [2.45, 2.35, .6]] }, value => 2 + value, ['cast-ingot', 'cast-mould'], { type: 'range', label: 'Ingot', low: 'In the mould', high: 'Released', initial: 1 }, .05),
]

export { inCell }
