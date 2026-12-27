import type { Stream, StreamLook } from './particles'

/** Lengths are in the unit of the story, centimetres unless given: x along the product, y up, z towards the reader. */
export type Vec3 = [number, number, number]
export type Quat = [number, number, number, number]
export type Axis = 'x' | 'y' | 'z'

/** A component a reader can name: every part of its `types` answers to it. Names and notes are English keys of the story's phrase book. */
export type Kind = { id: string; family: string; name: string; material: string; note: string; types: readonly string[] }
export type Family = { id: string; name: string }
export type Part = { index: number; name: string; type: string; kind: Kind; family: string; at: Vec3; q: Quat }

/** Where a part sits in a view. `null` means the part is not part of the view at all. */
export type Pose = { p: Vec3; /** Radians turned from how it was modelled, about the axis on which its kind spins. */ turn?: number; /** Radians the middle of a coiled spring is turned further than its rim. */ wind?: number }
/** Keeps the side of a plane that `keep` points to. `skip` and `only` list kinds, assemblies or part names. */
export type Cut = { axis: Axis; at: number; keep: 1 | -1; skip?: readonly string[]; only?: readonly string[] }
export type Camera = { az: number; el: number; fov?: number; pad?: number; fit?: (part: Part) => boolean; box?: [Vec3, Vec3]; /** Moves the subject right and up, as fractions of the free area. */ aside?: [number, number] }
export type Control =
  | { type: 'range' | 'play'; label: string; low: string; high: string; initial: number }
  | { type: 'choice'; label: string; options: readonly string[]; initial: number }
/** Fills the cross-section of a shape at a height above its own origin, looking down on it. */
export type Slice = (context: CanvasRenderingContext2D, type: string, height: number) => void
/** A small luminous picture laid over the model, such as the image on a screen. */
export type Decal = {
  id: string; at: Vec3; size: [number, number]; face: 'up' | 'front'; pixels: [number, number]; power: number
  draw: (context: CanvasRenderingContext2D, value: number, slice: Slice) => void
  /** What the picture depends on, when that is not the value of the view. It is drawn again when this changes. */
  key?: number
}
export type View = {
  /** `time` counts seconds in a view that `runs`. It stays 0 when a visitor wants less motion. */
  place: (part: Part, value: number, time?: number) => Pose | null
  /** The parts go on moving by themselves. */
  runs?: boolean
  /** `aspect` is the width of the free area over its height, so that long subjects can be framed for a narrow screen. */
  camera: (value: number, aspect: number) => Camera
  /** 0 is a daylight studio; 1 is a dark room, for views about light. */
  tone: number
  cuts?: (value: number) => Cut[]
  streams?: (value: number) => Stream[]
  /** Kinds along which current is shown travelling, with its direction. */
  current?: Partial<Record<string, Vec3>>
  /** Light given off by a kind, as linear red, green and blue. */
  light?: (value: number) => Partial<Record<string, Vec3>>
  decals?: (value: number) => Decal[]
  /** Turns per second of kinds that spin. */
  spin?: (value: number) => Partial<Record<string, number>>
  floor?: number
  control?: Control
  /** Kinds named in the view's part list, most important first. */
  parts: readonly string[]
}

/** How the inside of a component looks where it is cut. */
export type Inside = { color: string; rough: number; metal?: number; grain: number; amount: number }
/** A see-through material: `tint` colours what lies behind it, `body` is how much of its own colour covers it, `shine` how much of its reflection is left (1 without a coating). */
export type Glass = { tint: string; color: string; body: number; rough: number; shine?: number }
export type Product = {
  /** Folder of the delivered model, ending in a slash. */
  base: string
  file: string
  kinds: readonly Kind[]
  families: readonly Family[]
  /** Keyed by component id, then by assembly. */
  insides: Record<string, Inside>
  /** See-through shapes, by type. */
  glass?: Record<string, Glass>
  /** Shapes that are open sheets, so a cut through them cannot be closed. */
  open?: readonly string[]
  /** Axis about which a kind spins, in its own place. */
  spinAxis?: Partial<Record<string, Axis>>
  /** Coiled springs, by type, with the radius at which their winding has faded out. */
  coils?: Partial<Record<string, number>>
  streams: Record<string, StreamLook>
}

export type LayoutFile = { types: Record<string, string>; parts: (string | number)[][] }
/** Reads the layout written by tools/product-models/pack.mjs, whose axes are Blender's. */
export function readParts(layout: LayoutFile, kinds: readonly Kind[]): Part[] {
  const byType = new Map(kinds.flatMap(kind => kind.types.map(type => [type, kind] as const)))
  return layout.parts.map((row, index) => {
    const [name, type] = row as string[], [x, y, z, qx = 0, qy = 0, qz = 0, qw = 1] = row.slice(2) as number[], kind = byType.get(type)
    if (!kind) throw Error(`No component is named for ${type}`)
    return { index, name, type, kind, family: kind.family, at: [x, z, -y], q: [qx, qz, -qy, qw] }
  })
}

export const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value))
export const smooth = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t) }
/** Progress of a sub-step running from `a` to `b` of the whole. */
export const span = (value: number, a: number, b: number) => smooth((value - a) / (b - a))
export const matches = (part: Part, ids: readonly string[]) => ids.some(id => id === part.kind.id || id === part.family || id === part.name)
