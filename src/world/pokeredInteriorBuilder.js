import * as THREE from 'three';
import {
  getStdMat,
  getEmissiveMat,
  sharedDungeonGeo,
  mergePartGeometries,
} from './dungeonStyles.js';
import { INTERIOR_TILES, decodeInteriorTiles } from '../data/pokeredInteriorData.js';
import { TRAINERS, NPCS, GYM_GUIDES } from '../data/trainers.js';
import { POKERED_ALL_INTERIOR_TRAINERS } from '../data/pokeredAllTrainers.js';
import { POKERED_IN_GAME_TRADES } from '../data/pokeredTrades.js';
import { instantiateModel } from '../engine/assetLoader.js';
import { getWallThemeConfig, getWallSurfaceMaterial } from './wallTextures.js';
import { decorateArchitecturalWalls } from './wallDetailBuilder.js';
import { HERO_URLS, GYM_STATUE_PAIRS, getHeroLayout, placeHeroLayout, placeGlbInstances, attachRoomGlb } from './interiorHeroProps.js';

export const INTERIOR_TILE_SIZE = 1.25;
const S = INTERIOR_TILE_SIZE;

let _intAlertMat = null;
function createAlertSprite() {
  if (typeof document === 'undefined') return null;
  if (!_intAlertMat) {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(48, 48, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 48, 50);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    _intAlertMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  }
  const sp = new THREE.Sprite(_intAlertMat);
  sp.scale.set(0.78, 0.78, 0.78);
  sp.renderOrder = 999;
  sp.visible = false;
  return sp;
}

function hash2D(tx, ty) {
  let h = (tx * 374761393 + ty * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function interiorTileToLocal(spec, tx, ty) {
  const halfW = spec.w * S * 0.5;
  const halfD = spec.h * S * 0.5;
  return {
    x: (tx + 0.5) * S - halfW,
    z: (ty + 0.5) * S - halfD,
  };
}

function tileAt(tiles, w, h, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= w || ty >= h) return INTERIOR_TILES.VOID;
  return tiles[ty * w + tx];
}

function isWallOrVoid(t) {
  return t === INTERIOR_TILES.VOID || t === INTERIOR_TILES.WALL;
}

function isSolidFixture(t) {
  return (
    t === INTERIOR_TILES.VOID ||
    t === INTERIOR_TILES.WALL ||
    t === INTERIOR_TILES.PROP ||
    t === INTERIOR_TILES.WATER ||
    t === INTERIOR_TILES.COUNTER ||
    t === INTERIOR_TILES.TABLE ||
    t === INTERIOR_TILES.SHELF ||
    t === INTERIOR_TILES.INVISIBLE_WALL ||
    t === INTERIOR_TILES.TRASH_CAN ||
    t === INTERIOR_TILES.CUT_BUSH ||
    t === INTERIOR_TILES.QUIZ_GATE ||
    t === INTERIOR_TILES.GATE_A ||
    t === INTERIOR_TILES.CARD_DOOR
  );
}

function isWalkableBase(t) {
  return !isSolidFixture(t);
}

function isPlainOpenFloor(t) {
  return t === INTERIOR_TILES.FLOOR || t === INTERIOR_TILES.PATH;
}

function dirStrToYaw(dir) {
  if (dir === 'UP') return Math.PI;
  if (dir === 'LEFT') return -Math.PI * 0.5;
  if (dir === 'RIGHT') return Math.PI * 0.5;
  return 0;
}

function sharedGeo(key, factory) {
  return sharedDungeonGeo(`int_${key}`, factory);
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

function findNearestWalkable(tiles, w, h, tx, ty, maxR = 2) {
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

function findPushDestination(tiles, w, h, tx, ty) {
  for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
    const nx = tx + dx;
    const ny = ty + dy;
    if (isWalkableBase(tileAt(tiles, w, h, nx, ny))) return { x: nx, y: ny };
  }
  return { x: tx, y: ty + 1 };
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
    if (!isWalkableBase(nt) || nt === INTERIOR_TILES.STAIR_UP || nt === INTERIOR_TILES.STAIR_DOWN) continue;
    const opp = tileAt(tiles, spec.w, spec.h, tx - dx, ty - dy);
    const oppClosed = isWallOrVoid(opp) || opp === INTERIOR_TILES.PROP ? 10 : 0;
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
    const oppSolid = isWallOrVoid(opp) || opp === INTERIOR_TILES.PROP ? 10 : 0;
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

// ---------------------------------------------------------------------------
// Cohesive Flat-Shaded Low-Poly Interior Palettes (15 tilesets + overrides)
// ---------------------------------------------------------------------------

const BASE_PALETTES = {
  REDS_HOUSE_2: {
    floorA: 0xd4a373, floorTintA: 0xffffff, floorTintB: 0xf3e5d0, path: 0xb91c1c,
    wall: 0xfbf5e8, wallDeep: 0x3b2f26, baseboard: 0x8b5a2b, wainscot: 0xc89b6e, cornice: 0x784421, wallCap: 0x92400e,
    curb: 0x7c4a21, skirt: 0x29201b, stair: 0xc89464, exitMat: 0xb91c1c,
    water: 0x38bdf8, waterCurb: 0xcbd5e1, accent: 0xd97706,
    counterBody: 0x8b5a2b, counterTop: 0xf5ebd6, tableWood: 0x7c4a21, tableTop: 0xd4a373,
    shelfWood: 0x6b3e1b, propPrimary: 0xc2410c, propSecondary: 0x475569,
  },
  REDS_HOUSE_1: {
    floorA: 0xd8b186, floorTintA: 0xffffff, floorTintB: 0xf2dfc8, path: 0x2563eb,
    wall: 0xfdf6e3, wallDeep: 0x3d3026, baseboard: 0x78350f, wainscot: 0xb47b4e, cornice: 0x6d3b1a, wallCap: 0x92400e,
    curb: 0x78350f, skirt: 0x261e18, stair: 0xcba175, exitMat: 0xb91c1c,
    water: 0x38bdf8, waterCurb: 0xcbd5e1, accent: 0xb45309,
    counterBody: 0x78350f, counterTop: 0xfef3c7, tableWood: 0x78350f, tableTop: 0xd8b186,
    shelfWood: 0x6b3e1b, propPrimary: 0x92400e, propSecondary: 0x64748b,
  },
  HOUSE: {
    floorA: 0xd4aa7d, floorTintA: 0xffffff, floorTintB: 0xf1dec8, path: 0x9a6b42,
    wall: 0xf8f5ec, wallDeep: 0x373a40, baseboard: 0x6d4c33, wainscot: 0xb08d6c, cornice: 0x5c402b, wallCap: 0x7c583b,
    curb: 0x6d4c33, skirt: 0x22252a, stair: 0xc49a6c, exitMat: 0xb91c1c,
    water: 0x38bdf8, waterCurb: 0xcbd5e1, accent: 0x2563eb,
    counterBody: 0x6d4c33, counterTop: 0xf5f0e6, tableWood: 0x6d4c33, tableTop: 0xd4aa7d,
    shelfWood: 0x5c3d28, propPrimary: 0x3b82f6, propSecondary: 0x475569,
  },
  POKECENTER: {
    floorA: 0xfce7ea, floorTintA: 0xffffff, floorTintB: 0xf6d4d9, path: 0xe11d48,
    wall: 0xfdf2f4, wallDeep: 0x47232c, baseboard: 0xcf2e4e, wainscot: 0xf4728c, cornice: 0xb91c3c, wallCap: 0xe11d48,
    curb: 0xcf2e4e, skirt: 0x2b171d, stair: 0xe2e8f0, exitMat: 0xbe123c,
    water: 0x38bdf8, waterCurb: 0xe2e8f0, accent: 0xe11d48,
    counterBody: 0xe11d48, counterTop: 0xf8fafc, tableWood: 0x94a3b8, tableTop: 0xf1f5f9,
    shelfWood: 0xcf2e4e, propPrimary: 0xe11d48, propSecondary: 0xcbd5e1,
  },
  MART: {
    floorA: 0xe8f0fe, floorTintA: 0xffffff, floorTintB: 0xd3e2fa, path: 0x2563eb,
    wall: 0xf8fafc, wallDeep: 0x1e293b, baseboard: 0x1d4ed8, wainscot: 0x60a5fa, cornice: 0x1e40af, wallCap: 0x2563eb,
    curb: 0x1d4ed8, skirt: 0x172030, stair: 0xcbd5e1, exitMat: 0x1d4ed8,
    water: 0x38bdf8, waterCurb: 0xe2e8f0, accent: 0x2563eb,
    counterBody: 0x2563eb, counterTop: 0xf8fafc, tableWood: 0x475569, tableTop: 0xe2e8f0,
    shelfWood: 0x475569, propPrimary: 0x2563eb, propSecondary: 0x64748b,
  },
  LOBBY: {
    floorA: 0xe8eef5, floorTintA: 0xffffff, floorTintB: 0xd5e0ec, path: 0x0284c7,
    wall: 0xf4f7fb, wallDeep: 0x1e293b, baseboard: 0x334155, wainscot: 0x94a3b8, cornice: 0x0369a1, wallCap: 0x475569,
    curb: 0x334155, skirt: 0x151c28, stair: 0xcbd5e1, exitMat: 0x0284c7,
    water: 0x38bdf8, waterCurb: 0xe2e8f0, accent: 0x0ea5e9,
    counterBody: 0x0284c7, counterTop: 0xf8fafc, tableWood: 0x475569, tableTop: 0xe2e8f0,
    shelfWood: 0x475569, propPrimary: 0x0284c7, propSecondary: 0x64748b,
  },
  DOJO: {
    floorA: 0xdfc18d, floorTintA: 0xffffff, floorTintB: 0xcfb07b, path: 0x991b1b,
    wall: 0xfaf3e0, wallDeep: 0x3a261c, baseboard: 0x7c2d12, wainscot: 0xb45309, cornice: 0x78350f, wallCap: 0x92400e,
    curb: 0x78350f, skirt: 0x241812, stair: 0xcba66e, exitMat: 0x991b1b,
    water: 0x38bdf8, waterCurb: 0x94a3b8, accent: 0xb91c1c,
    counterBody: 0x78350f, counterTop: 0xfef3c7, tableWood: 0x78350f, tableTop: 0xcba66e,
    shelfWood: 0x6b3e1b, propPrimary: 0x991b1b, propSecondary: 0x57534e,
  },
  GYM: {
    floorA: 0xd6d3d1, floorTintA: 0xffffff, floorTintB: 0xc2bebc, path: 0xa8a29e,
    wall: 0xf5f5f4, wallDeep: 0x292524, baseboard: 0x57534e, wainscot: 0xa8a29e, cornice: 0x44403c, wallCap: 0x78716c,
    curb: 0x57534e, skirt: 0x1c1917, stair: 0xa8a29e, exitMat: 0xb91c1c,
    water: 0x0284c7, waterCurb: 0xe0f2fe, accent: 0xd97706,
    counterBody: 0x57534e, counterTop: 0xe7e5e4, tableWood: 0x57534e, tableTop: 0xd6d3d1,
    shelfWood: 0x44403c, propPrimary: 0x78716c, propSecondary: 0x475569,
  },
  FACILITY: {
    floorA: 0xe9e4f5, floorTintA: 0xffffff, floorTintB: 0xd8cff0, path: 0x7c3aed,
    wall: 0xf5f3ff, wallDeep: 0x2e1065, baseboard: 0x5b21b6, wainscot: 0xa78bfa, cornice: 0x4c1d95, wallCap: 0x6d28d9,
    curb: 0x5b21b6, skirt: 0x1e1138, stair: 0xc4b5fd, exitMat: 0x6d28d9,
    water: 0x38bdf8, waterCurb: 0xcbd5e1, accent: 0x8b5cf6,
    counterBody: 0x5b21b6, counterTop: 0xf5f3ff, tableWood: 0x4c1d95, tableTop: 0xddd6fe,
    shelfWood: 0x4c1d95, propPrimary: 0x7c3aed, propSecondary: 0x475569,
  },
  CEMETERY: {
    floorA: 0x645582, floorTintA: 0xffffff, floorTintB: 0x564873, path: 0x4c1d95,
    wall: 0x4b3f66, wallDeep: 0x1e1630, baseboard: 0x33284a, wainscot: 0x7e6fa0, cornice: 0x29203d, wallCap: 0x6c5e8a,
    curb: 0x3b2f54, skirt: 0x130e1f, stair: 0x7e6fa0, exitMat: 0x6d28d9,
    water: 0x4c1d95, waterCurb: 0x6c5e8a, accent: 0xa78bfa,
    counterBody: 0x3b2f54, counterTop: 0x9d91b5, tableWood: 0x3b2f54, tableTop: 0x7e6fa0,
    shelfWood: 0x33284a, propPrimary: 0x7e6fa0, propSecondary: 0x4b3f66,
  },
  MUSEUM: {
    floorA: 0xf0ede8, floorTintA: 0xffffff, floorTintB: 0xe3dfd7, path: 0xd2c1a9,
    wall: 0xfaf8f5, wallDeep: 0x2d2926, baseboard: 0x785a3c, wainscot: 0xc2b29b, cornice: 0x5c442c, wallCap: 0x8c6d4c,
    curb: 0x785a3c, skirt: 0x1f1c1a, stair: 0xd6d3d1, exitMat: 0x92400e,
    water: 0x38bdf8, waterCurb: 0xd6d3d1, accent: 0xd97706,
    counterBody: 0x785a3c, counterTop: 0xf5f5f4, tableWood: 0x57534e, tableTop: 0xe7e5e4,
    shelfWood: 0x6b4f35, propPrimary: 0x785a3c, propSecondary: 0x64748b,
  },
  MANSION: {
    floorA: 0xd9b98c, floorTintA: 0xffffff, floorTintB: 0xcba675, path: 0x15803d,
    wall: 0xfdf8ec, wallDeep: 0x29332a, baseboard: 0x166534, wainscot: 0x86b892, cornice: 0x14532d, wallCap: 0x78350f,
    curb: 0x78350f, skirt: 0x1a211b, stair: 0xc49a6c, exitMat: 0x15803d,
    water: 0x38bdf8, waterCurb: 0xd6d3d1, accent: 0x16a34a,
    counterBody: 0x166534, counterTop: 0xfef3c7, tableWood: 0x78350f, tableTop: 0xd9b98c,
    shelfWood: 0x6b3e1b, propPrimary: 0x15803d, propSecondary: 0x92400e,
  },
  LAB: {
    floorA: 0xe2e8f0, floorTintA: 0xffffff, floorTintB: 0xd0d9e4, path: 0xb45309,
    wall: 0xf8fafc, wallDeep: 0x1e293b, baseboard: 0x475569, wainscot: 0x94a3b8, cornice: 0x334155, wallCap: 0x64748b,
    curb: 0x475569, skirt: 0x141b26, stair: 0xcbd5e1, exitMat: 0xdc2626,
    water: 0x38bdf8, waterCurb: 0xcbd5e1, accent: 0xdc2626,
    counterBody: 0x475569, counterTop: 0xf1f5f9, tableWood: 0x475569, tableTop: 0xe2e8f0,
    shelfWood: 0x334155, propPrimary: 0x475569, propSecondary: 0x0284c7,
  },
  CLUB: {
    floorA: 0xfef2f2, floorTintA: 0xffffff, floorTintB: 0xfde2e2, path: 0xdc2626,
    wall: 0xf8fafc, wallDeep: 0x33181a, baseboard: 0xdc2626, wainscot: 0xf87171, cornice: 0x991b1b, wallCap: 0xef4444,
    curb: 0xb91c1c, skirt: 0x241214, stair: 0xe2e8f0, exitMat: 0xdc2626,
    water: 0x38bdf8, waterCurb: 0xe2e8f0, accent: 0xef4444,
    counterBody: 0xdc2626, counterTop: 0xf8fafc, tableWood: 0x475569, tableTop: 0xe2e8f0,
    shelfWood: 0x991b1b, propPrimary: 0xef4444, propSecondary: 0x334155,
  },
  INTERIOR: {
    floorA: 0xdfeff4, floorTintA: 0xffffff, floorTintB: 0xcce5ee, path: 0x0284c7,
    wall: 0xf3fafe, wallDeep: 0x162d3a, baseboard: 0x0284c7, wainscot: 0x7dd3fc, cornice: 0x0369a1, wallCap: 0x0ea5e9,
    curb: 0x0369a1, skirt: 0x10212b, stair: 0xcbd5e1, exitMat: 0x0284c7,
    water: 0x38bdf8, waterCurb: 0xe0f2fe, accent: 0x0284c7,
    counterBody: 0x0369a1, counterTop: 0xf0f9ff, tableWood: 0x475569, tableTop: 0xe0f2fe,
    shelfWood: 0x0369a1, propPrimary: 0x0284c7, propSecondary: 0x475569,
  },
};

const ROOM_PALETTE_OVERRIDES = {
  prof_lab: {
    floorA: 0xe2e8f0, floorTintA: 0xffffff, floorTintB: 0xcfd9e5, path: 0x0284c7,
    wall: 0xf8fafc, wallDeep: 0x1e293b, baseboard: 0x334155, wainscot: 0x94a3b8, cornice: 0x1e293b, wallCap: 0x475569,
    curb: 0x334155, skirt: 0x151d29, exitMat: 0x0284c7, accent: 0x0284c7,
    tableWood: 0x475569, tableTop: 0xe2e8f0, shelfWood: 0x334155, propPrimary: 0x334155, propSecondary: 0x0284c7,
  },
  joe_corner: {
    floorA: 0x8f2424, floorTintA: 0xffffff, floorTintB: 0x7d1e1e, path: 0xd97706,
    wall: 0x3d1952, wallDeep: 0x1d0b29, baseboard: 0xca8a04, wainscot: 0x6b21a8, cornice: 0xa16207, wallCap: 0xeab308,
    curb: 0x92400e, skirt: 0x16091f, exitMat: 0xca8a04, accent: 0xeab308,
    counterBody: 0x7c2d12, counterTop: 0xfef3c7, shelfWood: 0x4c1d95, propPrimary: 0xb91c1c, propSecondary: 0xca8a04,
  },
  joe_corner_prize_room: {
    floorA: 0x8f2424, floorTintA: 0xffffff, floorTintB: 0x7d1e1e, path: 0xd97706,
    wall: 0x3d1952, wallDeep: 0x1d0b29, baseboard: 0xca8a04, wainscot: 0x6b21a8, cornice: 0xa16207, wallCap: 0xeab308,
    curb: 0x92400e, skirt: 0x16091f, exitMat: 0xca8a04, accent: 0xeab308,
    counterBody: 0x92400e, counterTop: 0xfef3c7, tableWood: 0x78350f, tableTop: 0xfde68a,
    shelfWood: 0x4c1d95, propPrimary: 0xca8a04, propSecondary: 0xb91c1c,
  },
  cerulean_gym: {
    floorA: 0xe0f2fe, floorTintA: 0xffffff, floorTintB: 0xcbe8fc, path: 0x0284c7,
    wall: 0xf0f9ff, wallDeep: 0x0c4a6e, baseboard: 0x0284c7, wainscot: 0x7dd3fc, cornice: 0x0369a1, wallCap: 0x0ea5e9,
    water: 0x0ea5e9, waterCurb: 0xf0f9ff, exitMat: 0x0284c7, accent: 0x0284c7,
  },
  vermilion_gym: {
    floorA: 0xcbd5e1, floorTintA: 0xffffff, floorTintB: 0xb8c4d4, path: 0xd97706,
    wall: 0xf1f5f9, wallDeep: 0x1e293b, baseboard: 0xd97706, wainscot: 0x64748b, cornice: 0xb45309, wallCap: 0xf59e0b,
    exitMat: 0xd97706, accent: 0xf59e0b, propPrimary: 0x475569, propSecondary: 0xd97706,
  },
  celadon_gym: {
    floorA: 0xdcfce7, floorTintA: 0xffffff, floorTintB: 0xc7f2d6, path: 0xd6b88e,
    wall: 0xf4fdf6, wallDeep: 0x14532d, baseboard: 0x15803d, wainscot: 0x86efac, cornice: 0x166534, wallCap: 0x22c55e,
    exitMat: 0x16a34a, accent: 0x16a34a, propPrimary: 0x15803d, propSecondary: 0x78350f,
  },
  fuchsia_gym: {
    floorA: 0xe2e8f0, floorTintA: 0xffffff, floorTintB: 0xd0d8e3, path: 0x6d28d9,
    wall: 0xf5f3ff, wallDeep: 0x312e81, baseboard: 0x6d28d9, wainscot: 0xa78bfa, cornice: 0x4c1d95, wallCap: 0x7c3aed,
    exitMat: 0x6d28d9, accent: 0x7c3aed, propPrimary: 0x4c1d95, propSecondary: 0x64748b,
  },
  cinnabar_gym: {
    floorA: 0xf7d5b4, floorTintA: 0xffffff, floorTintB: 0xebc29b, path: 0xdc2626,
    wall: 0xfef2e8, wallDeep: 0x431407, baseboard: 0xb91c1c, wainscot: 0xfb923c, cornice: 0x991b1b, wallCap: 0xea580c,
    exitMat: 0xdc2626, accent: 0xea580c, propPrimary: 0x7c2d12, propSecondary: 0xd97706,
  },
  viridian_gym: {
    floorA: 0x64748b, floorTintA: 0xffffff, floorTintB: 0x566478, path: 0x991b1b,
    wall: 0x334155, wallDeep: 0x0f172a, baseboard: 0xb45309, wainscot: 0x475569, cornice: 0xca8a04, wallCap: 0xd97706,
    curb: 0x1e293b, skirt: 0x0b111e, exitMat: 0x991b1b, accent: 0xd97706, propPrimary: 0x1e293b, propSecondary: 0xca8a04,
  },
  indigo_lobby: {
    floorA: 0xf1f5f9, floorTintA: 0xffffff, floorTintB: 0xe2e8f0, path: 0xb91c1c,
    wall: 0xf8fafc, wallDeep: 0x1e293b, baseboard: 0xca8a04, wainscot: 0xcbd5e1, cornice: 0xa16207, wallCap: 0xeab308,
    exitMat: 0xb91c1c, accent: 0xca8a04, counterBody: 0x991b1b, counterTop: 0xfef3c7,
  },
  indigo_league: {
    floorA: 0xf1f5f9, floorTintA: 0xffffff, floorTintB: 0xe2e8f0, path: 0xb91c1c,
    wall: 0xf8fafc, wallDeep: 0x1e293b, baseboard: 0xca8a04, wainscot: 0xcbd5e1, cornice: 0xa16207, wallCap: 0xeab308,
    water: 0x0284c7, waterCurb: 0xfef3c7, exitMat: 0xb91c1c, accent: 0xca8a04,
  },
  brunos_room: {
    floorA: 0xd6d3d1, floorTintA: 0xffffff, floorTintB: 0xc4bfbc, path: 0xb45309,
    wall: 0xe7e5e4, wallDeep: 0x292524, baseboard: 0x92400e, wainscot: 0xa8a29e, cornice: 0x78350f, wallCap: 0xb45309,
    exitMat: 0xb45309, accent: 0xd97706,
  },
  lances_room: {
    floorA: 0x78716c, floorTintA: 0xffffff, floorTintB: 0x6b645f, path: 0x991b1b,
    wall: 0x44403c, wallDeep: 0x1c1917, baseboard: 0xb91c1c, wainscot: 0xd97706, cornice: 0x991b1b, wallCap: 0xeab308,
    curb: 0x292524, skirt: 0x12100f, exitMat: 0x991b1b, accent: 0xeab308, propPrimary: 0x991b1b, propSecondary: 0xca8a04,
  },
  champions_room: {
    floorA: 0xf8fafc, floorTintA: 0xffffff, floorTintB: 0xe2e8f0, path: 0x991b1b,
    wall: 0xf1f5f9, wallDeep: 0x1e293b, baseboard: 0xca8a04, wainscot: 0x94a3b8, cornice: 0xa16207, wallCap: 0xeab308,
    exitMat: 0x991b1b, accent: 0xeab308,
  },
  hall_of_fame: {
    floorA: 0xf8fafc, floorTintA: 0xffffff, floorTintB: 0xe2e8f0, path: 0xca8a04,
    wall: 0xf1f5f9, wallDeep: 0x1e293b, baseboard: 0xca8a04, wainscot: 0x94a3b8, cornice: 0xa16207, wallCap: 0xeab308,
    exitMat: 0xca8a04, accent: 0xeab308,
  },
  warden_house: {
    floorA: 0xd4a373, floorTintA: 0xffffff, floorTintB: 0xc69362, path: 0x65a30d,
    wall: 0xfefce8, wallDeep: 0x2f261b, baseboard: 0x78350f, wainscot: 0xb47b4e, cornice: 0x65a30d, wallCap: 0x854d0e,
    exitMat: 0x92400e, accent: 0x65a30d,
  },
  safari_secret_house: {
    floorA: 0xd4a373, floorTintA: 0xffffff, floorTintB: 0xc69362, path: 0x4d7c0f,
    wall: 0xfefce8, wallDeep: 0x232d18, baseboard: 0x4d7c0f, wainscot: 0xa3b18a, cornice: 0x3f6212, wallCap: 0x65a30d,
    exitMat: 0x4d7c0f, accent: 0x65a30d,
  },
  vermilion_fan_club: {
    floorA: 0xd8b48a, floorTintA: 0xffffff, floorTintB: 0xc9a175, path: 0xca8a04,
    wall: 0xfefce8, wallDeep: 0x3b2c1a, baseboard: 0x854d0e, wainscot: 0xeab308, cornice: 0x713f12, wallCap: 0xca8a04,
    exitMat: 0xca8a04, accent: 0xca8a04,
  },
};

function getInteriorStyle(spec, roomId) {
  const base = BASE_PALETTES[spec.tileset] || BASE_PALETTES.HOUSE;
  const ov = ROOM_PALETTE_OVERRIDES[roomId] || {};
  const pal = { ...base, ...ov };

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
// Shared Merged Flat-Shaded Geometries for Furniture & Props
// ---------------------------------------------------------------------------

function getCounterGeo(pal) {
  const key = `counter_${pal.counterBody}_${pal.counterTop}`;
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

function getShelfGeo(pal, isMart = false, isLowPedestal = false) {
  if (isLowPedestal) {
    const key = `shelf_ped_${pal.tableWood}_${pal.tableTop}`;
    return sharedGeo(key, () => {
      const base = new THREE.BoxGeometry(S * 0.96, 0.72, S * 0.86);
      const top = new THREE.BoxGeometry(S * 1.01, 0.10, S * 0.94);
      const trim = new THREE.BoxGeometry(S * 0.98, 0.06, 0.05);
      const merged = mergePartGeometries([
        { geo: base, pos: [0, 0.36, 0], color: pal.tableWood },
        { geo: top, pos: [0, 0.77, 0], color: pal.tableTop },
        { geo: trim, pos: [0, 0.66, S * 0.43], color: pal.accent },
      ]);
      base.dispose();
      top.dispose();
      trim.dispose();
      return merged;
    });
  }

  const key = `shelf_${isMart ? 'mart' : 'book'}_${pal.shelfWood}_${pal.accent}`;
  return sharedGeo(key, () => {
    const base = new THREE.BoxGeometry(S * 0.98, 0.14, S * 0.76);
    const back = new THREE.BoxGeometry(S * 0.96, 1.32, 0.12);
    const stile = new THREE.BoxGeometry(0.10, 1.38, S * 0.72);
    const deck = new THREE.BoxGeometry(S * 0.88, 0.05, S * 0.68);
    const crown = new THREE.BoxGeometry(S * 1.01, 0.11, S * 0.78);
    const itemA = new THREE.BoxGeometry(0.22, 0.24, 0.24);
    const itemB = new THREE.BoxGeometry(0.20, 0.20, 0.22);
    const cRows = isMart
      ? [0xef4444, 0x3b82f6, 0x22c55e, 0xeab308, 0xa855f7]
      : [0xb91c1c, 0x1d4ed8, 0x15803d, 0xd97706, 0x7c3aed];
    const parts = [
      { geo: base, pos: [0, 0.07, 0], color: pal.shelfWood },
      { geo: back, pos: [0, 0.73, -0.18], color: pal.shelfWood },
      { geo: stile, pos: [-S * 0.44, 0.73, 0], color: pal.shelfWood },
      { geo: stile, pos: [S * 0.44, 0.73, 0], color: pal.shelfWood },
      { geo: deck, pos: [0, 0.44, 0], color: isMart ? 0xe2e8f0 : pal.tableTop },
      { geo: deck, pos: [0, 0.86, 0], color: isMart ? 0xe2e8f0 : pal.tableTop },
      { geo: crown, pos: [0, 1.42, 0], color: isMart ? pal.accent : pal.shelfWood },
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

function getIndoorPropGeometries(style) {
  const { tileset, complex, roomId, pal } = style;

  // Arcade slot machines & consoles in Game Corner
  if (roomId === 'joe_corner' || roomId === 'joe_corner_prize_room') {
    const slotGeo = sharedGeo('prop_slot_cab', () => {
      const base = new THREE.BoxGeometry(0.84, 0.62, 0.72);
      const hood = new THREE.BoxGeometry(0.80, 0.64, 0.54);
      const top = new THREE.BoxGeometry(0.86, 0.14, 0.60);
      const arm = new THREE.BoxGeometry(0.08, 0.44, 0.08);
      const knob = new THREE.BoxGeometry(0.14, 0.14, 0.14);
      const merged = mergePartGeometries([
        { geo: base, pos: [0, 0.31, 0], color: 0x312e81 },
        { geo: hood, pos: [0, 0.94, -0.06], color: 0xb91c1c },
        { geo: top, pos: [0, 1.32, -0.04], color: 0xca8a04 },
        { geo: arm, pos: [0.45, 0.86, 0.06], color: 0x94a3b8 },
        { geo: knob, pos: [0.45, 1.09, 0.06], color: 0xef4444 },
      ]);
      base.dispose();
      hood.dispose();
      top.dispose();
      arm.dispose();
      knob.dispose();
      return merged;
    });
    const slotScreenGeo = sharedGeo('prop_slot_screen', () => {
      const g = new THREE.BoxGeometry(0.54, 0.34, 0.05);
      g.translate(0, 0.94, 0.22);
      return g;
    });
    return {
      primaryGeo: slotGeo,
      secondaryGeo: slotGeo,
      emissiveGeo: slotScreenGeo,
      emissiveColor: 0xfef08a,
    };
  }

  // Potted plant + workstation console (houses, centers, labs, gyms)
  const plantGeo = sharedGeo(`prop_plant_${pal.accent}`, () => {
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

  const terminalGeo = sharedGeo(`prop_terminal_${pal.propPrimary}_${pal.accent}`, () => {
    const base = new THREE.BoxGeometry(0.96, 0.62, 0.78);
    const top = new THREE.BoxGeometry(1.02, 0.08, 0.84);
    const tower = new THREE.BoxGeometry(0.64, 0.44, 0.34);
    const merged = mergePartGeometries([
      { geo: base, pos: [0, 0.31, 0], color: pal.propPrimary },
      { geo: top, pos: [0, 0.66, 0], color: 0xe2e8f0 },
      { geo: tower, pos: [0, 0.92, -0.10], color: 0x64748b },
    ]);
    base.dispose();
    top.dispose();
    tower.dispose();
    return merged;
  });
  const terminalScreenGeo = sharedGeo('prop_term_scr', () => {
    const g = new THREE.BoxGeometry(0.46, 0.26, 0.05);
    g.translate(0, 0.93, 0.08);
    return g;
  });

  if (tileset === 'MUSEUM') {
    const vitrineGeo = sharedGeo('prop_museum_vitrine', () => {
      const plinth = new THREE.BoxGeometry(0.94, 0.68, 0.86);
      const trim = new THREE.BoxGeometry(1.00, 0.08, 0.92);
      const specimen = new THREE.DodecahedronGeometry(0.24, 0);
      const dome = new THREE.BoxGeometry(0.76, 0.48, 0.68);
      const merged = mergePartGeometries([
        { geo: plinth, pos: [0, 0.34, 0], color: 0x785a3c },
        { geo: trim, pos: [0, 0.72, 0], color: 0xd6d3d1 },
        { geo: specimen, pos: [0, 0.94, 0], color: 0xd97706 },
        { geo: dome, pos: [0, 1.00, 0], color: 0xbae6fd },
      ]);
      plinth.dispose();
      trim.dispose();
      specimen.dispose();
      dome.dispose();
      return merged;
    });
    return { primaryGeo: vitrineGeo, secondaryGeo: plantGeo, emissiveGeo: null, emissiveColor: 0 };
  }

  if (tileset === 'GYM' || tileset === 'FACILITY' || tileset === 'CEMETERY') {
    const pillarGeo = sharedGeo(`prop_gym_pillar_${pal.propPrimary}_${pal.accent}`, () => {
      const base = new THREE.BoxGeometry(0.86, 0.20, 0.86);
      const col = new THREE.CylinderGeometry(0.28, 0.32, 1.08, 8);
      const cap = new THREE.BoxGeometry(0.82, 0.16, 0.82);
      const crest = new THREE.BoxGeometry(0.38, 0.24, 0.10);
      const merged = mergePartGeometries([
        { geo: base, pos: [0, 0.10, 0], color: pal.propPrimary },
        { geo: col, pos: [0, 0.74, 0], color: pal.propSecondary },
        { geo: cap, pos: [0, 1.36, 0], color: pal.propPrimary },
        { geo: crest, pos: [0, 0.80, 0.30], color: pal.accent },
      ]);
      base.dispose();
      col.dispose();
      cap.dispose();
      crest.dispose();
      return merged;
    });
    if (roomId === 'celadon_gym') {
      return { primaryGeo: plantGeo, secondaryGeo: plantGeo, emissiveGeo: null, emissiveColor: 0 };
    }
    if (roomId === 'cinnabar_gym') {
      return { kind: 'terminal', primaryGeo: terminalGeo, secondaryGeo: pillarGeo, emissiveGeo: terminalScreenGeo, emissiveColor: 0xfb923c };
    }
    return { primaryGeo: pillarGeo, secondaryGeo: plantGeo, emissiveGeo: null, emissiveColor: 0 };
  }

  if (tileset === 'CLUB') {
    const bikeDisplayGeo = sharedGeo('prop_bike_stand', () => {
      const plinth = new THREE.BoxGeometry(0.96, 0.12, 0.64);
      const wheel = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 10);
      wheel.rotateX(Math.PI * 0.5);
      const frame = new THREE.BoxGeometry(0.60, 0.08, 0.08);
      const bar = new THREE.BoxGeometry(0.08, 0.38, 0.08);
      const merged = mergePartGeometries([
        { geo: plinth, pos: [0, 0.06, 0], color: 0x475569 },
        { geo: wheel, pos: [-0.28, 0.34, 0], color: 0x1e293b },
        { geo: wheel, pos: [0.28, 0.34, 0], color: 0x1e293b },
        { geo: frame, pos: [0, 0.54, 0], color: 0xef4444 },
        { geo: bar, pos: [0.20, 0.52, 0], color: 0xcbd5e1 },
      ]);
      plinth.dispose();
      wheel.dispose();
      frame.dispose();
      bar.dispose();
      return merged;
    });
    return { primaryGeo: bikeDisplayGeo, secondaryGeo: plantGeo, emissiveGeo: null, emissiveColor: 0 };
  }

  return {
    kind: 'terminal',
    primaryGeo: terminalGeo,
    secondaryGeo: plantGeo,
    emissiveGeo: terminalScreenGeo,
    emissiveColor: complex === 'cinnabar_lab' ? 0x38bdf8 : 0x7dd3fc,
  };
}

// ---------------------------------------------------------------------------
// Staircase & Portal Archways (mirrored cleanly from dungeonBuilder.js)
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
  const { minX, maxX, minY, maxY, dx, dy, isElevator } = span;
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

  const { pal } = style;
  const archZ = -S * 0.43;
  const pillarHalfX = Math.max(0.46, spanW * 0.5 - 0.11);
  const pillarW = spanCount === 1 ? 0.18 : 0.24;
  const totalW = pillarHalfX * 2 + pillarW + 0.14;
  const pillarMat = getStdMat(pal.baseboard, { roughness: 0.78, metalness: 0.08, flatShading: true });
  const lintelMat = getStdMat(pal.cornice, { roughness: 0.74, metalness: 0.1, flatShading: true });
  const trimMat = getStdMat(pal.accent, { roughness: 0.46, metalness: 0.22, flatShading: true });

  // South-edge cutaway jamb bollards so elevated camera is never blocked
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

  if (isElevator) {
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.68, pillarHalfX * 2 - 0.18), 1.82, 0.08),
      getStdMat(0x64748b, { roughness: 0.42, metalness: 0.45, flatShading: true })
    );
    door.position.set(0, 0.91, archZ - 0.04);
    grp.add(door);
  } else {
    const portalVoid = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.68, pillarHalfX * 2 - 0.16), 1.82, 0.06),
      getStdMat(0x0f172a, { roughness: 0.96, flatShading: true })
    );
    portalVoid.position.set(0, 0.91, archZ - 0.05);
    grp.add(portalVoid);
  }
}

// ---------------------------------------------------------------------------
// Custom Room Visual Props (Beds, TVs, Gym Statues, Capsules, Poster, Etc.)
// ---------------------------------------------------------------------------

function addDecorativeBed(group, x, z, blanketColor = 0xdc2626) {
  const frameMat = getStdMat(0x78350f, { roughness: 0.78, flatShading: true });
  const postMat = getStdMat(0x5c2b0e, { roughness: 0.74, flatShading: true });
  const sheetMat = getStdMat(0xf8fafc, { roughness: 0.88, flatShading: true });
  const quiltMat = getStdMat(blanketColor, { roughness: 0.84, flatShading: true });
  const quiltTrimMat = getStdMat(0xfecaca, { roughness: 0.84, flatShading: true });

  // Solid slatted wood bedframe box
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.30, 2.16), frameMat);
  frame.position.set(x, 0.15, z);
  frame.castShadow = true;
  frame.receiveShadow = true;
  group.add(frame);

  // Tall headboard + low footboard
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.86, 0.12), frameMat);
  headboard.position.set(x, 0.43, z - 1.03);
  headboard.castShadow = true;
  group.add(headboard);
  const headCap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.16), postMat);
  headCap.position.set(x, 0.89, z - 1.03);
  group.add(headCap);

  const footboard = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.48, 0.10), frameMat);
  footboard.position.set(x, 0.24, z + 1.04);
  footboard.castShadow = true;
  group.add(footboard);

  // Corner bedposts
  const postGeo = sharedGeo('bedPost', () => new THREE.BoxGeometry(0.11, 0.56, 0.11));
  for (const sx of [-0.52, 0.52]) {
    const pFoot = new THREE.Mesh(postGeo, postMat);
    pFoot.position.set(x + sx, 0.28, z + 1.04);
    group.add(pFoot);
  }

  // Mattress & white sheet
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.18, 1.96), sheetMat);
  mattress.position.set(x, 0.39, z + 0.01);
  mattress.receiveShadow = true;
  group.add(mattress);

  // Fluffy white pillow
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.38), sheetMat);
  pillow.position.set(x, 0.53, z - 0.70);
  pillow.castShadow = false;
  group.add(pillow);

  // Red quilt with folded white/blush collar
  const quilt = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.12, 1.32), quiltMat);
  quilt.position.set(x, 0.49, z + 0.32);
  quilt.castShadow = false;
  group.add(quilt);
  const fold = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.07, 0.18), quiltTrimMat);
  fold.position.set(x, 0.54, z - 0.28);
  group.add(fold);
}

function addDecorativeTv(group, x, z, withSnes = false) {
  const standMat = getStdMat(0x5c3416, { roughness: 0.78, flatShading: true });
  const shelfMat = getStdMat(0x3b210e, { roughness: 0.84, flatShading: true });
  const bodyMat = getStdMat(0x1e293b, { roughness: 0.62, flatShading: true });
  const bezelMat = getStdMat(0x334155, { roughness: 0.68, flatShading: true });
  const scrMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.42, { roughness: 0.22, flatShading: true });
  const antMat = getStdMat(0xcbd5e1, { roughness: 0.4, metalness: 0.4, flatShading: true });

  // Wooden TV cabinet stand with VCR bay
  const stand = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.50, 0.68), standMat);
  stand.position.set(x, 0.25, z);
  stand.castShadow = true;
  stand.receiveShadow = true;
  group.add(stand);

  const standTop = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.06, 0.74), shelfMat);
  standTop.position.set(x, 0.52, z);
  group.add(standTop);

  const vcr = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.06), bodyMat);
  vcr.position.set(x, 0.34, z + 0.33);
  group.add(vcr);
  const vcrLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.02), getEmissiveMat(0x22c55e, 0x16a34a, 0.55));
  vcrLed.position.set(x + 0.22, 0.35, z + 0.365);
  group.add(vcrLed);

  // CRT TV cabinet & glowing screen
  const tv = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.62, 0.50), bodyMat);
  tv.position.set(x, 0.86, z - 0.04);
  tv.castShadow = true;
  group.add(tv);

  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.52, 0.04), bezelMat);
  bezel.position.set(x, 0.87, z + 0.22);
  group.add(bezel);

  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.40, 0.03), scrMat);
  screen.position.set(x - 0.04, 0.88, z + 0.245);
  group.add(screen);

  // Side speaker & dial buttons
  const speaker = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.36, 0.03), getStdMat(0x0f172a, { roughness: 0.9, flatShading: true }));
  speaker.position.set(x + 0.31, 0.88, z + 0.24);
  group.add(speaker);

  // Rabbit-ear antenna
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.03), antMat);
    ear.position.set(x + side * 0.14, 1.30, z - 0.08);
    ear.rotation.z = side * -0.45;
    group.add(ear);
  }

  if (withSnes) {
    const snes = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.32), getStdMat(0xcbd5e1, { roughness: 0.6, flatShading: true }));
    snes.position.set(x, 0.04, z + 0.62);
    group.add(snes);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.08), getStdMat(0x7c3aed, { roughness: 0.6, flatShading: true }));
    slot.position.set(x, 0.09, z + 0.60);
    group.add(slot);
  }
}

function addCornerPlanter(group, x, z, scale = 1.0, baseW = 0.92, baseD = 1.98) {
  // Grounded low planter plinth so 1×2 PROP collider footprint reads cleanly with zero invisible edges
  const plinth = new THREE.Mesh(
    sharedGeo(`planter_plinth_${baseW}_${baseD}`, () => new THREE.BoxGeometry(baseW, 0.14, baseD)),
    getStdMat(0x78350f, { roughness: 0.84, flatShading: true })
  );
  plinth.position.set(x, 0.07, z);
  plinth.receiveShadow = true;
  group.add(plinth);
  const geo = sharedGeo('corner_planter_v1', () => {
    const saucer = new THREE.CylinderGeometry(0.36, 0.34, 0.06, 8);
    const pot = new THREE.CylinderGeometry(0.34, 0.25, 0.44, 8);
    const rim = new THREE.CylinderGeometry(0.38, 0.36, 0.08, 8);
    const soil = new THREE.CylinderGeometry(0.31, 0.31, 0.04, 8);
    const trunk = new THREE.CylinderGeometry(0.07, 0.10, 0.44, 6);
    const c1 = new THREE.DodecahedronGeometry(0.42, 0);
    const c2 = new THREE.DodecahedronGeometry(0.30, 0);
    const c3 = new THREE.DodecahedronGeometry(0.24, 0);
    const merged = mergePartGeometries([
      { geo: saucer, pos: [0, 0.03, 0], color: 0x7c2d12 },
      { geo: pot, pos: [0, 0.26, 0], color: 0xb45309 },
      { geo: rim, pos: [0, 0.48, 0], color: 0xc2410c },
      { geo: soil, pos: [0, 0.50, 0], color: 0x451a03 },
      { geo: trunk, pos: [0, 0.70, 0], color: 0x78350f },
      { geo: c1, pos: [0, 1.02, 0], color: 0x15803d },
      { geo: c2, pos: [0.16, 1.24, -0.08], color: 0x16a34a },
      { geo: c3, pos: [-0.14, 1.20, 0.10], color: 0x22c55e },
    ]);
    [saucer, pot, rim, soil, trunk, c1, c2, c3].forEach((g) => g.dispose());
    return merged;
  });
  const m = new THREE.Mesh(geo, getStdMat(0xffffff, { roughness: 0.8, flatShading: true, vertexColors: true }));
  m.position.set(x, 0, z);
  m.scale.setScalar(scale);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
}

function addBedroomCornerPlants(group, x, z) {
  const saucerMat = getStdMat(0x7c2d12, { roughness: 0.84, flatShading: true });
  const potMat = getStdMat(0xb45309, { roughness: 0.8, flatShading: true });
  const rimMat = getStdMat(0xc2410c, { roughness: 0.78, flatShading: true });
  const soilMat = getStdMat(0x451a03, { roughness: 0.92, flatShading: true });
  const trunkMat = getStdMat(0x78350f, { roughness: 0.86, flatShading: true });
  const leafDarkMat = getStdMat(0x15803d, { roughness: 0.78, flatShading: true });
  const leafMidMat = getStdMat(0x16a34a, { roughness: 0.78, flatShading: true });
  const leafLitMat = getStdMat(0x22c55e, { roughness: 0.78, flatShading: true });
  const creamPotMat = getStdMat(0xf8fafc, { roughness: 0.72, flatShading: true });

  // North half (6, 6): tall floor-seated indoor ficus tree in octagonal terracotta pot (no flat plinth slab)
  const fz = z - 0.36;
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.33, 0.05, 8), saucerMat);
  saucer.position.set(x, 0.025, fz);
  saucer.receiveShadow = true;
  group.add(saucer);

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.24, 0.46, 8), potMat);
  pot.position.set(x, 0.28, fz);
  pot.castShadow = true;
  pot.receiveShadow = true;
  group.add(pot);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.34, 0.07, 8), rimMat);
  rim.position.set(x, 0.525, fz);
  rim.castShadow = true;
  group.add(rim);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.04, 8), soilMat);
  soil.position.set(x, 0.545, fz);
  group.add(soil);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.52, 6), trunkMat);
  trunk.position.set(x, 0.80, fz);
  trunk.castShadow = true;
  group.add(trunk);

  const canopyClusters = [
    { pos: [0, 1.12, 0], r: 0.40, mat: leafDarkMat },
    { pos: [0.20, 1.28, -0.10], r: 0.29, mat: leafMidMat },
    { pos: [-0.18, 1.24, 0.14], r: 0.26, mat: leafLitMat },
    { pos: [0.02, 1.44, 0.04], r: 0.24, mat: leafLitMat },
  ];
  for (const c of canopyClusters) {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(c.r, 0), c.mat);
    leaf.position.set(x + c.pos[0], c.pos[1], fz + c.pos[2]);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    group.add(leaf);
  }

  // South half (6, 7): companion smaller cream-ceramic potted fern seated cleanly on the floor
  const sx = x + 0.04;
  const sz = z + 0.56;
  const smSaucer = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.04, 8), saucerMat);
  smSaucer.position.set(sx, 0.02, sz);
  smSaucer.receiveShadow = true;
  group.add(smSaucer);

  const smPot = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.28, 8), creamPotMat);
  smPot.position.set(sx, 0.18, sz);
  smPot.castShadow = true;
  smPot.receiveShadow = true;
  group.add(smPot);

  const smSoil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 8), soilMat);
  smSoil.position.set(sx, 0.315, sz);
  group.add(smSoil);

  const fernClusters = [
    { pos: [0, 0.44, 0], r: 0.21, mat: leafDarkMat },
    { pos: [0.12, 0.52, -0.06], r: 0.15, mat: leafMidMat },
    { pos: [-0.11, 0.56, 0.08], r: 0.14, mat: leafLitMat },
  ];
  for (const c of fernClusters) {
    const frond = new THREE.Mesh(new THREE.DodecahedronGeometry(c.r, 0), c.mat);
    frond.position.set(sx + c.pos[0], c.pos[1], sz + c.pos[2]);
    frond.castShadow = true;
    group.add(frond);
  }
}

function addTuckedDiningChair(group, x, z, yaw = 0, woodHex = 0x78350f, cushionHex = 0xb91c1c) {
  const geo = sharedGeo(`chair_${woodHex}_${cushionHex}`, () => {
    const leg = new THREE.BoxGeometry(0.06, 0.36, 0.06);
    const seat = new THREE.BoxGeometry(0.46, 0.06, 0.42);
    const cushion = new THREE.BoxGeometry(0.40, 0.04, 0.36);
    const stile = new THREE.BoxGeometry(0.06, 0.48, 0.06);
    const back = new THREE.BoxGeometry(0.44, 0.18, 0.05);
    const merged = mergePartGeometries([
      { geo: leg, pos: [-0.18, 0.18, -0.16], color: woodHex },
      { geo: leg, pos: [0.18, 0.18, -0.16], color: woodHex },
      { geo: leg, pos: [-0.18, 0.18, 0.16], color: woodHex },
      { geo: leg, pos: [0.18, 0.18, 0.16], color: woodHex },
      { geo: seat, pos: [0, 0.38, 0], color: woodHex },
      { geo: cushion, pos: [0, 0.42, 0], color: cushionHex },
      { geo: stile, pos: [-0.18, 0.64, -0.17], color: woodHex },
      { geo: stile, pos: [0.18, 0.64, -0.17], color: woodHex },
      { geo: back, pos: [0, 0.72, -0.17], color: woodHex },
    ]);
    [leg, seat, cushion, stile, back].forEach((g) => g.dispose());
    return merged;
  });
  const mesh = new THREE.Mesh(geo, getStdMat(0xffffff, { roughness: 0.78, flatShading: true, vertexColors: true }));
  mesh.position.set(x, 0, z);
  mesh.rotation.y = yaw;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

function addDiningTableDressing(group, cx, cz, variant = 'home', horizontal = false) {
  const y = 0.725;
  const runnerColor = variant === 'rival' ? 0x2563eb : variant === 'fuji' ? 0x15803d : 0xdc2626;
  const runner = new THREE.Mesh(
    new THREE.BoxGeometry(horizontal ? 2.6 : 0.68, 0.015, horizontal ? 0.68 : 2.05),
    getStdMat(runnerColor, { roughness: 0.88, flatShading: true })
  );
  runner.position.set(cx, y, cz);
  group.add(runner);

  if (variant === 'rival') {
    // Tabletop Kanto Town Map (rolled tubes + open illustrated sheet)
    const mapMat = getStdMat(0xfef3c7, { roughness: 0.85, flatShading: true });
    const map = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.02, 0.76), mapMat);
    map.position.set(cx, y + 0.012, cz - 0.12);
    map.rotation.y = 0.06;
    group.add(map);
    const land = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.01, 0.42), getStdMat(0x22c55e, { roughness: 0.88, flatShading: true }));
    land.position.set(cx + 0.04, y + 0.026, cz - 0.14);
    group.add(land);
    const sea = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.01, 0.46), getStdMat(0x38bdf8, { roughness: 0.6, flatShading: true }));
    sea.position.set(cx - 0.24, y + 0.025, cz - 0.10);
    group.add(sea);
    const redPin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.08), getStdMat(0xef4444, { roughness: 0.5, flatShading: true }));
    redPin.position.set(cx + 0.16, y + 0.04, cz - 0.16);
    group.add(redPin);
  } else {
    // Cozy teapot & two ceramic teacups
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 8), getStdMat(0xf8fafc, { roughness: 0.42, flatShading: true }));
    pot.position.set(cx, y + 0.09, cz);
    group.add(pot);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.05, 8), getStdMat(runnerColor, { roughness: 0.45, flatShading: true }));
    lid.position.set(cx, y + 0.19, cz);
    group.add(lid);
    for (const sz of [-0.52, 0.52]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.09, 7), getStdMat(0xfef3c7, { roughness: 0.45, flatShading: true }));
      cup.position.set(cx + (sz > 0 ? 0.16 : -0.16), y + 0.045, cz + sz);
      group.add(cup);
    }
  }
}

function addWallPlaque(group, x, z, { kind = 'diploma', y = 1.48, w = 1.02, h = 0.72, yaw = 0 } = {}) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = yaw;
  group.add(grp);

  const frameColor = kind === 'town_map' ? 0x78350f : kind === 'photo' ? 0x451a03 : 0x92400e;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), getStdMat(frameColor, { roughness: 0.68, flatShading: true }));
  grp.add(frame);

  if (kind === 'town_map') {
    const sea = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, h - 0.12, 0.03), getStdMat(0x38bdf8, { roughness: 0.75, flatShading: true }));
    sea.position.z = 0.03;
    grp.add(sea);
    const kanto = new THREE.Mesh(new THREE.BoxGeometry((w - 0.24) * 0.78, (h - 0.22) * 0.62, 0.035), getStdMat(0x4ade80, { roughness: 0.85, flatShading: true }));
    kanto.position.set(0.06, 0.04, 0.035);
    grp.add(kanto);
    const mtn = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.04), getStdMat(0x94a3b8, { roughness: 0.85, flatShading: true }));
    mtn.position.set(-0.08, 0.12, 0.038);
    grp.add(mtn);
    const route = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.042), getStdMat(0xef4444, { roughness: 0.7, flatShading: true }));
    route.position.set(0.05, -0.02, 0.04);
    grp.add(route);
  } else if (kind === 'diploma') {
    const paper = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, h - 0.12, 0.03), getStdMat(0xfef3c7, { roughness: 0.85, flatShading: true }));
    paper.position.z = 0.03;
    grp.add(paper);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w - 0.22, h - 0.22, 0.032), getStdMat(0xca8a04, { roughness: 0.55, flatShading: true }));
    trim.position.z = 0.032;
    grp.add(trim);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(w - 0.28, h - 0.28, 0.035), getStdMat(0xfffbeb, { roughness: 0.88, flatShading: true }));
    inner.position.z = 0.035;
    grp.add(inner);
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 8), getStdMat(0xdc2626, { roughness: 0.55, flatShading: true }));
    seal.rotation.x = Math.PI * 0.5;
    seal.position.set(w * 0.22, -h * 0.16, 0.045);
    grp.add(seal);
  } else if (kind === 'scroll') {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(w + 0.10, 0.06, 0.08), getStdMat(0x5c2b0e, { roughness: 0.7, flatShading: true }));
    rod.position.set(0, h * 0.5, 0.02);
    grp.add(rod);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, h - 0.08, 0.03), getStdMat(0xfaf3e0, { roughness: 0.9, flatShading: true }));
    cloth.position.z = 0.03;
    grp.add(cloth);
    const ink = new THREE.Mesh(new THREE.BoxGeometry(0.16, h * 0.55, 0.035), getStdMat(0x1e293b, { roughness: 0.9, flatShading: true }));
    ink.position.z = 0.035;
    grp.add(ink);
  } else {
    const mat = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, h - 0.12, 0.03), getStdMat(kind === 'photo' ? 0xd6d3d1 : 0xf1f5f9, { roughness: 0.82, flatShading: true }));
    mat.position.z = 0.03;
    grp.add(mat);
    const accent = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, h * 0.42, 0.036), getStdMat(kind === 'photo' ? 0x78716c : 0x0284c7, { roughness: 0.78, flatShading: true }));
    accent.position.set(0, 0.03, 0.035);
    grp.add(accent);
  }
}

function addBedroomDeskAndNotebook(group, spec) {
  const deskWood = getStdMat(0x7c4a21, { roughness: 0.78, flatShading: true });
  const deskTop = getStdMat(0xd4a373, { roughness: 0.72, flatShading: true });
  const drawerFrontMat = getStdMat(0x9a6234, { roughness: 0.76, flatShading: true });
  const brassMat = getStdMat(0xca8a04, { roughness: 0.45, metalness: 0.35, flatShading: true });
  const creamMat = getStdMat(0xfef9ee, { roughness: 0.84, flatShading: true });
  const legMat = getStdMat(0x5c3416, { roughness: 0.82, flatShading: true });

  // Single cohesive oak study desk spanning (1..2, 1) flush against the continuous north wall
  const p1 = interiorTileToLocal(spec, 1, 1);
  const p2 = interiorTileToLocal(spec, 2, 1);
  const cx = (p1.x + p2.x) * 0.5;
  const cz = p1.z - 0.04;
  const wSpan = S * 1.94;
  const depth = S * 0.84;

  const top = new THREE.Mesh(new THREE.BoxGeometry(wSpan, 0.08, depth), deskTop);
  top.position.set(cx, 0.70, cz);
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(wSpan - 0.14, 0.11, depth - 0.14), deskWood);
  apron.position.set(cx, 0.605, cz);
  group.add(apron);

  // Right-side drawer pedestal with two recessed drawer fronts & brass pulls
  const drawX = p2.x - 0.05;
  const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, depth - 0.12), deskWood);
  drawer.position.set(drawX, 0.30, cz);
  drawer.castShadow = true;
  drawer.receiveShadow = true;
  group.add(drawer);
  for (const dy of [0.22, 0.44]) {
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.16, 0.04), drawerFrontMat);
    front.position.set(drawX, dy, cz + (depth - 0.12) * 0.5 + 0.01);
    group.add(front);
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.045), brassMat);
    pull.position.set(drawX, dy, cz + (depth - 0.12) * 0.5 + 0.035);
    group.add(pull);
  }

  // Left-side solid wood legs framing knee space at (1, 1)
  for (const lz of [-0.32, 0.32]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.66, 0.10), legMat);
    leg.position.set(p1.x - 0.46, 0.33, cz + lz);
    leg.castShadow = true;
    group.add(leg);
  }

  // Tucked wooden study chair cleanly inside tile (1, 1) knee space
  addTuckedDiningChair(group, p1.x + 0.06, cz + 0.14, Math.PI, 0x78350f, 0x2563eb);

  // Open blue Trainer Notebook + cream pages + tiny pencil on left-center of desk
  const nbX = p1.x + 0.05;
  const bookCover = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 0.38), getStdMat(0x2563eb, { roughness: 0.75, flatShading: true }));
  bookCover.position.set(nbX, 0.755, cz + 0.06);
  bookCover.rotation.y = -0.14;
  group.add(bookCover);
  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.035, 0.32), creamMat);
  pages.position.set(nbX, 0.765, cz + 0.06);
  pages.rotation.y = -0.14;
  group.add(pages);
  const pencil = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 0.24), getStdMat(0xeab308, { roughness: 0.6, flatShading: true }));
  pencil.position.set(nbX + 0.32, 0.752, cz + 0.08);
  pencil.rotation.y = 0.28;
  group.add(pencil);

  // Red pen cup + warm glowing brass desk lamp on right of desk
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.14, 7), getStdMat(0xdc2626, { roughness: 0.55, flatShading: true }));
  cup.position.set(p2.x + 0.18, 0.81, cz - 0.16);
  group.add(cup);

  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.05, 8), brassMat);
  lampBase.position.set(p2.x - 0.16, 0.765, cz - 0.16);
  group.add(lampBase);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 6), brassMat);
  lampStem.position.set(p2.x - 0.16, 0.94, cz - 0.16);
  group.add(lampStem);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.20, 8), getEmissiveMat(0xfef08a, 0xeab308, 0.35, { roughness: 0.6, flatShading: true }));
  lampShade.position.set(p2.x - 0.16, 1.12, cz - 0.16);
  group.add(lampShade);

  // Framed Kanto Town Map mounted cleanly on the solid north wall face at tx = 2 (avoids window at tx = 1)
  const wallPt = interiorTileToLocal(spec, 2, 0);
  addWallPlaque(group, wallPt.x, wallPt.z + S * 0.5 + 0.045, { kind: 'town_map', y: 1.38, w: 0.74, h: 0.56, yaw: 0 });

  // Cozy ultra-flat woven bedroom rugs (purely visual, zero collision changes)
  const rugTrimMat = getStdMat(0xb91c1c, { roughness: 0.92, flatShading: true });
  const rugCenterMat = getStdMat(0xfef3c7, { roughness: 0.94, flatShading: true });
  const addFlatRug = (tx, ty, outerW, outerD, innerW, innerD) => {
    const rp = interiorTileToLocal(spec, tx, ty);
    const outer = new THREE.Mesh(new THREE.BoxGeometry(outerW, 0.012, outerD), rugTrimMat);
    outer.position.set(rp.x, 0.006, rp.z);
    outer.receiveShadow = true;
    outer.castShadow = false;
    group.add(outer);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.014, innerD), rugCenterMat);
    inner.position.set(rp.x, 0.007, rp.z);
    inner.receiveShadow = true;
    inner.castShadow = false;
    group.add(inner);
  };
  addFlatRug(3, 6.0, 2.28, 1.38, 1.96, 1.06);
  addFlatRug(1.0, 6.5, 0.78, 1.62, 0.58, 1.40);
}

function addLabOakDeskWithPokedexes(group, spec) {
  const p0 = interiorTileToLocal(spec, 0, 1);
  const p3 = interiorTileToLocal(spec, 3, 1);
  const cx = (p0.x + p3.x) * 0.5;
  const cz = p0.z;
  const bodyMat = getStdMat(0x475569, { roughness: 0.72, flatShading: true });
  const trimMat = getStdMat(0x0284c7, { roughness: 0.55, flatShading: true });
  const topMat = getStdMat(0xf1f5f9, { roughness: 0.62, flatShading: true });

  const desk = new THREE.Mesh(new THREE.BoxGeometry(S * 3.92, 0.72, S * 0.86), bodyMat);
  desk.position.set(cx, 0.36, cz);
  desk.castShadow = true;
  desk.receiveShadow = true;
  group.add(desk);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(S * 3.92, 0.08, 0.05), trimMat);
  stripe.position.set(cx, 0.60, cz + S * 0.43);
  group.add(stripe);

  const top = new THREE.Mesh(new THREE.BoxGeometry(S * 3.98, 0.08, S * 0.94), topMat);
  top.position.set(cx, 0.76, cz);
  top.receiveShadow = true;
  group.add(top);

  // Two crisp red Pokédexes resting at (2,1) and (3,1)!
  const dexBodyMat = getStdMat(0xdc2626, { roughness: 0.46, flatShading: true });
  const dexLensMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.55);
  const dexTrimMat = getStdMat(0x1e293b, { roughness: 0.5, flatShading: true });
  for (const tx of [2, 3]) {
    const dp = interiorTileToLocal(spec, tx, 1);
    const dex = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.52), dexBodyMat);
    dex.position.set(dp.x, 0.84, dp.z + 0.04);
    dex.castShadow = true;
    group.add(dex);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 8), dexLensMat);
    lens.position.set(dp.x - 0.11, 0.89, dp.z - 0.13);
    group.add(lens);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.22), dexTrimMat);
    screen.position.set(dp.x + 0.04, 0.89, dp.z + 0.06);
    group.add(screen);
  }

  // Open research binder & brass microscope at (0,1),(1,1)
  const bPos = interiorTileToLocal(spec, 0.4, 1);
  const binder = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.40), getStdMat(0x1d4ed8, { roughness: 0.72, flatShading: true }));
  binder.position.set(bPos.x, 0.825, bPos.z);
  group.add(binder);
  const mPos = interiorTileToLocal(spec, 1.2, 1);
  const scopeBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.30), dexTrimMat);
  scopeBase.position.set(mPos.x, 0.83, mPos.z);
  group.add(scopeBase);
  const scopeArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), getStdMat(0xcbd5e1, { roughness: 0.4, metalness: 0.4 }));
  scopeArm.position.set(mPos.x, 1.02, mPos.z - 0.08);
  scopeArm.rotation.x = 0.25;
  group.add(scopeArm);
}

function addClinicalWallDecor(group, spec, { nurseX, wallY, doorXs }) {
  // Sleek clinical medical monitor bay behind Nurse Joe & healing machine
  const mCenter = interiorTileToLocal(spec, nurseX + 0.5, wallY);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(S * 2.55, 0.92, 0.14), getStdMat(0xf1f5f9, { roughness: 0.5, flatShading: true }));
  housing.position.set(mCenter.x, 1.56, mCenter.z + S * 0.50);
  housing.castShadow = false;
  group.add(housing);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(S * 2.62, 0.10, 0.16), getStdMat(0xe11d48, { roughness: 0.55, flatShading: true }));
  trim.position.set(mCenter.x, 2.04, mCenter.z + S * 0.50);
  group.add(trim);

  const scr = new THREE.Mesh(new THREE.BoxGeometry(S * 2.22, 0.62, 0.04), getEmissiveMat(0x0f172a, 0x0ea5e9, 0.22));
  scr.position.set(mCenter.x, 1.56, mCenter.z + S * 0.57);
  group.add(scr);

  const ecg = new THREE.Mesh(new THREE.BoxGeometry(S * 1.86, 0.06, 0.03), getEmissiveMat(0x22d3ee, 0x06b6d4, 0.65));
  ecg.position.set(mCenter.x, 1.60, mCenter.z + S * 0.595);
  group.add(ecg);

  const bar2 = new THREE.Mesh(new THREE.BoxGeometry(S * 1.24, 0.04, 0.03), getEmissiveMat(0x34d399, 0x10b981, 0.6));
  bar2.position.set(mCenter.x - 0.30, 1.44, mCenter.z + S * 0.595);
  group.add(bar2);

  // Medical cross badge beside monitors
  const crossMat = getStdMat(0xe11d48, { roughness: 0.5, flatShading: true });
  const cH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.04), crossMat);
  cH.position.set(mCenter.x + S * 0.85, 1.46, mCenter.z + S * 0.60);
  group.add(cH);
  const cV = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.04), crossMat);
  cV.position.set(mCenter.x + S * 0.85, 1.46, mCenter.z + S * 0.60);
  group.add(cV);

  // Framed Twin Cable Club Link Doors in exact non-warp `d` tiles
  const frameMat = getStdMat(0x475569, { roughness: 0.58, metalness: 0.2, flatShading: true });
  const leafMat = getStdMat(0x1e293b, { roughness: 0.45, metalness: 0.28, flatShading: true });
  const glassMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.25, { roughness: 0.2, flatShading: true });
  const handleMat = getStdMat(0xeab308, { roughness: 0.4, metalness: 0.4 });
  doorXs.forEach((dtx, i) => {
    const dp = interiorTileToLocal(spec, dtx, wallY);
    const doorZ = dp.z + S * 0.44;
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.02, 0.22), frameMat);
    frameL.position.set(dp.x - S * 0.44, 1.01, doorZ);
    group.add(frameL);
    const frameR = frameL.clone();
    frameR.position.x = dp.x + S * 0.44;
    group.add(frameR);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(S * 1.04, 0.20, 0.26), frameMat);
    lintel.position.set(dp.x, 1.98, doorZ);
    group.add(lintel);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(S * 0.74, 1.88, 0.08), leafMat);
    leaf.position.set(dp.x, 0.94, doorZ - 0.04);
    group.add(leaf);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(S * 0.44, 0.56, 0.04), glassMat);
    pane.position.set(dp.x, 1.38, doorZ + 0.01);
    group.add(pane);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.06), handleMat);
    bar.position.set(dp.x, 0.92, doorZ + 0.02);
    group.add(bar);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.05), getStdMat(i === 0 ? 0x2563eb : 0xe11d48, { roughness: 0.5, flatShading: true }));
    plaque.position.set(dp.x, 1.98, doorZ + 0.14);
    group.add(plaque);
  });
}

function addWaitingLoungeSofa(group, cx, cz, { width = 2.25, sofaHex = 0xe11d48, woodHex = 0x94a3b8 } = {}) {
  const sofaMat = getStdMat(sofaHex, { roughness: 0.82, flatShading: true });
  const cushionMat = getStdMat(0xf8fafc, { roughness: 0.84, flatShading: true });
  const baseMat = getStdMat(0x334155, { roughness: 0.72, flatShading: true });
  const tableMat = getStdMat(woodHex, { roughness: 0.65, flatShading: true });
  const glassMat = getStdMat(0xbae6fd, { roughness: 0.25, metalness: 0.1, flatShading: true });

  // Plush waiting sofa on the south half facing north (-Z)
  const sz = cz + 0.42;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, 0.82), baseMat);
  plinth.position.set(cx, 0.07, sz);
  group.add(plinth);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.28, 0.74), sofaMat);
  seat.position.set(cx, 0.28, sz);
  seat.castShadow = true;
  seat.receiveShadow = true;
  group.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(width, 0.62, 0.20), sofaMat);
  back.position.set(cx, 0.50, sz + 0.30);
  back.castShadow = true;
  group.add(back);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.82), sofaMat);
    arm.position.set(cx + side * (width * 0.5 - 0.08), 0.38, sz);
    group.add(arm);
  }
  const trim = new THREE.Mesh(new THREE.BoxGeometry(width - 0.32, 0.06, 0.54), cushionMat);
  trim.position.set(cx, 0.43, sz - 0.04);
  group.add(trim);

  // Low magazine/coffee table on the north half
  const tz = cz - 0.54;
  const tBase = new THREE.Mesh(new THREE.BoxGeometry(width * 0.76, 0.32, 0.62), tableMat);
  tBase.position.set(cx, 0.16, tz);
  tBase.castShadow = true;
  group.add(tBase);
  const tTop = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 0.05, 0.68), glassMat);
  tTop.position.set(cx, 0.34, tz);
  group.add(tTop);
  const mag1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.22), getStdMat(0xf59e0b, { roughness: 0.8, flatShading: true }));
  mag1.position.set(cx - 0.28, 0.375, tz + 0.04);
  mag1.rotation.y = 0.22;
  group.add(mag1);
  const mag2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.20), getStdMat(0x2563eb, { roughness: 0.8, flatShading: true }));
  mag2.position.set(cx + 0.24, 0.375, tz - 0.04);
  mag2.rotation.y = -0.18;
  group.add(mag2);
}

function addMartRegister(group, x, z) {
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.36), getStdMat(0x334155, { roughness: 0.55, flatShading: true }));
  base.position.set(x, 1.00, z);
  base.castShadow = true;
  group.add(base);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.08), getEmissiveMat(0x38bdf8, 0x0284c7, 0.35));
  screen.position.set(x, 1.14, z - 0.08);
  group.add(screen);
  const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.04), getStdMat(0xe2e8f0, { roughness: 0.5 }));
  drawer.position.set(x, 0.99, z + 0.19);
  group.add(drawer);
}

function addBillMainframeDecor(group, spec) {
  // Glowing cyan circular teleporter rings right under cryoTank hero GLBs at (1,2) and (6,2)
  const padMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.58, { roughness: 0.25, flatShading: true });
  const ringMat = getStdMat(0x334155, { roughness: 0.55, metalness: 0.35, flatShading: true });
  for (const tx of [1, 6]) {
    const tp = interiorTileToLocal(spec, tx, 2);
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.68, 0.05, 12), ringMat);
    outer.position.set(tp.x, 0.025, tp.z);
    group.add(outer);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.02, 12), padMat);
    glow.position.set(tp.x, 0.052, tp.z);
    group.add(glow);
  }

  // Bill's Mainframe Data Desk on (2,4) next to pcTerminal at (1,4)
  const mp = interiorTileToLocal(spec, 2, 4);
  const deskMat = getStdMat(0x334155, { roughness: 0.6, metalness: 0.22, flatShading: true });
  const topMat = getStdMat(0xe2e8f0, { roughness: 0.55, flatShading: true });
  const rack = new THREE.Mesh(new THREE.BoxGeometry(S * 0.92, 0.92, S * 0.80), deskMat);
  rack.position.set(mp.x, 0.46, mp.z);
  rack.castShadow = true;
  group.add(rack);
  const top = new THREE.Mesh(new THREE.BoxGeometry(S * 0.98, 0.08, S * 0.86), topMat);
  top.position.set(mp.x, 0.96, mp.z);
  group.add(top);
  const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.04), getEmissiveMat(0x22d3ee, 0x06b6d4, 0.62));
  ledStrip.position.set(mp.x, 0.64, mp.z + S * 0.41);
  group.add(ledStrip);
  const amberLed = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.04), getEmissiveMat(0xf59e0b, 0xd97706, 0.6));
  amberLed.position.set(mp.x - 0.18, 0.36, mp.z + S * 0.41);
  group.add(amberLed);
  // Subtle floor cable connecting mainframe to left & right teleporter pods
  const cableMat = getStdMat(0x0284c7, { roughness: 0.6, flatShading: true });
  const pLeft = interiorTileToLocal(spec, 1, 3);
  const cLeft = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.03, S * 1.8), cableMat);
  cLeft.position.set(pLeft.x, 0.015, pLeft.z);
  group.add(cLeft);
}

function addSafariVitrine(group, x, z) {
  const geo = sharedGeo('safari_vitrine_v1', () => {
    const plinth = new THREE.BoxGeometry(0.96, 0.72, 0.88);
    const rim = new THREE.BoxGeometry(1.02, 0.08, 0.94);
    const relic = new THREE.DodecahedronGeometry(0.22, 0);
    const glass = new THREE.BoxGeometry(0.80, 0.50, 0.72);
    const merged = mergePartGeometries([
      { geo: plinth, pos: [0, 0.36, 0], color: 0x78350f },
      { geo: rim, pos: [0, 0.76, 0], color: 0xd97706 },
      { geo: relic, pos: [0, 0.96, 0], color: 0xeab308 },
      { geo: glass, pos: [0, 1.04, 0], color: 0xbae6fd },
    ]);
    [plinth, rim, relic, glass].forEach((g) => g.dispose());
    return merged;
  });
  const m = new THREE.Mesh(geo, getStdMat(0xffffff, { roughness: 0.52, flatShading: true, vertexColors: true }));
  m.position.set(x, 0, z);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
}

function addDirectoryKiosk(group, x, z, accentHex = 0x0284c7) {
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.94, 0.42), getStdMat(0x334155, { roughness: 0.55, flatShading: true }));
  base.position.set(x, 0.47, z);
  base.castShadow = true;
  group.add(base);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.68, 0.14), getStdMat(accentHex, { roughness: 0.5, flatShading: true }));
  board.position.set(x, 1.24, z);
  group.add(board);
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.04), getStdMat(0xf8fafc, { roughness: 0.7, flatShading: true }));
  face.position.set(x, 1.24, z + 0.075);
  group.add(face);
}

function addPatioUmbrella(group, x, z, canopyHex = 0x0284c7) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), getStdMat(0x475569, { roughness: 0.5, metalness: 0.35 }));
  pole.position.set(x, 1.0, z);
  group.add(pole);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.46, 8), getStdMat(canopyHex, { roughness: 0.8, flatShading: true }));
  canopy.position.set(x, 2.04, z);
  canopy.castShadow = true;
  group.add(canopy);
}

function addGymStatueMesh(parentGroup, x, z, accentColor) {
  // Procedural statue lives in its own group so the real gym_statue.glb can replace it once loaded.
  const group = new THREE.Group();
  parentGroup.add(group);
  const plinthMat = getStdMat(0x64748b, { roughness: 0.82, flatShading: true });
  const crestMat = getStdMat(accentColor, { roughness: 0.58, metalness: 0.18, flatShading: true });
  const goldMat = getStdMat(0xeab308, { roughness: 0.42, metalness: 0.36, flatShading: true });

  const base = new THREE.Mesh(sharedGeo('gymStBase', () => new THREE.CylinderGeometry(0.46, 0.52, 0.28, 8)), plinthMat);
  base.position.set(x, 0.14, z);
  base.castShadow = false;
  group.add(base);

  const col = new THREE.Mesh(sharedGeo('gymStCol', () => new THREE.CylinderGeometry(0.28, 0.32, 0.92, 8)), plinthMat);
  col.position.set(x, 0.74, z);
  col.castShadow = true;
  group.add(col);

  const head = new THREE.Mesh(sharedGeo('gymStOrb', () => new THREE.DodecahedronGeometry(0.28, 0)), crestMat);
  head.position.set(x, 1.42, z);
  head.castShadow = false;
  group.add(head);

  const plaque = new THREE.Mesh(sharedGeo('gymStPlaque', () => new THREE.BoxGeometry(0.36, 0.24, 0.06)), goldMat);
  plaque.position.set(x, 0.76, z + 0.30);
  group.add(plaque);
  return group;
}

function addTeleportCapsule(group, x, z) {
  const baseMat = getStdMat(0x334155, { roughness: 0.58, metalness: 0.3, flatShading: true });
  const glassMat = getStdMat(0x7dd3fc, { roughness: 0.22, metalness: 0.1, transparent: true, opacity: 0.72, flatShading: true });
  const base = new THREE.Mesh(sharedGeo('capBase', () => new THREE.CylinderGeometry(0.52, 0.56, 0.18, 10)), baseMat);
  base.position.set(x, 0.09, z);
  base.castShadow = false;
  group.add(base);
  const tube = new THREE.Mesh(sharedGeo('capTube', () => new THREE.CylinderGeometry(0.44, 0.44, 1.56, 10)), glassMat);
  tube.position.set(x, 0.96, z);
  group.add(tube);
  const cap = new THREE.Mesh(sharedGeo('capTop', () => new THREE.CylinderGeometry(0.54, 0.50, 0.18, 10)), baseMat);
  cap.position.set(x, 1.82, z);
  group.add(cap);
}

// ---------------------------------------------------------------------------
// Canonical Room Population (Items, Boulders, Trainers, NPCs, Puzzles, Gates)
// ---------------------------------------------------------------------------

const GYM_META = {
  pewter_gym: { title: 'PEWTER GYM', badgeId: 'boulder_badge', leaderId: 'gym_pewter', fallbackLeader: 'Brock Joe', accent: 0x78716c },
  cerulean_gym: { title: 'CERULEAN GYM', badgeId: 'cascade_badge', leaderId: 'gym_cerulean', fallbackLeader: 'Misty Joe', accent: 0x0ea5e9 },
  vermilion_gym: { title: 'VERMILION GYM', badgeId: 'thunder_badge', leaderId: 'gym_vermilion', fallbackLeader: 'Lt. Surge Joe', accent: 0xeab308 },
  celadon_gym: { title: 'CELADON GYM', badgeId: 'rainbow_badge', leaderId: 'gym_celadon', fallbackLeader: 'Erika Joe', accent: 0x22c55e },
  fuchsia_gym: { title: 'FUCHSIA GYM', badgeId: 'soul_badge', leaderId: 'gym_fuchsia', fallbackLeader: 'Koga Joe', accent: 0xa855f7 },
  saffron_gym: { title: 'SAFFRON GYM', badgeId: 'marsh_badge', leaderId: 'gym_saffron', fallbackLeader: 'Sabrina Joe', accent: 0xc084fc },
  cinnabar_gym: { title: 'CINNABAR GYM', badgeId: 'volcano_badge', leaderId: 'gym_cinnabar', fallbackLeader: 'Blaine Joe', accent: 0xf97316 },
  viridian_gym: { title: 'VIRIDIAN GYM', badgeId: 'earth_badge', leaderId: 'gym_viridian', fallbackLeader: 'Giovanni Joe', accent: 0xd97706 },
};

const CINNABAR_QUIZZES = [
  {
    question: 'Quiz #1: How many Copolla Gym Badges are needed to challenge the Indigo League?',
    choices: ['8 Badges', '5 Badges', '10 Badges'],
    correctIndex: 0,
    trainerId: 'cinnabar_quiz_1',
  },
  {
    question: 'Quiz #2: Which three types hit Fire-type Copollamons super-effectively?',
    choices: ['Water, Ground, Rock', 'Grass, Bug, Ice', 'Electric, Normal, Poison'],
    correctIndex: 0,
    trainerId: 'cinnabar_quiz_2',
  },
  {
    question: 'Quiz #3: What status ailment can Blaine Joe’s Fire Blast inflict?',
    choices: ['Burn', 'Freeze', 'Sleep'],
    correctIndex: 0,
    trainerId: 'cinnabar_quiz_3',
  },
  {
    question: 'Quiz #4: Caterpiejoe evolves into Metapodjoe! True or false?',
    choices: ['True', 'False', 'Only with a Thunder Stone'],
    correctIndex: 0,
    trainerId: 'cinnabar_quiz_1',
  },
  {
    question: 'Quiz #5: Electric-type moves have no effect on which Copollamon type?',
    choices: ['Ground', 'Water', 'Flying'],
    correctIndex: 0,
    trainerId: 'cinnabar_quiz_2',
  },
  {
    question: 'Quiz #6: Which Gym Badge boosts Speed and is won right here on Cinnabar Island?',
    choices: ['Volcano Badge', 'Boulder Badge', 'Marsh Badge'],
    correctIndex: 0,
    trainerId: 'cinnabar_quiz_3',
  },
];

const BG_EVENT_DIALOGUES = {
  TEXT_REDSHOUSE1F_TV: ['TV', ['There is a movie on TV. Four boys are walking on railroad tracks. Better get going too!']],
  TEXT_MUSEUM2F_SPACE_SHUTTLE_SIGN: ['Space Shuttle Columbia', ['A sleek scale model of the Space Shuttle launched from Copolla!']],
  TEXT_MUSEUM2F_MOON_STONE_SIGN: ['Moon Stone Exhibit', ['Meteorite fragments found on Mt. Moon! Certain Copollamons evolve when exposed to one.']],
  TEXT_CELADONMART1F_DIRECTORY_SIGN: ['Dept. Store Directory', ['1F: Service Counter | 2F: Trainer Goods | 3F: TV Game Shop | 4F: Wiseman Gifts | 5F: Drugstore | Roof: Vending Machines!']],
  TEXT_CELADONMART1F_CURRENT_FLOOR_SIGN: ['1F: Service Counter', ['Welcome to Celadon Dept. Store! Take the stairs or elevator to browse every floor.']],
  TEXT_CELADONMART2F_CURRENT_FLOOR_SIGN: ['2F: Trainer’s Market', ['Top-tier Potions, Status Healers, and TMs for seasoned Copolla Trainers!']],
  TEXT_CELADONMART3F_CURRENT_FLOOR_SIGN: ['3F: TV Game Shop', ['Featuring the latest Copollaverse 16-bit cartridges and RPG classics!']],
  TEXT_CELADONMART4F_CURRENT_FLOOR_SIGN: ['4F: Wiseman Gifts', ['Evolution Stones and Copolla Dolls for your favorite partners!']],
  TEXT_CELADONMART5F_CURRENT_FLOOR_SIGN: ['5F: Drugstore', ['Vitamins and stat-boosting supplements for serious League challengers!']],
  TEXT_CELADONMARTROOF_CURRENT_FLOOR_SIGN: ['Rooftop Square', ['Enjoy the Celadon breeze and grab a chilled drink from the vending machines!']],
  TEXT_CELADONMARTELEVATOR: ['Dept. Store Elevator', ['Step over to the wall panel to select a floor.']],
  TEXT_CELADONMANSION1F_MANAGERS_SUITE_SIGN: ['Celadon Condominiums 1F', ['Manager’s Suite — Visitors welcome!']],
  TEXT_CELADONMANSION2F_MEETING_ROOM_SIGN: ['2F Meeting Room', ['Copollaverse Development Studio — Meeting in progress.']],
  TEXT_CELADONMANSION3F_DEV_ROOM_SIGN: ['3F Development Room', ['Copollamon All-Joe Version — Programming Team Headquarters!']],
  TEXT_CELADONMANSION3F_GAME_PROGRAM_PC: ['Programmer’s PC', ['It is the game program! Messing with it could bug out the whole Copolla region!']],
  TEXT_CELADONMANSION3F_PLAYING_GAME_PC: ['Designer’s PC', ['Someone is playtesting Copollamon right now!']],
  TEXT_CELADONMANSION3F_GAME_SCRIPT_PC: ['Writer’s PC', ['It’s the dialogue script! Better not spoil the ending!']],
  TEXT_CELADONMANSIONROOF_HOUSE_SIGN: ['I KNOW EVERYTHING!', ['An old notebook rests by the rooftop terrace door.']],
  TEXT_CINNABARLAB_PHOTO: ['Lab Founder Photo', ['A framed photo of Dr. Fuji, the original founder of Cinnabar Research Lab!']],
  TEXT_CINNABARLAB_MEETING_ROOM_SIGN: ['Meeting Room', ['West Wing: Copollamon Trade & Research Lounge.']],
  TEXT_CINNABARLAB_R_AND_D_SIGN: ['R-and-D Room', ['Center Wing: Move Testing & Metronome Research.']],
  TEXT_CINNABARLAB_TESTING_ROOM_SIGN: ['Testing Room', ['East Wing: Ancient Fossil Resurrection Chamber.']],
  TEXT_CINNABARLABMETRONOMEROOM_PC_KEYBOARD: ['Research Keyboard', ['Research logs on TM35 Metronome flicker across the terminal.']],
  TEXT_CINNABARLABMETRONOMEROOM_PC_MONITOR: ['Lab Monitor', ['Telemetry reads: "Fossil DNA extraction nominal."']],
  TEXT_CINNABARLABMETRONOMEROOM_AMBER_PIPE: ['Amber Conduit', ['Warm golden light pulses inside the specimen pipe.']],
  TEXT_POKEMONFANCLUB_SIGN_1: ['Fan Club Rules', ['Rule 1: Listen politely when someone brags about their favorite Copollamon!']],
  TEXT_POKEMONFANCLUB_SIGN_2: ['Fan Club Notice', ['Please refrain from shouting while Chairman Joe speaks about Rapidashjoe!']],
  TEXT_WARDENSHOUSE_DISPLAY_LEFT: ['Safari Specimen Case', ['Memorabilia from Safari Zone expeditions across Copolla!']],
  TEXT_WARDENSHOUSE_DISPLAY_RIGHT: ['Safari Photos', ['Snapshots of rare Kangaskhanjoe and Taurosjoe herds in the Safari Zone!']],
  TEXT_CERULEANTRASHEDHOUSE_WALL_HOLE: ['Wall Breach', ['Team Rocket blasted a hole straight through the back wall to escape!']],
};

function mapRoomTrainersToObjectEvents(roomId, spec) {
  const roomTrainers = Object.values(TRAINERS).filter((t) => t && t.interiorId === roomId);
  const objs = spec.objectEvents || [];
  const usedObjIdx = new Set();
  const assignments = new Map();

  const pickObj = (pred) => {
    for (let i = 0; i < objs.length; i++) {
      if (usedObjIdx.has(i)) continue;
      if (pred(objs[i])) {
        usedObjIdx.add(i);
        return objs[i];
      }
    }
    return null;
  };

  // Pass 1: exact trainerClass match for Gym Leaders, E4, Rocket grunts, Rival
  const classRules = [
    ['gym_pewter', (o) => o.trainerClass === 'OPP_BROCK'],
    ['gym_cerulean', (o) => o.trainerClass === 'OPP_MISTY'],
    ['gym_vermilion', (o) => o.trainerClass === 'OPP_LT_SURGE'],
    ['gym_celadon', (o) => o.trainerClass === 'OPP_ERIKA'],
    ['gym_fuchsia', (o) => o.trainerClass === 'OPP_KOGA'],
    ['gym_saffron', (o) => o.trainerClass === 'OPP_SABRINA'],
    ['gym_cinnabar', (o) => o.trainerClass === 'OPP_BLAINE'],
    ['gym_viridian', (o) => o.trainerClass === 'OPP_GIOVANNI'],
    ['e4_lorelei', (o) => o.trainerClass === 'OPP_LORELEI'],
    ['e4_bruno', (o) => o.trainerClass === 'OPP_BRUNO'],
    ['e4_agatha', (o) => o.trainerClass === 'OPP_AGATHA'],
    ['e4_lance', (o) => o.trainerClass === 'OPP_LANCE'],
    ['champion_rival', (o) => o.sprite === 'SPRITE_BLUE'],
    ['rival_lab', (o) => o.trainerClass === 'OPP_RIVAL1'],
    ['corner_poster_grunt', (o) => o.trainerClass === 'OPP_ROCKET'],
    ['cerulean_swimmer_1', (o) => o.trainerClass === 'OPP_SWIMMER'],
    ['karate_master', (o) => o.trainerClass === 'OPP_BLACKBELT' && o.trainerId === 1],
    ['dojo_blackbelt_1', (o) => o.trainerClass === 'OPP_BLACKBELT' && o.trainerId !== 1],
    ['cinnabar_quiz_1', (o) => o.trainerClass === 'OPP_BURGLAR' && o.y === 8 && o.x === 17],
    ['cinnabar_quiz_2', (o) => o.trainerClass === 'OPP_SUPER_NERD' && o.y === 4 && o.x === 11],
    ['cinnabar_quiz_3', (o) => o.trainerClass === 'OPP_BURGLAR' && o.y === 8 && o.x === 11],
    ['cinnabar_jr', (o) => o.trainerClass === 'OPP_SUPER_NERD' && o.y === 8 && o.x === 3],
  ];

  for (const [tid, pred] of classRules) {
    const tr = roomTrainers.find((t) => t.id === tid);
    if (!tr) continue;
    const obj = pickObj(pred);
    if (obj) assignments.set(tid, obj);
  }

  // Pass 2: match remaining trainers (like *_jr) to remaining trainer objectEvents
  for (const tr of roomTrainers) {
    if (assignments.has(tr.id)) continue;
    const obj = pickObj((o) => Boolean(o.trainerClass)) || pickObj(() => false);
    if (obj) assignments.set(tr.id, obj);
  }

  return { roomTrainers, assignments, usedObjIdx };
}

function populateExactInteriorEntities(interiors, room, spec, tiles, style, specialCoords) {
  const { w, h } = room.tileGrid;
  const placeAt = (tx, ty, fallbackYaw = 0) => {
    const pt = findNearestWalkable(tiles, w, h, tx, ty, 3);
    const l = interiorTileToLocal(spec, pt.x, pt.y);
    return { ...l, tx: pt.x, ty: pt.y, yaw: pickOpenAdjacentYaw(tiles, w, h, pt.x, pt.y, fallbackYaw) };
  };

  // 1. Canonical spec.items
  for (const item of spec.items || []) {
    const p = interiorTileToLocal(spec, item.x, item.y);
    interiors._addInteriorItemOrb(room, {
      id: item.id,
      storyFlag: item.id,
      itemId: item.itemId,
      qty: 1,
      x: p.x,
      z: p.z,
    });
  }

  // 2. Canonical spec.boulders
  for (const b of spec.boulders || []) {
    const start = interiorTileToLocal(spec, b.x, b.y);
    const destTile = findPushDestination(tiles, w, h, b.x, b.y);
    const dest = interiorTileToLocal(spec, destTile.x, destTile.y);
    interiors._addStrengthBoulder(room, b.id, start.x, start.z, dest.x, dest.z, 0);
  }

  // 3. Trainers from TRAINERS matching interiorId (except rival_lab which uses rival_lab_npc)
  const { roomTrainers, assignments, usedObjIdx } = mapRoomTrainersToObjectEvents(room.id, spec);
  for (const tr of roomTrainers) {
    if (tr.id === 'rival_lab') continue;
    const obj = assignments.get(tr.id);
    const tx = obj ? obj.x : Math.floor(w * 0.5);
    const ty = obj ? obj.y : Math.floor(h * 0.4);
    const pt = findNearestWalkable(tiles, w, h, tx, ty, 2);
    const l = interiorTileToLocal(spec, pt.x, pt.y);
    const yaw = obj?.dir && obj.dir !== 'NONE' ? dirStrToYaw(obj.dir) : 0;
    interiors._addTrainerById(room, tr.id, {
      x: l.x,
      z: l.z,
      yaw,
      interactRadius: tr.isGymLeader || tr.isEliteFour || tr.isChampion ? 2.7 : 2.4,
    });
  }

  // 3b. Compiled Gen 1 gym / dojo trainers (deduplicated against existing room.entities)
  const existingTrainerIds = new Set(room.entities.map((e) => e.id));
  for (const tr of POKERED_ALL_INTERIOR_TRAINERS[room.id] || []) {
    if (!tr || existingTrainerIds.has(tr.id)) continue;
    existingTrainerIds.add(tr.id);
    const l = interiorTileToLocal(spec, tr.tx, tr.ty);
    interiors._addTrainerEntity(room, tr, {
      x: l.x,
      z: l.z,
      yaw: typeof tr.yaw === 'number' ? tr.yaw : 0,
      interactRadius: 2.4,
    });
  }

  // 3c. In-game NPC trades belonging to interior rooms (Route 2 Aide House, Cinnabar Lab)
  const roomTrades = POKERED_IN_GAME_TRADES.filter((t) => t.roomId === room.id);
  const tradeCoordSet = new Set(roomTrades.map((t) => `${t.tx},${t.ty}`));
  for (const trade of roomTrades) {
    const pt = findNearestWalkable(tiles, w, h, trade.tx, trade.ty, 2);
    const l = interiorTileToLocal(spec, pt.x, pt.y);
    interiors._addNpcEntity(room, {
      id: trade.id,
      kind: 'npc_trade',
      trade,
      x: l.x,
      z: l.z,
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

  // 4. Room-specific canonical interactive entities, NPCs, puzzles & gates
  switch (room.id) {
    case 'bedroom_2f': {
      const pc = interiorTileToLocal(spec, 0, 1);
      room.entities.push({
        id: 'bedroom_pc',
        kind: 'bedroom_pc',
        x: pc.x,
        z: pc.z + S * 0.4,
        interactRadius: 2.3,
        label: "Check {PLAYER}'s PC",
      });
      const tv = interiorTileToLocal(spec, 3, 4);
      room.entities.push({
        id: 'bedroom_tv',
        kind: 'bedroom_tv',
        x: tv.x,
        z: tv.z + S * 0.45,
        interactRadius: 2.2,
        label: 'Check Retro Console & TV',
      });
      break;
    }

    case 'house_1f': {
      const mp = placeAt(5, 4);
      interiors._addNpcEntity(room, {
        id: 'mom',
        kind: 'mom',
        npc: NPCS.mom,
        x: mp.x,
        z: mp.z,
        yaw: -Math.PI * 0.5,
        label: 'Talk to Mama Joe (Heal Party)',
        interactRadius: 2.5,
      });
      break;
    }

    case 'prof_lab': {
      const oakPos = placeAt(5, 2);
      interiors._addNpcEntity(room, {
        id: 'prof_copolla',
        kind: 'professor',
        npc: NPCS.prof_copolla,
        x: oakPos.x,
        z: oakPos.z,
        yaw: 0,
        label: 'Talk to Prof. Joe',
        interactRadius: 2.8,
        checkVisible: () =>
          Boolean(
            interiors.state.hasStarter ||
              interiors.state.storyFlags.has('oak_lab_escort_done') ||
              interiors._labOakArriving
          ),
      });

      const starters = [
        { tx: 6, ty: 3, speciesId: 'pyrojoe', speciesLabel: 'Charjoe', fallback: 0xef4444 },
        { tx: 7, ty: 3, speciesId: 'aquajoe', speciesLabel: 'Squirtjoe', fallback: 0x3b82f6 },
        { tx: 8, ty: 3, speciesId: 'bulbajoe', speciesLabel: 'Bulbajoe', fallback: 0x22c55e },
      ];
      for (const s of starters) {
        const sp = interiorTileToLocal(spec, s.tx, s.ty);
        const ballEnt = {
          id: `ball_${s.speciesId}`,
          kind: 'starter_ball',
          speciesId: s.speciesId,
          speciesLabel: s.speciesLabel,
          inst: null,
          x: sp.x,
          z: sp.z,
          interactRadius: 2.1,
        };
        room.entities.push(ballEnt);
        interiors._starterBalls.push(ballEnt);

        const pBall = instantiateModel('/models/joeball.glb', {
          targetHeight: 0.42,
          fallbackColor: s.fallback,
        }).then((ballInst) => {
          ballEnt.inst = ballInst;
          ballInst.root.position.set(sp.x, 0.84, sp.z);
          if (!interiors.state.hasStarter) ballInst.root.visible = true;
          else if (s.speciesId === interiors.state.starterId) ballInst.root.visible = false;
          else if (s.speciesId === interiors.state.rivalStarterId) {
            ballInst.root.visible = !interiors.state.labRivalDone && !interiors._rivalBallPicked;
          } else {
            ballInst.root.visible = true;
          }
          room.group.add(ballInst.root);
        });
        room._pendingModels.push(pBall);
      }

      const rvPos = placeAt(4, 3);
      const rivalAlertSprite = createAlertSprite();
      if (rivalAlertSprite) rivalAlertSprite.position.set(0, 2.15, 0);
      const rivalObstacleRef = {
        x: rvPos.x,
        z: rvPos.z,
        radius: 0.52,
        checkVisible: () => !interiors.state.labRivalDone,
      };
      room.circles.push(rivalObstacleRef);
      interiors._rivalLabEntity = {
        id: 'rival_lab',
        kind: 'rival_lab_npc',
        inst: null,
        alertSprite: rivalAlertSprite,
        obstacleRef: rivalObstacleRef,
        x: rvPos.x,
        z: rvPos.z,
        yaw: 0,
        interactRadius: 2.5,
        checkVisible: () => !interiors.state.labRivalDone || Boolean(interiors._rivalLabDeparting),
      };
      room.entities.push(interiors._rivalLabEntity);
      const pRival = instantiateModel(TRAINERS.rival_lab?.modelUrl || '/models/npcs/rival.glb', {
        targetHeight: 1.62,
        fallbackColor: 0xf43f5e,
      }).then((rivalInst) => {
        const rival = interiors._rivalLabEntity;
        rival.inst = rivalInst;
        rivalInst.root.position.set(rival.x, 0, rival.z);
        rivalInst.root.rotation.y = rival.yaw;
        rivalInst.play('Idle');
        rivalInst.root.visible = !interiors.state.labRivalDone || Boolean(interiors._rivalLabDeparting);
        if (rivalAlertSprite) rivalInst.root.add(rivalAlertSprite);
        room.group.add(rivalInst.root);
      });
      room._pendingModels.push(pRival);

      const pcPos = interiorTileToLocal(spec, 4, 0);
      room.entities.push({
        id: 'lab_pc',
        kind: 'npc',
        x: pcPos.x,
        z: pcPos.z + S * 0.45,
        interactRadius: 2.2,
        label: 'Inspect Lab Research PC',
        npc: {
          id: 'lab_pc',
          name: 'Lab Research PC',
          dialogue: [
            "There's an e-mail message on Prof. Joe's screen!",
            '"Calling all Copollamon Trainers! The elite Trainers of the Copollamon League await at Indigo Plateau!"',
          ],
        },
      });

      const a1 = placeAt(2, 10);
      interiors._addStoryNpc(room, {
        id: 'lab_aide_1',
        name: "Prof. Joe's Aide",
        modelUrl: '/models/npcs/scientist_joe.glb',
        x: a1.x,
        z: a1.z,
        yaw: 0,
        dialogue: ["I'm one of Prof. Joe's Lab Aides! Catch 10 species in your Joedex and visit Route 2 Gatehouse for HM05 Flash!"],
      });
      const a2 = placeAt(8, 10);
      interiors._addStoryNpc(room, {
        id: 'lab_aide_2',
        name: 'Lab Researcher Joe',
        modelUrl: '/models/npcs/scientist_joe.glb',
        x: a2.x,
        z: a2.z,
        yaw: 0,
        dialogue: ['Every Copollamon in Copolla wears Prof. Joe’s serene smile!'],
      });
      break;
    }

    case 'rival_house': {
      const dp = placeAt(2, 3);
      const daisyData = interiors._getStoryNpcData('daisy_joe', {
        name: 'Daisy Joe',
        role: 'story',
        modelUrl: '/models/npcs/daisy_joe.glb',
        giftKeyItemId: 'town_map',
        storyFlag: 'got_town_map',
      });
      interiors._addStoryNpc(room, {
        ...daisyData,
        modelUrl: daisyData.modelUrl || '/models/npcs/daisy_joe.glb',
        x: dp.x,
        z: dp.z,
        yaw: Math.PI * 0.5,
        label: daisyData.label || 'Talk to Daisy Joe (Town Map)',
      });
      break;
    }

    case 'joe_center': {
      const np = interiorTileToLocal(spec, 3, 1);
      interiors._addNpcEntity(room, {
        id: 'nurse_joe',
        kind: 'heal',
        npc: NPCS.nurse_joe,
        x: np.x,
        z: np.z,
        yaw: 0,
        label: 'Heal Party (Nurse Joe)',
        interactRadius: 3.1,
      });
      const pc = interiorTileToLocal(spec, 13, 3);
      room.entities.push({
        id: 'pc_terminal',
        kind: 'pc_terminal',
        x: pc.x - S * 0.35,
        z: pc.z,
        interactRadius: 2.3,
        label: 'Open Copolla PC Terminal',
      });
      const tp = placeAt(11, 2);
      interiors._addNpcEntity(room, {
        id: 'trader_joe',
        kind: 'trade',
        npc: NPCS.trader_joe,
        x: tp.x,
        z: tp.z,
        yaw: 0,
        label: 'Trade with Trader Joe',
        interactRadius: 2.5,
      });
      const dc = placeAt(10, 5);
      interiors._addNpcEntity(room, {
        id: 'daycare_host',
        kind: 'daycare',
        npc: NPCS.daycare_host,
        x: dc.x,
        z: dc.z,
        yaw: -Math.PI * 0.5,
        label: 'Visit Joe-Daycare (Daycare Joe)',
        interactRadius: 2.4,
      });
      const cc = placeAt(9, 1);
      interiors._addNpcEntity(room, {
        id: 'cable_club_attendant',
        kind: 'cable_club',
        x: cc.x,
        z: cc.z,
        yaw: 0,
        label: 'Visit Cable Club (Trade Center / Colosseum)',
        interactRadius: 3.0,
        npc: {
          id: 'cable_club_attendant',
          name: 'Cable Club Attendant Joe',
          modelUrl: '/models/npcs/nurse_joe.glb',
          dialogue: ['Welcome to the Cable Club! Choose Trade Center or Colosseum to link up!'],
        },
      });
      const mk = placeAt(5, 4);
      interiors._addNpcEntity(room, {
        id: 'mtmoon_magikarp_salesman',
        kind: 'magikarp_salesman',
        x: mk.x,
        z: mk.z,
        yaw: 0,
        label: 'Talk to Shady Salesman (₽500)',
        interactRadius: 2.5,
        checkVisible: () => interiors.currentReturnDoorId === 'joe_center_mtmoon',
        npc: {
          id: 'mtmoon_magikarp_salesman',
          name: 'Shady Salesman Joe',
          modelUrl: '/models/npcs/hiker_joe.glb',
          dialogue: ["Psst! Just for you, kid—a genuine Magikarpjoe for only ₽500! No refunds!"],
        },
      });
      const jp = placeAt(2, 4);
      interiors._addNpcEntity(room, {
        id: 'pewter_jigglypuff',
        kind: 'jigglypuff',
        x: jp.x,
        z: jp.z,
        yaw: Math.PI * 0.5,
        targetHeight: 0.72,
        label: 'Listen to Jigglypuffjoe',
        interactRadius: 2.4,
        checkVisible: () => interiors.currentReturnDoorId === 'joe_center_pewter',
        npc: {
          id: 'pewter_jigglypuff',
          name: 'Jigglypuffjoe',
          modelUrl: '/models/creatures/jigglypuffjoe.glb',
          dialogue: ['Puu-pupuuu... ♪ (Jigglypuffjoe sings a soothing lullaby!)'],
        },
      });
      break;
    }

    case 'joe_mart': {
      const cp = interiorTileToLocal(spec, 0, 5);
      interiors._addNpcEntity(room, {
        id: 'mart_clerk',
        kind: 'shop',
        npc: NPCS.mart_clerk,
        x: cp.x,
        z: cp.z,
        yaw: Math.PI * 0.5,
        label: 'Shop with Clerk Joe',
        interactRadius: 3.0,
      });
      const y1 = placeAt(5, 5);
      interiors._addStoryNpc(room, {
        id: 'joe_mart_patron',
        name: 'Shopper Joe',
        modelUrl: '/models/npcs/mama_joe.glb',
        x: y1.x,
        z: y1.z,
        yaw: 0,
        dialogue: ['Stock up on Antidotes and Escape Ropes before heading into caves!'],
      });
      break;
    }

    case 'joe_corner': {
      const posterPos = interiorTileToLocal(spec, 9, 4);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.12, 0.06), getStdMat(0x1e293b, { roughness: 0.6, flatShading: true }));
      frame.position.set(posterPos.x, 1.25, posterPos.z + S * 0.51);
      room.group.add(frame);
      const face = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.03), getStdMat(0xb91c1c, { roughness: 0.55, flatShading: true }));
      face.position.set(posterPos.x, 1.25, posterPos.z + S * 0.53);
      room.group.add(face);
      room.entities.push({
        id: 'rocket_poster',
        kind: 'rocket_poster',
        x: posterPos.x,
        z: posterPos.z + S * 0.65,
        interactRadius: 2.3,
      });

      const ap = placeAt(5, 6);
      interiors._addNpcEntity(room, {
        id: 'arcade_host',
        kind: 'slots',
        npc: NPCS.arcade_host,
        x: ap.x,
        z: ap.z,
        yaw: 0,
        label: 'Play Joe-Corner Slots (Dealer Joe)',
        interactRadius: 2.5,
      });

      const cashPos = interiorTileToLocal(spec, 3, 6);
      interiors._addNpcEntity(room, {
        id: 'joe_corner_cashier',
        kind: 'prize_corner',
        tab: 'cashier',
        x: cashPos.x,
        z: cashPos.z,
        yaw: 0,
        label: 'Buy Game Coins (Cashier)',
        interactRadius: 3.0,
        npc: {
          id: 'joe_corner_cashier',
          name: 'Game Corner Cashier Joe',
          modelUrl: '/models/npcs/mart_clerk.glb',
          dialogue: ['Need Game Coins for the slot machines? Exchange ₽1,000 for 50 Coins right here!'],
        },
      });

      // Wire interactive slot cabinets along the slot aisles
      for (const [sx, sz] of [[1, 10], [7, 10], [13, 10], [19, 10]]) {
        const sp = interiorTileToLocal(spec, sx, sz);
        room.entities.push({
          id: `slot_machine_${sx}_${sz}`,
          kind: 'slots',
          x: sp.x,
          z: sp.z,
          interactRadius: 1.9,
          label: 'Play Joe-Corner Slots',
        });
      }

      // Free-coin patron story NPCs
      const coinPatrons = [
        {
          id: 'game_corner_coin_patron_1',
          name: 'Lucky Gambler Joe',
          modelUrl: '/models/npcs/gambler_joe.glb',
          tx: 3,
          ty: 12,
          storyFlag: 'gc_free_coins_1',
          coinAmount: 10,
          dialogue: ['Here, take 10 coins for the slots!'],
        },
        {
          id: 'game_corner_coin_patron_2',
          name: 'High-Roller Beauty Joe',
          modelUrl: '/models/npcs/beauty_joe.glb',
          tx: 9,
          ty: 11,
          storyFlag: 'gc_free_coins_2',
          coinAmount: 20,
          dialogue: ["Today's my lucky day! Take 20 coins!"],
        },
        {
          id: 'game_corner_coin_patron_3',
          name: 'Jackpot Gentleman Joe',
          modelUrl: '/models/npcs/gentleman_joe.glb',
          tx: 15,
          ty: 13,
          storyFlag: 'gc_free_coins_3',
          coinAmount: 20,
          dialogue: ['I won big! Have 20 spare coins!'],
        },
      ];
      for (const patron of coinPatrons) {
        const pos = placeAt(patron.tx, patron.ty);
        const ent = interiors._addStoryNpc(room, {
          id: patron.id,
          name: patron.name,
          modelUrl: patron.modelUrl,
          x: pos.x,
          z: pos.z,
          yaw: pos.yaw,
          storyFlag: patron.storyFlag,
          dialogue: patron.dialogue,
        });
        Object.assign(ent.storyNpc, {
          kindType: 'coin_patron',
          coinAmount: patron.coinAmount,
        });
      }
      break;
    }

    case 'joe_corner_prize_room': {
      for (let i = 0; i < 3; i++) {
        const vx = 2 + i * 2;
        const vp = interiorTileToLocal(spec, vx, 1);
        interiors._addNpcEntity(room, {
          id: `prize_vendor_${i + 1}`,
          kind: 'prize_corner',
          tab: 'prizes',
          collide: false,
          x: vp.x,
          z: vp.z,
          yaw: 0,
          interactRadius: 3.0,
          label: 'Exchange Coins for Prizes',
          npc: {
            id: `prize_vendor_${i + 1}`,
            name: `Prize Exchange Clerk #${i + 1}`,
            modelUrl: '/models/npcs/mart_clerk.glb',
            dialogue: [
              'Welcome to the Celadon Game Corner Prize Exchange!',
              i === 0
                ? 'Exchange Coins for rare Copollamons like Porygonjoe and Dratinijoe!'
                : i === 1
                ? 'We stock powerful TM moves for your Coin winnings!'
                : 'Keep spinning those 3-reel slots next door!',
            ],
          },
        });
      }
      break;
    }

    case 'fighting_dojo': {
      const dNpc = placeAt(6, 4);
      interiors._addStoryNpc(room, {
        id: 'dojo_disciple_npc',
        name: 'Karate Disciple Kenji Joe',
        modelUrl: '/models/npcs/blackbelt_joe.glb',
        x: dNpc.x,
        z: dNpc.z,
        yaw: 0,
        dialogue: [
          'Defeat Master Koichi Joe on the dais and he’ll let you choose Hitmonleejoe or Hitmonchanjoe!',
        ],
      });
      const disciples = [
        { id: 'dojo_hitmonlee', speciesId: 'hitmonleejoe', speciesLabel: 'Hitmonleejoe', tx: 4, ty: 1, color: 0xd97706 },
        { id: 'dojo_hitmonchan', speciesId: 'hitmonchanjoe', speciesLabel: 'Hitmonchanjoe', tx: 5, ty: 1, color: 0xef4444 },
      ];
      for (const d of disciples) {
        const dp = interiorTileToLocal(spec, d.tx, d.ty);
        const ped = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.76), getStdMat(0x57534e, { roughness: 0.8, flatShading: true }));
        ped.position.set(dp.x, 0.36, dp.z);
        ped.castShadow = true;
        room.group.add(ped);
        room.circles.push({ x: dp.x, z: dp.z, radius: 0.44 });

        const taken = () => interiors.state.storyFlags.has('dojo_disciple_taken');
        const pedestalEnt = {
          id: d.id,
          kind: 'dojo_pedestal',
          speciesId: d.speciesId,
          speciesLabel: d.speciesLabel,
          inst: null,
          x: dp.x,
          z: dp.z,
          interactRadius: 2.1,
          storyNpc: {
            id: d.id,
            name: `${d.speciesLabel} Pedestal`,
            storyFlag: 'dojo_disciple_taken',
            giftSpeciesId: d.speciesId,
            giftLevel: 30,
            dialogue: [`{PLAYER} chose Lv.30 ${d.speciesLabel} as your Fighting Dojo disciple!`],
          },
        };
        room.entities.push(pedestalEnt);
        interiors._dynamicSyncCallbacks.push(() => {
          if (pedestalEnt.inst?.root) pedestalEnt.inst.root.visible = !taken();
        });
        const pBall = instantiateModel('/models/joeball.glb', {
          targetHeight: 0.40,
          fallbackColor: d.color,
        }).then((ball) => {
          pedestalEnt.inst = ball;
          ball.root.position.set(dp.x, 0.74, dp.z);
          ball.root.visible = !taken();
          room.group.add(ball.root);
        });
        room._pendingModels.push(pBall);
      }
      break;
    }

    case 'indigo_lobby': {
      const np = interiorTileToLocal(spec, 7, 5);
      interiors._addNpcEntity(room, {
        id: 'indigo_nurse',
        kind: 'heal',
        npc: NPCS.nurse_joe || { id: 'nurse_joe', name: 'Nurse Joe', modelUrl: '/models/npcs/nurse_joe.glb' },
        x: np.x,
        z: np.z,
        yaw: 0,
        label: 'Heal Party (Nurse Joe)',
        interactRadius: 3.1,
      });
      const cp = interiorTileToLocal(spec, 0, 5);
      interiors._addNpcEntity(room, {
        id: 'indigo_clerk',
        kind: 'shop',
        shopId: 'indigo_lobby',
        npc: NPCS.mart_clerk || { id: 'mart_clerk', name: 'Clerk Joe', modelUrl: '/models/npcs/mart_clerk.glb' },
        x: cp.x,
        z: cp.z,
        yaw: Math.PI * 0.5,
        label: 'Shop with Clerk Joe',
        interactRadius: 3.0,
      });
      const pc = interiorTileToLocal(spec, 15, 7);
      room.entities.push({
        id: 'indigo_pc',
        kind: 'pc_terminal',
        x: pc.x - S * 0.35,
        z: pc.z,
        interactRadius: 2.3,
        label: 'Open Copolla PC Terminal',
      });
      const gp = placeAt(4, 9);
      interiors._addStoryNpc(room, {
        id: 'indigo_reception_guard',
        name: 'League Reception Guard',
        modelUrl: '/models/npcs/gate_guard.glb',
        x: gp.x,
        z: gp.z,
        yaw: 0,
        dialogue: [
          'Welcome to Indigo Plateau, {PLAYER}! Collect all 8 Copolla Gym Badges to enter the Elite Four chambers.',
        ],
      });
      break;
    }

    case 'hall_of_fame': {
      const oak = placeAt(5, 2);
      interiors._addStoryNpc(room, {
        id: 'hall_of_fame_oak',
        name: 'Prof. Joe',
        modelUrl: '/models/npcs/prof_copolla.glb',
        x: oak.x,
        z: oak.z,
        yaw: 0,
        dialogue: [
          'Congratulations, Champion {PLAYER}! Your victorious Copollamons are recorded forever in the Hall of Fame!',
        ],
      });
      const rec = interiorTileToLocal(spec, 4.5, 1);
      room.entities.push({
        id: 'hall_of_fame_machine',
        kind: 'npc',
        x: rec.x,
        z: rec.z + S * 0.4,
        interactRadius: 2.3,
        label: 'Inspect Hall of Fame Terminal',
        npc: {
          id: 'hall_of_fame_machine',
          name: 'Hall of Fame Terminal',
          dialogue: ['Indigo League Champions & their partners are enshrined in this golden ledger!'],
        },
      });
      break;
    }

    case 'celadon_dept_elevator': {
      const ep = interiorTileToLocal(spec, 3, 0);
      room.entities.push({
        id: 'celadon_dept_elevator_panel',
        kind: 'elevator_panel',
        complex: 'celadon_dept',
        x: ep.x,
        z: ep.z + S * 0.4,
        interactRadius: 2.3,
        label: 'Operate Dept. Store Elevator Panel',
      });
      break;
    }

    case 'celadon_dept_roof': {
      const vp = interiorTileToLocal(spec, 10.5, 1);
      const vendData = interiors._getStoryNpcData('celadon_vending_machine', {
        name: 'Rooftop Vending Machine',
        role: 'story',
        kindType: 'vending_machine',
        storyFlag: 'bought_fresh_water',
        giftKeyItemId: 'fresh_water',
        cost: 200,
      });
      room.entities.push({
        id: 'celadon_vending_machine',
        kind: 'story_npc',
        npc: vendData,
        storyNpc: vendData,
        x: vp.x,
        z: vp.z + S * 0.6,
        interactRadius: 2.3,
        label: 'Use Rooftop Vending Machine',
      });
      const gp = placeAt(5, 5);
      interiors._addStoryNpc(room, {
        id: 'celadon_dept_thirsty_girl',
        name: 'Thirsty Rooftop Girl Joe',
        modelUrl: '/models/npcs/lass_joe.glb',
        x: gp.x,
        z: gp.z,
        yaw: 0,
        kindType: 'rooftop_thirsty_girl',
        label: 'Talk to Thirsty Rooftop Girl',
        dialogue: ['I’m so thirsty... If you buy a Fresh Water, Soda Pop, or Lemonade from the vending machine, I’ll trade you a rare TM for it!'],
      });
      break;
    }

    case 'celadon_mansion': {
      const tp = placeAt(1, 5);
      interiors._addStoryNpc(room, {
        id: 'celadon_tea_lady',
        name: 'Celadon Tea Lady Joe',
        modelUrl: '/models/npcs/mama_joe.glb',
        x: tp.x,
        z: tp.z,
        yaw: 0,
        storyFlag: 'celadon_tea_gift',
        giftKeyItemId: 'fresh_water',
        label: 'Talk to Celadon Tea Lady',
        dialogue: ['Here is a bottle of crisp FRESH WATER for your travels—those Saffron Gate Guards look parched!'],
        dialogueSuccess: ['Here you go, {PLAYER}—one bottle of FRESH WATER!'],
        dialogueDone: ['Always stay hydrated while exploring Copolla, dear!'],
      });
      break;
    }

    case 'celadon_mansion_3f': {
      const dp = placeAt(0, 4);
      interiors._addStoryNpc(room, {
        id: 'celadon_game_freak_director',
        name: 'Copollaverse Director Joe',
        modelUrl: '/models/npcs/scientist_joe.glb',
        x: dp.x,
        z: dp.z,
        yaw: 0,
        dialogue: [
          'I’m the Director here at Celadon Condominiums! Catch all 151 species in your Joedex and come show me!',
        ],
      });
      break;
    }

    case 'celadon_mansion_roof_house': {
      const ep = interiorTileToLocal(spec, 4, 3);
      const eeveeTaken = () => interiors.state.storyFlags.has('celadon_eevee_taken');
      const eeveeData = interiors._getStoryNpcData('celadon_eevee', {
        name: 'Celadon Rooftop Gift',
        storyFlag: 'celadon_eevee_taken',
        giftSpeciesId: 'eeveejoe',
        giftLevel: 25,
      });
      const eeveeEnt = {
        id: 'celadon_eevee',
        kind: 'story_npc',
        mesh: null,
        inst: null,
        npc: eeveeData,
        storyNpc: eeveeData,
        x: ep.x,
        z: ep.z,
        interactRadius: 2.3,
        label: eeveeData.label || 'Inspect Mysterious Joeball (Eeveejoe Lv.25)',
        checkVisible: () => !eeveeTaken(),
      };
      room.entities.push(eeveeEnt);
      interiors._dynamicSyncCallbacks.push(() => {
        if (eeveeEnt.mesh) eeveeEnt.mesh.visible = !eeveeTaken();
      });
      const pEevee = instantiateModel('/models/joeball.glb', {
        targetHeight: 0.42,
        fallbackColor: 0xd97706,
      }).then((eeveeBall) => {
        eeveeEnt.inst = eeveeBall;
        eeveeEnt.mesh = eeveeBall.root;
        eeveeBall.root.position.set(ep.x, 0.74, ep.z);
        eeveeBall.root.visible = !eeveeTaken();
        room.group.add(eeveeBall.root);
      });
      room._pendingModels.push(pEevee);
      break;
    }

    case 'pewter_museum': {
      const sp = placeAt(15, 2);
      const sciData = interiors._getStoryNpcData('pewter_museum_scientist', {
        name: 'Pewter Museum Scientist',
        role: 'story',
        modelUrl: '/models/npcs/scientist_joe.glb',
        giftKeyItemId: 'old_amber',
        storyFlag: 'got_old_amber',
      });
      interiors._addStoryNpc(room, {
        ...sciData,
        modelUrl: sciData.modelUrl || '/models/npcs/scientist_joe.glb',
        x: sp.x,
        z: sp.z,
        yaw: 0,
        label: sciData.label || 'Receive Old Amber from Scientist',
      });
      break;
    }

    case 'cinnabar_lab_fossil_room': {
      const fp = placeAt(5, 2);
      const fossilSciData = interiors._getStoryNpcData('cinnabar_fossil_scientist', {
        name: 'Cinnabar Fossil Scientist',
        role: 'story',
        kindType: 'fossil_revive',
        modelUrl: '/models/npcs/scientist_joe.glb',
      });
      const ent = interiors._addNpcEntity(room, {
        id: 'cinnabar_fossil_scientist',
        kind: 'fossil_revive',
        npc: fossilSciData,
        x: fp.x,
        z: fp.z,
        yaw: 0,
        label: fossilSciData.label || 'Revive Ancient Fossils (Cinnabar Lab)',
        interactRadius: 2.6,
      });
      ent.storyNpc = fossilSciData;
      break;
    }

    case 'cinnabar_lab_metronome_room': {
      const mp = placeAt(7, 2);
      interiors._addStoryNpc(room, {
        id: 'cinnabar_metronome_scientist',
        name: 'Lab Scientist Joe',
        modelUrl: '/models/npcs/scientist_joe.glb',
        x: mp.x,
        z: mp.z,
        yaw: 0,
        storyFlag: 'got_tm35_metronome',
        giftItemId: 'tm35_metronome',
        giftQty: 1,
        label: 'Talk to Lab Scientist (TM35 Metronome)',
        dialogue: [
          'Tch-tch-tch! We are researching random move-triggering waves here!',
          'Take this TM35 METRONOME prototype—it can unleash almost any move in Copolla!',
        ],
        dialogueSuccess: [
          '{PLAYER} received TM35 METRONOME from the Cinnabar Lab Scientist!',
        ],
        dialogueDone: [
          'With TM35 METRONOME, even a Clefairyjoe can surprise a Dragonitejoe!',
        ],
      });
      break;
    }

    case 'bike_shop': {
      const bp = placeAt(6, 2);
      const ownerData = interiors._getStoryNpcData('bike_shop_owner', {
        name: 'Bike Shop Owner Joe',
        role: 'story',
        modelUrl: '/models/npcs/mart_clerk.glb',
        requiresKeyItemId: 'bike_voucher',
        giftKeyItemId: 'bicycle',
        storyFlag: 'got_bicycle',
      });
      interiors._addStoryNpc(room, {
        ...ownerData,
        modelUrl: ownerData.modelUrl || '/models/npcs/mart_clerk.glb',
        x: bp.x,
        z: bp.z,
        yaw: -Math.PI * 0.5,
        interactRadius: 2.8,
        label: ownerData.label || 'Redeem Bike Voucher for Bicycle',
      });
      break;
    }

    case 'vermilion_fan_club': {
      const cp = placeAt(3, 1);
      const chairData = interiors._getStoryNpcData('vermilion_fan_club_chairman', {
        name: 'Fan Club Chairman Joe',
        role: 'story',
        modelUrl: '/models/npcs/mr_fuji.glb',
        giftKeyItemId: 'bike_voucher',
        storyFlag: 'got_bike_voucher',
      });
      interiors._addStoryNpc(room, {
        ...chairData,
        modelUrl: chairData.modelUrl || '/models/npcs/mr_fuji.glb',
        x: cp.x,
        z: cp.z,
        yaw: 0,
        label: chairData.label || 'Listen to Chairman Joe (Bike Voucher)',
      });
      break;
    }

    case 'route16_fly_house': {
      const gp = placeAt(2, 3);
      const girlData = interiors._getStoryNpcData('route16_fly_girl', {
        name: 'Secret House Girl Joe',
        role: 'story',
        modelUrl: '/models/npcs/lass_joe.glb',
        giftKeyItemId: 'hm02_fly',
        storyFlag: 'got_hm02_fly',
      });
      interiors._addStoryNpc(room, {
        ...girlData,
        modelUrl: girlData.modelUrl || '/models/npcs/lass_joe.glb',
        x: gp.x,
        z: gp.z,
        yaw: 0,
        label: girlData.label || 'Talk to Secret House Girl (HM02 Fly)',
      });
      break;
    }

    case 'route2_aide_house': {
      const ap = placeAt(2, 4);
      const aideData = interiors._getStoryNpcData('route2_flash_aide', {
        name: "Prof. Joe's Aide",
        role: 'story',
        modelUrl: '/models/npcs/scientist_joe.glb',
        requiresPokedexCaught: 10,
        giftKeyItemId: 'hm05_flash',
        storyFlag: 'got_hm05_flash',
      });
      interiors._addStoryNpc(room, {
        ...aideData,
        modelUrl: aideData.modelUrl || '/models/npcs/scientist_joe.glb',
        x: ap.x,
        z: ap.z,
        yaw: 0,
        label: aideData.label || "Talk to Prof. Joe's Aide (HM05 Flash)",
      });
      break;
    }

    case 'route5_daycare': {
      const dp = placeAt(2, 3);
      interiors._addNpcEntity(room, {
        id: 'daycare_host',
        kind: 'daycare',
        npc: NPCS.daycare_host || { id: 'daycare_host', name: 'Daycare Joe', modelUrl: '/models/npcs/mama_joe.glb' },
        x: dp.x,
        z: dp.z,
        yaw: 0,
        label: 'Visit Joe-Daycare (Daycare Joe)',
        interactRadius: 2.6,
      });
      break;
    }

    case 'warden_house': {
      const wp = placeAt(2, 3);
      const wardenData = interiors._getStoryNpcData('safari_warden', {
        name: 'Safari Warden Joe',
        role: 'story',
        modelUrl: '/models/npcs/safari_warden.glb',
        requiresKeyItemId: 'gold_teeth',
        giftKeyItemId: 'hm04_strength',
        storyFlag: 'got_hm04_strength',
      });
      interiors._addStoryNpc(room, {
        ...wardenData,
        modelUrl: wardenData.modelUrl || '/models/npcs/safari_warden.glb',
        x: wp.x,
        z: wp.z,
        yaw: 0,
        label: wardenData.label || 'Return Gold Teeth to Safari Warden',
      });
      break;
    }

    case 'safari_secret_house': {
      const tp = placeAt(5, 4);
      const teethMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.16, 0.26),
        getStdMat(0xeab308, { roughness: 0.35, metalness: 0.35, flatShading: true })
      );
      teethMesh.position.set(tp.x, 0.22, tp.z);
      room.group.add(teethMesh);
      const hasTeeth = () => interiors.state.storyFlags.has('got_gold_teeth') || interiors._hasKeyItem('gold_teeth');
      teethMesh.visible = !hasTeeth();
      interiors._dynamicSyncCallbacks.push(() => {
        teethMesh.visible = !hasTeeth();
      });
      const teethData = {
        id: 'safari_gold_teeth',
        name: 'Lost Gold Teeth',
        storyFlag: 'got_gold_teeth',
        giftKeyItemId: 'gold_teeth',
        dialogue: ['You found the Safari Warden’s GOLD TEETH! Return them to his house in Fuchsia City for HM04 Strength!'],
      };
      room.entities.push({
        id: 'safari_gold_teeth',
        kind: 'story_npc',
        mesh: teethMesh,
        npc: teethData,
        storyNpc: teethData,
        x: tp.x,
        z: tp.z,
        interactRadius: 2.1,
        label: 'Pick up Gold Teeth',
        checkVisible: () => !hasTeeth(),
      });

      const ap = placeAt(3, 3);
      const attData = interiors._getStoryNpcData('safari_secret_house_attendant', {
        name: 'Secret House Attendant',
        role: 'story',
        modelUrl: '/models/npcs/safari_warden.glb',
        giftKeyItemId: 'hm03_surf',
        storyFlag: 'got_hm03_surf',
      });
      interiors._addStoryNpc(room, {
        ...attData,
        modelUrl: attData.modelUrl || '/models/npcs/safari_warden.glb',
        x: ap.x,
        z: ap.z,
        yaw: 0,
        label: attData.label || 'Claim Safari Secret Prize (HM03 Surf)',
      });
      break;
    }

    case 'bills_cottage': {
      const bcPos = placeAt(6, 5);
      const bjPos = placeAt(4, 4);
      const billData = interiors._getStoryNpcData('bill_joe', {
        name: 'Bill Joe (Joemaniac)',
        role: 'story',
        modelUrl: '/models/npcs/bill_joe.glb',
        giftKeyItemId: 'ss_ticket',
        storyFlag: 'bill_helped',
      });
      const billClefairyData = {
        id: 'bill_clefairy',
        name: 'Bill (Clefairyjoe)',
        role: 'story',
        modelUrl: '/models/creatures/clefairyjoe.glb',
        giftKeyItemId: 'ss_ticket',
        storyFlag: 'bill_helped',
        label: 'Help Bill Joe at Sea Cottage',
        dialogue: ["Hey! I'm not a Copollamon—I'm BILL! Help run my Teleporter Separation Unit!"],
      };
      const clefEnt = interiors._addNpcEntity(room, {
        id: 'bill_clefairy',
        kind: 'story_npc',
        npc: billClefairyData,
        x: bcPos.x,
        z: bcPos.z,
        yaw: 0,
        label: billClefairyData.label,
        interactRadius: 2.6,
        checkVisible: () => !interiors.state.storyFlags.has('bill_helped') && !interiors._billTransforming,
      });
      clefEnt.storyNpc = billClefairyData;

      const billEnt = interiors._addNpcEntity(room, {
        id: 'bill_joe',
        kind: 'story_npc',
        npc: billData,
        x: bjPos.x,
        z: bjPos.z,
        yaw: 0,
        label: billData.label || 'Help Bill Joe at Sea Cottage',
        interactRadius: 2.6,
        checkVisible: () => interiors.state.storyFlags.has('bill_helped') || Boolean(interiors._billHumanRevealed),
      });
      billEnt.storyNpc = billData;
      break;
    }

    case 'fuji_house': {
      const fp = placeAt(3, 1);
      interiors._addNpcEntity(room, {
        id: 'mr_fuji_home',
        kind: 'npc',
        x: fp.x,
        z: fp.z,
        yaw: 0,
        label: 'Talk to Mr. Fuji Joe',
        interactRadius: 2.5,
        npc: {
          id: 'mr_fuji_home',
          name: 'Mr. Fuji Joe',
          modelUrl: '/models/npcs/mr_fuji.glb',
          dialogue: ['Thank you for calming Copollamon Tower’s restless spirits, {PLAYER}!'],
        },
      });
      const vp = placeAt(3, 5);
      interiors._addStoryNpc(room, {
        id: 'fuji_house_volunteer',
        name: 'Volunteer Caretaker Joe',
        modelUrl: '/models/npcs/mama_joe.glb',
        x: vp.x,
        z: vp.z,
        yaw: 0,
        dialogue: ['Mr. Fuji Joe cares for orphaned and abandoned Copollamons here in Lavender Town.'],
      });
      break;
    }

    case 'cerulean_trashed_house': {
      const hp = placeAt(2, 1);
      interiors._addStoryNpc(room, {
        id: 'cerulean_trashed_owner',
        name: 'Homeowner Joe',
        modelUrl: '/models/npcs/mr_fuji.glb',
        x: hp.x,
        z: hp.z,
        yaw: 0,
        dialogue: [
          'Those Team Rocket thugs ransacked my house for TM28 Dig and blew a hole straight through the back wall!',
        ],
      });
      const gp = placeAt(5, 6);
      interiors._addStoryNpc(room, {
        id: 'cerulean_trashed_girl',
        name: 'House Resident Joe',
        modelUrl: '/models/npcs/lass_joe.glb',
        x: gp.x,
        z: gp.z,
        yaw: 0,
        dialogue: ['You can slip right out through that wall breach in the north corner!'],
      });
      break;
    }

    default:
      break;
  }

  // 5. Gym Guides & Statues for all 8 Gyms
  const gymMeta = GYM_META[room.id];
  if (gymMeta) {
    const leaderName = TRAINERS[gymMeta.leaderId]?.name || gymMeta.fallbackLeader;
    const guideSource = GYM_GUIDES?.[room.id] || null;
    const guideData = guideSource || {
      gymId: room.id,
      name: 'Gym Guide Joe',
      lines: ['Yo! Champ in the making!', `${leaderName} awaits ahead!`],
    };

    const guideObj = (spec.objectEvents || []).find((o) => o.sprite === 'SPRITE_GYM_GUIDE');
    const gCoord = guideObj
      ? placeAt(guideObj.x, guideObj.y)
      : placeAt(Math.min(w - 2, Math.floor(w * 0.5) + 2), h - 3);
    interiors._addNpcEntity(room, {
      id: `guide_${room.id}`,
      kind: 'gym_guide',
      gymId: room.id,
      guide: guideData,
      npc: {
        id: `guide_${room.id}`,
        name: guideData.name || 'Gym Guide Joe',
        modelUrl: guideData.modelUrl || '/models/npcs/trainer_scout.glb',
        dialogue: guideData.lines || [],
      },
      x: gCoord.x,
      z: gCoord.z,
      yaw: 0,
      label: 'Talk to Gym Guide Joe',
      interactRadius: 2.4,
    });

    const heroHasGymStatues = Boolean(GYM_STATUE_PAIRS[room.id]?.length);
    specialCoords.gymStatues.forEach(([sx, sy], i) => {
      const p = interiorTileToLocal(spec, sx, sy);
      if (!heroHasGymStatues) {
        const procStatue = addGymStatueMesh(room.group, p.x, p.z, gymMeta.accent);
        const statueHolder = new THREE.Group();
        statueHolder.position.set(p.x, 0, p.z);
        room.group.add(statueHolder);
        attachRoomGlb(interiors, room, statueHolder, HERO_URLS.gymStatue, {
          h: 1.85,
          hide: [procStatue],
          fallbackColor: gymMeta.accent,
        });
      }
      room.entities.push({
        id: `statue_${room.id}_${i}`,
        kind: 'gym_statue',
        gymId: room.id,
        badgeId: gymMeta.badgeId,
        leaderName,
        gymTitle: gymMeta.title,
        lines: [`${gymMeta.title} · Leader: ${leaderName}`, `Certified Trainers: ${leaderName}`],
        x: p.x,
        z: p.z,
        interactRadius: 2.3,
        label: `Read Gym Statue (${leaderName})`,
      });
    });
  }

  // 6. Vermilion Gym Trash Cans + Electric Lock Barrier
  if (room.id === 'vermilion_gym') {
    const puzzleCans = specialCoords.trashCans
      .filter(([, ty]) => ty >= 7)
      .sort((a, b) => (a[1] - b[1]) || (a[0] - b[0]));
    puzzleCans.forEach(([tx, ty], canIndex) => {
      const p = interiorTileToLocal(spec, tx, ty);
      room.entities.push({
        id: `vermilion_can_${canIndex}`,
        kind: 'trash_can',
        canIndex,
        x: p.x,
        z: p.z,
        interactRadius: 1.75,
      });
    });
    if (specialCoords.gateATiles.length) {
      let sx = 0;
      let sz = 0;
      for (const [gx, gy] of specialCoords.gateATiles) {
        const p = interiorTileToLocal(spec, gx, gy);
        sx += p.x;
        sz += p.z;
      }
      const n = specialCoords.gateATiles.length;
      interiors._addLaserBarrier(room, sx / n, sz / n, n * S, 0.32, 0xfacc15, () => interiors._vermilionSolved);
    }
  }

  // 7. Celadon Gym Cut Bushes
  if (room.id === 'celadon_gym') {
    specialCoords.cutBushes.forEach(([bx, by], i) => {
      const p = interiorTileToLocal(spec, bx, by);
      interiors._addCutBush(room, `celadon_gym_bush_${i + 1}`, p.x, p.z);
    });
  }

  // 8. Cinnabar Gym Quiz Gates & Quiz Machines
  if (room.id === 'cinnabar_gym') {
    // Group the 6 quiz gates in Cinnabar Gym (5 horizontal 2-tile gates + 1 vertical 2-tile gate at x=7,y=16..17)
    const gateDefs = [
      { tiles: [[18, 6], [19, 6]], machine: [15, 7], quizIdx: 0 },
      { tiles: [[12, 6], [13, 6]], machine: [10.5, 1], quizIdx: 1 },
      { tiles: [[12, 12], [13, 12]], machine: [9, 7], quizIdx: 2 },
      { tiles: [[7, 16], [7, 17]], machine: [9, 13], quizIdx: 3, vertical: true },
      { tiles: [[4, 12], [5, 12]], machine: [1, 13], quizIdx: 4 },
      { tiles: [[4, 6], [5, 6]], machine: [1, 7], quizIdx: 5 },
    ];
    for (const gd of gateDefs) {
      let cx = 0;
      let cz = 0;
      for (const [gx, gy] of gd.tiles) {
        const p = interiorTileToLocal(spec, gx, gy);
        cx += p.x;
        cz += p.z;
      }
      cx /= gd.tiles.length;
      cz /= gd.tiles.length;
      const wBar = gd.vertical ? 0.32 : gd.tiles.length * S;
      const dBar = gd.vertical ? gd.tiles.length * S : 0.32;
      interiors._addLaserBarrier(room, cx, cz, wBar, dBar, 0xf97316, () => interiors.isCinnabarChamberOpen(gd.quizIdx));

      const mp = interiorTileToLocal(spec, gd.machine[0], gd.machine[1]);
      const q = CINNABAR_QUIZZES[gd.quizIdx];
      room.entities.push({
        id: `cinnabar_quiz_machine_${gd.quizIdx}`,
        kind: 'quiz_machine',
        quizIndex: gd.quizIdx,
        question: q.question,
        choices: q.choices,
        correctIndex: q.correctIndex,
        trainerId: q.trainerId,
        x: mp.x,
        z: mp.z,
        interactRadius: 2.2,
      });
    }
  }

  // 9. E4 Sequential North Gate Laser Barriers
  const e4GateBoss = {
    indigo_league: 'e4_lorelei',
    brunos_room: 'e4_bruno',
    agathas_room: 'e4_agatha',
    lances_room: 'e4_lance',
    champions_room: 'champion_rival',
  }[room.id];
  if (e4GateBoss) {
    const northWarps = room.warps.filter((wr) => wr.ty === 0);
    if (northWarps.length) {
      const avgX = northWarps.reduce((a, wr) => a + wr.x, 0) / northWarps.length;
      const avgZ = northWarps.reduce((a, wr) => a + wr.z, 0) / northWarps.length + S * 0.45;
      interiors._addLaserBarrier(
        room,
        avgX,
        avgZ,
        northWarps.length * S,
        0.28,
        0xf59e0b,
        () => interiors.state.defeatedTrainers.has(e4GateBoss)
      );
    }
  }

  // 10. Celadon Dept clerks (2F-5F)
  if (/^celadon_dept(_[2-5]f)?$/.test(room.id)) {
    const isMartFloor =
      room.id === 'celadon_dept_2f' ||
      room.id === 'celadon_dept_4f' ||
      room.id === 'celadon_dept_5f';
    const clerks = (spec.objectEvents || []).filter((o) => o.sprite === 'SPRITE_CLERK');
    const clerksToSpawn = isMartFloor ? clerks : clerks.slice(0, 1);
    clerksToSpawn.forEach((clerkObj, idx) => {
      const cp = interiorTileToLocal(spec, clerkObj.x, clerkObj.y);
      interiors._addNpcEntity(room, {
        id: idx === 0 ? `${room.id}_clerk` : `${room.id}_clerk_${idx + 1}`,
        kind: 'shop',
        ...(isMartFloor ? { shopId: room.id } : {}),
        npc: NPCS.mart_clerk || { id: 'mart_clerk', name: 'Clerk Joe', modelUrl: '/models/npcs/mart_clerk.glb' },
        x: cp.x,
        z: cp.z,
        yaw: dirStrToYaw(clerkObj.dir),
        label: 'Shop at Celadon Dept. Store',
        interactRadius: 3.0,
      });
    });
  }

  // 11. Generic non-trainer objectEvents & bgEvents for lively rooms
  const skipGenericRooms = new Set(['prof_lab', 'joe_center', 'joe_mart', 'bills_cottage', 'fighting_dojo']);
  if (!skipGenericRooms.has(room.id)) {
    (spec.objectEvents || []).forEach((obj, i) => {
      if (usedObjIdx.has(i) || obj.trainerClass) return;
      if (tradeCoordSet.has(`${obj.x},${obj.y}`)) return;
      if (
        obj.sprite === 'SPRITE_GYM_GUIDE' ||
        obj.sprite === 'SPRITE_NURSE' ||
        obj.sprite === 'SPRITE_CLERK' ||
        obj.sprite === 'SPRITE_POKE_BALL' ||
        obj.sprite === 'SPRITE_BOULDER' ||
        obj.sprite === 'SPRITE_MOM' ||
        obj.sprite === 'SPRITE_DAISY' ||
        obj.sprite === 'SPRITE_WARDEN' ||
        obj.sprite === 'SPRITE_MR_FUJI' ||
        obj.sprite === 'SPRITE_OAK'
      ) {
        return;
      }
      if (room.id === 'celadon_dept_roof' || room.id === 'celadon_mansion' || room.id === 'celadon_mansion_3f') return;
      if (room.id === 'bike_shop' && obj.sprite === 'SPRITE_BIKE_SHOP_CLERK') return;
      if (room.id === 'route16_fly_house' && obj.sprite === 'SPRITE_BRUNETTE_GIRL') return;
      if (room.id === 'route2_aide_house' && obj.sprite === 'SPRITE_SCIENTIST') return;
      if (room.id === 'route5_daycare' && obj.sprite === 'SPRITE_GENTLEMAN') return;
      if (room.id === 'pewter_museum' && obj.x === 15 && obj.y === 2) return;
      if (room.id === 'cinnabar_lab_fossil_room' && obj.x === 5 && obj.y === 2) return;
      if (room.id === 'cinnabar_lab_metronome_room' && obj.x === 7 && obj.y === 2) return;
      if (room.id === 'safari_secret_house' && obj.sprite === 'SPRITE_FISHING_GURU') return;
      if (room.id === 'vermilion_fan_club' && obj.sprite === 'SPRITE_GENTLEMAN') return;
      if (room.id === 'cerulean_trashed_house') return;
      if (room.id === 'indigo_lobby' && obj.sprite === 'SPRITE_LINK_RECEPTIONIST') return;
      if (!isWalkableBase(tileAt(tiles, w, h, obj.x, obj.y))) return;

      const pt = interiorTileToLocal(spec, obj.x, obj.y);
      const modelUrl =
        obj.sprite === 'SPRITE_SCIENTIST'
          ? '/models/npcs/scientist_joe.glb'
          : obj.sprite === 'SPRITE_BEAUTY' || obj.sprite === 'SPRITE_GIRL' || obj.sprite === 'SPRITE_LITTLE_GIRL'
          ? '/models/npcs/lass_joe.glb'
          : '/models/npcs/trainer_scout.glb';
      interiors._addNpcEntity(room, {
        id: `${room.id}_npc_${i}`,
        kind: 'npc',
        x: pt.x,
        z: pt.z,
        yaw: dirStrToYaw(obj.dir),
        interactRadius: 2.2,
        npc: {
          id: `${room.id}_npc_${i}`,
          name: 'Copolla Resident Joe',
          modelUrl,
          dialogue: [`Welcome to ${spec.title || room.id}, {PLAYER}!`],
        },
      });
    });
  }

  for (const bg of spec.bgEvents || []) {
    const info = BG_EVENT_DIALOGUES[bg.textId];
    if (!info) continue;
    const p = interiorTileToLocal(spec, bg.x, bg.y);
    room.entities.push({
      id: `${room.id}_bg_${bg.x}_${bg.y}`,
      kind: 'npc',
      x: p.x,
      z: p.z,
      interactRadius: 2.0,
      label: `Read ${info[0]}`,
      npc: { id: bg.textId, name: info[0], dialogue: info[1] },
    });
  }
}

// ---------------------------------------------------------------------------
// Main Entry: buildExactPokeredInterior
// ---------------------------------------------------------------------------

export function buildExactPokeredInterior(interiors, roomId, idx, spec) {
  const offsetX = idx * interiors._roomSpacingX;
  const halfW = spec.w * S * 0.5;
  const halfD = spec.h * S * 0.5;
  const style = getInteriorStyle(spec, roomId);
  const { pal, mats } = style;
  const tiles = new Uint8Array(decodeInteriorTiles(roomId));

  // Architectural wall theme (procedural textured walls + wall-detail fixtures)
  const wallTheme = getWallThemeConfig(roomId, spec.tileset, spec.complex);
  const wallTextured = !wallTheme.skip;
  const wallMats = wallTextured
    ? {
        wall: getWallSurfaceMaterial(wallTheme.textureStyle, wallTheme.wallColor, { repeat: [1, 2] }),
        wallDeep: getStdMat(wallTheme.wallDeepColor, { roughness: 0.94, metalness: 0.02, flatShading: true }),
        baseboard: getStdMat(wallTheme.baseboardColor, { roughness: 0.78, metalness: 0.06, flatShading: true }),
        wainscot: getStdMat(wallTheme.wainscotColor, { roughness: 0.8, metalness: 0.04, flatShading: true }),
        cornice: getStdMat(wallTheme.corniceColor, { roughness: 0.76, metalness: 0.08, flatShading: true }),
      }
    : mats;

  // Replace Vermilion GATE_A in tileGrid with FLOOR so _isDungeonTileSolid doesn't tie it to mansionSwitchState
  const gateATiles = [];
  if (roomId === 'vermilion_gym') {
    for (let ty = 0; ty < spec.h; ty++) {
      for (let tx = 0; tx < spec.w; tx++) {
        const k = ty * spec.w + tx;
        if (tiles[k] === INTERIOR_TILES.GATE_A) {
          gateATiles.push([tx, ty]);
          tiles[k] = INTERIOR_TILES.FLOOR;
        }
      }
    }
  }

  const grp = new THREE.Group();
  grp.name = `Room_${roomId}`;
  grp.position.set(offsetX, interiors._stageY, 0);
  grp.visible = false;
  interiors.group.add(grp);

  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(spec.w * S + 3.5, 0.3, spec.h * S + 3.5),
    getStdMat(pal.skirt, { roughness: 0.95, metalness: 0.02, flatShading: true })
  );
  skirt.position.set(0, -0.57, 0);
  grp.add(skirt);

  const warpByCoord = new Map();
  for (const w of spec.warps || []) warpByCoord.set(`${w.x},${w.y}`, w);

  const floorXforms = [];
  const floorColors = [];
  const pathXforms = [];
  const wallEdgeXforms = [];
  const wallBaseboardXforms = [];
  const wallWainscotXforms = [];
  const wallCorniceXforms = [];
  const wallDeepXforms = [];
  const cutWallXforms = [];
  const cutWallCapXforms = [];
  const openCurbXforms = [];
  const openCurbCornerXforms = [];
  const wallDetailTiles = wallTextured ? new Uint8Array(tiles) : null;
  const isOpenAirRooftop =
    roomId === 'celadon_dept_roof' ||
    roomId === 'celadon_mansion_roof' ||
    roomId.endsWith('_roof');
  const isSouthCutawayWall = (tx, ty) => {
    if (ty < spec.h - 2) return false;
    const n1 = tileAt(tiles, spec.w, spec.h, tx, ty - 1);
    if (!isWallOrVoid(n1) && n1 !== INTERIOR_TILES.WATER) return true;
    if (ty === spec.h - 1 && n1 === INTERIOR_TILES.WALL) {
      const n2 = tileAt(tiles, spec.w, spec.h, tx, ty - 2);
      if (!isWallOrVoid(n2) && n2 !== INTERIOR_TILES.WATER) return true;
    }
    return false;
  };
  const waterXforms = [];
  const waterCurbXforms = [];
  const counterXforms = [];
  const tableXforms = [];
  const shelfXforms = [];
  const lowShelfXforms = [];
  const propPrimaryXforms = [];
  const propSecondaryXforms = [];
  const propEmissiveXforms = [];
  const invisWallXforms = [];
  const trashCanXforms = [];
  const ledgeBodyXforms = [];
  const ledgeLipXforms = [];
  const doorMatXforms = [];
  const vestibuleXforms = [];
  const healBaseXforms = [];
  const healGlowXforms = [];
  const warpBaseXforms = [];
  const warpRingXforms = [];
  const stopBaseXforms = [];
  const stopCoreXforms = [];
  const spinBaseXforms = [];
  const spinArrowXforms = [];

  const boxColliderTiles = new Set();
  const deferredHero = []; // GLB swaps that need the finished `room` (run after interiors.rooms.set)
  const portalTiles = [];

  // Hero GLB layout for this room (suppressed tiles skip their procedural COUNTER/TABLE/SHELF/PROP geometry)
  const heroPropTiles = [];
  for (let ty0 = 0; ty0 < spec.h; ty0++) {
    for (let tx0 = 0; tx0 < spec.w; tx0++) {
      if (tiles[ty0 * spec.w + tx0] === INTERIOR_TILES.PROP) heroPropTiles.push([tx0, ty0]);
    }
  }
  const heroLayout = getHeroLayout(roomId, heroPropTiles);
  const heroSuppressed = (tx0, ty0) => heroLayout.suppress.has(`${tx0},${ty0}`);
  const gymStatues = [];
  const trashCans = [];
  const cutBushes = [];
  const dynObjs = [];

  const cardinalDirs = [
    [0, -1, 0],
    [0, 1, Math.PI],
    [-1, 0, -Math.PI * 0.5],
    [1, 0, Math.PI * 0.5],
  ];

  // Helper to identify exact 1×2 Gym / Dojo entrance statue tiles from GYM_STATUE_PAIRS
  const statuePairs = GYM_STATUE_PAIRS[roomId] || [];
  const isGymStatueTile = (tx, ty) =>
    statuePairs.some(([stx, y0, y1]) => tx === stx && ty >= y0 && ty <= y1);

  // Smooth clinical north-wall PROP cavities in joe_center & indigo_lobby
  const isCenterWallFill = (tx, ty) =>
    (roomId === 'joe_center' && ((ty === 0 && (tx === 2 || tx === 4 || tx === 7)) || (ty === 1 && (tx === 1 || tx === 6)))) ||
    (roomId === 'indigo_lobby' && ((ty === 4 && (tx === 6 || tx === 8 || tx === 11)) || (ty === 5 && (tx === 5 || tx === 10))));

  for (let ty = 0; ty < spec.h; ty++) {
    for (let tx = 0; tx < spec.w; tx++) {
      const t = tiles[ty * spec.w + tx];
      const { x, z } = interiorTileToLocal(spec, tx, ty);
      const warpHere = warpByCoord.get(`${tx},${ty}`);

      if (t === INTERIOR_TILES.VOID) continue;

      // joe_mart (0..1, 4): waist-high L-shaped checkout counter return instead of a 2.5m wall trapping the clerk!
      if (roomId === 'joe_mart' && ty === 4 && (tx === 0 || tx === 1)) {
        floorXforms.push({ x, y: -0.21, z });
        floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
        counterXforms.push({ x, y: 0, z, ry: 0 });
        boxColliderTiles.add(`${tx},${ty}`);
        if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = INTERIOR_TILES.VOID;
        continue;
      }

      if (t === INTERIOR_TILES.WALL) {
        if (isSouthCutawayWall(tx, ty)) {
          cutWallXforms.push({ x, y: 0.03, z });
          wallBaseboardXforms.push({ x, y: 0.10, z });
          cutWallCapXforms.push({ x, y: 0.515, z });
          if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = INTERIOR_TILES.VOID;
          continue;
        }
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
        continue;
      }

      // Close bedroom_2f north wall continuously across (0..2, 0) behind the PC & desk (collision unchanged)
      if (roomId === 'bedroom_2f' && ty === 0 && tx >= 0 && tx <= 2) {
        wallEdgeXforms.push({ x, y: 0.815, z });
        wallBaseboardXforms.push({ x, y: 0.10, z });
        wallWainscotXforms.push({ x, y: 0.88, z });
        wallCorniceXforms.push({ x, y: 2.04, z });
        if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = INTERIOR_TILES.WALL;
        continue;
      }

      if (!isOpenAirRooftop && !warpHere) {
        const openW = tileAt(tiles, spec.w, spec.h, tx - 1, ty) === INTERIOR_TILES.VOID;
        const openE = tileAt(tiles, spec.w, spec.h, tx + 1, ty) === INTERIOR_TILES.VOID;
        const openS = tileAt(tiles, spec.w, spec.h, tx, ty + 1) === INTERIOR_TILES.VOID;
        if (openW) openCurbXforms.push({ x: x - S * 0.5 - 0.09, y: 0.16, z, ry: Math.PI * 0.5 });
        if (openE) openCurbXforms.push({ x: x + S * 0.5 + 0.09, y: 0.16, z, ry: Math.PI * 0.5 });
        if (openS) openCurbXforms.push({ x, y: 0.16, z: z + S * 0.5 + 0.09, ry: 0 });
        if (openW && openS) openCurbCornerXforms.push({ x: x - S * 0.5 - 0.09, y: 0.16, z: z + S * 0.5 + 0.09 });
        if (openE && openS) openCurbCornerXforms.push({ x: x + S * 0.5 + 0.09, y: 0.16, z: z + S * 0.5 + 0.09 });
      }

      if (t === INTERIOR_TILES.WATER) {
        waterXforms.push({ x, y: -0.23, z });
        for (const [dx, dy, edgeYaw] of cardinalDirs) {
          const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
          if (nt !== INTERIOR_TILES.WATER && nt !== INTERIOR_TILES.VOID) {
            waterCurbXforms.push({ x: x + dx * S * 0.46, y: 0.015, z: z + dy * S * 0.46, ry: edgeYaw });
          }
        }
        continue;
      }

      if (t === INTERIOR_TILES.STAIR_DOWN) {
        const yaw = getStairTarget(spec, tx, ty, tiles);
        buildStaircaseMesh(grp, x, z, false, yaw, pal);
        continue;
      }

      if (t === INTERIOR_TILES.HIDDEN_STAIRS) {
        const yaw = getStairTarget(spec, tx, ty, tiles);
        const stairGrp = buildStaircaseMesh(grp, x, z, false, yaw, pal);
        const coverMesh = new THREE.Mesh(
          sharedGeo('hiddenStairCover', () => new THREE.BoxGeometry(S * 1.002, 0.42, S * 1.002)),
          mats.floor
        );
        coverMesh.position.set(x, -0.21, z);
        coverMesh.receiveShadow = true;
        grp.add(coverMesh);
        dynObjs.push(stairGrp, coverMesh);

        const syncHidden = () => {
          const opened = Boolean(interiors.isRocketPosterOpened?.());
          stairGrp.visible = opened;
          coverMesh.visible = !opened;
        };
        syncHidden();
        interiors._dynamicSyncCallbacks.push(syncHidden);
        continue;
      }

      // Base floor / path slab (skip orphan red PATH square at joe_center (1,4) beside the bench)
      const isStrayCenterTile = roomId === 'joe_center' && tx === 1 && ty === 4;
      if (t === INTERIOR_TILES.PATH && !isStrayCenterTile) {
        pathXforms.push({ x, y: -0.208, z });
      } else {
        floorXforms.push({ x, y: -0.21, z });
        floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
      }

      if (t === INTERIOR_TILES.STAIR_UP) {
        const yaw = getStairTarget(spec, tx, ty, tiles);
        buildStaircaseMesh(grp, x, z, true, yaw, pal);
      } else if (t === INTERIOR_TILES.WARP_PAD) {
        warpBaseXforms.push({ x, y: 0.025, z });
        warpRingXforms.push({ x, y: 0.055, z });
      } else if (t === INTERIOR_TILES.DOOR) {
        if (warpHere) {
          doorMatXforms.push({ x, y: 0.014, z });
          const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty);
          portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isElevator: warpHere.kind === 'elevator' || warpHere.isElevatorTrigger });
        } else {
          // Non-warp DOOR tiles in Pokered (counter backs / alcoves in joe_center, joe_mart, indigo_lobby):
          // render clean flush vestibule trim matching the room floor instead of fake exit doormats or loud path slabs.
          vestibuleXforms.push({ x, y: 0.004, z });
        }
      } else if (t === INTERIOR_TILES.HEAL_PAD) {
        healBaseXforms.push({ x, y: 0.022, z });
        healGlowXforms.push({ x, y: 0.048, z });
      } else if (t === INTERIOR_TILES.SPIN_STOP) {
        stopBaseXforms.push({ x, y: 0.022, z });
        stopCoreXforms.push({ x, y: 0.046, z });
      } else if (
        t === INTERIOR_TILES.SPIN_UP ||
        t === INTERIOR_TILES.SPIN_DOWN ||
        t === INTERIOR_TILES.SPIN_LEFT ||
        t === INTERIOR_TILES.SPIN_RIGHT
      ) {
        const yaw =
          t === INTERIOR_TILES.SPIN_UP
            ? Math.PI
            : t === INTERIOR_TILES.SPIN_DOWN
            ? 0
            : t === INTERIOR_TILES.SPIN_LEFT
            ? -Math.PI * 0.5
            : Math.PI * 0.5;
        spinBaseXforms.push({ x, y: 0.02, z });
        spinArrowXforms.push({ x, y: 0.052, z, ry: yaw });
      } else if (t === INTERIOR_TILES.LEDGE_DOWN) {
        ledgeBodyXforms.push({ x, y: 0.08, z: z + S * 0.36 });
        ledgeLipXforms.push({ x, y: 0.19, z: z + S * 0.39 });
      } else if (t === INTERIOR_TILES.COUNTER) {
        const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
        if (!heroSuppressed(tx, ty)) counterXforms.push({ x, y: 0, z, ry: yaw });
        boxColliderTiles.add(`${tx},${ty}`);
      } else if (t === INTERIOR_TILES.TABLE) {
        if (roomId === 'bedroom_2f' && ty === 1 && (tx === 1 || tx === 2)) {
          // Drawn by custom wide wooden PC desk & notebook table
        } else if (roomId === 'prof_lab' && (ty === 6 || ty === 7) && ((tx >= 0 && tx <= 3) || (tx >= 6 && tx <= 9))) {
          // Twin Lab Bookshelves (back-to-back bank: ty=6 faces north, ty=7 faces south)
          shelfXforms.push({ x, y: 0, z, ry: ty === 6 ? Math.PI : 0 });
        } else if (roomId === 'prof_lab' && (ty === 0 || ty === 1) && tx >= 6 && tx <= 9) {
          // North Lab Bookshelves along y=0, low research bench along y=1
          if (ty === 0) shelfXforms.push({ x, y: 0, z, ry: 0 });
          else lowShelfXforms.push({ x, y: 0, z, ry: 0 });
        } else if (!heroSuppressed(tx, ty)) {
          tableXforms.push({ x, y: 0, z });
        }
        boxColliderTiles.add(`${tx},${ty}`);
      } else if (t === INTERIOR_TILES.SHELF) {
        const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
        const isLow =
          (roomId === 'prof_lab' && ty === 3 && tx >= 6 && tx <= 8) ||
          (roomId === 'hall_of_fame' && ty === 1);
        if (roomId === 'bedroom_2f' && tx === 0 && ty === 1) {
          // Drawn as low PC desk extension so the PC terminal at (0,0) is NEVER blocked!
        } else if (roomId === 'prof_lab' && ty === 1 && tx >= 0 && tx <= 3) {
          // Drawn as Oak's low Research Desk holding the 2 Pokédexes at (2,1),(3,1)
        } else if (heroSuppressed(tx, ty)) {
          // drawn by a hero GLB (starter table / HoF recorder)
        } else if (isLow) lowShelfXforms.push({ x, y: 0, z, ry: yaw });
        else shelfXforms.push({ x, y: 0, z, ry: yaw });
        boxColliderTiles.add(`${tx},${ty}`);
      } else if (t === INTERIOR_TILES.INVISIBLE_WALL) {
        invisWallXforms.push({ x, y: 0.015, z });
        boxColliderTiles.add(`${tx},${ty}`);
      } else if (t === INTERIOR_TILES.TRASH_CAN) {
        trashCanXforms.push({ x, y: 0, z });
        trashCans.push([tx, ty]);
      } else if (t === INTERIOR_TILES.CUT_BUSH) {
        cutBushes.push([tx, ty]);
      } else if (t === INTERIOR_TILES.PROP) {
        if (isCenterWallFill(tx, ty)) {
          // Smooth stepped north-wall cavity behind Nurse Joe with continuous clinical wall!
          wallEdgeXforms.push({ x, y: 0.815, z });
          wallBaseboardXforms.push({ x, y: 0.10, z });
          wallWainscotXforms.push({ x, y: 0.88, z });
          wallCorniceXforms.push({ x, y: 2.04, z });
          if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = INTERIOR_TILES.WALL;
        } else if (isGymStatueTile(tx, ty)) {
          // Record exact midpoint once per 1×2 statue pair; suppress potted plant on both tiles!
          const southIsAlsoStatue =
            tileAt(tiles, spec.w, spec.h, tx, ty + 1) === INTERIOR_TILES.PROP && isGymStatueTile(tx, ty + 1);
          if (!southIsAlsoStatue && GYM_META[roomId]) {
            gymStatues.push([tx, ty - 0.5]);
          }
        } else if (heroSuppressed(tx, ty)) {
          // drawn by a hero GLB (slot machines, PCs, vending machines, cryo tanks, gym statues...)
        } else if (roomId === 'bedroom_2f' && tx === 0 && (ty === 6 || ty === 7)) {
          if (ty === 6) addDecorativeBed(grp, x, z + S * 0.5, 0xdc2626);
        } else if (roomId === 'bedroom_2f' && tx === 6 && (ty === 6 || ty === 7)) {
          if (ty === 6) addBedroomCornerPlants(grp, x, z + S * 0.5);
        } else if (roomId === 'bedroom_2f' && tx === 3 && (ty === 4 || ty === 5)) {
          if (ty === 4) addDecorativeTv(grp, x, z + S * 0.4, true);
        } else if (roomId === 'house_1f' && tx === 3 && ty === 1) {
          addDecorativeTv(grp, x, z, false);
        } else if ((roomId === 'rival_house' || roomId === 'fuji_house') && tx === 3 && ty === 0) {
          addWallPlaque(grp, x, z - S * 0.34, { kind: roomId === 'rival_house' ? 'town_map' : 'scroll', y: 1.48, w: 1.08, h: 0.74 });
        } else if ((roomId === 'rival_house' || roomId === 'fuji_house' || roomId === 'celadon_mansion_roof_house') && (tx === 0 || tx === 7) && (ty === 6 || ty === 7)) {
          if (ty === 6) addCornerPlanter(grp, x, z + S * 0.5, 1.02);
        } else if (roomId === 'prof_lab' && tx === 5 && ty === 0) {
          addWallPlaque(grp, x, z - S * 0.36, { kind: 'diploma', y: 1.52, w: 1.02, h: 0.74 });
        } else if (roomId === 'joe_center' && (tx === 6 || tx === 7) && (ty === 6 || ty === 7)) {
          if (tx === 6 && ty === 6) addWaitingLoungeSofa(grp, x + S * 0.5, z + S * 0.5, { width: S * 1.88, sofaHex: 0xe11d48, woodHex: 0x94a3b8 });
        } else if (roomId === 'joe_center' && (tx === 0 || tx === 1 || tx === 12 || tx === 13) && (ty === 6 || ty === 7)) {
          if ((tx === 0 || tx === 13) && ty === 6) addCornerPlanter(grp, x + (tx === 0 ? S * 0.5 : -S * 0.5), z + S * 0.5, 1.12, S * 1.88, S * 1.88);
        } else if (roomId === 'indigo_lobby' && tx >= 12 && tx <= 15 && (ty === 10 || ty === 11)) {
          if (tx === 12 && ty === 10) addWaitingLoungeSofa(grp, x + S * 0.5, z + S * 0.5, { width: S * 1.9, sofaHex: 0x991b1b, woodHex: 0xca8a04 });
          if (tx === 14 && ty === 10) addCornerPlanter(grp, x + S * 0.5, z + S * 0.5, 1.12, S * 1.88, S * 1.88);
        } else if (roomId === 'bills_cottage' && (tx === 1 || tx === 6) && ty === 2) {
          addTeleportCapsule(grp, x, z);
        } else if (roomId === 'bills_cottage' && tx === 2 && ty === 4) {
          // Drawn as Bill's Mainframe Data Desk in addBillMainframeDecor
        } else if (roomId === 'warden_house' && tx === 4 && (ty === 2 || ty === 3)) {
          addSafariVitrine(grp, x, z);
        } else if (roomId === 'cinnabar_lab_metronome_room' && (tx === 0 || tx === 1) && ty === 4) {
          propPrimaryXforms.push({ x, y: 0, z, ry: 0 });
          propEmissiveXforms.push({ x, y: 0, z, ry: 0 });
        } else if (/^celadon_mansion/.test(roomId) && tx === 4 && ty === 9) {
          addWallPlaque(grp, x, z - S * 0.34, { kind: 'sign', y: 1.48, w: 0.96, h: 0.60 });
        } else if (roomId === 'celadon_mansion_2f' && tx === 0 && (ty === 7 || ty === 8)) {
          if (ty === 7) addCornerPlanter(grp, x, z + S * 0.5, 1.02);
        } else if (roomId === 'celadon_mansion_3f' && ((tx === 0 || tx === 3) && ty === 3 || (tx === 0 && ty === 6))) {
          lowShelfXforms.push({ x, y: 0, z, ry: 0 });
        } else if (roomId === 'celadon_dept' && ((tx === 6 && ty === 4) || (ty === 1 && (tx === 16 || tx === 17)))) {
          addDirectoryKiosk(grp, x, z, 0x0284c7);
        } else if (/^celadon_dept(_[2-5]f)?$/.test(roomId) && ((tx === 4 && ty === 4) || (tx === 2 && ty === 1))) {
          addDirectoryKiosk(grp, x, z, 0x0369a1);
        } else if (roomId === 'celadon_dept_roof' && tx === 18) {
          if (ty % 2 === 1) addCornerPlanter(grp, x, z, 0.85, 0.88, 0.88);
        } else if (roomId === 'joe_corner_prize_room' && ty === 1 && (tx === 2 || tx === 4 || tx === 6)) {
          // Prize Exchange clerk booths behind the counter: keep open so NPC clerks stand cleanly with zero clipping.
        } else {
          const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
          const isTerminal =
            roomId === 'joe_corner' ||
            roomId === 'cinnabar_gym' ||
            spec.tileset === 'LAB' ||
            (roomId === 'joe_center' && tx === 13 && ty === 3) ||
            (roomId === 'indigo_lobby' && tx === 15 && ty === 7);
          if (isTerminal) {
            propPrimaryXforms.push({ x, y: 0, z, ry: yaw });
            propEmissiveXforms.push({ x, y: 0, z, ry: yaw });
          } else {
            propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
          }
        }
      }

      if (warpHere && warpHere.kind === 'exit' && (t === INTERIOR_TILES.PATH || t === INTERIOR_TILES.FLOOR)) {
        doorMatXforms.push({ x, y: 0.014, z });
        const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty);
        portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isElevator: false });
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
    buildPortalArchway(grp, spec, style, { minX, maxX, minY, maxY, dx: pt.dx, dy: pt.dy, isElevator: pt.isElevator });
  }

  // Custom iconic Gen-1 room dressings (pure visual, zero collision changes)
  if (roomId === 'bedroom_2f') {
    addBedroomDeskAndNotebook(grp, spec);
  } else if (roomId === 'house_1f') {
    const tc = interiorTileToLocal(spec, 3.5, 4.5);
    addDiningTableDressing(grp, tc.x, tc.z, 'home');
    for (const ty of [4, 5]) {
      const l = interiorTileToLocal(spec, 2.58, ty);
      const r = interiorTileToLocal(spec, 4.42, ty);
      addTuckedDiningChair(grp, l.x, l.z, Math.PI * 0.5, 0x78350f, 0xb91c1c);
      addTuckedDiningChair(grp, r.x, r.z, -Math.PI * 0.5, 0x78350f, 0xb91c1c);
    }
  } else if (roomId === 'rival_house' || roomId === 'fuji_house' || roomId === 'celadon_mansion_roof_house') {
    const tc = interiorTileToLocal(spec, 3.5, 3.5);
    const variant = roomId === 'rival_house' ? 'rival' : roomId === 'fuji_house' ? 'fuji' : 'home';
    addDiningTableDressing(grp, tc.x, tc.z, variant);
    const cushion = roomId === 'rival_house' ? 0x2563eb : roomId === 'fuji_house' ? 0x15803d : 0xd97706;
    for (const ty of [3, 4]) {
      const l = interiorTileToLocal(spec, 2.58, ty);
      const r = interiorTileToLocal(spec, 4.42, ty);
      addTuckedDiningChair(grp, l.x, l.z, Math.PI * 0.5, 0x78350f, cushion);
      addTuckedDiningChair(grp, r.x, r.z, -Math.PI * 0.5, 0x78350f, cushion);
    }
  } else if (roomId === 'prof_lab') {
    addLabOakDeskWithPokedexes(grp, spec);
  } else if (roomId === 'joe_center') {
    addClinicalWallDecor(grp, spec, { nurseX: 3, wallY: 0, doorXs: [10, 12] });
  } else if (roomId === 'indigo_lobby') {
    addClinicalWallDecor(grp, spec, { nurseX: 7, wallY: 4, doorXs: [12, 14] });
  } else if (roomId === 'joe_mart') {
    const rp = interiorTileToLocal(spec, 1, 5);
    addMartRegister(grp, rp.x, rp.z);
  } else if (roomId === 'bills_cottage') {
    addBillMainframeDecor(grp, spec);
  } else if (roomId === 'warden_house') {
    const wt = interiorTileToLocal(spec, 0, 2);
    const mapSheet = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.025, 0.50), getStdMat(0xfef3c7, { roughness: 0.85, flatShading: true }));
    mapSheet.position.set(wt.x, 0.735, wt.z);
    grp.add(mapSheet);
  } else if (roomId === 'cinnabar_lab') {
    const fp = interiorTileToLocal(spec, 3, 2);
    addWallPlaque(grp, fp.x, fp.z + S * 0.50, { kind: 'photo', y: 1.50, w: 0.92, h: 0.72 });
  } else if (roomId === 'cinnabar_lab_trade_room') {
    for (const tx of [3, 5]) {
      const n = interiorTileToLocal(spec, tx, 2.55);
      const s = interiorTileToLocal(spec, tx, 4.45);
      addTuckedDiningChair(grp, n.x, n.z, 0, 0x475569, 0x0284c7);
      addTuckedDiningChair(grp, s.x, s.z, Math.PI, 0x475569, 0x0284c7);
    }
  } else if (roomId === 'cinnabar_lab_metronome_room') {
    const ap = interiorTileToLocal(spec, 2, 1);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.9, 10), getEmissiveMat(0xf59e0b, 0xd97706, 0.52, { roughness: 0.3, flatShading: true }));
    pipe.position.set(ap.x, 0.98, ap.z + S * 0.54);
    grp.add(pipe);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 10), getStdMat(0x475569, { roughness: 0.5, metalness: 0.35 }));
    collar.position.set(ap.x, 0.12, ap.z + S * 0.54);
    grp.add(collar);
  } else if (roomId === 'celadon_mansion') {
    const t1 = interiorTileToLocal(spec, 2, 3);
    addDiningTableDressing(grp, t1.x, t1.z, 'fuji', true);
    for (const tx of [1, 3]) {
      const c = interiorTileToLocal(spec, tx, 3.55);
      addTuckedDiningChair(grp, c.x, c.z, Math.PI, 0x78350f, 0x15803d);
    }
  } else if (roomId === 'celadon_mansion_2f') {
    for (const tx of [1, 3]) {
      const c = interiorTileToLocal(spec, tx, 3.55);
      addTuckedDiningChair(grp, c.x, c.z, Math.PI, 0x78350f, 0x166534);
    }
    const p = interiorTileToLocal(spec, 2, 2.5);
    const draft = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.025, 0.52), getStdMat(0xfefce8, { roughness: 0.85, flatShading: true }));
    draft.position.set(p.x, 0.735, p.z);
    grp.add(draft);
  } else if (roomId === 'celadon_mansion_3f') {
    for (const [tx, ty] of [[0, 3], [3, 3], [0, 6]]) {
      const dp = interiorTileToLocal(spec, tx, ty);
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 0.42), getStdMat(0xfef9ee, { roughness: 0.85, flatShading: true }));
      sheet.position.set(dp.x, 0.84, dp.z);
      grp.add(sheet);
    }
  } else if (roomId === 'celadon_dept_3f') {
    const boxColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xeab308];
    [[3, 4], [6, 4], [3, 6], [6, 6]].forEach(([tx, ty], i) => {
      const gp = interiorTileToLocal(spec, tx, ty);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.34), getStdMat(boxColors[i], { roughness: 0.65, flatShading: true }));
      box.position.set(gp.x, 0.86, gp.z);
      grp.add(box);
    });
  } else if (roomId === 'celadon_dept_roof') {
    const u1 = interiorTileToLocal(spec, 3.5, 2.5);
    const u2 = interiorTileToLocal(spec, 6.5, 4.5);
    addPatioUmbrella(grp, u1.x, u1.z, 0x0284c7);
    addPatioUmbrella(grp, u2.x, u2.z, 0xe11d48);
  }

  // Batched InstancedMesh Layers
  buildInstancedLayer(grp, sharedGeo('tileFloor', () => new THREE.BoxGeometry(S * 1.002, 0.42, S * 1.002)), mats.floor, floorXforms, floorColors);
  buildInstancedLayer(grp, sharedGeo('tilePath', () => new THREE.BoxGeometry(S * 1.002, 0.424, S * 1.002)), mats.path, pathXforms);
  buildInstancedLayer(grp, sharedGeo('wallEdge', () => new THREE.BoxGeometry(S * 1.002, 2.47, S * 1.002)), wallMats.wall, wallEdgeXforms, null, { castShadow: true });
  buildInstancedLayer(grp, sharedGeo('wallBase', () => new THREE.BoxGeometry(S * 1.022, 0.20, S * 1.022)), wallMats.baseboard, wallBaseboardXforms);
  buildInstancedLayer(grp, sharedGeo('wallWain', () => new THREE.BoxGeometry(S * 1.018, 0.08, S * 1.018)), wallMats.wainscot, wallWainscotXforms);
  buildInstancedLayer(grp, sharedGeo('wallCornice', () => new THREE.BoxGeometry(S * 1.036, 0.12, S * 1.036)), wallMats.cornice, wallCorniceXforms, null, { castShadow: true });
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
      tileIds: INTERIOR_TILES,
      wallHeight: 2.47,
      topY: 2.04,
      wallTopY: 0.82 + 2.48 * 0.5 + 0.012,
      doorAsPortal: false,
    });
  }

  buildInstancedLayer(grp, sharedGeo('waterTile', () => new THREE.BoxGeometry(S * 1.002, 0.38, S * 1.002)), mats.water, waterXforms);
  buildInstancedLayer(grp, sharedGeo('waterCurb', () => new THREE.BoxGeometry(S * 1.04, 0.07, 0.11)), mats.waterCurb, waterCurbXforms);

  buildInstancedLayer(grp, sharedGeo('ledgeUnder', () => new THREE.BoxGeometry(S * 1.002, 0.16, 0.24)), getStdMat(0x451a03, { roughness: 0.9, flatShading: true }), ledgeBodyXforms, null, { castShadow: true });
  buildInstancedLayer(grp, sharedGeo('ledgeLip', () => new THREE.BoxGeometry(S * 1.004, 0.08, 0.34)), getStdMat(0x92400e, { roughness: 0.84, flatShading: true }), ledgeLipXforms, null, { castShadow: true });

  const vColMat = getStdMat(0xffffff, { roughness: 0.78, metalness: 0.05, flatShading: true, vertexColors: true });
  buildInstancedLayer(grp, getCounterGeo(pal), vColMat, counterXforms, null, { castShadow: true });
  buildInstancedLayer(grp, getTableGeo(pal), vColMat, tableXforms, null, { castShadow: true });
  buildInstancedLayer(grp, getShelfGeo(pal, spec.tileset === 'MART' || spec.tileset === 'LOBBY', false), vColMat, shelfXforms, null, { castShadow: true });
  buildInstancedLayer(grp, getShelfGeo(pal, false, true), vColMat, lowShelfXforms, null, { castShadow: true });

  if (propPrimaryXforms.length || propSecondaryXforms.length) {
    const pInfo = getIndoorPropGeometries(style);
    const primaryLayer = buildInstancedLayer(grp, pInfo.primaryGeo, vColMat, propPrimaryXforms, null, { castShadow: true });
    buildInstancedLayer(grp, pInfo.secondaryGeo, vColMat, propSecondaryXforms, null, { castShadow: true });
    let emissiveLayer = null;
    if (propEmissiveXforms.length && pInfo.emissiveGeo) {
      emissiveLayer = buildInstancedLayer(
        grp,
        pInfo.emissiveGeo,
        getEmissiveMat(pInfo.emissiveColor, pInfo.emissiveColor, 0.42, { roughness: 0.25, flatShading: true }),
        propEmissiveXforms,
        null,
        { receiveShadow: false }
      );
    }
    // Workstation consoles -> real pc_terminal.glb (procedural console stays as the load-failure fallback)
    if (pInfo.kind === 'terminal' && propPrimaryXforms.length) {
      const pcPlacements = propPrimaryXforms.map((t) => ({ x: t.x, z: t.z, yaw: t.ry || 0 }));
      deferredHero.push((room) =>
        placeGlbInstances(interiors, room, grp, HERO_URLS.pcTerminal, pcPlacements, {
          h: 1.3,
          hide: [primaryLayer, emissiveLayer],
        })
      );
    }
  }

  // Fuchsia Gym subtle glass/chalk floor boundary seam for INVISIBLE_WALL
  if (invisWallXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('invisWallSeam', () => {
        const rim = new THREE.BoxGeometry(S * 0.94, 0.024, S * 0.94);
        const stud = new THREE.BoxGeometry(0.10, 0.04, 0.10);
        const merged = mergePartGeometries([
          { geo: rim, pos: [0, 0, 0], color: 0xcbd5e1 },
          { geo: stud, pos: [-0.42, 0.01, -0.42], color: 0xa855f7 },
          { geo: stud, pos: [0.42, 0.01, 0.42], color: 0xa855f7 },
        ]);
        rim.dispose();
        stud.dispose();
        return merged;
      }),
      getStdMat(0xffffff, { roughness: 0.55, transparent: true, opacity: 0.34, flatShading: true, vertexColors: true }),
      invisWallXforms,
      null,
      { receiveShadow: false }
    );
  }

  // Vermilion Gym trash cans
  if (trashCanXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('trashCanMesh', () => {
        const body = new THREE.CylinderGeometry(0.28, 0.24, 0.64, 10);
        const lid = new THREE.CylinderGeometry(0.32, 0.32, 0.09, 10);
        const knob = new THREE.BoxGeometry(0.14, 0.06, 0.08);
        const merged = mergePartGeometries([
          { geo: body, pos: [0, 0.32, 0], color: 0x64748b },
          { geo: lid, pos: [0, 0.68, 0], color: 0x94a3b8 },
          { geo: knob, pos: [0, 0.75, 0], color: 0x475569 },
        ]);
        body.dispose();
        lid.dispose();
        knob.dispose();
        return merged;
      }),
      getStdMat(0xffffff, { roughness: 0.58, metalness: 0.28, flatShading: true, vertexColors: true }),
      trashCanXforms,
      null,
      { castShadow: true }
    );
  }

  if (doorMatXforms.length) {
    const doorMatGeo = sharedGeo(`doorMatBordered_${pal.exitMat}_${pal.accent}`, () => {
      const border = new THREE.BoxGeometry(S * 0.90, 0.024, S * 0.90);
      const inner = new THREE.BoxGeometry(S * 0.72, 0.028, S * 0.72);
      const merged = mergePartGeometries([
        { geo: border, pos: [0, 0, 0], color: pal.accent },
        { geo: inner, pos: [0, 0.002, 0], color: pal.exitMat },
      ]);
      border.dispose();
      inner.dispose();
      return merged;
    });
    buildInstancedLayer(grp, doorMatGeo, vColMat, doorMatXforms);
  }
  if (vestibuleXforms.length) {
    const vestColor = new THREE.Color(pal.floorA).multiplyScalar(0.92).getHex();
    buildInstancedLayer(
      grp,
      sharedGeo('vestibuleTrim', () => new THREE.BoxGeometry(S * 0.92, 0.008, S * 0.92)),
      getStdMat(vestColor, { roughness: 0.88, metalness: 0.02, flatShading: true }),
      vestibuleXforms
    );
  }

  // Heal pads
  if (healBaseXforms.length) {
    buildInstancedLayer(grp, sharedGeo('healBase', () => new THREE.CylinderGeometry(S * 0.44, S * 0.48, 0.04, 8)), getStdMat(0xe2e8f0, { roughness: 0.6, flatShading: true }), healBaseXforms);
    buildInstancedLayer(grp, sharedGeo('healGlow', () => new THREE.CylinderGeometry(S * 0.32, S * 0.32, 0.022, 8)), getEmissiveMat(0x10b981, 0x059669, 0.48, { roughness: 0.3, flatShading: true }), healGlowXforms);
  }

  // Saffron Gym Warp Pads
  if (warpBaseXforms.length) {
    const warpBaseLayer = buildInstancedLayer(grp, sharedGeo('warpBase', () => new THREE.CylinderGeometry(S * 0.44, S * 0.48, 0.05, 8)), getStdMat(0x1e293b, { roughness: 0.55, metalness: 0.3, flatShading: true }), warpBaseXforms);
    const warpRingLayer = buildInstancedLayer(grp, sharedGeo('warpGlow', () => new THREE.CylinderGeometry(S * 0.33, S * 0.35, 0.026, 8)), getEmissiveMat(0xc084fc, 0x9333ea, 0.52, { roughness: 0.26, flatShading: true }), warpRingXforms);
    const warpPlacements = warpBaseXforms.map((t) => ({ x: t.x, z: t.z, yaw: 0 }));
    deferredHero.push((room) =>
      placeGlbInstances(interiors, room, grp, HERO_URLS.warpPad, warpPlacements, {
        h: 0.13,
        hide: [warpBaseLayer, warpRingLayer],
      })
    );
  }

  // Viridian Gym Spin & Stop Tiles (pre-rotated ConeGeometry once in sharedGeo!)
  if (stopBaseXforms.length) {
    buildInstancedLayer(grp, sharedGeo('stopBase', () => new THREE.BoxGeometry(S * 0.90, 0.042, S * 0.90)), getStdMat(0x334155, { roughness: 0.62, metalness: 0.22, flatShading: true }), stopBaseXforms);
    buildInstancedLayer(grp, sharedGeo('stopCore', () => new THREE.CylinderGeometry(S * 0.30, S * 0.32, 0.024, 8)), getEmissiveMat(0xeab308, 0xca8a04, 0.36, { roughness: 0.35, flatShading: true }), stopCoreXforms);
  }
  if (spinBaseXforms.length) {
    buildInstancedLayer(grp, sharedGeo('spinBase', () => new THREE.BoxGeometry(S * 0.92, 0.04, S * 0.92)), getStdMat(0x1e293b, { roughness: 0.6, metalness: 0.25, flatShading: true }), spinBaseXforms);
    buildInstancedLayer(
      grp,
      sharedGeo('spinArrow', () => {
        const g = new THREE.ConeGeometry(0.32, 0.58, 3);
        g.rotateX(Math.PI * 0.5);
        return g;
      }),
      getEmissiveMat(0x38bdf8, 0x0284c7, 0.5, { roughness: 0.28, flatShading: true }),
      spinArrowXforms
    );
  }

  // Build warps (wiring teleporters, rocket_poster, badge gates, E4 gates)
  const teleportByWarpIdx = new Map();
  for (const tp of spec.teleports || []) {
    teleportByWarpIdx.set(tp.fromWarpIdx, tp);
  }

  const e4NorthWarpGate = {
    indigo_league: { target: 'brunos_room', boss: 'e4_lorelei' },
    brunos_room: { target: 'agathas_room', boss: 'e4_bruno' },
    agathas_room: { target: 'lances_room', boss: 'e4_agatha' },
    lances_room: { target: 'champions_room', boss: 'e4_lance' },
    champions_room: { target: 'hall_of_fame', boss: 'champion_rival' },
  }[roomId];

  const warps = (spec.warps || []).map((w) => {
    const pt = interiorTileToLocal(spec, w.x, w.y);
    if (w.kind === 'pad') {
      const tp = teleportByWarpIdx.get(w.idx);
      const dest = tp ? interiorTileToLocal(spec, tp.destX, tp.destY) : pt;
      return {
        idx: w.idx,
        x: pt.x,
        z: pt.z,
        tx: w.x,
        ty: w.y,
        radius: 0.48,
        kind: 'pad',
        teleporterTo: { x: dest.x, z: dest.z, yaw: Math.PI },
      };
    }

    // Route multi-entrance interior exits to their exact matching overworld doorId
    let exitToOverworld = w.exitToOverworld;
    if (w.kind === 'exit') {
      if (roomId === 'pewter_museum' && (w.idx === 2 || w.idx === 3)) {
        exitToOverworld = 'pewter_museum_east';
      } else if (roomId === 'celadon_mansion' && w.idx === 2) {
        exitToOverworld = 'celadon_mansion_back';
      } else if (roomId === 'celadon_dept' && (w.idx === 2 || w.idx === 3)) {
        exitToOverworld = 'celadon_dept_east';
      }
    }

    const warpObj = {
      idx: w.idx,
      x: pt.x,
      z: pt.z,
      tx: w.x,
      ty: w.y,
      radius: w.kind === 'exit' ? 0.58 : 0.48,
      kind: w.kind,
      exitToOverworld,
      warpTo: w.warpTo,
      spawnKey: w.spawnKey,
      isElevatorTrigger: Boolean(w.isElevatorTrigger),
    };

    if (roomId === 'joe_corner' && w.warpTo === 'rocket_hideout') {
      warpObj.checkActive = () => interiors.isRocketPosterOpened();
    }
    if (roomId === 'indigo_lobby' && w.warpTo === 'indigo_league') {
      warpObj.requiresBadges = 8;
    }
    if (e4NorthWarpGate && w.warpTo === e4NorthWarpGate.target) {
      warpObj.checkActive = () => interiors.state.defeatedTrainers.has(e4NorthWarpGate.boss);
    }
    return warpObj;
  });

  // Build spawns (+ doorId aliases for multi-entrance overworld doors)
  const spawns = {};
  for (const [key, sp] of Object.entries(spec.spawns || {})) {
    const pt = interiorTileToLocal(spec, sp.x, sp.y);
    spawns[key] = {
      x: pt.x,
      z: pt.z,
      yaw: pickOpenAdjacentYaw(tiles, spec.w, spec.h, sp.x, sp.y, Math.PI),
    };
  }
  if (roomId === 'pewter_museum' && spawns.warp_2) spawns.pewter_museum_east = { ...spawns.warp_2 };
  if (roomId === 'celadon_mansion' && spawns.warp_2) spawns.celadon_mansion_back = { ...spawns.warp_2 };
  if (roomId === 'celadon_dept' && spawns.warp_2) spawns.celadon_dept_east = { ...spawns.warp_2 };

  // Non-tileGrid solid colliders (COUNTER, TABLE, SHELF, INVISIBLE_WALL boxes + TRASH_CAN circles)
  // Avoids duplicate box colliders on WALL / VOID / PROP / WATER tiles already checked by tileGrid!
  const boxes = [];
  for (const key of boxColliderTiles) {
    const [txs, tys] = key.split(',');
    const p = interiorTileToLocal(spec, Number(txs), Number(tys));
    boxes.push({ x: p.x, z: p.z, hw: S * 0.5, hd: S * 0.5 });
  }
  const circles = [];
  for (const [tx, ty] of trashCans) {
    const p = interiorTileToLocal(spec, tx, ty);
    circles.push({ x: p.x, z: p.z, radius: 0.36 });
  }

  const room = {
    id: roomId,
    index: idx,
    offsetX,
    labelTemplate: spec.title || roomId.toUpperCase(),
    halfW,
    halfD,
    theme: { name: spec.tileset },
    isDungeon: false,
    isDarkCave: false,
    group: grp,
    boxes,
    circles,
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
      hasWildGrassOnly: false,
      complex: spec.complex,
    },
  };

  interiors.rooms.set(roomId, room);
  populateExactInteriorEntities(interiors, room, spec, tiles, style, {
    gymStatues,
    trashCans,
    cutBushes,
    gateATiles,
  });

  // Purpose-built hero prop GLBs (museum exhibits, slot machines, PCs, vending machines, bikes, ...)
  placeHeroLayout(interiors, room, spec, interiorTileToLocal, heroLayout, {
    facingYaw: (tx, ty) => getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0),
  });
  for (const run of deferredHero) run(room);

  return room;
}
