import type { Locale } from '../../i18n/locale'

type Vec3 = [number, number, number]
/** Flat faces, polished edges and milled sides: colour and roughness of each, as in tools/watch/build.py. */
type Finish = { flat: Vec3; edge: Vec3; wall: Vec3; rough: number; wallRough: number; brush?: number; angle?: number; turned?: boolean; grain?: number; speck?: boolean; kind?: 'glass' | 'plain' }

const jewel = (flat: Vec3, rough: number): Finish => ({ flat, edge: flat, wall: flat, rough, wallRough: rough, kind: 'glass' })
const plain = (flat: Vec3, rough: number): Finish => ({ flat, edge: flat, wall: flat, rough, wallRough: rough, kind: 'plain' })
export const finishes: Record<string, Finish> = {
  plate: { flat: [.80, .79, .77], edge: [.86, .85, .83], wall: [.36, .35, .35], rough: .40, wallRough: .24, grain: .55 },
  bridge: { flat: [.84, .83, .81], edge: [.93, .92, .91], wall: [.46, .45, .45], rough: .27, wallRough: .24, brush: .8, angle: 8 },
  cock: { flat: [.74, .73, .76], edge: [.93, .92, .93], wall: [.42, .41, .43], rough: .13, wallRough: .2, brush: .12, angle: -35 },
  rotor: { flat: [.80, .78, .75], edge: [.88, .86, .83], wall: [.62, .60, .58], rough: .31, wallRough: .28, brush: .75, angle: 62 },
  tungsten: { flat: [.20, .197, .20], edge: [.42, .415, .42], wall: [.25, .245, .25], rough: .42, wallRough: .42, grain: 1, speck: true },
  gilt: { flat: [.95, .58, .13], edge: [1, .68, .22], wall: [.72, .40, .08], rough: .22, wallRough: .25, brush: .18, angle: 0 },
  steel: { flat: [.70, .70, .71], edge: [.86, .86, .87], wall: [.58, .58, .60], rough: .16, wallRough: .2, brush: .1, angle: 20 },
  dark: { flat: [.20, .20, .21], edge: [.42, .42, .44], wall: [.15, .15, .16], rough: .26, wallRough: .3, brush: .35, turned: true },
  mirror: { flat: [.90, .89, .88], edge: [.94, .93, .92], wall: [.80, .79, .78], rough: .1, wallRough: .12 },
  screw: { flat: [.84, .83, .82], edge: [.92, .91, .90], wall: [.62, .61, .61], rough: .17, wallRough: .22, brush: .25, turned: true },
  spring: { flat: [.62, .64, .68], edge: [.72, .74, .78], wall: [.66, .69, .75], rough: .14, wallRough: .13 },
  ruby: jewel([.72, .015, .24], .06),
  violet: jewel([.42, .03, .66], .05),
  ceramic: plain([.80, .80, .81], .12),
  ink: plain([.018, .018, .02], .5),
}

/** How far each layer rises when the movement comes apart, in millimetres, in the order a watchmaker would lift it. First match wins. */
const layers: [RegExp, number][] = [
  [/^bridge_screws\[?4/, 21.4], [/^small_screws\[?3/, 18.4],
  [/^hour_wheel/, -11.5], [/^(minute_wheel|cannon_pinion)/, -8.5], [/^(setting_|yoke)/, -5],
  [/^(main_plate|winding_|sliding_|cap_jewel|centre_jewels\[?0|train_jewels\[?[01]|small_jewels\[?[01]|staff_jewels\[?0|bridge_pins|balance_pins|guard_pin)/, 0],
  [/^(centre_wheel|centre_pinion|barrel$|mainspring)/, 3.6], [/^barrel_cover/, 5.4],
  [/^(escape|entry|exit|pallet_fork|pallet_arbor|third|fourth)/, 5.4],
  [/^(centre_bridge|pallet_bridge|centre_jewels|small_jewels|small_screws|train_jewels\[?[23])/, 7.4],
  [/^(barrel_arbor|ratchet|crown|click|re(versing|duction)|pawls)/, 9.4],
  [/^(balance_(staff|wheel)|roller|impulse)/, 14], [/^(hairspring|stud_pin)/, 15.2], [/^guard_plate/, 16],
  [/^(train_bridge|train_jewels)/, 12.2], [/^bridge_screws/, 16.6],
  [/^(balance_bridge|stud|regulator)/, 17.2], [/^(staff_jewels|shock)/, 19.2],
  [/^bearing/, 18.6], [/^rotor_screw/, 25.5], [/^(rotor|engraving)/, 22],
]
export const rise = (name: string) => layers.find(([pattern]) => pattern.test(name))?.[1] ?? 0

/** Parts named while the movement is open, with the point each line leads to, in millimetres. */
export const labels: { part: string; at: Vec3; side: 'left' | 'right'; text: Record<Locale, string> }[] = [
  { part: 'rotor_weight', at: [9.6, -7, 5], side: 'right', text: { en: 'Rotor', fr: 'Masse oscillante' } },
  { part: 'balance_bridge', at: [-10.2, -1.6, 4], side: 'left', text: { en: 'Balance bridge', fr: 'Pont de balancier' } },
  { part: 'train_bridge', at: [10.4, -3.4, 4.3], side: 'right', text: { en: 'Train bridge', fr: 'Pont de rouage' } },
  { part: 'balance_wheel', at: [-11.2, 2.9, 3], side: 'left', text: { en: 'Balance wheel', fr: 'Balancier' } },
  { part: 'barrel', at: [9.6, -5.6, 2.2], side: 'right', text: { en: 'Mainspring barrel', fr: 'Barillet' } },
  { part: 'main_plate', at: [-11.6, -5, 1.8], side: 'left', text: { en: 'Main plate', fr: 'Platine' } },
  { part: 'hour_wheel', at: [1.8, -1.8, .8], side: 'right', text: { en: 'Hour wheel', fr: 'Roue des heures' } },
]
