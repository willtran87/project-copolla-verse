/**
 * dungeonBuilder submodule: room constants, tile size/coords and tile-grid queries (walkability, push, stairs, facing), instanced-layer helper.
 * Split verbatim out of dungeonBuilder.js (pure refactor); import the public API from ../dungeonBuilder.js.
 */
import * as THREE from 'three';
import { sharedDungeonGeo } from '../dungeonStyles.js';
import { DUNGEON_TILES } from '../../data/pokeredDungeonData.js';

// S.S. Anne cabins / crew quarters that get real ship_bunk.glb bunks
const SS_ANNE_BUNK_ROOMS = new Set(['ss_anne_1f_rooms', 'ss_anne_2f_rooms', 'ss_anne_b1f_rooms', 'ss_anne_b1f']);
// Canonical Pokered switch statue wall tiles carved visually into recessed alcoves (collision stays solid)
// Mansion statue switches: [x, y] wall tiles, pressed facing up from the tile below. A floor may have
// several (B1F has two, as in pokered); every switch toggles the same global switch state
// (InteriorManager.toggleMansionSwitch, persisted as story flag 'mansion_switch_on').
const MANSION_SWITCH_TILES = {
  pokemon_mansion: [[2, 5]],
  pokemon_mansion_2f: [[2, 11]],
  pokemon_mansion_3f: [[10, 5]],
  pokemon_mansion_b1f: [[18, 25], [20, 3]],
};
// Compact dungeon rooms whose south-perimeter walls are cut down to low wainscot height for clear 3/4 sightlines
const CUTAWAY_SOUTH_ROOMS = new Set([
  'rocket_hideout_elevator',
  'silph_co_elevator',
  'ss_anne_kitchen',
  'ss_anne_captains_room',
]);

export const DUNGEON_TILE_SIZE = 1.25;
const S = DUNGEON_TILE_SIZE;

const KEY_ITEM_PICKUPS = new Set([
  'silph_scope',
  'lift_key',
  'secret_key',
  'card_key',
  'helix_fossil',
  'dome_fossil',
  'old_amber',
  'gold_teeth',
  'oaks_parcel',
  'ss_ticket',
  'poke_flute',
  'town_map',
  'bicycle',
  'bike_voucher',
]);

function hash2D(tx, ty) {
  let h = (tx * 374761393 + ty * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function tileToLocal(spec, tx, ty) {
  const halfW = (spec.w * S) * 0.5;
  const halfD = (spec.h * S) * 0.5;
  return {
    x: (tx + 0.5) * S - halfW,
    z: (ty + 0.5) * S - halfD,
  };
}

export function localToTile(grid, lx, lz) {
  const tx = Math.floor((lx + grid.halfW) / S);
  const ty = Math.floor((lz + grid.halfD) / S);
  return { tx, ty };
}

function tileAt(tiles, w, h, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= w || ty >= h) return DUNGEON_TILES.VOID;
  return tiles[ty * w + tx];
}

function isWallOrVoid(t) {
  return t === DUNGEON_TILES.VOID || t === DUNGEON_TILES.WALL;
}

function isWalkableBase(t) {
  return (
    t !== DUNGEON_TILES.VOID &&
    t !== DUNGEON_TILES.WALL &&
    t !== DUNGEON_TILES.PROP &&
    t !== DUNGEON_TILES.WATER &&
    t !== DUNGEON_TILES.CARD_DOOR
  );
}

function sharedGeo(key, factory) {
  return sharedDungeonGeo(key, factory);
}

function buildInstancedLayer(parent, geo, mat, transforms, colors = null, { castShadow = false, receiveShadow = true } = {}) {
  if (!transforms.length) return null;
  const mesh = new THREE.InstancedMesh(geo, mat, transforms.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const c = new THREE.Color();

  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    p.set(t.x, t.y, t.z);
    e.set(t.rx || 0, t.ry || 0, t.rz || 0);
    q.setFromEuler(e);
    sc.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
    m.compose(p, q, sc);
    mesh.setMatrixAt(i, m);
    if (colors) {
      c.setHex(colors[i]);
      mesh.setColorAt(i, c);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (colors && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function pickOpenAdjacentYaw(tiles, w, h, tx, ty, fallbackYaw = 0) {
  // Yaw in Three.js (+Z = 0, +X = PI/2, -Z = PI, -X = -PI/2)
  const dirs = [
    [0, 1, 0],
    [1, 0, Math.PI * 0.5],
    [-1, 0, -Math.PI * 0.5],
    [0, -1, Math.PI],
  ];
  for (const [dx, dy, yaw] of dirs) {
    const nt = tileAt(tiles, w, h, tx + dx, ty + dy);
    if (isWalkableBase(nt)) return yaw;
  }
  return fallbackYaw;
}

function findNearestWalkable(tiles, w, h, tx, ty, maxR = 2) {
  const cur = tileAt(tiles, w, h, tx, ty);
  if (isWalkableBase(cur)) return { x: tx, y: ty };
  for (let r = 1; r <= maxR; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = tx + dx;
        const ny = ty + dy;
        if (isWalkableBase(tileAt(tiles, w, h, nx, ny))) {
          return { x: nx, y: ny };
        }
      }
    }
  }
  return { x: tx, y: ty };
}

function findPushDestination(tiles, w, h, tx, ty, occupied = null) {
  // Prefer pushing onto an adjacent floor/path tile or hole tile so boulders can always move 1 tile out of the way.
  // `occupied` ("x,y" keys) holds tiles claimed by other boulders (start tiles + already-assigned destinations):
  // pushing onto one would stack two boulders and could seal the player in (Seafoam B3F boulder_3/boulder_4).
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const [dx, dy] of dirs) {
    const nx = tx + dx;
    const ny = ty + dy;
    if (occupied?.has(`${nx},${ny}`)) continue;
    const nt = tileAt(tiles, w, h, nx, ny);
    if (nt === DUNGEON_TILES.HOLE || isWalkableBase(nt)) {
      return { x: nx, y: ny };
    }
  }
  return { x: tx + 1, y: ty };
}

function getStairTarget(spec, tx, ty, tiles) {
  // Local +Z is the open-approach side of the staircase:
  // South (+Z, dy=+1) => yaw=0, East (+X, dx=+1) => yaw=+PI/2,
  // West (-X, dx=-1) => yaw=-PI/2, North (-Z, dy=-1) => yaw=PI.
  const dirs = [
    [0, 1, 0],
    [1, 0, Math.PI * 0.5],
    [-1, 0, -Math.PI * 0.5],
    [0, -1, Math.PI],
  ];
  let bestYaw = 0;
  let bestScore = -1;
  for (let i = 0; i < dirs.length; i++) {
    const [dx, dy, yaw] = dirs[i];
    const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
    if (!isWalkableBase(nt) || nt === DUNGEON_TILES.STAIR_UP || nt === DUNGEON_TILES.STAIR_DOWN) {
      continue;
    }
    const opp = tileAt(tiles, spec.w, spec.h, tx - dx, ty - dy);
    const oppClosed = isWallOrVoid(opp) || opp === DUNGEON_TILES.PROP ? 10 : 0;
    const score = oppClosed + (dirs.length - i);
    if (score > bestScore) {
      bestScore = score;
      bestYaw = yaw;
    }
  }
  return bestYaw;
}

function isPlainOpenFloor(t) {
  return t === DUNGEON_TILES.FLOOR || t === DUNGEON_TILES.PATH || t === DUNGEON_TILES.TALL_GRASS;
}

function isCabinDoorWarp(spec, roomId, warp) {
  if (spec?.tileset !== 'SHIP' || !warp) return false;
  const target = warp.warpTo || '';
  if (/_rooms|captains_room|kitchen/.test(target)) return true;
  if (/_rooms|captains_room|kitchen/.test(roomId || '')) return true;
  return false;
}

function getPropFacingYaw(tiles, w, h, tx, ty, fallbackYaw = 0) {
  const dirs = [
    [0, 1, 0],
    [1, 0, Math.PI * 0.5],
    [-1, 0, -Math.PI * 0.5],
    [0, -1, Math.PI],
  ];
  let bestYaw = fallbackYaw;
  let bestScore = -1;
  for (let i = 0; i < dirs.length; i++) {
    const [dx, dy, yaw] = dirs[i];
    const nt = tileAt(tiles, w, h, tx + dx, ty + dy);
    if (!isWalkableBase(nt)) continue;
    const opp = tileAt(tiles, w, h, tx - dx, ty - dy);
    const oppSolid = isWallOrVoid(opp) || opp === DUNGEON_TILES.PROP ? 10 : 0;
    const openBonus = isPlainOpenFloor(nt) ? 4 : 0;
    const score = oppSolid + openBonus + (dirs.length - i);
    if (score > bestScore) {
      bestScore = score;
      bestYaw = yaw;
    }
  }
  return bestYaw;
}

function resolvePortalFacing(tiles, w, h, tx, ty) {
  const nT = tileAt(tiles, w, h, tx, ty - 1);
  const sT = tileAt(tiles, w, h, tx, ty + 1);
  const wT = tileAt(tiles, w, h, tx - 1, ty);
  const eT = tileAt(tiles, w, h, tx + 1, ty);
  const nWall = ty === 0 || isWallOrVoid(nT);
  const sWall = ty === h - 1 || isWallOrVoid(sT);
  const wWall = tx === 0 || isWallOrVoid(wT);
  const eWall = tx === w - 1 || isWallOrVoid(eT);

  // Prefer facing directly inward from a map boundary toward plain walkable floor
  if (ty === 0 && isPlainOpenFloor(sT)) return [0, 1];
  if (ty === h - 1 && isPlainOpenFloor(nT)) return [0, -1];
  if (tx === 0 && isPlainOpenFloor(eT)) return [1, 0];
  if (tx === w - 1 && isPlainOpenFloor(wT)) return [-1, 0];
  if (nWall && !sWall) return [0, 1];
  if (sWall && !nWall) return [0, -1];
  if (wWall && !eWall) return [1, 0];
  if (eWall && !wWall) return [-1, 0];
  if (ty === 0 && !sWall) return [0, 1];
  if (ty === h - 1 && !nWall) return [0, -1];
  if (tx === 0 && !eWall) return [1, 0];
  if (tx === w - 1 && !wWall) return [-1, 0];
  if (ty === 0) return [0, 1];
  if (ty === h - 1) return [0, -1];
  if (tx === 0) return [1, 0];
  if (tx === w - 1) return [-1, 0];
  return [0, 1];
}

export {
  SS_ANNE_BUNK_ROOMS, MANSION_SWITCH_TILES, CUTAWAY_SOUTH_ROOMS, S, KEY_ITEM_PICKUPS, hash2D,
  tileAt, isWallOrVoid, isWalkableBase, sharedGeo, buildInstancedLayer, pickOpenAdjacentYaw,
  findNearestWalkable, findPushDestination, getStairTarget, isCabinDoorWarp, getPropFacingYaw,
  resolvePortalFacing,
};
