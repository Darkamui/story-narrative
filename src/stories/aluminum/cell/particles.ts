import * as THREE from 'three'
import type { Vec3 } from './layout'
import type { Stream, StreamKind } from './views'

type Look = { color: [number, number, number]; alpha: number; shape: 0 | 1 | 2 | 3; glow?: number }
/** shape: 0 shaded grain, 1 hollow bubble, 2 soft puff, 3 arrow */
const looks: Record<StreamKind, Look> = {
  alumina: { color: [.96, .95, .92], alpha: 1, shape: 0 },
  bubble: { color: [1, .86, .68], alpha: .85, shape: 1 },
  oxide: { color: [.35, .75, 1], alpha: 1, shape: 0, glow: .5 },
  metal: { color: [.93, .95, 1], alpha: 1, shape: 0, glow: .35 },
  charge: { color: [1, .74, .2], alpha: 1, shape: 3, glow: 1.6 },
  heat: { color: [1, .42, .1], alpha: .95, shape: 3, glow: 1.3 },
  air: { color: [.72, .84, 1], alpha: .22, shape: 2 },
  solute: { color: [1, .9, .7], alpha: .85, shape: 0, glow: .7 },
}
export const maxParticles = 1400
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

/** Position along a polyline at `t` from 0 to 1, by length. Exported for the tests. */
export function alongPath(path: readonly Vec3[], t: number, out: Vec3 = [0, 0, 0], direction?: Vec3): Vec3 {
  let total = 0
  for (let i = 1; i < path.length; i++) total += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2])
  let left = Math.max(0, Math.min(1, t)) * total
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    if (left <= length || i === path.length - 1) {
      const k = length ? Math.min(1, left / length) : 0
      for (const c of [0, 1, 2] as const) { out[c] = a[c] + (b[c] - a[c]) * k; if (direction) direction[c] = length ? (b[c] - a[c]) / length : 0 }
      return out
    }
    left -= length
  }
  return out
}

export class Particles {
  readonly mesh: THREE.Mesh
  private place = new THREE.InstancedBufferAttribute(new Float32Array(maxParticles * 4), 4)
  private tint = new THREE.InstancedBufferAttribute(new Float32Array(maxParticles * 4), 4)
  private heading = new THREE.InstancedBufferAttribute(new Float32Array(maxParticles * 4), 4)
  private geometry = new THREE.InstancedBufferGeometry()
  constructor() {
    this.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
    this.geometry.setIndex([0, 1, 2, 0, 2, 3])
    for (const [name, attribute] of [['iPlace', this.place], ['iTint', this.tint], ['iHeading', this.heading]] as const) { attribute.setUsage(THREE.DynamicDrawUsage); this.geometry.setAttribute(name, attribute) }
    this.geometry.instanceCount = 0
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */`
        attribute vec4 iPlace, iTint, iHeading; varying vec2 vUv; varying vec4 vTint; varying float vShape; varying float vGlow;
        void main() {
          vUv = position.xy; vTint = iTint; vShape = mod( iHeading.w, 10.0 ); vGlow = floor( iHeading.w / 10.0 ) / 10.0;
          vec4 mv = modelViewMatrix * vec4( iPlace.xyz, 1.0 ); vec2 q = position.xy;
          if ( vShape > 2.5 ) { vec2 d = ( modelViewMatrix * vec4( iHeading.xyz, 0.0 ) ).xy; float l = length( d ); d = l > 0.05 ? d / l : vec2( 0, 1 ); q = d * q.y * 1.25 + vec2( - d.y, d.x ) * q.x; }
          mv.xy += q * iPlace.w; gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vUv; varying vec4 vTint; varying float vShape; varying float vGlow;
        void main() {
          float r = length( vUv ), w = fwidth( r ), a = 1.0 - smoothstep( 1.0 - w * 1.5, 1.0, r ); vec3 c = vTint.rgb;
          if ( vShape < 0.5 ) { vec3 n = vec3( vUv, sqrt( max( 0.0, 1.0 - r * r ) ) ); c *= 0.30 + 0.85 * max( 0.0, dot( n, normalize( vec3( -0.45, 0.75, 0.55 ) ) ) ) + vGlow; }
          else if ( vShape < 1.5 ) { float rim = smoothstep( 0.55, 0.97, r ); vec2 g = vUv - vec2( -0.35, 0.4 ); c = c * ( 0.55 + rim * 0.9 ) + exp( - dot( g, g ) * 16.0 ) * 1.6; a *= 0.24 + 0.72 * rim + exp( - dot( g, g ) * 16.0 ); }
          else if ( vShape < 2.5 ) { a = pow( max( 0.0, 1.0 - r ), 1.6 ); }
          else { float y = vUv.y, x = abs( vUv.x ), f = max( fwidth( vUv.y ), 0.02 ); float head = smoothstep( f, - f, x - ( 0.92 - y ) * 0.62 ) * smoothstep( - f, f, y - 0.02 ); float tail = smoothstep( f, - f, x - 0.17 ) * smoothstep( - f, f, y + 0.9 ) * smoothstep( f, - f, y - 0.05 ); a = max( head, tail ); c *= 1.0 + vGlow; }
          a = clamp( a, 0.0, 1.0 ) * vTint.a; if ( a < 0.004 ) discard; gl_FragColor = vec4( c, a );
        }`,
    })
    this.mesh = new THREE.Mesh(this.geometry, material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 70
  }
  /** The state depends only on the streams and the time, so a paused scene always looks the same. */
  update(streams: readonly Stream[], time: number, strength: number) {
    let n = 0
    const at: Vec3 = [0, 0, 0], heading: Vec3 = [0, 1, 0]
    streams.forEach((stream, s) => {
      const look = looks[stream.kind], amount = (stream.amount ?? 1) * strength
      if (amount <= .01) return
      let length = 0
      for (let i = 1; i < stream.path.length; i++) length += Math.hypot(...stream.path[i].map((v, c) => v - stream.path[i - 1][c]) as Vec3)
      for (let i = 0; i < stream.count && n < maxParticles; i++) {
        const seed = s * 97 + i, start = hash(seed), t = (start + time * stream.speed / Math.max(.05, length)) % 1
        if (hash(seed + 5.5) > amount) continue
        alongPath(stream.path, t, at, heading)
        const a = hash(seed + 1.3) * Math.PI * 2, r = Math.sqrt(hash(seed + 2.7)) * stream.spread
        // Grains spread across the direction of travel; wide, flat streams stay in the plane they travel through.
        const up = Math.abs(heading[1]) > .7, wobble = stream.kind === 'air' ? Math.sin(time * .7 + seed) * .1 : 0
        const x = at[0] + (up ? Math.cos(a) * r : 0) + wobble, y = at[1] + (up ? 0 : Math.sin(a) * r * .7), z = at[2] + (up ? Math.sin(a) * r * (stream.spread > .3 ? .08 : 1) : Math.cos(a) * r * .6)
        const ends = Math.min(1, t * 9, (1 - t) * 9), shrink = stream.fade ? 1 - stream.fade * t : 1, size = stream.size * (.65 + .7 * hash(seed + 3.1)) * shrink * (look.shape === 2 ? 1 + 2.4 * t : 1)
        this.place.setXYZW(n, x, y, z, size)
        this.tint.setXYZW(n, ...look.color, look.alpha * ends)
        this.heading.setXYZW(n, heading[0], heading[1], heading[2], look.shape + 10 * Math.round((look.glow ?? 0) * 10))
        n++
      }
    })
    this.geometry.instanceCount = n
    this.mesh.visible = n > 0
    this.place.needsUpdate = this.tint.needsUpdate = this.heading.needsUpdate = true
  }
  dispose() { this.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
