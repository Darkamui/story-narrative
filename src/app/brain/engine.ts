import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { Pace } from '../../ui/model/pace'
import { apart, labels, tissueOf } from './parts'
import { dustFragment, dustVertex, fragment, vertex } from './shader'

export type Spot = { x: number; y: number }
type Options = { src: string; onReady: () => void; onError: (error: unknown) => void; onSpots: (spots: Spot[], open: number) => void }
type Piece = { centre: THREE.Vector3; way: THREE.Vector3; delay: number; surface: boolean; lift: number; speed: number }

const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value))
const ease = (value: number) => { const t = clamp(value); return t * t * t * (t * (t * 6 - 15) + 10) }
const span = (value: number, from: number, to: number) => clamp((value - from) / (to - from))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const radians = Math.PI / 180

/** The opening picture: one brain in a dark room, a lamp in the visitor's hand, and scrolling that takes it apart. */
export class BrainEngine {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(24, 1, .5, 30)
  private pieces: Piece[] = []
  private states: THREE.Vector4[] = []
  private material: THREE.ShaderMaterial | null = null
  private dust: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private pace = new Pace(20)
  private scale = 1
  private width = 1
  private height = 1
  private wanted = 0
  private scroll = 0
  private hand = { x: .2, y: .25, held: false }
  private lamp = new THREE.Vector2(.2, .25)
  private lampAt = new THREE.Vector3()
  private touch = new THREE.Vector3()
  private power = 0
  private running = false
  private request = 0
  private last = 0
  private time = 0
  private disposed = false
  private spots: Spot[] = labels.map(() => ({ x: 0, y: 0 }))
  private named: number[] = []

  constructor(private canvas: HTMLCanvasElement, private options: Options) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.AgXToneMapping
    this.renderer.toneMappingExposure = 1.18
    canvas.addEventListener('webglcontextlost', this.lost)
    const count = 170, at = new Float32Array(count * 3), seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const r = (n: number) => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s) }
      at.set([(r(1) - .5) * 4.6, (r(2) - .5) * 2.8, (r(3) - .5) * 4.6], i * 3); seed[i] = r(4)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(at, 3)); geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
    this.dust = new THREE.Points(geometry, new THREE.ShaderMaterial({
      vertexShader: dustVertex, fragmentShader: dustFragment, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uTime: { value: 0 }, uPixels: { value: 1 }, uLamp: { value: this.lampAt } },
    }))
    this.dust.frustumCulled = false
    this.scene.add(this.dust)
  }

  async load() {
    try {
      const file = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(this.options.src)
      if (this.disposed) return
      this.scene.add(this.join(file.scene))
      await this.renderer.compileAsync(this.scene, this.camera)
      if (this.disposed) return
      this.draw(0)
      this.options.onReady()
    } catch (error) { if (!this.disposed) this.options.onError(error) }
  }

  /** Every part goes into one mesh, so the whole brain is a single draw call. */
  private join(scene: THREE.Object3D) {
    scene.updateMatrixWorld(true)
    const meshes: THREE.Mesh[] = []
    scene.traverse(object => { if ((object as THREE.Mesh).isMesh) meshes.push(object as THREE.Mesh) })
    const total = meshes.reduce((sum, mesh) => sum + mesh.geometry.attributes.position.count, 0), corners = meshes.reduce((sum, mesh) => sum + mesh.geometry.index!.count, 0)
    const position = new Float32Array(total * 3), normal = new Int16Array(total * 3), color = new Uint8Array(total * 4), part = new Float32Array(total * 2), index = new Uint32Array(corners)
    const v = new THREE.Vector3(), turn = new THREE.Matrix3(), box = new THREE.Box3()
    let first = 0, corner = 0
    meshes.forEach((mesh, number) => {
      const { attributes, index: own } = mesh.geometry, name = mesh.name || mesh.parent?.name || '', tissue = tissueOf(name), count = attributes.position.count
      turn.getNormalMatrix(mesh.matrixWorld); box.makeEmpty()
      for (let i = 0; i < count; i++) {
        const to = first + i
        v.fromBufferAttribute(attributes.position, i).applyMatrix4(mesh.matrixWorld); box.expandByPoint(v); v.toArray(position, to * 3)
        v.fromBufferAttribute(attributes.normal, i).applyMatrix3(turn).normalize()
        normal[to * 3] = v.x * 32767; normal[to * 3 + 1] = v.y * 32767; normal[to * 3 + 2] = v.z * 32767
        color[to * 4] = attributes.color.getX(i) * 255; color[to * 4 + 1] = attributes.color.getY(i) * 255; color[to * 4 + 2] = attributes.color.getZ(i) * 255
        part[to * 2] = number; part[to * 2 + 1] = tissue
      }
      for (let i = 0; i < own!.count; i++) index[corner++] = own!.getX(i) + first
      first += count
      const centre = box.getCenter(new THREE.Vector3()), way = new THREE.Vector3(...apart(name, [centre.x, centre.y, centre.z]))
      // The surface leaves first, the core last.
      this.pieces.push({ centre, way, delay: tissue === 0 ? .1 * (1 - clamp(centre.length())) : tissue === 3 ? .3 : .18, surface: tissue < 2, lift: 0, speed: 0 })
      this.states.push(new THREE.Vector4())
      const label = labels.findIndex(item => item.part === name)
      if (label >= 0) this.named[label] = number
      mesh.geometry.dispose()
    })
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true))
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 4, true)); geometry.setAttribute('part', new THREE.BufferAttribute(part, 2)); geometry.setIndex(new THREE.BufferAttribute(index, 1))
    const cells = new Uint8Array(32 ** 3); let state = 7
    for (let i = 0; i < cells.length; i++) { state = Math.imul(state, 1664525) + 1013904223 | 0; cells[i] = state >>> 24 }
    const noise = new THREE.Data3DTexture(cells, 32, 32, 32)
    noise.format = THREE.RedFormat; noise.minFilter = noise.magFilter = THREE.LinearFilter; noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping; noise.needsUpdate = true
    const vector = () => ({ value: new THREE.Vector3() })
    this.material = new THREE.ShaderMaterial({
      vertexShader: vertex(meshes.length), fragmentShader: fragment,
      uniforms: { uPart: { value: this.states }, tNoise: { value: noise }, uEye: vector(), uKey: vector(), uFill: vector(), uBack: vector(), uLamp: { value: this.lampAt }, uLampPower: { value: 0 }, uKeyPower: { value: 1 } },
    })
    const mesh = new THREE.Mesh(geometry, this.material)
    mesh.frustumCulled = false
    return mesh
  }

  resize(width: number, height: number) { this.width = Math.max(1, width); this.height = Math.max(1, height); this.fit(); this.draw(0) }
  private fit() {
    this.scale = this.pace.scale
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * this.scale)
    this.renderer.setSize(this.width, this.height, false)
  }
  /** Progress through the opening scene, from 0 to 1. */
  setScroll(value: number) { this.wanted = clamp(value) }
  /** The lamp follows the pointer; x and y run from -1 to 1. Without a pointer it moves slowly by itself. */
  point(at: Spot | null) { this.hand.held = !!at; if (at) { this.hand.x = at.x; this.hand.y = at.y } }
  setRunning(running: boolean) {
    if (running === this.running || this.disposed) return
    this.running = running; cancelAnimationFrame(this.request)
    if (running) { this.last = 0; this.request = requestAnimationFrame(this.frame) }
  }
  private frame = (now: number) => {
    this.request = requestAnimationFrame(this.frame)
    const gap = this.last ? now - this.last : 0; this.last = now
    if (!this.material) return
    this.pace.step(gap)
    if (this.pace.scale !== this.scale) this.fit()
    this.draw(Math.min(gap / 1000, .05))
  }
  /** Draws one exact moment, for pictures. */
  still(scroll: number, lamp: Spot) { this.wanted = this.scroll = scroll; this.hand = { ...lamp, held: true }; this.lamp.set(lamp.x, lamp.y); this.power = 1; this.time = 0; this.draw(0) }

  private draw(dt: number) {
    if (!this.material) return
    this.time += dt
    const follow = (rate: number) => dt ? 1 - Math.exp(-dt * rate) : 0
    this.scroll += (this.wanted - this.scroll) * (dt ? follow(9) : 1)
    this.power += (1 - this.power) * follow(1.6)
    const { hand, lamp, camera, material } = this, aspect = this.width / this.height, tall = aspect < .9, p = this.scroll
    const aim = hand.held ? hand : { x: (tall ? 0 : .4) + .42 * Math.sin(this.time * .5), y: .22 + .34 * Math.sin(this.time * .37 + 1) }
    lamp.x += (aim.x - lamp.x) * follow(hand.held ? 8 : 1.6); lamp.y += (aim.y - lamp.y) * follow(hand.held ? 8 : 1.6)
    const open = ease(span(p, .16, .74)), leave = ease(span(p, .9, 1))
    // First the side of the brain, facing the title; then around to the front corner as it opens.
    const az = (66 - 14 * open + 12 * span(p, .7, 1) + 5 * lamp.x + 2.2 * Math.sin(this.time * .22)) * radians, el = (7 + 5 * open - 4 * lamp.y) * radians
    const half = Math.tan(camera.fov * radians / 2), reach = tall ? mix(.98, 1.85, open) : mix(.86, 1.8, open)
    const dist = Math.max(reach / half, (tall ? mix(1.06, 1.3, open) : mix(1.5, 1.7, open)) / (half * aspect)) * (1 + .12 * leave)
    const middle = mix(-.02, .36, open)
    camera.position.set(Math.sin(az) * Math.cos(el) * dist, middle + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist)
    camera.lookAt(0, middle, 0); camera.aspect = aspect
    const side = tall ? 0 : mix(.2, 0, ease(span(p, .1, .5))), lower = tall ? mix(-.07, .02, open) : 0
    camera.setViewOffset(this.width, this.height, -side * this.width, -lower * this.height, this.width, this.height)
    camera.updateMatrixWorld()
    const view = (x: number, y: number, z: number, to: THREE.Vector3) => to.set(x, y, z).transformDirection(camera.matrixWorld)
    const u = material.uniforms
    u.uEye.value.copy(camera.position); view(-.62, .66, .48, u.uKey.value); view(.8, -.1, .5, u.uFill.value); view(.62, .42, -.66, u.uBack.value)
    // The lamp hangs in front of the point under the cursor.
    const wide = half * dist, across = (lamp.x - side * 2) * wide * aspect, up = (lamp.y + lower * 2) * wide
    this.touch.set(across, up, .55 - dist).applyMatrix4(camera.matrixWorld)
    this.lampAt.set(across, up, mix(1.28, 1.7, open) - dist).applyMatrix4(camera.matrixWorld)
    u.uLampPower.value = this.power * mix(1.5, 1.9, open); u.uKeyPower.value = mix(.36, .46, open) * (.35 + .65 * this.power)
    this.pieces.forEach((piece, i) => {
      const go = ease(span(open, piece.delay, .7 + piece.delay)), near = piece.surface ? Math.exp(-this.touch.distanceToSquared(piece.centre) * 5) * (1 - open) * this.power : 0
      if (dt) { piece.speed += ((near * .075 - piece.lift) * 60 - piece.speed * 11) * dt; piece.lift += piece.speed * dt }
      const out = piece.lift / Math.max(.2, piece.centre.length())
      this.states[i].set(piece.centre.x * out + piece.way.x * go, piece.centre.y * out + piece.way.y * go, piece.centre.z * out + piece.way.z * go, ease(go * 1.6))
    })
    const dust = this.dust.material.uniforms
    dust.uTime.value = this.time; dust.uPixels.value = this.height * this.renderer.getPixelRatio() / half / 2
    this.renderer.render(this.scene, camera)
    this.named.forEach((piece, label) => {
      const { centre } = this.pieces[piece], state = this.states[piece]
      this.touch.set(centre.x + state.x, centre.y + state.y, centre.z + state.z).project(camera)
      this.spots[label] = { x: (this.touch.x * .5 + .5) * this.width, y: (.5 - this.touch.y * .5) * this.height }
    })
    this.options.onSpots(this.spots, span(open, .82, 1) * (1 - leave))
  }

  private lost = (event: Event) => { event.preventDefault(); this.setRunning(false); if (!this.disposed) this.options.onError(new Error('The graphics context was lost.')) }
  dispose() {
    this.setRunning(false); this.disposed = true
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    this.scene.traverse(object => { const mesh = object as THREE.Mesh; mesh.geometry?.dispose(); (mesh.material as THREE.Material | undefined)?.dispose() })
    this.material?.uniforms.tNoise.value.dispose(); this.renderer.dispose()
  }
}
