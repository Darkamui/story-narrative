import { kindById } from './kinds'

/** What the detail card says about something you can select. Cell components (see kinds.ts) have the same shape. */
export type Item = { id: string; name: string; material: string; note: string }
const item = (id: string, name: string, material: string, note: string): Item => ({ id, name, material, note })

/** Things in the story that are not part of the cell: the raw material, the tapping crucible and the casting line. */
export const equipment: readonly Item[] = [
  item('grain', 'Alumina grain', 'Aluminium oxide', 'A cluster of small, plate-like crystals with open pores between them. A real grain is about a tenth of a millimetre across.'),
  item('powder', 'Alumina powder', 'Aluminium oxide', 'The dry white powder that the cell is fed with. It pours almost like sand.'),
  item('tap-tube', 'Tapping tube', 'Cast iron', 'Reaches down through the bath into the metal. Its open end must stay below the bath so that it takes metal only.'),
  item('tap-crucible', 'Tapping crucible', 'Steel with a refractory lining', 'A lined, closed ladle. It is cut open here to show the metal rising inside.'),
  item('tap-vacuum', 'Vacuum connection', 'Steel pipe', 'Draws air out of the crucible, so that the pressure outside pushes the metal up the tube.'),
  item('cast-furnace', 'Holding furnace', 'Steel with a refractory lining', 'Keeps the metal hot while its composition and cleanliness are adjusted.'),
  item('cast-launder', 'Launder', 'Steel with a refractory lining', 'A sloping, lined channel that carries the metal from the furnace to the mould.'),
  item('cast-mould', 'Ingot mould', 'Cast iron', 'An open, tapered tray. The taper lets the solid ingot come out.'),
  item('cast-support', 'Mould and launder stand', 'Steel', 'Holds the mould and the launder in place. In a real caster a long chain of moulds moves past the pouring point.'),
  item('melt', 'Liquid aluminium', 'Molten aluminium', 'The metal made in the cell, on its way to becoming an ingot.'),
  item('cast-ingot', 'Aluminium ingot', 'Solid aluminium', 'The finished metal. It can be melted and cast again and again.'),
]
const equipmentById = new Map(equipment.map(entry => [entry.id, entry]))
export const itemById = (id: string): Item | undefined => kindById.get(id) ?? equipmentById.get(id)
