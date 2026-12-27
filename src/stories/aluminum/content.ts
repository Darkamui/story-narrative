import { lazy } from 'react'
import type { StoryConfig, StoryCopy } from '../../ui/model/story'
import { equipment } from './cell/equipment'
import { kinds } from './cell/kinds'
import { views } from './cell/views'
import { assemblies } from './data/assemblies'
import { chapters } from './data/content'
import { journeyStops } from './data/journey'
import { sources } from './data/sources'
import { beatText, tourIds, tourStops } from './data/tour'
import { CellDock, ComparisonNotes, ComparisonTable } from './display/additions'
import { trying } from './display/try'
import { free } from './display/free'
import { motions } from './display/motion'
import { french } from './i18n/french'

const texts = tourIds.map((_, index) => beatText(index))
const copyWith = (t: (message: string) => string): StoryCopy => ({
  title: t('Inside the Cell — From grain to metal'),
  description: t('Inside the Cell — a guided journey from a grain of alumina to aluminium.'),
  reading: t('From grain to metal'),
  note: t('The Marc-400 geometry comes from the authored model. Process overlays, colours and motion are schematic, not measurements.'),
  stage: t('Interactive aluminium cell illustration'),
  beats: texts.map(({ label, title, body, look, detail }, index) => ({
    label: t(label), title: t(title), body: t(body), look: t(look), detail: t(detail), action: t(journeyStops[index]?.action ?? 'Return to the grain'),
  })),
})
const assumed = new Set<string>(assemblies.filter(assembly => assembly.evidence === 'assumed').map(assembly => assembly.id))

export const story: StoryConfig = {
  slug: 'aluminum', ids: tourIds, views, free, try: trying, french, motions, equipment, unit: 'm',
  copy: { en: copyWith(message => message), fr: copyWith(message => french[message] ?? message) },
  sources: texts.map(text => text.sources.map(id => ({ title: sources[id].title, url: id === 'model' ? undefined : sources[id].url }))),
  separating: [2, 3, 4, 6],
  product: { kinds, families: assemblies },
  assorted: ['seal', 'support', 'bar-seal', 'end'],
  numbered: true,
  assumed: kinds.filter(kind => assumed.has(kind.family)).map(kind => kind.id),
  words: {
    'In the model': 'In the cell',
    'Take the whole model apart, cut it open and select any part.': 'Take the whole cell apart, cut it open and select any part.',
    'Shape or position estimated for this model': 'Geometry: project assumption',
    '{name}. Drag or use the arrow keys to turn it, and plus or minus to zoom.': 'Aluminium cell model. Drag or use the arrow keys to turn it, and plus or minus to zoom.',
  },
  chapters: chapters.map((chapter, number) => ({ label: chapter.label, views: tourStops.flatMap((stop, index) => stop.chapter === number ? [index] : []) })),
  // Scenes with equipment around the cell cannot show one component alone.
  isolates: index => { const { extra } = views[index]; return !extra || extra.id === 'film' },
  stage: lazy(() => import('./display/CellStage')),
  Notes: ComparisonNotes, Dock: CellDock, Table: ComparisonTable,
}
