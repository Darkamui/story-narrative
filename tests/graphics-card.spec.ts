import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { beat, disableWebGL, fits, next, options, partButton, picture, ready, settled, toFrench } from './helpers/model-story'
import { expectSameView } from './helpers/same-view'

const at = (id: string) => `/stories/graphics-card#${id}`
// Leaves the page as a visitor would, so that it hands back its graphics memory before the next test.
test.afterEach(async ({ page }) => { await page.goto('about:blank') })

test('guided actions open the card, reach the processor and return the same way', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/stories/graphics-card')
  await ready(page)
  await expect(page).toHaveTitle('One Frame — How a graphics card works')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What’s inside a graphics card?')
  await next(page, 'Open the card')
  await next(page, 'Find the processor')
  await expect(beat(page)).toHaveAttribute('data-beat', 'compute')
  const processor = await picture(page)
  await next(page, 'Find its memory')
  await expect(beat(page)).toHaveAttribute('data-beat', 'memory')
  await next(page, 'Previous view')
  await expectSameView(page, processor, await picture(page), 1)
  await page.goBack()
  await expect(beat(page)).toHaveAttribute('data-beat', 'memory')
  await page.goForward()
  await page.reload()
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'compute')
  expect(errors).toEqual([])
})

test('a part can be read about, shown alone and put back', async ({ page }) => {
  await page.goto(at('memory'))
  await ready(page)
  const guided = await picture(page)
  await partButton(page, 'memory').click()
  const details = page.locator('.cell-card')
  await expect(details).toContainText('16 pieces')
  await details.getByRole('button', { name: 'Show alone' }).click()
  await settled(page)
  await expect(expectSameView(page, guided, await picture(page), 1)).rejects.toThrow()
  await details.getByRole('button', { name: 'Show the others again' }).press('Escape')
  await expect(details).toHaveCount(0)
  await expect(async () => expectSameView(page, guided, await picture(page), 1)).toPass({ timeout: 10000 })
})

test('the slider, turning and the blueprint can all be undone', async ({ page }) => {
  await page.goto(at('layers'))
  await ready(page)
  const guided = await picture(page), slider = page.locator('.cell-range input')
  await slider.fill('0')
  await settled(page)
  await expect(expectSameView(page, guided, await picture(page), 1)).rejects.toThrow()
  await slider.fill('1')
  const reset = page.getByRole('button', { name: 'Reset the view' }), blueprint = page.getByRole('button', { name: 'Blueprint' })
  await page.locator('canvas').press('ArrowLeft')
  await expect(reset).toBeEnabled()
  await reset.click()
  await expect(reset).toBeDisabled()
  await blueprint.click()
  await expect(blueprint).toHaveAttribute('aria-pressed', 'true')
  await blueprint.click()
  await expect(async () => expectSameView(page, guided, await picture(page), 1)).toPass({ timeout: 10000 })
})

test('free view: explode, cut, isolate and return to the same place in the story', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(at('power'))
  await ready(page)
  await page.getByRole('button', { name: 'Free view', exact: true }).click()
  await expect(page).toHaveURL(/#free-view$/)
  await ready(page)
  const tools = page.locator('.free-dock'), section = tools.getByRole('group', { name: 'Section' })
  await tools.getByRole('slider', { name: 'Explode' }).fill('0')
  await section.getByRole('button').nth(1).click()
  await expect(tools.getByRole('slider', { name: 'Position of the cut' })).toBeVisible()
  await section.getByRole('button', { name: 'Off' }).click()
  await page.locator('.free-list li button[data-part="gpu"]').click()
  await page.locator('.cell-card').getByRole('button', { name: 'Show alone' }).click()
  await settled(page)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.getByRole('button', { name: 'Back to the story' }).click()
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'power')
})

test('mobile French remains readable and accessible across all nine views', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/stories/graphics-card')
  await ready(page)
  await toFrench(page)
  await expect(beat(page)).toHaveAttribute('data-motion', 'reduced')
  await page.setViewportSize({ width: 320, height: 740 })
  for (let index = 0; index < 9; index++) {
    await ready(page)
    await fits(page)
    await expect(page.locator('.tour-next')).toBeInViewport()
    if (index === 2 || index === 7) expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    if (index < 8) await page.locator('.tour-next').click()
  }
  await page.getByRole('link', { name: 'Tous les récits', exact: false }).click()
  await expect(page.locator('.story-card')).toHaveCount(3)
})

test('a loading limit that runs late does not remove a ready model', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.setTimeout, late: (() => void)[] = []
    Object.assign(window, { late })
    window.setTimeout = ((run: () => void, wait?: number, ...rest: unknown[]) => {
      if (wait === 30000) late.push(run)
      return original(run, wait, ...rest)
    }) as typeof window.setTimeout
  })
  await page.goto(at('compute'))
  await ready(page)
  expect(await page.evaluate(() => {
    const { late } = window as unknown as { late: (() => void)[] }
    late.forEach(run => run())
    return late.length
  })).toBeGreaterThan(0)
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
  await expect(page.locator('.tour-stage')).toHaveAttribute('data-status', 'ready')
  await expect(page.locator('.cell-failed')).toHaveCount(0)
})

test('failed model keeps a picture and the story; retry recovers', async ({ page }) => {
  await page.route('**/rtx-5090.glb', route => route.abort())
  await page.goto(at('compute'))
  await expect(page.locator('.cell-failed')).toBeVisible({ timeout: 40000 })
  await expect.poll(() => page.locator('.cell-poster').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await page.locator('.tour-next').click()
  await expect(page.locator('.cell-poster')).toHaveAttribute('src', /views\/memory\.webp$/)
  await page.unroute('**/rtx-5090.glb')
  await page.getByRole('button', { name: 'Retry 3D' }).click()
  await ready(page)
})

test('renderer module failure keeps the story and offers a working retry', async ({ page }) => {
  await page.route('**/ModelStage.tsx*', route => route.abort())
  await page.goto('/stories/graphics-card')
  await expect(page.locator('.cell-failed')).toBeVisible()
  await page.unroute('**/ModelStage.tsx*')
  await page.getByRole('button', { name: 'Retry 3D' }).click()
  await ready(page)
})

test('without WebGL an old link, the part details and the reading view still work', async ({ page }) => {
  await page.addInitScript(disableWebGL)
  await page.goto(at('cooling'))
  await expect(beat(page)).toHaveAttribute('data-beat', 'heatpipes')
  await expect(page.locator('.cell-failed')).toBeVisible()
  await page.locator('.cell-parts button').first().click()
  await expect(page.locator('.cell-card')).toContainText('Material')
  await options(page, () => page.getByRole('button', { name: 'Read the whole story' }).click())
  await expect(page.locator('.tour-reading section')).toHaveCount(9)
})

test('HD can be chosen, keeps the view and is remembered in the other stories', async ({ page }) => {
  test.slow()
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(at('compute'))
  await ready(page)
  const quality = page.getByRole('combobox', { name: 'Rendering quality' })
  await options(page, async () => {
    await expect(quality).toHaveValue('auto')
    await quality.selectOption('hd')
  })
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'compute')
  await page.goto('/stories/resin-printer')
  await ready(page)
  await options(page, () => expect(quality).toHaveValue('hd'))
  expect(errors).toEqual([])
})

test('try it: run the card, open it, draw an image, change the settings and go back', async ({ page }) => {
  await page.goto(at('power'))
  await ready(page)
  await page.getByRole('button', { name: 'Try it', exact: true }).click()
  await expect(page).toHaveURL(/#try-it$/)
  await ready(page)
  const start = await picture(page), action = (id: string) => page.locator(`button[data-action="${id}"]`), says = page.locator('.try-message')
  await action('play').click()
  await expect(action('play')).toHaveText('Stop the game')
  await expect(says).toContainText('The processor heats up')
  await action('open').click()
  await action('draw').click()
  await expect(action('draw')).toHaveText('Stop')
  await expect(says).toContainText('The image is finished', { timeout: process.env.CI ? 90000 : 20000 })
  const estimate = page.locator('.try-readouts dd').first(), before = parseInt(await estimate.innerText())
  await page.getByRole('slider', { name: 'Fan speed' }).fill('30')
  expect(parseInt(await estimate.innerText())).toBeGreaterThan(before)
  await page.getByRole('button', { name: 'Start over' }).click()
  await expect(async () => expectSameView(page, start, await picture(page), 1)).toPass({ timeout: process.env.CI ? 60000 : 15000 })
  await page.getByRole('button', { name: 'Back to the story' }).click()
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'power')
})

test('try it keeps working as text and numbers without WebGL', async ({ page }) => {
  await page.addInitScript(disableWebGL)
  await page.goto(at('try-it'))
  await expect(page.locator('.cell-failed')).toBeVisible()
  await expect(page.locator('.cell-poster')).toBeVisible()
  await page.locator('button[data-action="draw"]').click()
  await expect(page.locator('.try-message')).toContainText('The image is finished')
})
