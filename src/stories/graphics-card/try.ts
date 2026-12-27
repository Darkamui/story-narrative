import type { Stream } from '../../ui/model/particles'
import type { TryConfig, TryState } from '../../ui/model/try'
import { smooth, type Decal, type Part, type Pose, type View } from '../../ui/model/types'
import { fanCentres } from './model'
import { heatRoutes, isBoard, picture, rest, show, warm, wide } from './views'

/**
 * A simple heat balance: the air is warmed by the power the card draws, and each step from the fins to the die adds
 * its own difference in temperature. The coefficients are assumptions chosen for this illustration, not published values.
 */
export function temperatures({ power, fan, room }: { power: number; fan: number; room: number }) {
  const speed = fan / 100, chip = .75 * power, airFlow = 48 * speed, fins = 80 * speed ** .65 * .9 * .66
  const fin = room + power / (airFlow * (1 - Math.exp(-fins / airFlow)))
  return { die: fin + power * .015 + chip * (.02 + .007 + .009), outlet: room + power / airFlow }
}
const read = (state: TryState) => temperatures({ power: state.levels.power, fan: state.levels.fan, room: state.levels.room })

/** The fans, their cover and mounts come off towards the reader, far enough to look between them and the fins. */
const lift = 12, front = ['shroud', 'fans', 'fan-mount']
const loose = (part: Part) => part.type === 'long_screw' || part.type === 'small_screw'

function streams(live: TryState): Stream[] {
  const running = smooth(live.at.play), away = lift * smooth(live.at.open), amount = running * (.35 + .65 * live.levels.fan / 100)
  const look = { count: 3, size: .7, spread: .5, speed: .5, fade: .2 }
  const air = fanCentres.flatMap(([x, y]) => Array.from({ length: 8 }, (_, i): Stream[] => {
    const a = i / 8 * Math.PI * 2, dx = Math.cos(a) * 3.7, dy = Math.sin(a) * 3.7
    return [
      { kind: 'cool', path: [[x + dx * 1.25, y + dy * 1.15, 9 + away], [x + dx, y + dy, 2.4 + away]], ...look, amount },
      { kind: 'warm', path: [[x + dx, y + dy, -2.4], [x + dx * 1.25, y + dy * 1.15, -10]], ...look, amount: amount * live.levels.power / 575 },
    ]
  }).flat())
  const heat = heatRoutes.map((path): Stream => ({ kind: 'heat', path, count: 7, size: .42, spread: .06, speed: .28, fade: .1, amount: running * smooth(live.at.open) * live.levels.power / 575 }))
  return [...air, ...heat]
}

function card(live: TryState, playing: boolean): View {
  return {
    place: (part): Pose | null => {
      const up = smooth(live.at.open)
      if (up > .01 && loose(part)) return null
      return front.includes(part.kind.id) ? { p: [part.at[0], part.at[1], part.at[2] + lift * up] } : rest(part)
    },
    tone: .12, floor: -.05, parts: [],
    camera: (value, aspect) => wide({ az: -52, el: 17, fov: 24, box: [[-15.5, 0, -10], [15.5, 13.7, 9 + lift * smooth(live.at.open)]], pad: 1.02 }, { az: -64, el: 22 })(value, aspect),
    spin: () => ({ fans: -smooth(live.at.play) * (.35 + 1.5 * live.levels.fan / 100) }),
    streams: playing ? () => streams(live) : undefined,
    light: () => { const glow = smooth(live.at.play) * live.levels.power / 575; return { plate: warm(.03 * glow), pipes: warm(.015 * glow), gpu: warm(.035 * glow) } },
  }
}
function processor(live: TryState): View {
  return {
    place: show(...isBoard), tone: .5, parts: [],
    camera: () => ({ az: -14, el: 9, fov: 26, box: [[-4.2, 3, -.9], [4.2, 10.7, -.6]], pad: 1.02 }),
    decals: () => { const drawn: Decal = picture(), done = live.at.draw; return [{ ...drawn, key: done, draw: (context, _, slice) => drawn.draw(context, done, slice) }] },
  }
}

export const trying: TryConfig<View> = {
  intro: 'Run the card, open it and change how hard it works.',
  actions: [
    { id: 'play', type: 'toggle', name: 'Start a game', back: 'Stop the game', seconds: 2, parts: ['fans', 'power', 'gpu'],
      text: 'The processor heats up as it works. The fans push room air through the fins, and the air carries the heat away.', end: 'With no work to do, the processor makes little heat and the fans can stand still.' },
    { id: 'open', type: 'toggle', name: 'Lift off the fans', back: 'Put the fans back', seconds: 1.6, parts: ['shroud', 'fan-mount', 'fins'],
      text: 'Behind the fans lie the fins. The heat reaches them through the heatpipes, which start at the processor. The fans keep turning here only to show the air.', end: 'The fans sit close to the fins again, so that the air has to pass between them.' },
    { id: 'draw', type: 'once', name: 'Draw one image', back: 'Draw it again', seconds: 5, parts: ['memory', 'main'], with: ['play'],
      text: 'Many tiles of the image are worked on at the same time. A real card does this many times a second; here it is slowed down.', end: 'The image is finished and can go to the screen. In a game, the next one starts at once.' },
  ],
  dials: [
    { id: 'power', name: 'Power drawn', min: 100, max: 575, step: 25, initial: 575, unit: 'W', digits: 0 },
    { id: 'fan', name: 'Fan speed', min: 30, max: 100, step: 5, initial: 100, unit: '%', digits: 0 },
    { id: 'room', name: 'Air entering the card', min: 15, max: 40, step: 1, initial: 22, unit: '°C', digits: 0 },
  ],
  readouts: state => {
    const { die, outlet } = read(state)
    return [{ name: 'Processor, about', value: die, unit: '°C', digits: 0, warn: die > 90 }, { name: 'Air leaving the card, about', value: outlet, unit: '°C', digits: 0 }]
  },
  note: 'A rough estimate for steady work: a simple heat balance with assumed cooling values, not a measurement. NVIDIA gives 90 °C as the highest temperature for the processor; a real card slows itself down before it gets too hot.',
  scene: state => state.on.draw ? 'processor' : `card:${state.on.play || state.at.play > 0 ? 'playing' : 'resting'}`,
  view: (live, scene) => scene === 'processor' ? processor(live) : card(live, scene === 'card:playing'),
}
