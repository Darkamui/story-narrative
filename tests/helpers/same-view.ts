import { expect, type Page } from '@playwright/test'

/** `level` is the difference per colour channel, out of 255, that still counts as the same: 0 unless a story asks for more. */
export async function expectSameView(page: Page, before: Buffer, after: Buffer, level = 0) {
  const changedFraction = await page.evaluate(async ([first, second, level]) => {
    const pixels = async (data: string) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width; canvas.height = image.height
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      return context.getImageData(0, 0, canvas.width, canvas.height).data
    }
    const [a, b] = await Promise.all([pixels(first), pixels(second)])
    if (a.length !== b.length) return 1
    let changed = 0
    for (let index = 0; index < a.length; index += 4) {
      if ([0, 1, 2, 3].some(channel => Math.abs(a[index + channel] - b[index + channel]) > level)) changed++
    }
    return changed / (a.length / 4)
  }, [before.toString('base64'), after.toString('base64'), level] as const)
  // GPU/compositor antialiasing can vary by a few pixels at the same pose.
  // 0.01% tolerance still detects any meaningful camera or assembly movement.
  expect(changedFraction).toBeLessThanOrEqual(0.0001)
}

/** Starts a scene demonstration and records its progress inside the page until the scene settles.
 * Recording in the page keeps the check independent of how quickly the test runner can poll a busy renderer. */
export async function replayProgress(page: Page) {
  await expect(page.getByRole('button', { name: 'Replay the demonstration' })).toBeVisible()
  return page.evaluate(() => new Promise<number[]>(resolve => {
    const canvas = document.querySelector<HTMLElement>('.tour-canvas')!
    const seen: number[] = []
    const observer = new MutationObserver(() => {
      seen.push(Number(canvas.dataset.demo))
      if (canvas.dataset.transition === 'settled') { observer.disconnect(); resolve(seen) }
    })
    observer.observe(canvas, { attributes: true, attributeFilter: ['data-demo', 'data-transition'] })
    document.querySelector<HTMLButtonElement>('.tour-replay')!.click()
  }))
}
