import { useEffect, useRef, useState } from 'react'
import type { Control } from '../cell/views'
import { useTranslation } from '../i18n/locale'

type Props = { control: Control; value: number; onChange: (value: number) => void; reduced: boolean }
const seconds = 5

/** The one thing a visitor can change in a guided view: a slider, a slider that can play, or a choice. */
export function ViewControl({ control, value, onChange, reduced }: Props) {
  const { t } = useTranslation()
  const [playing, setPlaying] = useState(false)
  const change = useRef(onChange)
  change.current = onChange
  useEffect(() => {
    if (!playing) return
    let id = 0, start = 0
    const step = (now: number) => {
      start ||= now
      const at = Math.min(1, (now - start) / 1000 / seconds)
      change.current(at)
      if (at < 1) id = requestAnimationFrame(step); else setPlaying(false)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [playing])
  if (control.type === 'choice') return <div className="cell-control cell-choice" role="group" aria-label={t(control.label)}>
    <span className="cell-control-name">{t(control.label)}</span>
    <div>{control.options.map((option, index) => <button key={option} aria-pressed={value === index} onClick={() => onChange(index)}>{t(option)}</button>)}</div>
  </div>
  return <div className="cell-control cell-range">
    <label><span className="cell-control-name">{t(control.label)}</span>
      <input type="range" min="0" max="1" step="any" value={value} aria-valuetext={`${Math.round(value * 100)} %`} style={{ '--at': value } as React.CSSProperties}
        onKeyDown={event => {
          // Without a fixed step, browsers disagree on how far a key moves the slider.
          const by = { ArrowLeft: -.05, ArrowDown: -.05, ArrowRight: .05, ArrowUp: .05, PageDown: -.2, PageUp: .2 }[event.key]
          if (by) { event.preventDefault(); setPlaying(false); onChange(Math.round(Math.max(0, Math.min(1, value + by)) * 100) / 100) }
        }}
        onChange={event => { setPlaying(false); onChange(Number(event.target.value)) }} /></label>
    <p aria-hidden="true"><span>{t(control.low)}</span><span>{t(control.high)}</span></p>
    {control.type === 'play' && !reduced && <button className="cell-play" onClick={() => setPlaying(!playing)}><span aria-hidden="true">{playing ? '■' : '▶'}</span>{t(playing ? 'Stop' : 'Play')}</button>}
  </div>
}
