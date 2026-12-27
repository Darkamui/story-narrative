import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useMedia } from '../../hooks/useMedia'
import { usePageMetadata } from '../../hooks/usePageMetadata'
import { useLocale } from '../../i18n/locale'
import { LanguageToggle } from '../LanguageToggle'
import { StoryBar } from '../StoryBar'
import { useTour } from '../tour/useTour'
import { FreeView, type PartState, type Selected } from './FreeView'
import { Icon } from './Icon'
import { PartCard } from './PartCard'
import { Reading, SourceLinks } from './Reading'
import type { Picked, StageEngine } from './Stage'
import { useQuality } from './quality'
import { StoryContext, beatFromHash, freeHash, freeView, itemOf, kindOf, modeOf, movingIn, posterOf, tryHash, translate, twoDigits, useStory, type FreeSettings, type Mode, type StoryConfig, type Translate } from './story'
import { TrySession } from './try'
import { TryView } from './TryView'
import { turn } from './turn'
import { ViewControl } from './ViewControl'
import '../tour/tour.css'
import './model-story.css'

const ModelStage = lazy(() => import('./ModelStage'))
declare global { interface Window { __MODEL_STORY__?: { seek: (index: number) => void; engine: () => StageEngine | null } } }

type Local = PartState & { beat: number; value: number }
const none: ReadonlySet<string> = new Set(), noLabels: readonly string[] = []

class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure() }
  render() { return this.state.failed ? null : this.props.children }
}

/** A guided story, a free view and a page to try things on, around one model. Each view shows the parts it is about and one thing to try. */
export function ModelStory({ story }: { story: StoryConfig }) {
  const locale = useLocale(), copy = story.copy[locale]
  usePageMetadata(copy.title, copy.description)
  const value = useMemo(() => ({ story, locale, t: ((message, values) => translate(story, locale, message, values)) as Translate }), [story, locale])
  return <StoryContext value={value}><Pages /></StoryContext>
}

function Pages() {
  const { story, t, locale } = useStory(), { ids, views, Notes, Dock, stage: Stage = ModelStage } = story, copy = story.copy[locale]
  const mobile = useMedia('(max-width: 760px)'), short = useMedia('(max-height: 639px)')
  const [quality, setQuality] = useQuality()
  const [mode, setMode] = useState<Mode>(() => modeOf(window.location.hash)), free = mode === 'free', trying = mode === 'try'
  const [hovered, setHovered] = useState<string | null>(null)
  const [menu, setMenu] = useState(false)
  const fromHash = useCallback((hash: string) => beatFromHash(story, hash), [story]), owns = useCallback((hash: string) => ids.includes(hash) || !!story.legacy && hash in story.legacy, [ids, story])
  const fresh = useCallback((beat: number): Local => ({ beat, value: views[beat].control?.initial ?? 0, selected: null, alone: null }), [views])
  const tour = useTour({ ids, fromHash, owns, onBeat: () => { setMode('guide'); setHovered(null); setMenu(false) } })
  const { beat, go, reading, reduced, prefersReduced, status } = tour
  const view = views[beat], beats = copy.beats, current = beats[beat]

  const [stored, setStored] = useState(() => fresh(beat))
  const local = stored.beat === beat ? stored : fresh(beat)
  const change = useCallback((next: Partial<Local>) => setStored(old => ({ ...(old.beat === beat ? old : fresh(beat)), ...next })), [beat, fresh])
  const setValue = useCallback((value: number) => change({ value }), [change])
  const [blueprint, setBlueprint] = useState(false)
  const [moved, setMoved] = useState(false)
  const [engine, setEngine] = useState<StageEngine | null>(null)
  const [frame, setFrame] = useState<HTMLElement | null>(null)

  // The free view keeps its settings while the page is open, so a visitor can go back and forth.
  const [settings, setSettings] = useState<FreeSettings>(story.free.opening)
  const live = useRef(settings)
  live.current = settings
  const [freePart, setFreePart] = useState<PartState>({ selected: null, alone: null })
  const { cut, backdrop, cutAt, lift, hidden } = settings
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the view reads every other setting through `live`
  const whole = useMemo(() => 'view' in story.free ? story.free.view(live) : freeView(story.free, live), [story, cut, backdrop])

  // What a visitor has set going stays that way while the page is open.
  const [session] = useState(() => new TrySession(story.try))
  const { scene } = useSyncExternalStore(session.subscribe, session.snapshot), shot = scene.split(':')[0]
  const tried = useMemo(() => story.try.view(session, scene), [story, session, scene])
  /** What was drawn last: the camera stays where the visitor left it while the page and its shot are the same. */
  const last = useRef({ mode: 'guide' as Mode, shot })
  useEffect(() => { last.current = { mode, shot } }, [mode, shot])

  const menuButton = useRef<HTMLButtonElement>(null), options = useRef<HTMLDetailsElement>(null), partList = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const sync = () => { const next = modeOf(window.location.hash); if (next !== 'guide') setMode(next) }
    window.addEventListener('hashchange', sync); window.addEventListener('popstate', sync)
    return () => { window.removeEventListener('hashchange', sync); window.removeEventListener('popstate', sync) }
  }, [])
  // Moves focus to the new page's heading when a visitor goes from one page to another.
  const wasMode = useRef(mode)
  useEffect(() => {
    if (wasMode.current !== mode) document.getElementById('tour-title')?.focus({ preventScroll: true })
    wasMode.current = mode
  }, [mode])
  useEffect(() => {
    if (!import.meta.env.DEV) return
    window.__MODEL_STORY__ = { seek: go, engine: () => engine }
    return () => { delete window.__MODEL_STORY__ }
  }, [go, engine])

  const open = (next: 'free' | 'try') => {
    window.history.pushState(null, '', next === 'free' ? freeHash : tryHash)
    if (reading) tour.toggleReading()
    setHovered(null); setMenu(false); setMode(next)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const openFree = (selected: Selected | null = null) => { setFreePart({ selected, alone: null }); open('free') }
  const toggleReading = () => { setMenu(false); if (options.current) options.current.open = false; tour.toggleReading() }
  const onPick = useCallback((pick: Picked | null) => {
    const selected = pick && { id: pick.id, part: pick.part?.name }
    if (last.current.mode === 'try') {
      const action = pick && story.try.actions.find(({ parts }) => parts.includes(pick.id))
      if (action && session.running !== action.id) session.press(action.id)
    } else if (last.current.mode === 'free') setFreePart(old => ({ ...old, selected })); else change({ selected })
  }, [change, session, story])
  const closeCard = () => {
    const id = local.selected?.id
    change({ selected: null, alone: null })
    requestAnimationFrame(() => (partList.current?.querySelector<HTMLElement>(`[data-part="${id}"]`) ?? document.getElementById('tour-title'))?.focus({ preventScroll: true }))
  }

  const inStory = mode === 'guide', guided = inStory && !reading
  const { value, selected, alone } = local
  const moving = movingIn(view, value), inProduct = selected !== null && !!kindOf(story, selected.id)
  const dark = blueprint || (free ? backdrop !== 'studio' : (trying ? tried : view).tone > .5)
  const ready = status === 'ready' && engine !== null

  const stage = <div className="tour-stage cell-stage" role="region" aria-label={copy.stage} data-status={status}>
    {(status !== 'ready' && inStory || status === 'failed' && trying) && <img className="cell-poster" src={posterOf(story, beat)} alt="" />}
    {status !== 'failed' && <SceneBoundary key={tour.attempt} onFailure={tour.onModuleFailure}><Suspense fallback={null}>
      <Stage view={free ? whole : trying ? tried : view} viewKey={free ? `free-${cut}-${backdrop}` : trying ? `try-${scene}` : ids[beat]} value={free ? settings.explode : trying ? 0 : value} revision={free ? cutAt * 1000 + lift * 7 : 0}
        keep={!inStory && last.current.mode === mode && (free || last.current.shot === shot)} frame={frame} labels={guided ? view.parts : noLabels} selected={free ? freePart.selected : trying ? null : selected} hovered={hovered}
        alone={free ? freePart.alone : trying ? null : alone} hidden={free ? hidden : none} blueprint={blueprint} reduced={reduced} zoom={!inStory || (!mobile && !short)} pageScroll={inStory}
        quality={quality === 'auto' ? (mobile || reduced ? 'low' : 'standard') : quality}
        onEngine={setEngine} onReady={tour.onReady} onFailure={tour.onFailure} onHover={setHovered} onPick={onPick} onOrbit={setMoved} />
    </Suspense></SceneBoundary>}
    {status === 'loading' && <p className="tour-loading" role="status">{t('Preparing the illustration…')}</p>}
    {status === 'failed' && <div className="cell-failed"><p role="status">{t('3D is unavailable. The full story and a picture of each view remain available.')}</p><button onClick={tour.retry}>{t('Retry 3D')}</button></div>}
  </div>

  const tools = <div className="cell-tools" role="group" aria-label={t('Model tools')}>
    <button className="cell-open-free" onClick={() => openFree()} title={t('Take the whole model apart, cut it open and select any part.')}><Icon name="free" /><span>{t('Free view')}</span></button>
    <button className="cell-open-free" onClick={() => open('try')} title={t('Switch things on, open them and see what follows.')}><Icon name="try" /><span>{t('Try it')}</span></button>
    <button aria-label={t('Blueprint')} title={t('Blueprint')} aria-pressed={blueprint} disabled={!ready} onClick={() => setBlueprint(!blueprint)}><Icon name="blueprint" /></button>
    <button aria-label={t('Zoom in')} title={t('Zoom in')} disabled={!ready} onClick={() => engine && turn(engine, 0, 0, .8, reduced)}><Icon name="plus" /></button>
    <button aria-label={t('Zoom out')} title={t('Zoom out')} disabled={!ready} onClick={() => engine && turn(engine, 0, 0, 1.25, reduced)}><Icon name="minus" /></button>
    <button aria-label={t('Reset the view')} title={t('Reset the view')} disabled={!ready || !moved} onClick={() => engine?.resetCamera()}><Icon name="reset" /></button>
  </div>

  const side = <aside className="cell-side" aria-label={t(selected ? 'Part details' : 'Parts in this view')} data-card={selected ? true : undefined}>
    {selected ? <PartCard id={selected.id} engine={ready ? engine : null} focus onClose={closeCard}>
      {inProduct && (story.isolates?.(beat) ?? true) && <button aria-pressed={alone === selected.id} disabled={!ready} onClick={() => change({ alone: alone === selected.id ? null : selected.id })}>{t(alone === selected.id ? 'Show the others again' : 'Show alone')}</button>}
      {inProduct && <button onClick={() => openFree(selected)}>{t('Open in the free view')}</button>}
    </PartCard> : <>
      <section className="cell-parts"><h2>{t('Parts in this view')}</h2>
        <ul ref={partList}>{view.parts.map((id, index) => <li key={id}><button data-part={id} data-active={hovered === id || undefined}
          onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(id) }} onPointerLeave={() => setHovered(null)} onFocus={() => setHovered(id)} onBlur={() => setHovered(null)}
          onClick={() => { setHovered(null); change({ selected: { id } }) }}><b aria-hidden="true">{index + 1}</b>{t(itemOf(story, id)?.name ?? id)}</button></li>)}</ul></section>
      {moving.length > 0 && <section className="cell-moving"><h2>{t('What is moving')}</h2>
        <ul>{moving.map(kind => <li key={kind}><i style={{ background: story.motions[kind].color }} />{t(story.motions[kind].name)}</li>)}</ul></section>}
    </>}
  </aside>

  const guide = <>
    <div className="cell-frame" ref={setFrame} />
    <div className="cell-heading tour-heading"><p className="tour-eyebrow"><b>{twoDigits(beat + 1)}</b>{current.label}</p><h1 id="tour-title" tabIndex={-1}>{current.title}</h1></div>
    <article className="cell-copy" aria-labelledby="tour-title" key={beat}>
      <p className="tour-body">{current.body}</p>
      <div className="tour-observe"><p>{t('On the model')}</p><span>{current.look}</span></div>
      <details className="tour-notes"><summary>{t('Field notes')} <span aria-hidden="true">+</span></summary><div>
        <p>{current.detail}</p>{Notes && <Notes index={beat} />}<SourceLinks sources={story.sources[beat]} /><p className="tour-model-limit">{copy.note}</p>
      </div></details>
    </article>
    {tools}
    <div className="cell-dock">
      {Dock && <Dock index={beat} value={value} />}
      {view.control && <ViewControl key={beat} control={view.control} value={value} onChange={setValue} reduced={reduced} t={t} />}
      {status !== 'failed' && <p className="cell-hint">{t('Drag to turn. Select a part to read about it.')}</p>}
    </div>
    {side}
  </>

  const menuItem = (index: number, sub = false) => <button key={ids[index]} data-sub={sub || undefined} aria-current={index === beat ? 'step' : undefined} onClick={() => { setMenu(false); go(index) }}><span>{twoDigits(index + 1)}</span>{beats[index].label}</button>

  return <div className="tour-story cell-story" data-slug={story.slug} data-beat={ids[beat]} data-free={!inStory || undefined} data-try={trying || undefined} data-tone={dark ? 'dark' : 'light'} data-motion={reduced ? 'reduced' : 'full'}>
    <a className="skip-link" href="#tour-title">{t('Skip to the story')}</a>
    {inStory && <StoryBar slug={story.slug} separation={guided && story.separating.includes(beat) ? value : 0}>
      <details className="tour-options" ref={options} onKeyDown={event => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus() } }}>
        <summary>Options <span aria-hidden="true">+</span></summary>
        <div><LanguageToggle />
          <button onClick={toggleReading}>{t(reading ? 'Return to the model' : 'Read the whole story')}</button>
          <button onClick={() => openFree()}>{t('Free view')}</button>
          <button onClick={() => open('try')}>{t('Try it')}</button>
          <button disabled={prefersReduced} aria-pressed={reduced} onClick={tour.toggleMotion}>{t(reduced ? 'Motion reduced' : 'Reduce motion')}</button>
          <label className="tour-quality">{t('Quality')}<select aria-label={t('Rendering quality')} aria-describedby="quality-note" value={quality} onChange={event => setQuality(event.target.value as typeof quality)}>
            <option value="auto">{t('Auto')}</option><option value="hd">{t('HD')}</option><option value="standard">{t('Standard')}</option><option value="low">{t('Low')}</option>
          </select></label>
          <p className="tour-quality-note" id="quality-note">{t('HD needs a strong graphics card.')}</p>
        </div>
      </details>
    </StoryBar>}
    {reading && inStory ? <Reading onBack={toggleReading} />
      : <main className="cell-main">
        {stage}
        {free ? <FreeView engine={ready ? engine : null} settings={settings} onSettings={setSettings} selected={freePart.selected} alone={freePart.alone} onPart={setFreePart} hovered={hovered} onHover={setHovered}
          blueprint={blueprint} onBlueprint={setBlueprint} moved={moved} reduced={reduced} mobile={mobile} onFrame={setFrame} onClose={() => go(beat)} />
          : trying ? <TryView engine={ready ? engine : null} session={session} onHover={setHovered} blueprint={blueprint} onBlueprint={setBlueprint} moved={moved} reduced={reduced} onFrame={setFrame} onClose={() => go(beat)} />
            : guide}
      </main>}
    {guided && <footer className="tour-navigation">
      <div className="tour-progress" aria-hidden="true"><span style={{ width: `${(beat + 1) / beats.length * 100}%` }} /></div>
      <button className="tour-previous" aria-label={t('Previous view')} disabled={beat === 0} onClick={() => go(beat - 1)}>←</button>
      <div className="tour-index"><button ref={menuButton} aria-label={t('Choose a view')} aria-expanded={menu} aria-controls="tour-part-menu" onClick={() => setMenu(!menu)}>
        <span>{twoDigits(beat + 1)} <span>/ {twoDigits(beats.length)}</span></span><span>{current.label}</span><span aria-hidden="true">⌃</span></button>
        {menu && <nav id="tour-part-menu" aria-label={t('Choose a view')} onKeyDown={event => { if (event.key === 'Escape') { setMenu(false); menuButton.current?.focus() } }}>
          {story.chapters ? story.chapters.map(chapter => <div key={chapter.label} role="group" aria-label={t(chapter.label)}>{chapter.views.map((index, place) => menuItem(index, place > 0))}</div>)
            : ids.map((_, index) => menuItem(index))}
        </nav>}
      </div>
      <button className="tour-next" onClick={() => go(beat === beats.length - 1 ? 0 : beat + 1)}>{current.action}<span aria-hidden="true">→</span></button>
    </footer>}
    <span className="sr-only" role="status">{!inStory ? t(free ? 'Free view' : 'Try it') : `${beat + 1} / ${beats.length}. ${current.title.replace('\n', ' ')}`}</span>
  </div>
}
