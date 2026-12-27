import { useEffect, useRef } from 'react'
import { ACESFilmicToneMapping, AmbientLight, AnimationMixer, Box3, DirectionalLight, DoubleSide, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, OrthographicCamera, Plane, PlaneGeometry, PMREMGenerator, Scene, Vector3, WebGLRenderer, type Material, type Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { assemblies, cycleAt, groupOpacity, growthAt, lightRiseAt, mixPose, platformOffset, poseFor, shots, smooth, type Pose } from './state'

type Settings = { beat: number; explosion: number; reduced: boolean; inspect: boolean; turn: number; zoom: number; replay: number }
type Props = Settings & { labels: Record<string, string>; onReady: () => void; onFailure: () => void }
type Faded = Material & { opacity: number; transparent: boolean; depthWrite: boolean }
const demoLength = { glow: 1600, mask: 2200, cycle: 3200, growth: 3400 } as const

export default function PrinterScene({ onReady, onFailure, labels, ...settings }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const settingsRef = useRef(settings)
  const update = useRef<((next: Settings, resized?: boolean) => void) | null>(null)
  useEffect(() => { settingsRef.current = settings; update.current?.(settings) }, [settings])
  useEffect(() => {
    const element = host.current!
    let renderer: WebGLRenderer
    try { renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }) } catch { onFailure(); return }
    let disposed = false
    let frame = 0
    let model: Object3D | undefined
    let mixer: AnimationMixer | undefined
    let duration = 0
    let last: Settings | undefined
    let pose: Pose = poseFor(settingsRef.current.beat)
    let sampleTop = 1, sampleBottom = 0
    const groups = new Map<string, Object3D>()
    const faded = new Map<string, { materials: Faded[]; opacity: number }>()
    const home = new Map<Object3D, Vector3>()
    const target = new Vector3()
    const scene = new Scene()
    const camera = new OrthographicCamera(-1, 1, 1, -1, .01, 10)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.localClippingEnabled = true
    renderer.domElement.setAttribute('aria-hidden', 'true')
    element.prepend(renderer.domElement)
    const generator = new PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    const environment = generator.fromScene(room, .04)
    room.dispose(); generator.dispose()
    scene.environment = environment.texture
    scene.environmentIntensity = .8
    scene.add(new AmbientLight('#e8eeff', 1.1))
    const key = new DirectionalLight('#fff1d9', 3.2)
    key.position.set(-1, 2, 2)
    const rim = new DirectionalLight('#dbe9ff', 2.2)
    rim.position.set(1, 1, -1)
    scene.add(key, rim)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = false; controls.enabled = false
    // The violet plane is a visual guide to the 405 nm exposure path, not a physical light.
    const glowMaterial = new MeshBasicMaterial({ color: '#7a4fe6', transparent: true, opacity: 0, side: DoubleSide, depthWrite: false })
    const glow = new Mesh(new PlaneGeometry(.21, .13), glowMaterial)
    glow.rotation.x = -Math.PI / 2
    glow.renderOrder = 3
    scene.add(glow)
    const growth = new Plane(new Vector3(0, 1, 0), 10)
    const disposeModel = (root: Object3D) => root.traverse(node => {
      if (node instanceof Mesh) { node.geometry.dispose(); (Array.isArray(node.material) ? node.material : [node.material]).forEach(material => material.dispose()) }
    })
    const bounds = (name: string) => new Box3().setFromObject(groups.get(name)!)
    const pins = () => {
      const { beat, inspect } = settingsRef.current
      for (const marker of shots[beat].markers) {
        const node = element.querySelector<HTMLElement>(`[data-part="${marker.part}"]`)
        const group = groups.get(marker.part)
        if (!node || !group) continue
        const point = bounds(marker.part).getCenter(new Vector3()).project(camera)
        const x = (point.x + 1) * element.clientWidth / 2
        const y = (1 - point.y) * element.clientHeight / 2
        node.style.visibility = inspect || x < 8 || x > element.clientWidth - 8 || y < 8 || y > element.clientHeight - 8 ? 'hidden' : 'visible'
        const text = node.querySelector<HTMLElement>('.tour-pin-text')!
        const width = text.offsetWidth
        const scale = element.clientWidth < 500 ? .5 : 1
        const endX = Math.max(width / 2 + 10, Math.min(element.clientWidth - width / 2 - 10, x + marker.offset[0] * scale))
        const endY = Math.max(23, Math.min(element.clientHeight - 30, y + marker.offset[1] * scale))
        const dx = endX - x, dy = endY - y
        node.style.transform = `translate(${x}px,${y}px)`
        text.style.transform = `translate(${dx}px,${dy}px) translate(-50%,-50%)`
        const line = node.querySelector<HTMLElement>('.tour-pin-line')!
        line.style.width = `${Math.hypot(dx, dy)}px`
        line.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`
      }
    }
    const render = () => { if (!disposed) { renderer.render(scene, camera); pins() } }
    controls.addEventListener('change', render)
    const project = () => {
      const aspect = element.clientWidth / Math.max(1, element.clientHeight)
      const half = pose.span / 2 * Math.max(1, .85 / aspect)
      target.fromArray(pose.target)
      camera.position.copy(target).add(new Vector3(...pose.direction).normalize().multiplyScalar(2))
      camera.left = -half * aspect; camera.right = half * aspect; camera.top = half; camera.bottom = -half
      camera.updateProjectionMatrix(); camera.lookAt(target); camera.updateMatrixWorld(true)
      controls.target.copy(target)
    }
    /** Poses the authored assembly animation, then adds the story's own demonstrations on top. */
    const assemble = (explosion: number, platform: number, glowState: { opacity: number; y: number; cycle: boolean }, grown: number) => {
      for (const [part, original] of home) part.position.copy(original)
      mixer?.setTime(.041667 + explosion * Math.max(0, duration - .083334))
      for (const name of ['BuildPlate', 'PrintSample']) {
        const part = groups.get(name)
        if (part) { home.set(part, part.position.clone()); part.position.y += platform }
      }
      scene.updateMatrixWorld(true)
      glowMaterial.opacity = glowState.opacity
      glow.visible = glowState.opacity > .005
      glow.position.set(glowState.cycle ? -.031 : 0, glowState.y, .025)
      glow.scale.set(glowState.cycle ? .23 : 1, glowState.cycle ? .38 : 1, 1)
      growth.constant = -(sampleTop - (sampleTop - sampleBottom) * grown) + (grown >= 1 ? 1 : 0)
    }
    const engineTop = () => groups.get('LightEngine') ? bounds('LightEngine').max.y + .002 : .175
    const filmY = () => groups.get('Vat') ? bounds('Vat').min.y + .004 : .1954
    update.current = (next, resized = false) => {
      if (!model || disposed) return
      controls.enabled = next.inspect
      renderer.domElement.style.touchAction = next.inspect ? 'none' : 'pan-y'
      renderer.domElement.style.pointerEvents = next.inspect ? 'auto' : 'none'
      if (!resized && last && Object.entries(next).every(([key, value]) => last![key as keyof Settings] === value)) { pins(); return }
      const from = last?.beat ?? next.beat
      const changedBeat = !last || last.beat !== next.beat
      const replayed = last?.replay !== next.replay
      cancelAnimationFrame(frame)
      const start = pose
      const end = poseFor(next.beat, next.explosion, next.turn, next.zoom)
      const startOpacity = new Map([...faded].map(([name, entry]) => [name, entry.opacity]))
      const demo = shots[next.beat].demo
      const instant = next.reduced || next.inspect || !last || resized
      const length = instant ? 0 : changedBeat ? 1050 : 280
      const demoDuration = (changedBeat || replayed) && demo && !next.reduced && !next.inspect ? demoLength[demo] : 0
      const began = performance.now()
      element.dataset.transition = 'moving'
      const animate = () => {
        const elapsed = performance.now() - began
        const t = length ? Math.min(1, elapsed / length) : 1
        const k = smooth(t)
        pose = t === 1 ? end : mixPose(start, end, k)
        for (const [name, entry] of faded) {
          const goal = groupOpacity(name, next.beat)
          entry.opacity = t === 1 ? goal : startOpacity.get(name)! + (goal - startOpacity.get(name)!) * k
          for (const material of entry.materials) {
            material.opacity = entry.opacity * (material.userData.opacity ?? 1)
            material.transparent = entry.opacity < .999 || material.userData.transparent
            material.depthWrite = entry.opacity > .8 && material.userData.depthWrite
          }
          groups.get(name)!.visible = entry.opacity > .005
        }
        const d = demoDuration ? clampUnit((elapsed - length) / demoDuration) : 1
        // The platform blends into or out of the lowered cycle position with the camera.
        const weight = changedBeat ? k : 1
        const lowered = next.beat === 4 ? weight : from === 4 && changedBeat ? 1 - k : 0
        const cycle = cycleAt(next.beat === 4 ? d : 1)
        const platform = platformOffset(next.beat === 4 ? cycle.lift : 0) * lowered
        let glowState = { opacity: 0, y: 0, cycle: false }
        if (next.beat === 2) glowState = { opacity: .42 * weight * (d < 1 ? .55 + .45 * Math.sin(d * Math.PI * 2.5) ** 2 : 1), y: 0, cycle: false }
        if (next.beat === 3) glowState = { opacity: .42 * weight, y: 0, cycle: false }
        if (next.beat === 4) glowState = { opacity: cycle.exposure * .6 * weight, y: 0, cycle: true }
        const grown = next.beat === 5 ? growthAt(d) : 1
        assemble(pose.explosion, platform, glowState, grown)
        if (glow.visible) glow.position.y = next.beat === 3 ? engineTop() + (filmY() - engineTop()) * lightRiseAt(d) : next.beat === 4 ? filmY() : engineTop()
        project()
        render()
        element.dataset.demo = d.toFixed(2)
        if (t < 1 || d < 1) frame = requestAnimationFrame(animate)
        else { element.dataset.transition = 'settled'; element.dataset.explosion = pose.explosion.toFixed(2) }
      }
      last = { ...next }
      animate()
    }
    const clampUnit = (value: number) => Math.max(0, Math.min(1, value))
    let size = ''
    const resize = new ResizeObserver(() => {
      const measured = `${element.clientWidth}x${element.clientHeight}`
      if (measured === size) return
      size = measured
      renderer.setSize(element.clientWidth, element.clientHeight)
      if (model) update.current?.(settingsRef.current, true)
    })
    resize.observe(element)
    const lost = (event: Event) => { event.preventDefault(); onFailure() }
    renderer.domElement.addEventListener('webglcontextlost', lost)
    const abort = new AbortController()
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    fetch(`${import.meta.env.BASE_URL}assets/resin-printer/printer.glb`, { signal: abort.signal })
      .then(response => { if (!response.ok) throw new Error('Model unavailable'); return response.arrayBuffer() })
      .then(bytes => loader.parseAsync(bytes, ''))
      .then(gltf => {
        if (disposed) { disposeModel(gltf.scene); return }
        model = gltf.scene
        for (const name of assemblies) {
          const group = model.getObjectByName(`ASM_${name}`)
          if (!group) continue
          groups.set(name, group)
          const materials: Faded[] = []
          group.traverse(node => {
            if (!(node instanceof Mesh)) return
            // Each assembly owns its materials so it can fade alone; the amber cover keeps its delivered transmission.
            const originals: Material[] = Array.isArray(node.material) ? node.material : [node.material]
            const owned = originals.map(original => {
              const material = original.clone() as Faded
              if (material instanceof MeshPhysicalMaterial && material.transmission > 0) material.thickness = .002
              material.userData = { opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite }
              if (name === 'PrintSample') material.clippingPlanes = [growth]
              materials.push(material)
              return material
            })
            node.material = Array.isArray(node.material) ? owned : owned[0]
            originals.forEach(original => original.dispose())
          })
          faded.set(name, { materials, opacity: 1 })
        }
        if (!groups.has('BuildPlate') || !groups.has('PrintSample')) throw new Error('Missing printer assemblies')
        scene.add(model)
        if (gltf.animations[0]) {
          mixer = new AnimationMixer(model)
          duration = gltf.animations[0].duration
          mixer.clipAction(gltf.animations[0]).play()
          mixer.setTime(.041667)
        }
        scene.updateMatrixWorld(true)
        const sample = bounds('PrintSample')
        sampleTop = sample.max.y; sampleBottom = sample.min.y - .001
        update.current?.(settingsRef.current)
        onReady()
      }).catch(() => { if (!disposed) onFailure() })
    return () => {
      disposed = true; abort.abort(); update.current = null; cancelAnimationFrame(frame)
      resize.disconnect(); controls.dispose(); renderer.domElement.removeEventListener('webglcontextlost', lost)
      mixer?.stopAllAction(); if (model) { mixer?.uncacheRoot(model); disposeModel(model) }
      glow.geometry.dispose(); glowMaterial.dispose(); environment.dispose()
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove()
    }
  }, [onFailure, onReady])
  return <div className="tour-canvas" ref={host}>
    <div className="tour-pins" aria-hidden="true">{shots[settings.beat].markers.map(marker => <div className="tour-pin" data-part={marker.part} key={marker.part}><i /><span className="tour-pin-line" /><span className="tour-pin-text">{labels[marker.part]}</span></div>)}</div>
  </div>
}
