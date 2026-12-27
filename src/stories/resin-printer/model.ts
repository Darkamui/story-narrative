import { clamp, smooth, span, type Family, type Inside, type Kind, type Part, type Pose, type Product } from '../../ui/model/types'

export const families: readonly Family[] = [
  { id: 'platform', name: 'Build platform' }, { id: 'vat-parts', name: 'Resin vat' }, { id: 'mask', name: 'Screen' }, { id: 'engine', name: 'Light source' },
  { id: 'lift', name: 'Z axis' }, { id: 'electronics', name: 'Electronics' }, { id: 'body', name: 'Housing and fixings' },
]

export const kinds: readonly Kind[] = [
  { id: 'object', family: 'platform', types: ['print_sample'], name: 'Printed object', material: 'Hardened resin', note: 'A small lattice, hanging upside down. A resin printer can form thin, crossing struts like these because light hardens a whole slice at once.' },
  { id: 'plate', family: 'platform', types: ['build_plate'], name: 'Build plate', material: 'Aluminium', note: 'The first layer hardens onto this flat face, which has to hold the whole object as it grows.' },
  { id: 'plate-mount', family: 'platform', types: ['build_plate_carrier', 'build_plate_saddle', 'build_plate_arm'], name: 'Platform arm', material: 'Aluminium', note: 'Carries the plate out from the Z axis and over the vat. It must stay stiff while a layer is pulled free.' },
  { id: 'lever', family: 'platform', types: ['build_plate_lever'], name: 'Release lever', material: 'Aluminium', note: 'Loosens the plate so that it can be taken off together with the finished object.' },
  { id: 'bushes', family: 'platform', types: ['build_plate_bushes'], name: 'Levelling bush', material: 'Rubber', note: 'Four soft bushes let the plate settle parallel to the screen before its screws are tightened.' },
  { id: 'resin', family: 'vat-parts', types: ['resin'], name: 'Liquid resin', material: 'Photosensitive resin', note: 'Small molecules that link into a solid network when ultraviolet light reaches them. Resin that stays in the dark stays liquid.' },
  { id: 'vat', family: 'vat-parts', types: ['vat'], name: 'Vat', material: 'Aluminium', note: 'A shallow tray for the liquid resin. It has no solid bottom: a clear film closes it.' },
  { id: 'film', family: 'vat-parts', types: ['vat_film'], name: 'Vat film', material: 'Clear fluoropolymer', note: 'Lets the light through and bends a little, so that each new layer can peel away from it.' },
  { id: 'film-clamp', family: 'vat-parts', types: ['vat_film_clamp'], name: 'Film clamp', material: 'Aluminium', note: 'Holds the edge of the film and keeps it stretched tight.' },
  { id: 'vat-knobs', family: 'vat-parts', types: ['vat_knobs'], name: 'Vat knob', material: 'Plastic and steel', note: 'Holds the vat down while the platform pulls upwards. It is undone by hand to lift the vat out.' },
  { id: 'vat-screw', family: 'vat-parts', types: ['vat_screw'], name: 'Film screw', material: 'Steel', note: 'Eighteen screws share the pull on the film clamp.' },
  { id: 'panel', family: 'mask', types: ['lcd_stack_panel'], name: 'LCD panel', material: 'Glass and liquid crystal', note: 'Millions of tiny shutters. Each one blocks the light or lets it pass, and together they draw one slice of the object.' },
  { id: 'polarizers', family: 'mask', types: ['lcd_stack_polarizer_bottom', 'lcd_stack_polarizer_top'], name: 'Polarizing film', material: 'Coated plastic', note: 'The liquid crystal only turns the direction in which light vibrates. These two films convert that turn into dark and clear.' },
  { id: 'screen-glass', family: 'mask', types: ['lcd_stack_glass'], name: 'Protective glass', material: 'Glass', note: 'Is meant to shield the screen if the film above it leaks.' },
  { id: 'screen-frame', family: 'mask', types: ['lcd_stack_frame', 'lcd_stack_gasket'], name: 'Screen frame', material: 'Aluminium and rubber', note: 'Holds the screen level under the vat. Its gasket is meant to keep spilled resin out of the base.' },
  { id: 'screen-ribbon', family: 'mask', types: ['screen_ribbon'], name: 'Screen ribbon', material: 'Copper in flexible plastic', note: 'Brings the picture of each layer to the screen.' },
  { id: 'leds', family: 'engine', types: ['light_engine_led_board'], name: 'LED board', material: 'Copper, aluminium and LEDs', note: 'Rows of ultraviolet LEDs. Their light is at about 405 nanometres, which this kind of resin reacts to.' },
  { id: 'lenses', family: 'engine', types: ['light_engine_lenses'], name: 'Lens', material: 'Clear plastic', note: 'One small lens above each LED gathers its light and sends it upwards.' },
  { id: 'diffuser', family: 'engine', types: ['light_engine_diffuser'], name: 'Diffuser', material: 'Frosted plastic', note: 'Blends the separate spots of light into one even glow.' },
  { id: 'collimator', family: 'engine', types: ['light_engine_collimator'], name: 'Collimating lens', material: 'Clear plastic', note: 'Straightens the light so that it rises vertically. Slanted light would blur the edges of the slice.' },
  { id: 'engine-box', family: 'engine', types: ['light_engine_housing', 'light_engine_spacer'], name: 'Light box', material: 'Aluminium', note: 'Keeps the lenses at the right distance and stray light inside.' },
  { id: 'heat-sink', family: 'engine', types: ['light_engine_heat_sink'], name: 'Heat sink', material: 'Aluminium', note: 'Draws heat out of the LED board and spreads it over many thin fins.' },
  { id: 'fans', family: 'engine', types: ['fan', 'fan_duct'], name: 'Cooling fan', material: 'Plastic', note: 'Two fans under the heat sink push air between its fins.' },
  { id: 'tower', family: 'lift', types: ['z_axis_tower', 'z_axis_top'], name: 'Z tower', material: 'Aluminium', note: 'The stiff column that holds the rails upright. Wobble here would show as lines on the object.' },
  { id: 'rails', family: 'lift', types: ['z_axis_rail_left'], name: 'Guide rail', material: 'Hardened steel', note: 'Two parallel rails keep the platform moving straight up and down.' },
  { id: 'carriage', family: 'lift', types: ['z_axis_carriage', 'z_axis_block_left'], name: 'Carriage', material: 'Aluminium and steel', note: 'Runs along the rails and carries the arm of the platform.' },
  { id: 'lead-screw', family: 'lift', types: ['z_axis_lead_screw', 'z_axis_bearing'], name: 'Lead screw', material: 'Steel', note: 'Turns rotation into height. A small part of one turn moves the platform by a single layer.' },
  { id: 'nut', family: 'lift', types: ['z_axis_nut', 'z_axis_nut_spring', 'z_axis_backlash_nut'], name: 'Sprung nut', material: 'Brass and steel', note: 'Two nuts pushed apart by a spring. They take up the slack in the thread, so the platform returns to the same height.' },
  { id: 'motor', family: 'lift', types: ['z_axis_motor', 'z_axis_coupler'], name: 'Stepper motor', material: 'Steel, copper and magnets', note: 'Turns the lead screw in small, countable steps.' },
  { id: 'end-stop', family: 'lift', types: ['end_stop', 'end_stop_flag'], name: 'End stop', material: 'Plastic', note: 'Tells the printer when the platform has reached its lowest position.' },
  { id: 'main-board', family: 'electronics', types: ['main_board'], name: 'Main board', material: 'Glass fibre, resin and copper', note: 'Reads the sliced file, then times the light, the screen and the motor for every layer.' },
  { id: 'driver-board', family: 'electronics', types: ['screen_driver_board'], name: 'Screen board', material: 'Glass fibre, resin and copper', note: 'Turns the picture of a slice into signals for the LCD panel.' },
  { id: 'supply', family: 'electronics', types: ['power_supply', 'power_inlet'], name: 'Power supply', material: 'Steel case', note: 'Converts mains electricity into the low voltage used by the rest of the machine. Its inside is not drawn.' },
  { id: 'mains-cover', family: 'electronics', types: ['mains_cover'], name: 'Mains cover', material: 'Flame-retardant plastic', note: 'Is meant to keep fingers, loose wires and drips away from the mains terminals. The machine is unplugged before it is opened.' },
  { id: 'earthing', family: 'electronics', types: ['star_washer', 'bond_screw_bar', 'bond_screw_deck', 'bond_screw_panel', 'cable_bonds'], name: 'Earth lead', material: 'Copper and steel', note: 'Ties each metal panel and the deck to the earth of the mains plug, each with its own screw. If a live wire touches the metal, the current should run to earth, so that the breaker or residual-current device of the building cuts the power.' },
  { id: 'drip-tray', family: 'electronics', types: ['drip_tray', 'cable_grommet'], name: 'Drip tray', material: 'Clear polycarbonate and rubber', note: 'Is meant to catch drips that get past the deck before they reach the circuit boards. It holds less than a full vat.' },
  { id: 'cutouts', family: 'electronics', types: ['lid_switch', 'heat_cutout'], name: 'Light cutouts', material: 'Plastic and metal', note: 'Two switches in the supply of the LEDs. One opens when the cover is lifted, the other when the heat sink gets too hot. Neither stops the platform.' },
  { id: 'touchscreen', family: 'electronics', types: ['touchscreen', 'touchscreen_case'], name: 'Touchscreen', material: 'Glass and plastic', note: 'Starts a print and shows its progress.' },
  { id: 'usb', family: 'electronics', types: ['usb_board'], name: 'USB socket', material: 'Steel and gilded contacts', note: 'Takes the file with the slices of the object.' },
  { id: 'exhaust', family: 'electronics', types: ['exhaust_fan'], name: 'Exhaust fan', material: 'Plastic', note: 'Moves warm air out of the base. It does not replace ventilation of the room.' },
  { id: 'cables', family: 'electronics', types: ['cable_earth', 'cable_end_stop', 'cable_exhaust_fan', 'cable_fan_a', 'cable_fan_b', 'cable_led', 'cable_mains', 'cable_motor', 'cable_power', 'cable_screen', 'cable_touchscreen', 'cable_usb', 'cable_clip'], name: 'Cable', material: 'Copper in plastic', note: 'Links the boards, the light source, the motor and the fans.' },
  { id: 'cover', family: 'body', types: ['cover', 'cover_handle'], name: 'Amber cover', material: 'Tinted acrylic', note: 'Filters violet and ultraviolet light from the room, so that the resin does not harden before its turn. It is not a complete shield against sunlight. It is also meant to hold back the light of the LEDs.' },
  { id: 'deck', family: 'body', types: ['deck'], name: 'Deck', material: 'Aluminium', note: 'The top of the base. It carries the Z tower and the vat, and frames the screen.' },
  { id: 'chassis', family: 'body', types: ['chassis', 'feet'], name: 'Chassis', material: 'Steel', note: 'The frame of the base, on four soft feet.' },
  { id: 'panels', family: 'body', types: ['front_panel', 'rear_panel', 'left_panel', 'right_panel'], name: 'Side panel', material: 'Painted steel', note: 'Closes the base around the electronics and the light source.' },
  { id: 'screw', family: 'body', types: ['screw_m4', 'screw_m3', 'cover_screw_left', 'screw_m3_short', 'screw_m3_flag', 'screw_panel', 'screw_tray'], name: 'Screw', material: 'Steel', note: 'Holds the parts of the machine together.' },
]

const alloy: Inside = { color: '#b9bdc2', rough: .36, metal: 1, grain: 20, amount: .12 }
const steel: Inside = { color: '#a9adb3', rough: .34, metal: 1, grain: 30, amount: .12 }
const board: Inside = { color: '#2c3a30', rough: .62, grain: 7, amount: .35 }
const black: Inside = { color: '#1c1d20', rough: .6, grain: 20, amount: .15 }
export const insides: Record<string, Inside> = {
  platform: alloy, 'vat-parts': alloy, mask: alloy, engine: alloy, lift: steel, electronics: board, body: steel,
  object: { color: '#8fa3a6', rough: .5, grain: 30, amount: .08 }, resin: { color: '#2f8f8a', rough: .2, grain: 12, amount: .06 },
  bushes: black, 'vat-knobs': black, panel: black, polarizers: black, fans: black, exhaust: black, cables: black, touchscreen: black, 'end-stop': black, usb: steel,
  'mains-cover': { color: '#d9d8d2', rough: .5, grain: 14, amount: .06 }, earthing: steel, 'drip-tray': { color: '#dfe6ea', rough: .2, grain: 10, amount: .04 }, cutouts: black,
  motor: { color: '#8a5a3c', rough: .4, metal: 1, grain: 12, amount: .35 }, nut: { color: '#c49a4a', rough: .3, metal: 1, grain: 24, amount: .14 },
  supply: { color: '#55585d', rough: .7, grain: 8, amount: .4 }, cover: { color: '#c26a16', rough: .15, grain: 6, amount: .04 },
}

export const product: Product = {
  base: '/assets/resin-printer/v2/', file: 'printer.glb', kinds, families, insides,
  open: ['vat_film', 'screen_ribbon'],
  glass: {
    cover: { tint: '#ffc27a', color: '#d9700f', body: .2, rough: .12 }, vat_film: { tint: '#f2f6f8', color: '#dfe8ee', body: .08, rough: .1 },
    drip_tray: { tint: '#eef4f6', color: '#dce7ec', body: .12, rough: .1 },
    resin: { tint: '#4fa9a3', color: '#0c5a59', body: .86, rough: .42 }, lcd_stack_glass: { tint: '#eef5f5', color: '#dfeceb', body: .05, rough: .06 },
    light_engine_collimator: { tint: '#eef2f7', color: '#dfe6ee', body: .14, rough: .1 }, light_engine_lenses: { tint: '#eef2f7', color: '#dfe6ee', body: .16, rough: .06 },
    light_engine_diffuser: { tint: '#e8ecf1', color: '#e9edf2', body: .5, rough: .6 },
  },
  streams: {
    uv: { color: [.42, .16, 1], alpha: .95, shape: 0, glow: 2.6 }, fresh: { color: [.05, .75, .68], alpha: .95, shape: 3, glow: .8 },
  },
}

/** Heights in centimetres: the clear film, and the underside of the plate with the platform raised. */
export const filmTop = 19.2, plateFace = 37.3, objectHeight = 7.5
/** How far the platform travels to bring the finished object down to the film. */
export const fullDrop = plateFace - objectHeight - filmTop

/** Everything that rides up and down with the platform. */
export const rides = (part: Part) => /^(build_plate|arm_screws|carrier_screws|level_screws|block_screws|flag_screws|end_stop_flag|print_sample|z_axis_(carriage|block|nut|backlash))/.test(part.name)

export type Section = 'cover' | 'rides' | 'vat' | 'deck' | 'mask' | 'engine' | 'front' | 'rear' | 'left' | 'right' | 'tray' | 'base'
/** The sub-assembly a part leaves with when the machine is opened, its screws included. */
export function sectionOf(part: Part): Section {
  const { name } = part
  if (rides(part)) return 'rides'
  if (/^cover/.test(name)) return 'cover'
  if (/^(vat|resin)/.test(name)) return 'vat'
  if (/^(deck|z_axis|top_screws|tower_screws|rail_|motor_screws|end_stop|cable_grommet|lid_switch|(washer|bond_screw)_end_deck)/.test(name)) return 'deck'
  if (/^lcd_stack/.test(name)) return 'mask'
  if (/^(light_engine|led_board|heat_cutout)/.test(name)) return 'engine'
  if (/^(front_|touchscreen|usb_board|(washer|bond_screw)_end_front)/.test(name)) return 'front'
  if (/^(rear_|power_inlet|(washer|bond_screw)_end_rear)/.test(name)) return 'rear'
  if (/^(left_|(washer|bond_screw)_end_left)/.test(name)) return 'left'
  if (/^(right_|exhaust_fan|(washer|bond_screw)_end_right)/.test(name)) return 'right'
  if (/^drip_tray/.test(name)) return 'tray'
  return 'base'
}

const raise: Partial<Record<Section, number>> = { rides: 21, deck: 21, vat: 25, mask: 18, engine: 15, tray: 7 }
const aside: Partial<Record<Section, readonly [number, number]>> = { front: [0, 8], rear: [0, -8], left: [-8, 0], right: [8, 0] }
/** The cover lifts clear and is set down beside the machine; then the layers of the machine rise apart. */
export function exploded(part: Part, amount: number, drop = 0): Pose {
  const [x, y, z] = part.at, section = sectionOf(part)
  if (section === 'cover') {
    const up = span(amount, 0, .3), over = span(amount, .2, .55), down = span(amount, .5, .8)
    return { p: [x + 48 * over, y + 50 * up - 69 * down, z] }
  }
  const apart = span(amount, .4, 1), [dx, dz] = aside[section] ?? [0, 0]
  // The vat rises a little further than the platform, which leaves less room to lower it.
  const lowered = section === 'rides' ? drop * (fullDrop - 4 * apart) : 0
  return { p: [x + dx * apart, y + (raise[section] ?? 0) * apart - lowered, z + dz * apart] }
}

/** One layer: expose, lift to peel, return. `lift` runs from 0 on the film to 1 at the top. */
export function cycleAt(value: number) {
  const t = clamp(value)
  if (t < .28) return { phase: 0, exposure: Math.sin(t / .28 * Math.PI), lift: 0 }
  if (t < .6) return { phase: 1, exposure: 0, lift: smooth((t - .28) / .32) }
  if (t < .95) return { phase: 2, exposure: 0, lift: 1 - smooth((t - .6) / .35) }
  return { phase: 3, exposure: 0, lift: 0 }
}

export const layers = 48
/** Height printed so far, in whole layers. */
export const grownAt = (value: number) => Math.ceil(clamp(value) * layers) / layers * objectHeight
