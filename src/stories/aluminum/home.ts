import { drawBack, leaves, through, type Spot } from '../../ui/model/opening'
import { circuit, exploded, type View } from './cell/views'

/** The story spreads the layers to be read one by one; the homepage keeps them closer, so that the cell fills the picture. */
const closer = .62, highest = 19.4

/** The cell on the homepage: beside its conductors, then opened from the roof down to the glowing bath and the shell. */
export const home: { view: View; spots: Spot[] } = {
  view: {
    place: (part, value) => {
      const [x, y, z] = part.at, end = exploded(part, 1).p, rise = end[1] - y, k = leaves(value, 1 - Math.max(0, rise) / highest)
      return { p: [x + (end[0] - x) * k, y + rise * closer * k, z + (end[2] - z) * k] }
    },
    tone: 1, glow: .9, closed: value => 1 - through(value, .2, .45), parts: [], current: circuit,
    camera: drawBack({
      near: { az: -52, el: 9, fov: 34, box: [[-8, .2, .8], [-3.6, 3.6, 3]], aside: [.16, .02] }, far: { az: -30, el: 15, fov: 24, box: [[-8.8, -.9, -3], [8.8, 15.4, 3]] },
      tall: { near: { az: -52, el: 9, fov: 34, box: [[-8, 0, .8], [-4, 4, 3]], aside: [0, .14] }, far: { az: -58, el: 17, fov: 26, box: [[-8.8, -.9, -3], [8.8, 15.4, 3]] } },
      drift: 12,
    }),
  },
  spots: [
    { id: 'end', part: 'hood_end_a', at: [.5, .6, 1] }, { id: 'block', part: 'anodes_block_front[15]', at: [.5, .5, 1] }, { id: 'cover', part: 'crust_field', at: [.1, 1, 1] },
    { id: 'collector', part: 'busbars_collector_front', at: [.85, .5, 1] }, { id: 'ramming', part: 'cathode_ramming', at: [.3, .5, 1] }, { id: 'tub', part: 'shell_tub', at: [.1, .4, 1] },
  ],
}
