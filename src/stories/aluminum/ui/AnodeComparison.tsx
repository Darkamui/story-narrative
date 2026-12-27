import { comparisonCopy as copy } from '../data/anodeEffect'
import { useTranslation } from '../i18n/locale'

/** Scope notes for the comparison, shown with the view's sources. */
export function ComparisonNotes({ phase }: { phase: number }) {
  const { t } = useTranslation()
  return <><p><strong>{t(copy.currentTitle)}.</strong> {t(copy.currentNote)}</p><p>{t(phase === 3 ? copy.returnNote : copy.scope)}</p></>
}

export function ComparisonReading() {
  const { t } = useTranslation()
  return <div className="comparison-reading"><h3>{t(copy.readingTitle)}</h3><table><thead><tr><th scope="col">{t("Quantity")}</th><th scope="col">{t(copy.reference)}</th><th scope="col">{t(copy.effect)}</th></tr></thead><tbody>{copy.rows.map(row => <tr key={row.name}><th scope="row">{t(row.name)}</th><td>{t(row.normal)}</td><td>{t(row.effect)}</td></tr>)}</tbody></table></div>
}
