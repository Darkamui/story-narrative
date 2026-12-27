import fs from 'node:fs/promises'
import { URL } from 'node:url'
import process from 'node:process'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, join, prune, quantize, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'

await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const source = new URL('../assets/resin-printer/delivered/resin_printer_explodable.glb', import.meta.url)
const doc = await io.read(source.pathname.replace(/^\/([A-Z]:)/, '$1'))
const before = doc.getRoot().listMeshes().length
// Animated assembly nodes and their original tracks survive joining static siblings.
// Keep float positions: quantized position decoding uses node scales, which
// conflict with the delivered fan assembly scale animation tracks.
await doc.transform(dedup(), weld(), join(), prune(), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^NORMAL$/, quantizeNormal: 12 }))
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
const output = new URL('../public/assets/resin-printer/printer.glb', import.meta.url)
const bytes = await io.writeBinary(doc)
await fs.writeFile(output, bytes)
const report = { sourceMeshes: before, runtimeMeshes: doc.getRoot().listMeshes().length, bytes: bytes.length, animations: doc.getRoot().listAnimations().map(a => ({ name: a.getName(), channels: a.listChannels().length })) }
await fs.writeFile(new URL('../assets/resin-printer/runtime-inventory.json', import.meta.url), JSON.stringify(report, null, 2) + '\n')
process.stdout.write(JSON.stringify(report) + '\n')
