#!/usr/bin/env node
/**
 * verify-critical-path.mjs — progression ("critical path") check: starting from a new game, with only
 * the items, HMs, badges and story flags obtained so far, every badge, HM and story gate must become
 * reachable, in some order. Prints the order found (in waves) and every gate that can never open.
 *
 *   node scripts/verify-critical-path.mjs [--verbose]
 *
 * WORLD MODEL (same data and runtime rules as scripts/verify-reachability.mjs, read from the source)
 *   - Overworld: the 340x360 pokered tile grid. Walkable codes, Surf on WATER (HM03 + its badge), Cut
 *     on CUT_TREE (HM01 + its badge), one-way ledges, KANTO_WORLD_GATES (flagOrCondition), Snorlax
 *     statics (blocking until woken with the Poké Flute). A door is entered from any walkable tile from
 *     which its trigger circle (overworld update loop radius) can be touched; door gates are parsed from
 *     the onEnterInterior handler (src/game/prepareWorld.js).
 *   - Rooms (interiors, dungeons, parity maps): 4-neighbour tile moves, InteriorManager solid tiles,
 *     WATER (Surf), Mansion GATE_A/GATE_B as two switch layers with the statue toggle, CARD_DOOR (Card
 *     Key), CUT_BUSH (Cut), spin-tile slides, Strength boulders / Victory Road gates / Seafoam current
 *     (passable once Strength is usable), warps incl. teleport pads, elevators (Lift Key for the Rocket
 *     Hideout), Rocket poster / Tower 6F / Indigo / Elite Four warp gates, hub exits and door exits.
 *   - Events: gym leaders, Elite Four and champion, key trainers (gifts / story flags / referenced by a
 *     gate), story NPCs with a reward or a requirement (STORY_NPCS requires / gift / storyFlag fields), key items
 *     lying in rooms / on the overworld / hidden, plus the few story rules that only exist in code
 *     (starter, Oak's Parcel, Rocket poster grunt, Tower Marowak, Silph President, Snorlax) — each of
 *     those is pinned with a source assertion, so a code change that moves a rule fails loudly here.
 *     Event positions come from the data (room items, overworld x/z, pokered object events via
 *     mapRoomTrainersToObjectEvents) or the room builders' literal placeAt()/tileToLocal() calls; when
 *     no tile is known the whole room counts ("room-level", printed with a ~).
 *
 * SOLVER: fixed point. BFS the world with the current state, complete every event whose location was
 *   reached and whose requirements hold (that is one "wave"), repeat until nothing changes.
 *
 * ASSUMED (not modelled): money (marts, Pewter Museum fee), Joedex counts (HM05 aide), party members
 *   able to learn HMs, winning battles, in-room puzzles that are always solvable once reached
 *   (Vermilion trash cans, Cinnabar quiz doors), NPC bodies as blockers, the Poké Doll Marowak skip and
 *   Fly/Dig/Escape Rope (never needed: the check proves the path exists without them).
 *
 * Exceptions: scripts/validation-allowlist.json -> "verify-critical-path" -> check -> id -> reason.
 * Exit code: 0 = every required gate opens, 1 = failures.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const t0 = Date.now();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const VERBOSE = process.argv.includes('--verbose');
// --trace=<room_id>: print the route (room/map sequence) the BFS used to first reach that room in each wave.
const TRACE = (process.argv.find((a) => a.startsWith('--trace=')) || '').slice(8) || null;
const imp = (rel) => import(pathToFileURL(path.join(SRC, rel)).href);
const readSrc = (rel) => readFileSync(path.join(SRC, rel), 'utf8');
const readDir = (dir) => {
  const abs = path.join(SRC, dir);
  if (!existsSync(abs)) return '';
  return readdirSync(abs, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith('.js'))
    .map((f) => readFileSync(path.join(abs, f), 'utf8'))
    .join('\n');
};
const readSrcWithModules = (rel) => `${readSrc(rel)}\n${readDir(rel.replace(/\.js$/, ''))}`;

const ALLOW_PATH = path.join(ROOT, 'scripts', 'validation-allowlist.json');
const ALLOW = existsSync(ALLOW_PATH) ? JSON.parse(readFileSync(ALLOW_PATH, 'utf8'))['verify-critical-path'] || {} : {};
const allowUsed = new Set();
const errors = [];
const warnings = [];
const allowed = [];
const infos = [];
function report(level, check, id, msg) {
  const r = ALLOW[check]?.[id];
  if (r !== undefined) {
    allowUsed.add(`${check}\u0000${id}`);
    allowed.push(`[${check}] ${id}: ${msg}  (allowlisted: ${typeof r === 'string' ? r : r.reason})`);
  } else (level === 'error' ? errors : warnings).push(`[${check}] ${id}: ${msg}`);
}
function need(cond, label) {
  if (!cond) throw new Error(`extractor: ${label} not found — update scripts/verify-critical-path.mjs`);
}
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
    if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  throw new Error('unbalanced literal');
}
const extractLiteral = (text, re, label) => {
  const m = re.exec(text);
  need(m, label);
  return new Function(`return (${sliceBalanced(text, m.index + m[0].length)});`)();
};

// ---------------------------------------------------------------------------------------------
// Data + source
// ---------------------------------------------------------------------------------------------
const [I, D, P, K, T, G, IT, X, ED, AT, TR] = await Promise.all([
  imp('data/pokeredInteriorData.js'),
  imp('data/pokeredDungeonData.js'),
  imp('data/pokeredParityData.js'),
  imp('data/kantoMapData.js'),
  imp('data/trainers.js'),
  imp('data/pokeredWorldGrid.js'),
  imp('data/items.js'),
  imp('data/pokeredExtraItems.js'),
  imp('world/pokeredInteriorBuilder/entityData.js'),
  imp('data/pokeredAllTrainers.js'),
  imp('data/pokeredTrades.js'),
]);
const TILE = I.INTERIOR_TILES;
const ITEMS = IT.ITEMS;
const HM_REQ = K.HM_REQUIREMENTS;
const interiorsSrc = readSrcWithModules('world/interiors.js');
const dungeonSrc = readSrcWithModules('world/dungeonBuilder.js');
const interiorBuilderSrc = readSrcWithModules('world/pokeredInteriorBuilder.js');
const overworldSrc = readSrcWithModules('world/overworld.js');
const flowSrc = `${readSrc('main.js')}\n${readDir('game')}\n${readDir('flows')}`;
const prepareWorldSrc = readSrc('game/prepareWorld.js');

// Room tile rules (InteriorManager._isDungeonTileSolid) — same assertions as verify-reachability.
const solidM = /_isDungeonTileSolid\(t, room = null\) \{([\s\S]*?)return true;/.exec(interiorsSrc);
need(solidM, '_isDungeonTileSolid');
const BASE_SOLID = new Set([...solidM[1].matchAll(/INTERIOR_TILES\.([A-Z_]+)/g)].map((m) => TILE[m[1]]));
need(/INTERIOR_TILES\.WATER\) \{\s*return !\(this\._hasKeyItem\('hm03_surf'\)/.test(interiorsSrc), 'WATER/surf rule');
need(/GATE_A\) \{\s*return room\?\.id === 'vermilion_gym' \? !this\._vermilionSolved : !this\._mansionSwitchState;/.test(interiorsSrc), 'GATE_A rule');
need(/GATE_B\) return Boolean\(this\._mansionSwitchState\);/.test(interiorsSrc), 'GATE_B rule');
need(/CARD_DOOR/.test(interiorsSrc) && /kind: 'card_key_door'/.test(dungeonSrc), 'card door entities');
need(/canCut = hasKeyItem\('hm01_cut'\) && hasBadge\(HM_REQUIREMENTS\.hm01_cut/.test(flowSrc), 'Cut bush rule (hm01 + badge)');
need(/canPush = hasKeyItem\('hm04_strength'\) && hasBadge\(HM_REQUIREMENTS\.hm04_strength/.test(flowSrc), 'Strength rule (hm04 + badge)');
const MANSION_SWITCH_TILES = extractLiteral(dungeonSrc, /const MANSION_SWITCH_TILES\s*=\s*/, 'MANSION_SWITCH_TILES');
const VICTORY_ROAD_PUZZLES = extractLiteral(dungeonSrc, /const VICTORY_ROAD_PUZZLES\s*=\s*/, 'VICTORY_ROAD_PUZZLES');
const SEAFOAM_B4F_CURRENT = extractLiteral(dungeonSrc, /const SEAFOAM_B4F_CURRENT\s*=\s*/, 'SEAFOAM_B4F_CURRENT');
const E4_GATES = extractLiteral(interiorBuilderSrc, /const e4NorthWarpGate\s*=\s*/, 'e4NorthWarpGate');
need(/stair7f\.checkActive = \(\) => interiors\.isTowerMarowakCalmed\(\)/.test(dungeonSrc), 'tower 6F stair gate');
need(/isTowerMarowakCalmed\(\) \{[\s\S]{0,200}'marowak_calmed'/.test(interiorsSrc), 'isTowerMarowakCalmed flag');
need(/roomId === 'joe_corner' && w\.warpTo === 'rocket_hideout'\) \{\s*warpObj\.checkActive = \(\) => interiors\.isRocketPosterOpened\(\)/.test(interiorBuilderSrc), 'rocket poster warp gate');
need(/!state\.defeatedTrainers\.has\('corner_poster_grunt'\)/.test(flowSrc), 'rocket poster needs corner_poster_grunt');
need(/roomId === 'indigo_lobby' && w\.warpTo === 'indigo_league'\) \{\s*warpObj\.requiresBadges = 8/.test(interiorBuilderSrc), 'indigo badge gate');
need(/complex === 'rocket_hideout' && !this\._hasKeyItem\('lift_key'\)/.test(interiorsSrc), 'lift key gate');
need(/hasScope = hasKeyItem\('silph_scope'\)/.test(flowSrc), 'Tower Marowak needs Silph Scope');
need(/if \(!hasScope\) \{\s*if \(\(state\.bag\?\.poke_doll \?\? 0\) > 0\)[\s\S]{0,900}add\('marowak_calmed'\)/.test(flowSrc), 'Tower Marowak Joe Doll alternative');
need(/isSnorlax && !hasPokeFlute/.test(flowSrc), 'Snorlax needs Poké Flute');
need(/interactionId === 'silph_president'\) \{[\s\S]{0,200}!state\.defeatedTrainers\.has\('silph_giovanni'\)/.test(flowSrc), 'Silph President needs silph_giovanni');
need(/isViridianMart &&\s*!state\.storyFlags\.has\('got_oaks_parcel'\)/.test(flowSrc) && /isViridianMart = shopKey === '([a-z0-9_]+)'/.test(flowSrc), "Oak's Parcel from the Viridian mart");
const PARCEL_SHOP = /isViridianMart = shopKey === '([a-z0-9_]+)'/.exec(flowSrc)[1];
need(/storyFlags\.has\('got_oaks_parcel'\) && !state\.storyFlags\.has\('delivered_oaks_parcel'\)/.test(flowSrc), "Oak's Parcel delivery");
need(/giftedKeyItemId = tr\?\.giftKeyItemId/.test(flowSrc) && /if \(tr\?\.storyFlag\)/.test(flowSrc), 'trainer gift / story flag on defeat');
need(/wonTrainerId === 'silph_giovanni'\) \{\s*ensureStateSet\('storyFlags'\)\.add\('silph_saved'\)/.test(flowSrc), 'beating silph_giovanni sets silph_saved');
need(/enterInterior\('bedroom_2f', 'default'\)/.test(flowSrc), 'new game starts in bedroom_2f');
const swR = /kind: 'mansion_switch',[\s\S]{0,80}interactRadius: ([\d.]+)/.exec(dungeonSrc);
need(swR, 'mansion switch interactRadius');
const S = 1.25;
const SWITCH_REACH = Number(swR[1]) / S;
const doorTrig = /if \(ddx \* ddx \+ ddz \* ddz < ([\d.]+)\) \{\s*this\.doorCooldown/.exec(overworldSrc);
need(doorTrig, 'overworld door trigger radius');
const DOOR_R = Math.sqrt(Number(doorTrig[1]));
const pickerBody = /_openElevatorPicker\(complex\) \{([\s\S]*?)const grid/.exec(interiorsSrc)?.[1];
need(pickerBody, '_openElevatorPicker floors');
const floorArrays = [...pickerBody.matchAll(/\[\s*(\{ label[\s\S]*?)\]/g)].map((m) => [...m[1].matchAll(/roomId: '([a-z0-9_]+)'/g)].map((x) => x[1]));
need(floorArrays.length === 3, 'three elevator floor lists');
const ELEVATORS = {
  rocket_hideout_elevator: { floors: floorArrays[0], needsLiftKey: true },
  celadon_dept_elevator: { floors: floorArrays[1], needsLiftKey: false },
  silph_co_elevator: { floors: floorArrays[2], needsLiftKey: false },
};
const REDIRECTS = [...interiorsSrc.matchAll(/roomId === '([a-z0-9_]+)' && returnDoorId === '([a-z0-9_]+)'\) \{\s*roomId = '([a-z0-9_]+)';\s*spawnKeyOrPos = '([a-z0-9_]+)'/g)].map((m) => ({ room: m[1], door: m[2], to: m[3], spawn: m[4] }));
need(REDIRECTS.length, 'enterRoom redirects');
const SPAWN_ALIASES = {};
for (const m of interiorBuilderSrc.matchAll(/roomId === '([a-z0-9_]+)' && spawns\.([a-z0-9_]+)\) spawns\.([a-z0-9_]+) =/g)) (SPAWN_ALIASES[m[1]] ||= {})[m[3]] = m[2];
// Hub exits: exitToOverworld inside a parity hub room lands in another room.
const hubBody = /_resolveParityHubExitWarp\(roomId, exitToOverworld\) \{([\s\S]*?)\n {2}\}/.exec(interiorsSrc)?.[1];
need(hubBody, '_resolveParityHubExitWarp');
const HUB_EXITS = new Map(); // `${room}|${exit}` -> { toRoom, spawnKey }
for (const block of hubBody.split(/if \(roomId === /).slice(1)) {
  const rooms = [...block.matchAll(/^'([a-z0-9_]+)'/g), ...block.matchAll(/roomId === '([a-z0-9_]+)'/g)].map((m) => m[1]);
  for (const m of block.matchAll(/(?:exitToOverworld === '([a-z0-9_]+)'(?: \|\| exitToOverworld === '([a-z0-9_]+)')?\)?\s*)?\)?\s*\{?\s*return \{ toRoom: '([a-z0-9_]+)', spawnKey: '([a-z0-9_]+)' \}/g)) {
    for (const r of rooms) for (const e of [m[1], m[2]].filter(Boolean)) HUB_EXITS.set(`${r}|${e}`, { toRoom: m[3], spawnKey: m[4] });
  }
}
need(HUB_EXITS.size, 'hub exit mappings');

// Door gates (prepareWorld onEnterInterior): `(doorId === 'x' || targetRoom === 'x') && <block clauses>`.
const DOOR_GATES = new Map(); // doorOrRoomId -> { anyOf: [req...], blocksAfter: [...] }
{
  const handler = /onEnterInterior: \(door\) => \{([\s\S]*?)const nudgeBackFromDoor/.exec(prepareWorldSrc)?.[1];
  need(handler, 'onEnterInterior door gates');
  for (const m of handler.matchAll(/\bif \(((?:(?!\bif \()[\s\S])*?)\) \{\s*blockedSpeaker/g)) {
    const cond = m[1].replace(/\s+/g, ' ');
    const ids = [...new Set([...cond.matchAll(/(?:doorId|targetRoom) === '([a-z0-9_]+)'/g)].map((x) => x[1]))];
    const clauses = cond.replace(/\((?:doorId|targetRoom) === '[a-z0-9_]+'(?: \|\| (?:doorId|targetRoom) === '[a-z0-9_]+')*\)/, '').replace(/(?:doorId|targetRoom) === '[a-z0-9_]+'/, '').split(' && ').map((c) => c.trim()).filter(Boolean);
    const anyOf = [];
    const blocksAfter = [];
    const unknown = [];
    for (const c of clauses) {
      let x;
      if ((x = /^!hasKeyItem\('([a-z0-9_]+)'\)$/.exec(c))) anyOf.push({ items: [x[1]] });
      else if ((x = /^badgeCount\(\) < (\d+)$/.exec(c))) anyOf.push({ badgeCount: Number(x[1]) });
      else if ((x = /^!state\.storyFlags\.has\('([a-z0-9_]+)'\)$/.exec(c))) anyOf.push({ flags: [x[1]] });
      else if ((x = /^!state\.defeatedTrainers\.has\('([a-z0-9_]+)'\)$/.exec(c))) anyOf.push({ trainers: [x[1]] });
      else if (/^!state\.hallOfFame$/.test(c)) anyOf.push({ hof: true });
      else if ((x = /^state\.storyFlags\.has\('([a-z0-9_]+)'\)$/.exec(c))) blocksAfter.push(x[1]);
      else if (/state\.money/.test(c)) anyOf.push({ money: true });
      else unknown.push(c);
    }
    need(!unknown.length, `door gate clause(s) ${JSON.stringify(unknown)}`);
    for (const id of ids) {
      const g = DOOR_GATES.get(id) || { anyOf: [], blocksAfter: [], all: [] };
      if (anyOf.length) g.all.push(anyOf);
      g.blocksAfter.push(...blocksAfter);
      DOOR_GATES.set(id, g);
    }
  }
  need(DOOR_GATES.size >= 5, 'door gate list');
}

// Builder-placed entity tiles: `case 'room': { const v = placeAt(x, y) | tileToLocal(spec, x, y) ... }`.
const PLACED = new Map(); // id -> { room, tx, ty }
for (const src of [readSrc('world/dungeonBuilder/entities.js'), readSrc('world/pokeredInteriorBuilder/entities.js')]) {
  const cases = [...src.matchAll(/\n\s*case '([a-z0-9_]+)': \{/g)];
  cases.forEach((c, k) => {
    const block = src.slice(c.index, k + 1 < cases.length ? cases[k + 1].index : src.length);
    const vars = new Map();
    for (const v of block.matchAll(/const (\w+) = (?:placeAt\(|(?:interiorTileToLocal|tileToLocal)\(spec, )(\d+), (\d+)/g)) vars.set(v[1], { tx: Number(v[2]), ty: Number(v[3]) });
    for (const e of block.matchAll(/(?:_addTrainerById\(room, |_getStoryNpcData\(|\bid: )'([a-z0-9_]+)'/g)) {
      const rest = block.slice(e.index, e.index + 900);
      const xv = /\bx: (\w+)\.x\b/.exec(rest);
      const pos = xv && vars.get(xv[1]);
      if (pos && !PLACED.has(e[1])) PLACED.set(e[1], { room: c[1], ...pos });
    }
  });
}

// ---------------------------------------------------------------------------------------------
// Rooms
// ---------------------------------------------------------------------------------------------
const ROOM_LIST = [];
for (const [M, kind, dec] of [
  [I.POKERED_INTERIORS, 'interior', I.decodeInteriorTiles],
  [D.POKERED_DUNGEONS, 'dungeon', D.decodeDungeonTiles],
  [P.POKERED_PARITY_MAPS, 'parity', P.decodeParityTiles],
]) {
  for (const [id, spec] of Object.entries(M)) ROOM_LIST.push({ id, spec, kind, tiles: dec(id), w: spec.w, h: spec.h });
}
const ROOM = new Map(ROOM_LIST.map((r) => [r.id, r]));
const SPIN_DIR = { [TILE.SPIN_UP]: [0, -1], [TILE.SPIN_DOWN]: [0, 1], [TILE.SPIN_LEFT]: [-1, 0], [TILE.SPIN_RIGHT]: [1, 0] };
const SPIN_STOPS = new Set([TILE.SPIN_STOP, TILE.SPIN_UP, TILE.SPIN_DOWN, TILE.SPIN_LEFT, TILE.SPIN_RIGHT]);
const DIRS4 = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const OW_W = G.POKERED_W;
const OW_H = G.POKERED_H;
const OW_N = OW_W * OW_H;
let total = OW_N;
for (const r of ROOM_LIST) {
  const { spec, tiles, w, h } = r;
  r.switchTiles = MANSION_SWITCH_TILES[r.id] || null; // [[x, y], ...], all toggle the same state
  r.layers = r.switchTiles || (r.id !== 'vermilion_gym' && (tiles.includes(TILE.GATE_A) || tiles.includes(TILE.GATE_B))) ? 2 : 1;
  r.base = total;
  total += r.layers * w * h;
  r.strengthTiles = new Set((spec.boulders || []).map((b) => b.y * w + b.x));
  const vr = VICTORY_ROAD_PUZZLES[r.id];
  if (vr) for (const gt of vr.gates) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) r.strengthTiles.add((gt.y + dy) * w + gt.x + dx);
  if (r.id === 'seafoam_islands_b4f') for (const c of SEAFOAM_B4F_CURRENT.tiles) r.strengthTiles.add(c.y * w + c.x);
  r.elevator = ELEVATORS[r.id] || null;
  r.warpAt = new Map();
  for (const wp of spec.warps || []) {
    const k = wp.y * w + wp.x;
    if (!r.warpAt.has(k)) r.warpAt.set(k, []);
    r.warpAt.get(k).push(wp);
  }
  r.teleportFrom = new Map((spec.teleports || []).map((tp) => [tp.fromWarpIdx, tp]));
}
const NODES = total;
const roomOfNode = (v) => {
  // binary search over ROOM_LIST bases (ascending)
  let lo = 0;
  let hi = ROOM_LIST.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ROOM_LIST[mid].base <= v) lo = mid;
    else hi = mid - 1;
  }
  return ROOM_LIST[lo];
};

// ---------------------------------------------------------------------------------------------
// Overworld
// ---------------------------------------------------------------------------------------------
const TC = G.TILE_CODES;
const GRID = G.POKERED_GRID;
const WALK_CODE = new Uint8Array(32);
for (const c of [TC.GROUND, TC.PATH, TC.TALL_GRASS, TC.DOOR, TC.FLOWER, TC.BRIDGE, TC.GATE_PASS]) WALK_CODE[c] = 1;
need(G.canWalkPokeredTile.toString().includes('isWalkableTileCode') && G.isWalkableTileCode(TC.GATE_PASS) && !G.isWalkableTileCode(TC.LEDGE_DOWN), 'overworld walkable codes');
const gateTiles = K.KANTO_WORLD_GATES.map((g) => {
  const hw = g.hw ?? g.halfWidth ?? (g.orientation === 'ew' ? g.halfDepth ?? 0.9 : g.radius ?? 2.1);
  const hd = g.hd ?? g.halfDepth ?? (g.orientation === 'ew' ? g.radius ?? 2.1 : g.halfDepth ?? 0.9);
  const tiles = [];
  const a = G.worldToTile(g.x - hw - 2, g.z - hd - 2);
  const b = G.worldToTile(g.x + hw + 2, g.z + hd + 2);
  for (let tz = Math.max(0, a.tz); tz <= Math.min(OW_H - 1, b.tz); tz++) {
    for (let tx = Math.max(0, a.tx); tx <= Math.min(OW_W - 1, b.tx); tx++) {
      const p = G.tileToWorld(tx, tz);
      if (Math.abs(p.x - g.x) <= hw + 0.1 && Math.abs(p.z - g.z) <= hd + 0.1) tiles.push(tz * OW_W + tx);
    }
  }
  return { gate: g, tiles };
});
const SNORLAXES = T.STATIC_ENCOUNTERS.filter((s) => !s.interiorId && (s.speciesId === 'snorlaxjoe' || /snorlax/.test(s.id)));
const snorlaxTiles = SNORLAXES.map((s) => {
  const tiles = [];
  const c = G.worldToTile(s.x, s.z);
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const p = G.tileToWorld(c.tx + dx, c.tz + dz);
      if (Math.hypot(p.x - s.x, p.z - s.z) <= 1.5) tiles.push((c.tz + dz) * OW_W + c.tx + dx);
    }
  }
  return { st: s, tiles, tile: c };
});
// Doors: tiles from which the trigger circle can be touched.
const DOORS = K.KANTO_DOORS;
const doorById = new Map(DOORS.map((d) => [d.doorId, d]));
const doorsNear = new Map(); // ow tile -> [door]
for (const d of DOORS) {
  const c = G.worldToTile(d.x, d.z);
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const tx = c.tx + dx;
      const tz = c.tz + dz;
      if (tx < 0 || tz < 0 || tx >= OW_W || tz >= OW_H) continue;
      const p = G.tileToWorld(tx, tz);
      const nx = Math.max(p.x - 0.7, Math.min(p.x + 0.7, d.x));
      const nz = Math.max(p.z - 0.7, Math.min(p.z + 0.7, d.z));
      if (Math.hypot(nx - d.x, nz - d.z) > DOOR_R) continue;
      const k = tz * OW_W + tx;
      if (!doorsNear.has(k)) doorsNear.set(k, []);
      doorsNear.get(k).push(d);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------
const newState = () => ({ items: new Set(), badges: new Set(), flags: new Set(), trainers: new Set(), statics: new Set(), hof: false, starter: false });
const hasHm = (st, hm) => st.items.has(hm) && st.badges.has(HM_REQ[hm]);
function reqOk(st, req) {
  if (!req) return true;
  if (req.starter && !st.starter) return false;
  if (req.items && !req.items.every((i) => st.items.has(i))) return false;
  if (req.badges && !req.badges.every((b) => st.badges.has(b))) return false;
  if (req.badgeCount && st.badges.size < req.badgeCount) return false;
  if (req.flags && !req.flags.every((f) => st.flags.has(f))) return false;
  if (req.trainers && !req.trainers.every((t) => st.trainers.has(t))) return false;
  if (req.hof && !st.hof) return false;
  if (req.anyOf && !req.anyOf.some((r) => reqOk(st, r))) return false;
  return true;
}
const describeReq = (req) => {
  if (!req) return 'nothing';
  const p = [];
  if (req.starter) p.push('a starter');
  for (const i of req.items || []) p.push(`item ${i}`);
  for (const b of req.badges || []) p.push(b);
  if (req.badgeCount) p.push(`${req.badgeCount} badges`);
  for (const f of req.flags || []) p.push(`flag ${f}`);
  for (const t of req.trainers || []) p.push(`beat ${t}`);
  if (req.hof) p.push('Hall of Fame');
  if (req.money) p.push('money');
  if (req.anyOf) p.push(`(${req.anyOf.map(describeReq).join(' OR ')})`);
  return p.join(' + ') || 'nothing';
};
function flagOrConditionOpen(st, cond) {
  if (!cond) return true;
  if (cond === 'hasStarter') return st.starter;
  if (cond === 'hallOfFame') return st.hof;
  let m;
  if ((m = /^badges>=(\d+)$/.exec(cond))) return st.badges.size >= Number(m[1]);
  if (cond.startsWith('keyItem:')) return st.items.has(cond.slice(8));
  if (cond.endsWith('_badge')) return st.badges.has(cond);
  return st.flags.has(cond);
}
function doorOpen(st, d) {
  for (const id of new Set([d.doorId, d.roomId])) {
    const g = DOOR_GATES.get(id);
    if (!g) continue;
    // Each `if` lists block clauses ANDed: the door is open when any one of them is false.
    for (const anyOf of g.all) if (!anyOf.some((r) => r.money || reqOk(st, r))) return false;
  }
  return true;
}
function warpOpen(st, r, wp) {
  if (r.id === 'joe_corner' && wp.warpTo === 'rocket_hideout') return st.flags.has('rocket_poster_opened');
  if (r.id === 'indigo_lobby' && wp.warpTo === 'indigo_league') return st.badges.size >= 8;
  if (r.id === 'pokemon_tower_6f' && wp.warpTo === 'pokemon_tower_7f') return st.flags.has('marowak_calmed') || st.flags.has('fuji_saved');
  const e4 = E4_GATES[r.id];
  if (e4 && wp.warpTo === e4.target) return st.trainers.has(e4.boss);
  return true;
}

// ---------------------------------------------------------------------------------------------
// BFS
// ---------------------------------------------------------------------------------------------
function bfs(st) {
  const surf = hasHm(st, 'hm03_surf');
  const cut = hasHm(st, 'hm01_cut');
  const strength = hasHm(st, 'hm04_strength');
  const cardKey = st.items.has('card_key');
  // Overworld blocked tiles for this state.
  const owBlocked = new Uint8Array(OW_N);
  for (let i = 0; i < OW_N; i++) {
    const c = GRID[i];
    owBlocked[i] = WALK_CODE[c] || (surf && c === TC.WATER) || (cut && c === TC.CUT_TREE) ? 0 : 1;
  }
  for (const { gate, tiles } of gateTiles) if (!flagOrConditionOpen(st, gate.flagOrCondition)) for (const t of tiles) owBlocked[t] = 1;
  for (const { st: s, tiles } of snorlaxTiles) if (!st.statics.has(s.id)) for (const t of tiles) owBlocked[t] = 1;
  const roomBlocked = (r, layer, i) => {
    const t = r.tiles[i];
    if (BASE_SOLID.has(t)) return true;
    if (t === TILE.WATER) return !surf;
    if (t === TILE.GATE_A) return r.id === 'vermilion_gym' ? false : !layer;
    if (t === TILE.GATE_B) return Boolean(layer);
    if (t === TILE.CARD_DOOR) return !cardKey;
    if (t === TILE.CUT_BUSH) return !cut;
    if (r.strengthTiles.has(i)) return !strength;
    return false;
  };
  const seen = new Uint8Array(NODES);
  const parent = TRACE ? new Int32Array(NODES).fill(-1) : null;
  let cur = -1;
  const doorsUsed = new Set();
  const queue = new Int32Array(NODES);
  let qt = 0;
  const push = (v) => {
    if (v >= 0 && !seen[v]) {
      seen[v] = 1;
      if (parent) parent[v] = cur;
      queue[qt++] = v;
    }
  };
  const snapRoom = (r, layer, x, y) => {
    let best = -1;
    let bd = Infinity;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= r.w || ny >= r.h || roomBlocked(r, layer, ny * r.w + nx)) continue;
        const d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          best = ny * r.w + nx;
        }
      }
    }
    return best;
  };
  const arrive = (toId, spawn, fromRoom, fromLayer) => {
    const r = ROOM.get(toId);
    if (!r) return;
    let pt = null;
    if (spawn && typeof spawn === 'object') pt = { x: spawn.tx, y: spawn.ty };
    else {
      const key = spawn || 'default';
      const sp = r.spec.spawns?.[key] || r.spec.spawns?.[SPAWN_ALIASES[toId]?.[key]] || r.spec.spawns?.default;
      if (sp) pt = { x: sp.x, y: sp.y };
    }
    if (!pt) return;
    const layers = r.layers === 2 ? (fromRoom?.layers === 2 ? [fromLayer] : [0, 1]) : [0];
    for (const L of layers) {
      const i = snapRoom(r, L, pt.x, pt.y);
      if (i >= 0) push(r.base + L * r.w * r.h + i);
    }
  };
  const landOverworld = (x, z) => {
    const c = G.worldToTile(x, z);
    let best = -1;
    let bd = Infinity;
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = c.tx + dx;
        const tz = c.tz + dz;
        if (tx < 0 || tz < 0 || tx >= OW_W || tz >= OW_H || owBlocked[tz * OW_W + tx]) continue;
        const d = dx * dx + dz * dz;
        if (d < bd) {
          bd = d;
          best = tz * OW_W + tx;
        }
      }
    }
    push(best);
  };
  const exitTo = (r, layer, exitId) => {
    const hub = HUB_EXITS.get(`${r.id}|${exitId}`);
    if (hub) arrive(hub.toRoom, hub.spawnKey, r, layer);
    const d = doorById.get(exitId) || DOORS.find((x) => x.roomId === exitId);
    if (d && Number.isFinite(d.exitX)) landOverworld(d.exitX, d.exitZ);
  };
  // Start: new game in bedroom_2f.
  arrive('bedroom_2f', 'default', null, 0);
  for (let qh = 0; qh < qt; qh++) {
    const v = queue[qh];
    cur = v;
    if (v < OW_N) {
      const cx = v % OW_W;
      const cz = (v / OW_W) | 0;
      for (const [dx, dz] of DIRS4) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= OW_W || nz >= OW_H) continue;
        const ni = nz * OW_W + nx;
        if (!owBlocked[ni]) {
          push(ni);
          continue;
        }
        const code = GRID[ni];
        let lx = -1;
        let lz = -1;
        if (code === TC.LEDGE_DOWN && dz === 1) [lx, lz] = [cx, cz + 2];
        else if (code === TC.LEDGE_LEFT && dx === -1) [lx, lz] = [cx - 2, cz];
        else if (code === TC.LEDGE_RIGHT && dx === 1) [lx, lz] = [cx + 2, cz];
        if (lx >= 0 && lz >= 0 && lx < OW_W && lz < OW_H && !owBlocked[lz * OW_W + lx]) push(lz * OW_W + lx);
      }
      for (const d of doorsNear.get(v) || []) {
        if (!doorOpen(st, d)) continue;
        doorsUsed.add(d.doorId);
        const red = REDIRECTS.find((x) => x.room === d.roomId && x.door === d.doorId);
        const roomId = red ? red.to : d.roomId;
        const r = ROOM.get(roomId);
        if (!r) continue;
        let key = 'default';
        if (red) key = red.spawn;
        else if (r.spec.spawns?.[d.doorId] || SPAWN_ALIASES[roomId]?.[d.doorId]) key = d.doorId;
        arrive(roomId, key, null, 0);
      }
      continue;
    }
    const r = roomOfNode(v);
    const off = v - r.base;
    const n = r.w * r.h;
    const layer = (off / n) | 0;
    const i = off % n;
    const x = i % r.w;
    const y = (i / r.w) | 0;
    const node = (j, L = layer) => r.base + L * n + j;
    const dir = SPIN_DIR[r.tiles[i]];
    let slid = false;
    if (dir) {
      let sx = x;
      let sy = y;
      for (let step = 0; step < 30; step++) {
        const nx = sx + dir[0];
        const ny = sy + dir[1];
        if (nx < 0 || ny < 0 || nx >= r.w || ny >= r.h || roomBlocked(r, layer, ny * r.w + nx)) break;
        sx = nx;
        sy = ny;
        if (SPIN_STOPS.has(r.tiles[ny * r.w + nx])) break;
      }
      if (sx !== x || sy !== y) {
        push(node(sy * r.w + sx));
        slid = true;
      }
    }
    if (!slid) {
      for (const [dx, dy] of DIRS4) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= r.w || ny >= r.h) continue;
        const j = ny * r.w + nx;
        if (!roomBlocked(r, layer, j)) push(node(j));
      }
    }
    for (const wp of r.warpAt.get(i) || []) {
      if (!warpOpen(st, r, wp)) continue;
      if (wp.kind === 'pad' && r.teleportFrom.has(wp.idx)) {
        const tp = r.teleportFrom.get(wp.idx);
        const j = snapRoom(r, layer, tp.destX, tp.destY);
        if (j >= 0) push(node(j));
      } else if (wp.exitToOverworld) exitTo(r, layer, wp.exitToOverworld);
      else if (wp.warpTo) arrive(wp.warpTo, wp.spawnKey, r, layer);
    }
    if (r.elevator && (!r.elevator.needsLiftKey || st.items.has('lift_key'))) {
      for (const fl of r.elevator.floors) {
        const ew = ROOM.get(fl)?.spec.warps.find((q) => q.isElevatorTrigger);
        arrive(fl, ew ? `warp_${ew.idx}` : 'default', r, layer);
      }
    }
    if (r.switchTiles && r.switchTiles.some(([sx, sy]) => Math.hypot(sx - x, sy - y) <= SWITCH_REACH + 1e-9)) {
      const j = snapRoom(r, layer ^ 1, x, y);
      if (j >= 0) push(node(j, layer ^ 1));
    }
  }
  return { seen, doorsUsed, parent };
}

// ---------------------------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------------------------
const EVENTS = [];
const R_TALK = 2.2; // tiles (interact radius 2.4–2.7 world units / 1.25)
const R_ITEM = 1.2;
const owLoc = (x, z, r = 2) => {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const c = G.worldToTile(x, z);
  return { kind: 'ow', tx: c.tx, tz: c.tz, r: r * 1.25 / 1.4 };
};
const roomTileLoc = (room, tx, ty, r = R_TALK) => (ROOM.has(room) ? { kind: 'tile', room, tx, ty, r } : null);
const roomLoc = (room) => (ROOM.has(room) ? { kind: 'room', room } : null);
const isKeyItem = (id) => ITEMS[id]?.category === 'key';
function addEvent(e) {
  if (!e.loc) {
    report('warn', 'path.no-location', e.id, `event has no resolvable location (${e.label})`);
    return;
  }
  EVENTS.push(e);
}
function interiorTrainerLoc(t) {
  const room = t.interiorId;
  const placed = PLACED.get(t.id);
  if (!ROOM.has(room) && !placed) return null;
  // The room builder's placement wins over data interiorId (e.g. hideout_giovanni: data says
  // 'rocket_hideout', builder places him on rocket_hideout_b4f).
  if (placed && ROOM.has(placed.room)) return roomTileLoc(placed.room, placed.tx, placed.ty);
  const r = ROOM.get(room);
  if (r.kind === 'interior' && ED.mapRoomTrainersToObjectEvents) {
    const obj = ED.mapRoomTrainersToObjectEvents(room, r.spec).assignments.get(t.id);
    if (obj) return roomTileLoc(room, obj.x, obj.y);
  }
  const at = (AT.POKERED_ALL_INTERIOR_TRAINERS[room] || []).find((x) => x.id === t.id);
  if (at) return roomTileLoc(room, at.tx, at.ty);
  return roomLoc(room);
}

// Starter (Prof. Joe's lab), Oak's Parcel — code rules asserted above.
addEvent({ id: 'starter', label: 'Choose a starter', loc: roomLoc('prof_lab'), req: null, grant: { starter: true } });
addEvent({ id: 'oaks_parcel', label: "Collect Oak's Parcel", loc: { kind: 'door', doorId: PARCEL_SHOP }, req: { starter: true }, grant: { flags: ['got_oaks_parcel'], items: ['oaks_parcel'] } });
addEvent({ id: 'deliver_parcel', label: "Deliver Oak's Parcel", loc: roomLoc('prof_lab'), req: { flags: ['got_oaks_parcel'] }, grant: { flags: ['delivered_oaks_parcel'] } });

// Trainers that matter for progression.
const TR_LIST = T.TRAINER_LIST || Object.values(T.TRAINERS);
const REFERENCED_TRAINERS = new Set(['corner_poster_grunt', 'silph_giovanni', ...Object.values(E4_GATES).map((g) => g.boss)]);
for (const g of DOOR_GATES.values()) for (const any of g.all) for (const r of any) for (const t of r.trainers || []) REFERENCED_TRAINERS.add(t);
for (const t of TR_LIST) {
  const key = (t.isGymLeader && t.badgeId) || t.isEliteFour || t.isChampion || t.giftKeyItemId || t.storyFlag || REFERENCED_TRAINERS.has(t.id);
  if (!key) continue;
  const loc = t.interiorId ? interiorTrainerLoc(t) : owLoc(t.x ?? t.pos?.x, t.z ?? t.pos?.z);
  const req = {};
  if (t.requiresBadges) req.badgeCount = t.requiresBadges;
  if (t.requiresStoryFlag) req.flags = [t.requiresStoryFlag];
  const grant = { trainers: [t.id] };
  if (t.isGymLeader && t.badgeId) grant.badges = [t.badgeId];
  if (t.giftKeyItemId) grant.items = [t.giftKeyItemId];
  if (t.storyFlag) grant.flags = [t.storyFlag];
  if (t.isChampion) grant.hof = true;
  if (t.id === 'corner_poster_grunt') grant.flags = [...(grant.flags || []), 'rocket_poster_opened'];
  if (t.id === 'silph_giovanni') grant.flags = [...(grant.flags || []), 'silph_saved'];
  addEvent({ id: `trainer:${t.id}`, label: `Beat ${t.name}${t.badgeId ? ` (${t.badgeId})` : ''}`, loc, req: Object.keys(req).length ? req : null, grant });
}

// Story NPCs with a reward or a requirement (STORY_NPCS data; handled by flows/interactions).
for (const s of T.STORY_NPCS) {
  const reward = s.giftKeyItemId || s.giftItemId || s.giftSpeciesId;
  const requires = s.requiresKeyItemId || s.requiresBadgeId || s.requiresBadges || s.requiresHallOfFame;
  if (!reward && !(requires && s.storyFlag)) continue; // unlock-condition NPCs (guards) are gates, not events
  let loc;
  if (s.interiorId) {
    const placed = PLACED.get(s.id);
    loc = placed && ROOM.has(placed.room) ? roomTileLoc(placed.room, placed.tx, placed.ty) : roomLoc(s.interiorId);
  } else loc = owLoc(s.x ?? s.pos?.x, s.z ?? s.pos?.z);
  const req = {};
  if (s.requiresKeyItemId) req.items = [s.requiresKeyItemId];
  if (s.requiresBadgeId) req.badges = [s.requiresBadgeId];
  if (s.requiresBadges) req.badgeCount = s.requiresBadges;
  if (s.requiresHallOfFame) req.hof = true;
  if (s.id === 'silph_president') req.trainers = ['silph_giovanni']; // asserted (storyEvents)
  const grant = {};
  if (s.storyFlag) grant.flags = [s.storyFlag];
  if (s.giftKeyItemId) grant.items = [s.giftKeyItemId];
  if (s.id === 'silph_president') grant.flags = [...(grant.flags || []), 'silph_saved'];
  if (s.id === 'mr_fuji_joe') grant.flags = [...(grant.flags || []), 'has_poke_flute'];
  addEvent({ id: `npc:${s.id}`, label: `${s.name}${s.giftKeyItemId ? ` -> ${s.giftKeyItemId}` : ''}`, loc, req: Object.keys(req).length ? req : null, grant, assumed: s.requiresPokedexCaught ? `Joedex ${s.requiresPokedexCaught} caught` : null });
}

// Key items lying around (rooms, overworld orbs, hidden).
for (const r of ROOM_LIST) {
  for (const it of r.spec.items || []) {
    if (!isKeyItem(it.itemId)) continue;
    addEvent({ id: `item:${it.id}`, label: `Pick up ${it.itemId}`, loc: roomTileLoc(r.id, it.x, it.y, R_ITEM), req: null, grant: { items: [it.itemId] } });
  }
}
for (const list of [T.ITEM_ORBS, X.POKERED_EXTRA_ITEM_ORBS, T.HIDDEN_ITEMS, X.POKERED_EXTRA_HIDDEN_ITEMS]) {
  for (const o of list || []) {
    if (!isKeyItem(o.itemId)) continue;
    const loc = o.interiorId ? roomLoc(o.interiorId) : owLoc(o.x ?? o.pos?.x, o.z ?? o.pos?.z, 1.5);
    addEvent({ id: `item:${o.id}`, label: `Pick up ${o.itemId}`, loc, req: null, grant: { items: [o.itemId] } });
  }
}
for (const [room, raw] of Object.entries(X.POKERED_INTERIOR_HIDDEN_ITEMS || {})) {
  for (const h of Array.isArray(raw) ? raw : [raw]) {
    if (!h || !isKeyItem(h.itemId)) continue;
    const loc = Number.isFinite(h.tx ?? h.x) ? roomTileLoc(room, h.tx ?? h.x, h.ty ?? h.y, R_ITEM) : roomLoc(room);
    addEvent({ id: `item:${h.id}`, label: `Find hidden ${h.itemId}`, loc, req: null, grant: { items: [h.itemId] } });
  }
}

// Shop items that a rule above accepts (Joe Doll for the Tower Marowak): bought in the mart room.
for (const [shopKey, inv] of Object.entries(TR.POKERED_MART_INVENTORIES)) {
  if (!inv.itemIds?.includes('poke_doll')) continue;
  const room = ROOM.has(shopKey) ? shopKey : ROOM_LIST.map((r) => r.id).find((id) => shopKey.startsWith(`${id}_`));
  addEvent({ id: `buy:poke_doll@${shopKey}`, label: 'Buy a Joe Doll', loc: room ? roomLoc(room) : null, req: null, grant: { items: ['poke_doll'] } });
}

// Tower Marowak (needs the Silph Scope; ghost stands next to the 6F stairs) and Snorlax.
{
  const r6 = ROOM.get('pokemon_tower_6f');
  const stair = r6?.spec.warps.find((w) => w.warpTo === 'pokemon_tower_7f');
  addEvent({ id: 'tower_marowak', label: 'Calm the Tower Marowak', loc: stair ? roomTileLoc('pokemon_tower_6f', stair.x - 1, stair.y, 2.3 / S + 0.5) : null, req: { anyOf: [{ items: ['silph_scope'] }, { items: ['poke_doll'] }] }, grant: { flags: ['marowak_calmed', 'tower_marowak_calmed'] } });
}
for (const { st: s, tile } of snorlaxTiles) {
  addEvent({ id: `snorlax:${s.id}`, label: `Wake ${s.id}`, loc: { kind: 'ow', tx: tile.tx, tz: tile.tz, r: 2.5 }, req: { items: ['poke_flute'] }, grant: { statics: [s.id] } });
}

// ---------------------------------------------------------------------------------------------
// Solve
// ---------------------------------------------------------------------------------------------
function located(e, res) {
  const { seen, doorsUsed } = res;
  const L = e.loc;
  if (L.kind === 'door') return doorsUsed.has(L.doorId);
  if (L.kind === 'ow') {
    const rr = Math.ceil(L.r);
    for (let dz = -rr; dz <= rr; dz++) {
      for (let dx = -rr; dx <= rr; dx++) {
        if (dx * dx + dz * dz > L.r * L.r) continue;
        const tx = L.tx + dx;
        const tz = L.tz + dz;
        if (tx >= 0 && tz >= 0 && tx < OW_W && tz < OW_H && seen[tz * OW_W + tx]) return true;
      }
    }
    return false;
  }
  const r = ROOM.get(L.room);
  const n = r.w * r.h;
  for (let layer = 0; layer < r.layers; layer++) {
    const b = r.base + layer * n;
    if (L.kind === 'room') {
      for (let i = 0; i < n; i++) if (seen[b + i]) return true;
      continue;
    }
    const rr = Math.ceil(L.r);
    for (let dy = -rr; dy <= rr; dy++) {
      for (let dx = -rr; dx <= rr; dx++) {
        if (dx * dx + dy * dy > L.r * L.r) continue;
        const x = L.tx + dx;
        const y = L.ty + dy;
        if (x >= 0 && y >= 0 && x < r.w && y < r.h && seen[b + y * r.w + x]) return true;
      }
    }
  }
  return false;
}
function apply(st, g) {
  for (const i of g.items || []) st.items.add(i);
  for (const b of g.badges || []) st.badges.add(b);
  for (const f of g.flags || []) st.flags.add(f);
  for (const t of g.trainers || []) st.trainers.add(t);
  for (const s of g.statics || []) st.statics.add(s);
  if (g.hof) st.hof = true;
  if (g.starter) st.starter = true;
}
const locName = (L) => {
  if (L.kind === 'door') return `door ${L.doorId}`;
  if (L.kind === 'ow') {
    const m = G.POKERED_MAP_RECTS.find((q) => L.tx >= q.tx && L.tx < q.tx + q.w && L.tz >= q.tz && L.tz < q.tz + q.h);
    return m ? m.name : `overworld (${L.tx},${L.tz})`;
  }
  return L.kind === 'room' ? `~${L.room}` : `${L.room} (${L.tx},${L.ty})`;
};

const st = newState();
const done = new Map(); // event id -> wave
const waves = [];
let res = null;
for (let wave = 1; wave < 200; wave++) {
  res = bfs(st);
  if (TRACE && ROOM.has(TRACE)) {
    const r = ROOM.get(TRACE);
    let v = -1;
    for (let k = r.base; k < r.base + r.layers * r.w * r.h; k++) if (res.seen[k]) { v = k; break; }
    const hops = [];
    for (let u = v; u >= 0; u = res.parent[u]) {
      const name = u < OW_N ? (G.POKERED_MAP_RECTS.find((q) => { const tx = u % OW_W; const tz = (u / OW_W) | 0; return tx >= q.tx && tx < q.tx + q.w && tz >= q.tz && tz < q.tz + q.h; })?.name || 'overworld') : roomOfNode(u).id;
      if (hops[hops.length - 1] !== name) hops.push(name);
    }
    console.log(`trace wave ${wave}: ${v < 0 ? 'not reached' : hops.reverse().join(' > ')}`);
    if (v >= 0 && VERBOSE) {
      for (let y = 0; y < r.h; y++) {
        let row = '';
        for (let x = 0; x < r.w; x++) {
          const k = y * r.w + x;
          const t = r.tiles[k];
          row += res.seen[r.base + k] || (r.layers === 2 && res.seen[r.base + r.w * r.h + k]) ? '*' : '.#?.......<>^vS..p'[t] || String.fromCharCode(64 + t);
        }
        console.log(`  ${row}`);
      }
    }
  }
  const now = EVENTS.filter((e) => !done.has(e.id) && reqOk(st, e.req) && located(e, res));
  if (!now.length) break;
  for (const e of now) {
    done.set(e.id, wave);
    apply(st, e.grant);
  }
  waves.push(now);
}

// ---------------------------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------------------------
const order = [];
waves.forEach((evs, k) => {
  order.push(`wave ${String(k + 1).padStart(2)}: ${evs.map((e) => `${e.label} @ ${locName(e.loc)}${e.assumed ? ` [assumes ${e.assumed}]` : ''}`).join('; ')}`);
});

// Required milestones: all badges, all HMs, Hall of Fame, every world / door / warp gate, Snorlax.
const firstWave = (pred) => {
  for (const [k, evs] of waves.entries()) if (evs.some(pred)) return k + 1;
  return null;
};
const milestones = [];
for (const b of T.BADGE_LIST || Object.values(T.BADGES)) {
  const id = b.id || b;
  const w = firstWave((e) => e.grant.badges?.includes(id));
  milestones.push([`badge ${id}`, w]);
  if (!w) report('error', 'path.badge', id, 'badge can never be earned with the items available in order');
}
for (const hm of Object.keys(HM_REQ)) {
  const w = firstWave((e) => e.grant.items?.includes(hm));
  milestones.push([hm, w]);
  if (!w) report('error', 'path.hm', hm, 'HM can never be obtained');
  else if (!st.badges.has(HM_REQ[hm])) report('error', 'path.hm-badge', hm, `obtained but its field-move badge ${HM_REQ[hm]} is never earned`);
}
{
  const w = firstWave((e) => e.grant.hof);
  milestones.push(['Hall of Fame', w]);
  if (!w) report('error', 'path.hof', 'hall_of_fame', 'the Champion can never be beaten (Hall of Fame unreachable)');
}
// Gate openings: evaluate each gate's condition per wave state (replay).
const replay = [];
{
  const s2 = newState();
  replay.push(newState());
  for (const evs of waves) {
    for (const e of evs) apply(s2, e.grant);
    replay.push({ items: new Set(s2.items), badges: new Set(s2.badges), flags: new Set(s2.flags), trainers: new Set(s2.trainers), statics: new Set(s2.statics), hof: s2.hof, starter: s2.starter });
  }
}
const openWave = (pred) => {
  for (let k = 0; k < replay.length; k++) if (pred(replay[k])) return k;
  return null;
};
for (const { gate } of gateTiles) {
  const w = openWave((s) => flagOrConditionOpen(s, gate.flagOrCondition));
  if (w === null) report('error', 'path.world-gate', gate.id, `world gate (${gate.flagOrCondition}) never opens`);
  else milestones.push([`gate ${gate.id}`, w]);
}
for (const [id, g] of DOOR_GATES) {
  const d = doorById.get(id) || DOORS.find((x) => x.roomId === id);
  if (!d) continue;
  const w = openWave((s) => g.all.every((anyOf) => anyOf.some((r) => r.money || reqOk(s, r))));
  const used = res.doorsUsed.has(d.doorId);
  if (w === null) report('error', 'path.door-gate', id, `door gate never opens (needs ${g.all.map((a) => a.map(describeReq).join(' OR ')).join(' AND ')})`);
  else if (!used) report('error', 'path.door-unreached', id, 'door gate opens but the door is never reached');
  else milestones.push([`door ${id}`, w]);
}
for (const [room, g] of Object.entries(E4_GATES)) {
  const w = openWave((s) => s.trainers.has(g.boss));
  if (w === null) report('error', 'path.warp-gate', `${room}->${g.target}`, `Elite Four gate never opens (beat ${g.boss})`);
}
for (const [id, wpred, label] of [
  ['joe_corner->rocket_hideout', (s) => s.flags.has('rocket_poster_opened'), 'Rocket poster'],
  ['pokemon_tower_6f->pokemon_tower_7f', (s) => s.flags.has('marowak_calmed'), 'Tower Marowak'],
  ['indigo_lobby->indigo_league', (s) => s.badges.size >= 8, '8 badges'],
  ['rocket_hideout_elevator', (s) => s.items.has('lift_key'), 'Lift Key'],
  ['silph_co card doors', (s) => s.items.has('card_key'), 'Card Key'],
]) {
  const w = openWave(wpred);
  if (w === null) report('error', 'path.warp-gate', id, `${label} gate never opens`);
  else milestones.push([id, w]);
}
for (const { st: s } of snorlaxTiles) {
  const w = firstWave((e) => e.grant.statics?.includes(s.id));
  if (!w) report('error', 'path.snorlax', s.id, 'Snorlax can never be woken (Poké Flute or its tile unreachable)');
  else milestones.push([`snorlax ${s.id}`, w]);
}
// Every event that grants a key item, badge or story flag that something else requires must happen.
const requiredItems = new Set();
const requiredFlags = new Set();
for (const e of EVENTS) {
  const walk = (r) => {
    if (!r) return;
    for (const i of r.items || []) requiredItems.add(i);
    for (const f of r.flags || []) requiredFlags.add(f);
    // anyOf alternatives (Silph Scope OR Joe Doll) are not individually required.
  };
  walk(e.req);
}
for (const g of DOOR_GATES.values()) for (const any of g.all) for (const r of any) {
  for (const i of r.items || []) requiredItems.add(i);
  for (const f of r.flags || []) requiredFlags.add(f);
}
for (const { gate } of gateTiles) {
  const c = gate.flagOrCondition || '';
  if (c.startsWith('keyItem:')) requiredItems.add(c.slice(8));
  else if (c && !/^(hasStarter|hallOfFame|badges>=\d+)$/.test(c) && !c.endsWith('_badge')) requiredFlags.add(c);
}
for (const i of requiredItems) if (!st.items.has(i)) report('error', 'path.key-item', i, 'required key item is never obtained');
for (const f of requiredFlags) if (!st.flags.has(f)) report('error', 'path.flag', f, 'required story flag is never set');
for (const e of EVENTS) {
  if (done.has(e.id)) continue;
  const why = !reqOk(st, e.req) ? `needs ${describeReq(e.req)}` : `location ${locName(e.loc)} never reached`;
  const g = e.grant;
  const story = g.badges || g.hof || g.statics || g.flags || g.items?.some((i) => isKeyItem(i));
  // A second source of an item that is obtained elsewhere is not a progression failure, but still worth fixing.
  const duplicate = !g.badges && !g.hof && !g.statics && !g.flags && g.items?.every((i) => st.items.has(i));
  // Item balls must always be reachable, even when the item also has another source.
  if (duplicate) report(e.id.startsWith('item:') ? 'error' : 'warn', 'path.duplicate-source-unreached', e.id, `${e.label}: ${why} (item obtained elsewhere)`);
  else report(story ? 'error' : 'warn', 'path.event-unreached', e.id, `${e.label}: ${why}`);
}
// With everything obtained, every item ball placed in a room must be reachable (e.g. Mansion B1F
// Secret Key / TM22 behind the second statue switch, Rocket Hideout items behind the spinner mazes).
{
  const finalRes = bfs(st);
  let itemCount = 0;
  for (const r of ROOM_LIST) {
    for (const it of r.spec.items || []) {
      itemCount++;
      if (isKeyItem(it.itemId)) continue; // already an event above
      const loc = roomTileLoc(r.id, it.x, it.y, R_ITEM);
      if (!located({ loc }, finalRes)) report('error', 'path.item-unreached', it.id, `${it.itemId} at ${r.id} (${it.x},${it.y}) can never be reached`);
    }
  }
  infos.push(`${itemCount} room item balls checked for reachability in the final state`);
}

for (const [check, ids] of Object.entries(ALLOW)) {
  for (const id of Object.keys(ids)) if (!allowUsed.has(`${check}\u0000${id}`)) warnings.push(`[allowlist.unused] ${check}/${id}: allowlist entry matched nothing (stale?)`);
}
infos.push(`${EVENTS.length} events (${EVENTS.filter((e) => e.loc.kind === 'room').length} room-level), ${ROOM_LIST.length} rooms, ${DOORS.length} doors, ${DOOR_GATES.size} door gates, ${gateTiles.length} world gates, ${NODES.toLocaleString()} nodes; ${waves.length} waves`);
infos.push(`final state: ${st.badges.size} badges, ${[...st.items].filter((i) => /^hm0/.test(i)).length} HMs, Hall of Fame ${st.hof}; ${done.size}/${EVENTS.length} events`);

console.log('verify-critical-path report');
console.log('='.repeat(72));
for (const m of infos) console.log(`   i ${m}`);
console.log('   order found (~ = room-level location):');
for (const o of order) console.log(`     ${o}`);
console.log(`   milestones (wave first available): ${milestones.sort((a, b) => (a[1] ?? 1e9) - (b[1] ?? 1e9)).map(([k, w]) => `${k}@${w ?? '-'}`).join(', ')}`);
for (const m of errors) console.log(`   ERROR ${m}`);
for (const m of warnings) console.log(`   warn  ${m}`);
for (const m of allowed) console.log(`   allow ${m}`);
console.log('='.repeat(72));
console.log(`${errors.length ? 'FAILED' : 'PASSED'}: ${errors.length} error(s), ${warnings.length} warning(s), ${allowed.length} allowlisted — ${((Date.now() - t0) / 1000).toFixed(2)}s`);
process.exit(errors.length ? 1 : 0);
