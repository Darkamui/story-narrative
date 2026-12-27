/* global process, console */
// node tools/watch/pack.mjs <folder from bake.py> <motion.json from 3D Builds> <output folder>      compresses the watch for the homepage
import fs from 'node:fs'
import path from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { quantize, reorder, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'

const [source, motion, target] = process.argv.slice(2)
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const document = await io.read(path.join(source, 'geo.glb')), root = document.getRoot()
const { groups, beat_table: beat } = JSON.parse(fs.readFileSync(motion, 'utf8'))
const round = (value, digits = 4) => Number(value.toFixed(digits))
for (const node of root.listNodes()) {
  const { axis, finish } = node.getExtras(), group = groups.find(item => item.parts.includes(node.getName())), extras = { finish, axis: axis.slice(0, 2).map(value => round(value)) }
  // The winding stem lies on its side and stays still.
  if (group && !group.axis_direction[0]) {
    extras.axis = group.axis_point_mm.slice(0, 2); extras.joint = group.joint; extras.from = group.angle_as_exported_deg
    if (group.follows) { extras.follows = group.follows; extras.ratio = group.ratio }
  }
  node.setExtras(extras)
}
// One full swing of the balance, a third of a second, in 160 steps: balance, pallets and escape wheel in degrees.
const steps = 160, period = 1 / 3, swing = []
for (let i = 0, row = 0; i <= steps; i++) {
  const at = i / steps * period
  while (row < beat.length - 2 && beat[row + 1][0] < at) row++
  const [a, b] = [beat[row], beat[row + 1]], t = Math.min(1, (at - a[0]) / (b[0] - a[0]))
  for (const column of [1, 2, 3]) swing.push(round(a[column] + (b[column] - a[column]) * t, 2))
}
root.listScenes()[0].setExtras({ swing })
await document.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 13 }))
document.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
fs.mkdirSync(target, { recursive: true })
await io.write(path.join(target, 'watch.glb'), document)
for (const [name, quality] of [['together', 82], ['alone', 78], ['rotor', 85]]) await sharp(path.join(source, `${name}.png`)).removeAlpha().toColourspace('b-w').blur(.6).webp({ quality }).toFile(path.join(target, `${name}.webp`))
let corners = 0, faces = 0
for (const mesh of root.listMeshes()) for (const part of mesh.listPrimitives()) { corners += part.getAttribute('POSITION').getCount(); faces += part.getIndices().getCount() / 3 }
console.log(`${root.listNodes().length} parts, ${faces} triangles, ${corners} corners`, fs.readdirSync(target).map(name => `${name} ${(fs.statSync(path.join(target, name)).size / 1e6).toFixed(2)} MB`).join(', '))
