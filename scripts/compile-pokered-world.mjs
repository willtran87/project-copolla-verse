#!/usr/bin/env node
// Compiles the byte-exact stitched Kanto overworld from pret/pokered raw assets
// into src/data/pokeredWorldGrid.js and validates full Kanto connectivity.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(__dirname, 'pokered_cache');
const OUT_FILE = path.join(ROOT, 'src/data/pokeredWorldGrid.js');
const BASE_URL = 'https://raw.githubusercontent.com/pret/pokered/master/';

export const POKERED_W = 340;
export const POKERED_H = 360;
export const TILE_SIZE = 1.4;

export const TILE_CODES = {
  VOID: 0,
  GROUND: 1,
  PATH: 2,
  TALL_GRASS: 3,
  WATER: 4,
  TREE: 5,
  CLIFF: 6,
  FENCE: 7,
  BUILDING: 8,
  LEDGE_DOWN: 9,
  LEDGE_LEFT: 10,
  LEDGE_RIGHT: 11,
  CUT_TREE: 12,
  DOOR: 13,
  FLOWER: 14,
  BRIDGE: 15,
  GATE_PASS: 16,
};

const OVERWORLD_MAPS = [
  'PalletTown',
  'ViridianCity',
  'PewterCity',
  'CeruleanCity',
  'LavenderTown',
  'VermilionCity',
  'CeladonCity',
  'FuchsiaCity',
  'CinnabarIsland',
  'IndigoPlateau',
  'SaffronCity',
  ...Array.from({ length: 25 }, (_, i) => `Route${i + 1}`),
];

const STATIC_FILES = [
  'constants/map_constants.asm',
  'data/tilesets/collision_tile_ids.asm',
  'data/tilesets/ledge_tiles.asm',
  'gfx/blocksets/overworld.bst',
  'gfx/blocksets/plateau.bst',
  'gfx/blocksets/forest.bst',
  'gfx/tilesets/overworld.png',
  'gfx/tilesets/plateau.png',
  'gfx/tilesets/forest.png',
  'maps/ViridianForest.blk',
  'data/maps/objects/ViridianForest.asm',
];

const ALL_FILES = [
  ...STATIC_FILES,
  ...OVERWORLD_MAPS.flatMap((m) => [
    `data/maps/headers/${m}.asm`,
    `data/maps/objects/${m}.asm`,
    `maps/${m}.blk`,
  ]),
];

// Clean snake_case ids and display names for the 36 overworld maps
const MAP_META = {
  PalletTown: { id: 'pallet_town', name: 'Pallet Town' },
  ViridianCity: { id: 'viridian_city', name: 'Viridian City' },
  PewterCity: { id: 'pewter_city', name: 'Pewter City' },
  CeruleanCity: { id: 'cerulean_city', name: 'Cerulean City' },
  LavenderTown: { id: 'lavender_town', name: 'Lavender Town' },
  VermilionCity: { id: 'vermilion_city', name: 'Vermilion City' },
  CeladonCity: { id: 'celadon_city', name: 'Celadon City' },
  FuchsiaCity: { id: 'fuchsia_city', name: 'Fuchsia City' },
  CinnabarIsland: { id: 'cinnabar_island', name: 'Cinnabar Island' },
  IndigoPlateau: { id: 'indigo_plateau', name: 'Indigo Plateau' },
  SaffronCity: { id: 'saffron_city', name: 'Saffron City' },
};
for (let i = 1; i <= 25; i++) {
  MAP_META[`Route${i}`] = { id: `route_${i}`, name: `Route ${i}` };
}

async function fetchCached(relPath) {
  const localPath = path.join(CACHE_DIR, relPath);
  if (fs.existsSync(localPath)) {
    return fs.readFileSync(localPath);
  }
  const url = BASE_URL + relPath;
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText} for ${url}`);
      }
      const ab = await res.arrayBuffer();
      const buf = Buffer.from(ab);
      fs.mkdirSync(path.dirname(localPath), { recursive: true });
      fs.writeFileSync(localPath, buf);
      return buf;
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
  throw lastErr;
}

async function ensureCache() {
  const concurrency = 10;
  let idx = 0;
  let downloaded = 0;
  let cached = 0;
  async function worker() {
    while (idx < ALL_FILES.length) {
      const file = ALL_FILES[idx++];
      const existed = fs.existsSync(path.join(CACHE_DIR, file));
      await fetchCached(file);
      if (existed) cached++;
      else downloaded++;
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  console.log(`[pokered] Cache ready: ${ALL_FILES.length} files (${downloaded} downloaded, ${cached} cached)`);
}

function readCacheText(relPath) {
  return fs.readFileSync(path.join(CACHE_DIR, relPath), 'utf8');
}

function readCacheBin(relPath) {
  return fs.readFileSync(path.join(CACHE_DIR, relPath));
}

function parseMapConstants() {
  const txt = readCacheText('constants/map_constants.asm');
  const dims = {};
  for (const m of txt.matchAll(/map_const\s+([A-Z0-9_]+),\s*(\d+),\s*(\d+)/g)) {
    dims[m[1]] = { wBlocks: +m[2], hBlocks: +m[3] };
  }
  return dims;
}

function parseCollisionSets() {
  const txt = readCacheText('data/tilesets/collision_tile_ids.asm');
  const extract = (label) => {
    const re = new RegExp(`${label}::[\\s\\S]*?coll_tiles\\s+([^\\n]+)`);
    const m = txt.match(re);
    if (!m) throw new Error(`Missing collision label: ${label}`);
    return new Set(
      m[1]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => parseInt(s.replace('$', ''), 16))
    );
  };
  return {
    OVERWORLD: extract('Overworld_Coll'),
    PLATEAU: extract('Plateau_Coll'),
    FOREST: extract('Forest_Coll'),
  };
}

function parseLedgeTiles() {
  const txt = readCacheText('data/tilesets/ledge_tiles.asm');
  const rules = [];
  for (const m of txt.matchAll(/db\s+(SPRITE_FACING_\w+),\s*\$([0-9a-fA-F]+),\s*\$([0-9a-fA-F]+),\s*(\w+)/g)) {
    rules.push({
      facing: m[1],
      standingTile: parseInt(m[2], 16),
      ledgeTile: parseInt(m[3], 16),
      input: m[4],
    });
  }
  return rules;
}

function stitchOverworld(dims) {
  const headers = {};
  for (const name of OVERWORLD_MAPS) {
    const txt = readCacheText(`data/maps/headers/${name}.asm`);
    const mh = txt.match(/map_header\s+(\w+),\s*([A-Z0-9_]+),\s*([A-Z0-9_]+)/);
    if (!mh) throw new Error(`Bad map_header in ${name}`);
    const dim = dims[mh[2]];
    if (!dim) throw new Error(`Missing map_const for ${mh[2]}`);
    const conns = [];
    for (const cm of txt.matchAll(/connection\s+(north|south|west|east),\s*(\w+),\s*([A-Z0-9_]+),\s*(-?\d+)/g)) {
      conns.push({ dir: cm[1], target: cm[2], targetConst: cm[3], offset: +cm[4] });
    }
    headers[name] = { key: name, mapConst: mh[2], tileset: mh[3], ...dim, conns };
  }

  const pos = { PalletTown: { bx: 0, by: 0 } };
  const queue = ['PalletTown'];
  while (queue.length > 0) {
    const cur = queue.shift();
    const h = headers[cur];
    const { bx, by } = pos[cur];
    for (const c of h.conns) {
      const th = headers[c.target];
      let nbx, nby;
      if (c.dir === 'north') {
        nbx = bx + c.offset;
        nby = by - th.hBlocks;
      } else if (c.dir === 'south') {
        nbx = bx + c.offset;
        nby = by + h.hBlocks;
      } else if (c.dir === 'west') {
        nbx = bx - th.wBlocks;
        nby = by + c.offset;
      } else {
        nbx = bx + h.wBlocks;
        nby = by + c.offset;
      }
      if (!pos[c.target]) {
        pos[c.target] = { bx: nbx, by: nby };
        queue.push(c.target);
      } else if (pos[c.target].bx !== nbx || pos[c.target].by !== nby) {
        throw new Error(`Stitch mismatch at ${cur} -> ${c.target}`);
      }
    }
  }

  if (Object.keys(pos).length !== OVERWORLD_MAPS.length) {
    throw new Error(`Expected 36 stitched maps, got ${Object.keys(pos).length}`);
  }

  let minBx = Infinity;
  let minBy = Infinity;
  let maxBx = -Infinity;
  let maxBy = -Infinity;
  for (const m of OVERWORLD_MAPS) {
    const p = pos[m];
    const h = headers[m];
    minBx = Math.min(minBx, p.bx);
    minBy = Math.min(minBy, p.by);
    maxBx = Math.max(maxBx, p.bx + h.wBlocks);
    maxBy = Math.max(maxBy, p.by + h.hBlocks);
  }

  const totalBlocksW = maxBx - minBx;
  const totalBlocksH = maxBy - minBy;
  if (totalBlocksW * 2 !== POKERED_W || totalBlocksH * 2 !== POKERED_H) {
    throw new Error(`Unexpected stitched dimensions ${totalBlocksW * 2}x${totalBlocksH * 2}`);
  }

  const rects = OVERWORLD_MAPS.map((key) => {
    const h = headers[key];
    const bx = pos[key].bx - minBx;
    const by = pos[key].by - minBy;
    const meta = MAP_META[key];
    return {
      id: meta.id,
      key,
      name: meta.name,
      tx: bx * 2,
      tz: by * 2,
      w: h.wBlocks * 2,
      h: h.hBlocks * 2,
      wBlocks: h.wBlocks,
      hBlocks: h.hBlocks,
      tileset: h.tileset,
    };
  });

  return { headers, rects };
}

function tileToWorld(tx, tz) {
  return {
    x: Math.round((tx + 0.5 - 170) * TILE_SIZE * 10000) / 10000,
    z: Math.round((tz + 0.5 - 180) * TILE_SIZE * 10000) / 10000,
  };
}

function classifyOverworldTile(s00, s01, s10, s11, collSet, mapKey, rowHasWater) {
  const walkable = collSet.has(s10);
  if (walkable) {
    if (s10 === 0x52) return TILE_CODES.TALL_GRASS;
    if (s10 === 0x1b || s10 === 0x58) return TILE_CODES.DOOR;
    if (s10 === 0x2c && (s00 === 0x03 || s11 === 0x03)) return TILE_CODES.FLOWER;
    if (s10 === 0x3c) return TILE_CODES.BRIDGE;
    // Cycling Road elevated boardwalk over the sea on Route 17
    if (mapKey === 'Route17' && rowHasWater && (s10 === 0x10 || s10 === 0x20 || s10 === 0x21 || s10 === 0x23 || s10 === 0x39)) {
      return TILE_CODES.BRIDGE;
    }
    if (s10 === 0x10 || s10 === 0x20 || s10 === 0x21 || s10 === 0x5b) return TILE_CODES.PATH;
    if (s10 === 0x30) {
      // [30,39,39,30] is Lavender Town ground; [30,30,30,30] in Route 12 is bridge deck crossbeam
      if (mapKey === 'Route12') return TILE_CODES.BRIDGE;
      if (s00 === 0x30 && s01 === 0x39 && s11 === 0x30) return TILE_CODES.GROUND;
      return TILE_CODES.PATH;
    }
    if (s10 === 0x2c || s10 === 0x39 || s10 === 0x23) return TILE_CODES.GROUND;
    return TILE_CODES.GROUND;
  }

  // Non-walkable OVERWORLD tiles
  if (s10 === 0x14 || s10 === 0x32 || s10 === 0x48) return TILE_CODES.WATER;
  if (s10 === 0x36 || s10 === 0x37) return TILE_CODES.LEDGE_DOWN;
  if (s10 === 0x27) return TILE_CODES.LEDGE_LEFT;
  if (s10 === 0x0d || s10 === 0x1d) return TILE_CODES.LEDGE_RIGHT;
  if (s10 === 0x3d) return TILE_CODES.CUT_TREE;
  if (s10 === 0x3a || s10 === 0x50) return TILE_CODES.TREE;
  if (s10 === 0x11 || s10 === 0x13 || s10 === 0x1e || s10 === 0x24) return TILE_CODES.CLIFF;
  if (s10 === 0x55 || s10 === 0x56 || s10 === 0x04) return TILE_CODES.FENCE;
  return TILE_CODES.BUILDING;
}

function classifyPlateauTile(s00, s01, s10, s11, collSet) {
  const walkable = collSet.has(s10);
  if (walkable) {
    if (s10 === 0x1b) return TILE_CODES.DOOR;
    if (s10 === 0x23 || s10 === 0x2d || s10 === 0x45) return TILE_CODES.PATH;
    return TILE_CODES.GROUND;
  }
  if (s10 === 0x14 || s10 === 0x32 || s10 === 0x48) return TILE_CODES.WATER;
  if (s10 === 0x03 || s10 === 0x0d || s10 === 0x20) return TILE_CODES.CLIFF;
  if (s10 === 0x19) return TILE_CODES.FENCE;
  return TILE_CODES.BUILDING;
}

function buildGateArches(rawGrid, rawColl) {
  // Pass-through gatehouses carved 2 tiles wide through the building footprint
  // connecting walkable exterior approach tiles on both sides.
  const defs = [
    {
      id: 'route_2_gate',
      name: 'Route 2 East Gate',
      rect: [65, 126, 66, 129],
    },
    {
      id: 'route_5_gate',
      name: 'Route 5 Saffron North Gate',
      rect: [239, 102, 240, 105],
    },
    {
      id: 'route_6_gate',
      name: 'Route 6 Saffron South Gate',
      rect: [239, 146, 240, 151],
    },
    {
      id: 'route_7_gate',
      name: 'Route 7 Saffron West Gate',
      rect: [211, 125, 217, 126],
    },
    {
      id: 'route_8_gate',
      name: 'Route 8 Saffron East Gate',
      rect: [262, 125, 267, 126],
    },
    {
      id: 'route_11_gate',
      name: 'Route 11 East Gate',
      rect: [310, 196, 317, 197],
    },
    {
      id: 'route_12_gate',
      name: 'Route 12 North Gate',
      rect: [330, 150, 331, 155],
    },
    {
      id: 'route_15_gate',
      name: 'Route 15 West Gate',
      rect: [208, 286, 213, 287],
    },
    {
      id: 'route_16_gate_n',
      name: 'Route 16 North Footpath Gate',
      rect: [128, 120, 133, 121],
    },
    {
      id: 'route_16_gate_s',
      name: 'Route 16 Cycling Road Gate',
      rect: [128, 126, 133, 127],
    },
    {
      id: 'route_18_gate',
      name: 'Route 18 Cycling Road Gate',
      rect: [144, 286, 149, 287],
    },
    {
      id: 'route_22_gate',
      name: 'Route 22 Indigo Gate',
      rect: [7, 166, 8, 175],
    },
  ];

  return defs.map((def) => {
    const [x0, z0, x1, z1] = def.rect;
    const tiles = [];
    for (let tz = z0; tz <= z1; tz++) {
      for (let tx = x0; tx <= x1; tx++) {
        const idx = tz * POKERED_W + tx;
        // Only carve non-walkable tiles (leave existing DOOR warps untouched)
        if (rawColl[idx] === 0) {
          tiles.push([tx, tz]);
        }
      }
    }
    return { id: def.id, name: def.name, tiles };
  });
}

function rleEncode(arr) {
  const out = [];
  let prev = arr[0];
  let count = 1;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] === prev) {
      count++;
    } else {
      out.push(prev, count);
      prev = arr[i];
      count = 1;
    }
  }
  out.push(prev, count);
  return out;
}

function buildLedges(rawHex, rawColl, isOverworld, ledgeRules, mapAt) {
  const validStandSet = {};
  for (const r of ledgeRules) {
    if (!validStandSet[r.ledgeTile]) validStandSet[r.ledgeTile] = new Set();
    validStandSet[r.ledgeTile].add(r.standingTile);
  }

  const isJumpable = (tx, tz, dx, dz) => {
    const idx = tz * POKERED_W + tx;
    if (!isOverworld[idx]) return false;
    const lt = rawHex[idx];
    const allowedStand = validStandSet[lt];
    if (!allowedStand) return false;
    const ux = tx - dx;
    const uz = tz - dz;
    const lx = tx + dx;
    const lz = tz + dz;
    if (ux < 0 || ux >= POKERED_W || uz < 0 || uz >= POKERED_H) return false;
    if (lx < 0 || lx >= POKERED_W || lz < 0 || lz >= POKERED_H) return false;
    const ut = rawHex[uz * POKERED_W + ux];
    const lWalk = rawColl[lz * POKERED_W + lx] === 1;
    return allowedStand.has(ut) && lWalk;
  };

  const ledges = [];
  let seq = 1;

  // Horizontal LEDGE_DOWN ($36, $37)
  for (let tz = 0; tz < POKERED_H; tz++) {
    let tx = 0;
    while (tx < POKERED_W) {
      const idx = tz * POKERED_W + tx;
      const t = rawHex[idx];
      if ((t === 0x36 || t === 0x37) && isJumpable(tx, tz, 0, 1)) {
        const startX = tx;
        while (
          tx < POKERED_W &&
          (rawHex[tz * POKERED_W + tx] === 0x36 || rawHex[tz * POKERED_W + tx] === 0x37) &&
          isJumpable(tx, tz, 0, 1)
        ) {
          tx++;
        }
        const lengthTiles = tx - startX;
        const x = Math.round((startX + lengthTiles * 0.5 - 170) * TILE_SIZE * 10000) / 10000;
        const z = Math.round((tz + 0.5 - 180) * TILE_SIZE * 10000) / 10000;
        const mk = mapAt[tz * POKERED_W + startX];
        ledges.push({
          id: `ledge_${MAP_META[mk]?.id || 'kanto'}_${seq++}`,
          x,
          z,
          tx: startX,
          tz,
          lengthTiles,
          halfWidth: Math.round(lengthTiles * TILE_SIZE * 0.5 * 10000) / 10000,
          thickness: 0.45,
          dirX: 0,
          dirZ: 1,
          jumpDist: 2.8,
        });
      } else {
        tx++;
      }
    }
  }

  // Vertical LEDGE_LEFT ($27) and LEDGE_RIGHT ($0D, $1D)
  for (let tx = 0; tx < POKERED_W; tx++) {
    let tz = 0;
    while (tz < POKERED_H) {
      const idx = tz * POKERED_W + tx;
      const t = rawHex[idx];
      if (t === 0x27 && isJumpable(tx, tz, -1, 0)) {
        const startZ = tz;
        while (tz < POKERED_H && rawHex[tz * POKERED_W + tx] === 0x27 && isJumpable(tx, tz, -1, 0)) {
          tz++;
        }
        const lengthTiles = tz - startZ;
        const x = Math.round((tx + 0.5 - 170) * TILE_SIZE * 10000) / 10000;
        const z = Math.round((startZ + lengthTiles * 0.5 - 180) * TILE_SIZE * 10000) / 10000;
        const mk = mapAt[startZ * POKERED_W + tx];
        ledges.push({
          id: `ledge_${MAP_META[mk]?.id || 'kanto'}_${seq++}`,
          x,
          z,
          tx,
          tz: startZ,
          lengthTiles,
          halfWidth: Math.round(lengthTiles * TILE_SIZE * 0.5 * 10000) / 10000,
          thickness: 0.45,
          dirX: -1,
          dirZ: 0,
          jumpDist: 2.8,
        });
      } else if ((t === 0x0d || t === 0x1d) && isJumpable(tx, tz, 1, 0)) {
        const startZ = tz;
        while (
          tz < POKERED_H &&
          (rawHex[tz * POKERED_W + tx] === 0x0d || rawHex[tz * POKERED_W + tx] === 0x1d) &&
          isJumpable(tx, tz, 1, 0)
        ) {
          tz++;
        }
        const lengthTiles = tz - startZ;
        const x = Math.round((tx + 0.5 - 170) * TILE_SIZE * 10000) / 10000;
        const z = Math.round((startZ + lengthTiles * 0.5 - 180) * TILE_SIZE * 10000) / 10000;
        const mk = mapAt[startZ * POKERED_W + tx];
        ledges.push({
          id: `ledge_${MAP_META[mk]?.id || 'kanto'}_${seq++}`,
          x,
          z,
          tx,
          tz: startZ,
          lengthTiles,
          halfWidth: Math.round(lengthTiles * TILE_SIZE * 0.5 * 10000) / 10000,
          thickness: 0.45,
          dirX: 1,
          dirZ: 0,
          jumpDist: 2.8,
        });
      } else {
        tz++;
      }
    }
  }

  return ledges;
}

function runConnectivityCheck(grid, warps, ledges, cutTrees) {
  const isWalkCode = (c) =>
    c === TILE_CODES.GROUND ||
    c === TILE_CODES.PATH ||
    c === TILE_CODES.TALL_GRASS ||
    c === TILE_CODES.DOOR ||
    c === TILE_CODES.FLOWER ||
    c === TILE_CODES.BRIDGE ||
    c === TILE_CODES.GATE_PASS;

  const passableFull = (tx, tz) => {
    if (tx < 0 || tx >= POKERED_W || tz < 0 || tz >= POKERED_H) return false;
    const c = grid[tz * POKERED_W + tx];
    return isWalkCode(c) || c === TILE_CODES.WATER || c === TILE_CODES.CUT_TREE;
  };

  // Build bidirectional interior warp links so connected caves, tunnels,
  // Viridian Forest, Underground Paths, and pass-through houses are linked.
  const warpLinks = new Map();
  const addLink = (a, b) => {
    const ka = `${a[0]},${a[1]}`;
    const kb = `${b[0]},${b[1]}`;
    if (!warpLinks.has(ka)) warpLinks.set(ka, []);
    if (!warpLinks.has(kb)) warpLinks.set(kb, []);
    warpLinks.get(ka).push(b);
    warpLinks.get(kb).push(a);
  };

  // Group exterior warps that share a logical dungeon/building group
  const interiorPairs = [
    ['VIRIDIAN_FOREST_SOUTH_GATE', 'VIRIDIAN_FOREST_NORTH_GATE'],
    ['DIGLETTS_CAVE_ROUTE_2', 'DIGLETTS_CAVE_ROUTE_11'],
    ['MT_MOON_1F', 'MT_MOON_B1F'],
    ['ROCK_TUNNEL_1F', 'ROCK_TUNNEL_1F'],
    ['UNDERGROUND_PATH_ROUTE_5', 'UNDERGROUND_PATH_ROUTE_6'],
    ['UNDERGROUND_PATH_ROUTE_7', 'UNDERGROUND_PATH_ROUTE_8'],
    ['SEAFOAM_ISLANDS_1F', 'SEAFOAM_ISLANDS_1F'],
    ['VICTORY_ROAD_1F', 'VICTORY_ROAD_2F'],
    ['CERULEAN_TRASHED_HOUSE', 'CERULEAN_TRASHED_HOUSE'],
    ['CERULEAN_BADGE_HOUSE', 'CERULEAN_BADGE_HOUSE'],
    ['CELADON_MANSION_1F', 'CELADON_MANSION_1F'],
    ['FUCHSIA_GOOD_ROD_HOUSE', 'FUCHSIA_GOOD_ROD_HOUSE'],
  ];

  for (const [d1, d2] of interiorPairs) {
    const listA = warps.filter((w) => w.destMap === d1 && passableFull(w.tx, w.tz));
    const listB = warps.filter((w) => w.destMap === d2 && passableFull(w.tx, w.tz));
    for (const a of listA) {
      for (const b of listB) {
        if (a.tx !== b.tx || a.tz !== b.tz) {
          addLink([a.tx, a.tz], [b.tx, b.tz]);
        }
      }
    }
  }

  // Ledge lookup: (tx, tz) -> jump landing (tx + 2*dirX, tz + 2*dirZ)
  const ledgeLanding = new Map();
  for (const l of ledges) {
    for (let i = 0; i < l.lengthTiles; i++) {
      const lx = l.dirZ !== 0 ? l.tx + i : l.tx;
      const lz = l.dirX !== 0 ? l.tz + i : l.tz;
      const ux = lx - l.dirX;
      const uz = lz - l.dirZ;
      const dx = lx + l.dirX;
      const dz = lz + l.dirZ;
      const key = `${ux},${uz}`;
      if (!ledgeLanding.has(key)) ledgeLanding.set(key, []);
      ledgeLanding.get(key).push([dx, dz]);
    }
  }

  // BFS from Pallet Town plaza (tx=59, tz=240 -> PalletTown local 9,6)
  const startTx = 59;
  const startTz = 240;
  if (!passableFull(startTx, startTz)) {
    throw new Error(`Pallet start (${startTx},${startTz}) is not walkable!`);
  }

  const visited = new Uint8Array(POKERED_W * POKERED_H);
  const queue = [[startTx, startTz]];
  visited[startTz * POKERED_W + startTx] = 1;
  let head = 0;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (head < queue.length) {
    const [cx, cz] = queue[head++];
    for (const [dx, dz] of dirs) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nx >= POKERED_W || nz < 0 || nz >= POKERED_H) continue;
      const ni = nz * POKERED_W + nx;
      if (!visited[ni] && passableFull(nx, nz)) {
        visited[ni] = 1;
        queue.push([nx, nz]);
      }
    }
    const jList = ledgeLanding.get(`${cx},${cz}`);
    if (jList) {
      for (const [jx, jz] of jList) {
        const ji = jz * POKERED_W + jx;
        if (!visited[ji] && passableFull(jx, jz)) {
          visited[ji] = 1;
          queue.push([jx, jz]);
        }
      }
    }
    const wList = warpLinks.get(`${cx},${cz}`);
    if (wList) {
      for (const [wx, wz] of wList) {
        const wi = wz * POKERED_W + wx;
        if (!visited[wi] && passableFull(wx, wz)) {
          visited[wi] = 1;
          queue.push([wx, wz]);
        }
      }
    }
  }

  const reachableCount = queue.length;
  let totalPassable = 0;
  const unreachableByMap = {};
  for (let tz = 0; tz < POKERED_H; tz++) {
    for (let tx = 0; tx < POKERED_W; tx++) {
      if (passableFull(tx, tz)) {
        totalPassable++;
        if (!visited[tz * POKERED_W + tx]) {
          unreachableByMap[`${tx},${tz}`] = grid[tz * POKERED_W + tx];
        }
      }
    }
  }

  // Check every town plaza & every reachable warp entrance
  const unreachableWarps = warps.filter((w) => passableFull(w.tx, w.tz) && !visited[w.tz * POKERED_W + w.tx]);
  const unreachableCuts = cutTrees.filter((c) => !visited[c.tz * POKERED_W + c.tx]);

  return {
    reachableCount,
    totalPassable,
    unreachableTiles: Object.keys(unreachableByMap).length,
    unreachableSample: Object.entries(unreachableByMap).slice(0, 20),
    unreachableWarps,
    unreachableCuts,
    visited,
  };
}

async function main() {
  await ensureCache();

  const dims = parseMapConstants();
  const collSets = parseCollisionSets();
  const ledgeRules = parseLedgeTiles();
  const { rects } = stitchOverworld(dims);

  const overworldBst = readCacheBin('gfx/blocksets/overworld.bst');
  const plateauBst = readCacheBin('gfx/blocksets/plateau.bst');

  const rawHex = new Uint8Array(POKERED_W * POKERED_H).fill(0xff);
  const rawColl = new Uint8Array(POKERED_W * POKERED_H).fill(0);
  const rawGrid = new Uint8Array(POKERED_W * POKERED_H).fill(TILE_CODES.VOID);
  const isOverworld = new Uint8Array(POKERED_W * POKERED_H).fill(0);
  const mapAt = new Array(POKERED_W * POKERED_H).fill('');

  // First pass: decode raw bytes & mark Route 17 water rows
  for (const r of rects) {
    const blk = readCacheBin(`maps/${r.key}.blk`);
    if (blk.length !== r.wBlocks * r.hBlocks) {
      throw new Error(`Block buffer mismatch for ${r.key}: ${blk.length} != ${r.wBlocks * r.hBlocks}`);
    }
    const bst = r.tileset === 'PLATEAU' ? plateauBst : overworldBst;
    const collSet = r.tileset === 'PLATEAU' ? collSets.PLATEAU : collSets.OVERWORLD;

    for (let ly = 0; ly < r.h; ly++) {
      let rowHasWater = false;
      if (r.key === 'Route17') {
        for (let lx = 0; lx < r.w; lx++) {
          const b = blk[(ly >> 1) * r.wBlocks + (lx >> 1)];
          const s10 = bst[b * 16 + ((ly % 2) * 2 + 1) * 4 + (lx % 2) * 2];
          if (s10 === 0x14 || s10 === 0x32) {
            rowHasWater = true;
            break;
          }
        }
      }
      for (let lx = 0; lx < r.w; lx++) {
        const b = blk[(ly >> 1) * r.wBlocks + (lx >> 1)];
        const row = (ly % 2) * 2;
        const col = (lx % 2) * 2;
        const s00 = bst[b * 16 + row * 4 + col];
        const s01 = bst[b * 16 + row * 4 + col + 1];
        const s10 = bst[b * 16 + (row + 1) * 4 + col];
        const s11 = bst[b * 16 + (row + 1) * 4 + col + 1];

        const tx = r.tx + lx;
        const tz = r.tz + ly;
        const idx = tz * POKERED_W + tx;

        rawHex[idx] = s10;
        rawColl[idx] = collSet.has(s10) ? 1 : 0;
        isOverworld[idx] = r.tileset === 'OVERWORLD' ? 1 : 0;
        mapAt[idx] = r.key;

        rawGrid[idx] =
          r.tileset === 'PLATEAU'
            ? classifyPlateauTile(s00, s01, s10, s11, collSet)
            : classifyOverworldTile(s00, s01, s10, s11, collSet, r.key, rowHasWater);
      }
    }
  }

  // Parse all exterior warp_events
  const warps = [];
  for (const r of rects) {
    const objTxt = readCacheText(`data/maps/objects/${r.key}.asm`);
    for (const wm of objTxt.matchAll(/warp_event\s+(\d+),\s*(\d+),\s*([A-Z0-9_]+),\s*(\d+)(.*)/g)) {
      const localX = +wm[1];
      const localY = +wm[2];
      const destMap = wm[3];
      const warpIndex = +wm[4];
      const comment = wm[5] || '';
      const tx = r.tx + localX;
      const tz = r.tz + localY;
      const { x, z } = tileToWorld(tx, tz);
      warps.push({
        mapKey: r.key,
        destMap,
        warpIndex,
        localX,
        localY,
        tx,
        tz,
        x,
        z,
      });
      // Mark walkable warp_events as DOOR (preserving raw walkability parity)
      const idx = tz * POKERED_W + tx;
      if (rawColl[idx] === 1 && !comment.includes('inaccessible')) {
        rawGrid[idx] = TILE_CODES.DOOR;
      }
    }
  }

  // Encode raw grid BEFORE GATE_PASS carving
  const rawRle = rleEncode(rawGrid);

  // Carve pass-through gatehouse arches
  const gateArches = buildGateArches(rawGrid, rawColl);
  const grid = new Uint8Array(rawGrid);
  for (const arch of gateArches) {
    for (const [tx, tz] of arch.tiles) {
      grid[tz * POKERED_W + tx] = TILE_CODES.GATE_PASS;
    }
  }

  // Parse & merge ledges
  const ledges = buildLedges(rawHex, rawColl, isOverworld, ledgeRules, mapAt);

  // Extract all CUT_TREE ($3D in OVERWORLD)
  const cutTrees = [];
  let cutSeq = 1;
  for (let tz = 0; tz < POKERED_H; tz++) {
    for (let tx = 0; tx < POKERED_W; tx++) {
      const idx = tz * POKERED_W + tx;
      if (grid[idx] === TILE_CODES.CUT_TREE) {
        const mk = mapAt[idx];
        const { x, z } = tileToWorld(tx, tz);
        cutTrees.push({
          id: `cut_${MAP_META[mk]?.id || 'kanto'}_${cutSeq++}`,
          tx,
          tz,
          x,
          z,
          mapKey: mk,
          zone: MAP_META[mk]?.name || mk,
        });
      }
    }
  }

  // Verify connectivity across all of Kanto
  const conn = runConnectivityCheck(grid, warps, ledges, cutTrees);
  console.log(
    `[pokered] Connectivity: ${conn.reachableCount}/${conn.totalPassable} passable tiles reachable from Pallet Town (${conn.unreachableTiles} isolated)`
  );
  if (conn.unreachableTiles > 0) {
    console.log('[pokered] Unreachable tile sample:', conn.unreachableSample.map(([k, v]) => `${k}(${mapAt[+k.split(',')[1]*POKERED_W + +k.split(',')[0]]}:code=${v})`));
  }
  console.log(`[pokered] Unreachable warps: ${conn.unreachableWarps.length}, Unreachable cut trees: ${conn.unreachableCuts.length}`);
  if (conn.unreachableWarps.length > 0) {
    console.log('[pokered] Unreachable warps:', conn.unreachableWarps);
  }

  // Also check town plazas explicitly
  const townChecks = rects
    .filter((r) => !r.key.startsWith('Route'))
    .map((r) => {
      let townWalk = 0;
      let townReach = 0;
      for (let dz = 0; dz < r.h; dz++) {
        for (let dx = 0; dx < r.w; dx++) {
          const tx = r.tx + dx;
          const tz = r.tz + dz;
          const idx = tz * POKERED_W + tx;
          const c = grid[idx];
          if (c !== TILE_CODES.VOID && c !== TILE_CODES.WATER && c !== TILE_CODES.TREE && c !== TILE_CODES.CLIFF && c !== TILE_CODES.FENCE && c !== TILE_CODES.BUILDING && c !== TILE_CODES.LEDGE_DOWN && c !== TILE_CODES.LEDGE_LEFT && c !== TILE_CODES.LEDGE_RIGHT) {
            townWalk++;
            if (conn.visited[idx]) townReach++;
          }
        }
      }
      return { key: r.key, townWalk, townReach };
    });
  console.log('[pokered] Town reachability:', townChecks.map((t) => `${t.key}:${t.townReach}/${t.townWalk}`).join(', '));

  // Verify tile counts
  const codeCounts = {};
  for (const [k, v] of Object.entries(TILE_CODES)) codeCounts[k] = 0;
  const codeToKey = Object.fromEntries(Object.entries(TILE_CODES).map(([k, v]) => [v, k]));
  for (let i = 0; i < grid.length; i++) {
    codeCounts[codeToKey[grid[i]]]++;
  }
  console.log('[pokered] Tile counts:', codeCounts);

  // Write src/data/pokeredWorldGrid.js
  const mapRectsOut = rects.map(({ id, key, name, tx, tz, w, h, tileset }) => ({
    id,
    key,
    name,
    tx,
    tz,
    w,
    h,
    tileset,
  }));

  const fileContent = `// Auto-generated verbatim from pret/pokered raw map/tileset/blockset data.
// Compiled by scripts/compile-pokered-world.mjs — do not edit manually.

export const POKERED_W = ${POKERED_W};
export const POKERED_H = ${POKERED_H};
export const TILE_SIZE = ${TILE_SIZE};

export const WORLD_BOUNDS = {
  minX: -238,
  maxX: 238,
  minZ: -252,
  maxZ: 252,
};

export const TILE_CODES = ${JSON.stringify(TILE_CODES, null, 2)};

export const POKERED_MAP_RECTS = ${JSON.stringify(mapRectsOut, null, 2)};

export const POKERED_GATE_ARCHES = ${JSON.stringify(gateArches, null, 2)};

export const POKERED_WARPS = ${JSON.stringify(warps, null, 2)};

export const POKERED_LEDGES = ${JSON.stringify(ledges, null, 2)};

export const POKERED_CUT_TREES = ${JSON.stringify(cutTrees, null, 2)};

// Flat RLE [tileCode, runLength, ...] of raw pokered tiles BEFORE GATE_PASS carving (122,400 tiles).
export const RAW_POKERED_COLL_RLE = ${JSON.stringify(rawRle)};

function decodePokeredRle(rle) {
  const out = new Uint8Array(POKERED_W * POKERED_H);
  let p = 0;
  for (let i = 0; i < rle.length; i += 2) {
    const code = rle[i];
    const count = rle[i + 1];
    out.fill(code, p, p + count);
    p += count;
  }
  return out;
}

export const RAW_POKERED_GRID = decodePokeredRle(RAW_POKERED_COLL_RLE);

export const POKERED_GRID = (() => {
  const grid = new Uint8Array(RAW_POKERED_GRID);
  for (let ai = 0; ai < POKERED_GATE_ARCHES.length; ai++) {
    const arch = POKERED_GATE_ARCHES[ai];
    for (let ti = 0; ti < arch.tiles.length; ti++) {
      const [tx, tz] = arch.tiles[ti];
      grid[tz * POKERED_W + tx] = TILE_CODES.GATE_PASS;
    }
  }
  return grid;
})();

export function tileToWorld(tx, tz) {
  return {
    x: (tx + 0.5 - 170) * 1.4,
    z: (tz + 0.5 - 180) * 1.4,
  };
}

export function worldToTile(x, z) {
  return {
    tx: Math.floor(x / 1.4 + 170),
    tz: Math.floor(z / 1.4 + 180),
  };
}

export function getPokeredTile(tx, tz) {
  if (tx < 0 || tx >= POKERED_W || tz < 0 || tz >= POKERED_H) {
    return TILE_CODES.VOID;
  }
  return POKERED_GRID[tz * POKERED_W + tx];
}

export function getPokeredMapAt(tx, tz) {
  for (let i = 0; i < POKERED_MAP_RECTS.length; i++) {
    const m = POKERED_MAP_RECTS[i];
    if (tx >= m.tx && tx < m.tx + m.w && tz >= m.tz && tz < m.tz + m.h) {
      return m;
    }
  }
  return null;
}

export function isWalkableTileCode(code) {
  return (
    code === TILE_CODES.GROUND ||
    code === TILE_CODES.PATH ||
    code === TILE_CODES.TALL_GRASS ||
    code === TILE_CODES.DOOR ||
    code === TILE_CODES.FLOWER ||
    code === TILE_CODES.BRIDGE ||
    code === TILE_CODES.GATE_PASS
  );
}

export function canWalkPokeredTile(tx, tz, opts = {}) {
  const code = getPokeredTile(tx, tz);
  if (isWalkableTileCode(code)) return true;
  if (opts.canSurf && code === TILE_CODES.WATER) return true;
  if (opts.canCut && code === TILE_CODES.CUT_TREE) return true;
  return false;
}

export function isSolidPokeredTile(tx, tz, opts = {}) {
  return !canWalkPokeredTile(tx, tz, opts);
}
`;

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, fileContent, 'utf8');
  console.log(`[pokered] Wrote ${path.relative(ROOT, OUT_FILE)} (${(fileContent.length / 1024).toFixed(1)} KB, RLE runs: ${rawRle.length / 2})`);
}

await main();
