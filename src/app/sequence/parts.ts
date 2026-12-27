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
    { x: 20, y: 32, side: 'left', label: { en: 'Backplate', fr: 'Plaque arrière' }, note: { en: 'Stiffens the card behind the board', fr: 'Rigidifie la carte derrière le circuit' } },
    { x: 40, y: 31, side: 'right', label: { en: 'GPU and memory board', fr: 'GPU et carte mémoire' }, note: { en: 'Thousands of cores work in parallel', fr: 'Des milliers de cœurs en parallèle' } },
    { x: 38, y: 46, side: 'left', label: { en: 'Fins', fr: 'Ailettes' }, note: { en: 'Pass the heat to moving air', fr: 'Cèdent la chaleur à l’air en mouvement' } },
    { x: 52, y: 47, side: 'right', label: { en: 'Heat pipes', fr: 'Caloducs' }, note: { en: 'Carry heat out to both fin stacks', fr: 'Portent la chaleur vers les deux blocs d’ailettes' } },
    { x: 14, y: 57, side: 'left', label: { en: 'Display bracket', fr: 'Équerre d’affichage' }, note: { en: 'Where the finished frame leaves', fr: 'Là où l’image sort' } },
    { x: 68, y: 55, side: 'right', label: { en: 'Two fans', fr: 'Deux ventilateurs' }, note: { en: 'Push air straight through the card', fr: 'Poussent l’air à travers la carte' } },
  ],
  'resin-printer': [
    { x: 28, y: 8, side: 'left', label: { en: 'Z axis', fr: 'Axe Z' }, note: { en: 'Lifts the print one layer at a time', fr: 'Lève la pièce couche par couche' } },
    { x: 40, y: 25, side: 'right', label: { en: 'Build plate', fr: 'Plateau' }, note: { en: 'The print hangs from its underside', fr: 'La pièce pend à sa face inférieure' } },
    { x: 34, y: 38, side: 'left', label: { en: 'Resin vat', fr: 'Bac à résine' }, note: { en: 'Liquid photopolymer waits here', fr: 'La résine liquide attend ici' } },
    { x: 74, y: 48, side: 'right', label: { en: 'Amber UV cover', fr: 'Capot anti-UV' }, note: { en: 'Blocks stray light from the room', fr: 'Bloque la lumière ambiante' } },
    { x: 30, y: 58, side: 'left', label: { en: 'UV light engine', fr: 'Source UV' }, note: { en: 'Floods the mask with 405 nm light', fr: 'Éclaire le masque à 405 nm' } },
    { x: 44, y: 86, side: 'right', label: { en: 'Housing', fr: 'Boîtier' }, note: { en: 'Holds the electronics and cooling', fr: 'Abrite l’électronique et la ventilation' } },
  ],
}
