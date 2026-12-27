import { createContext, useContext } from 'react'
import type { Locale, Values } from '../../i18n/locale'
import { french as kitFrench } from './french'
import { smooth, type Axis, type Camera, type Cut, type Kind, type Part, type Pose, type Product, type View } from './types'

export type BeatCopy = { label: string; title: string; body: string; look: string; detail: string; action: string }
export type StoryCopy = { title: string; description: string; reading: string; note: string; stage: string; beats: readonly BeatCopy[] }
export type Source = { title: string; url?: string }
export type Backdrop = 'studio' | 'dark'
/** Everything a visitor sets on the free-view page. `hidden` holds component ids and single part names. */
export type FreeSettings = { explode: number; cut: Axis | null; cutAt: number; lift: number; hidden: ReadonlySet<string>; backdrop: Backdrop }
export type Preset = { id: string; name: string; settings: Omit<FreeSettings, 'backdrop'> }
type Range = [number, number]
export type FreeConfig = {
  opening: FreeSettings
  presets: readonly Preset[]
  place: (part: Part, explode: number, lift: number) => Pose
  /** How far the product reaches along each axis: assembled, then fully apart. */
  reach: Record<Axis, [Range, Range]>
  cuts: readonly { axis: Axis; name: string; start: number; keep: 1 | -1 }[]
  /** A second thing to move, such as a platform. */
  lift?: string
  sides: readonly { name: string; az: number; el: number }[]
  camera: (cut: Axis | null) => Camera
}
/** Everything that makes one story about one model. Names and notes are English and translated through `french`. */
export type ModelStoryConfig = {
  slug: string
  ids: readonly string[]
  /** Fragments from earlier versions of the story, and the view each now opens. */
  legacy?: Readonly<Record<string, number>>
  copy: Record<Locale, StoryCopy>
  views: readonly View[]
  sources: readonly (readonly Source[])[]
  /** Views whose slider takes the product apart; the gauge in the title bar follows them. */
  separating: readonly number[]
  product: Product
  motions: Record<string, { name: string; color: string }>
  /** Components that gather assorted small pieces, for which a count would say nothing useful. */
  assorted?: readonly string[]
  /** Components whose shape or place is a guess rather than a published fact. */
  assumed?: readonly string[]
  free: FreeConfig
  french: Readonly<Record<string, string>>
}

export type Translate = (message: string, values?: Values) => string
export function translate(story: ModelStoryConfig, language: Locale, message: string, values: Values = {}) {
  const text = language === 'fr' ? story.french[message] ?? kitFrench[message] ?? message : message
  return text.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match))
}
export const StoryContext = createContext<{ story: ModelStoryConfig; t: Translate; locale: Locale } | null>(null)
export function useStory() {
  const value = useContext(StoryContext)
  if (!value) throw Error('A model story is needed here')
  return value
}

export const freeHash = '#free-view'
export const twoDigits = (value: number) => String(value).padStart(2, '0')
/** Still picture of a view, rendered from the same model. */
export const posterOf = (story: ModelStoryConfig, index: number) => `/images/${story.slug}/views/${story.ids[index]}.webp`
export const kindOf = (story: ModelStoryConfig, id: string): Kind | undefined => story.product.kinds.find(kind => kind.id === id)
export function beatFromHash(story: Pick<ModelStoryConfig, 'ids' | 'legacy'>, hash: string) {
  const id = hash.replace(/^#/, '')
  return Math.max(0, story.legacy?.[id] ?? story.ids.indexOf(id))
}
/** How many of a component the product has, or null. The first of its shapes is the one counted. */
export const countOf = (story: ModelStoryConfig, kind: Kind, parts: readonly Part[]) => story.assorted?.includes(kind.id) ? null : parts.filter(part => part.type === kind.types[0]).length || null
/** Ids of the given components and assemblies, to hide them. */
export const except = (kinds: readonly Kind[], ...ids: string[]) => new Set(kinds.filter(kind => ids.includes(kind.family) || ids.includes(kind.id)).map(kind => kind.id))
/** Ids of everything else, to show only the given components and assemblies. */
export const only = (kinds: readonly Kind[], ...ids: string[]) => new Set(kinds.filter(kind => !ids.includes(kind.family) && !ids.includes(kind.id)).map(kind => kind.id))

/** What moves in a view at a control value, each kind once. Streams that have run dry are left out. */
export function movingIn(view: View, value: number) {
  const found = new Set<string>()
  for (const stream of view.streams?.(value) ?? []) if ((stream.amount ?? 1) > .02) found.add(stream.kind)
  if (view.current) found.add('current')
  return [...found]
}
/** Position in centimetres of a cut whose slider stands at `at`. The range grows as the product comes apart. */
export function cutPosition(free: FreeConfig, axis: Axis, at: number, explode: number) {
  const a = smooth(explode), [near, far] = free.reach[axis]
  const low = near[0] + (far[0] - near[0]) * a, high = near[1] + (far[1] - near[1]) * a
  return low + (high - low) * at
}
export const cutsFor = (free: FreeConfig, { cut, cutAt }: { cut: Axis | null; cutAt: number }, explode: number): Cut[] => cut ? [{ axis: cut, at: cutPosition(free, cut, cutAt, explode), keep: free.cuts.find(item => item.axis === cut)!.keep }] : []
/** The complete product as a view. Sliders are read through `live`, so moving one does not start a new transition. */
export function freeView(free: FreeConfig, live: { readonly current: FreeSettings }): View {
  const { cut, backdrop } = live.current
  return {
    place: (part, value) => free.place(part, value, live.current.lift),
    tone: backdrop === 'studio' ? .04 : .9,
    camera: () => free.camera(cut),
    cuts: cut ? value => cutsFor(free, live.current, value) : undefined,
    parts: [],
  }
}
