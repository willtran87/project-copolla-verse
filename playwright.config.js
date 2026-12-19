import { defineConfig, devices } from '@playwright/test';

// PW_PORT lets parallel agents/CI jobs run their own preview server without colliding.
const PORT = Number(process.env.PW_PORT) || 4173;
const IS_CI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './tests/e2e',
  // toHaveScreenshot baselines (tests/e2e/visual.spec.js). No {platform} suffix: one baseline set
  // for every OS, the spec's pixel tolerance absorbs small rasteriser differences.
  snapshotPathTemplate: '{testDir}/../visual-baseline/{arg}{ext}',
  // Headless Chromium renders this game with software WebGL (~1-2 fps), so be generous.
  timeout: 5 * 60 * 1000,
  expect: { timeout: 20 * 1000 },
  fullyParallel: false,
  workers: 1,
  forbidOnly: IS_CI,
  retries: IS_CI ? 1 : 0,
  reporter: IS_CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    actionTimeout: 30 * 1000,
    navigationTimeout: 120 * 1000,
    viewport: { width: 960, height: 600 },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 960, height: 600 },
        launchOptions: {
          args: [
            '--use-gl=angle',
            '--use-angle=swiftshader',
            '--enable-unsafe-swiftshader',
            '--ignore-gpu-blocklist',
            '--autoplay-policy=no-user-gesture-required',
          ],
        },
      },
    },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !IS_CI,
    timeout: 5 * 60 * 1000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
