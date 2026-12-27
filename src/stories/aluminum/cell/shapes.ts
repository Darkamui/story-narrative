import * as THREE from 'three'
import type { Vec3 } from './layout'

const first = -7.225, pitch = .85, slots = 18
/** True where an anode passes through the crust, with `grow` widening the opening. */
function inSocket(x: number, z: number, grow = 0) {
  const slot = Math.round((x - first) / pitch)
  return slot >= 0 && slot < slots && Math.abs(x - first - slot * pitch) <= .372 + grow && Math.abs(Math.abs(z) - 1.05) <= .828
}
function solid(position: number[]) {
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from(position), 3))
  g.computeVertexNormals(); g.computeBoundingBox()
  return g
}
const face = (out: number[], a: Vec3, b: Vec3, c: Vec3, d: Vec3) => { out.push(...a, ...b, ...c, ...a, ...c, ...d) }

/** The bath as one solid pool. The anodes simply stand in it, so a raised anode leaves liquid behind rather than a hole. */
export function pool() {
  const top = [7.801, 2.026], bottom = [7.693, 1.918], out: number[] = []
  const at = (x: number, y: number, z: number): Vec3 => { const s = y > 0 ? top : bottom; return [x * s[0], y * .099, z * s[1]] }
  face(out, at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1)); face(out, at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1), at(-1, -1, 1))
  face(out, at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)); face(out, at(1, -1, -1), at(-1, -1, -1), at(-1, 1, -1), at(1, 1, -1))
  face(out, at(1, -1, 1), at(1, -1, -1), at(1, 1, -1), at(1, 1, 1)); face(out, at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1))
  return solid(out)
}

/** The frozen layer that bridges the gaps between the anodes, as one closed solid so that a cut through it looks solid. */
export function crustBody() {
  const xs: number[] = [-7.74], half = [-2.1, -1.99, -1.878, ...Array.from({ length: 14 }, (_, i) => -1.76 + i * .11), -.222, -.11]
  const zs = [...half, 0, ...half.map(z => -z).reverse()], out: number[] = []
  for (let slot = 0; slot < slots; slot++) for (const x of [-.372, -.25, -.12, 0, .12, .25, .372]) xs.push(first + slot * pitch + x)
  xs.push(7.74)
  const filled = (i: number, j: number) => i >= 0 && j >= 0 && i < xs.length - 1 && j < zs.length - 1 && !inSocket((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)
  const wave = (x: number, z: number) => Math.sin(x * 9.1 + z * 4.7) * .5 + Math.sin(x * 23.3 - z * 17.9) * .3 + Math.sin(z * 31.7 + x * 5.1) * .2
  const at = (i: number, j: number, up: boolean): Vec3 => [xs[i], up ? .066 + wave(xs[i], zs[j]) * .012 : -.055 + wave(xs[i] + 3, zs[j]) * .024, zs[j]]
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    if (!filled(i, j)) continue
    const k = i + 1, l = j + 1
    face(out, at(i, l, true), at(k, l, true), at(k, j, true), at(i, j, true)); face(out, at(i, j, false), at(k, j, false), at(k, l, false), at(i, l, false))
    if (!filled(i, l)) face(out, at(i, l, false), at(k, l, false), at(k, l, true), at(i, l, true))
    if (!filled(i, j - 1)) face(out, at(k, j, false), at(i, j, false), at(i, j, true), at(k, j, true))
    if (!filled(k, j)) face(out, at(k, l, false), at(k, j, false), at(k, j, true), at(k, l, true))
    if (!filled(i - 1, j)) face(out, at(i, j, false), at(i, l, false), at(i, l, true), at(i, j, true))
  }
  return solid(out)
}

/** Opens the scanned crust surface where each anode passes through it. */
export function openSockets(g: THREE.BufferGeometry, at: Vec3) {
  const position = g.getAttribute('position'), index = g.getIndex()!, keep: number[] = []
  for (let i = 0; i < index.count; i += 3) {
    const corner = [index.getX(i), index.getX(i + 1), index.getX(i + 2)], mean = (get: (k: number) => number) => corner.reduce((sum, k) => sum + get(k), 0) / 3
    const x = mean(k => position.getX(k)) + at[0], y = mean(k => position.getY(k)) + at[1], z = mean(k => position.getZ(k)) + at[2]
    if (!inSocket(x, z, .003) || y > 1.57) keep.push(...corner)
  }
  g.setIndex(keep)
}
