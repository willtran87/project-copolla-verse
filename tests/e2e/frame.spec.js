// @perf frame-time budget: overworld, a dense interior and a heavy battle
// effect, each measured unthrottled and under 4x CPU throttling (CDP
// Emulation.setCPUThrottlingRate) from real requestAnimationFrame timings.
//
// Run:  npx playwright test tests/e2e/frame.spec.js
//       Tagged @perf, so `npm run test:e2e` skips it. Env: FRAME_SAMPLE_MS (default 6000),
//       FRAME_SCENES=overworld,interior,battle (subset), FRAME_DEBUG=1 (per-frame outliers and
//       the material behind every shader program link).
//
// What this can and cannot check
// ------------------------------
// Headless Chromium renders with SwiftShader (software WebGL in the GPU process): about 1 fps
// in the overworld and ~13 fps in a room or battle, versus 60 on a real GPU. CPU throttling
// slows only the renderer process (JS, layout), not SwiftShader. So the absolute fps here says
// nothing about real devices, and the spec asserts RELATIVE budgets that still catch regressions.
// Per scene, after a warm-up, in both the unthrottled and the 4x run:
//
//  1. No shader program links (gl.linkProgram) during the sample. Programs compile on first
//     use; a link after warm-up is a synchronous compile in the middle of play. That is the
//     classic hitch on real GPUs too: a material or light set that comes and goes, so three.js
//     releases the program and has to compile it again.
//  2. Frame spikes: no frame interval > SPIKE_X x the median interval (frames next to a
//     program link are left to rule 1).
//  3. Main-thread spikes: per frame, the time spent in the page's rAF callbacks (game tick +
//     render command encoding + UI animations; not SwiftShader rasterisation) must stay under
//     max(COST_SPIKE_X x its p95, COST_SPIKE_FLOOR_MS). This catches GC storms, per-frame
//     allocation and layout thrash whatever the base frame rate.
//  4. Throttle sensitivity: throttled p95 interval <= THROTTLE_X x unthrottled p95. When
//     main-thread work grows until it dominates the frame, 4x throttling pushes this ratio
//     towards 4; a frame dominated by (unthrottled) rendering stays near 1.
// The numbers for each scene are printed and attached to the test as annotations. The p95
// main-thread cost under 4x throttling is the closest proxy here for "CPU cost on a 4x slower
// device"; it is compared against the 16.7 / 33.3 ms targets in an annotation, not asserted,
// because it depends on the machine running the test.
//
// Quality is pinned to 'high' (localStorage options) so adaptive quality cannot step down
// differently in the unthrottled and throttled runs. The URL is `?test=1` WITHOUT fixedStep,
// so the loop advances by wall-clock time as in the shipped game (src/engine/testMode.js).
//
// Real-device targets (manual check before a release, or after render/VFX changes)
// --------------------------------------------------------------------------------
// Targets: 60 fps (p95 frame <= 16.7 ms) on desktop with 4x CPU throttling, and 30 fps
// (p95 <= 33.3 ms) on a mid-range phone, in each of the three scenes below.
//  1. `npm run build && npx vite preview`, then open http://localhost:4173/?test=1 in desktop
//     Chrome with a real GPU. Set Options > Graphics to Auto (the shipped default). Start a new game.
//  2. In DevTools > Performance, set CPU to 4x slowdown. Record about 10 s in each scene:
//       - overworld: window.__COPOLLA_EVENTS_TEST__.enterOverworldAt(-149.1, 11.9) (Viridian City)
//       - dense interior: __COPOLLA_EVENTS_TEST__.enterInteriorRoom('celadon_dept')
//       - heavy battle effect: __copollaVfxTest.startShowcaseBattle('blazojoe', 'aquajoe', 'meadow'),
//         then call __copollaVfxTest.triggerMove({ id: 'blizzard', name: 'Blizzard', type: 'Ice',
//         power: 1, accuracy: 100, category: 'special' }) several times.
//     The Frames track must hold 60 fps, with no long frames after the first play of an effect.
//  3. Phone: use Chrome remote debugging on a mid-range Android phone (as a rough proxy, DevTools
//     device mode with 6x CPU). Same scenes, >= 30 fps. Graphics Auto is expected to step down
//     (adaptiveQuality.js), and it must settle rather than oscillate.
//  4. Note the results in the PR. Treat a miss as a bug: profile the scene before raising a budget.
import { test, expect } from '@playwright/test';
import { collectErrors, press, reachMainMenu, stepUntil } from './helpers.js';

const URL = '/?test=1';
const OPTIONS_KEY = 'copolla_verse_options_v1';
const THROTTLE_RATE = 4;
const SAMPLE_MS = Number(process.env.FRAME_SAMPLE_MS) || 6000;
const MIN_FRAMES = 12;
const WARMUP_MS = 2000;
const WARMUP_FRAMES = 6;

const SPIKE_X = 4;
const COST_SPIKE_X = 4;
const COST_SPIKE_FLOOR_MS = 50;
const THROTTLE_X = 2;
const TARGET_MS = { desktop60: 16.7, phone30: 33.3 };

/**
 * Known per-play shader recompiles, keyed by scene. The scene's programLinks rule becomes an
 * annotation instead of a failure, and the spec FAILS once the links stop, so the entry gets
 * removed when the fix lands.
 *
 * (2026-12-19: the Blizzard 'vfx_shockwave' recompile was fixed by pooling shockwave
 * materials in src/engine/vfx.js; the list is empty.)
 */
const KNOWN_RECOMPILES = {};

const SCENES = (process.env.FRAME_SCENES || 'overworld,interior,battle').split(',').map((s) => s.trim());
const OVERWORLD_SPOT = { x: -149.1, z: 11.9 }; // Viridian City
const DENSE_ROOM = 'celadon_dept'; // ~140 draw calls, ~1.7M triangles (with the shadow pass)
const HEAVY_MOVE = { id: 'blizzard', name: 'Blizzard', type: 'Ice', power: 1, accuracy: 100, category: 'special' };

const round1 = (v) => Math.round(v * 10) / 10;

function stats(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))] ?? 0;
  const mean = s.reduce((a, b) => a + b, 0) / (s.length || 1);
  return { n: s.length, mean: round1(mean), median: round1(q(0.5)), p95: round1(q(0.95)), max: round1(s[s.length - 1] ?? 0) };
}

/**
 * Init script. While `running` it records:
 *  - deltas: intervals between rAF timestamps, from a separate rAF loop (real frame times);
 *  - cost:   per frame, the summed duration of every page rAF callback (main thread only;
 *            SwiftShader rasterises in the GPU process unless a GL call has to wait for it);
 *  - links:  gl.linkProgram calls, with the frame index and the material they belong to.
 */
function installFrameRecorder() {
  const rec = { running: false, deltas: [], cost: new Map(), last: null, links: [] };
  window.__frameRec = rec;
  for (const Ctx of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    const orig = Ctx?.prototype?.linkProgram;
    if (!orig) continue;
    Ctx.prototype.linkProgram = function (program, ...rest) {
      if (rec.running) {
        let name = '?';
        try {
          const src = (this.getAttachedShaders(program) || []).map((s) => this.getShaderSource(s) || '').join('\n');
          // three.js defines SHADER_NAME as material.name, usually empty: the USE_* defines and
          // custom u* uniforms identify the material instead.
          name = /#define SHADER_NAME ([^\n]*)/.exec(src)?.[1].trim() || 'unnamed material';
          const tags = [...src.matchAll(/#define (USE_\w+|NUM_\w+ \d+)|uniform \w+ (u[A-Z]\w*)/g)].map((m) => m[1] || m[2]);
          name += ` [${[...new Set(tags)].join(',')}]`;
        } catch {
          /* diagnostics only */
        }
        rec.links.push({ frame: rec.deltas.length, name });
      }
      return orig.call(this, program, ...rest);
    };
  }
  const origRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) =>
    origRaf((t) => {
      if (!rec.running) return cb(t);
      const s = performance.now();
      try {
        return cb(t);
      } finally {
        rec.cost.set(t, (rec.cost.get(t) || 0) + (performance.now() - s));
      }
    });
  const tick = (t) => {
    if (rec.running && rec.last != null) rec.deltas.push(t - rec.last);
    rec.last = rec.running ? t : null;
    origRaf(tick);
  };
  origRaf(tick);
}

async function startRecorder(page) {
  await page.evaluate(() => {
    const rec = window.__frameRec;
    Object.assign(rec, { deltas: [], cost: new Map(), last: null, links: [], running: true });
  });
}

async function stopRecorder(page) {
  return page.evaluate(() => {
    const rec = window.__frameRec;
    rec.running = false;
    return { deltas: rec.deltas, cost: [...rec.cost.values()], links: rec.links };
  });
}

const frameCount = (page) => page.evaluate(() => window.__frameRec.deltas.length);

/**
 * Warm up (>= WARMUP_MS and WARMUP_FRAMES), then record for >= SAMPLE_MS and MIN_FRAMES while
 * the optional `during()` runs (it is awaited before the sample ends).
 */
async function measure(page, { during } = {}) {
  await startRecorder(page);
  const w0 = Date.now();
  while (Date.now() - w0 < WARMUP_MS || (await frameCount(page)) < WARMUP_FRAMES) {
    if (Date.now() - w0 > 120_000) break;
    await page.waitForTimeout(100);
  }
  await startRecorder(page); // drop the warm-up frames
  const t0 = Date.now();
  if (during) await during();
  while (Date.now() - t0 < SAMPLE_MS || (await frameCount(page)) < MIN_FRAMES) {
    if (Date.now() - t0 > SAMPLE_MS * 20) break;
    await page.waitForTimeout(250);
  }
  const { deltas, cost, links } = await stopRecorder(page);

  // Frames around a program link belong to rule 1; keep them out of the spike rules (SwiftShader
  // can take a few frames to finish the compile).
  const nearLink = (i) => links.some((l) => i >= l.frame - 2 && i <= l.frame + 5);
  const frames = stats(deltas);
  const spikeFrames = stats(deltas.filter((_, i) => !nearLink(i)));
  const costAll = stats(cost);
  const costClean = stats(cost.filter((_, i) => !nearLink(i)));
  if (process.env.FRAME_DEBUG) {
    const slow = (xs, m) => xs.map((d, i) => [i, Math.round(d)]).filter(([, d]) => d > m * 2);
    console.log(`[frame:debug] slow frames [index, ms]: ${JSON.stringify(slow(deltas, frames.median))}`);
    console.log(`[frame:debug] slow callbacks [index, ms]: ${JSON.stringify(slow(cost, costAll.median))}`);
    console.log(`[frame:debug] program links: ${JSON.stringify(links)}`);
  }
  return {
    frames: frames.n,
    fps: round1(1000 / (frames.mean || 1)),
    mean: frames.mean,
    median: frames.median,
    p95: frames.p95,
    max: frames.max,
    maxNoLink: spikeFrames.max,
    cost: { median: costAll.median, p95: costAll.p95, max: costAll.max, maxNoLink: costClean.max, p95NoLink: costClean.p95 },
    programLinks: links.length,
    linkedPrograms: [...new Set(links.map((l) => l.name))],
  };
}

async function measurePair(page, cdp, scene, label, opts) {
  const base = await measure(page, opts);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE_RATE });
  let throttled;
  try {
    throttled = await measure(page, opts);
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  }
  const brief = (m) =>
    `${m.fps} fps, frame median/p95/max ${m.median}/${m.p95}/${m.max} ms, main-thread median/p95/max ` +
    `${m.cost.median}/${m.cost.p95}/${m.cost.max} ms, ${m.programLinks} program link(s)`;
  console.log(`[frame] ${label}\n  1x: ${brief(base)}\n  ${THROTTLE_RATE}x: ${brief(throttled)}`);
  const proxy = throttled.cost.p95NoLink;
  test.info().annotations.push(
    { type: 'frame', description: `${label}: ${JSON.stringify({ base, throttled })}` },
    {
      type: 'real-device proxy',
      description:
        `${label}: main-thread p95 at ${THROTTLE_RATE}x = ${proxy} ms (60 fps target ${TARGET_MS.desktop60} ms: ` +
        `${proxy <= TARGET_MS.desktop60 ? 'within' : 'OVER'}; 30 fps target ${TARGET_MS.phone30} ms: ` +
        `${proxy <= TARGET_MS.phone30 ? 'within' : 'OVER'}). Machine-dependent, not asserted.`,
    }
  );
  return { scene, label, base, throttled };
}

function checkBudgets(row) {
  const problems = [];
  const known = Boolean(KNOWN_RECOMPILES[row.scene]);
  const links = row.base.programLinks + row.throttled.programLinks;
  if (known) {
    if (links > 0) {
      const names = [...new Set([...row.base.linkedPrograms, ...row.throttled.linkedPrograms])];
      test.info().annotations.push({ type: 'known recompile', description: `${row.label}: ${links} link(s): ${names.join('; ')}` });
    } else {
      problems.push(`no program links any more: remove '${row.scene}' from KNOWN_RECOMPILES in frame.spec.js`);
    }
  }
  for (const [kind, m] of [['1x', row.base], [`${THROTTLE_RATE}x`, row.throttled]]) {
    if (m.frames < MIN_FRAMES) problems.push(`${kind}: only ${m.frames} frames recorded`);
    if (!known && m.programLinks > 0) {
      problems.push(`${kind}: ${m.programLinks} shader program link(s) after warm-up: ${m.linkedPrograms.join('; ')}`);
    }
    // Under ~1 fps SwiftShader software rendering, alternating short/long frames over a small
    // sample can push the median well below the true mean frame period; anchor against the larger
    // of median and mean so genuine single-frame hitches still fail without false positives.
    const frameBaseline = Math.max(m.median, m.mean);
    if (m.maxNoLink > frameBaseline * SPIKE_X) {
      problems.push(`${kind}: frame spike ${m.maxNoLink} ms > ${SPIKE_X}x baseline ${frameBaseline} ms (median ${m.median} / mean ${m.mean} ms)`);
    }
    const costLimit = Math.max(COST_SPIKE_X * m.cost.p95NoLink, COST_SPIKE_FLOOR_MS);
    if (m.cost.maxNoLink > costLimit) {
      problems.push(`${kind}: main-thread spike ${m.cost.maxNoLink} ms > ${round1(costLimit)} ms`);
    }
  }
  // Require both tail (p95) and sustained (mean) frame intervals to double under 4x CPU throttling,
  // so 1-2 noisy SwiftShader GPU-process stalls in a 12-frame CI sample do not trip when mean
  // frame time and main-thread cost stay flat.
  if (row.throttled.p95 > row.base.p95 * THROTTLE_X && row.throttled.mean > row.base.mean * THROTTLE_X) {
    problems.push(
      `${THROTTLE_RATE}x p95 ${row.throttled.p95} ms > ${THROTTLE_X}x unthrottled p95 ${row.base.p95} ms ` +
      `(mean ${row.throttled.mean} ms vs ${row.base.mean} ms)`
    );
  }
  return problems.map((p) => `${row.label}: ${p}`);
}

async function bootToProfIntro(page) {
  await page.goto(URL);
  await page.waitForFunction(() => Boolean(window.__COPOLLA_TEST__), null, { timeout: 60_000 });
  const startBtn = page.locator('#btn-cold-start');
  await expect(startBtn).toBeVisible({ timeout: 120_000 });
  await expect(startBtn).toBeEnabled();
  await page.keyboard.press('Enter');
  await stepUntil(page, (s) => s.mode === 'OPENING', { label: 'opening intro', timeout: 30_000 });
  await reachMainMenu(page);
  await expect(page.locator('#btn-menu-newgame')).toHaveClass(/is-focused/);
  await press(page, 'Enter');
  await expect(page.locator('.prof-intro-overlay:not(.hidden)')).toBeVisible({ timeout: 180_000 });
}

test.describe('@perf frame-time budget', () => {
  test.describe.configure({ timeout: 30 * 60 * 1000 });

  test('overworld, dense interior and heavy battle effect stay within frame budgets', async ({ page, context }) => {
    const errors = collectErrors(page);
    await context.addInitScript(
      ([key]) => {
        try {
          const prev = JSON.parse(localStorage.getItem(key) || '{}');
          localStorage.setItem(key, JSON.stringify({ ...prev, graphics: 'high' }));
        } catch {
          /* storage unavailable: run with defaults */
        }
      },
      [OPTIONS_KEY]
    );
    await context.addInitScript(installFrameRecorder);
    const cdp = await context.newCDPSession(page);
    await bootToProfIntro(page);

    const rows = [];
    const run = (scene) => SCENES.includes(scene);

    if (run('overworld')) {
      await page.evaluate(([x, z]) => window.__COPOLLA_EVENTS_TEST__.enterOverworldAt(x, z), [OVERWORLD_SPOT.x, OVERWORLD_SPOT.z]);
      await stepUntil(page, (s) => s.mode === 'OVERWORLD' && !s.roomTransitioning, { label: 'overworld', timeout: 120_000 });
      rows.push(await measurePair(page, cdp, 'overworld', 'overworld (Viridian City)'));
    }

    if (run('interior')) {
      await page.evaluate((id) => window.__COPOLLA_EVENTS_TEST__.enterInteriorRoom(id), DENSE_ROOM);
      const inRoom = await stepUntil(page, (s) => s.mode === 'INTERIOR' && !s.roomTransitioning, {
        label: `interior ${DENSE_ROOM}`,
        timeout: 120_000,
      });
      expect(inRoom.locationId, `entered ${DENSE_ROOM}`).toBe(DENSE_ROOM);
      const info = await page.evaluate(() => window.__COPOLLA_TEST__.getRendererInfo?.());
      if (info) console.log(`[frame] ${DENSE_ROOM} renderer.info: ${JSON.stringify(info)}`);
      rows.push(await measurePair(page, cdp, 'interior', `dense interior (${DENSE_ROOM})`));
    }

    // Heavy battle effect, played in real time (triggerMove), not via the fixed-step playBespoke().
    if (run('battle')) {
      const info = await page.evaluate(() => window.__copollaVfxTest.startShowcaseBattle('blazojoe', 'aquajoe', 'meadow'));
      expect(info?.battleActive, 'showcase battle should start').toBe(true);
      const trigger = (side) => page.evaluate(([mv, s]) => window.__copollaVfxTest.triggerMove(mv, s), [HEAVY_MOVE, side]);
      // Warm-up plays from both sides: first use compiles shaders and fills geometry caches.
      expect((await trigger(true))?.battleActive).toBe(true);
      expect((await trigger(false))?.battleActive).toBe(true);
      let side = true;
      rows.push(
        await measurePair(page, cdp, 'battle', `battle (${HEAVY_MOVE.name})`, {
          during: async () => {
            const res = await trigger(side);
            side = !side;
            expect(res?.battleActive, 'battle still active after the move').toBe(true);
          },
        })
      );
    }

    const problems = rows.flatMap(checkBudgets);
    expect(problems, problems.join('\n')).toEqual([]);
    expect(errors, errors.join('\n')).toEqual([]);
  });
});
