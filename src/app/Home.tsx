import { useEffect } from 'react'
import { usePageMetadata } from '../hooks/usePageMetadata'
import { useLocale } from '../i18n/locale'
import '../styles/home.css'
import { Chapter } from './home/Chapter'
import { Hero } from './home/Hero'
import { SiteHeader } from './SiteHeader'
import { siteCopy } from './siteCopy'
import { stories } from './stories'

export default function Home() {
  const locale = useLocale()
  const copy = siteCopy[locale]
  usePageMetadata(copy.metaTitle, copy.metaDescription)
  // The page renders after the browser looks for the #fragment, so scroll to it once it exists.
  useEffect(() => { const id = decodeURIComponent(window.location.hash.slice(1)); if (id) document.getElementById(id)?.scrollIntoView() }, [])
  return <div className="site-page home">
    <a className="skip-link" href="#content">{copy.skip}</a><SiteHeader />
    <main id="content" tabIndex={-1}>
      <Hero locale={locale} />
      <section id="stories" aria-labelledby="collection-title">
        <header className="stories-heading"><h2 id="collection-title">{copy.collectionTitle}</h2><p>{copy.collectionNote}</p></header>
        {stories.map(story => <Chapter key={story.slug} story={story} locale={locale} />)}
      </section>
      <section className="about" id="about" aria-labelledby="about-title">
        <h2 id="about-title">{copy.aboutTitle}</h2>
        <div>{copy.aboutText.map(text => <p key={text}>{text}</p>)}</div>
      </section>
    </main>
    <footer className="site-footer">
      <p>{copy.credit} <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html">BodyParts3D</a>, © The Database Center for Life Science, {copy.licence} <a href="https://creativecommons.org/licenses/by/4.0/">CC Attribution 4.0 International</a>.</p>
      <a href="#content">{copy.top}</a>
    </footer>
  </div>
}
