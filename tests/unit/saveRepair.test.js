import { describe, it, expect } from 'vitest';
import {
  SAVE_KEY,
  createDefaultSave,
  writeSave,
  loadSave,
  getLastLoadInfo,
  isPartyAllFainted,
  healCreature,
  repairLoadedState,
  resolveRepairPlacement,
} from '../../src/engine/saveSystem.js';
import { createCreatureInstance, computeStats } from '../../src/data/creatures.js';

function mon(speciesId, level, hp) {
  const c = createCreatureInstance(speciesId, level);
  const stats = computeStats(speciesId, level, 'stoic');
  Object.assign(c, stats, { nature: 'stoic', hp: hp ?? stats.maxHp });
  return c;
}

describe('repair: all-fainted party', () => {
  it('isPartyAllFainted', () => {
    expect(isPartyAllFainted([])).toBe(false);
    expect(isPartyAllFainted(null)).toBe(false);
    expect(isPartyAllFainted([mon('bulbajoe', 5, 0)])).toBe(true);
    expect(isPartyAllFainted([mon('bulbajoe', 5, 0), mon('pyrojoe', 5, 1)])).toBe(false);
    expect(isPartyAllFainted([{ hp: NaN }, { hp: -3 }])).toBe(true);
  });

  it('healCreature restores HP, status and PP without mutating the original', () => {
    const c = mon('bulbajoe', 10, 0);
    c.status = 'psn';
    c.statusTurns = 2;
    c.moves[0].pp = 0;
    const h = healCreature(c);
    expect(h.hp).toBe(c.maxHp);
    expect(h.status).toBeNull();
    expect(h.statusTurns).toBe(0);
    expect(h.moves[0].pp).toBe(h.moves[0].maxPp);
    expect(c.hp).toBe(0);
    expect(c.moves[0].pp).toBe(0);
  });

  it('repairLoadedState heals, clears field-only flags and asks for heal-center placement', () => {
    const s = createDefaultSave();
    s.party = [mon('bulbajoe', 10, 0), mon('pyrojoe', 8, 0)];
    s.surfActive = true;
    s.bikeActive = true;
    s.safari = { active: true, steps: 1, maxSteps: 500, balls: 3 };
    const r = repairLoadedState(s);
    expect(r.placeAtHealCenter).toBe(true);
    expect(r.repairs).toContain('party');
    expect(r.state.party.every((c) => c.hp === c.maxHp)).toBe(true);
    expect(r.state).toMatchObject({ surfActive: false, bikeActive: false, safari: null });
    // pure
    expect(s.party[0].hp).toBe(0);
    expect(s.surfActive).toBe(true);
  });

  it('a healthy state is returned unchanged with no repairs', () => {
    const s = createDefaultSave();
    s.party = [mon('bulbajoe', 10)];
    const r = repairLoadedState(s);
    expect(r.repairs).toEqual([]);
    expect(r.placeAtHealCenter).toBe(false);
    expect(r.state).toEqual(s);
  });

  it('loadSave heals an all-fainted party, flags placement, and does not persist the heal', () => {
    const s = createDefaultSave();
    s.locationId = 'route_1';
    s.party = [mon('bulbajoe', 10, 0)];
    writeSave(s);
    const loaded = loadSave();
    expect(loaded.party[0].hp).toBe(loaded.party[0].maxHp);
    expect(getLastLoadInfo()).toMatchObject({ placeAtHealCenter: true, repairs: ['party'] });
    // A second load (title summary, then Continue) still sees the flag.
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)).party[0].hp).toBe(0);
    loadSave();
    expect(getLastLoadInfo().placeAtHealCenter).toBe(true);
  });
});

describe('repair: non-finite positions', () => {
  it('repairLoadedState replaces non-finite positions and yaw with defaults', () => {
    const s = createDefaultSave();
    s.playerPos = { x: NaN, z: 3 };
    s.playerYaw = Infinity;
    s.interiorPos = { x: 1, z: undefined, yaw: NaN };
    const r = repairLoadedState(s);
    expect(r.state.playerPos).toEqual({ x: 0, z: -2 });
    expect(r.state.playerYaw).toBe(Math.PI);
    expect(r.state.interiorPos).toEqual({ x: 1, z: 0, yaw: 0 });
    expect(r.repairs).toEqual(expect.arrayContaining(['playerPos', 'playerYaw', 'interiorPos']));
  });

  it('missing playerPos is repaired; null interiorPos is left alone', () => {
    const s = createDefaultSave();
    s.playerPos = null;
    s.interiorPos = null;
    const r = repairLoadedState(s);
    expect(r.state.playerPos).toEqual({ x: 0, z: -2 });
    expect(r.state.interiorPos).toBeNull();
    expect(r.repairs).toEqual(['playerPos']);
  });

  it('loadSave reports positions that were stored as null (NaN written by older builds)', () => {
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ version: 6, locationId: 'overworld', playerPos: { x: null, z: 5 }, playerYaw: null })
    );
    const s = loadSave();
    expect(s.playerPos).toEqual({ x: 0, z: 5 });
    expect(s.playerYaw).toBe(Math.PI);
    expect(getLastLoadInfo().repairs).toEqual(expect.arrayContaining(['playerPos', 'playerYaw']));
  });

  it('repairLoadedState tolerates junk input', () => {
    expect(repairLoadedState(null)).toEqual({ state: null, repairs: [], placeAtHealCenter: false });
  });
});

describe('repair: resolveRepairPlacement (world hook)', () => {
  const doorExits = { viridian_center: { x: 10, z: 20, yaw: 0 }, house_1f: { x: 1, z: 2, yaw: 3 } };
  const world = {
    getDoorExitPosition: (id) => doorExits[id] || null,
    isWalkable: (x, z) => !(x === 99 && z === 99),
    findNearestWalkable: (x, z) => ({ x: x + 1, z }),
    fallback: { x: -5, z: -5, yaw: 1 },
  };

  it('places the player outside the last heal center after a heal repair', () => {
    const s = { ...createDefaultSave(), locationId: 'mt_moon_b2f', lastHealCenterDoorId: 'viridian_center' };
    expect(resolveRepairPlacement(s, { placeAtHealCenter: true }, world)).toEqual({
      locationId: 'overworld',
      interiorPos: null,
      returnDoorId: null,
      playerPos: { x: 10, z: 20 },
      playerYaw: 0,
    });
  });

  it('uses the fallback when the heal door is unknown', () => {
    const s = { ...createDefaultSave(), lastHealCenterDoorId: 'nowhere' };
    expect(resolveRepairPlacement(s, { placeAtHealCenter: true }, world).playerPos).toEqual({ x: -5, z: -5 });
  });

  it('moves an overworld player off an unwalkable tile to the nearest walkable one', () => {
    const s = { ...createDefaultSave(), locationId: 'overworld', playerPos: { x: 99, z: 99 }, playerYaw: 2 };
    expect(resolveRepairPlacement(s, {}, world)).toMatchObject({ playerPos: { x: 100, z: 99 }, playerYaw: 2 });
  });

  it('falls back to the heal door when no nearest tile is found', () => {
    const s = { ...createDefaultSave(), locationId: 'overworld', playerPos: { x: 99, z: 99 } };
    const w = { ...world, findNearestWalkable: () => null };
    expect(resolveRepairPlacement(s, {}, w).playerPos).toEqual({ x: 1, z: 2 });
  });

  it('returns null when nothing needs to move', () => {
    const s = { ...createDefaultSave(), locationId: 'overworld', playerPos: { x: 3, z: 3 } };
    expect(resolveRepairPlacement(s, {}, world)).toBeNull();
    expect(resolveRepairPlacement({ ...s, locationId: 'house_1f' }, {}, world)).toBeNull();
    expect(resolveRepairPlacement(s, {}, {})).toBeNull();
    expect(resolveRepairPlacement(null)).toBeNull();
  });
});
