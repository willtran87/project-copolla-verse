// Responsive layout checks: the battle panel and centred modals stay on screen and clear of
// the on-screen touch controls on phone-sized viewports (portrait and short landscape), and the
// FIGHT move buttons fit inside the battle panel at 390 px wide. Also: the Options
// ACCESSIBILITY rows (text size / high contrast / reduced motion) from the keyboard.
import { test, expect } from '@playwright/test';
import { collectErrors, step, stepUntil, press, newGameToBedroom } from './helpers.js';

const PORTRAIT = { width: 390, height: 844 };
const SHORT_LANDSCAPE = { width: 844, height: 390 };
const EPS = 1; // sub-pixel rounding

/** Bounding rects (viewport coords) of every visible element matching each selector. */
function rects(page, selectors) {
  return page.evaluate((sels) => {
    const out = {};
    for (const sel of sels) {
      out[sel] = [...document.querySelectorAll(sel)]
        .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden')
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height };
        })
        .filter((r) => r.w > 0 && r.h > 0);
    }
    out.viewport = { width: window.innerWidth, height: window.innerHeight };
    return out;
  }, selectors);
}

const overlaps = (a, b) =>
  a.left < b.right - EPS && b.left < a.right - EPS && a.top < b.bottom - EPS && b.top < a.bottom - EPS;

function expectInside(inner, outer, label) {
  expect(inner.left, `${label}: left edge`).toBeGreaterThanOrEqual(outer.left - EPS);
  expect(inner.top, `${label}: top edge`).toBeGreaterThanOrEqual(outer.top - EPS);
  expect(inner.right, `${label}: right edge`).toBeLessThanOrEqual(outer.right + EPS);
  expect(inner.bottom, `${label}: bottom edge`).toBeLessThanOrEqual(outer.bottom + EPS);
}

const viewportRect = (vp) => ({ left: 0, top: 0, right: vp.width, bottom: vp.height });
const TOUCH_SELECTORS = ['.touch-dpad', '.touch-ab', '.touch-start'];

function expectClearOfTouch(r, target, label) {
  // D-pad and A/B are always shown on touch devices (START is hidden in battle).
  expect(r['.touch-dpad'].length + r['.touch-ab'].length, `${label}: touch controls visible`).toBe(2);
  for (const sel of TOUCH_SELECTORS) {
    for (const t of r[sel] || []) {
      expect(overlaps(target, t), `${label} overlaps ${sel}`).toBe(false);
    }
  }
}

/** Start a wild battle and wait for the command menu. */
async function toBattleMenu(page) {
  await page.evaluate(() => window.__COPOLLA_TEST__.giveStarter('pyrojoe', 5));
  await page.evaluate(() => {
    window.__COPOLLA_TEST__.startWildEncounter('nidojoe', 2);
  });
  await stepUntil(page, (s) => s.mode === 'BATTLE' && s.battle?.uiVisible && !s.battleTransitioning, {
    label: 'wild battle UI',
    timeout: 90_000,
    frames: 4,
  });
  await stepUntil(page, (s) => s.mode === 'BATTLE' && s.battle && !s.battle.uiBusy && !s.battle.busy, {
    label: 'battle command menu',
    timeout: 90_000,
    frames: 6,
    onTick: async (s) => {
      if (s.battle?.uiBusy) await page.keyboard.press('Enter');
    },
  });
  await expect(page.locator('#btn-battle-fight')).toBeEnabled();
}

async function setViewport(page, size) {
  await page.setViewportSize(size);
  await page.waitForTimeout(60); // let layout + resize handlers settle
  await step(page, 4);
}

/** Battle panel (and, in FIGHT, every move button) fits the viewport. */
async function checkBattlePanel(page, label, { touch }) {
  const r = await rects(page, ['.battle-ui .pkred-bottom-frame', '.battle-ui .move-btn', '.battle-ui .pkred-hud-top', '.battle-ui .pkred-player-row', ...TOUCH_SELECTORS]);
  const vp = viewportRect(r.viewport);
  const [frame] = r['.battle-ui .pkred-bottom-frame'];
  expect(frame, `${label}: battle panel visible`).toBeTruthy();
  expectInside(frame, vp, `${label}: battle panel`);
  for (const sel of ['.battle-ui .pkred-hud-top', '.battle-ui .pkred-player-row']) {
    for (const hud of r[sel]) expectInside(hud, vp, `${label}: ${sel}`);
  }
  r['.battle-ui .move-btn'].forEach((btn, i) => expectInside(btn, frame, `${label}: move button ${i}`));
  if (touch) expectClearOfTouch(r, frame, `${label}: battle panel`);
  return r;
}

test.describe('touch phone layout', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: SHORT_LANDSCAPE });

  test('centred modals and the battle panel stay clear of the touch controls', async ({ page }) => {
    test.setTimeout(8 * 60 * 1000);
    const errors = collectErrors(page);
    await newGameToBedroom(page);
    await page.evaluate(() => window.__COPOLLA_TEST__.giveStarter('pyrojoe', 5));
    expect(await page.evaluate(() => document.body.classList.contains('has-touch-controls'))).toBe(true);

    for (const size of [SHORT_LANDSCAPE, PORTRAIT]) {
      await setViewport(page, size);
      for (const name of ['shop', 'summary', 'choice', 'tradeOffer']) {
        const label = `${name} @ ${size.width}x${size.height}`;
        await page.evaluate((n) => window.__COPOLLA_TEST__.openOverlay(n), name);
        await stepUntil(page, (s) => s.overlayOpen && s.inputLayers.length > 0, { label: `${label} open`, timeout: 30_000, frames: 2 });
        await page.waitForTimeout(250); // past the pop-in animation
        await step(page, 4);
        const r = await rects(page, ['.modal-backdrop:not(.hidden) > .modal-card', ...TOUCH_SELECTORS]);
        const cards = r['.modal-backdrop:not(.hidden) > .modal-card'];
        expect(cards.length, `${label}: card visible`).toBeGreaterThan(0);
        for (const card of cards) {
          expectInside(card, viewportRect(r.viewport), label);
          expectClearOfTouch(r, card, label);
        }
        let s = await page.evaluate(() => window.__COPOLLA_TEST__.getState());
        for (let i = 0; i < 4 && s.overlayOpen; i++) s = await press(page, 'Escape', 3);
        expect(s.overlayOpen, `${label}: closed`).toBe(false);
      }
    }

    await setViewport(page, SHORT_LANDSCAPE);
    await toBattleMenu(page);
    for (const size of [SHORT_LANDSCAPE, PORTRAIT]) {
      await setViewport(page, size);
      await checkBattlePanel(page, `battle menu @ ${size.width}x${size.height}`, { touch: true });
    }
    await press(page, 'Enter'); // FIGHT
    await expect(page.locator('.battle-ui .move-btn').first()).toBeVisible();
    for (const size of [PORTRAIT, SHORT_LANDSCAPE]) {
      await setViewport(page, size);
      await checkBattlePanel(page, `FIGHT @ ${size.width}x${size.height}`, { touch: true });
    }
    expect(errors, errors.join('\n')).toEqual([]);
  });
});

test.describe('desktop (no touch) layout', () => {
  test.use({ viewport: SHORT_LANDSCAPE });

  test('battle panel fits short landscape and narrow portrait windows', async ({ page }) => {
    test.setTimeout(8 * 60 * 1000);
    const errors = collectErrors(page);
    await newGameToBedroom(page);
    expect(await page.evaluate(() => document.body.classList.contains('has-touch-controls'))).toBe(false);
    await toBattleMenu(page);
    const sizes = [SHORT_LANDSCAPE, { width: 1280, height: 480 }, PORTRAIT];
    for (const size of sizes) {
      await setViewport(page, size);
      await checkBattlePanel(page, `battle menu @ ${size.width}x${size.height}`, { touch: false });
    }
    await press(page, 'Enter'); // FIGHT
    await expect(page.locator('.battle-ui .move-btn').first()).toBeVisible();
    for (const size of sizes) {
      await setViewport(page, size);
      await checkBattlePanel(page, `FIGHT @ ${size.width}x${size.height}`, { touch: false });
    }
    expect(errors, errors.join('\n')).toEqual([]);
  });
});

test('Options ACCESSIBILITY rows work from the keyboard and keep the card on screen', async ({ page }) => {
  test.setTimeout(6 * 60 * 1000);
  const errors = collectErrors(page);
  await newGameToBedroom(page);
  const htmlState = () =>
    page.evaluate(() => ({
      cls: [...document.documentElement.classList].filter((c) => c.startsWith('a11y-')).sort(),
      scale: document.documentElement.dataset.textScale || null,
      focused: document.querySelector('.options-card .option-row.kb-focus')?.dataset.title || null,
    }));

  await page.evaluate(() => window.__COPOLLA_TEST__.openOverlay('options'));
  await stepUntil(page, (s) => s.overlayOpen && s.inputLayers.length > 0, { label: 'options open', timeout: 30_000, frames: 2 });
  await expect(page.locator('.options-section-title', { hasText: 'ACCESSIBILITY' })).toBeVisible();

  // Down to TEXT SIZE (after the six game-option rows), then step through the presets.
  for (let i = 0; i < 6; i++) await press(page, 'ArrowDown');
  expect((await htmlState()).focused).toBe('TEXT SIZE');
  await press(page, 'ArrowRight');
  expect(await htmlState()).toMatchObject({ scale: '1.15', cls: ['a11y-text-scaled'] });
  await press(page, 'ArrowRight');
  await press(page, 'ArrowRight');
  expect((await htmlState()).scale).toBe('1.5');

  await press(page, 'ArrowDown');
  expect((await htmlState()).focused).toBe('HIGH CONTRAST');
  await press(page, 'Enter');
  expect((await htmlState()).cls).toContain('a11y-high-contrast');

  await press(page, 'ArrowDown');
  expect((await htmlState()).focused).toBe('REDUCED MOTION');
  await press(page, 'ArrowRight'); // AUTO -> ON
  expect((await htmlState()).cls).toContain('a11y-reduced-motion');
  await press(page, 'ArrowRight'); // ON -> OFF
  expect((await htmlState()).cls).toContain('a11y-motion-full');
  await expect(page.locator('.options-card [data-a11y-row="2"].active')).toHaveText(/OFF/);

  // The scaled card still fits a short landscape window.
  await page.setViewportSize(SHORT_LANDSCAPE);
  await page.waitForTimeout(60);
  await step(page, 4);
  const r = await rects(page, ['.options-card']);
  expectInside(r['.options-card'][0], viewportRect(r.viewport), 'options card @ 150% text');

  // Settings survive a reload (stored per browser, not in the save).
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__COPOLLA_TEST__), null, { timeout: 60_000 });
  const after = await htmlState();
  expect(after.scale).toBe('1.5');
  expect(after.cls).toEqual(expect.arrayContaining(['a11y-high-contrast', 'a11y-motion-full', 'a11y-text-scaled']));
  expect(errors, errors.join('\n')).toEqual([]);
});
