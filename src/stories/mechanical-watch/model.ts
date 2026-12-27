import { clamp, smooth, span, type Family, type Inside, type Kind, type Part, type Pose, type Product, type Vec3 } from '../../ui/model/types'

export const families: readonly Family[] = [
  { id: 'case', name: 'Case and strap' }, { id: 'face', name: 'Dial and hands' }, { id: 'setting', name: 'Crown and setting' }, { id: 'winding', name: 'Automatic winding' },
  { id: 'train', name: 'Barrel and gear train' }, { id: 'beat', name: 'Escapement and balance' }, { id: 'frame', name: 'Plates and bridges' },
]

export const kinds: readonly Kind[] = [
  { id: 'case', family: 'case', types: ['case_middle'], name: 'Case middle', material: 'Stainless steel', note: 'The body of the watch. The movement sits inside it, and everything else on the outside is fixed to it.' },
  { id: 'bezel', family: 'case', types: ['bezel'], name: 'Bezel', material: 'Stainless steel', note: 'The ring round the front that holds the crystal.' },
  { id: 'crystal', family: 'case', types: ['front_crystal'], name: 'Front crystal', material: 'Synthetic sapphire', note: 'The clear cover over the dial. Sapphire scores 9 on the Mohs scale of hardness, where diamond scores 10.' },
  { id: 'case-back', family: 'case', types: ['case_back'], name: 'Case back', material: 'Stainless steel', note: 'Closes the case from behind. A watchmaker takes it off to reach the movement.' },
  { id: 'back-crystal', family: 'case', types: ['back_crystal'], name: 'Back window', material: 'Synthetic sapphire', note: 'A second clear disc, so that the movement can be seen from behind.' },
  { id: 'gaskets', family: 'case', types: ['crystal_gasket', 'back_gasket', 'window_gasket', 'crown_gasket'], name: 'Gasket', material: 'Nitrile rubber', note: 'Soft rings squeezed between hard parts. They are meant to keep dust and water out at each place where the case opens.' },
  { id: 'casing-ring', family: 'case', types: ['casing_ring', 'clamps'], name: 'Casing ring', material: 'Brass and steel', note: 'Fills the space between the movement and the case. Three small clamps hold the movement to it.' },
  { id: 'strap', family: 'case', types: ['strap_long', 'strap_short', 'keepers'], name: 'Strap', material: 'Leather', note: 'Two pieces of stitched leather, with two loops for the loose end.' },
  { id: 'buckle', family: 'case', types: ['buckle', 'buckle_bar', 'buckle_tongue'], name: 'Buckle', material: 'Stainless steel', note: 'Closes the strap with a tongue through one of its holes.' },
  { id: 'lug-bars', family: 'case', types: ['lug_bars'], name: 'Strap bar', material: 'Steel', note: 'A thin bar between the horns of the case. The strap hangs on it.' },

  { id: 'dial', family: 'face', types: ['dial'], name: 'Dial ring', material: 'Brass', note: 'A flat black ring printed with the minutes. Its middle is left open, so that the movement shows behind the hands.' },
  { id: 'markers', family: 'face', types: ['hour_markers', 'noon_markers'], name: 'Hour marker', material: 'Polished metal', note: 'Raised bars that catch the light. The pair at the top shows which way up the watch is.' },
  { id: 'hour-hand', family: 'face', types: ['hour_hand'], name: 'Hour hand', material: 'Steel', note: 'The short hand. It goes round twice a day.' },
  { id: 'minute-hand', family: 'face', types: ['minute_hand'], name: 'Minute hand', material: 'Steel', note: 'The long, broad hand. It goes round once an hour.' },
  { id: 'seconds-hand', family: 'face', types: ['seconds_hand', 'seconds_arbor'], name: 'Seconds hand', material: 'Steel', note: 'The thin hand, on a long arbor through the middle of the movement. In this watch it moves in six small steps every second.' },
  { id: 'cannon-pinion', family: 'face', types: ['cannon_pinion'], name: 'Cannon pinion', material: 'Steel', note: 'A small tube that carries the minute hand. It grips the centre wheel by friction: firm enough to be driven, loose enough to slip when the hands are set.' },
  { id: 'minute-wheel', family: 'face', types: ['minute_wheel'], name: 'Minute wheel', material: 'Brass and steel', note: 'Sits between the cannon pinion and the hour wheel, and takes the first step of the slowing down.' },
  { id: 'hour-wheel', family: 'face', types: ['hour_wheel'], name: 'Hour wheel', material: 'Brass', note: 'Carries the hour hand and turns twelve times more slowly than the cannon pinion inside it.' },

  { id: 'crown', family: 'setting', types: ['crown', 'crown_tube'], name: 'Crown', material: 'Stainless steel', note: 'The ribbed knob at the side. Turn it to wind the watch; pull it out and turn it to set the hands.' },
  { id: 'stem', family: 'setting', types: ['winding_stem'], name: 'Winding stem', material: 'Steel', note: 'The rod that joins the crown to the movement.' },
  { id: 'winding-pinion', family: 'setting', types: ['winding_pinion'], name: 'Winding pinion', material: 'Steel', note: 'Runs loose on the stem. It passes the turning of the crown on to the crown wheel.' },
  { id: 'sliding-pinion', family: 'setting', types: ['sliding_pinion'], name: 'Sliding pinion', material: 'Steel', note: 'Always turns with the stem, but can slide along it: outward to wind the watch, inward to set the hands.' },
  { id: 'setting-lever', family: 'setting', types: ['setting_lever'], name: 'Setting lever', material: 'Steel', note: 'Rests in a groove of the stem and swings when the crown is pulled out.' },
  { id: 'yoke', family: 'setting', types: ['yoke'], name: 'Yoke', material: 'Steel', note: 'Rides in the groove of the sliding pinion and pushes it from one place to the other.' },
  { id: 'setting-wheel', family: 'setting', types: ['setting_wheel'], name: 'Setting wheel', material: 'Steel', note: 'Joins the sliding pinion to the minute wheel while the hands are being set.' },

  { id: 'rotor', family: 'winding', types: ['rotor', 'rotor_weight', 'rotor_arbor', 'rotor_rivets', 'rotor_rivets_b', 'rotor_rivets_b_b'], name: 'Rotor', material: 'Brass and tungsten alloy', note: 'A half disc with a heavy rim. When the wrist moves, the heavy side swings and drives the winding wheels.' },
  { id: 'bearing', family: 'winding', types: ['bearing_ring', 'bearing_balls', 'rotor_screw'], name: 'Ball bearing', material: 'Steel and ceramic', note: 'Carries the rotor, so that a small movement is enough to turn it.' },
  { id: 'reversing-wheel', family: 'winding', types: ['reversing_wheel', 'reversing_pinion'], name: 'One-way wheel', material: 'Brass and steel', note: 'Its upper part follows the rotor both ways. Its pinion is only taken along in one direction, by two pawls.' },
  { id: 'pawls', family: 'winding', types: ['pawls', 'pawls_b'], name: 'Pawl', material: 'Steel', note: 'A tiny hook that catches one way round and slips the other way.' },
  { id: 'reduction-wheel', family: 'winding', types: ['reduction_wheel', 'reduction_pinion'], name: 'Reduction wheel', material: 'Brass and steel', note: 'Trades speed for strength, so that a light rotor can tighten a strong spring.' },
  { id: 'ratchet', family: 'winding', types: ['ratchet_wheel'], name: 'Ratchet wheel', material: 'Steel', note: 'Sits on the arbor of the barrel and winds the mainspring from its inner end.' },
  { id: 'click', family: 'winding', types: ['click', 'click_spring'], name: 'Click', material: 'Steel', note: 'A small sprung hook in the teeth of the ratchet wheel. It keeps the mainspring from unwinding backwards.' },
  { id: 'crown-wheel', family: 'winding', types: ['crown_wheel', 'crown_wheel_screw'], name: 'Crown wheel', material: 'Steel', note: 'Turns the motion of the crown through a right angle and passes it to the ratchet wheel.' },

  { id: 'barrel', family: 'train', types: ['barrel', 'barrel_cover', 'barrel_arbor'], name: 'Barrel', material: 'Brass and steel', note: 'A flat drum with teeth round its rim. The mainspring inside it pushes it round, and its teeth drive the gear train. In this model one turn takes seven hours, and openings in the drum show the spring.' },
  { id: 'mainspring', family: 'train', types: ['mainspring'], name: 'Mainspring', material: 'Spring alloy', note: 'A long metal ribbon, coiled in the barrel. The energy that drives the watch is stored in its bending.' },
  { id: 'centre-wheel', family: 'train', types: ['centre_wheel', 'centre_pinion'], name: 'Centre wheel', material: 'Brass and steel', note: 'Turns once an hour, in the middle of the movement. The minute hand follows it.' },
  { id: 'third-wheel', family: 'train', types: ['third_wheel', 'third_pinion'], name: 'Third wheel', material: 'Brass and steel', note: 'The step between the wheel of the minutes and the wheel of the seconds.' },
  { id: 'fourth-wheel', family: 'train', types: ['fourth_wheel', 'fourth_pinion'], name: 'Fourth wheel', material: 'Brass and steel', note: 'Turns once a minute, as the seconds hand does.' },

  { id: 'escape-wheel', family: 'beat', types: ['escape_wheel', 'escape_pinion'], name: 'Escape wheel', material: 'Steel', note: 'The last wheel of the train, with fifteen hooked teeth. It is stopped and let go again at every beat.' },
  { id: 'pallet-fork', family: 'beat', types: ['pallet_fork', 'pallet_arbor'], name: 'Pallet fork', material: 'Steel', note: 'A small lever that rocks from side to side. One end stops the escape wheel, the other passes a push to the balance.' },
  { id: 'pallet-stones', family: 'beat', types: ['entry_stone', 'exit_stone'], name: 'Pallet stone', material: 'Synthetic ruby', note: 'Two polished stones that the teeth of the escape wheel lock on and slide over.' },
  { id: 'balance', family: 'beat', types: ['balance_wheel', 'balance_staff'], name: 'Balance wheel', material: 'Copper alloy and steel', note: 'A ring that swings to and fro. Its steady swing divides time into equal parts.' },
  { id: 'roller', family: 'beat', types: ['roller', 'impulse_jewel'], name: 'Roller and impulse jewel', material: 'Steel and synthetic ruby', note: 'A small disc under the balance. Its ruby pin moves the pallet fork across and takes a push from it.' },
  { id: 'hairspring', family: 'beat', types: ['hairspring', 'stud', 'stud_holder', 'stud_pin_short'], name: 'Hairspring', material: 'Spring alloy', note: 'A very fine spiral. It pulls the balance back to the middle from either side.' },
  { id: 'regulator', family: 'beat', types: ['regulator_index'], name: 'Regulator', material: 'Steel', note: 'Two pins on this lever hold the outer turn of the hairspring. Moving it changes the working length of the spring, and so the rate of the watch.' },
  { id: 'shock', family: 'beat', types: ['shock_spring', 'shock_setting', 'shock_jewel', 'cap_jewel'], name: 'Shock protection', material: 'Steel and synthetic ruby', note: 'A sprung setting for the jewels of the balance. It gives way when the watch is knocked, to spare the thin pivots.' },

  { id: 'main-plate', family: 'frame', types: ['main_plate'], name: 'Main plate', material: 'Plated brass', note: 'The base of the movement. The wheels turn between this plate and the bridges. Here it is cut away to thin arms, so that they show from the front.' },
  { id: 'train-bridge', family: 'frame', types: ['train_bridge'], name: 'Train bridge', material: 'Plated brass', note: 'Holds the wheels from the other side, and carries the rotor.' },
  { id: 'balance-bridge', family: 'frame', types: ['balance_bridge'], name: 'Balance bridge', material: 'Plated brass', note: 'Holds the outer end of the balance, the regulator and the shock protection.' },
  { id: 'small-bridges', family: 'frame', types: ['centre_bridge', 'pallet_bridge', 'guard_plate'], name: 'Small bridge', material: 'Plated brass', note: 'Small plates that sit under the larger bridges and beside the balance.' },
  { id: 'jewels', family: 'frame', types: ['train_jewels', 'centre_jewels', 'small_jewels', 'staff_jewels'], name: 'Bearing jewel', material: 'Synthetic ruby', note: 'Hard, polished rings in which the steel pivots turn with little friction and little wear.' },
  { id: 'screws', family: 'frame', types: ['bridge_screws', 'small_screws', 'clamp_screws'], name: 'Screw', material: 'Steel', note: 'Holds the bridges and the small parts down.' },
  { id: 'pins', family: 'frame', types: ['balance_pins', 'guard_pin'], name: 'Steady pin', material: 'Steel', note: 'Brings a bridge back to the same place each time it is fitted.' },
]

const steel: Inside = { color: '#a9abae', rough: .3, metal: 1, grain: 26, amount: .1 }
const brass: Inside = { color: '#c39a4c', rough: .32, metal: 1, grain: 26, amount: .1 }
const ruby: Inside = { color: '#a3163c', rough: .15, grain: 10, amount: .04 }
const sapphire: Inside = { color: '#dfe7ea', rough: .16, grain: 8, amount: .03 }
export const insides: Record<string, Inside> = {
  case: steel, face: steel, setting: steel, winding: steel, train: brass, beat: steel, frame: brass,
  crystal: sapphire, 'back-crystal': sapphire, gaskets: { color: '#17181a', rough: .7, grain: 20, amount: .15 }, 'casing-ring': brass, strap: { color: '#8a5a38', rough: .85, grain: 6, amount: .3 },
  dial: brass, 'minute-wheel': brass, 'hour-wheel': brass, rotor: brass, mainspring: steel, 'pallet-stones': ruby, jewels: ruby, pins: steel, screws: steel,
}

/** Shows as if coated against reflections: at full strength they turn the dark plate and dial ring grey. */
const clear = { tint: '#fafcfd', color: '#eef4f6', body: .015, rough: .03, shine: .3 }
export const product: Product = {
  base: '/assets/mechanical-watch/', file: 'watch.glb', kinds, families, insides,
  glass: { front_crystal: clear, back_crystal: clear },
  spinAxis: { crown: 'x', stem: 'x', 'winding-pinion': 'x', 'sliding-pinion': 'x' },
  coils: { hairspring: 2.35, mainspring: 4.7 },
  streams: {},
}

/** Turns of the parts that lead; the others follow by the numbers of their teeth. Signs are those of the drawing, which looks at the movement from behind. */
export type Motion = {
  /** Swings of the balance since the start, there and back: three a second. */
  swings?: number
  /** Turns by which the minute hand has been set, on top of the time that has passed. */
  set?: number
  rotor?: number
  /** Turns of the wheel that winds the mainspring. */
  wound?: number
  /** Turns of the crown. */
  crown?: number
  /** How far the crown is pulled out, 0 to 1. */
  pulled?: number
}
/** 21,600 beats an hour are three full swings a second. */
export const swingsPerSecond = 3
/** Place of the pallet fork and the escape wheel, in degrees, at key moments of one full swing. Written from the motion study of the model. */
const beat: readonly (readonly [number, number, number])[] = [
  [0, 5, 0], [.23417, 5, 0], [.24358, 2.15, -.49], [.254, -1.35, -4.77], [.26167, -3.82, -10.86], [.2625, -4.08, -12.52], [.26583, -5, -12.65],
  [.73417, -5, -12.65], [.7435, -2.18, -12.37], [.75392, 1.32, -16.73], [.75633, 2.13, -19.26], [.7575, 2.51, -20.97], [.75833, 2.78, -24.3], [.76583, 5, -24], [1, 5, -24],
]
/** Degrees from the middle, and place of the fork and the escape wheel. */
export const balanceAt = (swings: number) => -270 * Math.cos(2 * Math.PI * swings)
export function escapementAt(swings: number) {
  const whole = Math.floor(swings), t = swings - whole, i = Math.max(1, beat.findIndex(row => row[0] >= t)), a = beat[i - 1], b = beat[i], k = (t - a[0]) / (b[0] - a[0])
  return { pallets: a[1] + (b[1] - a[1]) * k, escape: a[2] + (b[2] - a[2]) * k - 24 * whole }
}
/** Turns of the ratchet wheel for each turn of the rotor that winds, and for each turn of the crown. The crown winds clockwise as seen from outside, which is below zero here. */
export const ratchetPerRotor = -.01416256, ratchetPerCrown = .25
/** Turns of the crown for each turn of the minute hand it sets: 24 teeth of the setting wheel on 14 of the sliding pinion. */
export const crownPerSet = .5 * 24 / 14

const withRotor = new Set(['rotor', 'rotor_weight', 'rotor_arbor', 'rotor_rivets', 'rotor_rivets_b', 'rotor_rivets_b_b', 'rotor_screw'])
const degree = Math.PI / 180, circle = 2 * Math.PI
/** Moves a part whose origin is the middle of the watch about a pivot of its own. */
const pivot = ([x, y, z]: Vec3, [a, b]: readonly [number, number], turn: number): Pose => {
  const c = Math.cos(turn), s = Math.sin(turn)
  return { p: [x + a - c * a + s * b, y + b - s * a - c * b, z], turn }
}
/** Where a part of the assembled watch is while it runs, is wound or is set. */
export function moving(part: Part, { swings = 0, set = 0, rotor = 0, wound = 0, crown = 0, pulled = 0 }: Motion): Pose {
  const { type, at } = part, [x, y, z] = at
  // Seen from the dial, the turns of the drawing run the other way.
  const back = (turns: number): Pose => ({ p: at, turn: -circle * turns })
  if (withRotor.has(type)) return back(rotor)
  const { escape, pallets } = escapementAt(swings), hours = escape / 360 / -720, hands = hours + set
  switch (type) {
    case 'barrel': case 'barrel_cover': return back(-hours / 7)
    case 'mainspring': return { ...back(-hours / 7), wind: -circle * (wound + hours / 7) }
    case 'barrel_arbor': case 'ratchet_wheel': return back(wound)
    case 'centre_wheel': case 'centre_pinion': return back(hours)
    case 'third_wheel': case 'third_pinion': return back(-10 * hours)
    case 'fourth_wheel': case 'fourth_pinion': case 'seconds_hand': case 'seconds_arbor': return back(60 * hours)
    case 'escape_wheel': case 'escape_pinion': return { p: at, turn: -escape * degree }
    case 'pallet_fork': case 'pallet_arbor': case 'entry_stone': case 'exit_stone': return { p: at, turn: (5 - pallets) * degree }
    case 'balance_wheel': case 'balance_staff': case 'roller': case 'impulse_jewel': return { p: at, turn: -(balanceAt(swings) + 50) * degree }
    case 'hairspring': return { p: at, wind: -(balanceAt(swings) + 50) * degree }
    case 'cannon_pinion': case 'minute_hand': return back(hands)
    case 'minute_wheel': return back(-hands / 3)
    case 'hour_wheel': case 'hour_hand': return back(hands / 12)
    case 'setting_wheel': return back(hands / 2)
    case 'bearing_balls': return back(.412 * rotor)
    case 'reversing_wheel': case 'pawls': case 'pawls_b': return back(-.39655172 * rotor)
    // The far side of the one-way wheel moves only as far as the spring has been wound.
    case 'reversing_pinion': return back(28 * wound)
    case 'reduction_pinion': case 'reduction_wheel': return back(-4 * wound)
    case 'crown_wheel': return back(-1.92 * wound)
    case 'click': { const teeth = Math.abs(wound) * 96; return { p: at, turn: -6 * degree * (teeth - Math.floor(teeth)) } }
    case 'winding_pinion': return { p: at, turn: circle * 4 * wound }
    case 'crown': case 'winding_stem': return { p: [x + .9 * pulled, y, z], turn: circle * crown }
    case 'crown_gasket': return { p: [x + .9 * pulled, y, z] }
    case 'sliding_pinion': return { p: [x - .7 * pulled, y, z], turn: circle * crown }
    case 'setting_lever': return pivot(at, [11, -1.7], -.53 * pulled)
    case 'yoke': return pivot(at, [9.9, 1.8], -.39 * pulled)
    default: return { p: at }
  }
}

/** How far each layer leaves along the axis of the watch: towards the reader above zero, behind it below. The first match counts. */
const layers: readonly (readonly [RegExp, number])[] = [
  [/^front_crystal/, 55], [/^bezel/, 48], [/^crystal_gasket/, 43], [/^(case_middle|crown_tube|lug_bars|strap|buckle|keepers)/, 35],
  [/^seconds_hand/, 25.5], [/^minute_hand/, 23], [/^hour_hand/, 20.5], [/^(dial|hour_markers|noon_markers)/, 16],
  [/^hour_wheel/, 11.5], [/^(minute_wheel|cannon_pinion)/, 8.5], [/^(setting_|yoke)/, 5],
  [/^bridge_screws_4/, -21.4], [/^small_screws_3/, -18.4],
  [/^(main_plate|winding_|sliding_|crown$|crown_gasket|cap_jewel|centre_jewels_0|train_jewels_[01]$|small_jewels_[01]$|staff_jewels_0|bridge_pins|balance_pins|guard_pin)/, 0],
  [/^(centre_wheel|centre_pinion|barrel$|mainspring)/, -3.6], [/^(barrel_cover|escape|entry|exit|pallet_fork|pallet_arbor|third|fourth)/, -5.4],
  [/^(centre_bridge|pallet_bridge|centre_jewels|small_jewels|small_screws|train_jewels_[23]$)/, -7.4],
  [/^(barrel_arbor|ratchet|crown_wheel|click|re(versing|duction)|pawls)/, -9.4], [/^(train_bridge|train_jewels)/, -12.2],
  [/^(balance_(staff|wheel)|roller|impulse)/, -14], [/^(hairspring|stud_pin|seconds_arbor)/, -15.2], [/^guard_plate/, -16], [/^bridge_screws/, -16.6],
  [/^(balance_bridge|stud|regulator)/, -17.2], [/^bearing/, -18.6], [/^(staff_jewels|shock)/, -19.2], [/^rotor_screw/, -25.5], [/^rotor/, -22],
  [/^casing_ring/, -31], [/^clamps/, -34], [/^clamp_screws/, -37], [/^back_gasket/, -42], [/^case_back/, -46], [/^window_gasket/, -51], [/^back_crystal/, -55],
]
export const depthOf = (name: string) => layers.find(([pattern]) => pattern.test(name))?.[1] ?? 0
/** The crown leaves with its stem. */
const drawn = new Set(['crown', 'crown_gasket', 'winding_stem'])
const strapSide = (part: Part) => part.type === 'strap_long' ? -1 : /^(strap|buckle|keepers)/.test(part.type) ? 1 : part.type === 'lug_bars' ? .4 * Math.sign(part.at[1]) : 0
/** The watch taken apart: the stem is drawn out first, as at the bench, then the layers leave along the axis. */
export function exploded(part: Part, amount: number): Pose {
  const [x, y, z] = part.at, out = span(amount, 0, .22), apart = span(amount, .16, 1)
  return { p: [x + (drawn.has(part.type) ? 13 * out : 0), y + 16 * strapSide(part) * apart, z + depthOf(part.name) * apart] }
}
/** The strap and what holds it. */
export const isStrap = (part: Part) => ['strap', 'buckle', 'lug-bars'].includes(part.kind.id)

/** Swings of the balance over one drawn beat and the next. Time runs slowest where the parts touch. */
const pace: readonly (readonly [number, number])[] = [[0, .12], [.08, .228], [.42, .272], [.5, .4], [.58, .728], [.92, .772], [1, .9]]
export function slowed(value: number) {
  const t = clamp(value), i = Math.max(1, pace.findIndex(row => row[0] >= t)), [a, from] = pace[i - 1], [b, to] = pace[i]
  return from + (to - from) * (t - a) / (b - a)
}
/** The rotor over a stretch of wrist movement: some turns that wind, some back that do not, and some more that wind. */
export function wristAt(value: number) {
  const first = 4 * smooth(value / .45), back = 1.5 * smooth((value - .45) / .2), again = 4 * smooth((value - .65) / .35)
  return { rotor: first - back + again, wound: ratchetPerRotor * (first + again) }
}
