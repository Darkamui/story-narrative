import type { Label, Rect } from '../../ui/model/engine'
import type { LampAt } from '../../ui/model/lamp'
import { homeHref } from '../stories'

/** What the homepage asks of a story's model. */
export type ChapterModel = {
  load(): Promise<void>
  resize(width: number, height: number, rect: Rect): void
  setValue(value: number): void
  /** A model out of sight keeps still. */
  setRunning(on: boolean): void
  setLamp(at: LampAt): void
  dispose(): void
}
type Events = { onReady: () => void; onError: (error: unknown) => void; onLabels: (labels: Label[]) => void }
type Make = (canvas: HTMLCanvasElement, events: Events) => ChapterModel

const site = homeHref.replace(/\/$/, '')

/** Loads a story's own engine, and hands back what draws its model in the scene it has for the homepage. */
export async function loadModel(slug: string): Promise<Make> {
  if (slug === 'aluminum') {
    const [{ CellEngine }, { home }] = await Promise.all([import('../../stories/aluminum/cell/engine'), import('../../stories/aluminum/home')])
    return (canvas, events) => {
      const engine = new CellEngine(canvas, { base: `${site}/assets/cell-v2/`, quality: 'standard', lamp: true, ...events })
      engine.show(home.view, 0, { instant: true }); engine.setSpots(home.spots)
      return engine
    }
  }
  const [{ ModelEngine }, { product }, { home }] = await Promise.all([
    import('../../ui/model/engine'),
    slug === 'graphics-card' ? import('../../stories/graphics-card/model') : import('../../stories/resin-printer/model'),
    slug === 'graphics-card' ? import('../../stories/graphics-card/home') : import('../../stories/resin-printer/home'),
  ])
  return (canvas, events) => {
    const engine = new ModelEngine(canvas, { product, site, quality: 'standard', lamp: true, ...events })
    engine.show(home.view, 0, { instant: true }); engine.setSpots(home.spots)
    return engine
  }
}
