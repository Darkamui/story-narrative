import type { Vec3 } from './types'

/** A point on a named part, given as fractions of its bounding box, that the page writes a name beside. `id` is the component. */
export type Spot = { id: string; part: string; at: Vec3 }
type Box = [Vec3, Vec3]
export type Stand = { az: number; el: number; fov: number; box: Box; /** Moves the subject right and up, as fractions of the free area. */ aside?: [number, number] }
type Way = { near: Stand; far: Stand; /** The same two stands for a window taller than it is wide. */ tall: { near: Stand; far: Stand }; /** Degrees the camera goes on turning once everything is apart. */ drift: number }

const clamp = (value: number) => Math.max(0, Math.min(1, value))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Progress from `a` to `b` of the scroll, with a gentle start and end. */
export const through = (value: number, a: number, b: number) => { const t = clamp((value - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10) }
/** How far a layer has moved, 0 to 1. `turn` is its place in the queue: 0 leaves first, 1 last. */
export const leaves = (value: number, turn: number) => through(value, .2 + .26 * turn, .54 + .26 * turn)
const size = ([lo, hi]: Box) => Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2])

/** The camera of an opening scene: it starts close to one part, then draws back ahead of the layers so that none leaves the picture. */
export const drawBack = (way: Way) => (value: number, aspect: number): Stand => {
  const { near, far } = aspect < .9 ? way.tall : way, k = through(value, .06, .54), a = size(near.box), b = size(far.box)
  // The picture shrinks by the same factor at every step, which the eye reads as a steady pace.
  const w = (a * (b / a) ** k - a) / (b - a)
  const side = (i: 0 | 1) => near.box[i].map((v, c) => mix(v, far.box[i][c], w)) as Vec3
  return {
    az: mix(near.az, far.az, k) + way.drift * clamp((value - .5) / .5), el: mix(near.el, far.el, k), fov: mix(near.fov, far.fov, k), box: [side(0), side(1)],
    aside: [mix(near.aside?.[0] ?? 0, far.aside?.[0] ?? 0, k), mix(near.aside?.[1] ?? 0, far.aside?.[1] ?? 0, k)],
  }
}
