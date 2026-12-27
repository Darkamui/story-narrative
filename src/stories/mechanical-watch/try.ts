import type { TryConfig, TryState } from '../../ui/model/try'
import { matches, smooth, type Pose, type View } from '../../ui/model/types'
import { crownPerSet, isStrap, ratchetPerCrown, wristAt, type Motion } from './model'
import { going, shifted, wide } from './views'

/** Six turns of the crown by hand, and three hours of setting. */
const crownTurns = 6, hoursSet = 3
function motionOf({ at }: TryState): Motion {
  const { rotor, wound } = wristAt(at.wrist), byHand = -crownTurns * smooth(at.wind), set = hoursSet * smooth(at.set)
  return { rotor, wound: wound + ratchetPerCrown * byHand, crown: byHand + crownPerSet * set, set, pulled: smooth(at.crown) }
}
/** What stands between the reader and the winding work. */
const covers = ['case', 'face', 'rotor', 'bearing', 'train-bridge', 'balance-bridge', 'small-bridges', 'jewels', 'screws', 'pins', 'shock', 'reversing-wheel', 'pawls', 'reduction-wheel']
const setBack: readonly string[] = ['case_back', 'back_crystal', 'back_gasket', 'window_gasket']
/** The back goes behind the watch and down beside it, and faces the reader there. */
const opened = (pose: Pose, value: number): Pose => {
  const out = smooth(value / .5), down = smooth((value - .35) / .65), { p, turn } = shifted(pose, -14 * out)
  return { p: [p[0] - 40 * down, p[1], p[2]], turn }
}

function front(live: TryState): View {
  return {
    place: (part, _, time) => isStrap(part) ? null : going(part, time, motionOf(live)), runs: true, tone: .04, parts: [],
    camera: () => ({ az: 16, el: 8, fov: 24, pad: 1.1 }),
  }
}
function rear(live: TryState): View {
  return {
    place: (part, _, time) => {
      if (isStrap(part)) return null
      const pose = going(part, time, motionOf(live))
      return setBack.includes(part.type) ? opened(pose, live.at.back) : pose
    },
    runs: true, tone: .06, parts: [],
    camera: wide({ az: 160, el: 16, fov: 24, pad: 1.06, box: [[-58, -23.3, -21], [23.6, 23.3, 4]] }, { az: 164, el: 18, box: [[-58, -23.3, -21], [23.6, 23.3, 4]] }),
  }
}
function winding(live: TryState): View {
  return {
    place: (part, _, time) => matches(part, covers) ? null : going(part, time, motionOf(live)), runs: true, tone: .08, parts: [],
    camera: () => ({ az: 152, el: 26, fov: 24, pad: 1.04 }),
  }
}

export const trying: TryConfig<View> = {
  intro: 'Wind the watch, set its hands, and open the back to see the rotor at work.',
  actions: [
    { id: 'crown', type: 'toggle', name: 'Pull out the crown', back: 'Push the crown in', seconds: .9, parts: ['crown', 'stem', 'sliding-pinion', 'setting-lever', 'yoke'],
      text: 'The stem comes out a little. Inside, the setting lever swings, and the yoke pushes the sliding pinion from the winding work to the setting work.', end: 'The crown is back in, and turning it winds the watch again.' },
    { id: 'set', type: 'once', name: 'Set the hands', back: 'Set them again', seconds: 6, parts: ['minute-hand', 'hour-hand', 'minute-wheel', 'setting-wheel', 'hour-wheel'],
      text: 'The crown turns the minute hand, and the hour hand follows twelve times more slowly. The seconds hand goes on: in this watch the crown does not stop it.', end: 'The hands stand three hours later.' },
    { id: 'wind', type: 'once', name: 'Wind it by hand', back: 'Wind it again', seconds: 6, still: .5, parts: ['crown-wheel', 'winding-pinion', 'ratchet', 'mainspring', 'click'],
      text: 'The crown turns the crown wheel, and that turns the ratchet wheel over the barrel. The click falls into one tooth after another. The rotor and the bridges are hidden here.', end: 'Six turns of the crown have wound the mainspring by one turn and a half.' },
    { id: 'back', type: 'toggle', name: 'Open the back', back: 'Close the back', seconds: 2.4, parts: ['case-back', 'back-crystal'],
      text: 'The back and its window come off together. A watchmaker does this with a tool, in a clean place: dust on a wheel can stop a watch.', end: 'The back is on again, with its gasket squeezed under it.' },
    { id: 'wrist', type: 'once', name: 'Move the wrist', back: 'Move it again', seconds: 7, parts: ['rotor', 'reversing-wheel', 'reduction-wheel', 'pawls', 'bearing'],
      text: 'The rotor swings one way and winds, then the other way and slips. Only one direction tightens the spring in this watch.', end: 'Eight turns of the rotor in the winding direction turned the ratchet wheel by about a ninth of a turn.' },
  ],
  dials: [
    { id: 'rate', name: 'Gain or loss per day', min: -30, max: 30, step: 1, initial: 5, unit: 's', digits: 0 },
    { id: 'days', name: 'Days without setting', min: 1, max: 60, step: 1, initial: 30, unit: 'days', digits: 0 },
  ],
  readouts: ({ levels }) => [
    { name: 'Time shown wrong by', value: levels.rate * levels.days / 60, unit: 'min', digits: 1 },
    { name: 'Error in the rate', value: levels.rate / 864, unit: '%', digits: 3 },
    { name: 'Beats in that time', value: 21600 * 24 * levels.days / 1e6, unit: 'million', digits: 1 },
  ],
  note: 'Calculated for a watch that makes 21,600 beats an hour and gains or loses the same amount every day. The rate of a real watch changes with its position, the temperature and how far it is wound.',
  blocked: (id, { on, at }) => {
    if (id === 'set' && !(on.crown && at.crown === 1)) return 'Pull the crown out first.'
    if (id === 'wind' && (on.crown || at.crown > 0)) return 'Push the crown in first: pulled out, it sets the hands instead.'
    return null
  },
  scene: ({ on }) => on.wind ? 'winding' : on.crown ? 'front' : on.wrist || on.back ? 'back' : 'front',
  view: (live, scene) => scene === 'winding' ? winding(live) : scene === 'back' ? rear(live) : front(live),
}
