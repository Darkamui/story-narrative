import type { Stream } from '../../ui/model/particles'
import { only, type FreeConfig } from '../../ui/model/story'
import { clamp, smooth, type Camera, type Decal, type Part, type Vec3, type View } from '../../ui/model/types'
import { die, dieSize, exploded, fanCentres, kinds } from './model'

export const rest = (part: Part) => ({ p: part.at })
export const show = (...ids: string[]) => (part: Part) => ids.includes(part.kind.id) || ids.includes(part.family) ? rest(part) : null
export const isBoard = ['main', 'gpu', 'memory', 'regulator', 'capacitors', 'power']
/** Pulls a camera back for narrow screens, where a wide card would otherwise be small. */
export const wide = (camera: Camera, narrow: Partial<Camera>) => (_: number, aspect: number): Camera => aspect < 1 ? { ...camera, ...narrow } : camera

const memorySites: readonly Vec3[] = [
  ...[4.25, 5.55, 6.85, 8.15, 9.45].flatMap((y): Vec3[] => [[-3.4, y, -.62], [3.4, y, -.62]]),
  ...[-1.5, 0, 1.5].flatMap((x): Vec3[] => [[x, 10.05, -.62], [x, 3.65, -.62]]),
]
/** A short hop above the board between a memory package and the edge of the processor. */
function link([x, y, z]: Vec3): Vec3[] {
  const end: Vec3 = [clamp(x, -.95, .95), clamp(y, die[1] - 1.3, die[1] + 1.3), die[2] + .05]
  return [[x, y, z + .05], [(x + end[0]) / 2, (y + end[1]) / 2, z + .5], end]
}

/** The picture the processor works on: a sun over hills, drawn from the data in many small tiles at once. */
const columns = 12, rows = 16
const order = Array.from({ length: columns * rows }, (_, i) => i).sort((a, b) => ((a * 73 + 19) % 193) - ((b * 73 + 19) % 193))
const tilesDone = (value: number) => Math.round(clamp((value - .06) / .88) * order.length)
function colourAt(x: number, y: number) {
  const hill = .52 + .1 * Math.sin(x * 5.2 + .6), near = .74 + .07 * Math.sin(x * 7.5 + 2.4)
  if (y > near) return `hsl(155 70% ${22 + 14 * (y - near)}%)`
  if (y > hill) return `hsl(190 55% ${34 + 10 * (y - hill)}%)`
  if (Math.hypot((x - .62) * .78, y - .33) < .13) return 'hsl(45 100% 78%)'
  return `hsl(${(388 - 190 * Math.max(0, .52 - y)) % 360} 82% ${46 + 24 * y}%)`
}
export const picture = (): Decal => ({
  id: 'picture', at: [die[0], die[1], die[2] + .012], size: dieSize, face: 'front', pixels: [480, 640], power: .95,
  draw: (context, amount) => {
    const w = 480 / columns, h = 640 / rows, done = tilesDone(amount), busy = amount > .02 && done < order.length ? 22 : 0
    order.forEach((tile, i) => {
      if (i >= done + busy) return
      const column = tile % columns, row = Math.floor(tile / columns)
      context.fillStyle = i < done ? colourAt((column + .5) / columns, (row + .5) / rows) : '#8dffd2'
      context.globalAlpha = i < done ? 1 : .55
      context.fillRect(column * w + 1.5, row * h + 1.5, w - 3, h - 3)
    })
    context.globalAlpha = 1
  },
})

const socket: Vec3 = [3, 12.6, .2]
const feeds: readonly Vec3[][] = [
  ...[-3.6, -1.8, 0, 1.8, 3.6].map((x): Vec3[] => [socket, [3, 11.9, .3], [x, 11.8, .1], [x, 11.3, 0], [x * .3, 9, -.2], [x * .25, 8.1, -.6]]),
  ...[-3.6, -1.8, 0, 1.8, 3.6].map((x): Vec3[] => [socket, [4.9, 11.7, .3], [4.95, 2.9, .3], [x, 2.6, .1], [x * .3, 4.6, -.2], [x * .25, 5.6, -.6]]),
]
export const heatRoutes: readonly Vec3[][] = [2.85, 4.85, 6.85, 8.85, 10.85].flatMap((y): Vec3[][] => [-1, 1].map((side): Vec3[] => [[side * 1.4, 6.85 + (y - 6.85) * .45, -1.3], [side * 3.4, y, -1.3], [side * 5, y, -1.5], [side * (side < 0 ? 12.6 : 14.2), y, -1.5]]))

/** Warm light from the parts that heat up. */
export const warm = (amount: number): Vec3 => [.9 * amount, .16 * amount, .015 * amount]

export const views: readonly View[] = [
  { // The complete card
    place: rest, tone: .04, parts: ['fans', 'shroud', 'fins', 'bracket', 'backplate', 'power'],
    camera: value => ({ az: -26 + 206 * smooth(value), el: 10 + 6 * Math.sin(Math.PI * value), fov: 26, pad: 1.12 }),
    control: { type: 'play', label: 'Walk around the card', low: 'Fan side', high: 'Back', initial: 0 },
  },
  { // Under the cover
    place: exploded, tone: .04, parts: ['fans', 'shroud', 'fins', 'plate', 'main', 'spring', 'backplate'],
    camera: wide({ az: -48, el: 17, fov: 24, pad: 1.05 }, { az: -62, el: 24 }),
    control: { type: 'range', label: 'Take the card apart', low: 'Together', high: 'Apart', initial: 1 },
  },
  { // The processor
    place: show(...isBoard), tone: .5, parts: ['gpu', 'memory', 'main'],
    camera: () => ({ az: -14, el: 9, fov: 26, box: [[-4.2, 3, -.9], [4.2, 10.7, -.6]], pad: 1.02 }),
    decals: () => [picture()],
    control: { type: 'play', label: 'Build one image', low: 'Nothing yet', high: 'Finished', initial: .5 },
  },
  { // The memory
    place: show(...isBoard), tone: .42, parts: ['memory', 'gpu', 'main'],
    camera: () => ({ az: -22, el: 14, fov: 26, box: [[-4.7, 2.4, -.9], [4.7, 11.3, -.5]], pad: 1 }),
    streams: value => memorySites.map((site): Stream => ({ kind: 'data', path: value < .5 ? link(site) : link(site).reverse(), count: 9, size: .045, spread: .1, speed: .55, fade: .12 })),
    light: value => ({ memory: value < .5 ? [.003, .03, .018] : [0, .012, .008] }),
    control: { type: 'choice', label: 'The processor is', options: ['Reading', 'Writing'], initial: 0 },
  },
  { // The power circuits
    place: show(...isBoard, 'slot-board', 'slot-ribbon'), tone: .45, parts: ['power', 'regulator', 'capacitors', 'gpu'],
    camera: () => ({ az: 18, el: 16, fov: 26, box: [[-5.6, .4, -1], [5.6, 13.8, .6]], pad: 1 }),
    streams: value => feeds.map((path): Stream => ({ kind: 'charge', path, count: 7 + Math.round(17 * value), size: .055, spread: .16, speed: .35, fade: .06, amount: .35 + .65 * value })),
    light: value => ({ regulator: warm(.005 + .035 * value), gpu: warm(.004 + .03 * value) }),
    control: { type: 'range', label: 'Work for the processor', low: 'Resting', high: 'Full load', initial: .7 },
  },
  { // The thermal contact
    place: (part, value) => {
      const apart = 1 - smooth(value), lift: Record<string, number> = { plate: 7, pipes: 7, paste: 3.4, pad: 2.2, spring: -3.4, 'cooler-screw': -5.4 }
      return [...isBoard, 'plate', 'pipes', 'paste', 'pad', 'spring', 'cooler-screw'].includes(part.kind.id) ? { p: [part.at[0], part.at[1], part.at[2] + (lift[part.kind.id] ?? 0) * apart] } : null
    },
    cuts: () => [{ axis: 'x', at: 4.4, keep: -1, only: ['pipes'] }, { axis: 'x', at: -4.4, keep: 1, only: ['pipes'] }],
    tone: .06, parts: ['gpu', 'paste', 'plate', 'pad', 'spring'],
    camera: value => ({ az: 58 - 12 * value, el: 16, fov: 24, pad: 1.05 }),
    light: value => ({ gpu: warm(.035), plate: warm(.02 * smooth(value)) }),
    control: { type: 'range', label: 'Press the cooler on', low: 'Pulled apart', high: 'Touching', initial: .1 },
  },
  { // The heatpipes
    place: (part, value) => {
      if (part.kind.id === 'fins') return { p: [part.at[0], part.at[1], part.at[2] + 9 * smooth(value)] }
      return ['pipes', 'plate', 'paste'].includes(part.kind.id) ? rest(part) : null
    },
    tone: .3, parts: ['pipes', 'plate', 'fins'],
    camera: wide({ az: 158, el: 20, fov: 24, pad: 1.04 }, { az: 140, el: 26 }),
    streams: () => heatRoutes.map((path): Stream => ({ kind: 'heat', path, count: 7, size: .42, spread: .06, speed: .28, fade: .1 })),
    light: () => ({ plate: warm(.03), pipes: warm(.015) }),
    control: { type: 'range', label: 'Slide the fins off', low: 'In place', high: 'Lifted away', initial: .75 },
  },
  { // The moving air
    place: part => part.family === 'cooling' || part.family === 'body' ? rest(part) : null, tone: .12, parts: ['fans', 'fins', 'shroud', 'backplate'],
    camera: wide({ az: -52, el: 17, fov: 24, box: [[-15.5, 0, -10], [15.5, 13.7, 9]], pad: 1.02 }, { az: -64, el: 22 }),
    spin: value => ({ fans: -(.35 + 1.5 * value) }), floor: -.05,
    streams: value => fanCentres.flatMap(([x, y]) => Array.from({ length: 8 }, (_, i): Stream[] => {
      const a = i / 8 * Math.PI * 2, dx = Math.cos(a) * 3.7, dy = Math.sin(a) * 3.7, amount = .45 + .55 * value
      return [
        { kind: 'cool', path: [[x + dx * 1.25, y + dy * 1.15, 9], [x + dx, y + dy, 2.4]], count: 3, size: .7, spread: .5, speed: .22 + .5 * value, fade: .2, amount },
        { kind: 'warm', path: [[x + dx, y + dy, -2.4], [x + dx * 1.25, y + dy * 1.15, -10]], count: 3, size: .7, spread: .5, speed: .22 + .5 * value, fade: .2, amount },
      ]
    }).flat()),
    control: { type: 'range', label: 'Fan speed', low: 'Slow', high: 'Fast', initial: .4 },
  },
  { // To the screen
    place: show('outputs', 'main', 'gpu', 'memory', 'regulator', 'capacitors', 'power'), tone: .36, parts: ['displayport', 'hdmi', 'port-board', 'display-ribbon', 'bracket', 'main'],
    camera: value => ({ az: -28 - 42 * smooth(value), el: 12, fov: 24, box: [[-16.4, 0, -2], [5, 13.4, 1]], pad: 1.04 }),
    streams: () => [
      { kind: 'image', path: [[-1, 7.6, -.5], [-3.6, 11, -.35], [-4.4, 12.75, -.6], [-13.3, 12.85, -.95], [-13.35, 9, -.95], [-14, 8.4, -.6]], count: 90, size: .1, spread: .16, speed: .32 },
      { kind: 'image', path: [[-13.6, 9.4, -.7], [-13.9, 1.6, -.7]], count: 26, size: .09, spread: .14, speed: .32 },
      ...[2.4, 4.4, 6.4, 8.4].map((y): Stream => ({ kind: 'image', path: [[-15.6, y, -.9], [-21, y, -.9]], count: 12, size: .11, spread: .16, speed: .4, fade: .25 })),
    ],
    control: { type: 'range', label: 'Turn towards the sockets', low: 'Along the card', high: 'Sockets', initial: .35 },
  },
]

const plain = { explode: 0, cut: null, cutAt: .5, lift: 0, hidden: new Set<string>() }
export const free: FreeConfig = {
  opening: { ...plain, explode: 1, backdrop: 'studio' },
  place: (part, explode) => exploded(part, explode),
  presets: [
    { id: 'whole', name: 'Whole', settings: plain }, { id: 'exploded', name: 'Exploded', settings: { ...plain, explode: 1 } }, { id: 'cutaway', name: 'Cutaway', settings: { ...plain, cut: 'x', cutAt: .5 } },
    { id: 'boards', name: 'Boards only', settings: { ...plain, hidden: only(kinds, 'boards', 'port-board', 'display-ribbon', 'displayport', 'hdmi') } },
    { id: 'cooler', name: 'Cooler only', settings: { ...plain, hidden: only(kinds, 'cooling') } },
  ],
  reach: { x: [[-16.4, 17.1], [-21, 17.1]], y: [[-1, 13.9], [-1, 13.9]], z: [[-2.1, 2.1], [-24, 28]] },
  cuts: [{ axis: 'x', name: 'Across', start: .49, keep: 1 }, { axis: 'z', name: 'Along', start: .5, keep: -1 }, { axis: 'y', name: 'Level', start: .52, keep: -1 }],
  sides: [{ name: 'Corner', az: -48, el: 17 }, { name: 'Front', az: 0, el: 4 }, { name: 'Back', az: 180, el: 4 }, { name: 'End', az: -90, el: 4 }, { name: 'Top', az: 0, el: 80 }],
  camera: cut => ({ az: cut === 'x' ? -58 : cut === 'z' ? -26 : -48, el: cut === 'y' ? 38 : 17, fov: 24, pad: 1.06 }),
}
