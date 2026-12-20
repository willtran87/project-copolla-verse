import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  SAVE_KEY,
  CURRENT_SAVE_VERSION,
  createDefaultSave,
  writeSave,
  loadSave,
  hasSave,
  clearSave,
  addCreatureToCollection,
} from '../../src/engine/saveSystem.js';
import { SPECIES, createCreatureInstance, computeStats } from '../../src/data/creatures.js';

/** Raw JSON payload currently in the localStorage shim. */
function readPayload() {
  const raw = localStorage.getItem(SAVE_KEY);
  return raw ? JSON.parse(raw) : null;
}

/** Store a raw (possibly legacy) save object directly, bypassing writeSave. */
function putRaw(obj) {
  localStorage.setItem(SAVE_KEY, typeof obj === 'string' ? obj : JSON.stringify(obj));
}

/** Fixed-nature creature so tests are deterministic. */
function mon(speciesId, level) {
  const c = createCreatureInstance(speciesId, level);
  const stats = computeStats(speciesId, level, 'stoic');
  Object.assign(c, stats, { nature: 'stoic', hp: stats.maxHp });
  return c;
}

// Keys of createDefaultSave() that are intentionally NOT round-tripped verbatim.
const TRANSIENT_KEYS = new Set([
  'version', // always rewritten to the current schema version
  'savedAt', // stamped with Date.now() on every write
]);

/**
 * One non-default value per persisted field. `value` is assigned onto a default save,
 * `expected` (defaults to `value`) is what loadSave() must hand back. Adding a field to
 * createDefaultSave() without adding it here fails the coverage test below on purpose.
 */
function buildMutations() {
  const partyMon = mon('bulbajoe', 12);
  const boxMon = mon('pyrojoe', 7);
  const hofMon = mon('aquajoe', 50);
  const hofHistoryMon = mon('aquajoe', 48);
  const daycareMon = mon('bulbajoe', 20);
  const base = createDefaultSave();
  return {
    playerName: { value: 'ASH' },
    rivalName: { value: 'GARY' },
    trainerId: { value: 12345 },
    starterId: { value: 'bulbajoe' },
    rivalStarterId: { value: 'pyrojoe' },
    locationId: { value: 'viridian_city' },
    interiorPos: { value: { x: 0, z: 0, yaw: 1.5 } },
    lastHealCenterDoorId: { value: 'viridian_center' },
    returnDoorId: { value: 'viridian_mart' },
    bikeActive: { value: true },
    surfActive: { value: true },
    hasStarter: { value: true },
    labRivalDone: { value: true },
    bedroomPotionTaken: { value: true },
    repelSteps: { value: 42 },
    visitedLandmarks: { value: ['pallet_town', 'viridian_city'] },
    party: { value: [partyMon] },
    pcBox: { value: [boxMon] },
    joedexCaught: { value: new Set(['bulbajoe', 'pyrojoe']) },
    joedexSeen: { value: new Set(['bulbajoe', 'pyrojoe', 'aquajoe']) },
    badges: { value: ['boulder_badge', 'cascade_badge'] },
    // town_map is auto-granted on load when the party is non-empty, so include it up front.
    keyItems: { value: [...base.keyItems, 'bicycle', 'town_map'] },
    hallOfFame: { value: true },
    hallOfFameTeam: { value: [hofMon] },
    hallOfFameHistory: { value: [{ team: [hofHistoryMon], at: 1700000000000 }] },
    diplomaEarned: { value: true },
    playTimeSec: { value: 3600.5 },
    stepCount: { value: 9999 },
    money: { value: 123456 },
    coins: { value: 777 },
    bag: { value: { ...base.bag, potion: 9, rare_candy: 2 } },
    pcItems: { value: { potion: 5, escape_rope: 1 } },
    daycare: { value: { creature: daycareMon, depositStep: 10 } },
    options: { value: { ...base.options, textSpeed: 'fast', musicVol: 0.2 } },
    defeatedTrainers: { value: new Set(['rival_1', 'gym_brock']) },
    // legendaryCaught forces static_mewtwo into this set, so include it to keep the field isolated.
    defeatedStatics: { value: new Set(['static_snorlax_12', 'static_mewtwo']) },
    collectedOrbs: { value: new Set(['orb_route1_a']) },
    hiddenItemsFound: { value: new Set(['hidden_viridian_1']) },
    storyFlags: { value: new Set(['got_joedex', 'oak_parcel_delivered']) },
    cutBushesCleared: { value: new Set(['bush_route2_1']) },
    pushedBoulders: { value: new Set(['boulder_victory_1']) },
    tradeCompleted: { value: true },
    safari: { value: { active: true, steps: 12, maxSteps: 500, balls: 30 } },
    legendaryCaught: { value: true },
    playerPos: { value: { x: 0, z: 0 } },
    playerYaw: { value: 0.5 },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('saveSystem: field coverage', () => {
  it('every createDefaultSave() key is written to the persisted payload', () => {
    expect(writeSave(createDefaultSave())).toBe(true);
    const payload = readPayload();
    const missing = Object.keys(createDefaultSave()).filter(
      (k) => !TRANSIENT_KEYS.has(k) && !(k in payload)
    );
    expect(missing).toEqual([]);
  });

  it('the payload has no keys unknown to createDefaultSave()', () => {
    writeSave(createDefaultSave());
    const defaults = createDefaultSave();
    const orphans = Object.keys(readPayload()).filter((k) => !(k in defaults));
    expect(orphans).toEqual([]);
  });

  it('every persisted default key has a round-trip mutation fixture (update buildMutations when adding fields)', () => {
    const mutations = buildMutations();
    const uncovered = Object.keys(createDefaultSave()).filter(
      (k) => !TRANSIENT_KEYS.has(k) && !(k in mutations)
    );
    expect(uncovered).toEqual([]);
  });

  it('loadSave() returns every createDefaultSave() key', () => {
    writeSave(createDefaultSave());
    const loaded = loadSave();
    expect(Object.keys(loaded).sort()).toEqual(Object.keys(createDefaultSave()).sort());
  });
});

describe('saveSystem: round-trip', () => {
  it('every mutated field survives writeSave -> loadSave', () => {
    const mutations = buildMutations();
    const state = createDefaultSave();
    for (const [k, { value }] of Object.entries(mutations)) state[k] = value;
    expect(writeSave(state)).toBe(true);
    const loaded = loadSave();
    expect(loaded).not.toBeNull();
    for (const [k, m] of Object.entries(mutations)) {
      const expected = 'expected' in m ? m.expected : m.value;
      expect(loaded[k], `field ${k}`).toEqual(expected);
    }
  });

  it('Sets come back as Set instances', () => {
    const state = createDefaultSave();
    state.storyFlags.add('a');
    state.defeatedTrainers.add('t');
    writeSave(state);
    const payload = readPayload();
    expect(Array.isArray(payload.storyFlags)).toBe(true);
    const loaded = loadSave();
    for (const k of [
      'joedexCaught',
      'joedexSeen',
      'defeatedTrainers',
      'defeatedStatics',
      'collectedOrbs',
      'hiddenItemsFound',
      'storyFlags',
      'cutBushesCleared',
      'pushedBoulders',
    ]) {
      expect(loaded[k], k).toBeInstanceOf(Set);
    }
    expect(loaded.storyFlags).toEqual(new Set(['a']));
    expect(loaded.defeatedTrainers).toEqual(new Set(['t']));
  });

  it('party creature keeps species, level, stats, hp and moves', () => {
    const c = mon('bulbajoe', 12);
    c.hp = 3;
    c.moves[0].pp = 1;
    c.nickname = 'Sprout';
    const state = createDefaultSave();
    state.party = [c];
    writeSave(state);
    const [back] = loadSave().party;
    expect(back.speciesId).toBe('bulbajoe');
    expect(back.level).toBe(12);
    expect(back.hp).toBe(3);
    expect(back.maxHp).toBe(c.maxHp);
    expect(back.nickname).toBe('Sprout');
    expect(back.moves.map((m) => m.id)).toEqual(c.moves.map((m) => m.id));
    expect(back.moves[0].pp).toBe(1);
  });

  it('zero player/interior positions persist as 0, not the fallback', () => {
    const state = createDefaultSave();
    state.playerPos = { x: 0, z: 0 };
    state.interiorPos = { x: 0, z: 0, yaw: 0 };
    writeSave(state);
    expect(readPayload().playerPos).toEqual({ x: 0, z: 0 });
    const loaded = loadSave();
    expect(loaded.playerPos).toEqual({ x: 0, z: 0 });
    expect(loaded.interiorPos).toEqual({ x: 0, z: 0, yaw: 0 });
  });

  it('negative and fractional positions persist exactly', () => {
    const state = createDefaultSave();
    state.playerPos = { x: -77.25, z: 50.5 };
    writeSave(state);
    expect(loadSave().playerPos).toEqual({ x: -77.25, z: 50.5 });
  });

  it('writeSave(null) returns false and writes nothing', () => {
    expect(writeSave(null)).toBe(false);
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('clearSave() removes the save', () => {
    writeSave(createDefaultSave());
    expect(hasSave()).toBe(true);
    clearSave();
    expect(hasSave()).toBe(false);
    expect(loadSave()).toBeNull();
  });
});

describe('saveSystem: corrupted storage', () => {
  it('no save -> loadSave null, hasSave false', () => {
    expect(loadSave()).toBeNull();
    expect(hasSave()).toBe(false);
  });

  it('malformed JSON -> null without throwing', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    putRaw('{"party": [');
    expect(() => loadSave()).not.toThrow();
    expect(loadSave()).toBeNull();
    expect(hasSave()).toBe(false);
  });

  it.each([['42'], ['"a string"'], ['null'], ['true']])('non-object JSON %s -> null', (raw) => {
    putRaw(raw);
    expect(loadSave()).toBeNull();
    expect(hasSave()).toBe(false);
  });

  it('empty object loads as defaults but is not a "continuable" save', () => {
    putRaw('{}');
    const loaded = loadSave();
    const defaults = createDefaultSave();
    expect(loaded.locationId).toBe(defaults.locationId);
    expect(loaded.party).toEqual([]);
    expect(loaded.bag).toEqual(defaults.bag);
    expect(hasSave()).toBe(false);
  });

  it('JSON array loads as defaults (typeof [] === "object") and hasSave is false', () => {
    putRaw('[]');
    const loaded = loadSave();
    expect(loaded).not.toBeNull();
    expect(loaded.locationId).toBe('bedroom_2f');
    expect(hasSave()).toBe(false);
  });

  it('hasSave is true for a saved location even with an empty party', () => {
    putRaw({ locationId: 'house_1f', party: [] });
    expect(hasSave()).toBe(true);
  });

  it('wrongly-typed fields fall back to sane defaults', () => {
    putRaw({
      locationId: 'house_1f',
      party: 'nope',
      pcBox: { a: 1 },
      bag: 'x',
      options: 7,
      coins: 'lots',
      money: -50,
      repelSteps: -3,
      stepCount: 'abc',
      playerPos: { x: 'a', z: null },
      safari: { active: true, steps: 9999, maxSteps: 100, balls: -2 },
      pcItems: { potion: 0, ether: -1, revive: 2.7 },
      storyFlags: ['  ok  ', '', 5, null],
    });
    const s = loadSave();
    expect(s.party).toEqual([]);
    expect(s.pcBox).toEqual([]);
    expect(s.bag).toEqual(createDefaultSave().bag);
    expect(s.options).toEqual(createDefaultSave().options);
    expect(s.coins).toBe(50);
    expect(s.money).toBe(0);
    expect(s.repelSteps).toBe(0);
    expect(s.stepCount).toBe(0);
    expect(s.playerPos.x).toBe(0);
    expect(s.safari).toEqual({ active: true, steps: 100, maxSteps: 100, balls: 0 });
    expect(s.pcItems).toEqual({ revive: 2 });
    expect(s.storyFlags).toEqual(new Set(['ok']));
  });

  // Regression: a non-numeric money string used to load as NaN.
  it('non-numeric money string falls back to a finite value', () => {
    putRaw({ locationId: 'house_1f', money: 'abc' });
    expect(Number.isFinite(loadSave().money)).toBe(true);
  });

  it('inactive safari session is dropped', () => {
    putRaw({ locationId: 'safari_zone', safari: { active: false, steps: 3, maxSteps: 500, balls: 30 } });
    expect(loadSave().safari).toBeNull();
  });

  it('party entries with unknown species are discarded', () => {
    const good = mon('bulbajoe', 5);
    putRaw({ locationId: 'house_1f', party: [{ speciesId: 'missingno', level: 5 }, null, good] });
    const s = loadSave();
    expect(s.party).toHaveLength(1);
    expect(s.party[0].speciesId).toBe('bulbajoe');
  });
});

describe('saveSystem: legacy migrations', () => {
  it('v2 overworld save without locationId relocates to the overworld spawn', () => {
    putRaw({ version: 2, party: [mon('bulbajoe', 5)], playerPos: { x: 3, z: 4 } });
    const s = loadSave();
    expect(s.version).toBe(CURRENT_SAVE_VERSION);
    expect(s.locationId).toBe('overworld');
    expect(s.hasStarter).toBe(true);
    expect(s.labRivalDone).toBe(true);
    expect(s.playerPos.x).toBe(-77);
    expect(s.playerPos.z).toBe(50);
    expect(s.playerYaw).toBe(Math.PI);
    expect(s.keyItems).toContain('town_map');
  });

  it('missing version is treated as legacy (< 3) for overworld relocation', () => {
    putRaw({ locationId: 'overworld', party: [], playerPos: { x: 1, z: 1 } });
    expect(loadSave().playerPos).toMatchObject({ x: -77, z: 50 });
  });

  it('v3+ overworld save keeps its position', () => {
    putRaw({ version: 3, locationId: 'overworld', playerPos: { x: 1, z: 2 }, playerYaw: 0.25 });
    const s = loadSave();
    expect(s.playerPos).toEqual({ x: 1, z: 2 });
    expect(s.playerYaw).toBe(0.25);
  });

  it('legacy landmark and location ids are mapped to pokered ids', () => {
    putRaw({ version: 3, locationId: 'verdant_gym', visitedLandmarks: ['village', 'ember_gym', 'apex_summit'] });
    const s = loadSave();
    expect(s.locationId).toBe('pewter_gym');
    expect(s.visitedLandmarks).toEqual(['pallet_town', 'vermilion_gym', 'indigo_plateau']);
  });

  it('pallet_town is always first-visited', () => {
    putRaw({ locationId: 'house_1f', visitedLandmarks: ['viridian_city'] });
    expect(loadSave().visitedLandmarks).toEqual(['pallet_town', 'viridian_city']);
  });

  it('legacy badges: sprout -> boulder, crown -> hallOfFame, duplicates removed', () => {
    putRaw({ locationId: 'house_1f', badges: ['sprout_badge', 'boulder_badge', 'crown_badge', '', 7] });
    const s = loadSave();
    expect(s.badges).toEqual(['boulder_badge']);
    expect(s.hallOfFame).toBe(true);
  });

  it('legendaryCaught <-> static_mewtwo are kept consistent both ways', () => {
    putRaw({ locationId: 'house_1f', legendaryCaught: true, defeatedStatics: [] });
    expect(loadSave().defeatedStatics.has('static_mewtwo')).toBe(true);

    putRaw({ locationId: 'house_1f', defeatedStatics: ['static_mewtwo'] });
    expect(loadSave().legendaryCaught).toBe(true);
  });

  it('array-shaped set fields are hydrated into Sets', () => {
    putRaw({
      locationId: 'house_1f',
      joedexCaught: ['bulbajoe'],
      joedexSeen: ['bulbajoe', 'pyrojoe'],
      defeatedTrainers: ['rival_1'],
      collectedOrbs: ['o1'],
      hiddenItemsFound: ['h1'],
    });
    const s = loadSave();
    expect(s.joedexCaught).toEqual(new Set(['bulbajoe']));
    expect(s.joedexSeen).toEqual(new Set(['bulbajoe', 'pyrojoe']));
    expect(s.defeatedTrainers).toEqual(new Set(['rival_1']));
    expect(s.collectedOrbs).toEqual(new Set(['o1']));
    expect(s.hiddenItemsFound).toEqual(new Set(['h1']));
  });

  it('missing fields get defaults; bag/options merge over defaults', () => {
    putRaw({ version: 4, locationId: 'house_1f', bag: { potion: 1 }, options: { textSpeed: 'slow' } });
    const s = loadSave();
    const d = createDefaultSave();
    expect(s.bag).toEqual({ ...d.bag, potion: 1 });
    expect(s.options).toEqual({ ...d.options, textSpeed: 'slow' });
    expect(s.keyItems).toEqual(expect.arrayContaining(['running_shoes', 'joe_finder']));
    expect(s.money).toBe(500);
    expect(s.coins).toBe(50);
    expect(s.safari).toBeNull();
    expect(s.daycare).toBeNull();
    expect(s.interiorPos).toBeNull();
    expect(s.hasStarter).toBe(false);
  });

  it('story-flag back-fills are applied and the migrated save is rewritten', () => {
    putRaw({
      version: 5,
      locationId: 'house_1f',
      defeatedTrainers: ['silph_giovanni'],
      defeatedStatics: ['tower_marowak'],
      storyFlags: ['fuji_saved'],
    });
    const s = loadSave();
    expect(s.storyFlags.has('silph_saved')).toBe(true);
    expect(s.storyFlags.has('tower_marowak_calmed')).toBe(true);
    expect(s.keyItems).toContain('poke_flute');
    const persisted = readPayload();
    expect(persisted.storyFlags).toEqual(expect.arrayContaining(['silph_saved', 'tower_marowak_calmed']));
    expect(persisted.keyItems).toContain('poke_flute');
  });

  it('legacy daycare shape (bare creature) is hydrated', () => {
    putRaw({ locationId: 'house_1f', daycare: mon('pyrojoe', 9) });
    const s = loadSave();
    expect(s.daycare.speciesId).toBe('pyrojoe');
    expect(s.daycare.level).toBe(9);
  });

  it('hall of fame history entries are hydrated and junk is dropped', () => {
    putRaw({
      locationId: 'house_1f',
      hallOfFameHistory: [null, { team: [mon('aquajoe', 50), { speciesId: 'bogus' }], at: 1 }, 'x'],
    });
    const h = loadSave().hallOfFameHistory;
    expect(h).toHaveLength(1);
    expect(h[0].team.map((c) => c.speciesId)).toEqual(['aquajoe']);
    expect(h[0].at).toBe(1);
  });

  it('vitamin uses missing from stored stats are reconciled on load', () => {
    const c = mon('bulbajoe', 20);
    const staleMax = c.maxHp;
    c.hp = staleMax;
    c.vitaminUses = { hp: 3 };
    putRaw({ version: 5, locationId: 'house_1f', party: [c] });
    const [back] = loadSave().party;
    const expected = computeStats('bulbajoe', 20, 'stoic', { hp: 3 });
    expect(back.maxHp).toBe(expected.maxHp);
    expect(back.maxHp).toBe(staleMax + 12);
    expect(back.hp).toBe(back.maxHp);
  });

  // Evolution-level move corrections belong exclusively to the dev-only CLI script, not runtime save loads.
  const evoCase = (() => {
    for (const pre of Object.values(SPECIES)) {
      const evo = pre.evolvesTo;
      if (!evo || !SPECIES[evo.speciesId]) continue;
      const target = SPECIES[evo.speciesId];
      const entry = (target.learnset || []).find((e) => e.level === evo.level && e.move);
      if (entry) return { speciesId: target.id, level: evo.level, moveId: entry.move.id };
    }
    return null;
  })();

  it.runIf(evoCase)('runtime loader does not mutate moves on v4 or v5 saves (backfills are dev-only)', () => {
    const build = () => {
      const c = mon(evoCase.speciesId, evoCase.level);
      c.moves = c.moves.filter((m) => m.id !== evoCase.moveId).slice(0, 2);
      return c;
    };
    putRaw({ version: 4, locationId: 'house_1f', party: [build()] });
    expect(loadSave().party[0].moves.map((m) => m.id)).not.toContain(evoCase.moveId);

    putRaw({ version: 5, locationId: 'house_1f', party: [build()] });
    expect(loadSave().party[0].moves.map((m) => m.id)).not.toContain(evoCase.moveId);
  });
});

describe('saveSystem: addCreatureToCollection', () => {
  it('fills the party to 6 then overflows to the PC box and records the dex', () => {
    const state = createDefaultSave();
    state.joedexCaught = ['legacy_array'];
    const results = [];
    for (let i = 0; i < 7; i += 1) results.push(addCreatureToCollection(state, mon('bulbajoe', 5)));
    expect(state.party).toHaveLength(6);
    expect(state.pcBox).toHaveLength(1);
    expect(results[5]).toEqual({ location: 'party', index: 5 });
    expect(results[6]).toEqual({ location: 'pcBox', index: 0 });
    expect(state.joedexCaught).toBeInstanceOf(Set);
    expect(state.joedexCaught.has('bulbajoe')).toBe(true);
    expect(state.joedexCaught.has('legacy_array')).toBe(true);
    expect(state.joedexSeen.has('bulbajoe')).toBe(true);
  });

  it('returns null for missing inputs', () => {
    expect(addCreatureToCollection(null, {})).toBeNull();
    expect(addCreatureToCollection(createDefaultSave(), null)).toBeNull();
  });
});
