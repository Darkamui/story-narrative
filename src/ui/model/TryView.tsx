import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from 'react'
import { LanguageToggle } from '../LanguageToggle'
import { Icon } from './Icon'
import type { StageEngine } from './Stage'
import { useStory } from './story'
import type { TrySession } from './try'
import { turn } from './turn'

type Props = {
  engine: StageEngine | null; session: TrySession
  onHover: (id: string | null) => void
  blueprint: boolean; onBlueprint: (on: boolean) => void
  moved: boolean; reduced: boolean
  onFrame: (node: HTMLElement | null) => void; onClose: () => void
}

/** Controls of the page where a visitor does things to the model: actions, settings and what follows from them. */
export function TryView({ engine, session, onHover, blueprint, onBlueprint, moved, reduced, onFrame, onClose }: Props) {
  const { story, t, locale } = useStory(), { intro, actions, dials, readouts, note } = story.try
  const state = useSyncExternalStore(session.subscribe, session.snapshot), panel = useRef<HTMLElement>(null)
  const number = (value: number, digits: number) => value.toLocaleString(locale === 'fr' ? 'fr-CA' : 'en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })

  useEffect(() => {
    const draw = () => { for (const { id } of actions) panel.current?.style.setProperty(`--at-${id}`, String(session.at[id])); engine?.refresh() }
    if (state.moving && (reduced || !engine)) session.jump()
    draw()
    if (!state.moving || reduced || !engine) return
    let last = performance.now(), frame = requestAnimationFrame(function tick(now) {
      const moving = session.step(Math.min(.1, Math.max(0, now - last) / 1000))
      last = now; draw()
      if (moving) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [state, engine, session, actions, reduced])

  return <>
    <div className="cell-frame" ref={onFrame} />
    <header className="free-top">
      <button className="free-back" onClick={onClose}><Icon name="back" /><span>{t('Back to the story')}</span></button>
      <h1 id="tour-title" tabIndex={-1}>{t('Try it')}</h1>
      <div className="free-top-tools">
        <LanguageToggle />
        <button aria-pressed={blueprint} onClick={() => onBlueprint(!blueprint)}><Icon name="blueprint" /><span>{t('Blueprint')}</span></button>
      </div>
    </header>
    <div className="cell-tools free-zoom" role="group" aria-label={t('Model tools')}>
      <button aria-label={t('Zoom in')} title={t('Zoom in')} disabled={!engine} onClick={() => engine && turn(engine, 0, 0, .8, reduced)}><Icon name="plus" /></button>
      <button aria-label={t('Zoom out')} title={t('Zoom out')} disabled={!engine} onClick={() => engine && turn(engine, 0, 0, 1.25, reduced)}><Icon name="minus" /></button>
      <button aria-label={t('Reset the view')} title={t('Reset the view')} disabled={!engine || !moved} onClick={() => engine?.resetCamera()}><Icon name="reset" /></button>
    </div>
    <section className="try-panel" ref={panel} aria-label={t('Things to try')}>
      <p className="try-intro">{t(intro)}</p>
      <ul className="try-actions">{actions.map(action => {
        const running = state.running === action.id
        return <li key={action.id}><button data-action={action.id} data-on={state.on[action.id] || undefined} style={{ '--at': `var(--at-${action.id}, 0)` } as CSSProperties} onClick={() => { onHover(null); session.press(action.id) }}
          onPointerEnter={event => { if (event.pointerType === 'mouse') onHover(action.parts[0]) }} onPointerLeave={() => onHover(null)} onFocus={event => { if (event.currentTarget.matches(':focus-visible')) onHover(action.parts[0]) }} onBlur={() => onHover(null)}>
          {t(running ? 'Stop' : state.on[action.id] ? action.back : action.name)}</button></li>
      })}</ul>
      <p className="try-message" role="status">{t(state.message ?? 'You can also select a part on the model to use it.')}</p>
      <div className="try-dials">{dials.map(({ id, name, min, max, step, unit, digits }) => {
        const value = state.levels[id], shown = `${number(value, digits)} ${unit}`
        return <label key={id}><span>{t(name)}<output>{shown}</output></span><input type="range" min={min} max={max} step={step} value={value} aria-label={t(name)} aria-valuetext={shown}
          style={{ '--at': (value - min) / (max - min) } as CSSProperties} onChange={event => session.setLevel(id, Number(event.target.value))} /></label>
      })}</div>
      <h2>{t('At these settings')}</h2>
      <dl className="try-readouts">{readouts(session).map(({ name, value, unit, digits, warn }) => <div key={name} data-warn={warn || undefined}><dt>{t(name)}</dt><dd>{number(value, digits)} {t(unit)}</dd></div>)}</dl>
      <p className="try-note">{t(note)}</p>
      <button className="try-reset" onClick={() => { session.reset(); engine?.resetCamera() }}><Icon name="reset" />{t('Start over')}</button>
    </section>
  </>
}
