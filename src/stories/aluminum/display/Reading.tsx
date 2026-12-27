import { itemById } from '../cell/equipment'
import { views } from '../cell/views'
import { tourIds, tourStops } from '../data/tour'
import { useTranslation } from '../i18n/locale'
import { ComparisonReading } from '../ui/AnodeComparison'
import { SourceLinks, posterOf, twoDigits, type Beat } from './beats'

type Props = { beats: readonly Beat[]; title: string; note: string; back: string; onBack: () => void }

/** The complete story as a page of text and still pictures. Loads no renderer. */
export function Reading({ beats, title, note, back, onBack }: Props) {
  const { t } = useTranslation()
  return <main className="tour-reading cell-reading">
    <h1 id="tour-title" tabIndex={-1}>{title}</h1>
    <p>{note}</p>
    <button className="tour-reading-return" onClick={onBack}>{back} →</button>
    {beats.map((beat, index) => <section key={tourIds[index]}>
      <div>
        <p className="tour-eyebrow"><b>{twoDigits(index + 1)}</b>{beat.label}</p><h2>{beat.title}</h2>
        <p>{beat.body}</p><p>{beat.look}</p><p>{beat.detail}</p>
        {tourStops[index].chapter === 8 && tourStops[index].part === 0 && <ComparisonReading />}
        <details className="cell-reading-parts"><summary>{t('Parts in this view')}</summary><dl>
          {views[index].parts.map(id => { const item = itemById(id); return item && <div key={id}><dt>{t(item.name)}<small>{t(item.material)}</small></dt><dd>{t(item.note)}</dd></div> })}
        </dl></details>
        <SourceLinks sources={beat.sources} />
      </div>
      <img src={posterOf(index)} width={960} height={600} loading="lazy" alt={`${t('Interactive aluminium cell illustration')} — ${beat.label}`} />
    </section>)}
  </main>
}
