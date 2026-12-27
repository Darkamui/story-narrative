import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useMedia } from '../../hooks/useMedia'
import type { Locale } from '../../i18n/locale'
import { ExplodedSequence } from '../sequence/ExplodedSequence'
import { parts } from '../sequence/parts'
import { sequences } from '../sequence/sequences'
import { siteCopy } from '../siteCopy'
import { storyHref, type StoryDefinition } from '../stories'
import { loadModel, type ChapterModel } from './models'
import { addCanvas, drawsLive, ramp, useScene } from './scene'

/** When a part gets its number: one after the other, once the model has begun to open. */
const reveal = (amount: number, i: number) => ramp(amount, .42 + i * .07, .5 + i * .07)

/** One story. Scrolling takes its model apart under the visitor's lamp. Pictures of the same model stand in until it is there. */
export function Chapter({ story, locale }: { story: StoryDefinition; locale: Locale }) {
  const copy = siteCopy[locale], entry = story.copy[locale], list = parts[story.slug], sequence = sequences[story.slug]
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const scene = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null), figure = useRef<HTMLElement>(null), dots = useRef<HTMLOListElement>(null)
  const engine = useRef<ChapterModel | null>(null)
  const now = useRef({ value: 0, lamp: { x: -.5, y: .5, power: 0 } })
  const [near, setNear] = useState(false)
  const [live, setLive] = useState(false)
  const [scrolled, setScrolled] = useState(0)
  const amount = reduced ? 1 : scrolled

  // Only a model close to the window takes up memory.
  useEffect(() => {
    if (reduced) return
    const observer = new IntersectionObserver(entries => setNear(entries[entries.length - 1].isIntersecting), { rootMargin: '60% 0px' })
    observer.observe(scene.current!)
    return () => observer.disconnect()
  }, [reduced])

  useEffect(() => {
    const place = host.current, frame = stage.current, area = figure.current
    if (!near || reduced || !place || !frame || !area || !drawsLive()) return
    let stop = () => {}, gone = false
    loadModel(story.slug).then(make => {
      if (gone) return
      const canvas = addCanvas(place)
      stop = () => canvas.remove()
      const model = make(canvas, {
        onReady: () => { if (!gone) setLive(true) },
        onError: () => { stop(); stop = () => {} },
        onLabels: labels => { for (const { id, x, y, shown } of labels) {
          const dot = dots.current?.children[list.findIndex(part => part.kind === id)] as HTMLElement | undefined
          if (!dot) continue
          dot.toggleAttribute('data-shown', shown)
          if (shown) dot.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
        } },
      })
      const sizes = new ResizeObserver(() => {
        const outer = frame.getBoundingClientRect(), inner = area.getBoundingClientRect()
        if (outer.width > 1 && inner.width > 1) model.resize(outer.width, outer.height, { x: inner.left - outer.left, y: inner.top - outer.top, w: inner.width, h: inner.height })
      })
      stop = () => { setLive(false); engine.current = null; sizes.disconnect(); model.dispose(); canvas.remove() }
      engine.current = model
      model.setLabels(list.map(part => part.kind)); model.setValue(now.current.value); model.setLamp(now.current.lamp)
      sizes.observe(frame); sizes.observe(area)
      void model.load()
    }).catch(() => stop())
    return () => { gone = true; stop() }
  }, [near, reduced, story.slug, list])

  useScene(scene, !reduced, ({ progress, arrived, at }) => {
    const value = ramp(progress, .08, .72), state = now.current
    // Without a mouse the light crosses the model as the page scrolls.
    state.lamp = { x: at ? at.x : -.4 + progress * 1.1, y: at ? at.y : .5 - progress * .3, power: ramp(arrived, .4, 1) }
    engine.current?.setLamp(state.lamp)
    if (value !== state.value) { state.value = value; engine.current?.setValue(value) }
    setScrolled(Math.round(value * (sequence.frames - 1)) / (sequence.frames - 1))
  })

  return <article className="story-card chapter" id={`figure-${story.slug}`} ref={scene} data-slug={story.slug} data-live={live || undefined} aria-labelledby={`title-${story.slug}`}>
    <div className="chapter-stage" ref={stage}>
      <div className="chapter-model" ref={host} aria-hidden="true" />
      <div className="chapter-copy">
        <p className="chapter-subject">{entry.subject}</p>
        <h3 id={`title-${story.slug}`}>{entry.title}</h3>
        <p className="chapter-text">{entry.description}</p>
        <a className="story-enter" href={storyHref(story)}>{copy.enter}</a>
      </div>
      <figure className="story-cover" ref={figure}>
        <div className="chapter-picture" style={{ '--ratio': sequence.width / sequence.height } as CSSProperties}>
          <ExplodedSequence slug={story.slug} progress={amount} alt={entry.imageAlt} />
          <ol className="chapter-dots" aria-hidden="true">{list.map((part, i) => <li key={part.kind} style={{ left: `${part.x}%`, top: `${part.y}%`, opacity: reveal(amount, i) }}>{i + 1}</li>)}</ol>
        </div>
      </figure>
      <ol className="chapter-dots chapter-dots-live" ref={dots} aria-hidden="true">{list.map((part, i) => <li key={part.kind} style={{ '--on': reveal(amount, i) } as CSSProperties}>{i + 1}</li>)}</ol>
      <ol className="chapter-key" aria-label={copy.key}>{list.map((part, i) => <li key={part.kind} data-on={reveal(amount, i) > .5 || undefined}><b>{part.label[locale]}</b><span>{part.note[locale]}</span></li>)}</ol>
    </div>
  </article>
}
