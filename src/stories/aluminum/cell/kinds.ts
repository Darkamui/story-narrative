import type { AssemblyId } from '../data/assemblies'

/** One recognisable component of the cell. A kind can gather several drawn shapes, for example three stages of anode wear. */
export type Kind = { id: string; family: AssemblyId; name: string; material: string; note: string; types: readonly string[] }
const kind = (family: AssemblyId, id: string, name: string, material: string, note: string, ...types: string[]): Kind => ({ family, id, name, material, note, types })

export const kinds: readonly Kind[] = [
  kind('hood', 'panel', 'Hood panel', 'Aluminium sheet', 'A light, removable cover. Operators open only the panels they need, so the fans keep drawing the fumes inwards.', 'hood_panel'),
  kind('hood', 'door', 'End door', 'Aluminium sheet', 'Closes the short ends of the hood and gives access to the ends of the anode beams.', 'hood_door'),
  kind('hood', 'end', 'End enclosure', 'Painted steel', 'The fixed hood at each end of the cell. It carries the end doors.', 'hood_end', 'hood_plate'),
  kind('hood', 'roof', 'Hood roof', 'Painted steel', 'Closes the top of the hood between the superstructure girders.', 'hood_cover', 'hood_roof', 'hood_roof_1'),
  kind('hood', 'seal', 'Hood seals', 'Flexible strip', 'Strips and brackets that close the gaps where panels meet and where the anode stems pass through.', 'hood_joint', 'hood_wiper', 'hood_seal', 'hood_bracket'),
  kind('gas', 'duct', 'Gas duct', 'Painted steel', 'Fans pull the fumes from under the hood through this duct to the treatment centre.', 'gas_duct'),
  kind('feeders', 'hopper', 'Alumina hopper', 'Painted steel', 'Stores alumina above the cell, ready to be released in small measured shots.', 'feeders_hopper'),
  kind('feeders', 'breaker', 'Breaker cylinder', 'Steel', 'A compressed-air cylinder that drives the chisel down and pulls it back.', 'feeders_breaker'),
  kind('feeders', 'chisel', 'Crust-breaker chisel', 'Steel', 'Punches through the frozen crust to keep a hole open above the bath.', 'feeders_chisel'),
  kind('feeders', 'chute', 'Feed chute', 'Steel', 'Guides each shot of alumina from the hopper into the open hole.', 'feeders_chute'),
  kind('feeders', 'air-line', 'Compressed-air line', 'Steel pipe', 'Feeds the five breaker cylinders.', 'feeders_air_line'),
  kind('frame', 'beam', 'Anode beam', 'Aluminium', 'Holds the 18 anodes on its side and feeds them with current. Lowering it lowers the whole row as the carbon wears.', 'frame_beam'),
  kind('frame', 'girder', 'Cross girder', 'Painted steel', 'Spans the cell and carries the beams, jacks and feeders.', 'frame_girder'),
  kind('frame', 'column', 'Column', 'Painted steel', 'Stands on the deck of the shell and holds the superstructure up.', 'frame_column'),
  kind('frame', 'rail', 'Longitudinal rail', 'Painted steel', 'Ties the girders together along the length of the cell and supports the feeders.', 'frame_rail'),
  kind('busbars', 'riser', 'Riser', 'Aluminium', 'Brings current up to the anode beams. The stack of thin leaves lets it flex as the beam moves.', 'busbars_riser', 'busbars_riser_leaves'),
  kind('busbars', 'arm', 'Beam connection', 'Aluminium', 'Links the riser side of the cell with the anode beams.', 'busbars_arm'),
  kind('busbars', 'supply', 'Incoming busbar', 'Aluminium', 'Gathers the current arriving from the previous cell in the line.', 'busbars_supply', 'busbars_supply_drop'),
  kind('busbars', 'flex', 'Flexible connector', 'Aluminium leaves', 'Joins a collector bar to the outgoing busbar while allowing the shell to expand with heat.', 'busbars_flex'),
  kind('busbars', 'collector', 'Outgoing busbar', 'Aluminium', 'Collects the current from the 20 bars on its side and sends it to the next cell.', 'busbars_collector', 'busbars_drop'),
  kind('anodes', 'stem', 'Anode stem', 'Aluminium', 'Hangs the anode from the beam and carries its share of the current: about 11,000 amperes in this model.', 'anodes_stem'),
  kind('anodes', 'clamp', 'Anode clamp', 'Steel', 'Presses the stem against the beam. Loosening it frees one anode for replacement.', 'anodes_clamp'),
  kind('anodes', 'yoke', 'Yoke and stubs', 'Cast steel', 'Spreads the current from the stem into the carbon through stubs set in the top of the block.', 'anodes_yoke_0', 'anodes_yoke_1', 'anodes_yoke_2'),
  kind('anodes', 'block', 'Carbon block', 'Baked carbon', 'Both an electrode and a reactant. It is consumed as the cell runs, so each block is eventually replaced.', 'anodes_block_0', 'anodes_block_1', 'anodes_block_2'),
  kind('crust', 'cover', 'Crust and alumina cover', 'Frozen bath, crushed bath and alumina', 'A frozen lid over the bath. It holds heat in and keeps air away from the hot carbon.', 'crust_field', 'crust_body'),
  kind('bath', 'bath', 'Electrolyte bath', 'Molten cryolite with dissolved alumina', 'Alumina dissolves here and is split by the current, at about 950 °C.', 'bath_pool', 'bath_glow'),
  kind('metal', 'pad', 'Liquid aluminium pad', 'Molten aluminium', 'The product. Denser than the bath, it settles on the carbon floor until the next tap.', 'metal_pad'),
  kind('cathode', 'cathode-block', 'Cathode block', 'Carbon', 'The conducting floor of the cell. Twenty blocks sit side by side beneath the metal.', 'cathode_block'),
  kind('cathode', 'ramming', 'Ramming paste', 'Carbon paste', 'Fills the joints between the blocks and slopes up to the side walls to seal the cavity.', 'cathode_ramming'),
  kind('cathode', 'bar', 'Collector bar', 'Steel', 'Set in the underside of a cathode block, it takes the current out through the side of the shell.', 'cathode_bar'),
  kind('lining', 'ledge', 'Frozen ledge', 'Solidified bath', 'Bath that has frozen against the side wall. It protects the lining, and it lasts only while the heat balance holds.', 'lining_ledge'),
  kind('lining', 'sidewall', 'Side-wall blocks', 'Silicon carbide', 'Resist the bath and pass enough heat outwards for the ledge to stay frozen.', 'lining_sidewall'),
  kind('lining', 'backing', 'Side backing', 'Refractory', 'Stands between the side-wall blocks and the steel shell.', 'lining_backing'),
  kind('lining', 'bedding', 'Alumina bedding', 'Alumina powder', 'A levelling layer that supports the cathode blocks.', 'lining_bedding'),
  kind('lining', 'brick-high', 'Upper firebrick course', 'Firebrick', 'The first of two brick courses under the cathode.', 'lining_firebrick_high'),
  kind('lining', 'brick-low', 'Lower firebrick course', 'Firebrick', 'The second brick course, laid on the insulation.', 'lining_firebrick_low'),
  kind('lining', 'insulation', 'Insulating board', 'Insulation', 'The bottom layer. It keeps heat in the bath and away from the steel.', 'lining_insulation'),
  kind('shell', 'tub', 'Steel shell', 'Painted steel', 'The welded tank that contains the lining and everything above it.', 'shell_tub'),
  kind('shell', 'cradle', 'Cradle', 'Painted steel', 'A U-shaped rib that stops the shell from bulging as the hot lining expands.', 'shell_cradle'),
  kind('shell', 'buttress', 'End buttress', 'Painted steel', 'Stiffens the short end walls of the shell.', 'shell_buttress'),
  kind('shell', 'deck', 'Deck plate', 'Steel', 'The rim of the shell, where the hood panels rest.', 'shell_deck'),
  kind('shell', 'bar-seal', 'Bar seal', 'Steel and packing', 'Closes the opening where a collector bar leaves the shell.', 'shell_seal'),
  kind('hardware', 'jack', 'Beam jack', 'Cast steel', 'Raises and lowers the anode beam to hold the gap between carbon and metal.', 'hardware_jack', 'hardware_isolator'),
  kind('hardware', 'screw', 'Lifting screw', 'Steel', 'The threaded spindle that a jack turns to move the beam.', 'hardware_screw', 'hardware_nut'),
  kind('hardware', 'shaft', 'Drive shaft', 'Steel', 'Couples the jacks so that the beam stays level.', 'hardware_shaft', 'hardware_shaft_mid', 'hardware_stub'),
  kind('hardware', 'base', 'Column base', 'Steel', 'Bolts a column to the deck of the shell.', 'hardware_base'),
  kind('hardware', 'pedestal', 'Pedestal', 'Steel and insulator', 'Carries the outgoing busbar and isolates it electrically from the floor.', 'hardware_pedestal'),
  kind('hardware', 'support', 'Busbar supports', 'Steel and insulator', 'Feet, insulators and bolts that hold the busbars and their connectors.', 'hardware_supply_foot', 'hardware_supply_insulator', 'hardware_supply_bolts', 'hardware_flex_clamp'),
]
export const kindById = new Map(kinds.map(entry => [entry.id, entry]))
export const kindOfType = new Map(kinds.flatMap(entry => entry.types.map(type => [type, entry] as const)))
export const kindsOf = (family: AssemblyId) => kinds.filter(entry => entry.family === family)
