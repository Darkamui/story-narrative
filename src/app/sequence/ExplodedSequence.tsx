import { useEffect, useRef, useState } from 'react'
import { homeHref } from '../stories'
import { frameSrc, sequences } from './sequences'

type Props = { slug: string; progress: number; alt: string; className?: string; eager?: boolean }

const clamp = (value: number) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))

/** Shows one frame of a pre-rendered explode sequence. Frames load only when the image nears the viewport. */
export function ExplodedSequence({ slug, progress, alt, className, eager = false }: Props) {
  const sequence = sequences[slug]
  const image = useRef<HTMLImageElement>(null)
  const cache = useRef<HTMLImageElement[]>([])
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const element = image.current
    if (!element || !sequence) return
    let cancelled = false
    const load = () => {
      cache.current = Array.from({ length: sequence.frames }, (_, index) => {
        const frame = new Image()
        frame.decoding = 'async'
        frame.src = frameSrc(homeHref, slug, index)
        return frame
      })
      Promise.all(cache.current.map(frame => frame.decode().catch(() => undefined))).then(() => { if (!cancelled) setReady(true) })
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      observer.disconnect(); load()
    }, { rootMargin: '800px 0px' })
    observer.observe(element)
    return () => { cancelled = true; observer.disconnect() }
  }, [slug, sequence])
  if (!sequence) return null
  const frame = ready ? Math.round(clamp(progress) * (sequence.frames - 1)) : 0
  return <img ref={image} className={className} src={frameSrc(homeHref, slug, frame)} alt={alt} width={sequence.width} height={sequence.height} fetchPriority={eager ? 'high' : 'auto'} draggable={false} />
}
