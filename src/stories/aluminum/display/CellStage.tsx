import { Stage, type EngineOptions, type StageProps } from '../../../ui/model/Stage'
import { CellEngine } from '../cell/engine'

const create = (canvas: HTMLCanvasElement, options: EngineOptions) => new CellEngine(canvas, { ...options, base: '/assets/cell-v2/' })
/** Loads the cell's renderer, so it is imported only when the model is shown. */
export default function CellStage(props: StageProps) {
  return <Stage {...props} create={create} />
}
