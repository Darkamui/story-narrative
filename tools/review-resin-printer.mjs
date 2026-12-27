import { chromium, expect } from '@playwright/test'
import fs from 'node:fs/promises'
import { URL } from 'node:url'
import process from 'node:process'

const directory = new URL('../artifacts/resin-printer/', import.meta.url)
await fs.mkdir(directory, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
page.on('pageerror', error => errors.push(error.message))
for (const [name, width, height] of [['desktop', 1440, 1000], ['mobile', 390, 844]]) {
  await page.setViewportSize({ width, height })
  const chapters = ['begin', 'inside', 'light', 'mask', 'rhythm', 'form']
  for (const chapter of chapters) {
    await page.goto(`http://127.0.0.1:5186/stories/resin-printer#${chapter}`)
    await page.locator('.resin-stage[data-status="ready"]').waitFor({ timeout: 40000 })
    await expect(page.locator('.resin-canvas')).toHaveAttribute('data-position', chapters.indexOf(chapter).toFixed(3))
    await page.waitForTimeout(250)
    await page.screenshot({ path: new URL(`${name}-${chapter}.png`, directory).pathname.replace(/^\/([A-Z]:)/, '$1') })
  }
}
process.stdout.write(JSON.stringify({ errors, screenshots: 12 }) + '\n')
await browser.close()
