import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { LanguageToggle } from '../../../ui/LanguageToggle'
import type { CellEngine } from '../cell/engine'
import { kindById, kinds, kindsOf } from '../cell/kinds'
import type { Axis } from '../cell/views'
import { assemblies } from '../data/assemblies'
import { useTranslation } from '../i18n/locale'
import { cutStart, presets, type Backdrop, type FreeSettings } from './free'
import { Icon } from '../../../ui/model/Icon'
import { PartCard } from './PartCard'
import { countOf } from './parts'
import { turn } from '../../../ui/model/turn'

export type Selected = { id: string; part?: string }
export type PartState = { selected: Selected | null; alone: string | null }
type Props = {
  engine: CellEngine | null
  settings: FreeSettings; onSettings: (update: (old: FreeSettings) => FreeSettings) => void
  selected: Selected | null; alone: string | null; onPart: (update: PartState | ((old: PartState) => PartState)) => void
  hovered: string | null; onHover: (id: string | null) => void
  blueprint: boolean; onBlueprint: (on: boolean) => void
  moved: boolean; reduced: boolean; mobile: boolean
  onFrame: (node: HTMLElement | null) => void; onClose: () => void
}
const axes: { id: Axis | null; name: string }[] = [{ id: null, name: 'Off' }, { id: 'x', name: 'Across' }, { id: 'z', name: 'Along' }, { id: 'y', name: 'Level' }]
const backdrops: { id: Backdrop; name: string }[] = [{ id: 'studio', name: 'Studio' }, { id: 'dark', name: 'Dark' }, { id: 'hall', name: 'Plant hall' }]
const sides = [{ name: 'Corner', az: -34, el: 15 }, { name: 'Front', az: 0, el: 4 }, { name: 'End', az: 90, el: 4 }, { name: 'Top', az: 0, el: 86 }]
/** The hall only fits the assembled cell seen from the front; anything else goes back to the studio. */
const leaveHall = (backdrop: Backdrop, leave: boolean): Backdrop => leave && backdrop === 'hall' ? 'studio' : backdrop
const simple = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const nothing: PartState = { selected: null, alone: null }

function Slider({ name, value, onChange }: { name: string; value: number; onChange: (value: number) => void }) {
  return <label className="free-slider"><span>{name}</span><input type="range" min="0" max="1" step="0.005" value={value} aria-valuetext={`${Math.round(value * 100)} %`}
    style={{ '--at': value } as CSSProperties} onChange={event => onChange(Number(event.target.value))} /></label>
}
function Eye({ name, hidden, onToggle }: { name: string; hidden: boolean; onToggle: () => void }) {
  const { t } = useTranslation(), label = hidden ? t('Show {name}', { name }) : t('Hide {name}', { name })
  return <button className="free-eye" aria-label={label} title={label} onClick={onToggle}><Icon name={hidden ? 'hidden' : 'eye'} /></button>
}

/** Controls of the full-screen page: the whole cell to explode, cut, hide and read about, part by part. */
export function FreeView({ engine, settings, onSettings, selected, alone, onPart, hovered, onHover, blueprint, onBlueprint, moved, reduced, mobile, onFrame, onClose }: Props) {
  const { t } = useTranslation()
  const [find, setFind] = useState(''), [sheet, setSheet] = useState<'parts' | 'tools' | null>(null)
  const [full, setFull] = useState(() => document.fullscreenElement !== null)
  const partsButton = useRef<HTMLButtonElement>(null), toolsButton = useRef<HTMLButtonElement>(null)
  const { explode, cut, cutAt, lift, hidden, backdrop } = settings
  const set = (next: Partial<FreeSettings>) => onSettings(old => ({ ...old, ...next }))

  // The cell grows as it comes apart, so the camera follows once the slider rests.
  useEffect(() => {
    if (!engine) return
    const id = window.setTimeout(() => engine.refit(), 250)
    return () => clearTimeout(id)
  }, [engine, explode])
  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', sync)
    return () => { document.removeEventListener('fullscreenchange', sync); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}) }
  }, [])

  // Brings the entry of a part picked on the model into the list's visible area.
  const listBox = useRef<HTMLDivElement>(null), selectedId = selected?.id
  useEffect(() => {
    if (selectedId) listBox.current?.querySelector(`[data-part="${selectedId}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [selectedId])

  const toggle = (ids: readonly string[], hide: boolean) => onSettings(old => {
    const next = new Set(old.hidden)
    for (const id of ids) if (hide) next.add(id); else next.delete(id)
    return { ...old, hidden: next }
  })
  const showAll = () => { set({ hidden: new Set() }); onPart(old => ({ ...old, alone: null })) }
  const choose = (id: string) => {
    if (hidden.has(id)) toggle([id], false)
    onPart(old => ({ selected: { id }, alone: old.alone === id ? id : null })); onHover(null); setSheet(null)
  }
  const openSheet = (name: 'parts' | 'tools') => { onPart(old => ({ ...old, selected: null })); setSheet(sheet === name ? null : name) }
  const closeSheet = () => { (sheet === 'tools' ? toolsButton : partsButton).current?.focus(); setSheet(null) }
  const closeCard = () => { onPart(nothing); document.getElementById('tour-title')?.focus({ preventScroll: true }) }
  const kind = selected && kindById.get(selected.id), several = !!kind && !!engine && (countOf(kind, engine.parts) ?? 0) > 1
  const word = simple(find.trim()), part = selected?.part, touched = hidden.size > 0 || alone !== null
  const found = assemblies.map(assembly => ({ assembly, list: kindsOf(assembly.id).filter(kind => simple(`${t(kind.name)} ${t(assembly.name)} ${t(kind.material)}`).includes(word)) })).filter(entry => entry.list.length)

  const partPanel = <section className="free-parts" id="free-parts" aria-label={t('All parts')} onKeyDown={event => { if (event.key === 'Escape' && mobile) closeSheet() }}>
    <div className="free-parts-top"><h2>{t('All parts')} <small>{kinds.length}</small></h2>
      {mobile && <button className="free-close" aria-label={t('Close')} onClick={closeSheet}><Icon name="close" /></button>}
      <input type="search" value={find} placeholder={t('Find a part')} aria-label={t('Find a part')} onChange={event => setFind(event.target.value)} />
      {touched && !mobile && <button className="free-all" onClick={showAll}>{t('Show everything')}</button>}</div>
    <div className="free-list" ref={listBox}>
      {found.length === 0 && <p role="status">{t('No part has that name.')}</p>}
      {found.map(({ assembly, list }) => { const ids = list.map(kind => kind.id), gone = ids.every(id => hidden.has(id)), name = t(assembly.name); return <section key={assembly.id} aria-label={name}>
        <h3>{name}<Eye name={name} hidden={gone} onToggle={() => toggle(ids, !gone)} /></h3>
        <ul>{list.map(kind => { const title = t(kind.name), off = hidden.has(kind.id); return <li key={kind.id} data-off={off || undefined}>
          <button data-part={kind.id} aria-pressed={selected?.id === kind.id} data-active={hovered === kind.id || undefined} onClick={() => choose(kind.id)}
            onPointerEnter={event => { if (event.pointerType === 'mouse') onHover(kind.id) }} onPointerLeave={() => onHover(null)} onFocus={() => onHover(kind.id)} onBlur={() => onHover(null)}>{title}</button>
          <Eye name={title} hidden={off} onToggle={() => toggle([kind.id], !off)} /></li> })}</ul>
      </section> })}
    </div>
  </section>

  const presetRow = <div className="free-group" role="group" aria-label={t('Start from')}><span>{t('Start from')}</span><div>
    {presets.map(preset => <button key={preset.id} onClick={() => { onSettings(old => ({ ...old, ...preset.settings, backdrop: leaveHall(old.backdrop, preset.settings.explode > 0) })); onPart(nothing); engine?.resetCamera(); setSheet(null) }}>{t(preset.name)}</button>)}</div></div>
  const section = <div className="free-group" role="group" aria-label={t('Section')}><span>{t('Section')}</span><div>
    {axes.map(axis => <button key={axis.name} aria-pressed={cut === axis.id} onClick={() => set(axis.id ? { cut: axis.id, cutAt: cutStart[axis.id] } : { cut: null })}>{t(axis.name)}</button>)}</div></div>
  const sideRow = <div className="free-group" role="group" aria-label={t('Look from')}><span>{t('Look from')}</span><div>
    {sides.map(side => <button key={side.name} disabled={!engine} onClick={() => { set({ backdrop: leaveHall(backdrop, side.name === 'End' || side.name === 'Top') }); engine?.face(side.az, side.el); setSheet(null) }}>{t(side.name)}</button>)}</div></div>
  const backdropRow = <div className="free-group" role="group" aria-label={t('Background')}><span>{t('Background')}</span><div>
    {backdrops.map(item => <button key={item.id} aria-pressed={backdrop === item.id} onClick={() => set(item.id === 'hall' ? { backdrop: 'hall', explode: 0 } : { backdrop: item.id })}>{t(item.name)}</button>)}</div></div>
  const explodeSlider = <Slider name={t('Explode')} value={explode} onChange={value => set({ explode: value, backdrop: leaveHall(backdrop, value > 0) })} />
  const liftSlider = <Slider name={t('Raise the anodes')} value={lift} onChange={value => set({ lift: value })} />
  const cutSlider = cut && <Slider name={t('Position of the cut')} value={cutAt} onChange={value => set({ cutAt: value })} />

  return <>
    <div className="cell-frame" ref={onFrame} />
    <header className="free-top">
      <button className="free-back" onClick={onClose}><Icon name="back" /><span>{t('Back to the story')}</span></button>
      <h1 id="tour-title" tabIndex={-1}>{t('Free view')}</h1>
      <div className="free-top-tools">
        <LanguageToggle />
        <button aria-pressed={blueprint} onClick={() => onBlueprint(!blueprint)}><Icon name="blueprint" /><span>{t('Blueprint')}</span></button>
        {document.fullscreenEnabled && <button aria-label={t(full ? 'Leave full screen' : 'Full screen')} title={t(full ? 'Leave full screen' : 'Full screen')}
          onClick={() => { void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}) }}><Icon name={full ? 'shrink' : 'full'} /></button>}
      </div>
    </header>
    {!mobile && partPanel}
    <div className="cell-tools free-zoom" role="group" aria-label={t('Model tools')}>
      <button aria-label={t('Zoom in')} title={t('Zoom in')} disabled={!engine} onClick={() => engine && turn(engine, 0, 0, .8, reduced)}><Icon name="plus" /></button>
      <button aria-label={t('Zoom out')} title={t('Zoom out')} disabled={!engine} onClick={() => engine && turn(engine, 0, 0, 1.25, reduced)}><Icon name="minus" /></button>
      <button aria-label={t('Reset the view')} title={t('Reset the view')} disabled={!engine || !moved} onClick={() => engine?.resetCamera()}><Icon name="reset" /></button>
    </div>
    <section className="free-dock" aria-label={t('Tools')}>
      {mobile ? <>
        {explodeSlider}
        <div className="free-openers">
          <button ref={partsButton} aria-expanded={sheet === 'parts'} onClick={() => openSheet('parts')}>{t('All parts')}</button>
          <button ref={toolsButton} aria-expanded={sheet === 'tools'} onClick={() => openSheet('tools')}>{t('Tools')}</button>
          {touched && <button onClick={showAll}>{t('Show everything')}</button>}
        </div>
      </> : <>
        <div className="free-row">{presetRow}{sideRow}</div>
        <div className="free-row">{explodeSlider}{liftSlider}</div>
        <div className="free-row">{section}{cutSlider}{backdropRow}</div>
      </>}
    </section>
    {mobile && sheet === 'parts' && partPanel}
    {mobile && sheet === 'tools' && <section className="free-tools" aria-label={t('Tools')} onKeyDown={event => { if (event.key === 'Escape') closeSheet() }}>
      <button className="free-close" aria-label={t('Close')} onClick={closeSheet}><Icon name="close" /></button>
      {presetRow}{section}{cutSlider}{liftSlider}{sideRow}{backdropRow}
    </section>}
    {selected && sheet === null && <aside className="cell-side free-side" aria-label={t('Part details')} data-card><PartCard id={selected.id} engine={engine} focus onClose={closeCard}>
      <button aria-pressed={alone === selected.id} onClick={() => onPart(old => ({ ...old, alone: old.alone === selected.id ? null : selected.id }))}>{t(alone === selected.id ? 'Show the others again' : 'Show alone')}</button>
      {part && several && <button onClick={() => { toggle([part], true); onPart(old => ({ ...old, selected: null })) }}>{t('Hide this one')}</button>}
      <button onClick={() => { toggle([selected.id], true); onPart(nothing) }}>{t(several ? 'Hide them all' : 'Hide this one')}</button>
    </PartCard></aside>}
  </>
}
