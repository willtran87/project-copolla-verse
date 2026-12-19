// Trainer AI behaviour, pinned per trainer class. The prose version of every rule tested here is
// docs/TRAINER_AI.md; keep the two in step. Engine-level checks (a gym leader spending its turn on
// an item, a recharging foe never healing) live in battleParity.test.js ("trainer AI in battle").
import { describe, it, expect, afterEach } from 'vitest';
import { chooseEnemyMove, chooseTrainerItem } from '../../src/battle/trainerAI.js';
import { createCreatureInstance } from '../../src/data/creatures.js';
import { TRAINER_LIST } from '../../src/data/trainers.js';

const realRandom = Math.random;
afterEach(() => {
  Math.random = realRandom;
});
/** Math.random returns `values` in order, then `fallback`; returns a draw counter. */
function stubRng(values = [], fallback = 0.5) {
  const q = [...values];
  const counter = { draws: 0 };
  Math.random = () => {
    counter.draws += 1;
    return q.length ? q.shift() : fallback;
  };
  return counter;
}

const mv = (id, type, power, extra = {}) => ({
  id,
  name: id,
  type,
  power,
  accuracy: 100,
  maxPp: 10,
  pp: 10,
  category: power > 0 ? 'physical' : 'status',
  ...extra,
});
const mon = (speciesId, over = {}) =>
  Object.assign(createCreatureInstance(speciesId, over.level ?? 30), { hp: 100, maxHp: 100, atk: 80, def: 80, spAtk: 80, spDef: 80, spd: 80, status: null }, over);

const GYM = { id: 'gym_test', name: 'Leader', isGymLeader: true };
const CHAMP = { id: 'champion_rival', name: 'Champ', isChampion: true };
const RIVAL = { id: 'rival_test', name: 'Rival', usesRivalStarter: true };
const E4 = { id: 'e4_test', name: 'Elite', title: 'Elite Four' };
const YOUNGSTER = { id: 'youngster_test', name: 'Joey', title: 'Youngster' };

/** Picks over many rng values (0, 1/n, 2/n, ...) so weighted choices are seen deterministically. */
function sweep(enemy, player, trainer, state = {}, n = 50) {
  const picks = new Map();
  for (let i = 0; i < n; i += 1) {
    stubRng([], (i + 0.5) / n);
    const m = chooseEnemyMove(enemy, player, trainer, state);
    picks.set(m?.id ?? null, (picks.get(m?.id ?? null) || 0) + 1);
  }
  Math.random = realRandom;
  return picks;
}

// ---------------------------------------------------------------------------------------------
describe('trainer AI tiers', () => {
  // Which trainer classes in the game data get the tactical AI (the rest get the basic AI).
  const tactical = (t) => {
    const foe = mon('pyrojoe', { moves: [mv('weak', 'Normal', 20), mv('hard', 'Water', 90, { category: 'special' })] });
    const player = mon('pyrojoe'); // Fire: Water is super effective
    // A tactical trainer always takes the clearly best move; the basic AI sometimes does not.
    const picks = sweep(foe, player, t);
    return !picks.has('weak');
  };

  it('tactical: gym leaders, the Elite Four, the champion and the rival; basic: everyone else', () => {
    const byTitle = new Map();
    for (const t of TRAINER_LIST) {
      const key = String(t.title || t.name);
      const tier = tactical(t) ? 'tactical' : 'basic';
      if (!byTitle.has(key)) byTitle.set(key, new Set());
      byTitle.get(key).add(tier);
    }
    const tacticalTitles = [...byTitle].filter(([, s]) => s.has('tactical')).map(([k]) => k).sort();
    const mixed = [...byTitle].filter(([, s]) => s.size > 1).map(([k]) => k);
    expect(mixed).toEqual([]);
    expect(tacticalTitles).toEqual([
      'Celadon Gym Leader',
      'Cerulean Gym Leader',
      'Cinnabar Gym Leader',
      'Elite Four',
      'Fuchsia Gym Leader',
      'Indigo Champion',
      'Pewter Gym Leader',
      'Rival',
      'Saffron Gym Leader',
      'Vermilion Gym Leader',
      'Viridian Gym Leader',
    ]);
  });

  it.each([
    ['gym leader flag', { id: 'x', isGymLeader: true }],
    ['champion flag', { id: 'x', isChampion: true }],
    ['rival starter', { id: 'x', usesRivalStarter: true }],
    ['id prefix gym_', { id: 'gym_any' }],
    ['id prefix e4_', { id: 'e4_any' }],
    ['id prefix ace_', { id: 'ace_any' }],
    ['id prefix rival_', { id: 'rival_any' }],
    ['title "Elite Four"', { id: 'x', title: 'Elite Four' }],
  ])('%s -> tactical', (_l, t) => {
    expect(tactical(t)).toBe(true);
  });

  it.each([
    ['a route trainer', YOUNGSTER],
    ['a wild creature (no trainer)', null],
  ])('%s -> basic', (_l, t) => {
    expect(tactical(t)).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------
describe('move choice: every tier', () => {
  it('only moves with PP left that are not disabled are considered; none -> null (Struggle)', () => {
    const player = mon('aquajoe');
    const a = mv('a', 'Normal', 40, { pp: 0 });
    const b = mv('b', 'Normal', 40);
    const c = mv('c', 'Normal', 40);
    expect(chooseEnemyMove({ moves: [a] }, player)).toBeNull();
    const state = { enemyVolatiles: { disabledTurns: 2, disabledMoveIndex: 2 } };
    for (const t of [null, GYM]) {
      const picks = sweep({ moves: [a, b, c], hp: 50, maxHp: 50 }, player, t, state);
      expect([...picks.keys()]).toEqual(['b']);
    }
  });

  it('a single usable move is returned without drawing from the rng', () => {
    const player = mon('aquajoe');
    const counter = stubRng();
    const only = mv('only', 'Normal', 40);
    expect(chooseEnemyMove({ moves: [only, mv('x', 'Normal', 40, { pp: 0 })] }, player, GYM)).toBe(only);
    expect(counter.draws).toBe(0);
  });

  it.each([
    ['a 0x move (Normal vs Ghost)', mon('gastlyjoe'), mv('bad', 'Normal', 80), {}],
    ['Dream Eater on an awake target', mon('aquajoe'), mv('dream_eater', 'Psychic', 100, { category: 'special' }), {}],
    ['Splash', mon('aquajoe'), mv('splash', 'Normal', 0), {}],
    ['a status move on an already-statused target', mon('aquajoe', { status: 'burn' }), mv('thunder_wave', 'Electric', 0, { statusEffect: 'paralyze' }), {}],
    ['Leech Seed on a Grass type', mon('tangelajoe'), mv('leech_seed', 'Grass', 0, { leechSeed: true }), {}],
    ['a second Reflect', mon('aquajoe'), mv('reflect', 'Psychic', 0, { screen: 'reflect' }), { enemyVolatiles: { reflect: 3 } }],
    ['a stat drop into Mist', mon('aquajoe'), mv('growl', 'Normal', 0, { targetStatDrop: { atk: -1 } }), { playerVolatiles: { mist: 3 } }],
    ['an OHKO move against a faster target', mon('aquajoe', { spd: 200 }), mv('horn_drill', 'Normal', 1, { ohko: true }), {}],
  ])('never picks %s while a useful move exists (basic and tactical)', (_l, player, useless, state) => {
    const useful = mv('useful', 'Psychic', 40, { category: 'special' }); // hits every target here
    const enemy = mon('rattatajoe', { moves: [useless, useful] });
    for (const t of [null, YOUNGSTER, GYM]) {
      const picks = sweep(enemy, player, t, state);
      expect(picks.has(useless.id), `${t?.id ?? 'wild'} picked ${useless.id}`).toBe(false);
    }
  });

  it('while the player is in the air / underground, prefers a self move over attacking', () => {
    const enemy = mon('rattatajoe', { moves: [mv('tackle', 'Normal', 40), mv('swords_dance', 'Normal', 0, { statBoost: { atk: 2 } })] });
    const state = { playerVolatiles: { semiInvuln: 'fly' } };
    for (const t of [null, GYM]) expect([...sweep(enemy, mon('aquajoe'), t, state).keys()]).toEqual(['swords_dance']);
  });
});

// ---------------------------------------------------------------------------------------------
describe('move choice: basic AI (route trainers and wild creatures)', () => {
  it('weighted random over the viable moves (score > 30), not always the best', () => {
    const enemy = mon('pyrojoe', { moves: [mv('weak', 'Normal', 20), mv('strong', 'Water', 90, { category: 'special' })] });
    const picks = sweep(enemy, mon('pyrojoe'), YOUNGSTER, {}, 100);
    expect(picks.get('weak')).toBeGreaterThan(20);
    expect(picks.get('strong')).toBeGreaterThan(picks.get('weak'));
  });

  it('falls back to the whole list when nothing is viable', () => {
    const enemy = mon('rattatajoe', { moves: [mv('a', 'Normal', 40), mv('b', 'Normal', 50)] });
    const picks = sweep(enemy, mon('gastlyjoe'), null);
    expect(picks.size).toBeGreaterThan(0);
    expect([...picks.keys()].every((k) => k === 'a' || k === 'b')).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
describe('move choice: tactical AI (gym leaders, Elite Four, champion, rival)', () => {
  it('takes a KO when one is on the table', () => {
    const enemy = mon('rattatajoe', { level: 50, moves: [mv('safe', 'Normal', 40), mv('ko', 'Normal', 90)] });
    const player = mon('aquajoe', { hp: 40, maxHp: 200 });
    for (const t of [GYM, E4, CHAMP, RIVAL]) expect([...sweep(enemy, player, t).keys()]).toEqual(['ko']);
  });

  it('prefers a super-effective move and avoids resisted ones', () => {
    const enemy = mon('voltajoe', { moves: [mv('resisted', 'Fire', 60, { category: 'special' }), mv('se', 'Electric', 60, { category: 'special' })] });
    expect([...sweep(enemy, mon('aquajoe', { hp: 300, maxHp: 300 }), GYM).keys()]).toEqual(['se']);
  });

  it('chooses evenly among moves within 5 points of the best score', () => {
    const enemy = mon('rattatajoe', { moves: [mv('a', 'Normal', 40), mv('b', 'Normal', 40)] });
    const picks = sweep(enemy, mon('aquajoe', { hp: 500, maxHp: 500 }), GYM, {}, 100);
    expect(picks.get('a')).toBe(50);
    expect(picks.get('b')).toBe(50);
  });

  it.each([
    ['heals below 45% HP', 40, true],
    ['never heals at 85% HP or more', 90, false],
  ])('Recover: %s', (_l, hp, heals) => {
    const enemy = mon('rattatajoe', { hp, maxHp: 100, moves: [mv('tackle', 'Normal', 40), mv('recover', 'Normal', 0, { selfHeal: 0.5 })] });
    const picks = sweep(enemy, mon('aquajoe', { hp: 300, maxHp: 300 }), GYM);
    expect(picks.has('recover')).toBe(heals);
    if (heals) expect(picks.has('tackle')).toBe(false);
  });

  it('opens with sleep/paralysis while the target is healthy', () => {
    const enemy = mon('rattatajoe', { moves: [mv('tackle', 'Normal', 35, { accuracy: 95 }), mv('sleep_powder', 'Grass', 0, { statusEffect: 'sleep', accuracy: 75 })] });
    expect([...sweep(enemy, mon('aquajoe', { hp: 300, maxHp: 300 }), GYM).keys()]).toEqual(['sleep_powder']);
  });
});

// ---------------------------------------------------------------------------------------------
describe('items (chooseTrainerItem)', () => {
  const low = (over = {}) => ({ hp: 29, maxHp: 100, ...over });

  it.each([
    ['gym leader, < 30% HP, max HP < 140', GYM, low(), 0, 'super_potion'],
    ['gym leader, < 30% HP, max HP >= 140', GYM, low({ hp: 40, maxHp: 140 }), 0, 'hyper_potion'],
    ['gym leader, second item', GYM, low(), 1, null],
    ['champion, first item', CHAMP, low(), 0, 'hyper_potion'],
    ['champion, second item', CHAMP, low(), 1, 'hyper_potion'],
    ['champion, third item', CHAMP, low(), 2, null],
    ['gym leader at exactly 30% HP', GYM, low({ hp: 30 }), 0, null],
    ['gym leader, asleep', GYM, { hp: 90, maxHp: 100, status: 'sleep' }, 0, 'full_heal'],
    ['gym leader, frozen', GYM, { hp: 90, maxHp: 100, status: 'freeze' }, 0, 'full_heal'],
    ['gym leader, paralyzed', GYM, { hp: 90, maxHp: 100, status: 'paralyze' }, 0, 'full_heal'],
    ['gym leader, burned', GYM, { hp: 90, maxHp: 100, status: 'burn' }, 0, 'full_heal'],
    ['gym leader, poisoned (not crippling)', GYM, { hp: 90, maxHp: 100, status: 'poison' }, 0, null],
    ['low HP beats status', GYM, low({ status: 'sleep' }), 0, 'super_potion'],
    ['Elite Four never', E4, low(), 0, null],
    ['rival never', RIVAL, low(), 0, null],
    ['route trainer never', YOUNGSTER, low(), 0, null],
    ['wild never', null, low(), 0, null],
    ['fainted creature never', GYM, { hp: 0, maxHp: 100 }, 0, null],
  ])('%s -> %s', (_l, trainer, enemy, used, expected) => {
    const res = chooseTrainerItem(enemy, trainer, used);
    expect(res?.itemId ?? null).toBe(expected);
  });

  it('every gym leader and the champion in the game data can use items; no one else can', () => {
    const users = TRAINER_LIST.filter((t) => chooseTrainerItem({ hp: 1, maxHp: 100 }, t, 0)).map((t) => t.title);
    expect(new Set(users)).toEqual(
      new Set([
        'Pewter Gym Leader',
        'Cerulean Gym Leader',
        'Vermilion Gym Leader',
        'Celadon Gym Leader',
        'Fuchsia Gym Leader',
        'Saffron Gym Leader',
        'Cinnabar Gym Leader',
        'Viridian Gym Leader',
        'Indigo Champion',
      ])
    );
  });
});
