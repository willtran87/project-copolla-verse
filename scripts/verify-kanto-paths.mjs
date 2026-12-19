#!/usr/bin/env node
// Standalone Pokered 1:1 parity & Kanto progression verification script.
// Audit A: Independently re-stitches all 36 pret/pokered maps from scripts/pokered_cache/
//          and asserts byte-exact parity against RAW_POKERED_GRID & POKERED_GRID.
// Audit B: Runs fast tile-level BFS across 12+ Pokémon Red progression stages +
//          Snorlax two-sided access + full entity/door audit on the 340 x 360 grid.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  TILE_CODES,
  POKERED_MAP_RECTS,
  POKERED_GATE_ARCHES,
  POKERED_LEDGES,
  RAW_POKERED_GRID,
  POKERED_GRID,
  tileToWorld,
  worldToTile,
  canWalkPokeredTile,
} from '../src/data/pokeredWorldGrid.js';
import * as mapData from '../src/data/kantoMapData.js';
import { KANTO_ENCOUNTER_ZONES } from '../src/data/kantoEncounters.js';
import {
  TRAINERS,
  STATIC_ENCOUNTERS,
  ITEM_ORBS,
  HIDDEN_ITEMS,
  STORY_NPCS,
  ROUTE_SIGNS,
} from '../src/data/trainers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = path.join(__dirname, 'pokered_cache');

const {
  KANTO_TOWNS = [],
  KANTO_WORLD_GATES = [],
  KANTO_DOORS = [],
  KANTO_TOWN_MAP_LOCATIONS = [],
} = mapData;

const WARP_PAIRS = {
  viridian_forest: ['viridian_forest_s', 'viridian_forest_n'],
  mt_moon: ['mt_moon', 'mt_moon_east'],
  pewter_museum: ['pewter_museum', 'pewter_museum_east'],
  cerulean_badge: ['cerulean_badge_house', 'cerulean_badge_house_back'],
  cerulean_trashed: ['cerulean_trashed_house', 'cerulean_trashed_back'],
  digletts_cave: ['digletts_cave', 'digletts_cave_s'],
  rock_tunnel: ['rock_tunnel_n', 'rock_tunnel_s'],
  underground_5_6: ['underground_5_6_n', 'underground_5_6_s'],
  underground_7_8: ['underground_7_8_w', 'underground_7_8_e'],
  celadon_mansion: ['celadon_mansion', 'celadon_mansion_back'],
  fuchsia_good_rod: ['fuchsia_good_rod_house', 'fuchsia_good_rod_house_back'],
  seafoam: ['seafoam_islands', 'seafoam_islands_w'],
  victory_road: ['victory_road_s', 'victory_road_n'],
};

const CODE_TO_NAME = Object.fromEntries(
  Object.entries(TILE_CODES).map(([k, v]) => [v, k])
);

// ---------------------------------------------------------------------------
// Audit A: Independent Byte-Exact Pokered Parity Verification
// ---------------------------------------------------------------------------

function readCacheText(rel) {
  return fs.readFileSync(path.join(CACHE_DIR, rel), 'utf8');
}

function readCacheBin(rel) {
  return fs.readFileSync(path.join(CACHE_DIR, rel));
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
    const m = txt.match(new RegExp(`${label}::[\\s\\S]*?coll_tiles\\s+([^\\n]+)`));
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
  };
}

function classifyOverworldTile(s00, s01, s10, s11, collSet, mapKey, rowHasWater) {
  if (collSet.has(s10)) {
    if (s10 === 0x52) return TILE_CODES.TALL_GRASS;
    if (s10 === 0x1b || s10 === 0x58) return TILE_CODES.DOOR;
    if (s10 === 0x2c && (s00 === 0x03 || s11 === 0x03)) return TILE_CODES.FLOWER;
    if (s10 === 0x3c) return TILE_CODES.BRIDGE;
    if (
      mapKey === 'Route17' &&
      rowHasWater &&
      (s10 === 0x10 || s10 === 0x20 || s10 === 0x21 || s10 === 0x23 || s10 === 0x39)
    ) {
      return TILE_CODES.BRIDGE;
    }
    if (s10 === 0x10 || s10 === 0x20 || s10 === 0x21 || s10 === 0x5b) return TILE_CODES.PATH;
    if (s10 === 0x30) {
      if (mapKey === 'Route12') return TILE_CODES.BRIDGE;
      if (s00 === 0x30 && s01 === 0x39 && s11 === 0x30) return TILE_CODES.GROUND;
      return TILE_CODES.PATH;
    }
    return TILE_CODES.GROUND;
  }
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
  if (collSet.has(s10)) {
    if (s10 === 0x1b) return TILE_CODES.DOOR;
    if (s10 === 0x23 || s10 === 0x2d || s10 === 0x45) return TILE_CODES.PATH;
    return TILE_CODES.GROUND;
  }
  if (s10 === 0x14 || s10 === 0x32 || s10 === 0x48) return TILE_CODES.WATER;
  if (s10 === 0x03 || s10 === 0x0d || s10 === 0x20) return TILE_CODES.CLIFF;
  if (s10 === 0x19) return TILE_CODES.FENCE;
  return TILE_CODES.BUILDING;
}

function runAuditA() {
  const errors = [];
  if (!fs.existsSync(CACHE_DIR)) {
    return [`Missing pokered cache directory at ${CACHE_DIR}`];
  }
  if (POKERED_W !== 340 || POKERED_H !== 360) {
    return [`Unexpected grid dimensions ${POKERED_W}x${POKERED_H}, expected 340x360`];
  }
  if (POKERED_MAP_RECTS.length !== 36) {
    errors.push(`Expected 36 maps in POKERED_MAP_RECTS, found ${POKERED_MAP_RECTS.length}`);
  }
  if (POKERED_GATE_ARCHES.length !== 12) {
    errors.push(`Expected 12 gate arches in POKERED_GATE_ARCHES, found ${POKERED_GATE_ARCHES.length}`);
  }

  const dims = parseMapConstants();
  const collSets = parseCollisionSets();
  const mapKeys = POKERED_MAP_RECTS.map((r) => r.key);
  const headers = {};

  for (const key of mapKeys) {
    const txt = readCacheText(`data/maps/headers/${key}.asm`);
    const mh = txt.match(/map_header\s+(\w+),\s*([A-Z0-9_]+),\s*([A-Z0-9_]+)/);
    if (!mh) {
      errors.push(`Bad map_header in ${key}.asm`);
      continue;
    }
    const dim = dims[mh[2]];
    if (!dim) {
      errors.push(`Missing map_const ${mh[2]} for ${key}`);
      continue;
    }
    const conns = [];
    for (const cm of txt.matchAll(/connection\s+(north|south|west|east),\s*(\w+),\s*([A-Z0-9_]+),\s*(-?\d+)/g)) {
      conns.push({ dir: cm[1], target: cm[2], offset: +cm[4] });
    }
    headers[key] = { key, tileset: mh[3], ...dim, conns };
  }

  // BFS stitch from PalletTown
  const pos = { PalletTown: { bx: 0, by: 0 } };
  const q = ['PalletTown'];
  while (q.length > 0) {
    const cur = q.shift();
    const h = headers[cur];
    const { bx, by } = pos[cur];
    for (const c of h.conns) {
      const th = headers[c.target];
      if (!th) continue;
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
        q.push(c.target);
      } else if (pos[c.target].bx !== nbx || pos[c.target].by !== nby) {
        errors.push(`Stitch mismatch at ${cur} -> ${c.target}`);
      }
    }
  }

  let minBx = Infinity;
  let minBy = Infinity;
  let maxBx = -Infinity;
  let maxBy = -Infinity;
  for (const key of mapKeys) {
    const p = pos[key];
    const h = headers[key];
    if (!p || !h) {
      errors.push(`Map ${key} was not stitched`);
      continue;
    }
    minBx = Math.min(minBx, p.bx);
    minBy = Math.min(minBy, p.by);
    maxBx = Math.max(maxBx, p.bx + h.wBlocks);
    maxBy = Math.max(maxBy, p.by + h.hBlocks);
  }
  const stitchedW = (maxBx - minBx) * 2;
  const stitchedH = (maxBy - minBy) * 2;
  if (stitchedW !== POKERED_W || stitchedH !== POKERED_H) {
    errors.push(`Re-stitched dimensions ${stitchedW}x${stitchedH} != ${POKERED_W}x${POKERED_H}`);
  }

  const overworldBst = readCacheBin('gfx/blocksets/overworld.bst');
  const plateauBst = readCacheBin('gfx/blocksets/plateau.bst');
  const expectedRaw = new Uint8Array(POKERED_W * POKERED_H).fill(TILE_CODES.VOID);
  const rawColl = new Uint8Array(POKERED_W * POKERED_H).fill(0);

  for (const rect of POKERED_MAP_RECTS) {
    const p = pos[rect.key];
    const h = headers[rect.key];
    if (!p || !h) continue;
    const tx0 = (p.bx - minBx) * 2;
    const tz0 = (p.by - minBy) * 2;
    const w = h.wBlocks * 2;
    const hTiles = h.hBlocks * 2;
    if (rect.tx !== tx0 || rect.tz !== tz0 || rect.w !== w || rect.h !== hTiles || rect.tileset !== h.tileset) {
      errors.push(`POKERED_MAP_RECTS mismatch for ${rect.key}`);
    }

    const blk = readCacheBin(`maps/${rect.key}.blk`);
    const bst = h.tileset === 'PLATEAU' ? plateauBst : overworldBst;
    const collSet = h.tileset === 'PLATEAU' ? collSets.PLATEAU : collSets.OVERWORLD;

    for (let ly = 0; ly < hTiles; ly++) {
      let rowHasWater = false;
      if (rect.key === 'Route17') {
        for (let lx = 0; lx < w; lx++) {
          const b = blk[(ly >> 1) * h.wBlocks + (lx >> 1)];
          const s10 = bst[b * 16 + ((ly % 2) * 2 + 1) * 4 + (lx % 2) * 2];
          if (s10 === 0x14 || s10 === 0x32) {
            rowHasWater = true;
            break;
          }
        }
      }
      for (let lx = 0; lx < w; lx++) {
        const b = blk[(ly >> 1) * h.wBlocks + (lx >> 1)];
        const row = (ly % 2) * 2;
        const col = (lx % 2) * 2;
        const s00 = bst[b * 16 + row * 4 + col];
        const s01 = bst[b * 16 + row * 4 + col + 1];
        const s10 = bst[b * 16 + (row + 1) * 4 + col];
        const s11 = bst[b * 16 + (row + 1) * 4 + col + 1];

        const idx = (tz0 + ly) * POKERED_W + (tx0 + lx);
        rawColl[idx] = collSet.has(s10) ? 1 : 0;
        expectedRaw[idx] =
          h.tileset === 'PLATEAU'
            ? classifyPlateauTile(s00, s01, s10, s11, collSet)
            : classifyOverworldTile(s00, s01, s10, s11, collSet, rect.key, rowHasWater);
      }
    }

    const objTxt = readCacheText(`data/maps/objects/${rect.key}.asm`);
    for (const wm of objTxt.matchAll(/warp_event\s+(\d+),\s*(\d+),\s*([A-Z0-9_]+),\s*(\d+)(.*)/g)) {
      const tx = tx0 + +wm[1];
      const tz = tz0 + +wm[2];
      const comment = wm[5] || '';
      const idx = tz * POKERED_W + tx;
      if (rawColl[idx] === 1 && !comment.includes('inaccessible')) {
        expectedRaw[idx] = TILE_CODES.DOOR;
      }
    }
  }

  // Compare all 122,400 tiles against RAW_POKERED_GRID and POKERED_GRID
  const gateArchTileSet = new Set();
  for (const arch of POKERED_GATE_ARCHES) {
    for (const [tx, tz] of arch.tiles) {
      gateArchTileSet.add(tz * POKERED_W + tx);
    }
  }

  let rawDiffs = 0;
  let unintendedGridDiffs = 0;
  let gateArchVerified = 0;
  for (let idx = 0; idx < POKERED_W * POKERED_H; idx++) {
    if (expectedRaw[idx] !== RAW_POKERED_GRID[idx]) {
      rawDiffs++;
      if (rawDiffs <= 10) {
        const tx = idx % POKERED_W;
        const tz = Math.floor(idx / POKERED_W);
        errors.push(`RAW_POKERED_GRID mismatch at (${tx},${tz}): expected ${expectedRaw[idx]}, got ${RAW_POKERED_GRID[idx]}`);
      }
    }
    if (gateArchTileSet.has(idx)) {
      if (POKERED_GRID[idx] !== TILE_CODES.GATE_PASS || rawColl[idx] !== 0) {
        unintendedGridDiffs++;
        const tx = idx % POKERED_W;
        const tz = Math.floor(idx / POKERED_W);
        errors.push(`Gate arch tile (${tx},${tz}) invalid: grid=${POKERED_GRID[idx]}, rawColl=${rawColl[idx]}`);
      } else {
        gateArchVerified++;
      }
    } else if (POKERED_GRID[idx] !== expectedRaw[idx]) {
      unintendedGridDiffs++;
      if (unintendedGridDiffs <= 10) {
        const tx = idx % POKERED_W;
        const tz = Math.floor(idx / POKERED_W);
        errors.push(`POKERED_GRID unintended diff at (${tx},${tz}): expected ${expectedRaw[idx]}, got ${POKERED_GRID[idx]}`);
      }
    }
  }

  if (rawDiffs > 0) errors.push(`Total RAW_POKERED_GRID diffs: ${rawDiffs}`);
  if (unintendedGridDiffs > 0) errors.push(`Total unintended POKERED_GRID diffs: ${unintendedGridDiffs}`);

  return {
    errors,
    totalTiles: POKERED_W * POKERED_H,
    gateArches: POKERED_GATE_ARCHES.length,
    gateArchTiles: gateArchVerified,
    ledges: POKERED_LEDGES.length,
  };
}

// ---------------------------------------------------------------------------
// Audit B: 340 x 360 Tile-Grid BFS & Progression Verification
// ---------------------------------------------------------------------------

const MAP_RECT_BY_ID = new Map(POKERED_MAP_RECTS.map((r) => [r.id, r]));
const doorMap = new Map(KANTO_DOORS.map((d) => [d.doorId, d]));
const townMap = new Map(KANTO_TOWNS.map((t) => [t.id, t]));
const storyMap = new Map(STORY_NPCS.map((s) => [s.id, s]));
const staticMap = new Map(STATIC_ENCOUNTERS.map((s) => [s.id, s]));
const orbMap = new Map(ITEM_ORBS.map((o) => [o.id, o]));
const trainerList = Array.isArray(TRAINERS) ? TRAINERS : Object.values(TRAINERS || {});
const trainerMap = new Map(trainerList.map((t) => [t.id, t]));

function isGateActive(gate, state) {
  if (!gate) return false;
  if (state.forceBlockedGates?.has(gate.id)) return true;
  const cond = gate.flagOrCondition;
  if (!cond) return false;
  if (cond === 'hasStarter') return !state.hasStarter;
  if (cond === 'badges>=8') return state.badges.size < 8;
  if (cond === 'hallOfFame') return !state.hallOfFame;
  if (cond.startsWith('keyItem:')) {
    return !state.keyItems.has(cond.slice('keyItem:'.length));
  }
  if (cond.endsWith('_badge')) return !state.badges.has(cond);
  return !state.storyFlags.has(cond);
}

function isTileBlockedByGate(tx, tz, gate) {
  const { x, z } = tileToWorld(tx, tz);
  const hw =
    gate.hw ??
    gate.halfWidth ??
    (gate.orientation === 'ew' ? gate.halfDepth ?? 0.9 : gate.radius ?? 2.1);
  const hd =
    gate.hd ??
    gate.halfDepth ??
    (gate.orientation === 'ew' ? gate.radius ?? 2.1 : gate.halfDepth ?? 0.9);
  return Math.abs(x - gate.x) <= hw + 0.1 && Math.abs(z - gate.z) <= hd + 0.1;
}

function getActiveBlockers(state) {
  const activeGates = KANTO_WORLD_GATES.filter((g) => isGateActive(g, state));
  const canCut = state.keyItems.has('hm01_cut') && state.badges.has('cascade_badge');
  const activeSnorlaxes = STATIC_ENCOUNTERS.filter(
    (s) =>
      !s.interiorId &&
      (s.speciesId === 'snorlaxjoe' || s.id.includes('snorlax')) &&
      !state.defeatedStatics.has(s.id)
  );
  return { activeGates, canCut, activeSnorlaxes };
}

function buildWalkableTileMask(state, blockers) {
  const mask = new Uint8Array(POKERED_W * POKERED_H);
  const { activeGates, canCut, activeSnorlaxes } = blockers;
  const route21Rect = state.blockRoute21Surf ? MAP_RECT_BY_ID.get('route_21') : null;
  const blockedGrassRects = [];
  for (const zId of state.blockedGrassZones || []) {
    if (zId === 'route_1_upper') {
      const r1 = MAP_RECT_BY_ID.get('route_1');
      if (r1) blockedGrassRects.push({ tx: r1.tx, tz: r1.tz, w: r1.w, h: 230 - r1.tz });
    } else {
      const r = MAP_RECT_BY_ID.get(zId);
      if (r) blockedGrassRects.push(r);
    }
  }

  for (let tz = 0; tz < POKERED_H; tz++) {
    for (let tx = 0; tx < POKERED_W; tx++) {
      const idx = tz * POKERED_W + tx;
      const code = POKERED_GRID[idx];
      let ok = canWalkPokeredTile(tx, tz, { canSurf: state.canSurf, canCut });
      if (!ok && code === TILE_CODES.CUT_TREE && state.cutClearedSet?.has(`${tx},${tz}`)) {
        ok = true;
      }
      if (!ok) continue;

      if (
        route21Rect &&
        code === TILE_CODES.WATER &&
        tx >= route21Rect.tx &&
        tx < route21Rect.tx + route21Rect.w &&
        tz >= route21Rect.tz &&
        tz < route21Rect.tz + route21Rect.h
      ) {
        continue;
      }

      if (code === TILE_CODES.TALL_GRASS && blockedGrassRects.length > 0) {
        let grassBlocked = false;
        for (const r of blockedGrassRects) {
          if (tx >= r.tx && tx < r.tx + r.w && tz >= r.tz && tz < r.tz + r.h) {
            grassBlocked = true;
            break;
          }
        }
        if (grassBlocked) continue;
      }

      let blocked = false;
      for (let i = 0; i < activeGates.length; i++) {
        if (isTileBlockedByGate(tx, tz, activeGates[i])) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      if (activeSnorlaxes.length > 0) {
        const { x, z } = tileToWorld(tx, tz);
        for (let i = 0; i < activeSnorlaxes.length; i++) {
          const sn = activeSnorlaxes[i];
          if (Math.hypot(x - sn.x, z - sn.z) <= 1.5) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
      }

      if (state.extraWalls && state.extraWalls.length > 0) {
        const { x, z } = tileToWorld(tx, tz);
        for (const w of state.extraWalls) {
          if (x >= w.minX && x <= w.maxX && z >= w.minZ && z <= w.maxZ) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
      }

      mask[idx] = 1;
    }
  }
  return mask;
}

function buildTileWarpLinks(walkableMask, enabledWarps) {
  const warps = new Map();
  if (!enabledWarps || enabledWarps.size === 0) return warps;

  const pickWalkableTilesNearDoor = (d) => {
    const out = [];
    const candidates = [
      worldToTile(d.x, d.z),
      ...(typeof d.exitX === 'number' && typeof d.exitZ === 'number'
        ? [worldToTile(d.exitX, d.exitZ)]
        : []),
    ];
    for (const c of candidates) {
      if (c.tx >= 0 && c.tx < POKERED_W && c.tz >= 0 && c.tz < POKERED_H) {
        const idx = c.tz * POKERED_W + c.tx;
        if (walkableMask[idx]) out.push(idx);
      }
    }
    return out;
  };

  const linkOneWay = (dFrom, dTo) => {
    const srcCells = pickWalkableTilesNearDoor(dFrom);
    const dstCells = pickWalkableTilesNearDoor(dTo);
    if (srcCells.length === 0 || dstCells.length === 0) return;
    // Prefer destination exit tile if available
    const dstIdx = dstCells[dstCells.length - 1];
    for (const src of srcCells) {
      if (!warps.has(src)) warps.set(src, []);
      warps.get(src).push(dstIdx);
    }
  };

  for (const warpName of enabledWarps) {
    const pair = WARP_PAIRS[warpName];
    if (!pair) continue;
    const dA = doorMap.get(pair[0]);
    const dB = doorMap.get(pair[1]);
    if (!dA || !dB) continue;
    linkOneWay(dA, dB);
    linkOneWay(dB, dA);
  }
  return warps;
}

function diagnoseTile(tx, tz, state, blockers, walkableMask) {
  if (tx < 0 || tx >= POKERED_W || tz < 0 || tz >= POKERED_H) {
    return `tile (${tx},${tz}) out of bounds`;
  }
  const idx = tz * POKERED_W + tx;
  const code = POKERED_GRID[idx];
  const { x, z } = tileToWorld(tx, tz);
  if (!canWalkPokeredTile(tx, tz, { canSurf: state.canSurf, canCut: blockers.canCut })) {
    return `tile (${tx},${tz}) code=${CODE_TO_NAME[code] ?? code} not walkable (surf=${state.canSurf}, cut=${blockers.canCut})`;
  }
  for (const g of blockers.activeGates) {
    if (isTileBlockedByGate(tx, tz, g)) return `blocked by active gate ${g.id} at tile (${tx},${tz})`;
  }
  for (const sn of blockers.activeSnorlaxes) {
    if (Math.hypot(x - sn.x, z - sn.z) <= 1.5) return `blocked by Snorlax ${sn.id} at tile (${tx},${tz})`;
  }
  if (!walkableMask[idx]) {
    return `blocked by stage rule/wall at tile (${tx},${tz})`;
  }
  return null;
}

function runTileBFS(state, startTarget) {
  const blockers = getActiveBlockers(state);
  const walkable = buildWalkableTileMask(state, blockers);
  const warpLinks = buildTileWarpLinks(walkable, state.warps);

  const visited = new Uint8Array(POKERED_W * POKERED_H);
  const parent = new Int32Array(POKERED_W * POKERED_H).fill(-1);
  const queue = new Int32Array(POKERED_W * POKERED_H);
  let head = 0;
  let tail = 0;

  const startTile =
    typeof startTarget.tx === 'number' && typeof startTarget.tz === 'number'
      ? { tx: startTarget.tx, tz: startTarget.tz }
      : worldToTile(startTarget.x, startTarget.z);
  const startIdx = startTile.tz * POKERED_W + startTile.tx;

  if (startTile.tx >= 0 && startTile.tx < POKERED_W && startTile.tz >= 0 && startTile.tz < POKERED_H && walkable[startIdx]) {
    visited[startIdx] = 1;
    queue[tail++] = startIdx;
  }

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (head < tail) {
    const curIdx = queue[head++];
    const cx = curIdx % POKERED_W;
    const cz = Math.floor(curIdx / POKERED_W);

    for (let di = 0; di < 4; di++) {
      const dx = dirs[di][0];
      const dz = dirs[di][1];
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nx >= POKERED_W || nz < 0 || nz >= POKERED_H) continue;
      const nIdx = nz * POKERED_W + nx;
      if (!visited[nIdx] && walkable[nIdx]) {
        visited[nIdx] = 1;
        parent[nIdx] = curIdx;
        queue[tail++] = nIdx;
        continue;
      }

      const code = POKERED_GRID[nIdx];
      let lx = -1;
      let lz = -1;
      if (code === TILE_CODES.LEDGE_DOWN && dx === 0 && dz === 1) {
        lx = cx;
        lz = cz + 2;
      } else if (code === TILE_CODES.LEDGE_LEFT && dx === -1 && dz === 0) {
        lx = cx - 2;
        lz = cz;
      } else if (code === TILE_CODES.LEDGE_RIGHT && dx === 1 && dz === 0) {
        lx = cx + 2;
        lz = cz;
      }
      if (lx >= 0 && lx < POKERED_W && lz >= 0 && lz < POKERED_H) {
        const lIdx = lz * POKERED_W + lx;
        if (!visited[lIdx] && walkable[lIdx]) {
          visited[lIdx] = 1;
          parent[lIdx] = curIdx;
          queue[tail++] = lIdx;
        }
      }
    }

    const wList = warpLinks.get(curIdx);
    if (wList) {
      for (let wi = 0; wi < wList.length; wi++) {
        const wIdx = wList[wi];
        if (!visited[wIdx] && walkable[wIdx]) {
          visited[wIdx] = 1;
          parent[wIdx] = curIdx;
          queue[tail++] = wIdx;
        }
      }
    }
  }

  return { visited, parent, walkable, blockers, startTile, startIdx, visitedCount: tail };
}

function sampleTileTrace(parent, targetIdx, maxSamples = 10) {
  const chain = [];
  let cur = targetIdx;
  while (cur >= 0) {
    chain.push(cur);
    cur = parent[cur];
  }
  chain.reverse();
  const fmt = (idx) => `(${idx % POKERED_W},${Math.floor(idx / POKERED_W)})`;
  if (chain.length <= maxSamples) return chain.map(fmt);
  const out = [];
  for (let i = 0; i < maxSamples - 1; i++) {
    out.push(fmt(chain[Math.floor((i * (chain.length - 1)) / (maxSamples - 1))]));
  }
  out.push(fmt(chain[chain.length - 1]));
  return out;
}

// ---------------------------------------------------------------------------
// Dynamic Target Resolution Helpers
// ---------------------------------------------------------------------------

function targetFromWorld(id, x, z) {
  const { tx, tz } = worldToTile(x, z);
  return { id, x, z, tx, tz };
}

function targetFromTile(id, tx, tz) {
  const { x, z } = tileToWorld(tx, tz);
  return { id, x, z, tx, tz };
}

function doorTarget(doorId, useExit = false) {
  const d = doorMap.get(doorId);
  if (!d) throw new Error(`Unknown doorId in KANTO_DOORS: ${doorId}`);
  const x = useExit ? d.exitX : d.x;
  const z = useExit ? d.exitZ : d.z;
  return targetFromWorld(useExit ? `${doorId}.exit` : doorId, x, z);
}

function townTarget(townId) {
  const t = townMap.get(townId);
  if (!t) throw new Error(`Unknown townId in KANTO_TOWNS: ${townId}`);
  const x = t.flyX ?? t.x;
  const z = t.flyZ ?? t.z;
  return targetFromWorld(townId, x, z);
}

function mapCenterWalkableTarget(mapId, label = mapId) {
  const r = MAP_RECT_BY_ID.get(mapId);
  if (!r) throw new Error(`Unknown mapId in POKERED_MAP_RECTS: ${mapId}`);
  const cx = r.tx + Math.floor(r.w / 2);
  const cz = r.tz + Math.floor(r.h / 2);
  for (let rad = 0; rad <= Math.max(r.w, r.h); rad++) {
    for (let dz = -rad; dz <= rad; dz++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const tx = cx + dx;
        const tz = cz + dz;
        if (tx >= r.tx && tx < r.tx + r.w && tz >= r.tz && tz < r.tz + r.h) {
          if (canWalkPokeredTile(tx, tz)) return targetFromTile(label, tx, tz);
        }
      }
    }
  }
  throw new Error(`No walkable tile inside ${mapId}`);
}

function trainerTarget(trainerId) {
  const t = trainerMap.get(trainerId);
  if (!t) throw new Error(`Unknown trainerId in TRAINERS: ${trainerId}`);
  return targetFromWorld(trainerId, t.x ?? t.pos?.x, t.z ?? t.pos?.z);
}

function storyTarget(storyId) {
  const s = storyMap.get(storyId);
  if (!s) throw new Error(`Unknown storyId in STORY_NPCS: ${storyId}`);
  return targetFromWorld(storyId, s.x ?? s.pos?.x, s.z ?? s.pos?.z);
}

function staticTarget(staticId) {
  const s = staticMap.get(staticId);
  if (!s) throw new Error(`Unknown staticId in STATIC_ENCOUNTERS: ${staticId}`);
  return targetFromWorld(staticId, s.x, s.z);
}

function orbTarget(orbId) {
  const o = orbMap.get(orbId);
  if (!o) throw new Error(`Unknown orbId in ITEM_ORBS: ${orbId}`);
  return targetFromWorld(orbId, o.x ?? o.pos?.x, o.z ?? o.pos?.z);
}

function makeState(opts = {}) {
  return {
    hasStarter: opts.hasStarter ?? true,
    badges: new Set(opts.badges || []),
    keyItems: new Set(opts.keyItems || []),
    storyFlags: new Set(opts.storyFlags || []),
    defeatedStatics: new Set(opts.defeatedStatics || []),
    hallOfFame: Boolean(opts.hallOfFame),
    canSurf: Boolean(opts.canSurf),
    warps: new Set(opts.warps || []),
    forceBlockedGates: new Set(opts.forceBlockedGates || []),
    blockedGrassZones: new Set(opts.blockedGrassZones || []),
    blockRoute21Surf: Boolean(opts.blockRoute21Surf),
    extraWalls: opts.extraWalls || [],
    cutClearedSet: opts.cutClearedSet || null,
  };
}

// ---------------------------------------------------------------------------
// 12+ Progression Stages
// ---------------------------------------------------------------------------

function buildStageTests() {
  const PALLET_START = townTarget('pallet_town');
  const seafoamDoors = [doorTarget('seafoam_islands'), doorTarget('seafoam_islands_w')];
  const seafoamFuchsiaSide = seafoamDoors.find((d) => d.tx <= 122) || seafoamDoors[1];
  const seafoamCinnabarSide = seafoamDoors.find((d) => d.tx >= 125) || seafoamDoors[0];

  return [
    {
      name: 'Stage 0: No starter (Pallet Town containment)',
      start: PALLET_START,
      state: makeState({ hasStarter: false }),
      mustReach: [doorTarget('house_1f'), doorTarget('rival_house'), doorTarget('prof_lab')],
      mustNotReach: [
        targetFromTile('route_1_south_exit', 60, 229),
        townTarget('viridian_city'),
      ],
    },
    {
      name: 'Stage 1: Starter obtained, no Oak Parcel',
      start: PALLET_START,
      state: makeState({ hasStarter: true }),
      mustReach: [
        PALLET_START,
        storyTarget('route1_aide'),
        townTarget('viridian_city'),
        doorTarget('joe_mart'),
        doorTarget('viridian_gym'),
        trainerTarget('rival_r22'),
      ],
      mustNotReach: [
        doorTarget('viridian_forest_s'),
        townTarget('pewter_city'),
        doorTarget('pewter_gym'),
        targetFromTile('route_23_north', 9, 58),
        townTarget('celadon_city'),
        townTarget('vermilion_city'),
        townTarget('fuchsia_city'),
        townTarget('saffron_city'),
      ],
    },
    {
      name: 'Stage 1A-North: Route 1 Grass-Force Check (Pallet -> Viridian blocked if Route 1 grass impassable)',
      start: PALLET_START,
      state: makeState({ hasStarter: true, blockedGrassZones: ['route_1_upper'] }),
      mustReach: [PALLET_START, targetFromTile('route1_south_exit', 60, 229)],
      mustNotReach: [townTarget('viridian_city'), doorTarget('joe_mart')],
    },
    {
      name: 'Stage 1A-South: Route 1 Ledge Reverse Check (Viridian -> Pallet grass-free via LEDGE_DOWN)',
      start: townTarget('viridian_city'),
      state: makeState({ hasStarter: true, blockedGrassZones: ['route_1_upper'] }),
      mustReach: [targetFromTile('route1_south_exit', 60, 229), PALLET_START, doorTarget('prof_lab')],
      mustNotReach: [],
    },
    {
      name: 'Stage 2: Parcel delivered, 0 badges (Viridian Forest -> Pewter)',
      start: PALLET_START,
      state: makeState({
        hasStarter: true,
        storyFlags: ['delivered_oaks_parcel'],
        warps: ['viridian_forest'],
      }),
      mustReach: [
        doorTarget('viridian_forest_s'),
        doorTarget('viridian_forest_n'),
        townTarget('pewter_city'),
        doorTarget('pewter_gym'),
      ],
      mustNotReach: [
        targetFromTile('route_3_mid', 110, 71),
        doorTarget('mt_moon'),
        doorTarget('digletts_cave'),
        doorTarget('route2_aide_house'),
      ],
    },
    {
      name: 'Stage 3: Boulder Badge, Mt. Moon warp OFF',
      start: PALLET_START,
      state: makeState({
        hasStarter: true,
        badges: ['boulder_badge'],
        storyFlags: ['delivered_oaks_parcel'],
        warps: ['viridian_forest'],
      }),
      mustReach: [
        targetFromTile('route_3_mid', 110, 71),
        doorTarget('mt_moon'),
      ],
      mustNotReach: [doorTarget('mt_moon_east'), townTarget('cerulean_city')],
    },
    {
      name: 'Stage 4A: Boulder Badge + Mt. Moon warp ON, NO bill_helped (Cerulean South gated)',
      start: PALLET_START,
      state: makeState({
        hasStarter: true,
        badges: ['boulder_badge'],
        storyFlags: ['delivered_oaks_parcel'],
        warps: ['viridian_forest', 'mt_moon'],
      }),
      mustReach: [
        doorTarget('mt_moon_east'),
        townTarget('cerulean_city'),
        doorTarget('cerulean_gym'),
        doorTarget('bike_shop'),
        doorTarget('bills_cottage'),
      ],
      mustNotReach: [
        doorTarget('route5_daycare'),
        doorTarget('underground_5_6_n'),
        townTarget('vermilion_city'),
        townTarget('saffron_city'),
        orbTarget('orb_r9_escaperope'),
        doorTarget('vermilion_gym'),
      ],
    },
    {
      name: 'Stage 4B: Reverse one-way Route 4 ledge check (Cerulean -> Mt. Moon East blocked)',
      start: townTarget('cerulean_city'),
      state: makeState({
        hasStarter: true,
        badges: ['boulder_badge'],
        storyFlags: ['delivered_oaks_parcel'],
        warps: ['viridian_forest', 'mt_moon'],
      }),
      mustReach: [townTarget('cerulean_city'), targetFromTile('route4_east_of_ledge', 216, 54)],
      mustNotReach: [
        doorTarget('mt_moon_east', true),
        doorTarget('mt_moon_east'),
        doorTarget('mt_moon'),
      ],
    },
    {
      name: 'Stage 4C: Boulder Badge + Mt. Moon warp + bill_helped, NO UG 5-6 (Route 5 unlocked)',
      start: PALLET_START,
      state: makeState({
        hasStarter: true,
        badges: ['boulder_badge'],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped'],
        warps: ['viridian_forest', 'mt_moon', 'cerulean_trashed'],
      }),
      mustReach: [
        townTarget('cerulean_city'),
        doorTarget('bike_shop'),
        doorTarget('route5_daycare'),
        doorTarget('underground_5_6_n'),
      ],
      mustNotReach: [
        doorTarget('underground_5_6_s'),
        townTarget('vermilion_city'),
        townTarget('saffron_city'),
      ],
    },
    {
      name: "Stage 5: + Underground 5-6 -> Vermilion & Diglett's Cave (no Cut)",
      start: PALLET_START,
      state: makeState({
        hasStarter: true,
        badges: ['boulder_badge', 'cascade_badge'],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped'],
        warps: ['viridian_forest', 'mt_moon', 'cerulean_trashed', 'underground_5_6', 'digletts_cave'],
      }),
      mustReach: [
        targetFromTile('route_6_mid', 240, 162),
        townTarget('vermilion_city'),
        doorTarget('ss_anne'),
        targetFromTile('route_11_mid', 290, 196),
        doorTarget('digletts_cave_s'),
        doorTarget('digletts_cave'),
        doorTarget('route2_aide_house'),
      ],
      mustNotReach: [
        doorTarget('vermilion_gym'),
        targetFromTile('silence_bridge_south', 330, 210),
        townTarget('saffron_city'),
        storyTarget('fishing_guru_r12'),
      ],
    },
    {
      name: 'Stage 6: Cascade Badge + HM01 Cut, Rock Tunnel OFF, NO Poké Flute (Proves Rock Tunnel Mandatory)',
      start: PALLET_START,
      state: makeState({
        hasStarter: true,
        badges: ['boulder_badge', 'cascade_badge'],
        keyItems: ['hm01_cut'],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped'],
        warps: ['viridian_forest', 'mt_moon', 'cerulean_trashed', 'underground_5_6', 'digletts_cave'],
      }),
      mustReach: [
        doorTarget('vermilion_gym'),
        doorTarget('digletts_cave_s'),
        doorTarget('route2_aide_house'),
        orbTarget('orb_r9_escaperope'),
        doorTarget('rock_tunnel_n'),
        doorTarget('joe_center_r10'),
      ],
      mustNotReach: [
        doorTarget('rock_tunnel_s'),
        townTarget('lavender_town'),
        townTarget('celadon_city'),
        storyTarget('fishing_guru_r12'),
      ],
    },
    {
      name: 'Stage 7: + Rock Tunnel + Underground 7-8 (no Saffron, no Poké Flute)',
      start: PALLET_START,
      state: makeState({
        hasStarter: true,
        badges: ['boulder_badge', 'cascade_badge', 'thunder_badge'],
        keyItems: ['hm01_cut'],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped'],
        warps: ['viridian_forest', 'mt_moon', 'cerulean_trashed', 'underground_5_6', 'digletts_cave', 'rock_tunnel', 'underground_7_8'],
      }),
      mustReach: [
        townTarget('lavender_town'),
        targetFromTile('route_8_mid', 290, 124),
        doorTarget('underground_7_8_e'),
        doorTarget('underground_7_8_w'),
        targetFromTile('route_7_mid', 207, 130),
        townTarget('celadon_city'),
        doorTarget('celadon_gym'),
        doorTarget('route16_fly_house'),
      ],
      mustNotReach: [
        townTarget('saffron_city'),
        doorTarget('saffron_gym'),
        targetFromTile('silence_bridge_south', 330, 210),
        targetFromTile('past_snorlax_r16', 132, 126),
        townTarget('fuchsia_city'),
      ],
    },
    {
      name: 'Stage 8: + Fresh Water / saffron_unlocked',
      start: PALLET_START,
      state: makeState({
        hasStarter: true,
        badges: ['boulder_badge', 'cascade_badge', 'thunder_badge'],
        keyItems: ['hm01_cut', 'fresh_water'],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped', 'saffron_unlocked'],
        warps: ['viridian_forest', 'mt_moon', 'cerulean_trashed', 'underground_5_6', 'digletts_cave', 'rock_tunnel', 'underground_7_8'],
      }),
      mustReach: [
        townTarget('saffron_city'),
        doorTarget('silph_co'),
        doorTarget('saffron_gym'),
        doorTarget('fighting_dojo'),
      ],
      mustNotReach: [townTarget('fuchsia_city')],
    },
    {
      name: 'Stage 9A: + Poké Flute, NO Bicycle (Fuchsia via Silence Bridge, Cycling Road blocked)',
      start: PALLET_START,
      state: makeState({
        hasStarter: true,
        badges: ['boulder_badge', 'cascade_badge', 'thunder_badge', 'rainbow_badge'],
        keyItems: ['hm01_cut', 'poke_flute'],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped', 'saffron_unlocked'],
        defeatedStatics: ['static_snorlax_r12', 'static_snorlax_r16'],
        warps: ['viridian_forest', 'mt_moon', 'cerulean_trashed', 'underground_5_6', 'digletts_cave', 'rock_tunnel', 'underground_7_8'],
      }),
      mustReach: [
        townTarget('fuchsia_city'),
        doorTarget('fuchsia_gym'),
        doorTarget('safari_secret_house'),
      ],
      mustNotReach: [targetFromTile('cycling_road_mid', 124, 200)],
    },
    {
      name: 'Stage 9B-North: WITH Bicycle from Celadon/North (South gate sealed)',
      start: townTarget('celadon_city'),
      state: makeState({
        hasStarter: true,
        badges: ['boulder_badge', 'cascade_badge', 'thunder_badge', 'rainbow_badge'],
        keyItems: ['hm01_cut', 'poke_flute', 'bicycle'],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped', 'saffron_unlocked'],
        defeatedStatics: ['static_snorlax_r12', 'static_snorlax_r16'],
        forceBlockedGates: ['gate_cycling_south'],
      }),
      mustReach: [targetFromTile('cycling_road_mid', 124, 200)],
      mustNotReach: [],
    },
    {
      name: 'Stage 9B-South: WITH Bicycle from Fuchsia/South (North gate sealed)',
      start: townTarget('fuchsia_city'),
      state: makeState({
        hasStarter: true,
        badges: ['boulder_badge', 'cascade_badge', 'thunder_badge', 'rainbow_badge'],
        keyItems: ['hm01_cut', 'poke_flute', 'bicycle'],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped', 'saffron_unlocked'],
        defeatedStatics: ['static_snorlax_r12', 'static_snorlax_r16'],
        forceBlockedGates: ['gate_cycling_north'],
      }),
      mustReach: [targetFromTile('cycling_road_mid', 124, 200)],
      mustNotReach: [],
    },
    {
      name: 'Stage 10: + Soul Badge + Surf (7 Badges, no HoF, Seafoam warp ON)',
      start: PALLET_START,
      state: makeState({
        hasStarter: true,
        badges: [
          'boulder_badge',
          'cascade_badge',
          'thunder_badge',
          'rainbow_badge',
          'soul_badge',
          'marsh_badge',
          'volcano_badge',
        ],
        keyItems: [
          'hm01_cut',
          'hm02_fly',
          'hm03_surf',
          'hm04_strength',
          'hm05_flash',
          'poke_flute',
          'bicycle',
        ],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped', 'saffron_unlocked'],
        defeatedStatics: ['static_snorlax_r12', 'static_snorlax_r16'],
        hallOfFame: false,
        canSurf: true,
        warps: [
          'viridian_forest',
          'mt_moon',
          'cerulean_trashed',
          'underground_5_6',
          'digletts_cave',
          'rock_tunnel',
          'underground_7_8',
          'seafoam',
        ],
      }),
      mustReach: [
        staticTarget('static_zapdos'),
        doorTarget('power_plant'),
        doorTarget('cinnabar_gym'),
        doorTarget('pokemon_mansion'),
        doorTarget('seafoam_islands'),
        doorTarget('seafoam_islands_w'),
        staticTarget('static_articuno'),
      ],
      mustNotReach: [
        doorTarget('cerulean_cave'),
        staticTarget('static_mewtwo'),
        doorTarget('victory_road_s'),
      ],
    },
    {
      name: 'Stage 10A-Fuchsia: Route 20 Reef Split (Fuchsia Surf, Route 21 blocked, Seafoam warp OFF)',
      start: targetFromTile('fuchsia_south_beach', 179, 304),
      state: makeState({
        hasStarter: true,
        badges: [
          'boulder_badge',
          'cascade_badge',
          'thunder_badge',
          'rainbow_badge',
          'soul_badge',
          'marsh_badge',
          'volcano_badge',
        ],
        keyItems: ['hm01_cut', 'hm02_fly', 'hm03_surf', 'hm04_strength', 'hm05_flash', 'poke_flute', 'bicycle'],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped', 'saffron_unlocked'],
        defeatedStatics: ['static_snorlax_r12', 'static_snorlax_r16'],
        canSurf: true,
        blockRoute21Surf: true,
        warps: ['viridian_forest', 'mt_moon', 'underground_5_6', 'digletts_cave', 'rock_tunnel', 'underground_7_8'],
      }),
      mustReach: [seafoamFuchsiaSide],
      mustNotReach: [seafoamCinnabarSide, townTarget('cinnabar_island'), doorTarget('cinnabar_gym')],
    },
    {
      name: 'Stage 10A-Cinnabar: Route 20 Reef Split (Cinnabar Surf, Route 21 blocked, Seafoam warp OFF)',
      start: townTarget('cinnabar_island'),
      state: makeState({
        hasStarter: true,
        badges: [
          'boulder_badge',
          'cascade_badge',
          'thunder_badge',
          'rainbow_badge',
          'soul_badge',
          'marsh_badge',
          'volcano_badge',
        ],
        keyItems: ['hm01_cut', 'hm02_fly', 'hm03_surf', 'hm04_strength', 'hm05_flash', 'poke_flute', 'bicycle'],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped', 'saffron_unlocked'],
        defeatedStatics: ['static_snorlax_r12', 'static_snorlax_r16'],
        canSurf: true,
        blockRoute21Surf: true,
        warps: ['viridian_forest', 'mt_moon', 'underground_5_6', 'digletts_cave', 'rock_tunnel', 'underground_7_8'],
      }),
      mustReach: [seafoamCinnabarSide],
      mustNotReach: [seafoamFuchsiaSide, townTarget('fuchsia_city')],
    },
    {
      name: 'Stage 10B: Route 20 Passage Unlocked (Fuchsia Surf, Route 21 blocked, Seafoam warp ON)',
      start: targetFromTile('fuchsia_south_beach', 179, 304),
      state: makeState({
        hasStarter: true,
        badges: [
          'boulder_badge',
          'cascade_badge',
          'thunder_badge',
          'rainbow_badge',
          'soul_badge',
          'marsh_badge',
          'volcano_badge',
        ],
        keyItems: ['hm01_cut', 'hm02_fly', 'hm03_surf', 'hm04_strength', 'hm05_flash', 'poke_flute', 'bicycle'],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped', 'saffron_unlocked'],
        defeatedStatics: ['static_snorlax_r12', 'static_snorlax_r16'],
        canSurf: true,
        blockRoute21Surf: true,
        warps: ['viridian_forest', 'mt_moon', 'underground_5_6', 'digletts_cave', 'rock_tunnel', 'underground_7_8', 'seafoam'],
      }),
      mustReach: [
        doorTarget('seafoam_islands'),
        doorTarget('seafoam_islands_w'),
        townTarget('cinnabar_island'),
        doorTarget('cinnabar_gym'),
        staticTarget('static_articuno'),
      ],
      mustNotReach: [doorTarget('cerulean_cave'), doorTarget('victory_road_s')],
    },
    {
      name: 'Stage 11A: + 8 Badges + HoF (Victory Road warp OFF)',
      start: PALLET_START,
      state: makeState({
        hasStarter: true,
        badges: [
          'boulder_badge',
          'cascade_badge',
          'thunder_badge',
          'rainbow_badge',
          'soul_badge',
          'marsh_badge',
          'volcano_badge',
          'earth_badge',
        ],
        keyItems: ['hm01_cut', 'hm02_fly', 'hm03_surf', 'hm04_strength', 'hm05_flash', 'poke_flute', 'bicycle'],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped', 'saffron_unlocked'],
        defeatedStatics: ['static_snorlax_r12', 'static_snorlax_r16'],
        hallOfFame: true,
        canSurf: true,
        warps: ['viridian_forest', 'mt_moon', 'cerulean_trashed', 'underground_5_6', 'digletts_cave', 'rock_tunnel', 'underground_7_8', 'seafoam'],
      }),
      mustReach: [doorTarget('victory_road_s')],
      mustNotReach: [doorTarget('victory_road_n'), doorTarget('indigo_lobby')],
    },
    {
      name: 'Stage 11B: + 8 Badges + HoF (Victory Road warp ON)',
      start: PALLET_START,
      state: makeState({
        hasStarter: true,
        badges: [
          'boulder_badge',
          'cascade_badge',
          'thunder_badge',
          'rainbow_badge',
          'soul_badge',
          'marsh_badge',
          'volcano_badge',
          'earth_badge',
        ],
        keyItems: ['hm01_cut', 'hm02_fly', 'hm03_surf', 'hm04_strength', 'hm05_flash', 'poke_flute', 'bicycle'],
        storyFlags: ['delivered_oaks_parcel', 'bill_helped', 'saffron_unlocked'],
        defeatedStatics: ['static_snorlax_r12', 'static_snorlax_r16'],
        hallOfFame: true,
        canSurf: true,
        warps: Object.keys(WARP_PAIRS),
      }),
      mustReach: [
        doorTarget('victory_road_n'),
        staticTarget('static_moltres'),
        doorTarget('indigo_lobby'),
        doorTarget('cerulean_cave'),
        staticTarget('static_mewtwo'),
      ],
      mustNotReach: [],
    },
  ];
}

function collectAllAuditEntities() {
  const entities = [];

  for (const d of KANTO_DOORS) {
    entities.push({ category: 'door', id: d.doorId, x: d.x, z: d.z });
    if (typeof d.exitX === 'number' && typeof d.exitZ === 'number') {
      entities.push({ category: 'doorExit', id: `${d.doorId}.exit`, x: d.exitX, z: d.exitZ });
    }
  }

  for (const loc of KANTO_TOWN_MAP_LOCATIONS) {
    if (loc.canFly || (typeof loc.flyX === 'number' && typeof loc.flyZ === 'number')) {
      entities.push({
        category: 'flySpot',
        id: loc.id,
        x: loc.flyX ?? loc.x,
        z: loc.flyZ ?? loc.z,
      });
    }
  }

  for (const t of KANTO_TOWNS) {
    if (typeof t.flyX === 'number' && typeof t.flyZ === 'number') {
      entities.push({ category: 'townFly', id: `${t.id}.fly`, x: t.flyX, z: t.flyZ });
    }
  }

  for (const zone of KANTO_ENCOUNTER_ZONES) {
    if (zone.isWater) continue;
    for (let i = 0; i < (zone.grassPatches || []).length; i++) {
      const p = zone.grassPatches[i];
      entities.push({ category: 'grassPatch', id: `${zone.id}#${i + 1}`, x: p.x, z: p.z });
    }
  }

  for (const tr of trainerList) {
    if (!tr || tr.interiorId) continue;
    entities.push({ category: 'trainer', id: tr.id, x: tr.x ?? tr.pos?.x, z: tr.z ?? tr.pos?.z });
  }

  for (const sn of STORY_NPCS) {
    if (!sn || sn.interiorId) continue;
    entities.push({ category: 'storyNpc', id: sn.id, x: sn.x ?? sn.pos?.x, z: sn.z ?? sn.pos?.z });
  }

  for (const orb of ITEM_ORBS) {
    if (!orb || orb.interiorId) continue;
    entities.push({ category: 'itemOrb', id: orb.id, x: orb.x ?? orb.pos?.x, z: orb.z ?? orb.pos?.z });
  }

  for (const hid of HIDDEN_ITEMS) {
    if (!hid || hid.interiorId) continue;
    entities.push({ category: 'hiddenItem', id: hid.id, x: hid.x ?? hid.pos?.x, z: hid.z ?? hid.pos?.z });
  }

  for (const sign of ROUTE_SIGNS) {
    if (!sign || sign.interiorId) continue;
    entities.push({ category: 'routeSign', id: sign.id, x: sign.x ?? sign.pos?.x, z: sign.z ?? sign.pos?.z });
  }

  for (const st of STATIC_ENCOUNTERS) {
    if (!st || st.interiorId) continue;
    entities.push({ category: 'staticEncounter', id: st.id, x: st.x, z: st.z });
  }

  return entities;
}

function verifySnorlaxR12TwoSidedAccess() {
  const sn = staticTarget('static_snorlax_r12');
  const fishingGuru = storyTarget('fishing_guru_r12');
  const errors = [];

  const route11Res = runTileBFS(
    makeState({
      hasStarter: true,
      badges: ['boulder_badge', 'cascade_badge'],
      keyItems: ['hm01_cut'],
      storyFlags: ['delivered_oaks_parcel', 'bill_helped'],
      warps: ['viridian_forest', 'mt_moon', 'underground_5_6', 'digletts_cave'],
    }),
    townTarget('pallet_town')
  );

  let canInteractFromR11 = false;
  let canInteractFromLavender = false;

  for (let idx = 0; idx < POKERED_W * POKERED_H; idx++) {
    if (!route11Res.visited[idx]) continue;
    const tx = idx % POKERED_W;
    const tz = Math.floor(idx / POKERED_W);
    const { x, z } = tileToWorld(tx, tz);
    if (x < sn.x && Math.hypot(x - sn.x, z - sn.z) <= 3.2) {
      canInteractFromR11 = true;
      break;
    }
  }
  if (!canInteractFromR11) {
    errors.push(`Route 11 side cannot reach Poké Flute tile adjacent to static_snorlax_r12 (${sn.tx},${sn.tz})`);
  }
  if (route11Res.visited[fishingGuru.tz * POKERED_W + fishingGuru.tx]) {
    errors.push(`static_snorlax_r12 leaked from Route 11 to fishing_guru_r12 before being cleared`);
  }

  const lavenderRes = runTileBFS(
    makeState({
      hasStarter: true,
      badges: ['boulder_badge', 'cascade_badge', 'thunder_badge'],
      keyItems: ['hm01_cut'],
      storyFlags: ['delivered_oaks_parcel', 'bill_helped'],
      warps: [],
    }),
    townTarget('lavender_town')
  );

  for (let idx = 0; idx < POKERED_W * POKERED_H; idx++) {
    if (!lavenderRes.visited[idx]) continue;
    const tx = idx % POKERED_W;
    const tz = Math.floor(idx / POKERED_W);
    const { x, z } = tileToWorld(tx, tz);
    if (z < sn.z && Math.hypot(x - sn.x, z - sn.z) <= 3.2) {
      canInteractFromLavender = true;
      break;
    }
  }
  if (!canInteractFromLavender) {
    errors.push(`Lavender side cannot reach Poké Flute tile adjacent to static_snorlax_r12 (${sn.tx},${sn.tz})`);
  }
  if (lavenderRes.visited[fishingGuru.tz * POKERED_W + fishingGuru.tx]) {
    errors.push(`static_snorlax_r12 leaked from Lavender to fishing_guru_r12 before being cleared`);
  }

  return errors;
}

function main() {
  const auditAOnly = process.argv.includes('--audit-a');
  const t0 = performance.now();
  let totalFailures = 0;

  // Audit A
  const auditA = runAuditA();
  if (Array.isArray(auditA)) {
    totalFailures += auditA.length;
    console.error('[FAIL] Audit A: Byte-Exact Pokered Tile Parity');
    for (const e of auditA) console.error(`  - ${e}`);
  } else if (auditA.errors.length === 0) {
    console.log(
      `[PASS] Audit A: Byte-Exact Pokered Tile Parity (${auditA.totalTiles.toLocaleString()} raw tiles = 0 diffs; ${auditA.gateArches} gate arches / ${auditA.gateArchTiles} GATE_PASS tiles verified; ${auditA.ledges} ledges)`
    );
  } else {
    totalFailures += auditA.errors.length;
    console.error('[FAIL] Audit A: Byte-Exact Pokered Tile Parity');
    for (const e of auditA.errors) console.error(`  - ${e}`);
  }

  if (auditAOnly) {
    process.exit(totalFailures === 0 ? 0 : 1);
  }

  // Audit B
  const stages = buildStageTests();
  for (const stage of stages) {
    const res = runTileBFS(stage.state, stage.start);
    const stageErrors = [];

    if (!res.walkable[res.startIdx]) {
      const diag = diagnoseTile(res.startTile.tx, res.startTile.tz, stage.state, res.blockers, res.walkable);
      stageErrors.push(`Start (${res.startTile.tx},${res.startTile.tz}) blocked: ${diag}`);
    }

    for (const target of stage.mustReach) {
      const idx = target.tz * POKERED_W + target.tx;
      const diag = diagnoseTile(target.tx, target.tz, stage.state, res.blockers, res.walkable);
      if (diag || !res.visited[idx]) {
        stageErrors.push(
          `Expected REACHABLE '${target.id}' at tile (${target.tx},${target.tz}) / world (${target.x.toFixed(1)},${target.z.toFixed(1)}) -> FAILED` +
            (diag ? ` [${diag}]` : ' [unreachable from start]')
        );
      }
    }

    for (const target of stage.mustNotReach) {
      const idx = target.tz * POKERED_W + target.tx;
      if (res.visited[idx]) {
        const trace = sampleTileTrace(res.parent, idx).join(' -> ');
        stageErrors.push(
          `Expected BLOCKED '${target.id}' at tile (${target.tx},${target.tz}) -> LEAKED | trace: ${trace}`
        );
      }
    }

    if (stageErrors.length === 0) {
      console.log(
        `[PASS] ${stage.name} (visited=${res.visitedCount}, mustReach=${stage.mustReach.length}, mustNotReach=${stage.mustNotReach.length})`
      );
    } else {
      totalFailures += stageErrors.length;
      console.error(`[FAIL] ${stage.name}`);
      for (const err of stageErrors) console.error(`  - ${err}`);
    }
  }

  // Snorlax R12 two-sided check
  const snorlaxErrors = verifySnorlaxR12TwoSidedAccess();
  if (snorlaxErrors.length === 0) {
    console.log('[PASS] Snorlax R12 Two-Sided Poké Flute Adjacency (Route 11 & Lavender sides reachable, south sealed)');
  } else {
    totalFailures += snorlaxErrors.length;
    console.error('[FAIL] Snorlax R12 Two-Sided Poké Flute Adjacency');
    for (const err of snorlaxErrors) console.error(`  - ${err}`);
  }

  // Full Unlocked State Entity & Door Audit
  const fullState = makeState({
    hasStarter: true,
    badges: [
      'boulder_badge',
      'cascade_badge',
      'thunder_badge',
      'rainbow_badge',
      'soul_badge',
      'marsh_badge',
      'volcano_badge',
      'earth_badge',
    ],
    keyItems: ['hm01_cut', 'hm02_fly', 'hm03_surf', 'hm04_strength', 'hm05_flash', 'poke_flute', 'bicycle', 'fresh_water'],
    storyFlags: ['delivered_oaks_parcel', 'bill_helped', 'saffron_unlocked'],
    defeatedStatics: ['static_snorlax_r12', 'static_snorlax_r16'],
    hallOfFame: true,
    canSurf: true,
    warps: Object.keys(WARP_PAIRS),
  });

  const fullRes = runTileBFS(fullState, townTarget('pallet_town'));
  const entities = collectAllAuditEntities();
  const auditFailures = [];

  for (const ent of entities) {
    if (typeof ent.x !== 'number' || typeof ent.z !== 'number') {
      auditFailures.push(`${ent.category} '${ent.id}': invalid coords (${ent.x}, ${ent.z})`);
      continue;
    }
    const { tx, tz } = worldToTile(ent.x, ent.z);
    if (tx < 0 || tx >= POKERED_W || tz < 0 || tz >= POKERED_H) {
      auditFailures.push(`${ent.category} '${ent.id}' at (${ent.x}, ${ent.z}) -> tile (${tx},${tz}) out of bounds`);
      continue;
    }
    const diag = diagnoseTile(tx, tz, fullState, fullRes.blockers, fullRes.walkable);
    if (diag || !fullRes.visited[tz * POKERED_W + tx]) {
      auditFailures.push(
        `${ent.category} '${ent.id}' at (${ent.x.toFixed(1)}, ${ent.z.toFixed(1)}) tile (${tx},${tz}): ${diag || 'unreachable from Pallet Town'}`
      );
    }
  }

  if (auditFailures.length === 0) {
    console.log(
      `[PASS] Entity & Door Audit (${entities.length} overworld doors, exits, fly spots, trainers, NPCs, items, signs, statics verified reachable)`
    );
  } else {
    totalFailures += auditFailures.length;
    console.error(`[FAIL] Entity & Door Audit (${auditFailures.length}/${entities.length} failed):`);
    for (const err of auditFailures) console.error(`  - ${err}`);
  }

  const elapsedMs = (performance.now() - t0).toFixed(1);
  if (totalFailures === 0) {
    console.log(`\nALL POKERED PARITY & PROGRESSION CHECKS PASSED (${elapsedMs}ms).`);
    process.exit(0);
  } else {
    console.error(`\nFAILED WITH ${totalFailures} ERROR(S) (${elapsedMs}ms).`);
    process.exit(1);
  }
}

main();
