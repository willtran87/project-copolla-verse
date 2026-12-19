// Pure battle formulas (src/battle/battleMath.js). Randomness is injected via `rng`, so every
// case here is deterministic.
import { describe, it, expect } from 'vitest';
import {
  GEN1_ACC_STAGE_TABLE,
  MAX_DAMAGE_ROLL,
  MIN_DAMAGE_ROLL,
  accStageMult,
  ballKind,
  calcCatch,
  calcHitDamage,
  confusionSelfDamage,
  critChance,
  damageRoll,
  effectiveStat,
  fixedDamageKind,
  fixedMoveDamage,
  levelTerm,
  netAccuracy,
  rollAccuracy,
  rollCrit,
  rollEscape,
  rollMultiHitCount,
  stabMultiplier,
  stageMult,
  typeEffectiveness,
} from '../../src/battle/battleMath.js';

const ALMOST_ONE = 0.999999;

/** rng returning the given values in order; throws if called more often than expected. */
function seq(...values) {
  let i = 0;
  const rng = () => {
    if (i >= values.length) throw new Error(`rng called ${i + 1} times, expected ${values.length}`);
    return values[i++];
  };
  rng.calls = () => i;
  return rng;
}
const never = () => {
  throw new Error('rng should not be called');
};

/** Seeded PRNG (mulberry32) for statistical checks. */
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

const mon = (over = {}) => ({
  level: 50,
  atk: 100,
  def: 100,
  spAtk: 100,
  spDef: 100,
  spd: 100,
  atkStage: 0,
  defStage: 0,
  spAtkStage: 0,
  spDefStage: 0,
  spdStage: 0,
  status: null,
  ...over,
});

describe('stageMult', () => {
  // pokered StatModifierRatios: 25/100, 28/100, 33/100, 40/100, 50/100, 66/100, 1, 15/10, ...
  it.each([
    [-6, 0.25],
    [-5, 0.28],
    [-4, 0.33],
    [-3, 0.4],
    [-2, 0.5],
    [-1, 0.66],
    [0, 1],
    [1, 1.5],
    [2, 2],
    [3, 2.5],
    [4, 3],
    [5, 3.5],
    [6, 4],
  ])('stage %i -> x%f', (stage, mult) => {
    expect(stageMult(stage)).toBeCloseTo(mult, 10);
  });

  it.each([
    [9, 4],
    [-9, 0.25],
    [undefined, 1],
    [null, 1],
    [NaN, 1],
  ])('clamps / defaults (%s -> %f)', (stage, mult) => {
    expect(stageMult(stage)).toBe(mult);
  });
});

describe('accStageMult', () => {
  it('follows the pokered table for -6..+6', () => {
    for (let s = -6; s <= 6; s += 1) expect(accStageMult(s)).toBe(GEN1_ACC_STAGE_TABLE[s + 6]);
    expect(accStageMult(-6)).toBe(0.25);
    expect(accStageMult(0)).toBe(1);
    expect(accStageMult(6)).toBe(4);
  });

  it('rounds and clamps', () => {
    expect(accStageMult(0.6)).toBe(1.5);
    expect(accStageMult(12)).toBe(4);
    expect(accStageMult(-12)).toBe(0.25);
    expect(accStageMult(undefined)).toBe(1);
  });
});

describe('effectiveStat', () => {
  it.each([
    ['atk', { atkStage: 2 }, 200],
    ['def', { defStage: -2 }, 50],
    ['spAtk', { spAtkStage: 6 }, 400],
    ['spDef', { spDefStage: -6 }, 25],
    ['spd', { spdStage: 1 }, 150],
  ])('%s uses its own stage', (key, over, expected) => {
    expect(effectiveStat(mon(over), key)).toBe(expected);
  });

  it('a numeric override (crits pass 0) replaces the stage; null keeps it', () => {
    const c = mon({ atkStage: -6, defStage: 6 });
    expect(effectiveStat(c, 'atk', 0)).toBe(100);
    expect(effectiveStat(c, 'def', 0)).toBe(100);
    expect(effectiveStat(c, 'atk', null)).toBe(25);
    expect(effectiveStat(c, 'def', undefined)).toBe(400);
  });

  it('burn halves Attack only; paralysis quarters Speed only', () => {
    const burned = mon({ status: 'burn' });
    expect(effectiveStat(burned, 'atk')).toBe(50);
    expect(effectiveStat(burned, 'spAtk')).toBe(100);
    const para = mon({ status: 'paralyze' });
    expect(effectiveStat(para, 'spd')).toBe(25);
    expect(effectiveStat(para, 'atk')).toBe(100);
  });

  it('missing stats fall back (special -> atk/def, others -> 50)', () => {
    expect(effectiveStat({ atk: 77 }, 'spAtk')).toBe(77);
    expect(effectiveStat({ def: 66 }, 'spDef')).toBe(66);
    expect(effectiveStat({}, 'atk')).toBe(50);
    expect(effectiveStat({}, 'spd')).toBe(50);
  });

  it('applies the badge multiplier after the stage, flooring like Gen 1 (x9/8)', () => {
    expect(effectiveStat(mon(), 'atk', null, 1.125)).toBe(112); // floor(112.5)
    expect(effectiveStat(mon({ atkStage: -1 }), 'atk', null, 1.125)).toBe(74); // floor(floor(66) * 9/8)
  });

  it('floors every step and clamps to 1..999 (Gen 1 integer stats)', () => {
    expect(effectiveStat(mon({ atk: 101, atkStage: -1 }), 'atk')).toBe(66); // floor(66.66)
    expect(effectiveStat(mon({ atk: 101, status: 'burn' }), 'atk')).toBe(50);
    expect(effectiveStat(mon({ spd: 7, status: 'paralyze' }), 'spd')).toBe(1);
    expect(effectiveStat(mon({ atk: 400, atkStage: 6 }), 'atk')).toBe(999);
    expect(effectiveStat(mon({ def: 2, defStage: -6 }), 'def')).toBe(1);
  });

  it('rejects unknown stats', () => {
    expect(() => effectiveStat(mon(), 'luck')).toThrow(/unknown stat/);
  });
});

describe('type effectiveness and STAB', () => {
  it.each([
    ['Normal', ['Ghost'], 0],
    ['Electric', ['Water', 'Ground'], 0],
    ['Ground', ['Flying', 'Rock'], 0],
    ['Grass', ['Fire', 'Flying'], 0.25],
    ['Fire', ['Water', 'Rock'], 0.25],
    ['Normal', ['Rock'], 0.5],
    ['Water', ['Normal'], 1],
    ['Water', ['Fire'], 2],
    ['Ground', ['Fire', 'Rock'], 4],
    ['Ice', ['Grass', 'Flying'], 4],
  ])('%s vs %j -> x%f', (moveType, defTypes, mult) => {
    expect(typeEffectiveness(moveType, defTypes)).toBe(mult);
  });

  it('STAB is 1.5 only when the attacker shares the move type', () => {
    expect(stabMultiplier(['Fire', 'Flying'], 'Fire')).toBe(1.5);
    expect(stabMultiplier(['Fire', 'Flying'], 'Water')).toBe(1);
    expect(stabMultiplier(null, 'Fire')).toBe(1);
  });
});

describe('critical hits', () => {
  it.each([
    [{ baseSpeed: 100 }, 100 / 512],
    // Gen 1 high-crit moves: x8 (base/64), capped at 255/256.
    [{ baseSpeed: 50, highCrit: true }, 400 / 512],
    [{ baseSpeed: 100, highCrit: true }, 0.996], // 800/512, capped
    [{ baseSpeed: 60, highCrit: true }, 480 / 512],
    [{ baseSpeed: 100, focusEnergy: true }, 400 / 512],
    [{ baseSpeed: 100, highCrit: true, focusEnergy: true }, 0.996],
    [{ baseSpeed: 600 }, 0.996],
    [{ baseSpeed: 0 }, 50 / 512],
    [{}, 50 / 512],
  ])('critChance(%j) = %f', (args, expected) => {
    expect(critChance(args)).toBeCloseTo(expected, 10);
  });

  it('rollCrit compares one rng draw against the chance', () => {
    expect(rollCrit(0.25, seq(0.2499))).toBe(true);
    expect(rollCrit(0.25, seq(0.25))).toBe(false);
    expect(rollCrit(0, seq(0))).toBe(false);
  });
});

describe('damage roll and level term', () => {
  it.each([
    [0, 217 / 255],
    [0.5, (217 + 19) / 255],
    [ALMOST_ONE, 1],
  ])('rng %f -> %f', (r, expected) => {
    expect(damageRoll(seq(r))).toBeCloseTo(expected, 12);
  });

  it('always lands in [217/255, 1]', () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 2000; i += 1) {
      const r = damageRoll(rng);
      expect(r).toBeGreaterThanOrEqual(MIN_DAMAGE_ROLL);
      expect(r).toBeLessThanOrEqual(MAX_DAMAGE_ROLL);
      expect(Number.isInteger(Math.round(r * 255 * 1e6) / 1e6)).toBe(true);
    }
  });

  it.each([
    [1, false, 2],
    [1, true, 2],
    [5, false, 4],
    [50, false, 22],
    [50, true, 42],
    [100, false, 42],
    [100, true, 82],
  ])('levelTerm(%i, crit=%s) = %i', (level, crit, expected) => {
    expect(levelTerm(level, crit)).toBe(expected);
  });
});

describe('calcHitDamage', () => {
  const hit = (over = {}) =>
    calcHitDamage({ attacker: mon(), defender: mon(), power: 80, roll: 1, ...over });

  it('base formula: L50, 80 power, 100 vs 100, max roll = 37', () => {
    // floor(floor(22 * 80 * 100 / 100) / 50) + 2 = 35 + 2
    expect(hit()).toBe(37);
  });

  it('applies STAB, then type, then the roll, flooring each step', () => {
    expect(hit({ stab: 1.5 })).toBe(55);
    expect(hit({ stab: 1.5, eff: 2 })).toBe(110);
    expect(hit({ stab: 1.5, eff: 2, roll: MIN_DAMAGE_ROLL })).toBe(93);
    expect(hit({ eff: 4 })).toBe(148);
    expect(hit({ eff: 0.25 })).toBe(9);
    expect(hit({ eff: 0.5, roll: MIN_DAMAGE_ROLL })).toBe(15);
  });

  it('min/max roll bracket every result', () => {
    const lo = hit({ roll: MIN_DAMAGE_ROLL });
    const hi = hit({ roll: MAX_DAMAGE_ROLL });
    expect(lo).toBe(31);
    expect(hi).toBe(37);
    const rng = mulberry32(11);
    for (let i = 0; i < 500; i += 1) {
      const d = hit({ roll: undefined, rng });
      expect(d).toBeGreaterThanOrEqual(lo);
      expect(d).toBeLessThanOrEqual(hi);
    }
  });

  it('rolls itself from rng when no roll is given', () => {
    expect(hit({ roll: undefined, rng: seq(0) })).toBe(31);
    expect(hit({ roll: undefined, rng: seq(ALMOST_ONE) })).toBe(37);
  });

  it('never deals less than 1 (0/1 power, level 1, 0x type)', () => {
    const weak = mon({ level: 1, atk: 5 });
    const wall = mon({ def: 999 });
    expect(calcHitDamage({ attacker: weak, defender: wall, power: 0, roll: MIN_DAMAGE_ROLL })).toBe(1);
    expect(calcHitDamage({ attacker: weak, defender: wall, power: 1, roll: MIN_DAMAGE_ROLL })).toBe(1);
    expect(calcHitDamage({ attacker: weak, defender: wall, power: 1, roll: 1 })).toBe(2);
    // Immunity is handled by the caller before this is reached; the formula itself floors to 1.
    expect(hit({ eff: 0 })).toBe(1);
  });

  it('level 100 extremes', () => {
    const big = mon({ level: 100, atk: 999, atkStage: 6 });
    const paper = mon({ def: 1, defStage: -6 });
    // Atk 999 (stat cap), Def 1; scaled /4 -> 249 vs max(1, 0); base capped at 997, + 2.
    expect(calcHitDamage({ attacker: big, defender: paper, power: 250, roll: 1 })).toBe(999);
    // The 997 cap applies before STAB / type, so those can still exceed 999 (as in Gen 1).
    expect(calcHitDamage({ attacker: big, defender: paper, power: 250, stab: 1.5, eff: 2, roll: 1 })).toBe(2996); // floor(999*1.5)*2
    expect(calcHitDamage({ attacker: mon({ level: 100 }), defender: mon(), power: 100, roll: 1 })).toBe(86);
    expect(calcHitDamage({ attacker: mon({ level: 1 }), defender: mon(), power: 100, roll: 1 })).toBe(6);
  });

  it('stat stages at +/-6 scale attack and defense', () => {
    expect(hit({ attacker: mon({ atkStage: 6 }) })).toBe(142); // floor(22*80*400/100/50)+2
    expect(hit({ attacker: mon({ atkStage: -6 }) })).toBe(10);
    expect(hit({ defender: mon({ defStage: 6 }) })).toBe(10);
    expect(hit({ defender: mon({ defStage: -6 }) })).toBe(142);
  });

  it('special moves use spAtk/spDef and their stages', () => {
    const a = mon({ atkStage: -6, spAtkStage: 2 });
    const d = mon({ defStage: 6, spDefStage: 0 });
    expect(hit({ attacker: a, defender: d, isSpecial: true })).toBe(72);
    expect(hit({ attacker: a, defender: d, isSpecial: false })).toBe(4);
  });

  describe('crits', () => {
    it('double the level term', () => {
      // floor(floor(42*80*100/100)/50)+2 = 67+2
      expect(hit({ isCrit: true })).toBe(69);
    });

    it.each([
      ['negative attacker stage', { atkStage: -6 }, {}],
      ['positive defender stage', {}, { defStage: 6 }],
      ['both', { atkStage: -6 }, { defStage: 6 }],
      ['positive attacker stage too', { atkStage: 6 }, {}],
    ])('ignore stat stages (%s)', (_label, atkOver, defOver) => {
      const plainCrit = hit({ isCrit: true });
      expect(hit({ isCrit: true, attacker: mon(atkOver), defender: mon(defOver) })).toBe(plainCrit);
    });

    it('a crit beats a non-crit through -6 / +6 stages', () => {
      const a = mon({ atkStage: -6 });
      const d = mon({ defStage: 6 });
      expect(hit({ attacker: a, defender: d })).toBe(4);
      expect(hit({ attacker: a, defender: d, isCrit: true })).toBe(69);
    });

    it('ignore Reflect / Light Screen', () => {
      expect(hit({ screenUp: true })).toBe(19);
      expect(hit({ screenUp: true, isCrit: true })).toBe(69);
      expect(hit({ screenUp: true, isSpecial: true })).toBe(19);
    });

    it('still apply burn and badge boosts', () => {
      expect(hit({ isCrit: true, attacker: mon({ status: 'burn' }) })).toBe(35);
      expect(hit({ isCrit: true, atkBadgeMult: 1.125 })).toBe(77);
    });
  });

  it('screens double the defending stat on non-crits (Gen 1 Reflect / Light Screen)', () => {
    expect(hit({ screenUp: true })).toBe(19); // floor(floor(22*80*100/200)/50)+2
    const weak = mon({ level: 1, atk: 5 });
    expect(calcHitDamage({ attacker: weak, defender: mon(), power: 1, screenUp: true, roll: 1 })).toBe(2);
    // Doubling can push Defense over 255, which triggers the /4 byte scaling of both stats.
    const wall = mon({ def: 200 });
    expect(calcHitDamage({ attacker: mon(), defender: wall, power: 80, screenUp: true, roll: 1 })).toBe(10); // 25/100
  });

  it('burn halves physical damage but not special', () => {
    const burned = mon({ status: 'burn' });
    expect(hit({ attacker: burned })).toBe(19);
    expect(hit({ attacker: burned, isSpecial: true })).toBe(37);
  });

  it('Explosion halves physical Defense only', () => {
    expect(hit({ isExplode: true })).toBe(72); // floor(22*80*100/50/50)+2
    expect(hit({ isExplode: true, isSpecial: true })).toBe(37);
    const d = mon({ def: 1 });
    expect(hit({ isExplode: true, defender: d })).toBe(hit({ defender: d }));
  });

  it('badge boosts raise attack / defense', () => {
    expect(hit({ atkBadgeMult: 1.125 })).toBe(41);
    expect(hit({ defBadgeMult: 1.125 })).toBe(33);
  });
});

describe('accuracy', () => {
  it.each([
    [100, 0, 0, 100],
    [70, 0, 0, 70],
    [100, 6, 0, 400],
    [100, -6, 0, 25],
    [100, 0, 6, 25],
    [100, 6, -6, 1600],
    [30, 0, 0, 30],
    [undefined, 0, 0, 100],
  ])('netAccuracy(acc %s, acc %i, eva %i) = %f', (acc, a, e, expected) => {
    expect(netAccuracy(acc, a, e)).toBeCloseTo(expected, 10);
  });

  it.each([
    [100, 0, 0, ALMOST_ONE, true],
    [70, 0, 0, 0.6999, true],
    [70, 0, 0, 0.7, false],
    [100, -6, 0, 0.25, false],
    [100, -6, 0, 0.2499, true],
    [30, 0, 0, 0.3, false],
    [0, 0, 0, 0, false],
  ])('rollAccuracy(acc %i, %i, %i, rng %f) -> %s', (acc, a, e, r, hit) => {
    expect(rollAccuracy(acc, a, e, seq(r))).toBe(hit);
  });
});

describe('confusionSelfDamage', () => {
  it.each([
    [50, 100, 100, 19],
    [1, 10, 300, 2],
    [100, 400, 25, 539],
    [50, 100, 0, 1762],
    [50, 0, 100, 2],
  ])('L%i atk %f def %f -> %i', (level, atk, def, expected) => {
    expect(confusionSelfDamage(level, atk, def)).toBe(expected);
  });
});

describe('fixed-damage moves', () => {
  it.each([
    [{ id: 'dragon_rage' }, 'dragon_rage'],
    [{ id: 'tm23_dragon_rage', name: 'Dragon Rage' }, 'dragon_rage'],
    [{ id: 'sonicboom' }, 'sonic_boom'],
    [{ id: 'sonic_boom' }, 'sonic_boom'],
    [{ id: 'night_shade' }, 'level'],
    [{ id: 'seismic_toss' }, 'level'],
    [{ id: 'tm19_seismic_toss', name: 'Seismic Toss' }, 'level'],
    [{ id: 'super_fang' }, 'super_fang'],
    [{ id: 'tm_psywave', name: 'Psywave' }, 'psywave'],
    [{ id: 'x', psywave: true }, 'psywave'],
    [{ id: 'tackle', name: 'Tackle' }, null],
    [null, null],
  ])('%j -> %s', (move, kind) => {
    expect(fixedDamageKind(move)).toBe(kind);
  });

  it.each([
    [{ id: 'dragon_rage' }, 1, 10, 40],
    [{ id: 'sonicboom' }, 100, 500, 20],
    [{ id: 'night_shade' }, 1, 100, 1],
    [{ id: 'seismic_toss' }, 100, 100, 100],
    [{ id: 'seismic_toss' }, undefined, 100, 1],
    [{ id: 'super_fang' }, 50, 201, 100],
    [{ id: 'super_fang' }, 50, 1, 1],
    [{ id: 'super_fang' }, 50, 0, 1],
  ])('%j at L%s vs %i hp -> %i', (move, level, hp, expected) => {
    expect(fixedMoveDamage(move, { attackerLevel: level, defenderHp: hp }, never)).toBe(expected);
  });

  it('Psywave rolls 1..floor(1.5 * level)', () => {
    const pw = { id: 'psywave' };
    expect(fixedMoveDamage(pw, { attackerLevel: 100 }, seq(0))).toBe(1);
    expect(fixedMoveDamage(pw, { attackerLevel: 100 }, seq(ALMOST_ONE))).toBe(150);
    expect(fixedMoveDamage(pw, { attackerLevel: 1 }, seq(ALMOST_ONE))).toBe(1);
    expect(fixedMoveDamage(pw, { attackerLevel: 0 }, seq(0.5))).toBe(1);
  });

  it('returns null (and draws nothing) for ordinary moves', () => {
    expect(fixedMoveDamage({ id: 'tackle', power: 35 }, { attackerLevel: 50, defenderHp: 10 }, never)).toBeNull();
  });
});

describe('rollMultiHitCount', () => {
  it.each([
    [[3, 3], 0.9, 3],
    [[2, 4], 0, 2],
    [[2, 4], ALMOST_ONE, 4],
    [[2, 5], 0.874, 4],
  ])('%j with rng %f -> %i', (mh, r, n) => {
    expect(rollMultiHitCount(mh, seq(r))).toBe(n);
  });

  it('no multiHit -> 1 without drawing', () => {
    expect(rollMultiHitCount(null, never)).toBe(1);
  });
});

describe('catching', () => {
  const base = { catchRate: 45, hp: 100, maxHp: 100, status: null };

  it.each([
    ['joeball', 1, 'poke'],
    ['safari_joeball', 1.5, 'safari'],
    ['great_joeball', 1.6, 'great'],
    ['greatball', 1, 'great'],
    ['ultra_joeball', 2.3, 'ultra'],
    ['master_joeball', 99, 'master'],
    ['masterball', 1, 'master'],
    ['mystery_ball', 50, 'master'],
    ['mystery_ball', undefined, 'poke'],
  ])('ballKind(%s, x%s) = %s', (id, mult, kind) => {
    expect(ballKind(id, mult)).toBe(kind);
  });

  it('a Master Ball (or guaranteed demo throw) always catches without rolling', () => {
    for (const status of [null, 'sleep', 'burn']) {
      expect(
        calcCatch({ ...base, ballId: 'master_joeball', catchMult: 99, catchRate: 3, status }, never)
      ).toEqual({ caught: true, wobbles: 3 });
    }
    expect(calcCatch({ ...base, ballId: 'joeball', catchRate: 3, guaranteed: true }, never)).toEqual({
      caught: true,
      wobbles: 3,
    });
  });

  it.each([
    // ball, status, rand1 rng -> caught by the status bonus with a single draw
    ['joeball', 'sleep', 24.99 / 256],
    ['joeball', 'freeze', 0],
    ['great_joeball', 'paralyze', 11.99 / 201],
    ['ultra_joeball', 'burn', 0],
    ['joeball', 'poison', 0],
    ['joeball', 'toxic', 11.5 / 256],
  ])('%s + %s: rand1 under the status bonus catches outright', (ballId, status, r) => {
    const rng = seq(r);
    expect(calcCatch({ ...base, ballId, status, catchRate: 3 }, rng)).toEqual({ caught: true, wobbles: 3 });
    expect(rng.calls()).toBe(1);
  });

  it('rand1 above the catch rate fails with one draw', () => {
    const rng = seq(ALMOST_ONE);
    expect(calcCatch({ ...base, ballId: 'joeball' }, rng).caught).toBe(false);
    expect(rng.calls()).toBe(1);
  });

  it('passing rand1 then needs rand2 <= f', () => {
    // poke ball, full HP: f = floor((100*255/12) / 25) = 85
    expect(calcCatch({ ...base, ballId: 'joeball' }, seq(0, 85 / 256)).caught).toBe(true);
    expect(calcCatch({ ...base, ballId: 'joeball' }, seq(0, 86 / 256)).caught).toBe(false);
    // great ball divides by 8: f = 127
    expect(calcCatch({ ...base, ballId: 'great_joeball' }, seq(0, 127 / 256)).caught).toBe(true);
    expect(calcCatch({ ...base, ballId: 'great_joeball' }, seq(0, 128 / 256)).caught).toBe(false);
  });

  it('low HP maxes f so any passing rand1 catches', () => {
    expect(calcCatch({ ...base, ballId: 'joeball', hp: 1 }, seq(0, ALMOST_ONE)).caught).toBe(true);
    expect(calcCatch({ ...base, ballId: 'joeball', hp: 0 }, seq(0, ALMOST_ONE)).caught).toBe(true);
  });

  it.each([
    // ball, status, hp/100, expected wobbles on a miss (catchRate 45, rand1 maxed so it fails)
    ['joeball', null, 100, 0], // d=17 f=85 w=5
    ['joeball', 'sleep', 100, 1], // w=5+10
    ['joeball', 'paralyze', 100, 1], // w=5+5
    ['great_joeball', null, 100, 1], // d=22 f=127 w=10
    ['ultra_joeball', null, 100, 1], // d=30 f=85 w=10
    ['ultra_joeball', 'freeze', 100, 1], // w=10+10
    ['ultra_joeball', 'freeze', 50, 2], // f=177 w=20+10
    ['safari_joeball', 'freeze', 50, 2], // same formula as Ultra
    ['joeball', null, 1, 1], // f=255 w=17
  ])('%s with %s at %i hp shakes %i times on a failed catch', (ballId, status, hp, wobbles) => {
    expect(calcCatch({ ...base, ballId, status, hp }, seq(ALMOST_ONE))).toEqual({ caught: false, wobbles });
  });

  it('a near-miss on an easy target shakes 3 times', () => {
    // catchRate 255: rand1 255 - 12 (burn) passes; f = floor(2125 / 12) = 177 < rand2 255;
    // d = 100, w = floor(100 * 177 / 255) + 5 = 74
    const rng = seq(ALMOST_ONE, ALMOST_ONE);
    expect(calcCatch({ ballId: 'joeball', catchRate: 255, hp: 50, maxHp: 100, status: 'burn' }, rng)).toEqual({
      caught: false,
      wobbles: 3,
    });
    expect(rng.calls()).toBe(2);
  });

  it('fractional catch rates are scaled to 0-255; missing defaults to 45', () => {
    // 0.5 -> 128: rand1 = 128 passes, 129 fails (Poke Ball, no status)
    expect(calcCatch({ ...base, ballId: 'joeball', catchRate: 0.5 }, seq(128 / 256, 0)).caught).toBe(true);
    expect(calcCatch({ ...base, ballId: 'joeball', catchRate: 0.5 }, seq(129 / 256)).caught).toBe(false);
    expect(calcCatch({ ...base, ballId: 'joeball', catchRate: undefined }, seq(45 / 256, 0)).caught).toBe(true);
    expect(calcCatch({ ...base, ballId: 'joeball', catchRate: undefined }, seq(46 / 256)).caught).toBe(false);
  });

  it('catch rate 255 + sleep + 1 HP always catches', () => {
    const rng = mulberry32(3);
    for (let i = 0; i < 1000; i += 1) {
      expect(calcCatch({ ballId: 'joeball', catchRate: 255, hp: 1, maxHp: 200, status: 'sleep' }, rng).caught).toBe(true);
    }
  });

  it('better balls, status and lower HP never reduce the catch rate (Monte Carlo)', () => {
    const rate = (args) => {
      const rng = mulberry32(99);
      let n = 0;
      for (let i = 0; i < 4000; i += 1) if (calcCatch({ ...base, catchRate: 45, ...args }, rng).caught) n += 1;
      return n / 4000;
    };
    const poke = rate({ ballId: 'joeball' });
    const great = rate({ ballId: 'great_joeball' });
    const ultra = rate({ ballId: 'ultra_joeball' });
    expect(great).toBeGreaterThan(poke);
    expect(ultra).toBeGreaterThan(poke);
    expect(rate({ ballId: 'safari_joeball' })).toBe(ultra);
    // Gen 1 quirk: at full HP the Great Ball's /8 HP factor beats the Ultra Ball's narrower roll ...
    expect(great).toBeGreaterThan(ultra);
    // ... but once HP is low enough that f caps at 255, the Ultra Ball wins.
    expect(rate({ ballId: 'ultra_joeball', hp: 1 })).toBeGreaterThan(rate({ ballId: 'great_joeball', hp: 1 }));
    expect(rate({ ballId: 'joeball', status: 'sleep' })).toBeGreaterThan(rate({ ballId: 'joeball', status: 'burn' }));
    expect(rate({ ballId: 'joeball', status: 'burn' })).toBeGreaterThan(poke);
    expect(rate({ ballId: 'joeball', hp: 10 })).toBeGreaterThan(poke);
  });

  it('wobbles are always 0-3', () => {
    const rng = mulberry32(5);
    const balls = ['joeball', 'great_joeball', 'ultra_joeball', 'safari_joeball'];
    const statuses = [null, 'sleep', 'freeze', 'burn', 'paralyze', 'poison', 'toxic'];
    for (let i = 0; i < 3000; i += 1) {
      const maxHp = 1 + Math.floor(rng() * 700);
      const res = calcCatch(
        {
          ballId: balls[i % balls.length],
          catchRate: Math.floor(rng() * 256),
          status: statuses[i % statuses.length],
          hp: Math.floor(rng() * (maxHp + 1)),
          maxHp,
        },
        rng
      );
      expect(Number.isInteger(res.wobbles)).toBe(true);
      expect(res.wobbles).toBeGreaterThanOrEqual(0);
      expect(res.wobbles).toBeLessThanOrEqual(3);
      if (res.caught) expect(res.wobbles).toBe(3);
    }
  });
});

describe('rollEscape', () => {
  it('always escapes when at least as fast or on the third attempt (no draw)', () => {
    expect(rollEscape({ playerSpd: 100, wildSpd: 100, attempts: 1 }, never)).toBe(true);
    expect(rollEscape({ playerSpd: 10, wildSpd: 400, attempts: 3 }, never)).toBe(true);
  });

  it('otherwise compares odds with one 0..255 roll', () => {
    // odds = 50*32/floor(100/4) + 30 = 94
    expect(rollEscape({ playerSpd: 50, wildSpd: 100, attempts: 1 }, seq(93 / 256))).toBe(true);
    expect(rollEscape({ playerSpd: 50, wildSpd: 100, attempts: 1 }, seq(94 / 256))).toBe(false);
    // wildSpd < 4 -> divisor clamps to 1
    expect(rollEscape({ playerSpd: 1, wildSpd: 3, attempts: 1 }, seq(ALMOST_ONE))).toBe(false);
  });
});
