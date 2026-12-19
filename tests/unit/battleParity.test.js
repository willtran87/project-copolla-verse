// Gen 1 battle-mechanics parity suite (table-driven). Drives the REAL rules in src/battle/engine
// through a headless BattleScene (presentation stubbed exactly like battleFuzz.test.js) with a
// scripted Math.random, one block per effect category. Every deliberate difference from Gen 1 is
// listed in docs/BATTLE_DEVIATIONS.md and pinned here by a test whose name starts "DEVIATION".
//
// Scripted rng: rng([a, b, ...], fallback) makes the next Math.random() calls return a, b, ...
// then `fallback`. The default fallback 0.999 means: every accuracy check of a 100% move hits,
// no critical hit (the cap is 255/256 = 0.996), the top damage roll (255/255) and no secondary
// effect. Draw order of a plain damaging move: accuracy, [multi-hit count], crit, damage roll,
// then the secondary-effect chances.
import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import * as THREE from 'three';

// ---- presentation stubs (same as battleFuzz.test.js) ---------------------------------------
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
import { SPECIES, TM_MOVES, createCreatureInstance } from '../../src/data/creatures.js';
import { getTypeEffectiveness } from '../../src/data/types.js';
import {
  GEN1_STAGE_RATIOS,
  calcCatch,
  calcHitDamage,
  confusionSelfDamage,
  critChance,
  isSpecialMove,
  stageMult,
} from '../../src/battle/battleMath.js';
import { getMetronomePool } from '../../src/battle/engine/battleState.js';

// ---- scripted rng ---------------------------------------------------------------------------
const realRandom = Math.random;
let rngQueue = [];
let rngFallback = 0.999;
let rngDraws = 0;
/** Next Math.random() results: `values` in order, then `fallback` forever. */
function rng(values = [], fallback = 0.999) {
  rngQueue = [...values];
  rngFallback = fallback;
  rngDraws = 0;
}
beforeEach(() => {
  rng();
  Math.random = () => {
    rngDraws += 1;
    return rngQueue.length > 0 ? rngQueue.shift() : rngFallback;
  };
});
afterAll(() => {
  Math.random = realRandom;
});

// ---- data helpers ---------------------------------------------------------------------------
const MOVES = (() => {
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
  return map;
})();

/** A fresh copy (full PP) of a move from the game data. */
function move(id, over = {}) {
  const m = MOVES.get(id);
  if (!m) throw new Error(`no move "${id}" in the game data`);
  const maxPp = Number(m.maxPp) || 15;
  return { ...m, maxPp, pp: maxPp, ...over };
}

/** Fly is an HM (not in the species/TM move lists); the engine recognises it by id. */
const FLY = { id: 'fly', name: 'Fly', type: 'Flying', power: 90, accuracy: 95, maxPp: 15, category: 'physical' };
function moveOrFly(id) {
  return id === 'fly' ? { ...FLY, pp: FLY.maxPp } : move(id);
}

/** A plain move with no special id/name (nothing in the engine keys off "Test Move"). */
function custom(over = {}) {
  return {
    id: 'test_move',
    name: 'Test Move',
    type: 'Normal',
    power: 40,
    accuracy: 100,
    maxPp: 35,
    pp: 35,
    category: 'physical',
    ...over,
  };
}

const typesOf = (id) => [SPECIES[id].type, SPECIES[id].type2].filter(Boolean);
/** First species whose types are exactly `types` (any order). */
function speciesOf(...types) {
  const id = Object.keys(SPECIES).find((sid) => {
    const t = typesOf(sid);
    return t.length === types.length && types.every((x) => t.includes(x));
  });
  if (!id) throw new Error(`no species with types ${types.join('/')}`);
  return id;
}
const NORMAL = speciesOf('Normal');
const FIRE = speciesOf('Fire');
const WATER = speciesOf('Water');
const GRASS = speciesOf('Grass');
const ELECTRIC = speciesOf('Electric');
const GROUND = speciesOf('Ground');
const POISON = speciesOf('Poison');
const GHOST = speciesOf('Ghost', 'Poison');
const ROCK_GROUND = speciesOf('Rock', 'Ground');
const WATER_FLYING = speciesOf('Water', 'Flying');
const FIRE_FLYING = speciesOf('Fire', 'Flying');
const FIGHTING = speciesOf('Fighting');

/**
 * A real species instance (so XP, names and type lookups work) with round, controllable stats.
 * Default: level 50, 200/200 HP, every stat 100, no status, one move (the foe AI then never
 * draws from the rng).
 */
function mon(speciesId, over = {}) {
  const c = createCreatureInstance(speciesId, over.level ?? 50);
  Object.assign(
    c,
    { hp: 200, maxHp: 200, atk: 100, def: 100, spAtk: 100, spDef: 100, spd: 100, status: null, statusTurns: 0, isTraded: false },
    { moves: [custom()] },
    over
  );
  return c;
}

// ---- headless scene -------------------------------------------------------------------------
function stubModel(x) {
  const root = new THREE.Object3D();
  root.position.set(x, 80, 0);
  return makeNoop({ root, clips: [] });
}

class HeadlessBattleScene extends BattleScene {
  log = [];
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
    this.playerModel = stubModel(-2);
  }
  async _spawnWildModel() {
    this.wildModel = stubModel(2);
  }
  _emitUI(text, extra) {
    if (text && this.log[this.log.length - 1] !== text) this.log.push(text);
    return super._emitUI(text, extra);
  }
}

const tick = () => new Promise((r) => setImmediate(r));
async function settle(scene) {
  for (let i = 0; i < 400 && scene.busy; i += 1) await tick();
}

/** Start a battle (wild by default) and swap in the exact foe; the rng is reset afterwards. */
async function battle({ player, foe, bench = [], trainer = null, badges, callbacks = {} }) {
  const ends = [];
  const scene = new HeadlessBattleScene(new THREE.Scene(), new THREE.PerspectiveCamera(), {}, {
    onBattleEnd: (res) => ends.push(res),
    consumeItem: () => true,
    hasKeyItem: () => false,
    isNewSpecies: () => false,
    ...callbacks,
  });
  scene.ends = ends;
  scene.setOptions({ battleAnims: false, battleStyle: 'set' });
  await scene.startBattle({
    party: [player, ...bench],
    wildSpeciesId: foe.speciesId,
    wildLevel: foe.level,
    trainer,
    badges,
    skipIntro: true,
    onStateUpdate: (ui) => {
      scene.ui = ui;
    },
  });
  await settle(scene);
  if (scene.mode === 'trainer') scene.enemyTeam[scene.enemyIndex] = foe;
  scene.wildCreature = foe;
  scene.log.length = 0;
  rng();
  return scene;
}

const trainerOf = (foe) => ({ id: 'parity_trainer', name: 'Tester', party: [{ speciesId: foe.speciesId, level: foe.level }] });

/** One move by the player (or the foe) straight through the rules, outside a full turn. */
const pAtk = (s, m, cont = false) =>
  s._performAttack(s.playerCreature, s.wildCreature, s.playerModel, s.wildModel, m, true, cont);
const eAtk = (s, m, cont = false) =>
  s._performAttack(s.wildCreature, s.playerCreature, s.wildModel, s.playerModel, m, false, cont);
/** A full turn through the public API. */
async function turn(s, idx = 0) {
  await s.executeMove(idx);
  await settle(s);
}
const logged = (s, re) => s.log.some((t) => re.test(t));
const logIndex = (s, re) => s.log.findIndex((t) => re.test(t));

// ---- independent Gen 1 damage formula (written from the published formula, not from battleMath)
/**
 * Gen 1 damage for one hit, using in-battle stats (stages/burn already applied):
 *   if Reflect/Light Screen (and no crit): D = 2D
 *   if A > 255 or D > 255: A = floor(A/4), D = floor(D/4)   (both stats must fit a byte)
 *   if Explosion/Self-Destruct: D = floor(D/2)              (min 1)
 *   L = 2 * level on a critical hit
 *   base = min(997, floor(floor((floor(2L/5) + 2) * Power * A / D) / 50)) + 2
 *   STAB: base + floor(base/2); then each type multiplier in turn (floored)
 *   random: floor(base * R / 255), R uniform 217..255 (skipped when base is 1)
 */
function gen1Damage({ level, power, attack, defense, crit = false, stab = false, typeMults = [1], random = 255, explode = false, screen = false }) {
  let A = attack;
  let D = defense;
  if (screen && !crit) D *= 2;
  if (A > 255 || D > 255) {
    A = Math.floor(A / 4);
    D = Math.floor(D / 4);
  }
  if (explode) D = Math.floor(D / 2);
  if (D < 1) D = 1;
  const L = crit ? level * 2 : level;
  let dmg = Math.floor(Math.floor((Math.floor((2 * L) / 5) + 2) * power * A / D) / 50);
  if (dmg > 997) dmg = 997;
  dmg += 2;
  if (stab) dmg += Math.floor(dmg / 2);
  for (const m of typeMults) dmg = Math.floor(dmg * m);
  if (dmg > 1) dmg = Math.floor((dmg * random) / 255);
  return dmg;
}
/** rng value that makes damageRoll() return R/255. */
const rollFor = (R) => (R - 217 + 0.5) / 39;

// =============================================================================================
describe('parity: damage formula', () => {
  it.each([
    // [label, attacker species, defender species, move type, power, STAB, defender type mults]
    ['STAB, neutral', NORMAL, NORMAL, 'Normal', 40, true, [1]],
    ['no STAB', FIRE, NORMAL, 'Normal', 40, false, [1]],
    ['super effective', WATER, FIRE, 'Water', 40, true, [2]],
    ['not very effective', FIRE, WATER, 'Fire', 40, true, [0.5]],
    ['4x (Electric vs Water/Flying)', ELECTRIC, WATER_FLYING, 'Electric', 90, true, [2, 2]],
    ['resisted by one of two types (Normal vs Rock/Ground)', FIRE, ROCK_GROUND, 'Normal', 80, false, [0.5]],
    ['0.25x (Grass vs Fire/Flying)', GRASS, FIRE_FLYING, 'Grass', 120, true, [0.5, 0.5]],
  ])('%s matches the Gen 1 formula', async (_label, atkSp, defSp, type, power, stab, mults) => {
    const s = await battle({ player: mon(atkSp), foe: mon(defSp, { hp: 999, maxHp: 999 }) });
    const m = custom({ type, power, category: isSpecialMove({ type }) ? 'special' : 'physical' });
    await pAtk(s, m);
    const expected = gen1Damage({ level: 50, power, attack: 100, defense: 100, stab, typeMults: mults });
    expect(getTypeEffectiveness(type, typesOf(defSp))).toBe(mults.reduce((a, b) => a * b, 1));
    expect(999 - s.wildCreature.hp).toBe(expected);
  });

  it('a 0x matchup does no damage ("It doesn\'t affect")', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(GHOST) });
    await pAtk(s, custom({ type: 'Normal', power: 80 }));
    expect(s.wildCreature.hp).toBe(200);
    expect(logged(s, /doesn't affect/)).toBe(true);
  });

  it('the random factor spans exactly 217..255 / 255 (all 39 rolls)', async () => {
    const s = await battle({ player: mon(NORMAL, { level: 80, atk: 180 }), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    const seen = new Set();
    for (let R = 217; R <= 255; R += 1) {
      s.wildCreature.hp = 999;
      rng([0, 0.999, rollFor(R)]);
      await pAtk(s, custom({ power: 95 }));
      const dmg = 999 - s.wildCreature.hp;
      expect(dmg).toBe(gen1Damage({ level: 80, power: 95, attack: 180, defense: 100, stab: true, random: R }));
      seen.add(dmg);
    }
    expect(Math.min(...seen)).toBe(gen1Damage({ level: 80, power: 95, attack: 180, defense: 100, stab: true, random: 217 }));
    expect(Math.max(...seen)).toBe(gen1Damage({ level: 80, power: 95, attack: 180, defense: 100, stab: true, random: 255 }));
  });

  it('a critical hit doubles the level and ignores every stat stage', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    s.playerCreature.atkStage = -2;
    s.wildCreature.defStage = 4;
    rng([0, 0, 0.999]); // hit, crit, top roll
    await pAtk(s, custom({ power: 60 }));
    expect(999 - s.wildCreature.hp).toBe(gen1Damage({ level: 50, power: 60, attack: 100, defense: 100, crit: true, stab: true }));
    expect(logged(s, /critical hit/)).toBe(true);
  });

  it('crit chance = base Speed / 512, x8 for high-crit moves (capped at 255/256)', async () => {
    const base = SPECIES[NORMAL].baseStats.spd;
    const normal = critChance({ baseSpeed: base });
    const high = critChance({ baseSpeed: base, highCrit: true });
    expect(normal).toBeCloseTo(base / 512, 10);
    expect(high).toBeCloseTo(Math.min(0.996, (base * 8) / 512), 10);
    for (const [m, chance] of [[custom(), normal], [move('slash'), high]]) {
      const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
      rng([0, chance - 1e-6, 0.999]);
      await pAtk(s, m);
      expect(logged(s, /critical hit/)).toBe(true);
      const s2 = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
      rng([0, chance + 1e-6, 0.999]);
      await pAtk(s2, m);
      expect(logged(s2, /critical hit/)).toBe(false);
    }
  });

  it('Gen 1 uses the move TYPE for physical/special (a Normal TM marked "special" still uses Attack)', async () => {
    // The data's mislabelled TMs were fixed, so check a synthetic mislabelled move instead.
    expect(isSpecialMove({ type: 'Normal', category: 'special', power: 80 })).toBe(false);
    expect(isSpecialMove({ type: 'Psychic', category: 'physical' })).toBe(true);
    const s = await battle({ player: mon(NORMAL, { atk: 150, spAtk: 50 }), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    await pAtk(s, { ...custom({ power: 60, category: 'special' }) });
    expect(999 - s.wildCreature.hp).toBe(gen1Damage({ level: 50, power: 60, attack: 150, defense: 100, stab: true }));
  });

  it('DEVIATION: a critical hit keeps burn and badge boosts (Gen 1 crits use the raw stats)', () => {
    const atk = { level: 50, atk: 100, atkStage: 0, status: 'burn' };
    const def = { def: 100, defStage: 0 };
    const crit = calcHitDamage({ attacker: atk, defender: def, power: 80, isCrit: true, roll: 1 });
    expect(crit).toBe(gen1Damage({ level: 50, power: 80, attack: 50, defense: 100, crit: true }));
    expect(crit).toBeLessThan(gen1Damage({ level: 50, power: 80, attack: 100, defense: 100, crit: true }));
  });
});

// =============================================================================================
describe('parity: independent damage check (50+ generated matchups vs battleMath)', () => {
  // Seeded generator so a failure names a reproducible case.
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
  const POWERS = [...new Set([...MOVES.values()].map((m) => m.power).filter((p) => p >= 10 && p <= 250))];
  const TYPES = ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'];
  const r = mulberry32(0x6e1);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const cases = [];
  while (cases.length < 120) {
    const moveType = pick(TYPES);
    const defTypes = r() < 0.4 ? [pick(TYPES), pick(TYPES)].filter((t, i, a) => a.indexOf(t) === i) : [pick(TYPES)];
    const mults = defTypes.map((t) => getTypeEffectiveness(moveType, [t]));
    if (mults.includes(0)) continue; // immunities never reach the formula
    const c = {
      level: int(2, 100),
      power: pick(POWERS),
      attack: int(5, r() < 0.3 ? 999 : 255),
      defense: int(5, r() < 0.3 ? 999 : 255),
      stab: r() < 0.5,
      crit: r() < 0.2,
      explode: r() < 0.1,
      screen: r() < 0.15,
      random: int(217, 255),
      mults,
    };
    // The original wraps a scaled stat over 255 (Reflect doubling a Defense > 511); not kept.
    if (c.screen && !c.crit && c.defense > 511) continue;
    cases.push(c);
  }

  it(`${cases.length} matchups agree (exact; ±1 only where a dual type mixes 2x and 0.5x)`, () => {
    const mismatches = [];
    let exact = 0;
    for (const c of cases) {
      const ref = Math.max(1, gen1Damage({ ...c, typeMults: c.mults }));
      const got = calcHitDamage({
        attacker: { level: c.level, atk: c.attack, atkStage: 0 },
        defender: { def: c.defense, defStage: 0 },
        power: c.power,
        isCrit: c.crit,
        isExplode: c.explode,
        screenUp: c.screen,
        stab: c.stab ? 1.5 : 1,
        eff: c.mults.reduce((a, b) => a * b, 1),
        roll: c.random / 255,
      });
      const mixed = c.mults.includes(2) && c.mults.includes(0.5);
      if (got === ref) exact += 1;
      else if (!(mixed && Math.abs(got - ref) <= 1)) mismatches.push({ ...c, ref, got });
    }
    expect(mismatches).toEqual([]);
    expect(exact).toBeGreaterThanOrEqual(50);
  });

  it('the live engine path gives the same numbers as the reference (crit, stages, screens, burn)', async () => {
    const table = [
      // [attacker over, defender over, move, extra flags, reference args]
      [{ atk: 120 }, {}, custom({ power: 70 }), {}, { attack: 120, defense: 100, power: 70, stab: true }],
      [{ atk: 120, atkStage: 2 }, {}, custom({ power: 70 }), {}, { attack: 240, defense: 100, power: 70, stab: true }],
      [{ atk: 120, atkStage: -1 }, {}, custom({ power: 70 }), {}, { attack: 79, defense: 100, power: 70, stab: true }], // floor(120*0.66)
      [{ atk: 300 }, { def: 90 }, custom({ power: 70 }), {}, { attack: 300, defense: 90, power: 70, stab: true }], // /4 scaling
      [{ atk: 120, status: 'burn' }, {}, custom({ power: 70 }), {}, { attack: 60, defense: 100, power: 70, stab: true }],
      [{}, {}, custom({ power: 70 }), { reflect: 5 }, { attack: 100, defense: 100, power: 70, stab: true, screen: true }],
      [{ spAtk: 130 }, {}, custom({ type: 'Water', power: 95, category: 'special' }), { lightScreen: 5 }, { attack: 130, defense: 100, power: 95, screen: true }],
      [{}, { def: 120 }, move('explosion'), {}, { attack: 100, defense: 120, power: 170, stab: true, explode: true }],
    ];
    for (const [aOver, dOver, m, vol, ref] of table) {
      const s = await battle({ player: mon(NORMAL, aOver), foe: mon(NORMAL, { hp: 999, maxHp: 999, ...dOver }) });
      // startBattle resets the party's stages, so put them back once the battle is running.
      for (const [k, v] of Object.entries(aOver)) if (k.endsWith('Stage')) s.playerCreature[k] = v;
      Object.assign(s.enemyVolatiles, vol);
      await pAtk(s, m);
      expect(999 - s.wildCreature.hp, JSON.stringify(ref)).toBe(gen1Damage({ level: 50, ...ref }));
    }
  });
});

// =============================================================================================
describe('parity: accuracy and evasion stages', () => {
  it.each([
    // [label, accStage, evaStage, move accuracy, rng, hits]
    ['accuracy -1 (x0.66): 65.99 hits', -1, 0, 100, 0.6599, true],
    ['accuracy -1 (x0.66): 66.00 misses', -1, 0, 100, 0.66, false],
    ['evasion +1 (/1.5): 66.66 hits', 0, 1, 100, 0.6666, true],
    ['evasion +1 (/1.5): 66.67 misses', 0, 1, 100, 0.6667, false],
    ['accuracy +1 cancels evasion +1', 1, 1, 100, 0.9999, true],
    ['an 85% move misses at 85.0', 0, 0, 85, 0.85, false],
    ['DEVIATION: a 100% move never misses (no 1/256 miss)', 0, 0, 100, 0.99999, true],
  ])('%s', async (_label, accStage, evaStage, accuracy, roll, hits) => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    s.playerCreature.accStage = accStage;
    s.wildCreature.evaStage = evaStage;
    rng([roll]);
    await pAtk(s, custom({ accuracy }));
    expect(s.wildCreature.hp < 200).toBe(hits);
    expect(logged(s, /attack missed/)).toBe(!hits);
  });

  it('Swift never misses, even against +6 evasion', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    s.wildCreature.evaStage = 6;
    rng([0.999]);
    await pAtk(s, move('swift'));
    expect(s.wildCreature.hp).toBeLessThan(200);
  });
});

// =============================================================================================
describe('parity: stat stages and caps', () => {
  it('stat stages use the Gen 1 ratio table (25/100 ... 66/100, 1, 15/10 ... 4)', () => {
    expect([...GEN1_STAGE_RATIOS]).toEqual([0.25, 0.28, 0.33, 0.4, 0.5, 0.66, 1, 1.5, 2, 2.5, 3, 3.5, 4]);
    for (let st = -6; st <= 6; st += 1) expect(stageMult(st)).toBe(GEN1_STAGE_RATIOS[st + 6]);
  });

  it.each([
    // [label, start stage, move, expected stage, message]
    ['Swords Dance +2', 0, 'swords_dance', 2, /sharply rose/],
    ['+5 -> +6 caps', 5, 'swords_dance', 6, /sharply rose/],
    ['+6 stays +6', 6, 'swords_dance', 6, /won't go any higher/],
  ])('%s', async (_label, start, id, expected, msg) => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    s.playerCreature.atkStage = start;
    await pAtk(s, move(id));
    expect(s.playerCreature.atkStage).toBe(expected);
    expect(logged(s, msg)).toBe(true);
  });

  it.each([
    ['Growl -1', 0, -1, /fell/],
    ['-6 stays -6', -6, -6, /won't go any lower/],
  ])('%s', async (_label, start, expected, msg) => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    s.wildCreature.atkStage = start;
    rng([0]);
    await pAtk(s, move('growl'));
    expect(s.wildCreature.atkStage).toBe(expected);
    expect(logged(s, msg)).toBe(true);
  });

  it('the emitted UI state carries both sides\' stages for the HUD chips', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    await pAtk(s, move('swords_dance'));
    rng([0]);
    await pAtk(s, move('growl'));
    expect(s.ui.playerStages).toMatchObject({ atk: 2, def: 0, spd: 0 });
    expect(s.ui.enemyStages).toMatchObject({ atk: -1 });
  });

  it('in-battle stats are integers clamped to 999', async () => {
    const s = await battle({ player: mon(NORMAL, { atk: 400 }), foe: mon(NORMAL) });
    s.playerCreature.atkStage = 6;
    expect(s._effectiveAtk(s.playerCreature)).toBe(999);
    s.playerCreature.atkStage = -1;
    expect(s._effectiveAtk(s.playerCreature)).toBe(264); // floor(400 * 66/100)
  });
});

// =============================================================================================
describe('parity: major status', () => {
  it('sleep: the counter ticks down before acting; waking up uses the turn', async () => {
    const s = await battle({ player: mon(NORMAL, { status: 'sleep', statusTurns: 3 }), foe: mon(NORMAL) });
    const results = [];
    for (let i = 0; i < 4; i += 1) results.push(await s._checkPreActionStatus(s.playerCreature, '', true));
    expect(results).toEqual([false, false, false, true]);
    expect(logged(s, /woke up/)).toBe(true);
    expect(s.playerCreature.status).toBe(null);
  });

  it.each([
    [0, 1],
    [0.5, 4],
    [0.999, 7],
  ])('sleep lasts 1-7 turns (rng %f -> %i)', async (roll, turns) => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    rng([0, 0, roll]); // accuracy, status chance, duration
    await pAtk(s, move('hypnosis'));
    expect(s.wildCreature.status).toBe('sleep');
    expect(s.wildCreature.statusTurns).toBe(turns);
  });

  it('freeze: a frozen creature cannot act; a Fire move thaws it', async () => {
    const s = await battle({ player: mon(FIRE, { moves: [move('ember')] }), foe: mon(NORMAL, { status: 'freeze' }) });
    rng([], 0);
    for (let i = 0; i < 3; i += 1) expect(await s._checkPreActionStatus(s.wildCreature, 'Wild ', false)).toBe(false);
    rng();
    await pAtk(s, move('ember'));
    expect(s.wildCreature.status).toBe(null);
    expect(logged(s, /thawed out/)).toBe(true);
  });

  it('DEVIATION: freeze thaws by itself (10% per turn from the 4th frozen turn)', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { status: 'freeze', statusTurns: 3 }) });
    rng([0.05]);
    expect(await s._checkPreActionStatus(s.wildCreature, 'Wild ', false)).toBe(true);
    expect(s.wildCreature.status).toBe(null);
    const s2 = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { status: 'freeze', statusTurns: 3 }) });
    rng([0.1]);
    expect(await s2._checkPreActionStatus(s2.wildCreature, 'Wild ', false)).toBe(false);
  });

  it.each([
    [0.2499, false],
    [0.25, true],
  ])('paralysis: full paralysis 25%% of the time (rng %f -> acts %s)', async (roll, acts) => {
    const s = await battle({ player: mon(NORMAL, { status: 'paralyze' }), foe: mon(NORMAL) });
    rng([roll]);
    expect(await s._checkPreActionStatus(s.playerCreature, '', true)).toBe(acts);
  });

  it('paralysis quarters Speed for turn order', async () => {
    const s = await battle({ player: mon(NORMAL, { spd: 100, status: 'paralyze' }), foe: mon(NORMAL, { spd: 30, hp: 999, maxHp: 999 }) });
    expect(s._effectiveSpd(s.playerCreature)).toBe(25);
    await turn(s, 0);
    expect(logIndex(s, /^Wild .* used Test Move/)).toBeLessThan(logIndex(s, /^(?!Wild).* used Test Move/));
  });

  it('burn halves physical damage only', async () => {
    const s = await battle({ player: mon(NORMAL, { status: 'burn' }), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    await pAtk(s, custom({ power: 80 }));
    expect(999 - s.wildCreature.hp).toBe(gen1Damage({ level: 50, power: 80, attack: 50, defense: 100, stab: true }));
    s.wildCreature.hp = 999;
    await pAtk(s, custom({ type: 'Water', power: 80, category: 'special' }));
    expect(999 - s.wildCreature.hp).toBe(gen1Damage({ level: 50, power: 80, attack: 100, defense: 100 }));
  });

  it.each([
    ['burn', 'burn', 12],
    ['poison', 'poison', 12],
  ])('%s deals 1/16 max HP at the end of each turn', async (_l, status, dmg) => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { status }) });
    await s._applyEndOfTurnStatus();
    expect(200 - s.wildCreature.hp).toBe(dmg);
  });

  it('Toxic: N/16 damage, N rising by 1 each turn', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    rng([0, 0]);
    await pAtk(s, move('tm_toxic'));
    expect(s.wildCreature.status).toBe('poison');
    expect(s.enemyVolatiles.toxicCounter).toBe(1);
    const lost = [];
    for (let i = 0; i < 3; i += 1) {
      const before = s.wildCreature.hp;
      await s._applyEndOfTurnStatus();
      lost.push(before - s.wildCreature.hp);
    }
    expect(lost).toEqual([12, 25, 37]); // floor(200*1/16), floor(200*2/16), floor(200*3/16)
  });

  it('Toxic reverts to regular poison when the creature switches out', async () => {
    const s = await battle({ player: mon(NORMAL), bench: [mon(FIRE)], foe: mon(NORMAL) });
    const first = s.playerCreature;
    first.status = 'toxic';
    s.playerVolatiles.toxicCounter = 4;
    await s._swapPlayerCreature(1);
    expect(first.status).toBe('poison');
    expect(s.playerVolatiles.toxicCounter).toBe(0);
  });

  it.each([
    ['Thunder Wave cannot affect a Ground type', ELECTRIC, GROUND, 'thunder_wave', null],
    ['Toxic cannot poison a Poison type', POISON, POISON, 'tm_toxic', null],
    ['Thunder Wave paralyzes a Normal type', ELECTRIC, NORMAL, 'thunder_wave', 'paralyze'],
  ])('%s', async (_l, atkSp, defSp, id, expected) => {
    const s = await battle({ player: mon(atkSp), foe: mon(defSp) });
    rng([0, 0]);
    await pAtk(s, move(id));
    expect(s.wildCreature.status).toBe(expected);
  });

  it.each([
    ['Body Slam cannot paralyze a Normal type', NORMAL, null],
    ['Body Slam paralyzes a Fire type (30%)', FIRE, 'paralyze'],
  ])('%s', async (_l, defSp, expected) => {
    const s = await battle({ player: mon(NORMAL), foe: mon(defSp, { hp: 999, maxHp: 999 }) });
    rng([0, 0.999, 0.999, 0.29]); // accuracy, crit, roll, 30% secondary
    await pAtk(s, move('body_slam'));
    expect(s.wildCreature.status).toBe(expected);
  });

  it('a second major status never replaces the first', async () => {
    const s = await battle({ player: mon(ELECTRIC), foe: mon(NORMAL, { status: 'burn' }) });
    rng([0, 0]);
    await pAtk(s, move('thunder_wave'));
    expect(s.wildCreature.status).toBe('burn');
    expect(logged(s, /already has a status/)).toBe(true);
  });
});

// =============================================================================================
describe('parity: confusion', () => {
  it.each([
    [0, 2],
    [0.999, 5],
  ])('Supersonic confuses for 2-5 counter turns (rng %f -> %i)', async (roll, turns) => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    rng([0, 0, roll]); // accuracy, chance, duration
    await pAtk(s, move('supersonic'));
    expect(s.enemyVolatiles.confused).toBe(turns);
  });

  it('a confused creature hurts itself 50% of the time: typeless 40-power hit, own stats', async () => {
    const s = await battle({ player: mon(NORMAL, { atk: 120, def: 80 }), foe: mon(NORMAL) });
    s.playerVolatiles.confused = 3;
    rng([0.49]);
    expect(await s._checkPreActionStatus(s.playerCreature, '', true)).toBe(false);
    const expected = confusionSelfDamage(50, 120, 80);
    expect(expected).toBe(gen1Damage({ level: 50, power: 40, attack: 120, defense: 80, random: 255 }));
    expect(200 - s.playerCreature.hp).toBe(expected);
    rng([0.5]);
    expect(await s._checkPreActionStatus(s.playerCreature, '', true)).toBe(true);
  });

  it('confusion ends when the counter runs out, and the creature acts that turn', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    s.playerVolatiles.confused = 1;
    expect(await s._checkPreActionStatus(s.playerCreature, '', true)).toBe(true);
    expect(logged(s, /snapped out/)).toBe(true);
  });
});

// =============================================================================================
describe('parity: multi-hit moves', () => {
  it.each([
    [0.37, 2],
    [0.74, 3],
    [0.87, 4],
    [0.9, 5],
  ])('2-5 hits use the 3/8, 3/8, 1/8, 1/8 table (rng %f -> %i hits), same damage every hit', async (roll, hits) => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    rng([0, roll]); // accuracy, hit count; then no crit + top roll
    await pAtk(s, move('fury_attack', { accuracy: 100 }));
    const one = gen1Damage({ level: 50, power: 15, attack: 100, defense: 100, stab: true });
    expect(999 - s.wildCreature.hp).toBe(one * hits);
    expect(logged(s, new RegExp(`Hit ${hits} times`))).toBe(true);
  });

  it('Gen 1: crit and damage are rolled once; a first-hit crit makes every hit a crit', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    rng([0, 0.9, 0, 0.999]); // accuracy, 5 hits, crit, top roll; later draws would say "no crit"
    await pAtk(s, move('fury_attack', { accuracy: 100 }));
    const critHit = gen1Damage({ level: 50, power: 15, attack: 100, defense: 100, stab: true, crit: true });
    expect(999 - s.wildCreature.hp).toBe(critHit * 5);
  });

  it('Double Kick always hits twice', async () => {
    const s = await battle({ player: mon(FIGHTING), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    rng([0, 0.99]);
    await pAtk(s, move('double_kick'));
    const one = gen1Damage({ level: 50, power: 30, attack: 100, defense: 100, stab: true, typeMults: [2] });
    expect(999 - s.wildCreature.hp).toBe(one * 2);
  });

  it('stops when the target faints', async () => {
    const one = gen1Damage({ level: 50, power: 15, attack: 100, defense: 100, stab: true });
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: one + 1, maxHp: 200 }) });
    rng([0, 0.9]);
    await pAtk(s, move('fury_attack', { accuracy: 100 }));
    expect(s.wildCreature.hp).toBe(0);
    expect(logged(s, /Hit 2 times/)).toBe(true);
  });

  it('Gen 1: stops as soon as it breaks a substitute (no damage carries through)', async () => {
    const one = gen1Damage({ level: 50, power: 15, attack: 100, defense: 100, stab: true });
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    s.enemyVolatiles.substituteHp = one;
    rng([0, 0.9]);
    await pAtk(s, move('fury_attack', { accuracy: 100 }));
    expect(s.enemyVolatiles.substituteHp).toBe(0);
    expect(s.wildCreature.hp).toBe(200);
    expect(logged(s, /Hit 1 time!/)).toBe(true);
  });
});

// =============================================================================================
describe('parity: two-turn moves', () => {
  it('Solar Beam charges on turn 1 and hits on turn 2', async () => {
    const s = await battle({ player: mon(GRASS), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    const m = move('solarbeam');
    await pAtk(s, m);
    expect(s.wildCreature.hp).toBe(999);
    expect(s.playerVolatiles.chargingMove).toBe(m);
    await pAtk(s, m, true);
    expect(s.playerVolatiles.chargingMove).toBe(null);
    expect(999 - s.wildCreature.hp).toBe(gen1Damage({ level: 50, power: 120, attack: 100, defense: 100, stab: true }));
  });

  it.each([
    ['fly', custom()],
    ['fly', move('swift')],
    ['dig', custom({ power: 100 })],
  ])('%s: the user is out of reach; even %s misses', async (id, attack) => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    await pAtk(s, moveOrFly(id));
    expect(s.playerVolatiles.semiInvuln).toBe(id);
    rng([], 0);
    await eAtk(s, attack);
    expect(s.playerCreature.hp).toBe(200);
    expect(logged(s, /attack missed/)).toBe(true);
  });

  it('a full Fly turn pair spends PP once and lands on the second turn', async () => {
    const fly = moveOrFly('fly');
    const s = await battle({ player: mon(NORMAL, { moves: [fly] }), foe: mon(NORMAL, { hp: 999, maxHp: 999, moves: [move('splash')], spd: 1 }) });
    await turn(s, 0);
    expect(fly.pp).toBe(fly.maxPp - 1);
    expect(s.wildCreature.hp).toBe(999);
    rng([0]); // Fly is 95% accurate
    await turn(s, 0);
    expect(fly.pp).toBe(fly.maxPp - 1);
    expect(s.wildCreature.hp).toBeLessThan(999);
    expect(s.playerVolatiles.semiInvuln).toBe(null);
  });
});

// =============================================================================================
describe('parity: Hyper Beam recharge', () => {
  it.each([
    ['target survives -> recharge', {}, {}, [0], true],
    ['target faints -> no recharge', { hp: 1 }, {}, [0], false],
    ['Gen 1: breaks a substitute -> no recharge', {}, { substituteHp: 1 }, [0], false],
    ['misses -> no recharge', {}, {}, [0.95], false],
  ])('%s', async (_l, foeOver, foeVol, draws, recharge) => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999, ...foeOver }) });
    Object.assign(s.enemyVolatiles, foeVol);
    rng(draws);
    await pAtk(s, move('hyper_beam'));
    expect(s.playerVolatiles.recharge).toBe(recharge);
  });

  it('the recharge turn is lost, then the creature acts normally', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    s.playerVolatiles.recharge = true;
    expect(await s._checkPreActionStatus(s.playerCreature, '', true)).toBe(false);
    expect(logged(s, /must recharge/)).toBe(true);
    expect(await s._checkPreActionStatus(s.playerCreature, '', true)).toBe(true);
  });
});

// =============================================================================================
describe('parity: trapping moves (Wrap, Bind, Fire Spin, Clamp)', () => {
  it.each([
    [0, 2],
    [0.999, 5],
  ])('trap lasts 2-5 turns (rng %f -> %i)', async (roll, turns) => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    rng([0, 0.999, 0.999, roll]); // accuracy, crit, roll, duration
    await pAtk(s, move('wrap'));
    expect(s.enemyVolatiles.trappedTurns).toBe(turns);
    expect(s.enemyVolatiles.trappedMoveName).toBe('Wrap');
  });

  it('a substitute blocks the trap', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    s.enemyVolatiles.substituteHp = 100;
    rng([0]);
    await pAtk(s, move('wrap'));
    expect(s.enemyVolatiles.trappedTurns).toBe(0);
  });

  it('DEVIATION: the trapped foe still acts and takes 1/16 max HP per turn instead', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    s.enemyVolatiles.trappedTurns = 3;
    s.enemyVolatiles.trappedMoveName = 'Wrap';
    expect(await s._checkPreActionStatus(s.wildCreature, 'Wild ', false)).toBe(true);
    await s._applyEndOfTurnStatus();
    expect(200 - s.wildCreature.hp).toBe(12);
    expect(s.enemyVolatiles.trappedTurns).toBe(2);
  });

  it('switching out frees the trapped creature', async () => {
    const s = await battle({ player: mon(NORMAL), bench: [mon(FIRE)], foe: mon(NORMAL) });
    s.playerVolatiles.trappedTurns = 4;
    await s._swapPlayerCreature(1);
    expect(s.playerVolatiles.trappedTurns).toBe(0);
  });
});

// =============================================================================================
describe('parity: OHKO moves', () => {
  it('fail against a faster target', async () => {
    const s = await battle({ player: mon(NORMAL, { spd: 50 }), foe: mon(NORMAL, { spd: 100 }) });
    rng([], 0);
    await pAtk(s, move('horn_drill'));
    expect(s.wildCreature.hp).toBe(200);
    expect(logged(s, /But it failed/)).toBe(true);
  });

  it.each([
    [0, 0.29, true],
    [0, 0.3, false],
    [1, 0.449, true], // 30 * 1.5
    [1, 0.45, false],
  ])('hit with 30%% accuracy, scaled by stages (acc stage %i, rng %f -> KO %s)', async (accStage, roll, ko) => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 180 }) });
    s.playerCreature.accStage = accStage;
    rng([roll]);
    await pAtk(s, move('guillotine'));
    expect(s.wildCreature.hp === 0).toBe(ko);
    if (ko) expect(logged(s, /one-hit KO/)).toBe(true);
  });

  it('respect type immunity (Horn Drill vs Ghost)', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(GHOST) });
    rng([], 0);
    await pAtk(s, move('horn_drill'));
    expect(s.wildCreature.hp).toBe(200);
  });
});

// =============================================================================================
describe('parity: fixed-damage moves', () => {
  it.each([
    // [move, attacker level, defender hp, rng, expected]
    ['dragon_rage', 50, 200, [0], 40],
    ['tm23_dragon_rage', 50, 200, [0], 40],
    ['sonicboom', 50, 200, [0], 20],
    ['seismic_toss', 37, 200, [0], 37],
    ['tm19_seismic_toss', 61, 200, [0], 61],
    ['night_shade', 42, 200, [0], 42],
    ['super_fang', 50, 151, [0], 75],
    ['super_fang', 50, 1, [0], 1],
    ['tm_psywave', 50, 200, [0, 0], 1],
    ['tm_psywave', 50, 200, [0, 0.999], 75], // 1..floor(1.5 * level)
  ])('%s (L%i, foe %i HP) deals a fixed amount', async (id, level, hp, draws, expected) => {
    // A Fire-type foe: no immunity to any of these (Night Shade is Ghost-type, see below).
    const s = await battle({ player: mon(NORMAL, { level }), foe: mon(FIRE, { hp }) });
    rng(draws);
    await pAtk(s, move(id));
    expect(hp - s.wildCreature.hp).toBe(expected);
  });

  it('ignore type multipliers: Sonic Boom does 20 to a Rock/Ground type', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(ROCK_GROUND) });
    rng([0]);
    await pAtk(s, move('sonicboom'));
    expect(200 - s.wildCreature.hp).toBe(20);
  });

  it.each([
    ['Seismic Toss cannot hit a Ghost', 'seismic_toss', GHOST],
    ['Night Shade cannot hit a Normal type', 'night_shade', NORMAL],
  ])('DEVIATION: %s (Gen 1 ignores type immunity for these)', async (_l, id, defSp) => {
    const s = await battle({ player: mon(FIGHTING), foe: mon(defSp) });
    rng([0]);
    await pAtk(s, move(id));
    expect(s.wildCreature.hp).toBe(200);
  });
});

// =============================================================================================
describe('parity: recoil, drain, Struggle, Explosion', () => {
  it('Double-Edge recoil is floor(damage / 4)', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    await pAtk(s, move('double_edge'));
    const dmg = gen1Damage({ level: 50, power: 100, attack: 100, defense: 100, stab: true });
    expect(999 - s.wildCreature.hp).toBe(dmg);
    expect(200 - s.playerCreature.hp).toBe(Math.floor(dmg / 4));
  });

  it('Absorb heals floor(damage / 2)', async () => {
    const s = await battle({ player: mon(GRASS, { hp: 100 }), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    await pAtk(s, move('absorb'));
    const dmg = gen1Damage({ level: 50, power: 20, attack: 100, defense: 100, stab: true });
    expect(s.playerCreature.hp - 100).toBe(Math.max(1, Math.floor(dmg / 2)));
  });

  it.each([
    ['asleep target: drains', 'sleep', true],
    ['awake target: fails', null, false],
  ])('Dream Eater, %s', async (_l, status, hits) => {
    const s = await battle({ player: mon(NORMAL, { hp: 50 }), foe: mon(NORMAL, { status, statusTurns: 3 }) });
    await pAtk(s, move('dream_eater'));
    expect(s.wildCreature.hp < 200).toBe(hits);
    expect(s.playerCreature.hp > 50).toBe(hits);
  });

  it('Struggle: 50 power, recoil floor(damage / 2), used when every move is out of PP', async () => {
    const s = await battle({
      player: mon(NORMAL, { moves: [custom({ pp: 0 })] }),
      foe: mon(NORMAL, { hp: 999, maxHp: 999, moves: [move('splash')], spd: 1 }),
    });
    await turn(s, 0);
    expect(logged(s, /used Struggle/)).toBe(true);
    const dmg = gen1Damage({ level: 50, power: 50, attack: 100, defense: 100, stab: true });
    expect(999 - s.wildCreature.hp).toBe(dmg);
    expect(200 - s.playerCreature.hp).toBe(Math.floor(dmg / 2));
  });

  it('DEVIATION: Struggle is typeless, so it hits a Ghost', async () => {
    const s = await battle({
      player: mon(NORMAL, { moves: [custom({ pp: 0 })] }),
      foe: mon(GHOST, { moves: [move('splash')], spd: 1 }),
    });
    await turn(s, 0);
    expect(s.wildCreature.hp).toBeLessThan(200);
  });

  it('Explosion halves Defense and the user faints, even on a miss', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    await pAtk(s, move('explosion'));
    expect(999 - s.wildCreature.hp).toBe(gen1Damage({ level: 50, power: 170, attack: 100, defense: 100, stab: true, explode: true }));
    expect(s.playerCreature.hp).toBe(0);
    const s2 = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    s2.wildCreature.evaStage = 6;
    rng([0.9]);
    await pAtk(s2, move('explosion'));
    expect(s2.wildCreature.hp).toBe(200);
    expect(s2.playerCreature.hp).toBe(0);
  });

  it('Jump Kick / High Jump Kick: 1 HP crash damage on a miss', async () => {
    const s = await battle({ player: mon(FIGHTING), foe: mon(NORMAL) });
    rng([0.99]);
    await pAtk(s, move('hi_jump_kick'));
    expect(s.playerCreature.hp).toBe(199);
    expect(logged(s, /crashed/)).toBe(true);
  });
});

// =============================================================================================
describe('parity: Counter', () => {
  it('returns double the Normal/Fighting damage taken this turn', async () => {
    const s = await battle({ player: mon(FIGHTING), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    await eAtk(s, custom({ power: 60 }));
    const taken = 200 - s.playerCreature.hp;
    expect(taken).toBeGreaterThan(0);
    await pAtk(s, move('counter'));
    expect(999 - s.wildCreature.hp).toBe(taken * 2);
  });

  it.each([
    ['after a special-type (Fire) hit', { type: 'Fire', category: 'special' }],
    ['with no damage taken', null],
  ])('fails %s', async (_l, foeMove) => {
    const s = await battle({ player: mon(NORMAL), foe: mon(FIRE, { hp: 999, maxHp: 999 }) });
    if (foeMove) await eAtk(s, custom({ power: 60, ...foeMove }));
    await pAtk(s, move('counter'));
    expect(s.wildCreature.hp).toBe(999);
    expect(logged(s, /But it failed/)).toBe(true);
  });

  it('has -1 priority (both the level-up and the TM18 version)', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    expect(s._getMovePriority(move('counter'))).toBe(-1);
    expect(s._getMovePriority(move('tm18_counter'))).toBe(-1);
  });

  it('FIXED: only damage from the current turn counts (no stale Counter)', async () => {
    const s = await battle({
      player: mon(NORMAL, { moves: [move('counter')] }),
      foe: mon(NORMAL, { moves: [move('splash')] }),
    });
    s.playerVolatiles.lastDamageTaken = 50;
    s.playerVolatiles.lastDamageType = 'Normal';
    await turn(s, 0);
    expect(s.wildCreature.hp).toBe(200);
    expect(logged(s, /But it failed/)).toBe(true);
  });
});

// =============================================================================================
describe('parity: Bide', () => {
  it('stores damage for 2 turns, then deals double', async () => {
    const s = await battle({ player: mon(NORMAL, { hp: 300, maxHp: 300 }), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    const bide = move('tm_bide');
    await pAtk(s, bide);
    expect(s.playerVolatiles.bideTurns).toBe(2);
    await eAtk(s, custom({ power: 40 }));
    await pAtk(s, bide, true);
    expect(s.playerVolatiles.bideTurns).toBe(1);
    await eAtk(s, custom({ power: 40 }));
    const stored = 300 - s.playerCreature.hp;
    expect(s.playerVolatiles.bideDamage).toBe(stored);
    await pAtk(s, bide, true);
    expect(999 - s.wildCreature.hp).toBe(stored * 2);
    expect(s.playerVolatiles.bideMove).toBe(null);
  });

  it('ignores type (hits a Ghost) and fails with nothing stored', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(GHOST) });
    const bide = move('tm_bide');
    await pAtk(s, bide);
    s.playerVolatiles.bideDamage = 30;
    s.playerVolatiles.bideTurns = 1;
    await pAtk(s, bide, true);
    expect(200 - s.wildCreature.hp).toBe(60);
    const s2 = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    await pAtk(s2, bide);
    s2.playerVolatiles.bideTurns = 1;
    await pAtk(s2, bide, true);
    expect(s2.wildCreature.hp).toBe(200);
    expect(logged(s2, /But it failed/)).toBe(true);
  });

  it('DEVIATION: always exactly 2 storing turns (Gen 1: 2-3)', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    rng([], 0);
    await pAtk(s, move('tm_bide'));
    expect(s.playerVolatiles.bideTurns).toBe(2);
    expect(rngDraws).toBe(0);
  });
});

// =============================================================================================
describe('parity: Substitute', () => {
  it('costs floor(max HP / 4); the doll has cost + 1 HP', async () => {
    const s = await battle({ player: mon(NORMAL, { hp: 201, maxHp: 201 }), foe: mon(NORMAL) });
    await pAtk(s, move('substitute'));
    expect(s.playerCreature.hp).toBe(151);
    expect(s.playerVolatiles.substituteHp).toBe(51);
  });

  it.each([
    ['HP equal to the cost', { hp: 50 }, {}, /Not enough HP/],
    ['already has one', {}, { substituteHp: 10 }, /already has a substitute/],
  ])('fails with %s', async (_l, over, vol, msg) => {
    const s = await battle({ player: mon(NORMAL, over), foe: mon(NORMAL) });
    Object.assign(s.playerVolatiles, vol);
    const hp = s.playerCreature.hp;
    await pAtk(s, move('substitute'));
    expect(s.playerCreature.hp).toBe(hp);
    expect(logged(s, msg)).toBe(true);
  });

  it('takes the damage instead of the user', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    s.playerVolatiles.substituteHp = 100;
    await eAtk(s, custom({ power: 40 }));
    expect(s.playerCreature.hp).toBe(200);
    expect(s.playerVolatiles.substituteHp).toBe(100 - gen1Damage({ level: 50, power: 40, attack: 100, defense: 100, stab: true }));
  });

  it.each([
    ['Thunder Wave', 'thunder_wave', (s) => s.wildCreature.status === null],
    ['Growl', 'growl', (s) => (s.wildCreature.atkStage || 0) === 0],
    ['Leech Seed', 'leech_seed', (s) => s.enemyVolatiles.leechSeed === false],
    ['Supersonic', 'supersonic', (s) => s.enemyVolatiles.confused === 0],
  ])('blocks %s', async (_l, id, unaffected) => {
    const s = await battle({ player: mon(ELECTRIC), foe: mon(NORMAL) });
    s.enemyVolatiles.substituteHp = 50;
    rng([0, 0, 0]);
    await pAtk(s, move(id));
    expect(unaffected(s)).toBe(true);
  });
});

// =============================================================================================
describe('parity: Transform, Mimic, Metronome, Mirror Move', () => {
  it('Transform copies types, stats, stages and moves (5 PP each), not HP; all reverts after battle', async () => {
    const me = mon(NORMAL, { atk: 90, def: 80, spd: 70 });
    const foe = mon(FIRE, { atk: 150, def: 120, spAtk: 140, spDef: 110, spd: 130, moves: [move('ember'), custom()] });
    const s = await battle({ player: me, foe });
    foe.atkStage = 2;
    const ownMoves = me.moves;
    await pAtk(s, move('transform'));
    expect(s._getEntityTypes(me)).toEqual(['Fire']);
    expect([me.atk, me.def, me.spAtk, me.spDef, me.spd]).toEqual([150, 120, 140, 110, 130]);
    expect(me.atkStage).toBe(2);
    expect(me.moves.map((m) => [m.id, m.pp, m.maxPp])).toEqual([['ember', 5, 5], ['test_move', 5, 5]]);
    expect(me.hp).toBe(200);
    s.setActive(false);
    expect([me.atk, me.def, me.spd]).toEqual([90, 80, 70]);
    expect(me.moves).toBe(ownMoves);
    expect(me.battleTypes).toBeUndefined();
  });

  it('Mimic copies the foe\'s last move into the Mimic slot until the battle ends', async () => {
    const mimic = move('tm31_mimic');
    const me = mon(NORMAL, { moves: [custom(), mimic] });
    const s = await battle({ player: me, foe: mon(FIRE) });
    const ember = move('ember');
    s.enemyVolatiles.lastMoveUsed = ember;
    await pAtk(s, mimic);
    expect(me.moves.map((m) => m.id)).toEqual(['test_move', 'ember']);
    s.setActive(false);
    expect(me.moves.map((m) => m.id)).toEqual(['test_move', 'tm31_mimic']);
  });

  it('Mimic fails before the foe has used a move', async () => {
    const s = await battle({ player: mon(NORMAL, { moves: [move('tm31_mimic')] }), foe: mon(FIRE) });
    await pAtk(s, s.playerCreature.moves[0]);
    expect(logged(s, /But it failed/)).toBe(true);
  });

  it('Metronome calls a random move from the whole game (never Metronome or Struggle)', async () => {
    const pool = getMetronomePool();
    expect(pool.length).toBeGreaterThan(100);
    expect(pool.some((m) => m.id === 'metronome' || m.id === 'struggle')).toBe(false);
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    const idx = pool.findIndex((m) => m.id === 'swords_dance');
    rng([(idx + 0.5) / pool.length]);
    await pAtk(s, move('metronome'));
    expect(logged(s, /waggled a finger/)).toBe(true);
    expect(s.playerVolatiles.lastMoveUsed.id).toBe('swords_dance');
    expect(s.playerCreature.atkStage).toBe(2);
  });

  it('Mirror Move uses the foe\'s last move; fails if there is none', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    await pAtk(s, move('mirror_move'));
    expect(logged(s, /But it failed/)).toBe(true);
    s.enemyVolatiles.lastMoveUsed = custom({ power: 50 });
    await pAtk(s, move('mirror_move'));
    expect(999 - s.wildCreature.hp).toBe(gen1Damage({ level: 50, power: 50, attack: 100, defense: 100, stab: true }));
  });
});

// =============================================================================================
describe('parity: Leech Seed', () => {
  it('drains 1/16 of the seeded creature\'s max HP to the other side each turn', async () => {
    const s = await battle({ player: mon(GRASS, { hp: 100 }), foe: mon(NORMAL, { hp: 160, maxHp: 160 }) });
    rng([0]);
    await pAtk(s, move('leech_seed'));
    expect(s.enemyVolatiles.leechSeed).toBe(true);
    await s._applyEndOfTurnStatus();
    expect(160 - s.wildCreature.hp).toBe(10);
    expect(s.playerCreature.hp).toBe(110);
  });

  it('Grass types are immune', async () => {
    const s = await battle({ player: mon(GRASS), foe: mon(GRASS) });
    rng([0]);
    await pAtk(s, move('leech_seed'));
    expect(s.enemyVolatiles.leechSeed).toBe(false);
  });

  it('DEVIATION: the Toxic counter does not raise Leech Seed damage', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 160, maxHp: 160, status: 'poison' }) });
    s.enemyVolatiles.toxicCounter = 3;
    s.enemyVolatiles.leechSeed = true;
    await s._applyEndOfTurnStatus();
    expect(160 - s.wildCreature.hp).toBe(30 + 10); // toxic 3/16 + seed 1/16
  });
});

// =============================================================================================
describe('parity: Rest, Recover', () => {
  it('Rest: full HP, replaces the status with exactly 2 turns of sleep, clears Toxic', async () => {
    const s = await battle({ player: mon(NORMAL, { hp: 20, status: 'poison' }), foe: mon(NORMAL) });
    s.playerVolatiles.toxicCounter = 5;
    await pAtk(s, move('rest'));
    expect(s.playerCreature.hp).toBe(200);
    expect(s.playerCreature.status).toBe('sleep');
    expect(s.playerVolatiles.toxicCounter).toBe(0);
    const acts = [];
    for (let i = 0; i < 3; i += 1) acts.push(await s._checkPreActionStatus(s.playerCreature, '', true));
    expect(acts).toEqual([false, false, true]);
  });

  it('Rest fails at full HP (FIXED: no 255/511-HP-gap failure)', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    await pAtk(s, move('rest'));
    expect(s.playerCreature.status).toBe(null);
    expect(logged(s, /already full/)).toBe(true);
    const s2 = await battle({ player: mon(NORMAL, { hp: 300, maxHp: 555 }), foe: mon(NORMAL) });
    await pAtk(s2, move('rest'));
    expect(s2.playerCreature.hp).toBe(555);
  });

  it('Recover heals floor(max HP / 2)', async () => {
    const s = await battle({ player: mon(NORMAL, { hp: 10, maxHp: 201 }), foe: mon(NORMAL) });
    await pAtk(s, move('recover'));
    expect(s.playerCreature.hp).toBe(110);
  });
});

// =============================================================================================
describe('parity: Haze', () => {
  it('resets every stat stage on both sides and clears the volatile effects', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { status: 'burn' }) });
    Object.assign(s.playerCreature, { atkStage: 3, evaStage: -2 });
    Object.assign(s.wildCreature, { defStage: -4, accStage: 1 });
    Object.assign(s.playerVolatiles, { confused: 3, reflect: 4, focusEnergy: true, leechSeed: true });
    Object.assign(s.enemyVolatiles, { lightScreen: 3, mist: 2, disabledTurns: 3, disabledMoveIndex: 0 });
    await pAtk(s, move('haze'));
    for (const c of [s.playerCreature, s.wildCreature]) {
      expect([c.atkStage, c.defStage, c.spAtkStage, c.spDefStage, c.spdStage, c.accStage, c.evaStage]).toEqual([0, 0, 0, 0, 0, 0, 0]);
    }
    expect(s.playerVolatiles).toMatchObject({ confused: 0, reflect: 0, focusEnergy: false, leechSeed: false });
    expect(s.enemyVolatiles).toMatchObject({ lightScreen: 0, mist: 0, disabledTurns: 0 });
  });

  it('DEVIATION: Haze does not cure the foe\'s major status', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { status: 'burn' }) });
    await pAtk(s, move('haze'));
    expect(s.wildCreature.status).toBe('burn');
  });

  it('DEVIATION: Haze also removes substitutes and undoes Transform', async () => {
    const me = mon(NORMAL, { atk: 90 });
    const s = await battle({ player: me, foe: mon(FIRE, { atk: 150 }) });
    await pAtk(s, move('transform'));
    expect(me.atk).toBe(150);
    s.enemyVolatiles.substituteHp = 40;
    await pAtk(s, move('haze'));
    expect(me.atk).toBe(90);
    expect(s.enemyVolatiles.substituteHp).toBe(0);
  });
});

// =============================================================================================
describe('documented deviations without a better home', () => {
  it('DEVIATION: a second Transform fails (Gen 1 allows re-transforming)', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(FIRE) });
    await pAtk(s, move('transform'));
    await pAtk(s, move('transform'));
    expect(logged(s, /But it failed/)).toBe(true);
  });

  it('DEVIATION: damage is at least 1 (Gen 1 turns a 0-damage hit into a miss)', () => {
    const ref = gen1Damage({ level: 2, power: 10, attack: 5, defense: 250, typeMults: [0.5, 0.5] });
    expect(ref).toBe(0);
    const got = calcHitDamage({ attacker: { level: 2, atk: 5 }, defender: { def: 250 }, power: 10, eff: 0.25, roll: 1 });
    expect(got).toBe(1);
  });

  it('DEVIATION: Reflect never wraps a Defense past 255 (Gen 1 overflow glitch not reproduced)', () => {
    // Gen 1: 2 * 600 = 1200, /4 = 300, kept as one byte = 44 -> a huge hit through Reflect.
    const got = calcHitDamage({ attacker: { level: 50, atk: 200 }, defender: { def: 600 }, power: 80, screenUp: true, roll: 1 });
    expect(got).toBe(gen1Damage({ level: 50, power: 80, attack: 200, defense: 600, screen: true }));
    expect(got).toBeLessThan(gen1Damage({ level: 50, power: 80, attack: 50, defense: 44 }));
  });

  it('DEVIATION: Substitute at exactly 1/4 HP fails instead of making the user faint', async () => {
    const s = await battle({ player: mon(NORMAL, { hp: 50, maxHp: 200 }), foe: mon(NORMAL) });
    await pAtk(s, move('substitute'));
    expect(s.playerCreature.hp).toBe(50);
    expect(s.playerVolatiles.substituteHp).toBe(0);
  });

  it('DEVIATION: Rest clears the Toxic counter', async () => {
    const s = await battle({ player: mon(NORMAL, { hp: 20, status: 'poison' }), foe: mon(NORMAL) });
    s.playerVolatiles.toxicCounter = 5;
    await pAtk(s, move('rest'));
    expect(s.playerVolatiles.toxicCounter).toBe(0);
  });

  it('DEVIATION: Sonic Boom and Dragon Rage respect type immunity (Sonic Boom vs Ghost fails)', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(GHOST) });
    rng([0]);
    await pAtk(s, move('sonicboom'));
    expect(s.wildCreature.hp).toBe(200);
  });

  it('Gen 1: an Explosion that hits nothing (0x) still makes the user faint', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(GHOST) });
    await pAtk(s, move('explosion'));
    expect(s.wildCreature.hp).toBe(200);
    expect(s.playerCreature.hp).toBe(0);
  });
});

// =============================================================================================
describe('parity: Reflect, Light Screen, Focus Energy, Mist', () => {
  it('Reflect doubles Defense against physical hits; a crit ignores it', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    s.enemyVolatiles.reflect = 5;
    await pAtk(s, custom({ power: 80 }));
    expect(999 - s.wildCreature.hp).toBe(gen1Damage({ level: 50, power: 80, attack: 100, defense: 100, stab: true, screen: true }));
    s.wildCreature.hp = 999;
    rng([0, 0, 0.999]);
    await pAtk(s, custom({ power: 80 }));
    expect(999 - s.wildCreature.hp).toBe(gen1Damage({ level: 50, power: 80, attack: 100, defense: 100, stab: true, crit: true }));
    s.wildCreature.hp = 999;
    await pAtk(s, custom({ type: 'Water', power: 80, category: 'special' }));
    expect(999 - s.wildCreature.hp).toBe(gen1Damage({ level: 50, power: 80, attack: 100, defense: 100 }));
  });

  it('Light Screen doubles Special against special hits', async () => {
    const s = await battle({ player: mon(WATER), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    s.enemyVolatiles.lightScreen = 5;
    await pAtk(s, custom({ type: 'Water', power: 80, category: 'special' }));
    expect(999 - s.wildCreature.hp).toBe(gen1Damage({ level: 50, power: 80, attack: 100, defense: 100, stab: true, screen: true }));
  });

  it('a second Reflect fails', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    await pAtk(s, move('reflect'));
    expect(s.playerVolatiles.reflect).toBe(5);
    await pAtk(s, move('reflect'));
    expect(logged(s, /already active/)).toBe(true);
  });

  it('DEVIATION: screens and Mist wear off after 5 turns (Gen 1: until switched out)', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    Object.assign(s.playerVolatiles, { reflect: 5, lightScreen: 5, mist: 5 });
    for (let i = 0; i < 5; i += 1) await s._applyEndOfTurnStatus();
    expect(s.playerVolatiles).toMatchObject({ reflect: 0, lightScreen: 0, mist: 0 });
    expect(logged(s, /Reflect wore off/)).toBe(true);
  });

  it('Mist blocks the foe\'s stat-lowering moves', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    s.enemyVolatiles.mist = 3;
    rng([0]);
    await pAtk(s, move('growl'));
    expect(s.wildCreature.atkStage || 0).toBe(0);
    expect(logged(s, /protected by Mist/)).toBe(true);
  });

  it('FIXED: Focus Energy quadruples the crit chance (Gen 1 bug divided it by 4)', async () => {
    const base = SPECIES[NORMAL].baseStats.spd;
    const normal = critChance({ baseSpeed: base });
    const pumped = critChance({ baseSpeed: base, focusEnergy: true });
    expect(pumped).toBeCloseTo(Math.min(0.996, normal * 4), 10);
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    await pAtk(s, move('focus_energy'));
    expect(s.playerVolatiles.focusEnergy).toBe(true);
    rng([0, normal * 2, 0.999]); // above the normal (and the bugged /4) chance, below x4
    await pAtk(s, custom());
    expect(logged(s, /critical hit/)).toBe(true);
  });
});

// =============================================================================================
describe('parity: switching', () => {
  it('switching resets stages and volatiles, costs the turn, and the foe attacks the newcomer', async () => {
    const s = await battle({
      player: mon(NORMAL),
      bench: [mon(FIRE)],
      foe: mon(NORMAL, { moves: [custom({ power: 40 })] }),
    });
    const first = s.playerCreature;
    first.atkStage = 4;
    Object.assign(s.playerVolatiles, { confused: 3, leechSeed: true, substituteHp: 20, disabledTurns: 2, disabledMoveIndex: 0 });
    s.enemyVolatiles.confused = 2;
    await s.switchCreature(1);
    await settle(s);
    expect(s.playerCreature).toBe(s.party[1]);
    expect(first.atkStage).toBe(0);
    expect(s.playerVolatiles).toMatchObject({ confused: 0, leechSeed: false, substituteHp: 0, disabledTurns: 0 });
    expect(s.party[1].hp).toBeLessThan(200);
    expect(s.turnCount).toBe(1);
    // The foe's own volatiles are untouched: still confused, one counter turn used on its attack.
    expect(s.enemyVolatiles.confused).toBe(1);
  });

  it('cannot switch to a fainted creature or to the active one', async () => {
    const s = await battle({ player: mon(NORMAL), bench: [mon(FIRE, { hp: 0 })], foe: mon(NORMAL) });
    await s.switchCreature(1);
    await s.switchCreature(0);
    expect(s.playerCreature).toBe(s.party[0]);
    expect(s.turnCount).toBe(0);
  });

  it('DEVIATION: a non-FIGHT action (switch, item, run) abandons a Bide/Thrash/charge lock', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    await pAtk(s, move('tm_bide'));
    expect(s.playerVolatiles.bideMove).toBeTruthy();
    s._beginNonMoveTurn();
    expect(s.playerVolatiles.bideMove).toBe(null);
  });
});

// =============================================================================================
describe('parity: turn order', () => {
  it('Quick Attack (+1) goes first even when slower', async () => {
    const s = await battle({
      player: mon(NORMAL, { spd: 10, moves: [move('quick_attack')] }),
      foe: mon(NORMAL, { spd: 200, hp: 999, maxHp: 999 }),
    });
    await turn(s, 0);
    expect(logIndex(s, /used Quick Attack/)).toBeLessThan(logIndex(s, /^Wild .* used Test Move/));
  });

  it('Counter (-1) goes last even when faster', async () => {
    const s = await battle({
      player: mon(NORMAL, { spd: 200, moves: [move('counter')] }),
      foe: mon(NORMAL, { spd: 10, hp: 999, maxHp: 999 }),
    });
    await turn(s, 0);
    expect(logIndex(s, /^Wild .* used Test Move/)).toBeLessThan(logIndex(s, /used Counter/));
    expect(s.wildCreature.hp).toBeLessThan(999); // and it countered that hit
  });

  it('the faster creature moves first', async () => {
    const s = await battle({ player: mon(NORMAL, { spd: 101 }), foe: mon(NORMAL, { spd: 100, hp: 999, maxHp: 999 }) });
    await turn(s, 0);
    expect(logIndex(s, /^(?!Wild).* used Test Move/)).toBeLessThan(logIndex(s, /^Wild .* used Test Move/));
  });

  it.each([
    [0.49, 'player'],
    [0.5, 'foe'],
  ])('a Speed tie is a coin flip (rng %f -> %s first)', async (roll, first) => {
    const s = await battle({ player: mon(NORMAL, { spd: 100 }), foe: mon(NORMAL, { spd: 100, hp: 999, maxHp: 999 }) });
    rng([roll]);
    await turn(s, 0);
    const p = logIndex(s, /^(?!Wild).* used Test Move/);
    const e = logIndex(s, /^Wild .* used Test Move/);
    expect(first === 'player' ? p < e : e < p).toBe(true);
  });
});

// =============================================================================================
describe('parity: running and catching', () => {
  it('no running from a trainer battle (the turn is not used)', async () => {
    const foe = mon(NORMAL);
    const s = await battle({ player: mon(NORMAL), foe, trainer: trainerOf(foe) });
    await s.tryRun();
    expect(logged(s, /no running/i)).toBe(true);
    expect(s.turnCount).toBe(0);
  });

  it('at least as fast: always escapes without a roll', async () => {
    const s = await battle({ player: mon(NORMAL, { spd: 100 }), foe: mon(NORMAL, { spd: 100 }) });
    await s.tryRun();
    expect(rngDraws).toBe(0);
    expect(s.ends.map((e) => e.outcome)).toEqual(['ran']);
  });

  it.each([
    [61, true],
    [62, false],
  ])('slower: escapes when floor(rng*256) < Speed*32/(foe Speed/4) + 30*attempts (roll %i -> %s)', async (r256, escapes) => {
    // 50 * 32 / floor(200 / 4) + 30 * 1 = 62
    const s = await battle({ player: mon(NORMAL, { spd: 50 }), foe: mon(NORMAL, { spd: 200, moves: [move('splash')] }) });
    rng([(r256 + 0.5) / 256]);
    await s.tryRun();
    await settle(s);
    expect(s.ends.length === 1).toBe(escapes);
    if (!escapes) expect(logged(s, /Can't escape/)).toBe(true);
  });

  it('DEVIATION: the third escape attempt always succeeds', async () => {
    const s = await battle({ player: mon(NORMAL, { spd: 1 }), foe: mon(NORMAL, { spd: 255 }) });
    s.escapeAttempts = 2;
    await s.tryRun();
    expect(s.ends.map((e) => e.outcome)).toEqual(['ran']);
  });

  it('a Master Ball always catches; trainer creatures cannot be caught', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    await s.throwJoeball('master_joeball');
    await settle(s);
    expect(s.ends.map((e) => e.outcome)).toEqual(['caught']);
    const foe = mon(NORMAL);
    const t = await battle({ player: mon(NORMAL), foe, trainer: trainerOf(foe) });
    await t.throwJoeball('joeball');
    expect(logged(t, /can't catch/i)).toBe(true);
    expect(t.ends).toEqual([]);
  });

  it('a Poké Ball throw follows the Gen 1 capture routine (calcCatch) draw for draw', async () => {
    const foe = mon(NORMAL, { hp: 40, status: 'paralyze', moves: [move('splash')] });
    const s = await battle({ player: mon(NORMAL), foe });
    const draws = [0.3, 0.9];
    const sp = SPECIES[foe.speciesId];
    let i = 0;
    const expected = calcCatch(
      { ballId: 'joeball', catchMult: 1, catchRate: sp.catchRate, status: 'paralyze', hp: 40, maxHp: 200 },
      () => draws[i++]
    );
    rng(draws);
    await s.throwJoeball('joeball');
    await settle(s);
    expect(s.ends.length === 1 && s.ends[0].outcome === 'caught').toBe(expected.caught);
    if (!expected.caught) expect(s.log.filter((t) => /^Wobble/.test(t))).toHaveLength(expected.wobbles);
  });
});

// =============================================================================================
describe('parity: Thrash, Rage, Disable, Conversion', () => {
  it('Thrash locks in for 2-3 turns, then the user becomes confused from fatigue', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    const thrash = move('thrash');
    rng([0]); // 1 extra turn -> 2 in total
    await pAtk(s, thrash);
    expect(s.playerVolatiles.rampageTurns).toBe(1);
    rng([0, 0.999, 0.999, 0.999]); // accuracy, crit, roll, fatigue duration
    await pAtk(s, thrash, true);
    expect(s.playerVolatiles.rampageMove).toBe(null);
    expect(s.playerVolatiles.confused).toBe(5);
    expect(logged(s, /confused due to fatigue/)).toBe(true);
  });

  it('Rage: once used, every hit taken raises Attack by one stage', async () => {
    const s = await battle({ player: mon(NORMAL, { hp: 999, maxHp: 999 }), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    await pAtk(s, move('rage'));
    expect(s.playerVolatiles.rageActive).toBe(true);
    await eAtk(s, custom());
    await eAtk(s, custom());
    expect(s.playerCreature.atkStage).toBe(2);
    expect(logged(s, /RAGE is building/)).toBe(true);
  });

  it('DEVIATION: Disable lasts 2-5 turns (Gen 1: 1-8); the disabled move cannot be chosen', async () => {
    for (const [roll, turns] of [[0, 2], [0.999, 5]]) {
      const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { moves: [custom(), move('growl')] }) });
      rng([0, 0, roll]); // accuracy, which move, duration
      await pAtk(s, move('disable', { accuracy: 100 }));
      expect(s.enemyVolatiles.disabledTurns).toBe(turns);
      expect(s.enemyVolatiles.disabledMoveIndex).toBe(0);
    }
    const s = await battle({ player: mon(NORMAL, { moves: [custom(), move('growl')] }), foe: mon(NORMAL) });
    Object.assign(s.playerVolatiles, { disabledTurns: 3, disabledMoveIndex: 0 });
    await s.executeMove(0);
    expect(logged(s, /is disabled/)).toBe(true);
    expect(s.turnCount).toBe(0);
  });

  it('Conversion changes the user\'s types to the foe\'s for the rest of the battle only', async () => {
    const me = mon(NORMAL);
    const s = await battle({ player: me, foe: mon(WATER_FLYING) });
    await pAtk(s, move('conversion'));
    expect(s._getEntityTypes(me).sort()).toEqual(['Flying', 'Water']);
    s.setActive(false);
    expect(s._getEntityTypes(me)).toEqual(typesOf(NORMAL));
  });
});

// =============================================================================================
describe('parity: badge boosts', () => {
  it('each badge boosts one player stat by 9/8 (Boulder ATK, Thunder DEF, Soul SPD, Volcano SPC); never the foe', async () => {
    const s = await battle({
      player: mon(NORMAL),
      foe: mon(NORMAL),
      badges: ['boulder_badge', 'thunder_badge', 'soul_badge', 'volcano_badge'],
    });
    const me = s.playerCreature;
    expect([s._effectiveAtk(me), s._effectiveDef(me), s._effectiveSpd(me), s._effectiveSpAtk(me), s._effectiveSpDef(me)]).toEqual([112, 112, 112, 112, 112]);
    expect(s._effectiveAtk(s.wildCreature)).toBe(100);
  });

  it('DEVIATION: the boost is applied exactly once, after stages (no Gen 1 re-stacking glitch)', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL), badges: ['boulder_badge'] });
    await pAtk(s, move('swords_dance'));
    await pAtk(s, move('swords_dance'));
    expect(s.playerCreature.atkStage).toBe(4);
    expect(s._effectiveAtk(s.playerCreature)).toBe(337); // floor(floor(100 * 3) * 9/8)
  });
});

// =============================================================================================
describe('regressions fixed in earlier review passes (commit f82d74b)', () => {
  it('wild double KO with no one left standing is a blackout, not a win', async () => {
    const s = await battle({ player: mon(NORMAL, { moves: [move('explosion')] }), foe: mon(NORMAL, { hp: 1, moves: [move('splash')] }) });
    await turn(s, 0);
    expect(s.ends.map((e) => e.outcome)).toEqual(['blackout']);
  });

  it('the foe\'s planned move priority counts (a slower foe\'s Quick Attack goes first)', async () => {
    const s = await battle({ player: mon(NORMAL, { spd: 200, hp: 999, maxHp: 999 }), foe: mon(NORMAL, { spd: 10, hp: 999, maxHp: 999, moves: [move('quick_attack')] }) });
    await turn(s, 0);
    expect(logIndex(s, /^Wild .* used Quick Attack/)).toBeLessThan(logIndex(s, /used Test Move/));
  });

  it('after a faint the player picks the replacement (not just the next healthy slot)', async () => {
    const s = await battle({
      player: mon(NORMAL, { hp: 1 }),
      bench: [mon(FIRE), mon(WATER)],
      foe: mon(NORMAL, { spd: 200, moves: [custom({ power: 80 })] }),
    });
    s.onStateUpdate = (ui) => {
      s.ui = ui;
      if (ui?.shiftPrompt?.forced) queueMicrotask(() => s.respondShiftPrompt(2));
    };
    await turn(s, 0);
    expect(s.playerCreature).toBe(s.party[2]);
    expect(s.ends).toEqual([]);
  });

  it('Metronome calling Bide locks Bide in like a normal use', async () => {
    const pool = getMetronomePool();
    const idx = pool.findIndex((m) => m.bide || m.id === 'tm_bide');
    expect(idx).toBeGreaterThanOrEqual(0);
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    rng([(idx + 0.5) / pool.length]);
    await pAtk(s, move('metronome'));
    expect(s.playerVolatiles.bideMove).toBeTruthy();
    expect(s.playerVolatiles.bideTurns).toBe(2);
  });

  it('the Poké Doll calms the Tower ghost (calmed_doll), and is an escape item elsewhere', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(GHOST) });
    s.battleMeta = { staticId: 'tower_marowak' };
    await s.useItemInBattle('poke_doll', 0);
    await settle(s);
    expect(s.ends.map((e) => e.outcome)).toEqual(['calmed_doll']);
    const w = await battle({ player: mon(NORMAL), foe: mon(NORMAL) });
    await w.useItemInBattle('poke_doll', 0);
    await settle(w);
    expect(w.ends.map((e) => e.outcome)).toEqual(['ran']);
  });
});

// =============================================================================================
describe('trainer AI in battle (see docs/TRAINER_AI.md)', () => {
  const gymBattle = async (foeOver = {}) => {
    const foe = mon(NORMAL, { hp: 20, maxHp: 100, ...foeOver });
    const trainer = { ...trainerOf(foe), id: 'gym_parity', isGymLeader: true };
    return battle({ player: mon(NORMAL, { moves: [move('splash')] }), foe, trainer });
  };

  it('a gym leader below 30% HP spends its turn on a Super Potion, once per battle', async () => {
    const s = await gymBattle();
    await turn(s, 0);
    expect(logged(s, /used Super Potion/)).toBe(true);
    expect(s.wildCreature.hp).toBe(88); // 20 + 68
    expect(s.playerCreature.hp).toBe(200); // no attack that turn
    s.wildCreature.hp = 20;
    s.log.length = 0;
    await turn(s, 0);
    expect(logged(s, /used Super Potion/)).toBe(false);
    expect(s.playerCreature.hp).toBeLessThan(200);
  });

  it('a recharging foe recharges instead of using an item', async () => {
    const s = await gymBattle();
    s.enemyVolatiles.recharge = true;
    await turn(s, 0);
    expect(logged(s, /must recharge/)).toBe(true);
    expect(s.wildCreature.hp).toBe(20);
  });

  it('a gym leader cures sleep with a Full Heal (and snaps out of confusion)', async () => {
    const s = await gymBattle({ hp: 90, status: 'sleep', statusTurns: 5 });
    s.enemyVolatiles.confused = 3;
    await turn(s, 0);
    expect(logged(s, /used Full Heal/)).toBe(true);
    expect(s.wildCreature.status).toBe(null);
    expect(s.enemyVolatiles.confused).toBe(0);
  });
});

// =============================================================================================
describe('parity: state machine around a turn', () => {
  it('input is accepted only while CHOOSING', async () => {
    const s = await battle({ player: mon(NORMAL), foe: mon(NORMAL, { hp: 999, maxHp: 999 }) });
    expect(s.turnPhase).toBe(TURN_PHASE.CHOOSING);
    const p = s.executeMove(0);
    expect(s.busy).toBe(true);
    await s.executeMove(0); // ignored while resolving
    await p;
    await settle(s);
    expect(s.turnCount).toBe(1);
    expect(s.turnPhase).toBe(TURN_PHASE.CHOOSING);
  });
});
