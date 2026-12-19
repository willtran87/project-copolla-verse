// Bespoke move VFX soak: play every bespoke move effect headlessly and check that each one
// finishes and gives back its GPU resources (renderer.info stays flat on a repeat play).
//
// Uses the test-mode hook window.__copollaVfxTest (src/game/testHooks.js). If the three hooks
// below are missing (older builds), the full test is skipped with an annotation. Hook contract:
//
//   listBespokeKeys(): string[]
//       [...BESPOKE_SIGNATURE_KEYS] from src/battle/bespokeVfx.js.
//   playBespoke(key: string, { isPlayerAttack?: boolean }): Promise<{ ok: boolean, ms: number, error?: string,
//                                                                     simSec, phases, source: 'data' | 'fallback' }>
//       Plays only the VFX for `key` between the two battlers (windup -> travel -> impact, or the
//       status variant), with NO damage / battle-state change, and resolves once every object,
//       light and timer the effect created has been removed (or rejects / ok:false on timeout).
//   resources(): { geometries: number, textures: number, programs: number, sceneObjects: number }
//       Renders one frame (renderer.render(scene, camera)) so uploads/disposals are counted, then
//       returns renderer.info.memory.{geometries,textures}, renderer.info.programs.length and the
//       number of Object3Ds in the whole scene (battle root included).
//
// Run: npx playwright test tests/e2e/vfx.spec.js   (VFX_LIMIT=20 to sample the first N keys,
// VFX_KEYS=flash,nightshade to run just those, VFX_DEBUG=1 to log every playBespoke result)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import { collectErrors, powerOn, reachMainMenu, press } from './helpers.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Bespoke keys parsed from the source (fallback when the hook can't list them). */
function bespokeKeysFromSource() {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'battle', 'bespokeVfx.js'), 'utf8');
  const keys = new Set();
  for (const name of ['PHYSICAL_KEYS', 'ELEMENTAL_KEYS']) {
    const m = new RegExp(`const ${name}\\s*=\\s*new Set\\(\\[([\\s\\S]*?)\\]\\)`).exec(src);
    if (!m) continue;
    for (const k of m[1].matchAll(/'([a-z0-9]+)'/g)) keys.add(k[1]);
  }
  return [...keys];
}

/** Boot to the point where the battle scene exists (it is created with the world). */
async function bootToWorld(page) {
  await powerOn(page);
  await reachMainMenu(page);
  const newGameBtn = page.locator('#btn-menu-newgame');
  await expect(newGameBtn).toHaveClass(/is-focused/);
  await press(page, 'Enter');
  await expect(page.locator('.prof-intro-overlay:not(.hidden)')).toBeVisible({ timeout: 180_000 });
  expect(await page.evaluate(() => typeof window.__copollaVfxTest)).toBe('object');
  const info = await page.evaluate(() => window.__copollaVfxTest.startShowcaseBattle('blazojoe', 'aquajoe', 'meadow'));
  expect(info?.battleActive, 'showcase battle should start').toBe(true);
}

test.describe('bespoke move VFX', () => {
  test('existing hook: showcase battle plays a few moves to completion', async ({ page }) => {
    test.setTimeout(10 * 60 * 1000);
    const errors = collectErrors(page);
    await bootToWorld(page);
    // Low power so nobody faints; alternate sides to spread the chip damage.
    const sample = ['Flamethrower', 'Thunderbolt', 'Earthquake', 'Psychic', 'Bite', 'Surf'];
    for (let i = 0; i < sample.length; i++) {
      const name = sample[i];
      const result = await page.evaluate(
        ([n, side]) =>
          window.__copollaVfxTest.triggerMove(
            { id: n.toLowerCase(), name: n, type: 'Normal', power: 1, accuracy: 100, category: 'special' },
            side
          ),
        [name, i % 2 === 0]
      );
      expect(result?.battleActive, `${name}: battle still active`).toBe(true);
      expect(result?.busy, `${name}: battle idle after the move`).toBe(false);
    }
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('every bespoke VFX completes and frees its resources', async ({ page }) => {
    test.setTimeout(45 * 60 * 1000);
    const errors = collectErrors(page);
    await bootToWorld(page);

    const caps = await page.evaluate(() => ({
      list: typeof window.__copollaVfxTest.listBespokeKeys === 'function',
      play: typeof window.__copollaVfxTest.playBespoke === 'function',
      resources: typeof window.__copollaVfxTest.resources === 'function',
    }));
    const missing = Object.entries({ playBespoke: caps.play, resources: caps.resources })
      .filter(([, ok]) => !ok)
      .map(([name]) => name);
    test.skip(
      missing.length > 0,
      `window.__copollaVfxTest is missing ${missing.join(', ')} — see the hook contract at the top of tests/e2e/vfx.spec.js`
    );

    let keys = caps.list ? await page.evaluate(() => window.__copollaVfxTest.listBespokeKeys()) : bespokeKeysFromSource();
    expect(keys.length).toBeGreaterThan(50);
    const limit = Number(process.env.VFX_LIMIT) || 0;
    if (limit > 0) keys = keys.slice(0, limit);
    const only = (process.env.VFX_KEYS || '').split(',').map((k) => k.trim()).filter(Boolean);
    if (only.length) keys = keys.filter((k) => only.includes(k));

    // Each key is played twice from the same side. The first play may legitimately grow GPU
    // resources (shared geometry caches, shader programs compiled on first use); the second play
    // must not: anything it leaves behind is a per-play leak.
    const play = (key, side) =>
      page.evaluate(
        ([k, s]) => window.__copollaVfxTest.playBespoke(k, { isPlayerAttack: s }).catch((e) => ({ ok: false, error: String(e) })),
        [key, side]
      );
    const resources = () => page.evaluate(() => window.__copollaVfxTest.resources());
    const base = await resources();

    const failures = [];
    const fallbacks = [];
    const t0 = Date.now();
    for (const [i, key] of keys.entries()) {
      const side = i % 2 === 0;
      const first = await play(key, side);
      if (process.env.VFX_DEBUG) console.log(key, JSON.stringify(first));
      if (!first?.ok) {
        failures.push(`${key}: did not complete (${first?.error || 'timeout'})`);
        continue;
      }
      if (first.source === 'fallback') fallbacks.push(key);
      const warm = await resources();
      const second = await play(key, side);
      if (!second?.ok) failures.push(`${key}: second play did not complete (${second?.error || 'timeout'})`);
      const now = await resources();
      for (const field of ['geometries', 'textures', 'sceneObjects']) {
        if (now[field] > warm[field]) failures.push(`${key}: ${field} ${warm[field]} -> ${now[field]} on a repeat play`);
      }
    }

    const end = await page.evaluate(() => window.__copollaVfxTest.resources());
    test.info().annotations.push({
      type: 'vfx-soak',
      description: `${keys.length} keys in ${Math.round((Date.now() - t0) / 1000)}s; base ${JSON.stringify(base)} -> end ${JSON.stringify(end)}` +
        (fallbacks.length ? `; no move data (generic move used): ${fallbacks.join(', ')}` : ''),
    });
    console.log(test.info().annotations.at(-1).description);
    // Programs are cached per material variant by three.js; allow growth, but not one per key.
    expect(end.programs - base.programs, 'shader programs per key').toBeLessThan(Math.max(8, keys.length / 4));
    expect(failures, failures.join('\n')).toEqual([]);
    expect(errors, errors.join('\n')).toEqual([]);
  });
});
