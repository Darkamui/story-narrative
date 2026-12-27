import { useContext, type ReactNode } from 'react'
import { SiteContext } from './site'
import './story-chrome.css'

type Props = {
  slug: string
  /** Current separation of the model, 0 assembled to 1 fully apart. */
  separation: number
  children: ReactNode
}

/** Shared title block for every story: way back to the library, story identity, separation gauge and the story's own options. */
export function StoryBar({ slug, separation, children }: Props) {
  const site = useContext(SiteContext)
  const amount = Math.max(0, Math.min(1, separation))
  return <header className="story-bar" data-slug={slug}>
    <a className="story-bar-back" href={site?.homeHref}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4 6 10l6 6" /></svg><span>{site?.home}</span></a>
    <div className="story-bar-title">
      <strong>{site?.title}</strong><span>{site?.subject}</span>
    </div>
    <div className="story-bar-gauge" aria-hidden="true">
      <span>{site?.assembled}</span>
      <div><i style={{ transform: `scaleX(${amount})` }} /></div>
      <span>{site?.separated}</span>
    </div>
    <div className="story-bar-controls">{children}</div>
  </header>
}
