/* global process, document, window, console */
// node tools/watch/pictures.mjs <output folder> [port] [name]      still pictures of the homepage watch, from the running dev server
import { Buffer } from 'node:buffer'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const [folder, port = '5173', only] = process.argv.slice(2)
fs.mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({ args: ['--enable-webgl', '--ignore-gpu-blocklist'] })
const shots = [['closed', 1600, 1000, 0, .52, .3], ['open', 1600, 1000, .85, .1, .2], ['closed-tall', 780, 1600, 0, .2, .1], ['open-tall', 780, 1600, .85, .1, .2]]
for (const [name, width, height, scroll, x, y] of shots.filter(shot => !only || shot[0] === only)) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', error => console.log(error.message)); page.on('console', message => { if (message.type() === 'error') console.log(message.text().slice(0, 800)) })
  await page.goto(`http://127.0.0.1:${port}/robots.txt`)
  const data = await page.evaluate(async ({ width, height, scroll, x, y }) => {
    const { WatchEngine } = await import('/src/app/watch/engine.ts')
    const canvas = document.createElement('canvas')
    await new Promise((resolve, reject) => { const engine = new WatchEngine(canvas, { folder: '/assets/watch/', onReady: resolve, onError: reject, onSpots() {} }); window.engine = engine; engine.resize(width, height); void engine.load() })
    window.engine.still(scroll, { x, y })
    return canvas.toDataURL('image/png')
  }, { width, height, scroll, x, y })
  await sharp(Buffer.from(data.split(',')[1], 'base64')).webp({ quality: 84, alphaQuality: 90 }).toFile(path.join(folder, `${name}.webp`))
  await page.close()
}
await browser.close()
