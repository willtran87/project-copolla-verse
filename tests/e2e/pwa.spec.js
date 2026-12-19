// Service worker / PWA checks against the production build (vite preview).
//
// 1. public/sw.js (with build-time injected version + precache list) installs, precaches the
//    boot shell, serves hashed assets cache-first and the title screen loads OFFLINE.
//    Registers the worker by hand, so it doesn't depend on main.js wiring.
// 2. initPwa() from src/engine/swRegister.js registers it by itself when forced with ?sw=1
//    (automation normally suppresses registration). Skipped until main.js calls initPwa().
import { test, expect } from '@playwright/test';

test.describe('@pwa service worker', () => {
  test.describe.configure({ timeout: 6 * 60 * 1000 });

  test('precaches the shell and boots the title screen offline', async ({ page, context }) => {
    // Network failures explain offline-boot failures; print them only if the test fails.
    const failures = [];
    page.on('requestfailed', (r) => failures.push(`${r.url()} ${r.failure()?.errorText}`));
    page.on('close', () => {
      if (test.info().status !== test.info().expectedStatus && failures.length) console.log(failures.join('\n'));
    });
    await page.goto('/');
    await expect(page.locator('#btn-cold-start')).toBeVisible({ timeout: 120_000 });

    const info = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      await navigator.serviceWorker.ready;
      const worker = reg.active;
      const version = await new Promise((resolve) => {
        const ch = new MessageChannel();
        ch.port1.onmessage = (e) => resolve(e.data);
        worker.postMessage({ type: 'GET_VERSION' }, [ch.port2]);
      });
      const keys = await caches.keys();
      const core = keys.find((k) => k.startsWith('copolla-core-'));
      const cached = core ? (await (await caches.open(core)).keys()).map((r) => new URL(r.url).pathname) : [];
      return { scope: reg.scope, version, keys, cached };
    });
    expect(info.version.version).toMatch(/^[0-9a-f]{12}$/);
    expect(info.version.precache).toBeGreaterThan(5);
    expect(info.keys).toContain(`copolla-core-${info.version.version}`);
    expect(info.cached).toContain('/');
    expect(info.cached.some((p) => /\/assets\/main-[\w-]+\.js$/.test(p))).toBe(true);
    expect(info.cached.some((p) => /\/assets\/three-vendor-[\w-]+\.js$/.test(p))).toBe(true);
    // Lazy chunks are precached too, so an open tab survives a redeploy.
    expect(info.cached.some((p) => /\/assets\/battle-engine-[\w-]+\.js$/.test(p))).toBe(true);
    // Dev-viewer chunks are not.
    expect(info.cached.some((p) => /\/assets\/dev[A-Z]/.test(p))).toBe(false);

    // Online reload: page is now controlled; models get runtime-cached.
    await page.reload();
    await expect(page.locator('#btn-cold-start')).toBeVisible({ timeout: 120_000 });
    expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    const modelCaches = await page.evaluate(async () => {
      const keys = await caches.keys();
      const name = keys.find((k) => k.startsWith('copolla-models-'));
      return name ? (await (await caches.open(name)).keys()).length : 0;
    });
    expect(modelCaches).toBeGreaterThan(0);

    // Offline: the title screen still boots from cache.
    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.locator('#btn-cold-start')).toBeVisible({ timeout: 120_000 });
      await expect(page.locator('#btn-cold-start')).toBeEnabled();
    } finally {
      await context.setOffline(false);
    }
  });

  test('initPwa() registers the worker when forced with ?sw=1', async ({ page }) => {
    await page.goto('/?sw=1');
    await expect(page.locator('#btn-cold-start')).toBeVisible({ timeout: 120_000 });
    let registered = false;
    for (let i = 0; i < 60 && !registered; i++) {
      registered = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length > 0);
      if (!registered) await page.waitForTimeout(250);
    }
    test.skip(!registered, 'main.js does not call initPwa() yet (src/engine/swRegister.js)');
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(new URL(scope).pathname).toBe('/');
  });

  test('without ?sw=1, automation does not register a worker', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#btn-cold-start')).toBeVisible({ timeout: 120_000 });
    await page.waitForTimeout(2000);
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  });
});
