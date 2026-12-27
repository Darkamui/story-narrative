/* global window, URL */
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import process from 'node:process'
import fs from 'node:fs/promises'

const baseURL = process.env.APP_URL ?? 'http://127.0.0.1:4186'
const stories = [['Inside the Cell', 'aluminum'], ['One Frame', 'graphics-card'], ['Exposure', 'resin-printer']]
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = [], requests = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => requests.push(request.url()))
  const ready = async () => {
    await page.locator('.tour-stage[data-status="ready"]').waitFor({ timeout: 60000 })
    await page.locator('.cell-canvas[data-transition="settled"]').waitFor({ timeout: 30000 })
    assert.equal(await page.locator('canvas').count(), 1)
  }
  const beat = () => page.locator('.tour-story').getAttribute('data-beat')

  await fs.mkdir('test-results', { recursive: true })
  await page.goto(baseURL)
  await page.locator('#home-title').waitFor()
  await page.waitForLoadState('networkidle')
  assert.deepEqual(requests.filter(url => /\.glb|\/(three|\w+Story|ModelStage|CellStage)-[^/]+\.js/.test(url)), [])
  assert.equal(await page.locator('.story-card').count(), stories.length)
  await page.screenshot({ path: 'test-results/production-library.png', fullPage: true })

  for (const [title, slug] of stories) {
    assert.equal(await page.locator('canvas').count(), 0)
    await page.locator('.story-card').filter({ hasText: title }).getByRole('link', { name: 'Enter the story', exact: true }).click()
    await ready()
    assert.equal(new URL(page.url()).pathname, `/stories/${slug}`)
    assert.deepEqual(await page.evaluate(() => [typeof window.__CELL_STORY__, typeof window.__MODEL_STORY__]), ['undefined', 'undefined'])
    const first = await beat()
    await page.locator('.tour-next').click()
    await page.waitForFunction(old => window.document.querySelector('.tour-story')?.getAttribute('data-beat') !== old, first)
    await ready()
    const second = await beat()
    await page.screenshot({ path: `test-results/production-${slug}.png` })
    await page.reload()
    await ready()
    assert.equal(await beat(), second)
    await page.getByRole('link', { name: 'All stories' }).first().click()
    await page.locator('#home-title').waitFor()
  }
  assert.deepEqual(errors, [])
  process.stdout.write(`Production smoke passed: lightweight library, ${stories.length} stories, rendered canvases, navigation, refresh restoration, return to library, no page errors or development globals.\n`)
} finally { await browser.close() }
