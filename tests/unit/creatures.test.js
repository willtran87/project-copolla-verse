import { describe, it, expect } from 'vitest';
import {
  SPECIES,
  SPECIES_LIST,
  STARTER_IDS,
  TM_MOVES,
  NATURES,
  computeStats,
  xpForNextLevel,
  createCreatureInstance,
  ensureCreatureFields,
  awardCreatureXp,
  applyRareCandy,
  buildMovesForLevel,
  teachMove,
  evolveCreature,
  healCreature,
} from '../../src/data/creatures.js';
import { TYPES } from '../../src/data/types.js';

const STAT_KEYS = ['hp', 'atk', 'def', 'spAtk', 'spDef', 'spd'];
const COMPUTED_KEYS = ['maxHp', 'atk', 'def', 'spAtk', 'spDef', 'spd'];
const CATEGORIES = new Set(['physical', 'special', 'status']);
const ALL_IDS = Object.keys(SPECIES);

/** Sum of per-level XP thresholds to go from `from` to `to`. */
function xpBetween(from, to) {
  let total = 0;
  for (let l = from; l < to; l += 1) total += xpForNextLevel(l);
  return total;
}

function validateMove(m, where) {
  expect(typeof m.id, `${where} id`).toBe('string');
  expect(m.id.length, `${where} id`).toBeGreaterThan(0);
  expect(typeof m.name, `${where} name`).toBe('string');
  expect(TYPES, `${where} type ${m.type}`).toContain(m.type);
  expect(CATEGORIES.has(m.category), `${where} category ${m.category}`).toBe(true);
  expect(Number.isInteger(m.maxPp) && m.maxPp > 0, `${where} maxPp ${m.maxPp}`).toBe(true);
  expect(m.power ?? 0, `${where} power`).toBeGreaterThanOrEqual(0);
  if (m.accuracy !== undefined && m.accuracy !== null) {
    expect(m.accuracy, `${where} accuracy`).toBeGreaterThan(0);
    expect(m.accuracy, `${where} accuracy`).toBeLessThanOrEqual(100);
  }
}

describe('species data integrity', () => {
  it('has a non-trivial roster sorted by dex number', () => {
    expect(ALL_IDS.length).toBeGreaterThanOrEqual(151);
    const nums = SPECIES_LIST.map((s) => Number(s.number));
    expect(nums).toEqual([...nums].sort((a, b) => a - b));
  });

  it('dex numbers are unique', () => {
    const seen = new Map();
    const dupes = [];
    for (const sp of SPECIES_LIST) {
      if (seen.has(sp.number)) dupes.push(`${sp.number}: ${seen.get(sp.number)} / ${sp.id}`);
      seen.set(sp.number, sp.id);
    }
    expect(dupes).toEqual([]);
  });

  it.each(ALL_IDS)('%s has valid identity, types and base stats', (id) => {
    const sp = SPECIES[id];
    expect(sp.id).toBe(id);
    expect(typeof sp.name).toBe('string');
    expect(sp.name.length).toBeGreaterThan(0);
    expect(Array.isArray(sp.types)).toBe(true);
    expect(sp.types.length).toBeGreaterThanOrEqual(1);
    expect(sp.types.length).toBeLessThanOrEqual(2);
    for (const t of sp.types) expect(TYPES).toContain(t);
    expect(sp.type).toBe(sp.types[0]);
    for (const k of STAT_KEYS) {
      const v = sp.baseStats?.[k];
      expect(Number.isInteger(v) && v > 0 && v <= 255, `${k}=${v}`).toBe(true);
    }
    expect(sp.catchRate).toBeGreaterThan(0);
    expect(sp.catchRate).toBeLessThanOrEqual(255);
  });

  it.each(ALL_IDS)('%s moves and learnset are well-formed', (id) => {
    const sp = SPECIES[id];
    const start = sp.startMoves?.length ? sp.startMoves : sp.moves;
    expect(Array.isArray(start) && start.length > 0).toBe(true);
    start.forEach((m, i) => validateMove(m, `${id}.start[${i}]`));
    for (const [i, e] of (sp.learnset || []).entries()) {
      expect(Number.isInteger(e.level) && e.level >= 1 && e.level <= 100, `${id} learnset[${i}].level`).toBe(true);
      validateMove(e.move, `${id}.learnset[${i}]`);
    }
  });

  it('evolution targets exist', () => {
    const broken = [];
    for (const sp of SPECIES_LIST) {
      if (sp.evolvesTo && !SPECIES[sp.evolvesTo.speciesId]) broken.push(`${sp.id} -> ${sp.evolvesTo.speciesId}`);
      for (const e of sp.evolutions || []) {
        if (!SPECIES[e.speciesId]) broken.push(`${sp.id} -> ${e.speciesId}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('a move id means the same move (type/power/category) everywhere it appears in species data', () => {
    // There is no standalone move table; each species embeds move objects. Treat the first
    // occurrence of an id as canonical and flag any species that disagrees with it.
    const canon = new Map();
    const conflicts = [];
    for (const sp of SPECIES_LIST) {
      const all = [...(sp.startMoves || sp.moves || []), ...(sp.learnset || []).map((e) => e.move)];
      for (const m of all) {
        const sig = `${m.type}/${m.power ?? 0}/${m.category}`;
        const prev = canon.get(m.id);
        if (!prev) canon.set(m.id, { sig, from: sp.id });
        else if (prev.sig !== sig) conflicts.push(`${m.id}: ${prev.from}=${prev.sig} vs ${sp.id}=${sig}`);
      }
    }
    expect(conflicts).toEqual([]);
  });

  it('starters exist', () => {
    for (const id of STARTER_IDS) expect(SPECIES[id], id).toBeDefined();
  });

  it('TM moves are well-formed', () => {
    for (const [key, tm] of Object.entries(TM_MOVES)) {
      expect(tm.tmId).toBe(key);
      validateMove(tm.move, key);
    }
  });
});

describe('computeStats', () => {
  it('is deterministic', () => {
    expect(computeStats('bulbajoe', 37, 'adamant')).toEqual(computeStats('bulbajoe', 37, 'adamant'));
  });

  it('matches the HP / stat formula', () => {
    const b = SPECIES.bulbajoe.baseStats;
    const s = computeStats('bulbajoe', 50, 'stoic');
    expect(s.maxHp).toBe(Math.floor((b.hp * 2 * 50) / 100) + 50 + 10);
    expect(s.atk).toBe(Math.floor((b.atk * 2 * 50) / 100) + 5);
    const s100 = computeStats('bulbajoe', 100, 'stoic');
    expect(s100.maxHp).toBe(2 * b.hp + 110);
    expect(s100.spd).toBe(2 * b.spd + 5);
  });

  it.each(ALL_IDS)('%s stats are positive and non-decreasing over levels 1..100', (id) => {
    let prev = null;
    for (let lvl = 1; lvl <= 100; lvl += 1) {
      const s = computeStats(id, lvl);
      for (const k of COMPUTED_KEYS) {
        expect(Number.isInteger(s[k]) && s[k] >= 1).toBe(true);
        if (prev) expect(s[k]).toBeGreaterThanOrEqual(prev[k]);
      }
      if (prev) expect(s.maxHp).toBeGreaterThan(prev.maxHp);
      prev = s;
    }
  });

  it('natures apply +10% / -10%', () => {
    const neutral = computeStats('pyrojoe', 50, 'stoic');
    const adamant = computeStats('pyrojoe', 50, NATURES.adamant);
    expect(adamant.atk).toBe(Math.round(neutral.atk * 1.1));
    expect(adamant.spAtk).toBe(Math.round(neutral.spAtk * 0.9));
    expect(adamant.def).toBe(neutral.def);
    expect(adamant.maxHp).toBe(neutral.maxHp);
  });

  it('unknown nature falls back to neutral', () => {
    expect(computeStats('pyrojoe', 30, 'nonsense')).toEqual(computeStats('pyrojoe', 30, 'stoic'));
  });

  it('vitamins add flat bonuses capped at 10 uses', () => {
    const base = computeStats('aquajoe', 30, 'stoic');
    const vit = computeStats('aquajoe', 30, 'stoic', { hp: 2, atk: 1, sp: 3, spd: 50 });
    expect(vit.maxHp).toBe(base.maxHp + 8);
    expect(vit.atk).toBe(base.atk + 3);
    expect(vit.spAtk).toBe(base.spAtk + 9);
    expect(vit.spDef).toBe(base.spDef + 9);
    expect(vit.spd).toBe(base.spd + 30);
    expect(vit.def).toBe(base.def);
  });

  it('clamps bad levels to 1 and throws for unknown species', () => {
    expect(computeStats('bulbajoe', 0)).toEqual(computeStats('bulbajoe', 1));
    expect(computeStats('bulbajoe', 'x')).toEqual(computeStats('bulbajoe', 1));
    expect(() => computeStats('missingno', 5)).toThrow(/Unknown speciesId/);
  });
});

describe('experience curve', () => {
  it('per-level XP is >= 15, non-decreasing, and Infinity at 100', () => {
    let prev = 0;
    for (let l = 1; l < 100; l += 1) {
      const xp = xpForNextLevel(l);
      expect(Number.isFinite(xp)).toBe(true);
      expect(xp).toBeGreaterThanOrEqual(15);
      expect(xp).toBeGreaterThanOrEqual(prev);
      prev = xp;
    }
    expect(xpForNextLevel(100)).toBe(Infinity);
    expect(xpForNextLevel(0)).toBe(xpForNextLevel(1));
  });

  it('cumulative XP from 1 to 100 follows the medium-fast cube curve', () => {
    // Levels 2+ cost (l+1)^3 - l^3; level 1 is floored to 15 instead of 7.
    expect(xpBetween(1, 100)).toBe(100 ** 3 - 2 ** 3 + 15);
  });

  it.each([
    [5, 6],
    [5, 16],
    [12, 50],
    [1, 100],
  ])('awarding exactly the XP for %i -> %i lands on that level with 0 carry', (from, to) => {
    const c = createCreatureInstance('bulbajoe', from);
    const r = awardCreatureXp(c, xpBetween(from, to));
    expect(c.level).toBe(to);
    expect(c.xp).toBe(0);
    expect(r.levelsGained).toBe(to - from);
    expect(r.leveledUp).toBe(true);
  });

  it('one XP short stops a level early with the remainder carried', () => {
    const c = createCreatureInstance('pyrojoe', 10);
    awardCreatureXp(c, xpBetween(10, 20) - 1);
    expect(c.level).toBe(19);
    expect(c.xp).toBe(xpForNextLevel(19) - 1);
    expect(c.nextXp).toBe(xpForNextLevel(19));
  });

  it('caps at level 100 and zeroes XP', () => {
    const c = createCreatureInstance('aquajoe', 95);
    awardCreatureXp(c, 1e9);
    expect(c.level).toBe(100);
    expect(c.xp).toBe(0);
    expect(c.nextXp).toBe(Infinity);
  });

  it('level-up stats match computeStats for the new level', () => {
    const c = createCreatureInstance('bulbajoe', 10);
    awardCreatureXp(c, xpBetween(10, 25));
    const expected = computeStats('bulbajoe', 25, c.nature);
    for (const k of COMPUTED_KEYS) expect(c[k], k).toBe(expected[k]);
    expect(c.hp).toBeLessThanOrEqual(c.maxHp);
  });

  it('rare candy raises exactly one level and stops at 100', () => {
    const c = createCreatureInstance('bulbajoe', 30);
    expect(applyRareCandy(c).levelsGained).toBe(1);
    expect(c.level).toBe(31);
    const top = createCreatureInstance('bulbajoe', 100);
    expect(applyRareCandy(top).leveledUp).toBe(false);
    expect(top.level).toBe(100);
  });
});

describe('createCreatureInstance', () => {
  it.each(ALL_IDS)('%s produces valid instances at levels 1, 5, 50, 100', (id) => {
    for (const lvl of [1, 5, 50, 100]) {
      const c = createCreatureInstance(id, lvl);
      expect(c.speciesId).toBe(id);
      expect(c.level).toBe(lvl);
      expect(c.hp).toBe(c.maxHp);
      expect(c.hp).toBeGreaterThan(0);
      expect(NATURES[c.nature]).toBeDefined();
      expect(c.types).toEqual(SPECIES[id].types);
      expect(c.moves.length).toBeGreaterThanOrEqual(1);
      expect(c.moves.length).toBeLessThanOrEqual(4);
      expect(new Set(c.moves.map((m) => m.id)).size).toBe(c.moves.length);
      for (const m of c.moves) {
        expect(m.pp).toBeLessThanOrEqual(m.maxPp);
        expect(m.pp).toBeGreaterThan(0);
      }
      expect(c.status).toBeNull();
      expect(c.nextXp).toBe(xpForNextLevel(lvl));
    }
  });

  it('returns move copies, not shared species objects', () => {
    const a = createCreatureInstance('bulbajoe', 5);
    const b = createCreatureInstance('bulbajoe', 5);
    a.moves[0].pp = 0;
    expect(b.moves[0].pp).toBe(b.moves[0].maxPp);
    expect(SPECIES.bulbajoe.startMoves[0].pp).toBeUndefined();
  });

  it('throws for unknown species', () => {
    expect(() => createCreatureInstance('missingno', 5)).toThrow();
  });
});

describe('creature helpers', () => {
  it('ensureCreatureFields clamps hp and pp and fills defaults', () => {
    const c = createCreatureInstance('bulbajoe', 10);
    c.hp = c.maxHp + 50;
    c.moves[0].pp = 999;
    delete c.atkStage;
    c.nickname = '   averyveryverylongname   ';
    ensureCreatureFields(c);
    expect(c.hp).toBe(c.maxHp);
    expect(c.moves[0].pp).toBe(c.moves[0].maxPp);
    expect(c.atkStage).toBe(0);
    expect(c.nickname).toBe('averyveryver');
  });

  it('ensureCreatureFields is idempotent', () => {
    const c = createCreatureInstance('pyrojoe', 22);
    const once = JSON.parse(JSON.stringify(ensureCreatureFields(c)));
    expect(JSON.parse(JSON.stringify(ensureCreatureFields(c)))).toEqual(once);
  });

  it('buildMovesForLevel keeps at most the 4 most recent moves', () => {
    for (const id of ALL_IDS) {
      const moves = buildMovesForLevel(id, 100);
      expect(moves.length).toBeLessThanOrEqual(4);
    }
    expect(buildMovesForLevel('missingno', 5)).toEqual([]);
  });

  it('teachMove appends, rejects duplicates, and replaces by index when full', () => {
    const c = createCreatureInstance('bulbajoe', 5);
    c.moves = c.moves.slice(0, 1);
    const tm = TM_MOVES.tm50_substitute;
    expect(teachMove(c, tm).learned).toBe(true);
    expect(teachMove(c, tm).reason).toBe('already_known');
    while (c.moves.length < 4) c.moves.push({ id: `filler_${c.moves.length}`, maxPp: 5, pp: 5 });
    const other = Object.values(TM_MOVES).find((t) => t.move.id !== tm.move.id);
    expect(teachMove(c, other).reason).toBe('full');
    const r = teachMove(c, other, 3);
    expect(r.learned).toBe(true);
    expect(c.moves[3].id).toBe(other.move.id);
    expect(c.moves[3].pp).toBe(c.moves[3].maxPp);
  });

  it('evolveCreature switches species and recomputes stats', () => {
    const pre = SPECIES_LIST.find((s) => s.evolvesTo && SPECIES[s.evolvesTo.speciesId]);
    const c = createCreatureInstance(pre.id, 40);
    const out = evolveCreature(c);
    expect(out.speciesId).toBe(pre.evolvesTo.speciesId);
    const expected = computeStats(out.speciesId, 40, c.nature);
    for (const k of COMPUTED_KEYS) expect(out[k], k).toBe(expected[k]);
    expect(out.hp).toBeLessThanOrEqual(out.maxHp);
  });

  it('healCreature restores hp, pp, status and stages', () => {
    const c = createCreatureInstance('aquajoe', 20);
    c.hp = 1;
    c.status = 'poison';
    c.atkStage = -3;
    c.moves.forEach((m) => {
      m.pp = 0;
    });
    healCreature(c);
    expect(c.hp).toBe(c.maxHp);
    expect(c.status).toBeNull();
    expect(c.atkStage).toBe(0);
    expect(c.moves.every((m) => m.pp === m.maxPp)).toBe(true);
  });
});
