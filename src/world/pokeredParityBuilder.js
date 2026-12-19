import * as THREE from 'three';
import {
  getStdMat,
  getEmissiveMat,
  sharedDungeonGeo,
  mergePartGeometries,
  buildFacetedRockGeo,
  getDungeonStyle,
  getTallGrassTuftGeo,
  getPineCrownGeo,
  getOakCrownGeo,
} from './dungeonStyles.js';
import { INTERIOR_TILE_SIZE, interiorTileToLocal } from './pokeredInteriorBuilder.js';
import { PARITY_TILES, decodeParityTiles } from '../data/pokeredParityData.js';
import { POKERED_IN_GAME_TRADES } from '../data/pokeredTrades.js';
import { ITEMS } from '../data/items.js';
import { instantiateModel } from '../engine/assetLoader.js';
import { getWallThemeConfig, getWallSurfaceMaterial } from './wallTextures.js';
import { decorateArchitecturalWalls } from './wallDetailBuilder.js';
import { HERO_URLS, getHeroLayout, placeHeroLayout, placeGlbInstances } from './interiorHeroProps.js';
import { createFramedJoePortrait } from './interiorStyles.js';

const S = INTERIOR_TILE_SIZE;

function hash2D(tx, ty) {
  let h = (tx * 374761393 + ty * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function sharedGeo(key, factory) {
  return sharedDungeonGeo(`par_${key}`, factory);
}

function tileAt(tiles, w, h, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= w || ty >= h) return PARITY_TILES.VOID;
  return tiles[ty * w + tx];
}

function isWallOrVoid(t) {
  return t === PARITY_TILES.VOID || t === PARITY_TILES.WALL;
}

function isSolidTile(t) {
  return (
    t === PARITY_TILES.VOID ||
    t === PARITY_TILES.WALL ||
    t === PARITY_TILES.PROP ||
    t === PARITY_TILES.WATER ||
    t === PARITY_TILES.COUNTER ||
    t === PARITY_TILES.TABLE ||
    t === PARITY_TILES.SHELF ||
    t === PARITY_TILES.INVISIBLE_WALL ||
    t === PARITY_TILES.TRASH_CAN ||
    t === PARITY_TILES.CARD_DOOR
  );
}

function isWalkableBase(t) {
  return !isSolidTile(t);
}

function isPlainOpenFloor(t) {
  return (
    t === PARITY_TILES.FLOOR ||
    t === PARITY_TILES.PATH ||
    t === PARITY_TILES.TALL_GRASS
  );
}

function dirStrToYaw(dir) {
  if (dir === 'UP') return Math.PI;
  if (dir === 'LEFT') return -Math.PI * 0.5;
  if (dir === 'RIGHT') return Math.PI * 0.5;
  return 0;
}

function pickOpenAdjacentYaw(tiles, w, h, tx, ty, fallbackYaw = 0) {
  const dirs = [
    [0, 1, 0],
    [1, 0, Math.PI * 0.5],
    [-1, 0, -Math.PI * 0.5],
    [0, -1, Math.PI],
  ];
  for (const [dx, dy, yaw] of dirs) {
    if (isWalkableBase(tileAt(tiles, w, h, tx + dx, ty + dy))) return yaw;
  }
  return fallbackYaw;
}

function findNearestWalkable(tiles, w, h, tx, ty, maxR = 3) {
  if (isWalkableBase(tileAt(tiles, w, h, tx, ty))) return { x: tx, y: ty };
  for (let r = 1; r <= maxR; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = tx + dx;
        const ny = ty + dy;
        if (isWalkableBase(tileAt(tiles, w, h, nx, ny))) return { x: nx, y: ny };
      }
    }
  }
  return { x: tx, y: ty };
}

function getStairTarget(spec, tx, ty, tiles) {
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
    if (!isWalkableBase(nt) || nt === PARITY_TILES.STAIR_UP || nt === PARITY_TILES.STAIR_DOWN) continue;
    const opp = tileAt(tiles, spec.w, spec.h, tx - dx, ty - dy);
    const oppClosed = isWallOrVoid(opp) || opp === PARITY_TILES.PROP ? 10 : 0;
    const score = oppClosed + (dirs.length - i);
    if (score > bestScore) {
      bestScore = score;
      bestYaw = yaw;
    }
  }
  return bestYaw;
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
    const oppSolid = isWallOrVoid(opp) || opp === PARITY_TILES.PROP ? 10 : 0;
    const openBonus = isPlainOpenFloor(nt) ? 4 : 0;
    const score = oppSolid + openBonus + (dirs.length - i);
    if (score > bestScore) {
      bestScore = score;
      bestYaw = yaw;
    }
  }
  return bestYaw;
}

function resolvePortalFacing(tiles, w, h, tx, ty, roomId = '') {
  if (roomId === 'vermilion_dock' && tx === 14 && ty === 2) return [0, -1];
  const nT = tileAt(tiles, w, h, tx, ty - 1);
  const sT = tileAt(tiles, w, h, tx, ty + 1);
  const wT = tileAt(tiles, w, h, tx - 1, ty);
  const eT = tileAt(tiles, w, h, tx + 1, ty);
  if (ty === 0 && isPlainOpenFloor(sT)) return [0, 1];
  if (ty === h - 1 && isPlainOpenFloor(nT)) return [0, -1];
  if (tx === 0 && isPlainOpenFloor(eT)) return [1, 0];
  if (tx === w - 1 && isPlainOpenFloor(wT)) return [-1, 0];
  if ((ty === 0 || isWallOrVoid(nT)) && !isWallOrVoid(sT)) return [0, 1];
  if ((ty === h - 1 || isWallOrVoid(sT)) && !isWallOrVoid(nT)) return [0, -1];
  if ((tx === 0 || isWallOrVoid(wT)) && !isWallOrVoid(eT)) return [1, 0];
  if ((tx === w - 1 || isWallOrVoid(eT)) && !isWallOrVoid(wT)) return [-1, 0];
  if (ty === 0) return [0, 1];
  if (ty === h - 1) return [0, -1];
  if (tx === 0) return [1, 0];
  if (tx === w - 1) return [-1, 0];
  return [0, 1];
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

// ---------------------------------------------------------------------------
// Palettes & Style Resolution (Flat-Shaded Low-Poly, Zero Neon Glow)
// ---------------------------------------------------------------------------

const PARITY_PALETTES = {
  HOUSE: {
    floorA: 0xd4aa7d, floorTintA: 0xffffff, floorTintB: 0xf1dec8, path: 0x9a6b42,
    wall: 0xf8f5ec, wallDeep: 0x373a40, baseboard: 0x6d4c33, wainscot: 0xb08d6c, cornice: 0x5c402b, wallCap: 0x7c583b,
    curb: 0x6d4c33, skirt: 0x22252a, stair: 0xc49a6c, exitMat: 0xb91c1c,
    water: 0x38bdf8, waterCurb: 0xcbd5e1, accent: 0x2563eb,
    counterBody: 0x6d4c33, counterTop: 0xf5f0e6, tableWood: 0x6d4c33, tableTop: 0xd4aa7d,
    shelfWood: 0x5c3d28, propPrimary: 0x3b82f6, propSecondary: 0x475569,
  },
  REDS_HOUSE_1: {
    floorA: 0xd8b186, floorTintA: 0xffffff, floorTintB: 0xf2dfc8, path: 0x2563eb,
    wall: 0xfdf6e3, wallDeep: 0x3d3026, baseboard: 0x78350f, wainscot: 0xb47b4e, cornice: 0x6d3b1a, wallCap: 0x92400e,
    curb: 0x78350f, skirt: 0x261e18, stair: 0xcba175, exitMat: 0xb91c1c,
    water: 0x38bdf8, waterCurb: 0xcbd5e1, accent: 0xb45309,
    counterBody: 0x78350f, counterTop: 0xfef3c7, tableWood: 0x78350f, tableTop: 0xd8b186,
    shelfWood: 0x6b3e1b, propPrimary: 0x92400e, propSecondary: 0x64748b,
  },
  REDS_HOUSE_2: {
    floorA: 0xd4a373, floorTintA: 0xffffff, floorTintB: 0xf3e5d0, path: 0xb91c1c,
    wall: 0xfbf5e8, wallDeep: 0x3b2f26, baseboard: 0x8b5a2b, wainscot: 0xc89b6e, cornice: 0x784421, wallCap: 0x92400e,
    curb: 0x7c4a21, skirt: 0x29201b, stair: 0xc89464, exitMat: 0xb91c1c,
    water: 0x38bdf8, waterCurb: 0xcbd5e1, accent: 0xd97706,
    counterBody: 0x8b5a2b, counterTop: 0xf5ebd6, tableWood: 0x7c4a21, tableTop: 0xd4a373,
    shelfWood: 0x6b3e1b, propPrimary: 0xc2410c, propSecondary: 0x475569,
  },
  GATE: {
    floorA: 0xe2e8f0, floorTintA: 0xffffff, floorTintB: 0xcfd9e5, path: 0x94a3b8,
    wall: 0xf1f5f9, wallDeep: 0x1e293b, baseboard: 0x334155, wainscot: 0x94a3b8, cornice: 0x1e293b, wallCap: 0x475569,
    curb: 0x334155, skirt: 0x141b26, stair: 0xcbd5e1, exitMat: 0xb91c1c,
    water: 0x38bdf8, waterCurb: 0xcbd5e1, accent: 0x0284c7,
    counterBody: 0x334155, counterTop: 0xf8fafc, tableWood: 0x475569, tableTop: 0xe2e8f0,
    shelfWood: 0x334155, propPrimary: 0x0284c7, propSecondary: 0x475569,
  },
  FOREST_GATE: {
    floorA: 0xd8bd96, floorTintA: 0xffffff, floorTintB: 0xcbb086, path: 0x7c5d32,
    wall: 0xf5f0e1, wallDeep: 0x1b2e1e, baseboard: 0x15803d, wainscot: 0x86b892, cornice: 0x14532d, wallCap: 0x5c3d28,
    curb: 0x5c3d28, skirt: 0x121d14, stair: 0xc49a6c, exitMat: 0x15803d,
    water: 0x38bdf8, waterCurb: 0xcbd5e1, accent: 0x16a34a,
    counterBody: 0x166534, counterTop: 0xf5ebd6, tableWood: 0x6d4c33, tableTop: 0xd8bd96,
    shelfWood: 0x5c3d28, propPrimary: 0x15803d, propSecondary: 0x78350f,
  },
  SHIP_PORT: {
    floorA: 0xd6d1c6, floorTintA: 0xffffff, floorTintB: 0xc8c1b3, path: 0xb68652,
    wall: 0x8b949e, wallDeep: 0x334155, baseboard: 0x475569, wainscot: 0x94a3b8, cornice: 0xd6d0c4, wallCap: 0x64748b,
    curb: 0x57534e, skirt: 0x105d8c, stair: 0xa8a29e, exitMat: 0xb45309,
    water: 0x1d8fd4, waterCurb: 0xe6e1d6, accent: 0xd97706,
    counterBody: 0x475569, counterTop: 0xe2e8f0, tableWood: 0x78350f, tableTop: 0xd6d1c6,
    shelfWood: 0x334155, propPrimary: 0x475569, propSecondary: 0x64748b,
  },
  SHIP: {
    floorA: 0xd2a06c, floorTintA: 0xffffff, floorTintB: 0xc6925e, path: 0x9a3412,
    wall: 0xf5ebd6, wallDeep: 0x2b170b, baseboard: 0x5b321b, wainscot: 0xd97706, cornice: 0x4a2511, wallCap: 0xb45309,
    curb: 0x5b321b, skirt: 0x1a100a, stair: 0xd9a773, exitMat: 0xb91c1c,
    water: 0x0369a1, waterCurb: 0xcbd5e1, accent: 0xd97706,
    counterBody: 0x5b321b, counterTop: 0xfef3c7, tableWood: 0x5b321b, tableTop: 0xd2a06c,
    shelfWood: 0x4a2511, propPrimary: 0x7c3f1d, propSecondary: 0xb45309,
  },
  LOBBY: {
    floorA: 0xeadfce, floorTintA: 0xffffff, floorTintB: 0xdfd0ba, path: 0xc2410c,
    wall: 0xfcf6ea, wallDeep: 0x332018, baseboard: 0x9a3412, wainscot: 0xfb923c, cornice: 0x7c2d12, wallCap: 0xc2410c,
    curb: 0x7c2d12, skirt: 0x22140e, stair: 0xd6c3ad, exitMat: 0xc2410c,
    water: 0x38bdf8, waterCurb: 0xe2e8f0, accent: 0xea580c,
    counterBody: 0xb91c1c, counterTop: 0xf8fafc, tableWood: 0x7c2d12, tableTop: 0xfef3c7,
    shelfWood: 0x7c2d12, propPrimary: 0xd97706, propSecondary: 0x475569,
  },
  MANSION: {
    floorA: 0xd9b98c, floorTintA: 0xffffff, floorTintB: 0xcba675, path: 0x991b1b,
    wall: 0xfdf8ec, wallDeep: 0x2e231c, baseboard: 0x7c2d12, wainscot: 0xc2925e, cornice: 0x5c2410, wallCap: 0x92400e,
    curb: 0x78350f, skirt: 0x1c1410, stair: 0xc49a6c, exitMat: 0x991b1b,
    water: 0x38bdf8, waterCurb: 0xd6d3d1, accent: 0xb91c1c,
    counterBody: 0x78350f, counterTop: 0xfef3c7, tableWood: 0x5c2d14, tableTop: 0xd9b98c,
    shelfWood: 0x6b3e1b, propPrimary: 0x991b1b, propSecondary: 0x78350f,
  },
  POKECENTER: {
    floorA: 0xfce7ea, floorTintA: 0xffffff, floorTintB: 0xf6d4d9, path: 0xe11d48,
    wall: 0xfdf2f4, wallDeep: 0x47232c, baseboard: 0xcf2e4e, wainscot: 0xf4728c, cornice: 0xb91c3c, wallCap: 0xe11d48,
    curb: 0xcf2e4e, skirt: 0x2b171d, stair: 0xe2e8f0, exitMat: 0xbe123c,
    water: 0x38bdf8, waterCurb: 0xe2e8f0, accent: 0xe11d48,
    counterBody: 0xe11d48, counterTop: 0xf8fafc, tableWood: 0x94a3b8, tableTop: 0xf1f5f9,
    shelfWood: 0xcf2e4e, propPrimary: 0xe11d48, propSecondary: 0xcbd5e1,
  },
  LAB: {
    floorA: 0xe2e8f0, floorTintA: 0xffffff, floorTintB: 0xd0d9e4, path: 0x0284c7,
    wall: 0xf8fafc, wallDeep: 0x1e293b, baseboard: 0x475569, wainscot: 0x94a3b8, cornice: 0x334155, wallCap: 0x64748b,
    curb: 0x475569, skirt: 0x141b26, stair: 0xcbd5e1, exitMat: 0x0284c7,
    water: 0x38bdf8, waterCurb: 0xcbd5e1, accent: 0x0284c7,
    counterBody: 0x475569, counterTop: 0xf1f5f9, tableWood: 0x475569, tableTop: 0xe2e8f0,
    shelfWood: 0x334155, propPrimary: 0x475569, propSecondary: 0x0284c7,
  },
  CLUB: {
    floorA: 0xf1f5f9, floorTintA: 0xffffff, floorTintB: 0xe2e8f0, path: 0xdc2626,
    wall: 0xf8fafc, wallDeep: 0x1e293b, baseboard: 0xb91c1c, wainscot: 0x60a5fa, cornice: 0x1d4ed8, wallCap: 0xdc2626,
    curb: 0x991b1b, skirt: 0x161e2e, stair: 0xe2e8f0, exitMat: 0xdc2626,
    water: 0x38bdf8, waterCurb: 0xe2e8f0, accent: 0x2563eb,
    counterBody: 0x1d4ed8, counterTop: 0xf8fafc, tableWood: 0x475569, tableTop: 0xe2e8f0,
    shelfWood: 0x991b1b, propPrimary: 0x2563eb, propSecondary: 0xdc2626,
  },
};

function getParityStyle(spec, roomId) {
  if (spec.tileset === 'FOREST' && spec.complex === 'safari_zone') {
    const pal = {
      floorA: 0x6bc152,
      floorTintA: 0xffffff,
      floorTintB: 0xeef9e6,
      path: 0xd4ac66,
      wallCap: 0x2f6b29,
      treeTrunk: 0x6b4020,
      curb: 0x9e7840,
      baseboard: 0x6b4020,
      cornice: 0x8b5a2b,
      water: 0x2b9ce2,
      waterCurb: 0xe6cf96,
      stair: 0xc49a6c,
      exitMat: 0x9a6b3e,
      accent: 0x65a30d,
      skirt: 0x2b4a2a,
      counterBody: 0x78350f,
      counterTop: 0xfef3c7,
      tableWood: 0x6b4020,
      tableTop: 0xd4ac66,
      shelfWood: 0x5c3416,
    };
    const mats = {
      floor: getStdMat(pal.floorA, { roughness: 0.88, metalness: 0.02, flatShading: true }),
      path: getStdMat(pal.path, { roughness: 0.9, metalness: 0.02, flatShading: true }),
      pathCurb: getStdMat(0xb08642, { roughness: 0.92, metalness: 0.02, flatShading: true }),
      water: getStdMat(pal.water, { roughness: 0.28, metalness: 0.08, flatShading: true }),
      waterCurb: getStdMat(pal.waterCurb, { roughness: 0.86, metalness: 0.02, flatShading: true }),
      forestBed: getStdMat(0x3a7c34, { roughness: 0.92, metalness: 0.02, flatShading: true }),
      exitMat: getStdMat(pal.exitMat, { roughness: 0.86, metalness: 0.02, flatShading: true }),
    };
    return { pal, mats, tileset: spec.tileset, complex: spec.complex, roomId, isSafariPark: true };
  }
  if (spec.tileset === 'FOREST') {
    return getDungeonStyle(spec, roomId);
  }
  if (spec.tileset === 'CAVERN') {
    const complex = roomId.startsWith('digletts_cave') ? 'digletts_cave' : spec.complex;
    return getDungeonStyle({ ...spec, complex }, roomId);
  }
  const base = PARITY_PALETTES[spec.tileset] || PARITY_PALETTES.HOUSE;
  const pal =
    spec.complex === 'safari_zone' && spec.tileset === 'GATE'
      ? {
          ...PARITY_PALETTES.FOREST_GATE,
          exitMat: 0x15803d,
          accent: 0x65a30d,
        }
      : roomId.startsWith('underground_path_')
      ? {
          ...base,
          floorA: 0xcbd5e1,
          floorTintB: 0xb8c4d4,
          path: 0x64748b,
          baseboard: 0x475569,
          accent: 0x475569,
        }
      : roomId === 'colosseum'
      ? {
          ...base,
          path: 0x2563eb,
          baseboard: 0x1d4ed8,
          accent: 0xef4444,
        }
      : base;

  const mats = {
    floor: getStdMat(pal.floorA, { roughness: 0.86, metalness: 0.02, flatShading: true }),
    path: getStdMat(pal.path, { roughness: 0.84, metalness: 0.03, flatShading: true }),
    wall: getStdMat(pal.wall, { roughness: 0.86, metalness: 0.02, flatShading: true }),
    wallDeep: getStdMat(pal.wallDeep, { roughness: 0.94, metalness: 0.02, flatShading: true }),
    baseboard: getStdMat(pal.baseboard, { roughness: 0.78, metalness: 0.06, flatShading: true }),
    wainscot: getStdMat(pal.wainscot, { roughness: 0.8, metalness: 0.04, flatShading: true }),
    cornice: getStdMat(pal.cornice, { roughness: 0.76, metalness: 0.08, flatShading: true }),
    water: getStdMat(pal.water, { roughness: 0.28, metalness: 0.08, flatShading: true }),
    waterCurb: getStdMat(pal.waterCurb, { roughness: 0.76, metalness: 0.04, flatShading: true }),
    exitMat: getStdMat(pal.exitMat, { roughness: 0.85, metalness: 0.02, flatShading: true }),
  };

  return { pal, mats, tileset: spec.tileset, complex: spec.complex, roomId };
}

// ---------------------------------------------------------------------------
// Shared Merged Flat-Shaded Geometries
// ---------------------------------------------------------------------------

function getCounterGeo(pal) {
  const key = `counter_${pal.counterBody}_${pal.counterTop}_${pal.accent}`;
  return sharedGeo(key, () => {
    const kick = new THREE.BoxGeometry(S * 1.004, 0.12, S * 0.82);
    const body = new THREE.BoxGeometry(S * 1.004, 0.72, S * 0.86);
    const top = new THREE.BoxGeometry(S * 1.012, 0.10, S * 0.96);
    const trim = new THREE.BoxGeometry(S * 1.006, 0.07, 0.05);
    const merged = mergePartGeometries([
      { geo: kick, pos: [0, 0.06, 0], color: 0x1e293b },
      { geo: body, pos: [0, 0.48, 0], color: pal.counterBody },
      { geo: top, pos: [0, 0.89, 0], color: pal.counterTop },
      { geo: trim, pos: [0, 0.78, S * 0.43], color: pal.accent },
    ]);
    kick.dispose();
    body.dispose();
    top.dispose();
    trim.dispose();
    return merged;
  });
}

function getTableGeo(pal) {
  const key = `table_${pal.tableWood}_${pal.tableTop}`;
  return sharedGeo(key, () => {
    const top = new THREE.BoxGeometry(S * 0.98, 0.08, S * 0.98);
    const bevel = new THREE.BoxGeometry(S * 1.01, 0.04, S * 1.01);
    const apron = new THREE.BoxGeometry(S * 0.84, 0.10, S * 0.84);
    const leg = new THREE.BoxGeometry(0.10, 0.62, 0.10);
    const merged = mergePartGeometries([
      { geo: top, pos: [0, 0.68, 0], color: pal.tableTop },
      { geo: bevel, pos: [0, 0.63, 0], color: pal.tableWood },
      { geo: apron, pos: [0, 0.57, 0], color: pal.tableWood },
      { geo: leg, pos: [-0.36, 0.31, -0.36], color: pal.tableWood },
      { geo: leg, pos: [0.36, 0.31, -0.36], color: pal.tableWood },
      { geo: leg, pos: [-0.36, 0.31, 0.36], color: pal.tableWood },
      { geo: leg, pos: [0.36, 0.31, 0.36], color: pal.tableWood },
    ]);
    top.dispose();
    bevel.dispose();
    apron.dispose();
    leg.dispose();
    return merged;
  });
}

function getShelfGeo(pal) {
  const key = `shelf_${pal.shelfWood}_${pal.accent}`;
  return sharedGeo(key, () => {
    const base = new THREE.BoxGeometry(S * 0.98, 0.14, S * 0.76);
    const back = new THREE.BoxGeometry(S * 0.96, 1.32, 0.12);
    const stile = new THREE.BoxGeometry(0.10, 1.38, S * 0.72);
    const deck = new THREE.BoxGeometry(S * 0.88, 0.05, S * 0.68);
    const crown = new THREE.BoxGeometry(S * 1.01, 0.11, S * 0.78);
    const itemA = new THREE.BoxGeometry(0.22, 0.24, 0.24);
    const itemB = new THREE.BoxGeometry(0.20, 0.20, 0.22);
    const cRows = [0xb91c1c, 0x1d4ed8, 0x15803d, 0xd97706, 0x7c3aed];
    const parts = [
      { geo: base, pos: [0, 0.07, 0], color: pal.shelfWood },
      { geo: back, pos: [0, 0.73, -0.18], color: pal.shelfWood },
      { geo: stile, pos: [-S * 0.44, 0.73, 0], color: pal.shelfWood },
      { geo: stile, pos: [S * 0.44, 0.73, 0], color: pal.shelfWood },
      { geo: deck, pos: [0, 0.44, 0], color: pal.tableTop },
      { geo: deck, pos: [0, 0.86, 0], color: pal.tableTop },
      { geo: crown, pos: [0, 1.42, 0], color: pal.shelfWood },
    ];
    for (let i = 0; i < 3; i++) {
      const ox = (i - 1) * 0.28;
      parts.push({ geo: itemA, pos: [ox, 0.59, 0.08], color: cRows[i % cRows.length] });
      parts.push({ geo: itemB, pos: [ox, 0.99, 0.08], color: cRows[(i + 2) % cRows.length] });
    }
    const merged = mergePartGeometries(parts);
    base.dispose();
    back.dispose();
    stile.dispose();
    deck.dispose();
    crown.dispose();
    itemA.dispose();
    itemB.dispose();
    return merged;
  });
}

function getPlantGeo(accent = 0x15803d) {
  return sharedGeo(`plant_${accent}`, () => {
    const pot = new THREE.CylinderGeometry(0.28, 0.22, 0.38, 7);
    const soil = new THREE.CylinderGeometry(0.26, 0.26, 0.04, 7);
    const stem = new THREE.CylinderGeometry(0.06, 0.08, 0.32, 6);
    const crownA = new THREE.DodecahedronGeometry(0.36, 0);
    const crownB = new THREE.DodecahedronGeometry(0.26, 0);
    const merged = mergePartGeometries([
      { geo: pot, pos: [0, 0.19, 0], color: 0x9a3412 },
      { geo: soil, pos: [0, 0.38, 0], color: 0x451a03 },
      { geo: stem, pos: [0, 0.54, 0], color: 0x78350f },
      { geo: crownA, pos: [0, 0.86, 0], color: 0x15803d },
      { geo: crownB, pos: [0.12, 1.08, -0.06], color: 0x22c55e },
    ]);
    pot.dispose();
    soil.dispose();
    stem.dispose();
    crownA.dispose();
    crownB.dispose();
    return merged;
  });
}

function getTerminalGeo(pal) {
  return sharedGeo(`term_${pal.propPrimary}_${pal.accent}`, () => {
    const base = new THREE.BoxGeometry(0.96, 0.62, 0.78);
    const top = new THREE.BoxGeometry(1.02, 0.08, 0.84);
    const tower = new THREE.BoxGeometry(0.64, 0.44, 0.34);
    const screen = new THREE.BoxGeometry(0.48, 0.28, 0.05);
    const merged = mergePartGeometries([
      { geo: base, pos: [0, 0.31, 0], color: pal.propPrimary },
      { geo: top, pos: [0, 0.66, 0], color: 0xe2e8f0 },
      { geo: tower, pos: [0, 0.92, -0.10], color: 0x475569 },
      { geo: screen, pos: [0, 0.93, 0.08], color: 0x38bdf8 },
    ]);
    base.dispose();
    top.dispose();
    tower.dispose();
    screen.dispose();
    return merged;
  });
}

function getBinocularGeo() {
  return sharedGeo('binoculars', () => {
    const plinth = new THREE.CylinderGeometry(0.28, 0.34, 0.10, 8);
    const post = new THREE.CylinderGeometry(0.08, 0.11, 0.82, 7);
    const yoke = new THREE.BoxGeometry(0.32, 0.12, 0.16);
    const barrel = new THREE.CylinderGeometry(0.09, 0.12, 0.46, 8);
    barrel.rotateX(Math.PI * 0.5);
    const lens = new THREE.CylinderGeometry(0.095, 0.095, 0.06, 8);
    lens.rotateX(Math.PI * 0.5);
    const merged = mergePartGeometries([
      { geo: plinth, pos: [0, 0.05, 0], color: 0x334155 },
      { geo: post, pos: [0, 0.46, 0], color: 0x64748b },
      { geo: yoke, pos: [0, 0.90, 0], color: 0x475569 },
      { geo: barrel, pos: [-0.11, 1.02, -0.04], color: 0xd97706 },
      { geo: barrel, pos: [0.11, 1.02, -0.04], color: 0xd97706 },
      { geo: lens, pos: [-0.11, 1.02, -0.28], color: 0x0ea5e9 },
      { geo: lens, pos: [0.11, 1.02, -0.28], color: 0x0ea5e9 },
    ]);
    plinth.dispose();
    post.dispose();
    yoke.dispose();
    barrel.dispose();
    lens.dispose();
    return merged;
  });
}

function getPierBollardGeo() {
  return sharedGeo('pierBollard', () => {
    const base = new THREE.CylinderGeometry(0.18, 0.22, 0.08, 7);
    const post = new THREE.CylinderGeometry(0.11, 0.13, 0.46, 7);
    const cap = new THREE.CylinderGeometry(0.15, 0.15, 0.08, 7);
    const merged = mergePartGeometries([
      { geo: base, pos: [0, 0.04, 0], color: 0x334155 },
      { geo: post, pos: [0, 0.30, 0], color: 0x475569 },
      { geo: cap, pos: [0, 0.55, 0], color: 0xd97706 },
    ]);
    base.dispose();
    post.dispose();
    cap.dispose();
    return merged;
  });
}

function getSafariSignGeo() {
  return sharedGeo('safariSign', () => {
    const post = new THREE.BoxGeometry(0.14, 0.72, 0.14);
    const board = new THREE.BoxGeometry(0.86, 0.52, 0.10);
    const cap = new THREE.BoxGeometry(0.94, 0.08, 0.14);
    const plaque = new THREE.BoxGeometry(0.70, 0.34, 0.04);
    const merged = mergePartGeometries([
      { geo: post, pos: [0, 0.36, 0], color: 0x5c3416 },
      { geo: board, pos: [0, 0.88, 0], color: 0x78350f },
      { geo: cap, pos: [0, 1.16, 0], color: 0x451a03 },
      { geo: plaque, pos: [0, 0.88, 0.06], color: 0xfef3c7 },
    ]);
    post.dispose();
    board.dispose();
    cap.dispose();
    plaque.dispose();
    return merged;
  });
}

function getSafariFenceGeo() {
  return sharedGeo('safariFence', () => {
    const stonePlinth = new THREE.BoxGeometry(S * 0.98, 0.22, 0.34);
    const postL = new THREE.BoxGeometry(0.16, 0.96, 0.16);
    const postR = new THREE.BoxGeometry(0.16, 0.96, 0.16);
    const capL = new THREE.BoxGeometry(0.20, 0.08, 0.20);
    const capR = new THREE.BoxGeometry(0.20, 0.08, 0.20);
    const railLow = new THREE.BoxGeometry(S * 1.02, 0.12, 0.10);
    const railHi = new THREE.BoxGeometry(S * 1.02, 0.12, 0.10);
    const hedge = new THREE.BoxGeometry(S * 0.92, 0.36, 0.28);
    const merged = mergePartGeometries([
      { geo: stonePlinth, pos: [0, 0.11, 0], color: 0xa8a29e },
      { geo: hedge, pos: [0, 0.32, 0], color: 0x3f8f34, topColor: 0x5eb848 },
      { geo: postL, pos: [-S * 0.40, 0.48, 0], color: 0x7c4a1d },
      { geo: postR, pos: [S * 0.40, 0.48, 0], color: 0x7c4a1d },
      { geo: capL, pos: [-S * 0.40, 0.98, 0], color: 0x5c3416 },
      { geo: capR, pos: [S * 0.40, 0.98, 0], color: 0x5c3416 },
      { geo: railLow, pos: [0, 0.56, 0], color: 0xa16207 },
      { geo: railHi, pos: [0, 0.84, 0], color: 0xb47b3d },
    ]);
    stonePlinth.dispose();
    postL.dispose();
    postR.dispose();
    capL.dispose();
    capR.dispose();
    railLow.dispose();
    railHi.dispose();
    hedge.dispose();
    return merged;
  });
}

function getRestCabinWallGeo() {
  return sharedGeo('restCabinWall_v2', () => {
    const stonePlinth = new THREE.BoxGeometry(S * 1.03, 0.24, S * 1.03);
    const logBody = new THREE.BoxGeometry(S * 1.004, 1.48, S * 1.004);
    const logSeamA = new THREE.BoxGeometry(S * 1.016, 0.06, S * 1.016);
    const logSeamB = new THREE.BoxGeometry(S * 1.016, 0.06, S * 1.016);
    const cornerBeam = new THREE.BoxGeometry(0.16, 1.66, 0.16);
    const fascia = new THREE.BoxGeometry(S * 1.08, 0.12, S * 1.08);
    const roof = new THREE.BoxGeometry(S * 1.12, 0.28, S * 1.12);
    const ridge = new THREE.BoxGeometry(S * 0.86, 0.22, S * 0.86);
    const cap = new THREE.BoxGeometry(S * 0.54, 0.12, S * 0.54);
    const merged = mergePartGeometries([
      { geo: stonePlinth, pos: [0, 0.12, 0], color: 0x78716c },
      { geo: logBody, pos: [0, 0.98, 0], color: 0xb47b3d },
      { geo: logSeamA, pos: [0, 0.68, 0], color: 0x7c4a1d },
      { geo: logSeamB, pos: [0, 1.18, 0], color: 0x7c4a1d },
      { geo: cornerBeam, pos: [-S * 0.45, 0.88, -S * 0.45], color: 0x5c3416 },
      { geo: cornerBeam, pos: [S * 0.45, 0.88, -S * 0.45], color: 0x5c3416 },
      { geo: cornerBeam, pos: [-S * 0.45, 0.88, S * 0.45], color: 0x5c3416 },
      { geo: cornerBeam, pos: [S * 0.45, 0.88, S * 0.45], color: 0x5c3416 },
      { geo: fascia, pos: [0, 1.72, 0], color: 0xfef3c7 },
      { geo: roof, pos: [0, 1.92, 0], color: 0x16803d, topColor: 0x22a352 },
      { geo: ridge, pos: [0, 2.16, 0], color: 0x156534, topColor: 0x16803d },
      { geo: cap, pos: [0, 2.32, 0], color: 0x14532d },
    ]);
    stonePlinth.dispose();
    logBody.dispose();
    logSeamA.dispose();
    logSeamB.dispose();
    cornerBeam.dispose();
    fascia.dispose();
    roof.dispose();
    ridge.dispose();
    cap.dispose();
    return merged;
  });
}

// ---------------------------------------------------------------------------
// Custom Flat-Shaded Landmarks (Pickup Truck, S.S. Anne Hull, Copycat Props)
// ---------------------------------------------------------------------------

function buildPickupTruckMesh(parentGroup, x, z) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  parentGroup.add(grp);

  const bodyMat = getStdMat(0xdc2626, { roughness: 0.56, metalness: 0.18, flatShading: true });
  const cabRoofMat = getStdMat(0xf8fafc, { roughness: 0.62, metalness: 0.08, flatShading: true });
  const glassMat = getStdMat(0x38bdf8, { roughness: 0.25, metalness: 0.22, flatShading: true });
  const tireMat = getStdMat(0x1e293b, { roughness: 0.86, flatShading: true });
  const hubMat = getStdMat(0xcbd5e1, { roughness: 0.42, metalness: 0.35, flatShading: true });
  const bedMat = getStdMat(0x475569, { roughness: 0.8, flatShading: true });
  const lampMat = getStdMat(0xfef08a, { roughness: 0.3, flatShading: true });

  // Chassis & Pickup Bed (facing -X along pier)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.22, 1.02), tireMat);
  chassis.position.set(0, 0.24, 0);
  chassis.castShadow = true;
  grp.add(chassis);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.38, 1.04), bodyMat);
  hood.position.set(-0.74, 0.50, 0);
  hood.castShadow = true;
  grp.add(hood);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 1.02), bodyMat);
  cab.position.set(-0.10, 0.72, 0);
  cab.castShadow = true;
  grp.add(cab);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.10, 1.04), cabRoofMat);
  cabRoof.position.set(-0.10, 1.14, 0);
  grp.add(cabRoof);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.88), glassMat);
  windshield.position.set(-0.46, 0.88, 0);
  grp.add(windshield);

  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.30, 1.04), glassMat);
  sideWin.position.set(-0.10, 0.88, 0);
  grp.add(sideWin);

  // Rear cargo bed walls
  const bedBase = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.34, 1.04), bodyMat);
  bedBase.position.set(0.68, 0.48, 0);
  bedBase.castShadow = true;
  grp.add(bedBase);

  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.88), bedMat);
  bedFloor.position.set(0.68, 0.64, 0);
  grp.add(bedFloor);

  for (const bx of [-1.11, 1.13]) {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 1.08), hubMat);
    bumper.position.set(bx, 0.28, 0);
    grp.add(bumper);
  }
  for (const lz of [-0.36, 0.36]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.18), lampMat);
    lamp.position.set(-1.08, 0.50, lz);
    grp.add(lamp);
  }
  for (const wx of [-0.66, 0.66]) {
    for (const wz of [-0.50, 0.50]) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 10), tireMat);
      tire.rotation.x = Math.PI * 0.5;
      tire.position.set(wx, 0.22, wz);
      tire.castShadow = false;
      grp.add(tire);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 8), hubMat);
      hub.rotation.x = Math.PI * 0.5;
      hub.position.set(wx, 0.22, wz);
      grp.add(hub);
    }
  }
  return grp;
}

function buildSSAnneDockedHull(parentGroup, spec) {
  // Moored liner hull spanning x: 10..17, y: 3..5 in vermilion_dock
  const center = interiorTileToLocal(spec, 13.5, 4);
  const grp = new THREE.Group();
  grp.position.set(center.x, 0, center.z);
  parentGroup.add(grp);

  const hullMat = getStdMat(0xf8fafc, { roughness: 0.64, metalness: 0.06, flatShading: true });
  const keelMat = getStdMat(0x1e293b, { roughness: 0.78, flatShading: true });
  const stripeMat = getStdMat(0xdc2626, { roughness: 0.58, flatShading: true });
  const deckMat = getStdMat(0xb45309, { roughness: 0.82, flatShading: true });
  const glassMat = getStdMat(0x38bdf8, { roughness: 0.28, metalness: 0.2, flatShading: true });
  const brassMat = getStdMat(0xd97706, { roughness: 0.42, metalness: 0.35, flatShading: true });

  const hullW = 8 * S - 0.12;
  const hullD = 3 * S - 0.12;

  const keel = new THREE.Mesh(new THREE.BoxGeometry(hullW, 0.42, hullD), keelMat);
  keel.position.set(0, 0.12, 0);
  grp.add(keel);

  const mainHull = new THREE.Mesh(new THREE.BoxGeometry(hullW - 0.16, 0.78, hullD - 0.16), hullMat);
  mainHull.position.set(0, 0.72, 0);
  mainHull.castShadow = true;
  mainHull.receiveShadow = true;
  grp.add(mainHull);

  const redStripe = new THREE.Mesh(new THREE.BoxGeometry(hullW - 0.10, 0.16, hullD - 0.10), stripeMat);
  redStripe.position.set(0, 0.44, 0);
  grp.add(redStripe);

  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.74, 0.10, hullD * 0.74), deckMat);
  upperDeck.position.set(0, 1.16, 0);
  grp.add(upperDeck);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.48, 0.56, hullD * 0.56), hullMat);
  bridge.position.set(0, 1.48, 0);
  bridge.castShadow = true;
  grp.add(bridge);

  const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.44, 0.18, hullD * 0.58), glassMat);
  bridgeWin.position.set(0, 1.56, 0);
  grp.add(bridgeWin);

  // Twin iconic red/black smokestacks
  for (const fx of [-1.2, 1.2]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.85, 8), stripeMat);
    stack.position.set(fx, 2.08, 0);
    stack.castShadow = true;
    grp.add(stack);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.18, 8), keelMat);
    cap.position.set(fx, 2.54, 0);
    grp.add(cap);
  }

  // Porthole row along north pier-facing hull wall
  for (let i = -3; i <= 3; i++) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 8), brassMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(i * 1.15, 0.82, -(hullD * 0.5 - 0.04));
    grp.add(ring);
  }
  // Crisp brass railing along north edge of upper deck
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.72, 0.06, 0.06), brassMat);
  railBar.position.set(0, 1.38, -(hullD * 0.37 - 0.04));
  grp.add(railBar);
}

function buildSSAnneGangway(parentGroup, spec) {
  // Boarding gangway bridging pier (14,0)->(14,1)->(14,2) straight to S.S. Anne hull (14,3)
  const midPt = interiorTileToLocal(spec, 14, 1.8);
  const grp = new THREE.Group();
  grp.position.set(midPt.x, 0, midPt.z);
  parentGroup.add(grp);

  const plankMat = getStdMat(0xb68652, { roughness: 0.86, flatShading: true });
  const beamMat = getStdMat(0x5c3416, { roughness: 0.88, flatShading: true });
  const postMat = getStdMat(0x78350f, { roughness: 0.82, flatShading: true });
  const brassMat = getStdMat(0xd97706, { roughness: 0.42, metalness: 0.32, flatShading: true });
  const ropeMat = getStdMat(0xe5d3b3, { roughness: 0.88, flatShading: true });

  const rampLen = S * 1.78;
  const rampW = S * 1.06;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.12, rampLen), plankMat);
  deck.position.set(0, 0.06, 0.10);
  deck.rotation.x = -0.10;
  deck.receiveShadow = true;
  deck.castShadow = true;
  grp.add(deck);

  for (const sx of [-1, 1]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, rampLen + 0.08), beamMat);
    stringer.position.set(sx * (rampW * 0.5 - 0.04), 0.05, 0.10);
    stringer.rotation.x = -0.10;
    grp.add(stringer);

    for (const pz of [-0.62, 0.12, 0.86]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, 0.11), postMat);
      post.position.set(sx * (rampW * 0.5 - 0.04), 0.38, pz);
      post.castShadow = true;
      grp.add(post);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.15), brassMat);
      cap.position.set(sx * (rampW * 0.5 - 0.04), 0.76, pz);
      grp.add(cap);
    }
    const rope = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, rampLen * 0.86), ropeMat);
    rope.position.set(sx * (rampW * 0.5 - 0.04), 0.60, 0.12);
    rope.rotation.x = -0.10;
    grp.add(rope);
  }
}

function buildTruckParkingPad(parentGroup, spec) {
  // Grounded concrete parking bay directly beneath Vermilion Truck at (20..21, 0)
  const pt = interiorTileToLocal(spec, 20.5, 0);
  const padMat = getStdMat(0x94a3b8, { roughness: 0.9, flatShading: true });
  const stripeMat = getStdMat(0xf59e0b, { roughness: 0.74, flatShading: true });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(S * 2.38, 0.024, S * 1.12), padMat);
  pad.position.set(pt.x, 0.008, pt.z);
  pad.receiveShadow = true;
  parentGroup.add(pad);

  for (const dz of [-0.50, 0.50]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(S * 2.26, 0.028, 0.06), stripeMat);
    stripe.position.set(pt.x, 0.010, pt.z + dz);
    parentGroup.add(stripe);
  }
}

function buildFloorRunnerLayer(parentGroup, spec, pal, roomId) {
  const runnerSpecs = {
    cerulean_badge_house: [[2, 1, 2, 6]],
    fuchsia_good_rod_house: [[2, 1, 2, 6]],
    safari_zone_gate: [[3, 1, 4, 4]],
    route5_gate: [[3, 1, 4, 4]],
    route6_gate: [[3, 1, 4, 4]],
    route7_gate: [[1, 3, 4, 4]],
    route8_gate: [[1, 3, 4, 4]],
    route11_gate_1f: [[1, 4, 6, 5]],
    route12_gate_1f: [[4, 1, 5, 6]],
    route15_gate_1f: [[1, 4, 6, 5]],
    route16_gate_1f: [[1, 8, 6, 9], [1, 2, 6, 3]],
    route18_gate_1f: [[1, 4, 6, 5]],
    viridian_forest_south_gate: [[4, 1, 5, 6]],
    viridian_forest_north_gate: [[4, 1, 5, 6]],
    route2_gate: [[4, 1, 5, 6]],
  };
  const rects = runnerSpecs[roomId];
  if (!rects) return;

  const runnerMat = getStdMat(pal.path ?? pal.accent ?? 0x64748b, {
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const borderMat = getStdMat(pal.baseboard ?? pal.curb ?? 0x334155, {
    roughness: 0.86,
    metalness: 0.04,
    flatShading: true,
  });

  for (const [x0, y0, x1, y1] of rects) {
    const cx = ((x0 + x1) * 0.5 + 0.5) * S - spec.w * S * 0.5;
    const cz = ((y0 + y1) * 0.5 + 0.5) * S - spec.h * S * 0.5;
    const rw = (x1 - x0 + 1) * S - 0.14;
    const rd = (y1 - y0 + 1) * S - 0.14;
    const border = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.10, 0.014, rd + 0.10), borderMat);
    border.position.set(cx, 0.007, cz);
    border.receiveShadow = true;
    parentGroup.add(border);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.020, rd), runnerMat);
    strip.position.set(cx, 0.010, cz);
    strip.receiveShadow = true;
    parentGroup.add(strip);
  }
}

function isGuardCounterTile(roomId, tx, ty, t) {
  if (t !== PARITY_TILES.WALL) return false;
  if (roomId === 'route7_gate' || roomId === 'route8_gate') {
    return (ty === 2 || ty === 5) && tx >= 1 && tx <= 4;
  }
  if (roomId === 'route11_gate_1f' || roomId === 'route15_gate_1f' || roomId === 'route18_gate_1f') {
    return ty === 2 && tx >= 1 && tx <= 6;
  }
  if (roomId === 'route16_gate_1f') {
    return ty === 6 && tx >= 1 && tx <= 6;
  }
  return false;
}

function getGuardCounterYaw(roomId, ty) {
  if ((roomId === 'route7_gate' || roomId === 'route8_gate') && ty === 5) {
    return Math.PI;
  }
  return 0;
}

function getGuardDeskBlotterTile(roomId) {
  if (roomId === 'route7_gate') return { x: 3, y: 2 };
  if (roomId === 'route8_gate') return { x: 2, y: 2 };
  if (roomId === 'route11_gate_1f' || roomId === 'route15_gate_1f' || roomId === 'route18_gate_1f') {
    return { x: 4, y: 2 };
  }
  if (roomId === 'route16_gate_1f') return { x: 4, y: 6 };
  return null;
}

function getGuardCounterGeo(pal) {
  const key = `guardCounter_${pal.counterBody}_${pal.counterTop}_${pal.accent}`;
  return sharedGeo(key, () => {
    const kick = new THREE.BoxGeometry(S * 1.004, 0.12, S * 0.80);
    const body = new THREE.BoxGeometry(S * 1.004, 0.72, S * 0.84);
    const woodPanel = new THREE.BoxGeometry(S * 0.88, 0.44, 0.045);
    const trim = new THREE.BoxGeometry(S * 1.008, 0.065, S * 0.89);
    // Top reaches y = 0.895 + 0.055 = 0.95m waist-high reception counter
    const top = new THREE.BoxGeometry(S * 1.016, 0.11, S * 0.96);
    const merged = mergePartGeometries([
      { geo: kick, pos: [0, 0.06, 0], color: 0x1e293b },
      { geo: body, pos: [0, 0.48, 0], color: pal.counterBody },
      { geo: woodPanel, pos: [0, 0.46, S * 0.425], color: 0x7c5333 },
      { geo: woodPanel, pos: [0, 0.46, -S * 0.425], color: 0x7c5333 },
      { geo: trim, pos: [0, 0.81, 0], color: pal.accent },
      { geo: top, pos: [0, 0.895, 0], color: pal.counterTop },
    ]);
    kick.dispose();
    body.dispose();
    woodPanel.dispose();
    trim.dispose();
    top.dispose();
    return merged;
  });
}

function getGuardBlotterGeo() {
  return sharedGeo('guardBlotter_v1', () => {
    const pad = new THREE.BoxGeometry(0.58, 0.016, 0.36);
    const sheet = new THREE.BoxGeometry(0.24, 0.022, 0.18);
    const signBase = new THREE.BoxGeometry(0.36, 0.032, 0.08);
    const signFace = new THREE.BoxGeometry(0.34, 0.09, 0.04);
    const pen = new THREE.BoxGeometry(0.022, 0.022, 0.16);
    const merged = mergePartGeometries([
      { geo: pad, pos: [-0.08, 0.008, 0.08], color: 0x1e3a5f },
      { geo: sheet, pos: [-0.14, 0.019, 0.08], color: 0xf8fafc },
      { geo: pen, pos: [0.04, 0.02, 0.10], color: 0xd97706 },
      { geo: signBase, pos: [0.24, 0.016, 0.24], color: 0xb45309 },
      { geo: signFace, pos: [0.24, 0.068, 0.24], color: 0x0f172a },
    ]);
    pad.dispose();
    sheet.dispose();
    signBase.dispose();
    signFace.dispose();
    pen.dispose();
    return merged;
  });
}

function getDiningChairGeo(woodColor, cushionColor) {
  return sharedGeo(`diningChair_${woodColor}_${cushionColor}`, () => {
    const leg = new THREE.BoxGeometry(0.055, 0.37, 0.055);
    const seatFrame = new THREE.BoxGeometry(0.42, 0.048, 0.40);
    const cushion = new THREE.BoxGeometry(0.36, 0.032, 0.34);
    const stile = new THREE.BoxGeometry(0.048, 0.40, 0.048);
    const slatHi = new THREE.BoxGeometry(0.38, 0.08, 0.036);
    const slatLo = new THREE.BoxGeometry(0.36, 0.055, 0.032);
    const merged = mergePartGeometries([
      { geo: leg, pos: [-0.16, 0.185, -0.15], color: woodColor },
      { geo: leg, pos: [0.16, 0.185, -0.15], color: woodColor },
      { geo: leg, pos: [-0.16, 0.185, 0.15], color: woodColor },
      { geo: leg, pos: [0.16, 0.185, 0.15], color: woodColor },
      { geo: seatFrame, pos: [0, 0.388, 0], color: woodColor },
      { geo: cushion, pos: [0, 0.428, 0.01], color: cushionColor },
      { geo: stile, pos: [-0.17, 0.61, -0.16], color: woodColor },
      { geo: stile, pos: [0.17, 0.61, -0.16], color: woodColor },
      { geo: slatHi, pos: [0, 0.77, -0.16], color: woodColor },
      { geo: slatLo, pos: [0, 0.59, -0.16], color: woodColor },
    ]);
    leg.dispose();
    seatFrame.dispose();
    cushion.dispose();
    stile.dispose();
    slatHi.dispose();
    slatLo.dispose();
    return merged;
  });
}

function getDinerStoolGeo() {
  return sharedGeo('dinerStool_v1', () => {
    const base = new THREE.CylinderGeometry(0.18, 0.21, 0.04, 10);
    const pole = new THREE.CylinderGeometry(0.042, 0.048, 0.54, 8);
    const ring = new THREE.TorusGeometry(0.15, 0.016, 5, 10);
    ring.rotateX(Math.PI * 0.5);
    const chromeRim = new THREE.CylinderGeometry(0.20, 0.195, 0.045, 10);
    const seat = new THREE.CylinderGeometry(0.19, 0.195, 0.08, 10);
    const merged = mergePartGeometries([
      { geo: base, pos: [0, 0.02, 0], color: 0x94a3b8 },
      { geo: pole, pos: [0, 0.31, 0], color: 0xcbd5e1 },
      { geo: ring, pos: [0, 0.22, 0], color: 0xcbd5e1 },
      { geo: chromeRim, pos: [0, 0.58, 0], color: 0xe2e8f0 },
      { geo: seat, pos: [0, 0.635, 0], color: 0xc81e1e },
    ]);
    base.dispose();
    pole.dispose();
    ring.dispose();
    chromeRim.dispose();
    seat.dispose();
    return merged;
  });
}

function getDinerPlateSetGeo() {
  return sharedGeo('dinerPlateSet_v1', () => {
    const plate = new THREE.CylinderGeometry(0.16, 0.13, 0.028, 10);
    const rim = new THREE.CylinderGeometry(0.168, 0.162, 0.012, 10);
    const meal = new THREE.CylinderGeometry(0.09, 0.10, 0.032, 8);
    const mug = new THREE.CylinderGeometry(0.048, 0.042, 0.09, 8);
    const coffee = new THREE.CylinderGeometry(0.04, 0.04, 0.012, 8);
    const merged = mergePartGeometries([
      { geo: plate, pos: [-0.08, 0.014, 0], color: 0xf8fafc },
      { geo: rim, pos: [-0.08, 0.024, 0], color: 0xc81e1e },
      { geo: meal, pos: [-0.08, 0.036, 0], color: 0xf59e0b },
      { geo: mug, pos: [0.16, 0.045, -0.05], color: 0xfef3c7 },
      { geo: coffee, pos: [0.16, 0.088, -0.05], color: 0x451a03 },
    ]);
    plate.dispose();
    rim.dispose();
    meal.dispose();
    mug.dispose();
    coffee.dispose();
    return merged;
  });
}

function buildCopycatBedAndSnes(group, spec) {
  // Faithful wood-framed low-poly Bed at (0, 6..7)
  const bedPt = interiorTileToLocal(spec, 0, 6);
  const frameMat = getStdMat(0x78350f, { roughness: 0.78, flatShading: true });
  const trimWoodMat = getStdMat(0x5c2d14, { roughness: 0.82, flatShading: true });
  const sheetMat = getStdMat(0xf8fafc, { roughness: 0.88, flatShading: true });
  const quiltMat = getStdMat(0xec4899, { roughness: 0.84, flatShading: true });
  const quiltFoldMat = getStdMat(0xf9a8d4, { roughness: 0.84, flatShading: true });
  const bed = new THREE.Group();
  bed.position.set(bedPt.x, 0, bedPt.z + S * 0.5);
  group.add(bed);

  const bedLen = S * 1.86;
  const bedW = 1.02;
  const base = new THREE.Mesh(new THREE.BoxGeometry(bedW, 0.20, bedLen), frameMat);
  base.position.y = 0.20;
  base.castShadow = true;
  bed.add(base);

  // Corner posts + headboard/footboard
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(bedW + 0.04, 0.68, 0.09), trimWoodMat);
  headboard.position.set(0, 0.44, -bedLen * 0.5 + 0.03);
  headboard.castShadow = true;
  bed.add(headboard);
  const headCap = new THREE.Mesh(new THREE.BoxGeometry(bedW + 0.10, 0.07, 0.12), frameMat);
  headCap.position.set(0, 0.80, -bedLen * 0.5 + 0.03);
  bed.add(headCap);

  const footboard = new THREE.Mesh(new THREE.BoxGeometry(bedW + 0.04, 0.36, 0.08), trimWoodMat);
  footboard.position.set(0, 0.26, bedLen * 0.5 - 0.03);
  footboard.castShadow = true;
  bed.add(footboard);

  for (const px of [-bedW * 0.48, bedW * 0.48]) {
    const legN = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.86, 0.10), trimWoodMat);
    legN.position.set(px, 0.43, -bedLen * 0.5 + 0.03);
    bed.add(legN);
    const legS = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.52, 0.10), trimWoodMat);
    legS.position.set(px, 0.26, bedLen * 0.5 - 0.03);
    bed.add(legS);
  }

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(bedW - 0.10, 0.16, bedLen - 0.18), sheetMat);
  mattress.position.y = 0.36;
  bed.add(mattress);
  const quilt = new THREE.Mesh(new THREE.BoxGeometry(bedW - 0.06, 0.11, S * 1.14), quiltMat);
  quilt.position.set(0, 0.42, 0.30);
  bed.add(quilt);
  const quiltFold = new THREE.Mesh(new THREE.BoxGeometry(bedW - 0.04, 0.06, 0.22), quiltFoldMat);
  quiltFold.position.set(0, 0.48, -0.34);
  bed.add(quiltFold);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.13, 0.36), sheetMat);
  pillow.position.set(0, 0.46, -0.62);
  bed.add(pillow);

  // TV + SNES fallback assembly at (3, 4..5) (hidden once hero snesTv GLB loads)
  const tvPt = interiorTileToLocal(spec, 3, 4);
  const tv = new THREE.Group();
  tv.position.set(tvPt.x, 0, tvPt.z + S * 0.45);
  group.add(tv);

  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.48, 0.74), frameMat);
  stand.position.y = 0.24;
  stand.castShadow = true;
  tv.add(stand);
  const tvCasing = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.54, 0.54),
    getStdMat(0x334155, { roughness: 0.65, flatShading: true })
  );
  tvCasing.position.y = 0.75;
  tv.add(tvCasing);
  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.38, 0.04),
    getStdMat(0x38bdf8, { roughness: 0.25, flatShading: true })
  );
  screen.position.set(0, 0.77, 0.27);
  tv.add(screen);
  const snes = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.10, 0.34),
    getStdMat(0xcbd5e1, { roughness: 0.55, flatShading: true })
  );
  snes.position.set(0, 0.52, 0.64);
  tv.add(snes);
  const purpleBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.20, 0.04, 0.12),
    getStdMat(0x7c3aed, { roughness: 0.5, flatShading: true })
  );
  purpleBtn.position.set(0, 0.58, 0.64);
  tv.add(purpleBtn);
  return tv;
}

function buildCopycatDeskAndPlant(group, spec, pal) {
  const woodMat = getStdMat(pal.tableWood ?? 0x7c4a21, { roughness: 0.8, flatShading: true });
  const topMat = getStdMat(pal.tableTop ?? 0xd4a373, { roughness: 0.76, flatShading: true });
  const paperMat = getStdMat(0xf8fafc, { roughness: 0.88, flatShading: true });
  const coverMat = getStdMat(0xec4899, { roughness: 0.78, flatShading: true });
  const blueBookMat = getStdMat(0x2563eb, { roughness: 0.78, flatShading: true });
  const cupMat = getStdMat(0xfbbf24, { roughness: 0.6, flatShading: true });

  // Notebook Table spanning (1..2, 1) flush against the continuous north wall beside pcTerminal at (0, 1)
  const nbPt = interiorTileToLocal(spec, 1.5, 1);
  const nbTable = new THREE.Group();
  nbTable.position.set(nbPt.x, 0, nbPt.z - 0.04);
  group.add(nbTable);
  const nbW = S * 1.94;
  const nbTop = new THREE.Mesh(new THREE.BoxGeometry(nbW, 0.08, S * 0.84), topMat);
  nbTop.position.y = 0.68;
  nbTop.castShadow = true;
  nbTop.receiveShadow = true;
  nbTable.add(nbTop);
  const nbApron = new THREE.Mesh(new THREE.BoxGeometry(nbW - 0.18, 0.10, S * 0.70), woodMat);
  nbApron.position.y = 0.59;
  nbTable.add(nbApron);
  for (const lx of [-nbW * 0.44, nbW * 0.44]) {
    for (const lz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.62, 0.10), woodMat);
      leg.position.set(lx, 0.31, lz);
      nbTable.add(leg);
    }
  }
  // Open notebook resting flush on table (y = 0.72)
  const nbCover = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.024, 0.38), coverMat);
  nbCover.position.set(-0.35, 0.732, 0.06);
  nbTable.add(nbCover);
  const nbPageL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.34), paperMat);
  nbPageL.position.set(-0.48, 0.746, 0.06);
  nbTable.add(nbPageL);
  const nbPageR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.34), paperMat);
  nbPageR.position.set(-0.22, 0.746, 0.06);
  nbTable.add(nbPageR);
  const pen = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.02, 0.22), blueBookMat);
  pen.position.set(0.02, 0.734, 0.08);
  pen.rotation.y = 0.35;
  nbTable.add(pen);
  const bookStackA = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.28), blueBookMat);
  bookStackA.position.set(0.62, 0.75, -0.06);
  nbTable.add(bookStackA);
  const bookStackB = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.05, 0.24), coverMat);
  bookStackB.position.set(0.60, 0.805, -0.05);
  bookStackB.rotation.y = -0.18;
  nbTable.add(bookStackB);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.054, 0.12, 8), cupMat);
  mug.position.set(0.28, 0.78, -0.20);
  nbTable.add(mug);

  // Lush corner potted plants seated directly on the floor at (6, 6..7) (no flat brown plinth board)
  const plantPt = interiorTileToLocal(spec, 6, 6.5);
  const cornerPlant = new THREE.Group();
  cornerPlant.position.set(plantPt.x, 0, plantPt.z);
  group.add(cornerPlant);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.30, 0.05, 8), getStdMat(0x7c2d12, { roughness: 0.84, flatShading: true }));
  saucer.position.set(0, 0.025, -0.36);
  saucer.receiveShadow = true;
  cornerPlant.add(saucer);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.24, 0.46, 8), getStdMat(0xb45309, { roughness: 0.8, flatShading: true }));
  pot.position.set(0, 0.28, -0.36);
  pot.castShadow = true;
  cornerPlant.add(pot);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 8), getStdMat(0x451a03, { roughness: 0.92, flatShading: true }));
  soil.position.set(0, 0.50, -0.36);
  cornerPlant.add(soil);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.42, 6), getStdMat(0x78350f, { roughness: 0.86, flatShading: true }));
  stem.position.set(0, 0.72, -0.36);
  cornerPlant.add(stem);
  const leafDark = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), getStdMat(0x15803d, { roughness: 0.78, flatShading: true }));
  leafDark.position.set(0, 1.06, -0.36);
  leafDark.castShadow = true;
  cornerPlant.add(leafDark);
  const leafLit = new THREE.Mesh(new THREE.DodecahedronGeometry(0.30, 0), getStdMat(0x22c55e, { roughness: 0.78, flatShading: true }));
  leafLit.position.set(0.16, 1.32, -0.28);
  cornerPlant.add(leafLit);
  // Small companion planter seated directly on south half of (6, 6..7)
  const smPot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.24, 7), getStdMat(0xf8fafc, { roughness: 0.72, flatShading: true }));
  smPot.position.set(0.06, 0.12, 0.52);
  smPot.castShadow = true;
  cornerPlant.add(smPot);
  const smLeaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.21, 0), getStdMat(0x16a34a, { roughness: 0.78, flatShading: true }));
  smLeaf.position.set(0.06, 0.34, 0.52);
  smLeaf.castShadow = true;
  cornerPlant.add(smLeaf);

  // Cozy ultra-flat woven pink/cream center rug under (3, 6.0)
  const rugPt = interiorTileToLocal(spec, 3, 6.0);
  const rugOuter = new THREE.Mesh(
    new THREE.BoxGeometry(2.28, 0.012, 1.38),
    getStdMat(0xdb2777, { roughness: 0.92, flatShading: true })
  );
  rugOuter.position.set(rugPt.x, 0.006, rugPt.z);
  rugOuter.receiveShadow = true;
  group.add(rugOuter);
  const rugInner = new THREE.Mesh(
    new THREE.BoxGeometry(1.96, 0.014, 1.06),
    getStdMat(0xfdf2f8, { roughness: 0.94, flatShading: true })
  );
  rugInner.position.set(rugPt.x, 0.007, rugPt.z);
  rugInner.receiveShadow = true;
  group.add(rugInner);
}

function buildViridianSchoolDetails(group, spec, pal) {
  // Crisp green classroom blackboard spanning (3..4, 0) on the north wall
  const boardPt = interiorTileToLocal(spec, 3.5, 0);
  const grp = new THREE.Group();
  grp.position.set(boardPt.x, 0, boardPt.z + 0.18);
  group.add(grp);

  const frameMat = getStdMat(0x5c3416, { roughness: 0.8, flatShading: true });
  const trayMat = getStdMat(0x7c4a21, { roughness: 0.78, flatShading: true });
  const slateMat = getStdMat(0x1e4d3b, { roughness: 0.88, flatShading: true });
  const chalkMat = getStdMat(0xf1f5f9, { roughness: 0.9, flatShading: true });
  const chalkYelMat = getStdMat(0xfef08a, { roughness: 0.9, flatShading: true });
  const eraserMat = getStdMat(0x334155, { roughness: 0.85, flatShading: true });

  // Supporting backboard legs / cabinet panel
  const backing = new THREE.Mesh(new THREE.BoxGeometry(S * 1.94, 0.88, 0.20), frameMat);
  backing.position.set(0, 0.44, -0.06);
  backing.castShadow = true;
  grp.add(backing);

  // Outer walnut frame
  const boardW = S * 1.98;
  const boardH = 1.06;
  const boardY = 1.40;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(boardW, boardH, 0.12), frameMat);
  frame.position.set(0, boardY, 0.02);
  frame.castShadow = true;
  grp.add(frame);

  // Deep green slate face
  const slate = new THREE.Mesh(new THREE.BoxGeometry(boardW - 0.16, boardH - 0.16, 0.04), slateMat);
  slate.position.set(0, boardY, 0.07);
  grp.add(slate);

  // Crisp chalk writing lines (status conditions lesson motif)
  const lineSpecs = [
    [-0.70, 1.66, 0.74, chalkYelMat],
    [-0.64, 1.50, 0.96, chalkMat],
    [-0.58, 1.35, 0.82, chalkMat],
    [-0.62, 1.20, 0.68, chalkMat],
    [0.52, 1.62, 0.54, chalkYelMat],
    [0.56, 1.46, 0.62, chalkMat],
    [0.54, 1.30, 0.48, chalkMat],
  ];
  for (const [lx, ly, lw, lMat] of lineSpecs) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.032, 0.015), lMat);
    line.position.set(lx, ly, 0.094);
    grp.add(line);
  }

  // Full-width wooden chalk tray + chalk sticks + felt eraser
  const tray = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.04, 0.06, 0.20), trayMat);
  tray.position.set(0, 0.86, 0.14);
  tray.castShadow = true;
  grp.add(tray);

  const stickA = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.028), chalkMat);
  stickA.position.set(-0.62, 0.904, 0.16);
  grp.add(stickA);
  const stickB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.028), chalkYelMat);
  stickB.position.set(-0.36, 0.904, 0.15);
  stickB.rotation.y = 0.22;
  grp.add(stickB);
  const eraser = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.055, 0.09), eraserMat);
  eraser.position.set(0.58, 0.916, 0.15);
  grp.add(eraser);

  // Open textbook/notebook resting flush on the center desk (y = 0.72m)
  const deskPt = interiorTileToLocal(spec, 3.5, 3.5);
  const deskProps = new THREE.Group();
  deskProps.position.set(deskPt.x, 0.72, deskPt.z);
  group.add(deskProps);

  const runnerMat = getStdMat(pal.accent ?? 0x15803d, { roughness: 0.88, flatShading: true });
  const deskRunner = new THREE.Mesh(new THREE.BoxGeometry(S * 1.44, 0.014, 0.62), runnerMat);
  deskRunner.position.set(0, 0.007, 0);
  deskProps.add(deskRunner);

  // Open textbook (south-west side facing student at (3,5))
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.024, 0.40), getStdMat(0x1d4ed8, { roughness: 0.78, flatShading: true }));
  cover.position.set(-0.36, 0.02, 0.42);
  deskProps.add(cover);
  const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.36), chalkMat);
  pageL.position.set(-0.50, 0.036, 0.42);
  deskProps.add(pageL);
  const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.36), chalkMat);
  pageR.position.set(-0.22, 0.036, 0.42);
  deskProps.add(pageR);
  const pencil = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.24), getStdMat(0xf59e0b, { roughness: 0.65, flatShading: true }));
  pencil.position.set(0.05, 0.022, 0.42);
  pencil.rotation.y = 0.28;
  deskProps.add(pencil);

  // Closed workbook stack (north-east side)
  const wbA = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.28), getStdMat(0xb91c1c, { roughness: 0.8, flatShading: true }));
  wbA.position.set(0.46, 0.03, -0.34);
  deskProps.add(wbA);
  const wbB = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.24), getStdMat(0x15803d, { roughness: 0.8, flatShading: true }));
  wbB.position.set(0.44, 0.075, -0.32);
  wbB.rotation.y = -0.18;
  deskProps.add(wbB);
}

function buildCeladonDinerDetails(group, spec) {
  const vColMat = getStdMat(0xffffff, { roughness: 0.72, metalness: 0.14, flatShading: true, vertexColors: true });

  // 1. Retro diner bar stools tucked along west edge of lunch counter x=6 (skip y=3 where Fisher stands)
  const stoolXforms = [];
  for (const sy of [1, 2, 4, 5]) {
    const pt = interiorTileToLocal(spec, 6, sy);
    stoolXforms.push({ x: pt.x - S * 0.5 - 0.22, y: 0, z: pt.z });
  }
  buildInstancedLayer(group, getDinerStoolGeo(), vColMat, stoolXforms, null, { castShadow: false });

  // 2. Tabletop plates & mugs on lunch counter (y=0.94) and booth tables (y=0.72)
  const plateXforms = [];
  for (const cy of [1, 2, 4, 5]) {
    const pt = interiorTileToLocal(spec, 6, cy);
    plateXforms.push({ x: pt.x - 0.10, y: 0.94, z: pt.z, ry: Math.PI * 0.5 });
  }
  for (const cx of [7, 8]) {
    const pt = interiorTileToLocal(spec, cx, 6);
    plateXforms.push({ x: pt.x, y: 0.94, z: pt.z, ry: 0 });
  }
  for (const [bx, by, ry] of [
    [1, 2, 0],
    [0, 3, Math.PI],
    [1, 3, Math.PI * 0.5],
    [1, 5, 0],
    [0, 6, Math.PI],
    [1, 6, -Math.PI * 0.5],
  ]) {
    const pt = interiorTileToLocal(spec, bx, by);
    plateXforms.push({ x: pt.x, y: 0.72, z: pt.z, ry });
  }
  buildInstancedLayer(group, getDinerPlateSetGeo(), vColMat, plateXforms, null, { castShadow: false });

  // 3. Upholstered crimson booth divider trim on (0,2) and (0,5) + condiment caddies on booths
  const vinylMat = getStdMat(0xb91c1c, { roughness: 0.68, flatShading: true });
  const brassMat = getStdMat(0xd97706, { roughness: 0.44, metalness: 0.25, flatShading: true });
  const ketchupMat = getStdMat(0xdc2626, { roughness: 0.5, flatShading: true });
  const mustardMat = getStdMat(0xfacc15, { roughness: 0.5, flatShading: true });

  for (const by of [2, 5]) {
    const pt = interiorTileToLocal(spec, 0, by);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(S * 0.96, 0.24, 0.26), vinylMat);
    pad.position.set(pt.x, 1.06, pt.z - 0.14);
    group.add(pad);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(S * 1.00, 0.05, 0.30), brassMat);
    rail.position.set(pt.x, 1.19, pt.z - 0.14);
    group.add(rail);

    // Ketchup + mustard bottles on table edge
    const tPt = interiorTileToLocal(spec, 0.55, by + 0.55);
    const kBot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.16, 7), ketchupMat);
    kBot.position.set(tPt.x - 0.08, 0.80, tPt.z);
    group.add(kBot);
    const mBot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.15, 7), mustardMat);
    mBot.position.set(tPt.x + 0.04, 0.795, tPt.z + 0.04);
    group.add(mBot);
  }
}

function buildCeladonHotelDetails(group, spec) {
  const brassMat = getStdMat(0xd97706, { roughness: 0.42, metalness: 0.26, flatShading: true });
  const woodMat = getStdMat(0x78350f, { roughness: 0.78, flatShading: true });
  const sofaMat = getStdMat(0xbe123c, { roughness: 0.82, flatShading: true });
  const sofaTrimMat = getStdMat(0xfda4af, { roughness: 0.82, flatShading: true });
  const paperMat = getStdMat(0xf8fafc, { roughness: 0.86, flatShading: true });
  const glassMat = getStdMat(0xbae6fd, { roughness: 0.3, metalness: 0.12, flatShading: true });

  // 1. Crisp reception desk trim on row y=2 (top surface y = 0.94m)
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(S * 13.8, 0.055, 0.06), brassMat);
  const deskCenter = interiorTileToLocal(spec, 6.5, 2);
  frontTrim.position.set(deskCenter.x, 0.78, deskCenter.z + S * 0.435);
  group.add(frontTrim);

  // Brass service bell + open guest registry right in front of Receptionist Granny at (3,1)
  const recPt = interiorTileToLocal(spec, 3, 2);
  const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, 0.03, 8), woodMat);
  bellBase.position.set(recPt.x + 0.24, 0.955, recPt.z + 0.16);
  group.add(bellBase);
  const bellDome = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.08, 0.06, 8), brassMat);
  bellDome.position.set(recPt.x + 0.24, 0.995, recPt.z + 0.16);
  group.add(bellDome);
  const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.28), woodMat);
  ledger.position.set(recPt.x - 0.18, 0.955, recPt.z + 0.10);
  group.add(ledger);
  const ledgerPage = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.24), paperMat);
  ledgerPage.position.set(recPt.x - 0.18, 0.974, recPt.z + 0.10);
  group.add(ledgerPage);

  // Symmetrical lobby desk lamps along the long counter
  for (const lx of [1, 6, 9, 12]) {
    const lp = interiorTileToLocal(spec, lx, 2);
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.04, 8), brassMat);
    lBase.position.set(lp.x, 0.96, lp.z - 0.10);
    group.add(lBase);
    const lStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.24, 6), brassMat);
    lStem.position.set(lp.x, 1.09, lp.z - 0.10);
    group.add(lStem);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 0.16, 8), getStdMat(0xfef3c7, { roughness: 0.72, flatShading: true }));
    shade.position.set(lp.x, 1.24, lp.z - 0.10);
    group.add(shade);
  }

  // 2. Non-blocking lounge seating in the open south-east alcove (8..11, 6..7)
  const loungePt = interiorTileToLocal(spec, 9.5, 6.68);
  const sofa = new THREE.Group();
  sofa.position.set(loungePt.x, 0, loungePt.z);
  group.add(sofa);
  const sBase = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.30, 0.72), sofaMat);
  sBase.position.y = 0.22;
  sBase.castShadow = false;
  sofa.add(sBase);
  const sBack = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.42, 0.20), sofaMat);
  sBack.position.set(0, 0.52, 0.26);
  sofa.add(sBack);
  for (const ax of [-1.00, 1.00]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.72), woodMat);
    arm.position.set(ax, 0.36, 0);
    sofa.add(arm);
  }
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.08, 0.50), sofaTrimMat);
  cushion.position.set(0, 0.39, -0.04);
  sofa.add(cushion);

  // Flanking lounge armchairs
  for (const [ax, yaw] of [
    [8.20, 0.42],
    [10.80, -0.42],
  ]) {
    const ap = interiorTileToLocal(spec, ax, 6.42);
    const chair = new THREE.Group();
    chair.position.set(ap.x, 0, ap.z);
    chair.rotation.y = yaw;
    group.add(chair);
    const cBase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.28, 0.68), sofaMat);
    cBase.position.y = 0.20;
    chair.add(cBase);
    const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.38, 0.16), sofaMat);
    cBack.position.set(0, 0.48, 0.26);
    chair.add(cBack);
    const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.48), sofaTrimMat);
    cSeat.position.set(0, 0.36, -0.03);
    chair.add(cSeat);
  }

  // Low glass-topped coffee table in front of the sofa
  const ctPt = interiorTileToLocal(spec, 9.5, 5.76);
  const ct = new THREE.Group();
  ct.position.set(ctPt.x, 0, ctPt.z);
  group.add(ct);
  const ctFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.56), woodMat);
  ctFrame.position.y = 0.32;
  ct.add(ctFrame);
  const ctGlass = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.024, 0.44), glassMat);
  ctGlass.position.y = 0.362;
  ct.add(ctGlass);
  for (const lx of [-0.50, 0.50]) {
    for (const lz of [-0.20, 0.20]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.30, 0.06), woodMat);
      leg.position.set(lx, 0.15, lz);
      ct.add(leg);
    }
  }

  // Small brochure / tea tray accent on the west table (0,4)
  const wtPt = interiorTileToLocal(spec, 0, 4);
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.028, 0.38), woodMat);
  tray.position.set(wtPt.x, 0.734, wtPt.z);
  group.add(tray);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.22), paperMat);
  mag.position.set(wtPt.x - 0.10, 0.758, wtPt.z);
  mag.rotation.y = 0.2;
  group.add(mag);
}

function buildHouseDiningDetails(group, spec, pal, roomId) {
  const isSchool = roomId === 'viridian_school_house';
  const chairWood = isSchool ? 0x8b5a2b : pal.tableWood ?? 0x6d4c33;
  const chairCushion = isSchool ? 0x1e4d3b : 0xb91c1c;
  const chairGeo = getDiningChairGeo(chairWood, chairCushion);
  const vColMat = getStdMat(0xffffff, { roughness: 0.78, metalness: 0.04, flatShading: true, vertexColors: true });

  // 4 tucked wooden dining chairs flanking the center 2x2 table (3..4, 3..4)
  // Centered at ±0.52 tile units from the outer table tile center so seats tuck cleanly below the 0.52m apron.
  const chairXforms = [];
  for (const ty of [3, 4]) {
    const wPt = interiorTileToLocal(spec, 3 - 0.52, ty);
    chairXforms.push({ x: wPt.x, y: 0, z: wPt.z, ry: Math.PI * 0.5 });
    const ePt = interiorTileToLocal(spec, 4 + 0.52, ty);
    chairXforms.push({ x: ePt.x, y: 0, z: ePt.z, ry: -Math.PI * 0.5 });
  }
  buildInstancedLayer(group, chairGeo, vColMat, chairXforms, null, { castShadow: false });

  // Warm home table runner + teapot/teacups centerpiece on standard town houses
  if (!isSchool) {
    const cPt = interiorTileToLocal(spec, 3.5, 3.5);
    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(0.60, 0.016, S * 1.62),
      getStdMat(0xfef3c7, { roughness: 0.88, flatShading: true })
    );
    runner.position.set(cPt.x, 0.728, cPt.z);
    group.add(runner);
    const border = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.010, S * 1.68),
      getStdMat(0xb91c1c, { roughness: 0.86, flatShading: true })
    );
    border.position.set(cPt.x, 0.725, cPt.z);
    group.add(border);

    const potMat = getStdMat(0xf8fafc, { roughness: 0.55, flatShading: true });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 8), potMat);
    pot.position.set(cPt.x, 0.816, cPt.z - 0.06);
    group.add(pot);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 0.05, 8), getStdMat(0x2563eb, { roughness: 0.55, flatShading: true }));
    lid.position.set(cPt.x, 0.916, cPt.z - 0.06);
    group.add(lid);
    for (const dx of [-0.18, 0.18]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.075, 7), potMat);
      cup.position.set(cPt.x + dx, 0.774, cPt.z + 0.14);
      group.add(cup);
    }
  }
}

// ---------------------------------------------------------------------------
// Staircase & Portal Archways
// ---------------------------------------------------------------------------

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
    const amberTrim = getStdMat(0xd97706, { roughness: 0.5, metalness: 0.15, flatShading: true });
    for (let i = 0; i < steps; i++) {
      const sz = S * 0.36 - (i + 0.5) * stepD;
      const h = (i + 1) * 0.16;
      const riser = new THREE.Mesh(sharedGeo(`stUpR_${i}`, () => new THREE.BoxGeometry(S * 0.76, h, stepD * 0.96)), riserMat);
      riser.position.set(0, h * 0.5, sz);
      riser.castShadow = false;
      riser.receiveShadow = true;
      grp.add(riser);

      const nosing = new THREE.Mesh(sharedGeo('stUpNos', () => new THREE.BoxGeometry(S * 0.78, 0.035, stepD * 1.02)), treadMat);
      nosing.position.set(0, h + 0.004, sz);
      nosing.castShadow = false;
      nosing.receiveShadow = true;
      grp.add(nosing);
    }
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(sharedGeo('stUpCurb', () => new THREE.BoxGeometry(0.11, 0.66, S * 0.88)), railMat);
      curb.position.set(side * (S * 0.43), 0.33, -0.02);
      curb.castShadow = false;
      grp.add(curb);
      const post = new THREE.Mesh(sharedGeo('stUpPost', () => new THREE.BoxGeometry(0.14, 0.08, 0.14)), amberTrim);
      post.position.set(side * (S * 0.43), 0.68, -S * 0.36);
      grp.add(post);
    }
    const entryStrip = new THREE.Mesh(sharedGeo('stEntry', () => new THREE.BoxGeometry(S * 0.74, 0.022, 0.08)), amberTrim);
    entryStrip.position.set(0, 0.011, S * 0.42);
    grp.add(entryStrip);
  } else {
    const shaftFloor = new THREE.Mesh(sharedGeo('stDnBot', () => new THREE.BoxGeometry(S * 0.96, 0.06, S * 0.96)), shaftMat);
    shaftFloor.position.set(0, -0.39, 0);
    grp.add(shaftFloor);
    const shaftBack = new THREE.Mesh(sharedGeo('stDnBack', () => new THREE.BoxGeometry(S * 0.96, 0.42, 0.08)), shaftMat);
    shaftBack.position.set(0, -0.19, -S * 0.45);
    grp.add(shaftBack);
    for (const side of [-1, 1]) {
      const shaftSide = new THREE.Mesh(sharedGeo('stDnSide', () => new THREE.BoxGeometry(0.08, 0.42, S * 0.96)), shaftMat);
      shaftSide.position.set(side * (S * 0.45), -0.19, 0);
      grp.add(shaftSide);
    }
    for (let i = 0; i < steps; i++) {
      const sz = S * 0.34 - (i + 0.5) * stepD;
      const yTop = -0.055 - i * 0.075;
      const stepBody = new THREE.Mesh(sharedGeo('stDnStep', () => new THREE.BoxGeometry(S * 0.76, 0.09, stepD * 0.96)), riserMat);
      stepBody.position.set(0, yTop - 0.045, sz);
      stepBody.receiveShadow = true;
      grp.add(stepBody);

      const tread = new THREE.Mesh(sharedGeo('stDnTread', () => new THREE.BoxGeometry(S * 0.76, 0.025, stepD * 0.98)), treadMat);
      tread.position.set(0, yTop + 0.004, sz);
      tread.receiveShadow = true;
      grp.add(tread);
    }
    const trimMat = getStdMat(0x0284c7, { roughness: 0.42, metalness: 0.18, flatShading: true });
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(sharedGeo('stDnCurb', () => new THREE.BoxGeometry(0.10, 0.16, S * 0.92)), railMat);
      curb.position.set(side * (S * 0.43), 0.08, -0.02);
      grp.add(curb);
    }
    const bar = new THREE.Mesh(sharedGeo('stDnBar', () => new THREE.BoxGeometry(S * 0.72, 0.026, 0.09)), trimMat);
    bar.position.set(0, 0.013, S * 0.43);
    grp.add(bar);
  }
  return grp;
}

function buildPortalArchway(parentGroup, spec, style, span) {
  const { minX, maxX, minY, maxY, dx, dy } = span;
  const cx = ((minX + maxX) * 0.5 + 0.5) * S - spec.w * S * 0.5;
  const cz = ((minY + maxY) * 0.5 + 0.5) * S - spec.h * S * 0.5;
  const spanCount = dx === 0 ? maxX - minX + 1 : maxY - minY + 1;
  const spanW = spanCount * S;

  let yaw = 0;
  if (dy === -1) yaw = Math.PI;
  else if (dx === 1) yaw = Math.PI * 0.5;
  else if (dx === -1) yaw = -Math.PI * 0.5;

  const grp = new THREE.Group();
  grp.position.set(cx, 0, cz);
  grp.rotation.y = yaw;
  parentGroup.add(grp);

  const archZ = -S * 0.43;
  const pillarHalfX = Math.max(0.46, spanW * 0.5 - 0.11);

  if (style.tileset === 'FOREST' && !span.isCabinDoor) {
    const postMat = getStdMat(0x5c2d0c, { roughness: 0.86, metalness: 0.03, flatShading: true });
    const beamMat = getStdMat(0x78350f, { roughness: 0.84, metalness: 0.03, flatShading: true });
    const signMat = getStdMat(0xfef3c7, { roughness: 0.74, metalness: 0.02, flatShading: true });
    const accentMat = getStdMat(0x16803d, { roughness: 0.76, metalness: 0.03, flatShading: true });

    // South-edge cutaway timber bollards so elevated 3/4 camera view stays unobstructed
    if (dy === -1) {
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(sharedGeo('archSafariBollard', () => new THREE.CylinderGeometry(0.14, 0.17, 0.84, 6)), postMat);
        post.position.set(side * pillarHalfX, 0.42, archZ);
        post.castShadow = false;
        grp.add(post);
        const cap = new THREE.Mesh(sharedGeo('archSafariCap', () => new THREE.BoxGeometry(0.32, 0.10, 0.32)), signMat);
        cap.position.set(side * pillarHalfX, 0.86, archZ);
        grp.add(cap);
      }
      return;
    }

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(sharedGeo('archForestPost', () => new THREE.CylinderGeometry(0.14, 0.18, 2.25, 6)), postMat);
      post.position.set(side * pillarHalfX, 1.125, archZ);
      post.castShadow = true;
      grp.add(post);
      const brace = new THREE.Mesh(sharedGeo('archSafariBrace', () => new THREE.BoxGeometry(0.14, 0.32, 0.28)), accentMat);
      brace.position.set(side * pillarHalfX, 2.04, archZ);
      grp.add(brace);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(pillarHalfX * 2 + 0.48, 0.24, 0.26), beamMat);
    lintel.position.set(0, 2.18, archZ);
    lintel.castShadow = true;
    grp.add(lintel);
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(pillarHalfX * 2 + 0.62, 0.10, 0.36), accentMat);
    roofTrim.position.set(0, 2.34, archZ);
    grp.add(roofTrim);
    const plaque = new THREE.Mesh(sharedGeo('archForestSign', () => new THREE.BoxGeometry(0.96, 0.22, 0.06)), signMat);
    plaque.position.set(0, 2.18, archZ + 0.15);
    grp.add(plaque);
    return;
  }

  if (style.isSafariPark && span.isCabinDoor) {
    const postMat = getStdMat(0x5c3416, { roughness: 0.84, flatShading: true });
    const lintelMat = getStdMat(0x16803d, { roughness: 0.78, flatShading: true });
    const signMat = getStdMat(0xfef3c7, { roughness: 0.74, flatShading: true });
    const doorVoid = getStdMat(0x1c140d, { roughness: 0.96, flatShading: true });

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.78, 0.22), postMat);
      post.position.set(side * 0.46, 0.89, archZ);
      post.castShadow = true;
      grp.add(post);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 0.28), postMat);
    header.position.set(0, 1.72, archZ);
    grp.add(header);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 0.42), lintelMat);
    awning.position.set(0, 1.88, archZ + 0.06);
    grp.add(awning);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.06), signMat);
    sign.position.set(0, 1.72, archZ + 0.15);
    grp.add(sign);
    const recess = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.62, 0.08), doorVoid);
    recess.position.set(0, 0.81, archZ - 0.04);
    grp.add(recess);
    return;
  }

  const { pal } = style;
  const pillarW = spanCount === 1 ? 0.18 : 0.24;
  const pillarMat = getStdMat(pal.baseboard ?? pal.curb ?? 0x475569, { roughness: 0.78, metalness: 0.08, flatShading: true });
  const lintelMat = getStdMat(pal.cornice ?? pal.wallCap ?? 0x334155, { roughness: 0.74, metalness: 0.1, flatShading: true });
  const trimMat = getStdMat(pal.accent ?? 0xd97706, { roughness: 0.46, metalness: 0.22, flatShading: true });
  const totalW = pillarHalfX * 2 + pillarW + 0.14;

  // South-edge cutaway jamb bollards so elevated camera view is unobstructed
  if (dy === -1) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.05, 0.22), getStdMat(0x94a3b8, { roughness: 0.72, flatShading: true }));
    sill.position.set(0, 0.025, archZ);
    grp.add(sill);
    for (const side of [-1, 1]) {
      const bollard = new THREE.Mesh(new THREE.BoxGeometry(pillarW, 0.76, 0.22), pillarMat);
      bollard.position.set(side * pillarHalfX, 0.38, archZ);
      bollard.castShadow = false;
      grp.add(bollard);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(pillarW + 0.06, 0.10, 0.28), trimMat);
      cap.position.set(side * pillarHalfX, 0.80, archZ);
      grp.add(cap);
    }
    return;
  }

  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(pillarW, 2.04, 0.24), pillarMat);
    post.position.set(side * pillarHalfX, 1.02, archZ);
    post.castShadow = true;
    grp.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.24, 0.30), lintelMat);
  lintel.position.set(0, 1.98, archZ);
  lintel.castShadow = true;
  grp.add(lintel);

  const plaque = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.0, totalW * 0.6), 0.10, 0.06), trimMat);
  plaque.position.set(0, 1.98, archZ + 0.16);
  grp.add(plaque);

  const portalVoid = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.68, pillarHalfX * 2 - 0.16), 1.82, 0.06),
    getStdMat(0x0f172a, { roughness: 0.96, flatShading: true })
  );
  portalVoid.position.set(0, 0.91, archZ - 0.05);
  grp.add(portalVoid);
}

// ---------------------------------------------------------------------------
// Canonical Parity Key Items, Story Gifts, NPCs & Background Inspectables
// ---------------------------------------------------------------------------

const PARITY_KEY_ITEM_PICKUPS = new Set([
  'gold_teeth',
  'old_rod',
  'good_rod',
  'super_rod',
  'coin_case',
  'hm05_flash',
  'joe_finder',
  'exp_all',
]);

const SPRITE_MODEL_MAP = {
  SPRITE_SAFARI_ZONE_WORKER: '/models/npcs/safari_warden.glb',
  SPRITE_FISHING_GURU: '/models/npcs/fishing_guru.glb',
  SPRITE_SCIENTIST: '/models/npcs/scientist_joe.glb',
  SPRITE_GUARD: '/models/npcs/gate_guard.glb',
  SPRITE_GIRL: '/models/npcs/lass_joe.glb',
  SPRITE_BRUNETTE_GIRL: '/models/npcs/lass_joe.glb',
  SPRITE_LITTLE_GIRL: '/models/npcs/daisy_joe.glb',
  SPRITE_BEAUTY: '/models/npcs/erika_joe.glb',
  SPRITE_COOLTRAINER_F: '/models/npcs/cooltrainer_joe.glb',
  SPRITE_COOLTRAINER_M: '/models/npcs/cooltrainer_joe.glb',
  SPRITE_MIDDLE_AGED_WOMAN: '/models/npcs/mama_joe.glb',
  SPRITE_GRANNY: '/models/npcs/agatha_joe.glb',
  SPRITE_SILPH_WORKER_F: '/models/npcs/daisy_joe.glb',
  SPRITE_SILPH_WORKER_M: '/models/npcs/scientist_joe.glb',
  SPRITE_SILPH_PRESIDENT: '/models/npcs/mr_fuji.glb',
  SPRITE_GRAMPS: '/models/npcs/mr_fuji.glb',
  SPRITE_MIDDLE_AGED_MAN: '/models/npcs/hiker_joe.glb',
  SPRITE_BALDING_GUY: '/models/npcs/hiker_joe.glb',
  SPRITE_GAMBLER: '/models/npcs/mr_fuji.glb',
  SPRITE_FISHER: '/models/npcs/fishing_guru.glb',
  SPRITE_COOK: '/models/npcs/mart_clerk.glb',
  SPRITE_GYM_GUIDE: '/models/npcs/trainer_scout.glb',
  SPRITE_ROCKER: '/models/npcs/lt_surge_joe.glb',
  SPRITE_SAILOR: '/models/npcs/captain_joe.glb',
  SPRITE_ROCKET: '/models/npcs/rocket_grunt.glb',
  SPRITE_SUPER_NERD: '/models/npcs/super_nerd.glb',
  SPRITE_YOUNGSTER: '/models/npcs/bug_catcher.glb',
  SPRITE_LITTLE_BOY: '/models/npcs/bug_catcher.glb',
  SPRITE_GENTLEMAN: '/models/npcs/blaine_joe.glb',
  SPRITE_RED: '/models/npcs/rival.glb',
};

const SPRITE_NAME_MAP = {
  SPRITE_SAFARI_ZONE_WORKER: 'Safari Ranger Joe',
  SPRITE_FISHING_GURU: 'Fishing Guru Joe',
  SPRITE_SCIENTIST: 'Lab Aide Joe',
  SPRITE_GUARD: 'Gate Guard Joe',
  SPRITE_GIRL: 'Lass Joe',
  SPRITE_BRUNETTE_GIRL: 'Trainer Joe',
  SPRITE_LITTLE_GIRL: 'Little Girl Joe',
  SPRITE_BEAUTY: 'Beauty Joe',
  SPRITE_COOLTRAINER_F: 'Ace Trainer Joe',
  SPRITE_COOLTRAINER_M: 'Ace Trainer Joe',
  SPRITE_MIDDLE_AGED_WOMAN: 'Kind Neighbor Joe',
  SPRITE_GRANNY: 'Elder Auntie Joe',
  SPRITE_SILPH_WORKER_F: 'Researcher Joe',
  SPRITE_SILPH_WORKER_M: 'Engineer Joe',
  SPRITE_SILPH_PRESIDENT: 'Elder Joe',
  SPRITE_GRAMPS: 'Grandpa Joe',
  SPRITE_MIDDLE_AGED_MAN: 'Gentleman Joe',
  SPRITE_BALDING_GUY: 'Townsman Joe',
  SPRITE_GAMBLER: 'Veteran Joe',
  SPRITE_FISHER: 'Angler Joe',
  SPRITE_COOK: 'Chef Joe',
  SPRITE_GYM_GUIDE: 'Diner Patron Joe',
  SPRITE_ROCKER: 'Rocker Joe',
  SPRITE_SAILOR: 'Sailor Joe',
  SPRITE_ROCKET: 'Team Rocket Grunt Joe',
  SPRITE_SUPER_NERD: 'Super Nerd Joe',
  SPRITE_YOUNGSTER: 'Youngster Joe',
  SPRITE_LITTLE_BOY: 'Junior Trainer Joe',
  SPRITE_GENTLEMAN: 'Gentleman Joe',
  SPRITE_RED: 'Link Trainer Joe',
};

function getCreatureModelForObject(roomId, obj) {
  if (obj.sprite === 'SPRITE_MONSTER') {
    if (roomId === 'lavender_cubone_house') return { url: '/models/creatures/cubonejoe.glb', name: 'Cubonejoe' };
    if (roomId === 'pewter_nidoran_house') return { url: '/models/creatures/nidoranjoe.glb', name: 'Nidoranjoe' };
    return { url: '/models/creatures/nidoranjoe.glb', name: 'Monster Doll' };
  }
  if (obj.sprite === 'SPRITE_BIRD') {
    if (roomId === 'viridian_nickname_house') return { url: '/models/creatures/spearowjoe.glb', name: 'Speary (Spearowjoe)' };
    if (roomId === 'copycats_house_2f' && obj.textId.includes('DODUO')) return { url: '/models/creatures/doduojoe.glb', name: 'Doduojoe' };
    return { url: '/models/creatures/pidgeottojoe.glb', name: 'Pidgeyjoe' };
  }
  if (obj.sprite === 'SPRITE_FAIRY') {
    if (roomId === 'copycats_house_1f') return { url: '/models/creatures/chanseyjoe.glb', name: 'Chanseyjoe' };
    return { url: '/models/creatures/clefairyjoe.glb', name: 'Clefairyjoe Doll' };
  }
  return null;
}

const CANONICAL_STORY_BY_TEXT_ID = {
  TEXT_VERMILIONOLDRODHOUSE_FISHING_GURU: {
    id: 'parity_fishing_guru_old_rod',
    name: 'Fishing Guru (Vermilion)',
    modelUrl: '/models/npcs/fishing_guru.glb',
    storyFlag: 'got_old_rod',
    giftKeyItemId: 'old_rod',
    label: 'Talk to Fishing Guru (Old Rod)',
    dialogue: ["I'm the Fishing Guru! I simply looove fishing! Take this OLD ROD and reel in Magikarpjoe from any Copolla water!"],
    dialogueSuccess: ["Take this OLD ROD, {PLAYER}! Cast it beside any pond or harbor to hook water Copollamons!"],
    dialogueDone: ["How's that OLD ROD treating you, {PLAYER}? Keep casting!"],
  },
  TEXT_FUCHSIAGOODRODHOUSE_FISHING_GURU: {
    id: 'parity_fishing_guru_good_rod',
    name: 'Fishing Guru (Fuchsia)',
    modelUrl: '/models/npcs/fishing_guru.glb',
    storyFlag: 'got_good_rod',
    giftKeyItemId: 'good_rod',
    label: 'Talk to Fishing Guru (Good Rod)',
    dialogue: ["I'm the Fishing Guru's older brother! Take this GOOD ROD to hook Poliwagjoe, Goldeenjoe, and Krabbyjoe!"],
    dialogueSuccess: ["Here you go, {PLAYER}! This GOOD ROD pulls in much stronger aquatic Copollamons!"],
    dialogueDone: ["With the GOOD ROD, Copolla's lakes are yours to explore, {PLAYER}!"],
  },
  TEXT_ROUTE12SUPERRODHOUSE_FISHING_GURU: {
    id: 'parity_fishing_guru_super_rod',
    name: 'Fishing Guru (Silence Bridge)',
    modelUrl: '/models/npcs/fishing_guru.glb',
    storyFlag: 'got_super_rod',
    giftKeyItemId: 'super_rod',
    label: 'Talk to Fishing Guru (Super Rod)',
    dialogue: ["I'm the Fishing Guru on Route 12! Take my finest SUPER ROD—it reels in rare Staryujoe and Dratinijoe!"],
    dialogueSuccess: ["This SUPER ROD is yours, {PLAYER}! Try casting it in deep pools across Copolla!"],
    dialogueDone: ["Nothing beats fishing off Silence Bridge with a SUPER ROD, eh {PLAYER}?"],
  },
  TEXT_CELADONDINER_GYM_GUIDE: {
    id: 'parity_celadon_diner_coin_case',
    name: 'Diner Man Joe',
    modelUrl: '/models/npcs/hiker_joe.glb',
    storyFlag: 'got_coin_case',
    giftKeyItemId: 'coin_case',
    label: 'Talk to Diner Man (Coin Case)',
    dialogue: ["I lost my shirt at the Game Corner slots... You take my COIN CASE—maybe you'll have better luck!"],
    dialogueSuccess: ["Here's the COIN CASE, {PLAYER}! Put it in your Key Items pocket and hit the Celadon Game Corner!"],
    dialogueDone: ["Don't spend all your coins in one slot machine, {PLAYER}!"],
  },
  TEXT_MRPSYCHICSHOUSE_MR_PSYCHIC: {
    id: 'parity_mr_psychic_tm29',
    name: 'Mr. Psychic Joe',
    modelUrl: '/models/npcs/mr_fuji.glb',
    storyFlag: 'got_tm29_psychic',
    giftItemId: 'tm29_psychic',
    giftQty: 1,
    label: 'Talk to Mr. Psychic (TM29 Psychic)',
    dialogue: ["...Wait! Don't say a word! I already foresaw what you came for—here is TM29 PSYCHIC!"],
    dialogueSuccess: ["You wanted TM29 PSYCHIC, didn't you, {PLAYER}? Its telekinetic shockwaves lower the foe's Special!"],
    dialogueDone: ["...I already know you're putting TM29 PSYCHIC to great use, {PLAYER}!"],
  },
  TEXT_COPYCATSHOUSE2F_COPYCAT: {
    id: 'parity_copycat_tm31',
    name: 'Copycat Joe',
    modelUrl: '/models/npcs/copycat_joe.glb',
    requiresItemId: 'poke_doll',
    storyFlag: 'got_tm31_mimic',
    giftItemId: 'tm31_mimic',
    giftQty: 1,
    label: 'Talk to Copycat (TM31 Mimic)',
    dialogue: ["Hi! Do you like Copollamon? Oh no, I'm imitating you! Bring me a JOE DOLL from Celadon Dept. Store 4F and I'll trade you my favorite TM31 MIMIC!"],
    dialogueSuccess: ["Ooh, a JOE DOLL! Thank you, {PLAYER}! Here—take my favorite TM31 MIMIC!"],
    dialogueDone: ["\"Thanks, Copycat!\" ...Haha, I'm still mimicking you, {PLAYER}!"],
  },
  TEXT_ROUTE2GATE_OAKS_AIDE: {
    id: 'parity_route2_aide_flash',
    name: "Prof. Joe's Aide",
    modelUrl: '/models/npcs/scientist_joe.glb',
    requiresPokedexCaught: 10,
    storyFlag: 'got_hm05_flash',
    giftKeyItemId: 'hm05_flash',
    label: "Talk to Prof. Joe's Aide (HM05 Flash)",
    dialogue: ["I'm Prof. Joe's Aide! Catch at least 10 different Copollamon species in your Joedex, and I'll entrust you with HM05 FLASH!"],
    dialogueSuccess: ["You've caught 10 or more species, {PLAYER}! Here is HM05 FLASH to illuminate dark caves like Rock Tunnel!"],
    dialogueDone: ["HM05 FLASH lights up even the pitch-black caverns of Rock Tunnel, {PLAYER}!"],
  },
  TEXT_ROUTE11GATE2F_OAKS_AIDE: {
    id: 'parity_route11_aide_itemfinder',
    name: "Prof. Joe's Aide",
    modelUrl: '/models/npcs/scientist_joe.glb',
    requiresPokedexCaught: 30,
    storyFlag: 'got_itemfinder',
    giftKeyItemId: 'joe_finder',
    label: "Talk to Prof. Joe's Aide (Itemfinder)",
    dialogue: ["I'm Prof. Joe's Aide! If you've caught 30 species in your Joedex, I have an ITEMFINDER (JOE-FINDER) for you!"],
    dialogueSuccess: ["Whoa, 30+ species registered, {PLAYER}! Take this JOE-FINDER to sweep for hidden treasures!"],
    dialogueDone: ["Use that JOE-FINDER wherever you suspect buried items are hiding, {PLAYER}!"],
  },
  TEXT_ROUTE15GATE2F_OAKS_AIDE: {
    id: 'parity_route15_aide_exp_all',
    name: "Prof. Joe's Aide",
    modelUrl: '/models/npcs/scientist_joe.glb',
    requiresPokedexCaught: 50,
    storyFlag: 'got_exp_all',
    giftKeyItemId: 'exp_all',
    label: "Talk to Prof. Joe's Aide (Exp. All)",
    dialogue: ["I'm Prof. Joe's Aide! Record 50 species in your Joedex and I'll reward you with the EXP. ALL device!"],
    dialogueSuccess: ["Remarkable—50+ species caught, {PLAYER}! Here is the EXP. ALL so your entire party shares battle EXP!"],
    dialogueDone: ["Keep that EXP. ALL in your bag to train your whole squad effortlessly, {PLAYER}!"],
  },
};

function getObjectDialogue(roomId, obj, spec) {
  const tid = obj.textId || '';
  if (tid === 'TEXT_NAMERATERSHOUSE_NAME_RATER') {
    return {
      kind: 'name_rater',
      name: 'Name Rater Joe',
      modelUrl: '/models/npcs/mr_fuji.glb',
      label: 'Rate / Rename Copollamon',
      interactRadius: 2.6,
      dialogue: [
        'I am the official NAME RATER of Lavender Town!',
        'Every Copollamon you train carries a proud Joe-inspired name—want me to rate or rename one?',
      ],
    };
  }
  if (tid === 'TEXT_CERULEANBADGEHOUSE_MIDDLE_AGED_MAN') {
    return {
      name: 'Badge House Elder Joe',
      modelUrl: '/models/npcs/mr_fuji.glb',
      label: 'Talk to Badge House Elder',
      dialogue: [
        'Welcome to the Cerulean Badge House! Only trainers who respect the 8 Copolla Gym Badges truly understand Copollamon mastery.',
        'BOULDER, CASCADE, THUNDER, RAINBOW, SOUL, MARSH, VOLCANO, and EARTH—each badge unlocks greater HM prowess and obedience!',
      ],
    };
  }
  if (tid === 'TEXT_SAFARIZONEGATE_SAFARI_ZONE_WORKER1' || tid === 'TEXT_SAFARIZONEGATE_SAFARI_ZONE_WORKER2') {
    return {
      kind: 'safari_entry',
      name: 'Safari Zone Receptionist',
      modelUrl: '/models/npcs/safari_warden.glb',
      label: 'Enter Safari Zone (₽500 · 30 Balls)',
      interactRadius: 3.0,
      dialogue: [
        'Welcome to the Fuchsia SAFARI ZONE! For ₽500 you get 30 Safari Joeballs and 500 steps inside the park!',
        'Rare species like Scytherjoe, Pinsirjoe, Chanseyjoe, and Dratinijoe roam the tall grass—and watch out for the Warden’s lost Gold Teeth!',
      ],
    };
  }
  if (tid === 'TEXT_TRADECENTER_OPPONENT' || tid === 'TEXT_COLOSSEUM_OPPONENT') {
    const isTrade = roomId === 'trade_center';
    if (!isTrade) {
      // Offline Cable Club Colosseum: friendly Link opponent (Lv.50 battle, handled by main.js)
      return {
        kind: 'link_colosseum_battle',
        name: 'Colosseum Link Opponent Joe',
        modelUrl: '/models/npcs/rival.glb',
        label: 'Challenge Link Opponent (Lv.50)',
        interactRadius: 2.8,
        npcExtra: { linkLevel: 50, linkBattle: true },
        dialogue: [
          'Welcome to the Cable Club Colosseum! Every Link Battle here is fought at Lv.50 — no Copollamon is left behind!',
          'Ready to link up, {PLAYER}? Show me what your team can do!',
        ],
      };
    }
    return {
      name: 'Cable Link Partner Joe',
      modelUrl: '/models/npcs/rival.glb',
      label: 'Talk to Cable Link Partner',
      dialogue: ['The Cable Club Trade Center links trainers across Copolla! Check the link terminal on the counter to sync trades!'],
    };
  }
  if (tid.includes('VIRIDIANSCHOOLHOUSE')) {
    return {
      dialogue:
        obj.sprite === 'SPRITE_COOLTRAINER_F'
          ? ['Welcome to the Viridian Trainer School! Read the blackboard for status conditions: Paralysis, Sleep, Burn, Freeze, and Poison!']
          : ['I’m studying type matchups before taking on Brock Joe in Pewter City!'],
    };
  }
  if (tid.includes('SAFFRONGATE') || tid.match(/ROUTE[5678]GATE_GUARD/)) {
    return {
      dialogue: ['Phew, guard duty at Saffron City’s gatehouse makes me thirsty... Good thing the gates are open for {PLAYER}!'],
    };
  }
  if (tid.includes('ROUTE22GATE_GUARD')) {
    return {
      dialogue: ['Beyond this gate lies Victory Road and the Indigo Plateau! Only trainers with all 8 Copolla Gym Badges may pass!'],
    };
  }
  if (tid.includes('GUARD')) {
    return {
      dialogue: [`Keeping watch at ${spec.title}! Safe travels on the routes ahead, {PLAYER}!`],
    };
  }
  if (tid.includes('CLIPBOARD') || tid.includes('SIGN') || tid.includes('LETTER') || tid.includes('PAPER')) {
    return {
      isPropNote: true,
      name: tid.includes('LETTER') || tid.includes('PAPER') ? 'Handwritten Note' : 'Wall Clipboard',
      label: tid.includes('LETTER') || tid.includes('PAPER') ? 'Read Handwritten Note' : 'Read Clipboard',
      dialogue: [
        tid.includes('SPEARY')
          ? '"SPEARY the Spearowjoe: fast on the wing, and always hungry for berries!"'
          : tid.includes('VERMILIONPIDGEY')
          ? '"Dear Copollamon Trainer—our Pidgeyjoe is delivering airmail across Copolla!"'
          : '"All Copollamons in this house are registered and cared for with Prof. Joe’s love!"',
      ],
    };
  }
  if (tid.includes('CUBONE')) {
    return { dialogue: ['Cubonejoe: "Cu-bone! ...I miss my mother at Lavender Tower, but kind trainers keep me safe here!"'] };
  }
  if (tid.includes('NIDORAN')) {
    return { dialogue: ['Nidoranjoe: "Nido-nido!" (It perks its ears cheerfully!)'] };
  }
  if (tid.includes('SPEAROW')) {
    return { dialogue: ['Speary: "Spearow-joe!" (It flutters happily around the room!)'] };
  }
  if (tid.includes('PIDGEY')) {
    return { dialogue: ['Pidgeyjoe: "Pidgey-joe!" (It hops near the letter!)'] };
  }
  if (tid.includes('DODUO')) {
    return { dialogue: ['Doduojoe: "Giiih! Two heads are better than one at mimicking Copycat!"'] };
  }
  if (tid.includes('CHANSEY')) {
    return { dialogue: ['Chanseyjoe: "Chan-seyyy!" (It holds out a lucky egg warmly!)'] };
  }
  if (tid.includes('COPYCATSHOUSE2F_MONSTER') || tid.includes('COPYCATSHOUSE2F_BIRD') || tid.includes('COPYCATSHOUSE2F_FAIRY')) {
    return { dialogue: ['One of Copycat’s prized plush Copollamon dolls! It stares back with Prof. Joe’s serene smile.'] };
  }
  if (tid.includes('CELADONCHIEFHOUSE')) {
    return {
      dialogue:
        obj.sprite === 'SPRITE_ROCKET'
          ? ['Hey, don’t tell anyone we’re relaxing off-duty from the Celadon Game Corner!']
          : ['Celadon Mansion and the Game Corner keep this whole district buzzing!'],
    };
  }
  if (tid.includes('CELADONDINER')) {
    return {
      dialogue:
        obj.sprite === 'SPRITE_COOK'
          ? ['Order up! Fresh Magikarpjoe-free specials sizzling on the Celadon Diner grill!']
          : ['Everyone in Celadon grabs a booth here after visiting the Dept. Store!'],
    };
  }
  if (tid.includes('CELADONHOTEL')) {
    return {
      dialogue:
        obj.sprite === 'SPRITE_GRANNY'
          ? ['Welcome to Celadon Hotel! Our rooms are booked solid—even by visiting Copollaverse Studio staff!']
          : ['Nothing beats resting up at Celadon Hotel after exploring Route 7!'],
    };
  }
  if (tid.includes('FUCHSIAMEETINGROOM')) {
    return {
      dialogue: ['Safari Zone Operations Meeting: We’re reviewing rare species habitats and Warden Joe’s misplaced Gold Teeth!'],
    };
  }
  if (tid.includes('BILLSGRANDPA')) {
    return {
      dialogue:
        obj.sprite === 'SPRITE_GAMBLER'
          ? ['My grandson BILL is that famous Joemaniac up by Cerulean Cape! He even invented the PC Storage System!']
          : ['Have you visited Bill’s Sea Cottage north of Cerulean City?'],
    };
  }
  if (tid.includes('RESTHOUSE')) {
    return { dialogue: ['Take a breather at the Safari Zone Rest House! Catching rare Copollamons takes patience and Safari Joeballs!'] };
  }
  if (tid.includes('DIGLETTSCAVE')) {
    return { dialogue: ['Diglettjoe’s Cave connects Route 2 near Pewter straight to Route 11 east of Vermilion—watch out for high-level Dugtriojoe!'] };
  }
  if (tid.includes('UNDERGROUNDPATH')) {
    return { dialogue: ['These stairs lead down into the Underground Path tunnel bypassing Saffron City!'] };
  }
  if (tid.includes('TRADE_HOUSE') || tid.includes('TRADEHOUSE')) {
    return { dialogue: ['Trainers come here hoping to trade Copollamons—traded partners even grow faster in battle!'] };
  }
  return {
    dialogue: [`Welcome to ${spec.title || roomId}, {PLAYER}! Enjoy your adventure across Copolla!`],
  };
}

function getBgEventInfo(roomId, bg) {
  const tid = bg.textId || '';
  if (tid.includes('BINOCULARS')) {
    const isLeft = tid.includes('LEFT');
    const vista =
      roomId === 'route11_gate_2f'
        ? isLeft
          ? 'Looking through the binoculars... You spot Snorlaxjoe snoozing out on Route 12!'
          : 'Looking through the binoculars... You see ships gliding out of Vermilion Harbor!'
        : roomId === 'route12_gate_2f'
        ? 'Looking through the binoculars... You see Silence Bridge stretching southward over the waves!'
        : roomId === 'route15_gate_2f'
        ? 'Looking through the binoculars... You spot a distant island shimmering on the southern horizon!'
        : roomId === 'route16_gate_2f'
        ? 'Looking through the binoculars... You see Cycling Road sloping steeply down toward Fuchsia City!'
        : 'Looking through the binoculars... You see Fuchsia City and the Safari Zone canopy to the north!';
    return { name: 'Observation Binoculars', label: 'Look through Binoculars', dialogue: [vista] };
  }
  if (tid.includes('SNES')) {
    return {
      name: 'Super NES',
      label: 'Inspect Retro Console',
      dialogue: ['Copycat is playing a Super NES game! A Mario-style racer zooms across the CRT screen!'],
    };
  }
  if (tid.includes('PC')) {
    return {
      name: "Copycat's PC",
      label: "Inspect Copycat's PC",
      dialogue: ['Copycat’s PC is logged into a Joedex fan forum full of Copollamon doll collector notes!'],
    };
  }
  if (tid.includes('REST_HOUSE_SIGN')) {
    return {
      name: 'Rest House Sign',
      label: 'Read Rest House Sign',
      dialogue: ['SAFARI ZONE REST HOUSE — Step inside to catch your breath between expeditions!'],
    };
  }
  if (tid.includes('FIND_WARDENS_TEETH_SIGN')) {
    return {
      name: 'Safari Notice',
      label: 'Read Safari Notice',
      dialogue: ['LOST & FOUND: Safari Warden Joe dropped his GOLD TEETH somewhere in Area 3 (West)!'],
    };
  }
  if (tid.includes('TRAINER_TIPS')) {
    return {
      name: 'Trainer Tips Sign',
      label: 'Read Trainer Tips',
      dialogue: ['TRAINER TIPS! Rare Copolla Copollamons lurk deep in the tall grass—stock up on Ultra Joeballs!'],
    };
  }
  return {
    name: 'Safari Zone Sign',
    label: 'Read Signpost',
    dialogue: [`${bg.textId.replace(/^TEXT_/, '').replace(/_/g, ' ')} — Check your map to navigate the Safari Zone sectors!`],
  };
}

// ---------------------------------------------------------------------------
// Entity & Item Population
// ---------------------------------------------------------------------------

function populateParityEntities(interiors, room, spec, tiles) {
  const { w, h } = room.tileGrid;

  // 1. Canonical spec.items (including Safari Zone gold_teeth as giftKeyItemId)
  for (const item of spec.items || []) {
    const pt = findNearestWalkable(tiles, w, h, item.x, item.y, 2);
    const p = interiorTileToLocal(spec, pt.x, pt.y);

    if (PARITY_KEY_ITEM_PICKUPS.has(item.itemId)) {
      const itemMeta = ITEMS[item.itemId];
      const resolvedName = itemMeta?.name || item.itemId.replace(/_/g, ' ').toUpperCase();
      const storyFlag = item.itemId === 'gold_teeth' ? 'got_gold_teeth' : `${item.id}_taken`;
      const isTaken = () =>
        Boolean(interiors.state.storyFlags.has(storyFlag) || interiors._hasKeyItem?.(item.itemId));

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

      interiors._dynamicSyncCallbacks.push(() => {
        orbGrp.visible = !isTaken();
      });

      const npcData = {
        id: item.id,
        name: resolvedName,
        storyFlag,
        giftKeyItemId: item.itemId,
        dialogueSuccess: [
          item.itemId === 'gold_teeth'
            ? `{PLAYER} found the Safari Warden's GOLD TEETH! Return them to his house in Fuchsia City for HM04 Strength!`
            : `{PLAYER} found the ${resolvedName}! Put it in the Key Items pocket!`,
        ],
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

    interiors._addInteriorItemOrb(room, {
      id: item.id,
      storyFlag: item.id,
      itemId: item.itemId,
      qty: 1,
      x: p.x,
      z: p.z,
    });
  }

  // 1b. In-game NPC trades belonging to parity rooms
  const roomTrades = POKERED_IN_GAME_TRADES.filter((t) => t.roomId === room.id);
  const tradeCoordSet = new Set(roomTrades.map((t) => `${t.tx},${t.ty}`));
  for (const trade of roomTrades) {
    const pt = findNearestWalkable(tiles, w, h, trade.tx, trade.ty, 2);
    const p = interiorTileToLocal(spec, pt.x, pt.y);
    interiors._addNpcEntity(room, {
      id: trade.id,
      kind: 'npc_trade',
      trade,
      x: p.x,
      z: p.z,
      yaw: pickOpenAdjacentYaw(tiles, w, h, pt.x, pt.y, 0),
      interactRadius: 2.5,
      label: `Trade ${trade.wantName} for ${trade.giveName} (${trade.nickname})`,
      npc: {
        id: trade.id,
        name: trade.npcName,
        modelUrl: trade.modelUrl || '/models/npcs/trainer_scout.glb',
        dialogue: [trade.dialogue?.prompt || `Want to trade ${trade.wantName} for ${trade.giveName}?`],
      },
    });
  }

  // 2. Canonical objectEvents (story gift NPCs, creatures/dolls, clipboard notes, grounded citizens)
  (spec.objectEvents || []).forEach((obj, i) => {
    if (obj.sprite === 'SPRITE_POKE_BALL' || obj.itemId) return;
    if (tradeCoordSet.has(`${obj.x},${obj.y}`)) return;

    const canonicalGift = CANONICAL_STORY_BY_TEXT_ID[obj.textId];
    if (canonicalGift) {
      const pt = findNearestWalkable(tiles, w, h, obj.x, obj.y, 2);
      const p = interiorTileToLocal(spec, pt.x, pt.y);
      const yaw = obj.dir && obj.dir !== 'NONE' ? dirStrToYaw(obj.dir) : pickOpenAdjacentYaw(tiles, w, h, pt.x, pt.y, 0);
      interiors._addStoryNpc(room, {
        ...canonicalGift,
        x: p.x,
        z: p.z,
        yaw,
        interactRadius: 2.5,
      });
      return;
    }

    const info = getObjectDialogue(room.id, obj, spec);
    if (info.isPropNote) {
      const p = interiorTileToLocal(spec, obj.x, obj.y);
      room.entities.push({
        id: `${room.id}_note_${i}`,
        kind: 'npc',
        x: p.x,
        z: p.z,
        interactRadius: 2.0,
        label: info.label,
        npc: { id: obj.textId || `${room.id}_note_${i}`, name: info.name, dialogue: info.dialogue },
      });
      return;
    }

    const creature = getCreatureModelForObject(room.id, obj);
    if (creature) {
      const pt = findNearestWalkable(tiles, w, h, obj.x, obj.y, 2);
      const p = interiorTileToLocal(spec, pt.x, pt.y);
      const yaw = obj.dir && obj.dir !== 'NONE' ? dirStrToYaw(obj.dir) : 0;
      const ent = {
        id: `${room.id}_mon_${i}`,
        kind: 'npc',
        x: p.x,
        z: p.z,
        yaw,
        interactRadius: 2.2,
        label: `Talk to ${creature.name}`,
        npc: {
          id: obj.textId || `${room.id}_mon_${i}`,
          name: creature.name,
          modelUrl: creature.url,
          dialogue: info.dialogue,
        },
      };
      room.circles.push({ x: p.x, z: p.z, radius: 0.42 });
      room.entities.push(ent);
      const prom = instantiateModel(creature.url, {
        targetHeight: 0.78,
        fallbackColor: 0xf59e0b,
      }).then((inst) => {
        ent.inst = inst;
        inst.root.position.set(p.x, 0, p.z);
        inst.root.rotation.y = yaw;
        inst.play('Idle');
        room.group.add(inst.root);
      });
      room._pendingModels.push(prom);
      return;
    }

    const pt = findNearestWalkable(tiles, w, h, obj.x, obj.y, 2);
    const p = interiorTileToLocal(spec, pt.x, pt.y);
    const yaw = obj.dir && obj.dir !== 'NONE' ? dirStrToYaw(obj.dir) : pickOpenAdjacentYaw(tiles, w, h, pt.x, pt.y, 0);
    const modelUrl = info.modelUrl || SPRITE_MODEL_MAP[obj.sprite] || '/models/npcs/trainer_scout.glb';
    const npcName = info.name || SPRITE_NAME_MAP[obj.sprite] || 'Copolla Resident Joe';

    interiors._addNpcEntity(room, {
      id: `${room.id}_npc_${i}`,
      kind: info.kind || 'npc',
      x: p.x,
      z: p.z,
      yaw,
      interactRadius: info.interactRadius || 2.4,
      label: info.label || `Talk to ${npcName}`,
      npc: {
        id: obj.textId || `${room.id}_npc_${i}`,
        name: npcName,
        modelUrl,
        dialogue: info.dialogue,
        ...(info.npcExtra || {}),
      },
    });
  });

  // 2b. Offline Cable Club: Blue Version Link Trade Terminal on the Trade Center counter
  if (room.id === 'trade_center') {
    const tp = interiorTileToLocal(spec, 4.5, 4);
    const term = new THREE.Group();
    term.position.set(tp.x, 0.94, tp.z);
    const blueMat = getStdMat(0x1d4ed8, { roughness: 0.45, metalness: 0.25, flatShading: true });
    const slateMat = getStdMat(0x1e293b, { roughness: 0.6, metalness: 0.2, flatShading: true });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.5), slateMat);
    base.position.y = 0.04;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.36, 0.38), blueMat);
    body.position.y = 0.26;
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.05), slateMat);
    screenFrame.position.set(0, 0.52, 0.02);
    screenFrame.rotation.x = -0.45;
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.26, 0.03),
      getEmissiveMat(0x38bdf8, 0x38bdf8, 0.85, { roughness: 0.25, flatShading: true })
    );
    screen.position.set(0, 0.525, 0.048);
    screen.rotation.x = -0.45;
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.08, 0.04),
      getEmissiveMat(0x2563eb, 0x60a5fa, 0.9, { roughness: 0.3, flatShading: true })
    );
    badge.position.set(0, 0.3, 0.2);
    const parts = [base, body, screenFrame, screen, badge];
    for (const sx of [-1, 1]) {
      const port = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 6), slateMat);
      port.rotation.z = Math.PI / 2;
      port.position.set(sx * 0.45, 0.2, 0);
      parts.push(port);
    }
    const cable = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.025, 5, 10, Math.PI),
      getStdMat(0x94a3b8, { roughness: 0.5, flatShading: true })
    );
    cable.position.set(0, 0.14, -0.02);
    cable.rotation.set(Math.PI, 0, 0);
    parts.push(cable);
    for (const m of parts) {
      m.castShadow = false;
      m.receiveShadow = true;
      term.add(m);
    }
    room.group.add(term);
    room._dynamicObjects?.push(term);
    room._heroSwaps = { ...(room._heroSwaps || {}), link_terminal: term };
    room.entities.push({
      id: 'trade_center_link_terminal',
      kind: 'link_trade_terminal',
      x: tp.x,
      z: tp.z,
      interactRadius: 2.8,
      label: 'Link Trade Terminal',
      npc: {
        id: 'trade_center_link_terminal',
        name: 'Link Trade Terminal',
        dialogue: [
          'LINK TERMINAL — ALL-JOE CABLE CLUB. Offline Cable Club trade ready: pick a Copollamon to swap with a visiting partner trainer.',
        ],
      },
    });
  }

  // 3. Vermilion Dock: Sailor NPC + Iconic East Pier Pickup Truck
  if (room.id === 'vermilion_dock') {
    const sailorPt = interiorTileToLocal(spec, 16, 1);
    interiors._addNpcEntity(room, {
      id: 'vermilion_dock_sailor',
      kind: 'npc',
      x: sailorPt.x,
      z: sailorPt.z,
      yaw: -Math.PI * 0.5,
      interactRadius: 2.4,
      label: 'Talk to Dock Sailor Joe',
      npc: {
        id: 'vermilion_dock_sailor',
        name: 'Harbor Sailor Joe',
        modelUrl: '/models/npcs/sailor_joe.glb',
        dialogue: [
          'Ahoy, {PLAYER}! The S.S. ANNE is moored right at the central gangplank—show your S.S. TICKET to board!',
          'Wait... see that red pickup truck parked over on the east pier? Sailors have been arguing about what’s under it for 30 years!',
        ],
      },
    });

    const truckPt = interiorTileToLocal(spec, 20.5, 0);
    room.entities.push({
      id: 'vermilion_dock_truck',
      kind: 'npc',
      x: truckPt.x,
      z: truckPt.z,
      interactRadius: 2.4,
      label: 'Inspect Mysterious Pickup Truck',
      npc: {
        id: 'vermilion_dock_truck',
        name: 'Mysterious Pickup Truck',
        dialogue: [
          'A rugged red pickup truck parked quietly on the east pier of Vermilion Harbor...',
          'You peer underneath with all your might... No Mewjoe hiding under the chassis—just a shiny bumper sticker that says "I ♥ PROF. JOE"!',
        ],
      },
    });
  }

  // 4. Canonical bgEvents (Binoculars, Copycat's SNES/PC, Safari Signposts)
  for (const bg of spec.bgEvents || []) {
    const info = getBgEventInfo(room.id, bg);
    const p = interiorTileToLocal(spec, bg.x, bg.y);
    room.entities.push({
      id: `${room.id}_bg_${bg.x}_${bg.y}`,
      kind: 'npc',
      x: p.x,
      z: p.z,
      interactRadius: 2.1,
      label: info.label,
      npc: { id: bg.textId, name: info.name, dialogue: info.dialogue },
    });
  }
}

// ---------------------------------------------------------------------------
// Main Entry: buildExactPokeredParityRoom
// ---------------------------------------------------------------------------

export function buildExactPokeredParityRoom(interiors, roomId, idx, spec) {
  const offsetX = idx * interiors._roomSpacingX;
  const halfW = spec.w * S * 0.5;
  const halfD = spec.h * S * 0.5;
  const style = getParityStyle(spec, roomId);
  const { pal, mats } = style;
  const tiles = new Uint8Array(decodeParityTiles(roomId));

  // Architectural wall theme (procedural textured walls + wall-detail fixtures).
  // Forest trees, Cavern cliffs/spires and the Vermilion dock seawall are left untouched.
  const wallTheme = getWallThemeConfig(roomId, spec.tileset, spec.complex);
  const wallTextured =
    !wallTheme.skip && spec.tileset !== 'FOREST' && spec.tileset !== 'CAVERN' && spec.tileset !== 'SHIP_PORT' && roomId !== 'vermilion_dock';
  const wallMats = wallTextured
    ? {
        wall: getWallSurfaceMaterial(wallTheme.textureStyle, wallTheme.wallColor, { repeat: [1, 2] }),
        wallDeep: getStdMat(wallTheme.wallDeepColor, { roughness: 0.94, metalness: 0.02, flatShading: true }),
        baseboard: getStdMat(wallTheme.baseboardColor, { roughness: 0.78, metalness: 0.06, flatShading: true }),
        wainscot: getStdMat(wallTheme.wainscotColor, { roughness: 0.8, metalness: 0.04, flatShading: true }),
        cornice: getStdMat(wallTheme.corniceColor, { roughness: 0.76, metalness: 0.08, flatShading: true }),
      }
    : mats;

  const grp = new THREE.Group();
  grp.name = `Room_${roomId}`;
  grp.position.set(offsetX, interiors._stageY, 0);
  grp.visible = false;
  interiors.group.add(grp);

  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(spec.w * S + 3.6, 0.3, spec.h * S + 3.6),
    getStdMat(pal.skirt ?? 0x1e293b, { roughness: 0.95, metalness: 0.02, flatShading: true })
  );
  skirt.position.set(0, -0.57, 0);
  skirt.receiveShadow = false;
  grp.add(skirt);

  const warpByCoord = new Map();
  const warpCoordSet = new Set();
  for (const w of spec.warps || []) {
    const wk = `${w.x},${w.y}`;
    warpByCoord.set(wk, w);
    warpCoordSet.add(wk);
  }

  const isForest = spec.tileset === 'FOREST';
  const isSafariPark = Boolean(style.isSafariPark);
  const isCavern = spec.tileset === 'CAVERN';
  const isShipPort = spec.tileset === 'SHIP_PORT';

  // Detect Safari Zone Rest House / Secret House cabin footprints + signs inside FOREST
  const restCabinWallSet = new Set();
  const safariSignTileSet = new Set();
  if (isForest) {
    for (const w of spec.warps || []) {
      if (w.warpTo && (w.warpTo.includes('rest_house') || w.warpTo === 'safari_secret_house')) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 2; dx++) {
            const cx = w.x + dx;
            const cy = w.y + dy;
            if (tileAt(tiles, spec.w, spec.h, cx, cy) === PARITY_TILES.WALL) {
              restCabinWallSet.add(`${cx},${cy}`);
            }
          }
        }
      }
    }
    for (const bg of spec.bgEvents || []) {
      if (tileAt(tiles, spec.w, spec.h, bg.x, bg.y) === PARITY_TILES.WALL) {
        safariSignTileSet.add(`${bg.x},${bg.y}`);
        restCabinWallSet.delete(`${bg.x},${bg.y}`);
      }
    }
  }

  // Detect special prop coords so we don't double-render default props underneath landmarks
  const skipPropCoord = new Set();
  if (isShipPort) {
    skipPropCoord.add('20,0');
    skipPropCoord.add('21,0');
    for (let y = 3; y <= 5; y++) {
      for (let x = 10; x <= 17; x++) {
        skipPropCoord.add(`${x},${y}`);
      }
    }
  } else if (roomId === 'copycats_house_2f') {
    skipPropCoord.add('0,1');
    skipPropCoord.add('1,0');
    skipPropCoord.add('2,0');
    skipPropCoord.add('1,1');
    skipPropCoord.add('2,1');
    skipPropCoord.add('0,6');
    skipPropCoord.add('0,7');
    skipPropCoord.add('3,4');
    skipPropCoord.add('3,5');
    skipPropCoord.add('6,6');
    skipPropCoord.add('6,7');
  } else if (roomId === 'viridian_school_house') {
    skipPropCoord.add('3,0');
    skipPropCoord.add('4,0');
  }

  // Hero GLB layout (gate binoculars, link machines, ...)
  const heroPropTiles = [];
  for (let ty0 = 0; ty0 < spec.h; ty0++) {
    for (let tx0 = 0; tx0 < spec.w; tx0++) {
      if (tiles[ty0 * spec.w + tx0] === PARITY_TILES.PROP) heroPropTiles.push([tx0, ty0]);
    }
  }
  const heroLayout = getHeroLayout(roomId, heroPropTiles);
  const heroSuppressed = (tx0, ty0) => heroLayout.suppress.has(`${tx0},${ty0}`);
  const deferredHero = [];

  const binocularCoords = new Set();
  for (const bg of spec.bgEvents || []) {
    if (bg.textId?.includes('BINOCULARS')) {
      binocularCoords.add(`${bg.x},${bg.y}`);
    }
  }

  const floorXforms = [];
  const floorColors = [];
  const pathXforms = [];
  const pathCurbXforms = [];
  const wallEdgeXforms = [];
  const wallBaseboardXforms = [];
  const wallWainscotXforms = [];
  const wallCorniceXforms = [];
  const wallDeepXforms = [];
  const cutWallXforms = [];
  const cutWallCapXforms = [];
  const openCurbXforms = [];
  const openCurbCornerXforms = [];
  const isOutdoorParity =
    isForest || isSafariPark || isCavern || isShipPort || roomId === 'vermilion_dock' || roomId.endsWith('_roof');
  const wallDetailTiles = wallTextured ? new Uint8Array(tiles) : null;
  const isSouthCutawayWall = (tx, ty) => {
    if (isOutdoorParity || ty < spec.h - 2) return false;
    const n1 = tileAt(tiles, spec.w, spec.h, tx, ty - 1);
    if (!isWallOrVoid(n1) && n1 !== PARITY_TILES.WATER) return true;
    if (ty === spec.h - 1 && n1 === PARITY_TILES.WALL) {
      const n2 = tileAt(tiles, spec.w, spec.h, tx, ty - 2);
      if (!isWallOrVoid(n2) && n2 !== PARITY_TILES.WATER) return true;
    }
    return false;
  };
  const cavernPlinthXforms = [];
  const cavernSpireXforms = [];
  const forestBedXforms = [];
  const treeTrunkXforms = [];
  const treePineXforms = [];
  const treeOakXforms = [];
  const restCabinXforms = [];
  const safariSignXforms = [];
  const safariFenceXforms = [];
  const grassPadXforms = [];
  const grassTuftXforms = [];
  const waterXforms = [];
  const waterCurbXforms = [];
  const bollardXforms = [];
  const counterXforms = [];
  const guardCounterXforms = [];
  const guardBlotterXforms = [];
  const tableXforms = [];
  const shelfXforms = [];
  const plantXforms = [];
  const terminalXforms = [];
  const binocularXforms = [];
  const ledgeBodyXforms = [];
  const ledgeLipXforms = [];
  const doorMatXforms = [];
  const portalTiles = [];

  const cardinalDirs = [
    [0, -1, 0],
    [0, 1, Math.PI],
    [-1, 0, -Math.PI * 0.5],
    [1, 0, Math.PI * 0.5],
  ];

  for (let ty = 0; ty < spec.h; ty++) {
    for (let tx = 0; tx < spec.w; tx++) {
      const t = tiles[ty * spec.w + tx];
      const { x, z } = interiorTileToLocal(spec, tx, ty);
      const jitter = hash2D(tx, ty);
      const warpHere = warpCoordSet.has(`${tx},${ty}`) ? warpByCoord.get(`${tx},${ty}`) : null;
      const coordKey = `${tx},${ty}`;

      if (t === PARITY_TILES.VOID) continue;

      if (t === PARITY_TILES.WALL) {
        let adjOpen = false;
        let nearOpen = false;
        for (let oy = -2; oy <= 2 && !adjOpen; oy++) {
          for (let ox = -2; ox <= 2; ox++) {
            if (!isWallOrVoid(tileAt(tiles, spec.w, spec.h, tx + ox, ty + oy))) {
              nearOpen = true;
              if (Math.abs(ox) <= 1 && Math.abs(oy) <= 1) adjOpen = true;
            }
          }
        }

        if (isForest) {
          forestBedXforms.push({ x, y: -0.19, z });
          if (safariSignTileSet.has(coordKey)) {
            safariSignXforms.push({ x, y: 0, z, ry: 0 });
          } else if (restCabinWallSet.has(coordKey)) {
            restCabinXforms.push({ x, y: 0, z });
          } else if (
            isSafariPark &&
            tx > 0 && tx < spec.w - 1 && ty > 0 && ty < spec.h - 1 &&
            !isWallOrVoid(tileAt(tiles, spec.w, spec.h, tx, ty - 1)) &&
            !isWallOrVoid(tileAt(tiles, spec.w, spec.h, tx, ty + 1))
          ) {
            safariFenceXforms.push({ x, y: 0, z, ry: 0 });
          } else if (
            isSafariPark &&
            tx > 0 && tx < spec.w - 1 && ty > 0 && ty < spec.h - 1 &&
            !isWallOrVoid(tileAt(tiles, spec.w, spec.h, tx - 1, ty)) &&
            !isWallOrVoid(tileAt(tiles, spec.w, spec.h, tx + 1, ty))
          ) {
            safariFenceXforms.push({ x, y: 0, z, ry: Math.PI * 0.5 });
          } else {
            const isInner = !nearOpen;
            const hSc = isInner ? 1.06 + jitter * 0.28 : 0.88 + jitter * 0.30;
            const yaw = jitter * Math.PI * 2;
            const ox = (hash2D(tx + 3, ty) - 0.5) * 0.14;
            const oz = (hash2D(tx, ty + 7) - 0.5) * 0.14;
            treeTrunkXforms.push({ x: x + ox, y: 0.45 * hSc, z: z + oz, ry: yaw, sx: hSc, sy: hSc, sz: hSc });
            if (Math.floor(jitter * 10) % 3 === 0) {
              treeOakXforms.push({ x: x + ox, y: 0, z: z + oz, ry: yaw, sx: hSc, sy: hSc, sz: hSc });
            } else {
              treePineXforms.push({ x: x + ox, y: 0, z: z + oz, ry: yaw, sx: hSc, sy: hSc, sz: hSc });
            }
          }
        } else if (isCavern) {
          if (nearOpen) {
            const cliffH = 1.65 + jitter * 0.65;
            const yaw = Math.floor(jitter * 8) * (Math.PI * 0.25);
            cavernPlinthXforms.push({ x, y: -0.17, z });
            wallEdgeXforms.push({ x, y: 0, z, ry: yaw, sx: 1.05, sy: cliffH, sz: 1.05 });
            if (adjOpen && jitter > 0.44) {
              cavernSpireXforms.push({
                x: x + (jitter - 0.5) * 0.16,
                y: cliffH - 0.12,
                z: z + (hash2D(tx, ty + 13) - 0.5) * 0.16,
                ry: yaw + 0.4,
                sx: 0.9,
                sy: 0.52 + hash2D(tx + 11, ty + 5) * 0.48,
                sz: 0.9,
              });
            }
          } else {
            wallDeepXforms.push({ x, y: 0.755, z });
          }
        } else if (isShipPort) {
          // Low concrete seawall / harbor pilings so ocean view stays open
          wallEdgeXforms.push({ x, y: 0.36, z });
          wallCorniceXforms.push({ x, y: 0.76, z });
        } else if (isGuardCounterTile(roomId, tx, ty, t)) {
          const ry = getGuardCounterYaw(roomId, ty);
          floorXforms.push({ x, y: -0.21, z });
          floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
          guardCounterXforms.push({ x, y: 0, z, ry });
          const blotterTile = getGuardDeskBlotterTile(roomId);
          if (blotterTile && blotterTile.x === tx && blotterTile.y === ty) {
            guardBlotterXforms.push({ x, y: 0.95, z, ry });
          }
          if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = PARITY_TILES.VOID;
          continue;
        } else {
          if (isSouthCutawayWall(tx, ty)) {
            cutWallXforms.push({ x, y: 0.03, z });
            wallBaseboardXforms.push({ x, y: 0.10, z });
            cutWallCapXforms.push({ x, y: 0.515, z });
            if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = PARITY_TILES.VOID;
            continue;
          }
          if (nearOpen) {
            wallEdgeXforms.push({ x, y: 0.815, z });
            if (adjOpen) {
              wallBaseboardXforms.push({ x, y: 0.10, z });
              wallWainscotXforms.push({ x, y: 0.88, z });
              wallCorniceXforms.push({ x, y: 2.04, z });
            }
          } else {
            wallDeepXforms.push({ x, y: 0.82, z });
          }
        }
        continue;
      }

      // Close copycats_house_2f north wall continuously across (0..2, 0) behind the PC & desk (collision unchanged)
      if (roomId === 'copycats_house_2f' && ty === 0 && tx >= 0 && tx <= 2) {
        wallEdgeXforms.push({ x, y: 0.815, z });
        wallBaseboardXforms.push({ x, y: 0.10, z });
        wallWainscotXforms.push({ x, y: 0.88, z });
        wallCorniceXforms.push({ x, y: 2.04, z });
        if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = PARITY_TILES.WALL;
        continue;
      }

      if (!isOutdoorParity && !warpHere) {
        const openW = tileAt(tiles, spec.w, spec.h, tx - 1, ty) === PARITY_TILES.VOID;
        const openE = tileAt(tiles, spec.w, spec.h, tx + 1, ty) === PARITY_TILES.VOID;
        const openS = tileAt(tiles, spec.w, spec.h, tx, ty + 1) === PARITY_TILES.VOID;
        if (openW) openCurbXforms.push({ x: x - S * 0.5 - 0.09, y: 0.16, z, ry: Math.PI * 0.5 });
        if (openE) openCurbXforms.push({ x: x + S * 0.5 + 0.09, y: 0.16, z, ry: Math.PI * 0.5 });
        if (openS) openCurbXforms.push({ x, y: 0.16, z: z + S * 0.5 + 0.09, ry: 0 });
        if (openW && openS) openCurbCornerXforms.push({ x: x - S * 0.5 - 0.09, y: 0.16, z: z + S * 0.5 + 0.09 });
        if (openE && openS) openCurbCornerXforms.push({ x: x + S * 0.5 + 0.09, y: 0.16, z: z + S * 0.5 + 0.09 });
      }

      if (t === PARITY_TILES.WATER) {
        waterXforms.push({ x, y: -0.23, z });
        for (const [dx, dy, edgeYaw] of cardinalDirs) {
          const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
          if (nt !== PARITY_TILES.WATER && nt !== PARITY_TILES.VOID) {
            waterCurbXforms.push({ x: x + dx * S * 0.46, y: 0.015, z: z + dy * S * 0.46, ry: edgeYaw });
          }
        }
        continue;
      }

      if (t === PARITY_TILES.STAIR_DOWN) {
        const yaw = getStairTarget(spec, tx, ty, tiles);
        buildStaircaseMesh(grp, x, z, false, yaw, pal);
        continue;
      }

      // Base floor / path slab
      if (t === PARITY_TILES.PATH) {
        pathXforms.push({ x, y: -0.208, z });
        if (isForest || isCavern) {
          for (const [dx, dy, edgeYaw] of cardinalDirs) {
            const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
            if (nt === PARITY_TILES.FLOOR || nt === PARITY_TILES.TALL_GRASS) {
              pathCurbXforms.push({ x: x + dx * S * 0.46, y: 0.006, z: z + dy * S * 0.46, ry: edgeYaw });
            }
          }
        }
      } else {
        floorXforms.push({ x, y: -0.21, z });
        floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
      }

      // Harbor pier bollards along concrete edges bordering ocean water in vermilion_dock
      if (isShipPort && t === PARITY_TILES.FLOOR) {
        if (ty === 1 && tileAt(tiles, spec.w, spec.h, tx, ty + 1) === PARITY_TILES.WATER && tx % 2 === 0 && tx !== 14) {
          bollardXforms.push({ x, y: 0, z: z + S * 0.36 });
        } else if (tx === 26 && tileAt(tiles, spec.w, spec.h, tx - 1, ty) === PARITY_TILES.WATER && ty % 3 === 0) {
          bollardXforms.push({ x: x - S * 0.36, y: 0, z });
        }
      }

      if (t === PARITY_TILES.TALL_GRASS) {
        grassPadXforms.push({ x, y: 0.012, z });
        grassTuftXforms.push({
          x,
          y: 0.01,
          z,
          ry: jitter * Math.PI * 2,
          sx: isSafariPark ? 1.00 + jitter * 0.16 : 0.94 + jitter * 0.14,
          sy: isSafariPark ? 0.98 + jitter * 0.30 : 0.88 + jitter * 0.28,
          sz: isSafariPark ? 1.00 + jitter * 0.16 : 0.94 + jitter * 0.14,
        });
      } else if (t === PARITY_TILES.STAIR_UP) {
        const yaw = getStairTarget(spec, tx, ty, tiles);
        buildStaircaseMesh(grp, x, z, true, yaw, pal);
      } else if (t === PARITY_TILES.DOOR) {
        if (warpCoordSet.has(coordKey)) {
          doorMatXforms.push({ x, y: 0.014, z });
          const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty, roomId);
          const isCabinDoor =
            isForest &&
            Boolean(warpHere.warpTo && (warpHere.warpTo.includes('rest_house') || warpHere.warpTo === 'safari_secret_house'));
          portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isCabinDoor });
        } else {
          // Non-warp DOOR tile: render clean runner if part of a PATH corridor (e.g. route22_gate), else flush floor
          const adjPath =
            tileAt(tiles, spec.w, spec.h, tx - 1, ty) === PARITY_TILES.PATH ||
            tileAt(tiles, spec.w, spec.h, tx + 1, ty) === PARITY_TILES.PATH ||
            tileAt(tiles, spec.w, spec.h, tx, ty - 1) === PARITY_TILES.DOOR ||
            tileAt(tiles, spec.w, spec.h, tx, ty + 1) === PARITY_TILES.DOOR;
          if (adjPath && roomId === 'route22_gate') {
            pathXforms.push({ x, y: -0.204, z });
          }
        }
      } else if (t === PARITY_TILES.LEDGE_DOWN) {
        ledgeBodyXforms.push({ x, y: 0.08, z: z + S * 0.36 });
        ledgeLipXforms.push({ x, y: 0.19, z: z + S * 0.39 });
      } else if (t === PARITY_TILES.COUNTER) {
        const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
        if (!heroSuppressed(tx, ty)) counterXforms.push({ x, y: 0, z, ry: yaw });
      } else if (t === PARITY_TILES.TABLE) {
        if (!skipPropCoord.has(coordKey) && !heroSuppressed(tx, ty)) tableXforms.push({ x, y: 0, z });
      } else if (t === PARITY_TILES.SHELF) {
        const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
        if (!skipPropCoord.has(coordKey) && !heroSuppressed(tx, ty)) shelfXforms.push({ x, y: 0, z, ry: yaw });
      } else if (t === PARITY_TILES.PROP && !skipPropCoord.has(coordKey) && !heroSuppressed(tx, ty)) {
        if (binocularCoords.has(coordKey)) {
          binocularXforms.push({ x, y: 0, z, ry: 0 });
        } else {
          const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
          const isConsole =
            spec.tileset === 'CLUB' ||
            spec.tileset === 'LAB' ||
            (spec.tileset === 'GATE' && ty <= 1) ||
            (roomId === 'copycats_house_2f' && ty === 0);
          if (isConsole) {
            terminalXforms.push({ x, y: 0, z, ry: yaw });
          } else {
            plantXforms.push({ x, y: 0, z, ry: yaw });
          }
        }
      }

      if (warpHere && (t === PARITY_TILES.PATH || t === PARITY_TILES.FLOOR)) {
        doorMatXforms.push({ x, y: 0.014, z });
        const skipCustomPortal = roomId === 'vermilion_dock' && tx === 14 && ty === 2;
        if ((!isForest || isSafariPark) && !skipCustomPortal) {
          const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty, roomId);
          portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isCabinDoor: false });
        }
      }
    }
  }

  // Group contiguous portal tiles into clean archways
  const portalUsed = new Set();
  for (const pt of portalTiles) {
    const key = `${pt.tx},${pt.ty}`;
    if (portalUsed.has(key)) continue;
    portalUsed.add(key);
    let minX = pt.tx;
    let maxX = pt.tx;
    let minY = pt.ty;
    let maxY = pt.ty;
    if (pt.dx === 0) {
      for (let c = pt.tx - 1; portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.ty === pt.ty && o.tx === c && o.dx === pt.dx && o.dy === pt.dy); c--) {
        portalUsed.add(`${c},${pt.ty}`);
        minX = c;
      }
      for (let c = pt.tx + 1; portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.ty === pt.ty && o.tx === c && o.dx === pt.dx && o.dy === pt.dy); c++) {
        portalUsed.add(`${c},${pt.ty}`);
        maxX = c;
      }
    } else {
      for (let c = pt.ty - 1; portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.tx === pt.tx && o.ty === c && o.dx === pt.dx && o.dy === pt.dy); c--) {
        portalUsed.add(`${pt.tx},${c}`);
        minY = c;
      }
      for (let c = pt.ty + 1; portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.tx === pt.tx && o.ty === c && o.dx === pt.dx && o.dy === pt.dy); c++) {
        portalUsed.add(`${pt.tx},${c}`);
        maxY = c;
      }
    }
    buildPortalArchway(grp, spec, style, { minX, maxX, minY, maxY, dx: pt.dx, dy: pt.dy, isCabinDoor: pt.isCabinDoor });
  }

  // Batched InstancedMesh Layers
  buildInstancedLayer(grp, sharedGeo('tileFloor', () => new THREE.BoxGeometry(S * 1.002, 0.42, S * 1.002)), mats.floor, floorXforms, floorColors);
  buildInstancedLayer(grp, sharedGeo('tilePath', () => new THREE.BoxGeometry(S * 1.002, 0.424, S * 1.002)), mats.path, pathXforms);
  if (pathCurbXforms.length && mats.pathCurb) {
    buildInstancedLayer(grp, sharedGeo('pathCurb', () => new THREE.BoxGeometry(S * 1.04, 0.014, 0.11)), mats.pathCurb, pathCurbXforms);
  }

  if (isForest) {
    buildInstancedLayer(grp, sharedGeo('forestBed', () => new THREE.BoxGeometry(S * 1.004, 0.46, S * 1.004)), mats.forestBed, forestBedXforms);
    buildInstancedLayer(grp, sharedGeo('treeTrunk', () => new THREE.CylinderGeometry(0.18, 0.25, 0.90, 6)), getStdMat(pal.treeTrunk, { roughness: 0.88, flatShading: true }), treeTrunkXforms, null, { castShadow: true });
    buildInstancedLayer(grp, getPineCrownGeo(), getStdMat(0xffffff, { roughness: 0.82, flatShading: true, vertexColors: true }), treePineXforms, null, { castShadow: true });
    buildInstancedLayer(grp, getOakCrownGeo(), getStdMat(0xffffff, { roughness: 0.84, flatShading: true, vertexColors: true }), treeOakXforms, null, { castShadow: true });
    buildInstancedLayer(grp, getRestCabinWallGeo(), getStdMat(0xffffff, { roughness: 0.82, flatShading: true, vertexColors: true }), restCabinXforms, null, { castShadow: true });
    buildInstancedLayer(grp, getSafariSignGeo(), getStdMat(0xffffff, { roughness: 0.78, flatShading: true, vertexColors: true }), safariSignXforms, null, { castShadow: true });
    buildInstancedLayer(grp, getSafariFenceGeo(), getStdMat(0xffffff, { roughness: 0.82, flatShading: true, vertexColors: true }), safariFenceXforms, null, { castShadow: true });
  } else if (isCavern) {
    buildInstancedLayer(grp, sharedGeo('cavPlinth', () => new THREE.BoxGeometry(S * 1.004, 0.50, S * 1.004)), getStdMat(pal.curb, { roughness: 0.92, flatShading: true }), cavernPlinthXforms);
    buildInstancedLayer(grp, sharedGeo('cavCliff', () => buildFacetedRockGeo(0.56, 0.78, 1.0, 7, 2, 0.16, 0.07, 13)), mats.wall, wallEdgeXforms, null, { castShadow: true });
    buildInstancedLayer(grp, sharedGeo('cavSpire', () => buildFacetedRockGeo(0.10, 0.44, 1.0, 6, 1, 0.18, 0.06, 47)), getStdMat(pal.wallCap, { roughness: 0.9, flatShading: true }), cavernSpireXforms, null, { castShadow: true });
    buildInstancedLayer(grp, sharedGeo('cavDeep', () => new THREE.BoxGeometry(S * 1.005, 2.35, S * 1.005)), mats.wallDeep, wallDeepXforms, null, { receiveShadow: false });
  } else if (isShipPort) {
    buildInstancedLayer(grp, sharedGeo('seawall', () => new THREE.BoxGeometry(S * 1.002, 0.72, S * 1.002)), mats.wall, wallEdgeXforms, null, { castShadow: true });
    buildInstancedLayer(grp, sharedGeo('seawallCap', () => new THREE.BoxGeometry(S * 1.03, 0.10, S * 1.03)), mats.cornice, wallCorniceXforms);
    buildInstancedLayer(grp, getPierBollardGeo(), getStdMat(0xffffff, { roughness: 0.65, metalness: 0.18, flatShading: true, vertexColors: true }), bollardXforms, null, { castShadow: false });
  } else {
    buildInstancedLayer(grp, sharedGeo('wallEdge', () => new THREE.BoxGeometry(S * 1.002, 2.47, S * 1.002)), wallMats.wall, wallEdgeXforms, null, { castShadow: true });
    buildInstancedLayer(grp, sharedGeo('wallBase', () => new THREE.BoxGeometry(S * 1.022, 0.20, S * 1.022)), wallMats.baseboard, wallBaseboardXforms);
    buildInstancedLayer(grp, sharedGeo('wallWain', () => new THREE.BoxGeometry(S * 1.018, 0.08, S * 1.018)), wallMats.wainscot, wallWainscotXforms);
    buildInstancedLayer(grp, sharedGeo('wallCornice', () => new THREE.BoxGeometry(S * 1.036, 0.12, S * 1.036)), wallMats.cornice, wallCorniceXforms, null, { castShadow: false });
    buildInstancedLayer(grp, sharedGeo('wallDeep', () => new THREE.BoxGeometry(S * 1.004, 2.48, S * 1.004)), wallMats.wallDeep, wallDeepXforms, null, { receiveShadow: false });
    if (cutWallXforms.length) {
      buildInstancedLayer(grp, sharedGeo('cutWall', () => new THREE.BoxGeometry(S * 1.002, 0.90, S * 1.002)), wallMats.wainscot, cutWallXforms, null, { castShadow: false });
      buildInstancedLayer(grp, sharedGeo('cutWallCap', () => new THREE.BoxGeometry(S * 1.044, 0.07, S * 1.044)), wallMats.cornice, cutWallCapXforms, null, { castShadow: false });
    }
    if (openCurbXforms.length) {
      buildInstancedLayer(grp, sharedGeo('openCurb', () => new THREE.BoxGeometry(S * 1.004, 0.36, 0.18)), wallMats.baseboard, openCurbXforms, null, { castShadow: false });
    }
    if (openCurbCornerXforms.length) {
      buildInstancedLayer(grp, sharedGeo('openCurbCorner', () => new THREE.BoxGeometry(0.18, 0.36, 0.18)), wallMats.baseboard, openCurbCornerXforms, null, { castShadow: false });
    }
    if (wallTextured) {
      // wallDeep box: y 0.82, h 2.48 -> top 2.06; plate (h 0.024) rests flush on it at 2.072
      decorateArchitecturalWalls(grp, {
        roomId,
        spec,
        tiles: wallDetailTiles || tiles,
        tileSize: S,
        halfW,
        halfD,
        theme: wallTheme,
        warps: spec.warps || [],
        bgEvents: spec.bgEvents || [],
        tileIds: PARITY_TILES,
        wallHeight: 2.47,
        topY: 2.04,
        wallTopY: 0.82 + 2.48 * 0.5 + 0.012,
      });
    }
  }

  if (grassPadXforms.length) {
    const grassPadColor = isSafariPark ? 0x1f6229 : 0x14532d;
    buildInstancedLayer(grp, sharedGeo('tallGrassPad', () => new THREE.BoxGeometry(S * 1.002, 0.024, S * 1.002)), getStdMat(grassPadColor, { roughness: 0.9, flatShading: true }), grassPadXforms);
    buildInstancedLayer(grp, getTallGrassTuftGeo(S), getStdMat(0xffffff, { roughness: 0.74, metalness: 0.02, flatShading: true, vertexColors: true }), grassTuftXforms);
  }

  buildInstancedLayer(grp, sharedGeo('waterTile', () => new THREE.BoxGeometry(S * 1.002, 0.38, S * 1.002)), mats.water, waterXforms);
  buildInstancedLayer(grp, sharedGeo('waterCurb', () => new THREE.BoxGeometry(S * 1.04, 0.07, 0.11)), mats.waterCurb, waterCurbXforms);

  buildInstancedLayer(grp, sharedGeo('ledgeUnder', () => new THREE.BoxGeometry(S * 1.002, 0.16, 0.24)), getStdMat(0x451a03, { roughness: 0.9, flatShading: true }), ledgeBodyXforms, null, { castShadow: false });
  buildInstancedLayer(grp, sharedGeo('ledgeLip', () => new THREE.BoxGeometry(S * 1.004, 0.08, 0.34)), getStdMat(0x92400e, { roughness: 0.84, flatShading: true }), ledgeLipXforms, null, { castShadow: false });

  const vColMat = getStdMat(0xffffff, { roughness: 0.78, metalness: 0.05, flatShading: true, vertexColors: true });
  buildInstancedLayer(grp, getCounterGeo(pal), vColMat, counterXforms, null, { castShadow: true });
  if (guardCounterXforms.length) {
    buildInstancedLayer(grp, getGuardCounterGeo(pal), vColMat, guardCounterXforms, null, { castShadow: true });
    buildInstancedLayer(grp, getGuardBlotterGeo(), vColMat, guardBlotterXforms, null, { castShadow: false });
  }
  buildInstancedLayer(grp, getTableGeo(pal), vColMat, tableXforms, null, { castShadow: true });
  buildInstancedLayer(grp, getShelfGeo(pal), vColMat, shelfXforms, null, { castShadow: true });
  buildInstancedLayer(grp, getPlantGeo(pal.accent), vColMat, plantXforms, null, { castShadow: false });
  const terminalLayer = buildInstancedLayer(grp, getTerminalGeo(pal), vColMat, terminalXforms, null, { castShadow: false });
  buildInstancedLayer(grp, getBinocularGeo(), vColMat, binocularXforms, null, { castShadow: false });
  // Console props -> real pc_terminal.glb (procedural console is the load-failure fallback)
  if (terminalXforms.length) {
    const pcPlacements = terminalXforms.map((t) => ({ x: t.x, z: t.z, yaw: t.ry || 0 }));
    deferredHero.push((room) =>
      placeGlbInstances(interiors, room, grp, HERO_URLS.pcTerminal, pcPlacements, { h: 1.3, hide: [terminalLayer] })
    );
  }

  buildFloorRunnerLayer(grp, spec, pal, roomId);
  buildInstancedLayer(grp, sharedGeo('doorMat', () => new THREE.BoxGeometry(S * 0.90, 0.028, S * 0.90)), mats.exitMat, doorMatXforms);

  // Landmark custom assemblies (procedural versions are hidden once the hero GLBs load)
  const heroSwaps = {};
  if (roomId === 'vermilion_dock') {
    buildSSAnneDockedHull(grp, spec);
    buildSSAnneGangway(grp, spec);
    buildTruckParkingPad(grp, spec);
    const truckPt = interiorTileToLocal(spec, 20.5, 0);
    heroSwaps.truck = buildPickupTruckMesh(grp, truckPt.x, truckPt.z);
  } else if (roomId === 'copycats_house_2f') {
    heroSwaps.tv = buildCopycatBedAndSnes(grp, spec);
    buildCopycatDeskAndPlant(grp, spec, pal);
  } else if (roomId === 'viridian_school_house') {
    buildViridianSchoolDetails(grp, spec, pal);
    buildHouseDiningDetails(grp, spec, pal, roomId);
  } else if (roomId === 'celadon_diner') {
    buildCeladonDinerDetails(grp, spec);
  } else if (roomId === 'celadon_hotel') {
    buildCeladonHotelDetails(grp, spec);
    const hp = interiorTileToLocal(spec, Math.floor(spec.w * 0.5), 0);
    const hostPortrait = createFramedJoePortrait('hotel_host', { scale: 0.9 });
    hostPortrait.position.set(hp.x, 1.5, hp.z + S * 0.5 + 0.03);
    grp.add(hostPortrait);
  } else if (roomId === 'safari_zone_gate') {
    const sp = interiorTileToLocal(spec, Math.floor(spec.w * 0.35), 0);
    const wardenPortrait = createFramedJoePortrait('safari_warden', { scale: 0.9 });
    wardenPortrait.position.set(sp.x, 1.5, sp.z + S * 0.5 + 0.03);
    grp.add(wardenPortrait);
  } else if (spec.tileset === 'HOUSE') {
    buildHouseDiningDetails(grp, spec, pal, roomId);
  }

  // Build warps & spawns
  const warps = (spec.warps || []).map((w) => {
    const pt = interiorTileToLocal(spec, w.x, w.y);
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

  const spawns = {};
  for (const [key, sp] of Object.entries(spec.spawns || {})) {
    const pt = interiorTileToLocal(spec, sp.x, sp.y);
    spawns[key] = {
      x: pt.x,
      z: pt.z,
      yaw: pickOpenAdjacentYaw(tiles, spec.w, spec.h, sp.x, sp.y, Math.PI),
    };
  }

  // No duplicate room.boxes on tileGrid-solid tiles! tileGrid handles WALL/VOID/PROP/COUNTER/TABLE/SHELF/WATER.
  const room = {
    id: roomId,
    index: idx,
    offsetX,
    labelTemplate: spec.title || roomId.toUpperCase(),
    halfW,
    halfD,
    theme: { name: spec.tileset },
    isDungeon: Boolean(spec.isDungeon),
    isDarkCave: false,
    group: grp,
    boxes: [],
    circles: [],
    entities: [],
    warps,
    spinTiles: [],
    stopTiles: [],
    spawns,
    _pendingModels: [],
    _dynamicObjects: [],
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

  interiors.rooms.set(roomId, room);
  populateParityEntities(interiors, room, spec, tiles);

  placeHeroLayout(interiors, room, spec, interiorTileToLocal, heroLayout, {
    facingYaw: (tx, ty) => getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0),
    swaps: { ...heroSwaps, ...(room._heroSwaps || {}) },
  });
  for (const run of deferredHero) run(room);

  return room;
}
