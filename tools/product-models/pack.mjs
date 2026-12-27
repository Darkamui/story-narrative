/* global process, console */
// node pack.mjs <work dir> <out dir> <name>      geometry-only GLB, layout, and WebP textures in three sizes
import { createRequire } from 'module'
import { pathToFileURL } from 'url'
import fs from 'fs'
const rq = createRequire(import.meta.url), im = (n) => import(pathToFileURL(rq.resolve(n)).href)
const { NodeIO } = await im('@gltf-transform/core'), X = await im('@gltf-transform/extensions'), F = await im('@gltf-transform/functions')
const sharp = rq('sharp'), { MeshoptEncoder, MeshoptDecoder } = await im('meshoptimizer')
await MeshoptEncoder.ready
const [W, O, name] = process.argv.slice(2)
fs.mkdirSync(O, { recursive: true })
const io = new NodeIO().registerExtensions(X.ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const doc = await io.read(`${W}/geo.glb`)
await doc.transform(F.weld(), F.reorder({ encoder: MeshoptEncoder }), F.quantize({ quantizePosition: 15, quantizeNormal: 10, quantizeTexcoord: 15, quantizeColor: 8 }))
doc.createExtension(X.EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: X.EXTMeshoptCompression.EncoderMethod.FILTER })
// Blender may add .001 to an object's name; the mesh keeps the component's own name.
for (const node of doc.getRoot().listNodes()) if (node.getMesh()) node.setName(node.getMesh().getName().replace(/^W_/, ''))
await io.write(`${O}/${name}.glb`, doc)
const L = JSON.parse(fs.readFileSync(`${W}/layout.json`, 'utf8'))
const r = (x, k) => +x.toFixed(k)
fs.writeFileSync(`${O}/layout.json`, JSON.stringify({ types: L.types, parts: L.parts.map(([n, t, p, q]) => [n, t, ...p.map((x) => r(x * 100, 4)), ...(Math.abs(q[3]) > 0.999999 ? [] : q.map((x) => r(x, 5)))]) }))
const set = async (k, n, px, q) => {
  const s = sharp(`${W}/${k}_${n}.png`, { limitInputPixels: false })
  await s.resize(px, px, { kernel: 'lanczos3' }).webp(n === 'col' ? { quality: q } : { quality: q, smartSubsample: true }).toFile(`${O}/${k}_${n}_${px}.webp`)
}
await Promise.all([...new Set(Object.values(L.types))].flatMap((k) => [
  set(k, 'col', 4096, 82), set(k, 'col', 2048, 80), set(k, 'col', 1024, 76),
  set(k, 'nrm', 4096, 92), set(k, 'nrm', 2048, 92), set(k, 'nrm', 1024, 76),
  set(k, 'orm', 2048, 78), set(k, 'orm', 1024, 74),
]))
for (const f of fs.readdirSync(O)) console.log(f, (fs.statSync(`${O}/${f}`).size / 1e6).toFixed(2))
