import { useStory } from '../../../ui/model/story'
import { span } from '../cell/views'
import { comparisonCopy as copy } from '../data/anodeEffect'
import { chapters } from '../data/content'
import { netReaction } from '../data/operating'
import { tourIds, tourStops } from '../data/tour'

/** The view's place in the comparison of normal operation with an anode effect, or null. */
const phaseOf = (index: number) => chapters[tourStops[index].chapter].id === 'anode-effect' ? tourStops[index].part : null

/** Scope notes for the comparison, shown with the view's sources. */
export function ComparisonNotes({ index }: { index: number }) {
  const { t } = useStory(), phase = phaseOf(index)
  return phase !== null && <><p><strong>{t(copy.currentTitle)}.</strong> {t(copy.currentNote)}</p><p>{t(phase === 3 ? copy.returnNote : copy.scope)}</p></>
}

/** The net reaction, or the voltage of the compared cell, above the view's own control. */
export function CellDock({ index, value }: { index: number; value: number }) {
  const { t } = useStory()
  if (tourIds[index] === 'electrolysis-3') return <p className="cell-equation"><span>{t('Idealised net reaction:')}</span> <b>{netReaction}</b></p>
  if (phaseOf(index) === null) return null
  const film = span(value, .3, .85)
  return <div className="cell-voltage"><p>{t(copy.voltageTitle)} <b>{t(film > .4 ? copy.voltageRaised : copy.voltageBaseline)}</b></p>
    <div aria-hidden="true"><i style={{ transform: `scaleX(${.12 + .88 * film})` }} /></div><small>{t(copy.voltageNote)}</small></div>
}

export function ComparisonTable({ index }: { index: number }) {
  const { t } = useStory()
  return phaseOf(index) === 0 && <div className="comparison-reading"><h3>{t(copy.readingTitle)}</h3><table>
    <thead><tr><th scope="col">{t('Quantity')}</th><th scope="col">{t(copy.reference)}</th><th scope="col">{t(copy.effect)}</th></tr></thead>
    <tbody>{copy.rows.map(row => <tr key={row.name}><th scope="row">{t(row.name)}</th><td>{t(row.normal)}</td><td>{t(row.effect)}</td></tr>)}</tbody>
  </table></div>
}
