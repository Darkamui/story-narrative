import { useCallback, useEffect, useRef, useState } from 'react'
import { useMedia } from '../../hooks/useMedia'

type Options = {
  ids: readonly string[]
  /** Maps a location hash (current ids and any legacy fragments) to a beat index. */
  fromHash: (hash: string) => number
  /** Hashes this story owns. Other fragments (for example skip links) are left alone. */
  owns: (hash: string) => boolean
  /** Called whenever a beat is applied, after navigation, history or hash changes. */
  onBeat?: (index: number, previous: number) => void
}

export type Tour = ReturnType<typeof useTour>

/** Shared guided-tour state: hash-addressed beats, history, reading view, motion preference and renderer status. */
export function useTour({ ids, fromHash, owns, onBeat }: Options) {
  const [beat, setBeat] = useState(() => fromHash(window.location.hash))
  const [reading, setReading] = useState(false)
  const [inspect, setInspect] = useState(false)
  const [manualReduced, setManualReduced] = useState(false)
  const prefersReduced = useMedia('(prefers-reduced-motion: reduce)')
  const reduced = manualReduced || prefersReduced
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [moduleFailed, setModuleFailed] = useState(false)
  const beatRef = useRef(beat)
  const onBeatRef = useRef(onBeat)
  onBeatRef.current = onBeat
  const apply = useCallback((index: number) => {
    const previous = beatRef.current
    beatRef.current = index
    setBeat(index); setInspect(false)
    onBeatRef.current?.(index, previous)
  }, [])
  const go = useCallback((index: number) => {
    if (index < 0 || index >= ids.length) return
    window.history.pushState(null, '', `#${ids[index]}`)
    apply(index)
    document.getElementById('tour-title')?.focus({ preventScroll: true })
    if (window.matchMedia('(max-width: 760px)').matches) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [ids, apply])
  useEffect(() => {
    const sync = () => {
      const hash = window.location.hash.slice(1)
      if (!hash || owns(hash)) apply(fromHash(hash))
    }
    window.addEventListener('hashchange', sync); window.addEventListener('popstate', sync)
    return () => { window.removeEventListener('hashchange', sync); window.removeEventListener('popstate', sync) }
  }, [apply, fromHash, owns])
  const onReady = useCallback(() => setStatus('ready'), [])
  const onFailure = useCallback(() => setStatus('failed'), [])
  const onModuleFailure = useCallback(() => { setModuleFailed(true); setStatus('failed') }, [])
  useEffect(() => {
    if (status !== 'loading' || reading) return
    const timeout = window.setTimeout(onFailure, 30000)
    return () => clearTimeout(timeout)
  }, [status, reading, attempt, onFailure])
  const retry = () => {
    if (moduleFailed) { window.location.reload(); return }
    setStatus('loading'); setAttempt(value => value + 1)
  }
  const toggleReading = () => {
    setReading(value => !value); setStatus('loading'); setInspect(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  return {
    ids, beat, go, reading, toggleReading, inspect, setInspect, reduced, prefersReduced, manualReduced,
    toggleMotion: () => setManualReduced(value => !value), status, attempt, retry, onReady, onFailure, onModuleFailure,
  }
}
