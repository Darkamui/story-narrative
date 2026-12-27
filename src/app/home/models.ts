import type { Label, Rect } from '../../ui/model/engine'
import type { LampAt } from '../../ui/model/lamp'
import { homeHref } from '../stories'

/** What the homepage asks of a story's model. */
export type ChapterModel = {
  load(): Promise<void>
  resize(width: number, height: number, rect: Rect): void
  setValue(value: number): void
  setLabels(kinds: readonly string[]): void
  setLamp(at: LampAt): void
  dispose(): void
}
type Events = { onReady: () => void; onError: (error: unknown) => void; onLabels: (labels: Label[]) => void }
type Make = (canvas: HTMLCanvasElement, events: Events) => ChapterModel

/** How dark the room is, so that the visitor's lamp matters. */
const tone = 1
const site = homeHref.replace(/\/$/, '')

/** Loads a story's own engine, and hands back what draws its model in the view that takes it apart. */
export async function loadModel(slug: string): Promise<Make> {
  if (slug === 'aluminum') {
    const [{ CellEngine }, { views }] = await Promise.all([import('../../stories/aluminum/cell/engine'), import('../../stories/aluminum/cell/views')])
    return (canvas, events) => {
      const engine = new CellEngine(canvas, { base: `${site}/assets/cell-v2/`, quality: 'standard', lamp: true, ...events })
      engine.show({ ...views[2], tone }, 0, { instant: true })
      return engine
    }
  }
  const [{ ModelEngine }, { product }, { views }] = await Promise.all([
    import('../../ui/model/engine'),
    slug === 'graphics-card' ? import('../../stories/graphics-card/model') : import('../../stories/resin-printer/model'),
    slug === 'graphics-card' ? import('../../stories/graphics-card/views') : import('../../stories/resin-printer/views'),
  ])
  return (canvas, events) => {
    const engine = new ModelEngine(canvas, { product, site, quality: 'standard', lamp: true, ...events })
    engine.show({ ...views[1], tone }, 0, { instant: true })
    return engine
  }
}
