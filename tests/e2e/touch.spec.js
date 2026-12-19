// On-screen touch controls: hidden on desktop, shown on touch devices, and feeding the same
// input-router actions as the keyboard.
import { test, expect } from '@playwright/test';
import { APP_URL, collectErrors, powerOn, stepUntil } from './helpers.js';

test('touch controls stay hidden on a desktop (fine pointer)', async ({ page }) => {
  await powerOn(page);
  await expect(page.locator('.touch-controls')).toBeHidden();
  expect(await page.evaluate(() => document.body.classList.contains('has-touch-controls'))).toBe(false);
});

test.describe('on a touch device', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

  test('shows the D-pad and A/B/START, and A acts as confirm', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(APP_URL);
    await page.waitForFunction(() => Boolean(window.__COPOLLA_TEST__), null, { timeout: 60_000 });
    const startBtn = page.locator('#btn-cold-start');
    await expect(startBtn).toBeVisible({ timeout: 120_000 });
    await startBtn.tap();
    await stepUntil(page, (s) => s.mode === 'OPENING', { label: 'opening intro', timeout: 30_000 });

    const controls = page.locator('.touch-controls');
    await expect(controls).toBeVisible();
    await expect(controls.locator('.touch-dpad')).toBeVisible();
    await expect(controls.locator('.touch-a')).toBeVisible();
    await expect(controls.locator('.touch-b')).toBeVisible();
    await expect(controls.locator('.touch-start')).toBeVisible();

    // A = confirm: skips through the opening to the main menu, like Enter does. Tap once per phase
    // (again only if a phase ignores it for a while, e.g. the title's intro animation) so a slow
    // tap can't land on the menu and start a new game.
    let lastTapped = null;
    let ticksSinceTap = 0;
    await stepUntil(page, (s) => s.openingPhase === 'menu', {
      label: 'opening main menu via A',
      timeout: 60_000,
      frames: 4,
      onTick: async (s) => {
        ticksSinceTap += 1;
        if (['stinger', 'clash', 'title'].includes(s.openingPhase) && (s.openingPhase !== lastTapped || ticksSinceTap > 15)) {
          lastTapped = s.openingPhase;
          ticksSinceTap = 0;
          await controls.locator('.touch-a').tap();
        }
      },
    });
    await expect(page.locator('.opening-menu-btn.is-focused')).toBeVisible();
    expect(errors, errors.join('\n')).toEqual([]);
  });
});
