import type { SourceId } from './sources'

export type ProcessBeat = { id: string; label: string; title: string; body: string; detail: string; sources: SourceId[] }
export const processBeats: ProcessBeat[] = [
  { id: 'feed', label: 'Feed', title: 'Punch a hole. Drop a dose.', body: 'A crust breaker punches through the frozen crust, and a point feeder drops a measured shot of alumina into the hole. Little and often keeps the bath at the right alumina level.', detail: 'This is the centre feeder, one of five in the model. The cycle shows the order of events: break the crust, retract, add alumina. It gives no dose, stroke or interval.', sources: ['feeder', 'kvande', 'model'] },
  { id: 'dissolve', label: 'Dissolve', title: 'It dissolves, like salt in water.', body: 'The bath is molten cryolite, a sodium aluminium fluoride, and it dissolves alumina at about 950 °C. It only holds a few percent at a time, which is why feeding never stops.', detail: 'Dissolving is not melting: alumina itself melts above 2,000 °C. The fading grains show dissolution, not aluminium forming. The fine specks stand for dissolved material; no ionic species or concentration is encoded.', sources: ['aac', 'kvande', 'hydro'] },
  { id: 'react', label: 'React', title: 'Metal below. Oxygen above.', body: 'At the metal surface, aluminium ions take up electrons and become metal. At the carbon anode, oxygen gives up electrons and bonds straight away with the carbon, leaving mainly as CO₂.', detail: 'The view enlarges the gap between carbon and metal. The moving marks explain locations and directions, not molecular speciation or reaction rates. Some CO also forms; the equation is the idealised net reaction.', sources: ['offgas', 'hydro'] },
  { id: 'carbon', label: 'Consume carbon', title: 'The anode burns away, by design.', body: 'Carbon is a reactant. By the net reaction, every kilogram of aluminium consumes at least a third of a kilogram of anode. The blocks are lowered as they wear, then replaced.', detail: 'The 0.33 kg follows from 2 Al₂O₃ + 3 C → 4 Al + 3 CO₂; real consumption is higher because of side reactions and air burn. The wear shown is illustrative, with no time scale or anode-changing procedure.', sources: ['aac', 'iai'] },
  { id: 'gas', label: 'Collect gas', title: 'Bubbles out. Fumes captured.', body: 'Gas forms under each anode, slides to its edges and bubbles up through the bath. The hood keeps it in, and fans draw it to a scrubber that recovers fluorides for the pots.', detail: 'Dry scrubbing captures up to 99% of the fluoride emissions and returns them on the alumina feed. It does not remove CO₂. The route is a collection sequence, not a calculated streamline; treatment equipment is outside this model.', sources: ['bubbles', 'offgas', 'fives', 'kvande'] },
  { id: 'heat', label: 'Retain heat', title: 'A furnace that heats itself.', body: 'There are no burners. The bath’s own electrical resistance turns part of the current into heat. A pot runs so close to the bath’s freezing point that a frozen ledge forms on the side walls and protects the lining.', detail: 'The marks moving outward show the direction of heat loss, not a temperature map or a measured heat flux. Too much heat melts the protective ledge; too little freezes the bath. The ledge is an operating condition, not a value estimated from the picture.', sources: ['aac', 'offgas', 'model'] },
]

export const currentSteps = [
  { label: 'Anode supply' },
  { label: 'Carbon anodes (+)' },
  { label: 'Electrolyte' },
  { label: 'Liquid aluminium (−)' },
  { label: 'Carbon / collector bars' },
] as const

export const netReaction = '2 Al₂O₃ + 3 C → 4 Al + 3 CO₂'
