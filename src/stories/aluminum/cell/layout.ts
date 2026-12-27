import type { AssemblyId } from '../data/assemblies'
import { kindOfType, type Kind } from './kinds'

export type Vec3 = [number, number, number]
/** A placed part. Coordinates are scene axes: x along the cell, y up, z towards the viewer's side ("front"). */
export type Part = { name: string; type: string; kind: Kind; family: AssemblyId; at: Vec3; turned: boolean; index: number }
export type LayoutFile = {
  types: Record<string, string>
  parts: [string, string, number, number, number, number][]
  stones: { scale: number; owners: string[] }
  vis: { lo: Vec3; hi: Vec3; n: Vec3 }
}
/** The authored layout uses Blender axes (z up). */
export const fromBlender = (x: number, y: number, z: number): Vec3 => [x, z, 0 - y]
export function readParts(file: Pick<LayoutFile, 'parts'>): Part[] {
  return file.parts.map(([name, type, x, y, z, turned], index) => {
    const kind = kindOfType.get(type)
    if (!kind) throw Error(`Unknown part type ${type}`)
    return { name, type, kind, family: kind.family, at: fromBlender(x, y, z), turned: turned === 1, index }
  })
}
