import * as THREE from 'three'
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { smooth, span, type ExtraId } from './views'

/** Objects that are not part of the cell itself: the raw material, the gas film, and the casting equipment. */
export type ExtraScene = { root: THREE.Group; update: (value: number, time: number) => void; floor?: (value: number) => number; spots?: Spot[] }
/** Where the numbered dot of a piece of equipment sits, in the coordinates of `object`. */
export type Spot = { id: string; object: THREE.Object3D; at: [number, number, number] }

const noise = /* glsl */`
float xh( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float xn( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( xh( i ), xh( i + vec3( 1, 0, 0 ) ), f.x ), mix( xh( i + vec3( 0, 1, 0 ) ), xh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( xh( i + vec3( 0, 0, 1 ) ), xh( i + vec3( 1, 0, 1 ) ), f.x ), mix( xh( i + vec3( 0, 1, 1 ) ), xh( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`
/** A standard material with fine wear and grain, so plain shapes do not look like plastic. */
function surface(color: string, roughness: number, metalness: number, grain = 9, amount = .3, bump = .004) {
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness })
  material.onBeforeCompile = shader => {
    shader.uniforms.uSkin = { value: new THREE.Vector3(grain, amount, bump) }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSkin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = position;\n#ifdef USE_INSTANCING\nvSkin = position + instanceMatrix[3].xyz * 7.0;\n#endif')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSkin; uniform vec3 uSkin;\n${noise}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat skin = xn( vSkin * uSkin.x ) * 0.5 + xn( vSkin * uSkin.x * 3.7 ) * 0.3 + xn( vSkin * uSkin.x * 0.23 ) * 0.4;\ndiffuseColor.rgb *= 1.0 + ( skin - 0.6 ) * uSkin.y;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp( roughnessFactor + ( skin - 0.6 ) * uSkin.y * 0.7, 0.04, 1.0 );')
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        { vec3 sp = - vViewPosition, dx = dFdx( sp ), dy = dFdy( sp ); float hgt = skin * uSkin.z, hx = dFdx( hgt ), hy = dFdy( hgt );
          vec3 r1 = cross( dy, normal ), r2 = cross( normal, dx ); float det = dot( dx, r1 ); normal = normalize( abs( det ) * normal - sign( det ) * ( hx * r1 + hy * r2 ) ); }`)
  }
  material.customProgramCacheKey = () => 'extra-surface'
  return material
}
const ring = (y: number, w: number, d: number, r: number, n = 5): THREE.Vector3[] => {
  const points: THREE.Vector3[] = []
  for (const [sx, sz, start] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) for (let i = 0; i <= n; i++) {
    const a = (start + i / n) * Math.PI / 2
    points.push(new THREE.Vector3(sx * (w - r) + Math.cos(a) * r, y, sz * (d - r) + Math.sin(a) * r))
  }
  return points
}
/** Skins a stack of rounded rectangles: [height, half width, half depth, corner radius]. */
function loft(rings: [number, number, number, number][], closeStart = true, closeEnd = true, crease = .6) {
  const loops = rings.map(([y, w, d, r]) => ring(y, w, d, r)), n = loops[0].length, position: number[] = []
  const push = (...points: THREE.Vector3[]) => { for (const p of points) position.push(p.x, p.y, p.z) }
  for (let k = 0; k < loops.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; push(loops[k][i], loops[k + 1][i], loops[k][j], loops[k][j], loops[k + 1][i], loops[k + 1][j]) }
  const cap = (loop: THREE.Vector3[], flip: boolean) => { const c = loop.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / n); for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (flip) push(c, loop[i], loop[j]); else push(c, loop[j], loop[i]) } }
  if (closeStart) cap(loops[0], true)
  if (closeEnd) cap(loops[loops.length - 1], false)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  return toCreasedNormals(geometry, crease)
}
const bar = (w: number, h: number, d: number, r = .012) => loft([[-h / 2, w / 2 - r, d / 2 - r, r], [-h / 2 + r, w / 2, d / 2, r], [h / 2 - r, w / 2, d / 2, r], [h / 2, w / 2 - r, d / 2 - r, r]])
const tube = (points: [number, number, number][], radius: number, tension = .5, segments = 90) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'catmullrom', tension), segments, radius, 24)
const turned = (profile: [number, number][], start = 0, sweep = Math.PI * 2) => toCreasedNormals(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 96, start, sweep).toNonIndexed(), .6)
const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m }
/** Marks an object, with everything inside it, as one selectable piece of equipment (equipment.ts). */
const tag = <T extends THREE.Object3D>(part: string, o: T) => { o.userData.part = part; return o }
const random = (seed: number) => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
const flat = (points: [number, number][], material: THREE.Material) => mesh(new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))), material)

function grain(): ExtraScene {
  const root = new THREE.Group(), pile = new THREE.Group()
  // Smelter alumina is an agglomerate of small platy crystals with open pores between them.
  const shape = (detail: number, seed: number, plates: number, depth: number) => {
    const geometry = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal')), p = geometry.attributes.position, r = random(seed), v = new THREE.Vector3()
    const cells = Array.from({ length: plates }, () => ({ c: new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), n: new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), h: r(), pore: r() < .16 }))
    const lobes = Array.from({ length: 5 }, () => new THREE.Vector3(r() - .5, r() - .5, r() - .5).multiplyScalar(5))
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize()
      let a = 9, b = 9, best = cells[0]
      for (const cell of cells) { const d = v.distanceToSquared(cell.c); if (d < a) { b = a; a = d; best = cell } else if (d < b) b = d }
      const gap = Math.sqrt(b) - Math.sqrt(a), wide = Math.sqrt(4 / plates)
      const lump = lobes.reduce((s, l, k) => s + Math.sin(v.dot(l) + k * 1.7) * .032, 0)
      const plate = (best.h - .5) * depth + best.n.dot(v.clone().sub(best.c)) * .42 - Math.exp(-gap / wide * 9) * depth * .8 - (best.pore ? depth * 2.1 * Math.min(1, gap / wide * 2.4) : 0)
      v.multiplyScalar(.9 * (1 + lump + plate)); p.setXYZ(i, v.x, v.y, v.z)
    }
    return toCreasedNormals(geometry, .5)
  }
  const white = surface('#efeeea', .82, 0, 26, .16, .006), pore = surface('#e6e3dc', .9, 0, 12, .2, .006)
  const hero = mesh(shape(52, 11, 620, .085), white)
  root.add(hero)
  const r = random(5), count = 3400, shapes = [21, 22, 23].map(seed => shape(5, seed, 34, .15)), dummy = new THREE.Object3D()
  const piles = shapes.map(geometry => { const m = new THREE.InstancedMesh(geometry, pore, Math.ceil(count / 3)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; pile.add(m); return m })
  const slots = piles.map(() => 0)
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, q = Math.sqrt(r()) * 19.5, size = .72 + r() * .5
    const height = -1.55 - 13.2 * (1 - Math.exp(-((q / 11.5) ** 1.55))) - r() * 1.5 + (q < 2.4 ? -.35 : 0)
    dummy.position.set(Math.cos(a) * q, height, Math.sin(a) * q); dummy.rotation.set(r() * 6, r() * 6, r() * 6); dummy.scale.setScalar(size); dummy.updateMatrix()
    const k = i % 3; piles[k].setMatrixAt(slots[k]++, dummy.matrix)
  }
  piles.forEach((m, k) => { m.count = slots[k] })
  root.add(tag('powder', pile)); tag('grain', hero)
  const size = (value: number) => Math.exp(Math.log(.056) * (1 - smooth(value)))
  return {
    root, spots: [{ id: 'grain', object: root, at: [.35, .22, .8] }, { id: 'powder', object: root, at: [-1.3, -1.6, 1.2] }], floor: value => .95 - 14.6 * size(value) + .02,
    update(value, time) { root.scale.setScalar(size(value)); root.position.set(0, .95, 0); hero.rotation.set(.35, .6 + time * .1, .1) },
  }
}

function film(): ExtraScene {
  const root = new THREE.Group()
  const gas = new THREE.MeshPhysicalMaterial({ color: '#fff2dd', roughness: .12, transparent: true, opacity: .5, emissive: '#ffd9a8', emissiveIntensity: .75, depthWrite: false })
  const geometry = new THREE.BoxGeometry(.8, .022, .92, 80, 1, 24), p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) - .0035 * (Math.sin(p.getX(i) * 31) + Math.sin(p.getX(i) * 53 + p.getZ(i) * 17)) * .5)
  geometry.computeVertexNormals()
  const body = new THREE.Mesh(geometry, gas); body.position.set(.425, .966, .575); body.renderOrder = 60; root.add(body)
  const spark = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 8, 14), transparent: true, depthWrite: false })
  const arcs = Array.from({ length: 9 }, (_, i) => {
    const r = random(40 + i * 7), x = .07 + i * .089, points: [number, number, number][] = [[x, .979, 1.046], [x + (r() - .5) * .02, .970, 1.046], [x + (r() - .5) * .03, .961, 1.046], [x + (r() - .5) * .03, .952, 1.046]]
    const arc = new THREE.Mesh(tube(points, .0011, .1, 12), spark); arc.renderOrder = 62; root.add(arc); return arc
  })
  return { root, update(value, time) {
    root.visible = value > .01; body.scale.set(1, Math.max(.02, value), 1); body.position.y = .977 - .011 * value; gas.opacity = .62 * value
    arcs.forEach((arc, i) => { arc.visible = value > .8 && (time === 0 ? i % 3 === 0 : Math.sin(time * 9 + i * 2.4) * Math.sin(time * 5.3 + i) > .35) })
  } }
}

const steel = () => surface('#59606a', .5, .75, 7, .35, .003)
const liquid = () => new THREE.MeshStandardMaterial({ color: '#eceef0', metalness: 1, roughness: .2, emissive: '#c9b3a0', emissiveIntensity: .13, envMapIntensity: 2.4 })

function tapping(): ExtraScene {
  const root = new THREE.Group(), rig = new THREE.Group(), shell = steel(), brick = surface('#c2a888', .92, 0, 14, .4, .006), dark = surface('#2f3238', .6, .6, 9, .35), yellow = surface('#dc9a24', .5, .2, 6, .3, .002), metal = liquid()
  const cx = 2.75, R = .72, H = 1.42, half: [number, number] = [Math.PI / 2, Math.PI]
  const body = new THREE.Group(); body.position.set(cx, .22, 0); rig.add(tag('tap-crucible', body))
  const outer: [number, number][] = [[.02, 0], [R * .84, 0], [R * .95, .05], [R, .17], [R, H], [R + .06, H], [R + .06, H + .05], [R - .04, H + .05]]
  const inner: [number, number][] = [[R - .04, H + .05], [R - .17, H + .05], [R - .18, .34], [R - .24, .24], [.02, .22]]
  const lathe = (profile: [number, number][], material: THREE.Material) => { const m = mesh(turned(profile, ...half), material); (m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide; body.add(m) }
  lathe(outer, shell); lathe(inner, brick)
  const mirror = (points: [number, number][]): [number, number][] => points.map(([x, y]) => [-x, y] as [number, number])
  const wall: [number, number][] = [[0, .04], [R * .82, .04], [R * .92, .085], [R - .04, .18], [R - .04, H + .05], [R - .17, H + .05], [R - .18, .34], [R - .24, .24], [0, .22]]
  const skin: [number, number][] = [[0, 0], [R * .84, 0], [R * .95, .05], [R, .17], [R, H], [R + .06, H], [R + .06, H + .05], [R - .04, H + .05], [R - .04, .18], [R * .92, .085], [R * .82, .04], [0, .04]]
  for (const [points, material] of [[wall, brick], [skin, shell]] as const) { body.add(flat(points, material), flat(mirror(points).reverse(), material)) }
  for (const y of [.36, .82, 1.2]) body.add(mesh(new THREE.TorusGeometry(R + .012, .022, 12, 64, Math.PI).rotateX(-Math.PI / 2), shell, 0, y, 0))
  // Lid, suction line, lifting bail.
  const lid = mesh(turned([[.001, .2], [.3, .185], [.55, .13], [R - .02, .05], [R + .06, .03], [R + .06, 0], [.001, 0]]), shell, 0, H + .05, 0); body.add(lid)
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; body.add(mesh(new THREE.CylinderGeometry(.022, .022, .05, 6), dark, Math.cos(a) * (R + .015), H + .105, Math.sin(a) * (R + .015))) }
  body.add(tag('tap-vacuum', mesh(new THREE.CylinderGeometry(.09, .1, .16, 32), dark, .3, H + .24, -.12)), tag('tap-vacuum', mesh(tube([[.3, H + .32, -.12], [.3, H + .5, -.12], [.5, H + .62, -.12], [1.0, H + .62, -.12]], .038), dark)))
  for (const s of [-1, 1]) body.add(mesh(new THREE.CylinderGeometry(.075, .075, .2, 32).rotateZ(Math.PI / 2), shell, s * (R + .09), .95, -.02), mesh(bar(.05, 1.15, .13), yellow, s * (R + .14), 1.5, -.02))
  body.add(mesh(bar(R * 2 + .5, .13, .15, .03), yellow, 0, 2.12, -.02), mesh(new THREE.TorusGeometry(.1, .03, 16, 40), dark, 0, 2.27, -.02))
  // Tapping tube: down through the feeder opening into the metal.
  const path: [number, number, number][] = [[0, .8, 0], [0, 1.25, 0], [0, 1.95, 0], [.12, 2.22, 0], [.4, 2.34, 0], [1.1, 2.34, 0], [1.9, 2.34, 0], [2.18, 2.27, 0], [2.3, 2.06, 0], [2.3, 1.55, 0]]
  const iron = surface('#4a4039', .72, .55, 16, .55, .005)
  const pipe = tag('tap-tube', new THREE.Group()); rig.add(pipe)
  pipe.add(mesh(tube(path, .062, .35, 160), iron), mesh(new THREE.TorusGeometry(.066, .02, 12, 32).rotateX(Math.PI / 2), iron, 0, .81, 0))
  for (const x of [.5, 1.8]) pipe.add(mesh(new THREE.CylinderGeometry(.115, .115, .035, 32).rotateZ(Math.PI / 2), dark, x, 2.34, 0), mesh(new THREE.CylinderGeometry(.115, .115, .035, 32).rotateZ(Math.PI / 2), dark, x + .045, 2.34, 0))
  const pool = tag('melt', new THREE.Group()); body.add(pool)
  const fill = mesh(new THREE.CylinderGeometry(R - .18, R - .23, 1, 72, 1, false, ...half), metal), face = mesh(new THREE.PlaneGeometry((R - .185) * 2, 1), metal); metal.side = THREE.DoubleSide
  fill.position.y = face.position.y = .5; face.position.z = .002; pool.add(fill, face); pool.position.y = .235
  const jet = mesh(new THREE.CylinderGeometry(.045, .038, 1, 20), metal); body.add(tag('melt', jet))
  root.add(rig)
  const spots: Spot[] = [{ id: 'tap-tube', object: rig, at: [.95, 2.34, .062] }, { id: 'tap-crucible', object: body, at: [.08 - R, .95, .01] }, { id: 'tap-vacuum', object: body, at: [.72, H + .62, -.08] }, { id: 'melt', object: pool, at: [0, .55, .02] }]
  return { root, spots, update(value, time) {
    const lower = value <= 1 ? smooth(value) : 1, level = value <= 1 ? 0 : Math.min(1, value - 1), leave = value <= 2 ? 0 : smooth(value - 2)
    const lift = (1 - lower) * 1.25 + span(leave, 0, .6) * 1.35
    rig.position.set(span(leave, .3, 1) * 1.6, lift, 0)
    const h = Math.max(.004, level * .96); pool.scale.y = h; pool.visible = level > .002
    jet.visible = level > .002 && level < .985 && leave === 0
    const top = 1.33, bottom = .235 + h; jet.scale.y = Math.max(.01, top - bottom); jet.position.set(2.3 - cx, (top + bottom) / 2, 0); jet.rotation.y = time * 2
  } }
}

function casting(): ExtraScene {
  const root = new THREE.Group(), shell = surface('#56707a', .55, .35, 5, .3, .003), dark = surface('#33373d', .6, .6, 9, .35), iron = surface('#4b4d50', .62, .6, 12, .4, .005), brick = surface('#c9b294', .93, 0, 14, .4, .006), yellow = surface('#dc9a24', .5, .2, 6, .3, .002)
  const add = (...items: THREE.Object3D[]) => root.add(...items)
  // Holding furnace: a rounded steel body on legs, with a door and a spout.
  const fx = -3.15, furnace = tag('cast-furnace', new THREE.Group()), stand = tag('cast-support', new THREE.Group()), form = tag('cast-mould', new THREE.Group())
  add(furnace, stand, form)
  furnace.add(mesh(loft([[.32, .72, .84, .1], [.36, .78, .9, .12], [1.5, .78, .9, .12], [1.72, .68, .8, .2], [1.8, .5, .62, .22]]), shell, fx))
  for (const x of [-.55, 0, .55]) furnace.add(mesh(loft([[.34, .04, .94, .02], [1.5, .04, .94, .02], [1.75, .04, .82, .02]]), dark, fx + x))
  for (const x of [-.55, .55]) for (const z of [-.6, .6]) furnace.add(mesh(bar(.16, .34, .16), dark, fx + x, .17, z), mesh(bar(.3, .04, .3), dark, fx + x, .02, z))
  furnace.add(mesh(bar(.62, .62, .07, .03), dark, fx, .98, .95), mesh(bar(.5, .5, .05, .03), iron, fx, .98, .99), mesh(tube([[fx - .2, 1.1, 1.03], [fx - .2, 1.14, 1.09], [fx + .2, 1.14, 1.09], [fx + .2, 1.1, 1.03]], .016, .1), yellow))
  furnace.add(mesh(new THREE.CylinderGeometry(.13, .15, .42, 40), dark, fx - .1, 1.95, -.2), mesh(new THREE.CylinderGeometry(.17, .17, .05, 40), dark, fx - .1, 2.14, -.2))
  const glow = mesh(new THREE.PlaneGeometry(.18, .1), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .8, .15) }), fx + .81, 1.03, 0); glow.rotation.y = Math.PI / 2; furnace.add(glow)
  // Launder: a lined channel sloping gently from the furnace to the mould.
  const channel = (outer: number, inner: number, base: number, floor: number, top: number, length: number, material: THREE.Material) => {
    const shape = new THREE.Shape([[-outer, base], [outer, base], [outer, top], [inner, top], [inner * .72, floor], [-inner * .72, floor], [-inner, top], [-outer, top]].map(([x, y]) => new THREE.Vector2(x, y)))
    return mesh(toCreasedNormals(new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2 }).rotateY(Math.PI / 2), .5), material)
  }
  const launder = tag('cast-launder', new THREE.Group()); launder.position.set(-2.4, 1.02, 0); launder.rotation.z = -.045
  const length = 3.22
  launder.add(channel(.2, .172, -.17, -.145, .1, length, shell), channel(.168, .1, -.14, -.05, .085, length, brick)); add(launder)
  for (const x of [-1.75, -.35]) { const h = .84 - (x + 2.4) * .045; stand.add(mesh(bar(.07, h, .07), dark, x, h / 2, -.17), mesh(bar(.07, h, .07), dark, x, h / 2, .17), mesh(bar(.09, .05, .5), dark, x, h - .02, 0), mesh(bar(.22, .03, .52), dark, x, .015, 0)) }
  const run = liquid(), stream = mesh(new THREE.BoxGeometry(1, .05, .155, 40, 1, 1).translate(.5, 0, 0), run, 0, -.02, 0); launder.add(tag('melt', stream))
  // Mould on its stand, with a tapered cavity.
  const mx = 1.45
  form.add(mesh(loft([[.34, .86, .46, .07], [.36, .88, .48, .07], [.72, .98, .56, .08], [.73, 1.05, .63, .09], [.785, 1.05, .63, .09], [.79, 1.03, .61, .09], [.79, .9, .47, .07], [.775, .885, .455, .07], [.42, .8, .37, .07], [.405, .77, .34, .07]], true, true), iron, mx))
  for (const x of [-.55, 0, .55]) for (const z of [-1, 1]) { const rib = mesh(bar(.045, .36, .1), iron, mx + x, .54, z * .53); rib.rotation.x = z * .2; form.add(rib) }
  for (const x of [-.7, .7]) stand.add(mesh(bar(.14, .1, 1.05), dark, mx + x, .29, 0), mesh(bar(.12, .26, .12), dark, mx + x, .13, -.42), mesh(bar(.12, .26, .12), dark, mx + x, .13, .42), mesh(bar(.24, .03, 1.1), dark, mx + x, .015, 0))
  const level = (t: number) => .41 + .335 * t, cast = liquid(), pour = mesh(new THREE.CylinderGeometry(.05, .036, 1, 24), run)
  const poolAt = (t: number) => { const y = level(t), k = (y - .41) / .365; return loft([[.408, .775, .345, .07], [y - .004, .798 + .085 * k, .368 + .085 * k, .07], [y, .79 + .085 * k, .36 + .085 * k, .07]], true, true, .3) }
  const pools = Array.from({ length: 25 }, (_, i) => poolAt(i / 24))
  const pool = mesh(pools[24], cast, mx); add(tag('melt', pool), tag('melt', pour))
  // The solid ingot: the same shape with a slightly sunken, wrinkled top.
  const ingotGeometry = loft([[.408, .765, .335, .07], [.416, .775, .345, .07], [.725, .855, .425, .07], [.738, .845, .415, .07], [.734, .7, .3, .07], [.727, .45, .16, .07]], true, true, .9)
  const ingot = mesh(ingotGeometry, surface('#c4c8cd', .4, .92, 16, .26, .0035), mx); add(tag('cast-ingot', ingot))
  const hot = new THREE.Color('#c9b3a0'), melt: Spot = { id: 'melt', object: pool, at: [.1, .6, .1] }
  const spots: Spot[] = [melt, { id: 'cast-furnace', object: root, at: [fx + .3, 1.42, .91] }, { id: 'cast-launder', object: launder, at: [1.5, -.04, .21] }, { id: 'cast-mould', object: root, at: [mx - .35, .6, .56] }, { id: 'cast-support', object: root, at: [mx + .7, .14, .49] }, { id: 'cast-ingot', object: ingot, at: [.1, .6, .4] }]
  return { root, spots, update(value, time) {
    const fill = Math.min(1, value), cool = value <= 1 ? 0 : Math.min(1, value - 1), out = value <= 2 ? 0 : smooth(value - 2)
    const flow = span(fill, 0, .14), running = fill > 0 && fill < 1 || value === 1 && cool === 0
    stream.visible = fill > 0 && cool < .02; stream.scale.x = Math.max(.01, flow * (length + .02))
    const depth = span(fill, .12, 1); melt.at[1] = level(depth); pool.visible = fill > .12 && out === 0 && cool < .985; pool.geometry = pools[Math.round(depth * 24)]
    pour.visible = running && flow === 1 && fill < .995; const top = .845, bottom = level(depth); pour.scale.y = Math.max(.01, top - bottom); pour.position.set(.84, (top + bottom) / 2, 0); pour.rotation.y = time * 2
    cast.roughness = .2 + .3 * cool; cast.emissive.copy(hot); cast.emissiveIntensity = .13 * (1 - cool) ** 2; cast.envMapIntensity = 2.4 - 1.4 * cool; cast.color.set('#eceef0').lerp(new THREE.Color('#c4c8cd'), cool)
    ingot.visible = cool >= .985 || out > 0; ingot.position.y = out * 1.02; ingot.rotation.set(-.1 * out, .22 * out, 0)
  } }
}

export const createExtraScene = (id: ExtraId): ExtraScene => ({ grain, film, tapping, casting })[id]()
