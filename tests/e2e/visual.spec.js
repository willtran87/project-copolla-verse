// Visual regression for species models, rendered by the dev model viewer (/dev/copollamon/,
// src/dev/modelViewer.js) in the production build.
//
// Why not compare against the atlas sheets in dev/models/? Those are composites of Blender
// preview renders + reference art with their own framing, lighting and renderer, so a pixel
// comparison with a three.js render is meaningless. Instead this spec keeps its own baseline:
// one 256x256 PNG per species in tests/visual-baseline/ (see playwright.config.js
// snapshotPathTemplate), rendered with animation paused (bind pose) and a fixed camera fit.
// It catches material-conversion, texture-dedupe and model-export mistakes.
//
// Update baselines after an INTENDED visual change:
//   node scripts/visual-regression.mjs --update                 (all species)
//   node scripts/visual-regression.mjs --update --species pyrojoe,aquajoe
// or directly:  npx playwright test tests/e2e/visual.spec.js --update-snapshots
// Review the changed PNGs in git before committing them.
//
// Run a subset:  VISUAL_SPECIES=pyrojoe,aquajoe npx playwright test tests/e2e/visual.spec.js
//                VISUAL_SPECIES=10 ...   (first 10 species)
import { test, expect } from '@playwright/test';

const VIEWER_URL = '/dev/copollamon/';
const SIZE = 256;
const MAX_DIFF_PIXEL_RATIO = Number(process.env.VISUAL_MAX_DIFF_RATIO) || 0.01; // 1% of pixels
const PIXEL_THRESHOLD = 0.2; // per-pixel YIQ colour distance before a pixel counts as different

function pickSpecies(all) {
  const spec = (process.env.VISUAL_SPECIES || '').trim();
  if (!spec) return all;
  if (/^\d+$/.test(spec)) return all.slice(0, Number(spec));
  const wanted = new Set(spec.split(',').map((s) => s.trim()).filter(Boolean));
  return all.filter((id) => wanted.has(id));
}

const nextFrames = (page, n = 2) =>
  page.evaluate(
    (count) =>
      new Promise((resolve) => {
        let left = count;
        const tick = () => (--left <= 0 ? resolve() : requestAnimationFrame(tick));
        requestAnimationFrame(tick);
      }),
    n
  );

test.describe('@visual species models', () => {
  test.describe.configure({ timeout: 45 * 60 * 1000 });

  test('every species renders like its baseline', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await page.setViewportSize({ width: 1100, height: 760 });

    // Start on a species we will NOT screenshot first, so every captured species is a fresh load
    // that starts while animation is paused.
    await page.goto(`${VIEWER_URL}?species=mewjoe`);
    await page.waitForSelector('#mv-species-select option', { state: 'attached', timeout: 120_000 });
    const all = await page.$$eval('#mv-species-select option', (opts) => opts.map((o) => o.value).filter(Boolean));
    expect(all.length).toBeGreaterThanOrEqual(151);
    const species = pickSpecies(all);
    expect(species.length, 'VISUAL_SPECIES matched nothing').toBeGreaterThan(0);

    // Fixed-size render target, out of the responsive layout. The viewer's ResizeObserver
    // resizes the renderer to match.
    await page.addStyleTag({
      content: `
        #mv-viewport { position: fixed !important; left: 0 !important; top: 0 !important;
          width: ${SIZE}px !important; height: ${SIZE}px !important; z-index: 2147483000 !important; }
        #mv-canvas { width: ${SIZE}px !important; height: ${SIZE}px !important; }
        /* HUD overlays sit on top of the canvas. opacity (not display/visibility) keeps the
           species <select> "visible" for Playwright's selectOption. */
        #mv-viewport > :not(canvas) { opacity: 0 !important; pointer-events: none !important; }
      `,
    });
    // Pause animation: models stay in their bind pose, so frames are deterministic.
    await page.evaluate(() => {
      const btn = document.getElementById('mv-pause-btn');
      if (btn && btn.textContent.trim() === 'Pause') btn.click();
    });
    await expect(page.locator('#mv-pause-btn')).toHaveText('Resume');

    const ordered = species[0] === 'mewjoe' && species.length > 1 ? [...species.slice(1), species[0]] : species;
    if (ordered.length === 1 && ordered[0] === 'mewjoe') {
      // Force a fresh paused load.
      await page.selectOption('#mv-species-select', all.find((id) => id !== 'mewjoe'));
      await expect(page.locator('#mv-status')).toHaveClass(/is-ready|is-warn/, { timeout: 60_000 });
    }

    for (const id of ordered) {
      await page.selectOption('#mv-species-select', id);
      await expect(page.locator('#mv-hud-id')).toHaveText(id);
      await expect(page.locator('#mv-status'), `${id} load`).toHaveClass(/is-ready|is-warn/, { timeout: 60_000 });
      const status = await page.locator('#mv-status').textContent();
      expect.soft(status, `${id}: GLB missing, fallback mesh rendered`).toBe('GLB Loaded');
      await nextFrames(page, 3);
      await expect.soft(page.locator('#mv-canvas'), id).toHaveScreenshot(`${id}.png`, {
        maxDiffPixelRatio: MAX_DIFF_PIXEL_RATIO,
        threshold: PIXEL_THRESHOLD,
        animations: 'disabled',
        caret: 'hide',
        scale: 'css',
        timeout: 30_000,
      });
    }
    expect(pageErrors, pageErrors.join('\n')).toEqual([]);
  });
});
