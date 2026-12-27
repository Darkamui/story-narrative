import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { expectSameView } from './helpers/same-view'

async function ready(page: Page) {
  await expect(page.locator('.tour-stage')).toHaveAttribute('data-status', 'ready', { timeout: process.env.CI ? 120000 : 40000 })
  await settled(page)
}
const settled = (page: Page) => expect(page.locator('.cell-canvas')).toHaveAttribute('data-transition', 'settled', { timeout: process.env.CI ? 60000 : 15000 })
// GitHub's machines can need more than the page's 30 s loading limit to draw this model for the first time.
if (process.env.CI) test.beforeEach(({ page }) => page.addInitScript(() => {
  const original = window.setTimeout
  window.setTimeout = ((run: () => void, wait?: number, ...rest: unknown[]) => original(run, wait === 30000 ? 110000 : wait, ...rest)) as typeof window.setTimeout
}))
const beat = (page: Page) => page.locator('.tour-story')
const next = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
/** The rendered model without the numbered dots and tooltips drawn over it. */
const picture = async (page: Page) => {
  await settled(page)
  // Sharper textures replace the first ones while the view is already usable.
  await expect.poll(() => page.evaluate(() => window.__MODEL_STORY__!.engine()!.stats.detailed), { timeout: 30000 }).toBe(true)
  return page.locator('canvas').screenshot({ style: '.cell-dots, .cell-tip { visibility: hidden }' })
}
/** Moves focus and pointer off the parts so that nothing stays outlined on the model. */
async function letGo(page: Page) {
  await page.mouse.move(2, 2)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}
const partButton = (page: Page, id: string) => page.locator(`.cell-parts button[data-part="${id}"]`)
const disableWebGL = () => {
  const original = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
    if (type.includes('webgl')) return null
    return original.apply(this, [type, ...args] as Parameters<typeof original>)
  } as typeof original
}

// Leaves the page as a visitor would, so that it hands back its graphics memory before the next test.
test.afterEach(async ({ page }) => { await page.goto('about:blank') })

test('guided actions move through the cell and return to the same view', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/stories/aluminum')
  await ready(page)
  await expect(page).toHaveTitle('Inside the Cell — From grain to metal')
  await expect(page.locator('.tour-index')).toContainText('/ 32')
  await next(page, 'Enter the cell')
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'reveal')
  await letGo(page)
  const revealed = await picture(page)
  await next(page, 'Read the assemblies')
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'assemblies')
  await page.getByRole('button', { name: 'Previous view' }).click()
  await ready(page)
  await letGo(page)
  await expectSameView(page, revealed, await picture(page), 1)
  await page.goBack()
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'assemblies')
  await page.reload()
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'assemblies')
  expect(errors).toEqual([])
})

test('a jump settles on the same picture as arriving step by step', async ({ page }) => {
  await page.goto('/stories/aluminum#anatomy-3')
  await ready(page)
  await next(page, 'Open the inner layers')
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'anatomy-4')
  await letGo(page)
  const stepped = await picture(page)
  await page.goto('/stories/aluminum#grain')
  await ready(page)
  // anatomy-4 is the seventh view.
  await page.evaluate(() => window.__MODEL_STORY__!.seek(6))
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'anatomy-4')
  await letGo(page)
  await expectSameView(page, stepped, await picture(page), 1)
})

test('each view offers its own parts to read about and show alone', async ({ page }) => {
  await page.goto('/stories/aluminum#anatomy-3')
  await ready(page)
  await letGo(page)
  const guided = await picture(page)
  await partButton(page, 'yoke').click()
  const card = page.locator('.cell-card')
  await expect(card).toContainText('36 pieces')
  await expect(card.getByRole('heading')).toBeFocused()
  await card.getByRole('button', { name: 'Show alone' }).click()
  await settled(page)
  await expect(card.getByRole('button', { name: 'Show the others again' })).toHaveAttribute('aria-pressed', 'true')
  await expect(expectSameView(page, guided, await picture(page), 1)).rejects.toThrow()
  await card.press('Escape')
  await expect(card).toHaveCount(0)
  await expect(partButton(page, 'yoke')).toBeFocused()
  await settled(page)
  await letGo(page)
  await expectSameView(page, guided, await picture(page), 1)
})

test('the slider, turning the model and the blueprint can all be undone', async ({ page }) => {
  await page.goto('/stories/aluminum#anatomy-4')
  await ready(page)
  await letGo(page)
  const guided = await picture(page)
  const slider = page.locator('.cell-range input'), start = Number(await slider.inputValue())
  await slider.press('ArrowLeft')
  await expect.poll(async () => Number(await slider.inputValue())).toBeCloseTo(start - .05, 1)
  await slider.press('ArrowRight')
  const reset = page.getByRole('button', { name: 'Reset the view' })
  await expect(reset).toBeDisabled()
  await page.locator('canvas').press('ArrowLeft')
  await expect(reset).toBeEnabled()
  await reset.click()
  await expect(reset).toBeDisabled()
  const blueprint = page.getByRole('button', { name: 'Blueprint' })
  await blueprint.click()
  await expect(blueprint).toHaveAttribute('aria-pressed', 'true')
  await blueprint.click()
  await expect(blueprint).toHaveAttribute('aria-pressed', 'false')
  await settled(page)
  await letGo(page)
  await expect(async () => expectSameView(page, guided, await picture(page), 1)).toPass({ timeout: process.env.CI ? 90000 : 10000 })
})

test('clicking the model selects the part under the pointer', async ({ page }) => {
  await page.goto('/stories/aluminum#anatomy-3')
  await ready(page)
  // Finds a point on an anode block through the engine, then uses a real click there.
  const point = await page.evaluate(() => {
    const engine = window.__MODEL_STORY__!.engine()!, box = document.querySelector('canvas')!.getBoundingClientRect()
    for (let y = box.height * .25; y < box.height * .8; y += 12) for (let x = box.width * .35; x < box.width * .75; x += 12) {
      if (engine.pick(x, y)?.id === 'block' && document.elementFromPoint(box.left + x, box.top + y)?.tagName === 'CANVAS') return { x: box.left + x, y: box.top + y }
    }
    return null
  })
  expect(point).not.toBeNull()
  await page.mouse.click(point!.x, point!.y)
  await expect(page.locator('.cell-card')).toHaveAttribute('data-part', 'block')
})

test('the reaction and the anode effect state what the model shows', async ({ page }) => {
  await page.goto('/stories/aluminum#electrolysis-3')
  await ready(page)
  await expect(page.locator('.cell-equation')).toContainText('2 Al₂O₃ + 3 C → 4 Al + 3 CO₂')
  await next(page, 'Follow the carbon')
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'electrolysis-4')
  await page.goto('/stories/aluminum#anode-effect-3')
  await ready(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A gas film. A voltage spike.')
  const voltage = page.locator('.cell-voltage b'), raised = await voltage.textContent()
  await page.locator('.tour-notes summary').click()
  await expect(page.locator('.tour-notes')).toContainText('Current ≠ voltage')
  await next(page, 'Restore normal operation')
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'anode-effect-4')
  await expect(voltage).not.toHaveText(raised!)
})

test('tapping and casting identify equipment and end back at the grain', async ({ page }) => {
  await page.goto('/stories/aluminum#tapping-2')
  await ready(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A pressure difference lifts the metal.')
  await partButton(page, 'tap-tube').click()
  await expect(page.locator('.cell-card')).toHaveAttribute('data-part', 'tap-tube')
  await page.goto('/stories/aluminum#casting-4')
  await ready(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A grain becomes possibility.')
  await next(page, 'Return to the grain')
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'grain')
})

test('free view: explode, cut, hide, isolate and return to the same place in the story', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/stories/aluminum#anatomy-3')
  await ready(page)
  await page.getByRole('button', { name: 'Free view', exact: true }).click()
  await expect(page).toHaveURL(/#free-view$/)
  await expect(beat(page)).toHaveAttribute('data-free', 'true')
  await ready(page)
  const tools = page.locator('.free-dock'), group = (name: string) => tools.getByRole('group', { name })
  const explode = tools.getByRole('slider', { name: 'Explode' })
  await expect(explode).toHaveValue('1')
  await group('Start from').getByRole('button', { name: 'Whole' }).click()
  await expect(explode).toHaveValue('0')
  await group('Section').getByRole('button', { name: 'Across' }).click()
  await expect(tools.getByRole('slider', { name: 'Position of the cut' })).toBeVisible()
  await group('Section').getByRole('button', { name: 'Off' }).click()
  await expect(tools.getByRole('slider', { name: 'Position of the cut' })).toHaveCount(0)
  await group('Background').getByRole('button', { name: 'Dark' }).click()
  await expect(beat(page)).toHaveAttribute('data-tone', 'dark')

  await page.getByRole('searchbox', { name: 'Find a part' }).fill('yoke')
  await page.locator('.free-list li button[data-part="yoke"]').click()
  const card = page.locator('.cell-card')
  await expect(card).toContainText('Material')
  await card.getByRole('button', { name: 'Show alone' }).click()
  await settled(page)
  await card.getByRole('button', { name: 'Hide them all' }).click()
  await expect(card).toHaveCount(0)
  await expect(page.locator('.free-list li[data-off]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Show everything' }).click()
  await expect(page.locator('.free-list li[data-off]')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Find a part' }).fill('zzz')
  await expect(page.locator('.free-list [role=status]')).toBeVisible()
  await page.getByRole('searchbox', { name: 'Find a part' }).fill('')
  const blueprint = page.getByRole('button', { name: 'Blueprint' })
  await blueprint.click()
  await expect(blueprint).toHaveAttribute('aria-pressed', 'true')
  await settled(page)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  await page.getByRole('button', { name: 'Back to the story' }).click()
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'anatomy-3')
  await page.goBack()
  await expect(beat(page)).toHaveAttribute('data-free', 'true')
})

test('free view opens from its own address and works on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/stories/aluminum#free-view')
  await ready(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Free view')
  await page.locator('.free-openers').getByRole('button', { name: 'Tools' }).click()
  await page.locator('.free-tools').getByRole('button', { name: 'Tank and lining' }).click()
  await page.locator('.free-openers').getByRole('button', { name: 'All parts' }).click()
  await page.locator('.free-list li button[data-part="cathode-block"]').click()
  await expect(page.locator('.free-side .cell-card')).toBeInViewport()
  await settled(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('failed model keeps a picture of the view and the story; retry recovers', async ({ page }) => {
  await page.route('**/assets/cell-v2/cell.glb', route => route.abort())
  await page.goto('/stories/aluminum#section')
  await expect(page.locator('.cell-failed')).toBeVisible({ timeout: 40000 })
  await expect(page.locator('.cell-poster')).toHaveAttribute('src', /views\/section\.webp$/)
  await expect(page.locator('.cell-hint')).toHaveCount(0)
  for (const width of [1440, 1110, 820, 390]) {
    await page.setViewportSize({ width, height: 900 })
    const covered = await page.evaluate(() => {
      const box = (query: string) => document.querySelector(query)!.getBoundingClientRect()
      const notice = box('.cell-failed')
      return ['.cell-tools', '.cell-copy', '.cell-heading', '.cell-side'].filter(query => {
        const other = box(query)
        return notice.left < other.right && other.left < notice.right && notice.top < other.bottom && other.top < notice.bottom
      })
    })
    expect(covered, `at ${width} pixels`).toEqual([])
  }
  await expect.poll(() => page.locator('.cell-poster').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await page.locator('.tour-next').click()
  await expect(beat(page)).toHaveAttribute('data-beat', 'current')
  await expect(page.locator('.cell-poster')).toHaveAttribute('src', /views\/current\.webp$/)
  await page.unroute('**/assets/cell-v2/cell.glb')
  await page.getByRole('button', { name: 'Retry 3D' }).click()
  await ready(page)
})

test('without WebGL the pictures, part details and complete reading view remain available', async ({ page }) => {
  await page.addInitScript(disableWebGL)
  await page.goto('/stories/aluminum#casting')
  await expect(page.locator('.cell-failed')).toBeVisible()
  await expect(page.locator('.cell-poster')).toBeVisible()
  await page.locator('.cell-parts button').first().click()
  await expect(page.locator('.cell-card')).toContainText('Material')
  await page.locator('.tour-options summary').click()
  await page.getByRole('button', { name: 'Read the whole story' }).click()
  await expect(page.locator('.tour-reading section')).toHaveCount(32)
  await expect(page.locator('.comparison-reading tbody tr')).toHaveCount(4)
  await expect(page.locator('.comparison-reading')).toContainText('Gas chemistry')
  await expect(page.locator('.tour-reading')).toContainText('Low-voltage PFC')
  await expect(page.locator('.tour-reading')).toContainText('A grain becomes possibility.')
})

test('mobile, reduced motion and accessibility', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240000 : 120000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const id of ['grain', 'anatomy', 'current-3', 'electrolysis-3', 'anode-effect-3', 'tapping-2', 'casting-4']) {
    await page.goto(`/stories/aluminum#${id}`)
    await ready(page)
    await expect(beat(page)).toHaveAttribute('data-motion', 'reduced')
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
    await expect(page.locator('.tour-next')).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await expect(page.locator('.cell-play')).toHaveCount(0)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.locator('.tour-options summary').click()
  await page.getByRole('button', { name: 'Read the whole story' }).click()
  await expect(page.locator('canvas')).toHaveCount(0)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.getByRole('button', { name: 'Return to the model' }).first().click()
  await ready(page)
  await expect(beat(page)).toHaveAttribute('data-beat', 'casting-4')
})

test('desktop views have no accessibility violations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const id of ['grain', 'reveal', 'anatomy-4', 'current', 'anode-effect-2', 'casting-2']) {
    await page.goto(`/stories/aluminum#${id}`)
    await ready(page)
    expect((await new AxeBuilder({ page }).analyze()).violations, id).toEqual([])
  }
})

test('try it: open the pot, switch on the current, feed it and start over', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/stories/aluminum#try-it')
  await ready(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Try it')
  await letGo(page)
  const start = await picture(page), action = (id: string) => page.locator(`button[data-action="${id}"]`)
  await action('current').click()
  await expect(action('open')).toHaveText('Close the front panels')
  await expect(page.locator('.try-message')).toContainText('The current comes up the risers')
  await letGo(page)
  await expect(expectSameView(page, start, await picture(page), 1)).rejects.toThrow()
  await action('feed').click()
  await expect(action('feed')).toHaveText('Feed it again')
  await settled(page)
  await page.getByRole('slider', { name: 'Current per area of anode' }).fill('0.6')
  await expect(page.locator('.try-readouts dd').first()).toHaveText('292 kA')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.getByRole('button', { name: 'Start over' }).click()
  await letGo(page)
  await expect(async () => expectSameView(page, start, await picture(page), 1)).toPass({ timeout: 15000 })
})
