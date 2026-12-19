import { configDefaults, defineConfig } from 'vitest/config';

// Unit tests only. Playwright e2e specs live elsewhere and run via `npm run test:e2e`.
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.js'],
    // Belt and braces: Playwright specs must never be collected by Vitest.
    exclude: [...configDefaults.exclude, 'tests/e2e/**', 'test-results/**', 'playwright-report/**'],
    environment: 'node',
    setupFiles: ['tests/unit/setup.js'],
    // The Gen 1 data modules are large; give cold module transforms some headroom.
    testTimeout: 15000,
  },
});
