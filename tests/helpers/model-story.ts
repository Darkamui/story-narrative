import { expect, type Page } from '@playwright/test'

export async function ready(page: Page) {
  await expect(page.locator('.tour-stage')).toHaveAttribute('data-status', 'ready', { timeout: 40000 })
  await settled(page)
}
export const settled = (page: Page) => expect(page.locator('.cell-canvas')).toHaveAttribute('data-transition', 'settled', { timeout: 15000 })
export const beat = (page: Page) => page.locator('.tour-story')
export const next = async (page: Page, name: string) => { await page.getByRole('button', { name, exact: true }).click(); await ready(page) }
export const partButton = (page: Page, id: string) => page.locator(`.cell-parts button[data-part="${id}"]`)
export const fits = (page: Page) => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

/** The rendered model without the numbered dots drawn over it, and with nothing outlined. */
export async function picture(page: Page) {
  await page.mouse.move(2, 2)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await settled(page)
  // Sharper textures replace the first ones while the view is already usable.
  await expect.poll(() => page.evaluate(() => window.__MODEL_STORY__!.engine()!.stats.detailed), { timeout: 30000 }).toBe(true)
  return page.locator('canvas').screenshot({ style: '.cell-dots, .cell-tip { visibility: hidden }' })
}
export async function options(page: Page, choose: () => Promise<void>) {
  await page.locator('.tour-options summary').click()
  await choose()
}
export async function toFrench(page: Page) {
  await options(page, () => page.getByRole('button', { name: 'Français', exact: true }).click())
  await page.locator('.tour-options summary').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
}
export const disableWebGL = () => {
  const original = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
    if (type.includes('webgl')) return null
    return original.apply(this, [type, ...args] as Parameters<typeof original>)
  } as typeof original
}
