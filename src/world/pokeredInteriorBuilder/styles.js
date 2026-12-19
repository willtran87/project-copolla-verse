/**
 * pokeredInteriorBuilder submodule: interior palettes + style resolution, counter/table/shelf/prop geometries, staircase and portal archway meshes.
 * Split verbatim out of pokeredInteriorBuilder.js (pure refactor); import the public API from ../pokeredInteriorBuilder.js.
 */
import * as THREE from 'three';
import { getStdMat, mergePartGeometries } from '../dungeonStyles.js';
import { S, sharedGeo } from './tileUtils.js';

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

export {
  getInteriorStyle, getCounterGeo, getTableGeo, getShelfGeo, getIndoorPropGeometries,
  buildStaircaseMesh, buildPortalArchway,
};
