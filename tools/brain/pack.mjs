/* global process, console */
// node tools/brain/pack.mjs <geo.glb from build.py> <output .glb>      compresses the brain for the homepage
import fs from 'node:fs'
import path from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { quantize, reorder, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'

const [source, target] = process.argv.slice(2)
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const document = await io.read(source)
await document.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 13, quantizeNormal: 8, quantizeColor: 8 }))
document.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
document.getRoot().getAsset().copyright = 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International. Smoothed, reduced and shaded.'
fs.mkdirSync(path.dirname(target), { recursive: true })
await io.write(target, document)
let corners = 0, faces = 0
for (const mesh of document.getRoot().listMeshes()) for (const part of mesh.listPrimitives()) { corners += part.getAttribute('POSITION').getCount(); faces += part.getIndices().getCount() / 3 }
console.log(`${document.getRoot().listNodes().length} parts, ${faces} triangles, ${corners} corners, ${(fs.statSync(target).size / 1e6).toFixed(2)} MB`)
