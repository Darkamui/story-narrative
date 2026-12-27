import { drawBack, leaves, through, type Spot } from '../../ui/model/opening'
import type { Part, View } from '../../ui/model/types'
import { picture } from './views'

/** The gaps between the layers and their turn to leave, chosen for the homepage picture. Boards that belong together move together. */
const boards: [number, number] = [-9, .62]
const layers: Record<string, [number, number]> = {
  fans: [25, 0], 'fan-mount': [20, .2], shroud: [13, .42], fins: [3.5, .9], pipes: [3.5, .9], plate: [3.5, .9], pad: [-4, .75], paste: [0, .8],
  spring: [-15, .4], 'cooler-screw': [-18.5, .2], backplate: [-23, .1],
}
const layer = (part: Part) => part.type === 'long_screw' ? [-28, 0] : layers[part.kind.id] ?? boards
const chip = boards[0]

/** The card on the homepage: a turning fan up close, then every layer of the card in one falling line. */
export const home: { view: View; spots: Spot[] } = {
  view: {
    place: (part, value) => {
      const [x, y, z] = part.at, [far, turn] = layer(part), k = leaves(value, turn)
      return { p: [part.kind.id === 'bracket' ? x - 5 * k : x, y, z + far * k] }
    },
    tone: 1, parts: [],
    camera: drawBack({
      near: { az: -38, el: 10, fov: 30, box: [[-13, 3.4, -1], [-4, 10.4, 1]], aside: [.24, .04] }, far: { az: -40, el: 38, fov: 24, box: [[-14.5, 1, -22], [14.5, 12.6, 23]] },
      tall: { near: { az: -34, el: 14, fov: 30, box: [[-14, 1.6, -1], [-4, 12, 1]], aside: [0, .16] }, far: { az: -34, el: 52, fov: 26, box: [[-14.5, 1, -22], [14.5, 12.6, 23]] } },
      drift: 12,
    }),
    spin: value => ({ fans: -(1.1 - .75 * through(value, .1, .7)) }),
    decals: value => {
      const image = picture(), built = through(value, .62, .98)
      return [{ ...image, at: [image.at[0], image.at[1], image.at[2] + chip * leaves(value, boards[1])], key: Math.round(built * 60) / 60, draw: (context, _, slice) => image.draw(context, built, slice) }]
    },
  },
  spots: [
    { id: 'backplate', part: 'backplate', at: [.04, .75, .5] }, { id: 'main', part: 'main', at: [.1, .9, 1] }, { id: 'fins', part: 'fins_right', at: [.8, 1, .5] },
    { id: 'pipes', part: 'pipes_4', at: [.5, .5, .5] }, { id: 'bracket', part: 'bracket', at: [.5, .5, .5] }, { id: 'fans', part: 'fans_1', at: [.7, .7, 1] },
  ],
}
