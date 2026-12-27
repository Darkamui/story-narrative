import * as THREE from 'three'
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js'
import { Pace, type Settings } from './pace'

const vertex = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }'
/** AgX with a little extra contrast in log space, matching the look the model was finished in. */
const agx = THREE.ShaderChunk.tonemapping_pars_fragment.replace('color = agxDefaultContrastApprox( color );', 'color = clamp( ( color - 0.4 ) * 1.1 + 0.4, 0.0, 1.0 );\n\tcolor = agxDefaultContrastApprox( color );')

const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines = {}) => new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending })

const occlusion = /* glsl */`
uniform sampler2D tDepth; uniform mat4 uInverse; uniform mat4 uProject; uniform vec2 uSize; uniform float uRadius; varying vec2 vUv;
vec3 at( vec2 uv ) { vec4 p = uInverse * vec4( vec3( uv, texture2D( tDepth, uv ).r ) * 2.0 - 1.0, 1.0 ); return p.xyz / p.w; }
void main() {
  float d = texture2D( tDepth, vUv ).r;
  if ( d >= 1.0 ) { gl_FragColor = vec4( 1.0 ); return; }
  vec2 e = 1.0 / uSize; vec3 p = at( vUv );
  vec3 r = at( vUv + vec2( e.x, 0.0 ) ) - p, l = p - at( vUv - vec2( e.x, 0.0 ) ), u = at( vUv + vec2( 0.0, e.y ) ) - p, b = p - at( vUv - vec2( 0.0, e.y ) );
  vec3 n = normalize( cross( abs( r.z ) < abs( l.z ) ? r : l, abs( u.z ) < abs( b.z ) ? u : b ) );
  float turn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.28318, sum = 0.0;
  float reach = clamp( uRadius * uProject[1][1] / - p.z * 0.5, 0.004, 0.16 ); vec2 aspect = vec2( uSize.y / uSize.x, 1.0 );
  for ( int i = 0; i < 14; i ++ ) {
    float k = ( float( i ) + 0.5 ) / 14.0, a = float( i ) * 2.399963 + turn;
    vec3 v = at( vUv + vec2( cos( a ), sin( a ) ) * aspect * reach * k ) - p; float q = dot( v, v );
    sum += max( 0.0, dot( v, n ) - 0.004 - 0.0012 * - p.z ) / ( q + 0.0004 ) * sqrt( q ) * smoothstep( uRadius * uRadius * 1.6, 0.0, q );
  }
  gl_FragColor = vec4( vec3( clamp( 1.0 - sum / 14.0 * 1.9, 0.0, 1.0 ) ), 1.0 );
}`
const blurAo = /* glsl */`
uniform sampler2D tMap, tDepth; uniform vec2 uStep; uniform mat4 uInverse; varying vec2 vUv;
float z( vec2 uv ) { float d = texture2D( tDepth, uv ).r * 2.0 - 1.0; return - ( uInverse[2][2] * d + uInverse[3][2] ) / ( uInverse[2][3] * d + uInverse[3][3] ); }
void main() {
  float c = z( vUv ), s = 0.0, w = 0.0;
  for ( int i = -3; i <= 3; i ++ ) { vec2 uv = vUv + uStep * float( i ); float k = exp( - float( i * i ) * 0.16 ) * exp( - abs( z( uv ) - c ) / ( 0.012 * abs( c ) + 0.01 ) ); s += texture2D( tMap, uv ).r * k; w += k; }
  gl_FragColor = vec4( vec3( s / max( w, 1e-4 ) ), 1.0 );
}`
const shrink = /* glsl */`
uniform sampler2D tMap; uniform vec2 uStep; uniform float uFirst; varying vec2 vUv;
vec3 pick( vec2 o ) { vec3 c = texture2D( tMap, vUv + o * uStep ).rgb; if ( uFirst > 0.5 ) { c = min( c, vec3( 12.0 ) ); float l = max( c.r, max( c.g, c.b ) ); c *= smoothstep( 0.9, 2.2, l ); } return c; }
void main() { gl_FragColor = vec4( pick( vec2( 0 ) ) * 0.25 + ( pick( vec2( 1, 1 ) ) + pick( vec2( -1, 1 ) ) + pick( vec2( 1, -1 ) ) + pick( vec2( -1, -1 ) ) ) * 0.125
  + ( pick( vec2( 2, 0 ) ) + pick( vec2( -2, 0 ) ) + pick( vec2( 0, 2 ) ) + pick( vec2( 0, -2 ) ) ) * 0.0625, 1.0 ); }`
const grow = /* glsl */`
uniform sampler2D tMap, tAdd; uniform vec2 uStep; varying vec2 vUv;
vec3 pick( vec2 o ) { return texture2D( tMap, vUv + o * uStep ).rgb; }
void main() { gl_FragColor = vec4( texture2D( tAdd, vUv ).rgb + 0.8 * ( pick( vec2( 0 ) ) * 0.25 + ( pick( vec2( 1, 0 ) ) + pick( vec2( -1, 0 ) ) + pick( vec2( 0, 1 ) ) + pick( vec2( 0, -1 ) ) ) * 0.125 + ( pick( vec2( 1, 1 ) ) + pick( vec2( -1, 1 ) ) + pick( vec2( 1, -1 ) ) + pick( vec2( -1, -1 ) ) ) * 0.0625 ), 1.0 ); }`

const composite = /* glsl */`
#include <common>
${agx}
uniform sampler2D tMap, tAo, tBloom, tId, tNormal; uniform vec2 uSize; uniform vec3 uTop, uBottom, uLine; uniform vec2 uFocus; uniform vec3 uSweep; uniform float uAo, uBloom, uOutline, uBlueprint, uDpr, uWeight; varying vec2 vUv;
vec3 encode( vec3 c ) { return mix( c * 12.92, 1.055 * pow( max( c, vec3( 1e-6 ) ), vec3( 0.41666 ) ) - 0.055, step( 0.0031308, c ) ); }
float marked( vec2 uv ) { return max( 0.0, texture2D( tId, uv ).a * 255.0 - 100.0 ) / 155.0; }
float edge( vec2 uv, float w ) {
  vec2 e = w / uSize; vec4 n = texture2D( tNormal, uv ), i = texture2D( tId, uv ); float s = 0.0;
  for ( int k = 0; k < 4; k ++ ) {
    vec2 o = k == 0 ? vec2( e.x, 0 ) : k == 1 ? vec2( 0, e.y ) : k == 2 ? vec2( - e.x, 0 ) : vec2( 0, - e.y );
    vec4 m = texture2D( tNormal, uv + o ), j = texture2D( tId, uv + o );
    if ( n.w <= 0.0 && m.w <= 0.0 ) continue;
    float apart = step( 0.002, distance( i.rgb, j.rgb ) );
    float depth = n.w <= 0.0 || m.w <= 0.0 ? 1.0 : smoothstep( 0.012, 0.03, abs( n.w - m.w ) / min( n.w, m.w ) );
    s = max( s, max( max( apart * 0.8, depth ), smoothstep( 0.25, 0.75, distance( n.xyz, m.xyz ) ) * 0.62 ) );
  }
  return s;
}
void main() {
  vec4 c = texture2D( tMap, vUv );
  float ao = mix( 1.0, texture2D( tAo, vUv ).r, uAo );
  float light = max( c.r, max( c.g, c.b ) );
  vec3 rgb = c.rgb * mix( ao, 1.0, smoothstep( 0.8, 2.0, light ) );
  rgb = rgb / max( c.a, 1e-3 ) + texture2D( tBloom, vUv ).rgb * uBloom;
  vec3 shown = encode( AgXToneMapping( rgb ) );
  vec2 q = ( vUv - uFocus ) * vec2( uSize.x / uSize.y, 1.0 );
  vec3 back = mix( uTop, uBottom, smoothstep( 0.0, 1.0, length( q ) * 0.85 + ( 0.5 - vUv.y ) * 0.25 ) );
  vec3 haze = encode( AgXToneMapping( texture2D( tBloom, vUv ).rgb * uBloom ) );
  back = 1.0 - ( 1.0 - back ) * ( 1.0 - haze );
  float cover = clamp( c.a, 0.0, 1.0 );
  vec3 o = mix( back * mix( 1.0, ao, 0.75 ), shown, cover );
  // While a sweep passes, the model between its two fronts is shown the other way: drawn, or real when the view is a drawing.
  vec2 fronts = vUv.x - uSweep.xy;
  float band = uSweep.z * cover * smoothstep( -0.004, 0.004, fronts.x ) * smoothstep( 0.004, -0.004, fronts.y );
  float drawn = mix( uBlueprint, 1.0 - uBlueprint, band );
  if ( drawn > 0.0 ) {
    vec2 g = gl_FragCoord.xy / uDpr;
    vec2 a = abs( fract( g / 24.0 ) - 0.5 ), b = abs( fract( g / 120.0 ) - 0.5 );
    float grid = max( smoothstep( 0.5 - 0.7 / 24.0, 0.5, max( a.x, a.y ) ) * 0.05, smoothstep( 0.5 - 0.8 / 120.0, 0.5, max( b.x, b.y ) ) * 0.10 );
    vec4 n = texture2D( tNormal, vUv ); float solid = step( 0.0001, n.w );
    float line = 0.0; for ( int k = 0; k < 4; k ++ ) line += edge( vUv + ( vec2( k & 1, k >> 1 ) - 0.5 ) * 0.5 / uSize, uDpr * 0.55 ) * 0.25;
    vec3 paper = mix( vec3( 0.055, 0.16, 0.42 ), vec3( 0.03, 0.10, 0.30 ), smoothstep( 0.0, 1.2, length( q ) ) );
    vec3 face = mix( vec3( 0.07, 0.20, 0.50 ), vec3( 0.16, 0.36, 0.72 ), solid * clamp( n.y * 0.4 + n.z * 0.5, 0.0, 1.0 ) );
    vec3 print = mix( paper + grid, face, solid * 0.75 );
    print = mix( print, vec3( 1.0, 0.76, 0.24 ), marked( vUv ) * 0.4 );
    print = mix( print, vec3( 0.88, 0.95, 1.0 ), line );
    o = mix( o, print, drawn );
  }
  if ( uSweep.z > 0.0 ) {
    vec2 near = exp( - abs( fronts ) * uSize.x / ( uDpr * vec2( 5.0 ) ) );
    o = mix( o, vec3( 0.93, 0.96, 1.0 ), max( near.x, near.y ) * cover * 0.55 );
  }
  if ( uOutline > 0.0 ) {
    float here = marked( vUv ), around = 0.0; vec2 e = uDpr * 1.6 / uSize;
    for ( int k = 0; k < 12; k ++ ) { float t = float( k ) * 0.5236; around = max( around, marked( vUv + vec2( cos( t ), sin( t ) ) * e ) ); }
    o = mix( o, uLine, max( 0.0, around - here ) * uOutline );
  }
  gl_FragColor = vec4( o, uWeight );
}`
/** Puts the gathered picture on the page. Until enough frames are gathered, edges are smoothed within the one picture. */
const present = FXAAShader.fragmentShader
  .replace('void main()', 'uniform float uSmooth;\nvoid main()')
  .replace('gl_FragColor = ApplyFXAA( tDiffuse, resolution.xy, vUv );', `vec3 c = uSmooth > 0.5 ? ApplyFXAA( tDiffuse, resolution.xy, vUv ).rgb : texture2D( tDiffuse, vUv ).rgb;
  c += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 255.0;
  gl_FragColor = vec4( c, 1.0 );`)

/** Places within a pixel that successive frames look through, evenly spread (Halton sequence). */
const halton = (i: number, base: number) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / base)) { f /= base; r += f * (i % base) } return r }
const spots = Array.from({ length: 8 }, (_, i) => [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5] as const)

export type PostState = { ao: number; bloom: number; outline: number; blueprint: number; top: THREE.Color; bottom: THREE.Color; line: THREE.Color; focus: THREE.Vector2; /** Left and right end of a sweep, as shares of the width. */ span: readonly [number, number]; radius: number; dpr: number }

const glide = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x) }

export class Post {
  readonly scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, stencilBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedInt248Type, undefined, undefined, undefined, undefined, undefined, undefined, THREE.DepthStencilFormat) })
  readonly id = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, stencilBuffer: true, depthBuffer: true })
  private ao = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }))
  private down = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }))
  private up = Array.from({ length: 4 }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }))
  /** The finished picture, averaged over the frames drawn since it last changed. */
  private gather = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })
  private quad = new THREE.Mesh(new THREE.BufferGeometry())
  private world = new THREE.Scene()
  private camera = new THREE.OrthographicCamera()
  private black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
  private white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  private occlusion: THREE.ShaderMaterial
  private blur: THREE.ShaderMaterial
  private shrink: THREE.ShaderMaterial
  private grow: THREE.ShaderMaterial
  private composite: THREE.ShaderMaterial
  private present: THREE.ShaderMaterial
  private size = new THREE.Vector2(4, 4)
  private full = new THREE.Vector2(4, 4)
  private pace: Pace
  /** Resolution of the current frame, as a share of the canvas. */
  scale = 1
  private count = spots.length
  private taken = 0
  /** The page keeps the picture it has until a sharper one is complete. */
  private hold = false
  private still = true

  constructor(private renderer: THREE.WebGLRenderer, private settings: Settings) {
    this.scene.samples = settings.samples
    this.pace = new Pace(settings.late)
    const g = this.quad.geometry
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2))
    this.quad.frustumCulled = false
    this.world.add(this.quad)
    this.black.needsUpdate = this.white.needsUpdate = true
    const u = (value: unknown) => ({ value })
    this.occlusion = pass(occlusion, { tDepth: u(null), uInverse: u(new THREE.Matrix4()), uProject: u(new THREE.Matrix4()), uSize: u(new THREE.Vector2()), uRadius: u(.5) })
    this.blur = pass(blurAo, { tMap: u(null), tDepth: u(null), uStep: u(new THREE.Vector2()), uInverse: u(new THREE.Matrix4()) })
    this.shrink = pass(shrink, { tMap: u(null), uStep: u(new THREE.Vector2()), uFirst: u(0) })
    this.grow = pass(grow, { tMap: u(null), tAdd: u(null), uStep: u(new THREE.Vector2()) })
    this.composite = pass(composite, { tMap: u(null), tAo: u(null), tBloom: u(null), tId: u(null), tNormal: u(null), uSize: u(new THREE.Vector2()), uTop: u(new THREE.Color()), uBottom: u(new THREE.Color()), uLine: u(new THREE.Color()), uFocus: u(new THREE.Vector2(.5, .5)), uAo: u(1), uBloom: u(1), uOutline: u(0), uBlueprint: u(0), uSweep: u(new THREE.Vector3()), uDpr: u(1), uWeight: u(1), toneMappingExposure: u(1) })
    Object.assign(this.composite, { blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
    this.present = pass(present, { tDiffuse: u(this.gather.texture), resolution: u(new THREE.Vector2()), uSmooth: u(0) })
  }
  /** One plain frame per picture, for computers where the processor does the drawing. */
  economise() { this.count = 1; this.scene.samples = 0; this.scene.dispose() }
  resize(width: number, height: number) {
    if (this.full.x === width && this.full.y === height) return
    this.full.set(width, height)
    this.fit()
  }
  private fit() {
    const width = Math.max(1, Math.floor(this.full.x * this.scale)), height = Math.max(1, Math.floor(this.full.y * this.scale))
    this.size.set(width, height); this.taken = 0
    for (const target of [this.scene, this.id, this.gather]) target.setSize(width, height)
    for (const target of this.ao) target.setSize(Math.ceil(width / 2), Math.ceil(height / 2))
    this.down.forEach((target, i) => target.setSize(Math.max(1, width >> i + 1), Math.max(1, height >> i + 1)))
    this.up.forEach((target, i) => target.setSize(Math.max(1, width >> i + 1), Math.max(1, height >> i + 1)))
  }
  private sharpen(scale: number) { if (scale !== this.scale) { this.scale = scale; this.fit() } }

  // ---- Frames -----------------------------------------------------------------------------------
  /** How far the sweep between picture and drawing has come, 0 to 1; at 1 none is under way. */
  private swept = 1
  get sweeping() { return this.swept < 1 }
  /** Passes a drawing of the model over it once, from left to right. One already under way goes on, so quick changes never make it jump. */
  sweep() { if (this.swept >= 1) this.swept = 0 }
  endSweep() { this.swept = 1 }
  advance(dt: number) { if (this.swept < 1) this.swept = Math.min(1, this.swept + Math.min(dt, .05) / 1.7) }
  /** Another view begins. */
  renew() { this.pace.renew() }
  /** Nothing is left to draw while the picture stays as it is. */
  get complete() { return this.taken >= this.count && (this.scale === 1 || this.count === 1) }
  /** Decides how the next frame is drawn. `changed`: it differs from the last one; `moving`: it is part of a movement; `live`: something in it never rests. */
  prepare({ changed, moving, live, gap }: { changed: boolean; moving: boolean; live: boolean; gap: number }) {
    if (changed) { this.taken = 0; this.hold = false }
    this.still = !live
    if (this.count === 1) return
    if (moving || live) { this.pace.step(gap); this.sharpen(this.pace.scale) }
    else if (!changed && this.scale < 1 && this.taken >= this.count) { this.hold = true; this.sharpen(1) }
  }
  /** Draws a complete picture at once. */
  finishNow(draw: () => void) { this.sharpen(1); this.taken = 0; this.hold = false; this.still = true; do draw(); while (this.taken < this.count) }
  /** Whether successive frames are averaged. Something moving would leave trails and shimmer, so there the edges are smoothed within each frame. */
  private get gathers() { return this.count > 1 && this.still }
  /** Moves the camera to this frame's place within a pixel, for as long as `draw` runs. */
  shift(camera: THREE.PerspectiveCamera, draw: () => void) {
    const view = camera.view
    if (!view || !this.gathers) { draw(); return }
    const [x, y] = spots[this.taken % spots.length], { offsetX, offsetY } = view
    view.offsetX += x * view.width / this.size.x; view.offsetY += y * view.height / this.size.y
    camera.updateProjectionMatrix()
    draw()
    view.offsetX = offsetX; view.offsetY = offsetY
    camera.updateProjectionMatrix()
  }
  private run(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = material
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.world, this.camera)
  }
  finish(camera: THREE.PerspectiveCamera, state: PostState) {
    const { x: w, y: h } = this.size
    const ao = state.ao > 0 && this.settings.effects, bloom = state.bloom > 0 && this.settings.effects
    if (ao) {
      const o = this.occlusion.uniforms, b = this.blur.uniforms
      o.tDepth.value = b.tDepth.value = this.scene.depthTexture
      o.uInverse.value = b.uInverse.value = camera.projectionMatrixInverse
      o.uProject.value = camera.projectionMatrix; o.uSize.value.set(w / 2, h / 2); o.uRadius.value = state.radius
      this.run(this.occlusion, this.ao[0])
      b.tMap.value = this.ao[0].texture; b.uStep.value.set(2 / w, 0); this.run(this.blur, this.ao[1])
      b.tMap.value = this.ao[1].texture; b.uStep.value.set(0, 2 / h); this.run(this.blur, this.ao[0])
    }
    if (bloom) {
      let from = this.scene.texture
      this.down.forEach((target, i) => { const u = this.shrink.uniforms; u.tMap.value = from; u.uFirst.value = i === 0 ? 1 : 0; u.uStep.value.set((i === 0 ? 1 : 1) / Math.max(1, w >> i), 1 / Math.max(1, h >> i)); this.run(this.shrink, target); from = target.texture })
      for (let i = 3; i >= 0; i--) { const u = this.grow.uniforms; u.tMap.value = from; u.tAdd.value = this.down[i].texture; u.uStep.value.set(1 / Math.max(1, w >> i + 2), 1 / Math.max(1, h >> i + 2)); this.run(this.grow, this.up[i]); from = this.up[i].texture }
    }
    const c = this.composite.uniforms
    c.tMap.value = this.scene.texture; c.tAo.value = ao ? this.ao[0].texture : this.white; c.tBloom.value = bloom ? this.up[0].texture : this.black
    c.tId.value = this.id.textures[0]; c.tNormal.value = this.id.textures[1]
    c.uSize.value.set(w, h); c.uTop.value = state.top; c.uBottom.value = state.bottom; c.uLine.value = state.line; c.uFocus.value = state.focus
    c.uAo.value = state.ao; c.uBloom.value = state.bloom; c.uOutline.value = state.outline; c.uBlueprint.value = state.blueprint; c.uDpr.value = state.dpr * this.scale
    // The rear front starts later, and both cross a little more than the space the model is given.
    const across = (t: number) => state.span[0] + (state.span[1] - state.span[0]) * glide(t)
    c.uSweep.value.set(across((this.swept - .36) / .64), across(this.swept / .64), this.sweeping ? 1 : 0)
    const nth = this.gathers ? Math.min(this.taken + 1, this.count) : 1
    c.uWeight.value = 1 / nth; this.composite.blending = nth > 1 ? THREE.CustomBlending : THREE.NoBlending
    // Each frame is blended into the ones before it, so they must not be cleared first.
    this.renderer.autoClear = false
    this.run(this.composite, this.gather)
    this.renderer.autoClear = true
    this.taken++
    if (this.hold && this.taken < this.count) return
    const p = this.present.uniforms
    p.resolution.value.set(1 / w, 1 / h); p.uSmooth.value = this.count > 1 && !this.settings.samples && nth < 4 ? 1 : 0
    this.run(this.present, null)
  }
  dispose() {
    for (const target of [this.scene, this.id, this.gather, ...this.ao, ...this.down, ...this.up]) target.dispose()
    for (const material of [this.occlusion, this.blur, this.shrink, this.grow, this.composite, this.present]) material.dispose()
    this.scene.depthTexture?.dispose(); this.black.dispose(); this.white.dispose(); this.quad.geometry.dispose()
  }
}
