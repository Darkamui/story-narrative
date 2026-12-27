import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { useMedia } from '../hooks/useMedia'
import { useLocale, type Locale } from '../i18n/locale'
import { SiteHeader } from './SiteHeader'
import { stories, storyHref, homeHref, type StoryDefinition } from './stories'
import { siteCopy } from './siteCopy'
import { usePageMetadata } from '../hooks/usePageMetadata'
import { ExplodedSequence } from './sequence/ExplodedSequence'
import { frameSrc, sequences } from './sequence/sequences'
import { parts } from './sequence/parts'

const ramp = (value: number, start: number, end: number) => Math.max(0, Math.min(1, (value - start) / (end - start)))

/** One story as a labelled figure plate. The reader pulls the model apart by dragging across it or with the slider. */
function Plate({ story, locale, index }: { story: StoryDefinition; locale: Locale; index: number }) {
  const copy = siteCopy[locale]
  const entry = story.copy[locale]
  const sequence = sequences[story.slug]
  const list = parts[story.slug] ?? []
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const plate = useRef<HTMLElement>(null)
  const touched = useRef(false)
  const [amount, setAmount] = useState(0)

  // The figure opens once, the first time it comes into view.
  useEffect(() => {
    const node = plate.current
    if (!node) return
    let frame = 0
    const observer = new IntersectionObserver(([item]) => {
      if (!item.isIntersecting) return
      observer.disconnect()
      if (touched.current) return
      if (reduced) { setAmount(1); return }
      const start = performance.now()
      const step = (now: number) => {
        if (touched.current) return
        const t = Math.min(1, (now - start) / 1700)
        setAmount(1 - Math.pow(1 - t, 3))
        if (t < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }, { threshold: .45 })
    observer.observe(node)
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [reduced])

  const scrub = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' && event.buttons === 0) return
    const rect = event.currentTarget.getBoundingClientRect()
    touched.current = true
    setAmount(ramp(event.clientX, rect.left + rect.width * .1, rect.right - rect.width * .1))
  }
  const reveal = (i: number) => ramp(amount, .3 + i * .1, .4 + i * .1)

  return <article className="story-card plate" id={`figure-${story.slug}`} ref={plate} data-slug={story.slug} aria-labelledby={`title-${story.slug}`}>
    <div className="plate-copy">
      <p className="plate-number">{copy.figure} {index + 1}</p>
      <h3 id={`title-${story.slug}`}><a href={storyHref(story)}>{entry.title}</a></h3>
      <p className="plate-subject">{entry.subject}</p>
      <p className="plate-description">{entry.description}</p>
      <a className="story-enter" href={storyHref(story)}>{copy.enter}</a>
    </div>
    <figure className="story-cover plate-figure">
      <div className="plate-frame" onPointerMove={scrub} onPointerDown={scrub}
        style={{ aspectRatio: `${sequence.width} / ${sequence.height}`, '--ratio': sequence.width / sequence.height } as CSSProperties}>
        <ExplodedSequence slug={story.slug} progress={amount} alt={entry.imageAlt} />
        <ul className="plate-dots" aria-hidden="true">
          {list.map((part, i) => <li key={part.label.en} style={{ left: `${part.x}%`, top: `${part.y}%`, '--on': reveal(i) } as CSSProperties}>{i + 1}</li>)}
        </ul>
      </div>
      <figcaption>
        <label className="plate-slider">
          <span>{copy.assembled}</span>
          <input type="range" min="0" max="100" value={Math.round(amount * 100)} aria-label={`${copy.slider}, ${entry.title}`}
            onChange={event => { touched.current = true; setAmount(Number(event.target.value) / 100) }} />
          <span>{copy.separated}</span>
        </label>
        <p className="plate-hint">{copy.drag}</p>
      </figcaption>
    </figure>
    <div className="plate-key">
      <h4>{copy.key}</h4>
      <ol>{list.map((part, i) => <li key={part.label.en} data-on={reveal(i) > .5 || undefined}><b>{part.label[locale]}</b><span>{part.note[locale]}</span></li>)}</ol>
    </div>
  </article>
}

export default function Home() {
  const locale = useLocale()
  const copy = siteCopy[locale]
  usePageMetadata(copy.metaTitle, copy.metaDescription)
  // The page renders after the browser looks for the #fragment, so scroll to it once it exists.
  useEffect(() => { const id = decodeURIComponent(window.location.hash.slice(1)); if (id) document.getElementById(id)?.scrollIntoView() }, [])
  return <div className="site-page figure-page">
    <a className="skip-link" href="#content">{copy.skip}</a><SiteHeader />
    <main id="content" tabIndex={-1}>
      <section className="cover" aria-labelledby="home-title">
        <h1 id="home-title"><span>{copy.title}</span><br /><span>{copy.titleEnd}</span></h1>
        <p className="cover-intro">{copy.intro}</p>
        <nav className="contents" aria-labelledby="contents-title">
          <h2 id="contents-title">{copy.contents}</h2>
          <ol>{stories.map((story, index) => <li key={story.slug} data-slug={story.slug}>
            <a href={`#figure-${story.slug}`}>
              <img src={frameSrc(homeHref, story.slug, sequences[story.slug].frames - 1)} alt="" width={sequences[story.slug].width} height={sequences[story.slug].height} />
              <span className="contents-number">{copy.figure} {index + 1}</span>
              <span className="contents-title">{story.copy[locale].title}</span>
              <span className="contents-subject">{story.copy[locale].subject}</span>
            </a>
          </li>)}</ol>
        </nav>
      </section>
      <section className="plates" id="stories" aria-labelledby="collection-title">
        <header className="plates-heading"><h2 id="collection-title">{copy.collectionTitle}</h2><p>{copy.collectionNote}</p></header>
        {stories.map((story, index) => <Plate key={story.slug} story={story} locale={locale} index={index} />)}
      </section>
      <section className="reading" id="about" aria-labelledby="about-title">
        <h2 id="about-title">{copy.aboutTitle}</h2>
        <ol>{copy.steps.map(step => <li key={step}>{step}</li>)}</ol>
        <p>{copy.aboutText}</p>
      </section>
    </main>
    <footer className="site-footer"><p>{copy.footer}</p><a href="#content">{copy.top}</a></footer>
  </div>
}
