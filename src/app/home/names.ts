export type Side = 'left' | 'right'
/** A name to place: the side it stands on, its height on the page, and the point of the model it belongs to. */
export type Name = { side: Side; height: number; x: number; y: number }

/** Puts each name level with its point, then moves names apart until none overlap and all stay between `top` and that side's `bottom`. Returns the top of each name. */
export function placeNames(names: readonly Name[], top: number, bottom: Record<Side, number>, gap: number): number[] {
  const tops = names.map(() => top)
  for (const side of ['left', 'right'] as const) {
    const column = names.map((_, i) => i).filter(i => names[i].side === side).sort((a, b) => names[a].y - names[b].y || a - b)
    let free = top
    for (const i of column) { tops[i] = Math.max(free, names[i].y); free = tops[i] + names[i].height + gap }
    let limit = bottom[side]
    for (const i of column.reverse()) { tops[i] = Math.max(top, Math.min(tops[i], limit - names[i].height)); limit = tops[i] - gap }
  }
  return tops
}

/** For a narrow window: the first half of the names stands in a row above the model, the rest in a row below. Returns the column of each, in the order of the points so that no lines cross within a row. */
export function columnsOf(points: readonly { x: number }[]): number[] {
  const half = points.length / 2
  return points.map((point, i) => points.filter((other, j) => i < half === j < half && (other.x < point.x || other.x === point.x && j < i)).length)
}

/** Sides for points that do not move: the left half of them to the left. */
export function sidesOf(points: readonly { x: number }[]): Side[] {
  const order = points.map((_, i) => i).sort((a, b) => points[a].x - points[b].x || a - b)
  return points.map((_, i) => order.indexOf(i) < points.length / 2 ? 'left' : 'right')
}
