import { useEffect, useRef, useState } from 'react'
import { itemOf, useStory, type PageView, type StoryConfig } from './story'
import type { Quality } from './pace'
import { turn } from './turn'
import type { Vec3 } from './types'

type Rect = { x: number; y: number; w: number; h: number }
export type Picked = { id: string; part?: { name: string } }
export type EngineOptions = {
  quality: Quality
  onReady: () => void
  onError: (error: unknown) => void
  onLabels: (labels: { id: string; x: number; y: number; shown: boolean }[]) => void
  onOrbit: (moved: boolean) => void
}
/** What the page asks of the engine that draws a story. */
export interface StageEngine {
  readonly parts: readonly { type: string }[]
  /** Counts camera changes, so that a glide stops when another begins. */
  readonly course: number
  readonly resting: boolean
  readonly stats: { t: number; detailed: boolean; still: boolean }
  load(): Promise<void>
  show(view: PageView, value: number, how: { keep?: boolean; instant?: boolean }): void
  setValue(value: number): void
  setReduced(reduced: boolean): void
  setZoom(on: boolean): void
  setPageScroll(on: boolean): void
  setBlueprint(on: boolean): void
  setLabels(ids: readonly string[]): void
  highlight(marks: Record<string, number>, part: string | null): void
  isolate(ids: readonly string[] | null): void
  hide(names: ReadonlySet<string>): void
  refresh(): void
  resetCamera(): void
  refit(): void
  resize(width: number, height: number, free: Rect): void
  face(az: number, el: number): void
  nudge(turn: number, tilt: number, zoom: number): void
  pick(x: number, y: number): Picked | null
  sizeOf(id: string): Vec3 | null
  dispose(): void
}

export type StageProps = {
  view: PageView
  /** Names the view. A new key starts a transition; the same key only follows `value`. */
  viewKey: string
  value: number
  /** Changes when something that the view reads from outside has changed. */
  revision: number
  /** Keeps the visitor's own camera when the view changes. */
  keep: boolean
  /** The free area of the picture, which the model is centred in. */
  frame: HTMLElement | null
  labels: readonly string[]
  selected: { id: string; part?: string } | null
  hovered: string | null
  alone: string | null
  hidden: ReadonlySet<string>
  blueprint: boolean
  reduced: boolean
  zoom: boolean
  pageScroll: boolean
  quality: Quality
  onEngine: (engine: StageEngine | null) => void
  onReady: () => void
  onFailure: () => void
  onHover: (id: string | null) => void
  onPick: (pick: Picked | null) => void
  onOrbit: (moved: boolean) => void
}
const steps: Partial<Record<string, [number, number, number]>> = {
  ArrowLeft: [-.18, 0, 1], ArrowRight: [.18, 0, 1], ArrowUp: [0, .12, 1], ArrowDown: [0, -.12, 1], '+': [0, 0, .85], '=': [0, 0, .85], '-': [0, 0, 1.18],
}

/** The canvas, its labels and its pointer and keyboard controls. One engine serves the guided views and the free view. */
export function Stage({ create, ...props }: StageProps & { create: (canvas: HTMLCanvasElement, options: EngineOptions, story: StoryConfig) => StageEngine }) {
  const { view, viewKey, value, revision, keep, frame, labels, selected, hovered, alone, hidden, blueprint, reduced, zoom, pageScroll, quality } = props
  const { story, t, locale } = useStory()
  const host = useRef<HTMLDivElement>(null), dots = useRef(new Map<string, HTMLSpanElement>())
  const latest = useRef(props)
  latest.current = props
  const [engine, setEngine] = useState<StageEngine | null>(null), [settled, setSettled] = useState<string | null>(null)
  const [tip, setTip] = useState<{ id: string; x: number; y: number } | null>(null)

  useEffect(() => {
    const box = host.current
    if (!box) return
    const canvas = document.createElement('canvas'), call = () => latest.current
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'application')
    box.prepend(canvas)
    let active: StageEngine
    try {
      active = create(canvas, {
        quality,
        onReady: () => { call().onEngine(active); call().onReady() },
        onError: () => call().onFailure(),
        onOrbit: moved => call().onOrbit(moved),
        onLabels: marks => {
          for (const mark of marks) {
            const dot = dots.current.get(mark.id)
            if (dot) { dot.style.transform = `translate(${mark.x.toFixed(1)}px, ${mark.y.toFixed(1)}px)`; dot.dataset.shown = String(mark.shown) }
          }
        },
      }, story)
    } catch { canvas.remove(); call().onFailure(); return }
    setEngine(active)
    void active.load()

    // A press that hardly moves selects a part; anything longer turns the model.
    let press: [number, number] | null = null, frameId = 0, later = 0, looked = 0, under: string | null = null
    const pick = (at: [number, number]) => { const found = active.pick(...at); return found && itemOf(story, found.id) ? found : null }
    const place = (event: PointerEvent): [number, number] => { const r = canvas.getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top] }
    const down = (event: PointerEvent) => { press = [event.clientX, event.clientY] }
    const up = (event: PointerEvent) => {
      if (press && event.button === 0 && Math.hypot(event.clientX - press[0], event.clientY - press[1]) < 5 && active.stats.t === 1) call().onPick(pick(place(event)))
      press = null
    }
    const forget = () => { cancelAnimationFrame(frameId); clearTimeout(later) }
    const leave = () => { forget(); under = null; setTip(null); call().onHover(null) }
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      forget()
      if (event.buttons) { setTip(null); return }
      const [x, y] = place(event)
      // Finding the part makes the graphics card finish its work first, so it is done a few times a second; the name follows the pointer all the time.
      const look = () => {
        looked = performance.now()
        under = active.stats.t === 1 ? pick([x, y])?.id ?? null : null
        canvas.style.cursor = under ? 'pointer' : 'grab'
        setTip(under ? { id: under, x, y } : null)
        call().onHover(under)
      }
      const wait = looked + 90 - performance.now()
      if (wait <= 0) { frameId = requestAnimationFrame(look); return }
      if (under) setTip({ id: under, x, y })
      later = window.setTimeout(look, wait)
    }
    const key = (event: KeyboardEvent) => {
      const step = event.ctrlKey || event.metaKey || event.altKey ? undefined : steps[event.key]
      if (!step) return
      event.preventDefault()
      turn(active, ...step, call().reduced)
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerleave', leave)
    canvas.addEventListener('keydown', key)
    // Safari holds on to the graphics memory of a page that was left. A page kept for the Back button is left alone.
    const release = () => canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
    const leavePage = (event: PageTransitionEvent) => { if (!event.persisted) { active.dispose(); release() } }
    window.addEventListener('pagehide', leavePage)
    return () => {
      window.removeEventListener('pagehide', leavePage)
      forget()
      call().onEngine(null)
      setEngine(null)
      active.dispose()
      release()
      canvas.remove()
    }
  }, [quality, story, create])

  useEffect(() => {
    const box = host.current
    if (!engine || !box) return
    const fit = () => {
      const outer = box.getBoundingClientRect(), inner = (frame ?? box).getBoundingClientRect()
      if (outer.width > 1 && outer.height > 1 && inner.width > 1 && inner.height > 1) engine.resize(outer.width, outer.height, { x: inner.left - outer.left, y: inner.top - outer.top, w: inner.width, h: inner.height })
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    if (frame) observer.observe(frame)
    return () => observer.disconnect()
  }, [engine, frame])

  useEffect(() => { engine?.setReduced(reduced) }, [engine, reduced])
  useEffect(() => { engine?.setZoom(zoom); engine?.setPageScroll(pageScroll) }, [engine, zoom, pageScroll])
  useEffect(() => { engine?.setBlueprint(blueprint) }, [engine, blueprint])
  useEffect(() => { engine?.setLabels(labels) }, [engine, labels])
  useEffect(() => { engine?.isolate(alone ? [alone] : null) }, [engine, alone])
  useEffect(() => { engine?.hide(hidden) }, [engine, hidden])
  const selectedId = selected?.id, selectedPart = selected?.part
  useEffect(() => {
    const marks: Record<string, number> = {}
    if (hovered) marks[hovered] = .5
    if (selectedId) marks[selectedId] = 1
    engine?.highlight(marks, selectedPart ?? null)
  }, [engine, hovered, selectedId, selectedPart])

  // Runs after the settings above, so that a view arrives with them applied.
  const shown = useRef<{ engine: StageEngine; key: string } | null>(null)
  useEffect(() => {
    if (!engine) return
    const last = shown.current
    if (last?.engine === engine && last.key === viewKey) { engine.setValue(value); return }
    engine.show(latest.current.view, value, { keep: latest.current.keep, instant: last?.engine !== engine })
    shown.current = { engine, key: viewKey }
    setTip(null)
  }, [engine, viewKey, value, view, keep])
  useEffect(() => { engine?.refresh() }, [engine, revision])

  // The renderer moves on its own clock; this follows it until everything has arrived.
  // Naming the picture, rather than keeping a flag, means a new one never counts as settled before its transition starts.
  const picture = JSON.stringify([viewKey, value, revision, alone, [...hidden], blueprint, hovered, selectedId, selectedPart])
  useEffect(() => {
    if (!engine) return
    let id = 0
    setSettled(null)
    const check = () => { if (engine.resting) setSettled(picture); else id = requestAnimationFrame(check) }
    id = requestAnimationFrame(check)
    return () => cancelAnimationFrame(id)
  }, [engine, picture])

  const label = t('{name}. Drag or use the arrow keys to turn it, and plus or minus to zoom.', { name: story.copy[locale].stage })
  useEffect(() => { host.current?.querySelector('canvas')?.setAttribute('aria-label', label) }, [label, quality])

  const named = tip && itemOf(story, tip.id)
  return <div className="tour-canvas cell-canvas" ref={host} data-transition={settled === picture ? 'settled' : 'moving'}>
    <div className="cell-dots" aria-hidden="true">
      {labels.map((id, index) => <span key={id} data-id={id} data-active={selectedId === id || hovered === id || undefined}
        ref={node => { if (node) dots.current.set(id, node); else dots.current.delete(id) }}><b>{index + 1}</b></span>)}
    </div>
    {named && <span className="cell-tip" aria-hidden="true" style={{ transform: `translate(${tip.x}px, ${tip.y}px)` }}><b>{t(named.name)}</b></span>}
  </div>
}
