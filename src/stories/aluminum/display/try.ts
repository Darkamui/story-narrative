import type { TryConfig, TryState } from '../../../ui/model/try'
import type { Vec3 } from '../../../ui/model/types'
import { circuit, smooth, views, type Stream, type View } from '../cell/views'

const hall = views[1], feeding = views.find(view => view.control?.label === 'Feed the pot')!

/** Cross-section of the 36 anode blocks of the model, in square centimetres. */
const anodeArea = 36 * 79.6 * 170
/** Grams of aluminium that one ampere can make in an hour, and the part of the current assumed to do so. */
const gramsPerAmpereHour = .3356, efficiency = .934
export function output(density: number) {
  const amperes = density * anodeArea
  return { kiloamperes: amperes / 1000, tonnesPerDay: amperes * gramsPerAmpereHour * efficiency * 24 / 1e6 }
}

/** Fumes gather under the hood and leave through the duct at the end of the cell. */
const fumes = (amount: number): Stream[] => Array.from({ length: 8 }, (_, i): Stream => {
  const x = -6.2 + i * 1.6, path: Vec3[] = [[x, 1.75, -.35], [x + .5, 2.6, -.5], [Math.min(6.8, x + 3), 2.95, -.4], [7.2, 3, -.3], [7.29, 3.8, -.1], [7.29, 4.1, -1.2], [7.29, 4.2, -2.8]]
  return { kind: 'air', path, count: 60, size: .1, spread: .22, speed: .06, amount }
})

function pot(live: TryState, on: boolean): View {
  return {
    ...hall, control: undefined, parts: [], glow: on ? .9 : .5, current: on ? circuit : undefined,
    place: part => {
      const pose = hall.place(part, live.at.open), up = .12 * smooth(live.at.raise)
      return pose && up && (part.family === 'anodes' || part.kind.id === 'beam') ? { ...pose, p: [pose.p[0], pose.p[1] + up, pose.p[2]] } : pose
    },
    streams: on ? () => fumes(smooth(live.at.current)) : undefined,
  }
}
function feed(live: TryState): View {
  const { place, streams } = feeding, value = () => live.at.feed
  return { ...feeding, control: undefined, parts: [], place: part => place(part, value()), streams: () => streams!(value()) }
}

export const trying: TryConfig<View> = {
  intro: 'Open the pot, send the current through it and feed it.',
  actions: [
    { id: 'open', type: 'toggle', name: 'Open the front panels', back: 'Close the front panels', seconds: 2, parts: ['panel', 'seal'],
      text: 'Behind the panels stand the anodes, two rows of carbon blocks on steel yokes. In a plant only a few panels come off at a time, so that the fumes stay inside.', end: 'Closed panels keep the fumes in, so that the duct can draw them off to be cleaned.' },
    { id: 'current', type: 'toggle', name: 'Switch on the current', back: 'Switch off the current', seconds: 2, parts: ['riser', 'supply', 'arm', 'flex', 'collector'], with: ['open'],
      text: 'The current comes up the risers, crosses to the beam and goes down through every anode at once. It leaves through the bars under the lining, on its way to the next pot.', end: 'Without current no aluminium forms, and nothing makes up for the heat that the pot loses.' },
    { id: 'feed', type: 'once', name: 'Feed alumina', back: 'Feed it again', seconds: 6, still: .74, parts: ['hopper', 'chute', 'breaker', 'chisel'],
      text: 'The chisel breaks a hole in the crust, then a small portion of alumina drops through it into the bath.', end: 'The portion is in the bath, where it dissolves. The next one follows a little later.' },
    { id: 'raise', type: 'toggle', name: 'Raise the anodes', back: 'Lower the anodes', seconds: 3, parts: ['stem', 'block', 'yoke', 'clamp', 'beam', 'cover'], with: ['open'],
      text: 'The beam lifts all anodes together. A wider gap above the metal has more resistance and makes more heat. The movement is exaggerated here; in a real pot it is hard to see.', end: 'Lower anodes save energy, but too small a gap lets the metal react back with the gas.' },
  ],
  dials: [{ id: 'density', name: 'Current per area of anode', min: .6, max: .95, step: .01, initial: .82, unit: 'A/cm²', digits: 2 }],
  readouts: ({ levels }) => {
    const { kiloamperes, tonnesPerDay } = output(levels.density)
    return [{ name: 'Current through the pot', value: kiloamperes, unit: 'kA', digits: 0 }, { name: 'Aluminium per day, about', value: tonnesPerDay, unit: 't', digits: 1 }]
  },
  note: 'Calculated from the area of this model’s 36 anode blocks, assuming that 93.4 % of the current makes metal. Real pots differ.',
  scene: state => state.on.feed ? 'feed' : `pot:${state.on.current ? 'live' : 'idle'}`,
  view: (live, scene) => scene === 'feed' ? feed(live) : pot(live, scene === 'pot:live'),
}
