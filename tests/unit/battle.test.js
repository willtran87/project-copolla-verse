// BattleScene helpers. The damage/accuracy/catch formulas themselves live in battleMath.js
// (tests/unit/battleMath.test.js) and full battles are fuzzed in battleFuzz.test.js; the small
// helper methods below are pure enough to call on the prototype with a stub `this`.
// trainerAI.js and battlePacing.js export pure functions directly.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { BattleScene } from '../../src/battle/battleScene.js';
import { chooseEnemyMove, chooseTrainerItem } from '../../src/battle/trainerAI.js';
import { calcTypewriterMs, calcHpDrainMs, getTextSpeedConfig } from '../../src/battle/battlePacing.js';
import { createCreatureInstance } from '../../src/data/creatures.js';

const P = BattleScene.prototype;

/** Minimal stand-in for a BattleScene instance. */
function stubScene({ player = null, party = [], badges = [] } = {}) {
  const self = { playerCreature: player, party, badges: new Set(badges) };
  self._badgeStatMult = P._badgeStatMult.bind(self);
  self._getBaseTypes = P._getBaseTypes.bind(self);
  return self;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('move priority', () => {
  const prio = (move) => P._getMovePriority.call({}, move);

  it.each([
    [{ id: 'quick_attack' }, 1],
    [{ id: 'x', name: 'Quick Attack' }, 1],
    [{ id: 'counter' }, -1],
    [{ id: 'tm18_counter' }, -1],
    [{ id: 'tackle' }, 0],
    [{ id: 'tackle', priority: 2 }, 2],
    [null, 0],
  ])('%j -> %i', (move, expected) => {
    expect(prio(move)).toBe(expected);
  });
});

describe('multi-hit roll', () => {
  const roll = (mh) => P._rollMultiHitCount.call({}, mh);

  it.each([
    [0, 2],
    [0.374, 2],
    [0.375, 3],
    [0.749, 3],
    [0.75, 4],
    [0.874, 4],
    [0.875, 5],
    [0.999, 5],
  ])('2-5 hits uses the Gen 1 3/8,3/8,1/8,1/8 table (rand %f -> %i)', (r, hits) => {
    vi.spyOn(Math, 'random').mockReturnValue(r);
    expect(roll([2, 5])).toBe(hits);
  });

  it('fixed-count and missing multiHit', () => {
    expect(roll([2, 2])).toBe(2);
    expect(roll(null)).toBe(1);
    expect(roll(undefined)).toBe(1);
  });

  it('true (non-array) means 2-5', () => {
    for (let i = 0; i < 200; i += 1) {
      const n = roll(true);
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(5);
    }
  });
});

describe('effective stats', () => {
  const base = () => ({ atk: 100, def: 80, spAtk: 90, spDef: 70, spd: 60, atkStage: 0, defStage: 0, spdStage: 0 });

  it('stat stages follow the Gen 1 ratio table (floored), clamped to +/-6', () => {
    const s = stubScene();
    const c = base();
    const at = (stage) => P._effectiveAtk.call(s, { ...c, atkStage: stage });
    expect(at(0)).toBe(100);
    expect(at(1)).toBe(150);
    expect(at(2)).toBe(200);
    expect(at(6)).toBe(400);
    expect(at(9)).toBe(400);
    expect(at(-1)).toBe(66); // floor(100 * 66/100)
    expect(at(-6)).toBe(25);
    expect(at(-9)).toBe(25);
  });

  it('burn halves Attack but not Special', () => {
    const s = stubScene();
    const c = { ...base(), status: 'burn' };
    expect(P._effectiveAtk.call(s, c)).toBe(50);
    expect(P._effectiveSpAtk.call(s, c)).toBe(90);
  });

  it('paralysis quarters Speed', () => {
    const s = stubScene();
    expect(P._effectiveSpd.call(s, { ...base(), status: 'paralyze' })).toBe(15);
  });

  it('stage override wins over the creature stage', () => {
    const s = stubScene();
    expect(P._effectiveAtk.call(s, { ...base(), atkStage: 6 }, 0)).toBe(100);
    expect(P._effectiveDef.call(s, { ...base(), defStage: 0 }, 2)).toBe(160);
  });

  it('special stats fall back to atk/def when missing', () => {
    const s = stubScene();
    expect(P._effectiveSpAtk.call(s, { atk: 55 })).toBe(55);
    expect(P._effectiveSpDef.call(s, { def: 44 })).toBe(44);
  });

  it('badge boosts (x1.125) apply only to the player side', () => {
    const mine = base();
    const foe = base();
    const s = stubScene({
      player: mine,
      party: [mine],
      badges: ['boulder_badge', 'thunder_badge', 'soul_badge', 'volcano_badge'],
    });
    expect(P._effectiveAtk.call(s, mine)).toBe(112); // floor(100 * 9/8)
    expect(P._effectiveDef.call(s, mine)).toBe(90);
    expect(P._effectiveSpd.call(s, mine)).toBe(67);
    expect(P._effectiveSpAtk.call(s, mine)).toBe(101);
    expect(P._effectiveSpDef.call(s, mine)).toBe(78);
    expect(P._effectiveAtk.call(s, foe)).toBe(100);
  });
});

describe('obedience cap', () => {
  const cap = (badges) => P._getObedienceCap.call({}, badges);

  it.each([
    [[], 10],
    [['boulder_badge'], 10],
    [['cascade_badge'], 30],
    [['rainbow_badge'], 50],
    [['marsh_badge'], 70],
    [['earth_badge'], 100],
    [['cascade_badge', 'marsh_badge'], 70],
  ])('%j -> %i', (badges, expected) => {
    expect(cap(badges)).toBe(expected);
    expect(cap(new Set(badges))).toBe(expected);
  });

  it('junk input -> base cap', () => {
    expect(cap(null)).toBe(10);
  });
});

describe('damage application', () => {
  const apply = (def, vol, dmg) => P._applyDamageToTarget.call({}, def, vol, dmg, 'Normal');

  it('hp floors at 0 and records the hit', () => {
    const def = { hp: 10 };
    const vol = {};
    expect(apply(def, vol, 25)).toMatchObject({ hitSubstitute: false });
    expect(def.hp).toBe(0);
    expect(vol.lastDamageTaken).toBe(25);
    expect(vol.lastDamageType).toBe('Normal');
  });

  it('a substitute absorbs damage and breaks at 0', () => {
    const def = { hp: 50 };
    const vol = { substituteHp: 12 };
    expect(apply(def, vol, 5)).toEqual({ hitSubstitute: true, subBroke: false });
    expect(vol.substituteHp).toBe(7);
    expect(apply(def, vol, 100)).toEqual({ hitSubstitute: true, subBroke: true });
    expect(vol.substituteHp).toBe(0);
    expect(def.hp).toBe(50);
  });

  it('bide accumulates damage; rage raises attack (max +6)', () => {
    const def = { hp: 100, atkStage: 5 };
    const vol = { bideTurns: 2, rageActive: true };
    apply(def, vol, 10);
    apply(def, vol, 15);
    expect(vol.bideDamage).toBe(25);
    expect(def.atkStage).toBe(6);
    expect(apply(def, vol, 1).rageRaised).toBe(false);
  });
});

describe('battle types', () => {
  it('species types win; battleTypes (Transform/Conversion) override', () => {
    const s = stubScene();
    const c = createCreatureInstance('bulbajoe', 5);
    expect(P._getEntityTypes.call(s, c)).toEqual(['Grass', 'Poison']);
    expect(P._getEntityTypes.call(s, { ...c, battleTypes: ['Water'] })).toEqual(['Water']);
    expect(P._getBaseTypes.call(s, { speciesId: 'nope' })).toEqual(['Normal']);
    expect(P._getBaseTypes.call(s, { speciesId: 'nope', types: ['Ice'] })).toEqual(['Ice']);
  });
});

describe('trainer AI', () => {
  const mv = (id, type, power, extra = {}) => ({
    id, name: id, type, power, accuracy: 100, maxPp: 10, pp: 10,
    category: power > 0 ? 'special' : 'status', ...extra,
  });

  it('returns null when nothing is usable and the only move when one is', () => {
    const player = createCreatureInstance('aquajoe', 20);
    expect(chooseEnemyMove({ moves: [mv('a', 'Normal', 40, { pp: 0 })] }, player)).toBeNull();
    const only = mv('b', 'Normal', 40);
    expect(chooseEnemyMove({ moves: [mv('a', 'Normal', 40, { pp: 0 }), only] }, player)).toBe(only);
  });

  it('skips a disabled move', () => {
    const player = createCreatureInstance('aquajoe', 20);
    const a = mv('a', 'Normal', 40);
    const b = mv('b', 'Normal', 40);
    const state = { enemyVolatiles: { disabledTurns: 2, disabledMoveIndex: 0 } };
    for (let i = 0; i < 20; i += 1) expect(chooseEnemyMove({ moves: [a, b] }, player, null, state)).toBe(b);
  });

  it('gym leaders pick the super-effective move and never an immune one', () => {
    const enemy = { ...createCreatureInstance('pyrojoe', 30) };
    const player = createCreatureInstance('aquajoe', 30); // Water
    const thunder = mv('thunderbolt', 'Electric', 95);
    const tackle = mv('tackle', 'Normal', 35, { category: 'physical' });
    enemy.moves = [tackle, thunder];
    const trainer = { id: 'gym_test', isGymLeader: true };
    for (let i = 0; i < 30; i += 1) expect(chooseEnemyMove(enemy, player, trainer)).toBe(thunder);
  });

  it('basic AI avoids 0x moves when an alternative exists', () => {
    const enemy = createCreatureInstance('pyrojoe', 20);
    const ghostTarget = { types: ['Ghost'], hp: 50, maxHp: 50, level: 20 };
    const normal = mv('body_slam', 'Normal', 85, { category: 'physical' });
    const lick = mv('lick', 'Ghost', 20, { category: 'physical' });
    enemy.moves = [normal, lick];
    for (let i = 0; i < 50; i += 1) expect(chooseEnemyMove(enemy, ghostTarget)).toBe(lick);
  });

  it('trainer items: only gym leaders/champions, at <30% hp or crippling status', () => {
    const low = { hp: 10, maxHp: 100 };
    expect(chooseTrainerItem(low, { id: 'youngster_1' })).toBeNull();
    expect(chooseTrainerItem(low, { id: 'gym_brock' })).toMatchObject({ itemId: 'super_potion' });
    expect(chooseTrainerItem(low, { id: 'gym_brock' }, 1)).toBeNull();
    expect(chooseTrainerItem(low, { isChampion: true }, 1)).toMatchObject({ itemId: 'hyper_potion' });
    expect(chooseTrainerItem(low, { isChampion: true }, 2)).toBeNull();
    expect(chooseTrainerItem({ hp: 90, maxHp: 100, status: 'sleep' }, { isGymLeader: true })).toMatchObject({
      itemId: 'full_heal',
    });
    expect(chooseTrainerItem({ hp: 90, maxHp: 100, status: 'poison' }, { isGymLeader: true })).toBeNull();
    expect(chooseTrainerItem({ hp: 0, maxHp: 100 }, { isGymLeader: true })).toBeNull();
  });
});

describe('battle pacing', () => {
  it('typewriter time scales with text length and caps at 3.2 s', () => {
    expect(calcTypewriterMs('abcd', 'mid')).toBe(4 * getTextSpeedConfig('mid').charMs);
    expect(calcTypewriterMs('x'.repeat(1000), 'slow')).toBe(3200);
    expect(calcTypewriterMs('', 'fast')).toBe(0);
    expect(calcTypewriterMs('abc', 'fast')).toBeLessThan(calcTypewriterMs('abc', 'slow'));
  });

  it('hp drain time is 0 for no-ops and grows with the fraction lost', () => {
    expect(calcHpDrainMs(0, 100)).toBe(0);
    expect(calcHpDrainMs(10, 0)).toBe(0);
    expect(calcHpDrainMs(10, 100)).toBeLessThan(calcHpDrainMs(90, 100));
    expect(calcHpDrainMs(-50, 100)).toBe(calcHpDrainMs(50, 100));
    expect(calcHpDrainMs(500, 100)).toBe(calcHpDrainMs(100, 100));
  });

  it('unknown speed falls back to mid', () => {
    expect(getTextSpeedConfig('ludicrous')).toBe(getTextSpeedConfig('mid'));
  });
});
