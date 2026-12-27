import { lazy, useCallback, useState } from 'react'
import { useLocale } from '../../i18n/locale'
import { usePageMetadata } from '../../app/metadata'
import { homeHref } from '../../app/stories'
import { TourShell } from '../../ui/tour/TourShell'
import { useTour } from '../../ui/tour/useTour'
import { beatIds, copy, sources } from './content'
import { beatFromHash, shots } from './state'

const PrinterScene = lazy(() => import('./PrinterScene'))
const owns = (hash: string) => (beatIds as readonly string[]).includes(hash)

export default function ResinPrinterStory() {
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
  const shot = shots[beat]
  const resetView = () => { setExplosion(shot.explosion); setTurn(0); setZoom(1); setReplay(value => value + 1); tour.setInspect(false) }
  const beats = c.beats.map(item => ({ ...item, sources: [sources[item.source]] }))
  return <TourShell slug="resin-printer" tour={tour} beats={beats} images={`${homeHref}images/resin-printer/`} separation={explosion}
    copy={{ ...c, skip: c.subtitle, readingTitle: c.subtitle }} look={reduced && beat === 4 ? c.rhythmStill : undefined}
    stageNote={shot.demo ? c.schematic : c.model} canReplay={Boolean(shot.demo)} onReplay={() => setReplay(value => value + 1)}
    scene={<PrinterScene beat={beat} explosion={explosion} turn={turn} zoom={zoom} inspect={inspect} reduced={reduced} replay={replay} labels={c.labels} onReady={tour.onReady} onFailure={tour.onFailure} />}
    inspection={<>
      <label>{c.turn}<input aria-label={c.turn} type="range" min="-180" max="180" value={turn} onChange={event => setTurn(Number(event.target.value))} /></label>
      <label>{c.zoom}<input aria-label={c.zoom} type="range" min="0.7" max="2.5" step="0.1" value={zoom} onChange={event => setZoom(Number(event.target.value))} /></label>
      {shot.separable && <label>{c.separate}<input aria-label={c.separate} type="range" min="0" max="100" value={Math.round(explosion * 100)} onChange={event => setExplosion(Number(event.target.value) / 100)} /></label>}
      <button data-reset onClick={resetView}>{c.reset}</button>
    </>} />
}
