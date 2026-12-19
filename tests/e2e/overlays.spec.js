// Overlay keyboard matrix.
//
// While the player faces an interactable (a sign: the bedroom TV; an NPC: Mom; a door: the
// house's front door outside), open and close every field overlay with the keyboard and assert
// that the key which closes it never reaches the world: no interaction fires, no dialogue
// opens, and the input router's layer stack is empty again afterwards.
//
// Overlays that normally need a specific NPC (shop, PC, Day-Care, ...) are opened with the
// test hook __COPOLLA_TEST__.openOverlay(name); everything else, and every close, is keyboard.
import { test, expect } from '@playwright/test';
import {
  collectErrors,
  getState,
  step,
  stepUntil,
  press,
  walkUntil,
  layout,
  confirmThroughDialogue,
  newGameToBedroom,
} from './helpers.js';

const api = (page, fn, arg) => page.evaluate(fn, arg);
const interactions = (page) => api(page, () => window.__COPOLLA_TEST__.interactions());
const clearLog = (page) => api(page, () => window.__COPOLLA_TEST__.input.clearLog());
const routeLog = (page) => api(page, () => window.__COPOLLA_TEST__.input.log());
const fieldPrompt = (s) => s.interior?.prompt || s.overworld?.prompt || null;

/** Overlays opened from the field with their own shortcut key, closed with a key. */
const KEY_OVERLAYS = [
  { name: 'Start Menu: Esc / Esc', open: ['Escape'], close: 'Escape' },
  { name: 'Start Menu: M / M', open: ['m'], close: 'm' },
  { name: 'Start Menu: M / X', open: ['m'], close: 'x' },
  { name: 'Bag: B / B', open: ['b'], close: 'b' },
  { name: 'Bag: B / Esc', open: ['b'], close: 'Escape' },
  { name: 'Joedex: Tab / Tab', open: ['Tab'], close: 'Tab' },
  { name: 'Joedex: Tab / Esc', open: ['Tab'], close: 'Escape' },
];

/** Start Menu entries opened with arrows + Enter, closed with Escape. */
// (TOWN MAP is left out: without the key item it shows a dialogue, which closes with confirm.)
const MENU_OVERLAYS = ['party', 'bag', 'joedex', 'trainercard', 'options'];

/** Overlays opened with the test hook, closed with Escape (cancel). */
const HOOK_OVERLAYS = [
  'shop',
  'pcBox',
  'daycare',
  'slots',
  'prizeCorner',
  'nameRater',
  'summary',
  'diploma',
  'townMap',
  'options',
  'tradeOffer',
  'fossilChoice',
  'quiz',
  'choice',
];

/** Overlays whose default (focused) choice closes them on confirm: the softlock-prone path. */
const CONFIRM_CLOSE_OVERLAYS = ['diploma', 'tradeOffer', 'fossilChoice', 'quiz', 'choice'];

async function assertFacing(page, kind) {
  const s = await step(page, 2);
  expect(s.overlayOpen, 'no overlay before opening').toBe(false);
  expect(s.dialogueOpen).toBe(false);
  expect(s.inputLayers).toEqual([]);
  expect(fieldPrompt(s)?.kind, `still facing ${kind}`).toBe(kind);
  return s;
}

/**
 * Close the open overlay by pressing `key` (at most `maxPresses` times, e.g. Name Rater's first
 * Escape only leaves its text box), then check nothing leaked to the world.
 */
async function closeAndVerify(page, { label, key, kind, before, maxPresses = 4 }) {
  await clearLog(page);
  let s = await getState(page);
  for (let i = 0; i < maxPresses && s.overlayOpen; i++) {
    s = await press(page, key, 3);
  }
  expect(s.overlayOpen, `${label}: closed with ${key}`).toBe(false);

  // Let any deferred callbacks / timers run, then look for leaks.
  await page.waitForTimeout(150);
  s = await step(page, 30);
  const log = await routeLog(page);
  expect(log.length, `${label}: close key was routed`).toBeGreaterThan(0);
  expect(
    log.filter((d) => d.target === 'world'),
    `${label}: no close key reached the world`
  ).toEqual([]);
  expect(s.dialogueOpen, `${label}: no dialogue fired`).toBe(false);
  expect(s.overlayOpen, `${label}: nothing reopened`).toBe(false);
  expect(s.inputLayers, `${label}: layer stack empty`).toEqual([]);
  expect(await interactions(page), `${label}: no interaction fired`).toEqual(before);
  expect(fieldPrompt(s)?.kind, `${label}: still facing ${kind}`).toBe(kind);
}

async function openWithKeys(page, keys, label) {
  for (const k of keys) await press(page, k, 3);
  return stepUntil(page, (s) => s.overlayOpen && s.inputLayers.length > 0, { label: `${label} open`, timeout: 30_000, frames: 2 });
}

async function openWithHook(page, name) {
  await api(page, (n) => window.__COPOLLA_TEST__.openOverlay(n), name);
  return stepUntil(page, (s) => s.overlayOpen && s.inputLayers.length > 0, { label: `${name} open`, timeout: 30_000, frames: 2 });
}

async function openFromStartMenu(page, itemId) {
  await openWithKeys(page, ['Escape'], 'Start Menu');
  const items = await api(page, () => window.__COPOLLA_TEST__.startMenu.items());
  const idx = items.indexOf(itemId);
  expect(idx, `start menu has ${itemId}`).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < idx; i++) await press(page, 'ArrowDown', 1);
  expect(await api(page, () => window.__COPOLLA_TEST__.startMenu.focusIdx())).toBe(idx);
  await press(page, 'Enter', 3);
  return stepUntil(
    page,
    (s) => !s.startMenuOpen && s.overlayOpen && s.inputLayers.length > 0,
    { label: `${itemId} from Start Menu`, timeout: 30_000, frames: 2 }
  );
}

/** Run the overlay matrix while facing an interactable of `kind`. */
async function runMatrix(page, kind, { keys = KEY_OVERLAYS, menu = MENU_OVERLAYS, hooks = HOOK_OVERLAYS, confirm = CONFIRM_CLOSE_OVERLAYS } = {}) {
  for (const o of keys) {
    const label = `[${kind}] ${o.name}`;
    await assertFacing(page, kind);
    const before = await interactions(page);
    const s = await openWithKeys(page, o.open, label);
    expect(s.inputLayers.length, `${label}: one layer`).toBe(1);
    await closeAndVerify(page, { label, key: o.close, kind, before, maxPresses: 1 });
  }
  for (const itemId of menu) {
    const label = `[${kind}] Start Menu > ${itemId}`;
    await assertFacing(page, kind);
    const before = await interactions(page);
    await openFromStartMenu(page, itemId);
    await closeAndVerify(page, { label, key: 'Escape', kind, before });
  }
  for (const name of hooks) {
    const label = `[${kind}] ${name} / Esc`;
    await assertFacing(page, kind);
    const before = await interactions(page);
    await openWithHook(page, name);
    await closeAndVerify(page, { label, key: 'Escape', kind, before });
  }
  for (const name of confirm) {
    const label = `[${kind}] ${name} / Enter`;
    await assertFacing(page, kind);
    const before = await interactions(page);
    await openWithHook(page, name);
    await closeAndVerify(page, { label, key: 'Enter', kind, before, maxPresses: 1 });
  }
}

test('overlay keyboard matrix: no key leaks to the world while facing a sign, an NPC and a door', async ({ page }) => {
  test.setTimeout(12 * 60 * 1000);
  const errors = collectErrors(page);

  await newGameToBedroom(page);
  let state = await api(page, () => window.__COPOLLA_TEST__.giveStarter('pyrojoe', 5));
  expect(state.party).toHaveLength(1);

  // --- Facing a sign: the bedroom TV ------------------------------------------------------
  const bedroom = await layout(page);
  const tv = bedroom.entities.find((e) => e.kind === 'bedroom_tv');
  expect(tv, 'bedroom TV').toBeTruthy();
  await walkUntil(page, { label: 'bedroom TV', target: () => tv, done: (s) => s.interior?.prompt?.kind === 'bedroom_tv' });

  // Sanity: confirm DOES interact when no overlay is open, and the final confirm doesn't reopen.
  const before = await interactions(page);
  state = await press(page, 'Enter');
  expect(state.dialogueOpen).toBe(true);
  await confirmThroughDialogue(page);
  state = await step(page, 30);
  expect(state.dialogueOpen).toBe(false);
  expect((await interactions(page)).interact).toBe(before.interact + 1);

  await runMatrix(page, 'bedroom_tv');

  // --- Facing an NPC: Mom on 1F ------------------------------------------------------------
  const stairs = bedroom.warps.find((w) => w.warpTo === 'house_1f');
  await walkUntil(page, {
    label: 'stairs to 1F',
    target: () => stairs,
    done: (s) => s.interior?.roomId === 'house_1f' && !s.roomTransitioning,
  });
  // Arriving may start a short scripted greeting: clear any dialogue first.
  state = await step(page, 20);
  if (state.dialogueOpen) await confirmThroughDialogue(page);
  const house = await layout(page);
  const npc = house.entities.find((e) => e.kind === 'npc');
  expect(npc, '1F NPC').toBeTruthy();
  state = await walkUntil(page, {
    label: '1F NPC',
    target: () => npc,
    done: (s) => s.interior?.prompt?.kind === 'npc',
  });
  await runMatrix(page, 'npc', {
    menu: ['party', 'options'],
    hooks: ['shop', 'nameRater', 'summary', 'quiz'],
  });

  // --- Facing a door: walk out the front door and turn back to face it ------------------------
  const exit = house.warps.find((w) => w.exitToOverworld);
  expect(exit, '1F front door warp').toBeTruthy();
  state = await walkUntil(page, {
    label: 'out the front door',
    target: () => exit,
    done: (s) => s.mode === 'OVERWORLD' && !s.roomTransitioning,
    timeout: 120_000,
  });
  state = await step(page, 10);
  for (let i = 0; i < 40 && state.overworld?.prompt?.kind !== 'door'; i++) {
    await page.keyboard.down('ArrowUp');
    state = await step(page, 2);
    await page.keyboard.up('ArrowUp');
    if (state.mode !== 'OVERWORLD') break;
  }
  expect(state.mode, 'still outside (doors need confirm)').toBe('OVERWORLD');
  expect(state.overworld?.prompt?.kind, 'facing the front door').toBe('door');
  await runMatrix(page, 'door', {
    menu: ['bag', 'joedex'],
    hooks: ['pcBox', 'choice'],
    confirm: ['choice', 'tradeOffer'],
  });

  expect(errors, errors.join('\n')).toEqual([]);
});
