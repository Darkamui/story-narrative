import { itemOf, posterOf, twoDigits, useStory, type Source } from './story'

export function SourceLinks({ sources }: { sources: readonly Source[] }) {
  const { t } = useStory()
  return <>{sources.map(({ title, url }) => url
    ? <a key={url + title} href={url} target="_blank" rel="noreferrer">{t(title)} ↗</a>
    : <span className="tour-source" key={title}>{t(title)}</span>)}</>
}

/** The complete story as a page of text and still pictures. Loads no renderer. */
export function Reading({ onBack }: { onBack: () => void }) {
  const { story, t, locale } = useStory(), copy = story.copy[locale], { Table } = story
  return <main className="tour-reading cell-reading">
    <h1 id="tour-title" tabIndex={-1}>{copy.reading}</h1>
    <p>{copy.note}</p>
    <button className="tour-reading-return" onClick={onBack}>{t('Return to the model')} →</button>
    {copy.beats.map((beat, index) => <section key={story.ids[index]}>
      <div>
        <p className="tour-eyebrow"><b>{twoDigits(index + 1)}</b>{beat.label}</p><h2>{beat.title}</h2>
        <p>{beat.body}</p><p>{beat.look}</p><p>{beat.detail}</p>
        {Table && <Table index={index} />}
        <details className="cell-reading-parts"><summary>{t('Parts in this view')}</summary><dl>
          {story.views[index].parts.map(id => { const item = itemOf(story, id); return item && <div key={id}><dt>{t(item.name)}<small>{t(item.material)}</small></dt><dd>{t(item.note)}</dd></div> })}
        </dl></details>
        <SourceLinks sources={story.sources[index]} />
      </div>
      <img src={posterOf(story, index)} width={960} height={600} loading="lazy" alt={`${copy.stage} — ${beat.label}`} />
    </section>)}
  </main>
}
