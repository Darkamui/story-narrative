import type { TryConfig, TryState } from '../../ui/model/try'
import { clamp, smooth, span, type Part, type Pose, type View } from '../../ui/model/types'
import { cycleAt, filmTop, objectHeight, plateFace, rides, sectionOf } from './model'
import { middle, raised, rest, sliceHeight, sliceImage, surrounds, wide } from './views'

/** The print starts with most of the object done. Each of the few steps shown stands for many real layers. */
const steps = 5, start = .75 * objectHeight, step = (objectHeight - start) / steps, peel = 3.4
/** Height of the platform above its place at rest, height of the object and strength of the light, part-way through the print. */
export function printAt(progress: number) {
  const at = (grown: number) => filmTop + .02 - plateFace + grown
  if (progress <= .12) return { height: at(start + step) * span(progress, 0, .12), grown: start, exposure: 0 }
  if (progress >= .85) return { height: at(objectHeight + step) * (1 - span(progress, .85, 1)), grown: objectHeight, exposure: 0 }
  const place = clamp((progress - .12) / .73) * steps, layer = Math.min(steps - 1, Math.floor(place)), within = place - layer, { exposure, lift } = cycleAt(within)
  return { height: at(start + step * (layer + 1 + span(within, .6, .95))) + peel * lift, grown: start + step * (layer + span(within, 0, .28)), exposure }
}
/** The platform with what hangs on it. The carriage that moves it stays on the tower. */
const comesOff = (part: Part) => part.family === 'platform' || /^(arm|level|block)_screws/.test(part.name)

/** The cover goes up over the tower, across, and down onto the table beside the printer. */
const aside = ({ at: [x, y, z] }: Part, value: number): Pose => ({ p: [x + 40 * span(value, .3, .7), y + 45 * span(value, 0, .4) - 64 * span(value, .6, 1), z] })

function print(live: TryState): View {
  const now = () => printAt(live.at.print)
  return {
    place: part => rides(part) ? raised(part, now().height) : surrounds(part) ? rest(part) : null,
    tone: .3, parts: [],
    camera: () => ({ az: -28, el: 15, fov: 26, pad: 1.03, box: [[-11, 17.5, 0], [5, 36, 6]] }),
    cuts: () => { const { height, grown } = now(); return [{ axis: 'z', at: 5.4, keep: -1, only: ['vat-parts'] }, { axis: 'y', at: plateFace + height - grown, keep: 1, only: ['object'] }] },
    decals: () => { const { grown, exposure } = now(), height = sliceHeight(grown); return [{ ...sliceImage('try', [0, filmTop + .01, middle], height, 1.2 * exposure), key: height }] },
    light: () => { const { exposure } = now(); return { resin: [.012 * exposure, .004 * exposure, .05 * exposure], object: [.008 * exposure, .003 * exposure, .03 * exposure] } },
  }
}
function printer(live: TryState): View {
  return {
    place: (part): Pose => {
      if (sectionOf(part) === 'cover') return aside(part, live.at.cover)
      return comesOff(part) ? { p: [part.at[0], part.at[1], part.at[2] + 24 * smooth(live.at.platform)] } : rest(part)
    },
    tone: .04, parts: [],
    camera: (value, aspect) => wide({ az: -30, el: 14, fov: 24, pad: 1.06 }, { az: -34, el: 14 })(value, aspect),
  }
}

export const trying: TryConfig<View> = {
  intro: 'Let the printer finish its object, then open it and take the object out.',
  actions: [
    { id: 'print', type: 'once', name: 'Finish the print', back: 'Print the end again', seconds: 16, still: .17, parts: ['touchscreen', 'resin', 'vat', 'panel'],
      text: 'The platform goes down until only a thin film of resin is left. Light hardens one slice, the platform peels it free, and the next slice follows. Each step here stands for many layers.', end: 'The object is finished. It hangs upside down from the platform, above the resin.' },
    { id: 'cover', type: 'toggle', name: 'Lift the cover', back: 'Put the cover back', seconds: 3.2, parts: ['cover'],
      text: 'The tinted cover keeps out light that could harden the resin in the vat. A switch senses that it is off, and the printing light stays dark.', end: 'The cover is back, so the printer may switch its light on again.' },
    { id: 'platform', type: 'toggle', name: 'Take out the platform', back: 'Put the platform back', seconds: 1.8, parts: ['object', 'plate', 'plate-mount', 'lever', 'bushes'],
      text: 'The platform comes off with the object still on it. The object is then loosened, washed and hardened once more under light.', end: 'The platform is back on its carriage, ready for the next print.' },
  ],
  dials: [
    { id: 'layer', name: 'Layer height', min: .02, max: .1, step: .01, initial: .05, unit: 'mm', digits: 2 },
    { id: 'exposure', name: 'Light per layer', min: 1, max: 8, step: .5, initial: 2.5, unit: 's', digits: 1 },
  ],
  readouts: ({ levels }) => {
    const layers = Math.round(objectHeight * 10 / levels.layer)
    return [{ name: 'Layers in this object', value: layers, unit: 'layers', digits: 0 }, { name: 'Time with the light on', value: layers * levels.exposure / 60, unit: 'min', digits: 0 }]
  },
  note: 'Calculated for this 75 mm object. The platform’s movements between the layers come on top and often take longer than the light. The right exposure depends on the resin and the printer.',
  blocked: (id, { on, at, running }) => {
    if (id === 'print' && (on.platform || at.platform > 0)) return 'Put the platform back first.'
    if (id === 'print' && (on.cover || at.cover > 0)) return 'Put the cover back first: the printing light stays off without it.'
    if (id === 'cover' && running === 'print') return 'The print is still running. Stop it, or wait until it is finished.'
    if (id === 'cover' && (on.platform || at.platform > 0)) return 'Put the platform back first.'
    if (id === 'platform' && !(on.cover && at.cover === 1)) return 'Lift the cover first.'
    return null
  },
  scene: state => state.on.print && state.at.print < 1 ? 'print' : 'printer',
  view: (live, scene) => scene === 'print' ? print(live) : printer(live),
}
