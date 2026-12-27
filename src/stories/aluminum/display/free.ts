import { kinds } from '../cell/kinds'
import { exploded, smooth, span, type Axis, type Cut, type View } from '../cell/views'

export type Backdrop = 'studio' | 'dark' | 'hall'
/** Everything the visitor sets on the free-view page. `hidden` holds component ids and single part names. */
export type FreeSettings = { explode: number; cut: Axis | null; cutAt: number; lift: number; hidden: ReadonlySet<string>; backdrop: Backdrop }
export type Preset = { id: string; name: string; settings: Omit<FreeSettings, 'backdrop'> }

const except = (...families: string[]) => new Set(kinds.filter(kind => families.includes(kind.family)).map(kind => kind.id))
const only = (...ids: string[]) => new Set(kinds.filter(kind => !ids.includes(kind.id)).map(kind => kind.id))
const plain = { explode: 0, cut: null, cutAt: .5, lift: 0, hidden: new Set<string>() }

export const presets: readonly Preset[] = [
  { id: 'whole', name: 'Whole', settings: plain },
  { id: 'exploded', name: 'Exploded', settings: { ...plain, explode: 1 } },
  { id: 'cutaway', name: 'Cutaway', settings: { ...plain, cut: 'x', cutAt: .515 } },
  { id: 'tank', name: 'Tank and lining', settings: { ...plain, hidden: except('hood', 'gas', 'feeders', 'frame', 'busbars', 'anodes', 'crust', 'hardware', 'bath', 'metal') } },
  { id: 'anodes', name: 'Anodes only', settings: { ...plain, hidden: only('block', 'yoke', 'stem', 'clamp') } },
  { id: 'circuit', name: 'Circuit only', settings: { ...plain, hidden: only('supply', 'riser', 'arm', 'beam', 'stem', 'yoke', 'block', 'pad', 'cathode-block', 'bar', 'flex', 'collector') } },
]
export const opening: FreeSettings = { ...plain, explode: 1, backdrop: 'studio' }

/** How far the cell reaches along each axis: assembled, then fully apart. */
const reach: Record<Axis, [[number, number], [number, number]]> = {
  x: [[-8.7, 8.7], [-12, 12.4]], y: [[-.5, 6.9], [-1.8, 22.8]], z: [[-3.9, 3.9], [-6.4, 6.4]],
}
/** Where the slider starts for each cut. The level one begins just above the bath, through the anodes. */
export const cutStart: Record<Axis, number> = { x: .515, y: .245, z: .5 }
/** Position in metres of a cut whose slider stands at `at`. The range grows as the cell comes apart. */
export function cutPosition(axis: Axis, at: number, explode: number) {
  const a = smooth(explode), [near, far] = reach[axis]
  const low = near[0] + (far[0] - near[0]) * a, high = near[1] + (far[1] - near[1]) * a
  return low + (high - low) * at
}
export const cutsFor = ({ cut, cutAt }: Pick<FreeSettings, 'cut' | 'cutAt'>, explode: number): Cut[] => cut ? [{ axis: cut, at: cutPosition(cut, cutAt, explode), keep: cut === 'x' ? 1 : -1 }] : []

/** The complete cell as a view. Sliders are read through `live`, so moving one does not start a new transition. */
export function freeView(live: { readonly current: FreeSettings }): View {
  const { cut, backdrop } = live.current
  return {
    place: (part, value) => {
      const pose = exploded(part, value), lift = live.current.lift
      return part.family === 'anodes' && lift > 0 ? { ...pose, p: [pose.p[0], pose.p[1] + 1.6 * smooth(lift), pose.p[2]] } : pose
    },
    tone: backdrop === 'studio' ? .04 : .9, hall: backdrop === 'hall', floor: backdrop === 'hall' ? -.44 : undefined, glow: .7,
    closed: value => live.current.hidden.has('panel') || cut ? .3 : 1 - span(value, 0, .3),
    // The hall was photographed from near the front, so its picture holds together best from there.
    camera: () => backdrop === 'hall' ? { az: 9, el: 9, fov: 50, pad: 1.06 } : { az: cut === 'x' ? -56 : -34, el: cut === 'y' ? 34 : 15, fov: 26, pad: 1.06 },
    cuts: cut ? value => cutsFor(live.current, value) : undefined,
    parts: [],
  }
}

/** Fragment that opens the free view. */
export const freeHash = '#free-view'
