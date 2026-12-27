import type { Label, Rect } from '../../ui/model/engine'
import type { LampAt } from '../../ui/model/lamp'
import type { Spot } from '../../ui/model/opening'
import type { Product, View } from '../../ui/model/types'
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

/** The stories shown by the shared engine. */
const products: Record<string, () => Promise<[{ product: Product }, { home: { view: View; spots: Spot[] } }]>> = {
  'graphics-card': () => Promise.all([import('../../stories/graphics-card/model'), import('../../stories/graphics-card/home')]),
  'resin-printer': () => Promise.all([import('../../stories/resin-printer/model'), import('../../stories/resin-printer/home')]),
  'mechanical-watch': () => Promise.all([import('../../stories/mechanical-watch/model'), import('../../stories/mechanical-watch/home')]),
}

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
  const [{ ModelEngine }, [{ product }, { home }]] = await Promise.all([import('../../ui/model/engine'), products[slug]()])
  return (canvas, events) => {
    const engine = new ModelEngine(canvas, { product, site, quality: 'standard', lamp: true, ...events })
    engine.show(home.view, 0, { instant: true }); engine.setSpots(home.spots)
    return engine
  }
}
