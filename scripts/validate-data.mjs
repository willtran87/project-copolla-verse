#!/usr/bin/env node
/**
 * validate-data.mjs — CI data-integrity checks for the game data tables.
 *
 *   npm run validate:data          (node scripts/validate-data.mjs [--verbose])
 *
 * Imports only the pure data modules under src/data/ (no DOM / three.js). Facts that only exist
 * inside DOM/three modules (builder remaps, door-trigger radius, solid tile list, room->zone maps)
 * are read from the source TEXT with small regex/literal extractors; if an extractor stops matching
 * the script fails loudly instead of silently skipping a check.
 *
 * Sections
 *   1. rooms     — warps resolve to an existing room + spawn (string key or {tx,ty}); warp tiles and
 *                  spawn tiles are in bounds and not solid; exitToOverworld (incl. builder remaps)
 *                  names a KANTO_DOORS doorId/roomId; no two warps share a tile; orphan rooms.
 *   2. doors     — every KANTO_DOORS roomId exists and resolves to a spawn; exit tile walkable and
 *                  outside every door trigger (incl. its own); the door trigger is touchable from a
 *                  walkable tile; enterRoom() redirects resolve.
 *   3. encounters— slot counts (10 = POKERED_SLOT_THRESHOLDS), species exist, integer levels 1..100,
 *                  min<=max/levelRange consistent, encounterRate 0..255, unique ids; fishing/super-rod
 *                  tables; ROOM_TO_DUNGEON_ID / MAP_KEY_TO_ZONE_ID / MAP_KEY_TO_ENCOUNTER_ID targets.
 *   4. trainers  — party species exist, integer levels 1..100, explicit moves exist, reward >= 0,
 *                  ids unique, badge/tm/room references; statics, trades, prizes, gifts species.
 *   5. items     — every item referenced by shops/marts, pickups, hidden items, prizes, trainer
 *                  rewards, NPC gifts and source-level key-item/bag references exists in ITEMS;
 *                  collectible + hidden ids unique.
 *   6. flags     — story flags READ vs WRITTEN across src/**\/*.js (template literals = prefixes).
 *                  Read-never-written = error, written-never-read = warning.
 *   7. text      — no empty dialogue lines; no placeholder tokens other than those replaced by
 *                  formatDialogueLines (parsed from src/data/trainers.js: {PLAYER}, {RIVAL}).
 *
 * Exceptions live in scripts/validation-allowlist.json under "validate-data" -> check -> id -> reason.
 * Unused allowlist entries are reported as warnings (so stale entries get cleaned up).
 * Exit code: 0 = no errors, 1 = at least one error.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const t0 = Date.now();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const VERBOSE = process.argv.includes('--verbose');
const imp = (rel) => import(pathToFileURL(path.join(SRC, rel)).href);
const readSrc = (rel) => readFileSync(path.join(SRC, rel), 'utf8');
// Game-flow code that calls enterInterior() directly: src/main.js plus the modules it was split
// into (src/game/**, src/flows/**). Missing folders are skipped.
const readGameFlowSrc = () => {
  const parts = [readSrc('main.js')];
  for (const dir of ['game', 'flows']) {
    const abs = path.join(SRC, dir);
    if (!existsSync(abs)) continue;
    for (const rel of readdirSync(abs, { recursive: true })) {
      if (String(rel).endsWith('.js')) parts.push(readFileSync(path.join(abs, String(rel)), 'utf8'));
    }
  }
  return parts.join('\n');
};

// A source file plus the folder of modules it may have been split into
// (e.g. world/overworld.js + world/overworld/**). Missing folders are skipped.
const readSrcWithModules = (rel) => {
  const parts = [readSrc(rel)];
  const abs = path.join(SRC, rel.replace(/\.js$/, ''));
  if (existsSync(abs)) {
    for (const f of readdirSync(abs, { recursive: true })) {
      if (String(f).endsWith('.js')) parts.push(readFileSync(path.join(abs, String(f)), 'utf8'));
    }
  }
  return parts.join('\n');
};

// ---------------------------------------------------------------------------------------------
// Reporting + allowlist
// ---------------------------------------------------------------------------------------------
const ALLOW_PATH = path.join(ROOT, 'scripts', 'validation-allowlist.json');
const ALLOW = existsSync(ALLOW_PATH) ? JSON.parse(readFileSync(ALLOW_PATH, 'utf8'))['validate-data'] || {} : {};
const allowUsed = new Set();
const results = new Map(); // section -> { errors: [], warnings: [], allowed: [], info: [] }
let section = 'setup';
const bucket = () => {
  if (!results.has(section)) results.set(section, { errors: [], warnings: [], allowed: [], info: [] });
  return results.get(section);
};
function allowReason(check, id) {
  const r = ALLOW[check]?.[id];
  if (r === undefined) return null;
  allowUsed.add(`${check}\u0000${id}`);
  return typeof r === 'string' ? r : r.reason || 'allowlisted';
}
/** Record a failure; demoted to "allowed" when (check, id) is in the allowlist. */
function fail(check, id, msg) {
  const reason = allowReason(check, id);
  if (reason) bucket().allowed.push(`[${check}] ${id}: ${msg}  (allowlisted: ${reason})`);
  else bucket().errors.push(`[${check}] ${id}: ${msg}`);
}
function warn(check, id, msg) {
  const reason = allowReason(check, id);
  if (reason) bucket().allowed.push(`[${check}] ${id}: ${msg}  (allowlisted: ${reason})`);
  else bucket().warnings.push(`[${check}] ${id}: ${msg}`);
}
const info = (msg) => bucket().info.push(msg);

// ---------------------------------------------------------------------------------------------
// Source-text helpers
// ---------------------------------------------------------------------------------------------
/** Return the balanced literal ({...} or [...]) starting at the first opener at/after `from`. */
function sliceBalanced(text, from) {
  let i = from;
  while (i < text.length && text[i] !== '{' && text[i] !== '[') i++;
  const start = i;
  let depth = 0;
  for (; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'" || c === '`') {
      const q = c;
      for (i++; i < text.length && text[i] !== q; i++) if (text[i] === '\\') i++;
      continue;
    }
    if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      i = text.indexOf('*/', i + 2) + 1;
      continue;
    }
    if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  throw new Error('unbalanced literal');
}
/** Evaluate a pure object/array literal assigned to `const NAME =` in a source file. */
function extractConst(rel, name) {
  const text = readSrcWithModules(rel);
  const m = new RegExp(`(?:^|\\n)\\s*(?:export\\s+)?const\\s+${name}\\s*=\\s*`).exec(text);
  if (!m) throw new Error(`extractor: const ${name} not found in src/${rel}`);
  const lit = sliceBalanced(text, m.index + m[0].length);
  return new Function(`return (${lit});`)();
}
function listJs(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...listJs(p));
    else if (/\.(m?js)$/.test(name)) out.push(p);
  }
  return out;
}
/** Strip block comments and whole-line // comments (keeps string contents such as URLs intact). */
const stripComments = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/^\s*\/\/.*$/gm, '');
const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;

// ---------------------------------------------------------------------------------------------
// Load data modules
// ---------------------------------------------------------------------------------------------
const [I, D, P, K, G, E, C, IT, T, TR, X, AT] = await Promise.all([
  imp('data/pokeredInteriorData.js'),
  imp('data/pokeredDungeonData.js'),
  imp('data/pokeredParityData.js'),
  imp('data/kantoMapData.js'),
  imp('data/pokeredWorldGrid.js'),
  imp('data/kantoEncounters.js'),
  imp('data/creatures.js'),
  imp('data/items.js'),
  imp('data/trainers.js'),
  imp('data/pokeredTrades.js'),
  imp('data/pokeredExtraItems.js'),
  imp('data/pokeredAllTrainers.js'),
]);
const SPECIES = C.SPECIES;
const ITEMS = IT.ITEMS;
const TILE = I.INTERIOR_TILES; // superset of DUNGEON_TILES / PARITY_TILES (same numbering)
for (const [k, v] of Object.entries(D.DUNGEON_TILES)) if (TILE[k] !== v) throw new Error(`tile code mismatch ${k}`);
for (const [k, v] of Object.entries(P.PARITY_TILES)) if (TILE[k] !== v) throw new Error(`tile code mismatch ${k}`);

const ROOMS = {};
const roomKind = {};
const decode = {};
for (const [M, kind, dec] of [
  [I.POKERED_INTERIORS, 'interior', I.decodeInteriorTiles],
  [D.POKERED_DUNGEONS, 'dungeon', D.decodeDungeonTiles],
  [P.POKERED_PARITY_MAPS, 'parity', P.decodeParityTiles],
]) {
  for (const [id, spec] of Object.entries(M)) {
    section = 'rooms';
    if (ROOMS[id]) fail('room.duplicate-id', id, `room id defined in both ${roomKind[id]} and ${kind} tables`);
    ROOMS[id] = spec;
    roomKind[id] = kind;
    decode[id] = () => dec(id);
  }
}

// Solid tile list, parsed from InteriorManager._isDungeonTileSolid (always-solid branch).
const interiorsSrc = readSrcWithModules('world/interiors.js');
const solidM = /_isDungeonTileSolid\(t, room = null\) \{([\s\S]*?)return true;/.exec(interiorsSrc);
if (!solidM) throw new Error('extractor: _isDungeonTileSolid() not found in src/world/interiors.js');
const BASE_SOLID = new Set([...solidM[1].matchAll(/INTERIOR_TILES\.([A-Z_]+)/g)].map((m) => TILE[m[1]]));
if (BASE_SOLID.size < 3 || [...BASE_SOLID].some((v) => v === undefined)) throw new Error('extractor: bad solid tile list');

const tileAt = (id, x, y) => {
  const s = ROOMS[id];
  if (x < 0 || y < 0 || x >= s.w || y >= s.h) return null;
  return decode[id]()[y * s.w + x];
};
/** Standable for data checks: in bounds and not permanently solid (water/gates/card doors are conditional). */
const standable = (id, x, y) => {
  const t = tileAt(id, x, y);
  return t !== null && !BASE_SOLID.has(t);
};
const tileName = (t) => Object.keys(TILE).find((k) => TILE[k] === t) ?? String(t);

// ---------------------------------------------------------------------------------------------
// 1. Rooms / warps / spawns
// ---------------------------------------------------------------------------------------------
section = 'rooms';
const DOORS = K.KANTO_DOORS;
const doorById = new Map(DOORS.map((d) => [d.doorId, d]));
const doorRoomIds = new Set(DOORS.map((d) => d.roomId));
const doorTarget = (id) => doorById.get(id) || DOORS.find((d) => d.roomId === id) || null;

// Builder-level exit remaps (pokeredInteriorBuilder: multi-entrance exits -> exact doorIds).
const interiorBuilderSrc = readSrcWithModules('world/pokeredInteriorBuilder.js');
const exitRemaps = [...interiorBuilderSrc.matchAll(/exitToOverworld = '([a-z0-9_]+)'/g)].map((m) => m[1]);
if (!exitRemaps.length) throw new Error('extractor: exitToOverworld remaps not found in pokeredInteriorBuilder.js');
const spawnAliasRe = /roomId === '([a-z0-9_]+)' && spawns\.([a-z0-9_]+)\) spawns\.([a-z0-9_]+) =/g;
const spawnAliases = {}; // roomId -> { alias: sourceKey }
for (const m of interiorBuilderSrc.matchAll(spawnAliasRe)) (spawnAliases[m[1]] ||= {})[m[3]] = m[2];
for (const id of exitRemaps) {
  if (!doorTarget(id)) fail('warp.exit-unknown-door', `builder-remap:${id}`, `pokeredInteriorBuilder remaps an exit to '${id}', which is not a KANTO_DOORS doorId/roomId (exit would fall back to Pallet Town)`);
}
// Hub exits (InteriorManager._resolveParityHubExitWarp) route exitToOverworld to another room.
const hubBody = /_resolveParityHubExitWarp\(roomId, exitToOverworld\) \{([\s\S]*?)\n {2}\}/.exec(interiorsSrc)?.[1];
if (!hubBody) throw new Error('extractor: _resolveParityHubExitWarp() not found');
for (const m of hubBody.matchAll(/toRoom: '([a-z0-9_]+)', spawnKey: '([a-z0-9_]+)'/g)) {
  if (!ROOMS[m[1]]) fail('warp.missing-room', `hub->${m[1]}`, 'hub exit targets a missing room');
  else if (!ROOMS[m[1]].spawns?.[m[2]]) fail('warp.missing-spawn', `hub->${m[1]}.${m[2]}`, 'hub exit spawn missing');
}

const spawnKeys = (id) => new Set([...Object.keys(ROOMS[id].spawns || {}), ...Object.keys(spawnAliases[id] || {})]);
const roomsTargeted = new Set();
let warpCount = 0;
for (const [id, spec] of Object.entries(ROOMS)) {
  const tiles = decode[id]();
  if (!tiles || tiles.length !== spec.w * spec.h) {
    fail('room.tiles', id, `decoded ${tiles?.length} tiles, expected ${spec.w}x${spec.h}`);
    continue;
  }
  const warpTiles = new Map();
  for (const w of spec.warps || []) {
    warpCount++;
    const wid = `${id}#${w.idx}`;
    if (!standable(id, w.x, w.y)) {
      fail('warp.tile-solid', wid, `warp tile (${w.x},${w.y}) is ${tileAt(id, w.x, w.y) === null ? 'out of bounds' : tileName(tileAt(id, w.x, w.y))} — the trigger can never be stepped on`);
    }
    const tk = `${w.x},${w.y}`;
    if (warpTiles.has(tk)) warn('warp.shared-tile', wid, `shares tile ${tk} with warp #${warpTiles.get(tk)}`);
    warpTiles.set(tk, w.idx);
    if (w.warpTo) {
      roomsTargeted.add(w.warpTo);
      const dst = ROOMS[w.warpTo];
      if (!dst) {
        fail('warp.missing-room', wid, `warpTo '${w.warpTo}' does not exist`);
        continue;
      }
      if (w.spawnKey && typeof w.spawnKey === 'object') {
        const { tx, ty } = w.spawnKey;
        if (!standable(w.warpTo, tx, ty)) fail('warp.spawn-solid', wid, `lands on ${w.warpTo} (${tx},${ty}) which is ${tileAt(w.warpTo, tx, ty) === null ? 'out of bounds' : tileName(tileAt(w.warpTo, tx, ty))}`);
      } else {
        const key = w.spawnKey || 'default';
        if (!spawnKeys(w.warpTo).has(key)) fail('warp.missing-spawn', wid, `spawn '${key}' missing in ${w.warpTo}`);
      }
    } else if (w.exitToOverworld) {
      if (!doorTarget(w.exitToOverworld)) fail('warp.exit-unknown-door', wid, `exitToOverworld '${w.exitToOverworld}' is not a KANTO_DOORS doorId/roomId`);
    } else if (w.kind === 'pad' && id === 'saffron_gym') {
      if (!(spec.teleports || []).some((tp) => tp.fromWarpIdx === w.idx)) warn('warp.pad-no-teleport', wid, 'teleport pad without a teleports[] entry (no-op)');
    } else if (!w.isElevatorTrigger) {
      warn('warp.no-target', wid, `warp kind '${w.kind}' has no warpTo/exitToOverworld/elevator`);
    }
  }
  for (const tp of spec.teleports || []) {
    if (!standable(id, tp.destX, tp.destY)) fail('warp.teleport-dest-solid', `${id}#tp${tp.fromWarpIdx}`, `teleport lands on solid (${tp.destX},${tp.destY})`);
  }
  for (const [k, sp] of Object.entries(spec.spawns || {})) {
    if (!standable(id, sp.x, sp.y)) {
      fail('spawn.solid', `${id}.${k}`, `spawn (${sp.x},${sp.y}) is ${tileAt(id, sp.x, sp.y) === null ? 'out of bounds' : tileName(tileAt(id, sp.x, sp.y))}`);
    }
  }
  if (!spec.spawns?.default) fail('spawn.no-default', id, 'room has no default spawn');
  const starts = new Set((spec.boulders || []).map((b) => `${b.x},${b.y}`));
  for (const b of spec.boulders || []) {
    if (!standable(id, b.x, b.y)) fail('boulder.tile', b.id, `boulder starts on solid/out-of-bounds (${b.x},${b.y})`);
    if (!b.pushTo) continue;
    const { x, y } = b.pushTo;
    if (Math.abs(x - b.x) + Math.abs(y - b.y) !== 1) fail('boulder.push-to', b.id, `pushTo (${x},${y}) is not adjacent to (${b.x},${b.y})`);
    if (!standable(id, x, y) || tileAt(id, x, y) === TILE.WATER) fail('boulder.push-to', b.id, `pushTo (${x},${y}) is not open floor`);
    if (starts.has(`${x},${y}`)) fail('boulder.push-to', b.id, `pushTo (${x},${y}) is another boulder's start tile`);
  }
}
// Rooms nothing leads to.
const entryRoomsMain = new Set(
  [...readGameFlowSrc().matchAll(/enterInterior\(\s*'([a-z0-9_]+)'/g)].map((m) => m[1])
);
const elevatorFloors = new Set(
  [...(/_openElevatorPicker\(complex\) \{([\s\S]*?)const grid/.exec(interiorsSrc)?.[1] || '').matchAll(/roomId: '([a-z0-9_]+)'/g)].map((m) => m[1])
);
if (!elevatorFloors.size) throw new Error('extractor: elevator floor lists not found');
for (const id of elevatorFloors) if (!ROOMS[id]) fail('elevator.missing-room', id, 'elevator picker lists a missing room');
for (const id of Object.keys(ROOMS)) {
  if (!roomsTargeted.has(id) && !doorRoomIds.has(id) && !entryRoomsMain.has(id) && !elevatorFloors.has(id)) {
    warn('room.orphan', id, 'no door, warp, elevator or main.js enterInterior() leads here');
  }
}
info(`${Object.keys(ROOMS).length} rooms, ${warpCount} warps checked`);

// ---------------------------------------------------------------------------------------------
// 2. Overworld doors
// ---------------------------------------------------------------------------------------------
section = 'doors';
const overworldSrc = readSrcWithModules('world/overworld.js');
const trigM = /if \(ddx \* ddx \+ ddz \* ddz < ([\d.]+)\) \{\s*this\.doorCooldown/.exec(overworldSrc);
if (!trigM) throw new Error('extractor: door trigger radius not found in overworld.js');
const DOOR_R = Math.sqrt(Number(trigM[1]));
const doorRect = (d) => {
  if (Array.isArray(d.pairTiles) && d.pairTiles.length) {
    const ps = d.pairTiles.map(([tx, tz]) => G.tileToWorld(tx, tz));
    const xs = ps.map((p) => p.x);
    const zs = ps.map((p) => p.z);
    return { cx: (Math.min(...xs) + Math.max(...xs)) / 2, cz: (Math.min(...zs) + Math.max(...zs)) / 2, hw: (Math.max(...xs) - Math.min(...xs)) / 2, hd: (Math.max(...zs) - Math.min(...zs)) / 2 };
  }
  return { cx: d.x, cz: d.z, hw: 0, hd: 0 };
};
const rectDist = (r, x, z) => Math.hypot(x - Math.max(r.cx - r.hw, Math.min(r.cx + r.hw, x)), z - Math.max(r.cz - r.hd, Math.min(r.cz + r.hd, z)));
const rects = new Map(DOORS.map((d) => [d.doorId, doorRect(d)]));
const enterRedirects = [...interiorsSrc.matchAll(/roomId === '([a-z0-9_]+)' && returnDoorId === '([a-z0-9_]+)'\) \{\s*roomId = '([a-z0-9_]+)';\s*spawnKeyOrPos = '([a-z0-9_]+)'/g)].map((m) => ({ room: m[1], door: m[2], to: m[3], spawn: m[4] }));
const seenDoorIds = new Set();
for (const d of DOORS) {
  if (seenDoorIds.has(d.doorId)) fail('door.duplicate-id', d.doorId, 'duplicate doorId');
  seenDoorIds.add(d.doorId);
  if (!ROOMS[d.roomId]) {
    fail('door.missing-room', d.doorId, `roomId '${d.roomId}' does not exist`);
    continue;
  }
  const redirect = enterRedirects.find((r) => r.room === d.roomId && r.door === d.doorId);
  if (redirect) {
    if (!ROOMS[redirect.to]?.spawns?.[redirect.spawn]) fail('door.missing-spawn', d.doorId, `enterRoom redirect to ${redirect.to}.${redirect.spawn} is missing`);
  } else if (!spawnKeys(d.roomId).has(d.doorId) && !ROOMS[d.roomId].spawns?.default) {
    fail('door.missing-spawn', d.doorId, `room ${d.roomId} has neither spawn '${d.doorId}' nor 'default'`);
  }
  // Exit tile walkable and outside every door trigger.
  const et = G.worldToTile(d.exitX, d.exitZ);
  const code = G.getPokeredTile(et.tx, et.tz);
  if (!G.isWalkableTileCode(code)) fail('door.exit-unwalkable', d.doorId, `exit (${d.exitX},${d.exitZ}) -> tile (${et.tx},${et.tz}) code ${code} is not walkable`);
  for (const o of DOORS) {
    const dist = rectDist(rects.get(o.doorId), d.exitX, d.exitZ);
    if (dist < DOOR_R) fail('door.exit-in-trigger', d.doorId, `exit position is ${dist.toFixed(2)} from door '${o.doorId}' trigger (< ${DOOR_R.toFixed(2)}): instant re-entry`);
  }
  // Trigger reachable: some walkable tile centre within DOOR_R of the door rect.
  const dt = G.worldToTile(rects.get(d.doorId).cx, rects.get(d.doorId).cz);
  let touchable = false;
  for (let oz = -2; oz <= 2 && !touchable; oz++) {
    for (let ox = -2; ox <= 2 && !touchable; ox++) {
      const tx = dt.tx + ox;
      const tz = dt.tz + oz;
      if (!G.isWalkableTileCode(G.getPokeredTile(tx, tz))) continue;
      const c = G.tileToWorld(tx, tz);
      if (rectDist(rects.get(d.doorId), c.x, c.z) < DOOR_R) touchable = true;
    }
  }
  if (!touchable) fail('door.trigger-unreachable', d.doorId, `no walkable tile centre within ${DOOR_R.toFixed(2)} of the door trigger`);
}
// Every room with an overworld exit has a door that brings you back in (exits -> doors coverage).
for (const [id, spec] of Object.entries(ROOMS)) {
  for (const w of spec.warps || []) {
    if (!w.exitToOverworld) continue;
    const door = doorTarget(w.exitToOverworld);
    if (!door || hubBody.includes(`'${id}'`)) continue;
    const redirect = enterRedirects.find((r) => r.room === door.roomId && r.door === door.doorId);
    const entersRoom = redirect ? redirect.to : door.roomId;
    if (entersRoom !== id) {
      warn('door.exit-foreign-room', `${id}#${w.idx}`, `exits to the overworld through door '${door.doorId}', which leads back into '${entersRoom}' (not this room)`);
    }
  }
}
info(`${DOORS.length} doors checked (trigger radius ${DOOR_R.toFixed(2)})`);

// ---------------------------------------------------------------------------------------------
// 3. Encounters
// ---------------------------------------------------------------------------------------------
section = 'encounters';
const SLOT_COUNT = E.POKERED_SLOT_THRESHOLDS.length;
const isLevel = (l) => Number.isInteger(l) && l >= 1 && l <= 100;
const allZones = [...E.KANTO_ENCOUNTER_ZONES, ...E.DUNGEON_ENCOUNTER_ZONES];
const zoneIds = new Set();
for (const z of allZones) {
  if (zoneIds.has(z.id)) fail('enc.duplicate-id', z.id, 'duplicate encounter zone id');
  zoneIds.add(z.id);
  const slots = z.slots || [];
  const rate = z.encounterRate;
  if (!Number.isInteger(rate) || rate < 0 || rate > 255) fail('enc.rate', z.id, `encounterRate ${rate} not an integer 0..255`);
  if (slots.length === 0) {
    if (rate !== 0) fail('enc.slot-count', z.id, `0 slots but encounterRate ${rate}`);
    continue;
  }
  if (slots.length !== SLOT_COUNT) fail('enc.slot-count', z.id, `${slots.length} slots, expected ${SLOT_COUNT}`);
  if (rate === 0) warn('enc.rate', z.id, 'has slots but encounterRate 0 (never triggers)');
  slots.forEach((s, i) => {
    if (!SPECIES[s.speciesId]) fail('enc.species', `${z.id}[${i}]`, `unknown species '${s.speciesId}'`);
    if (!isLevel(s.level)) fail('enc.level', `${z.id}[${i}]`, `level ${s.level} not an integer 1..100`);
  });
  const lv = slots.map((s) => s.level);
  const [lo, hi] = z.levelRange || [];
  if (!(lo <= hi) || lo !== Math.min(...lv) || hi !== Math.max(...lv)) fail('enc.level-range', z.id, `levelRange ${JSON.stringify(z.levelRange)} inconsistent with slots`);
  for (const sp of z.pool || []) if (!SPECIES[sp]) fail('enc.species', `${z.id}.pool`, `unknown species '${sp}'`);
}
for (const a of allZones.flatMap((z) => z.aliases || [])) if (zoneIds.has(a)) warn('enc.alias-shadow', a, 'alias collides with a zone id');
const checkWeighted = (label, list) => {
  if (!Array.isArray(list) || !list.length) return fail('enc.fishing', label, 'empty table');
  list.forEach((s, i) => {
    if (!SPECIES[s.speciesId]) fail('enc.species', `${label}[${i}]`, `unknown species '${s.speciesId}'`);
    if (!isLevel(s.level)) fail('enc.level', `${label}[${i}]`, `level ${s.level} not an integer 1..100`);
    if (!(Number.isFinite(s.weight) && s.weight > 0)) fail('enc.rate', `${label}[${i}]`, `weight ${s.weight} must be > 0`);
  });
};
for (const [rod, list] of Object.entries(E.FISHING_ENCOUNTERS)) checkWeighted(`fishing.${rod}`, list);
for (const [grp, list] of Object.entries(E.SUPER_ROD_GROUPS)) checkWeighted(`super_rod.${grp}`, list);

// Rates sum correctly per table.
//  - Grass/cave/water slot tables: rollPokeredEncounter() rolls 0..255 and picks the first slot whose
//    cumulative threshold >= roll, so the thresholds must be strictly increasing integers ending at
//    255 (slot probabilities then sum to exactly 256/256 and no slot is unreachable).
//  - Fishing / Super Rod tables are percentage weights: each table must sum to 100.
{
  const th = E.POKERED_SLOT_THRESHOLDS;
  const okTh = Array.isArray(th) && th.length > 0 && th.every((v, i) => Number.isInteger(v) && v >= 0 && (i === 0 || v > th[i - 1])) && th[th.length - 1] === 255;
  if (!okTh) fail('enc.rate-sum', 'POKERED_SLOT_THRESHOLDS', `thresholds ${JSON.stringify(th)} must be strictly increasing integers ending at 255`);
  const sumW = (label, list) => {
    const total = (list || []).reduce((a, s) => a + (Number(s.weight) || 0), 0);
    if (Math.abs(total - 100) > 1e-9) fail('enc.rate-sum', label, `weights sum to ${total}, expected 100`);
  };
  for (const [rod, list] of Object.entries(E.FISHING_ENCOUNTERS)) sumW(`fishing.${rod}`, list);
  for (const [grp, list] of Object.entries(E.SUPER_ROD_GROUPS)) sumW(`super_rod.${grp}`, list);
}

// Level ranges sane: wild levels within 2..100 (Gen-1 wild floor is 2; 1 is a data slip).
const WILD_MIN_LEVEL = 2;
for (const z of allZones) {
  (z.slots || []).forEach((s, i) => {
    if (Number.isInteger(s.level) && s.level < WILD_MIN_LEVEL) fail('enc.level-floor', `${z.id}[${i}]`, `wild level ${s.level} below ${WILD_MIN_LEVEL}`);
  });
}
for (const [label, list] of [...Object.entries(E.FISHING_ENCOUNTERS).map(([k, v]) => [`fishing.${k}`, v]), ...Object.entries(E.SUPER_ROD_GROUPS).map(([k, v]) => [`super_rod.${k}`, v])]) {
  (list || []).forEach((s, i) => {
    if (Number.isInteger(s.level) && s.level < WILD_MIN_LEVEL) fail('enc.level-floor', `${label}[${i}]`, `wild level ${s.level} below ${WILD_MIN_LEVEL}`);
  });
}

// Soft check: an area's levels far below / above its neighbours in progression order.
// Tier = number of badges a player normally holds on first reaching the area (Gen-1 critical path,
// see scripts/verify-critical-path.mjs for the derived order; 9 = post-Hall-of-Fame). Warnings only:
// the tables are a design decision; this just flags outliers for the owner to look at.
const ENCOUNTER_TIER = {
  route_1: 0, route_2: 0, route_22: 0, viridian_forest: 0,
  route_3: 1, mt_moon: 1, mt_moon_b1f: 1, mt_moon_b2f: 1, route_4: 1, route_24: 1, route_25: 1,
  route_5: 2, route_6: 2, route_11: 2, digletts_cave: 2, route_9: 2, route_10: 2, rock_tunnel: 2,
  route_7: 3, route_8: 3, pokemon_tower: 3, pokemon_tower_4f: 3, pokemon_tower_5f: 3, pokemon_tower_6f: 3, pokemon_tower_7f: 3,
  route_12_15: 4, route_16_18: 4,
  safari_zone: 4, safari_zone_center: 4, safari_zone_east: 4, safari_zone_north: 4, safari_zone_west: 4,
  route_19_21_water: 5, cerulean_river: 5, route_21_grass: 5, power_plant: 5,
  seafoam_islands: 5, seafoam_islands_b1f: 5, seafoam_islands_b2f: 5, seafoam_islands_b3f: 5, seafoam_islands_b4f: 5,
  pokemon_mansion: 6,
  route_23: 8, victory_road: 8, victory_road_2f: 8, victory_road_3f: 8,
  cerulean_cave: 9, cerulean_cave_2f: 9, cerulean_cave_b1f: 9,
};
const LEVEL_SPREAD_WARN = 8; // levels outside [prevTierMean - 8, nextTierMean + 8] are flagged
{
  const mid = (z) => {
    const lv = (z.slots || []).map((s) => s.level).sort((a, b) => a - b);
    return lv.length ? (lv[(lv.length - 1) >> 1] + lv[lv.length >> 1]) / 2 : null; // median slot level
  };
  const byTier = new Map();
  for (const z of allZones) {
    if (!(z.slots || []).length) continue;
    const t = ENCOUNTER_TIER[z.id];
    if (t === undefined) {
      warn('enc.tier-missing', z.id, 'encounter zone has no progression tier in validate-data ENCOUNTER_TIER (add one so its levels are compared with neighbours)');
      continue;
    }
    if (!byTier.has(t)) byTier.set(t, []);
    byTier.get(t).push(z);
  }
  for (const id of Object.keys(ENCOUNTER_TIER)) if (!zoneIds.has(id)) warn('enc.tier-stale', id, 'ENCOUNTER_TIER names a zone that does not exist');
  const tiers = [...byTier.keys()].sort((a, b) => a - b);
  const tierMean = new Map(tiers.map((t) => [t, byTier.get(t).reduce((a, z) => a + mid(z), 0) / byTier.get(t).length]));
  for (const [i, t] of tiers.entries()) {
    const lo = i > 0 ? tierMean.get(tiers[i - 1]) - LEVEL_SPREAD_WARN : -Infinity;
    const hi = i < tiers.length - 1 ? tierMean.get(tiers[i + 1]) + LEVEL_SPREAD_WARN : Infinity;
    for (const z of byTier.get(t)) {
      const m = mid(z);
      if (m < lo) warn('enc.level-progression', z.id, `median wild level ${m} is far below the previous progression tier (tier ${tiers[i - 1]} mean ${tierMean.get(tiers[i - 1]).toFixed(1)}; this zone is tier ${t})`);
      else if (m > hi) warn('enc.level-progression', z.id, `median wild level ${m} is far above the next progression tier (tier ${tiers[i + 1]} mean ${tierMean.get(tiers[i + 1]).toFixed(1)}; this zone is tier ${t})`);
    }
  }
  info(`level progression: tier means ${tiers.map((t) => `${t}:${tierMean.get(t).toFixed(1)}`).join(' ')}`);
}
const zoneOrAlias = (id) => Boolean(E.getEncounterZoneById(id));
for (const [k, v] of Object.entries(extractConst('data/kantoEncounters.js', 'ROOM_TO_DUNGEON_ID'))) {
  if (!zoneOrAlias(v)) fail('enc.mapping', `ROOM_TO_DUNGEON_ID.${k}`, `-> '${v}' is not an encounter zone`);
  if (!ROOMS[k] && !doorById.has(k)) warn('enc.mapping-key', `ROOM_TO_DUNGEON_ID.${k}`, 'key is neither a room id nor a door id');
}
const mapKeys = new Set(G.POKERED_MAP_RECTS.map((r) => r.key));
for (const [file, name] of [['data/kantoEncounters.js', 'MAP_KEY_TO_ZONE_ID'], ['world/overworld.js', 'MAP_KEY_TO_ENCOUNTER_ID']]) {
  for (const [k, v] of Object.entries(extractConst(file, name))) {
    if (!zoneOrAlias(v)) fail('enc.mapping', `${name}.${k}`, `-> '${v}' is not an encounter zone`);
    if (!mapKeys.has(k)) warn('enc.mapping-key', `${name}.${k}`, 'not a POKERED_MAP_RECTS key');
  }
}
// Dungeon rooms (isDungeon) without a zone never roll encounters: info only, but grass-only rooms must map.
const noZone = [];
for (const [id, spec] of Object.entries(ROOMS)) {
  const isDungeonRoom = roomKind[id] === 'dungeon' || (roomKind[id] === 'parity' && spec.isDungeon);
  if (!isDungeonRoom) continue;
  const z = E.getDungeonEncounterZone(id) || E.getEncounterZoneById(id);
  if (!z || !z.slots?.length) {
    noZone.push(id);
    if (spec.hasWildGrassOnly || decode[id]().includes(TILE.TALL_GRASS)) fail('enc.room-unmapped', id, 'room has tall grass but no encounter zone');
  }
}
info(`${allZones.length} zones; dungeon rooms without wild encounters: ${noZone.length}${VERBOSE ? ` (${noZone.join(', ')})` : ''}`);

// ---------------------------------------------------------------------------------------------
// 4. Trainers / species references
// ---------------------------------------------------------------------------------------------
section = 'trainers';
const MOVE_IDS = new Set(Object.keys(C.TM_MOVES || {}));
for (const s of Object.values(SPECIES)) {
  for (const m of [...(s.startMoves || []), ...(s.moves || [])]) if (m?.id) MOVE_IDS.add(m.id);
  for (const l of s.learnset || []) if (l?.move?.id) MOVE_IDS.add(l.move.id);
}
for (const tm of Object.values(C.TM_MOVES || {})) if (tm?.id) MOVE_IDS.add(tm.id);
const checkParty = (tid, party, label = 'party') => {
  if (!Array.isArray(party) || !party.length) return fail('trainer.party', tid, `${label} is empty or missing`);
  if (party.length > 6) fail('trainer.party', tid, `${label} has ${party.length} members (> 6)`);
  party.forEach((p, i) => {
    if (!SPECIES[p.speciesId]) fail('trainer.species', `${tid}[${i}]`, `unknown species '${p.speciesId}'`);
    if (!isLevel(p.level)) fail('trainer.level', `${tid}[${i}]`, `level ${p.level} not an integer 1..100`);
    for (const mv of p.moves || []) {
      const mid = typeof mv === 'string' ? mv : mv?.id;
      if (!MOVE_IDS.has(mid)) fail('trainer.move', `${tid}[${i}]`, `unknown move '${mid}'`);
    }
  });
};
const trainerIds = new Map(); // id -> object
const registerTrainer = (t, origin) => {
  const prev = trainerIds.get(t.id);
  if (prev && prev !== t && JSON.stringify(prev) !== JSON.stringify(t)) fail('trainer.duplicate-id', t.id, `defined differently in ${origin}`);
  trainerIds.set(t.id, t);
};
for (const [key, t] of Object.entries(T.TRAINERS)) {
  if (t.id !== key) fail('trainer.id-mismatch', key, `TRAINERS key '${key}' != id '${t.id}'`);
  registerTrainer(t, 'TRAINERS');
  if (t.partyByRivalStarter) {
    for (const [starter, party] of Object.entries(t.partyByRivalStarter)) {
      if (!SPECIES[starter]) fail('trainer.species', `${t.id}.partyByRivalStarter`, `unknown starter key '${starter}'`);
      checkParty(`${t.id}<${starter}>`, party);
    }
  }
  if (t.party || !t.partyByRivalStarter) checkParty(t.id, t.party);
  const reward = t.rewardMoney ?? t.reward;
  if (!(Number.isFinite(reward) && reward >= 0)) fail('trainer.reward', t.id, `reward money ${reward} must be a finite number >= 0`);
  if (t.badgeId && !T.BADGES[t.badgeId]) fail('trainer.badge', t.id, `unknown badgeId '${t.badgeId}'`);
  if (t.interiorId && !ROOMS[t.interiorId]) fail('trainer.room', t.id, `unknown interiorId '${t.interiorId}'`);
  if (t.clearedByTrainer && !T.TRAINERS[t.clearedByTrainer]) fail('trainer.ref', t.id, `clearedByTrainer '${t.clearedByTrainer}' unknown`);
}
const allInterior = AT.POKERED_ALL_INTERIOR_TRAINERS;
for (const [roomId, list] of Object.entries(allInterior)) {
  if (!ROOMS[roomId]) fail('trainer.room', `POKERED_ALL_INTERIOR_TRAINERS.${roomId}`, 'unknown room');
  for (const t of list) {
    registerTrainer(t, `POKERED_ALL_INTERIOR_TRAINERS.${roomId}`);
    checkParty(t.id, t.party);
    const reward = t.reward ?? t.rewardMoney;
    if (!(Number.isFinite(reward) && reward >= 0)) fail('trainer.reward', t.id, `reward money ${reward} must be a finite number >= 0`);
    if (t.roomId !== roomId) fail('trainer.room', t.id, `roomId '${t.roomId}' filed under '${roomId}'`);
    if (ROOMS[t.roomId] && !standable(t.roomId, t.tx, t.ty)) warn('trainer.tile', t.id, `stands on solid tile (${t.tx},${t.ty}) in ${t.roomId}`);
  }
}
for (const v of AT.POWER_PLANT_VOLTORB_TRAPS || []) {
  if (!SPECIES[v.speciesId]) fail('trainer.species', v.id, `unknown species '${v.speciesId}'`);
  if (!isLevel(v.level)) fail('trainer.level', v.id, `level ${v.level} not an integer 1..100`);
}
const staticIds = new Set();
for (const s of T.STATIC_ENCOUNTERS) {
  if (staticIds.has(s.id)) fail('static.duplicate-id', s.id, 'duplicate static encounter id');
  staticIds.add(s.id);
  if (!SPECIES[s.speciesId]) fail('static.species', s.id, `unknown species '${s.speciesId}'`);
  if (!isLevel(s.level)) fail('static.level', s.id, `level ${s.level} not an integer 1..100`);
  if (s.interiorId && !ROOMS[s.interiorId]) fail('static.room', s.id, `unknown interiorId '${s.interiorId}'`);
}
for (const tr of TR.POKERED_IN_GAME_TRADES) {
  for (const k of ['wantSpeciesId', 'giveSpeciesId']) if (!SPECIES[tr[k]]) fail('trade.species', tr.id, `${k} '${tr[k]}' unknown`);
  if (tr.roomId && !ROOMS[tr.roomId]) fail('trade.room', tr.id, `unknown room '${tr.roomId}'`);
}
const npcLike = [...Object.values(T.NPCS), ...Object.values(T.STORY_NPCS)];
for (const n of npcLike) {
  if (n.giftSpeciesId && !SPECIES[n.giftSpeciesId]) fail('gift.species', n.id, `giftSpeciesId '${n.giftSpeciesId}' unknown`);
  if (n.giftLevel !== undefined && !isLevel(n.giftLevel)) fail('gift.level', n.id, `giftLevel ${n.giftLevel} invalid`);
}
info(`${trainerIds.size} trainers, ${MOVE_IDS.size} known moves`);

// ---------------------------------------------------------------------------------------------
// 5. Items
// ---------------------------------------------------------------------------------------------
section = 'items';
const itemRefs = []; // [where, itemId]
const ref = (where, id) => itemRefs.push([where, id]);
for (const [k, it] of Object.entries(ITEMS)) if (it.id !== k) fail('item.id-mismatch', k, `ITEMS key '${k}' != id '${it.id}'`);
IT.SHOP_ITEM_IDS.forEach((id) => ref('SHOP_ITEM_IDS', id));
for (const [mart, inv] of Object.entries(TR.POKERED_MART_INVENTORIES)) inv.itemIds.forEach((id) => ref(`mart:${mart}`, id));
for (const p of TR.PRIZE_CORNER_CATALOG) {
  if (p.kind === 'species') {
    if (!SPECIES[p.speciesId]) fail('prize.species', p.id, `unknown species '${p.speciesId}'`);
    if (!isLevel(p.level)) fail('prize.level', p.id, `level ${p.level} invalid`);
  } else ref(`prize:${p.id}`, p.itemId);
}
for (const [id, spec] of Object.entries(ROOMS)) {
  for (const it of spec.items || []) ref(`room-item:${it.id}`, it.itemId);
  for (const oe of spec.objectEvents || []) if (oe.itemId) ref(`room-object:${id}@${oe.x},${oe.y}`, oe.itemId);
}
const orbLists = [['ITEM_ORBS', T.ITEM_ORBS], ['POKERED_EXTRA_ITEM_ORBS', X.POKERED_EXTRA_ITEM_ORBS]];
const hiddenLists = [
  ['HIDDEN_ITEMS', T.HIDDEN_ITEMS],
  ['POKERED_EXTRA_HIDDEN_ITEMS', X.POKERED_EXTRA_HIDDEN_ITEMS],
  ['POKERED_INTERIOR_HIDDEN_ITEMS', Object.values(X.POKERED_INTERIOR_HIDDEN_ITEMS).flat()],
];
for (const [name, list] of [...orbLists, ...hiddenLists]) for (const o of list) ref(`${name}:${o.id}`, o.itemId);
for (const t of trainerIds.values()) {
  if (t.tmReward) ref(`trainer:${t.id}.tmReward`, t.tmReward);
  if (t.giftKeyItemId) ref(`trainer:${t.id}.giftKeyItemId`, t.giftKeyItemId);
}
for (const n of [...npcLike, ...Object.values((await imp('data/pokeredTownNpcs.js')).POKERED_TOWN_NPCS)]) {
  for (const k of ['giftItemId', 'giftKeyItemId', 'requiresKeyItemId']) if (n[k]) ref(`npc:${n.id}.${k}`, n[k]);
}
for (const hm of Object.keys(K.HM_REQUIREMENTS)) ref('HM_REQUIREMENTS', hm);
for (const [hm, badge] of Object.entries(K.HM_REQUIREMENTS)) if (!T.BADGES[badge]) fail('hm.badge', hm, `unknown badge '${badge}'`);
// Source-level references (world builders, main.js, UI): key-item checks/grants, bag slots, item props.
const SRC_FILES = listJs(SRC);
const srcText = new Map(SRC_FILES.map((f) => [f, stripComments(readFileSync(f, 'utf8'))]));
const itemSrcRes = [
  /\b(?:addKeyItem|hasKeyItem|_hasKeyItem|removeKeyItem)\(\s*'([a-z0-9_]+)'/g,
  /\bkeyItems\??\.(?:has|add|delete)\(\s*'([a-z0-9_]+)'/g,
  /'keyItem:([a-z0-9_]+)'/g,
  /\b(?:giftItemId|giftKeyItemId|requiresKeyItemId|keyItemId|tmReward|itemId)\s*:\s*'([a-z0-9_]+)'/g,
  /\bbag\??\.(?!\?)([a-z][a-z0-9_]*)\b(?!\s*\()/g,
  /\bbag\??\.?\[\s*'([a-z0-9_]+)'\s*\]/g,
];
for (const [f, text] of srcText) {
  if (f.includes(`${path.sep}data${path.sep}`)) continue; // data modules are covered structurally above
  for (const re of itemSrcRes) {
    for (const m of text.matchAll(re)) ref(`${path.relative(ROOT, f).replace(/\\/g, '/')}:${lineOf(text, m.index)}`, m[1]);
  }
}
// Key items that are not bag items (Running Shoes, Joe-Finder, Coin Case, ...) live in EXTRA_KEY_ITEM_MODELS;
// they are valid for source-level key-item references but not for shops/pickups/prizes/hidden items.
const KEY_ONLY = new Set((IT.EXTRA_KEY_ITEM_MODELS || []).map((m) => m.id));
const badItemRefs = new Map();
for (const [where, id] of itemRefs) {
  if (ITEMS[id]) continue;
  if (KEY_ONLY.has(id) && (where.startsWith('src/') || /giftKeyItemId|requiresKeyItemId/.test(where))) continue;
  if (!badItemRefs.has(id)) badItemRefs.set(id, []);
  badItemRefs.get(id).push(where);
}
for (const [id, wheres] of badItemRefs) fail('item.unknown', id, `referenced but not in ITEMS: ${wheres.slice(0, 4).join(', ')}${wheres.length > 4 ? ` (+${wheres.length - 4} more)` : ''}`);
// Collectible / hidden id uniqueness (same object re-exported from two lists is fine).
const checkUnique = (check, lists) => {
  const seen = new Map();
  for (const [name, list] of lists) {
    for (const o of list) {
      const prev = seen.get(o.id);
      if (prev && prev.obj !== o) fail(check, o.id, `id used in ${prev.name} and ${name}`);
      else if (!prev) seen.set(o.id, { obj: o, name });
    }
  }
  return seen.size;
};
const roomItemList = Object.values(ROOMS).flatMap((s) => s.items || []);
const nOrbs = checkUnique('item.duplicate-collectible-id', [...orbLists, ['room items', roomItemList]]);
const nHidden = checkUnique('item.duplicate-hidden-id', [...hiddenLists, ['POKERED_GAME_CORNER_HIDDEN_COINS', X.POKERED_GAME_CORNER_HIDDEN_COINS]]);
for (const [roomId, list] of Object.entries(X.POKERED_INTERIOR_HIDDEN_ITEMS)) {
  for (const h of list) {
    if (!ROOMS[h.roomId]) fail('item.hidden-room', h.id, `unknown room '${h.roomId}'`);
    else if (h.roomId !== roomId) fail('item.hidden-room', h.id, `filed under '${roomId}' but roomId '${h.roomId}'`);
    else if (tileAt(h.roomId, h.tx, h.ty) === null) fail('item.hidden-oob', h.id, `(${h.tx},${h.ty}) outside ${h.roomId}`);
  }
}
for (const h of X.POKERED_GAME_CORNER_HIDDEN_COINS) {
  if (!ROOMS[h.roomId] || tileAt(h.roomId, h.tx, h.ty) === null) fail('item.hidden-oob', h.id, `(${h.tx},${h.ty}) outside room '${h.roomId}'`);
  if (!(Number.isInteger(h.coins) && h.coins > 0)) fail('item.coins', h.id, `coins ${h.coins} invalid`);
}
for (const [name, list] of [...orbLists, ...hiddenLists.slice(0, 2)]) {
  for (const o of list) if (!(Number.isInteger(o.qty) && o.qty > 0)) fail('item.qty', o.id, `${name} qty ${o.qty} invalid`);
}
info(`${itemRefs.length} item references, ${nOrbs} collectible ids, ${nHidden} hidden ids`);

// ---------------------------------------------------------------------------------------------
// 6. Story flags (source scan)
// ---------------------------------------------------------------------------------------------
section = 'flags';
const reads = new Map(); // flag|prefix* -> [where]
const writes = new Map();
const add = (map, key, where) => {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(where);
};
/** Literal or template string -> exact flag, or `prefix*` for templates with ${...}. */
const flagKey = (q, body) => {
  if (q === '`' && body.includes('${')) {
    const pre = body.slice(0, body.indexOf('${'));
    return pre ? `${pre}*` : null;
  }
  return body;
};
const NON_FLAG_CONDITIONS = (c) => c === 'hasStarter' || c === 'hallOfFame' || c.startsWith('badges>=') || c.startsWith('keyItem:') || c.endsWith('_badge');
const STR = String.raw`(['"\x60])((?:(?!\1)[^\\\n]|\\.)*)\1`;
const flagPatterns = [
  // [regex, kind, groupOffset] — kind: read | write | both
  [new RegExp(String.raw`\b\w*[fF]lags\??\.has\(\s*${STR}`, 'g'), 'read'],
  [new RegExp(String.raw`\b\w*[fF]lags\??\.(?:add|delete)\(\s*${STR}`, 'g'), 'write'],
  [new RegExp(String.raw`\b(?:_setStoryFlag|handleWorldStoryFlag|onStoryFlag\??\.?)\(\s*${STR}`, 'g'), 'write'],
  [new RegExp(String.raw`\bstoryFlag\s*:\s*${STR}`, 'g'), 'both'], // data-driven NPC flag: set on interaction, read for "done" dialogue
  [new RegExp(String.raw`\bflag\s*:\s*${STR}`, 'g'), 'both'], // data-driven tables (rooftop drinks: has(d.flag) / add(d.flag))
  [new RegExp(String.raw`\b(?:clearedByFlag|requiresStoryFlag|requiresFlag)\s*:\s*${STR}`, 'g'), 'read'],
  [new RegExp(String.raw`\bflagOrCondition\s*:\s*${STR}`, 'g'), 'read'],
  // const fooFlag = 'x' / `x_${y}` -> direction unknown (variable is later passed to has/add)
  [new RegExp(String.raw`\b(?:const|let)\s+\w*[fF]lag\w*\s*=\s*${STR}`, 'g'), 'dyn'],
];
const dyn = new Map();
for (const [f, text] of srcText) {
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  for (const [re, kind] of flagPatterns) {
    for (const m of text.matchAll(re)) {
      const key = flagKey(m[1], m[2]);
      if (!key || !/^[A-Za-z0-9_]+\*?$/.test(key)) continue;
      if (re.source.includes('flagOrCondition') && NON_FLAG_CONDITIONS(key)) continue;
      const where = `${rel}:${lineOf(text, m.index)}`;
      if (kind === 'read' || kind === 'both') add(reads, key, where);
      if (kind === 'write' || kind === 'both') add(writes, key, where);
      if (kind === 'dyn') add(dyn, key, where);
    }
  }
}
// Flags written through ids (InteriorManager hidden items: _setStoryFlag(hiddenId), main.js storyFlags.add(hidId)).
for (const [, list] of hiddenLists) for (const h of list) add(writes, h.id, 'hidden item id');
const matches = (key, pool) => {
  if (pool.has(key)) return true;
  const isPre = key.endsWith('*');
  const base = isPre ? key.slice(0, -1) : key;
  for (const k of pool.keys()) {
    if (k.endsWith('*')) {
      const kb = k.slice(0, -1);
      if (base.startsWith(kb) || (isPre && kb.startsWith(base))) return true;
    } else if (isPre && k.startsWith(base)) return true;
  }
  return false;
};
const writePool = new Map([...writes, ...dyn]);
const readPool = new Map([...reads, ...dyn]);
// Prefix flags whose suffix must be a known id (catches typos that a bare prefix match would hide).
const boulderIds = new Set([
  ...Object.values(ROOMS).flatMap((s) => (s.boulders || []).map((b) => b.id)),
  ...[...interiorsSrc.matchAll(/_addStrengthBoulder\(room, '([a-z0-9_]+)'/g)].map((m) => m[1]),
]);
const hiddenIds = new Set(hiddenLists.flatMap(([, l]) => l.map((h) => h.id)));
const SUFFIX_DOMAINS = [['pushed_', boulderIds, 'boulder'], ['seafoam_boulder_dropped_', boulderIds, 'boulder'], ['interior_hidden_item_', hiddenIds, 'hidden item']];
for (const [key, wheres] of [...reads].sort()) {
  if (!matches(key, writePool)) {
    fail('flag.read-never-written', key, `read at ${wheres.slice(0, 3).join(', ')} but never written`);
    continue;
  }
  const dom = !key.endsWith('*') && SUFFIX_DOMAINS.find(([pre]) => key.startsWith(pre));
  if (dom && !dom[1].has(key.slice(dom[0].length))) fail('flag.read-unknown-suffix', key, `read at ${wheres[0]}: '${key.slice(dom[0].length)}' is not a known ${dom[2]} id, so '${dom[0]}\${id}' can never produce it`);
}
for (const [key, wheres] of [...writes].sort()) {
  if (wheres.every((w) => w === 'hidden item id')) continue;
  if (!matches(key, readPool)) warn('flag.written-never-read', key, `written at ${wheres.slice(0, 3).join(', ')} but never read`);
}
info(`${reads.size} read keys, ${writes.size} written keys, ${dyn.size} dynamic flag variables`);
if (VERBOSE) {
  info(`reads: ${[...reads.keys()].sort().join(' ')}`);
  info(`dynamic: ${[...dyn.keys()].sort().join(' ')}`);
}

// ---------------------------------------------------------------------------------------------
// 7. Dialogue text
// ---------------------------------------------------------------------------------------------
section = 'text';
const fmtSrc = readSrc('data/trainers.js');
const fmtBody = /export function formatDialogueLines\([\s\S]*?\n\}/.exec(fmtSrc)?.[0];
if (!fmtBody) throw new Error('extractor: formatDialogueLines not found');
const TOKENS = new Set([...fmtBody.matchAll(/\\\{([A-Z_]+)\\\}/g)].map((m) => m[1]));
if (!TOKENS.size) throw new Error('extractor: no tokens parsed from formatDialogueLines');
const TOKEN_RE = /(?<!\$)\{([A-Za-z_][A-Za-z0-9_]*)\}/g;
const LEGACY_RE = /<(PLAYER|RIVAL|PKMN|USER|TARGET)>|#MON\b|@@/g;
const DIALOGUE_KEY = /^(dialogue\w*|lines|text|hint|line|message|messages|success|fail\w*)$/i;
let textCount = 0;
const checkString = (where, s, isDialogue) => {
  textCount++;
  if (isDialogue && !s.trim()) fail('text.empty-line', where, 'empty dialogue line');
  for (const m of s.matchAll(TOKEN_RE)) {
    if (!TOKENS.has(m[1].toUpperCase())) fail('text.placeholder', `${where}:{${m[1]}}`, `unreplaced token {${m[1]}} in "${s.slice(0, 70)}"`);
  }
  for (const m of s.matchAll(LEGACY_RE)) fail('text.placeholder', `${where}:${m[0]}`, `legacy pokered token ${m[0]} in "${s.slice(0, 70)}"`);
};
const walked = new WeakSet();
const walk = (where, v, isDialogue = false, depth = 0) => {
  if (depth > 12 || v === null || v === undefined) return;
  if (typeof v === 'string') return checkString(where, v, isDialogue);
  if (typeof v !== 'object' || walked.has(v)) return;
  walked.add(v);
  if (Array.isArray(v)) {
    if (isDialogue && v.length === 0) fail('text.empty-line', where, 'empty dialogue array');
    v.forEach((e, i) => walk(`${where}[${i}]`, e, isDialogue, depth + 1));
    return;
  }
  for (const [k, val] of Object.entries(v)) {
    if (k === 'tilesB64' || k === 'modelUrl' || k === 'iconUrl') continue;
    walk(`${where}.${k}`, val, isDialogue || DIALOGUE_KEY.test(k), depth + 1);
  }
};
const textModules = [
  'data/trainers.js', 'data/pokeredTownNpcs.js', 'data/pokeredTrades.js', 'data/pokeredRouteTrainers.js',
  'data/pokeredInteriorExtras.js', 'data/pokeredAllTrainers.js', 'data/pokeredExtraItems.js', 'data/items.js',
  'data/kantoMapData.js', 'data/kantoEncounters.js',
];
for (const rel of textModules) {
  const mod = await imp(rel);
  for (const [name, val] of Object.entries(mod)) if (typeof val === 'object') walk(`${rel.replace('data/', '')}:${name}`, val);
}
// Species lore/names (exclude move tables: large and not dialogue).
for (const [id, s] of Object.entries(SPECIES)) for (const k of ['name', 'speciesTitle', 'lore']) if (typeof s[k] === 'string') checkString(`SPECIES.${id}.${k}`, s[k], false);
// Room titles (rendered through the same token replacement).
for (const [id, s] of Object.entries(ROOMS)) checkString(`room:${id}.title`, s.title || '', false);
// Source scan: string literals in world/UI/main modules (builder text tables, inline NPC dialogue).
let srcHits = 0;
for (const [f, text] of srcText) {
  if (f.includes(`${path.sep}data${path.sep}`)) continue;
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  for (const m of text.matchAll(/(['"\x60])((?:(?!\1)[^\\\n]|\\.)*)\1/g)) {
    const s = m[2];
    if (!s.includes('{') && !s.includes('<') && !s.includes('#MON')) continue;
    for (const t of s.matchAll(TOKEN_RE)) {
      if (!/^[A-Z][A-Z0-9_]*$/.test(t[1]) || TOKENS.has(t[1])) continue; // only ALL-CAPS tokens look like placeholders
      srcHits++;
      fail('text.placeholder', `${rel}:${lineOf(text, m.index)}:{${t[1]}}`, `unreplaced token {${t[1]}} in "${s.slice(0, 70)}"`);
    }
    for (const t of s.matchAll(LEGACY_RE)) fail('text.placeholder', `${rel}:${lineOf(text, m.index)}:${t[0]}`, `legacy pokered token ${t[0]}`);
  }
  // Empty string inside a dialogue/lines array literal.
  for (const m of text.matchAll(/\b(dialogue\w*|lines)\s*:\s*\[([^\]]*)\]/g)) {
    if (/(^|[[,]\s*)(''|""|``)\s*(,|$)/.test(m[2])) fail('text.empty-line', `${rel}:${lineOf(text, m.index)}`, `empty string in ${m[1]} array`);
  }
}
info(`${textCount} data strings checked; supported tokens: ${[...TOKENS].map((t) => `{${t}}`).join(' ')}; source token hits: ${srcHits}`);

// ---------------------------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------------------------
section = 'allowlist';
for (const [check, ids] of Object.entries(ALLOW)) {
  for (const id of Object.keys(ids)) if (!allowUsed.has(`${check}\u0000${id}`)) warn('allowlist.unused', `${check}/${id}`, 'allowlist entry matched nothing (stale?)');
}
let nErr = 0;
let nWarn = 0;
let nAllow = 0;
console.log('validate-data report');
console.log('='.repeat(72));
for (const [name, r] of results) {
  nErr += r.errors.length;
  nWarn += r.warnings.length;
  nAllow += r.allowed.length;
  const status = r.errors.length ? 'FAIL' : 'ok';
  console.log(`\n[${status}] ${name}: ${r.errors.length} error(s), ${r.warnings.length} warning(s), ${r.allowed.length} allowlisted`);
  for (const m of r.info) console.log(`   i ${m}`);
  for (const m of r.errors) console.log(`   ERROR ${m}`);
  for (const m of r.warnings) console.log(`   warn  ${m}`);
  if (VERBOSE || r.allowed.length <= 12) for (const m of r.allowed) console.log(`   allow ${m}`);
  else console.log(`   (${r.allowed.length} allowlisted entries hidden; use --verbose)`);
}
console.log(`\n${'='.repeat(72)}`);
console.log(`${nErr ? 'FAILED' : 'PASSED'}: ${nErr} error(s), ${nWarn} warning(s), ${nAllow} allowlisted — ${((Date.now() - t0) / 1000).toFixed(2)}s`);
process.exit(nErr ? 1 : 0);
