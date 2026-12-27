import { useEffect, useRef, type ReactNode } from 'react'
import type { ModelEngine } from './engine'
import { Icon } from './Icon'
import { countOf, kindOf, useStory } from './story'

type Props = { id: string; engine: ModelEngine | null; onClose: () => void; focus: boolean; children?: ReactNode }

/** What one component is, what it is made of and how large it is in this model. */
export function PartCard({ id, engine, onClose, focus, children }: Props) {
  const { story, t, locale } = useStory()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (focus) heading.current?.focus({ preventScroll: true }) }, [id, focus])
  // Safari does not focus a button that is clicked, so Escape may arrive with nothing focused at all.
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented && (!document.activeElement || document.activeElement === document.body)) close.current() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const kind = kindOf(story, id)
  if (!kind) return null
  const assembly = story.product.families.find(entry => entry.id === kind.family)
  const count = engine && countOf(story, kind, engine.parts), size = engine?.sizeOf(id)
  // Small pieces read better in millimetres.
  const small = !!size && Math.max(...size) < 10, length = (value: number) => (small ? value * 10 : value).toLocaleString(locale, { maximumFractionDigits: 1 })
  return <section className="cell-card" aria-label={t('Part details')} data-part={id} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }}>
    <button className="cell-card-close" aria-label={t('Close part details')} title={t('Close part details')} onClick={onClose}><Icon name="close" /></button>
    <h2 ref={heading} tabIndex={-1}>{t(kind.name)}</h2>
    <p>{t(kind.note)}</p>
    <dl>
      <div><dt>{t('Material')}</dt><dd>{t(kind.material)}</dd></div>
      {assembly && <div><dt>{t('Assembly')}</dt><dd>{t(assembly.name)}</dd></div>}
      {count && <div><dt>{t('In the model')}</dt><dd>{count === 1 ? t('One piece') : t('{count} pieces', { count })}</dd></div>}
      {size && <div><dt>{t('Size of the largest piece')}</dt><dd>{size.map(length).join(' × ')} {small ? 'mm' : 'cm'}</dd></div>}
    </dl>
    {story.assumed?.includes(id) && <p className="cell-card-remark">{t('Shape or position estimated for this model')}</p>}
    {children && <div className="cell-card-actions">{children}</div>}
  </section>
}
