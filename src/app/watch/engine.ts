import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { Pace } from '../../ui/model/pace'
import { finishes, labels, rise } from './parts'
import { dustFragment, dustVertex, fragment, vertex } from './shader'

export type Spot = { x: number; y: number }
type Options = { folder: string; onReady: () => void; onError: (error: unknown) => void; onSpots: (spots: Spot[], open: number) => void }
type Joint = 'balance' | 'pallets' | 'rotor_turn' | 'escape'
/** How a part turns: with one of the driven joints, at a ratio, from the angle it has in the file. */
type Piece = { rise: number; delay: number; joint: Joint | null; ratio: number; from: number }
type Extras = { finish: string; axis: [number, number]; joint?: string; from?: number; follows?: string; ratio?: number }

const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value))
const ease = (value: number) => { const t = clamp(value); return t * t * t * (t * (t * 6 - 15) + 10) }
const span = (value: number, from: number, to: number) => clamp((value - from) / (to - from))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const radians = Math.PI / 180
const names = Object.keys(finishes)
/** The balance really swings three times a second; slowed down, the eye can follow it. */
const slow = .3
/** The shader's kinds of part: under the rotor, the hairspring, and the rotor itself. */
const under = 0, spring = 1, over = 2

/** The opening picture: an automatic watch movement that runs in a dark room, a lamp in the visitor's hand, and scrolling that takes it apart. */
export class WatchEngine {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(24, 1, 8, 400)
  private pieces: Piece[] = []
  private turns: THREE.Vector4[] = []
  private places: THREE.Vector4[] = []
  private swing: number[] = []
  private material: THREE.ShaderMaterial | null = null
  private textures: THREE.Texture[] = []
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
  private spot = new THREE.Vector3()
  /** The rotor hangs from its middle like a pendulum: a visitor's sweep sets it swinging. It starts raised and falls into place. */
  private rotor = 2.3
  private rotorSpeed = 0
  private power = 0
  private running = false
  private request = 0
  private last = 0
  private time = 0
  private disposed = false
  private spots: Spot[] = labels.map(() => ({ x: 0, y: 0 }))

  constructor(private canvas: HTMLCanvasElement, private options: Options) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.AgXToneMapping
    this.renderer.toneMappingExposure = 1.15
    this.camera.up.set(0, 0, 1)
    canvas.addEventListener('webglcontextlost', this.lost)
    const count = 170, at = new Float32Array(count * 3), seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const r = (n: number) => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s) }
      at.set([(r(1) - .5) * 70, (r(2) - .5) * 60, (r(3) - .4) * 44], i * 3); seed[i] = r(4)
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
      const { folder } = this.options, images = new THREE.TextureLoader()
      const [file, ...shades] = await Promise.all([
        new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${folder}watch.glb`),
        ...['together', 'alone', 'rotor'].map(name => images.loadAsync(`${folder}${name}.webp`)),
      ])
      this.textures.push(...shades)
      if (this.disposed) { shades.forEach(texture => texture.dispose()); return }
      // The first two follow the model's own coordinates, which start at the top.
      shades.forEach((texture, i) => { texture.flipY = i === 2; texture.anisotropy = 4 })
      this.swing = file.scene.userData.swing
      this.scene.add(this.join(file.scene, shades))
      await this.renderer.compileAsync(this.scene, this.camera)
      if (this.disposed) return
      this.draw(0)
      this.options.onReady()
    } catch (error) { if (!this.disposed) this.options.onError(error) }
  }

  /** Every part goes into one mesh, so the whole movement is a single draw call. */
  private join(scene: THREE.Object3D, [together, alone, rotor]: THREE.Texture[]) {
    scene.updateMatrixWorld(true)
    const meshes: THREE.Mesh[] = []
    scene.traverse(object => { if ((object as THREE.Mesh).isMesh) meshes.push(object as THREE.Mesh) })
    const total = meshes.reduce((sum, mesh) => sum + mesh.geometry.attributes.position.count, 0), corners = meshes.reduce((sum, mesh) => sum + mesh.geometry.index!.count, 0)
    const position = new Float32Array(total * 3), normal = new Int16Array(total * 3), uv = new Uint16Array(total * 2), part = new Uint8Array(total * 4), index = new Uint32Array(corners)
    const v = new THREE.Vector3(), turn = new THREE.Matrix3()
    let first = 0, corner = 0
    meshes.forEach((mesh, number) => {
      const { attributes, index: own } = mesh.geometry, name = mesh.name, extras = mesh.userData as Extras, count = attributes.position.count
      const kind = name === 'hairspring' ? spring : /^(rotor|engraving|bearing)/.test(name) ? over : under, finish = names.indexOf(extras.finish)
      turn.getNormalMatrix(mesh.matrixWorld)
      for (let i = 0; i < count; i++) {
        const to = first + i
        v.fromBufferAttribute(attributes.position, i).applyMatrix4(mesh.matrixWorld).toArray(position, to * 3)
        v.fromBufferAttribute(attributes.normal, i).applyMatrix3(turn).normalize()
        normal[to * 3] = v.x * 32767; normal[to * 3 + 1] = v.y * 32767; normal[to * 3 + 2] = v.z * 32767
        uv[to * 2] = attributes.uv.getX(i) * 65535; uv[to * 2 + 1] = attributes.uv.getY(i) * 65535
        part[to * 4] = number; part[to * 4 + 1] = finish; part[to * 4 + 2] = kind
      }
      for (let i = 0; i < own!.count; i++) index[corner++] = own!.getX(i) + first
      first += count
      this.pieces.push(this.piece(name, extras))
      this.turns.push(new THREE.Vector4(extras.axis[0], extras.axis[1], 0, 0)); this.places.push(new THREE.Vector4())
      mesh.geometry.dispose()
    })
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true))
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); geometry.setAttribute('part', new THREE.BufferAttribute(part, 4)); geometry.setIndex(new THREE.BufferAttribute(index, 1))
    const cells = new Uint8Array(256 ** 2); let state = 7
    for (let i = 0; i < cells.length; i++) { state = Math.imul(state, 1664525) + 1013904223 | 0; cells[i] = state >>> 24 }
    const noise = new THREE.DataTexture(cells, 256, 256, THREE.RedFormat)
    noise.minFilter = THREE.LinearMipmapLinearFilter; noise.magFilter = THREE.LinearFilter; noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.generateMipmaps = true; noise.anisotropy = 4; noise.needsUpdate = true
    this.textures.push(noise)
    const finish = names.flatMap(name => {
      const { flat, edge, wall, rough, wallRough, brush = 0, angle = 0, turned, grain = 0, speck, kind } = finishes[name]
      return [new THREE.Vector4(...flat, rough), new THREE.Vector4(...edge, turned ? 1 : speck ? -1 : 0), new THREE.Vector4(...wall, wallRough), new THREE.Vector4(brush, angle * radians, grain, kind === 'glass' ? 2 : kind === 'plain' ? 1 : 0)]
    })
    this.material = new THREE.ShaderMaterial({
      vertexShader: vertex(meshes.length), fragmentShader: fragment(names.length),
      uniforms: {
        uTurn: { value: this.turns }, uPlace: { value: this.places }, uFinish: { value: finish }, tTogether: { value: together }, tAlone: { value: alone }, tRotor: { value: rotor }, tNoise: { value: noise },
        uEye: { value: this.camera.position }, uLamp: { value: this.lampAt }, uRotor: { value: new THREE.Vector4() }, uFloor: { value: new THREE.Vector2() }, uLampPower: { value: 0 }, uStudio: { value: 1 },
      },
    })
    const mesh = new THREE.Mesh(geometry, this.material)
    mesh.frustumCulled = false
    return mesh
  }
  private piece(name: string, { joint, from = 0, follows, ratio = 1 }: Extras): Piece {
    const height = rise(name), known = joint === 'balance' || joint === 'pallets' || joint === 'rotor_turn' ? joint : null
    // The upper layers leave first. The train is geared to the escape wheel, which turns 720 times for one turn of the centre wheel.
    const piece = { rise: height, delay: height > 0 ? .3 * (1 - height / 25.5) : .12, from: from * radians }
    if (name.startsWith('engraving')) return { ...piece, joint: 'rotor_turn', ratio: 1 }
    if (name === 'hairspring') return { ...piece, joint: 'balance', ratio: 1 }
    if (follows === 'rotor_turn') return { ...piece, joint: 'rotor_turn', ratio }
    if (follows === 'centre') return { ...piece, joint: 'escape', ratio: ratio / -720 }
    return { ...piece, joint: known, ratio: 1 }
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
  point(at: Spot | null) {
    // A sweep across the picture pushes the rotor round.
    if (at && this.hand.held) this.rotorSpeed = clamp(this.rotorSpeed + clamp(at.x - this.hand.x, -.2, .2) * 5 * (1 - this.scroll), -9, 9)
    this.hand.held = !!at
    if (at) { this.hand.x = at.x; this.hand.y = at.y }
  }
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
  still(scroll: number, lamp: Spot) { this.wanted = this.scroll = scroll; this.hand = { ...lamp, held: true }; this.lamp.set(lamp.x, lamp.y); this.power = 1; this.time = .28; this.rotor = this.rotorSpeed = 0; this.draw(0) }

  private draw(dt: number) {
    if (!this.material) return
    this.time += dt
    const follow = (rate: number) => dt ? 1 - Math.exp(-dt * rate) : 0
    this.scroll += (this.wanted - this.scroll) * (dt ? follow(9) : 1)
    this.power += (1 - this.power) * follow(1.6)
    const { hand, lamp, camera, material } = this, aspect = this.width / this.height, tall = aspect < .9, p = this.scroll
    const aim = hand.held ? hand : { x: (tall ? 0 : .4) + .42 * Math.sin(this.time * .5), y: .22 + .34 * Math.sin(this.time * .37 + 1) }
    lamp.x += (aim.x - lamp.x) * follow(hand.held ? 8 : 1.6); lamp.y += (aim.y - lamp.y) * follow(hand.held ? 8 : 1.6)
    // The view draws back a little ahead of the parts, so that none leaves the picture.
    const open = ease(span(p, .16, .74)), back = ease(span(p, .1, .56)), leave = ease(span(p, .9, 1))
    // First the photographer's view from above; then down to the side as the layers part.
    const az = (-76 + 20 * open + 10 * span(p, .7, 1) + 5 * lamp.x + 2.2 * Math.sin(this.time * .22)) * radians, el = (mix(52, 19, open) - 4 * lamp.y) * radians
    const half = Math.tan(camera.fov * radians / 2), dist = Math.max(mix(tall ? 14.6 : 15.3, 25.4, back) / half, (tall ? mix(15.2, 17.5, open) : mix(23, 25, back)) / (half * aspect)) * (1 + .12 * leave)
    const middle = mix(2.4, 9.4, back)
    camera.position.set(Math.cos(az) * Math.cos(el) * dist, Math.sin(az) * Math.cos(el) * dist, middle + Math.sin(el) * dist)
    camera.lookAt(0, 0, middle); camera.aspect = aspect
    const side = tall ? 0 : mix(.185, 0, ease(span(p, .1, .5))), lower = tall ? mix(-.15, .02, open) : mix(-.02, -.035, open)
    camera.setViewOffset(this.width, this.height, -side * this.width, -lower * this.height, this.width, this.height)
    camera.updateMatrixWorld()

    const steps = Math.floor(dt * 240) + 1
    for (let i = 0; dt && i < steps; i++) {
      const h = dt / steps
      this.rotorSpeed += (-7 * Math.sin(this.rotor) - (.55 + 3 * open) * this.rotorSpeed) * h; this.rotor += this.rotorSpeed * h
    }
    const beats = this.time * slow * 3, whole = Math.floor(beats), row = (beats - whole) * 160, from = Math.min(159, Math.floor(row))
    const table = (column: number) => mix(this.swing[from * 3 + column], this.swing[from * 3 + 3 + column], row - from) * radians
    const angle = { balance: table(0), pallets: table(1), escape: table(2) - whole * 24 * radians, rotor_turn: this.rotor }
    this.pieces.forEach((piece, i) => {
      const go = ease(span(open, piece.delay, .7 + piece.delay))
      this.turns[i].z = piece.joint ? (angle[piece.joint] * piece.ratio - piece.from) % (Math.PI * 2) : 0
      this.places[i].set(0, 0, piece.rise * go, ease(go * 1.5))
    })

    // The lamp hangs in front of the point under the cursor.
    const u = material.uniforms, wide = half * dist, across = (lamp.x - side * 2) * wide * aspect, up = (lamp.y + lower * 2) * wide
    this.lampAt.set(across, up, mix(17, 24, open) - dist).applyMatrix4(camera.matrixWorld)
    const lifted = 22 * ease(open / .7)
    u.uRotor.value.set(Math.cos(this.rotor), Math.sin(this.rotor), 4.5 + lifted, 0); u.uFloor.value.set(1.9, mix(.3, .1, open))
    u.uLampPower.value = this.power * mix(1.3, 1.7, open); u.uStudio.value = mix(.45, .7, open) * (.25 + .75 * this.power)
    const dust = this.dust.material.uniforms
    dust.uTime.value = this.time; dust.uPixels.value = this.height * this.renderer.getPixelRatio() / half / 2
    this.renderer.render(this.scene, camera)
    labels.forEach(({ part, at }, label) => {
      this.spot.set(at[0], at[1], at[2] + rise(part) * open).project(camera)
      this.spots[label] = { x: (this.spot.x * .5 + .5) * this.width, y: (.5 - this.spot.y * .5) * this.height }
    })
    this.options.onSpots(this.spots, span(open, .82, 1) * (1 - leave))
  }

  private lost = (event: Event) => { event.preventDefault(); this.setRunning(false); if (!this.disposed) this.options.onError(new Error('The graphics context was lost.')) }
  dispose() {
    this.setRunning(false); this.disposed = true
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    this.scene.traverse(object => { const mesh = object as THREE.Mesh; mesh.geometry?.dispose(); (mesh.material as THREE.Material | undefined)?.dispose() })
    this.textures.forEach(texture => texture.dispose()); this.renderer.dispose()
  }
}
