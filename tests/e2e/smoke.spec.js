// End-to-end keyboard-only smoke test.
//
// Every player action goes through page.keyboard. Game time is advanced with the test-mode
// hook window.__COPOLLA_TEST__.step(), which runs the simulation synchronously without
// rendering, so the test doesn't depend on headless WebGL frame rate (~1-2 fps).
// Hooks are only used to read state and to skip long scripted story segments
// (getting a starter, triggering a wild encounter).
import { test, expect } from '@playwright/test';
import {
  collectErrors,
  getState,
  step,
  stepUntil,
  press,
  powerOn,
  reachMainMenu,
  walkUntil,
  layout,
  confirmThroughDialogue,
} from './helpers.js';

test('production build without ?test exposes no debug hooks', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.locator('#btn-cold-start')).toBeVisible({ timeout: 120_000 });
  await page.keyboard.press('Enter');
  // Real-time path (no step hook): Enter skips the stinger, Enter twice leaves the title.
  const newGameBtn = page.locator('#btn-menu-newgame');
  for (let i = 0; i < 20 && !(await newGameBtn.isVisible()); i++) {
    await page.keyboard.press('Enter');
    await newGameBtn.waitFor({ state: 'visible', timeout: 2000 }).catch(() => {});
  }
  await expect(newGameBtn).toHaveClass(/is-focused/);
  await page.keyboard.press('Enter');
  // The prof intro only shows once the world (and thus the Overworld instance) is ready.
  await expect(page.locator('.prof-intro-overlay:not(.hidden)')).toBeVisible({ timeout: 180_000 });
  const hooks = await page.evaluate(() => ({
    test: typeof window.__COPOLLA_TEST__,
    events: typeof window.__COPOLLA_EVENTS_TEST__,
    inspect: typeof window.__COPOLLAMON_INSPECT__,
    vfx: typeof window.__copollaVfxTest,
  }));
  expect(hooks).toEqual({ test: 'undefined', events: 'undefined', inspect: 'undefined', vfx: 'undefined' });
  expect(errors, errors.join('\n')).toEqual([]);
});

test('keyboard-only smoke: new game -> bedroom -> 1F -> wild battle run -> save -> continue', async ({ page }) => {
  const errors = collectErrors(page);

  // --- Boot with fresh storage --------------------------------------------------------
  await powerOn(page);
  expect(await page.evaluate(() => window.__COPOLLA_TEST__.hasSave())).toBe(false);
  expect(await page.evaluate(() => typeof window.__COPOLLA_EVENTS_TEST__)).toBe('object');
  expect(await page.evaluate(() => typeof window.__COPOLLA_TEST__.step)).toBe('function');

  // --- Title -> NEW GAME --------------------------------------------------------------
  await reachMainMenu(page);
  await expect(page.locator('#btn-menu-continue')).toHaveCount(0);
  await expect(page.locator('#btn-menu-newgame')).toHaveClass(/is-focused/);
  await press(page, 'Enter');

  // --- Prof intro + naming (all Enter: default name presets) --------------------------
  await stepUntil(page, (s) => s.mode === 'PROF_INTRO' && s.profIntroStep === 'dialogue', {
    label: 'prof intro dialogue',
    timeout: 180_000,
    frames: 2,
  });
  let state = await stepUntil(page, (s) => s.mode === 'INTERIOR' && s.interior?.roomId === 'bedroom_2f', {
    label: 'arrive in bedroom',
    timeout: 60_000,
    frames: 6,
    onTick: async (s) => {
      if (['dialogue', 'playerName', 'rivalName', 'outro'].includes(s.profIntroStep)) {
        await page.keyboard.press('Enter');
      }
    },
  });
  expect(state.playerName).toBeTruthy();
  expect(state.rivalName).toBeTruthy();
  expect(state.party).toHaveLength(0);

  // --- Walk to the TV and check it ----------------------------------------------------
  const bedroom = await layout(page);
  const tv = bedroom.entities.find((e) => e.kind === 'bedroom_tv');
  expect(tv, 'bedroom TV entity').toBeTruthy();
  await walkUntil(page, {
    label: 'bedroom TV',
    target: () => tv,
    done: (s) => s.interior?.prompt?.kind === 'bedroom_tv',
  });
  await press(page, 'Enter');
  state = await getState(page);
  expect(state.dialogueOpen).toBe(true);
  expect(await page.evaluate(() => window.__COPOLLA_TEST__.dialogue.speaker())).toBe('TV');
  const pages = await confirmThroughDialogue(page);
  expect(pages).toBeGreaterThanOrEqual(2);

  // Regression: the final confirm must not re-open the dialogue (softlock).
  state = await step(page, 60);
  await page.waitForTimeout(300);
  state = await step(page, 10);
  expect(state.dialogueOpen).toBe(false);
  expect(state.overlayOpen).toBe(false);

  // --- Start Menu: Esc opens, Esc closes; EXIT via Enter -------------------------------
  state = await press(page, 'Escape');
  expect(state.startMenuOpen).toBe(true);
  state = await press(page, 'Escape');
  expect(state.startMenuOpen).toBe(false);
  expect(state.dialogueOpen).toBe(false);

  state = await press(page, 'Escape');
  expect(state.startMenuOpen).toBe(true);
  const menuItems = await page.evaluate(() => window.__COPOLLA_TEST__.startMenu.items());
  const exitIdx = menuItems.indexOf('close');
  expect(exitIdx).toBe(menuItems.length - 1);
  await press(page, 'ArrowUp'); // wraps from the first item to EXIT
  expect(await page.evaluate(() => window.__COPOLLA_TEST__.startMenu.focusIdx())).toBe(exitIdx);
  state = await press(page, 'Enter', 30);
  expect(state.startMenuOpen).toBe(false);
  expect(state.dialogueOpen).toBe(false);
  expect(state.overlayOpen).toBe(false);

  // --- Walk down the stairs to 1F -----------------------------------------------------
  const stairs = bedroom.warps.find((w) => w.warpTo === 'house_1f');
  expect(stairs, 'bedroom stairs warp').toBeTruthy();
  state = await walkUntil(page, {
    label: 'stairs to 1F',
    target: () => stairs,
    done: (s) => s.interior?.roomId === 'house_1f' && !s.roomTransitioning,
  });
  expect(state.locationId).toBe('house_1f');

  // --- Hooks: starter, then a wild encounter ------------------------------------------
  state = await page.evaluate(() => window.__COPOLLA_TEST__.giveStarter('pyrojoe', 5));
  expect(state.hasStarter).toBe(true);
  expect(state.party).toHaveLength(1);

  await page.evaluate(() => {
    window.__COPOLLA_TEST__.startWildEncounter('nidojoe', 2);
  });
  state = await stepUntil(page, (s) => s.mode === 'BATTLE' && s.battle?.uiVisible && !s.battleTransitioning, {
    label: 'wild battle UI',
    timeout: 90_000,
    frames: 4,
  });

  // Advance the intro text with Enter until the command menu is ready.
  const runBtn = page.locator('#btn-battle-run');
  await stepUntil(page, (s) => s.mode === 'BATTLE' && s.battle && !s.battle.uiBusy && !s.battle.busy, {
    label: 'battle command menu',
    timeout: 90_000,
    frames: 6,
    onTick: async (s) => {
      if (s.battle?.uiBusy) await page.keyboard.press('Enter');
    },
  });
  await expect(runBtn).toBeEnabled();

  // Choose RUN with the arrow-key cursor: FIGHT (default) -> down to ITEM -> right to RUN.
  await expect(page.locator('#btn-battle-fight.kb-focus')).toBeVisible();
  await press(page, 'ArrowDown');
  await press(page, 'ArrowRight');
  await expect(runBtn).toHaveClass(/kb-focus/);
  await press(page, 'Enter');

  // "Got away safely!" and back to the field.
  state = await stepUntil(page, (s) => s.mode === 'INTERIOR' && !s.battleTransitioning && !s.roomTransitioning, {
    label: 'back in field after RUN',
    timeout: 90_000,
    frames: 6,
    onTick: async (s) => {
      if (s.mode === 'BATTLE' && s.battle?.uiBusy) await page.keyboard.press('Enter');
    },
  });
  expect(state.locationId).toBe('house_1f');
  state = await step(page, 10);
  expect(state.dialogueOpen).toBe(false);

  // --- Save via Start Menu ------------------------------------------------------------
  state = await press(page, 'Escape');
  expect(state.startMenuOpen).toBe(true);
  const saveIdx = menuItems.indexOf('save');
  for (let i = 0; i < saveIdx; i++) await press(page, 'ArrowDown', 1);
  expect(await page.evaluate(() => window.__COPOLLA_TEST__.startMenu.focusIdx())).toBe(saveIdx);
  state = await press(page, 'Enter');
  expect(state.startMenuOpen).toBe(false);
  expect(await page.evaluate(() => window.__COPOLLA_TEST__.hasSave())).toBe(true);
  const savedPos = state.interior.pos;

  // --- Reload -> CONTINUE -------------------------------------------------------------
  await page.waitForTimeout(1300); // let the save toast finish
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__COPOLLA_TEST__), null, { timeout: 60_000 });
  await expect(page.locator('#btn-cold-start')).toBeVisible({ timeout: 120_000 });
  await page.keyboard.press('Enter');
  await stepUntil(page, (s) => s.mode === 'OPENING', { label: 'opening after reload', timeout: 30_000 });
  await reachMainMenu(page);
  await expect(page.locator('#btn-menu-continue')).toHaveClass(/is-focused/);
  await press(page, 'Enter');

  state = await stepUntil(page, (s) => s.mode === 'INTERIOR' && s.worldLoaded, {
    label: 'continue into saved location',
    timeout: 180_000,
    frames: 2,
  });
  expect(state.locationId).toBe('house_1f');
  expect(state.interior.roomId).toBe('house_1f');
  expect(state.hasStarter).toBe(true);
  expect(state.party).toHaveLength(1);
  expect(state.party[0].speciesId).toBe('pyrojoe');
  expect(Math.hypot(state.interior.pos.x - savedPos.x, state.interior.pos.z - savedPos.z)).toBeLessThan(0.5);

  expect(errors, errors.join('\n')).toEqual([]);
});
