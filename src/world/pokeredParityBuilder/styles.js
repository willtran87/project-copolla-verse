/**
 * pokeredParityBuilder submodule: parity palettes + style resolution and shared furniture/prop geometries.
 * Split verbatim out of pokeredParityBuilder.js (pure refactor); import the public API from ../pokeredParityBuilder.js.
 */
import * as THREE from 'three';
import { getStdMat, mergePartGeometries, getDungeonStyle } from '../dungeonStyles.js';
import { S, sharedGeo } from './tileUtils.js';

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

export {
  getParityStyle, getCounterGeo, getTableGeo, getShelfGeo, getPlantGeo, getTerminalGeo,
  getBinocularGeo, getPierBollardGeo, getSafariSignGeo, getSafariFenceGeo, getRestCabinWallGeo,
};
