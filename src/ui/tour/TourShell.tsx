import { Component, Suspense, useRef, useState, type ReactNode } from 'react'
import { LanguageToggle } from '../LanguageToggle'
import { StoryBar } from '../StoryBar'
import type { Tour } from './useTour'
import './tour.css'

/** A reference; without a URL it is listed as plain text (for example a file in the repository). */
export type TourSource = { title: string; url?: string }
export type TourBeat = { label: string; title: string; body: string; look: string; action: string; detail: string; scene: string; image?: string; sources: readonly TourSource[] }
export type TourCopy = {
  skip: string; readingTitle: string; chapters: string; previous: string; look: string; notes: string; reading: string; return: string
  motion: string; reduced: string; loading: string; failed: string; retry: string; controls: string; close: string; replay: string
  modelNote: string; rendered: string
}
type Props = {
  slug: string
  tour: Tour
  beats: readonly TourBeat[]
  copy: TourCopy
  /** Folder of the story's original rendered images, used by the fallback and reading view. */
  images: string
  /** Drawn substitute for beats without a rendered image. */
  figure?: ReactNode
  /** Story-specific material appended to a section of the reading view. */
  readingExtra?: (index: number) => ReactNode
  separation: number
  /** The renderer; only mounted while the guided view is shown and WebGL has not failed. */
  scene: ReactNode
  stageNote: string
  /** Text that replaces the beat's "on the model" note, for example under reduced motion. */
  look?: string
  canReplay?: boolean
  onReplay?: () => void
  /** Inspection panel content (sliders and reset). The panel is omitted when not given. */
  inspection?: ReactNode
  /** Story-specific material in the copy column, such as a diagram for the current beat. */
  aside?: ReactNode
  /** Additional preferences inside the options menu. */
  options?: ReactNode
  /** Additional notes for the current beat. */
  notes?: ReactNode
}

class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure() }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

const pad = (value: number) => String(value).padStart(2, '0')

/** The shared guided-tour page: one beat at a time, a single next action, optional inspection and a complete reading view. */
export function TourShell({ slug, tour, beats, copy, images, figure, readingExtra, separation, scene, stageNote, look, canReplay, onReplay, inspection, aside, options: extraOptions, notes }: Props) {
  const { beat, go, reading, status, inspect, setInspect, reduced, prefersReduced } = tour
  const [menu, setMenu] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const inspectButton = useRef<HTMLButtonElement>(null)
  const options = useRef<HTMLDetailsElement>(null)
  const current = beats[beat]
  const choose = (index: number) => { setMenu(false); go(index) }
  const toggleReading = () => {
    setMenu(false)
    if (options.current) options.current.open = false
    tour.toggleReading()
  }
  const visual = (item: TourBeat, lazy = false) => item.image ? <img src={`${images}${item.image}`} alt={`${copy.rendered} — ${item.label}`} loading={lazy ? 'lazy' : undefined} />
    : figure && <figure aria-label={`${copy.rendered} — ${item.label}`}>{figure}</figure>
  const fallback = <div className="tour-fallback">{visual(current)}<p role="status">{copy.failed}</p><button onClick={tour.retry}>{copy.retry}</button></div>
  const sourceLinks = (sources: readonly TourSource[]) => sources.map(source => source.url ? <a key={source.url + source.title} href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a> : <span className="tour-source" key={source.title}>{source.title}</span>)
  return <div className="tour-story" data-slug={slug} data-beat={tour.ids[beat]} data-motion={reduced ? 'reduced' : 'full'}>
    <a className="skip-link" href="#tour-title">{copy.skip}</a>
    <StoryBar slug={slug} separation={separation}>
      <details className="tour-options" ref={options} onKeyDown={event => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus() } }}>
        <summary>Options <span aria-hidden="true">+</span></summary>
        <div><LanguageToggle /><button onClick={toggleReading}>{reading ? copy.return : copy.reading}</button><button disabled={prefersReduced} aria-pressed={reduced} onClick={tour.toggleMotion}>{reduced ? copy.reduced : copy.motion}</button>{extraOptions}</div>
      </details>
    </StoryBar>
    {reading ? <main className="tour-reading">
      <h1 id="tour-title" tabIndex={-1}>{copy.readingTitle}</h1>
      <p>{copy.modelNote}</p>
      <button className="tour-reading-return" onClick={toggleReading}>{copy.return} →</button>
      {beats.map((item, index) => <section key={tour.ids[index]} className={item.image ? undefined : 'tour-reading-text'}>
        <div><p className="tour-eyebrow"><b>{pad(index + 1)}</b>{item.label}</p><h2>{item.title}</h2><p>{item.body}</p><p>{item.look}</p><p>{item.detail}</p>{readingExtra?.(index)}{sourceLinks(item.sources)}</div>
        {item.image && visual(item, true)}
      </section>)}
    </main> : <>
      <main className="tour-lesson">
        <article className="tour-copy" aria-labelledby="tour-title">
          <div className="tour-heading"><p className="tour-eyebrow"><b>{pad(beat + 1)}</b>{current.label}</p><h1 id="tour-title" tabIndex={-1}>{current.title}</h1></div>
          <p className="tour-body">{current.body}</p>
          <div className="tour-observe"><p>{copy.look}</p><span>{look ?? current.look}</span></div>
          {aside && <div className="tour-aside">{aside}</div>}
          <details className="tour-notes" key={beat}><summary>{copy.notes} <span aria-hidden="true">+</span></summary><div><p>{current.detail}</p>{notes}{sourceLinks(current.sources)}<p className="tour-model-limit">{copy.modelNote}</p></div></details>
        </article>
        <div className="tour-stage" role="region" aria-label={current.scene} data-status={status}>
          {status === 'failed' ? fallback : <SceneBoundary key={tour.attempt} fallback={fallback} onFailure={tour.onModuleFailure}><Suspense fallback={null}>{scene}</Suspense></SceneBoundary>}
          {status === 'loading' && <p className="tour-loading" role="status">{copy.loading}</p>}
          <div className="tour-stage-footer"><span>{stageNote}</span><div>
            {canReplay && status === 'ready' && !inspect && !reduced && <button className="tour-replay" aria-label={copy.replay} title={copy.replay} onClick={onReplay}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66" /><path d="M20 4v5h-5" /></svg></button>}
            {inspection && <button ref={inspectButton} disabled={status !== 'ready'} aria-expanded={inspect} aria-controls="tour-inspection" onClick={() => setInspect(!inspect)}>{inspect ? copy.close : copy.controls}</button>}
          </div></div>
          {inspection && inspect && <div className="tour-inspection" id="tour-inspection" onKeyDown={event => { if (event.key === 'Escape') { setInspect(false); inspectButton.current?.focus() } }}
            onClick={event => { if ((event.target as HTMLElement).dataset.reset !== undefined) inspectButton.current?.focus() }}>{inspection}</div>}
        </div>
      </main>
      <footer className="tour-navigation">
        <div className="tour-progress" aria-hidden="true"><span style={{ width: `${(beat + 1) / beats.length * 100}%` }} /></div>
        <button className="tour-previous" aria-label={copy.previous} disabled={beat === 0} onClick={() => go(beat - 1)}>←</button>
        <div className="tour-index"><button ref={menuButton} aria-label={copy.chapters} aria-expanded={menu} aria-controls="tour-part-menu" onClick={() => setMenu(!menu)}><span>{pad(beat + 1)} <span>/ {pad(beats.length)}</span></span><span>{current.label}</span><span aria-hidden="true">⌃</span></button>
          {menu && <nav id="tour-part-menu" aria-label={copy.chapters} onKeyDown={event => { if (event.key === 'Escape') { setMenu(false); menuButton.current?.focus() } }}>{beats.map((item, index) => <button key={tour.ids[index]} aria-current={index === beat ? 'step' : undefined} onClick={() => choose(index)}><span>{pad(index + 1)}</span>{item.label}</button>)}</nav>}
        </div>
        <button className="tour-next" onClick={() => go(beat === beats.length - 1 ? 0 : beat + 1)}>{current.action}<span aria-hidden="true">→</span></button>
      </footer>
    </>}
    <span className="sr-only" role="status">{`${beat + 1} / ${beats.length}. ${current.title.replace('\n', ' ')}`}</span>
  </div>
}
