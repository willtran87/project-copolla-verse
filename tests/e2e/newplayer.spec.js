// New-player experience: the one-time "open the menu" tip, and field-move gate prompts that say
// what is needed (from the game's own HM / badge requirements).
import { test, expect } from '@playwright/test';
import { collectErrors, step, stepUntil, press, newGameToBedroom } from './helpers.js';
import { KANTO_CUT_BUSHES, HM_REQUIREMENTS } from '../../src/data/kantoMapData.js';
import { BADGES } from '../../src/data/trainers.js';
import { ITEMS } from '../../src/data/items.js';

const HINT_KEY = 'copolla.hint.menu.v1';
const api = (page, fn, arg) => page.evaluate(fn, arg);

test('menu tip shows once after getting a starter, names the live key, and goes away on Menu', async ({ page }) => {
  test.setTimeout(6 * 60 * 1000);
  const errors = collectErrors(page);
  await newGameToBedroom(page);
  const hint = page.locator('#hud-first-hint');
  await expect(hint, 'no tip before the starter').toBeHidden();
  expect(await api(page, (k) => localStorage.getItem(k), HINT_KEY)).toBeNull();

  await api(page, () => window.__COPOLLA_TEST__.giveStarter('pyrojoe', 5));
  await step(page, 4);
  await expect(hint).toBeVisible();
  await expect(hint).toContainText(/Press ESC for the menu/i);
  expect(await api(page, (k) => localStorage.getItem(k), HINT_KEY)).toBe('1');
  // Announced politely, and it never takes focus.
  await expect(page.locator('#a11y-live-polite')).toContainText(/Tip: Press ESC/i);
  expect(await api(page, () => document.activeElement?.closest?.('#hud-first-hint') ?? null)).toBeNull();

  // Opening the menu dismisses it.
  let s = await press(page, 'Escape', 3);
  expect(s.startMenuOpen).toBe(true);
  await expect(hint).toBeHidden();
  s = await press(page, 'Escape', 3);
  expect(s.startMenuOpen).toBe(false);
  await step(page, 6);
  await expect(hint, 'shown only once').toBeHidden();
  expect(errors, errors.join('\n')).toEqual([]);
});

test('Cut tree prompt says what is needed (the usable wording is unit-tested)', async ({ page }) => {
  test.setTimeout(6 * 60 * 1000);
  const errors = collectErrors(page);
  await newGameToBedroom(page);
  await api(page, () => window.__COPOLLA_TEST__.giveStarter('pyrojoe', 20));
  const bush = KANTO_CUT_BUSHES.find((b) => b.id === 'cut_route_9_2') || KANTO_CUT_BUSHES[0];
  // Stand just south of the tree, facing it.
  await api(page, ([x, z]) => window.__COPOLLA_EVENTS_TEST__.enterOverworldAt(x, z, Math.PI), [bush.x, bush.z + 1.6]);
  const s = await stepUntil(page, (st) => st.overworld?.prompt?.kind === 'cut_bush', {
    label: 'cut tree prompt',
    timeout: 120_000,
    frames: 4,
  });
  const badge = BADGES[HM_REQUIREMENTS.hm01_cut].name;
  expect(s.overworld.prompt.label).toBe(`A small tree. Maybe it can be cut. (Needs ${ITEMS.hm01_cut.name} + ${badge})`);
  await expect(page.locator('#btn-hud-interact')).toContainText('A small tree. Maybe it can be cut.');
  expect(errors, errors.join('\n')).toEqual([]);
});
