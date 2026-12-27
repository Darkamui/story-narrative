import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { createCapIdMaterial, createCapMaterial, createCountMaterial, createDepthMaterial, createExtra, createIdMaterial, createShared, createTintMaterial, dress, type Extra } from './material'
import { Lamp, type LampAt } from './lamp'
import type { Spot } from './opening'
import { Particles } from './particles'
import { settings, type Quality } from './pace'
import { Post } from './post'
import { matches, readParts, type Axis, type Camera, type Cut, type Decal, type Kind, type LayoutFile, type Part, type Product, type Slice, type Vec3, type View } from './types'

export type Rect = { x: number; y: number; w: number; h: number }
export type Label = { id: string; x: number; y: number; shown: boolean }
export type Pick = { id: string; part?: Part; count: number; x: number; y: number }
type Options = { product: Product; site: string; quality: Quality; /** Puts a lamp in the scene, moved with `setLamp`. */ lamp?: boolean; onReady: () => void; onError: (error: unknown) => void; onLabels?: (labels: Label[]) => void; onOrbit?: (moved: boolean) => void }
type Group = { type: string; kind: Kind; parts: Part[]; mesh: THREE.InstancedMesh; tint: THREE.InstancedMesh | null; material: THREE.MeshStandardMaterial; id: THREE.ShaderMaterial; extra: Extra; box: THREE.Box3; fx: THREE.InstancedBufferAttribute; cut: THREE.InstancedBufferAttribute }
type Slot = { axis: Axis; keep: 1 | -1; at: number; from: number; to: number; on: boolean; leaving: boolean; skip: readonly string[]; only?: readonly string[] }
type State = { p: Vec3; turn: number; wind: number; a: number; mark: number }
type Orbit = { target: THREE.Vector3; az: number; el: number; dist: number; tan: number }
type Cap = { back: THREE.InstancedMesh; front: THREE.InstancedMesh; cap: THREE.Mesh; own: Record<string, THREE.IUniform>; material: THREE.Material; id: THREE.Material }
type Screen = { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; context: CanvasRenderingContext2D; texture: THREE.CanvasTexture; drawn: number }

const axes: Record<Axis, 0 | 1 | 2> = { x: 0, y: 1, z: 2 }
const ease = (t: number) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
const mix = (a: number, b: number, t: number) => t === 1 ? b : a + (b - a) * t
const about = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }
const turnMix = (a: number, b: number, t: number) => a + (THREE.MathUtils.euclideanModulo(b - a + Math.PI, Math.PI * 2) - Math.PI) * t
/** Backgrounds are display colours: they bypass the film curve so that they match the page around the picture. */
const display = (hex: string) => new THREE.Color(hex).convertLinearToSRGB()
const light = { top: display('#f7f8fc'), bottom: display('#d3daee') }, dark = { top: display('#262c5c'), bottom: display('#0d1030') }
const still: Vec3 = [0, 0, 0]

/** Draws a delivered product model: views, cuts, picking, labels and light. The story decides what each view shows. */
export class ModelEngine {
  readonly parts: Part[] = []
  private product: Product
  private kindIndex: Map<string, number>
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, .5, 4000)
  private controls: OrbitControls
  private post: Post
  private shared = createShared()
  private groups: Group[] = []
  private groupOf = new Map<string, Group>()
  private state: State[] = []
  private from: State[] = []
  private slots: Slot[] = []
  private view: View | null = null
  private value = 0
  private goal = 0
  private t = 1
  private length = 1.15
  private look = { tone: 0, blue: 0 }
  private lookFrom = { ...this.look }
  private lights = new Map<string, Vec3>()
  private lightsFrom = new Map<string, Vec3>()
  private orbit: Orbit = { target: new THREE.Vector3(), az: 0, el: .2, dist: 100, tan: .25 }
  private orbitFrom: Orbit | null = null
  private moved = false
  /** A drag or pinch is under way. A press alone does not count as moving the camera. */
  private gesture = false
  /** Direction chosen by the visitor, in degrees; the distance still follows the parts shown. */
  private heading: { az: number; el: number } | null = null
  private rect: Rect = { x: 0, y: 0, w: 1, h: 1 }
  private size = { w: 1, h: 1, dpr: 1 }
  private scale = 1
  private key = new THREE.DirectionalLight('#fff4e6', 3)
  private rim = new THREE.DirectionalLight('#cfdcff', 1.2)
  private floor = new THREE.Mesh(new THREE.CircleGeometry(400, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .3, depthWrite: false }))
  private studio: THREE.Texture | null = null
  private particles: Particles
  private screens = new Map<string, Screen>()
  private caps = new Map<string, Cap>()
  private counters = new Map<string, THREE.ShaderMaterial>()
  private depthMaterial = createDepthMaterial(this.shared)
  private quad = new THREE.PlaneGeometry(400, 400)
  private probe = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, stencilBuffer: true })
  private anchors: { id: string; at: THREE.Vector3 | null }[] = []
  private labelKinds: readonly string[] = []
  private labelsStale = false
  private spots: readonly Spot[] = []
  private running = true
  private marks = new Map<string, number>()
  private markPart: string | null = null
  private isolated: ReadonlySet<string> | null = null
  private hidden: ReadonlySet<string> = new Set()
  private blueprint = false
  private reduced = false
  private dirty = 3
  /** All textures have reached their final size. */
  private detailed = false
  /** Changes whenever the camera is sent somewhere, which ends a glide still under way. */
  course = 0
  private shadowDirty = true
  private poseDirty = true
  /** Only the highlight changed: nothing has moved, so the shadows still hold. */
  private marksDirty = false
  /** Where the camera stood when the last frame was drawn. */
  private seen = new THREE.Vector3()
  private clock = 0
  private last = 0
  private crawl = 0
  private quality: Quality
  /** The motion setting asked for. Without a graphics processor the model is drawn as stills whatever it says. */
  private wantsReduced = false
  private still = false
  private disposed = false
  private lamp: Lamp | null = null
  private abort = new AbortController()
  private focus = new THREE.Vector2(.5, .5)
  private bounds = new THREE.Box3()
  /** How far the assembled product reaches, where a cut starts from. */
  private reach = new THREE.Box3()
  private textures: THREE.Texture[] = []

  constructor(private canvas: HTMLCanvasElement, private options: Options) {
    this.product = options.product
    this.kindIndex = new Map(this.product.kinds.map((kind, index) => [kind.id, index + 1]))
    this.particles = new Particles(this.product.streams, 10)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, depth: false, powerPreference: 'high-performance' })
    const gl = this.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info')
    const software = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))
    const quality = this.quality = software ? 'low' : options.quality, set = settings[quality]
    this.renderer.toneMapping = THREE.NoToneMapping
    this.renderer.setClearColor(0, 0)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.post = new Post(this.renderer, set)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enablePan = false
    this.controls.enableZoom = false
    this.controls.enabled = false
    this.controls.dampingFactor = .09
    this.controls.minPolarAngle = .02; this.controls.maxPolarAngle = Math.PI - .35
    this.controls.addEventListener('start', () => { this.gesture = this.t === 1 })
    this.controls.addEventListener('change', () => { if (this.gesture && !this.moved) { this.moved = true; options.onOrbit?.(true) } this.touch() })
    this.controls.addEventListener('end', () => { this.gesture = false; this.labelsStale = true; this.touch() })
    canvas.addEventListener('webglcontextlost', this.lost)
    this.key.castShadow = true
    this.key.shadow.mapSize.setScalar(set.shadow)
    this.key.shadow.bias = -.0005; this.key.shadow.radius = set.softness
    this.floor.receiveShadow = true
    this.floor.renderOrder = -5
    this.scene.add(this.key, this.key.target, this.rim, this.rim.target, this.floor, this.particles.mesh)
    if (options.lamp) this.lamp = new Lamp(this.scene)
    if (software) this.economise()
    this.renderer.setAnimationLoop(this.frame)
  }
  private lost = (event: Event) => { event.preventDefault(); if (!this.disposed) this.options.onError(Error('Graphics context lost')) }
  private touch = () => { this.dirty = Math.max(this.dirty, 2) }

  // ---- Loading ----------------------------------------------------------------------------------
  private async get(name: string) {
    const response = await fetch(this.options.site + this.product.base + name, { signal: this.abort.signal })
    if (!response.ok) throw Error(`${name}: ${response.status}`)
    return response
  }
  private async texture(name: string, color: boolean) {
    const blob = await (await this.get(name)).blob()
    const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    const texture = new THREE.Texture(bitmap)
    texture.flipY = false
    if (color) texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
    texture.needsUpdate = true
    this.textures.push(texture)
    return texture
  }
  async load() {
    try {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      const [model, layout] = await Promise.all([
        this.get(this.product.file).then(r => r.arrayBuffer()).then(buffer => loader.parseAsync(buffer, '')),
        this.get('layout.json').then(r => r.json() as Promise<LayoutFile>),
      ])
      if (this.disposed) return
      this.studio = this.makeStudio()
      this.scene.environment = this.studio
      const sheets = [...new Set(Object.values(layout.types))]
      this.build(model.scene, layout)
      await this.paint(sheets, 0)
      if (this.disposed) return
      this.options.onReady()
      this.touch()
      await this.paint(sheets, 1)
      if (this.quality === 'hd') await this.paint(sheets, 2)
      this.detailed = true
      this.touch()
    } catch (error) { if (!this.disposed && !(error instanceof DOMException && error.name === 'AbortError')) this.options.onError(error) }
  }
  private maps: Record<string, Partial<Record<'col' | 'nrm' | 'orm', THREE.Texture>>> = {}
  private async paint(sheets: string[], step: 0 | 1 | 2) {
    const sizes = { col: [1024, 2048, 4096], nrm: [1024, 2048, 4096], orm: [1024, 2048] }
    await Promise.all(sheets.flatMap(sheet => (['col', 'nrm', 'orm'] as const).map(async map => {
      const size = sizes[map][step]
      if (!size) return
      const next = await this.texture(`${sheet}_${map}_${size}.webp`, map === 'col')
      if (this.disposed) { next.dispose(); return }
      const old = this.maps[sheet]?.[map]
      ;(this.maps[sheet] ??= {})[map] = next
      this.renderer.initTexture(next)
      for (const group of this.groups) if (group.material.userData.sheet === sheet) this.assign(group.material, sheet)
      if (old) { old.dispose(); (old.image as ImageBitmap).close?.() }
      this.touch()
    })))
  }
  private assign(material: THREE.MeshStandardMaterial, sheet: string) {
    const { col = null, nrm = null, orm = null } = this.maps[sheet] ?? {}
    const first = !material.map !== !col || !material.normalMap !== !nrm || !material.aoMap !== !orm
    material.map = col; material.normalMap = nrm; material.aoMap = material.roughnessMap = material.metalnessMap = orm
    if (first) material.needsUpdate = true
  }
  /** A small photographic studio: one large soft light, two strips and a pale floor. */
  private makeStudio() {
    const room = new THREE.Scene(), box = new THREE.BoxGeometry()
    const add = (color: string, power: number, x: number, y: number, z: number, w: number, h: number, d: number) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.scale.set(w, h, d); room.add(m) }
    add('#8f97ab', .55, 0, 0, 0, 40, 24, 40)
    add('#fff5e6', 9, -9, 11, 5, 11, .2, 9)
    add('#ffffff', 5, 8, 11.5, -4, 12, .2, 6)
    add('#dfe9ff', 7, 19, 3, 6, .2, 14, 5)
    add('#ffffff', 6, -19, 4, -7, .2, 13, 4)
    add('#dfe9ff', 5, 0, 5, -19.5, 20, 5, .2)
    add('#ffffff', 2.2, -4, 2, 19.5, 9, 9, .2)
    add('#c8c5c0', .5, 0, -11.8, 0, 40, .2, 40)
    const pmrem = new THREE.PMREMGenerator(this.renderer), texture = pmrem.fromScene(room, .02).texture
    pmrem.dispose(); box.dispose(); room.traverse(o => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose() })
    return texture
  }
  private build(model: THREE.Object3D, layout: LayoutFile) {
    const geometry = new Map<string, THREE.BufferGeometry>()
    model.updateMatrixWorld(true)
    model.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return
      let node: THREE.Object3D = o
      while (node.parent && node.parent !== model) node = node.parent
      const g = (o.geometry as THREE.BufferGeometry).clone(), at = g.getAttribute('position'), plain = new Float32Array(at.count * 3)
      for (let i = 0; i < at.count; i++) for (const c of [0, 1, 2]) plain[i * 3 + c] = at.getComponent(i, c)
      g.setAttribute('position', new THREE.BufferAttribute(plain, 3))
      g.applyMatrix4(o.matrixWorld)
      g.setAttribute('aFinish', g.getAttribute('uv1')); g.deleteAttribute('uv1')
      g.computeBoundingBox()
      geometry.set(node.name.replace(/^W_/, ''), g)
    })
    this.parts.push(...readParts(layout, this.product.kinds))
    this.state = this.parts.map(part => ({ p: [...part.at], turn: 0, wind: 0, a: 0, mark: 0 }))
    for (const type of new Set(this.parts.map(part => part.type))) {
      const parts = this.parts.filter(part => part.type === type), g = geometry.get(type)
      if (!g) throw Error(`Missing shape ${type}`)
      const kind = parts[0].kind, extra = createExtra(), glass = this.product.glass?.[type]
      const material = new THREE.MeshStandardMaterial({ roughness: glass?.rough ?? 1, metalness: glass ? 0 : 1, vertexColors: true })
      if (glass) Object.assign(material, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
      else material.userData.sheet = layout.types[type]
      dress(material, this.shared, extra, glass)
      const mesh = new THREE.InstancedMesh(g, material, parts.length), fx = new THREE.InstancedBufferAttribute(new Float32Array(parts.length * 4), 4), cut = new THREE.InstancedBufferAttribute(new Float32Array(parts.length), 1)
      g.setAttribute('iFx', fx); g.setAttribute('iCut', cut)
      g.setAttribute('iPart', new THREE.InstancedBufferAttribute(Float32Array.from(parts, part => part.index), 1))
      mesh.frustumCulled = false; mesh.receiveShadow = !glass; mesh.castShadow = !glass; mesh.customDepthMaterial = this.depthMaterial
      let tint: THREE.InstancedMesh | null = null
      if (glass) {
        tint = new THREE.InstancedMesh(g, createTintMaterial(this.shared, glass), parts.length)
        tint.instanceMatrix = mesh.instanceMatrix; tint.frustumCulled = false
        tint.renderOrder = 40; mesh.renderOrder = 41
        this.scene.add(tint)
      }
      this.scene.add(mesh)
      const group: Group = { type, kind, parts, mesh, tint, material, id: createIdMaterial(this.shared, this.kindIndex.get(kind.id)!), extra, box: g.boundingBox!, fx, cut }
      this.groups.push(group); this.groupOf.set(type, group)
      for (const part of parts) this.reach.union(this.boxOf(part, part.at))
    }
    if (this.view) { const view = this.view, goal = this.goal; this.view = null; this.show(view, goal, { instant: true }) }
  }
  private axisOf(kindId: string) { return about[this.product.spinAxis?.[kindId] ?? 'z'] }
  private turned = new THREE.Quaternion()
  private wheel = new THREE.Quaternion()
  /** The space a part takes up when it stands at `p`, turned about its axis. */
  private boxOf(part: Part, p: Vec3, turn = 0) {
    this.turned.set(...part.q)
    if (turn) this.turned.premultiply(this.wheel.setFromAxisAngle(this.axisOf(part.kind.id), turn))
    return this.groupOf.get(part.type)?.box.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), this.turned, new THREE.Vector3(1, 1, 1))) ?? new THREE.Box3(new THREE.Vector3(...p), new THREE.Vector3(...p))
  }

  // ---- What is shown ----------------------------------------------------------------------------
  /** Presents a view. The final picture depends only on the view and its control value, not on the route taken to it. */
  show(view: View, value: number, { instant = false, keep = false, duration = 1.15 } = {}) {
    const first = !this.view
    this.view = view
    this.course++
    this.post.renew()
    if (!this.groups.length) { this.goal = this.value = value; return }
    this.remember()
    this.goal = this.value = value
    if (!keep) { this.moved = false; this.heading = null; this.options.onOrbit?.(false) }
    this.length = duration
    this.t = instant || first || this.reduced ? 1 : 0
    if (this.t) this.post.endSweep(); else if (!keep) this.post.sweep()
    this.setCuts(view.cuts?.(value) ?? [])
    this.controls.enabled = this.t === 1
    this.labelsStale = true; this.poseDirty = true
    this.touch()
  }
  private remember() {
    this.anglesFrom = new Map(this.angles)
    this.from = this.state.map(s => ({ ...s, p: [...s.p] })); this.lookFrom = { ...this.look }; this.lightsFrom = new Map(this.lights)
    this.orbitFrom = { ...this.orbit, target: this.orbit.target.clone() }
  }
  setValue(value: number) { this.goal = value; if (this.reduced) this.value = value; this.poseDirty = true; this.labelsStale = true; this.touch() }
  /** For computers that draw in software: a smaller, plain picture, one still per change instead of animation. */
  private economise() {
    this.still = true
    this.scale = .5
    this.post.economise()
    this.setReduced(this.wantsReduced)
    if (this.size.w > 1) this.resize(this.size.w, this.size.h, this.rect)
  }
  setReduced(wanted: boolean) { this.wantsReduced = wanted; const reduced = wanted || this.still; this.reduced = reduced; this.controls.enableDamping = !reduced; if (reduced) { this.post.endSweep(); this.t = 1; this.value = this.goal; this.poseDirty = true; this.controls.enabled = true } this.touch() }
  setLamp(at: LampAt) { if (this.lamp) { this.lamp.at = at; this.touch() } }
  setZoom(on: boolean) { this.controls.enableZoom = on; this.controls.enablePan = on }
  setBlueprint(on: boolean) { this.blueprint = on; if (this.t === 1) { this.lookFrom = { ...this.look }; if (this.reduced) this.look.blue = on ? 1 : 0 } this.touch() }
  /** Follows points on moving parts and reports where they are on every drawn frame, through `onLabels`. */
  setSpots(spots: readonly Spot[]) { this.spots = spots; this.touch() }
  /** A model that is out of sight keeps still. */
  setRunning(on: boolean) { this.running = on; this.touch() }
  setLabels(ids: readonly string[]) { this.labelKinds = ids; this.labelsStale = true; this.touch() }
  /** Highlights components by id; `part` narrows the highlight to one instance. */
  highlight(marks: Record<string, number>, part: string | null = null) { this.marks = new Map(Object.entries(marks)); this.markPart = part; this.marksDirty = true; this.touch() }
  /** Redraws after something that a view reads from outside, such as a movable cut, has changed. */
  refresh() { this.poseDirty = true; this.labelsStale = true; this.touch() }
  /** Lets a finger scroll the page past the picture, or gives every gesture to the model. */
  setPageScroll(on: boolean) { this.canvas.style.touchAction = on ? 'pan-y' : 'none' }
  /** Length, height and depth in centimetres of the largest piece of a component, as it stands in the product. */
  sizeOf(kindId: string): Vec3 | null {
    const area = (v: THREE.Vector3) => v.x * v.y + v.y * v.z + v.x * v.z
    const boxes = this.parts.filter(part => part.kind.id === kindId).map(part => this.boxOf(part, part.at).getSize(new THREE.Vector3())).sort((a, b) => area(b) - area(a))
    return boxes.length ? [boxes[0].x, boxes[0].y, boxes[0].z] : null
  }
  /** Shows and frames only the given components of the view, or everything again with `null`. */
  isolate(ids: readonly string[] | null) { this.isolated = ids ? new Set(ids) : null; if (this.moved) this.refit(); else this.animate() }
  hide(names: ReadonlySet<string>) { this.hidden = names; this.animate() }
  resetCamera() { this.course++; this.moved = false; this.heading = null; this.options.onOrbit?.(false); this.animate() }
  /** Frames the visible parts again from the direction the visitor has chosen. */
  refit() { if (this.moved) this.face(THREE.MathUtils.radToDeg(this.orbit.az), THREE.MathUtils.radToDeg(this.orbit.el)) }
  /** Looks from a given direction, in degrees. */
  face(az: number, el: number) { this.course++; this.heading = { az, el }; this.moved = false; this.options.onOrbit?.(true); this.animate() }
  private animate() {
    if (!this.groups.length) return
    this.remember()
    for (const slot of this.slots) slot.from = slot.at
    this.t = this.reduced ? 1 : 0; this.length = .65; this.controls.enabled = this.reduced; this.poseDirty = true; this.labelsStale = true; this.touch()
  }
  resize(width: number, height: number, rect: Rect) {
    const dpr = Math.min(window.devicePixelRatio || 1, settings[this.quality].density) * this.scale
    const same = this.size.w === width && this.size.h === height && this.size.dpr === dpr
    this.size = { w: width, h: height, dpr }
    this.rect = rect
    // Only the free area changes when a card opens; the picture itself keeps its size.
    if (!same) {
      this.renderer.setPixelRatio(dpr)
      this.renderer.setSize(width, height, false)
      this.post.resize(Math.floor(width * dpr), Math.floor(height * dpr))
    }
    this.focus.set((rect.x + rect.w / 2) / width, 1 - (rect.y + rect.h / 2) / height)
    this.labelsStale = true
    this.poseDirty = true
    this.dirty = 3
  }
  private visible(part: Part) { return !this.hidden.has(part.name) && !this.hidden.has(part.kind.id) && (!this.isolated || this.isolated.has(part.kind.id)) }
  private edge(axis: Axis, keep: number) { const i = axes[axis]; return keep < 0 ? this.reach.max.getComponent(i) + 3 : this.reach.min.getComponent(i) - 3 }
  private setCuts(cuts: Cut[]) {
    for (const slot of this.slots) { slot.from = slot.at; slot.leaving = slot.on; slot.to = this.edge(slot.axis, slot.keep) }
    for (const cut of cuts) {
      let slot = this.slots.find(s => s.on && s.leaving && s.axis === cut.axis && s.keep === cut.keep && String(s.only) === String(cut.only))
      if (!slot) {
        slot = this.slots.find(s => !s.on)
        if (!slot) { if (this.slots.length < 4) { slot = { axis: cut.axis, keep: cut.keep, at: 0, from: 0, to: 0, on: true, leaving: false, skip: [] }; this.slots.push(slot) } else slot = this.slots.find(s => s.leaving)! }
        // A cut confined to a few parts belongs to the demonstration, so it does not sweep in.
        Object.assign(slot, { axis: cut.axis, keep: cut.keep, from: cut.only ? cut.at : this.edge(cut.axis, cut.keep) })
      }
      Object.assign(slot, { on: true, leaving: false, to: cut.at, skip: cut.skip ?? [], only: cut.only })
    }
  }

  // ---- Per-frame state --------------------------------------------------------------------------
  private applies(cut: { skip?: readonly string[]; only?: readonly string[] }, part: Part) { return (!cut.only || matches(part, cut.only)) && !(cut.skip && matches(part, cut.skip)) }
  private fit(camera: Camera): Orbit {
    const view = this.view!, az = THREE.MathUtils.degToRad(camera.az), el = THREE.MathUtils.degToRad(camera.el), box = new THREE.Box3(), points: THREE.Vector3[] = []
    const cuts = view.cuts?.(this.value) ?? []
    const corners = (b: THREE.Box3) => { for (let i = 0; i < 8; i++) points.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); box.union(b) }
    if (camera.box && !this.isolated) corners(new THREE.Box3(new THREE.Vector3(...camera.box[0]), new THREE.Vector3(...camera.box[1])))
    else for (const part of this.parts) {
      if (!this.visible(part) || camera.fit && !this.isolated && !camera.fit(part)) continue
      const pose = view.place(part, this.value)
      if (!pose) continue
      const b = this.boxOf(part, pose.p, pose.turn)
      for (const cut of cuts) if (this.applies(cut, part)) { const i = axes[cut.axis]; if (cut.keep < 0) b.max.setComponent(i, Math.min(b.max.getComponent(i), cut.at)); else b.min.setComponent(i, Math.max(b.min.getComponent(i), cut.at)) }
      if (!b.isEmpty()) corners(b)
    }
    if (!points.length) corners(new THREE.Box3(new THREE.Vector3(-10, 0, -10), new THREE.Vector3(10, 20, 10)))
    this.bounds.copy(box)
    const { h } = this.size, half = Math.tan(THREE.MathUtils.degToRad(camera.fov ?? 28) / 2), pad = camera.pad ?? 1.06
    const ty = half / pad, tx = half * this.rect.w / this.rect.h / pad
    const back = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)), up = new THREE.Vector3().crossVectors(back, right)
    let A = -1e9, B = -1e9, C = -1e9, D = -1e9
    for (const p of points) { const a = p.dot(right), b = p.dot(up), c = p.dot(back); A = Math.max(A, a + tx * c); B = Math.max(B, -a + tx * c); C = Math.max(C, b + ty * c); D = Math.max(D, -b + ty * c) }
    const eye = new THREE.Vector3().addScaledVector(right, (A - B) / 2).addScaledVector(up, (C - D) / 2).addScaledVector(back, Math.max((A + B) / 2 / tx, (C + D) / 2 / ty))
    const dist = Math.max(4, eye.dot(back) - box.getCenter(new THREE.Vector3()).dot(back))
    const [across, above] = camera.aside ?? [0, 0]
    eye.addScaledVector(right, -across * 2 * half * dist * this.rect.w / this.rect.h).addScaledVector(up, -above * 2 * half * dist)
    return { target: eye.addScaledVector(back, -dist), az, el, dist, tan: half * h / this.rect.h }
  }
  private aim(o: Orbit) {
    const c = this.camera, { w, h } = this.size
    c.position.set(Math.sin(o.az) * Math.cos(o.el), Math.sin(o.el), Math.cos(o.az) * Math.cos(o.el)).multiplyScalar(o.dist).add(o.target)
    c.up.set(0, 1, 0); c.lookAt(o.target)
    c.fov = THREE.MathUtils.radToDeg(Math.atan(o.tan) * 2); c.aspect = w / h
    c.near = Math.max(.3, o.dist * .04); c.far = Math.max(600, o.dist * 6)
    c.setViewOffset(w, h, w / 2 - (this.rect.x + this.rect.w / 2), h / 2 - (this.rect.y + this.rect.h / 2), w, h)
    c.updateMatrixWorld()
    this.controls.target.copy(o.target)
    this.controls.minDistance = o.dist * .2; this.controls.maxDistance = o.dist * 2.2
  }
  private live(view: View) { return !this.reduced && this.running && (!!view.runs || !!view.current || !!view.streams || Object.values(view.spin?.(this.value) ?? {}).some(speed => speed)) }
  private frame = (now: number) => {
    if (this.disposed || !this.groups.length || !this.view || this.size.w < 2) return
    const dt = this.last ? Math.min(.25, (now - this.last) / 1000) : 1 / 60, gap = this.last ? now - this.last : 0
    this.last = now
    const view = this.view, live = this.live(view)
    this.post.advance(dt)
    const moving = this.t < 1 || this.post.sweeping || Math.abs(this.goal - this.value) > 1e-4 || Math.abs(this.look.blue - (this.blueprint ? 1 : 0)) > .002
    if (this.moved) this.controls.update()
    const turned = !this.seen.equals(this.camera.position), changed = moving || turned || this.dirty > 0
    if (!live && !changed && this.post.complete) return
    this.crawl = gap > 220 ? this.crawl + 1 : 0
    // Loading makes even a fast computer stutter, so slow frames count for less until it is over.
    if (this.crawl > (this.detailed ? 5 : 14) && !this.still) this.economise()
    if (live) this.clock += dt
    if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.length); this.poseDirty = true; if (this.t === 1) { if (!live) this.clock = 0; this.controls.enabled = true; for (const slot of this.slots) if (slot.leaving) { slot.on = false; slot.leaving = false } } }
    if (this.value !== this.goal) { const k = 1 - Math.exp(-dt * 14); this.value = Math.abs(this.goal - this.value) < .001 ? this.goal : mix(this.value, this.goal, k); this.poseDirty = true; this.labelsStale = true }
    const spinning = live && (!!view.spin || !!view.runs)
    if (spinning) this.poseDirty = true
    this.post.prepare({ changed: changed || spinning, moving: moving || turned, live, gap: this.detailed ? gap : 0 })
    this.dirty--
    this.render(dt)
  }
  private angles = new Map<string, number>()
  /** Where the spinning parts stood when the view last changed. */
  private anglesFrom = new Map<string, number>()
  private render(dt = 0) {
    const view = this.view!, e = ease(this.t), live = this.live(view), time = live ? this.clock : 0
    if (this.reduced || this.t >= 1) this.look.blue = this.reduced ? (this.blueprint ? 1 : 0) : Math.abs(this.look.blue - (this.blueprint ? 1 : 0)) < .01 ? (this.blueprint ? 1 : 0) : mix(this.look.blue, this.blueprint ? 1 : 0, .16)
    this.look.tone = mix(this.lookFrom.tone, view.tone, e)
    const spin = view.spin?.(this.value)
    // Parts at rest always lie as they were modelled, so a settled view never depends on how long another one ran.
    // After a view in which they turned, they first finish their turn in the same direction.
    if (this.reduced || (!spin && this.t >= 1)) this.angles.clear()
    else if (!spin) for (const [id, from] of this.anglesFrom) this.angles.set(id, from + (Math.sign(from) * Math.PI * 2 - from) * e)
    else for (const [id, speed] of Object.entries(spin)) this.angles.set(id, ((this.angles.get(id) ?? 0) + (speed ?? 0) * dt * Math.PI * 2) % (Math.PI * 2))
    const posed = this.poseDirty || this.t < 1
    if (posed || this.marksDirty) { this.pose(e); this.poseDirty = this.marksDirty = false; if (posed) this.shadowDirty = true }
    if (!this.moved) {
      if (posed) {
        const base = this.fit({ ...view.camera(this.value, this.rect.w / this.rect.h), ...this.heading }), from = this.orbitFrom
        this.orbit = e >= 1 || !from ? base : { target: from.target.clone().lerp(base.target, e), az: turnMix(from.az, base.az, e), el: mix(from.el, base.el, e), dist: Math.exp(mix(Math.log(from.dist), Math.log(base.dist), e)), tan: mix(from.tan, base.tan, e) }
        if (!this.lamp) this.aim(this.orbit)
      }
      if (this.lamp) this.aim(this.lamp.lean(this.orbit))
    } else {
      const d = this.camera.position.clone().sub(this.controls.target), dist = d.length()
      this.orbit = { ...this.orbit, target: this.controls.target.clone(), dist, el: Math.asin(d.y / dist), az: Math.atan2(d.x, d.z) }
    }
    if (view.streams) this.particles.update(view.streams(this.value), time, this.reduced ? 1 : Math.max(0, e * 2 - 1)); else this.particles.mesh.visible = false
    this.showScreens(view.decals?.(this.value) ?? [], Math.max(0, e * 2 - 1))
    this.stage(time, e)
    this.lamp?.place(this.camera, this.bounds)
    this.closeCuts()
    if (this.shadowDirty) { this.renderer.shadowMap.needsUpdate = true; this.shadowDirty = false }
    const { renderer } = this, marked = this.marks.size > 0, tone = this.look.tone, sweeping = this.post.sweeping, plain = this.look.blue > .99 && !sweeping
    this.post.shift(this.camera, () => {
      renderer.setRenderTarget(this.post.scene)
      renderer.render(this.scene, this.camera)
      if (marked || this.look.blue > 0 || sweeping) this.drawIds(this.post.id, this.camera)
      this.post.finish(this.camera, { ao: plain ? 0 : .9, bloom: plain ? 0 : mix(.05, .16, tone), outline: marked ? 1 : 0, blueprint: this.look.blue, top: light.top.clone().lerp(dark.top, tone), bottom: light.bottom.clone().lerp(dark.bottom, tone), line: display(tone > .45 || this.look.blue > .5 ? '#ffc23d' : '#2443c4'), focus: this.focus, span: [(this.rect.x - this.rect.w * .1) / this.size.w, (this.rect.x + this.rect.w * 1.1) / this.size.w], radius: Math.max(.12, Math.min(3, this.orbit.dist * .018)), dpr: this.size.dpr })
    })
    this.seen.copy(this.camera.position)
    if (this.t === 1 && this.value === this.goal && this.labelsStale && this.labelKinds.length) { this.findAnchors(); this.labelsStale = false }
    this.sendLabels()
  }
  private pose(e: number) {
    const view = this.view!, m = new THREE.Matrix4(), q = new THREE.Quaternion(), roll = new THREE.Quaternion(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), time = this.live(view) ? this.clock : 0
    const cuts = view.cuts?.(this.value) ?? []
    for (const slot of this.slots) { if (!slot.on) continue; const cut = cuts.find(c => !slot.leaving && c.axis === slot.axis && c.keep === slot.keep && String(c.only) === String(slot.only)); if (cut) slot.to = cut.at; slot.at = mix(slot.from, slot.to, e) }
    this.shared.uCut.value.forEach((v, i) => {
      const slot = this.slots[i]
      if (!slot?.on) { v.set(0, 0, 0, 1); return }
      const n = [0, 0, 0]; n[axes[slot.axis]] = slot.keep; v.set(n[0], n[1], n[2], -slot.keep * slot.at)
    })
    for (const group of this.groups) {
      let any = false
      const angle = this.angles.get(group.kind.id) ?? 0, axis = this.axisOf(group.kind.id)
      group.parts.forEach((part, i) => {
        const s = this.state[part.index], f = this.from[part.index] ?? s, pose = view.place(part, this.value, time), show = pose && this.visible(part)
        if (pose) { const k = f.a < .01 ? 1 : e; for (const c of [0, 1, 2] as const) s.p[c] = mix(f.p[c], pose.p[c], k); s.turn = turnMix(f.turn, pose.turn ?? 0, k); s.wind = mix(f.wind, pose.wind ?? 0, k) }
        s.a = mix(f.a, show ? 1 : 0, show ? Math.min(1, e * 1.6) : Math.min(1, e * 2.2))
        s.mark = this.markPart ? (part.name === this.markPart ? 1 : (this.marks.get(part.kind.id) ?? 0) * .001) : this.marks.get(part.kind.id) ?? 0
        if (s.a > .004) any = true
        q.set(...part.q)
        if (angle + s.turn) q.premultiply(roll.setFromAxisAngle(axis, angle + s.turn))
        if (s.a <= .004) m.makeScale(0, 0, 0); else m.compose(at.set(...s.p), q, one)
        group.mesh.setMatrixAt(i, m)
        group.fx.setXYZW(i, s.a, s.mark, s.wind, this.product.coils?.[group.type] ?? 0)
        group.cut.setX(i, this.maskOf(part))
      })
      group.mesh.visible = any
      if (group.tint) group.tint.visible = any
      group.mesh.instanceMatrix.needsUpdate = group.fx.needsUpdate = group.cut.needsUpdate = true
    }
  }
  private maskOf(part: Part) {
    let mask = 0
    this.slots.forEach((slot, i) => { if (slot.on && this.applies(slot, part)) mask += 1 << i })
    return mask
  }
  /** Lights, surroundings and light given off by the product. */
  private stage(time: number, e: number) {
    const { tone } = this.look, view = this.view!, az = this.orbit.az, box = this.bounds
    this.scene.environmentIntensity = mix(.72, .17, tone)
    this.scene.environmentRotation.set(0, az, 0)
    const centre = box.getCenter(new THREE.Vector3()), radius = Math.max(4, box.getSize(new THREE.Vector3()).length() / 2)
    const aim = (l: THREE.DirectionalLight, a: number, el: number) => { l.position.set(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)).multiplyScalar(radius * 2.2).add(centre); l.target.position.copy(centre); l.target.updateMatrixWorld() }
    const base = this.moved && this.orbitFrom ? THREE.MathUtils.degToRad(view.camera(this.value, this.rect.w / this.rect.h).az) : az
    aim(this.key, base - .85, .92); this.key.intensity = mix(2.9, .7, tone); aim(this.rim, base + 2.5, .5); this.rim.intensity = mix(1.1, .9, tone)
    const c = this.key.shadow.camera, r = radius * 1.06
    if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = radius * .6; c.far = radius * 5; c.updateProjectionMatrix(); this.shadowDirty = true }
    this.key.shadow.normalBias = .01 + radius * .0018
    this.shared.uFlow.value = time * .55; this.shared.uDark.value = tone
    const lit = view.light?.(this.value) ?? {}
    for (const group of this.groups) {
      const flow = view.current?.[group.kind.id], goal = lit[group.kind.id] ?? still, from = this.lightsFrom.get(group.kind.id) ?? still, now = goal.map((v, i) => mix(from[i], v, e)) as Vec3
      group.extra.flowOn.value = flow ? e : 0
      if (flow) group.extra.flow.value.set(...flow)
      group.extra.light.value.set(...now); this.lights.set(group.kind.id, now)
    }
    const y = view.floor ?? box.min.y, material = this.floor.material as THREE.ShadowMaterial
    this.floor.position.set(centre.x, y - .02, centre.z)
    material.opacity = mix(.34, .5, tone); this.floor.visible = (view.floor !== undefined || !view.camera(this.value, 1).box) && this.camera.position.y > y + .5 && this.look.blue < .5
  }

  // ---- Luminous pictures ------------------------------------------------------------------------
  private showScreens(decals: Decal[], strength: number) {
    for (const screen of this.screens.values()) screen.mesh.visible = false
    for (const decal of decals) {
      let screen = this.screens.get(decal.id)
      if (!screen) {
        const canvas = document.createElement('canvas'); [canvas.width, canvas.height] = decal.pixels
        const texture = new THREE.CanvasTexture(canvas), material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
        texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), material)
        if (decal.face === 'up') mesh.rotation.x = -Math.PI / 2
        mesh.renderOrder = 30; mesh.frustumCulled = false
        screen = { mesh, texture, context: canvas.getContext('2d')!, drawn: NaN }
        this.screens.set(decal.id, screen); this.scene.add(mesh)
      }
      screen.mesh.visible = decal.power * strength > .003
      screen.mesh.position.set(...decal.at); screen.mesh.scale.set(...decal.size, 1)
      screen.mesh.material.color.setScalar(decal.power * strength)
      const key = decal.key ?? this.value
      if (screen.drawn !== key) { screen.context.clearRect(0, 0, ...decal.pixels); decal.draw(screen.context, this.value, this.slice); screen.texture.needsUpdate = true; screen.drawn = key }
    }
  }
  private sections = new Map<string, number[][]>()
  /** The context maps centimetres right and towards the reader to its own x and y before this is called. */
  private slice: Slice = (context, type, height) => {
    const key = `${type}:${height.toFixed(3)}`, box = this.groupOf.get(type)?.box
    if (!box) return
    let rows = this.sections.get(key)
    const count = 220, step = (box.max.z - box.min.z) / count
    if (!rows) {
      const g = this.groupOf.get(type)!.mesh.geometry, at = g.getAttribute('position').array, index = g.getIndex()!.array
      rows = Array.from({ length: count }, () => [])
      for (let i = 0; i < index.length; i += 3) {
        const hits: number[] = []
        for (let k = 0; k < 3; k++) {
          const a = index[i + k] * 3, b = index[i + (k + 1) % 3] * 3, u = at[a + 1] - height, v = at[b + 1] - height
          if (u < 0 !== v < 0) { const t = u / (u - v); hits.push(at[a] + (at[b] - at[a]) * t, at[a + 2] + (at[b + 2] - at[a + 2]) * t) }
        }
        if (hits.length < 4) continue
        const [x0, z0, x1, z1] = hits, lo = Math.min(z0, z1), hi = Math.max(z0, z1)
        for (let row = Math.max(0, Math.ceil((lo - box.min.z) / step - .5)); row < count && box.min.z + (row + .5) * step < hi; row++) rows[row].push(x0 + (x1 - x0) * (box.min.z + (row + .5) * step - z0) / (z1 - z0))
      }
      for (const row of rows) row.sort((a, b) => a - b)
      if (this.sections.size > 80) this.sections.clear()
      this.sections.set(key, rows)
    }
    rows.forEach((row, i) => { for (let k = 0; k + 1 < row.length; k += 2) context.fillRect(row[k], box.min.z + i * step, row[k + 1] - row[k], step * 1.15) })
  }

  /** Closes the solids that a cut plane passes through. */
  private closeCuts() {
    for (const entry of this.caps.values()) { entry.cap.visible = entry.back.visible = entry.front.visible = false }
    let order = 1
    this.slots.forEach((slot, i) => {
      if (!slot.on) return
      const axis = axes[slot.axis], eye = this.camera.position.getComponent(axis)
      if (slot.keep * (eye - slot.at) >= 0) return
      for (const group of this.groups) {
        if (!group.mesh.visible || group.tint || this.product.open?.includes(group.type)) continue
        let mask = -1, mark = 0, fade = 0, shift: Vec3 = [0, 0, 0]
        for (const part of group.parts) {
          const s = this.state[part.index], own = this.maskOf(part)
          if (s.a < .5 || !(own >> i & 1)) continue
          const b = this.boxOf(part, s.p, s.turn)
          if (slot.at <= b.min.getComponent(axis) || slot.at >= b.max.getComponent(axis)) continue
          mask = own; mark = Math.max(mark, s.mark); fade = Math.max(fade, s.a); shift = [s.p[0] - part.at[0], s.p[1] - part.at[1], s.p[2] - part.at[2]]
        }
        if (mask < 0) continue
        const entry = this.capFor(group, i)
        entry.back.visible = entry.front.visible = entry.cap.visible = true
        entry.back.renderOrder = order; entry.front.renderOrder = order + .1; entry.cap.renderOrder = order + .2
        order += .5
        entry.cap.position.set(0, 0, 0); entry.cap.position.setComponent(axis, slot.at + slot.keep * .001)
        entry.cap.rotation.set(axis === 1 ? -Math.PI / 2 : 0, axis === 0 ? Math.PI / 2 : 0, 0)
        entry.own.uMask.value = mask; entry.own.uMark.value = mark; entry.own.uFade.value = fade; entry.own.uShift.value.set(...shift)
      }
    })
  }
  private capFor(group: Group, plane: number) {
    const key = `${group.type}:${plane}`, old = this.caps.get(key)
    if (old) return old
    const { mesh, kind, extra } = group, { insides } = this.product
    const counter = (back: boolean) => {
      const name = `${plane}${back}`; let material = this.counters.get(name)
      if (!material) { material = createCountMaterial(this.shared, plane, back); this.counters.set(name, material) }
      const copy = new THREE.InstancedMesh(mesh.geometry, material, 1)
      copy.instanceMatrix = mesh.instanceMatrix; copy.count = mesh.count; copy.frustumCulled = false
      return copy
    }
    const material = createCapMaterial(this.shared, extra, plane, insides[kind.id] ?? insides[kind.family]), own = material.userData as Record<string, THREE.IUniform>
    const cap = new THREE.Mesh(this.quad, material), entry: Cap = { back: counter(true), front: counter(false), cap, own, material, id: createCapIdMaterial(this.shared, own, this.kindIndex.get(kind.id)!) }
    cap.frustumCulled = false; cap.receiveShadow = true
    cap.onAfterRender = () => this.renderer.clearStencil()
    this.scene.add(entry.back, entry.front, cap)
    this.caps.set(key, entry)
    return entry
  }

  // ---- Picking and labels -----------------------------------------------------------------------
  private drawIds(target: THREE.WebGLRenderTarget, camera: THREE.Camera) {
    const off = [this.floor, this.particles.mesh, ...[...this.screens.values()].map(screen => screen.mesh), ...this.groups.flatMap(group => group.tint ?? [])].filter(o => o.visible)
    for (const o of off) o.visible = false
    for (const group of this.groups) group.mesh.material = group.id
    for (const entry of this.caps.values()) entry.cap.material = entry.id
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.scene, camera)
    for (const group of this.groups) group.mesh.material = group.material
    for (const entry of this.caps.values()) entry.cap.material = entry.material
    for (const o of off) o.visible = true
  }
  private probeAt(w: number, h: number, area?: Rect) {
    this.probe.setSize(w, h)
    const camera = this.camera, view = { ...camera.view! }
    if (area) camera.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX + area.x, view.offsetY + area.y, area.w, area.h)
    this.drawIds(this.probe, camera)
    camera.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height)
    const ids = new Uint16Array(w * h * 4), depth = new Uint16Array(w * h * 4)
    this.renderer.readRenderTargetPixels(this.probe, 0, 0, w, h, ids, undefined, 0)
    this.renderer.readRenderTargetPixels(this.probe, 0, 0, w, h, depth, undefined, 1)
    this.renderer.setRenderTarget(null)
    return { ids, depth }
  }
  private at(x: number, y: number, depth: number) {
    const p = new THREE.Vector3(x / this.size.w * 2 - 1, 1 - y / this.size.h * 2, .5).applyMatrix4(this.camera.projectionMatrixInverse)
    return p.multiplyScalar(-depth / p.z).applyMatrix4(this.camera.matrixWorld)
  }
  /** The component under a point of the canvas, in CSS pixels. */
  pick(x: number, y: number): Pick | null {
    if (!this.groups.length || !this.camera.view) return null
    const { ids, depth } = this.probeAt(1, 1, { x: x - .5, y: y - .5, w: 1, h: 1 }), read = (v: number) => Math.round(THREE.DataUtils.fromHalfFloat(v) * 255)
    const far = THREE.DataUtils.fromHalfFloat(depth[3]), kind = this.product.kinds[read(ids[2]) - 1]
    if (!kind || far <= 0) return null
    let part: Part | undefined = this.parts[read(ids[0]) + read(ids[1]) * 256]
    if (!part) {
      const p = this.at(x, y, far); let best = 1e9
      for (const item of this.parts) { const s = this.state[item.index]; if (item.kind !== kind || s.a < .5) continue; const d = this.boxOf(item, s.p, s.turn).distanceToPoint(p); if (d < best) { best = d; part = item } }
    }
    return { id: kind.id, part, count: this.parts.filter(item => item.kind === kind).length, x, y }
  }
  private findAnchors() {
    const w = 288, h = Math.max(40, Math.round(w * this.size.h / this.size.w)), { ids, depth } = this.probeAt(w, h), read = (v: number) => Math.round(THREE.DataUtils.fromHalfFloat(v) * 255)
    const map = new Uint8Array(w * h)
    for (let i = 0; i < w * h; i++) map[i] = read(ids[i * 4 + 2])
    const far = new Float32Array(w * h), get = (i: number, j: number, k: number) => i < 0 || j < 0 || i >= w || j >= h || map[j * w + i] !== k ? 0 : far[j * w + i]
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = map[j * w + i]; far[j * w + i] = k ? 1 + Math.min(get(i - 1, j, k), get(i, j - 1, k), get(i - 1, j - 1, k), get(i + 1, j - 1, k)) : 0 }
    for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const k = map[j * w + i]; if (k) far[j * w + i] = Math.min(far[j * w + i], 1 + Math.min(get(i + 1, j, k), get(i, j + 1, k), get(i + 1, j + 1, k), get(i - 1, j + 1, k))) }
    const sx = this.size.w / w, sy = this.size.h / h, r = this.rect, taken: [number, number][] = []
    this.anchors = this.labelKinds.map(id => {
      const k = this.kindIndex.get(id); let best = 0, spot = -1
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const n = j * w + i
        if (map[n] !== k) continue
        const x = (i + .5) * sx, y = this.size.h - (j + .5) * sy
        if (x < r.x + 14 || x > r.x + r.w - 14 || y < r.y + 14 || y > r.y + r.h - 14) continue
        const crowd = taken.reduce((c, [a, b]) => Math.min(c, Math.hypot(a - x, b - y)), 1e9)
        const score = Math.min(far[n], 9) * (crowd < 30 ? .08 : crowd < 52 ? .6 : 1) * (1 - .25 * Math.hypot(x - r.x - r.w / 2, y - r.y - r.h / 2) / Math.max(r.w, r.h))
        if (score > best) { best = score; spot = n }
      }
      if (spot < 0) return { id, at: null }
      const x = (spot % w + .5) * sx, y = this.size.h - (Math.floor(spot / w) + .5) * sy
      taken.push([x, y])
      return { id, at: this.at(x, y, THREE.DataUtils.fromHalfFloat(depth[spot * 4 + 3])) }
    })
  }
  private sendLabels() {
    if (!this.options.onLabels) return
    if (this.spots.length) { this.options.onLabels(this.spots.flatMap(spot => { const at = this.pointOn(spot); return at ? [this.onScreen(spot.id, at, true)] : [] })); return }
    const ready = this.t === 1 && !this.labelsStale
    this.options.onLabels(this.anchors.map(({ id, at }) => at ? this.onScreen(id, at, ready) : { id, x: 0, y: 0, shown: false }))
  }
  private onScreen(id: string, at: THREE.Vector3, shown: boolean): Label {
    const p = at.clone().project(this.camera)
    return { id, x: (p.x + 1) / 2 * this.size.w, y: (1 - p.y) / 2 * this.size.h, shown }
  }
  private pointOn({ part: name, at }: Spot) {
    const part = this.parts.find(p => p.name === name)
    if (!part) return null
    const { p, turn } = this.state[part.index], box = this.tightBoxOf(part)
    const point = new THREE.Vector3(...at).multiply(box.getSize(new THREE.Vector3())).add(box.min)
    if (turn) point.applyAxisAngle(this.axisOf(part.kind.id), turn)
    return point.add(new THREE.Vector3(...p))
  }
  private tight = new Map<string, THREE.Box3>()
  /** The exact box of a part round its own centre. `boxOf` turns the box of the shape, which is too large for a part stored at an angle. */
  private tightBoxOf(part: Part) {
    let box = this.tight.get(part.name)
    if (!box) {
      box = new THREE.Box3()
      const at = this.groupOf.get(part.type)?.mesh.geometry.getAttribute('position'), q = new THREE.Quaternion(...part.q), v = new THREE.Vector3()
      if (at) for (let i = 0; i < at.count; i++) box.expandByPoint(v.fromBufferAttribute(at, i).applyQuaternion(q))
      else box.expandByPoint(v)
      this.tight.set(part.name, box)
    }
    return box
  }
  /** Turns, tilts or zooms the view from the keyboard. */
  nudge(turn: number, tilt: number, zoom = 1) {
    if (this.t < 1) return
    const { clamp } = THREE.MathUtils
    this.moved = true; this.options.onOrbit?.(true)
    this.aim({ ...this.orbit, az: this.orbit.az + turn, el: clamp(this.orbit.el + tilt, -1.2, 1.5), dist: clamp(this.orbit.dist * zoom, this.controls.minDistance, this.controls.maxDistance) })
    this.controls.update(); this.labelsStale = true; this.touch()
  }
  /** Draws the current state at once and returns it as a picture. */
  picture(type = 'image/webp', quality = .86) { this.post.endSweep(); this.t = 1; this.value = this.goal; this.poseDirty = true; this.post.finishNow(() => this.render()); return this.canvas.toDataURL(type, quality) }
  /** True once everything asked for has arrived and its last frame is drawn. */
  get resting() { return this.t === 1 && !this.post.sweeping && this.value === this.goal && Math.abs(this.look.blue - (this.blueprint ? 1 : 0)) <= .002 && this.dirty <= 0 && (this.post.complete || !!this.view && this.live(this.view)) }
  get stats() { return { still: this.still, detailed: this.detailed && this.resting, calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, scale: this.scale * this.post.scale, t: this.t, value: this.value, moved: this.moved } }

  dispose() {
    this.disposed = true
    this.abort.abort()
    this.renderer.setAnimationLoop(null)
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    this.controls.dispose(); this.particles.dispose(); this.post.dispose(); this.probe.dispose(); this.quad.dispose(); this.depthMaterial.dispose()
    for (const texture of [...this.textures, this.studio, ...[...this.screens.values()].map(screen => screen.texture)]) texture?.dispose()
    this.scene.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of Array.isArray(o.material) ? o.material : [o.material]) (m as THREE.Material).dispose() } })
    for (const group of this.groups) group.id.dispose()
    for (const entry of this.caps.values()) entry.id.dispose()
    this.renderer.dispose()
  }
}
