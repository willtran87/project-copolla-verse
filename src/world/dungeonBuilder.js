import * as THREE from 'three';
import {
  getStdMat,
  getEmissiveMat,
  buildFacetedRockGeo,
  sharedDungeonGeo,
  mergePartGeometries,
  getDungeonStyle,
  getTallGrassTuftGeo,
  getPineCrownGeo,
  getOakCrownGeo,
  getCrystalClusterGeo,
  getPropGeometries,
  createDiaryOfDrJoeProp,
  JOE_GRAVESTONE_EPITAPHS,
} from './dungeonStyles.js';
import { DUNGEON_TILES, decodeDungeonTiles } from '../data/pokeredDungeonData.js';
import { ITEMS } from '../data/items.js';
import {
  POKERED_ALL_INTERIOR_TRAINERS,
  POWER_PLANT_VOLTORB_TRAPS,
} from '../data/pokeredAllTrainers.js';
import {
  buildFacetedStrengthBoulder,
  createFramedJoePortrait,
  createJoeFloorCrestMesh,
} from './interiorStyles.js';
import { instantiateModel } from '../engine/assetLoader.js';
import { getWallThemeConfig, getWallSurfaceMaterial } from './wallTextures.js';
import { decorateArchitecturalWalls } from './wallDetailBuilder.js';
import { HERO_URLS, placeGlbInstances } from './interiorHeroProps.js';

// S.S. Anne cabins / crew quarters that get real ship_bunk.glb bunks
const SS_ANNE_BUNK_ROOMS = new Set(['ss_anne_1f_rooms', 'ss_anne_2f_rooms', 'ss_anne_b1f_rooms', 'ss_anne_b1f']);
// Canonical Pokered switch statue wall tiles carved visually into recessed alcoves (collision stays solid)
const MANSION_SWITCH_TILES = {
  pokemon_mansion: [2, 5],
  pokemon_mansion_2f: [2, 11],
  pokemon_mansion_3f: [10, 5],
  pokemon_mansion_b1f: [18, 25],
};
// Compact dungeon rooms whose south-perimeter walls are cut down to low wainscot height for clear 3/4 sightlines
const CUTAWAY_SOUTH_ROOMS = new Set([
  'rocket_hideout_elevator',
  'silph_co_elevator',
  'ss_anne_kitchen',
  'ss_anne_captains_room',
]);
import {
  getBiomePropGeometries,
  getCavernWallSet,
  getTintedCavernMats,
  getCavernWallMat,
} from './dungeonBiomeProps.js';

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

function buildStaircaseMesh(parentGroup, x, z, isUp, yaw, pal) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.rotation.y = yaw;
  parentGroup.add(grp);

  const treadMat = getStdMat(pal.stair, { roughness: 0.72, metalness: 0.06, flatShading: true });
  const riserMat = getStdMat(pal.wallCap, { roughness: 0.88, metalness: 0.04, flatShading: true });
  const railMat = getStdMat(pal.curb ?? pal.wallCap, { roughness: 0.82, metalness: 0.08, flatShading: true });
  const shaftMat = getStdMat(0x060911, { roughness: 0.98, metalness: 0.02, flatShading: true });

  const steps = 4;
  const stepD = (S * 0.78) / steps;

  if (isUp) {
    const amberEmissive = getEmissiveMat(0xf59e0b, 0xd97706, 0.5, { roughness: 0.3, flatShading: true });
    for (let i = 0; i < steps; i++) {
      const sz = S * 0.36 - (i + 0.5) * stepD;
      const h = (i + 1) * 0.16;
      const riser = new THREE.Mesh(
        sharedGeo(`stUpRiser_${i}`, () => new THREE.BoxGeometry(S * 0.76, h, stepD * 0.96)),
        riserMat
      );
      riser.position.set(0, h * 0.5, sz);
      riser.castShadow = false;
      riser.receiveShadow = true;
      grp.add(riser);

      const nosing = new THREE.Mesh(
        sharedGeo('stUpNosing', () => new THREE.BoxGeometry(S * 0.78, 0.035, stepD * 1.02)),
        treadMat
      );
      nosing.position.set(0, h + 0.004, sz);
      nosing.castShadow = false;
      nosing.receiveShadow = true;
      grp.add(nosing);
    }

    // Side curbs + handrail caps
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(
        sharedGeo('stUpCurb', () => new THREE.BoxGeometry(0.11, 0.66, S * 0.88)),
        railMat
      );
      curb.position.set(side * (S * 0.43), 0.33, -0.02);
      curb.castShadow = false;
      curb.receiveShadow = true;
      grp.add(curb);

      const post = new THREE.Mesh(
        sharedGeo('stUpPost', () => new THREE.BoxGeometry(0.14, 0.08, 0.14)),
        amberEmissive
      );
      post.position.set(side * (S * 0.43), 0.68, -S * 0.36);
      grp.add(post);
    }

    // Warm amber top landing trim & entry threshold trim
    const topBar = new THREE.Mesh(
      sharedGeo('stAmberTop', () => new THREE.BoxGeometry(S * 0.74, 0.045, 0.12)),
      amberEmissive
    );
    topBar.position.set(0, 0.665, -S * 0.34);
    grp.add(topBar);

    const entryStrip = new THREE.Mesh(
      sharedGeo('stEntryStrip', () => new THREE.BoxGeometry(S * 0.74, 0.024, 0.08)),
      amberEmissive
    );
    entryStrip.position.set(0, 0.012, S * 0.42);
    grp.add(entryStrip);
  } else {
    // Recessed dark stairwell shaft (no floor slab beneath STAIR_DOWN!)
    const shaftFloor = new THREE.Mesh(
      sharedGeo('stDnShaftBot', () => new THREE.BoxGeometry(S * 0.96, 0.06, S * 0.96)),
      shaftMat
    );
    shaftFloor.position.set(0, -0.39, 0);
    grp.add(shaftFloor);

    const shaftBack = new THREE.Mesh(
      sharedGeo('stDnShaftBack', () => new THREE.BoxGeometry(S * 0.96, 0.42, 0.08)),
      shaftMat
    );
    shaftBack.position.set(0, -0.19, -S * 0.45);
    grp.add(shaftBack);

    for (const side of [-1, 1]) {
      const shaftSide = new THREE.Mesh(
        sharedGeo('stDnShaftSide', () => new THREE.BoxGeometry(0.08, 0.42, S * 0.96)),
        shaftMat
      );
      shaftSide.position.set(side * (S * 0.45), -0.19, 0);
      grp.add(shaftSide);
    }

    // Visible descending steps from +Z (approach) down toward -Z
    for (let i = 0; i < steps; i++) {
      const sz = S * 0.34 - (i + 0.5) * stepD;
      const yTop = -0.055 - i * 0.075;
      const stepBody = new THREE.Mesh(
        sharedGeo('stDnStep', () => new THREE.BoxGeometry(S * 0.76, 0.09, stepD * 0.96)),
        riserMat
      );
      stepBody.position.set(0, yTop - 0.045, sz);
      stepBody.receiveShadow = true;
      grp.add(stepBody);

      const tread = new THREE.Mesh(
        sharedGeo('stDnTread', () => new THREE.BoxGeometry(S * 0.76, 0.025, stepD * 0.98)),
        treadMat
      );
      tread.position.set(0, yTop + 0.004, sz);
      tread.receiveShadow = true;
      grp.add(tread);
    }

    const cyanMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.55, { roughness: 0.28, flatShading: true });
    const goldMat = getEmissiveMat(0xfacc15, 0xca8a04, 0.38, { roughness: 0.32, flatShading: true });

    // Low side rails framing the descending pit
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(
        sharedGeo('stDnCurb', () => new THREE.BoxGeometry(0.10, 0.16, S * 0.92)),
        railMat
      );
      curb.position.set(side * (S * 0.43), 0.08, -0.02);
      curb.castShadow = false;
      curb.receiveShadow = true;
      grp.add(curb);

      const post = new THREE.Mesh(
        sharedGeo('stDnPost', () => new THREE.BoxGeometry(0.13, 0.12, 0.13)),
        goldMat
      );
      post.position.set(side * (S * 0.43), 0.16, S * 0.40);
      grp.add(post);
    }

    // Crisp cyan & gold threshold trim facing the open walkable approach (+Z)
    const cyanBar = new THREE.Mesh(
      sharedGeo('stDnCyanBar', () => new THREE.BoxGeometry(S * 0.72, 0.032, 0.09)),
      cyanMat
    );
    cyanBar.position.set(0, 0.014, S * 0.43);
    grp.add(cyanBar);

    const goldSub = new THREE.Mesh(
      sharedGeo('stDnGoldSub', () => new THREE.BoxGeometry(S * 0.78, 0.018, 0.13)),
      goldMat
    );
    goldSub.position.set(0, 0.006, S * 0.43);
    grp.add(goldSub);
  }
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

function buildPortalArchway(parentGroup, spec, style, roomId, span) {
  const { minX, maxX, minY, maxY, dx, dy, isElevator, isCabinDoor } = span;
  const cx = ((minX + maxX) * 0.5 + 0.5) * S - (spec.w * S) * 0.5;
  const cz = ((minY + maxY) * 0.5 + 0.5) * S - (spec.h * S) * 0.5;
  const spanCount = dx === 0 ? maxX - minX + 1 : maxY - minY + 1;
  const spanW = spanCount * S;

  // Yaw aligns local +Z with the open approach direction (dx, dy)
  let yaw = 0;
  if (dy === 1) yaw = 0;
  else if (dy === -1) yaw = Math.PI;
  else if (dx === 1) yaw = Math.PI * 0.5;
  else if (dx === -1) yaw = -Math.PI * 0.5;

  const grp = new THREE.Group();
  grp.position.set(cx, 0, cz);
  grp.rotation.y = yaw;
  parentGroup.add(grp);

  const archZ = -S * 0.43;
  const pillarHalfX = Math.max(0.46, spanW * 0.5 - 0.11);
  const { tileset, complex, pal } = style;

  if (tileset === 'FOREST') {
    const postMat = getStdMat(0x5c2d0c, { roughness: 0.86, metalness: 0.03, flatShading: true });
    const beamMat = getStdMat(0x78350f, { roughness: 0.84, metalness: 0.03, flatShading: true });
    const mossMat = getStdMat(0x166534, { roughness: 0.82, metalness: 0.02, flatShading: true });
    const signMat = getStdMat(0xfef3c7, { roughness: 0.74, metalness: 0.02, flatShading: true });

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(sharedGeo('archForestPost', () => new THREE.CylinderGeometry(0.14, 0.18, 2.35, 6)), postMat);
      post.position.set(side * pillarHalfX, 1.175, archZ);
      post.castShadow = true;
      grp.add(post);

      const collar = new THREE.Mesh(sharedGeo('archForestCollar', () => new THREE.CylinderGeometry(0.20, 0.20, 0.16, 6)), beamMat);
      collar.position.set(side * pillarHalfX, 0.08, archZ);
      grp.add(collar);

      const brace = new THREE.Mesh(sharedGeo('archForestBrace', () => new THREE.BoxGeometry(0.11, 0.52, 0.11)), beamMat);
      brace.position.set(side * (pillarHalfX - 0.22), 1.96, archZ);
      brace.rotation.z = side * 0.72;
      grp.add(brace);
    }

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(pillarHalfX * 2 + 0.44, 0.24, 0.26), beamMat);
    lintel.position.set(0, 2.28, archZ);
    lintel.castShadow = true;
    grp.add(lintel);

    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(pillarHalfX * 2 + 0.62, 0.14, 0.36), postMat);
    roofCap.position.set(0, 2.45, archZ);
    grp.add(roofCap);

    for (const mx of [-pillarHalfX * 0.5, pillarHalfX * 0.45]) {
      const moss = new THREE.Mesh(sharedGeo('archForestMoss', () => new THREE.BoxGeometry(0.62, 0.12, 0.24)), mossMat);
      moss.position.set(mx, 2.54, archZ);
      grp.add(moss);
    }

    const plaque = new THREE.Mesh(sharedGeo('archForestSign', () => new THREE.BoxGeometry(0.96, 0.24, 0.06)), signMat);
    plaque.position.set(0, 2.28, archZ + 0.14);
    grp.add(plaque);
    return;
  }

  // Architectural / Cavern / Ship / Cemetery / Facility Portal Archway
  const isCavern = tileset === 'CAVERN';
  const isShip = tileset === 'SHIP';
  const isCemetery = tileset === 'CEMETERY';
  const pillarW = spanCount === 1 ? 0.18 : 0.24;
  const pillarH = 2.24;
  const pillarColor = isCavern ? pal.wall : isShip ? 0x5b321b : pal.baseboard ?? pal.wallCap;
  const trimColor = isShip
    ? 0xd97706
    : isCemetery
    ? 0xa78bfa
    : complex === 'power_plant'
    ? 0xf59e0b
    : complex === 'rocket_hideout'
    ? 0xdc2626
    : complex === 'silph_co'
    ? 0x22d3ee
    : complex === 'pokemon_mansion'
    ? 0x991b1b
    : pal.accent ?? 0xf59e0b;

  const pillarMat = getStdMat(pillarColor, { roughness: isShip ? 0.72 : 0.82, metalness: 0.08, flatShading: true });
  const lintelMat = getStdMat(
    isShip ? 0x3b1f0f : pal.wallCap ?? pal.cornice ?? 0x334155,
    { roughness: 0.78, metalness: 0.1, flatShading: true }
  );
  const trimMat = getStdMat(trimColor, { roughness: isShip ? 0.36 : 0.45, metalness: isShip ? 0.46 : 0.22, flatShading: true });
  const glowColor = isCavern
    ? pal.accent ?? 0xf59e0b
    : isShip
    ? 0xfde047
    : isCemetery
    ? 0xc084fc
    : complex === 'rocket_hideout'
    ? 0xef4444
    : complex === 'silph_co'
    ? 0x22d3ee
    : 0xfacc15;
  const beaconMat = getEmissiveMat(glowColor, glowColor, 0.7, { roughness: 0.25, flatShading: true });
  const portalVoidMat = getStdMat(0x060911, { roughness: 0.96, flatShading: true });
  const totalW = pillarHalfX * 2 + pillarW + 0.16;

  // South-edge cutaway doorway jamb bollards (~0.85m tall) so the 3/4 camera is never blocked
  if (dy === -1) {
    const sillMat = getStdMat(isShip ? 0x94a3b8 : 0x64748b, { roughness: 0.76, metalness: 0.08, flatShading: true });
    const kickMat = getStdMat(isShip ? 0xeab308 : trimColor, { roughness: 0.42, metalness: 0.42, flatShading: true });
    const sill = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.055, 0.24), sillMat);
    sill.position.set(0, 0.025, archZ);
    sill.receiveShadow = true;
    grp.add(sill);

    const kick = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.6, totalW - 0.32), 0.018, 0.06), kickMat);
    kick.position.set(0, 0.056, archZ - 0.03);
    grp.add(kick);

    const bollardJambMat = isShip
      ? getStdMat(0x6b3a20, { roughness: 0.7, metalness: 0.06, flatShading: true })
      : pillarMat;
    const bollardCapMat = isShip
      ? getStdMat(0xf5ebd6, { roughness: 0.65, metalness: 0.12, flatShading: true })
      : trimMat;

    for (const side of [-1, 1]) {
      const px = side * pillarHalfX;
      const plinth = new THREE.Mesh(
        sharedGeo(`cutPlinth_${pillarW}`, () => new THREE.BoxGeometry(pillarW + 0.08, 0.14, 0.26)),
        lintelMat
      );
      plinth.position.set(px, 0.07, archZ);
      plinth.castShadow = false;
      grp.add(plinth);

      if (isCavern) {
        const cairn = new THREE.Mesh(
          sharedGeo(`cutCavPil_${roomId}`, () => buildFacetedRockGeo(0.14, 0.19, 0.72, 6, 2, 0.12, 0.04, 23)),
          pillarMat
        );
        cairn.position.set(px, 0.12, archZ);
        cairn.castShadow = false;
        grp.add(cairn);
      } else {
        const jamb = new THREE.Mesh(
          sharedGeo(`cutJamb_${pillarW}`, () => new THREE.BoxGeometry(pillarW, 0.66, 0.22)),
          bollardJambMat
        );
        jamb.position.set(px, 0.47, archZ);
        jamb.castShadow = false;
        grp.add(jamb);
      }

      const cap = new THREE.Mesh(
        sharedGeo(`cutCap_${pillarW}`, () => new THREE.BoxGeometry(pillarW + 0.08, 0.08, 0.26)),
        bollardCapMat
      );
      cap.position.set(px, 0.84, archZ);
      cap.castShadow = false;
      grp.add(cap);

      const pip = new THREE.Mesh(
        sharedGeo('cutPip', () => new THREE.BoxGeometry(0.10, 0.10, 0.06)),
        isCabinDoor ? trimMat : beaconMat
      );
      pip.position.set(px, 0.60, archZ + 0.12);
      grp.add(pip);
    }
    return;
  }

  // S.S. Anne framed mahogany cabin door with brass porthole trim (north/west/east walls)
  if (isCabinDoor) {
    const mahoganyMat = getStdMat(0x5b321b, { roughness: 0.72, metalness: 0.06, flatShading: true });
    const leafMat = getStdMat(0x7c3f1d, { roughness: 0.66, metalness: 0.06, flatShading: true });
    const insetMat = getStdMat(0x4a2511, { roughness: 0.76, metalness: 0.04, flatShading: true });
    const brassMat = getStdMat(0xeab308, { roughness: 0.34, metalness: 0.55, flatShading: true });
    const creamMat = getStdMat(0xf5ebd6, { roughness: 0.72, metalness: 0.05, flatShading: true });
    const glassMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.35, { roughness: 0.18, metalness: 0.25 });

    const sill = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.045, 0.24), brassMat);
    sill.position.set(0, 0.022, archZ + 0.02);
    grp.add(sill);

    const leafW = Math.max(0.74, pillarHalfX * 2 - 0.12);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, 2.08, 0.09), leafMat);
    leaf.position.set(0, 1.04, archZ - 0.04);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    grp.add(leaf);

    const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.16, 0.68, 0.04), insetMat);
    lowerPanel.position.set(0, 0.56, archZ + 0.01);
    grp.add(lowerPanel);

    const leafCount = spanCount >= 2 ? 2 : 1;
    const portholeXs = leafCount === 2 ? [-leafW * 0.24, leafW * 0.24] : [0];
    if (leafCount === 2) {
      const stile = new THREE.Mesh(sharedGeo('cabinCenterStile', () => new THREE.BoxGeometry(0.08, 2.06, 0.12)), mahoganyMat);
      stile.position.set(0, 1.04, archZ - 0.02);
      grp.add(stile);
    }

    for (const px of portholeXs) {
      const ring = new THREE.Mesh(
        sharedGeo('cabinPortholeRing', () => new THREE.TorusGeometry(0.18, 0.038, 8, 16)),
        brassMat
      );
      ring.position.set(px, 1.44, archZ + 0.025);
      grp.add(ring);

      const glass = new THREE.Mesh(
        sharedGeo('cabinPortholeGlass', () => {
          const g = new THREE.CylinderGeometry(0.155, 0.155, 0.04, 12);
          g.rotateX(Math.PI * 0.5);
          return g;
        }),
        glassMat
      );
      glass.position.set(px, 1.44, archZ + 0.015);
      grp.add(glass);

      const plaque = new THREE.Mesh(sharedGeo('cabinPlaque', () => new THREE.BoxGeometry(0.30, 0.075, 0.03)), brassMat);
      plaque.position.set(px, 1.82, archZ + 0.02);
      grp.add(plaque);
    }

    const knob = new THREE.Mesh(sharedGeo('cabinKnob', () => new THREE.SphereGeometry(0.052, 8, 6)), brassMat);
    knob.position.set(leafCount === 2 ? 0.14 : leafW * 0.34, 0.96, archZ + 0.045);
    grp.add(knob);

    for (const side of [-1, 1]) {
      const px = side * pillarHalfX;
      const pil = new THREE.Mesh(sharedGeo(`archPil_${pillarW}`, () => new THREE.BoxGeometry(pillarW, pillarH, 0.26)), mahoganyMat);
      pil.position.set(px, pillarH * 0.5, archZ);
      pil.castShadow = true;
      grp.add(pil);

      const plinth = new THREE.Mesh(sharedGeo('archPlinth', () => new THREE.BoxGeometry(pillarW + 0.08, 0.2, 0.32)), lintelMat);
      plinth.position.set(px, 0.1, archZ);
      grp.add(plinth);

      const cap = new THREE.Mesh(sharedGeo('archCap', () => new THREE.BoxGeometry(pillarW + 0.08, 0.14, 0.32)), brassMat);
      cap.position.set(px, pillarH - 0.07, archZ);
      grp.add(cap);
    }

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.24, 0.30), mahoganyMat);
    lintel.position.set(0, pillarH + 0.06, archZ);
    lintel.castShadow = true;
    grp.add(lintel);

    const pediment = new THREE.Mesh(new THREE.BoxGeometry(totalW * 0.72, 0.12, 0.33), creamMat);
    pediment.position.set(0, pillarH + 0.22, archZ);
    grp.add(pediment);
    return;
  }

  // Recessed dark threshold backing behind arch
  const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.7, pillarHalfX * 2 - pillarW * 0.5), pillarH - 0.12, 0.08),
    portalVoidMat
  );
  backPanel.position.set(0, (pillarH - 0.12) * 0.5, archZ - 0.09);
  grp.add(backPanel);

  // Twin side pillars + capitals + glowing sconces
  for (const side of [-1, 1]) {
    const px = side * pillarHalfX;
    const pilGeo = isCavern
      ? sharedGeo(`archCavPil_${roomId}`, () => buildFacetedRockGeo(0.14, 0.19, pillarH, 6, 2, 0.12, 0.04, 19))
      : sharedGeo(`archPil_${pillarW}`, () => new THREE.BoxGeometry(pillarW, pillarH, 0.26));
    const pil = new THREE.Mesh(pilGeo, pillarMat);
    pil.position.set(px, isCavern ? 0 : pillarH * 0.5, archZ);
    pil.castShadow = true;
    grp.add(pil);

    const plinth = new THREE.Mesh(
      sharedGeo('archPlinth', () => new THREE.BoxGeometry(pillarW + 0.08, 0.2, 0.32)),
      lintelMat
    );
    plinth.position.set(px, 0.1, archZ);
    grp.add(plinth);

    const cap = new THREE.Mesh(
      sharedGeo('archCap', () => new THREE.BoxGeometry(pillarW + 0.08, 0.14, 0.32)),
      trimMat
    );
    cap.position.set(px, pillarH - 0.07, archZ);
    grp.add(cap);

    const sconce = new THREE.Mesh(
      sharedGeo('archSconce', () => new THREE.BoxGeometry(0.12, 0.16, 0.10)),
      beaconMat
    );
    sconce.position.set(px, 1.56, archZ + 0.14);
    grp.add(sconce);
  }

  // Heavy top lintel + cornice pediment + glowing indicator/crest
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.26, 0.30), lintelMat);
  lintel.position.set(0, pillarH + 0.06, archZ);
  lintel.castShadow = true;
  grp.add(lintel);

  const pediment = new THREE.Mesh(new THREE.BoxGeometry(totalW * 0.68, 0.16, 0.34), trimMat);
  pediment.position.set(0, pillarH + 0.24, archZ);
  grp.add(pediment);

  const signW = isElevator ? Math.min(0.85, totalW * 0.52) : Math.min(1.0, totalW * 0.58);
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(signW, 0.12, 0.06), beaconMat);
  beacon.position.set(0, pillarH + 0.06, archZ + 0.16);
  grp.add(beacon);

  if (isElevator) {
    // Elevator steel header & side panel button box
    const panel = new THREE.Mesh(sharedGeo('elevBtnBox', () => new THREE.BoxGeometry(0.12, 0.28, 0.08)), lintelMat);
    panel.position.set(pillarHalfX + 0.06, 1.1, archZ + 0.16);
    grp.add(panel);
  }
}

function buildWaterWhirlpool(parentGroup, x, z, style) {
  const grp = new THREE.Group();
  grp.position.set(x, -0.02, z);
  parentGroup.add(grp);

  const outerMat = getEmissiveMat(0xbae6fd, 0x38bdf8, 0.45, { roughness: 0.25, flatShading: true });
  const midMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.55, { roughness: 0.22, flatShading: true });
  const coreMat = getStdMat(0x082f49, { roughness: 0.3, metalness: 0.2, flatShading: true });

  const outerRing = new THREE.Mesh(
    sharedGeo('whirlOuter', () => new THREE.RingGeometry(0.36, 0.52, 14)),
    outerMat
  );
  outerRing.rotation.x = -Math.PI * 0.5;
  outerRing.position.y = 0.006;
  grp.add(outerRing);

  const midRing = new THREE.Mesh(
    sharedGeo('whirlMid', () => new THREE.RingGeometry(0.18, 0.31, 12)),
    midMat
  );
  midRing.rotation.x = -Math.PI * 0.5;
  midRing.position.y = 0.003;
  grp.add(midRing);

  const core = new THREE.Mesh(
    sharedGeo('whirlCore', () => new THREE.CylinderGeometry(0.17, 0.12, 0.03, 12)),
    coreMat
  );
  core.position.y = -0.006;
  grp.add(core);

  // Swirling foam blades
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const arm = new THREE.Mesh(sharedGeo('whirlArm', () => new THREE.BoxGeometry(0.28, 0.016, 0.07)), outerMat);
    arm.position.set(Math.cos(ang) * 0.27, 0.012, Math.sin(ang) * 0.27);
    arm.rotation.y = -ang + 0.55;
    grp.add(arm);
  }
}

/**
 * Elevated icy-stone pier & stair landing for stair warps placed directly on WATER tiles
 * (e.g., Seafoam Islands B3F/B4F (20,17) and (21,17)). Rises clearly above water top (-0.04)
 * to deck height y=+0.21 with beveled icy-stone curbs, handrails, and fused neighbor edges.
 */
function buildWaterStairLanding(parentGroup, x, z, isUp, yaw, pal, { tx, ty, joinPlusX = false, joinMinusX = false } = {}) {
  const grp = new THREE.Group();
  grp.name = 'WaterStairLanding';
  grp.position.set(x, 0, z);
  grp.rotation.y = yaw;
  grp.userData = {
    isWaterStairLanding: true,
    tx,
    ty,
    isUp,
    deckTopY: 0.21,
    waterTopY: -0.04,
  };
  parentGroup.add(grp);

  const deckY = 0.21;
  const plinthMat = getStdMat(pal.wallDeep ?? 0x1e3447, { roughness: 0.9, metalness: 0.04, flatShading: true });
  const riserMat = getStdMat(pal.wall ?? 0x4b7494, { roughness: 0.84, metalness: 0.05, flatShading: true });
  const deckMat = getStdMat(0xd0ecfc, { roughness: 0.78, metalness: 0.04, flatShading: true });
  const treadMat = getStdMat(0xeef9ff, { roughness: 0.68, metalness: 0.06, flatShading: true });
  const curbMat = getStdMat(0x7dd3fc, { roughness: 0.74, metalness: 0.08, flatShading: true });
  const railMat = getStdMat(pal.wallCap ?? 0x2f4d66, { roughness: 0.76, metalness: 0.12, flatShading: true });
  const shaftMat = getStdMat(0x060b14, { roughness: 0.98, metalness: 0.02, flatShading: true });

  // Solid submerged icy-stone pier foundation from bedrock (-0.42) up to +0.16 (0.20m above water top -0.04)
  const foundationW = S * 1.02;
  const foundation = new THREE.Mesh(
    sharedGeo('wslFoundation', () => new THREE.BoxGeometry(foundationW, 0.58, S * 1.02)),
    plinthMat
  );
  foundation.position.set(0, -0.13, 0);
  foundation.receiveShadow = true;
  grp.add(foundation);

  // Beveled stone waterline collar rising slightly out of the water around open edges
  const waterCollar = new THREE.Mesh(
    sharedGeo('wslWaterCollar', () => new THREE.BoxGeometry(S * 1.04, 0.10, S * 1.04)),
    riserMat
  );
  waterCollar.position.set(0, 0.01, 0);
  waterCollar.receiveShadow = true;
  grp.add(waterCollar);

  // Elevated frosty stone pier deck apron (+0.16..+0.21)
  const deckSlab = new THREE.Mesh(
    sharedGeo('wslDeckSlab', () => new THREE.BoxGeometry(S * 1.02, 0.055, S * 1.04)),
    deckMat
  );
  deckSlab.position.set(0, deckY - 0.0275, 0);
  deckSlab.receiveShadow = true;
  grp.add(deckSlab);

  // Crisp beveled approach apron step dipping toward the open water side (+Z local)
  const frontStep = new THREE.Mesh(
    sharedGeo('wslFrontStep', () => new THREE.BoxGeometry(S * 0.98, 0.08, 0.14)),
    curbMat
  );
  frontStep.position.set(0, 0.09, S * 0.50);
  frontStep.receiveShadow = true;
  grp.add(frontStep);

  // Open side flags (1 = local +X, -1 = local -X)
  const outerSides = [];
  if (!joinPlusX) outerSides.push(1);
  if (!joinMinusX) outerSides.push(-1);

  const steps = 4;
  const stepD = (S * 0.72) / steps;

  if (isUp) {
    // Ascending B4F -> B3F icy-stone staircase rising cleanly above the pier deck (+0.21 -> +0.85)
    const amberEmissive = getEmissiveMat(0xf59e0b, 0xd97706, 0.58, { roughness: 0.28, flatShading: true });
    for (let i = 0; i < steps; i++) {
      const sz = S * 0.31 - (i + 0.5) * stepD;
      const stepH = (i + 1) * 0.16;
      const riser = new THREE.Mesh(
        sharedGeo(`wslUpRiser_${i}`, () => new THREE.BoxGeometry(S * 0.96, stepH, stepD * 0.96)),
        riserMat
      );
      riser.position.set(0, deckY + stepH * 0.5, sz);
      riser.receiveShadow = true;
      grp.add(riser);

      const nosing = new THREE.Mesh(
        sharedGeo('wslUpNosing', () => new THREE.BoxGeometry(S * 0.98, 0.04, stepD * 1.04)),
        treadMat
      );
      nosing.position.set(0, deckY + stepH + 0.008, sz);
      nosing.receiveShadow = true;
      grp.add(nosing);
    }

    // Back icy-stone parapet cap behind the top landing (-Z local)
    const backWall = new THREE.Mesh(
      sharedGeo('wslUpBackWall', () => new THREE.BoxGeometry(S * 1.02, 0.78, 0.12)),
      railMat
    );
    backWall.position.set(0, deckY + 0.39, -S * 0.46);
    backWall.receiveShadow = true;
    grp.add(backWall);

    const topBar = new THREE.Mesh(
      sharedGeo('wslAmberTop', () => new THREE.BoxGeometry(S * 0.90, 0.05, 0.12)),
      amberEmissive
    );
    topBar.position.set(0, deckY + 0.67, -S * 0.38);
    grp.add(topBar);

    const entryStrip = new THREE.Mesh(
      sharedGeo('wslUpEntry', () => new THREE.BoxGeometry(S * 0.92, 0.03, 0.09)),
      amberEmissive
    );
    entryStrip.position.set(0, deckY + 0.016, S * 0.43);
    grp.add(entryStrip);

    // Outer beveled icy-stone curbs, handrails & glowing bollard posts (skipped on shared inner seam!)
    for (const side of outerSides) {
      const sx = side * (S * 0.46);
      const curb = new THREE.Mesh(
        sharedGeo('wslUpCurb', () => new THREE.BoxGeometry(0.13, 0.76, S * 0.96)),
        railMat
      );
      curb.position.set(sx, deckY + 0.38, -0.02);
      curb.receiveShadow = true;
      grp.add(curb);

      const trim = new THREE.Mesh(
        sharedGeo('wslUpCurbTrim', () => new THREE.BoxGeometry(0.15, 0.06, S * 0.98)),
        curbMat
      );
      trim.position.set(sx, deckY + 0.77, -0.02);
      grp.add(trim);

      const backPost = new THREE.Mesh(
        sharedGeo('wslPostCap', () => new THREE.BoxGeometry(0.16, 0.12, 0.16)),
        amberEmissive
      );
      backPost.position.set(sx, deckY + 0.84, -S * 0.42);
      grp.add(backPost);

      const frontBollard = new THREE.Mesh(
        sharedGeo('wslFrontBollard', () => new THREE.BoxGeometry(0.14, 0.32, 0.14)),
        railMat
      );
      frontBollard.position.set(sx, deckY + 0.16, S * 0.42);
      grp.add(frontBollard);

      const frontCap = new THREE.Mesh(
        sharedGeo('wslFrontCap', () => new THREE.BoxGeometry(0.16, 0.09, 0.16)),
        amberEmissive
      );
      frontCap.position.set(sx, deckY + 0.35, S * 0.42);
      grp.add(frontCap);
    }
  } else {
    // Descending B3F -> B4F elevated icy-stone pier collar with recessed shaft ABOVE water top (-0.04)
    const cyanMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.62, { roughness: 0.26, flatShading: true });
    const goldMat = getEmissiveMat(0xfacc15, 0xca8a04, 0.45, { roughness: 0.3, flatShading: true });

    // Raised stairwell rim on top of pier deck so descending pit is unmistakable & never submerged
    const rimTopY = deckY + 0.12;
    const shaftFloor = new THREE.Mesh(
      sharedGeo('wslDnShaftBot', () => new THREE.BoxGeometry(S * 0.98, 0.05, S * 0.86)),
      shaftMat
    );
    shaftFloor.position.set(0, -0.015, -0.06);
    grp.add(shaftFloor);

    const backWall = new THREE.Mesh(
      sharedGeo('wslDnBackWall', () => new THREE.BoxGeometry(S * 1.02, 0.34, 0.14)),
      railMat
    );
    backWall.position.set(0, 0.17, -S * 0.45);
    backWall.receiveShadow = true;
    grp.add(backWall);

    const backCap = new THREE.Mesh(
      sharedGeo('wslDnBackCap', () => new THREE.BoxGeometry(S * 1.02, 0.06, 0.16)),
      curbMat
    );
    backCap.position.set(0, rimTopY + 0.04, -S * 0.45);
    grp.add(backCap);

    // Visible descending icy-stone steps stepping cleanly from deck (+0.21) down to +0.01 (above water -0.04!)
    for (let i = 0; i < steps; i++) {
      const sz = S * 0.30 - (i + 0.5) * stepD;
      const yTop = deckY - 0.02 - i * 0.05;
      const stepBody = new THREE.Mesh(
        sharedGeo('wslDnStep', () => new THREE.BoxGeometry(S * 0.94, 0.06, stepD * 0.96)),
        riserMat
      );
      stepBody.position.set(0, yTop - 0.03, sz);
      stepBody.receiveShadow = true;
      grp.add(stepBody);

      const tread = new THREE.Mesh(
        sharedGeo('wslDnTread', () => new THREE.BoxGeometry(S * 0.94, 0.022, stepD * 1.0)),
        treadMat
      );
      tread.position.set(0, yTop + 0.004, sz);
      tread.receiveShadow = true;
      grp.add(tread);
    }

    // Crisp cyan & gold pier threshold trim facing the open water approach (+Z local)
    const cyanBar = new THREE.Mesh(
      sharedGeo('wslDnCyanBar', () => new THREE.BoxGeometry(S * 0.90, 0.036, 0.10)),
      cyanMat
    );
    cyanBar.position.set(0, deckY + 0.018, S * 0.44);
    grp.add(cyanBar);

    const goldSub = new THREE.Mesh(
      sharedGeo('wslDnGoldSub', () => new THREE.BoxGeometry(S * 0.96, 0.02, 0.14)),
      goldMat
    );
    goldSub.position.set(0, deckY + 0.008, S * 0.44);
    grp.add(goldSub);

    // Outer beveled icy-stone curbs, handrails & glowing cyan/gold corner bollards
    for (const side of outerSides) {
      const sx = side * (S * 0.46);
      const curb = new THREE.Mesh(
        sharedGeo('wslDnCurb', () => new THREE.BoxGeometry(0.13, 0.36, S * 0.96)),
        railMat
      );
      curb.position.set(sx, 0.18, -0.02);
      curb.receiveShadow = true;
      grp.add(curb);

      const cap = new THREE.Mesh(
        sharedGeo('wslDnCurbTrim', () => new THREE.BoxGeometry(0.15, 0.055, S * 0.98)),
        curbMat
      );
      cap.position.set(sx, rimTopY + 0.05, -0.02);
      grp.add(cap);

      const handrail = new THREE.Mesh(
        sharedGeo('wslDnRail', () => new THREE.BoxGeometry(0.06, 0.05, S * 0.84)),
        curbMat
      );
      handrail.position.set(sx, deckY + 0.40, -0.02);
      grp.add(handrail);

      for (const pz of [S * 0.40, -S * 0.42]) {
        const post = new THREE.Mesh(
          sharedGeo('wslDnPost', () => new THREE.BoxGeometry(0.13, 0.24, 0.13)),
          railMat
        );
        post.position.set(sx, rimTopY + 0.12, pz);
        grp.add(post);

        const glow = new THREE.Mesh(
          sharedGeo('wslDnPostGlow', () => new THREE.BoxGeometry(0.15, 0.09, 0.15)),
          pz > 0 ? goldMat : cyanMat
        );
        glow.position.set(sx, rimTopY + 0.26, pz);
        grp.add(glow);
      }
    }
  }
}

/**
 * Loads a real .glb into `parent` (safe fallback: if the model fails to load, the procedural
 * placeholder stays). `hide` meshes are hidden once the model is attached. The promise is
 * registered in room._pendingModels so room warm-up waits on it, like interiors.js does.
 */
function attachGlb(interiors, room, parent, url, { targetHeight = 0.4, y = 0, hide = [], fallbackColor = 0x94a3b8, onLoad = null } = {}) {
  if (!url || typeof instantiateModel !== 'function') return null;
  let p;
  try {
    p = instantiateModel(url, { targetHeight, fallbackColor })
      .then((inst) => {
        if (!inst?.root) return null;
        if (interiors.rooms && !interiors.rooms.has(room.id)) {
          inst.dispose?.();
          return null;
        }
        inst.root.position.y = y;
        parent.add(inst.root);
        for (const m of hide) if (m) m.visible = false;
        if (!Array.isArray(room._propInstances)) room._propInstances = [];
        room._propInstances.push(inst);
        if (onLoad) onLoad(inst);
        return inst;
      })
      .catch(() => null);
  } catch {
    return null;
  }
  room._pendingModels?.push(p);
  return p;
}

function addMansionSwitchStatue(interiors, room, x, z, idx, yaw = 0) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.rotation.y = yaw;
  room.group.add(grp);

  const plinthMat = getStdMat(0x475569, { roughness: 0.82, flatShading: true });
  const statueMat = getStdMat(0xc084fc, { roughness: 0.62, metalness: 0.08, flatShading: true });
  const btnMat = getStdMat(0xef4444, { roughness: 0.5, metalness: 0.12, flatShading: true });

  // Stepped octagonal plinth
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.22, 8), plinthMat);
  base.position.y = 0.11;
  base.castShadow = true;
  base.receiveShadow = true;
  grp.add(base);
  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.22, 8), plinthMat);
  base2.position.y = 0.33;
  base2.castShadow = false;
  base2.receiveShadow = true;
  grp.add(base2);

  // Procedural placeholder (hidden once the real Mewtwo statue model loads)
  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), statueMat);
  torso.position.y = 0.88;
  torso.scale.set(0.95, 1.35, 0.9);
  torso.castShadow = true;
  grp.add(torso);
  attachGlb(interiors, room, grp, '/models/props/mewtwo_statue.glb', {
    targetHeight: 1.45,
    y: 0.44,
    hide: [torso],
    fallbackColor: 0xc084fc,
  });

  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 8), btnMat);
  btn.rotation.x = Math.PI * 0.5;
  btn.position.set(0, 0.32, 0.39);
  grp.add(btn);

  room.circles.push({ x, z, radius: 0.48 });
  room.entities.push({
    id: `${room.id}_switch_${idx}`,
    kind: 'mansion_switch',
    mesh: grp,
    x,
    z,
    interactRadius: 2.1,
    label: 'Press Secret Switch inside Statue',
  });
}

function addFossilDisplayPair(interiors, room, hx, hz, dx, dz) {
  const pedMat = getStdMat(0x57534e, { roughness: 0.86, flatShading: true });
  const pedTopMat = getStdMat(0x78716c, { roughness: 0.82, flatShading: true });
  const helixMat = getStdMat(0xd6d3d1, { roughness: 0.72, flatShading: true });
  const domeMat = getStdMat(0xa8a29e, { roughness: 0.76, flatShading: true });

  const makePedestal = (x, z, isHelix) => {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    room.group.add(grp);
    room._dynamicObjects.push(grp);

    // Sculpted stepped stone pedestal (3-tier octagonal drum + carved cap)
    const tiers = [
      [0.40, 0.46, 0.16, 0.08, pedMat],
      [0.30, 0.36, 0.24, 0.28, pedMat],
      [0.36, 0.30, 0.07, 0.435, pedTopMat],
    ];
    for (const [rt, rb, h, y, mat] of tiers) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 8), mat);
      m.position.y = y;
      m.castShadow = false;
      m.receiveShadow = true;
      grp.add(m);
    }

    // Fossil group (kept as the cutscene-facing mesh: .visible toggles hide the whole display piece)
    const fosGrp = new THREE.Group();
    fosGrp.position.y = 0.47;
    grp.add(fosGrp);
    const fos = new THREE.Mesh(
      isHelix ? new THREE.DodecahedronGeometry(0.2, 0) : new THREE.OctahedronGeometry(0.2, 0),
      isHelix ? helixMat : domeMat
    );
    fos.position.y = 0.2;
    fos.scale.set(1.1, 0.75, 1.1);
    fos.castShadow = false;
    fosGrp.add(fos);
    attachGlb(interiors, room, fosGrp, isHelix ? '/models/items/helix_fossil.glb' : '/models/items/dome_fossil.glb', {
      targetHeight: 0.4,
      y: 0.02,
      hide: [fos],
      fallbackColor: isHelix ? 0xd6d3d1 : 0xa8a29e,
    });
    return fosGrp;
  };

  room.mtMoonHelixMesh = makePedestal(hx, hz, true);
  room.mtMoonDomeMesh = makePedestal(dx, dz, false);
}

function addPowerPlantVoltorbTraps(interiors, room, spec) {
  for (const trap of POWER_PLANT_VOLTORB_TRAPS) {
    const p = tileToLocal(spec, trap.tx, trap.ty);
    const isActive = () => !interiors.state.defeatedStatics.has(trap.id);

    const orbGrp = new THREE.Group();
    orbGrp.position.set(p.x, 0, p.z);
    orbGrp.visible = isActive();
    room.group.add(orbGrp);
    room._dynamicObjects.push(orbGrp);

    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.36, 0.04, 14),
      getStdMat(0xe2e8f0, { roughness: 0.45, flatShading: true })
    );
    ring.position.y = 0.02;
    orbGrp.add(ring);

    const topShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      getStdMat(0xef4444, { roughness: 0.32, metalness: 0.15, flatShading: true })
    );
    topShell.position.y = 0.32;
    topShell.castShadow = false;
    orbGrp.add(topShell);

    const botShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      getStdMat(0xf8fafc, { roughness: 0.35, metalness: 0.1, flatShading: true })
    );
    botShell.position.y = 0.32;
    botShell.castShadow = false;
    orbGrp.add(botShell);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.246, 0.246, 0.045, 14),
      getStdMat(0x1e293b, { roughness: 0.45, flatShading: true })
    );
    band.position.y = 0.32;
    orbGrp.add(band);

    const button = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.05, 10),
      getEmissiveMat(0xf8fafc, 0xfacc15, 0.35, { roughness: 0.25, flatShading: true })
    );
    button.rotation.x = Math.PI * 0.5;
    button.position.set(0, 0.32, 0.23);
    orbGrp.add(button);

    // Real Joeball model (disguised Voltorb/Electrode trap); procedural shells remain as safe fallback
    attachGlb(interiors, room, orbGrp, '/models/items/joeball.glb', {
      targetHeight: 0.5,
      y: 0.07,
      hide: [topShell, botShell, band, button],
      fallbackColor: 0xef4444,
    });

    room.circles.push({
      x: p.x,
      z: p.z,
      radius: 0.36,
      checkVisible: isActive,
    });

    interiors._dynamicSyncCallbacks.push(() => {
      orbGrp.visible = isActive();
    });

    room.entities.push({
      id: trap.id,
      kind: 'static_encounter',
      staticId: trap.id,
      speciesId: trap.speciesId,
      level: trap.level,
      zone: spec.title || 'Power Plant',
      name: trap.name,
      mesh: orbGrp,
      x: p.x,
      z: p.z,
      interactRadius: 2.1,
      defeated: !isActive(),
      checkVisible: isActive,
      label: 'Inspect suspicious Joeball',
    });
  }
}

// ---------------------------------------------------------------------------
// Dungeon puzzles: Seafoam boulder drops + B4F current, Victory Road switches
// ---------------------------------------------------------------------------

/**
 * Seafoam Islands boulders that fall down holes / into the current.
 * `hole` = exact HOLE tile (pokered Seafoam*HolesCoords); `sinkInPlace` = boulder sinks into the B3F current.
 * Flags set on push (see interiors.markBoulderPushed): `seafoam_boulder_dropped_<id>`,
 * and `seafoam_b4f_current_stopped` once both B3F boulders fell.
 */
const SEAFOAM_BOULDER_DROPS = {
  seafoam_islands_boulder_1: { hole: { x: 17, y: 6 } },
  seafoam_islands_boulder_2: { hole: { x: 24, y: 6 } },
  seafoam_islands_b1f_boulder_1: { hole: { x: 18, y: 6 } },
  seafoam_islands_b1f_boulder_2: { hole: { x: 23, y: 6 } },
  seafoam_islands_b3f_boulder_5: { sinkInPlace: true },
  seafoam_islands_b3f_boulder_6: { sinkInPlace: true },
};

const SEAFOAM_B4F_CURRENT = {
  // pokered SeafoamIslandsB4F .Coords strong-current tiles
  tiles: [
    { x: 4, y: 14 },
    { x: 5, y: 14 },
  ],
  // Resting spots (water pocket just south of the B4F blockers) for the two dropped B3F boulders
  rest: [
    { id: 'seafoam_islands_b3f_boulder_5', x: 4, y: 16 },
    { id: 'seafoam_islands_b3f_boulder_6', x: 5, y: 16 },
  ],
};

/**
 * Victory Road floor switches (pokered `.SwitchCoords`) and the rock gates (ReplaceTileBlock 2x2 steps)
 * they open. Flag: `victory_road_<1f|2f|3f>_switch` (set when any boulder on that floor is pushed).
 * Gates were verified (BFS) never to cut off a warp or all boulders, so the puzzle cannot softlock.
 */
const VICTORY_ROAD_PUZZLES = {
  victory_road: { key: '1f', switches: [{ x: 17, y: 13 }], gates: [{ x: 8, y: 12 }] },
  victory_road_2f: {
    key: '2f',
    switches: [
      { x: 1, y: 16 },
      { x: 9, y: 16 },
    ],
    gates: [
      { x: 6, y: 8 },
      { x: 22, y: 14 },
    ],
  },
  victory_road_3f: { key: '3f', switches: [{ x: 3, y: 5 }], gates: [{ x: 6, y: 10 }] },
};

function buildVictoryRoadPuzzle(interiors, room, spec, cfg) {
  const flagName = `victory_road_${cfg.key}_switch`;
  const isOpen = () => interiors.state.storyFlags.has(flagName);

  for (const sw of cfg.switches) {
    const p = tileToLocal(spec, sw.x, sw.y);
    const pad = new THREE.Group();
    pad.position.set(p.x, 0, p.z);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(S * 0.44, S * 0.5, 0.07, 8),
      getStdMat(0x334155, { roughness: 0.82, metalness: 0.12, flatShading: true })
    );
    base.position.y = 0.035;
    base.receiveShadow = true;
    pad.add(base);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(S * 0.34, S * 0.37, 0.05, 8),
      getStdMat(0x1e293b, { roughness: 0.7, metalness: 0.2, flatShading: true })
    );
    rim.position.y = 0.085;
    pad.add(rim);
    const red = new THREE.Mesh(
      new THREE.CylinderGeometry(S * 0.24, S * 0.26, 0.04, 8),
      getEmissiveMat(0xef4444, 0xef4444, 0.7, { roughness: 0.35, flatShading: true })
    );
    red.position.y = 0.12;
    const green = new THREE.Mesh(
      new THREE.CylinderGeometry(S * 0.24, S * 0.26, 0.04, 8),
      getEmissiveMat(0x22c55e, 0x22c55e, 0.8, { roughness: 0.35, flatShading: true })
    );
    green.position.y = 0.1;
    pad.add(red);
    pad.add(green);
    room.group.add(pad);
    room._dynamicObjects?.push(pad);
    const sync = () => {
      const open = isOpen();
      red.visible = !open;
      green.visible = open;
      rim.position.y = open ? 0.06 : 0.085;
    };
    sync();
    interiors._dynamicSyncCallbacks.push(sync);
  }

  const rockMat = getStdMat(0x6b6460, { roughness: 0.9, metalness: 0.03, flatShading: true });
  const rockMat2 = getStdMat(0x4b4540, { roughness: 0.92, metalness: 0.03, flatShading: true });
  const rubbleGeo = sharedGeo('vrGateRock', () => new THREE.DodecahedronGeometry(0.62, 0));
  for (const g of cfg.gates) {
    const c = tileToLocal(spec, g.x + 0.5, g.y + 0.5);
    const gate = new THREE.Group();
    gate.position.set(c.x, 0, c.z);
    const offs = [
      [-0.5, -0.5, 1.0, 1.3],
      [0.5, -0.5, 0.95, 1.15],
      [-0.5, 0.5, 0.92, 1.2],
      [0.5, 0.5, 1.02, 1.35],
      [0, 0, 0.8, 1.6],
    ];
    offs.forEach(([ox, oz, sc, ht], i) => {
      const rock = new THREE.Mesh(rubbleGeo, i % 2 ? rockMat2 : rockMat);
      rock.scale.set(sc * (S / 1.25), ht * 0.62, sc * (S / 1.25));
      rock.position.set(ox * S, ht * 0.4, oz * S);
      rock.rotation.y = i * 0.9;
      rock.castShadow = false;
      rock.receiveShadow = true;
      gate.add(rock);
    });
    room.group.add(gate);
    room._dynamicObjects?.push(gate);
    const sync = () => {
      gate.visible = !isOpen();
    };
    sync();
    interiors._dynamicSyncCallbacks.push(sync);
    room.boxes.push({ x: c.x, z: c.z, hw: S, hd: S, checkActive: () => !isOpen() });
  }
}

function buildSeafoamB4FCurrent(interiors, room, spec) {
  // Read the live Set: interiors.syncState() replaces state.storyFlags with a fresh copy.
  const stopped = () => interiors.state.storyFlags.has('seafoam_b4f_current_stopped');

  // Rushing-water current barrier (translucent aqua column + north-pointing chevrons)
  const pts = SEAFOAM_B4F_CURRENT.tiles.map((t) => tileToLocal(spec, t.x, t.y));
  const cx = (pts[0].x + pts[pts.length - 1].x) * 0.5;
  const cz = (pts[0].z + pts[pts.length - 1].z) * 0.5;
  const cur = new THREE.Group();
  cur.position.set(cx, 0, cz);
  const waterMat = getEmissiveMat(0x7dd3fc, 0x38bdf8, 0.45, {
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 0.38,
    flatShading: true,
  });
  const column = new THREE.Mesh(new THREE.BoxGeometry(S * pts.length, 0.9, S), waterMat);
  column.position.y = 0.46;
  cur.add(column);
  const chevMat = getEmissiveMat(0xe0f2fe, 0xbae6fd, 0.6, { roughness: 0.3, flatShading: true });
  const chevGeo = sharedGeo('seafoamCurrentChevron', () => {
    const g = new THREE.ConeGeometry(0.13, 0.42, 4);
    g.rotateX(-Math.PI / 2); // tip points north (-z)
    return g;
  });
  for (let i = 0; i < pts.length; i++) {
    for (let k = 0; k < 2; k++) {
      const ch = new THREE.Mesh(chevGeo, chevMat);
      ch.position.set((i - (pts.length - 1) * 0.5) * S, 0.12 + k * 0.5, (k - 0.5) * 0.5);
      cur.add(ch);
    }
  }
  room.group.add(cur);
  room._dynamicObjects?.push(cur);
  interiors._glowMeshes?.push({ roomId: room.id, mesh: column });
  cur.visible = !stopped();
  interiors._dynamicSyncCallbacks.push(() => {
    cur.visible = !stopped();
  });
  room.boxes.push({
    x: cx,
    z: cz,
    hw: (S * pts.length) * 0.5,
    hd: S * 0.55,
    checkActive: () => !stopped(),
  });

  // Dropped B3F boulders resting safely beside the blockers (decor only, no collider)
  for (const r of SEAFOAM_B4F_CURRENT.rest) {
    const p = tileToLocal(spec, r.x, r.y);
    const rg = new THREE.Group();
    rg.position.set(p.x, -0.1, p.z);
    buildFacetedStrengthBoulder(rg, 0x94a3b8, 0x64748b);
    room.group.add(rg);
    room._dynamicObjects?.push(rg);
    const flag = `seafoam_boulder_dropped_${r.id}`;
    // Read the live Set: syncState() replaces interiors.state.storyFlags.
    rg.visible = Boolean(interiors.state?.storyFlags?.has?.(flag));
    interiors._dynamicSyncCallbacks.push(() => {
      rg.visible = Boolean(interiors.state?.storyFlags?.has?.(flag));
    });
  }
}

function buildDungeonPuzzles(interiors, room, spec) {
  const vr = VICTORY_ROAD_PUZZLES[room.id];
  if (vr) buildVictoryRoadPuzzle(interiors, room, spec, vr);
  if (room.id === 'seafoam_islands_b4f') buildSeafoamB4FCurrent(interiors, room, spec);
}

function populateCanonicalDungeonEntities(interiors, room, spec) {
  const { tiles, w, h } = room.tileGrid;
  const placeAt = (tx, ty) => {
    const pt = findNearestWalkable(tiles, w, h, tx, ty, 3);
    const l = tileToLocal(spec, pt.x, pt.y);
    return { ...l, tx: pt.x, ty: pt.y, yaw: pickOpenAdjacentYaw(tiles, w, h, pt.x, pt.y, 0) };
  };

  // Canonical items from pokered objects
  for (const item of spec.items || []) {
    const p = tileToLocal(spec, item.x, item.y);
    if (item.itemId === 'card_key') {
      // Silph Co. 5F Card Key interacts via card_key_pickup
      const grp = new THREE.Group();
      grp.position.set(p.x, 0, p.z);
      room.group.add(grp);
      room._dynamicObjects.push(grp);

      const taken = () => Boolean(interiors._silphCardKeyTaken || interiors._hasKeyItem('card_key'));
      const badge = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.08, 0.34),
        getStdMat(0xf59e0b, { roughness: 0.45, metalness: 0.25, flatShading: true })
      );
      badge.position.y = 0.32;
      grp.add(badge);
      const cardRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.37, 0.05, 10),
        getStdMat(0xe2e8f0, { roughness: 0.5, metalness: 0.2, flatShading: true })
      );
      cardRing.position.y = 0.025;
      grp.add(cardRing);
      attachGlb(interiors, room, grp, '/models/items/card_key.glb', {
        targetHeight: 0.38,
        y: 0.3,
        hide: [badge],
        fallbackColor: 0xf59e0b,
      });
      grp.visible = !taken();
      interiors._dynamicSyncCallbacks.push(() => {
        grp.visible = !taken();
      });
      room.entities.push({
        id: 'silph_card_key',
        kind: 'card_key_pickup',
        mesh: grp,
        x: p.x,
        z: p.z,
        interactRadius: 2.0,
        checkVisible: () => !taken(),
        label: 'Pick up Silph Card Key',
      });
      continue;
    }

    if (KEY_ITEM_PICKUPS.has(item.itemId)) {
      const itemMeta = ITEMS[item.itemId];
      const resolvedName = itemMeta?.name || item.itemId.replace(/_/g, ' ').toUpperCase();
      const storyFlag =
        item.itemId === 'secret_key'
          ? 'has_secret_key'
          : `${item.id}_taken`;
      const isTaken = () =>
        Boolean(interiors.state.storyFlags.has(storyFlag) || interiors._hasKeyItem(item.itemId));

      const orbGrp = new THREE.Group();
      orbGrp.position.set(p.x, 0, p.z);
      orbGrp.visible = !isTaken();
      room.group.add(orbGrp);
      room._dynamicObjects.push(orbGrp);

      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.38, 0.05, 10),
        getStdMat(0xe2e8f0, { roughness: 0.5, flatShading: true })
      );
      ring.position.y = 0.025;
      orbGrp.add(ring);
      const orb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.24, 0),
        getStdMat(0xf59e0b, { roughness: 0.38, metalness: 0.25, flatShading: true })
      );
      orb.position.y = 0.36;
      orb.castShadow = false;
      orbGrp.add(orb);
      // Real key-item model hovering above the slim ring plinth (procedural gem is the fallback)
      attachGlb(interiors, room, orbGrp, `/models/items/${item.itemId}.glb`, {
        targetHeight: 0.4,
        y: 0.32,
        hide: [orb],
        fallbackColor: 0xf59e0b,
      });

      interiors._dynamicSyncCallbacks.push(() => {
        orbGrp.visible = !isTaken();
      });

      const npcData = {
        id: item.id,
        name: resolvedName,
        storyFlag,
        giftKeyItemId: item.itemId,
        dialogueSuccess: [`{PLAYER} found the ${resolvedName}! Put it in the Key Items pocket!`],
      };
      room.entities.push({
        id: item.id,
        kind: 'story_npc',
        mesh: orbGrp,
        npc: npcData,
        storyNpc: npcData,
        x: p.x,
        z: p.z,
        interactRadius: 2.0,
        label: `Pick up ${resolvedName}`,
        checkVisible: () => !isTaken(),
      });
      continue;
    }

    const ballEnt = interiors._addInteriorItemOrb(room, {
      id: item.id,
      storyFlag: item.id,
      itemId: item.itemId,
      qty: 1,
      x: p.x,
      z: p.z,
    });
    // Swap the generic glowing sphere for the real item_orb.glb prop (visibility still follows story flags
    // because the ball group itself is toggled by the interiors sync callbacks).
    if (ballEnt?.mesh && !ballEnt.mesh.userData?.itemOrbGlb) {
      const sphere = ballEnt.mesh.children?.[1];
      attachGlb(interiors, room, ballEnt.mesh, '/models/props/item_orb.glb', {
        targetHeight: 0.46,
        y: 0.08,
        hide: sphere ? [sphere] : [],
        fallbackColor: 0xfacc15,
      });
    }
  }

  // Canonical Strength boulders (Seafoam holes / B3F current plugs and Victory Road hole drops fall away)
  const boulderClaims = new Set(
    (spec.boulders || []).flatMap((o) => [`${o.x},${o.y}`, ...(o.pushTo ? [`${o.pushTo.x},${o.pushTo.y}`] : [])])
  );
  for (const b of spec.boulders || []) {
    const start = tileToLocal(spec, b.x, b.y);
    const sf = SEAFOAM_BOULDER_DROPS[b.id];
    // `pushTo` (data) pins a hand-checked push target; otherwise pick the first free adjacent tile.
    const destTile = sf
      ? sf.hole || { x: b.x, y: b.y }
      : b.pushTo || findPushDestination(tiles, w, h, b.x, b.y, boulderClaims);
    const dest = tileToLocal(spec, destTile.x, destTile.y);
    const drops = Boolean(sf) || tileAt(tiles, w, h, destTile.x, destTile.y) === DUNGEON_TILES.HOLE;
    if (!drops) boulderClaims.add(`${destTile.x},${destTile.y}`); // a resting boulder keeps its tile
    const bEnt = interiors._addStrengthBoulder(room, b.id, start.x, start.z, dest.x, dest.z, drops ? -1.2 : 0);
    if (drops && bEnt) {
      bEnt.dropsToHole = true;
      const isGone = () =>
        interiors.state.pushedBoulders.has(b.id) || interiors.state.storyFlags.has(`pushed_${b.id}`);
      if (bEnt.mesh) {
        interiors._dynamicSyncCallbacks.push(() => {
          bEnt.mesh.visible = !isGone();
        });
      }
    }
  }

  // Room-specific canonical story entities, bosses & trainers
  switch (room.id) {
    case 'viridian_forest': {
      const p1 = placeAt(30, 33);
      const p2 = placeAt(30, 19);
      const p3 = placeAt(2, 18);
      interiors._addTrainerById(room, 'bug_catcher_vf', { x: p1.x, z: p1.z, yaw: -Math.PI * 0.5 });
      interiors._addTrainerById(room, 'vf_bug_2', { x: p2.x, z: p2.z, yaw: -Math.PI * 0.5 });
      interiors._addTrainerById(room, 'vf_bug_3', { x: p3.x, z: p3.z, yaw: Math.PI * 0.5 });
      break;
    }
    case 'mt_moon_b2f': {
      const nerd = placeAt(12, 8);
      const rocket = placeAt(11, 16);
      const hPos = tileToLocal(spec, 13, 6);
      const dPos = tileToLocal(spec, 12, 6);
      interiors._addTrainerById(room, 'super_nerd_moon', { x: nerd.x, z: nerd.z, yaw: 0 });
      interiors._addTrainerById(room, 'mtmoon_rocket', { x: rocket.x, z: rocket.z, yaw: 0 });
      addFossilDisplayPair(interiors, room, hPos.x, hPos.z, dPos.x, dPos.z);
      const fossData = interiors._getStoryNpcData('mtmoon_fossils', {
        id: 'mtmoon_fossils',
        name: 'Mt. Moon Fossils',
        kindType: 'fossil_choice',
        storyFlag: 'mtmoon_fossil_taken',
        options: [
          { choice: 'helix', label: 'Helix Fossil' },
          { choice: 'dome', label: 'Dome Fossil' },
        ],
        dialogue: ['Two ancient fossils rest atop Mt. Moon B2F. Choose one to take!'],
      });
      room.entities.push({
        id: 'mtmoon_fossils',
        kind: 'story_npc',
        npc: fossData,
        storyNpc: fossData,
        x: (hPos.x + dPos.x) * 0.5,
        z: hPos.z,
        interactRadius: 2.2,
        label: 'Inspect Ancient Fossils (Helix / Dome)',
        checkVisible: () => !interiors.state.storyFlags.has('mtmoon_fossil_taken'),
      });
      break;
    }
    case 'ss_anne_2f': {
      const rp = placeAt(36, 5);
      interiors._addTrainerById(room, 'rival_ss_anne', { x: rp.x, z: rp.z, yaw: -Math.PI * 0.5, sightRange: 4.5 });
      break;
    }
    case 'ss_anne_captains_room': {
      const cp = placeAt(4, 2);
      const capData = interiors._getStoryNpcData('ss_anne_captain', {
        id: 'ss_anne_captain',
        name: "S.S. Anne Captain Joe",
        modelUrl: '/models/npcs/sailor_joe.glb',
        storyFlag: 'got_hm01_cut',
        giftKeyItemId: 'hm01_cut',
        dialogue: [
          'Urgh... Seasick again! Thanks for rubbing my back, {PLAYER}!',
          'Please take HM01 CUT so you can slice down thorny trees across Copolla!',
        ],
      });
      interiors._addStoryNpc(room, {
        ...capData,
        modelUrl: capData.modelUrl || '/models/npcs/sailor_joe.glb',
        x: cp.x,
        z: cp.z,
        yaw: 0,
        label: "Talk to S.S. Anne Captain Joe",
      });
      break;
    }
    case 'rocket_hideout_b4f': {
      const gp = placeAt(25, 3);
      const g1 = placeAt(23, 12);
      const g2 = placeAt(26, 12);
      interiors._addTrainerById(room, 'hideout_giovanni', { x: gp.x, z: gp.z, yaw: 0 });
      interiors._addTrainerById(room, 'hideout_grunt_1', { x: g1.x, z: g1.z, yaw: 0 });
      interiors._addTrainerById(room, 'hideout_grunt_2', { x: g2.x, z: g2.z, yaw: 0 });
      break;
    }
    case 'rocket_hideout_elevator': {
      const ep = tileToLocal(spec, 1, 1);
      room.entities.push({
        id: 'rocket_hideout_elevator_panel',
        kind: 'elevator_panel',
        complex: 'rocket_hideout',
        x: ep.x,
        z: ep.z,
        interactRadius: 2.3,
        label: 'Operate Hideout Elevator Panel',
      });
      break;
    }
    case 'pokemon_tower_2f': {
      const rv = placeAt(14, 5);
      interiors._addTrainerById(room, 'rival_lavender', { x: rv.x, z: rv.z, yaw: Math.PI * 0.5, sightRange: 4.5 });
      break;
    }
    case 'pokemon_tower_5f': {
      const healer = placeAt(12, 8);
      const c1 = placeAt(17, 7);
      const c2 = placeAt(14, 3);
      interiors._addNpcEntity(room, {
        id: 'tower_healer_npc',
        modelUrl: '/models/npcs/channeler_joe.glb',
        x: healer.x,
        z: healer.z,
        yaw: -Math.PI * 0.5,
        npc: {
          id: 'tower_healer_npc',
          name: 'Channeler',
          dialogue: [
            'Step inside the purified protective zone beside me whenever your Copollamons need rest!',
          ],
        },
      });
      interiors._addTrainerById(room, 'tower_channeler', { x: c1.x, z: c1.z, yaw: -Math.PI * 0.5 });
      interiors._addTrainerById(room, 'tower_channeler_2', { x: c2.x, z: c2.z, yaw: -Math.PI * 0.5 });
      break;
    }
    case 'pokemon_tower_6f': {
      const stair7f = room.warps.find((w) => w.warpTo === 'pokemon_tower_7f');
      if (stair7f) {
        stair7f.checkActive = () => interiors.isTowerMarowakCalmed();
        const ghostTile = findNearestWalkable(tiles, w, h, stair7f.tx - 1, stair7f.ty, 2);
        const gp = tileToLocal(spec, ghostTile.x, ghostTile.y);
        const ghostMesh = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.45, 0),
          getStdMat(0xa855f7, { roughness: 0.45, transparent: true, opacity: 0.85, flatShading: true })
        );
        ghostMesh.position.set(gp.x, 0.85, gp.z);
        ghostMesh.visible = !interiors.isTowerMarowakCalmed();
        room.group.add(ghostMesh);
        room._dynamicObjects.push(ghostMesh);
        const colRef = { x: gp.x, z: gp.z, radius: 0.58, checkVisible: () => !interiors.isTowerMarowakCalmed() };
        room.circles.push(colRef);
        interiors._dynamicSyncCallbacks.push(() => {
          ghostMesh.visible = !interiors.isTowerMarowakCalmed();
        });
        room.entities.push({
          id: 'tower_marowak',
          kind: 'tower_marowak',
          mesh: ghostMesh,
          x: gp.x,
          z: gp.z,
          interactRadius: 2.3,
          checkVisible: () => !interiors.isTowerMarowakCalmed(),
          label: 'Approach Restless Spirit',
        });
      }
      break;
    }
    case 'pokemon_tower_7f': {
      const rp = placeAt(9, 11);
      const fp = placeAt(10, 3);
      interiors._addTrainerById(room, 'tower_rocket', { x: rp.x, z: rp.z, yaw: Math.PI * 0.5 });
      const fuji = interiors._getStoryNpcData('mr_fuji_joe', {
        id: 'mr_fuji_joe',
        name: 'Mr. Fuji Joe',
        modelUrl: '/models/npcs/mr_fuji.glb',
        storyFlag: 'fuji_saved',
        giftKeyItemId: 'poke_flute',
      });
      interiors._addStoryNpc(room, {
        ...fuji,
        modelUrl: fuji.modelUrl || '/models/npcs/mr_fuji.glb',
        x: fp.x,
        z: fp.z,
        yaw: 0,
        label: 'Rescue Mr. Fuji Joe',
      });
      break;
    }
    case 'silph_co_5f': {
      const sp = placeAt(8, 16);
      interiors._addTrainerById(room, 'silph_rocket', { x: sp.x, z: sp.z, yaw: Math.PI * 0.5 });
      break;
    }
    case 'silph_co_7f': {
      const lp = placeAt(1, 5);
      const rv = placeAt(3, 7);
      const laprasNpc = interiors._getStoryNpcData('silph_lapras_npc', {
        id: 'silph_lapras_npc',
        name: 'Silph Researcher Joe',
        modelUrl: '/models/npcs/scientist_joe.glb',
        storyFlag: 'silph_lapras_gifted',
        giftSpeciesId: 'laprasjoe',
        giftLevel: 15,
        dialogueSuccess: [
          'Take good care of this Laprasjoe we kept safe from Team Rocket!',
        ],
      });
      interiors._addStoryNpc(room, {
        ...laprasNpc,
        modelUrl: laprasNpc.modelUrl || '/models/npcs/scientist_joe.glb',
        x: lp.x,
        z: lp.z,
        yaw: 0,
        label: 'Talk to Silph Researcher Joe',
      });
      interiors._addTrainerById(room, 'silph_rival', { x: rv.x, z: rv.z, yaw: Math.PI });
      break;
    }
    case 'silph_co_9f': {
      // Canonical 9F heal spot: friendly Silph nurse (pokered object_event 3,14) beside the rest bed
      const np = placeAt(3, 14);
      interiors._addNpcEntity(room, {
        id: 'silph_nurse',
        kind: 'silph_heal',
        x: np.x,
        z: np.z,
        yaw: 0,
        interactRadius: 2.6,
        label: 'Rest & Heal Party (Silph 9F)',
        npc: {
          id: 'silph_nurse',
          name: 'Silph Nurse Joe',
          role: 'heal',
          modelUrl: '/models/npcs/nurse_joe.glb',
          dialogue: [
            'You look tired! You should take a quick rest in this bed.',
            "Don't give up, {PLAYER}! Your Copollamon are good as new!",
          ],
        },
      });
      const bp = tileToLocal(spec, 5, 14);
      const bed = new THREE.Group();
      bed.position.set(bp.x, 0, bp.z);
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.74, 0.2, 1.08),
        getStdMat(0xe2e8f0, { roughness: 0.55, metalness: 0.2, flatShading: true })
      );
      frame.position.y = 0.2;
      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(0.66, 0.12, 0.98),
        getStdMat(0x5eead4, { roughness: 0.8, flatShading: true })
      );
      mattress.position.y = 0.36;
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.1, 0.22),
        getStdMat(0xf8fafc, { roughness: 0.85, flatShading: true })
      );
      pillow.position.set(0, 0.46, 0.34);
      for (const m of [frame, mattress, pillow]) {
        m.castShadow = true;
        m.receiveShadow = true;
        bed.add(m);
      }
      room.group.add(bed);
      room._dynamicObjects?.push(bed);
      break;
    }
    case 'silph_co_11f': {
      const gp = placeAt(6, 9);
      const pp = placeAt(7, 5);
      interiors._addTrainerById(room, 'silph_giovanni', { x: gp.x, z: gp.z, yaw: 0 });
      const pres = interiors._getStoryNpcData('silph_president', {
        id: 'silph_president',
        name: 'Silph President Joe',
        modelUrl: '/models/npcs/silph_president.glb',
        storyFlag: 'silph_masterball',
      });
      interiors._addStoryNpc(room, {
        ...pres,
        modelUrl: pres.modelUrl || '/models/npcs/silph_president.glb',
        x: pp.x,
        z: pp.z,
        yaw: 0,
        label: 'Talk to Silph President Joe',
      });
      break;
    }
    case 'silph_co_elevator': {
      const ep = tileToLocal(spec, 3, 0);
      room.entities.push({
        id: 'silph_co_elevator_panel',
        kind: 'elevator_panel',
        complex: 'silph_co',
        x: ep.x,
        z: ep.z,
        interactRadius: 2.3,
        label: 'Operate Silph Co. Elevator Panel',
      });
      break;
    }
    case 'pokemon_mansion': {
      const mTiles = decodeDungeonTiles(room.id);
      const sw = tileToLocal(spec, 2, 5);
      const swYaw = getPropFacingYaw(mTiles, spec.w, spec.h, 2, 5, 0);
      addMansionSwitchStatue(interiors, room, sw.x, sw.z, 1, swYaw);
      // Readable "Diary of Dr. Joe" desk journal prop on an open nearby tile
      const diaryTile = findNearestWalkable(
        mTiles,
        spec.w,
        spec.h,
        15,
        18,
        3
      );
      const dp = tileToLocal(spec, diaryTile.x, diaryTile.y);
      const diaryGrp = createDiaryOfDrJoeProp({ withPedestal: true });
      diaryGrp.position.set(dp.x, 0, dp.z);
      room.group.add(diaryGrp);
      room.entities.push({
        id: 'mansion_diary_dr_joe_1f',
        kind: 'npc',
        x: dp.x,
        z: dp.z,
        interactRadius: 2.1,
        label: 'Read Diary of Dr. Joe',
        npc: {
          id: 'mansion_diary_dr_joe_1f',
          name: 'Diary of Dr. Joe',
          dialogue: [
            'Diary of Dr. Joe — Feb. 6: We discovered a brand-new Copollamon deep in the jungle.',
            'Feb. 10: We christened the newborn specimen Mewjoe. Surprisingly, it already has my cheekbones.',
          ],
        },
      });
      break;
    }
    case 'pokemon_mansion_2f': {
      const mTiles = decodeDungeonTiles(room.id);
      const sw = tileToLocal(spec, 2, 11);
      addMansionSwitchStatue(interiors, room, sw.x, sw.z, 2, getPropFacingYaw(mTiles, spec.w, spec.h, 2, 11, 0));
      break;
    }
    case 'pokemon_mansion_3f': {
      const mTiles = decodeDungeonTiles(room.id);
      const sw = tileToLocal(spec, 10, 5);
      addMansionSwitchStatue(interiors, room, sw.x, sw.z, 3, getPropFacingYaw(mTiles, spec.w, spec.h, 10, 5, 0));
      break;
    }
    case 'pokemon_mansion_b1f': {
      const mTiles = decodeDungeonTiles(room.id);
      const sw = tileToLocal(spec, 18, 25);
      addMansionSwitchStatue(interiors, room, sw.x, sw.z, 4, getPropFacingYaw(mTiles, spec.w, spec.h, 18, 25, 0));
      const j = tileToLocal(spec, 16, 20);
      const journalData = interiors._getStoryNpcData('mansion_journal', {
        id: 'mansion_journal',
        name: 'Diary of Dr. Joe',
        storyFlag: 'has_secret_key',
        giftKeyItemId: 'secret_key',
      });
      const book = createDiaryOfDrJoeProp({ withPedestal: false });
      book.position.set(j.x, 0.02, j.z);
      room.group.add(book);
      room.entities.push({
        id: 'mansion_journal',
        kind: 'story_npc',
        mesh: book,
        npc: journalData,
        storyNpc: journalData,
        x: j.x,
        z: j.z,
        interactRadius: 2.0,
        label: 'Read Diary of Dr. Joe',
      });
      break;
    }
    case 'power_plant': {
      addPowerPlantVoltorbTraps(interiors, room, spec);
      break;
    }
    default:
      break;
  }

  // Spawn compiled Gen 1 dungeon trainers (deduplicated against existing room.entities)
  const existingTrainerIds = new Set(room.entities.map((e) => e.id));
  for (const tr of POKERED_ALL_INTERIOR_TRAINERS[room.id] || []) {
    if (!tr || existingTrainerIds.has(tr.id)) continue;
    existingTrainerIds.add(tr.id);
    const p = tileToLocal(spec, tr.tx, tr.ty);
    interiors._addTrainerEntity(room, tr, {
      x: p.x,
      z: p.z,
      yaw: typeof tr.yaw === 'number' ? tr.yaw : 0,
      interactRadius: 2.4,
    });
  }

  interiors._populateRoomStatics(room);
  buildDungeonPuzzles(interiors, room, spec);
}

export function buildExactPokeredDungeon(interiors, roomId, idx, spec) {
  const offsetX = idx * interiors._roomSpacingX;
  const halfW = (spec.w * S) * 0.5;
  const halfD = (spec.h * S) * 0.5;
  const style = getDungeonStyle(spec, roomId);
  const { pal } = style;
  const mats = style.tileset === 'CAVERN' ? getTintedCavernMats(style) : style.mats;
  const tiles = decodeDungeonTiles(roomId);

  const isElevatorRoom = roomId === 'rocket_hideout_elevator' || roomId === 'silph_co_elevator';
  const isSsAnneBow = roomId === 'ss_anne_bow';
  const mansionSwitchTile = MANSION_SWITCH_TILES[roomId] || null;
  const isCutawaySouthRoom =
    CUTAWAY_SOUTH_ROOMS.has(roomId) || /^ss_anne_.*_rooms$/.test(roomId);

  // Architectural wall theme (procedural textured walls + wall-detail fixtures).
  // Cavern cliffs / ice spires and Forest trees are left untouched.
  const baseWallTheme = getWallThemeConfig(roomId, spec.tileset, spec.complex);
  const wallTheme = isSsAnneBow
    ? {
        ...baseWallTheme,
        textureStyle: 'steel_panels',
        wallColor: 0xf8fafc,
        wallDeepColor: 0xf1f5f9,
        baseboardColor: 0x5b321b,
        wainscotColor: 0xdc2626,
        corniceColor: 0x6b3c22,
      }
    : baseWallTheme;
  const wallTextured = !wallTheme.skip && spec.tileset !== 'FOREST' && spec.tileset !== 'CAVERN' && roomId !== 'vermilion_dock';
  const wallMats = wallTextured
    ? {
        wall: getWallSurfaceMaterial(wallTheme.textureStyle, wallTheme.wallColor, { repeat: [1, 2] }),
        wallDeep: getStdMat(wallTheme.wallDeepColor, { roughness: isSsAnneBow ? 0.72 : 0.94, metalness: isSsAnneBow ? 0.04 : 0.02, flatShading: true }),
        wallTopCap: getStdMat(isSsAnneBow ? 0xf8fafc : wallTheme.wallDeepColor, { roughness: isSsAnneBow ? 0.62 : 0.94, metalness: isSsAnneBow ? 0.05 : 0.02, flatShading: true }),
        baseboard: getStdMat(wallTheme.baseboardColor, { roughness: 0.78, metalness: 0.06, flatShading: true }),
        wainscot: getStdMat(wallTheme.wainscotColor, { roughness: isSsAnneBow ? 0.56 : 0.8, metalness: isSsAnneBow ? 0.08 : 0.04, flatShading: true }),
        cornice: getStdMat(wallTheme.corniceColor, { roughness: isSsAnneBow ? 0.64 : 0.76, metalness: 0.08, flatShading: true }),
      }
    : mats;

  const grp = new THREE.Group();
  grp.name = `Room_${roomId}`;
  grp.position.set(offsetX, interiors._stageY, 0);
  grp.visible = false;
  interiors.group.add(grp);

  // Under-floor bedrock apron positioned at y=-0.57 (top at y=-0.42)
  // so recessed STAIR_DOWN and HOLE shafts drop cleanly below y=0 without burying steps!
  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(spec.w * S + 4, 0.3, spec.h * S + 4),
    getStdMat(isSsAnneBow ? 0x1d8fd4 : pal.skirt, { roughness: isSsAnneBow ? 0.35 : 0.95, metalness: isSsAnneBow ? 0.12 : 0.02, flatShading: true })
  );
  skirt.position.set(0, -0.57, 0);
  skirt.receiveShadow = false;
  grp.add(skirt);

  // Map warp lookup for doorway/whirlpool/water-stair visual coverage
  const warpByCoord = new Map();
  const warpCoordSet = new Set();
  const waterStairCoordSet = new Set();
  for (const w of spec.warps || []) {
    const key = `${w.x},${w.y}`;
    warpByCoord.set(key, w);
    warpCoordSet.add(key);
    if (tileAt(tiles, spec.w, spec.h, w.x, w.y) === DUNGEON_TILES.WATER && w.kind === 'stairs') {
      waterStairCoordSet.add(key);
    }
  }

  const isRoyalCarpetTile = (cx, cy) =>
    !isElevatorRoom &&
    tileAt(tiles, spec.w, spec.h, cx, cy) === DUNGEON_TILES.DOOR &&
    !warpCoordSet.has(`${cx},${cy}`);

  // Batch instance transforms
  const floorXforms = [];
  const floorColors = [];
  const pathXforms = [];
  const pathCurbXforms = [];

  // Wall layers
  const wallEdgeXforms = [];
  const wallBaseboardXforms = [];
  const wallWainscotXforms = [];
  const wallCorniceXforms = [];
  const wallDeepXforms = [];
  const wallTopCapXforms = [];
  const southCutawayXforms = [];
  const southCutawayMask = new Set();
  const mansionSwitchMask = new Set();
  const cavernPlinthXforms = [];
  const cavernSpireXforms = [];
  const cavernAccentXforms = [];
  const forestBedXforms = [];
  const treeTrunkXforms = [];
  const treePineXforms = [];
  const treeOakXforms = [];

  // Feature layers
  const grassPadXforms = [];
  const grassTuftXforms = [];
  const waterXforms = [];
  const waterCurbXforms = [];
  const propPrimaryXforms = [];
  const propSecondaryXforms = [];
  const propTertiaryXforms = [];
  const propCabinetXforms = [];
  const propDividerXforms = [];
  const silphPanelXforms = [];
  const propEmissiveXforms = [];
  const holeShaftXforms = [];
  const holeRimXforms = [];
  const ledgeLipXforms = [];
  const ledgeBodyXforms = [];
  const doorMatXforms = [];
  const carpetXforms = [];
  const carpetTrimXforms = [];
  const elevatorTrimXforms = [];
  const bowGunwaleXforms = [];
  const bowRailXforms = [];
  const bowBollardXforms = [];
  const healBaseXforms = [];
  const healGlowXforms = [];
  const warpBaseXforms = [];
  const warpRingXforms = [];
  const stopBaseXforms = [];
  const stopCoreXforms = [];
  const spinBaseXforms = [];
  const spinArrowXforms = [];

  const portalTiles = [];
  const emissivePropCoords = new Set();
  // Landmark hero GLB buckets (one InstancedMesh set per model, no matter how many tiles use it)
  const heroBuckets = new Map();
  const pushHero = (url, h, placement) => {
    const key = `${url}|${h}`;
    if (!heroBuckets.has(key)) heroBuckets.set(key, { url, h, placements: [] });
    heroBuckets.get(key).placements.push(placement);
  };

  const isForest = spec.tileset === 'FOREST';
  const isCavern = spec.tileset === 'CAVERN';
  const isTechFacility =
    (spec.tileset === 'FACILITY' || spec.tileset === 'LOBBY' || spec.tileset === 'INTERIOR') &&
    (spec.complex === 'silph_co' || spec.complex === 'rocket_hideout' || spec.complex === 'power_plant');

  const cardinalDirs = [
    [0, -1, 0],
    [0, 1, Math.PI],
    [-1, 0, -Math.PI * 0.5],
    [1, 0, Math.PI * 0.5],
  ];

  const isSouthCutawayWall = (tx, ty) => {
    if (!isCutawaySouthRoom || ty < spec.h - 2) return false;
    if (tileAt(tiles, spec.w, spec.h, tx, ty) !== DUNGEON_TILES.WALL) return false;
    const n1 = tileAt(tiles, spec.w, spec.h, tx, ty - 1);
    if (isWalkableBase(n1)) return true;
    if (ty === spec.h - 1 && n1 === DUNGEON_TILES.WALL) {
      const n2 = tileAt(tiles, spec.w, spec.h, tx, ty - 2);
      if (isWalkableBase(n2)) return true;
    }
    return false;
  };

  for (let ty = 0; ty < spec.h; ty++) {
    for (let tx = 0; tx < spec.w; tx++) {
      const t = tiles[ty * spec.w + tx];
      const { x, z } = tileToLocal(spec, tx, ty);
      const jitter = hash2D(tx, ty);
      const warpHere = warpByCoord.get(`${tx},${ty}`);

      if (t === DUNGEON_TILES.VOID) continue;

      if (t === DUNGEON_TILES.WALL) {
        let adjOpen = false;
        let nearOpen = false;
        for (let oy = -2; oy <= 2 && !adjOpen; oy++) {
          for (let ox = -2; ox <= 2; ox++) {
            const nt = tileAt(tiles, spec.w, spec.h, tx + ox, ty + oy);
            if (!isWallOrVoid(nt)) {
              nearOpen = true;
              if (Math.abs(ox) <= 1 && Math.abs(oy) <= 1) {
                adjOpen = true;
              }
            }
          }
        }

        if (isForest) {
          // Dark mossy forest-bed canopy skirt + dense stylized pine/oak clusters (no tall wallDeep box!)
          forestBedXforms.push({ x, y: -0.19, z });
          const isInner = !nearOpen;
          const hSc = isInner ? 1.06 + jitter * 0.28 : 0.88 + jitter * 0.30;
          const yaw = jitter * Math.PI * 2;
          const ox = (hash2D(tx + 3, ty) - 0.5) * 0.14;
          const oz = (hash2D(tx, ty + 7) - 0.5) * 0.14;
          treeTrunkXforms.push({ x: x + ox, y: 0.45 * hSc, z: z + oz, ry: yaw, sx: hSc, sy: hSc, sz: hSc });
          if (hash2D(tx + 17, ty + 29) < 0.44) {
            treeOakXforms.push({ x: x + ox, y: 0, z: z + oz, ry: yaw, sx: hSc * 1.06, sy: hSc * (0.94 + jitter * 0.1), sz: hSc * 1.06 });
          } else {
            treePineXforms.push({ x: x + ox, y: 0, z: z + oz, ry: yaw, sx: hSc, sy: hSc, sz: hSc });
          }
        } else if (isCavern) {
          if (nearOpen) {
            const cliffH = 1.65 + jitter * 0.72;
            const yaw = Math.floor(jitter * 8) * (Math.PI * 0.25);
            cavernPlinthXforms.push({ x, y: -0.17, z });
            wallEdgeXforms.push({
              x,
              y: 0,
              z,
              ry: yaw,
              sx: 1.0,
              sy: cliffH,
              sz: 1.0,
            });
            if (adjOpen && jitter > 0.42) {
              const spireH = 0.55 + hash2D(tx + 11, ty + 5) * 0.55;
              cavernSpireXforms.push({
                x: x + (jitter - 0.5) * 0.16,
                y: cliffH - 0.12,
                z: z + (hash2D(tx, ty + 13) - 0.5) * 0.16,
                ry: yaw + 0.4,
                sx: 0.9,
                sy: spireH,
                sz: 0.9,
              });
            }
            if (adjOpen && hash2D(tx * 3, ty * 7) > 0.68) {
              cavernAccentXforms.push({
                x: x + (jitter - 0.5) * 0.24,
                y: cliffH * 0.62,
                z: z + (hash2D(tx + 5, ty) - 0.5) * 0.24,
                rx: (jitter - 0.5) * 0.5,
                ry: jitter * Math.PI * 2,
                rz: (hash2D(tx, ty + 3) - 0.5) * 0.5,
                sx: 0.85 + jitter * 0.35,
                sy: 0.85 + jitter * 0.45,
                sz: 0.85 + jitter * 0.35,
              });
            }
          } else {
            wallDeepXforms.push({ x, y: 0.755, z });
          }
        } else if (isSsAnneBow && tx < 14) {
          // Open-air S.S. Anne bow prow: low white steel gunwale + brass/mahogany railing overlooking the sea,
          // while preserving the full mahogany bulkhead at tx >= 14 framing the ss_anne_3f stairs.
          const adjNonWallCardinal = cardinalDirs.filter(([dx, dy]) => !isWallOrVoid(tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy)));
          const isIsolatedDeckPillar =
            tx >= 5 &&
            tx <= 11 &&
            ty >= 3 &&
            ty <= 10 &&
            adjNonWallCardinal.length >= 2 &&
            !cardinalDirs.some(([dx, dy]) => tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy) === DUNGEON_TILES.WATER);
          if (isIsolatedDeckPillar) {
            floorXforms.push({ x, y: -0.21, z });
            floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
            bowBollardXforms.push({ x, y: 0, z });
          } else {
            bowGunwaleXforms.push({ x, y: 0.12, z });
            // Emit sleek single-edge brass/mahogany railing ONLY along faces bordering open deck
            // (eliminates thick multi-tile square waffle grid on the curved prow!).
            for (const [dx, dy, edgeYaw] of cardinalDirs) {
              const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
              if (nt === DUNGEON_TILES.FLOOR || nt === DUNGEON_TILES.PATH) {
                bowRailXforms.push({
                  x: x + dx * (S * 0.42),
                  y: 0.44,
                  z: z + dy * (S * 0.42),
                  ry: edgeYaw,
                });
              }
            }
          }
        } else {
          // Architectural paneled walls (SHIP, FACILITY, LOBBY, CEMETERY, UNDERGROUND, INTERIOR)
          if (mansionSwitchTile && tx === mansionSwitchTile[0] && ty === mansionSwitchTile[1]) {
            // Carve a recessed alcove visually so the Mewtwo switch statue stands grounded on floor at y=0
            // (room.tileGrid keeps the tile WALL for 100% collision parity).
            floorXforms.push({ x, y: -0.21, z });
            floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
            mansionSwitchMask.add(`${tx},${ty}`);
          } else if (isSouthCutawayWall(tx, ty)) {
            southCutawayXforms.push({ x, y: 0.03, z });
            southCutawayMask.add(`${tx},${ty}`);
            wallBaseboardXforms.push({ x, y: 0.11, z });
          } else if (nearOpen) {
            wallEdgeXforms.push({ x, y: 0.865, z });
            wallTopCapXforms.push({ x, y: 2.1725, z });
            if (adjOpen) {
              wallBaseboardXforms.push({ x, y: 0.11, z });
              wallWainscotXforms.push({ x, y: 0.92, z });
              wallCorniceXforms.push({ x, y: 2.09, z });
            }
          } else {
            wallDeepXforms.push({ x, y: 0.86, z });
            wallTopCapXforms.push({ x, y: 2.1725, z });
          }
        }
        continue;
      }

      if (t === DUNGEON_TILES.WATER) {
        waterXforms.push({ x, y: -0.23, z });
        // Shoreline stone/timber curbs along edges bordering non-water, non-void tiles
        for (const [dx, dy, edgeYaw] of cardinalDirs) {
          const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
          if (nt !== DUNGEON_TILES.WATER && nt !== DUNGEON_TILES.VOID) {
            waterCurbXforms.push({
              x: x + dx * (S * 0.46),
              y: 0.015,
              z: z + dy * (S * 0.46),
              ry: edgeYaw,
            });
          }
        }
        if (warpHere) {
          if (warpHere.kind === 'stairs') {
            // Find open water approach side (+Z local) so player swimming/surfing sees the stair pier directly
            let approachYaw = 0;
            let bestScore = -1;
            const approachDirs = [
              [0, 1, 0],
              [0, -1, Math.PI],
              [1, 0, Math.PI * 0.5],
              [-1, 0, -Math.PI * 0.5],
            ];
            for (const [dx, dy, ay] of approachDirs) {
              const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
              const score =
                nt === DUNGEON_TILES.WATER
                  ? 10
                  : isWalkableBase(nt)
                  ? 8
                  : nt === DUNGEON_TILES.VOID
                  ? 0
                  : 2;
              if (score > bestScore) {
                bestScore = score;
                approachYaw = ay;
              }
            }
            const targetIsUpper = /b3f/i.test(warpHere.warpTo || '') && /b4f/i.test(roomId);
            const isUp = targetIsUpper || !/b4f/i.test(warpHere.warpTo || '');
            // Local +X in Three.js after rotation.y = yaw maps to world (cos(yaw), -sin(yaw))
            const px = Math.round(Math.cos(approachYaw));
            const py = Math.round(-Math.sin(approachYaw));
            const joinPlusX = waterStairCoordSet.has(`${tx + px},${ty + py}`);
            const joinMinusX = waterStairCoordSet.has(`${tx - px},${ty - py}`);
            buildWaterStairLanding(grp, x, z, isUp, approachYaw, pal, {
              tx,
              ty,
              joinPlusX,
              joinMinusX,
            });
          } else {
            buildWaterWhirlpool(grp, x, z, style);
          }
        }
        continue;
      }

      if (t === DUNGEON_TILES.HOLE) {
        // Skip base floor slab so HOLE opens cleanly to bedrock below!
        holeShaftXforms.push({ x, y: -0.39, z });
        for (const [dx, dy, edgeYaw] of cardinalDirs) {
          holeRimXforms.push({
            x: x + dx * (S * 0.42),
            y: 0.035,
            z: z + dy * (S * 0.42),
            ry: edgeYaw,
          });
        }
        continue;
      }

      if (t === DUNGEON_TILES.STAIR_DOWN) {
        if (isCabinDoorWarp(spec, roomId, warpHere)) {
          floorXforms.push({ x, y: -0.21, z });
          floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
          doorMatXforms.push({ x, y: 0.014, z });
          const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty);
          portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isElevator: false, isCabinDoor: true });
          continue;
        }
        // Skip solid base floor slab on STAIR_DOWN so recessed stairwell shaft & steps are never buried!
        const yaw = getStairTarget(spec, tx, ty, tiles);
        buildStaircaseMesh(grp, x, z, false, yaw, pal);
        continue;
      }

      // Base walkable slab: distinct seamless PATH vs FLOOR layers (0.42m deep down to skirt at -0.42)
      if (t === DUNGEON_TILES.PATH && !isSsAnneBow) {
        pathXforms.push({ x, y: -0.208, z });
        if (isForest || isCavern) {
          for (const [dx, dy, edgeYaw] of cardinalDirs) {
            const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
            if (nt === DUNGEON_TILES.FLOOR || nt === DUNGEON_TILES.TALL_GRASS) {
              pathCurbXforms.push({
                x: x + dx * (S * 0.46),
                y: 0.006,
                z: z + dy * (S * 0.46),
                ry: edgeYaw,
              });
            }
          }
        }
      } else {
        floorXforms.push({ x, y: -0.21, z });
        floorColors.push(
          t === DUNGEON_TILES.PATH && isSsAnneBow
            ? 0xe8d0a4
            : (tx + ty) % 2 === 0
              ? pal.floorTintA
              : pal.floorTintB
        );
      }

      if (t === DUNGEON_TILES.TALL_GRASS) {
        grassPadXforms.push({ x, y: 0.012, z });
        grassTuftXforms.push({
          x,
          y: 0.01,
          z,
          ry: jitter * Math.PI * 2,
          sx: 0.94 + jitter * 0.14,
          sy: 0.88 + jitter * 0.28,
          sz: 0.94 + jitter * 0.14,
        });
      } else if (t === DUNGEON_TILES.STAIR_UP) {
        if (isCabinDoorWarp(spec, roomId, warpHere)) {
          doorMatXforms.push({ x, y: 0.014, z });
          const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty);
          portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isElevator: false, isCabinDoor: true });
        } else {
          const yaw = getStairTarget(spec, tx, ty, tiles);
          buildStaircaseMesh(grp, x, z, true, yaw, pal);
        }
      } else if (t === DUNGEON_TILES.WARP_PAD) {
        warpBaseXforms.push({ x, y: 0.025, z });
        warpRingXforms.push({ x, y: 0.055, z });
      } else if (t === DUNGEON_TILES.DOOR) {
        if (warpHere) {
          doorMatXforms.push({ x, y: 0.014, z });
          const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty);
          portalTiles.push({
            tx,
            ty,
            dx: fdx,
            dy: fdy,
            isElevator: warpHere.kind === 'elevator' || warpHere.isElevatorTrigger,
            isCabinDoor: isCabinDoorWarp(spec, roomId, warpHere),
          });
        } else if (isElevatorRoom) {
          // Non-warp DOOR tiles inside elevators (e.g. Rocket Hideout Elevator (2,2)/(3,2)):
          // crisp brushed-steel industrial floor plate & accent trim — never a fake exit doormat or mansion carpet!
          elevatorTrimXforms.push({ x, y: 0.012, z });
        } else {
          // Non-warp DOOR tiles (e.g. Pokémon Mansion grand crimson carpet runner)
          carpetXforms.push({ x, y: 0.014, z });
          for (const [dx, dy, edgeYaw] of cardinalDirs) {
            if (!isRoyalCarpetTile(tx + dx, ty + dy)) {
              carpetTrimXforms.push({
                x: x + dx * (S * 0.455),
                y: 0.018,
                z: z + dy * (S * 0.455),
                ry: edgeYaw,
              });
            }
          }
        }
      } else if (t === DUNGEON_TILES.HEAL_PAD) {
        healBaseXforms.push({ x, y: 0.022, z });
        healGlowXforms.push({ x, y: 0.048, z });
      } else if (t === DUNGEON_TILES.SPIN_STOP) {
        stopBaseXforms.push({ x, y: 0.022, z });
        stopCoreXforms.push({ x, y: 0.046, z });
      } else if (
        t === DUNGEON_TILES.SPIN_UP ||
        t === DUNGEON_TILES.SPIN_DOWN ||
        t === DUNGEON_TILES.SPIN_LEFT ||
        t === DUNGEON_TILES.SPIN_RIGHT
      ) {
        const yaw =
          t === DUNGEON_TILES.SPIN_UP
            ? Math.PI
            : t === DUNGEON_TILES.SPIN_DOWN
            ? 0
            : t === DUNGEON_TILES.SPIN_LEFT
            ? -Math.PI * 0.5
            : Math.PI * 0.5;
        spinBaseXforms.push({ x, y: 0.02, z });
        spinArrowXforms.push({ x, y: 0.052, z, ry: yaw });
      } else if (t === DUNGEON_TILES.LEDGE_DOWN) {
        ledgeBodyXforms.push({ x, y: 0.08, z: z + S * 0.36 });
        ledgeLipXforms.push({ x, y: 0.19, z: z + S * 0.39 });
      } else if (t === DUNGEON_TILES.PROP) {
        if (isTechFacility) {
          const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
          const nT = tileAt(tiles, spec.w, spec.h, tx, ty - 1);
          const sT = tileAt(tiles, spec.w, spec.h, tx, ty + 1);
          const wT = tileAt(tiles, spec.w, spec.h, tx - 1, ty);
          const eT = tileAt(tiles, spec.w, spec.h, tx + 1, ty);
          const neighbors = [nT, sT, wT, eT];
          const onOuterBorder = tx === 0 || ty === 0 || tx === spec.w - 1 || ty === spec.h - 1;
          const bordersWallOrVoid = neighbors.some(isWallOrVoid);
          const propNeighborCount = neighbors.filter((nt) => nt === DUNGEON_TILES.PROP).length;
          const hasOpenFront = neighbors.some(isWalkableBase);
          const hasAdjEmissive =
            emissivePropCoords.has(`${tx - 1},${ty}`) ||
            emissivePropCoords.has(`${tx},${ty - 1}`);

          if (spec.complex === 'power_plant') {
            if (onOuterBorder || (bordersWallOrVoid && (!hasOpenFront || propNeighborCount <= 1))) {
              propCabinetXforms.push({ x, y: 0, z, ry: yaw });
            } else if (hasOpenFront && !onOuterBorder && hash2D(tx, ty) > 0.80 && !hasAdjEmissive) {
              emissivePropCoords.add(`${tx},${ty}`);
              // Landmark generator (power_generator.glb) aligned to its prop run AND facing open walkable floor
              const ewRun = wT === DUNGEON_TILES.PROP || eT === DUNGEON_TILES.PROP;
              const nsRun = nT === DUNGEON_TILES.PROP || sT === DUNGEON_TILES.PROP;
              const axisYaw =
                ewRun && (isWalkableBase(sT) || isWalkableBase(nT))
                  ? isWalkableBase(sT) ? 0 : Math.PI
                  : nsRun && (isWalkableBase(eT) || isWalkableBase(wT))
                  ? isWalkableBase(eT) ? Math.PI * 0.5 : -Math.PI * 0.5
                  : yaw;
              pushHero(HERO_URLS.powerGenerator, 1.05, { x, z, yaw: axisYaw });
            } else {
              propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
            }
          } else {
            // silph_co & rocket_hideout: clean wall cabinetry / desk counters / frosted dividers, sparse terminals
            const hasAdjWarp =
              warpCoordSet.has(`${tx},${ty - 1}`) ||
              warpCoordSet.has(`${tx},${ty + 1}`) ||
              warpCoordSet.has(`${tx - 1},${ty}`) ||
              warpCoordSet.has(`${tx + 1},${ty}`);
            if (spec.complex === 'silph_co' && (onOuterBorder || bordersWallOrVoid)) {
              // Break up repetitive perimeter server rows by alternating architectural panels,
              // frosted office dividers / counters, and spaced server racks (colliders unchanged).
              const slot = (tx + ty) % 4;
              if (slot === 0) {
                propCabinetXforms.push({ x, y: 0, z, ry: yaw });
              } else if (slot === 2 && propNeighborCount >= 1) {
                propDividerXforms.push({ x, y: 0, z, ry: yaw });
              } else if (slot === 2) {
                propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
              } else {
                silphPanelXforms.push({ x, y: 0, z, ry: yaw });
              }
            } else if (onOuterBorder || (bordersWallOrVoid && !hasOpenFront)) {
              propCabinetXforms.push({ x, y: 0, z, ry: yaw });
            } else if (hasOpenFront && !onOuterBorder && hash2D(tx, ty) > 0.76 && !hasAdjEmissive) {
              if (spec.complex === 'silph_co') {
                if (!hasAdjWarp) {
                  emissivePropCoords.add(`${tx},${ty}`);
                  // Silph Co. server racks (silph_server_rack.glb) replace the sparse generic terminals
                  pushHero(HERO_URLS.silphServerRack, 1.8, { x, z, yaw });
                } else {
                  propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
                }
              } else {
                emissivePropCoords.add(`${tx},${ty}`);
                propPrimaryXforms.push({ x, y: 0, z, ry: yaw });
                propEmissiveXforms.push({ x, y: 0, z, ry: yaw });
              }
            } else if (!bordersWallOrVoid && propNeighborCount >= 1 && (tx + ty) % 2 === 0) {
              propDividerXforms.push({ x, y: 0, z, ry: yaw });
            } else if (bordersWallOrVoid) {
              propCabinetXforms.push({ x, y: 0, z, ry: yaw });
            } else {
              propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
            }
          }
        } else {
          const orientClean =
            spec.complex === 'pokemon_mansion' ||
            spec.tileset === 'SHIP' ||
            spec.tileset === 'CEMETERY';
          const yaw = orientClean
            ? getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0)
            : Math.floor(jitter * 4) * (Math.PI * 0.5);
          if (spec.tileset === 'SHIP') {
            const shipHasOpen =
              isWalkableBase(tileAt(tiles, spec.w, spec.h, tx, ty - 1)) ||
              isWalkableBase(tileAt(tiles, spec.w, spec.h, tx, ty + 1)) ||
              isWalkableBase(tileAt(tiles, spec.w, spec.h, tx - 1, ty)) ||
              isWalkableBase(tileAt(tiles, spec.w, spec.h, tx + 1, ty));
            if (roomId === 'ss_anne_kitchen' && jitter < 0.5 && shipHasOpen) {
              pushHero(HERO_URLS.galleyStove, 1.5, { x, z, yaw });
            } else if (jitter <= 0.34 && SS_ANNE_BUNK_ROOMS.has(roomId) && shipHasOpen) {
              pushHero(HERO_URLS.shipBunk, 1.1, { x, z, yaw });
            } else if (jitter > 0.62) propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
            else if (jitter > 0.34) propTertiaryXforms.push({ x, y: 0, z, ry: yaw });
            else propPrimaryXforms.push({ x, y: 0, z, ry: yaw });
          } else if (spec.tileset === 'CEMETERY' || isForest) {
            if (jitter > 0.78) propTertiaryXforms.push({ x, y: 0, z, ry: yaw });
            else if (jitter > 0.44) propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
            else if (spec.tileset === 'CEMETERY') pushHero(HERO_URLS.towerGravestone, 1.15, { x, z, yaw });
            else propPrimaryXforms.push({ x, y: 0, z, ry: yaw });
          } else if (spec.complex === 'pokemon_mansion') {
            if (jitter > 0.86 && roomId === 'pokemon_mansion_b1f') pushHero(HERO_URLS.cryoTank, 1.35, { x, z, yaw });
            else if (jitter > 0.86) propTertiaryXforms.push({ x, y: 0, z, ry: yaw });
            else if (jitter > 0.5) propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
            else propPrimaryXforms.push({ x, y: 0, z, ry: yaw });
          } else if (jitter > 0.48) {
            propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
          } else {
            propPrimaryXforms.push({ x, y: 0, z, ry: yaw });
            propEmissiveXforms.push({ x, y: 0, z, ry: yaw });
          }
        }
      }

      // Check exit warps sitting on plain PATH / FLOOR tiles
      if (warpHere && warpHere.kind === 'exit' && (t === DUNGEON_TILES.PATH || t === DUNGEON_TILES.FLOOR)) {
        if (!isForest) {
          doorMatXforms.push({ x, y: 0.014, z });
        }
        const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty);
        portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isElevator: false, isCabinDoor: false });
      }
    }
  }

  // Group contiguous portal tiles sharing the same facing into clean framed archways
  const portalUsed = new Set();
  for (const pt of portalTiles) {
    const key = `${pt.tx},${pt.ty}`;
    if (portalUsed.has(key)) continue;
    portalUsed.add(key);

    let minX = pt.tx;
    let maxX = pt.tx;
    let minY = pt.ty;
    let maxY = pt.ty;
    const isElev = pt.isElevator;
    const isCabin = Boolean(pt.isCabinDoor);

    if (pt.dx === 0) {
      // Horizontal span along X
      let cur = pt.tx - 1;
      while (portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.ty === pt.ty && o.tx === cur && o.dx === pt.dx && o.dy === pt.dy && Boolean(o.isCabinDoor) === isCabin)) {
        portalUsed.add(`${cur},${pt.ty}`);
        minX = cur;
        cur--;
      }
      cur = pt.tx + 1;
      while (portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.ty === pt.ty && o.tx === cur && o.dx === pt.dx && o.dy === pt.dy && Boolean(o.isCabinDoor) === isCabin)) {
        portalUsed.add(`${cur},${pt.ty}`);
        maxX = cur;
        cur++;
      }
    } else {
      // Vertical span along Y
      let cur = pt.ty - 1;
      while (portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.tx === pt.tx && o.ty === cur && o.dx === pt.dx && o.dy === pt.dy && Boolean(o.isCabinDoor) === isCabin)) {
        portalUsed.add(`${pt.tx},${cur}`);
        minY = cur;
        cur--;
      }
      cur = pt.ty + 1;
      while (portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.tx === pt.tx && o.ty === cur && o.dx === pt.dx && o.dy === pt.dy && Boolean(o.isCabinDoor) === isCabin)) {
        portalUsed.add(`${pt.tx},${cur}`);
        maxY = cur;
        cur++;
      }
    }

    buildPortalArchway(grp, spec, style, roomId, {
      minX,
      maxX,
      minY,
      maxY,
      dx: pt.dx,
      dy: pt.dy,
      isElevator: isElev,
      isCabinDoor: isCabin,
    });
  }

  // Instantiate batched floor & path layers (zero 0.005 tile cracks!)
  buildInstancedLayer(
    grp,
    sharedGeo('tileFloorSeamless', () => new THREE.BoxGeometry(S * 1.002, 0.42, S * 1.002)),
    mats.floor,
    floorXforms,
    floorColors
  );
  buildInstancedLayer(
    grp,
    sharedGeo('tilePathSeamless', () => new THREE.BoxGeometry(S * 1.002, 0.424, S * 1.002)),
    mats.path,
    pathXforms
  );
  if (pathCurbXforms.length && mats.pathCurb) {
    buildInstancedLayer(
      grp,
      sharedGeo('pathCurbStrip', () => new THREE.BoxGeometry(S * 1.04, 0.014, 0.11)),
      mats.pathCurb,
      pathCurbXforms
    );
  }

  // Instantiate wall layers per tileset
  if (isForest) {
    if (forestBedXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('forestBedTile', () => new THREE.BoxGeometry(S * 1.004, 0.46, S * 1.004)),
        mats.forestBed,
        forestBedXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
    }
    if (treeTrunkXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('treeTrunk', () => new THREE.CylinderGeometry(0.18, 0.25, 0.90, 6)),
        getStdMat(pal.treeTrunk, { roughness: 0.88, flatShading: true }),
        treeTrunkXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (treePineXforms.length) {
      buildInstancedLayer(
        grp,
        getPineCrownGeo(),
        getStdMat(0xffffff, { roughness: 0.82, flatShading: true, vertexColors: true }),
        treePineXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (treeOakXforms.length) {
      buildInstancedLayer(
        grp,
        getOakCrownGeo(),
        getStdMat(0xffffff, { roughness: 0.84, flatShading: true, vertexColors: true }),
        treeOakXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
  } else if (isCavern) {
    const wallSet = getCavernWallSet(style);
    const biomeWallMat = getCavernWallMat();
    if (cavernPlinthXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('cavernPlinth', () => new THREE.BoxGeometry(S * 1.004, 0.50, S * 1.004)),
        getStdMat(wallSet.plinthColor, { roughness: 0.92, metalness: 0.02, flatShading: true }),
        cavernPlinthXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
    }
    if (wallEdgeXforms.length) {
      buildInstancedLayer(
        grp,
        wallSet.cliffGeo,
        biomeWallMat,
        wallEdgeXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (cavernSpireXforms.length) {
      buildInstancedLayer(
        grp,
        wallSet.spireGeo,
        biomeWallMat,
        cavernSpireXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (cavernAccentXforms.length) {
      const accentMat = pal.accentEmissive
        ? getEmissiveMat(pal.accent, pal.accentEmissive, 0.48, { roughness: 0.24, metalness: 0.12, flatShading: true })
        : getStdMat(pal.accent, { roughness: 0.8, metalness: 0.06, flatShading: true });
      const accentGeo =
        style.biomeFeature === 'frost_crystal' ||
        style.biomeFeature === 'amethyst_crystal' ||
        style.biomeFeature === 'moonstone_crystal'
          ? getCrystalClusterGeo()
          : sharedGeo('cavernOutcrop', () => buildFacetedRockGeo(0.16, 0.34, 0.56, 6, 1, 0.15, 0.05, 83));
      buildInstancedLayer(grp, accentGeo, accentMat, cavernAccentXforms, null, { castShadow: false, receiveShadow: false });
    }
    if (wallDeepXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('wallDeep_rock', () => new THREE.BoxGeometry(S * 1.005, 2.35, S * 1.005)),
        mats.wallDeep,
        wallDeepXforms,
        null,
        { castShadow: false, receiveShadow: false }
      );
    }
  } else {
    // Paneled architectural walls with baseboards, wainscot trim strips & cornice caps
    if (wallEdgeXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('wallEdgePaneled', () => new THREE.BoxGeometry(S * 1.002, 2.57, S * 1.002)),
        wallMats.wall,
        wallEdgeXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (wallBaseboardXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('wallBaseboard', () => new THREE.BoxGeometry(S * 1.024, 0.22, S * 1.024)),
        wallMats.baseboard,
        wallBaseboardXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
    }
    if (wallWainscotXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('wallWainscot', () => new THREE.BoxGeometry(S * 1.020, 0.09, S * 1.020)),
        wallMats.wainscot,
        wallWainscotXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
      buildInstancedLayer(
        grp,
        sharedGeo('wallCorniceBevel', () => {
          const lower = new THREE.BoxGeometry(S * 1.028, 0.08, S * 1.028);
          const upper = new THREE.BoxGeometry(S * 1.048, 0.075, S * 1.048);
          const merged = mergePartGeometries([
            { geo: lower, pos: [0, -0.035, 0] },
            { geo: upper, pos: [0, 0.04, 0] },
          ]);
          lower.dispose();
          upper.dispose();
          return merged;
        }),
        wallMats.cornice,
        wallCorniceXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
    }
    if (wallDeepXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('wallDeep_arch', () => new THREE.BoxGeometry(S * 1.005, 2.58, S * 1.005)),
        wallMats.wallDeep,
        wallDeepXforms,
        null,
        { castShadow: false, receiveShadow: false }
      );
    }
    if (wallTopCapXforms.length) {
      // Single uniform cut-section cap across ALL wallEdge & wallDeep tiles (zero patchy dark-vs-pale tops)
      buildInstancedLayer(
        grp,
        sharedGeo('wallTopCap_arch', () => new THREE.BoxGeometry(S * 1.008, 0.045, S * 1.008)),
        wallMats.wallTopCap || wallMats.wallDeep,
        wallTopCapXforms,
        null,
        { castShadow: false, receiveShadow: false }
      );
    }
    if (southCutawayXforms.length) {
      // Low ~0.55m cutaway south-rim wainscot walls with clean bevel cap for compact dungeon rooms
      buildInstancedLayer(
        grp,
        sharedGeo('southCutawayBody', () => new THREE.BoxGeometry(S * 1.002, 0.90, S * 1.002)),
        wallMats.wall,
        southCutawayXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
      buildInstancedLayer(
        grp,
        sharedGeo('southCutawayCap', () => {
          const lower = new THREE.BoxGeometry(S * 1.028, 0.035, S * 1.028);
          const upper = new THREE.BoxGeometry(S * 1.046, 0.04, S * 1.046);
          const merged = mergePartGeometries([
            { geo: lower, pos: [0, 0.4675, 0] },
            { geo: upper, pos: [0, 0.505, 0] },
          ]);
          lower.dispose();
          upper.dispose();
          return merged;
        }),
        wallMats.cornice,
        southCutawayXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
    }
    if (wallTextured) {
      // Mask open-air bow gunwale & deck bollard tiles (tx < 14) and cutaway south-rim walls
      // so tall wall fixtures / portholes / pilasters never render on low rims or gunwales.
      let decorTiles = tiles;
      if (isSsAnneBow || southCutawayMask.size || mansionSwitchMask.size) {
        decorTiles = new Uint8Array(tiles);
        if (isSsAnneBow) {
          for (let ty = 0; ty < spec.h; ty++) {
            for (let tx = 0; tx < Math.min(14, spec.w); tx++) {
              const idx = ty * spec.w + tx;
              if (decorTiles[idx] === DUNGEON_TILES.WALL) {
                decorTiles[idx] = DUNGEON_TILES.FLOOR;
              }
            }
          }
        }
        for (const key of southCutawayMask) {
          const [cx, cy] = key.split(',').map(Number);
          decorTiles[cy * spec.w + cx] = DUNGEON_TILES.FLOOR;
        }
        for (const key of mansionSwitchMask) {
          const [cx, cy] = key.split(',').map(Number);
          decorTiles[cy * spec.w + cx] = DUNGEON_TILES.FLOOR;
        }
      }
      decorateArchitecturalWalls(grp, {
        roomId,
        spec,
        tiles: decorTiles,
        tileSize: S,
        halfW,
        halfD,
        theme: wallTheme,
        warps: spec.warps || [],
        bgEvents: spec.bgEvents || [],
        tileIds: DUNGEON_TILES,
        wallHeight: 2.57,
        topY: 2.09,
        wallTopY: 2.195,
        includeCutawayTops: false,
      });
    }
  }

  if (bowGunwaleXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('ssAnneBowGunwale', () => new THREE.BoxGeometry(S * 1.004, 0.66, S * 1.004)),
      getStdMat(0xe2e8f0, { roughness: 0.72, metalness: 0.08, flatShading: true }),
      bowGunwaleXforms,
      null,
      { castShadow: true, receiveShadow: true }
    );
  }
  if (bowRailXforms.length) {
    const bowRailGeo = sharedGeo('ssAnneBowRailEdge_v2', () => {
      const cap = new THREE.BoxGeometry(S * 1.04, 0.09, 0.16);
      const topBar = new THREE.BoxGeometry(S * 1.04, 0.065, 0.09);
      const midBar = new THREE.BoxGeometry(S * 1.04, 0.04, 0.055);
      const post = new THREE.BoxGeometry(0.10, 0.36, 0.10);
      return mergePartGeometries([
        { geo: cap, pos: [0, 0.045, 0], color: 0x6b3c22 },
        { geo: post, pos: [-S * 0.44, 0.22, 0], color: 0xf8fafc },
        { geo: post, pos: [S * 0.44, 0.22, 0], color: 0xf8fafc },
        { geo: midBar, pos: [0, 0.24, 0], color: 0xf1f5f9 },
        { geo: topBar, pos: [0, 0.40, 0], color: 0xeab308 },
      ]);
    });
    buildInstancedLayer(
      grp,
      bowRailGeo,
      getStdMat(0xffffff, { roughness: 0.48, metalness: 0.25, flatShading: true, vertexColors: true }),
      bowRailXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
  }
  if (bowBollardXforms.length) {
    const bollardGeo = sharedGeo('ssAnneBowBollard', () => {
      const plinth = new THREE.BoxGeometry(0.76, 0.14, 0.76);
      const post = new THREE.CylinderGeometry(0.18, 0.22, 0.50, 6);
      const cap = new THREE.CylinderGeometry(0.24, 0.20, 0.10, 6);
      return mergePartGeometries([
        { geo: plinth, pos: [0, 0.07, 0], color: 0x334155 },
        { geo: post, pos: [0, 0.39, 0], color: 0x5b321b },
        { geo: cap, pos: [0, 0.67, 0], color: 0xeab308 },
      ]);
    });
    buildInstancedLayer(
      grp,
      bollardGeo,
      getStdMat(0xffffff, { roughness: 0.52, metalness: 0.24, flatShading: true, vertexColors: true }),
      bowBollardXforms,
      null,
      { castShadow: true, receiveShadow: true }
    );
  }
  // Crisp white upper boat deck roof over ss_anne_bow aft bulkhead (tx >= 14) matching moored S.S. Anne hull
  if (isSsAnneBow) {
    const aftCenter = tileToLocal(spec, 16.5, 6.5);
    const deckW = 6 * S;
    const deckD = spec.h * S;
    const baseY = 2.195;
    const aftGrp = new THREE.Group();
    aftGrp.name = 'SSAnneBowAftRoofDeck';
    aftGrp.position.set(aftCenter.x, baseY, aftCenter.z);
    grp.add(aftGrp);

    const roofWhiteMat = getStdMat(0xf8fafc, { roughness: 0.62, metalness: 0.05, flatShading: true });
    const deckPanelMat = getStdMat(0xf1f5f9, { roughness: 0.68, metalness: 0.04, flatShading: true });
    const mahoganyMat = getStdMat(0x6b3c22, { roughness: 0.62, metalness: 0.06, flatShading: true });
    const redMat = getStdMat(0xdc2626, { roughness: 0.58, metalness: 0.06, flatShading: true });
    const darkMat = getStdMat(0x1e293b, { roughness: 0.78, metalness: 0.14, flatShading: true });
    const glassMat = getStdMat(0x38bdf8, { roughness: 0.26, metalness: 0.22, flatShading: true });
    const brassMat = getStdMat(0xd97706, { roughness: 0.42, metalness: 0.35, flatShading: true });

    // Inset white boat-deck plate (sits flush above white wallTopCap)
    const deckPlate = new THREE.Mesh(new THREE.BoxGeometry(deckW - 0.30, 0.05, deckD - 0.30), deckPanelMat);
    deckPlate.position.set(0, 0.025, 0);
    deckPlate.receiveShadow = true;
    aftGrp.add(deckPlate);

    // Subtle white transverse deck seam ribs
    for (const tz of [2.5, 6.5, 10.5]) {
      const zp = tileToLocal(spec, 16.5, tz).z - aftCenter.z;
      const seam = new THREE.Mesh(new THREE.BoxGeometry(deckW - 0.42, 0.02, 0.08), roofWhiteMat);
      seam.position.set(0, 0.06, zp);
      aftGrp.add(seam);
    }

    // Mahogany perimeter coaming trim framing all 4 edges of the aft upper deck
    const coamT = 0.24;
    const coamH = 0.16;
    const coamWGeo = new THREE.BoxGeometry(coamT, coamH, deckD + 0.06);
    for (const sx of [-1, 1]) {
      const beam = new THREE.Mesh(coamWGeo, mahoganyMat);
      beam.position.set(sx * (deckW * 0.5 - coamT * 0.42), coamH * 0.5, 0);
      beam.castShadow = true;
      beam.receiveShadow = true;
      aftGrp.add(beam);
    }
    const coamDGeo = new THREE.BoxGeometry(deckW + 0.06, coamH, coamT);
    for (const sz of [-1, 1]) {
      const beam = new THREE.Mesh(coamDGeo, mahoganyMat);
      beam.position.set(0, coamH * 0.5, sz * (deckD * 0.5 - coamT * 0.42));
      beam.castShadow = true;
      beam.receiveShadow = true;
      aftGrp.add(beam);
    }

    // Brass accent safety rail along the west coaming overlooking the bow deck & ss_anne_3f stairs
    const railX = -(deckW * 0.5 - coamT * 0.42);
    const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, deckD - 0.36), brassMat);
    railBar.position.set(railX, coamH + 0.22, 0);
    aftGrp.add(railBar);
    const postGeo = new THREE.BoxGeometry(0.07, 0.24, 0.07);
    for (let pz = -deckD * 0.44; pz <= deckD * 0.44 + 0.01; pz += deckD * 0.11) {
      const post = new THREE.Mesh(postGeo, roofWhiteMat);
      post.position.set(railX, coamH + 0.11, pz);
      aftGrp.add(post);
    }

    // Twin nautical skylight hatches + ventilator cowls matching vermilion_dock moored liner
    for (const ty of [4.0, 9.0]) {
      const unitPos = tileToLocal(spec, 16.0, ty);
      const uz = unitPos.z - aftCenter.z;
      const ux = unitPos.x - aftCenter.x;

      // Mahogany-framed glazed skylight hatch
      const skyBase = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 1.68), mahoganyMat);
      skyBase.position.set(ux, 0.16, uz);
      skyBase.castShadow = true;
      skyBase.receiveShadow = true;
      aftGrp.add(skyBase);

      const skyFrame = new THREE.Mesh(new THREE.BoxGeometry(2.30, 0.10, 1.82), roofWhiteMat);
      skyFrame.position.set(ux, 0.30, uz);
      skyFrame.castShadow = true;
      aftGrp.add(skyFrame);

      for (const gz of [-0.40, 0.40]) {
        const pane = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.06, 0.62), glassMat);
        pane.position.set(ux, 0.35, uz + gz);
        aftGrp.add(pane);
      }
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.09, 0.12), brassMat);
      ridge.position.set(ux, 0.38, uz);
      aftGrp.add(ridge);
      for (const mx of [-0.62, 0, 0.62]) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 1.60), mahoganyMat);
        mullion.position.set(ux + mx, 0.37, uz);
        aftGrp.add(mullion);
      }

      // Red/slate nautical ventilator cowl / funnel hood flanking aft of each skylight
      const vx = ux + 1.95;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.44, 0.09, 10), brassMat);
      collar.position.set(vx, 0.095, uz);
      aftGrp.add(collar);

      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.64, 10), redMat);
      stack.position.set(vx, 0.45, uz);
      stack.castShadow = true;
      aftGrp.add(stack);

      const cowlCap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.30, 0.18, 10), darkMat);
      cowlCap.position.set(vx, 0.84, uz);
      cowlCap.castShadow = true;
      aftGrp.add(cowlCap);

      // Forward-facing brass-rimmed air scoop lip
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.42), roofWhiteMat);
      scoop.position.set(vx - 0.22, 0.68, uz);
      aftGrp.add(scoop);
      const scoopRim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.38), brassMat);
      scoopRim.position.set(vx - 0.34, 0.68, uz);
      aftGrp.add(scoopRim);
    }

    aftGrp.traverse((obj) => {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });
  }
  // Stylized multi-blade tall grass tufts
  if (grassPadXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('tallGrassPad', () => new THREE.BoxGeometry(S * 1.002, 0.024, S * 1.002)),
      getStdMat(0x14532d, { roughness: 0.9, flatShading: true }),
      grassPadXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
    buildInstancedLayer(
      grp,
      getTallGrassTuftGeo(S),
      getStdMat(0xffffff, { roughness: 0.74, metalness: 0.02, flatShading: true, vertexColors: true }),
      grassTuftXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
  }

  // Rippled water + beveled stone/timber shoreline curbs
  if (waterXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('waterTileSeamless', () => new THREE.BoxGeometry(S * 1.002, 0.38, S * 1.002)),
      mats.water,
      waterXforms
    );
  }
  if (waterCurbXforms.length && mats.waterCurb) {
    buildInstancedLayer(
      grp,
      sharedGeo('waterShoreCurb', () => new THREE.BoxGeometry(S * 1.04, 0.07, 0.11)),
      mats.waterCurb,
      waterCurbXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
  }

  // Recessed HOLE shaft + beveled drop collar
  if (holeShaftXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('holeShaftFloor', () => new THREE.BoxGeometry(S * 0.94, 0.06, S * 0.94)),
      getStdMat(0x05070c, { roughness: 0.98, flatShading: true }),
      holeShaftXforms
    );
    buildInstancedLayer(
      grp,
      sharedGeo('holeDropCollar', () => new THREE.BoxGeometry(S * 0.96, 0.09, 0.13)),
      getStdMat(pal.curb ?? pal.wallCap, { roughness: 0.86, metalness: 0.08, flatShading: true }),
      holeRimXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
  }

  // Overhanging LEDGE_DOWN matching overworld ledges
  if (ledgeBodyXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('ledgeUnder', () => new THREE.BoxGeometry(S * 1.002, 0.16, 0.24)),
      getStdMat(0x451a03, { roughness: 0.92, flatShading: true }),
      ledgeBodyXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
    buildInstancedLayer(
      grp,
      sharedGeo('ledgeOverhang', () => new THREE.BoxGeometry(S * 1.004, 0.08, 0.34)),
      getStdMat(0x92400e, { roughness: 0.84, flatShading: true }),
      ledgeLipXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
  }

  // Tileset-appropriate detailed low-poly PROPs
  if (
    propPrimaryXforms.length ||
    propSecondaryXforms.length ||
    propTertiaryXforms.length ||
    propCabinetXforms.length ||
    propDividerXforms.length ||
    silphPanelXforms.length
  ) {
    const propInfo = getBiomePropGeometries(style);
    const propMat = getStdMat(0xffffff, {
      roughness: 0.78,
      metalness: 0.08,
      flatShading: true,
      ...(propInfo.primaryMatOpts || {}),
    });
    if (propPrimaryXforms.length) {
      buildInstancedLayer(grp, propInfo.primaryGeo, propMat, propPrimaryXforms, null, { castShadow: true, receiveShadow: true });
    }
    if (propSecondaryXforms.length) {
      buildInstancedLayer(
        grp,
        propInfo.secondaryGeo || propInfo.primaryGeo,
        propMat,
        propSecondaryXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (propTertiaryXforms.length) {
      buildInstancedLayer(
        grp,
        propInfo.tertiaryGeo || propInfo.secondaryGeo || propInfo.primaryGeo,
        propMat,
        propTertiaryXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (propCabinetXforms.length && propInfo.wallCabinetGeo) {
      buildInstancedLayer(grp, propInfo.wallCabinetGeo, propMat, propCabinetXforms, null, { castShadow: true, receiveShadow: true });
    }
    if (propDividerXforms.length && propInfo.dividerGeo) {
      const dividerMat = propInfo.dividerMatOpts
        ? getStdMat(0xffffff, { flatShading: true, ...propInfo.dividerMatOpts })
        : propMat;
      buildInstancedLayer(grp, propInfo.dividerGeo, dividerMat, propDividerXforms, null, { castShadow: true, receiveShadow: true });
    }
    if (silphPanelXforms.length) {
      const silphPanelGeo = sharedGeo('prop_silph_arch_panel_v1', () => {
        const plinth = new THREE.BoxGeometry(1.22, 0.14, 0.84);
        const body = new THREE.BoxGeometry(1.22, 0.80, 0.78);
        const stile = new THREE.BoxGeometry(0.08, 0.78, 0.06);
        const inset = new THREE.BoxGeometry(0.92, 0.48, 0.04);
        const trim = new THREE.BoxGeometry(0.92, 0.05, 0.05);
        const rail = new THREE.BoxGeometry(1.24, 0.09, 0.86);
        const merged = mergePartGeometries([
          { geo: plinth, pos: [0, 0.07, -0.04], color: 0x1e293b },
          { geo: body, pos: [0, 0.54, -0.06], color: 0xcbd5e1 },
          { geo: stile, pos: [-0.54, 0.54, 0.33], color: 0x94a3b8 },
          { geo: stile, pos: [0.54, 0.54, 0.33], color: 0x94a3b8 },
          { geo: inset, pos: [0, 0.56, 0.32], color: 0xe2e8f0 },
          { geo: trim, pos: [0, 0.72, 0.34], color: 0x22d3ee },
          { geo: rail, pos: [0, 0.985, -0.04], color: 0x64748b },
        ]);
        plinth.dispose();
        body.dispose();
        stile.dispose();
        inset.dispose();
        trim.dispose();
        rail.dispose();
        return merged;
      });
      buildInstancedLayer(
        grp,
        silphPanelGeo,
        getStdMat(0xffffff, { roughness: 0.72, metalness: 0.1, flatShading: true, vertexColors: true }),
        silphPanelXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (propEmissiveXforms.length && propInfo.emissiveGeo) {
      buildInstancedLayer(
        grp,
        propInfo.emissiveGeo,
        getEmissiveMat(propInfo.emissiveColor, propInfo.emissiveColor, 0.75, { roughness: 0.2, flatShading: true }),
        propEmissiveXforms,
        null,
        { castShadow: false, receiveShadow: false }
      );
    }
  }

  // Pokémon Red crimson & gold exit mats / royal carpet runners
  if (doorMatXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('doorExitMat', () => new THREE.BoxGeometry(S * 0.90, 0.028, S * 0.90)),
      mats.exitMat,
      doorMatXforms
    );
  }
  if (elevatorTrimXforms.length) {
    const accentHex = spec.complex === 'rocket_hideout' ? 0xdc2626 : 0x22d3ee;
    const elevPlateGeo = sharedGeo(`elevCabTrim_${spec.complex}`, () => {
      const plate = new THREE.BoxGeometry(S * 0.96, 0.024, S * 0.96);
      const strip = new THREE.BoxGeometry(S * 0.88, 0.030, 0.08);
      return mergePartGeometries([
        { geo: plate, pos: [0, 0, 0], color: 0x475569 },
        { geo: strip, pos: [0, 0.004, -S * 0.40], color: accentHex },
        { geo: strip, pos: [0, 0.004, S * 0.40], color: 0x94a3b8 },
      ]);
    });
    buildInstancedLayer(
      grp,
      elevPlateGeo,
      getStdMat(0xffffff, { roughness: 0.56, metalness: 0.22, flatShading: true, vertexColors: true }),
      elevatorTrimXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
  }
  if (carpetXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('royalCarpetSeamless', () => new THREE.BoxGeometry(S * 1.002, 0.028, S * 1.002)),
      mats.carpet || getStdMat(0xb91c1c, { roughness: 0.88, flatShading: true }),
      carpetXforms
    );
    if (carpetTrimXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('royalCarpetGoldTrim', () => new THREE.BoxGeometry(S * 1.01, 0.032, 0.09)),
        mats.carpetTrim || getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
        carpetTrimXforms
      );
    }
  }

  // Purified HEAL_PAD (Pokemon Tower 5F)
  if (healBaseXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('healPadBase', () => new THREE.CylinderGeometry(S * 0.45, S * 0.48, 0.044, 8)),
      getStdMat(0xe2e8f0, { roughness: 0.55, metalness: 0.08, flatShading: true }),
      healBaseXforms
    );
    buildInstancedLayer(
      grp,
      sharedGeo('healPadGlow', () => new THREE.CylinderGeometry(S * 0.34, S * 0.34, 0.024, 8)),
      getEmissiveMat(0x10b981, 0x059669, 0.65, { roughness: 0.25, flatShading: true }),
      healGlowXforms
    );
  }

  // Glowing layered WARP_PAD teleporters
  if (warpBaseXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('warpPadBase', () => new THREE.CylinderGeometry(S * 0.44, S * 0.48, 0.05, 8)),
      getStdMat(0x1e293b, { roughness: 0.5, metalness: 0.35, flatShading: true }),
      warpBaseXforms
    );
    buildInstancedLayer(
      grp,
      sharedGeo('warpPadGlow', () => new THREE.CylinderGeometry(S * 0.34, S * 0.36, 0.028, 8)),
      getEmissiveMat(0xc084fc, 0x9333ea, 0.72, { roughness: 0.22, flatShading: true }),
      warpRingXforms
    );
  }

  // SPIN_STOP arrestor tiles
  if (stopBaseXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('stopPadBase', () => new THREE.BoxGeometry(S * 0.90, 0.044, S * 0.90)),
      getStdMat(0x1e293b, { roughness: 0.6, metalness: 0.25, flatShading: true }),
      stopBaseXforms
    );
    buildInstancedLayer(
      grp,
      sharedGeo('stopPadCore', () => new THREE.CylinderGeometry(S * 0.32, S * 0.34, 0.026, 8)),
      getEmissiveMat(0xfacc15, 0xca8a04, 0.42, { roughness: 0.35, flatShading: true }),
      stopCoreXforms
    );
  }

  // SPIN_* directional conveyor tiles
  if (spinBaseXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('spinBasePlate', () => new THREE.BoxGeometry(S * 0.92, 0.04, S * 0.92)),
      getStdMat(0x1e293b, { roughness: 0.58, metalness: 0.28, flatShading: true }),
      spinBaseXforms
    );
    buildInstancedLayer(
      grp,
      sharedGeo('spinChevronGlow', () => {
        const g = new THREE.ConeGeometry(0.32, 0.58, 3);
        g.rotateX(Math.PI * 0.5);
        return g;
      }),
      getEmissiveMat(0x38bdf8, 0x0284c7, 0.65, { roughness: 0.26, flatShading: true }),
      spinArrowXforms
    );
  }

  // Dynamic Pokemon Mansion Switch Gates (GATE_A / GATE_B)
  const gateCoordsA = [];
  const gateCoordsB = [];
  for (let ty = 0; ty < spec.h; ty++) {
    for (let tx = 0; tx < spec.w; tx++) {
      const t = tiles[ty * spec.w + tx];
      if (t === DUNGEON_TILES.GATE_A) gateCoordsA.push([tx, ty]);
      else if (t === DUNGEON_TILES.GATE_B) gateCoordsB.push([tx, ty]);
    }
  }
  const addDynamicGateGroup = (coords, frameHex, barHex, showWhenActive) => {
    if (!coords.length) return;
    const g = new THREE.Group();
    const frameXforms = coords.map(([tx, ty]) => {
      const p = tileToLocal(spec, tx, ty);
      return { x: p.x, y: 0, z: p.z };
    });
    const gateFrameGeo = sharedGeo('mansionGateFrame', () => {
      const post = new THREE.BoxGeometry(0.16, 1.9, 0.16);
      const top = new THREE.BoxGeometry(S * 0.96, 0.16, 0.22);
      const bot = new THREE.BoxGeometry(S * 0.96, 0.14, 0.22);
      const merged = mergePartGeometries([
        { geo: post, pos: [-S * 0.40, 0.95, 0] },
        { geo: post, pos: [S * 0.40, 0.95, 0] },
        { geo: top, pos: [0, 1.82, 0] },
        { geo: bot, pos: [0, 0.07, 0] },
      ]);
      post.dispose();
      top.dispose();
      bot.dispose();
      return merged;
    });
    const gateBarsGeo = sharedGeo('mansionGateBars', () => {
      const bar = new THREE.BoxGeometry(S * 0.72, 0.10, 0.10);
      const merged = mergePartGeometries([
        { geo: bar, pos: [0, 0.52, 0] },
        { geo: bar, pos: [0, 0.96, 0] },
        { geo: bar, pos: [0, 1.40, 0] },
      ]);
      bar.dispose();
      return merged;
    });
    buildInstancedLayer(
      g,
      gateFrameGeo,
      getStdMat(frameHex, { roughness: 0.48, metalness: 0.35, flatShading: true }),
      frameXforms,
      null,
      { castShadow: true, receiveShadow: true }
    );
    buildInstancedLayer(
      g,
      gateBarsGeo,
      getEmissiveMat(barHex, barHex, 0.65, { roughness: 0.25, flatShading: true }),
      frameXforms,
      null,
      { castShadow: false, receiveShadow: false }
    );
    grp.add(g);
    const isVis = () => (showWhenActive ? Boolean(interiors._mansionSwitchState) : !interiors._mansionSwitchState);
    g.visible = isVis();
    interiors._dynamicSyncCallbacks.push(() => {
      g.visible = isVis();
    });
    return g;
  };

  const dynObjs = [];
  const gA = addDynamicGateGroup(gateCoordsA, 0x334155, 0xef4444, false);
  const gB = addDynamicGateGroup(gateCoordsB, 0x334155, 0x3b82f6, true);
  if (gA) dynObjs.push(gA);
  if (gB) dynObjs.push(gB);

  // Convert spawns & warps
  const spawns = {};
  for (const [key, sp] of Object.entries(spec.spawns || {})) {
    const pt = tileToLocal(spec, sp.x, sp.y);
    spawns[key] = {
      x: pt.x,
      z: pt.z,
      yaw: pickOpenAdjacentYaw(tiles, spec.w, spec.h, sp.x, sp.y, Math.PI),
    };
  }

  const warps = (spec.warps || []).map((w) => {
    const pt = tileToLocal(spec, w.x, w.y);
    return {
      idx: w.idx,
      x: pt.x,
      z: pt.z,
      tx: w.x,
      ty: w.y,
      radius: w.kind === 'exit' ? 0.58 : 0.48,
      kind: w.kind,
      exitToOverworld: w.exitToOverworld,
      warpTo: w.warpTo,
      spawnKey: w.spawnKey,
      isElevatorTrigger: Boolean(w.isElevatorTrigger),
    };
  });

  const room = {
    id: roomId,
    index: idx,
    offsetX,
    labelTemplate: spec.title || roomId.toUpperCase(),
    halfW,
    halfD,
    theme: { name: spec.tileset },
    isDungeon: true,
    isDarkCave: Boolean(spec.isDarkCave),
    group: grp,
    boxes: [],
    circles: [],
    entities: [],
    warps,
    spinTiles: [],
    stopTiles: [],
    spawns,
    _pendingModels: [],
    _dynamicObjects: dynObjs,
    tileGrid: {
      w: spec.w,
      h: spec.h,
      tileSize: S,
      tiles,
      halfW,
      halfD,
      tileset: spec.tileset,
      hasWildGrassOnly: Boolean(spec.hasWildGrassOnly),
      complex: spec.complex,
    },
  };

  // Silph Co. Card Key doors (dynamic security barriers + keycard readers)
  const cardDoorTiles = [];
  for (let ty = 0; ty < spec.h; ty++) {
    for (let tx = 0; tx < spec.w; tx++) {
      if (tiles[ty * spec.w + tx] === DUNGEON_TILES.CARD_DOOR) {
        cardDoorTiles.push([tx, ty]);
      }
    }
  }
  if (cardDoorTiles.length) {
    const doorGrp = new THREE.Group();
    const xforms = cardDoorTiles.map(([tx, ty]) => {
      const p = tileToLocal(spec, tx, ty);
      return { x: p.x, y: 0, z: p.z };
    });
    const cardFrameGeo = sharedGeo('cardDoorFrame', () => {
      const shutter = new THREE.BoxGeometry(S * 0.88, 1.88, S * 0.88);
      const header = new THREE.BoxGeometry(S * 0.96, 0.2, S * 0.96);
      const base = new THREE.BoxGeometry(S * 0.96, 0.14, S * 0.96);
      const merged = mergePartGeometries([
        { geo: base, pos: [0, 0.07, 0], color: 0x1e293b },
        { geo: shutter, pos: [0, 0.98, 0], color: 0x991b1b },
        { geo: header, pos: [0, 1.94, 0], color: 0x334155 },
      ]);
      shutter.dispose();
      header.dispose();
      base.dispose();
      return merged;
    });
    const cardLockGeo = sharedGeo('cardDoorReader', () => {
      const strip = new THREE.BoxGeometry(S * 0.72, 0.12, S * 0.94);
      const merged = mergePartGeometries([
        { geo: strip, pos: [0, 1.05, 0] },
      ]);
      strip.dispose();
      return merged;
    });

    buildInstancedLayer(
      doorGrp,
      cardFrameGeo,
      getStdMat(0xffffff, { roughness: 0.42, metalness: 0.35, flatShading: true, vertexColors: true }),
      xforms,
      null,
      { castShadow: true, receiveShadow: true }
    );
    buildInstancedLayer(
      doorGrp,
      cardLockGeo,
      getEmissiveMat(0xf59e0b, 0xef4444, 0.65, { roughness: 0.24, flatShading: true }),
      xforms,
      null,
      { castShadow: false, receiveShadow: false }
    );
    grp.add(doorGrp);
    dynObjs.push(doorGrp);

    const isDoorOpen = () =>
      Boolean(interiors._silphCardDoorOpen || interiors.state.storyFlags.has('silph_card_door_open'));
    doorGrp.visible = !isDoorOpen();
    interiors._dynamicSyncCallbacks.push(() => {
      doorGrp.visible = !isDoorOpen();
    });

    cardDoorTiles.forEach(([tx, ty], i) => {
      const p = tileToLocal(spec, tx, ty);
      room.entities.push({
        id: `${roomId}_card_door_${i}`,
        kind: 'card_key_door',
        mesh: doorGrp,
        x: p.x,
        z: p.z,
        interactRadius: 2.1,
        checkVisible: () => !isDoorOpen(),
        label: 'Unlock Security Door',
      });
    });
  }

  // Joe-Verse Dungeon Flair: Rocket "R-J" floor decals & Wanted Posters, Silph Lobby "J" crest, Tower epitaphs
  const findDungeonNorthWall = (preferTx, preferTy = 0, used = []) => {
    let best = null;
    let bestDist = Infinity;
    for (let ty = preferTy; ty < Math.min(spec.h - 2, preferTy + 10); ty++) {
      for (let tx = 1; tx < spec.w - 1; tx++) {
        if (tileAt(tiles, spec.w, spec.h, tx, ty) !== DUNGEON_TILES.WALL) continue;
        if (tileAt(tiles, spec.w, spec.h, tx, ty + 1) !== DUNGEON_TILES.FLOOR) continue;
        if (tileAt(tiles, spec.w, spec.h, tx - 1, ty) !== DUNGEON_TILES.WALL) continue;
        if (tileAt(tiles, spec.w, spec.h, tx + 1, ty) !== DUNGEON_TILES.WALL) continue;
        if (used.some((u) => Math.hypot(u.x - tx, u.y - ty) < 5)) continue;
        const d = Math.hypot(tx - preferTx, ty - preferTy);
        if (d < bestDist) {
          bestDist = d;
          best = { x: tx, y: ty };
        }
      }
    }
    return best;
  };

  if (spec.complex === 'rocket_hideout' && !isElevatorRoom) {
    // Flush non-colliding "R-J" floor emblem decals on open floor tiles
    const decalTargets = roomId === 'rocket_hideout_b4f'
      ? [[25, 6], [12, 16]]
      : [[Math.floor(spec.w * 0.5), Math.floor(spec.h * 0.5)], [Math.floor(spec.w * 0.3), Math.floor(spec.h * 0.7)]];
    for (const [dtx, dty] of decalTargets) {
      const open = findNearestWalkable(tiles, spec.w, spec.h, dtx, dty, 5);
      const dp = tileToLocal(spec, open.x, open.y);
      const decal = createJoeFloorCrestMesh(1.1, 'rocket_rj');
      decal.position.set(dp.x, 0.015, dp.z);
      grp.add(decal);
    }

    // Mount "WANTED: GIOVANNI JOE" posters on north-facing interior walls
    const usedWalls = [];
    for (const ptx of [Math.floor(spec.w * 0.32), Math.floor(spec.w * 0.72)]) {
      const wt = findDungeonNorthWall(ptx, 0, usedWalls);
      if (!wt) continue;
      usedWalls.push(wt);
      const wp = tileToLocal(spec, wt.x, wt.y);
      const poster = createFramedJoePortrait('wanted_giovanni', { scale: 0.92 });
      poster.position.set(wp.x, 1.48, wp.z + S * 0.5 + 0.03);
      grp.add(poster);
    }
  }

  if (roomId === 'silph_co' || roomId === 'silph_co_11f') {
    if (roomId === 'silph_co') {
      const lobbyCenter = findNearestWalkable(tiles, spec.w, spec.h, Math.floor(spec.w * 0.5), Math.floor(spec.h * 0.65), 4);
      const lp = tileToLocal(spec, lobbyCenter.x, lobbyCenter.y);
      const crest = createJoeFloorCrestMesh(1.65, 'silph');
      crest.position.set(lp.x, 0.015, lp.z);
      grp.add(crest);
    }
    const wt = findDungeonNorthWall(Math.floor(spec.w * 0.5), 0, []);
    if (wt) {
      const wp = tileToLocal(spec, wt.x, wt.y);
      const poster = createFramedJoePortrait('silph_president', { scale: 0.96 });
      poster.position.set(wp.x, 1.5, wp.z + S * 0.5 + 0.03);
      grp.add(poster);
    }
  }

  if (roomId === 'ss_anne' || roomId === 'ss_anne_captains_room') {
    const wt = findDungeonNorthWall(Math.floor(spec.w * 0.5), 0, []);
    if (wt) {
      const wp = tileToLocal(spec, wt.x, wt.y);
      const poster = createFramedJoePortrait('captain_joe', { scale: 0.94 });
      poster.position.set(wp.x, 1.5, wp.z + S * 0.5 + 0.03);
      grp.add(poster);
    }
  }

  if (roomId === 'pokemon_tower') {
    const wt = findDungeonNorthWall(Math.floor(spec.w * 0.5), 0, []);
    if (wt) {
      const wp = tileToLocal(spec, wt.x, wt.y);
      const poster = createFramedJoePortrait('mr_fuji', { scale: 0.94 });
      poster.position.set(wp.x, 1.5, wp.z + S * 0.5 + 0.03);
      grp.add(poster);
    }
  }

  // Copollamon Tower memorial garden: sparse tower_gravestone.glb markers on fully-open floor tiles only
  // (all 8 neighbours plain FLOOR) so no corridor can ever be pinched shut.
  if (spec.tileset === 'CEMETERY') {
    const memorial = { url: HERO_URLS.towerGravestone, h: 1.15, placements: [], avoid: true };
    const memorialCands = [];
    for (let my = 1; my < spec.h - 1; my++) {
      for (let mx = 1; mx < spec.w - 1; mx++) {
        if (tiles[my * spec.w + mx] !== DUNGEON_TILES.FLOOR) continue;
        let open = true;
        for (let oy = -1; oy <= 1 && open; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            if ((ox || oy) && tileAt(tiles, spec.w, spec.h, mx + ox, my + oy) !== DUNGEON_TILES.FLOOR) {
              open = false;
              break;
            }
          }
        }
        if (open) memorialCands.push([mx, my]);
      }
    }
    // Keep roughly 6 markers per cramped floor, ~16 in the big 1F lobby
    const keepRatio = Math.min(0.5, 16 / Math.max(1, memorialCands.length));
    for (const [mx, my] of memorialCands) {
      if (hash2D(mx * 5 + 1, my * 3 + 2) >= keepRatio) continue;
      const mp = tileToLocal(spec, mx, my);
      memorial.placements.push({ x: mp.x, z: mp.z, yaw: (hash2D(mx, my + 9) - 0.5) * 0.5 });
    }
    if (memorial.placements.length) heroBuckets.set('memorial', memorial);
  }

  interiors.rooms.set(roomId, room);
  populateCanonicalDungeonEntities(interiors, room, spec);
  // Landmark hero GLBs: each model loads once and is instanced across every tile that uses it
  for (const [bKey, b] of heroBuckets.entries()) {
    let placements = b.placements;
    if (b.avoid) {
      const blockers = [...room.entities, ...room.warps];
      placements = placements.filter((pl) => !blockers.some((e) => Math.hypot((e.x ?? 1e9) - pl.x, (e.z ?? 1e9) - pl.z) < 1.9));
      for (const pl of placements) room.circles.push({ x: pl.x, z: pl.z, radius: 0.42 });
    }
    placeGlbInstances(interiors, room, grp, b.url, placements, { h: b.h });
    // Add witty readable Joe epitaphs to a few memorial gravestones in Copollamon Tower
    if (bKey === 'memorial' && placements.length) {
      const floorHash = [...roomId].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const count = Math.min(3, placements.length);
      for (let i = 0; i < count; i++) {
        const pl = placements[Math.floor((i * placements.length) / count)];
        const ep = JOE_GRAVESTONE_EPITAPHS[(floorHash + i) % JOE_GRAVESTONE_EPITAPHS.length];
        room.entities.push({
          id: `${roomId}_epitaph_${i}`,
          kind: 'npc',
          x: pl.x,
          z: pl.z,
          interactRadius: 1.85,
          label: `Read ${ep.name}`,
          npc: {
            id: `${roomId}_epitaph_${i}`,
            name: ep.name,
            dialogue: ep.dialogue,
          },
        });
      }
    }
  }
  return room;
}
