// Leak tests: GPU resources and JS heap must level off across repeated room transitions and
// repeated wild battles.
//
// Two independent sources are sampled after each cycle:
//  1. Live WebGL objects, counted by wrapping the WebGL context's create*/delete* methods in an
//     init script (buffers ~ geometries, textures, programs, VAOs, framebuffers). This needs no
//     game hook and catches resources that three.js dropped without dispose() as well.
//  2. renderer.info (memory.geometries, memory.textures, programs.length), when the game exposes
//     window.__COPOLLA_TEST__.getRendererInfo() (test mode only). Skipped with a note if absent.
// Plus the JS heap after a forced GC (Chrome DevTools Protocol).
//
// GL objects are only created/uploaded when a frame is RENDERED, and step() doesn't render, so
// after every transition the spec waits for real requestAnimationFrame frames.
//
// Plateau rule: after the warm-up cycles (first visit of every room / species fills caches),
// no later sample may exceed the warm-up baseline by more than a small slack (see SLACK).
import { test, expect } from '@playwright/test';
import { collectErrors, getState, step, stepUntil, press, newGameToBedroom } from './helpers.js';

const ROOMS = ['house_1f', 'prof_lab', 'rival_house', 'joe_mart', 'pewter_gym'];
const OVERWORLD_SPOTS = [
  { x: -160.3, z: 84.7 }, // Pallet Town
  { x: -149.1, z: 11.9 }, // Viridian City
];
const ROOM_PASSES = 6; // each pass: every room + an overworld visit in between -> ~10 transitions
const ROOM_WARMUP_PASSES = 2;
const BATTLE_SPECIES = ['nidojoe', 'caterpiejoe', 'aerojoe'];
const BATTLES = 15;
const BATTLE_WARMUP = 4;
const FRAMES_PER_SAMPLE = 3;

/**
 * Leaks we know about and haven't fixed yet. Listed metrics are excluded from the plateau check,
 * and the spec FAILS once they stop growing, so the entry gets removed when the fix lands.
 *
 * battles.textures (found 2026-12-19): +7 GL textures per wild battle, all 8x8 RGBA float =
 * SkinnedMesh bone textures. The model-instance dispose() in src/engine/assetLoader.js disposes
 * cloned materials but never calls skeleton.dispose() on the clone's SkinnedMeshes.
 */
const KNOWN_LEAKS = {
  rooms: [],
  battles: [],
};

/** Allowed growth over the warm-up baseline: max(abs, baseline * rel). */
const SLACK = {
  buffers: { abs: 24, rel: 0.05 },
  textures: { abs: 6, rel: 0.05 },
  programs: { abs: 3, rel: 0.05 },
  vaos: { abs: 24, rel: 0.05 },
  framebuffers: { abs: 4, rel: 0.05 },
  geometries: { abs: 12, rel: 0.05 },
  infoTextures: { abs: 6, rel: 0.05 },
  infoPrograms: { abs: 3, rel: 0.05 },
  heapMB: { abs: 24, rel: 0.15 },
};

function installGlCounters() {
  const live = { buffers: 0, textures: 0, programs: 0, vaos: 0, framebuffers: 0, renderbuffers: 0, shaders: 0 };
  const pairs = [
    ['createBuffer', 'deleteBuffer', 'buffers'],
    ['createTexture', 'deleteTexture', 'textures'],
    ['createProgram', 'deleteProgram', 'programs'],
    ['createVertexArray', 'deleteVertexArray', 'vaos'],
    ['createFramebuffer', 'deleteFramebuffer', 'framebuffers'],
    ['createRenderbuffer', 'deleteRenderbuffer', 'renderbuffers'],
    ['createShader', 'deleteShader', 'shaders'],
  ];
  const tracked = new WeakSet();
  for (const Ctx of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!Ctx) continue;
    for (const [create, del, key] of pairs) {
      const origCreate = Ctx.prototype[create];
      const origDelete = Ctx.prototype[del];
      if (!origCreate || !origDelete) continue;
      Ctx.prototype[create] = function (...args) {
        const obj = origCreate.apply(this, args);
        if (obj && !tracked.has(obj)) {
          tracked.add(obj);
          live[key] += 1;
        }
        return obj;
      };
      Ctx.prototype[del] = function (obj, ...rest) {
        if (obj && tracked.has(obj)) {
          tracked.delete(obj);
          live[key] -= 1;
        }
        return origDelete.call(this, obj, ...rest);
      };
    }
  }
  window.__glLive = live;
  let frames = 0;
  const origRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) =>
    origRaf((t) => {
      frames += 1;
      cb(t);
    });
  Object.defineProperty(window, '__rafFrames', { get: () => frames });
}

async function waitRenderedFrames(page, n = FRAMES_PER_SAMPLE) {
  const start = await page.evaluate(() => window.__rafFrames);
  await page.waitForFunction((target) => window.__rafFrames >= target, start + n, { timeout: 60_000, polling: 100 });
}

async function sample(page, cdp, label) {
  await waitRenderedFrames(page);
  await cdp.send('HeapProfiler.collectGarbage');
  const heap = await cdp.send('Runtime.getHeapUsage');
  const r = await page.evaluate(() => {
    const info = window.__COPOLLA_TEST__?.getRendererInfo?.() ?? null;
    return { gl: { ...window.__glLive }, info };
  });
  return {
    label,
    buffers: r.gl.buffers,
    textures: r.gl.textures,
    programs: r.gl.programs,
    vaos: r.gl.vaos,
    framebuffers: r.gl.framebuffers,
    geometries: r.info?.geometries ?? r.info?.memory?.geometries ?? null,
    infoTextures: r.info?.textures ?? r.info?.memory?.textures ?? null,
    infoPrograms: r.info ? (typeof r.info.programs === 'number' ? r.info.programs : r.info.programs?.length ?? null) : null,
    heapMB: Math.round((heap.usedSize / (1024 * 1024)) * 10) / 10,
  };
}

/** Assert every metric levelled off after warm-up; returns a printable table. */
function assertPlateau(samples, warmup, what, knownLeaks = []) {
  const table = samples.map((s) => ({ ...s }));
  const baseline = samples[warmup - 1];
  const later = samples.slice(warmup);
  const problems = [];
  for (const [metric, slack] of Object.entries(SLACK)) {
    if (baseline[metric] == null) continue;
    const peak = Math.max(...later.map((s) => s[metric]));
    const allowed = Math.max(slack.abs, baseline[metric] * slack.rel);
    const grew = peak - baseline[metric] > allowed;
    if (knownLeaks.includes(metric)) {
      if (grew) {
        test.info().annotations.push({
          type: 'known leak',
          description: `${what} ${metric}: ${baseline[metric]} -> ${peak}`,
        });
      } else {
        problems.push(`${metric} no longer leaks: remove it from KNOWN_LEAKS in perf.spec.js`);
      }
    } else if (grew) {
      problems.push(`${metric}: baseline ${baseline[metric]} -> peak ${peak} (allowed +${allowed.toFixed(1)})`);
    }
  }
  const report = `${what}\n${JSON.stringify(table, null, 0).replace(/\},\{/g, '},\n{')}`;
  console.log(report);
  expect(problems, `${what} did not plateau:\n${problems.join('\n')}\n${report}`).toEqual([]);
}

async function setupPage(page, context) {
  await context.addInitScript(installGlCounters);
  const cdp = await context.newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  return cdp;
}

function noteRendererInfo(samples) {
  if (samples[0]?.geometries == null) {
    test.info().annotations.push({
      type: 'note',
      description:
        'window.__COPOLLA_TEST__.getRendererInfo() is not exposed; only live WebGL object counts and heap were checked.',
    });
  }
}

test.describe('@perf leak budget', () => {
  test.describe.configure({ timeout: 25 * 60 * 1000 });

  test('room transitions: GPU resources and heap level off', async ({ page, context }) => {
    const errors = collectErrors(page);
    const cdp = await setupPage(page, context);
    await newGameToBedroom(page);

    const enterRoom = async (roomId) => {
      await page.evaluate((id) => window.__COPOLLA_EVENTS_TEST__.enterInteriorRoom(id), roomId);
      const s = await step(page, 4);
      return s.mode === 'INTERIOR' && s.locationId === roomId;
    };
    const enterOverworld = async ({ x, z }) => {
      await page.evaluate(([px, pz]) => window.__COPOLLA_EVENTS_TEST__.enterOverworldAt(px, pz), [x, z]);
      const s = await step(page, 4);
      return s.mode === 'OVERWORLD';
    };

    // Drop rooms that don't exist in this build rather than failing on an id typo.
    const rooms = [];
    for (const id of ROOMS) {
      if (await enterRoom(id)) rooms.push(id);
    }
    expect(rooms.length, 'at least 3 known rooms').toBeGreaterThanOrEqual(3);

    const samples = [];
    let transitions = 0;
    for (let pass = 0; pass < ROOM_PASSES; pass++) {
      for (let i = 0; i < rooms.length; i++) {
        expect(await enterRoom(rooms[i]), `enter ${rooms[i]}`).toBe(true);
        await waitRenderedFrames(page, 1);
        transitions += 1;
        if (i === Math.floor(rooms.length / 2)) {
          expect(await enterOverworld(OVERWORLD_SPOTS[pass % OVERWORLD_SPOTS.length])).toBe(true);
          await waitRenderedFrames(page, 1);
          transitions += 1;
        }
      }
      // Sample in a fixed place so every pass is comparable.
      await enterRoom(rooms[0]);
      transitions += 1;
      samples.push(await sample(page, cdp, `pass ${pass + 1} (${transitions} transitions)`));
    }
    expect(transitions).toBeGreaterThanOrEqual(30);
    noteRendererInfo(samples);
    assertPlateau(samples, ROOM_WARMUP_PASSES, `Room transitions (${transitions})`, KNOWN_LEAKS.rooms);
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('wild battles: GPU resources and heap level off', async ({ page, context }) => {
    const errors = collectErrors(page);
    const cdp = await setupPage(page, context);
    await newGameToBedroom(page);
    await page.evaluate(() => window.__COPOLLA_EVENTS_TEST__.enterInteriorRoom('house_1f'));
    await step(page, 4);
    // A high-level lead guarantees RUN succeeds against a level-2 wild.
    const st = await page.evaluate(() => window.__COPOLLA_TEST__.giveStarter('pyrojoe', 60));
    expect(st.party.length).toBeGreaterThan(0);

    const samples = [];
    for (let i = 0; i < BATTLES; i++) {
      const species = BATTLE_SPECIES[i % BATTLE_SPECIES.length];
      await runOneWildBattle(page, species);
      samples.push(await sample(page, cdp, `battle ${i + 1} (${species})`));
    }
    noteRendererInfo(samples);
    assertPlateau(samples, BATTLE_WARMUP, `Wild battles (${BATTLES})`, KNOWN_LEAKS.battles);
    expect(errors, errors.join('\n')).toEqual([]);
  });
});

async function runOneWildBattle(page, species) {
  await page.evaluate((sp) => {
    window.__COPOLLA_TEST__.startWildEncounter(sp, 2);
  }, species);
  await stepUntil(page, (s) => s.mode === 'BATTLE' && s.battle?.uiVisible && !s.battleTransitioning, {
    label: `wild battle UI (${species})`,
    timeout: 120_000,
    frames: 4,
  });
  // Let the arena actually render (uploads its geometry/textures) before leaving.
  await waitRenderedFrames(page, 2);
  await stepUntil(page, (s) => s.mode === 'BATTLE' && s.battle && !s.battle.uiBusy && !s.battle.busy, {
    label: 'battle command menu',
    timeout: 120_000,
    frames: 6,
    onTick: async (s) => {
      if (s.battle?.uiBusy) await page.keyboard.press('Enter');
    },
  });
  // FIGHT (default) -> down to ITEM -> right to RUN.
  await press(page, 'ArrowDown');
  await press(page, 'ArrowRight');
  await expect(page.locator('#btn-battle-run')).toHaveClass(/kb-focus/);
  await press(page, 'Enter');
  await stepUntil(page, (s) => s.mode === 'INTERIOR' && !s.battleTransitioning && !s.roomTransitioning, {
    label: 'back in field after RUN',
    timeout: 120_000,
    frames: 6,
    onTick: async (s) => {
      if (s.mode === 'BATTLE' && s.battle?.uiBusy) await page.keyboard.press('Enter');
    },
  });
  const s = await getState(page);
  expect(s.dialogueOpen).toBe(false);
}
