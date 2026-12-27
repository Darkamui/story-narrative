import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useMedia } from '../../hooks/useMedia'
import type { Locale } from '../../i18n/locale'
import type { Rect } from '../../ui/model/engine'
import { ExplodedSequence } from '../sequence/ExplodedSequence'
import { parts } from '../sequence/parts'
import { sequences } from '../sequence/sequences'
import { siteCopy } from '../siteCopy'
import { storyHref, type StoryDefinition } from '../stories'
import { loadModel, type ChapterModel } from './models'
import { columnsOf, placeNames, sidesOf } from './names'
import { addCanvas, drawsLive, ramp, useScene } from './scene'

/** When a part gets its name: one after the other, once the model is nearly apart. */
const reveal = (value: number, i: number) => ramp(value, .68 + i * .025, .74 + i * .025)
type Layout = { w: number; h: number; rect: Rect; edge: number; side: number; heights: number[]; link: number }

/** One story. Scrolling draws back from a close view while its model comes apart under the visitor's lamp. Pictures of the same model stand in until it is there. */
export function Chapter({ story, locale }: { story: StoryDefinition; locale: Locale }) {
  const copy = siteCopy[locale], entry = story.copy[locale], list = parts[story.slug], sequence = sequences[story.slug]
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const scene = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null), figure = useRef<HTMLElement>(null)
  const key = useRef<HTMLOListElement>(null), lines = useRef<SVGSVGElement>(null), link = useRef<HTMLAnchorElement>(null)
  const engine = useRef<ChapterModel | null>(null)
  const now = useRef({ value: 0, lamp: { x: -.5, y: .5, power: 0 } })
  const layout = useRef<Layout | null>(null)
  /** Where the parts are in the live model, or null while the pictures stand in. */
  const points = useRef<Map<string, { x: number; y: number }> | null>(null)
  const [near, setNear] = useState(false)
  const [live, setLive] = useState(false)
  const [frame, setFrame] = useState(0)

  /** Puts the names beside the model, each with a line to its part. */
  const write = useRef(() => {})
  useEffect(() => {
    const still = sidesOf(list)
    write.current = () => {
      const at = layout.current, names = key.current, drawing = lines.current
      if (!at || !names || !drawing) return
      const { w, h, rect, edge, side: column } = at
      const wide = Math.min(rect.w, rect.h * sequence.width / sequence.height), high = wide * sequence.height / sequence.width
      const spots = list.map((part, i) => {
        const point = points.current?.get(part.kind)
        return { height: at.heights[i], side: points.current ? part.side : still[i], x: point?.x ?? rect.x + (rect.w - wide) / 2 + wide * part.x / 100, y: point?.y ?? rect.y + (rect.h - high) / 2 + high * part.y / 100 }
      })
      const narrow = w < h * .9 || w <= 760, half = list.length / 2, columns = columnsOf(spots)
      const above = 66 + Math.max(...at.heights.slice(0, half)), below = at.link - 14 - Math.max(...at.heights.slice(half))
      const tops = placeNames(spots, 84, { left: at.link - 20, right: h - 30 }, 12)
      spots.forEach((spot, i) => {
        const name = names.children[i] as HTMLElement, line = drawing.children[i] as SVGGElement, on = reveal(now.current.value, i)
        name.toggleAttribute('data-on', on > .5)
        name.style.opacity = line.style.opacity = on.toFixed(3)
        line.children[1].setAttribute('cx', spot.x.toFixed(1)); line.children[1].setAttribute('cy', spot.y.toFixed(1))
        const end = `L${spot.x.toFixed(1)} ${spot.y.toFixed(1)}`
        if (narrow) {
          const left = columns[i] * (column + 10), y = i < half ? above : below, x = edge + left
          name.dataset.side = 'left'
          name.style.transform = `translate(${left.toFixed(1)}px,${i < half ? above - at.heights[i] - 5 : below}px)`
          line.children[0].setAttribute('d', `M${x.toFixed(1)} ${y}h${column}M${(x + column / 2).toFixed(1)} ${y}${end}`)
          return
        }
        name.dataset.side = spot.side
        name.style.transform = `translateY(${tops[i].toFixed(1)}px)`
        const outer = spot.side === 'left' ? edge : w - edge, inner = spot.side === 'left' ? edge + column : w - edge - column, y = tops[i].toFixed(1)
        line.children[0].setAttribute('d', `M${outer} ${y}H${inner}${end}`)
      })
    }
    write.current()
  }, [list, sequence, locale])

  useEffect(() => {
    const frame = stage.current, area = figure.current, names = key.current
    if (reduced || !frame || !area || !names) return
    const sizes = new ResizeObserver(() => {
      const outer = frame.getBoundingClientRect(), inner = area.getBoundingClientRect(), items = [...names.children] as HTMLElement[]
      if (outer.width < 2 || inner.width < 2) return
      layout.current = {
        w: outer.width, h: outer.height, rect: { x: inner.left - outer.left, y: inner.top - outer.top, w: inner.width, h: inner.height },
        edge: parseFloat(getComputedStyle(items[0])[items[0].dataset.side === 'left' ? 'left' : 'right']), side: items[0].offsetWidth, heights: items.map(item => item.offsetHeight),
        link: link.current!.getBoundingClientRect().top - outer.top,
      }
      engine.current?.resize(outer.width, outer.height, layout.current.rect)
      write.current()
    })
    for (const node of [frame, area, ...names.children]) sizes.observe(node)
    return () => { sizes.disconnect(); layout.current = null }
  }, [reduced])

  // Only a model close to the window takes up memory.
  useEffect(() => {
    if (reduced) return
    const observer = new IntersectionObserver(entries => setNear(entries[entries.length - 1].isIntersecting), { rootMargin: '60% 0px' })
    observer.observe(scene.current!)
    return () => observer.disconnect()
  }, [reduced])

  useEffect(() => {
    const place = host.current, frame = stage.current
    if (!near || reduced || !place || !frame || !drawsLive()) return
    let stop = () => {}, gone = false, ready = false
    loadModel(story.slug).then(make => {
      if (gone) return
      const canvas = addCanvas(place)
      stop = () => canvas.remove()
      const model = make(canvas, {
        onReady: () => { if (!gone) { ready = true; setLive(true) } },
        onError: () => stop(),
        onLabels: labels => { if (ready) { points.current = new Map(labels.map(label => [label.id, label])); write.current() } },
      })
      const sight = new IntersectionObserver(entries => model.setRunning(entries[entries.length - 1].isIntersecting))
      stop = () => { stop = () => {}; ready = false; setLive(false); engine.current = null; points.current = null; sight.disconnect(); model.dispose(); canvas.remove(); write.current() }
      engine.current = model
      model.setValue(now.current.value); model.setLamp(now.current.lamp)
      if (layout.current) model.resize(layout.current.w, layout.current.h, layout.current.rect)
      sight.observe(frame)
      void model.load()
    }).catch(() => stop())
    return () => { gone = true; stop() }
  }, [near, reduced, story.slug])

  useScene(scene, !reduced, ({ progress, arrived, at }) => {
    // The model already moves while its chapter rises into the window.
    const value = .14 * arrived + .86 * progress, state = now.current
    // Without a mouse the light crosses the model as the page scrolls.
    state.lamp = { x: at ? at.x : -.4 + progress * 1.1, y: at ? at.y : .5 - progress * .3, power: ramp(arrived, .4, 1) }
    engine.current?.setLamp(state.lamp)
    if (value !== state.value) { state.value = value; engine.current?.setValue(value); write.current() }
    stage.current!.style.setProperty('--away', ramp(progress, .05, .2).toFixed(3))
    setFrame(Math.round(ramp(progress, .08, .66) * (sequence.frames - 1)))
  })

  return <article className="story-card chapter" id={`figure-${story.slug}`} ref={scene} data-slug={story.slug} data-live={live || undefined} aria-labelledby={`title-${story.slug}`}>
    <div className="chapter-stage" ref={stage}>
      <div className="chapter-model" ref={host} aria-hidden="true" />
      <div className="chapter-copy">
        <div className="chapter-title">
          <p className="chapter-subject">{entry.subject}</p>
          <h3 id={`title-${story.slug}`}>{entry.title}</h3>
          <p className="chapter-text">{entry.description}</p>
        </div>
        <a className="story-enter" ref={link} href={storyHref(story)}>{copy.enter}</a>
      </div>
      <figure className="story-cover" ref={figure}>
        <div className="chapter-picture" style={{ '--ratio': sequence.width / sequence.height } as CSSProperties}>
          <ExplodedSequence slug={story.slug} progress={reduced ? 1 : frame / (sequence.frames - 1)} alt={entry.imageAlt} />
          {reduced && <ol className="chapter-dots" aria-hidden="true">{list.map((part, i) => <li key={part.kind} style={{ left: `${part.x}%`, top: `${part.y}%` }}>{i + 1}</li>)}</ol>}
        </div>
      </figure>
      {!reduced && <svg className="chapter-lines" ref={lines} aria-hidden="true">{list.map(part => <g key={part.kind} opacity="0"><path /><circle r="3" /></g>)}</svg>}
      <ol className="chapter-key" ref={key} key={reduced ? 'still' : 'moving'} aria-label={copy.key}>{list.map(part => <li key={part.kind} data-side={part.side}><b>{part.label[locale]}</b><span>{part.note[locale]}</span></li>)}</ol>
    </div>
  </article>
}
