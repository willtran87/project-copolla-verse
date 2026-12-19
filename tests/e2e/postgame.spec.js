// Post-game coverage (@postgame, nightly): Cerulean Cave access before/after the Hall of Fame,
// a repeat Champion run, and the Hall of Fame history in the PC.
//
// Runs through the deterministic test API (window.__COPOLLA_TEST__) plus the event hooks
// (window.__COPOLLA_EVENTS_TEST__). Tests that need hooks which do not exist yet are skipped
// with an annotation naming the missing hooks. Wanted hook contract (src/game/testApi.js):
//
//   setProgress({ badges?: string[], keyItems?: string[], storyFlags?: string[], hallOfFame?: boolean })
//       Merge into the live state, then syncOverworldState() + syncInteriorsState() + HUD render.
//   startTrainerBattle(trainerId: string): Promise<string>
//       Start a real trainer battle through src/flows/battleFlow.js (like startWildEncounter);
//       resolves with state.mode once the battle is set up.
//   winBattle(): Promise<void>
//       End the active battle as a player win through the normal victory path, so battleFlow's
//       post-battle code runs (hallOfFame, hallOfFameHistory push, League reset, Oak entrance,
//       Hall of Fame UI).
//   getState() additions: hallOfFame: boolean, hallOfFameHistory: number (entries),
//       defeatedTrainers: string[], hallOfFameOpen: boolean (Hall of Fame UI visible).
//
// Run: npx playwright test --grep @postgame
import { test, expect } from '@playwright/test';
import { APP_URL, collectErrors, step, stepUntil, press, confirmThroughDialogue, newGameToBedroom } from './helpers.js';
import { KANTO_WORLD_GATES, KANTO_DOORS } from '../../src/data/kantoMapData.js';

const CAVE_GATE = KANTO_WORLD_GATES.find((g) => g.id === 'gate_cerulean_cave');
const CAVE_DOOR = KANTO_DOORS.find((d) => d.doorId === 'cerulean_cave');
const LEAGUE = ['e4_lorelei', 'e4_bruno', 'e4_agatha', 'e4_lance', 'champion_rival'];
const ALL_BADGES = [
  'boulder_badge',
  'cascade_badge',
  'thunder_badge',
  'rainbow_badge',
  'soul_badge',
  'marsh_badge',
  'volcano_badge',
  'earth_badge',
];
const PROGRESS_HOOKS = ['setProgress', 'startTrainerBattle', 'winBattle'];

const api = (page, fn, arg) => page.evaluate(fn, arg);
const isCaveGuardPrompt = (p) =>
  Boolean(p) && ((p.kind === 'world_gate' && p.id === 'gate_cerulean_cave') || (p.kind === 'story_npc' && p.id === 'cerulean_cave_guard'));

/** Load the app and skip the test (with an annotation) if any wanted hook is missing. */
async function requireHooks(page, names) {
  await page.goto(APP_URL);
  await page.waitForFunction(() => Boolean(window.__COPOLLA_TEST__), null, { timeout: 60_000 });
  const missing = await api(page, (list) => list.filter((n) => typeof window.__COPOLLA_TEST__?.[n] !== 'function'), names);
  test.skip(
    missing.length > 0,
    `window.__COPOLLA_TEST__ is missing ${missing.join(', ')}: see the hook contract at the top of tests/e2e/postgame.spec.js`
  );
}

/** Stand just south of the Cerulean Cave guard post, facing north (towards the cave). */
async function standAtCaveApproach(page) {
  expect(CAVE_GATE, 'gate_cerulean_cave in KANTO_WORLD_GATES').toBeTruthy();
  await api(page, ([x, z]) => window.__COPOLLA_EVENTS_TEST__.enterOverworldAt(x, z, Math.PI), [CAVE_GATE.x, CAVE_GATE.z + 2.4]);
  return stepUntil(page, (s) => s.mode === 'OVERWORLD' && !s.roomTransitioning && Boolean(s.overworld?.pos), {
    label: 'overworld at Cerulean Cave',
    timeout: 120_000,
    frames: 4,
  });
}

async function openHallOfFamePc(page) {
  await api(page, () => window.__COPOLLA_TEST__.openOverlay('pcBox'));
  await stepUntil(page, (s) => s.overlayOpen, { label: 'PC open', timeout: 30_000, frames: 2 });
  await page.locator('[data-pc-tab="hof_pc"]').click();
  await step(page, 2);
}

/** Beat the League (each battle won via winBattle) and get back to the field after the HoF. */
async function championRun(page, run) {
  for (const id of LEAGUE) {
    await api(page, (tid) => window.__COPOLLA_TEST__.startTrainerBattle(tid), id);
    await stepUntil(page, (s) => s.mode === 'BATTLE' && !s.battleTransitioning, {
      label: `run ${run}: ${id} battle`,
      timeout: 90_000,
      frames: 4,
    });
    await api(page, () => window.__COPOLLA_TEST__.winBattle());
    await stepUntil(
      page,
      (s) => s.hallOfFameOpen || ((s.mode === 'OVERWORLD' || s.mode === 'INTERIOR') && !s.dialogueOpen && !s.battleTransitioning),
      {
        label: `run ${run}: after ${id}`,
        timeout: 120_000,
        frames: 6,
        onTick: async (s) => {
          if (s.dialogueOpen) await page.keyboard.press('Enter');
        },
      }
    );
  }
  // Prof. Oak's entrance cutscene (after the Champion's dialogue) talks before the Hall of Fame.
  let s = await stepUntil(page, (x) => x.hallOfFameOpen, {
    label: `run ${run}: Hall of Fame`,
    timeout: 120_000,
    frames: 6,
    onTick: async (x) => {
      if (x.dialogueOpen) await page.keyboard.press('Enter');
    },
  });
  expect(s.hallOfFame).toBe(true);
  s = await stepUntil(page, (x) => !x.hallOfFameOpen && x.mode !== 'HALL_OF_FAME', {
    label: `run ${run}: leave Hall of Fame`,
    timeout: 120_000,
    frames: 6,
    onTick: async () => page.keyboard.press('Enter'),
  });
  return s;
}

test.describe('post-game @postgame', () => {
  test('Cerulean Cave guard turns players away before the Hall of Fame', async ({ page }) => {
    test.setTimeout(8 * 60 * 1000);
    const errors = collectErrors(page);
    await newGameToBedroom(page);
    await api(page, () => window.__COPOLLA_TEST__.giveStarter('pyrojoe', 50));
    await standAtCaveApproach(page);
    // The guard is a story NPC in front of the gate (gate_cerulean_cave blocks the path too).
    let s = await stepUntil(page, (st) => isCaveGuardPrompt(st.overworld?.prompt), {
      label: 'Cerulean Cave guard prompt',
      timeout: 30_000,
      frames: 4,
    });
    s = await press(page, 'Enter', 4);
    expect(s.dialogueOpen, 'guard dialogue opens').toBe(true);
    expect(await api(page, () => window.__COPOLLA_TEST__.dialogue.speaker())).toMatch(/Cerulean Cave Guard/i);
    // Read every page: the guard explains that only the League Champion / Hall of Fame may enter.
    const pages = [];
    for (let i = 0; i < 30 && (await api(page, () => window.__COPOLLA_TEST__.dialogue.isOpen())); i++) {
      pages.push(await api(page, () => window.__COPOLLA_TEST__.dialogue.text()));
      await press(page, 'Enter', 2);
    }
    expect(pages.join(' '), 'guard says why').toMatch(/Champion|Hall of Fame/i);
    await confirmThroughDialogue(page);
    s = await step(page, 10);
    expect(s.mode, 'still outside the cave').toBe('OVERWORLD');
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('Hall of Fame PC is empty before the first championship', async ({ page }) => {
    test.setTimeout(6 * 60 * 1000);
    const errors = collectErrors(page);
    await newGameToBedroom(page);
    await api(page, () => window.__COPOLLA_TEST__.giveStarter('pyrojoe', 5));
    await openHallOfFamePc(page);
    await expect(page.locator('.pc-empty')).toContainText(/No Hall of Fame entries recorded yet/i);
    await expect(page.locator('.pc-hof-entry')).toHaveCount(0);
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('Cerulean Cave opens after the Hall of Fame', async ({ page }) => {
    test.setTimeout(8 * 60 * 1000);
    await requireHooks(page, ['setProgress']);
    const errors = collectErrors(page);
    await newGameToBedroom(page);
    await api(page, () => window.__COPOLLA_TEST__.giveStarter('pyrojoe', 50));
    await api(page, (badges) => window.__COPOLLA_TEST__.setProgress({ badges, hallOfFame: true }), ALL_BADGES);
    let s = await standAtCaveApproach(page);
    s = await step(page, 6);
    expect(s.overworld?.prompt?.kind ?? null, 'no gate prompt after the Hall of Fame').not.toBe('world_gate');
    s = await stepUntil(page, (st) => st.mode === 'INTERIOR' && /cerulean_cave/.test(st.interior?.roomId || ''), {
      label: 'enter Cerulean Cave',
      timeout: 60_000,
      frames: 2,
      onTick: async (st) => {
        if (st.mode !== 'OVERWORLD' || st.roomTransitioning || !st.overworld?.pos) return;
        const pos = st.overworld.pos;
        const key = Math.abs(CAVE_DOOR.x - pos.x) > 0.3 ? (CAVE_DOOR.x > pos.x ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp';
        await page.keyboard.down(key);
        await step(page, 3);
        await page.keyboard.up(key);
        if (st.overworld.prompt?.kind === 'door') await page.keyboard.press('Enter');
      },
    });
    expect(s.interior.roomId).toMatch(/cerulean_cave/);
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('repeat Champion run records a second Hall of Fame entry and resets the League', async ({ page }) => {
    test.setTimeout(15 * 60 * 1000);
    await requireHooks(page, PROGRESS_HOOKS);
    const errors = collectErrors(page);
    await newGameToBedroom(page);
    await api(page, () => window.__COPOLLA_TEST__.giveStarter('pyrojoe', 70));
    await api(page, (badges) => window.__COPOLLA_TEST__.setProgress({ badges }), ALL_BADGES);

    let s = await championRun(page, 1);
    expect(s.hallOfFameHistory, 'first Hall of Fame entry').toBe(1);
    expect(s.defeatedTrainers.filter((id) => LEAGUE.includes(id)), 'League reset for a rematch').toEqual([]);

    s = await championRun(page, 2);
    expect(s.hallOfFameHistory, 'second entry from the repeat run').toBe(2);
    expect(s.hallOfFame).toBe(true);

    // Both inductions are listed in the Hall of Fame PC, newest first.
    await openHallOfFamePc(page);
    await expect(page.locator('.pc-hof-entry')).toHaveCount(2);
    await expect(page.locator('.pc-hof-entry').first()).toContainText(/Induction #2/);
    expect(errors, errors.join('\n')).toEqual([]);
  });
});
