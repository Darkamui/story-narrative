import { createContext, useContext, type ComponentType } from 'react'
import type { Locale, Values } from '../../i18n/locale'
import { french as kitFrench } from './french'
import type { StageProps } from './Stage'
import type { TryConfig } from './try'
import { smooth, type Axis, type Camera, type Control, type Cut, type Kind, type Part, type Pose, type Product, type View } from './types'

type BeatCopy = { label: string; title: string; body: string; look: string; detail: string; action: string }
export type StoryCopy = { title: string; description: string; reading: string; note: string; stage: string; beats: readonly BeatCopy[] }
export type Source = { title: string; url?: string }
/** The hall is a photograph taken from the front, so it only suits the assembled product seen from there. */
export type Backdrop = 'studio' | 'dark' | 'hall'
/** Everything a visitor sets on the free-view page. `hidden` holds component ids and single part names. */
export type FreeSettings = { explode: number; cut: Axis | null; cutAt: number; lift: number; hidden: ReadonlySet<string>; backdrop: Backdrop }
export type Preset = { id: string; name: string; settings: Omit<FreeSettings, 'backdrop'> }
type Range = [number, number]
/** What the free-view page offers. */
type FreeOptions = {
  opening: FreeSettings
  presets: readonly Preset[]
  cuts: readonly { axis: Axis; name: string; start: number }[]
  /** A second thing to move, such as a platform. */
  lift?: string
  sides: readonly { name: string; az: number; el: number }[]
  /** Offers the hall as a background. */
  hall?: boolean
}
type Live = { readonly current: FreeSettings }
/** The free view of a product drawn by the kit's own engine. */
export type FreeConfig = Omit<FreeOptions, 'cuts'> & {
  place: (part: Part, explode: number, lift: number) => Pose
  /** How far the product reaches along each axis: assembled, then fully apart. */
  reach: Record<Axis, [Range, Range]>
  cuts: readonly { axis: Axis; name: string; start: number; keep: 1 | -1 }[]
  camera: (cut: Axis | null) => Camera
}
/** As much of a view as the page needs. The engine that draws the story defines the rest. */
export type PageView = {
  control?: Control
  parts: readonly string[]
  tone: number
  streams?: (value: number) => readonly { kind: string; amount?: number }[]
  current?: object
}
type Item = Pick<Kind, 'id' | 'name' | 'material' | 'note'>
/** Everything that makes one story about one model. Names and notes are English and translated through `french`. */
export type StoryConfig = {
  slug: string
  ids: readonly string[]
  /** Fragments from earlier versions of the story, and the view each now opens. */
  legacy?: Readonly<Record<string, number>>
  copy: Record<Locale, StoryCopy>
  views: readonly PageView[]
  sources: readonly (readonly Source[])[]
  /** Views whose slider takes the product apart; the gauge in the title bar follows them. */
  separating: readonly number[]
  product: Product | Pick<Product, 'kinds' | 'families'>
  /** Things in the story that are not part of the product, which can be selected all the same. */
  equipment?: readonly Item[]
  motions: Record<string, { name: string; color: string }>
  /** Components that gather assorted small pieces, for which a count would say nothing useful. */
  assorted?: readonly string[]
  /** Shapes whose names differ only by a final number are variants of one shape, and are counted together. */
  numbered?: boolean
  /** Components whose shape or place is a guess rather than a published fact. */
  assumed?: readonly string[]
  /** Unit of the model's lengths. Centimetres unless given. */
  unit?: 'mm' | 'm'
  free: FreeConfig | FreeOptions & { view: (live: Live) => PageView }
  /** The page where a visitor does things to the model. */
  try: TryConfig
  french: Readonly<Record<string, string>>
  /** The story's own wording for messages of the kit. */
  words?: Readonly<Record<string, string>>
  /** Headings that gather views in the menu, each with its views in order. */
  chapters?: readonly { label: string; views: readonly number[] }[]
  /** Whether a view can show one component alone. All can unless this says otherwise. */
  isolates?: (index: number) => boolean
  /** Draws the story's model. The kit's own engine does unless given. */
  stage?: ComponentType<StageProps>
  /** Additions to the field notes, the controls and the reading page of a view. */
  Notes?: ComponentType<{ index: number }>
  Dock?: ComponentType<{ index: number; value: number }>
  Table?: ComponentType<{ index: number }>
}
/** A story drawn by the kit's own engine. */
export type ModelStoryConfig = Omit<StoryConfig, 'views' | 'product' | 'free' | 'try'> & { views: readonly View[]; product: Product; free: FreeConfig; try: TryConfig<View> }

export type Translate = (message: string, values?: Values) => string
export function translate(story: Pick<StoryConfig, 'french' | 'words'>, language: Locale, message: string, values: Values = {}) {
  const english = story.words?.[message] ?? message
  const text = language === 'fr' ? story.french[english] ?? kitFrench[english] ?? english : english
  return text.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match))
}
export const StoryContext = createContext<{ story: StoryConfig; t: Translate; locale: Locale } | null>(null)
export function useStory() {
  const value = useContext(StoryContext)
  if (!value) throw Error('A model story is needed here')
  return value
}

export const freeHash = '#free-view', tryHash = '#try-it'
/** The guided story, the whole model to take apart, or the model to do things with. */
export type Mode = 'guide' | 'free' | 'try'
export const modeOf = (hash: string): Mode => hash === freeHash ? 'free' : hash === tryHash ? 'try' : 'guide'
export const twoDigits = (value: number) => String(value).padStart(2, '0')
/** Still picture of a view, rendered from the same model. */
export const posterOf = (story: Pick<StoryConfig, 'slug' | 'ids'>, index: number) => `/images/${story.slug}/views/${story.ids[index]}.webp`
export const kindOf = (story: StoryConfig, id: string): Kind | undefined => story.product.kinds.find(kind => kind.id === id)
/** Anything a visitor can select: a component of the product, or a piece of equipment around it. */
export const itemOf = (story: StoryConfig, id: string): Item | undefined => kindOf(story, id) ?? story.equipment?.find(item => item.id === id)
export function beatFromHash(story: Pick<StoryConfig, 'ids' | 'legacy'>, hash: string) {
  const id = hash.replace(/^#/, '')
  return Math.max(0, story.legacy?.[id] ?? story.ids.indexOf(id))
}
/** How many of a component the product has, or null. The first of its shapes is the one counted. */
export function countOf(story: Pick<StoryConfig, 'assorted' | 'numbered'>, kind: Kind, parts: readonly { type: string }[]) {
  if (story.assorted?.includes(kind.id)) return null
  const shape = (type: string) => story.numbered ? type.replace(/_\d+$/, '') : type
  return parts.filter(part => shape(part.type) === shape(kind.types[0])).length || null
}
/** Ids of everything except the given components and assemblies, to hide the rest. */
export const only = (kinds: readonly Kind[], ...ids: string[]) => new Set(kinds.filter(kind => !ids.includes(kind.family) && !ids.includes(kind.id)).map(kind => kind.id))

/** What moves in a view at a control value, each kind once. Streams that have run dry are left out. */
export function movingIn(view: PageView, value: number) {
  const found = new Set<string>()
  for (const stream of view.streams?.(value) ?? []) if ((stream.amount ?? 1) > .02) found.add(stream.kind)
  // Charge carried by a liquid and current in the conductors share a colour, so one entry covers both.
  if (view.current) { found.delete('charge'); found.add('current') }
  return [...found]
}
/** Position in centimetres of a cut whose slider stands at `at`. The range grows as the product comes apart. */
function cutPosition(free: FreeConfig, axis: Axis, at: number, explode: number) {
  const a = smooth(explode), [near, far] = free.reach[axis]
  const low = near[0] + (far[0] - near[0]) * a, high = near[1] + (far[1] - near[1]) * a
  return low + (high - low) * at
}
const cutsFor = (free: FreeConfig, { cut, cutAt }: { cut: Axis | null; cutAt: number }, explode: number): Cut[] => cut ? [{ axis: cut, at: cutPosition(free, cut, cutAt, explode), keep: free.cuts.find(item => item.axis === cut)!.keep }] : []
/** The complete product as a view. Sliders are read through `live`, so moving one does not start a new transition. */
export function freeView(free: FreeConfig, live: Live): View {
  const { cut, backdrop } = live.current
  return {
    place: (part, value) => free.place(part, value, live.current.lift),
    tone: backdrop === 'studio' ? .04 : .9,
    camera: () => free.camera(cut),
    cuts: cut ? value => cutsFor(free, live.current, value) : undefined,
    parts: [],
  }
}
