/* global process, console, Buffer, document, window, ImageData */
// node tools/aluminum-cell/pictures.mjs [views] [sequence]
// Pictures taken with the story's own display, from a development server on http://127.0.0.1:5199 (npm run dev -- --port 5199).
//   views     one still per view, shown when 3D is unavailable -> public/images/aluminum/views/
//   sequence  the 30 transparent frames on the library page    -> public/images/sequences/aluminum/
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const site = process.env.SITE ?? 'http://127.0.0.1:5199', images = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/images')
const asked = process.argv.slice(2), wants = name => !asked.length || asked.includes(name)
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] })

/** An empty page with only the display on it. */
async function open(width, height) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', error => { throw error })
  await page.route('**/cell-pictures', route => route.fulfill({ contentType: 'text/html', body: '<style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>' }))
  await page.goto(`${site}/cell-pictures`)
  await page.evaluate(async ([w, h]) => {
    const [{ CellEngine }, { views }, { tourIds }] = await Promise.all(['cell/engine.ts', 'cell/views.ts', 'data/tour.ts'].map(file => import(`/src/stories/aluminum/${file}`)))
    await new Promise((resolve, reject) => {
      const engine = new CellEngine(document.querySelector('canvas'), { base: '/assets/cell-v2/', quality: 'high', onReady: resolve, onError: reject, onLabels() {} })
      Object.assign(window, { engine, views, tourIds })
      engine.resize(w, h, { x: 0, y: 0, w, h }); engine.setReduced(false); engine.load()
      engine.show(views[0], 0, { instant: true })
    })
  }, [width, height])
  await page.waitForFunction(() => window.engine.stats.detailed, null, { timeout: 90000 })
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1000)
  return page
}
const save = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); const bytes = Buffer.from(data.split(',')[1], 'base64'); fs.writeFileSync(file, bytes); return bytes.length }

if (wants('views')) {
  const page = await open(960, 600), ids = await page.evaluate(() => window.tourIds)
  let total = 0
  for (const [index, id] of ids.entries()) {
    await page.evaluate(i => { const view = window.views[i]; window.engine.setLabels([]); window.engine.show(view, view.control?.initial ?? 0, { instant: true }) }, index)
    await page.waitForTimeout(900)
    total += save(path.join(images, 'aluminum/views', `${id}.webp`), await page.evaluate(() => window.engine.picture('image/webp', .82)))
  }
  console.log(`${ids.length} views, ${Math.round(total / 1024)} KB`)
  await page.close()
}

if (wants('sequence')) {
  const width = 900, height = 860, frames = 30, page = await open(width, height)
  await page.evaluate(() => {
    const view = window.views[window.tourIds.indexOf('assemblies')], finish = window.engine.post.finish.bind(window.engine.post)
    let backdrop = null
    window.engine.post.finish = (camera, state) => finish(camera, backdrop ? { ...state, top: backdrop, bottom: backdrop } : state)
    window.engine.setLabels([])
    window.engine.floor.layers.disableAll() // no shadow on the ground: the frame would cut it off
    // The display always paints a background. Two pictures, on black and on white, give the transparency of every pixel.
    window.frame = async value => {
      window.engine.show(view, value, { instant: true })
      const shots = []
      for (const shade of [0, 1]) {
        backdrop = window.engine.key.color.clone().setRGB(shade, shade, shade)
        const image = new window.Image(); image.src = window.engine.picture('image/png'); await image.decode()
        const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }), context = canvas.getContext('2d')
        context.drawImage(image, 0, 0); shots.push(context.getImageData(0, 0, image.width, image.height))
      }
      const [black, white] = shots, out = new ImageData(black.width, black.height)
      for (let i = 0; i < out.data.length; i += 4) {
        const alpha = 255 - Math.max(0, Math.min(255, white.data[i + 1] - black.data[i + 1]))
        for (let c = 0; c < 3; c++) out.data[i + c] = alpha ? Math.min(255, black.data[i + c] * 255 / alpha) : 0
        out.data[i + 3] = alpha
      }
      const canvas = Object.assign(document.createElement('canvas'), { width: out.width, height: out.height })
      canvas.getContext('2d').putImageData(out, 0, 0)
      return canvas.toDataURL('image/webp', .72)
    }
  })
  let total = 0
  for (let index = 0; index < frames; index++) {
    await page.evaluate(value => window.frame(value), index / (frames - 1))
    await page.waitForTimeout(150)
    total += save(path.join(images, 'sequences/aluminum', `${String(index).padStart(2, '0')}.webp`), await page.evaluate(value => window.frame(value), index / (frames - 1)))
  }
  console.log(`${frames} frames of ${width} x ${height}, ${Math.round(total / 1024)} KB`)
}
await browser.close()
