import type { Family, Inside, Kind, Part, Pose, Product, Vec3 } from '../../ui/model/types'
import { span } from '../../ui/model/types'

const families: readonly Family[] = [
  { id: 'cooling', name: 'Cooling' }, { id: 'boards', name: 'Circuit boards' }, { id: 'outputs', name: 'Display outputs' }, { id: 'body', name: 'Frame and fixings' },
]

export const kinds: readonly Kind[] = [
  { id: 'fans', family: 'cooling', types: ['fans'], name: 'Fan', material: 'Glass-filled plastic', note: 'Seven blades joined by an outer ring. The ring stiffens the blade tips and keeps air from slipping back around them.' },
  { id: 'fins', family: 'cooling', types: ['fins_left', 'fins_right'], name: 'Fin stack', material: 'Aluminium', note: 'Thin sheets with gaps between them. Together they give the heat a large surface from which to enter the air.' },
  { id: 'pipes', family: 'cooling', types: ['pipes'], name: 'Heatpipe', material: 'Copper, nickel plated', note: 'A sealed tube with a little fluid inside. The fluid boils over the chip and condenses among the fins, carrying heat along the tube.' },
  { id: 'plate', family: 'cooling', types: ['plate'], name: 'Vapor chamber', material: 'Copper, nickel plated', note: 'A flat, sealed box that works like a wide heatpipe. It takes heat from the small processor, the memory and the power circuits, and spreads it to all five pipes.' },
  { id: 'paste', family: 'cooling', types: ['paste'], name: 'Liquid metal', material: 'Gallium alloy', note: 'A very thin layer that fills the tiny gaps between the processor and the vapor chamber. It conducts heat far better than ordinary paste.' },
  { id: 'pad', family: 'cooling', types: ['pad'], name: 'Thermal pad', material: 'Filled silicone', note: 'A soft strip between a memory package and the vapor chamber. It makes up for small differences in height.' },
  { id: 'fan-mount', family: 'cooling', types: ['fan_mounts'], name: 'Fan mount', material: 'Glass-filled plastic', note: 'Holds the motor of a fan in front of the fins. Slim arms leave the way free for the air.' },
  { id: 'main', family: 'boards', types: ['main'], name: 'Main board', material: 'Glass fibre, resin and copper', note: 'A small, dense board that carries the processor, its memory and the power circuits. Its copper connections are spread over many layers.' },
  { id: 'gpu', family: 'boards', types: ['gpu'], name: 'Graphics processor', material: 'Silicon on a package base', note: 'The GB202 chip. It holds 92 billion transistors; 21,760 parallel cores are enabled on this card.' },
  { id: 'memory', family: 'boards', types: ['memory'], name: 'Memory package', material: 'Silicon in black resin', note: 'One of sixteen GDDR7 packages of 2 GB. They sit as close to the processor as possible to keep the connections short.' },
  { id: 'regulator', family: 'boards', types: ['regulator'], name: 'Power stage', material: 'Ferrite, copper and silicon', note: 'Lowers the 12 volts of the cable to about one volt. Many stages take turns, so none carries the whole current.' },
  { id: 'capacitors', family: 'boards', types: ['capacitors'], name: 'Capacitor', material: 'Polymer in an aluminium can', note: 'Stores a little charge close to the processor and releases it when demand jumps.' },
  { id: 'power', family: 'boards', types: ['power'], name: 'Power socket', material: 'Copper alloy in black plastic', note: 'The 12V-2x6 socket. Twelve large contacts carry the current. Of the four small ones, two tell the card how much power it may draw; the other two can tell the supply that the card is connected and working.' },
  { id: 'slot-board', family: 'boards', types: ['slot_board'], name: 'Slot board', material: 'Glass fibre, resin and gilded copper', note: 'A separate board that plugs into the computer. Its gold contacts exchange data with the main processor and can also supply some power, up to 75 watts.' },
  { id: 'slot-ribbon', family: 'boards', types: ['slot_ribbon'], name: 'Slot ribbon', material: 'Copper in flexible plastic', note: 'A flexible connection between the slot board and the main board.' },
  { id: 'port-board', family: 'outputs', types: ['port_board'], name: 'Display board', material: 'Glass fibre, resin and copper', note: 'A narrow board behind the bracket. Placing the sockets here frees the centre of the card for the main board and the ends for air.' },
  { id: 'display-ribbon', family: 'outputs', types: ['display_ribbon'], name: 'Display ribbon', material: 'Copper in flexible plastic', note: 'Carries the finished image from the main board, behind the fins, to the display board.' },
  { id: 'displayport', family: 'outputs', types: ['ports'], name: 'DisplayPort socket', material: 'Steel and gilded contacts', note: 'One of three DisplayPort 2.1b outputs.' },
  { id: 'hdmi', family: 'outputs', types: ['hdmi'], name: 'HDMI socket', material: 'Steel and gilded contacts', note: 'The single HDMI 2.1b output.' },
  { id: 'bracket', family: 'outputs', types: ['bracket'], name: 'Bracket', material: 'Steel', note: 'Fastens the card to the computer case and frames the sockets.' },
  { id: 'shroud', family: 'body', types: ['shroud'], name: 'Front frame', material: 'Aluminium', note: 'The dark frame seen from the front. It holds the fans and guides their air through the fins.' },
  { id: 'backplate', family: 'body', types: ['backplate'], name: 'Backplate', material: 'Aluminium', note: 'Stiffens the back of the card. Wide openings behind both fin stacks let the air straight out.' },
  { id: 'spring', family: 'body', types: ['spring'], name: 'Spring plate', material: 'Spring steel', note: 'Presses the processor evenly against the vapor chamber when its four screws are tightened.' },
  { id: 'cooler-screw', family: 'body', types: ['cooler_screw'], name: 'Cooler screw', material: 'Steel', note: 'Pulls the cooler and the board together through the spring plate.' },
  { id: 'screw', family: 'body', types: ['long_screw', 'small_screw'], name: 'Screw', material: 'Steel', note: 'Joins the backplate to the frame and holds the three boards in place.' },
]

const board: Inside = { color: '#2c3a30', rough: .62, grain: 7, amount: .35 }
const steel: Inside = { color: '#a9adb3', rough: .34, metal: 1, grain: 30, amount: .12 }
const insides: Record<string, Inside> = {
  cooling: { color: '#b9bdc2', rough: .36, metal: 1, grain: 20, amount: .12 }, boards: board, outputs: board, body: steel,
  fans: { color: '#1c1d20', rough: .6, grain: 20, amount: .15 }, 'fan-mount': { color: '#1c1d20', rough: .6, grain: 20, amount: .15 },
  pipes: { color: '#c07a52', rough: .3, metal: 1, grain: 24, amount: .16 }, plate: { color: '#c07a52', rough: .3, metal: 1, grain: 24, amount: .16 },
  pad: { color: '#8f97a3', rough: .8, grain: 26, amount: .2 }, paste: { color: '#c9ccd2', rough: .14, metal: 1, grain: 20, amount: .1 },
  gpu: { color: '#33363f', rough: .3, grain: 10, amount: .2 }, memory: { color: '#1b1c1f', rough: .55, grain: 10, amount: .2 },
  regulator: { color: '#4d5057', rough: .6, grain: 18, amount: .25 }, capacitors: steel, power: { color: '#17181b', rough: .5, grain: 10, amount: .15 },
  displayport: steel, hdmi: steel, shroud: { color: '#84888f', rough: .38, metal: 1, grain: 24, amount: .1 }, backplate: { color: '#84888f', rough: .38, metal: 1, grain: 24, amount: .1 },
}

export const product: Product = {
  base: '/assets/graphics-card/rtx-5090/', file: 'rtx-5090.glb', kinds, families, insides,
  spinAxis: { fans: 'z' }, open: ['fins_left', 'fins_right', 'display_ribbon', 'slot_ribbon'],
  streams: {
    data: { color: [.18, .95, .62], alpha: .95, shape: 0, glow: 2.4 }, charge: { color: [1, .56, .08], alpha: .95, shape: 0, glow: 2.4 },
    heat: { color: [1, .2, .03], alpha: .9, shape: 3, glow: 1.2 }, cool: { color: [.05, .26, 1], alpha: .95, shape: 3, glow: .2 }, warm: { color: [1, .2, .03], alpha: .95, shape: 3, glow: .2 },
    image: { color: [.2, .5, 1], alpha: .95, shape: 0, glow: 2.4 },
  },
}

/** Centre of the exposed silicon, and its size. */
export const die: Vec3 = [0, 6.85, -.655], dieSize: [number, number] = [2.4, 3.1]
export const fanCentres: readonly Vec3[] = [[-9, 6.85, .9], [9, 6.85, .9]]

/** Distance each component travels towards the reader when the card is fully apart, in the order it is assembled. */
const travel: Record<string, number> = {
  fans: 25, 'fan-mount': 20.5, shroud: 14, fins: 6, pipes: 6, plate: 6, pad: 1.2, paste: 3.2, main: -3, gpu: -3, memory: -3, regulator: -3, capacitors: -3, power: -3,
  'slot-board': -3, 'slot-ribbon': -3, 'port-board': -3, 'display-ribbon': -3, displayport: -3, hdmi: -3, spring: -8.5, 'cooler-screw': -11, backplate: -16, bracket: -3,
}
/** Steps in which the layers let go. Screws come out first. */
const step = (part: Part): [number, number] => part.kind.id.includes('screw') ? [0, .3] : part.kind.id === 'fans' || part.kind.id === 'backplate' ? [.08, .6] : part.family === 'body' || part.kind.id === 'fan-mount' ? [.16, .75] : [.3, 1]
export function exploded(part: Part, amount: number): Pose {
  const [x, y, z] = part.at, far = part.type === 'long_screw' ? -20 : part.name.startsWith('main_screws') || part.type === 'small_screw' ? .6 : travel[part.kind.id] ?? 0, k = span(amount, ...step(part))
  return { p: [part.kind.id === 'bracket' ? x - 5 * k : x, y, z + far * k] }
}
