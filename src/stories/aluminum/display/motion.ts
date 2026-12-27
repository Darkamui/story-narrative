import type { StreamKind } from '../cell/views'

/** Names and key colours of what the model shows moving. The colours match the particles in ui/model/particles.ts. */
export const motions: Record<StreamKind | 'current', { name: string; color: string }> = {
  alumina: { name: 'Alumina', color: '#f4f2ea' }, bubble: { name: 'Gas bubbles', color: '#ffdbad' }, oxide: { name: 'Oxide-bearing ions', color: '#59bfff' },
  metal: { name: 'New aluminium', color: '#edf2ff' }, charge: { name: 'Electric charge', color: '#ffbd33' }, heat: { name: 'Heat', color: '#ff6b1a' },
  air: { name: 'Fumes', color: '#b8d6ff' }, solute: { name: 'Dissolved alumina', color: '#ffe6b3' }, current: { name: 'Electric current', color: '#ffbd33' },
}
