import { defineConfig, devices } from '@playwright/test'
const port = Number(process.env.PLAYWRIGHT_PORT ?? 5186)
// GitHub's machines draw the models without a graphics card, so the same steps take much longer there.
const slow = !!process.env.CI
const baseURL = `http://127.0.0.1:${port}`
export default defineConfig({
  testDir: './tests', timeout: slow ? 240000 : 60000, expect: { timeout: slow ? 30000 : 12000 }, fullyParallel: false, workers: 1, retries: process.env.CI ? 1 : 0,
  use: { baseURL, viewport: { width: 1440, height: 1000 }, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 }, launchOptions: { args: ['--enable-webgl', '--ignore-gpu-blocklist'] } } },
    { name: 'edge', use: { channel: 'msedge', viewport: { width: 1440, height: 1000 } } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 1000 } } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 1000 } } },
  ],
  webServer: { command: `npm run dev -- --port ${port} --strictPort`, url: baseURL, reuseExistingServer: !process.env.CI },
})
