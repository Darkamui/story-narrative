import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useMedia } from '../../../hooks/useMedia'
import { LanguageToggle } from '../../../ui/LanguageToggle'
import { StoryBar } from '../../../ui/StoryBar'
import { useTour } from '../../../ui/tour/useTour'
import type { CellEngine, Pick } from '../cell/engine'
import { itemById } from '../cell/equipment'
import { kindById } from '../cell/kinds'
import { span, views } from '../cell/views'
import { comparisonCopy } from '../data/anodeEffect'
import { chapters } from '../data/content'
import { netReaction } from '../data/operating'
import { beatFromHash, tourIds, tourStops } from '../data/tour'
import { useTranslation } from '../i18n/locale'
import { ComparisonNotes } from '../ui/AnodeComparison'
import { SourceLinks, posterOf, twoDigits, useBeats } from './beats'
import { freeHash, freeView, opening, type FreeSettings } from './free'
import { FreeView, type PartState, type Selected } from './FreeView'
import { Icon } from '../../../ui/model/Icon'
import { motions, movingIn } from './motion'
import { PartCard } from './PartCard'
import { Reading } from './Reading'
import { turn } from '../../../ui/model/turn'
import { ViewControl } from '../../../ui/model/ViewControl'
import '../../../ui/tour/tour.css'
import '../../../ui/model/model-story.css'

const CellStage = lazy(() => import('./CellStage'))
declare global { interface Window { __CELL_STORY__?: { seek: (index: number) => void; engine: () => CellEngine | null } } }

type Local = PartState & { beat: number; value: number }
const owns = (hash: string) => tourIds.includes(hash)
const fresh = (beat: number): Local => ({ beat, value: views[beat].control?.initial ?? 0, selected: null, alone: null })
/** Views whose slider takes the whole assembly apart; the gauge in the title bar follows them. */
const separating = new Set([2, 3, 4, 6])
const none: ReadonlySet<string> = new Set(), noLabels: readonly string[] = []

class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure() }
  render() { return this.state.failed ? null : this.props.children }
}

/** The guided story and the free view around one model. Each view shows the parts it is about and one thing to try. */
export function CellStory() {
  const { t } = useTranslation()
  const mobile = useMedia('(max-width: 760px)'), short = useMedia('(max-height: 639px)')
  const [quality, setQuality] = useState<'auto' | 'high' | 'low'>('auto')
  const [free, setFree] = useState(() => window.location.hash === freeHash)
  const [hovered, setHovered] = useState<string | null>(null)
  const [menu, setMenu] = useState(false)
  const tour = useTour({ ids: tourIds, fromHash: beatFromHash, owns, onBeat: () => { setFree(false); setHovered(null); setMenu(false) } })
  const { beat, go, reading, reduced, prefersReduced, status } = tour
  const view = views[beat], stop = tourStops[beat], beats = useBeats(), current = beats[beat]

  const [stored, setStored] = useState(() => fresh(beat))
  const local = stored.beat === beat ? stored : fresh(beat)
  const change = useCallback((next: Partial<Local>) => setStored(old => ({ ...(old.beat === beat ? old : fresh(beat)), ...next })), [beat])
  const setValue = useCallback((value: number) => change({ value }), [change])
  const [blueprint, setBlueprint] = useState(false)
  const [moved, setMoved] = useState(false)
  const [engine, setEngine] = useState<CellEngine | null>(null)
  const [frame, setFrame] = useState<HTMLElement | null>(null)

  // The free view keeps its settings while the page is open, so a visitor can go back and forth.
  const [settings, setSettings] = useState<FreeSettings>(opening)
  const live = useRef(settings)
  live.current = settings
  const [freePart, setFreePart] = useState<PartState>({ selected: null, alone: null })
  const { cut, backdrop, cutAt, lift, hidden } = settings
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the view reads every other setting through `live`
  const whole = useMemo(() => freeView(live), [cut, backdrop])
  const inFree = useRef(false)
  useEffect(() => { inFree.current = free }, [free])

  const menuButton = useRef<HTMLButtonElement>(null), options = useRef<HTMLDetailsElement>(null), partList = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const sync = () => { if (window.location.hash === freeHash) setFree(true) }
    window.addEventListener('hashchange', sync); window.addEventListener('popstate', sync)
    return () => { window.removeEventListener('hashchange', sync); window.removeEventListener('popstate', sync) }
  }, [])
  // Moves focus to the new page's heading when a visitor goes between the story and the free view.
  const wasFree = useRef(free)
  useEffect(() => {
    if (wasFree.current !== free) document.getElementById('tour-title')?.focus({ preventScroll: true })
    wasFree.current = free
  }, [free])
  useEffect(() => {
    if (!import.meta.env.DEV) return
    window.__CELL_STORY__ = { seek: go, engine: () => engine }
    return () => { delete window.__CELL_STORY__ }
  }, [go, engine])

  const openFree = (selected: Selected | null = null) => {
    window.history.pushState(null, '', freeHash)
    if (reading) tour.toggleReading()
    setFreePart({ selected, alone: null }); setHovered(null); setMenu(false); setFree(true)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const toggleReading = () => { setMenu(false); if (options.current) options.current.open = false; tour.toggleReading() }
  const onPick = useCallback((pick: Pick | null) => {
    const selected = pick && { id: pick.id, part: pick.part?.name }
    if (inFree.current) setFreePart(old => ({ ...old, selected })); else change({ selected })
  }, [change])
  const closeCard = () => {
    const id = local.selected?.id
    change({ selected: null, alone: null })
    requestAnimationFrame(() => (partList.current?.querySelector<HTMLElement>(`[data-part="${id}"]`) ?? document.getElementById('tour-title'))?.focus({ preventScroll: true }))
  }

  const guided = !free && !reading
  const { value, selected, alone } = local
  const canIsolate = selected !== null && kindById.has(selected.id) && (!view.extra || view.extra.id === 'film')
  const moving = movingIn(view, value), film = stop.chapter === 8 ? span(value, .3, .85) : null
  const dark = blueprint || (free ? backdrop !== 'studio' : view.tone > .5)
  const modelNote = t('The Marc-400 geometry comes from the authored model. Process overlays, colours and motion are schematic, not measurements.')
  const ready = status === 'ready' && engine !== null

  const stage = <div className="tour-stage cell-stage" role="region" aria-label={t('Interactive aluminium cell illustration')} data-status={status}>
    {status !== 'ready' && !free && <img className="cell-poster" src={posterOf(beat)} alt="" />}
    {status !== 'failed' && <SceneBoundary key={tour.attempt} onFailure={tour.onModuleFailure}><Suspense fallback={null}>
      <CellStage view={free ? whole : view} viewKey={free ? `free-${cut}-${backdrop}` : tourIds[beat]} value={free ? settings.explode : value} revision={free ? cutAt * 1000 + lift * 7 : 0}
        keep={free && inFree.current} frame={frame} labels={guided ? view.parts : noLabels} selected={free ? freePart.selected : selected} hovered={hovered}
        alone={free ? freePart.alone : alone} hidden={free ? hidden : none} blueprint={blueprint} reduced={reduced} zoom={free || (!mobile && !short)} pageScroll={!free}
        quality={quality === 'auto' ? (mobile || reduced ? 'low' : 'high') : quality}
        onEngine={setEngine} onReady={tour.onReady} onFailure={tour.onFailure} onHover={setHovered} onPick={onPick} onOrbit={setMoved} />
    </Suspense></SceneBoundary>}
    {status === 'loading' && <p className="tour-loading" role="status">{t('Preparing the illustration…')}</p>}
    {status === 'failed' && <div className="cell-failed"><p role="status">{t('3D is unavailable. The full story and a picture of each view remain available.')}</p><button onClick={tour.retry}>{t('Retry 3D')}</button></div>}
  </div>

  const tools = <div className="cell-tools" role="group" aria-label={t('Model tools')}>
    <button className="cell-open-free" onClick={() => openFree()} title={t('Take the whole cell apart, cut it open and select any part.')}><Icon name="free" /><span>{t('Free view')}</span></button>
    <button aria-label={t('Blueprint')} title={t('Blueprint')} aria-pressed={blueprint} disabled={!ready} onClick={() => setBlueprint(!blueprint)}><Icon name="blueprint" /></button>
    <button aria-label={t('Zoom in')} title={t('Zoom in')} disabled={!ready} onClick={() => engine && turn(engine, 0, 0, .8, reduced)}><Icon name="plus" /></button>
    <button aria-label={t('Zoom out')} title={t('Zoom out')} disabled={!ready} onClick={() => engine && turn(engine, 0, 0, 1.25, reduced)}><Icon name="minus" /></button>
    <button aria-label={t('Reset the view')} title={t('Reset the view')} disabled={!ready || !moved} onClick={() => engine?.resetCamera()}><Icon name="reset" /></button>
  </div>

  const side = <aside className="cell-side" aria-label={t(selected ? 'Part details' : 'Parts in this view')} data-card={selected ? true : undefined}>
    {selected ? <PartCard id={selected.id} engine={ready ? engine : null} focus onClose={closeCard}>
      {canIsolate && <button aria-pressed={alone === selected.id} disabled={!ready} onClick={() => change({ alone: alone === selected.id ? null : selected.id })}>{t(alone === selected.id ? 'Show the others again' : 'Show alone')}</button>}
      {kindById.has(selected.id) && <button onClick={() => openFree(selected)}>{t('Open in the free view')}</button>}
    </PartCard> : <>
      <section className="cell-parts"><h2>{t('Parts in this view')}</h2>
        <ul ref={partList}>{view.parts.map((id, index) => <li key={id}><button data-part={id} data-active={hovered === id || undefined}
          onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(id) }} onPointerLeave={() => setHovered(null)} onFocus={() => setHovered(id)} onBlur={() => setHovered(null)}
          onClick={() => { setHovered(null); change({ selected: { id } }) }}><b aria-hidden="true">{index + 1}</b>{t(itemById(id)?.name ?? id)}</button></li>)}</ul></section>
      {moving.length > 0 && <section className="cell-moving"><h2>{t('What is moving')}</h2>
        <ul>{moving.map(kind => <li key={kind}><i style={{ background: motions[kind].color }} />{t(motions[kind].name)}</li>)}</ul></section>}
    </>}
  </aside>

  const guide = <>
    <div className="cell-frame" ref={setFrame} />
    <div className="cell-heading tour-heading"><p className="tour-eyebrow"><b>{twoDigits(beat + 1)}</b>{current.label}</p><h1 id="tour-title" tabIndex={-1}>{current.title}</h1></div>
    <article className="cell-copy" aria-labelledby="tour-title" key={beat}>
      <p className="tour-body">{current.body}</p>
      <div className="tour-observe"><p>{t('On the model')}</p><span>{current.look}</span></div>
      <details className="tour-notes"><summary>{t('Field notes')} <span aria-hidden="true">+</span></summary><div>
        <p>{current.detail}</p>{stop.chapter === 8 && <ComparisonNotes phase={stop.part} />}<SourceLinks sources={current.sources} /><p className="tour-model-limit">{modelNote}</p>
      </div></details>
    </article>
    {tools}
    <div className="cell-dock">
      {tourIds[beat] === 'electrolysis-3' && <p className="cell-equation"><span>{t('Idealised net reaction:')}</span> <b>{netReaction}</b></p>}
      {film !== null && <div className="cell-voltage"><p>{t(comparisonCopy.voltageTitle)} <b>{t(film > .4 ? comparisonCopy.voltageRaised : comparisonCopy.voltageBaseline)}</b></p>
        <div aria-hidden="true"><i style={{ transform: `scaleX(${.12 + .88 * film})` }} /></div><small>{t(comparisonCopy.voltageNote)}</small></div>}
      {view.control && <ViewControl key={beat} control={view.control} value={value} onChange={setValue} reduced={reduced} t={t} />}
      {status !== 'failed' && <p className="cell-hint">{t('Drag to turn. Select a part to read about it.')}</p>}
    </div>
    {side}
  </>

  return <div className="tour-story cell-story" data-slug="aluminum" data-beat={tourIds[beat]} data-free={free || undefined} data-tone={dark ? 'dark' : 'light'} data-motion={reduced ? 'reduced' : 'full'}>
    <a className="skip-link" href="#tour-title">{t('Skip to the story')}</a>
    {!free && <StoryBar slug="aluminum" separation={guided && separating.has(beat) ? value : 0}>
      <details className="tour-options" ref={options} onKeyDown={event => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus() } }}>
        <summary>Options <span aria-hidden="true">+</span></summary>
        <div><LanguageToggle />
          <button onClick={toggleReading}>{t(reading ? 'Return to the model' : 'Read the whole story')}</button>
          <button onClick={() => openFree()}>{t('Free view')}</button>
          <button disabled={prefersReduced} aria-pressed={reduced} onClick={tour.toggleMotion}>{t(reduced ? 'Motion reduced' : 'Reduce motion')}</button>
          <label className="tour-quality">{t('Quality')}<select aria-label={t('Rendering quality')} value={quality} onChange={event => setQuality(event.target.value as typeof quality)}>
            <option value="auto">{t('Auto')}</option><option value="high">{t('High')}</option><option value="low">{t('Low')}</option>
          </select></label>
        </div>
      </details>
    </StoryBar>}
    {reading && !free ? <Reading beats={beats} title={t('From grain to metal')} note={modelNote} back={t('Return to the model')} onBack={toggleReading} />
      : <main className="cell-main">
        {stage}
        {free ? <FreeView engine={ready ? engine : null} settings={settings} onSettings={setSettings} selected={freePart.selected} alone={freePart.alone} onPart={setFreePart} hovered={hovered} onHover={setHovered}
          blueprint={blueprint} onBlueprint={setBlueprint} moved={moved} reduced={reduced} mobile={mobile} onFrame={setFrame} onClose={() => go(beat)} /> : guide}
      </main>}
    {guided && <footer className="tour-navigation">
      <div className="tour-progress" aria-hidden="true"><span style={{ width: `${(beat + 1) / beats.length * 100}%` }} /></div>
      <button className="tour-previous" aria-label={t('Previous view')} disabled={beat === 0} onClick={() => go(beat - 1)}>←</button>
      <div className="tour-index"><button ref={menuButton} aria-label={t('Choose a view')} aria-expanded={menu} aria-controls="tour-part-menu" onClick={() => setMenu(!menu)}>
        <span>{twoDigits(beat + 1)} <span>/ {twoDigits(beats.length)}</span></span><span>{current.label}</span><span aria-hidden="true">⌃</span></button>
        {menu && <nav id="tour-part-menu" aria-label={t('Choose a view')} onKeyDown={event => { if (event.key === 'Escape') { setMenu(false); menuButton.current?.focus() } }}>
          {chapters.map((chapter, number) => <div key={chapter.id} role="group" aria-label={t(chapter.label)}>{beats.map((item, index) => tourStops[index].chapter === number &&
            <button key={tourIds[index]} data-sub={tourStops[index].part > 0 || undefined} aria-current={index === beat ? 'step' : undefined} onClick={() => { setMenu(false); go(index) }}><span>{twoDigits(index + 1)}</span>{item.label}</button>)}</div>)}
        </nav>}
      </div>
      <button className="tour-next" onClick={() => go(beat === beats.length - 1 ? 0 : beat + 1)}>{current.action}<span aria-hidden="true">→</span></button>
    </footer>}
    <span className="sr-only" role="status">{free ? t('Free view') : `${beat + 1} / ${beats.length}. ${current.title.replace('\n', ' ')}`}</span>
  </div>
}
