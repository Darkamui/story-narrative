import type { Locale } from '../../i18n/locale'

/** A labelled part on the fully separated frame. x/y are percentages of the frame; side picks the label column. */
export type Part = { x: number; y: number; side: 'left' | 'right'; label: Record<Locale, string>; note: Record<Locale, string> }

export const parts: Record<string, Part[]> = {
  aluminum: [
    { x: 23, y: 45, side: 'left', label: { en: 'Gas collection hood', fr: 'Hotte de captage' }, note: { en: 'Draws off the fumes the reaction releases', fr: 'Capte les gaz libérés par la réaction' } },
    { x: 37, y: 48.5, side: 'left', label: { en: 'Carbon anodes', fr: 'Anodes en carbone' }, note: { en: 'Burn away as oxygen leaves the alumina', fr: 'Se consument quand l’oxygène quitte l’alumine' } },
    { x: 50, y: 55, side: 'right', label: { en: 'Molten bath under a crust', fr: 'Bain fondu sous la croûte' }, note: { en: 'Dissolves alumina at about 960 °C', fr: 'Dissout l’alumine vers 960 °C' } },
    { x: 62, y: 85, side: 'left', label: { en: 'Busbars', fr: 'Barres omnibus' }, note: { en: 'Carry hundreds of thousands of amperes', fr: 'Transportent des centaines de milliers d’ampères' } },
    { x: 48, y: 65, side: 'right', label: { en: 'Carbon cathode lining', fr: 'Revêtement cathodique' }, note: { en: 'Where liquid aluminium pools', fr: 'Là où l’aluminium liquide s’accumule' } },
    { x: 44, y: 83, side: 'left', label: { en: 'Steel shell', fr: 'Caisson en acier' }, note: { en: 'Holds the whole cell together', fr: 'Maintient toute la cuve' } },
  ],
  'graphics-card': [
    { x: 55, y: 12, side: 'right', label: { en: 'Shroud', fr: 'Carénage' }, note: { en: 'Guides air across the cooler', fr: 'Guide l’air sur le refroidisseur' } },
    { x: 50, y: 33, side: 'left', label: { en: 'Three fans', fr: 'Trois ventilateurs' }, note: { en: 'Push air down through the fins', fr: 'Poussent l’air à travers les ailettes' } },
    { x: 46, y: 46, side: 'right', label: { en: 'Fin stack and heat pipes', fr: 'Ailettes et caloducs' }, note: { en: 'Spread heat into moving air', fr: 'Diffusent la chaleur dans l’air' } },
    { x: 28, y: 53, side: 'left', label: { en: 'Display bracket', fr: 'Équerre d’affichage' }, note: { en: 'Where the finished frame leaves', fr: 'Là où l’image sort' } },
    { x: 40, y: 68, side: 'right', label: { en: 'GPU and memory board', fr: 'GPU et carte mémoire' }, note: { en: 'Thousands of cores work in parallel', fr: 'Des milliers de cœurs en parallèle' } },
    { x: 60, y: 86, side: 'left', label: { en: 'Backplate', fr: 'Plaque arrière' }, note: { en: 'Stiffens the board and sheds heat', fr: 'Rigidifie et dissipe la chaleur' } },
  ],
  'resin-printer': [
    { x: 50, y: 19, side: 'right', label: { en: 'Amber UV cover', fr: 'Capot anti-UV' }, note: { en: 'Blocks stray light from the room', fr: 'Bloque la lumière ambiante' } },
    { x: 52, y: 42, side: 'left', label: { en: 'Build plate on the Z axis', fr: 'Plateau sur l’axe Z' }, note: { en: 'Lifts the print one layer at a time', fr: 'Lève la pièce couche par couche' } },
    { x: 47, y: 54, side: 'right', label: { en: 'Resin vat', fr: 'Bac à résine' }, note: { en: 'Liquid photopolymer waits here', fr: 'La résine liquide attend ici' } },
    { x: 46, y: 61, side: 'left', label: { en: 'LCD mask', fr: 'Masque LCD' }, note: { en: 'Shows the shape of each layer', fr: 'Affiche la forme de chaque couche' } },
    { x: 50, y: 73, side: 'right', label: { en: 'UV light engine', fr: 'Source UV' }, note: { en: 'Floods the mask with 405 nm light', fr: 'Éclaire le masque à 405 nm' } },
    { x: 13, y: 80, side: 'left', label: { en: 'Housing', fr: 'Boîtier' }, note: { en: 'Electronics and the lead screw drive', fr: 'Électronique et vis d’entraînement' } },
  ],
}
