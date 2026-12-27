/* global process, Buffer, document, console, Image */
import { chromium } from '@playwright/test'
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const [dir, out] = process.argv.slice(2)
const b = await chromium.launch(); const p = await b.newPage()
const manifest = {}
for (const name of ['aluminum', 'graphics-card', 'resin-printer']) {
  const files = readdirSync(dir).filter(f => f.startsWith(name + '-')).sort()
  const data = files.map(f => readFileSync(`${dir}/${f}`).toString('base64'))
  const res = await p.evaluate(async frames => {
    const imgs = await Promise.all(frames.map(async d => { const i = new Image(); i.src = 'data:image/webp;base64,' + d; await i.decode(); return i }))
    const W = imgs[0].width, H = imgs[0].height, c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d', { willReadFrequently: true })
    let x0 = W, y0 = H, x1 = 0, y1 = 0
    for (const i of imgs) { g.clearRect(0, 0, W, H); g.drawImage(i, 0, 0); const a = g.getImageData(0, 0, W, H).data
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (a[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } }
    const pad = 24; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W, x1 + pad); y1 = Math.min(H, y1 + pad)
    const cw = x1 - x0, ch = y1 - y0, s = Math.min(1, 1100 / cw), ow = Math.round(cw * s), oh = Math.round(ch * s)
    const o = document.createElement('canvas'); o.width = ow; o.height = oh; const og = o.getContext('2d')
    const outs = imgs.map(i => { og.clearRect(0, 0, ow, oh); og.drawImage(i, x0, y0, cw, ch, 0, 0, ow, oh); return o.toDataURL('image/webp', 0.78).split(',')[1] })
    return { ow, oh, outs }
  }, data)
  mkdirSync(`${out}/${name}`, { recursive: true })
  res.outs.forEach((d, i) => writeFileSync(`${out}/${name}/${String(i).padStart(2, '0')}.webp`, Buffer.from(d, 'base64')))
  manifest[name] = { frames: res.outs.length, width: res.ow, height: res.oh }
}
writeFileSync(`${out}/manifest.json`, JSON.stringify(manifest, null, 2))
console.log(manifest); await b.close()
