import { useEffect, useRef, type RefObject } from 'react'

type Point = { x: number; y: number }
/** The mouse, in window pixels. A finger scrolls instead of pointing, so touch leaves it empty. */
let pointer: Point | null = null

export type Moment = {
  /** How far the page has scrolled through the scene while its stage stays in place, 0 to 1. */
  progress: number
  /** How far the scene has risen into the window, 0 to 1. */
  arrived: number
  /** The mouse across the stage, from -1 to 1 with y upwards, or null without one. */
  at: Point | null
}

const clamp = (value: number) => Math.max(0, Math.min(1, value))
export const ramp = (value: number, from: number, to: number) => clamp((value - from) / (to - from))

/** Reports scrolling and pointing for a scene, at most once per frame, while any of it is on screen. */
export function useScene(scene: RefObject<HTMLElement | null>, active: boolean, onMove: (moment: Moment) => void) {
  const report = useRef(onMove)
  useEffect(() => { report.current = onMove })
  useEffect(() => {
    const node = scene.current
    if (!node || !active) return
    let request = 0, seen = false
    const frame = () => {
      request = 0
      const rect = node.getBoundingClientRect(), height = window.innerHeight
      // The stage sticks to the window until the scene runs out.
      const top = Math.max(rect.top, Math.min(0, rect.bottom - height))
      report.current({
        progress: clamp(-rect.top / Math.max(1, rect.height - height)), arrived: clamp((height - rect.top) / height),
        at: pointer && { x: (pointer.x - rect.left) / rect.width * 2 - 1, y: 1 - (pointer.y - top) / height * 2 },
      })
    }
    const ask = () => { if (seen && !request) request = requestAnimationFrame(frame) }
    const move = (event: PointerEvent) => { if (event.pointerType === 'mouse') { pointer = { x: event.clientX, y: event.clientY }; ask() } }
    const leave = () => { pointer = null; ask() }
    const observer = new IntersectionObserver(entries => { seen = entries[entries.length - 1].isIntersecting; ask() })
    observer.observe(node)
    window.addEventListener('scroll', ask, { passive: true })
    window.addEventListener('resize', ask)
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      observer.disconnect(); cancelAnimationFrame(request)
      window.removeEventListener('scroll', ask); window.removeEventListener('resize', ask); window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [scene, active])
}

let answer: boolean | undefined
/** Whether a graphics processor can draw the models here. Without one, or when the visitor saves data, the page keeps its pictures. */
export function drawsLive() {
  if (answer !== undefined) return answer
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return answer = false
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return answer = false
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  answer = !/swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return answer
}

/** A canvas made for one engine and thrown away with it. */
export function addCanvas(host: HTMLElement) {
  const canvas = document.createElement('canvas')
  host.append(canvas)
  return canvas
}
