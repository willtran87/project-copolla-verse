// Shared helpers for the keyboard-only e2e specs (smoke.spec.js, overlays.spec.js).
//
// Every player action goes through page.keyboard. Game time is advanced with the test-mode
// hook window.__COPOLLA_TEST__.step(), which runs the simulation synchronously without
// rendering, so the specs don't depend on headless WebGL frame rate (~1-2 fps).
import { expect } from '@playwright/test';

export const APP_URL = '/?test=1&fixedStep=1';

/**
 * Console errors that are known-benign environment noise (e.g. a CI GPU quirk) and not game bugs.
 * Keep this empty unless a specific message is proven harmless; every other error fails the test.
 */
export const IGNORED_CONSOLE_ERRORS = [];

export function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.stack || err.message}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (IGNORED_CONSOLE_ERRORS.some((re) => re.test(text))) return;
    errors.push(`console.error: ${text}`);
  });
  return errors;
}

export const getState = (page) => page.evaluate(() => window.__COPOLLA_TEST__.getState());
export const step = (page, frames = 1, dt = 1 / 30) =>
  page.evaluate(([f, d]) => window.__COPOLLA_TEST__.step(f, d), [frames, dt]);

/**
 * Step game time (and let wall-clock timers run) until predicate(state) is true.
 * `onTick(state)` may press keys to drive the game forward.
 */
export async function stepUntil(page, predicate, { label, timeout = 60_000, frames = 6, onTick } = {}) {
  const deadline = Date.now() + timeout;
  let state = await getState(page);
  while (!predicate(state)) {
    if (Date.now() > deadline) {
      throw new Error(`Timed out waiting for: ${label}\nLast state: ${JSON.stringify(state, null, 2)}`);
    }
    if (onTick) await onTick(state);
    await page.waitForTimeout(40);
    state = await step(page, frames);
  }
  return state;
}

export async function press(page, key, frames = 2) {
  await page.keyboard.press(key);
  return step(page, frames);
}

/** Power on the cartridge and wait for the title sequence to start. */
export async function powerOn(page) {
  await page.goto(APP_URL);
  await page.waitForFunction(() => Boolean(window.__COPOLLA_TEST__), null, { timeout: 60_000 });
  const startBtn = page.locator('#btn-cold-start');
  await expect(startBtn).toBeVisible({ timeout: 120_000 });
  await expect(startBtn).toBeEnabled();
  await page.keyboard.press('Enter');
  await stepUntil(page, (s) => s.mode === 'OPENING', { label: 'opening intro', timeout: 30_000 });
}

/** From the opening stinger, get to the main menu with Enter presses. */
export async function reachMainMenu(page) {
  await stepUntil(page, (s) => s.openingPhase === 'menu', {
    label: 'opening main menu',
    timeout: 30_000,
    frames: 4,
    onTick: async (s) => {
      if (s.openingPhase === 'stinger' || s.openingPhase === 'clash' || s.openingPhase === 'title') {
        await page.keyboard.press('Enter');
      }
    },
  });
  await expect(page.locator('.opening-menu-btn.is-focused')).toBeVisible();
}

/**
 * Walk the player with held arrow keys until predicate(state) holds.
 * target() returns the world-space {x, z} to walk toward (north = -Z).
 */
export async function walkUntil(page, { target, done, label, timeout = 60_000 }) {
  const deadline = Date.now() + timeout;
  let state = await getState(page);
  let lastPos = null;
  let stuck = 0;
  let preferX = false;
  while (!done(state)) {
    if (Date.now() > deadline) {
      throw new Error(`Timed out walking to: ${label}\nLast state: ${JSON.stringify(state, null, 2)}`);
    }
    const pos = state.interior?.pos || state.overworld?.pos;
    if (!pos || state.roomTransitioning || state.overlayOpen) {
      await page.waitForTimeout(60);
      state = await step(page, 4);
      continue;
    }
    const tgt = await target(state);
    const dx = tgt.x - pos.x;
    const dz = tgt.z - pos.z;
    const useX = Math.abs(dx) > 0.15 && (preferX || Math.abs(dz) <= 0.15 || Math.abs(dx) > Math.abs(dz));
    const key = useX ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : dz > 0 ? 'ArrowDown' : 'ArrowUp';
    await page.keyboard.down(key);
    state = await step(page, 3);
    await page.keyboard.up(key);
    const nowPos = state.interior?.pos || state.overworld?.pos;
    if (lastPos && nowPos && Math.hypot(nowPos.x - lastPos.x, nowPos.z - lastPos.z) < 0.02) {
      // Blocked by furniture: try the other axis for a while.
      stuck += 1;
      if (stuck >= 2) {
        preferX = !preferX;
        stuck = 0;
      }
    } else {
      stuck = 0;
    }
    lastPos = nowPos;
  }
  return state;
}

export async function layout(page) {
  return page.evaluate(() => window.__COPOLLA_TEST__.getInteriorLayout());
}

/** Press confirm through every page of the open dialogue; returns the number of pages seen. */
export async function confirmThroughDialogue(page, { maxPresses = 30 } = {}) {
  const seen = new Set();
  for (let i = 0; i < maxPresses; i++) {
    const open = await page.evaluate(() => window.__COPOLLA_TEST__.dialogue.isOpen());
    if (!open) return seen.size;
    seen.add(await page.evaluate(() => window.__COPOLLA_TEST__.dialogue.text()));
    await press(page, 'Enter', 2);
  }
  throw new Error('Dialogue did not close after confirm presses');
}

/** Fresh boot -> NEW GAME -> prof intro (default names) -> standing in the bedroom. */
export async function newGameToBedroom(page) {
  await powerOn(page);
  await reachMainMenu(page);
  await press(page, 'Enter');
  await stepUntil(page, (s) => s.mode === 'PROF_INTRO' && s.profIntroStep === 'dialogue', {
    label: 'prof intro dialogue',
    timeout: 180_000,
    frames: 2,
  });
  return stepUntil(page, (s) => s.mode === 'INTERIOR' && s.interior?.roomId === 'bedroom_2f', {
    label: 'arrive in bedroom',
    timeout: 60_000,
    frames: 6,
    onTick: async (s) => {
      if (['dialogue', 'playerName', 'rivalName', 'outro'].includes(s.profIntroStep)) {
        await page.keyboard.press('Enter');
      }
    },
  });
}
