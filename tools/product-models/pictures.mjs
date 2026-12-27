/* global process, console, Buffer, document, window, ImageData, setTimeout */
// node tools/product-models/pictures.mjs [graphics-card] [resin-printer] [mechanical-watch] [views] [sequence]
// Pictures taken with the stories' own display, from a development server (SITE, default http://127.0.0.1:5199).
//   views     one still per view, shown when 3D is unavailable -> public/images/<story>/views/
//   sequence  the 30 transparent frames on the library page    -> public/images/sequences/<story>/
// The sequence also prints where the labelled kinds of parts stand on the last frame, for src/app/sequence/parts.ts.
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const site = process.env.SITE ?? 'http://127.0.0.1:5199', images = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/images')
// The view that takes the product apart, and the size of its frames.
const stories = { 'graphics-card': { apart: 'layers', width: 900, height: 860, labels: ['shroud', 'fans', 'fins', 'plate', 'gpu', 'main', 'bracket', 'backplate'] }, 'resin-printer': { apart: 'inside', width: 900, height: 860, labels: ['cover', 'plate', 'tower', 'vat', 'panel', 'engine-box', 'chassis', 'main-board'] }, 'mechanical-watch': { apart: 'inside', width: 900, height: 860, labels: ['crystal', 'dial', 'case', 'bezel', 'main-plate', 'rotor'] } }
const asked = process.argv.slice(2), slugs = Object.keys(stories).filter((slug, _, all) => !all.some(name => asked.includes(name)) || asked.includes(slug))
const wants = name => !['views', 'sequence'].some(kind => asked.includes(kind)) || asked.includes(name)
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] })

/** An empty page with only the display on it. */
async function open(slug, width, height) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', error => { throw error })
  await page.route('**/product-pictures', route => route.fulfill({ contentType: 'text/html', body: '<style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>' }))
  await page.goto(`${site}/product-pictures`)
  await page.evaluate(async ([name, w, h]) => {
    const [{ ModelEngine }, { story }] = await Promise.all([import('/src/ui/model/engine.ts'), import(`/src/stories/${name}/content.ts`)])
    await new Promise((resolve, reject) => {
      const engine = new ModelEngine(document.querySelector('canvas'), { product: story.product, site: '', quality: 'hd', onReady: resolve, onError: reject, onLabels: marks => { window.marks = marks } })
      Object.assign(window, { engine, story })
      engine.resize(w, h, { x: 0, y: 0, w, h }); engine.setReduced(false); engine.load()
      engine.show(story.views[0], story.views[0].control?.initial ?? 0, { instant: true })
    })
  }, [slug, width, height])
  await page.waitForFunction(() => window.engine.stats.detailed, null, { timeout: 90000 })
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1000)
  return page
}
const save = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); const bytes = Buffer.from(data.split(',')[1], 'base64'); fs.writeFileSync(file, bytes); return bytes.length }

for (const slug of slugs) {
  if (wants('views')) {
    const page = await open(slug, 960, 600), ids = await page.evaluate(() => window.story.ids)
    let total = 0
    for (const [index, id] of ids.entries()) {
      await page.evaluate(i => { const view = window.story.views[i]; window.engine.setLabels([]); window.engine.show(view, view.control?.initial ?? 0, { instant: true }) }, index)
      await page.waitForTimeout(900)
      total += save(path.join(images, slug, 'views', `${id}.webp`), await page.evaluate(() => window.engine.picture('image/webp', .82)))
    }
    console.log(`${slug}: ${ids.length} views, ${Math.round(total / 1024)} KB`)
    await page.close()
  }

  if (wants('sequence')) {
    const { apart, width, height } = stories[slug], frames = 30, page = await open(slug, width, height)
    await page.evaluate(id => {
      const view = window.story.views[window.story.ids.indexOf(id)], finish = window.engine.post.finish.bind(window.engine.post)
      let backdrop = null
      window.engine.post.finish = (camera, state) => finish(camera, backdrop ? { ...state, bloom: 0, top: backdrop, bottom: backdrop } : state)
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
    }, apart)
    let total = 0
    for (let index = 0; index < frames; index++) {
      await page.evaluate(value => window.frame(value), index / (frames - 1))
      await page.waitForTimeout(150)
      total += save(path.join(images, 'sequences', slug, `${String(index).padStart(2, '0')}.webp`), await page.evaluate(value => window.frame(value), index / (frames - 1)))
    }
    console.log(`${slug}: ${frames} frames of ${width} x ${height}, ${Math.round(total / 1024)} KB`)
    const marks = await page.evaluate(async kinds => {
      window.engine.setLabels(kinds); window.engine.picture(); await new Promise(done => setTimeout(done, 300)); window.engine.picture()
      return window.marks
    }, stories[slug].labels)
    console.log(marks.map(mark => `${mark.id} ${(mark.x / width * 100).toFixed(0)},${(mark.y / height * 100).toFixed(0)}`).join('  '))
    await page.close()
  }
}
await browser.close()
