import { chapters } from './content'
import { journeyStops } from './journey'
import { anatomyStages } from './anatomy'
import { currentSteps, processBeats } from './operating'
import { comparisonPhases, comparisonSources } from './anodeEffect'
import { castingBeats, tappingBeats } from './ending'
import type { SourceId } from './sources'

/** One guided view: its chapter, and its place inside that chapter. */
export type TourStop = { id: string; chapter: number; part: number }
const positions = [{ chapter: 0 }, ...journeyStops]
export const tourStops: TourStop[] = positions.map(({ chapter }, index) => {
  const part = positions.slice(0, index).filter(stop => stop.chapter === chapter).length
  return { id: part === 0 ? chapters[chapter].id : `${chapters[chapter].id}-${part + 1}`, chapter, part }
})
export const tourIds = tourStops.map(stop => stop.id)

/** Guided-view ids, plus the former chapter fragments, which equal the first view of each chapter. */
export function beatFromHash(hash: string) {
  const index = tourIds.indexOf(hash.replace(/^#/, ''))
  return index < 0 ? 0 : index
}

/** What each view of the model shows. English source text; French lives in i18n/frCell.ts. */
export const looks = [
  'One grain of alumina, built from small plate-like crystals. Pull back and it joins a heap of dry white powder.',
  'The whole pot in its hall, seen by an operator on the floor. Open the front panels to see the anodes at work.',
  'Every part of the cell, lifted apart in the order it fits together. Close it up to see how little space is left.',
  'Only the hood and the anodes it covers: panels, roof, end enclosures, doors and seals.',
  'Only the parts that carry the current or move the anode beams. The tank and its lining are left out.',
  'The anodes drawn up through the crust, still glowing. One is pulled forward to show its block, yoke and stem.',
  'A short length of the tank, spread from the alumina cover at the top to the insulating board and steel shell.',
  'A clean slice across the working cell. Move the cut to walk from one end to the other.',
  'The circuit on its own. Bands of light follow the current from the incoming busbars to the outgoing ones.',
  'Three anodes on a short piece of beam. The current runs down each stem and spreads through the yoke into the carbon.',
  'A close section under two anodes. Only a thin layer of bath separates the carbon from the metal.',
  'The metal pad resting on its cathode blocks, with everything above removed.',
  'Cathode blocks and the bars set beneath them, with the connectors and busbars that lead to the next pot.',
  'One feeder above a cut piece of the pot: hopper, cylinder, chisel and chute.',
  'The hole in the crust, seen from inside. Grains sink, spread through the bath and fade as they dissolve.',
  'The gap between one anode and the metal, greatly enlarged. Gas forms on the carbon; aluminium forms on the metal.',
  'Two anodes out of the bath. The left block is new; the right one shows what the reaction has taken.',
  'The gas route on its own: from the anodes, up through the crust and along the hood to the duct.',
  'A cross-section with its cover and lining. Heat escapes on every side; a frozen ledge protects the walls.',
  'The pot opened along its whole length, with feeding, reaction, gas collection and heat loss all running.',
  'Two anodes in normal operation. Bubbles leave the edges of both blocks.',
  'The left anode stays normal. Around the right one, the dissolved alumina is running out.',
  'A gas film spreads beneath the right anode and small discharges cross it. The left anode is unchanged.',
  'Fresh alumina is back in the bath. The film has broken up and both anodes bubble normally.',
  'Only the metal and the carbon floor beneath it. The pad grows deeper until it is tapped.',
  'A cut piece of the pot with the tapping crucible beside it. Lower the tube into the metal.',
  'The crucible is cut open to show the metal arriving. The bath stays behind in the pot.',
  'The tube is lifted clear and the full crucible is carried away.',
  'The cast house in small: a holding furnace, a sloping launder and an open mould.',
  'Metal runs down the launder and rises in the mould.',
  'The metal cools from bright liquid to a dull, solid surface.',
  'The finished ingot lifted out of its mould.',
] as const

/** Copy for the views that the original chapters and sub-beats did not already provide. */
export const tourText = {
  current: [
    { title: 'Down through the anodes.', body: 'Busbars and rods feed the current into the carbon anodes. Up to here, electrons carry the charge, as in any wire.' },
    { title: 'Across the bath.', body: 'At the carbon surface the conductor changes. The molten bath has no free electrons: ions carry the charge across a gap of a few centimetres. That gap is where the chemistry happens.' },
    { title: 'Into the metal.', body: 'The liquid aluminium pad is the cathode. At its upper surface, aluminium ions take up electrons, and the new metal joins the pool.' },
    { title: 'Out, and on to the next cell.', body: 'Carbon cathode blocks and steel collector bars gather the current and send it out through the busbars to the next pot in the line.' },
  ],
  tapping: 'The crucible is sealed and air is drawn out of it. Atmospheric pressure on the bath pushes liquid aluminium up the tube and into the crucible.',
  casting: 'At just over 700 °C, metal runs along a refractory-lined launder into an open mould, and the level rises.',
} as const

export type BeatText = { label: string; title: string; body: string; look: string; detail: string; sources: SourceId[] }

/** English copy for one view, merging the chapter with the sub-beat it lands on. */
export function beatText(index: number): BeatText {
  const { chapter, part } = tourStops[index]
  const base = chapters[chapter]
  const look = looks[index]
  const own = { label: base.label, title: base.title, body: base.body, look, detail: base.detail, sources: base.sources }
  const label = (sub: string) => part === 0 ? base.label : sub
  switch (base.id) {
    case 'anatomy': return part === 0 ? own : { ...own, ...anatomyStages[part - 1] }
    case 'current': return part === 0 ? own : { ...own, label: currentSteps[part].label, ...tourText.current[part - 1] }
    case 'electrolysis': { const beat = processBeats[part]; return { label: label(beat.label), title: beat.title, body: beat.body, look, detail: beat.detail, sources: beat.sources } }
    case 'anode-effect': { const phase = comparisonPhases[part]; return { label: label(phase.label), title: phase.title, body: phase.body, look, detail: phase.detail, sources: comparisonSources } }
    case 'tapping': case 'casting': {
      const beat = (base.id === 'tapping' ? tappingBeats : castingBeats)[part]
      const body = part === 1 ? tourText[base.id] : beat.body
      return { label: label(beat.label), title: beat.title, body, look, detail: beat.detail, sources: beat.sources }
    }
    default: return own
  }
}
