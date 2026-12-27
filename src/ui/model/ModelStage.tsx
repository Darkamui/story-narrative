import { ModelEngine } from './engine'
import { Stage, type EngineOptions, type StageProps } from './Stage'
import type { StoryConfig } from './story'

function create(canvas: HTMLCanvasElement, options: EngineOptions, { product }: StoryConfig) {
  if (!('file' in product)) throw Error('This story needs a stage of its own')
  return new ModelEngine(canvas, { ...options, product, site: '' })
}
/** Loads the kit's renderer, so it is imported only when a model is shown. */
export default function ModelStage(props: StageProps) {
  return <Stage {...props} create={create} />
}
