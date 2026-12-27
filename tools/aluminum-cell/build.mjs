/* global console */
// node tools/aluminum-cell/build.mjs <step>... [--install]     See README.md in this folder.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.resolve(here, '../..')
const work = path.join(repo, 'artifacts/aluminum-cell'), shipped = path.join(repo, 'public/assets/cell-v2')
const source = path.join(repo, 'assets/aluminum/cell.blend')
const blender = process.env.BLENDER ?? (process.platform === 'win32' ? 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' : 'blender')
const python = process.env.PYTHON ?? 'python'
for (const folder of ['cell/tex', 'cell/out', 'hall']) fs.mkdirSync(path.join(work, folder), { recursive: true })

const run = (command, args, log) => new Promise((resolve, reject) => {
  const file = path.join(work, `${log}.log`), out = fs.openSync(file, 'w'), started = Date.now()
  const child = spawn(command, args, { cwd: work, stdio: ['ignore', out, out] })
  child.on('error', reject)
  child.on('close', code => {
    fs.closeSync(out)
    console.log(`${log}: ${code ? 'FAILED' : 'done'} in ${Math.round((Date.now() - started) / 1000)} s`)
    if (code) reject(new Error(`${log} failed; see ${file}`)); else resolve()
  })
})
const inBlender = (blend, script, log, ...args) => run(blender, ['-b', blend, '--python-exit-code', '1', '-P', path.join(here, script), '--', ...args], log)
const inPython = (script, log, ...args) => run(python, [path.join(here, script), ...args], log)

const bake = (sheet, passes) => inBlender('cell/low.blend', 'bake.py', `bake-${sheet}`, sheet, passes)
const large = 'col:4096,orm:2048,nrm:4096,ao:2048'
const steps = {
  // Simplified parts and their texture layouts.
  parts: async () => { await inBlender(source, 'parts.py', 'parts'); await inBlender('cell/prep.blend', 'unwrap.py', 'unwrap') },
  // Two at a time, so that one graphics card can hold the detailed meshes.
  bake: async () => {
    await Promise.all([bake('u', large).then(() => bake('l', large)), bake('h', large).then(() => bake('c', large))])
    await bake('a', 'col:2048,orm:1024,nrm:2048,ao:1024')
  },
  textures: () => Promise.all([inPython('brick.py', 'brick'), ...['u', 'l', 'h', 'c', 'a'].map(sheet => inPython('textures.py', `textures-${sheet}`, sheet))]),
  geometry: async () => { await inBlender('cell/low.blend', 'export.py', 'export'); await run('node', [path.join(here, 'pack.mjs'), 'geo'], 'pack-geometry') },
  images: () => run('node', [path.join(here, 'pack.mjs'), 'a', 'b', 'u', 'h', 'l', 'c'], 'pack-images'),
  hall: async () => { await inBlender(source, 'hall.py', 'hall'); await inPython('hall-jpg.py', 'hall-jpg') },
}
const asked = process.argv.slice(2).filter(value => value !== '--install')
const chosen = asked[0] === 'all' ? Object.keys(steps) : asked
const unknown = chosen.filter(name => !steps[name])
if (!asked.length || unknown.length) {
  console.error(`Steps: all ${Object.keys(steps).join(' ')}${unknown.length ? `; unknown: ${unknown.join(' ')}` : ''}`)
  process.exit(1)
}
for (const name of chosen) await steps[name]()

if (process.argv.includes('--install')) {
  const outputs = fs.readdirSync(path.join(work, 'cell/out')).map(name => ['cell/out', name])
  for (const name of ['hall.hdr', 'hall.jpg', 'hall.bin']) if (fs.existsSync(path.join(work, 'hall', name))) outputs.push(['hall', name])
  for (const [folder, name] of outputs) fs.copyFileSync(path.join(work, folder, name), path.join(shipped, name))
  console.log(`Copied ${outputs.length} files into ${path.relative(repo, shipped)}`)
}
