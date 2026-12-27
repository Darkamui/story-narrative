import { lazy, useCallback, useState } from 'react'
import { useLocale } from '../../i18n/locale'
import { usePageMetadata } from '../../app/metadata'
import { homeHref } from '../../app/stories'
import { TourShell } from '../../ui/tour/TourShell'
import { useTour } from '../../ui/tour/useTour'
import { beatIds, copy, sources } from './content'
import { beatFromHash, shots } from './state'

const GraphicsScene = lazy(() => import('./GraphicsScene'))
const owns = (hash: string) => [...beatIds, 'deadline', 'cooling'].includes(hash)

export default function GraphicsCardStory() {
  const locale = useLocale()
  const c = copy[locale]
  usePageMetadata(c.title, c.description)
  const [explosion, setExplosion] = useState(() => shots[beatFromHash(window.location.hash)].explosion)
  const [turn, setTurn] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [replay, setReplay] = useState(0)
  const onBeat = useCallback((index: number) => { setExplosion(shots[index].explosion); setTurn(0); setZoom(1) }, [])
  const tour = useTour({ ids: beatIds, fromHash: beatFromHash, owns, onBeat })
  const { beat, inspect, reduced } = tour
  const resetView = () => { setExplosion(shots[beat].explosion); setTurn(0); setZoom(1); setReplay(value => value + 1); tour.setInspect(false) }
  const look = reduced && beat === 7 ? (locale === 'en' ? 'These three fans sit above the fins. The arrows show a simplified direction of airflow through the gaps.' : 'Les trois ventilateurs surmontent les ailettes. Les flèches montrent un sens simplifié de circulation d’air dans les espaces.') : undefined
  const beats = c.beats.map(item => ({ ...item, image: `${item.image}.webp`, sources: [sources[item.source]] }))
  const demo = [3, 4, 7].includes(beat)
  return <TourShell slug="graphics-card" tour={tour} beats={beats} images={`${homeHref}images/graphics-card/`} separation={explosion} look={look}
    copy={{ ...c, skip: c.subtitle, readingTitle: c.subtitle, rendered: locale === 'en' ? 'Original rendered view' : 'Rendu original' }}
    stageNote={demo ? c.schematic : c.model} canReplay={demo} onReplay={() => setReplay(value => value + 1)}
    scene={<GraphicsScene beat={beat} explosion={explosion} turn={turn} zoom={zoom} inspect={inspect} reduced={reduced} replay={replay} labels={c.labels} onReady={tour.onReady} onFailure={tour.onFailure} />}
    inspection={<>
      <label>{c.turn}<input aria-label={c.turn} type="range" min="-180" max="180" value={turn} onChange={event => setTurn(Number(event.target.value))} /></label>
      <label>{c.zoom}<input aria-label={c.zoom} type="range" min="0.7" max="2.5" step="0.1" value={zoom} onChange={event => setZoom(Number(event.target.value))} /></label>
      {[0, 1, 5, 7].includes(beat) && <label>{c.separate}<input aria-label={c.separate} type="range" min="0" max="100" value={Math.round(explosion * 100)} onChange={event => setExplosion(Number(event.target.value) / 100)} /></label>}
      <button data-reset onClick={resetView}>{c.reset}</button>
    </>} />
}
