import { drawBack, leaves, through, type Spot } from '../../ui/model/opening'
import type { View } from '../../ui/model/types'
import { depthOf, exploded, isStrap } from './model'
import { going } from './views'

const isDrawn = (type: string) => type === 'crown' || type === 'crown_gasket' || type === 'winding_stem'

/** The watch on the homepage: close to the running hands, then every layer leaving along the axis, the outermost first. */
export const home: { view: View; spots: Spot[] } = {
  view: {
    place: (part, value, time) => {
      if (isStrap(part)) return null
      const pose = going(part, time), end = exploded(part, 1).p, { at } = part
      // The stem runs through the case, so it is drawn out before the case can leave.
      const k = isDrawn(part.type) ? through(value, .1, .34) : leaves(value, 1 - Math.abs(depthOf(part.name)) / 55)
      return { ...pose, p: [pose.p[0] + (end[0] - at[0]) * k, pose.p[1] + (end[1] - at[1]) * k, pose.p[2] + (end[2] - at[2]) * k] }
    },
    runs: true, tone: 1, parts: [],
    camera: drawBack({
      near: { az: -30, el: 24, fov: 30, box: [[-11, -9, -2], [13, 11, 4]], aside: [.2, .02] }, far: { az: -52, el: 18, fov: 22, box: [[-20, -23, -62], [37, 23, 59]] },
      tall: { near: { az: -26, el: 30, fov: 30, box: [[-10, -10, -2], [12, 10, 4]], aside: [0, .14] }, far: { az: -30, el: 55, fov: 24, box: [[-20, -23, -62], [37, 23, 59]] } },
      drift: 10,
    }),
  },
  spots: [
    { id: 'crystal', part: 'front_crystal', at: [.9, .5, .5] }, { id: 'dial', part: 'dial', at: [.2, .65, 1] }, { id: 'case', part: 'case_middle', at: [.8, .92, .3] },
    { id: 'bezel', part: 'bezel', at: [.5, .05, .5] }, { id: 'main-plate', part: 'main_plate', at: [.3, .9, 1] }, { id: 'rotor', part: 'rotor_weight', at: [.5, .9, 1] },
  ],
}
