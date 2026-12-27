import { useEffect, useRef, useState } from 'react'
import { useMedia } from '../../hooks/useMedia'
import type { Locale } from '../../i18n/locale'
import type { WatchEngine } from '../watch/engine'
import { labels } from '../watch/parts'
import { siteCopy } from '../siteCopy'
import { homeHref } from '../stories'
import { addCanvas, drawsLive, ramp, useScene } from './scene'

const picture = (name: string) => `${homeHref}images/watch/${name}.webp`

/** The opening scene: a watch movement in a dark room, lit by the pointer and taken apart by scrolling. A picture stands in until the model is there. */
export function Hero({ locale }: { locale: Locale }) {
  const copy = siteCopy[locale]
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const scene = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null), names = useRef<HTMLUListElement>(null)
  const engine = useRef<WatchEngine | null>(null)
  const progress = useRef(0)
  const [live, setLive] = useState(false)

  useEffect(() => {
    const place = host.current, frame = stage.current
    if (reduced || !place || !frame) return
    let gone = false, stop = () => {}
    const start = async () => {
      if (gone || !drawsLive()) return
      const { WatchEngine } = await import('../watch/engine')
      if (gone) return
      const canvas = addCanvas(place)
      stop = () => canvas.remove()
      const watch = new WatchEngine(canvas, {
        folder: `${homeHref}assets/watch/`,
        onReady: () => setLive(true),
        onError: () => { stop(); stop = () => {} },
        onSpots: (spots, open) => {
          const list = names.current
          if (!list) return
          list.style.opacity = open.toFixed(3)
          // The names stand in two columns beside the movement, each with a line to its part.
          const middle = frame.clientWidth / 2, column = Math.min(frame.clientHeight * .33, frame.clientWidth < frame.clientHeight * .9 ? middle - 26 : middle - 130)
          spots.forEach((spot, i) => {
            const { style } = list.children[i] as HTMLElement
            style.transform = `translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px)`
            style.setProperty('--reach', `${Math.max(16, labels[i].side === 'left' ? spot.x - middle + column : middle + column - spot.x).toFixed(1)}px`)
          })
        },
      })
      const sizes = new ResizeObserver(() => watch.resize(frame.clientWidth, frame.clientHeight))
      const sight = new IntersectionObserver(entries => watch.setRunning(entries[entries.length - 1].isIntersecting))
      stop = () => { setLive(false); engine.current = null; sizes.disconnect(); sight.disconnect(); watch.dispose(); canvas.remove() }
      engine.current = watch
      watch.setScroll(progress.current)
      sizes.observe(frame); sight.observe(frame)
      void watch.load()
    }
    // The page itself comes first.
    const begin = () => { timer = window.setTimeout(() => void start().catch(() => stop()), 250) }
    let timer = 0
    if (document.readyState === 'complete') begin(); else window.addEventListener('load', begin, { once: true })
    return () => { gone = true; clearTimeout(timer); window.removeEventListener('load', begin); stop() }
  }, [reduced])

  useScene(scene, !reduced, ({ progress: p, at }) => {
    progress.current = p
    engine.current?.setScroll(p)
    engine.current?.point(at)
    const { style } = stage.current!
    style.setProperty('--away', ramp(p, .04, .2).toFixed(3))
    style.setProperty('--open', ramp(p, .3, .55).toFixed(3))
    style.setProperty('--end', ramp(p, .76, .84).toFixed(3))
    if (at) { style.setProperty('--x', `${((at.x + 1) * 50).toFixed(1)}%`); style.setProperty('--y', `${((1 - at.y) * 50).toFixed(1)}%`) }
  })

  return <section className="hero" ref={scene} aria-labelledby="home-title" data-live={live || undefined}>
    <div className="hero-stage" ref={stage}>
      <div className="hero-picture">
        <picture className="hero-closed"><source media="(max-aspect-ratio: 9/10)" srcSet={picture('closed-tall')} /><img src={picture('closed')} alt={copy.watchAlt} fetchPriority="high" /></picture>
        {!reduced && <picture className="hero-open"><source media="(max-aspect-ratio: 9/10)" srcSet={picture('open-tall')} /><img src={picture('open')} alt="" /></picture>}
      </div>
      <div className="hero-model" ref={host} aria-hidden="true" />
      <ul className="hero-names" ref={names} aria-hidden="true">{labels.map(label => <li key={label.part} data-side={label.side}><span>{label.text[locale]}</span></li>)}</ul>
      <div className="hero-title">
        <h1 id="home-title"><span>{copy.title}</span><br /><span>{copy.titleEnd}</span></h1>
        <p>{copy.intro}</p>
      </div>
      {!reduced && <p className="hero-cue" aria-hidden="true">{copy.scroll}</p>}
      {!reduced && <p className="hero-end">{copy.watchEnd}</p>}
    </div>
  </section>
}
