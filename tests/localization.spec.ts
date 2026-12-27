import { expect, test, type Page } from '@playwright/test'
import { french } from '../src/stories/aluminum/i18n/french'
import { itemById } from '../src/stories/aluminum/cell/equipment'
import { tourIds } from '../src/stories/aluminum/data/tour'

async function ready(page: Page) {
  await expect(page.locator('.tour-stage')).toHaveAttribute('data-status', 'ready', { timeout: 40000 })
  await expect(page.locator('.tour-canvas')).toHaveAttribute('data-transition', 'settled', { timeout: 15000 })
}
async function toFrench(page: Page) {
  await page.locator('.tour-options summary').click()
  await page.getByRole('button', { name: 'Français', exact: true }).click()
  await page.locator('.tour-options summary').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
}
async function noEnglishLeaks(page: Page) {
  const keys = Object.keys(french).filter(key => key !== french[key])
  const leaks = await page.evaluate(messages => {
    const english = new Set(messages), found: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const value = walker.currentNode.textContent?.trim() ?? ''
      if (walker.currentNode.parentElement?.closest('noscript')) continue
      if (english.has(value)) found.push(value)
    }
    document.querySelectorAll('[aria-label]').forEach(node => {
      if (english.has(node.getAttribute('aria-label')!)) found.push(node.getAttribute('aria-label')!)
    })
    return [...new Set(found)]
  }, keys)
  expect(leaks).toEqual([])
}

test('language switch keeps the view, selected part and preferences; persists after reload', async ({ page }) => {
  await page.goto('/stories/aluminum#anatomy')
  await ready(page)
  const part = await page.locator('.cell-parts button').first().getAttribute('data-part')
  await page.locator('.cell-parts button').first().click()
  await page.locator('.tour-options summary').click()
  await page.getByRole('combobox', { name: 'Rendering quality' }).selectOption('low')
  await page.locator('.tour-options summary').click()
  await page.evaluate(() => { document.querySelector('canvas')!.dataset.languageTest = 'same-canvas' })
  await toFrench(page)
  await expect(page).toHaveTitle('Dans la cuve — Du grain au métal')
  await expect(page.locator('.cell-card')).toHaveAttribute('data-part', part!)
  await expect(page.locator('.cell-card h2')).toHaveText(french[itemById(part!)!.name])
  await page.locator('.tour-options summary').click()
  await expect(page.getByRole('combobox', { name: 'Qualité du rendu' })).toHaveValue('low')
  await page.locator('.tour-options summary').click()
  await expect(page.locator('canvas')).toHaveAttribute('data-language-test', 'same-canvas')
  await expect(page.locator('.tour-story')).toHaveAttribute('data-beat', 'anatomy')
  await noEnglishLeaks(page)
  await page.reload()
  await ready(page)
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(page.locator('.tour-story')).toHaveAttribute('data-beat', 'anatomy')
})

test('French covers every view, its notes, and the reading view', async ({ page }) => {
  test.setTimeout(180000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/stories/aluminum')
  await ready(page)
  await toFrench(page)
  for (let index = 0; index < tourIds.length; index++) {
    await page.evaluate(i => window.__MODEL_STORY__!.seek(i), index)
    await expect(page.locator('.tour-story')).toHaveAttribute('data-beat', tourIds[index])
    await page.locator('.tour-notes summary').click()
    await noEnglishLeaks(page)
  }
  await page.locator('.tour-options summary').click()
  await page.getByRole('button', { name: 'Lire tout le récit' }).click()
  await expect(page.locator('.tour-reading section')).toHaveCount(32)
  await expect(page.locator('.comparison-reading table')).toContainText('Composition des gaz')
  await noEnglishLeaks(page)
  await page.getByRole('button', { name: 'Revenir au modèle' }).first().click()
  await ready(page)
})

test('French covers the free view and its part details', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => localStorage.setItem('inside-cell-language', 'fr'))
  await page.goto('/stories/aluminum#free-view')
  await ready(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vue libre')
  await page.getByRole('group', { name: 'Coupe' }).getByRole('button', { name: 'En travers' }).click()
  await page.locator('.free-list li button').first().click()
  await expect(page.locator('.cell-card')).toBeVisible()
  await noEnglishLeaks(page)
})

test('French mobile layouts fit and stay usable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/stories/aluminum#anatomy-2')
  await ready(page)
  await toFrench(page)
  for (const id of ['grain', 'anatomy', 'electrolysis-3', 'anode-effect-2', 'tapping', 'casting-4', 'free-view']) {
    await page.goto(`/stories/aluminum#${id}`)
    await ready(page)
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
    await expect(page.locator(id === 'free-view' ? '.free-dock' : '.tour-next')).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('French remains available when WebGL and storage are unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type.startsWith('webgl')) return null
      return original.apply(this, [type, ...args] as Parameters<typeof original>)
    } as typeof original
    Storage.prototype.getItem = () => { throw new Error('Storage disabled') }
    Storage.prototype.setItem = () => { throw new Error('Storage disabled') }
  })
  await page.goto('/stories/aluminum#section')
  await toFrench(page)
  await expect(page.getByRole('button', { name: 'Réessayer la 3D' })).toBeVisible()
  await expect(page.locator('.cell-poster')).toBeVisible()
  await page.locator('.tour-options summary').click()
  await page.getByRole('button', { name: 'Lire tout le récit' }).click()
  await expect(page.locator('.tour-reading')).toContainText('Un grain devient un monde de possibles.')
  await noEnglishLeaks(page)
})
