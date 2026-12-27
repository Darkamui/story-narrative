import type { Kind } from '../cell/kinds'
import type { Part } from '../cell/layout'

/** Components that gather assorted small pieces, for which a count would say nothing useful. */
const assorted = new Set(['seal', 'support', 'bar-seal', 'end'])
/** How many of a component the cell has, or null. Numbered shapes of one component are counted together. */
export function countOf(kind: Kind, parts: readonly Part[]) {
  if (assorted.has(kind.id)) return null
  const [first] = kind.types, stem = first.replace(/_\d+$/, '')
  return parts.filter(part => part.type === first || (stem !== first && part.type.replace(/_\d+$/, '') === stem)).length || null
}
