/** The part of a model engine that moves the camera. */
type Turning = { readonly course: number; nudge: (az: number, el: number, zoom: number) => void }

/** Turns, tilts or zooms in a short glide, or at once when motion is reduced. */
export function turn(engine: Turning, az: number, el: number, zoom: number, reduced: boolean) {
  if (reduced) { engine.nudge(az, el, zoom); return }
  const count = 10, course = engine.course
  let left = count
  const step = () => { if (engine.course !== course) return; engine.nudge(az / count, el / count, zoom ** (1 / count)); if (--left > 0) requestAnimationFrame(step) }
  step()
}
