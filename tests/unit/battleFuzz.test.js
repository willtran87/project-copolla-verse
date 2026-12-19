// Headless battle fuzzer: drives the real BattleScene rules (src/battle/engine) with the presenter
// (src/battle/presentation: waits, models, choreography) stubbed out, and
// checks invariants after every player action. Deterministic: Math.random is replaced by a seeded
// PRNG per battle, so a failure report's seed reproduces it exactly.
//
//   FUZZ_N=5000 npx vitest run tests/unit/battleFuzz.test.js   # longer local run
//   FUZZ_N=10000 npx vitest run tests/unit/battleFuzz.test.js  # nightly CI (~14 s test time)
//   FUZZ_SEED=1234 FUZZ_N=1 ...                                # replay one battle
//   FUZZ_DEBUG=1 ...                                           # print outcome stats / long battles
//   FUZZ_TRACE=before.txt ...                                  # write one "seed outcome turns trace"
//                                                              # line per battle; diff two files to
//                                                              # prove a refactor changed nothing
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import * as THREE from 'three';

// ---- presentation stubs -------------------------------------------------------------------
// Any property that isn't set explicitly is a no-op function; `then` stays undefined so the
// stubs are never mistaken for promises.
const { makeNoop } = vi.hoisted(() => {
  const noop = () => undefined;
  const makeNoop = (base = {}) =>
    new Proxy(base, {
      get(target, prop) {
        if (prop in target) return target[prop];
        if (prop === 'then' || typeof prop === 'symbol') return undefined;
        return noop;
      },
    });
  return { makeNoop };
});

vi.mock('../../src/engine/audio.js', async (importOriginal) => ({
  ...(await importOriginal()),
  audio: makeNoop(),
}));

vi.mock('../../src/engine/assetLoader.js', async (importOriginal) => {
  const T = await import('three');
  return {
    ...(await importOriginal()),
    instantiateModel: async () => makeNoop({ root: new T.Object3D(), clips: [] }),
    preloadModel: () => Promise.resolve(null),
  };
});

vi.mock('../../src/battle/battleVfx.js', async (importOriginal) => ({
  ...(await importOriginal()),
  BattleVfxController: class {
    constructor() {
      return makeNoop();
    }
  },
}));

vi.mock('../../src/battle/skillChoreography.js', async (importOriginal) => ({
  ...(await importOriginal()),
  animateSkillTrajectory: async () => {},
}));

import { BattleScene, TURN_PHASE } from '../../src/battle/battleScene.js';
import { SPECIES, TM_MOVES } from '../../src/data/creatures.js';
import { createCreatureInstance } from '../../src/data/creatures.js';
import { ITEMS } from '../../src/data/items.js';
import { TRAINER_LIST } from '../../src/data/trainers.js';

// ---- config -------------------------------------------------------------------------------
// Default stays fast for every `npm test`; the nightly job runs FUZZ_N=10000 (about 14 s of test
// time on a dev machine; the timeout below scales with N so long runs aren't cut off).
const N = Math.max(1, Number(process.env.FUZZ_N) || 300);
const FUZZ_TIMEOUT_MS = Math.max(120_000, N * 30);
const BASE_SEED = Number(process.env.FUZZ_SEED) || 0x5eed;
// Random play can legitimately drag on (e.g. +6 evasion vs a Gen 1 Rage lock); in the default
// seeds the longest battle is well under this. Override for very long local runs if needed.
const MAX_TURNS = Number(process.env.FUZZ_MAX_TURNS) || 300;
const MAX_ACTIONS = 1200; // includes rejected inputs (disabled move, no PP, ...) that don't use a turn
const SETTLE_TICKS = 200;

// ---- seeded PRNG --------------------------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const realRandom = Math.random;
const rand = () => Math.random();
const randInt = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const chance = (p) => rand() < p;
const tick = () => new Promise((r) => setImmediate(r));
function fnv1a(h, str) {
  let x = h >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    x ^= str.charCodeAt(i);
    x = Math.imul(x, 0x01000193) >>> 0;
  }
  return x;
}

// ---- data pools ---------------------------------------------------------------------------
const SPECIES_IDS = Object.keys(SPECIES);

const MOVE_POOL = (() => {
  const map = new Map();
  const add = (m) => {
    if (m?.id && !map.has(m.id)) map.set(m.id, m);
  };
  for (const sp of Object.values(SPECIES)) {
    (sp.startMoves || []).forEach(add);
    (sp.moves || []).forEach(add);
    (sp.learnset || []).forEach((e) => add(e?.move));
  }
  Object.values(TM_MOVES).forEach((tm) => add(tm?.move));
  return [...map.values()];
})();

const BALL_IDS = Object.keys(ITEMS).filter((id) => typeof ITEMS[id]?.catchMult === 'number');
const BATTLE_ITEM_IDS = Object.keys(ITEMS).filter((id) => {
  const it = ITEMS[id];
  return (
    it &&
    !BALL_IDS.includes(id) &&
    (it.heal || it.revive || it.curesStatus || it.curesStatusType || it.restorePp || it.battleStat ||
      it.escapeWild || it.fullRestore)
  );
});

const VALID_TRAINERS = TRAINER_LIST.filter((t) =>
  (t.party || t.team || []).every((d) => SPECIES[d.speciesId])
);
const BADGE_IDS = [
  'boulder_badge',
  'cascade_badge',
  'thunder_badge',
  'rainbow_badge',
  'soul_badge',
  'marsh_badge',
  'volcano_badge',
  'earth_badge',
];
// Out-of-battle statuses only: 'toxic' exists only inside a battle (it reverts to poison).
const STATUSES = ['sleep', 'poison', 'burn', 'paralyze', 'freeze'];

function copyMove(m) {
  const maxPp = Number(m.maxPp) || 15;
  return { ...m, maxPp, pp: maxPp };
}

/** Sometimes swap in random moves from the whole game so rare move code paths get exercised. */
function maybeScrambleMoves(c) {
  if (!chance(0.35)) return;
  const n = randInt(1, 4);
  const moves = [];
  while (moves.length < n) {
    const m = pick(MOVE_POOL);
    if (!moves.some((x) => x.id === m.id)) moves.push(copyMove(m));
  }
  c.moves = moves;
}

function randomCreature() {
  const c = createCreatureInstance(pick(SPECIES_IDS), chance(0.1) ? pick([1, 100]) : randInt(2, 99));
  maybeScrambleMoves(c);
  if (chance(0.15)) c.moves.forEach((m) => (m.pp = randInt(0, m.maxPp)));
  return c;
}

function randomParty() {
  const party = Array.from({ length: randInt(1, 4) }, randomCreature);
  for (const c of party) {
    if (chance(0.25)) c.hp = randInt(1, c.maxHp);
    if (chance(0.15)) {
      c.status = pick(STATUSES);
      c.statusTurns = c.status === 'sleep' ? randInt(1, 7) : 0;
    }
    if (chance(0.1)) c.isTraded = true;
  }
  // Some fainted bench members (the battle starts with the first healthy one).
  if (party.length > 1 && chance(0.25)) party[party.length - 1].hp = 0;
  return party;
}

function randomTrainer() {
  if (VALID_TRAINERS.length > 0 && chance(0.5)) return { ...pick(VALID_TRAINERS) };
  const kind = pick(['youngster', 'gym', 'champion', 'e4', 'rival', 'ace']);
  return {
    id: `${kind === 'gym' ? 'gym' : kind === 'e4' ? 'e4' : kind === 'rival' ? 'rival' : kind}_fuzz_${randInt(1, 999)}`,
    name: 'Fuzz Trainer',
    isGymLeader: kind === 'gym',
    isChampion: kind === 'champion',
    party: Array.from({ length: randInt(1, 4) }, () => ({ speciesId: pick(SPECIES_IDS), level: randInt(2, 99) })),
    rewardMoney: randInt(0, 5000),
    badgeId: kind === 'gym' ? pick(BADGE_IDS) : null,
    dialogueAfter: chance(0.5) ? ['You beat {PLAYER}... wait, no, {RIVAL} did.'] : undefined,
  };
}

// ---- headless scene -----------------------------------------------------------------------
function stubModel(pos) {
  const root = new THREE.Object3D();
  root.position.copy(pos);
  return makeNoop({ root, clips: [] });
}
const PLAYER_POS = new THREE.Vector3(-1.9, 80.02, 2.0);
const WILD_POS = new THREE.Vector3(2.0, 80.02, -2.0);

/** BattleScene with every wait/animation resolved immediately and no arena geometry. */
class HeadlessBattleScene extends BattleScene {
  _fuzzViolations = [];
  _fuzzEnded = () => false;

  _buildArena() {}
  _applyBiomeTheme() {}
  _wait() {
    return Promise.resolve();
  }
  _waitRealMs() {
    return Promise.resolve();
  }
  _waitMessage() {
    this._clearActiveMsgWait();
    return Promise.resolve();
  }
  async _animateContactLunge() {}
  async _animateFaintDrop(model) {
    if (model?.root) model.root.visible = false;
  }
  async _slideTrainerNpcForward() {}
  _playBattleItemPop() {}
  async _spawnPlayerModel() {
    this.playerModel = stubModel(PLAYER_POS);
  }
  async _spawnWildModel() {
    this.wildModel = stubModel(WILD_POS);
  }

  _performAttack(attacker, ...rest) {
    if (!(attacker.hp > 0)) {
      this._fuzzViolations.push(`fainted ${attacker.speciesId} (hp ${attacker.hp}) used ${rest[3]?.id}`);
    }
    if (this._fuzzEnded()) this._fuzzViolations.push(`attack after battle end (${rest[3]?.id})`);
    return super._performAttack(attacker, ...rest);
  }

  // Every message is a point the player can see: the numbers on screen must be sane mid-turn too.
  _emitUI(logText, extra) {
    if (this.party) checkInvariants(this, this._fuzzViolations);
    return super._emitUI(logText, extra);
  }

  _useTrainerItem(itemChoice) {
    if (!(this.wildCreature?.hp > 0)) this._fuzzViolations.push('trainer item on a fainted foe');
    return super._useTrainerItem(itemChoice);
  }
}

// ---- invariants ---------------------------------------------------------------------------
const STAGE_KEYS = ['atkStage', 'defStage', 'spAtkStage', 'spDefStage', 'spdStage', 'accStage', 'evaStage'];
const VOL_COUNTERS = ['confused', 'reflect', 'lightScreen', 'mist', 'disabledTurns', 'trappedTurns',
  'substituteHp', 'bideTurns', 'bideDamage', 'rampageTurns', 'toxicCounter'];

function checkCreature(c, label, out) {
  if (!c) return;
  const tag = `${label} ${c.speciesId} L${c.level}`;
  if (!Number.isInteger(c.maxHp) || c.maxHp <= 0) out.push(`${tag}: bad maxHp ${c.maxHp}`);
  if (!Number.isInteger(c.hp)) out.push(`${tag}: non-integer hp ${c.hp}`);
  if (!(c.hp >= 0 && c.hp <= c.maxHp)) out.push(`${tag}: hp ${c.hp} outside 0..${c.maxHp}`);
  for (const k of STAGE_KEYS) {
    const v = c[k];
    if (v !== undefined && !(Number.isInteger(v) && v >= -6 && v <= 6)) out.push(`${tag}: ${k}=${v}`);
  }
  for (const m of c.moves || []) {
    if (!m) {
      out.push(`${tag}: empty move slot`);
      continue;
    }
    if (typeof m.pp !== 'number') continue;
    const maxPp = m.maxPp ?? Infinity;
    if (!(Number.isInteger(m.pp) && m.pp >= 0 && m.pp <= maxPp)) out.push(`${tag}: ${m.id} pp ${m.pp}/${m.maxPp}`);
  }
}

function checkInvariants(scene, out) {
  scene.party.forEach((c, i) => checkCreature(c, `party[${i}]`, out));
  scene.enemyTeam.forEach((c, i) => checkCreature(c, `enemy[${i}]`, out));
  checkCreature(scene.wildCreature, 'foe', out);
  for (const [side, vol] of [['player', scene.playerVolatiles], ['enemy', scene.enemyVolatiles]]) {
    for (const k of VOL_COUNTERS) {
      const v = vol?.[k];
      if (!(Number.isFinite(v) && v >= 0)) out.push(`${side} volatile ${k}=${v}`);
    }
  }
}

// ---- one battle ---------------------------------------------------------------------------
async function runBattle(seed) {
  Math.random = mulberry32(seed);
  const violations = [];
  const ends = [];
  const messages = [];
  // Rolling hash of every UI state the player would see (text, busy flag, HP): two runs of the
  // same seed must produce the same trace, so refactors can prove they changed no behaviour
  // (see FUZZ_TRACE below).
  let trace = 0x811c9dc5;
  let uiUpdates = 0;
  const bag = {};
  for (const id of BATTLE_ITEM_IDS) if (chance(0.5)) bag[id] = randInt(1, 3);
  for (const id of BALL_IDS) if (chance(0.6)) bag[id] = randInt(1, 3);
  const keyItems = new Set();
  if (chance(0.3)) keyItems.add('poke_flute');
  if (chance(0.3)) keyItems.add('exp_all');

  let scene = null;
  // main.js tears the battle down from onBattleEnd. Half the runs do it right away; the other
  // half on a later tick, so code that keeps running after the end (and might end the battle
  // twice, or keep attacking) is caught.
  const immediateTeardown = chance(0.5);
  const callbacks = {
    onBattleEnd: (res) => {
      ends.push(res?.outcome);
      if (scene.turnPhase !== TURN_PHASE.END) violations.push(`onBattleEnd in phase ${scene.turnPhase}`);
      if (immediateTeardown) scene.setActive(false);
      else
        setImmediate(() => {
          // Still active until main.js tears down: every command must be refused in END.
          const turns = scene.turnCount;
          const emitted = uiUpdates;
          scene.executeMove(0);
          scene.tryRun();
          scene.throwJoeball('joeball');
          scene.useItemInBattle(Object.keys(bag)[0], 0);
          if (scene.turnCount !== turns || uiUpdates !== emitted || scene.turnPhase !== TURN_PHASE.END) {
            violations.push('a command was accepted after the battle ended');
          }
          scene.setActive(false);
        });
    },
    consumeItem: (id, n = 1) => {
      if ((bag[id] || 0) < n) return false;
      bag[id] -= n;
      return true;
    },
    hasKeyItem: (id) => keyItems.has(id),
    isNewSpecies: () => true,
  };
  scene = new HeadlessBattleScene(new THREE.Scene(), new THREE.PerspectiveCamera(), {}, callbacks);
  scene._fuzzViolations = violations;
  scene._fuzzEnded = () => ends.length > 0;
  scene.setOptions({ battleStyle: chance(0.5) ? 'shift' : 'set', battleAnims: chance(0.5) });

  const party = randomParty();
  const roll = rand();
  const mode =
    roll < 0.45 ? 'trainer' : roll < 0.89 ? 'wild' : roll < 0.94 ? 'legendary' : roll < 0.98 ? 'static' : 'demo';
  const trainer = mode === 'trainer' ? randomTrainer() : null;
  const badges = chance(0.5) ? BADGE_IDS.filter(() => chance(0.4)) : undefined;
  const ghost = mode === 'wild' && chance(0.03);

  scene.startBattle({
    mode,
    party,
    wildSpeciesId: pick(SPECIES_IDS),
    wildLevel: chance(0.1) ? pick([1, 100]) : randInt(2, 99),
    trainer,
    biome: 'meadow',
    rivalStarterId: chance(0.5) ? pick(['pyrojoe', 'bulbajoe', 'aquajoe']) : null,
    badges,
    skipIntro: chance(0.5),
    unidentifiedGhost: ghost,
    onStateUpdate: (ui) => {
      uiUpdates += 1;
      if (ui?.busy !== (ui?.turnPhase === TURN_PHASE.RESOLVING || ui?.turnPhase === TURN_PHASE.ANIMATING)) {
        violations.push(`UI busy=${ui?.busy} disagrees with phase ${ui?.turnPhase}`);
      }
      trace = fnv1a(trace, `${ui?.log}|${ui?.busy}|${ui?.player?.hp}|${ui?.wild?.hp}|${ui?.enemyIndex}`);
      if (ui?.log && messages[messages.length - 1] !== ui.log) {
        messages.push(ui.log);
        if (messages.length > 40) messages.shift();
      }
      if (ui?.shiftPrompt) {
        const idx = chance(0.2) ? null : chance(0.1) ? randInt(-1, 7) : randInt(0, scene.party.length - 1);
        queueMicrotask(() => scene.respondShiftPrompt(idx));
      }
    },
  }).catch((err) => violations.push(`startBattle threw: ${err?.stack || err}`));

  const settle = async () => {
    for (let i = 0; i < SETTLE_TICKS; i += 1) {
      await tick();
      if (ends.length > 0 || !scene.busy) return true;
    }
    return false;
  };

  if (!(await settle())) violations.push('stuck busy after startBattle');
  // Give the foes exotic moves too, once they exist.
  if (ends.length === 0) {
    for (const foe of scene.mode === 'trainer' ? scene.enemyTeam : [scene.wildCreature]) maybeScrambleMoves(foe);
  }
  // Snapshot what Transform / Mimic / Conversion may change, to prove it's restored afterwards.
  const snapshot = (c) => ({
    c,
    // ids, not the array: XP awards re-normalise the move list into a fresh array.
    moveIds: (c.moves || []).map((m) => m.id),
    level: c.level,
    stats: [c.atk, c.def, c.spAtk, c.spDef, c.spd].join(),
    types: JSON.stringify(c.types),
  });
  const snaps = [...party, ...(scene.mode === 'trainer' ? [] : [scene.wildCreature])].filter(Boolean).map(snapshot);

  const actionLog = [];
  let actions = 0;
  while (ends.length === 0 && violations.length === 0) {
    checkInvariants(scene, violations);
    if (violations.length) break;
    if (scene.turnCount >= MAX_TURNS) {
      violations.push(`no result after ${MAX_TURNS} turns`);
      break;
    }
    if (++actions > MAX_ACTIONS) {
      violations.push(`no result after ${MAX_ACTIONS} actions`);
      break;
    }
    if (!scene.active) {
      violations.push('scene went inactive without onBattleEnd');
      break;
    }

    const action = chooseAction(scene, bag);
    actionLog.push(action.label);
    const hpBefore = scene.playerCreature?.hp;
    try {
      await action.run();
    } catch (err) {
      violations.push(`${action.label} threw: ${err?.stack || err}`);
      break;
    }
    if (!(await settle())) {
      violations.push(`stuck busy after ${action.label}`);
      break;
    }
    if (ends.length === 0) {
      if (scene.turnPhase !== TURN_PHASE.CHOOSING) {
        violations.push(`idle in phase ${scene.turnPhase} instead of ${TURN_PHASE.CHOOSING}`);
      }
      if (!(scene.playerCreature?.hp > 0)) {
        violations.push(`waiting for input with a fainted active creature (was ${hpBefore} hp)`);
      }
      if (!(scene.wildCreature?.hp > 0)) violations.push('waiting for input with a fainted foe');
      if (!scene.party.includes(scene.playerCreature)) violations.push('active creature is not in the party');
      if (scene.mode === 'trainer' && scene.wildCreature !== scene.enemyTeam[scene.enemyIndex]) {
        violations.push(`foe is not enemyTeam[${scene.enemyIndex}]`);
      }
    }
  }
  checkInvariants(scene, violations);

  // Let deferred teardown run, then make sure nothing ended the battle a second time.
  for (let i = 0; i < 5; i += 1) await tick();
  if (violations.length === 0 && ends.length !== 1) {
    violations.push(`expected exactly one onBattleEnd, got ${JSON.stringify(ends)}`);
  }
  // Battle-only changes must not leak out of the battle (checked on the party and the foe that
  // may have just been caught).
  if (violations.length === 0) {
    for (const snap of snaps) {
      const { c } = snap;
      const tag = `after battle ${c.speciesId}`;
      if (c.battleTypes) violations.push(`${tag}: battleTypes leaked ${JSON.stringify(c.battleTypes)}`);
      if (c.status === 'toxic') violations.push(`${tag}: still badly poisoned`);
      const ids = (c.moves || []).map((m) => m.id);
      const movesOk =
        c.level === snap.level
          ? ids.join() === snap.moveIds.join()
          : snap.moveIds.every((id) => ids.includes(id)) || ids.length === 4;
      if (!movesOk) violations.push(`${tag}: moves ${ids} not restored to ${snap.moveIds}`);
      if (JSON.stringify(c.types) !== snap.types) violations.push(`${tag}: types changed to ${JSON.stringify(c.types)}`);
      if (c.level === snap.level && [c.atk, c.def, c.spAtk, c.spDef, c.spd].join() !== snap.stats) {
        violations.push(`${tag}: stats not restored`);
      }
    }
  }
  return {
    seed,
    mode: scene.mode,
    turns: scene.turnCount,
    outcome: ends[0],
    violations,
    tail: actionLog.slice(-8),
    messages: messages.slice(-12),
    trace: (trace >>> 0).toString(16),
  };
}

function chooseAction(scene, bag) {
  const p = scene.playerCreature;
  const pv = scene.playerVolatiles;
  const isTrainer = scene.mode === 'trainer';
  // Pure random play can stall for hundreds of turns without any bug (status-only movesets,
  // +6 evasion, endless potions). Past turn 100 the agent plays to win: damaging moves first and
  // no items/switches, so hitting MAX_TURNS really means the battle cannot end.
  const pressing = scene.turnCount >= 100;
  const r = pressing ? 0.2 + rand() * 0.8 : rand();

  const switchTargets = scene.party.map((c, i) => i).filter((i) => scene.party[i] !== p && scene.party[i].hp > 0);
  const items = Object.keys(bag).filter((id) => bag[id] > 0 && BATTLE_ITEM_IDS.includes(id));
  const balls = Object.keys(bag).filter((id) => bag[id] > 0 && BALL_IDS.includes(id));

  if (r < 0.1 && switchTargets.length > 0) {
    const idx = pick(switchTargets);
    return { label: `switch ${idx}`, run: () => scene.switchCreature(idx) };
  }
  if (r < 0.2 && (items.length > 0 || scene.callbacks.hasKeyItem('poke_flute'))) {
    const id = items.length > 0 && !chance(0.08) ? pick(items) : 'poke_flute';
    const idx = chance(0.7) ? scene.party.indexOf(p) : randInt(0, scene.party.length - 1);
    return { label: `item ${id} -> ${idx}`, run: () => scene.useItemInBattle(id, idx) };
  }
  if (r < (isTrainer ? 0.22 : 0.27)) {
    const id = balls.length > 0 ? pick(balls) : 'joeball';
    return { label: `ball ${id}`, run: () => scene.throwJoeball(id) };
  }
  if (r < (isTrainer ? 0.24 : 0.33)) {
    return { label: 'run', run: () => scene.tryRun() };
  }

  const moves = p?.moves || [];
  const usable = moves
    .map((m, i) => i)
    .filter((i) => (moves[i].pp ?? 1) > 0 && !(pv.disabledTurns > 0 && pv.disabledMoveIndex === i));
  const damaging = usable.filter((i) => (moves[i].power || 0) > 0 && moves[i].category !== 'status');
  let idx;
  if (pressing && damaging.length > 0) idx = pick(damaging);
  else if (usable.length > 0 && (pressing || chance(0.92))) idx = pick(usable);
  else idx = chance(0.5) ? -1 : randInt(0, Math.max(0, moves.length - 1));
  return { label: `move ${idx} (${moves[idx]?.id ?? 'struggle'})`, run: () => scene.executeMove(idx) };
}

// ---- the test -----------------------------------------------------------------------------
describe('battle fuzz', () => {
  beforeAll(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterAll(() => {
    Math.random = realRandom;
    vi.restoreAllMocks();
  });

  it(`${N} seeded random battles keep every invariant`, async () => {
    const failures = [];
    const outcomes = {};
    const modes = {};
    let maxTurns = 0;
    const traceLines = [];
    for (let i = 0; i < N; i += 1) {
      const res = await runBattle(BASE_SEED + i);
      traceLines.push(`${res.seed} ${res.outcome} ${res.turns} ${res.trace}`);
      outcomes[res.outcome] = (outcomes[res.outcome] || 0) + 1;
      modes[res.mode] = (modes[res.mode] || 0) + 1;
      maxTurns = Math.max(maxTurns, res.turns);
      if (process.env.FUZZ_DEBUG && res.turns > 200) {
        console.log(`long battle: seed ${res.seed} ${res.mode} ${res.turns} turns -> ${res.outcome}`);
        console.log(`  ${res.messages.join(' / ')}`);
      }
      if (res.violations.length > 0) failures.push(res);
      if (failures.length >= 5) break;
    }
    Math.random = realRandom;
    if (process.env.FUZZ_DEBUG) {
      console.log(JSON.stringify({ battles: N, outcomes, modes, maxTurns, failures: failures.length }));
    }
    if (process.env.FUZZ_TRACE) {
      const { writeFileSync } = await import('node:fs');
      writeFileSync(process.env.FUZZ_TRACE, `${traceLines.join('\n')}\n`);
    }

    const report = failures.map(
      (f) =>
        `seed ${f.seed} (${f.mode}, turn ${f.turns}): ${f.violations.slice(0, 3).join(' | ')}\n` +
        `    last actions: ${f.tail.join(', ')}\n    last messages: ${f.messages.join(' / ')}`
    );
    expect(report).toEqual([]);
    // Sanity: the fuzzer really exercised the different ways a battle can end.
    if (N >= 300) {
      expect(modes.trainer).toBeGreaterThan(0);
      expect(modes.wild).toBeGreaterThan(0);
      expect(outcomes.win).toBeGreaterThan(0);
      expect(outcomes.blackout).toBeGreaterThan(0);
      expect(outcomes.ran).toBeGreaterThan(0);
      expect(outcomes.caught).toBeGreaterThan(0);
      expect(outcomes.demo_done).toBeGreaterThan(0);
    }
    expect(maxTurns).toBeLessThanOrEqual(MAX_TURNS);
  }, FUZZ_TIMEOUT_MS);
});

// ---- targeted regressions found by the fuzzer ----------------------------------------------
describe('battle regressions (headless)', () => {
  afterAll(() => {
    Math.random = realRandom;
  });

  it('Struggle hits a Ghost (two PP-less Ghosts used to loop forever in a trainer battle)', async () => {
    Math.random = mulberry32(42);
    const ghostId = SPECIES_IDS.find((id) => {
      const types = SPECIES[id].types || [SPECIES[id].type];
      return types.includes('Ghost') && !types.includes('Normal');
    });
    expect(ghostId).toBeTruthy();
    const ends = [];
    const scene = new HeadlessBattleScene(new THREE.Scene(), new THREE.PerspectiveCamera(), {}, {
      onBattleEnd: (res) => ends.push(res.outcome),
    });
    const mine = createCreatureInstance(ghostId, 40);
    mine.moves.forEach((m) => (m.pp = 0));
    await scene.startBattle({
      party: [mine],
      trainer: { id: 'fuzz_ghost', name: 'Medium', party: [{ speciesId: ghostId, level: 40 }] },
      onStateUpdate: () => {},
    });
    for (let i = 0; i < 50 && scene.busy; i += 1) await tick();
    const foe = scene.wildCreature;
    foe.moves.forEach((m) => (m.pp = 0));
    const foeHp = foe.hp;
    const myHp = mine.hp;

    await scene.executeMove(0);
    for (let i = 0; i < 50 && scene.busy; i += 1) await tick();

    expect(foe.hp).toBeLessThan(foeHp);
    expect(mine.hp).toBeLessThan(myHp); // the foe's Struggle (and recoil) land too
    expect(scene._fuzzViolations).toEqual([]);
    Math.random = realRandom;
  });

  it('two Transform-only creatures cannot refill PP forever (the battle reaches Struggle and ends)', async () => {
    Math.random = mulberry32(7);
    const transform = MOVE_POOL.find((m) => m.id === 'transform');
    expect(transform).toBeTruthy();
    const ends = [];
    const scene = new HeadlessBattleScene(new THREE.Scene(), new THREE.PerspectiveCamera(), {}, {
      onBattleEnd: (res) => {
        ends.push(res.outcome);
        scene.setActive(false);
      },
    });
    const mine = createCreatureInstance(SPECIES_IDS[0], 30);
    mine.moves = [copyMove(transform)];
    await scene.startBattle({
      party: [mine],
      trainer: { id: 'fuzz_mirror', name: 'Mirror', party: [{ speciesId: SPECIES_IDS[1], level: 30 }] },
      onStateUpdate: () => {},
    });
    for (let i = 0; i < 50 && scene.busy; i += 1) await tick();
    scene.wildCreature.moves = [copyMove(transform)];

    for (let turn = 0; turn < 200 && ends.length === 0; turn += 1) {
      await scene.executeMove(0);
      for (let i = 0; i < 50 && scene.busy && ends.length === 0; i += 1) await tick();
    }
    expect(ends).toHaveLength(1);
    expect(scene.turnCount).toBeLessThan(200);
    expect(scene._fuzzViolations).toEqual([]);
    Math.random = realRandom;
  });
});
