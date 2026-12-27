import type { StreamKind, View } from '../cell/views'

export type Moving = StreamKind | 'current'
/** Names and key colours of what the model shows moving. The colours match the particles in cell/particles.ts. */
export const motions: Record<Moving, { name: string; color: string }> = {
  alumina: { name: 'Alumina', color: '#f4f2ea' }, bubble: { name: 'Gas bubbles', color: '#ffdbad' }, oxide: { name: 'Oxide-bearing ions', color: '#59bfff' },
  metal: { name: 'New aluminium', color: '#edf2ff' }, charge: { name: 'Electric charge', color: '#ffbd33' }, heat: { name: 'Heat', color: '#ff6b1a' },
  air: { name: 'Fumes', color: '#b8d6ff' }, solute: { name: 'Dissolved alumina', color: '#ffe6b3' }, current: { name: 'Electric current', color: '#ffbd33' },
}

/** What moves in a view at a control value, each kind once. Streams that have run dry are left out. */
export function movingIn(view: View, value: number): Moving[] {
  const found = new Set<Moving>()
  for (const stream of view.streams?.(value) ?? []) if ((stream.amount ?? 1) > .02) found.add(stream.kind)
  // Charge carried by the bath and current in the conductors share a colour, so one entry covers both.
  if (view.current) { found.delete('charge'); found.add('current') }
  return [...found]
}
