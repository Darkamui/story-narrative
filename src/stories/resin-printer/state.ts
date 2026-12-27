import { beatIds } from './content'

export type Point = [number, number, number]
export type Marker = { part: string; offset: [number, number] }
export type Demo = 'glow' | 'mask' | 'cycle' | 'growth'
export type Shot = { target: Point; direction: Point; span: number; explosion: number; groups?: readonly string[]; markers: readonly Marker[]; demo?: Demo; separable?: boolean }
export const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, Number.isFinite(n) ? n : min))
export const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t) }

export const assemblies = ['BuildPlate', 'Cables', 'Cooling', 'Cover', 'Electronics', 'Fasteners', 'Frame', 'Housing', 'LCDStack', 'LightEngine', 'Power', 'PrintSample', 'UI', 'Vat', 'ZAxis'] as const
// Explosion is the normalised time of the authored assembly animation.
export const shots: readonly Shot[] = [
  { target: [0, .34, 0], direction: [.85, .4, 1.3], span: .87, explosion: 0, markers: [{ part: 'Cover', offset: [150, -60] }], separable: true },
  { target: [0, .55, 0], direction: [.8, .45, 1.4], span: 1.5, explosion: .62, markers: [{ part: 'BuildPlate', offset: [-150, -30] }, { part: 'Vat', offset: [-140, 20] }, { part: 'LightEngine', offset: [150, 65] }], separable: true },
  { target: [0, .13, .025], direction: [.6, .85, 1.1], span: .42, explosion: 0, groups: ['LightEngine'], markers: [{ part: 'LightEngine', offset: [-155, -90] }], demo: 'glow' },
  { target: [0, .24, .03], direction: [.6, .65, 1.2], span: .58, explosion: .32, groups: ['LightEngine', 'LCDStack', 'Vat'], markers: [{ part: 'Vat', offset: [170, -80] }, { part: 'LCDStack', offset: [-160, -25] }, { part: 'LightEngine', offset: [-145, 100] }], demo: 'mask', separable: true },
  { target: [0, .3, .025], direction: [.65, .38, 1.3], span: .61, explosion: 0, groups: ['BuildPlate', 'PrintSample', 'Vat', 'ZAxis'], markers: [{ part: 'BuildPlate', offset: [-155, -35] }, { part: 'Vat', offset: [160, 25] }], demo: 'cycle' },
  { target: [0, .36, .035], direction: [.6, .25, 1.3], span: .34, explosion: 0, groups: ['BuildPlate', 'PrintSample'], markers: [{ part: 'PrintSample', offset: [140, 35] }], demo: 'growth' },
]

/** Group opacity for a beat: groups outside a focused view fade away instead of disappearing. */
export const groupOpacity = (group: string, beat: number) => !shots[beat].groups || shots[beat].groups!.includes(group) ? 1 : 0

/** The settled camera and assembly pose of a beat. It depends only on the beat and the reader's inspection settings. */
export function poseFor(beat: number, explosion = shots[beat].explosion, turn = 0, zoom = 1) {
  const shot = shots[beat]
  const angle = turn * Math.PI / 180
  const [x, y, z] = shot.direction
  const direction: Point = [x * Math.cos(angle) + z * Math.sin(angle), y, -x * Math.sin(angle) + z * Math.cos(angle)]
  return { target: shot.target, direction, span: shot.span / clamp(zoom, .5, 4), explosion: clamp(explosion) }
}

/** Interpolates between two poses; mix(a, b, t) equals mix(b, a, 1 - t). */
export function mixPose(a: ReturnType<typeof poseFor>, b: ReturnType<typeof poseFor>, t: number) {
  const mix = (x: number, y: number) => x + (y - x) * t
  const vector = (x: Point, y: Point) => x.map((n, i) => mix(n, y[i])) as Point
  return { target: vector(a.target, b.target), direction: vector(a.direction, b.direction), span: mix(a.span, b.span), explosion: mix(a.explosion, b.explosion) }
}
export type Pose = ReturnType<typeof poseFor>

/** Platform travel during the cycle: lowered one layer above the film, then lifted to peel. Delivered sample bottom .294333 m; film top .195225 m. */
export const platformOffset = (lift: number) => -.099 + lift * .055

/** One exposure cycle. 0–.28 exposes with the platform down, then it lifts and returns, ready at 1. */
export function cycleAt(value: number) {
  const t = clamp(value)
  return { phase: t < .28 ? 0 : t < .6 ? 1 : t < .95 ? 2 : 3, exposure: t < .28 ? Math.sin(t / .28 * Math.PI) : 0, lift: t < .28 ? 0 : t < .6 ? smooth((t - .28) / .32) : 1 - smooth((t - .6) / .35) }
}

/** Fraction of the printed lattice that exists, counted in whole layers from the platform down. */
export const growthAt = (value: number, layers = 48) => Math.ceil(clamp(value) * layers) / layers

/** Light leaving the engine (0) and reaching the vat film (1) during the mask demonstration. */
export const lightRiseAt = (value: number) => smooth(clamp(value) / .7)

export function beatFromHash(hash: string) {
  return Math.max(0, beatIds.indexOf(hash.replace(/^#/, '') as typeof beatIds[number]))
}
