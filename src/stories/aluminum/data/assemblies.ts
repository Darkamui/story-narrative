export const assemblies = [
  { id: 'shell', name: 'Steel shell', purpose: 'The steel vessel and its external supporting cradles.', evidence: 'model' },
  { id: 'lining', name: 'Protective lining', purpose: 'Insulation, refractory backing and side lining around the working cavity.', evidence: 'model' },
  { id: 'cathode', name: 'Cathode & collector bars', purpose: 'Carbon bottom blocks and the bars that collect current from the cathode system.', evidence: 'model' },
  { id: 'metal', name: 'Liquid aluminium', purpose: 'The metal pad beneath the electrolyte. This is the product of reduction.', evidence: 'iai' },
  { id: 'bath', name: 'Electrolyte bath', purpose: 'The molten electrolyte containing dissolved alumina; distinct from the aluminium beneath it.', evidence: 'iai' },
  { id: 'crust', name: 'Crust & cover', purpose: 'The modelled frozen crust and cover over the working bath.', evidence: 'model' },
  { id: 'anodes', name: 'Carbon anodes', purpose: '36 carbon blocks with stems, yokes, stubs and clamps. Carbon is consumed during electrolysis.', evidence: 'iai' },
  { id: 'busbars', name: 'Electrical conductors', purpose: 'Busbars, risers and flexible connections for the cell circuit.', evidence: 'model' },
  { id: 'frame', name: 'Superstructure', purpose: 'The overhead frame and anode beams. Its geometry is a project assumption, not a plant survey.', evidence: 'assumed' },
  { id: 'feeders', name: 'Alumina feed system', purpose: 'Five modelled hoppers, chutes and crust-breaker assemblies. Exact equipment geometry remains assumed.', evidence: 'assumed' },
  { id: 'gas', name: 'Gas offtake', purpose: 'The modelled throat and duct connection above the hood. Its geometry is assumed, and the flow inside is not simulated.', evidence: 'assumed' },
  { id: 'hood', name: 'Hooding & end enclosures', purpose: 'Removable panels and end enclosures around the cell. Their geometry is assumed, not taken from a specific plant.', evidence: 'assumed' },
  { id: 'hardware', name: 'Mountings & adjustment', purpose: 'Jacks, mounting plates, gussets and flexible-connection clamps.', evidence: 'model' },
] as const
export type AssemblyId = typeof assemblies[number]['id']
