/* global process, Buffer, document, window, console, requestAnimationFrame, Image, setTimeout */
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const out = process.argv[2], only = process.argv[3]
const N = 30
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: only === 'resin-printer' ? 2.4 : 1, reducedMotion: only === 'aluminum' ? 'no-preference' : 'reduce' })
const enc = await ctx.newPage(); await enc.setContent('<canvas id=c></canvas>')
async function save(buf, file) {
  const data = await enc.evaluate(async b64 => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
    // crop to opaque bounds later in node? keep full frame for consistent registration
    const c = document.getElementById('c'); c.width = img.width; c.height = img.height
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0)
    return c.toDataURL('image/webp', 0.8).split(',')[1]
  }, buf.toString('base64'))
  writeFileSync(file, Buffer.from(data, 'base64'))
}
const hide = `*{visibility:hidden!important;background:transparent!important;box-shadow:none!important} canvas{visibility:visible!important}`
const settle = p => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 250)))))
const jobs = {
  'graphics-card': async p => {
    await p.goto('http://127.0.0.1:5199/stories/graphics-card#card', { waitUntil: 'networkidle' })
    await p.waitForSelector('.gpu-stage[data-status=ready]', { timeout: 90000 }); await p.waitForTimeout(3000)
    await p.getByRole('button', { name: 'Inspect the model' }).click()
    const sep = p.getByRole('slider', { name: 'Separate layers' }), turn = p.getByRole('slider', { name: 'Turn', exact: true })

    return async t => { await turn.fill(String(Math.round(-18 + 36 * t))); await sep.fill(String(Math.round(t * 100))); await p.waitForTimeout(400) }
  },
  'resin-printer': async p => {
    await p.goto('http://127.0.0.1:5199/stories/resin-printer#inside', { waitUntil: 'networkidle' })
    await p.waitForSelector('.resin-stage[data-status=ready]', { timeout: 90000 }); await p.waitForTimeout(3000)
    const s = p.locator('.resin-scrubber input')

    return async t => { await s.fill(String(Math.round(t * 200) / 200)); await p.waitForTimeout(400) }
  },
  aluminum: async p => {
    await p.goto('http://127.0.0.1:5199/stories/aluminum', { waitUntil: 'networkidle' })
    await p.waitForFunction(() => window.__CELL_STORY__, null, { timeout: 60000 })
    await p.selectOption('select[aria-label="Rendering quality"]', 'high').catch(() => {})
    await p.evaluate(() => window.__CELL_STORY__.seek(3, 0)); await p.waitForTimeout(12000)

    return async t => { await p.evaluate(v => window.__CELL_STORY__.seek(3, v), t * 0.6); await p.waitForTimeout(1500) }
  },
}
for (const [name, setup] of Object.entries(jobs)) {
  if (only && only !== name) continue
  const p = await ctx.newPage()
  const step = await setup(p)
  const canvas = p.locator('canvas').first()
  await step(0); await p.waitForTimeout(4000); await step(0.02); await step(0); await p.waitForTimeout(2000)
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1)
    await step(t); await settle(p)
    await p.evaluate(css => { const s = document.createElement('style'); s.id = 'cap-hide'; s.textContent = css; document.head.append(s) }, hide); await settle(p)
    await save(await canvas.screenshot({ omitBackground: true }), `${out}/${name}-${String(i).padStart(2, '0')}.webp`); await p.evaluate(() => document.getElementById('cap-hide')?.remove())
  }
  console.log(name, 'done'); await p.close()
}
await b.close()
