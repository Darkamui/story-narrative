import { useMemo } from 'react'
import { journeyStops } from '../data/journey'
import { sources } from '../data/sources'
import { beatText, tourIds, tourStops } from '../data/tour'
import { useTranslation } from '../i18n/locale'

export type Beat = { label: string; title: string; body: string; look: string; detail: string; action: string; sources: { title: string; url?: string }[] }
export const twoDigits = (value: number) => String(value).padStart(2, '0')
/** Still picture of a view, rendered from the same model. */
export const posterOf = (index: number) => `/images/aluminum/views/${tourIds[index]}.webp`

export function useBeats(): readonly Beat[] {
  const { t } = useTranslation()
  return useMemo(() => tourStops.map((_, index) => {
    const text = beatText(index)
    return {
      label: t(text.label), title: t(text.title), body: t(text.body), look: t(text.look), detail: t(text.detail),
      action: t(journeyStops[index]?.action ?? 'Return to the grain'),
      sources: text.sources.map(id => ({ title: t(sources[id].title), url: id === 'model' ? undefined : sources[id].url })),
    }
  }), [t])
}
export const SourceLinks = ({ sources: list }: { sources: Beat['sources'] }) => <>{list.map(source => source.url
  ? <a key={source.url + source.title} href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a>
  : <span className="tour-source" key={source.title}>{source.title}</span>)}</>
