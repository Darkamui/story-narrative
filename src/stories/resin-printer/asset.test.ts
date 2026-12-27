import fs from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { AnimationMixer, Box3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

describe('printer asset delivery', () => {
  it('preserves the authored animation bounds after batching and compression', async () => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const load = async (path: string) => {
      const bytes = await fs.readFile(path)
      return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
    }
    const [source, runtime] = await Promise.all([
      load('assets/resin-printer/delivered/resin_printer_explodable.glb'),
      load('public/assets/resin-printer/printer.glb'),
    ])
    expect(runtime.animations[0].tracks.length).toBe(source.animations[0].tracks.length)
    const mixers = [source, runtime].map(gltf => { const mixer = new AnimationMixer(gltf.scene); mixer.clipAction(gltf.animations[0]).play(); return mixer })
    for (const time of [.041667, 1.5, 2.6, 4.12, .041667]) {
      mixers.forEach(mixer => mixer.setTime(time))
      const a = new Box3().setFromObject(source.scene), b = new Box3().setFromObject(runtime.scene)
      for (const axis of ['x', 'y', 'z'] as const) {
        expect(b.min[axis]).toBeCloseTo(a.min[axis], 4)
        expect(b.max[axis]).toBeCloseTo(a.max[axis], 4)
      }
    }
  })
})
