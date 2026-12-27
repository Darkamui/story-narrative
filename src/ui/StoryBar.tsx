import type { ReactNode } from 'react'
import { useLocale } from '../i18n/locale'
import { homeHref, stories } from '../app/stories'
import { siteCopy } from '../app/siteCopy'
import './story-chrome.css'

type Props = {
  slug: string
  /** Current separation of the model, 0 assembled to 1 fully apart. */
  separation: number
  fixed?: boolean
  onTitle?: () => void
  children: ReactNode
}

/** Shared title block for every story: way back to the library, story identity, separation gauge and the story's own options. */
export function StoryBar({ slug, separation, fixed = false, onTitle, children }: Props) {
  const locale = useLocale()
  const copy = siteCopy[locale]
  const story = stories.find(item => item.slug === slug)
  const entry = story?.copy[locale]
  const amount = Math.max(0, Math.min(1, separation))
  return <header className={`story-bar${fixed ? ' story-bar--fixed' : ''}`} data-slug={slug}>
    <a className="story-bar-back" href={homeHref}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4 6 10l6 6" /></svg><span>{copy.home}</span></a>
    <div className="story-bar-title">
      {onTitle ? <a href="#top" onClick={event => { event.preventDefault(); onTitle() }}>{entry?.title}</a> : <strong>{entry?.title}</strong>}
      <span>{entry?.subject}</span>
    </div>
    <div className="story-bar-gauge" aria-hidden="true">
      <span>{copy.assembled}</span>
      <div><i style={{ transform: `scaleX(${amount})` }} /></div>
      <span>{copy.separated}</span>
    </div>
    <div className="story-bar-controls">{children}</div>
  </header>
}
