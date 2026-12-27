import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { createExtraScene, type ExtraScene } from './extras'
import { kinds, type Kind } from './kinds'
import { readParts, type LayoutFile, type Part, type Vec3 } from './layout'
import { createCapIdMaterial, createCapMaterial, createCountMaterial, createDepthMaterial, createExtra, createIdMaterial, createShared, dress, insides, type Extra } from './material'
import { Particles } from '../../../ui/model/particles'
import { settings, type Quality } from '../../../ui/model/pace'
import { Lamp, type LampAt } from '../../../ui/model/lamp'
import type { Spot } from '../../../ui/model/opening'
import { Post } from '../../../ui/model/post'
import { crustBody, openSockets, pool } from './shapes'
import { streamLooks, type Axis, type Camera, type Cut, type ExtraId, type Pose, type View } from './views'

export type Rect = { x: number; y: number; w: number; h: number }
export type Label = { id: string; x: number; y: number; shown: boolean }
/** `id` names a component of the cell (kinds.ts) or a piece of equipment (equipment.ts). */
export type Pick = { id: string; part?: Part; count: number; x: number; y: number }
type Options = { base: string; quality: Quality; /** Puts a lamp in the scene, moved with `setLamp`. */ lamp?: boolean; onReady: () => void; onError: (error: unknown) => void; onLabels?: (labels: Label[]) => void; onOrbit?: (moved: boolean) => void }
type Group = { type: string; kind: Kind; parts: Part[]; mesh: THREE.InstancedMesh; material: THREE.MeshStandardMaterial; id: THREE.ShaderMaterial; extra: Extra; box: THREE.Box3; fx: THREE.InstancedBufferAttribute; cut: THREE.InstancedBufferAttribute }
type Slot = { axis: Axis; keep: 1 | -1; at: number; from: number; to: number; on: boolean; leaving: boolean; skip: readonly string[] }
type State = { p: Vec3; tilt: number; s: Vec3; a: number; mark: number }
type Orbit = { target: THREE.Vector3; az: number; el: number; dist: number; tan: number }

const axes: Record<Axis, 0 | 1 | 2> = { x: 0, y: 1, z: 2 }
const ease = (t: number) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
const mix = (a: number, b: number, t: number) => t === 1 ? b : a + (b - a) * t
const turnMix = (a: number, b: number, t: number) => a + (THREE.MathUtils.euclideanModulo(b - a + Math.PI, Math.PI * 2) - Math.PI) * t
const kindIndex = new Map(kinds.map((kind, index) => [kind.id, index + 1]))
const flat: readonly string[] = ['bath_glow', 'crust_field', 'hood_seal', 'hood_wiper', 'hood_bracket', 'hood_joint']
/** Backgrounds are display colours: they bypass the film curve so that they match the page around the picture. */
const display = (hex: string) => new THREE.Color(hex).convertLinearToSRGB()
const light = { top: display('#f7f8fc'), bottom: display('#d3daee') }, dark = { top: display('#262c5c'), bottom: display('#0d1030') }

/** The equipment an object belongs to, or an empty string. */
const partOf = (o: THREE.Object3D | null): string => !o ? '' : typeof o.userData.part === 'string' ? o.userData.part : partOf(o.parent)
const tints: Partial<Record<string, string>> = { block: '#7f8898', 'cathode-block': '#868e9c', ramming: '#868e9c' }

export class CellEngine {
  readonly parts: Part[] = []
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, .05, 400)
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
  private look = { tone: 0, hall: 0, glow: 0, closed: 0, clear: 0, blue: 0 }
  private lookFrom = { ...this.look }
  private orbit: Orbit = { target: new THREE.Vector3(), az: 0, el: .2, dist: 20, tan: .25 }
  private orbitFrom: Orbit | null = null
  private moved = false
  /** A drag or pinch is under way. A press alone does not count as moving the camera. */
  private gesture = false
  /** Direction chosen by the visitor, in degrees; the distance still follows the parts shown. */
  private heading: { az: number; el: number } | null = null
  private rect: Rect = { x: 0, y: 0, w: 1, h: 1 }
  private size = { w: 1, h: 1, dpr: 1 }
  private scale = 1
  private key = new THREE.DirectionalLight('#fff6ea', 3)
  private rim = new THREE.DirectionalLight('#dfe8ff', 1.2)
  private floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .3, depthWrite: false }))
  private sky: THREE.Mesh | null = null
  private ground: THREE.Mesh | null = null
  private studio: THREE.Texture | null = null
  private hallEnv: THREE.Texture | null = null
  private particles = new Particles(streamLooks)
  private extras = new Map<ExtraId, ExtraScene>()
  private stones: { mesh: THREE.InstancedMesh; index: number[] }[] = []
  private stoneData: { shape: number; p: Vec3; q: THREE.Quaternion; s: Vec3; owner: number; spill: boolean }[] = []
  private caps = new Map<string, { back: THREE.InstancedMesh; front: THREE.InstancedMesh; cap: THREE.Mesh; own: Record<string, THREE.IUniform>; material: THREE.Material; id: THREE.Material; clear: boolean }>()
  private counters = new Map<string, THREE.ShaderMaterial>()
  private depthMaterial = createDepthMaterial(this.shared)
  private quad = new THREE.PlaneGeometry(40, 40)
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
  private textures: THREE.Texture[] = []

  constructor(private canvas: HTMLCanvasElement, private options: Options) {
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
    this.controls.addEventListener('start', () => { this.gesture = this.t === 1 })
    this.controls.addEventListener('change', () => { if (this.gesture && !this.moved) { this.moved = true; options.onOrbit?.(true) } this.touch() })
    this.controls.addEventListener('end', () => { this.gesture = false; this.labelsStale = true; this.touch() })
    canvas.addEventListener('webglcontextlost', this.lost)
    this.key.castShadow = true
    this.key.shadow.mapSize.setScalar(set.shadow)
    this.key.shadow.bias = -.0006; this.key.shadow.normalBias = .02; this.key.shadow.radius = set.softness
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
    const response = await fetch(this.options.base + name, { signal: this.abort.signal })
    if (!response.ok) throw Error(`${name}: ${response.status}`)
    return response
  }
  private async texture(name: string, color: boolean, repeat = false) {
    const blob = await (await this.get(name)).blob()
    const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    const texture = new THREE.Texture(bitmap)
    texture.flipY = false
    if (color) texture.colorSpace = THREE.SRGBColorSpace
    if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
    texture.needsUpdate = true
    this.textures.push(texture)
    return texture
  }
  async load() {
    try {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      const sheets = ['a', 'b', 'u', 'h', 'l', 'c']
      const [model, layout, stones, vis] = await Promise.all([
        this.get('cell.glb').then(r => r.arrayBuffer()).then(buffer => loader.parseAsync(buffer, '')),
        this.get('layout.json').then(r => r.json() as Promise<LayoutFile>),
        this.get('stones.bin').then(r => r.arrayBuffer()), this.get('vis.bin').then(r => r.arrayBuffer()),
      ])
      if (this.disposed) return
      this.studio = this.makeStudio()
      this.scene.environment = this.studio
      const volume = new THREE.Data3DTexture(new Uint8Array(vis), ...layout.vis.n)
      volume.format = THREE.RedFormat; volume.minFilter = volume.magFilter = THREE.LinearFilter; volume.unpackAlignment = 1; volume.needsUpdate = true
      this.shared.uVis.value = volume
      this.textures.push(volume)
      this.build(model.scene, layout, new Int16Array(stones))
      await this.paint(sheets, 0)
      if (this.disposed) return
      this.options.onReady()
      this.touch()
      if (this.view?.hall) await this.loadHall()
      await this.paint(this.quality === 'low' ? ['a', 'c', 'u'] : sheets, 1)
      if (this.quality === 'hd') await this.paint(['u', 'h', 'l', 'c'], 2)
      await this.loadHall()
      this.detailed = true
      this.touch()
    } catch (error) { if (!this.disposed && !(error instanceof DOMException && error.name === 'AbortError')) this.options.onError(error) }
  }
  private maps: Record<string, Partial<Record<'col' | 'nrm' | 'orm', THREE.Texture>>> = {}
  private async paint(sheets: string[], step: 0 | 1 | 2) {
    const file = (sheet: string, map: 'col' | 'nrm' | 'orm') => {
      const sizes = sheet === 'a' ? { col: [512, 2048], nrm: [512, 2048], orm: [512, 1024] } : sheet === 'b' ? { col: [512, 1024], nrm: [512, 1024], orm: [512, 1024] } : { col: [1024, 2048, 4096], nrm: [1024, 2048], orm: [1024, 2048] }
      const size = sizes[map][step]
      return size ? `${sheet}_${map}_${size}.webp` : null
    }
    await Promise.all(sheets.flatMap(sheet => (['col', 'nrm', 'orm'] as const).map(async map => {
      const name = file(sheet, map)
      if (!name) return
      const next = await this.texture(name, map === 'col', sheet === 'b')
      if (this.disposed) { next.dispose(); return }
      const old = this.maps[sheet]?.[map]
      ;(this.maps[sheet] ??= {})[map] = next
      this.renderer.initTexture(next)
      for (const group of this.groups) if (group.material.userData.sheet === sheet) this.assign(group.material, sheet)
      for (const { mesh } of this.stones) if (sheet === 'c') this.assign(mesh.userData.material, sheet)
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
  private hallLoading: Promise<void> | null = null
  private loadHall() {
    return this.hallLoading ??= (async () => {
      const picture = async (name: string) => {
        const bitmap = await createImageBitmap(await (await this.get(name)).blob(), { imageOrientation: 'flipY' }), t = new THREE.Texture(bitmap)
        t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; this.textures.push(t); return t
      }
      const [hdr, panorama, tiles, distances] = await Promise.all([this.get('hall.hdr').then(r => r.arrayBuffer()), picture('hall.jpg'), picture('floor.jpg'), this.get('hall.bin').then(r => r.arrayBuffer())])
      if (this.disposed) return
      const data = new HDRLoader().parse(hdr), equirect = new THREE.DataTexture(data.data as Uint16Array<ArrayBuffer>, data.width, data.height, THREE.RGBAFormat, data.type)
      equirect.minFilter = equirect.magFilter = THREE.LinearFilter; equirect.flipY = true; equirect.needsUpdate = true
      const pmrem = new THREE.PMREMGenerator(this.renderer)
      this.hallEnv = pmrem.fromEquirectangular(equirect).texture
      pmrem.dispose(); equirect.dispose()
      // The photograph of the hall is laid over the measured distance of its walls, so they stay straight when the camera moves.
      const W = 768, H = 384, depth = new Uint16Array(distances), position = new Float32Array(depth.length * 3), uv = new Float32Array(depth.length * 2), index = new Uint32Array(W * H * 6)
      for (let j = 0, k = 0; j <= H; j++) for (let i = 0; i <= W; i++, k++) {
        const e = (j / H - .5) * Math.PI, f = (i / W - .5) * 2 * Math.PI, d = depth[k] / 250
        position.set([2.13 + d * Math.cos(e) * Math.cos(f), 1.6 + d * Math.sin(e), d * Math.cos(e) * Math.sin(f)], k * 3); uv.set([i / W, j / H], k * 2)
      }
      for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k += 6) { const a = j * (W + 1) + i, b = a + W + 1; index.set([a, a + 1, b, b, a + 1, b + 1], k) }
      const shape = new THREE.BufferGeometry()
      shape.setAttribute('position', new THREE.BufferAttribute(position, 3)); shape.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); shape.setIndex(new THREE.BufferAttribute(index, 1))
      this.sky = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: panorama, side: THREE.DoubleSide, color: new THREE.Color(3, 3, 3), transparent: true, depthWrite: true }))
      this.sky.frustumCulled = false; this.sky.renderOrder = -10
      const material = new THREE.MeshBasicMaterial({ map: tiles, transparent: true, color: new THREE.Color(3, 3, 3) })
      material.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= 1.0 - smoothstep( 0.40, 0.495, length( vMapUv - 0.5 ) );') }
      this.ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), material)
      this.ground.position.set(2.13, -.445, 0); this.ground.renderOrder = -9
      this.scene.add(this.sky, this.ground)
      this.touch()
    })()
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
    add('#c8c5c0', .5, 0, -11.8, 0, 40, .2, 40)
    const pmrem = new THREE.PMREMGenerator(this.renderer), texture = pmrem.fromScene(room, .02).texture
    pmrem.dispose(); box.dispose(); room.traverse(o => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose() })
    return texture
  }
  private build(model: THREE.Object3D, layout: LayoutFile, stones: Int16Array) {
    const geometry = new Map<string, THREE.BufferGeometry>()
    model.updateMatrixWorld(true)
    model.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return
      let node: THREE.Object3D = o
      while (node.parent && node.parent !== model) node = node.parent
      const g = (o.geometry as THREE.BufferGeometry).clone(), plain = (name: string) => { const a = g.getAttribute(name); if (!a) return; const out = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c); g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize)) }
      plain('position')
      g.applyMatrix4(o.matrixWorld)
      g.computeBoundingBox()
      geometry.set(node.name.replace(/\.?001$/, ''), g)
    })
    this.parts.push(...readParts({ parts: [...layout.parts, ['crust_body', 'crust_body', 0, 0, 1.265, 0]] }))
    geometry.set('bath_pool', pool()); geometry.set('crust_body', crustBody())
    const crustPart = this.parts.find(part => part.type === 'crust_field')!
    openSockets(geometry.get('crust_field')!, crustPart.at)
    this.state = this.parts.map(part => ({ p: [...part.at], tilt: 0, s: [1, 1, 1], a: 0, mark: 0 }))
    const types = [...new Set(this.parts.map(part => part.type))]
    for (const type of types) {
      const parts = this.parts.filter(part => part.type === type), g = geometry.get(type)
      if (!g) throw Error(`Missing shape ${type}`)
      const sheet = layout.types[type] ?? 'm', kind = parts[0].kind, extra = createExtra()
      let material: THREE.MeshStandardMaterial
      if (sheet === 'm') {
        const metal = type === 'metal_pad', bath = kind.family === 'bath'
        material = new THREE.MeshStandardMaterial(metal ? { color: '#aeb4bd', metalness: 1, roughness: .24 } : bath ? { color: '#2a0d04', roughness: .35, transparent: type === 'bath_pool', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 40 } : { color: '#9f978b', roughness: .95 })
        if (metal) material.defines = { ...material.defines, RIPPLE: '' }
        if (bath) { material.defines = { ...material.defines, MOLTEN: '' }; extra.molten.value = 1 }
      } else material = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, vertexColors: sheet === 'b' && !!g.getAttribute('color') })
      material.userData.sheet = sheet
      const tint = tints[kind.id]
      if (tint) material.color.set(tint)
      dress(material, this.shared, extra)
      const mesh = new THREE.InstancedMesh(g, material, parts.length), fx = new THREE.InstancedBufferAttribute(new Float32Array(parts.length * 4), 4), cut = new THREE.InstancedBufferAttribute(new Float32Array(parts.length), 1)
      g.setAttribute('iFx', fx); g.setAttribute('iCut', cut)
      g.setAttribute('iPart', new THREE.InstancedBufferAttribute(Float32Array.from(parts, part => part.index), 1))
      g.setAttribute('iRest', new THREE.InstancedBufferAttribute(Float32Array.from(parts.flatMap(part => [...part.at, part.turned ? -1 : 1])), 4))
      mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = kind.family !== 'bath'; mesh.customDepthMaterial = this.depthMaterial
      if (kind.family === 'bath') mesh.renderOrder = 40
      this.scene.add(mesh)
      const group: Group = { type, kind, parts, mesh, material, id: createIdMaterial(this.shared, kindIndex.get(kind.id)!, THREE.DoubleSide), extra, box: g.boundingBox!, fx, cut }
      this.groups.push(group); this.groupOf.set(type, group)
    }
    const step = this.quality === 'low' ? 3 : 1, crust = this.parts.findIndex(part => part.type === 'crust_field')
    const blocks = new Map(this.parts.filter(part => part.kind.id === 'block').map(part => [part.name.replace('anodes_block_', ''), part.index]))
    const shapes = new Map<number, number[]>()
    for (let i = 0; i < stones.length / 12; i += step) {
      const o = i * 12, owner = stones[o + 11], [x, y, z] = [stones[o + 1] / 1000, stones[o + 2] / 1000, stones[o + 3] / 1000], q = [4, 5, 6, 7].map(k => stones[o + k] / 32767), s = [8, 9, 10].map(k => stones[o + k] / 32767 * layout.stones.scale)
      this.stoneData.push({ shape: stones[o], p: [x, z, -y], q: new THREE.Quaternion(), s: [s[0], s[2], s[1]], owner: owner < 0 ? crust : blocks.get(layout.stones.owners[owner]) ?? crust, spill: owner < 0 && z < 1.1 })
      const item = this.stoneData[this.stoneData.length - 1]
      // Quaternion stored as x, y, z, w in Blender axes.
      item.q.set(q[0], q[2], -q[1], q[3]).normalize()
      const list = shapes.get(item.shape) ?? []
      list.push(this.stoneData.length - 1); shapes.set(item.shape, list)
    }
    for (const [shape, index] of shapes) {
      const g = geometry.get(`crust_rock_${shape}`)
      if (!g) continue
      const material = dress(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side: THREE.DoubleSide }), this.shared, createExtra())
      const mesh = new THREE.InstancedMesh(g, material, index.length)
      g.setAttribute('iFx', new THREE.InstancedBufferAttribute(new Float32Array(index.length * 4), 4))
      g.setAttribute('iCut', new THREE.InstancedBufferAttribute(new Float32Array(index.length), 1))
      g.setAttribute('iPart', new THREE.InstancedBufferAttribute(new Float32Array(index.length).fill(crust), 1))
      g.setAttribute('iRest', new THREE.InstancedBufferAttribute(Float32Array.from(index.flatMap(i => [...this.stoneData[i].p, 1])), 4))
      mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = this.depthMaterial
      mesh.userData = { material, id: createIdMaterial(this.shared, kindIndex.get('cover')!, THREE.DoubleSide) }
      this.scene.add(mesh)
      this.stones.push({ mesh, index })
    }
    if (this.view) { const view = this.view, goal = this.goal; this.view = null; this.show(view, goal, { instant: true }) }
  }

  // ---- What is shown ----------------------------------------------------------------------------
  /** Presents a view. The final picture depends only on the view and its control value, not on the route taken to it. */
  show(view: View, value: number, { instant = false, keep = false, duration = 1.15 } = {}) {
    const first = !this.view
    this.view = view
    this.course++
    this.post.renew()
    if (!this.groups.length) { this.goal = this.value = value; return }
    this.from = this.state.map(s => ({ ...s, p: [...s.p], s: [...s.s] }))
    this.lookFrom = { ...this.look }
    this.orbitFrom = { ...this.orbit, target: this.orbit.target.clone() }
    this.goal = this.value = value
    if (!keep) { this.moved = false; this.heading = null; this.options.onOrbit?.(false) }
    this.length = duration
    this.t = instant || first || this.reduced ? 1 : 0
    if (this.t) this.post.endSweep(); else if (!keep) this.post.sweep()
    this.setCuts(view.cuts?.(value) ?? [])
    if (view.extra && !this.extras.has(view.extra.id)) { const extra = createExtraScene(view.extra.id); this.extras.set(view.extra.id, extra); this.scene.add(extra.root) }
    if (view.hall) void this.loadHall().catch(() => undefined)
    this.controls.enabled = this.t === 1
    this.labelsStale = true; this.poseDirty = true
    this.touch()
  }
  setValue(value: number) { this.goal = value; if (this.reduced) this.value = value; this.poseDirty = true; this.touch() }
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
  /** Length, depth and height in metres of the largest piece of a component, as modelled. */
  sizeOf(kindId: string): Vec3 | null {
    const boxes = this.groups.filter(group => group.kind.id === kindId).map(group => group.box.getSize(new THREE.Vector3())).sort((a, b) => b.x * b.y + b.y * b.z + b.x * b.z - a.x * a.y - a.y * a.z - a.x * a.z)
    return boxes.length ? [boxes[0].x, boxes[0].z, boxes[0].y] : null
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
    this.from = this.state.map(s => ({ ...s, p: [...s.p], s: [...s.s] })); this.lookFrom = { ...this.look }; this.orbitFrom = { ...this.orbit, target: this.orbit.target.clone() }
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
  private setCuts(cuts: Cut[]) {
    const open = (keep: number) => keep < 0 ? 24 : -24
    for (const slot of this.slots) { slot.from = slot.at; slot.leaving = slot.on; slot.to = open(slot.keep) }
    for (const cut of cuts) {
      let slot = this.slots.find(s => s.on && s.leaving && s.axis === cut.axis && s.keep === cut.keep)
      if (!slot) {
        slot = this.slots.find(s => !s.on)
        if (!slot) { if (this.slots.length < 4) { slot = { axis: cut.axis, keep: cut.keep, at: 0, from: 0, to: 0, on: true, leaving: false, skip: [] }; this.slots.push(slot) } else slot = this.slots.find(s => s.leaving)! }
        const far = 9.5, start = cut.axis === 'x' ? far : cut.axis === 'y' ? 9 : 5
        Object.assign(slot, { axis: cut.axis, keep: cut.keep, from: cut.keep < 0 ? start : -start })
      }
      Object.assign(slot, { on: true, leaving: false, to: cut.at, skip: cut.skip ?? [] })
    }
    for (const slot of this.slots) if (slot.leaving) slot.to = slot.keep < 0 ? 9.5 : -9.5
  }

  // ---- Per-frame state --------------------------------------------------------------------------
  private fit(camera: Camera): Orbit {
    const view = this.view!, az = THREE.MathUtils.degToRad(camera.az), el = THREE.MathUtils.degToRad(camera.el), box = new THREE.Box3(), points: THREE.Vector3[] = []
    const cuts = view.cuts?.(this.value) ?? []
    const corners = (lo: number[], hi: number[]) => { for (let i = 0; i < 8; i++) { const p = new THREE.Vector3(i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]); points.push(p); box.expandByPoint(p) } }
    if (camera.box && !this.isolated) corners(camera.box[0], camera.box[1])
    else for (const part of this.parts) {
      if (!this.visible(part) || camera.fit && !camera.fit(part)) continue
      const pose = view.place(part, this.value)
      if (!pose) continue
      const b = this.groupOf.get(part.type)!.box, s = pose.scale ?? [1, 1, 1], f = part.turned ? -1 : 1
      const lo = [0, 0, 0], hi = [0, 0, 0]
      ;(['x', 'y', 'z'] as const).forEach((c, i) => { const q = c === 'y' ? 1 : f, m = b.min[c] * q * s[i], n = b.max[c] * q * s[i]; lo[i] = pose.p[i] + Math.min(m, n); hi[i] = pose.p[i] + Math.max(m, n) })
      if (pose.tilt) { hi[2] += Math.sin(pose.tilt) * .5; hi[1] += .1 }
      let out = false
      for (const cut of cuts) { if (cut.skip?.some(id => id === part.kind.id || id === part.family || id === part.name)) continue; const i = axes[cut.axis]; if (cut.keep < 0) hi[i] = Math.min(hi[i], cut.at); else lo[i] = Math.max(lo[i], cut.at); if (lo[i] >= hi[i]) out = true }
      if (!out) corners(lo, hi)
    }
    if (!points.length) corners([-1, 0, -1], [1, 2, 1])
    this.bounds.copy(box)
    const { h } = this.size, half = Math.tan(THREE.MathUtils.degToRad(camera.fov ?? 28) / 2), pad = camera.pad ?? 1.06
    const ty = half / pad, tx = half * this.rect.w / this.rect.h / pad
    const back = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)), up = new THREE.Vector3().crossVectors(back, right)
    let A = -1e9, B = -1e9, C = -1e9, D = -1e9
    for (const p of points) { const a = p.dot(right), b = p.dot(up), c = p.dot(back); A = Math.max(A, a + tx * c); B = Math.max(B, -a + tx * c); C = Math.max(C, b + ty * c); D = Math.max(D, -b + ty * c) }
    const eye = new THREE.Vector3().addScaledVector(right, (A - B) / 2).addScaledVector(up, (C - D) / 2).addScaledVector(back, Math.max((A + B) / 2 / tx, (C + D) / 2 / ty))
    const dist = Math.max(.4, eye.dot(back) - box.getCenter(new THREE.Vector3()).dot(back))
    const [across, above] = camera.aside ?? [0, 0]
    eye.addScaledVector(right, -across * 2 * half * dist * this.rect.w / this.rect.h).addScaledVector(up, -above * 2 * half * dist)
    return { target: eye.addScaledVector(back, -dist), az, el, dist, tan: half * h / this.rect.h }
  }
  /** How far the camera may turn, in radians. The hall is one photograph, so it only holds together near the direction it was taken from. */
  private limits(): { az: [number, number]; el: [number, number] } {
    if (!this.view?.hall) return { az: [-Infinity, Infinity], el: [-.18, Math.PI / 2] }
    const middle = this.view.camera(this.value, this.rect.w / this.rect.h).az, rad = THREE.MathUtils.degToRad
    return { az: [rad(middle - 22), rad(middle + 12)], el: [rad(1), rad(15)] }
  }
  private aim(o: Orbit) {
    const c = this.camera, { w, h } = this.size
    c.position.set(Math.sin(o.az) * Math.cos(o.el), Math.sin(o.el), Math.cos(o.az) * Math.cos(o.el)).multiplyScalar(o.dist).add(o.target)
    c.up.set(0, 1, 0); c.lookAt(o.target)
    c.fov = THREE.MathUtils.radToDeg(Math.atan(o.tan) * 2); c.aspect = w / h
    c.near = Math.max(.03, o.dist * .04); c.far = Math.max(60, o.dist * 6)
    c.setViewOffset(w, h, w / 2 - (this.rect.x + this.rect.w / 2), h / 2 - (this.rect.y + this.rect.h / 2), w, h)
    c.updateMatrixWorld()
    this.controls.target.copy(o.target)
    this.controls.minDistance = o.dist * .22; this.controls.maxDistance = o.dist * (this.view?.hall ? 1.12 : 2.2)
    const { az, el } = this.limits()
    this.controls.minAzimuthAngle = az[0]; this.controls.maxAzimuthAngle = az[1]; this.controls.minPolarAngle = Math.PI / 2 - el[1]; this.controls.maxPolarAngle = Math.PI / 2 - el[0]
  }
  private live(view: View) { return !this.reduced && this.running && (!!view.current || !!view.streams || view.extra?.id === 'film' || view.extra?.id === 'grain') }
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
    // A still view always shows the same ripples, however long the moving ones before it have run.
    if (live) this.clock += dt
    if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.length); this.poseDirty = true; if (this.t === 1) { if (!live) this.clock = 0; this.controls.enabled = true; for (const slot of this.slots) if (slot.leaving) { slot.on = false; slot.leaving = false } } }
    if (this.value !== this.goal) { const k = 1 - Math.exp(-dt * 14); this.value = Math.abs(this.goal - this.value) < .001 ? this.goal : mix(this.value, this.goal, k); this.poseDirty = true; this.labelsStale = true }
    this.post.prepare({ changed, moving: moving || turned, live, gap: this.detailed ? gap : 0 })
    this.dirty--
    this.render()
  }
  private render() {
    const view = this.view!, e = ease(this.t), time = this.reduced ? 0 : this.live(view) ? this.clock : Math.min(this.clock, 6) * (1 - e)
    if (this.reduced || this.t >= 1) this.look.blue = this.reduced ? (this.blueprint ? 1 : 0) : Math.abs(this.look.blue - (this.blueprint ? 1 : 0)) < .01 ? (this.blueprint ? 1 : 0) : mix(this.look.blue, this.blueprint ? 1 : 0, .16)
    const next = { tone: view.tone, hall: view.hall ? 1 : 0, glow: view.glow ?? 0, closed: view.closed?.(this.value) ?? 0, clear: view.clearBath ?? 0 }
    for (const key of ['tone', 'hall', 'glow', 'closed', 'clear'] as const) this.look[key] = mix(this.lookFrom[key], next[key], e)
    const posed = this.poseDirty || this.t < 1
    if (posed || this.marksDirty) { this.pose(e); this.poseDirty = this.marksDirty = false; if (posed) this.shadowDirty = true }
    if (!this.moved) {
      if (posed) {
        const wanted = { ...view.camera(this.value, this.rect.w / this.rect.h), ...this.heading }, { az, el } = this.limits(), deg = THREE.MathUtils.radToDeg
        const base = this.fit({ ...wanted, az: THREE.MathUtils.clamp(wanted.az, deg(az[0]), deg(az[1])), el: THREE.MathUtils.clamp(wanted.el, deg(el[0]), deg(el[1])) }), from = this.orbitFrom
        this.orbit = e >= 1 || !from ? base : { target: from.target.clone().lerp(base.target, e), az: turnMix(from.az, base.az, e), el: mix(from.el, base.el, e), dist: Math.exp(mix(Math.log(from.dist), Math.log(base.dist), e)), tan: mix(from.tan, base.tan, e) }
        if (!this.lamp) this.aim(this.orbit)
      }
      if (this.lamp) this.aim(this.lamp.lean(this.orbit))
    } else {
      const d = this.camera.position.clone().sub(this.controls.target), dist = d.length()
      this.orbit = { ...this.orbit, target: this.controls.target.clone(), dist, el: Math.asin(d.y / dist), az: Math.atan2(d.x, d.z) }
    }
    for (const [id, extra] of this.extras) { const on = view.extra?.id === id; extra.root.visible = on; if (on) { extra.update(view.extra!.value(this.value), time); if (id === 'grain') this.shadowDirty = true } }
    if (view.streams) this.particles.update(view.streams(this.value), time, this.reduced ? 1 : Math.max(0, e * 2 - 1)); else this.particles.mesh.visible = false
    this.stage(time)
    this.lamp?.place(this.camera, this.bounds)
    this.closeCuts()
    if (this.shadowDirty) { this.renderer.shadowMap.needsUpdate = true; this.shadowDirty = false }
    const { renderer } = this, marked = this.marks.size > 0, tone = this.look.tone, sweeping = this.post.sweeping, plain = this.look.blue > .99 && !sweeping
    this.post.shift(this.camera, () => {
      renderer.setRenderTarget(this.post.scene)
      renderer.render(this.scene, this.camera)
      if (marked || this.look.blue > 0 || sweeping) this.drawIds(this.post.id, this.camera)
      this.post.finish(this.camera, { ao: plain ? 0 : .9, bloom: plain ? 0 : mix(.05, .16, tone), outline: marked ? 1 : 0, blueprint: this.look.blue, top: light.top.clone().lerp(dark.top, tone), bottom: light.bottom.clone().lerp(dark.bottom, tone), line: display(tone > .45 || this.look.blue > .5 ? '#ffc23d' : '#2443c4'), focus: this.focus, span: [(this.rect.x - this.rect.w * .1) / this.size.w, (this.rect.x + this.rect.w * 1.1) / this.size.w], radius: Math.max(.05, Math.min(.55, this.orbit.dist * .03)), dpr: this.size.dpr })
    })
    this.seen.copy(this.camera.position)
    if (this.t === 1 && this.value === this.goal && this.labelsStale && this.labelKinds.length) { this.findAnchors(); this.labelsStale = false }
    this.sendLabels()
  }
  private pose(e: number) {
    const view = this.view!, m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), scale = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), hinge = new THREE.Quaternion()
    // Cuts
    const cuts = view.cuts?.(this.value) ?? []
    for (const slot of this.slots) { if (!slot.on) continue; const cut = cuts.find(c => !slot.leaving && c.axis === slot.axis && c.keep === slot.keep); if (cut) slot.to = cut.at; slot.at = mix(slot.from, slot.to, e) }
    const lo = [-7.8, -2.03], hi = [7.8, 2.03]
    this.shared.uCut.value.forEach((v, i) => {
      const slot = this.slots[i]
      if (!slot?.on) { v.set(0, 0, 0, 1); return }
      const n = [0, 0, 0]; n[axes[slot.axis]] = slot.keep; v.set(n[0], n[1], n[2], -slot.keep * slot.at)
      const c = slot.axis === 'x' ? 0 : slot.axis === 'z' ? 1 : -1
      if (c >= 0) { if (slot.keep < 0) hi[c] = Math.min(hi[c], slot.at); else lo[c] = Math.max(lo[c], slot.at) }
    })
    this.shared.uGlowLo.value.set(lo[0], lo[1]); this.shared.uGlowHi.value.set(hi[0], hi[1])
    const crust = this.state[this.parts.findIndex(part => part.type === 'crust_field')]
    for (const group of this.groups) {
      let any = false
      group.parts.forEach((part, i) => {
        const s = this.state[part.index], f = this.from[part.index] ?? s, pose: Pose | null = part.type === 'bath_glow' && view.cuts ? null : view.place(part, this.value), show = pose && this.visible(part)
        if (pose) {
          const entering = f.a < .01, k = entering ? 1 : e
          for (const c of [0, 1, 2] as const) { s.p[c] = mix(f.p[c], pose.p[c], k); s.s[c] = mix(f.s[c], pose.scale?.[c] ?? 1, k) }
          s.tilt = mix(f.tilt, pose.tilt ?? 0, k)
        }
        s.a = mix(f.a, show ? 1 : 0, show ? Math.min(1, e * 1.6) : Math.min(1, e * 2.2))
        s.mark = this.markPart ? (part.name === this.markPart ? 1 : (this.marks.get(part.kind.id) ?? 0) * .001) : this.marks.get(part.kind.id) ?? 0
        if (s.a > .004) any = true
        q.setFromAxisAngle(Y, part.turned ? Math.PI : 0)
        if (s.tilt) q.premultiply(hinge.setFromAxisAngle(X, -s.tilt))
        if (s.a <= .004) m.makeScale(0, 0, 0); else m.compose(at.set(...s.p), q, scale.set(...s.s))
        group.mesh.setMatrixAt(i, m)
        const away = Math.hypot(s.p[0] - part.at[0], s.p[1] - part.at[1], s.p[2] - part.at[2])
        const hot = part.kind.id === 'block' && view.glow ? THREE.MathUtils.smoothstep(away, .2, 1) * Math.min(1, this.look.glow) * (s.p[1] > part.at[1] + .1 ? 1 : 0) + (crust.a < .5 && away < .1 ? .3 * Math.min(1, this.look.glow) : 0) : 0
        group.fx.setXYZW(i, s.a, s.mark, hot, 1 - THREE.MathUtils.smoothstep(away, .05, .7))
        group.cut.setX(i, this.maskOf(part))
      })
      group.mesh.visible = any
      group.mesh.instanceMatrix.needsUpdate = group.fx.needsUpdate = group.cut.needsUpdate = true
    }
    // Loose stones ride with the anode they lie on, and fall away as it is raised.
    for (const { mesh, index } of this.stones) {
      const fx = mesh.geometry.getAttribute('iFx') as THREE.InstancedBufferAttribute, cut = mesh.geometry.getAttribute('iCut') as THREE.InstancedBufferAttribute
      index.forEach((k, i) => {
        const stone = this.stoneData[k], owner = this.parts[stone.owner], s = this.state[stone.owner], dx = s.p[0] - owner.at[0], dy = s.p[1] - owner.at[1], dz = s.p[2] - owner.at[2]
        const isCrust = owner.kind.id === 'cover', far = Math.hypot(dx, dy, dz), a = stone.spill ? (this.view!.hall ? s.a : 0) : isCrust ? s.a : Math.min(crust.a, s.a) * (1 - THREE.MathUtils.smoothstep(far, .04, .4))
        if (a <= .01) m.makeScale(0, 0, 0); else m.compose(at.set(stone.p[0] + dx, stone.p[1] + dy, stone.p[2] + dz), stone.q, scale.set(...stone.s))
        mesh.setMatrixAt(i, m); fx.setXYZW(i, a, crust.mark, 0, 1 - THREE.MathUtils.smoothstep(far, .05, .7)); cut.setX(i, this.maskOf(isCrust ? owner : this.parts[stone.owner]))
      })
      mesh.visible = crust.a > .004; mesh.instanceMatrix.needsUpdate = fx.needsUpdate = cut.needsUpdate = true
    }
  }
  private maskOf(part: Part) {
    let mask = 0
    this.slots.forEach((slot, i) => { if (slot.on && !slot.skip.some(id => id === part.kind.id || id === part.family || id === part.name)) mask += 1 << i })
    return mask
  }
  /** Lights, surroundings and the look of the hot parts. */
  private stage(time: number) {
    const { tone, hall, glow, closed, clear } = this.look, view = this.view!, isHall = hall > .5 && !!this.hallEnv, az = this.orbit.az, box = this.bounds
    this.scene.environment = isHall ? this.hallEnv : this.studio
    this.scene.environmentIntensity = isHall ? 1 : mix(.62, .27, tone)
    this.scene.environmentRotation.set(0, isHall ? 0 : az, 0)
    const centre = box.getCenter(new THREE.Vector3()), radius = Math.max(.6, box.getSize(new THREE.Vector3()).length() / 2)
    const aim = (l: THREE.DirectionalLight, a: number, el: number) => { l.position.set(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)).multiplyScalar(radius * 2.2).add(centre); l.target.position.copy(centre); l.target.updateMatrixWorld() }
    const base = this.moved && this.orbitFrom ? THREE.MathUtils.degToRad(view.camera(this.value, this.rect.w / this.rect.h).az) : az
    if (isHall) { aim(this.key, Math.PI / 2, 1.1); this.key.color.set('#ffcc94'); this.key.intensity = 3.2; aim(this.rim, -Math.PI / 2, .8); this.rim.color.set('#ffcc94'); this.rim.intensity = 1.5 }
    else { aim(this.key, base - .85, .92); this.key.color.set('#fff4e6'); this.key.intensity = mix(2.9, 1.35, tone); aim(this.rim, base + 2.5, .5); this.rim.color.set('#cfdcff'); this.rim.intensity = mix(1.1, 1.5, tone) }
    const c = this.key.shadow.camera, r = radius * 1.06
    if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = radius * .6; c.far = radius * 5; c.updateProjectionMatrix(); this.shadowDirty = true }
    this.key.shadow.normalBias = .012 + radius * .0018
    this.shared.uClosed.value = closed; this.shared.uTime.value = time; this.shared.uFlow.value = time * .55; this.shared.uDark.value = tone; this.shared.uFlowScale.value = view.flowScale ?? 1.5
    const crust = this.state[this.parts.findIndex(part => part.type === 'crust_field')], bath = this.state[this.parts.findIndex(part => part.type === 'bath_pool')]
    this.shared.uGlow.value = glow * bath.a * (Math.abs(bath.p[1] - 1.03) < .2 ? mix(1, .07, crust.a * (Math.abs(crust.p[1] - 1.42) < .3 ? 1 : 0)) : 0)
    for (const group of this.groups) {
      const flow = view.current?.[group.kind.id]
      group.extra.flowOn.value = flow ? ease(this.t) : 0
      if (flow) group.extra.flow.value.set(...flow)
      if (group.kind.family === 'bath') { group.extra.molten.value = Math.min(1.5, .35 + glow * 1.1) * (group.type === 'bath_pool' ? mix(1, .5, clear) : 1); if (group.type === 'bath_pool') { group.material.opacity = mix(1, .8, clear); group.material.depthWrite = clear < .05 } }
    }
    const low = view.extra ? this.extras.get(view.extra.id)?.floor?.(view.extra.value(this.value)) : undefined, y = low ?? view.floor ?? box.min.y, grounded = low !== undefined || view.floor !== undefined || !view.camera(this.value, 1).box
    this.floor.position.set(centre.x, y - .004, centre.z)
    const material = this.floor.material as THREE.ShadowMaterial
    material.opacity = mix(.34, .55, tone); this.floor.visible = grounded && this.camera.position.y > y + .05 && this.look.blue < .5
    if (this.sky && this.ground) {
      const sky = this.sky.material as THREE.MeshBasicMaterial, ground = this.ground.material as THREE.MeshBasicMaterial
      this.sky.visible = this.ground.visible = hall > .01; sky.opacity = hall; ground.opacity = hall
    }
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
        if (!group.mesh.visible || flat.includes(group.type)) continue
        const lo = group.box.min.getComponent(axis), hi = group.box.max.getComponent(axis)
        let mask = -1, mark = 0, fade = 0, shift: Vec3 = [0, 0, 0]
        for (const part of group.parts) {
          const s = this.state[part.index], f = part.turned && axis !== 1 ? -1 : 1, a = s.p[axis] + Math.min(lo * f, hi * f) * s.s[axis], b = s.p[axis] + Math.max(lo * f, hi * f) * s.s[axis]
          const own = this.maskOf(part)
          if (s.a < .5 || !(own >> i & 1) || slot.at <= a || slot.at >= b) continue
          mask = own; mark = Math.max(mark, s.mark); fade = Math.max(fade, s.a); shift = [s.p[0] - part.at[0], s.p[1] - part.at[1], s.p[2] - part.at[2]]
        }
        if (mask < 0) continue
        const entry = this.capFor(group, i)
        entry.back.visible = entry.front.visible = entry.cap.visible = true
        entry.back.renderOrder = order; entry.front.renderOrder = order + .1; entry.cap.renderOrder = order + .2
        if (entry.clear) { entry.back.renderOrder += 45; entry.front.renderOrder += 45; entry.cap.renderOrder += 45 }
        order++
        entry.cap.position.set(0, 0, 0); entry.cap.position.setComponent(axis, slot.at + slot.keep * (group.kind.family === 'bath' ? .003 : .0002))
        entry.cap.rotation.set(axis === 1 ? -Math.PI / 2 : 0, axis === 0 ? Math.PI / 2 : 0, 0)
        entry.own.uMask.value = mask; entry.own.uMark.value = mark; entry.own.uFade.value = fade; entry.own.uShift.value.set(...shift)
        if (entry.clear) { entry.material.opacity = mix(1, .93, this.look.clear); entry.material.depthWrite = this.look.clear < .05 }
      }
    })
  }
  private capFor(group: Group, plane: number) {
    const key = `${group.type}:${plane}`, old = this.caps.get(key)
    if (old) return old
    const clear = group.type === 'bath_pool', { mesh, kind, extra } = group
    const counter = (back: boolean) => {
      const name = `${plane}${back}${clear}`; let material = this.counters.get(name)
      if (!material) { material = createCountMaterial(this.shared, plane, back); material.transparent = clear; this.counters.set(name, material) }
      const copy = new THREE.InstancedMesh(mesh.geometry, material, 1)
      copy.instanceMatrix = mesh.instanceMatrix; copy.count = mesh.count; copy.frustumCulled = false
      return copy
    }
    const material = createCapMaterial(this.shared, extra, plane, insides[kind.id] ?? insides[kind.family], clear), own = material.userData as Record<string, THREE.IUniform>
    const cap = new THREE.Mesh(this.quad, material), entry = { back: counter(true), front: counter(false), cap, own, material, id: createCapIdMaterial(this.shared, own, kindIndex.get(kind.id)!), clear }
    cap.frustumCulled = false; cap.receiveShadow = true
    cap.onAfterRender = () => this.renderer.clearStencil()
    this.scene.add(entry.back, entry.front, cap)
    this.caps.set(key, entry)
    return entry
  }

  // ---- Picking and labels -----------------------------------------------------------------------
  /** Equipment has no number in the id picture, only a depth and a highlight. */
  private extraIds = [0, 1].map(mark => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uMark: { value: mark } },
    vertexShader: 'varying vec3 vN; varying float vDepth;\nvoid main() { vec4 p = vec4( position, 1.0 ); vec3 n = normal;\n#ifdef USE_INSTANCING\np = instanceMatrix * p; n = mat3( instanceMatrix ) * n;\n#endif\nvN = normalize( normalMatrix * n ); vec4 mv = modelViewMatrix * p; vDepth = - mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vN; varying float vDepth; uniform float uMark; layout(location = 0) out vec4 oId; layout(location = 1) out vec4 oNormal; void main() { oId = vec4( 0.0, 0.0, 0.0, 100.0 + 155.0 * uMark ) / 255.0; oNormal = vec4( normalize( vN ) * ( gl_FrontFacing ? 1.0 : -1.0 ), vDepth ); }',
  }))
  /** The equipment in the current view; the gas film is only an effect. */
  private get equipment() { const id = this.view?.extra?.id; return id && id !== 'film' ? this.extras.get(id) ?? null : null }
  private drawIds(target: THREE.WebGLRenderTarget, camera: THREE.Camera) {
    const off = [this.floor, this.particles.mesh, this.sky, this.ground, this.extras.get('film')?.root].filter((o): o is THREE.Mesh | THREE.Group => !!o && o.visible), swapped: [THREE.Mesh, THREE.Material | THREE.Material[]][] = []
    this.equipment?.root.traverse(o => { if (o instanceof THREE.Mesh) { swapped.push([o, o.material]); o.material = this.extraIds[(this.marks.get(partOf(o)) ?? 0) > .5 ? 1 : 0] } })
    for (const o of off) o.visible = false
    for (const group of this.groups) group.mesh.material = group.id
    for (const { mesh } of this.stones) mesh.material = mesh.userData.id
    for (const entry of this.caps.values()) entry.cap.material = entry.id
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.scene, camera)
    for (const group of this.groups) group.mesh.material = group.material
    for (const { mesh } of this.stones) mesh.material = mesh.userData.material
    for (const entry of this.caps.values()) entry.cap.material = entry.material
    for (const [o, material] of swapped) o.material = material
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
    const far = THREE.DataUtils.fromHalfFloat(depth[3]), kind = kinds[read(ids[2]) - 1]
    const near = this.pickEquipment(x, y)
    if (near && (!kind || far <= 0 || near.depth < far + .02)) return { id: near.id, count: 1, x, y }
    if (!kind || far <= 0) return null
    let part: Part | undefined = this.parts[read(ids[0]) + read(ids[1]) * 256]
    if (!part) {
      const p = this.at(x, y, far); let best = 1e9
      for (const item of this.parts) { if (item.kind !== kind || this.state[item.index].a < .5) continue; const s = this.state[item.index], b = this.groupOf.get(item.type)!.box, d = Math.max(0, Math.abs(p.x - s.p[0]) - b.max.x) + Math.max(0, Math.abs(p.y - s.p[1]) - Math.max(-b.min.y, b.max.y)) + Math.max(0, Math.abs(p.z - s.p[2]) - b.max.z) + p.distanceTo(new THREE.Vector3(...s.p)) * .001; if (d < best) { best = d; part = item } }
    }
    return { id: kind.id, part, count: this.parts.filter(item => item.kind === kind).length, x, y }
  }
  private pickEquipment(x: number, y: number) {
    if (!this.equipment) return null
    const ray = new THREE.Raycaster(), shown = (o: THREE.Object3D | null): boolean => !o || o.visible && shown(o.parent)
    ray.setFromCamera(new THREE.Vector2(x / this.size.w * 2 - 1, 1 - y / this.size.h * 2), this.camera)
    const hit = ray.intersectObject(this.equipment.root, true).find(({ object }) => shown(object) && partOf(object))
    return hit ? { id: partOf(hit.object), depth: -hit.point.clone().applyMatrix4(this.camera.matrixWorldInverse).z } : null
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
      const fixed = this.equipment?.spots?.find(item => item.id === id)
      if (fixed) {
        let visible = true
        for (let o: THREE.Object3D | null = fixed.object; o; o = o.parent) visible &&= o.visible
        if (!visible) return { id, at: null }
        const at = fixed.object.localToWorld(new THREE.Vector3(...fixed.at)), p = at.clone().project(this.camera)
        taken.push([(p.x + 1) / 2 * this.size.w, (1 - p.y) / 2 * this.size.h])
        return { id, at }
      }
      const k = kindIndex.get(id); let best = 0, spot = -1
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
    const { min, max } = this.groupOf.get(part.type)!.box, f = part.turned ? -1 : 1, { p } = this.state[part.index], from = part.turned ? max : min, to = part.turned ? min : max
    return new THREE.Vector3(p[0] + f * mix(from.x, to.x, at[0]), p[1] + mix(min.y, max.y, at[1]), p[2] + f * mix(from.z, to.z, at[2]))
  }
  /** Turns, tilts or zooms the view from the keyboard. */
  nudge(turn: number, tilt: number, zoom = 1) {
    if (this.t < 1) return
    const { az, el } = this.limits(), { clamp } = THREE.MathUtils
    this.moved = true; this.options.onOrbit?.(true)
    this.aim({ ...this.orbit, az: clamp(this.orbit.az + turn, ...az), el: clamp(this.orbit.el + tilt, Math.max(el[0], -.15), Math.min(el[1], 1.5)), dist: THREE.MathUtils.clamp(this.orbit.dist * zoom, this.controls.minDistance, this.controls.maxDistance) })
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
    for (const texture of [...this.textures, this.studio, this.hallEnv]) texture?.dispose()
    this.scene.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of Array.isArray(o.material) ? o.material : [o.material]) (m as THREE.Material).dispose() } })
    for (const material of this.extraIds) material.dispose()
    for (const group of this.groups) group.id.dispose()
    for (const entry of this.caps.values()) entry.id.dispose()
    this.renderer.dispose()
  }
}
