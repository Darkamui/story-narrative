import type { Locale } from '../../i18n/locale'
import type { Side } from '../home/names'

/** A named part of a story's model: `kind` in the live model and the `side` its name stands on there; x/y in percent on the fully separated picture. */
export type Part = { kind: string; side: Side; x: number; y: number; label: Record<Locale, string>; note: Record<Locale, string> }

export const parts: Record<string, Part[]> = {
  aluminum: [
    { kind: 'end', side: 'right', x: 23, y: 45, label: { en: 'Gas collection hood', fr: 'Hotte de captage' }, note: { en: 'Draws off the fumes the reaction releases', fr: 'Capte les gaz libérés par la réaction' } },
    { kind: 'block', side: 'right', x: 37, y: 48.5, label: { en: 'Carbon anodes', fr: 'Anodes en carbone' }, note: { en: 'Burn away as oxygen leaves the alumina', fr: 'Se consument quand l’oxygène quitte l’alumine' } },
    { kind: 'cover', side: 'left', x: 50, y: 55, label: { en: 'Molten bath under a crust', fr: 'Bain fondu sous la croûte' }, note: { en: 'Dissolves alumina at about 960\u00a0°C', fr: 'Dissout l’alumine vers 960\u00a0°C' } },
    { kind: 'collector', side: 'right', x: 62, y: 85, label: { en: 'Busbars', fr: 'Barres omnibus' }, note: { en: 'Carry hundreds of thousands of amperes', fr: 'Transportent des centaines de milliers d’ampères' } },
    { kind: 'ramming', side: 'left', x: 48, y: 65, label: { en: 'Carbon cathode lining', fr: 'Revêtement cathodique' }, note: { en: 'Where liquid aluminium pools', fr: 'Là où l’aluminium liquide s’accumule' } },
    { kind: 'tub', side: 'left', x: 44, y: 83, label: { en: 'Steel shell', fr: 'Caisson en acier' }, note: { en: 'Holds the whole cell together', fr: 'Maintient toute la cuve' } },
  ],
  'graphics-card': [
    { kind: 'backplate', side: 'left', x: 20, y: 32, label: { en: 'Backplate', fr: 'Plaque arrière' }, note: { en: 'Stiffens the card behind the board', fr: 'Rigidifie la carte derrière le circuit' } },
    { kind: 'main', side: 'left', x: 40, y: 31, label: { en: 'GPU and memory board', fr: 'GPU et carte mémoire' }, note: { en: 'Thousands of cores work in parallel', fr: 'Des milliers de cœurs en parallèle' } },
    { kind: 'fins', side: 'right', x: 38, y: 46, label: { en: 'Fins', fr: 'Ailettes' }, note: { en: 'Pass the heat to moving air', fr: 'Cèdent la chaleur à l’air en mouvement' } },
    { kind: 'pipes', side: 'right', x: 52, y: 47, label: { en: 'Heat pipes', fr: 'Caloducs' }, note: { en: 'Carry heat out to both fin stacks', fr: 'Portent la chaleur vers les deux blocs d’ailettes' } },
    { kind: 'bracket', side: 'left', x: 14, y: 57, label: { en: 'Display bracket', fr: 'Équerre d’affichage' }, note: { en: 'Where the finished frame leaves', fr: 'Là où l’image sort' } },
    { kind: 'fans', side: 'right', x: 68, y: 55, label: { en: 'Two fans', fr: 'Deux ventilateurs' }, note: { en: 'Push air straight through the card', fr: 'Poussent l’air à travers la carte' } },
  ],
  'resin-printer': [
    { kind: 'tower', side: 'left', x: 28, y: 8, label: { en: 'Z axis', fr: 'Axe Z' }, note: { en: 'Lifts the print one layer at a time', fr: 'Lève la pièce couche par couche' } },
    { kind: 'plate', side: 'left', x: 40, y: 25, label: { en: 'Build plate', fr: 'Plateau' }, note: { en: 'The print hangs from its underside', fr: 'La pièce pend à sa face inférieure' } },
    { kind: 'vat', side: 'left', x: 34, y: 38, label: { en: 'Resin vat', fr: 'Bac à résine' }, note: { en: 'Liquid photopolymer waits here', fr: 'La résine liquide attend ici' } },
    { kind: 'cover', side: 'right', x: 74, y: 48, label: { en: 'Amber UV cover', fr: 'Capot anti-UV' }, note: { en: 'Blocks stray light from the room', fr: 'Bloque la lumière ambiante' } },
    { kind: 'engine-box', side: 'left', x: 30, y: 58, label: { en: 'UV light engine', fr: 'Source UV' }, note: { en: 'Floods the mask with 405\u00a0nm light', fr: 'Éclaire le masque à 405\u00a0nm' } },
    { kind: 'chassis', side: 'right', x: 44, y: 86, label: { en: 'Housing', fr: 'Boîtier' }, note: { en: 'Holds the electronics and cooling', fr: 'Abrite l’électronique et la ventilation' } },
  ],
  'mechanical-watch': [
    { kind: 'rotor', side: 'left', x: 32, y: 40, label: { en: 'Rotor', fr: 'Masse oscillante' }, note: { en: 'Swings with the wrist and winds the spring', fr: 'Suit le poignet et remonte le ressort' } },
    { kind: 'main-plate', side: 'left', x: 48, y: 47, label: { en: 'Main plate', fr: 'Platine' }, note: { en: 'The wheels turn on this base', fr: 'Les roues tournent sur cette base' } },
    { kind: 'dial', side: 'left', x: 56, y: 56, label: { en: 'Dial ring', fr: 'Anneau du cadran' }, note: { en: 'The hands turn just above it', fr: 'Les aiguilles tournent juste au-dessus' } },
    { kind: 'bezel', side: 'right', x: 78, y: 63, label: { en: 'Bezel', fr: 'Lunette' }, note: { en: 'The ring that holds the crystal', fr: 'L’anneau qui tient la glace' } },
    { kind: 'crystal', side: 'right', x: 91, y: 48, label: { en: 'Sapphire crystal', fr: 'Glace saphir' }, note: { en: 'Clear, and very hard to scratch', fr: 'Transparente et très difficile à rayer' } },
    { kind: 'case', side: 'right', x: 63, y: 50, label: { en: 'Case', fr: 'Boîtier' }, note: { en: 'Everything else sits inside it', fr: 'Tout le reste se loge à l’intérieur' } },
  ],
}
