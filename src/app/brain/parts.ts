import type { Locale } from '../../i18n/locale'

/** Tissue: 0 folded cortex, 1 cerebellum, 2 white matter and brainstem, 3 deep grey matter. */
export type Tissue = 0 | 1 | 2 | 3
type Vec3 = [number, number, number]
const deep = ['hippocampus', 'caudate', 'putamen', 'pallidum', 'amygdala', 'thalamus', 'hypothalamus', 'pituitary', 'pineal', 'superior-colliculus', 'inferior-colliculus']
const pale = ['white-matter', 'corpus-callosum', 'fornix', 'fornix-commissure', 'optic-tract', 'optic-chiasm', 'pons', 'medulla', 'midbrain', 'peduncle']
const stem = ['pons', 'medulla', 'midbrain', 'peduncle', 'superior-colliculus', 'inferior-colliculus', 'pineal']

const under = ['orbital', 'superior-temporal-front', 'superior-temporal-back', 'middle-temporal', 'inferior-temporal', 'fusiform', 'parahippocampal']

const family = (name: string) => name.replace(/-[lr]$/, '')
export const tissueOf = (name: string): Tissue => { const id = family(name); return id === 'cerebellum' ? 1 : pale.includes(id) ? 2 : deep.includes(id) ? 3 : 0 }

/** Where a part goes when the brain is fully open. The layers rise off each other like the lid of a box, in the order they sit in the head. */
export function apart(name: string, [x, y, z]: Vec3): Vec3 {
  const id = family(name), side = Math.sign(x)
  if (id === 'cerebellum') return [0, -.3, -.42]
  if (stem.includes(id)) return [0, -.5, 0]
  if (id === 'white-matter') return [0, .52, 0]
  if (id === 'corpus-callosum') return [0, .1, 0]
  if (id.startsWith('fornix')) return [0, 0, 0]
  if (id.startsWith('optic') || id === 'pituitary') return [0, -.34, .14]
  if (tissueOf(name) === 3) return [side * (.05 + Math.abs(x) * .5), -.12, 0]
  if (id === 'insula') return [side * .42, -.02, .02]
  if (id === 'cingulate') return [side * .03, .98, 0]
  if (under.includes(id)) return [side * .3 + x * .25, -.14 + y * .2, z * .3 + (id === 'orbital' ? .22 : 0)]
  return [x * .3, 1.12 + y * .32, z * .28]
}

/** Structures named while the brain is open. Names only: the site has no story about the brain. */
export const labels: { part: string; side: 'left' | 'right'; text: Record<Locale, string> }[] = [
  { part: 'superior-frontal-l', side: 'left', text: { en: 'Frontal lobe', fr: 'Lobe frontal' } },
  { part: 'white-matter', side: 'right', text: { en: 'White matter', fr: 'Substance blanche' } },
  { part: 'corpus-callosum', side: 'right', text: { en: 'Corpus callosum', fr: 'Corps calleux' } },
  { part: 'thalamus-l', side: 'left', text: { en: 'Thalamus', fr: 'Thalamus' } },
  { part: 'middle-temporal-l', side: 'left', text: { en: 'Temporal lobe', fr: 'Lobe temporal' } },
  { part: 'cerebellum', side: 'right', text: { en: 'Cerebellum', fr: 'Cervelet' } },
  { part: 'pons', side: 'left', text: { en: 'Brainstem', fr: 'Tronc cérébral' } },
]
