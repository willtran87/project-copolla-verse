/**
 * Trainer line of sight, approach walk and return-to-post — overworld and indoor rules.
 *
 * The rules live in prototype-mixin methods (`this` = Overworld / InteriorManager). They only touch
 * tile data and plain fields, so they are exercised here by calling them on small fake hosts — no
 * three.js scene is built. Overworld cases use the real 340x360 pokered grid (a sample of each tile
 * type is searched for, so the tests follow the data); indoor cases use synthetic tile grids.
 */
import { describe, it, expect } from 'vitest';
import { trainerSightMethods } from '../../src/world/overworld/trainerSight.js';
import { worldStateMethods } from '../../src/world/overworld/worldState.js';
import { trainerMethods } from '../../src/world/interiors/trainers.js';
import { InteriorManager } from '../../src/world/interiors.js';
import {
  TILE_CODES,
  POKERED_W,
  POKERED_H,
  getPokeredTile,
  tileToWorld,
  isWalkableTileCode,
} from '../../src/data/pokeredWorldGrid.js';
import { INTERIOR_TILES } from '../../src/data/pokeredInteriorData.js';

// ---------------------------------------------------------------------------------------------
// Overworld
// ---------------------------------------------------------------------------------------------

/** Fake Overworld host with an empty obstacle grid (tile rules only unless obstacles are added). */
function makeOverworld(extra = {}) {
  const ow = {
    cutBushesCleared: new Set(),
    obstacles: [],
    _obstacleSeen: new Uint32Array(64),
    _spatialCellSize: 8,
    _stamp: 0,
    _nextSpatialStamp() {
      return ++this._stamp;
    },
    _ensureObstacleGrid() {
      const grid = new Map();
      this.obstacles.forEach((o, i) => {
        const cx = Math.floor(o.x / this._spatialCellSize);
        const cz = Math.floor(o.z / this._spatialCellSize);
        const k = (cx + 1024) * 2048 + (cz + 1024);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(i);
      });
      return grid;
    },
    trainer: { root: { rotation: { y: 0 } }, play() {} },
    trainerYaw: 0,
    encounterCooldown: 0,
    callbacks: {},
    defeatedTrainers: new Set(),
    storyFlags: new Set(),
    ...extra,
  };
  Object.assign(ow, trainerSightMethods, { _restoreApproachedTrainers: worldStateMethods._restoreApproachedTrainers });
  ow._isTrainerRemoved = (t) => Boolean(t?.departed);
  return ow;
}

/**
 * First straight run "walkable, C x n (1..maxRun), walkable" on the real grid (horizontal first, then
 * vertical). `step` is the unit world offset from end `a` towards the blocker.
 * @returns {{ a: {x,z}, b: {x,z}, step: {x,z}, tiles: [number, number][] } | null} centres of the two walkable ends
 */
function findRun(code, maxRun = 4) {
  for (const [dx, dz] of [[1, 0], [0, 1]]) {
    for (let tz = 1; tz < POKERED_H - maxRun - 1; tz++) {
      for (let tx = 1; tx < POKERED_W - maxRun - 1; tx++) {
        if (!isWalkableTileCode(getPokeredTile(tx, tz))) continue;
        let n = 0;
        while (n < maxRun && getPokeredTile(tx + dx * (1 + n), tz + dz * (1 + n)) === code) n++;
        if (n === 0 || !isWalkableTileCode(getPokeredTile(tx + dx * (1 + n), tz + dz * (1 + n)))) continue;
        const tiles = Array.from({ length: n }, (_, i) => [tx + dx * (1 + i), tz + dz * (1 + i)]);
        return { a: tileToWorld(tx, tz), b: tileToWorld(tx + dx * (1 + n), tz + dz * (1 + n)), step: { x: dx * 1.4, z: dz * 1.4 }, tiles };
      }
    }
  }
  return null;
}

/** A horizontal stretch of 3+ walkable tiles (open ground). */
function findOpenRun(len = 4) {
  for (let tz = 1; tz < POKERED_H - 1; tz++) {
    for (let tx = 1; tx < POKERED_W - len; tx++) {
      let ok = true;
      for (let i = 0; i < len && ok; i++) ok = isWalkableTileCode(getPokeredTile(tx + i, tz));
      if (ok) return { a: tileToWorld(tx, tz), b: tileToWorld(tx + len - 1, tz) };
    }
  }
  return null;
}

const SIGHT_BLOCKERS = ['TREE', 'CLIFF', 'BUILDING', 'FENCE', 'WATER', 'CUT_TREE'];
// Trainers can only walk on walkable codes (+ water while already on water, + cleared Cut trees).
const WALK_BLOCKERS = ['TREE', 'CLIFF', 'BUILDING', 'FENCE', 'WATER', 'CUT_TREE', 'LEDGE_DOWN', 'LEDGE_LEFT', 'LEDGE_RIGHT'];

describe('overworld line of sight', () => {
  it('is clear across open ground', () => {
    const run = findOpenRun();
    expect(run).toBeTruthy();
    expect(makeOverworld()._hasLineOfSight(run.a.x, run.a.z, run.b.x, run.b.z)).toBe(true);
  });

  for (const name of SIGHT_BLOCKERS) {
    it(`is blocked by ${name}`, () => {
      const run = findRun(TILE_CODES[name]);
      expect(run, `no walkable-${name}-walkable run on the grid`).toBeTruthy();
      expect(makeOverworld()._hasLineOfSight(run.a.x, run.a.z, run.b.x, run.b.z)).toBe(false);
    });
  }

  it('sees over ledges', () => {
    const run = findRun(TILE_CODES.LEDGE_DOWN) || findRun(TILE_CODES.LEDGE_LEFT) || findRun(TILE_CODES.LEDGE_RIGHT);
    expect(run).toBeTruthy();
    expect(makeOverworld()._hasLineOfSight(run.a.x, run.a.z, run.b.x, run.b.z)).toBe(true);
  });

  it('sees through a Cut tree once it has been cleared', () => {
    const run = findRun(TILE_CODES.CUT_TREE, 1);
    expect(run).toBeTruthy();
    const [tx, tz] = run.tiles[0];
    const ow = makeOverworld({ cutBushesCleared: new Set([`${tx},${tz}`]) });
    expect(ow._hasLineOfSight(run.a.x, run.a.z, run.b.x, run.b.z)).toBe(true);
  });

  it('is blocked by box and round obstacles, but not inactive or ignored ones', () => {
    const run = findOpenRun(6);
    const mid = { x: (run.a.x + run.b.x) / 2, z: run.a.z };
    const box = { x: mid.x, z: mid.z, hw: 0.4, hd: 0.4 };
    const round = { x: mid.x, z: mid.z, radius: 0.6 };
    const los = (obs, ignore = null) => {
      const ow = makeOverworld({ obstacles: obs });
      return ow._hasLineOfSight(run.a.x, run.a.z, run.b.x, run.b.z, ignore);
    };
    expect(los([box])).toBe(false);
    expect(los([round])).toBe(false);
    expect(los([{ ...box, isActive: () => false }])).toBe(true);
    expect(los([box], box)).toBe(true);
    expect(los([{ ...round, radius: 0.3 }])).toBe(true); // tiny props never block sight
  });
});

describe('overworld approach walk', () => {
  for (const name of WALK_BLOCKERS) {
    it(`never steps onto ${name}`, () => {
      const run = findRun(TILE_CODES[name]);
      expect(run, `no walkable-${name}-walkable run on the grid`).toBeTruthy();
      const ow = makeOverworld();
      const t = { x: run.a.x, z: run.a.z, yaw: 0 };
      // Step from the walkable end 1 tile towards the blocker.
      expect(ow._isTrainerWalkBlocked(t, run.a.x + run.step.x, run.a.z + run.step.z)).toBe(true);
      // Moving inside the same tile is never blocked.
      expect(ow._isTrainerWalkBlocked(t, run.a.x + run.step.x * 0.2, run.a.z + run.step.z * 0.2)).toBe(false);
    });
  }

  it('walks through a cleared Cut tree', () => {
    const run = findRun(TILE_CODES.CUT_TREE, 1);
    const [tx, tz] = run.tiles[0];
    const ow = makeOverworld({ cutBushesCleared: new Set([`${tx},${tz}`]) });
    expect(ow._isTrainerWalkBlocked({ x: run.a.x, z: run.a.z }, run.a.x + run.step.x, run.a.z + run.step.z)).toBe(false);
  });

  it('stops at the blocker and challenges from where it stands', () => {
    const run = findRun(TILE_CODES.TREE, 2);
    const challenged = [];
    const ow = makeOverworld({ callbacks: { onTrainerChallenge: (d) => challenged.push(d.id) } });
    const t = { x: run.a.x, z: run.a.z, yaw: Math.PI / 2, data: { id: 'tr_test' }, defeated: false };
    ow._trainerApproach = { trainerEntity: t, phase: 'walk', timer: 0, walkTimer: 0 };
    ow._checkTrainerSight(0.25, 0, run.b.x, run.b.z, 100);
    expect(ow._trainerApproach.phase).toBe('finish');
    expect([t.x, t.z]).toEqual([run.a.x, run.a.z]);
    ow._checkTrainerSight(0.016, 0, run.b.x, run.b.z, 100);
    expect(challenged).toEqual(['tr_test']);
    expect(ow._trainerApproach).toBe(null);
  });

  it('drops the approach if the trainer is defeated meanwhile', () => {
    const run = findOpenRun(6);
    const ow = makeOverworld();
    const t = { x: run.a.x, z: run.a.z, yaw: 0, data: { id: 'x' }, defeated: true };
    ow._trainerApproach = { trainerEntity: t, phase: 'walk', timer: 0, walkTimer: 0 };
    ow._checkTrainerSight(0.1, 0, run.b.x, run.b.z, 100);
    expect(ow._trainerApproach).toBe(null);
  });

  it('records the post position before walking (spot alert)', () => {
    const run = findOpenRun(6);
    const ow = makeOverworld({ trainerPos: { x: run.b.x, z: run.b.z }, _formatTrainerName: () => 'T' });
    const t = { x: run.a.x, z: run.a.z, yaw: 1.25, data: { id: 'x' }, inst: { play() {}, root: null } };
    ow._triggerTrainerSightAlert(t);
    expect([t._approachHome.x, t._approachHome.z]).toEqual([run.a.x, run.a.z]);
    expect(ow._trainerApproach.phase).toBe('alert');
  });

  // Regression: the alert used to turn the trainer towards the player BEFORE recording _approachHome,
  // so a returned trainer kept facing where the player stood (its sight cone moved).
  it('records the original facing as part of the post, then turns towards the player', () => {
    const run = findOpenRun(6);
    const ow = makeOverworld({ trainerPos: { x: run.b.x, z: run.b.z }, _formatTrainerName: () => 'T' });
    const t = { x: run.a.x, z: run.a.z, yaw: -1.25, data: { id: 'x' }, inst: { play() {}, root: null } };
    ow._triggerTrainerSightAlert(t);
    expect(t._approachHome.yaw).toBe(-1.25);
    expect(t.yaw).toBeCloseTo(Math.atan2(run.b.x - run.a.x, run.b.z - run.a.z), 6);
  });
});

describe('overworld trainers return to their posts', () => {
  it('undefeated trainers go back, defeated trainers stay where the battle was', () => {
    const run = findOpenRun(6);
    const home = { x: run.a.x, z: run.a.z, yaw: 0.5 };
    const moved = { x: run.b.x, z: run.b.z };
    const live = { ...moved, yaw: 2, defeated: false, _approachHome: { ...home }, obstacleRef: { x: moved.x, z: moved.z } };
    const beaten = { ...moved, yaw: 2, defeated: true, _approachHome: { ...home } };
    const ow = makeOverworld({ trainerEntities: [live, beaten] });
    ow._restoreApproachedTrainers();
    expect([live.x, live.z, live.yaw]).toEqual([home.x, home.z, home.yaw]);
    expect(live.obstacleRef).toEqual({ x: home.x, z: home.z });
    expect(live._approachHome).toBe(null);
    expect([beaten.x, beaten.z]).toEqual([moved.x, moved.z]);
    expect(beaten._approachHome).toBe(null);
  });
});

// ---------------------------------------------------------------------------------------------
// Indoors
// ---------------------------------------------------------------------------------------------

const S = 1.25;
/** Synthetic room: a w x 1 corridor of FLOOR with tile `mid` in the middle (x = 2), w = 5. */
function corridor(mid, { boxes = [] } = {}) {
  const w = 5;
  const h = 1;
  const tiles = new Uint8Array(w * h).fill(INTERIOR_TILES.FLOOR);
  tiles[2] = mid;
  return { id: 'test_room', offsetX: 0, boxes, entities: [], tileGrid: { w, h, tileSize: S, tiles, halfW: (w * S) / 2, halfD: (h * S) / 2 } };
}
/** Local centre of tile (tx, 0) in a corridor room. */
const cx = (room, tx) => (tx + 0.5) * S - room.tileGrid.halfW;

function makeInteriors({ keyItems = [], badges = [], storyFlags = [], defeatedTrainers = [], switchOn = false } = {}) {
  const im = Object.create(InteriorManager.prototype);
  Object.assign(im, trainerMethods);
  im.state = {
    keyItems: new Set(keyItems),
    badges: new Set(badges),
    storyFlags: new Set(storyFlags),
    defeatedTrainers: new Set(defeatedTrainers),
  };
  im._mansionSwitchState = switchOn;
  im._vermilionSolved = false;
  im._silphCardDoorOpen = false;
  im._silphCardKeyTaken = false;
  im.rooms = new Map();
  return im;
}

const INDOOR_ALWAYS_SOLID = ['VOID', 'WALL', 'PROP', 'COUNTER', 'TABLE', 'SHELF', 'INVISIBLE_WALL', 'TRASH_CAN'];
const INDOOR_OPEN = ['FLOOR', 'PATH', 'TALL_GRASS', 'STAIR_UP', 'STAIR_DOWN', 'WARP_PAD', 'DOOR', 'HEAL_PAD', 'HOLE', 'SPIN_STOP', 'HIDDEN_STAIRS'];

describe('indoor line of sight', () => {
  const sees = (im, room) => im._hasLineOfSight(room, cx(room, 0), 0, cx(room, 4), 0);

  for (const name of INDOOR_ALWAYS_SOLID) {
    it(`is blocked by ${name}`, () => {
      expect(sees(makeInteriors(), corridor(INTERIOR_TILES[name]))).toBe(false);
    });
  }
  for (const name of INDOOR_OPEN) {
    it(`is clear over ${name}`, () => {
      expect(sees(makeInteriors(), corridor(INTERIOR_TILES[name]))).toBe(true);
    });
  }

  it('WATER blocks unless the player can Surf (uses the shared solid-tile rule)', () => {
    const room = corridor(INTERIOR_TILES.WATER);
    expect(sees(makeInteriors(), room)).toBe(false);
    expect(sees(makeInteriors({ keyItems: ['hm03_surf'], badges: ['soul_badge'] }), room)).toBe(true);
  });

  it('Mansion gates follow the switch (GATE_A open when ON, GATE_B open when OFF)', () => {
    expect(sees(makeInteriors({ switchOn: false }), corridor(INTERIOR_TILES.GATE_A))).toBe(false);
    expect(sees(makeInteriors({ switchOn: true }), corridor(INTERIOR_TILES.GATE_A))).toBe(true);
    expect(sees(makeInteriors({ switchOn: false }), corridor(INTERIOR_TILES.GATE_B))).toBe(true);
    expect(sees(makeInteriors({ switchOn: true }), corridor(INTERIOR_TILES.GATE_B))).toBe(false);
  });

  it('a closed CARD_DOOR blocks', () => {
    expect(sees(makeInteriors(), corridor(INTERIOR_TILES.CARD_DOOR))).toBe(false);
  });

  it('dynamic colliders (Cut bushes, quiz barriers) block only while active', () => {
    const mk = (active) => corridor(INTERIOR_TILES.CUT_BUSH, { boxes: [{ x: 0, z: 0, hw: 0.5, hd: 0.5, checkActive: () => active }] });
    expect(sees(makeInteriors(), mk(true))).toBe(false);
    expect(sees(makeInteriors(), mk(false))).toBe(true);
  });

  it('the grid edge blocks', () => {
    const room = corridor(INTERIOR_TILES.FLOOR);
    expect(makeInteriors()._hasLineOfSight(room, cx(room, 0), 0, cx(room, 0), 5 * S)).toBe(false);
  });
});

describe('indoor approach walk', () => {
  const blockedStep = (im, room) => im._isIndoorTrainerWalkBlocked(room, { x: cx(room, 1), z: 0 }, cx(room, 2), 0);

  for (const name of [...INDOOR_ALWAYS_SOLID, 'WATER', 'CARD_DOOR']) {
    it(`never steps onto ${name}`, () => {
      expect(blockedStep(makeInteriors(), corridor(INTERIOR_TILES[name]))).toBe(true);
    });
  }

  it('never walks into water, even when the player can Surf', () => {
    const im = makeInteriors({ keyItems: ['hm03_surf'], badges: ['soul_badge'] });
    expect(blockedStep(im, corridor(INTERIOR_TILES.WATER))).toBe(true);
  });

  for (const name of INDOOR_OPEN) {
    it(`walks over ${name}`, () => {
      expect(blockedStep(makeInteriors(), corridor(INTERIOR_TILES[name]))).toBe(false);
    });
  }

  it('Mansion gates block the walk exactly when they block movement', () => {
    expect(blockedStep(makeInteriors({ switchOn: false }), corridor(INTERIOR_TILES.GATE_A))).toBe(true);
    expect(blockedStep(makeInteriors({ switchOn: true }), corridor(INTERIOR_TILES.GATE_A))).toBe(false);
    expect(blockedStep(makeInteriors({ switchOn: true }), corridor(INTERIOR_TILES.GATE_B))).toBe(true);
  });

  it('leaving the grid is blocked; moving within a tile is not', () => {
    const room = corridor(INTERIOR_TILES.FLOOR);
    const im = makeInteriors();
    expect(im._isIndoorTrainerWalkBlocked(room, { x: cx(room, 0), z: 0 }, cx(room, 0) - S, 0)).toBe(true);
    expect(im._isIndoorTrainerWalkBlocked(room, { x: cx(room, 0), z: 0 }, cx(room, 0) + 0.2, 0)).toBe(false);
  });
});

describe('indoor trainers return to their posts', () => {
  it('undefeated trainers go back, defeated trainers stay', () => {
    const im = makeInteriors({ defeatedTrainers: ['beaten'] });
    const home = { x: 1, z: 2, yaw: 0.25 };
    const live = { x: 5, z: 6, yaw: 3, trainer: { id: 'live' }, _approachHome: { ...home }, obstacleRef: { x: 5, z: 6 } };
    const beaten = { x: 5, z: 6, yaw: 3, trainer: { id: 'beaten' }, _approachHome: { ...home } };
    im.rooms.set('r', { entities: [live, beaten] });
    im._restoreApproachedTrainers();
    expect([live.x, live.z, live.yaw]).toEqual([1, 2, 0.25]);
    expect(live.obstacleRef).toEqual({ x: 1, z: 2 });
    expect(live._approachHome).toBe(null);
    expect([beaten.x, beaten.z]).toEqual([5, 6]);
    expect(beaten._approachHome).toBe(null);
  });

  it('the alert records the post once (a second alert keeps the original post)', () => {
    const im = makeInteriors();
    im.trainerPos = { x: 4, z: 0 };
    im.callbacks = {};
    const room = { id: 'r', offsetX: 0 };
    const ent = { x: 0, z: 0, yaw: 0.5, trainer: { id: 't', name: 'T' } };
    im._startIndoorTrainerAlert(room, ent);
    ent.x = 2; // walked part-way
    im._startIndoorTrainerAlert(room, ent);
    expect(ent._approachHome).toEqual({ x: 0, z: 0, yaw: 0.5 });
  });
});
