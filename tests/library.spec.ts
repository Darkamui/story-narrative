import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('without motion the library is still pictures: no story code, WebGL or model requests', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const requests: string[] = []
  page.on('request', request => requests.push(request.url()))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('How things work,one figure at a time.')
  await expect(page.locator('.story-card')).toHaveCount(4)
  for (const image of await page.locator('.story-cover img').all()) {
    await expect(image).toBeVisible()
    expect(await image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  }
  await expect(page.locator('.hero-closed img')).toHaveJSProperty('complete', true)
  await expect(page.locator('canvas')).toHaveCount(0)
  expect(requests.filter(url => /\.glb|\/src\/stories\/|three.*\.js|AluminumStory.*\.js|GraphicsCardStory.*\.js|ResinPrinterStory.*\.js|MechanicalWatchStory.*\.js|ModelStory.*\.js/.test(url))).toEqual([])
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('enter, return, back, forward and refresh retain the correct route and story position', async ({ page }) => {
  await page.goto('/')
  await page.locator('.story-card').filter({ hasText: 'Inside the Cell' }).getByRole('link', { name: 'Enter the story', exact: true }).click()
  await expect(page).toHaveURL(/\/stories\/aluminum$/)
  await page.getByRole('button', { name: 'Enter the cell', exact: true }).click()
  await expect(page.locator('.tour-story')).toHaveAttribute('data-beat', 'reveal')
  await page.reload()
  await expect(page.locator('.tour-story')).toHaveAttribute('data-beat', 'reveal')
  await page.getByRole('button', { name: 'Read the assemblies', exact: true }).click()
  await expect(page.locator('.tour-story')).toHaveAttribute('data-beat', 'assemblies')
  await page.getByRole('link', { name: 'All stories', exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator('.cell-canvas')).toHaveCount(0)
  await expect(page).toHaveTitle('Story Narrative — A closer look')
  await page.goBack()
  await expect(page.locator('.tour-story')).toHaveAttribute('data-beat', 'assemblies')
  await page.goForward()
  await expect(page.locator('#home-title')).toBeVisible()
})

test('legacy links keep chapter fragments and direct routes support trailing slashes', async ({ page }) => {
  await page.goto('/?debug#anatomy')
  await expect(page).toHaveURL(/\/stories\/aluminum\?debug#anatomy$/)
  await expect(page.locator('.tour-story')).toHaveAttribute('data-beat', 'anatomy')
  await page.goto('/stories/aluminum/#casting')
  await expect(page.locator('.tour-story')).toHaveAttribute('data-beat', 'casting')
  await page.goto('/#stories')
  await expect(page.locator('#collection-title')).toBeInViewport()
})

test('French persists across the library and story and fits narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Français', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(page).toHaveTitle('Story Narrative — Voir de plus près')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.locator('.story-card').filter({ hasText: 'Au cœur de la cuve' }).getByRole('link', { name: 'Entrer dans le récit', exact: true }).click()
  await expect(page.locator('.tour-next')).toBeInViewport()
  await expect(page.getByRole('link', { name: 'Tous les récits', exact: true })).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('link', { name: 'Tous les récits', exact: true }).click()
  await expect(page.locator('#home-title')).toHaveText('Comment marchent les choses,une figure à la fois.')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('unknown stories offer a working way back to the collection', async ({ page }) => {
  await page.goto('/stories/missing')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This story isn’t here.')
  await page.getByRole('link', { name: 'All stories', exact: false }).click()
  await expect(page.locator('#home-title')).toBeVisible()
})

test('a failed story module offers retry and a working library link', async ({ page }) => {
  await page.route('**/AluminumStory.tsx*', route => route.abort())
  await page.goto('/stories/aluminum')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The story could not open.')
  await page.unroute('**/AluminumStory.tsx*')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('.tour-story')).toHaveAttribute('data-beat', 'grain')
})

test('scrolling opens the pictures and names the parts when the browser cannot draw the models', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
  const requests: string[] = []
  page.on('request', request => requests.push(request.url()))
  await page.goto('/')
  const card = page.locator('#figure-graphics-card')
  await expect(card.locator('.chapter-key li[data-on]')).toHaveCount(0)
  await card.evaluate(element => { const box = element.getBoundingClientRect(); window.scrollTo(0, box.top + window.scrollY + (box.height - window.innerHeight) * .9) })
  await expect(card.locator('.chapter-key li[data-on]')).toHaveCount(6)
  await expect(card.locator('.story-cover img')).toHaveAttribute('src', /29\.webp$/)
  await expect(card.getByRole('link', { name: 'Enter the story', exact: true })).toBeInViewport()
  await expect(page.locator('canvas')).toHaveCount(0)
  expect(requests.filter(url => /\.glb/.test(url))).toEqual([])
})

test('the watch model arrives after the page, and story models only near their chapter', async ({ page }) => {
  // The test browser may draw in software, which the page would otherwise answer with its pictures.
  await page.addInitScript(() => {
    const read = WebGL2RenderingContext.prototype.getParameter
    WebGL2RenderingContext.prototype.getParameter = function (name: number) { const value = read.call(this, name); return typeof value === 'string' && /swiftshader|llvmpipe|basic render|software/i.test(value) ? 'Test graphics' : value }
  })
  const models: string[] = []
  page.on('request', request => { if (/\.glb/.test(request.url())) models.push(request.url()) })
  await page.goto('/')
  await expect(page.locator('.hero[data-live] canvas')).toHaveCount(1, { timeout: 60_000 })
  expect(models.filter(url => !url.includes('/watch/'))).toEqual([])
  await expect(page.locator('.chapter canvas')).toHaveCount(0)
})
