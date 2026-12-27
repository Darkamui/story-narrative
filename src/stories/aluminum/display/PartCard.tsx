import { useEffect, useRef, type ReactNode } from 'react'
import type { CellEngine } from '../cell/engine'
import { itemById } from '../cell/equipment'
import { kindById } from '../cell/kinds'
import { assemblies } from '../data/assemblies'
import { useTranslation } from '../i18n/locale'
import { Icon } from '../../../ui/model/Icon'
import { countOf } from './parts'

type Props = { id: string; engine: CellEngine | null; onClose: () => void; focus: boolean; children?: ReactNode }

/** What one component is, what it is made of and how large it is in this model. */
export function PartCard({ id, engine, onClose, focus, children }: Props) {
  const { t, locale } = useTranslation()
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
  const item = itemById(id), kind = kindById.get(id)
  if (!item) return null
  const assembly = kind && assemblies.find(entry => entry.id === kind.family)
  const count = kind && engine && countOf(kind, engine.parts), size = kind && engine?.sizeOf(id)
  const metres = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 2, minimumFractionDigits: 2 })
  return <section className="cell-card" aria-label={t('Part details')} data-part={id} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }}>
    <button className="cell-card-close" aria-label={t('Close part details')} title={t('Close part details')} onClick={onClose}><Icon name="close" /></button>
    <h2 ref={heading} tabIndex={-1}>{t(item.name)}</h2>
    <p>{t(item.note)}</p>
    <dl>
      <div><dt>{t('Material')}</dt><dd>{t(item.material)}</dd></div>
      {assembly && <div><dt>{t('Assembly')}</dt><dd>{t(assembly.name)}</dd></div>}
      {count && <div><dt>{t('In the cell')}</dt><dd>{count === 1 ? t('One piece') : t('{count} pieces', { count })}</dd></div>}
      {size && <div><dt>{t('Size of the largest piece')}</dt><dd>{size.map(metres).join(' × ')} m</dd></div>}
    </dl>
    {assembly?.evidence === 'assumed' && <p className="cell-card-remark">{t('Geometry: project assumption')}</p>}
    {children && <div className="cell-card-actions">{children}</div>}
  </section>
}
