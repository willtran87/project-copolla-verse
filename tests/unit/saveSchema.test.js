import { describe, it, expect } from 'vitest';
import {
  CURRENT_SAVE_VERSION,
  LEGACY_DEFAULT_VERSION,
  MIGRATIONS,
  SAVE_FIELDS,
  SAVE_FIELD_KEYS,
  SAVE_INVARIANTS,
  SAVE_SCHEMA,
  createDefaultSaveState,
  migrateRawSave,
  normalizeSaveState,
  rawSaveVersion,
  serializeSaveState,
  validateRawSaveTypes,
} from '../../src/engine/saveSchema.js';
import { SAVE_KEY, createDefaultSave, writeSave, loadSave, getLastLoadInfo } from '../../src/engine/saveSystem.js';
import { createCreatureInstance, computeStats } from '../../src/data/creatures.js';

function mon(speciesId, level) {
  const c = createCreatureInstance(speciesId, level);
  const stats = computeStats(speciesId, level, 'stoic');
  Object.assign(c, stats, { nature: 'stoic', hp: stats.maxHp });
  return JSON.parse(JSON.stringify(c));
}

function putRaw(obj) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(obj));
}

describe('saveSchema: coverage', () => {
  it('every createDefaultSave() key has a schema entry', () => {
    const missing = Object.keys(createDefaultSave()).filter((k) => !(k in SAVE_SCHEMA));
    expect(missing).toEqual([]);
  });

  it('every schema entry appears in createDefaultSave()', () => {
    const defaults = createDefaultSave();
    const orphans = SAVE_FIELD_KEYS.filter((k) => !(k in defaults));
    expect(orphans).toEqual([]);
  });

  it('field keys are unique and every field is fully declared', () => {
    expect(new Set(SAVE_FIELD_KEYS).size).toBe(SAVE_FIELD_KEYS.length);
    const types = new Set(['number', 'string', 'string?', 'boolean', 'array', 'set', 'object', 'object?']);
    for (const f of SAVE_FIELDS) {
      expect(typeof f.key, f.key).toBe('string');
      expect(types.has(f.type), `${f.key} type ${f.type}`).toBe(true);
      expect(typeof f.default, `${f.key} default`).toBe('function');
      expect(typeof f.load, `${f.key} load`).toBe('function');
      if (f.type === 'set') expect(typeof f.toJson, `${f.key} toJson`).toBe('function');
    }
  });

  it('defaults are fresh objects on every call (no shared mutable state)', () => {
    const a = createDefaultSaveState();
    const b = createDefaultSaveState();
    a.bag.potion = 99;
    a.storyFlags.add('x');
    a.keyItems.push('y');
    a.playerPos.x = 5;
    expect(b.bag.potion).toBe(3);
    expect(b.storyFlags.size).toBe(0);
    expect(b.keyItems).not.toContain('y');
    expect(b.playerPos.x).toBe(0);
  });

  it('the default state is a fixed point of save-normalize -> serialize -> load-normalize', () => {
    const d = createDefaultSaveState();
    const json = JSON.parse(JSON.stringify(serializeSaveState(normalizeSaveState(d, 'save').state)));
    const back = normalizeSaveState(json, 'load').state;
    for (const k of SAVE_FIELD_KEYS) {
      if (k === 'savedAt') continue;
      expect(back[k], k).toEqual(d[k]);
    }
  });

  it('the default state passes strict type validation once serialized', () => {
    const json = JSON.parse(JSON.stringify(serializeSaveState(createDefaultSaveState())));
    expect(validateRawSaveTypes(json)).toEqual([]);
  });

  it('every set-typed field serializes to an array and loads back as a Set', () => {
    for (const f of SAVE_FIELDS.filter((x) => x.type === 'set')) {
      const s = createDefaultSaveState();
      s[f.key] = new Set(['a', 'b']);
      const json = serializeSaveState(normalizeSaveState(s, 'save').state);
      expect(json[f.key], f.key).toEqual(expect.arrayContaining(['a', 'b']));
      expect(normalizeSaveState(json, 'load').state[f.key], f.key).toBeInstanceOf(Set);
    }
  });

  it('normalizeSaveState does not mutate its input', () => {
    const s = createDefaultSaveState();
    s.legendaryCaught = true;
    s.defeatedStatics = new Set();
    s.badges = ['crown_badge'];
    const snapshot = { statics: [...s.defeatedStatics], badges: [...s.badges] };
    normalizeSaveState(s, 'save');
    normalizeSaveState(s, 'load');
    expect([...s.defeatedStatics]).toEqual(snapshot.statics);
    expect(s.badges).toEqual(snapshot.badges);
  });

  it('invariants declare valid phases', () => {
    for (const inv of SAVE_INVARIANTS) {
      expect(inv.phases.length, inv.id).toBeGreaterThan(0);
      for (const p of inv.phases) expect(['save', 'load']).toContain(p);
    }
  });
});

describe('saveSchema: migration table', () => {
  it('is numbered contiguously from v3 up to the current version', () => {
    const tos = MIGRATIONS.map((m) => m.to);
    expect(tos[0]).toBe(LEGACY_DEFAULT_VERSION + 1);
    tos.forEach((to, i) => expect(to).toBe(tos[0] + i));
    expect(tos[tos.length - 1]).toBe(CURRENT_SAVE_VERSION);
    for (const m of MIGRATIONS) {
      expect(typeof m.up).toBe('function');
      expect(m.description.length).toBeGreaterThan(10);
    }
  });

  it('rawSaveVersion treats missing / junk versions as legacy v2', () => {
    expect(rawSaveVersion({})).toBe(2);
    expect(rawSaveVersion({ version: 'x' })).toBe(2);
    expect(rawSaveVersion({ version: 0 })).toBe(2);
    expect(rawSaveVersion({ version: 4 })).toBe(4);
    expect(rawSaveVersion({ version: '5' })).toBe(5);
  });

  it.each([
    [1, [3, 4, 5, 6]],
    [2, [3, 4, 5, 6]],
    [3, [4, 5, 6]],
    [4, [5, 6]],
    [5, [6]],
    [6, []],
  ])('a v%i save runs migrations %j', (version, expected) => {
    expect(migrateRawSave({ version, locationId: 'house_1f' }).applied).toEqual(expected);
  });

  it('a save from a newer build is flagged and left unmigrated', () => {
    const r = migrateRawSave({ version: CURRENT_SAVE_VERSION + 3, locationId: 'house_1f' });
    expect(r.futureVersion).toBe(true);
    expect(r.applied).toEqual([]);
  });

  it('migrateRawSave does not mutate the raw input', () => {
    const raw = { version: 2, party: [mon('bulbajoe', 5)] };
    const copy = JSON.parse(JSON.stringify(raw));
    migrateRawSave(raw);
    expect(raw).toEqual(copy);
  });

  it('v6 migration adds a null safari to v5 saves that lack it', () => {
    expect(migrateRawSave({ version: 5, locationId: 'x' }).data.safari).toBeNull();
    const keep = { active: true, steps: 1, maxSteps: 500, balls: 30 };
    expect(migrateRawSave({ version: 5, locationId: 'x', safari: keep }).data.safari).toEqual(keep);
  });
});

/**
 * One fixture per historical save version, shaped like what that version's writer produced.
 * Each lists the state loadSave() must produce.
 */
function fixtures() {
  return {
    'v1 (pre-versioning, explicit 1)': {
      raw: { version: 1, party: [mon('bulbajoe', 6)], playerPos: { x: 3, z: 4 }, badges: ['sprout_badge'] },
      expect: (s) => {
        expect(s.locationId).toBe('overworld');
        expect(s.hasStarter).toBe(true);
        expect(s.labRivalDone).toBe(true);
        expect(s.playerPos).toEqual({ x: -77, z: 50 });
        expect(s.badges).toEqual(['boulder_badge']);
      },
    },
    'v2 (no version field, crown badge, legacy landmarks)': {
      raw: {
        playerName: 'RED',
        party: [mon('pyrojoe', 14)],
        badges: ['sprout_badge', 'crown_badge'],
        visitedLandmarks: ['village', 'verdant_gym'],
        joedexCaught: ['pyrojoe'],
        money: 1234,
        playerPos: { x: 10, z: 10 },
        playerYaw: 1,
      },
      expect: (s) => {
        expect(s.playerName).toBe('RED');
        expect(s.locationId).toBe('overworld');
        expect(s.badges).toEqual(['boulder_badge']);
        expect(s.hallOfFame).toBe(true);
        expect(s.visitedLandmarks).toEqual(['pallet_town', 'pewter_gym']);
        expect(s.joedexCaught).toEqual(new Set(['pyrojoe']));
        expect(s.money).toBe(1234);
        expect(s.playerPos).toEqual({ x: -77, z: 50 });
        expect(s.playerYaw).toBe(Math.PI);
        expect(s.keyItems).toContain('town_map');
      },
    },
    'v3 (interior save, no safari / puzzle flags yet)': {
      raw: {
        version: 3,
        playerName: 'BLUE',
        locationId: 'viridian_center',
        interiorPos: { x: 1, z: 2, yaw: 0 },
        party: [mon('aquajoe', 20)],
        badges: ['boulder_badge'],
        hasStarter: true,
        labRivalDone: true,
        playerPos: { x: 5, z: 6 },
        playerYaw: 0.5,
      },
      expect: (s) => {
        expect(s.locationId).toBe('viridian_center');
        expect(s.interiorPos).toEqual({ x: 1, z: 2, yaw: 0 });
        expect(s.playerPos).toEqual({ x: 5, z: 6 });
        expect(s.playerYaw).toBe(0.5);
        expect(s.safari).toBeNull();
        expect(s.cutBushesCleared).toEqual(new Set());
        expect(s.pushedBoulders).toEqual(new Set());
      },
    },
    'v4 (never written by the game, but must still load)': {
      raw: { version: 4, locationId: 'overworld', playerPos: { x: 1, z: 1 }, party: [mon('bulbajoe', 5)] },
      expect: (s) => {
        expect(s.locationId).toBe('overworld');
        expect(s.playerPos).toEqual({ x: 1, z: 1 });
      },
    },
    'v5 (no safari field)': {
      raw: {
        version: 5,
        locationId: 'house_1f',
        party: [mon('bulbajoe', 30)],
        storyFlags: ['got_joedex'],
        defeatedTrainers: ['silph_giovanni'],
        options: { textSpeed: 'fast' },
      },
      expect: (s) => {
        expect(s.safari).toBeNull();
        expect(s.storyFlags).toEqual(new Set(['got_joedex', 'silph_saved']));
        expect(s.options.textSpeed).toBe('fast');
        expect(s.options.musicVol).toBe(0.7);
      },
    },
    'v5 (late build, with an active safari session)': {
      raw: {
        version: 5,
        locationId: 'safari_zone_center',
        party: [mon('bulbajoe', 30)],
        safari: { active: true, steps: 120, maxSteps: 500, balls: 22 },
      },
      expect: (s) => {
        expect(s.safari).toEqual({ active: true, steps: 120, maxSteps: 500, balls: 22 });
      },
    },
    'v6 (current)': {
      raw: () => {
        const s = createDefaultSave();
        s.locationId = 'cerulean_city';
        s.party = [mon('aquajoe', 25)];
        s.storyFlags = new Set(['a']);
        return JSON.parse(JSON.stringify(serializeSaveState(normalizeSaveState(s, 'save').state)));
      },
      expect: (s) => {
        expect(s.locationId).toBe('cerulean_city');
        expect(s.storyFlags).toEqual(new Set(['a']));
      },
    },
  };
}

describe('saveSchema: migration chain from every fixture version', () => {
  for (const [name, fx] of Object.entries(fixtures())) {
    it(`${name} loads, upgrades to v${CURRENT_SAVE_VERSION}, and matches expectations`, () => {
      const raw = typeof fx.raw === 'function' ? fx.raw() : fx.raw;
      putRaw(raw);
      const s = loadSave();
      expect(s).not.toBeNull();
      expect(s.version).toBe(CURRENT_SAVE_VERSION);
      expect(Object.keys(s).sort()).toEqual([...SAVE_FIELD_KEYS].sort());
      fx.expect(s);
      const info = getLastLoadInfo();
      expect(info.source).toBe('primary');
      expect(info.fromVersion).toBe(raw.version ?? 2);
      // The upgraded save was persisted and re-loads to the same state without further migrations.
      const persisted = JSON.parse(localStorage.getItem(SAVE_KEY));
      expect(persisted.version).toBe(CURRENT_SAVE_VERSION);
      const again = loadSave();
      expect(getLastLoadInfo().migrations).toEqual([]);
      for (const k of SAVE_FIELD_KEYS) {
        if (k === 'savedAt' || k === 'trainerId') continue;
        if (k === 'party') {
          expect(again.party.map((c) => [c.speciesId, c.level, c.hp])).toEqual(s.party.map((c) => [c.speciesId, c.level, c.hp]));
          continue;
        }
        expect(again[k], k).toEqual(s[k]);
      }
    });
  }

  it('writeSave always stamps the current version', () => {
    const s = createDefaultSave();
    s.version = 2;
    writeSave(s);
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)).version).toBe(CURRENT_SAVE_VERSION);
  });
});
