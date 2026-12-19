#!/usr/bin/env node
/**
 * verify-reachability.mjs — softlock checker for every tile-grid room (interiors, dungeons, parity maps).
 *
 *   npm run validate:reachability      (node scripts/verify-reachability.mjs [--verbose])
 *
 * MODEL
 *   One global directed graph per scenario. A node is (room, tile, roomState):
 *     - tile moves: 4-neighbour steps between tiles that are not blocked in roomState;
 *     - spin tiles (SPIN_*): stepping on one forces the InteriorManager slide (stop at a solid tile, a
 *       SPIN_STOP or the next arrow); the only edge out of such a tile is the slide destination;
 *     - warps: an active warp tile adds an edge to its destination (warpTo + spawn key / {tx,ty},
 *       Saffron teleport pads, elevator panels -> every floor of the picker), or to OVERWORLD
 *       (exitToOverworld and parity hub exits). Landing on a tile that is blocked in the arrival state
 *       is snapped to the nearest open tile (collision push-out);
 *     - in-room state changes: the Pokémon Mansion statue switch toggles (from any tile within the
 *       switch's interact radius) and Strength boulder pushes (start -> fixed destination, one-way).
 *   roomState = Mansion switch bit (global flag: carried across Mansion floors, either value when
 *   entering a Mansion floor from outside) x pushed-boulder subset (Strength scenario only; arrival
 *   with none or all pushed) x "free" bits that another room controls (Seafoam B4F current in
 *   ALL_ON: arrive with it either running or stopped).
 *
 * SCENARIOS
 *   ALL_OFF — no Surf/Strength/Cut, no story flags (card doors closed, VR rock gates closed, quiz gates
 *             closed, Vermilion gate closed, tower 6F->7F stairs and Game Corner poster inactive,
 *             E4 doors closed, no Lift Key, < 8 badges). Boulders stay at their start tiles.
 *   ALL_ON  — every HM/badge/flag/key item; boulders pushable; VR gates open iff a boulder on that
 *             floor was pushed (that is the flag's only writer); Seafoam B4F current free.
 *
 * SEMANTICS (what counts as a failure)
 *   Start nodes = every overworld door entry (KANTO_DOORS + InteriorManager.enterRoom redirects) and
 *   every room main.js enters directly, in every allowed arrival state. A node is REACHABLE if it can
 *   be reached from a start node; it is SAFE if it can reach OVERWORLD (switch toggles/pushes allowed
 *   along the way). FAILURE = reachable but not safe, i.e. the player can get somewhere (in some
 *   switch/boulder/flag state) from which no sequence of moves, switch presses and pushes ever leads
 *   back outside. Walkable tiles that are never reachable are only reported as info.
 *
 *   Pokémon Mansion: the switch is persisted (story flag 'mansion_switch_on' written by
 *   toggleMansionSwitch and restored in syncState). Some floors (e.g. 2F) have pockets that are only
 *   enterable with the switch ON and are sealed with it OFF; with a persisted switch those pockets are
 *   fine (you can always press the switch again / reload in the same state). The script asserts the
 *   persistence is still present in src/world/interiors.js; if it is removed, a "reload resets the
 *   switch to OFF" edge is added and those pockets become failures.
 *
 * NOT MODELLED (documented gaps): NPC/trainer bodies and other dynamic colliders that are not tile
 *   based (they are static within a visit, so they cannot create a one-way trap by themselves);
 *   walking across a warp tile without triggering it (allowed here, like the arrival anti-bounce lock);
 *   Prof. Oak's lab exit block before you own a starter; the 8-badge Indigo gate is treated as a
 *   closed warp in ALL_OFF. Escape Rope / Fly are deliberately NOT exits: they are consumable or
 *   progression-gated rescues, so a room that needs them to leave is still reported.
 *
 * SELF-TEST: `node scripts/verify-reachability.mjs --assume-switch-not-persisted` must FAIL with the
 *   Pokémon Mansion 2F pocket (67 tiles sealed with the switch OFF) — the bug this script was built for —
 *   and the B1F north-west pocket behind the second statue switch.
 *
 * Exceptions: scripts/validation-allowlist.json -> "verify-reachability" -> check -> id -> reason.
 * Exit code: 0 = no failures, 1 = failures.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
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

const ALLOW_PATH = path.join(ROOT, 'scripts', 'validation-allowlist.json');
const ALLOW = existsSync(ALLOW_PATH) ? JSON.parse(readFileSync(ALLOW_PATH, 'utf8'))['verify-reachability'] || {} : {};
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

// ---------------------------------------------------------------------------------------------
// Source extractors (keep this script in sync with the runtime rules instead of copying them)
// ---------------------------------------------------------------------------------------------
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
function extractLiteral(text, re, label) {
  const m = re.exec(text);
  if (!m) throw new Error(`extractor: ${label} not found`);
  return new Function(`return (${sliceBalanced(text, m.index + m[0].length)});`)();
}
function need(cond, label) {
  if (!cond) throw new Error(`extractor: ${label} not found — update scripts/verify-reachability.mjs`);
}

const interiorsSrc = readSrcWithModules('world/interiors.js');
const dungeonSrc = readSrcWithModules('world/dungeonBuilder.js');
const interiorBuilderSrc = readSrcWithModules('world/pokeredInteriorBuilder.js');
const mainSrc = readGameFlowSrc();

const [I, D, P, K] = await Promise.all([
  imp('data/pokeredInteriorData.js'),
  imp('data/pokeredDungeonData.js'),
  imp('data/pokeredParityData.js'),
  imp('data/kantoMapData.js'),
]);
const TILE = I.INTERIOR_TILES;

// Always-solid tiles (InteriorManager._isDungeonTileSolid first branch).
const solidM = /_isDungeonTileSolid\(t, room = null\) \{([\s\S]*?)return true;/.exec(interiorsSrc);
need(solidM, '_isDungeonTileSolid');
const BASE_SOLID = new Set([...solidM[1].matchAll(/INTERIOR_TILES\.([A-Z_]+)/g)].map((m) => TILE[m[1]]));
// Conditional branches we model must still exist with the same meaning.
need(/INTERIOR_TILES\.WATER\) \{\s*return !\(this\._hasKeyItem\('hm03_surf'\)/.test(interiorsSrc), 'WATER/surf rule');
need(/GATE_A\) \{\s*return room\?\.id === 'vermilion_gym' \? !this\._vermilionSolved : !this\._mansionSwitchState;/.test(interiorsSrc), 'GATE_A rule');
need(/GATE_B\) return Boolean\(this\._mansionSwitchState\);/.test(interiorsSrc), 'GATE_B rule');
need(/CARD_DOOR\) \{\s*return !\(this\._silphCardDoorOpen/.test(interiorsSrc), 'CARD_DOOR rule');

const MANSION_SWITCH_TILES = extractLiteral(dungeonSrc, /const MANSION_SWITCH_TILES\s*=\s*/, 'MANSION_SWITCH_TILES');
const VICTORY_ROAD_PUZZLES = extractLiteral(dungeonSrc, /const VICTORY_ROAD_PUZZLES\s*=\s*/, 'VICTORY_ROAD_PUZZLES');
const SEAFOAM_B4F_CURRENT = extractLiteral(dungeonSrc, /const SEAFOAM_B4F_CURRENT\s*=\s*/, 'SEAFOAM_B4F_CURRENT');
const SEAFOAM_BOULDER_DROPS = extractLiteral(dungeonSrc, /const SEAFOAM_BOULDER_DROPS\s*=\s*/, 'SEAFOAM_BOULDER_DROPS');
const E4_GATES = extractLiteral(interiorBuilderSrc, /const e4NorthWarpGate\s*=\s*/, 'e4NorthWarpGate');
need(/flagName = `victory_road_\$\{cfg\.key\}_switch`/.test(dungeonSrc), 'VR switch flag');
need(/stair7f\.checkActive = \(\) => interiors\.isTowerMarowakCalmed\(\)/.test(dungeonSrc), 'tower 6F stair gate');
need(/roomId === 'joe_corner' && w\.warpTo === 'rocket_hideout'/.test(interiorBuilderSrc), 'rocket poster warp gate');
need(/roomId === 'indigo_lobby' && w\.warpTo === 'indigo_league'\) \{\s*warpObj\.requiresBadges = 8/.test(interiorBuilderSrc), 'indigo badge gate');
need(/complex === 'rocket_hideout' && !this\._hasKeyItem\('lift_key'\)/.test(interiorsSrc), 'lift key gate');
// Mansion switch entity interact radius (tiles) and boulder interact radius.
const swR = /kind: 'mansion_switch',[\s\S]{0,80}interactRadius: ([\d.]+)/.exec(dungeonSrc);
need(swR, 'mansion switch interactRadius');
const bR = /kind: 'strength_boulder',[\s\S]{0,300}interactRadius: ([\d.]+)/.exec(interiorsSrc);
need(bR, 'strength boulder interactRadius');
const TILE_SIZE = 1.25; // DUNGEON_TILE_SIZE (interiors use the same grid size)
need(/export const DUNGEON_TILE_SIZE = 1\.25;/.test(dungeonSrc), 'DUNGEON_TILE_SIZE');
const SWITCH_REACH = Number(swR[1]) / TILE_SIZE; // in tiles, centre to centre
const BOULDER_REACH = Number(bR[1]) / TILE_SIZE;
// Switch persistence (see header).
// `--assume-switch-not-persisted` is a self-test: it must reproduce the known Mansion 2F pocket softlock.
const SWITCH_PERSISTED =
  !process.argv.includes('--assume-switch-not-persisted') &&
  /toggleMansionSwitch\(\) \{[\s\S]{0,200}_setStoryFlag\('mansion_switch_on'/.test(interiorsSrc) &&
  /storyFlags\.has\('mansion_switch_on'\)/.test(interiorsSrc);
// Elevator floors per complex.
const pickerBody = /_openElevatorPicker\(complex\) \{([\s\S]*?)const grid/.exec(interiorsSrc)?.[1];
need(pickerBody, '_openElevatorPicker floors');
const floorArrays = [...pickerBody.matchAll(/\[\s*(\{ label[\s\S]*?)\]/g)].map((m) => [...m[1].matchAll(/roomId: '([a-z0-9_]+)'/g)].map((x) => x[1]));
need(floorArrays.length === 3, 'three elevator floor lists');
const ELEVATORS = {
  rocket_hideout_elevator: { floors: floorArrays[0], needsLiftKey: true },
  celadon_dept_elevator: { floors: floorArrays[1], needsLiftKey: false },
  silph_co_elevator: { floors: floorArrays[2], needsLiftKey: false },
};
// enterRoom() door redirects and direct main.js entries.
const REDIRECTS = [...interiorsSrc.matchAll(/roomId === '([a-z0-9_]+)' && returnDoorId === '([a-z0-9_]+)'\) \{\s*roomId = '([a-z0-9_]+)';\s*spawnKeyOrPos = '([a-z0-9_]+)'/g)].map((m) => ({ room: m[1], door: m[2], to: m[3], spawn: m[4] }));
need(REDIRECTS.length, 'enterRoom redirects');
const MAIN_ENTRIES = [...new Set([...mainSrc.matchAll(/enterInterior\(\s*'([a-z0-9_]+)',\s*'default'/g)].map((m) => m[1]))];
const SPAWN_ALIASES = {};
for (const m of interiorBuilderSrc.matchAll(/roomId === '([a-z0-9_]+)' && spawns\.([a-z0-9_]+)\) spawns\.([a-z0-9_]+) =/g)) (SPAWN_ALIASES[m[1]] ||= {})[m[3]] = m[2];
// Interior boulder push destination uses the interior builder's solid-fixture list.
const fixM = /function isSolidFixture\(t\) \{([\s\S]*?)\n\}/.exec(interiorBuilderSrc);
need(fixM, 'isSolidFixture');
const INTERIOR_FIXTURE_SOLID = new Set([...fixM[1].matchAll(/INTERIOR_TILES\.([A-Z_]+)/g)].map((m) => TILE[m[1]]));
const DUNGEON_PUSH_BLOCK = new Set([TILE.VOID, TILE.WALL, TILE.PROP, TILE.WATER, TILE.CARD_DOOR]); // dungeonBuilder isWalkableBase
need(
  /if \(occupied\?\.has\(`\$\{nx\},\$\{ny\}`\)\) continue;/.test(dungeonSrc) &&
    /if \(!drops\) boulderClaims\.add\(/.test(dungeonSrc) &&
    /: b\.pushTo \|\| findPushDestination\(/.test(dungeonSrc),
  'dungeon boulder push target rules (pushTo / claims)'
);
need(/function isWalkableBase\(t\) \{\s*return \(\s*t !== DUNGEON_TILES\.VOID &&\s*t !== DUNGEON_TILES\.WALL &&\s*t !== DUNGEON_TILES\.PROP &&\s*t !== DUNGEON_TILES\.WATER &&\s*t !== DUNGEON_TILES\.CARD_DOOR/.test(dungeonSrc), 'dungeon isWalkableBase');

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

for (const r of ROOM_LIST) {
  const { spec, tiles, w, h } = r;
  r.hasSwitch = Boolean(MANSION_SWITCH_TILES[r.id]) || (r.id !== 'vermilion_gym' && (tiles.includes(TILE.GATE_A) || tiles.includes(TILE.GATE_B)));
  r.switchTiles = MANSION_SWITCH_TILES[r.id] || null; // [[x, y], ...] — every statue toggles the same state
  if (r.hasSwitch && !r.switchTiles) report('error', 'reach.switch-missing', r.id, 'room has GATE_A/GATE_B tiles but no Mansion switch statue (gates can never be toggled here)');
  // Boulders and their fixed push destinations (dungeonBuilder: never onto a tile claimed by another
  // boulder's start or an earlier boulder's resting destination).
  const claims = new Set((spec.boulders || []).flatMap((o) => [`${o.x},${o.y}`, ...(o.pushTo ? [`${o.pushTo.x},${o.pushTo.y}`] : [])]));
  r.boulders = (spec.boulders || []).map((b) => {
    let dest;
    let drops;
    if (r.kind === 'interior') {
      dest = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([dx, dy]) => ({ x: b.x + dx, y: b.y + dy })).find((p) => p.x >= 0 && p.y >= 0 && p.x < w && p.y < h && !INTERIOR_FIXTURE_SOLID.has(tiles[p.y * w + p.x])) || { x: b.x, y: b.y + 1 };
      drops = false;
    } else {
      const sf = SEAFOAM_BOULDER_DROPS[b.id];
      if (sf) dest = sf.hole || { x: b.x, y: b.y };
      else if (b.pushTo) dest = { x: b.pushTo.x, y: b.pushTo.y };
      else {
        dest = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: b.x + dx, y: b.y + dy })).find((p) => {
          if (p.x < 0 || p.y < 0 || p.x >= w || p.y >= h || claims.has(`${p.x},${p.y}`)) return false;
          const t = tiles[p.y * w + p.x];
          return t === TILE.HOLE || !DUNGEON_PUSH_BLOCK.has(t);
        }) || { x: b.x + 1, y: b.y };
      }
      drops = Boolean(sf) || tiles[dest.y * w + dest.x] === TILE.HOLE;
      if (!drops) claims.add(`${dest.x},${dest.y}`);
    }
    return { id: b.id, x: b.x, y: b.y, dest, drops };
  });
  r.vr = VICTORY_ROAD_PUZZLES[r.id] || null;
  r.current = r.id === 'seafoam_islands_b4f' ? SEAFOAM_B4F_CURRENT.tiles : null;
  r.elevator = ELEVATORS[r.id] || null;
  r.warpAt = new Map();
  for (const wp of spec.warps || []) {
    const k = wp.y * w + wp.x;
    if (!r.warpAt.has(k)) r.warpAt.set(k, []);
    r.warpAt.get(k).push(wp);
  }
  r.teleportFrom = new Map((spec.teleports || []).map((tp) => [tp.fromWarpIdx, tp]));
}
const HUB_ROOMS = new Set([...(/_resolveParityHubExitWarp\(roomId, exitToOverworld\) \{([\s\S]*?)\n {2}\}/.exec(interiorsSrc)?.[1] || '').matchAll(/roomId === '([a-z0-9_]+)'/g)].map((m) => m[1]));
need(HUB_ROOMS.size, 'parity hub exits');

// ---------------------------------------------------------------------------------------------
// Scenario graph
// ---------------------------------------------------------------------------------------------
const SCENARIOS = {
  ALL_OFF: { surf: false, strength: false, cut: false, flags: false },
  ALL_ON: { surf: true, strength: true, cut: true, flags: true },
};

function runScenario(name, sc) {
  // State layout per room: [switch bit][boulder bits][free bits]
  let total = 0;
  for (const r of ROOM_LIST) {
    r.nb = sc.strength ? r.boulders.length : 0;
    r.freeCurrent = sc.flags && Boolean(r.current); // ALL_ON: B4F current running or stopped (B3F decides)
    r.swBits = r.hasSwitch ? 1 : 0;
    r.nStates = (1 << r.swBits) << r.nb << (r.freeCurrent ? 1 : 0);
    r.base = total;
    total += r.nStates * r.w * r.h;
  }
  const SINK = total;
  const N = total + 1;
  const nodeOf = (r, s, i) => r.base + s * r.w * r.h + i;
  const swOf = (r, s) => (r.swBits ? s & 1 : 0);
  const pushedMask = (r, s) => (s >> r.swBits) & ((1 << r.nb) - 1);
  const currentStopped = (r, s) => (r.freeCurrent ? (s >> (r.swBits + r.nb)) & 1 : sc.flags ? 1 : 0);
  const mkState = (r, sw, pushed, cur) => (r.swBits ? sw : 0) | (pushed << r.swBits) | ((r.freeCurrent ? cur : 0) << (r.swBits + r.nb));

  // Blocked grid per (room, state): tile rules (+ dynamic colliders) and a tile-only grid for spin slides.
  const gridCache = new Map();
  function grids(r, s) {
    const key = r.base + s;
    let g = gridCache.get(key);
    if (g) return g;
    const { tiles, w, h } = r;
    const sw = swOf(r, s);
    const tileSolid = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const t = tiles[i];
      let b = BASE_SOLID.has(t);
      if (t === TILE.WATER) b = !sc.surf;
      else if (t === TILE.GATE_A) b = r.id === 'vermilion_gym' ? !sc.flags : !sw;
      else if (t === TILE.GATE_B) b = Boolean(sw);
      else if (t === TILE.CARD_DOOR) b = !sc.flags;
      tileSolid[i] = b ? 1 : 0;
    }
    const blocked = tileSolid.slice();
    for (let i = 0; i < w * h; i++) {
      if (tiles[i] === TILE.CUT_BUSH && !sc.cut) blocked[i] = 1; // Celadon Gym bushes (_addCutBush colliders)
      if (tiles[i] === TILE.QUIZ_GATE && !sc.flags) blocked[i] = 1; // Cinnabar quiz barriers
    }
    const pushed = pushedMask(r, s);
    let anyPushed = false;
    r.boulders.forEach((b, k) => {
      const isPushed = k < r.nb && (pushed >> k) & 1;
      if (isPushed) anyPushed = true;
      if (!isPushed) blocked[b.y * w + b.x] = 1;
      else if (!b.drops) blocked[b.dest.y * w + b.dest.x] = 1;
    });
    if (r.vr && !(sc.flags && anyPushed)) {
      for (const gt of r.vr.gates) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) blocked[(gt.y + dy) * w + gt.x + dx] = 1;
    }
    if (r.current && !currentStopped(r, s)) for (const c of r.current) blocked[c.y * w + c.x] = 1;
    g = { blocked, tileSolid };
    gridCache.set(key, g);
    return g;
  }
  function snap(r, s, x, y) {
    const { blocked } = grids(r, s);
    let best = null;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= r.w || ny >= r.h || blocked[ny * r.w + nx]) continue;
        const d = dx * dx + dy * dy;
        if (!best || d < best.d) best = { d, i: ny * r.w + nx };
      }
    }
    return best ? best.i : -1;
  }
  const badLandings = new Map();
  /** Arrival nodes for a warp into `room` at spawn key / {tx,ty}, carrying the switch bit when possible. */
  function arrivals(fromRoom, fromState, toId, spawn) {
    const r = ROOM.get(toId);
    if (!r) return [];
    let pt = null;
    if (spawn && typeof spawn === 'object') pt = { x: spawn.tx, y: spawn.ty };
    else {
      const key = spawn || 'default';
      const sp = r.spec.spawns?.[key] || r.spec.spawns?.[SPAWN_ALIASES[toId]?.[key]] || r.spec.spawns?.default;
      if (sp) pt = { x: sp.x, y: sp.y };
    }
    if (!pt) return [];
    const sws = r.hasSwitch ? (fromRoom?.hasSwitch ? [swOf(fromRoom, fromState)] : [0, 1]) : [0];
    const pushes = r.nb ? [0, (1 << r.nb) - 1] : [0];
    const curs = r.freeCurrent ? [0, 1] : [0];
    const out = [];
    for (const sw of sws) for (const p of pushes) for (const c of curs) {
      const s = mkState(r, sw, p, c);
      const i = snap(r, s, pt.x, pt.y);
      if (i < 0) {
        badLandings.set(`${toId}@${pt.x},${pt.y}`, `arrival tile and its surroundings are blocked (state sw=${sw} pushed=${p})`);
        continue;
      }
      out.push(nodeOf(r, s, i));
    }
    return out;
  }
  function warpActive(r, wp) {
    if (r.id === 'joe_corner' && wp.warpTo === 'rocket_hideout') return sc.flags;
    if (r.id === 'indigo_lobby' && wp.warpTo === 'indigo_league') return sc.flags;
    if (r.id === 'pokemon_tower_6f' && wp.warpTo === 'pokemon_tower_7f') return sc.flags;
    const e4 = E4_GATES[r.id];
    if (e4 && wp.warpTo === e4.target) return sc.flags;
    return true;
  }

  // Build edges.
  const src = [];
  const dst = [];
  const edge = (a, b) => {
    src.push(a);
    dst.push(b);
  };
  for (const r of ROOM_LIST) {
    const { w, h, tiles } = r;
    for (let s = 0; s < r.nStates; s++) {
      const { blocked, tileSolid } = grids(r, s);
      const pushed = pushedMask(r, s);
      for (let i = 0; i < w * h; i++) {
        if (blocked[i]) continue;
        const x = i % w;
        const y = (i / w) | 0;
        const me = nodeOf(r, s, i);
        // Spin tile: forced slide (InteriorManager update loop, uses tile solidity only).
        const dir = SPIN_DIR[tiles[i]];
        if (dir) {
          let cx = x;
          let cy = y;
          for (let step = 0; step < 30; step++) {
            const nx = cx + dir[0];
            const ny = cy + dir[1];
            if (nx < 0 || ny < 0 || nx >= w || ny >= h || tileSolid[ny * w + nx]) break;
            cx = nx;
            cy = ny;
            if (SPIN_STOPS.has(tiles[ny * w + nx])) break;
          }
          if (cx !== x || cy !== y) {
            const j = blocked[cy * w + cx] ? snap(r, s, cx, cy) : cy * w + cx;
            if (j >= 0) edge(me, nodeOf(r, s, j));
            continue;
          }
        }
        for (const [dx, dy] of DIRS4) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || blocked[ny * w + nx]) continue;
          edge(me, nodeOf(r, s, ny * w + nx));
        }
        for (const wp of r.warpAt.get(i) || []) {
          if (!warpActive(r, wp)) continue;
          if (wp.kind === 'pad' && r.teleportFrom.has(wp.idx)) {
            const tp = r.teleportFrom.get(wp.idx);
            const j = snap(r, s, tp.destX, tp.destY);
            if (j >= 0) edge(me, nodeOf(r, s, j));
          } else if (wp.exitToOverworld) {
            edge(me, SINK); // parity hub exits land in a hub room that itself exits outside
          } else if (wp.warpTo) {
            for (const n of arrivals(r, s, wp.warpTo, wp.spawnKey)) edge(me, n);
          }
        }
        if (r.elevator && (!r.elevator.needsLiftKey || sc.flags)) {
          for (const fl of r.elevator.floors) {
            const fr = ROOM.get(fl);
            const ew = fr?.spec.warps.find((v) => v.isElevatorTrigger);
            for (const n of arrivals(r, s, fl, ew ? `warp_${ew.idx}` : 'default')) edge(me, n);
          }
        }
        if (r.switchTiles) {
          if (r.switchTiles.some(([sx, sy]) => Math.hypot(sx - x, sy - y) <= SWITCH_REACH + 1e-9)) {
            const s2 = s ^ 1;
            const j = snap(r, s2, x, y);
            if (j >= 0) edge(me, nodeOf(r, s2, j));
          }
        }
        if (r.hasSwitch && !SWITCH_PERSISTED && swOf(r, s)) {
          const s2 = s ^ 1; // save + reload resets a non-persisted switch to OFF
          const j = snap(r, s2, x, y);
          if (j >= 0) edge(me, nodeOf(r, s2, j));
        }
        for (let k = 0; k < r.nb; k++) {
          if ((pushed >> k) & 1) continue;
          const b = r.boulders[k];
          if (Math.hypot(b.x - x, b.y - y) > BOULDER_REACH + 1e-9) continue;
          const s2 = mkState(r, swOf(r, s), pushed | (1 << k), currentStopped(r, s));
          const b2 = grids(r, s2).blocked;
          if (!b2[i]) edge(me, nodeOf(r, s2, i));
          else {
            // The boulder landed on the player: the circle collider pushes them out radially, i.e.
            // possibly onto ANY open neighbouring tile (incl. diagonals). Be conservative: all of them.
            let any = false;
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                const nx = x + dx;
                const ny = y + dy;
                if ((dx || dy) && nx >= 0 && ny >= 0 && nx < w && ny < h && !b2[ny * w + nx]) {
                  edge(me, nodeOf(r, s2, ny * w + nx));
                  any = true;
                }
              }
            }
            if (!any) {
              const j = snap(r, s2, x, y);
              if (j >= 0) edge(me, nodeOf(r, s2, j));
            }
          }
        }
      }
    }
  }
  // CSR forward + reverse.
  const E = src.length;
  const fwdHead = new Int32Array(N + 1);
  const revHead = new Int32Array(N + 1);
  for (let e = 0; e < E; e++) {
    fwdHead[src[e] + 1]++;
    revHead[dst[e] + 1]++;
  }
  for (let i = 0; i < N; i++) {
    fwdHead[i + 1] += fwdHead[i];
    revHead[i + 1] += revHead[i];
  }
  const fwd = new Int32Array(E);
  const rev = new Int32Array(E);
  const fp = fwdHead.slice(0, N);
  const rp = revHead.slice(0, N);
  for (let e = 0; e < E; e++) {
    fwd[fp[src[e]]++] = dst[e];
    rev[rp[dst[e]]++] = src[e];
  }
  const bfs = (starts, head, adj) => {
    const seen = new Uint8Array(N);
    const q = new Int32Array(N);
    let qt = 0;
    for (const s0 of starts) if (!seen[s0]) {
      seen[s0] = 1;
      q[qt++] = s0;
    }
    for (let qh = 0; qh < qt; qh++) {
      const v = q[qh];
      for (let e = head[v]; e < head[v + 1]; e++) {
        const u = adj[e];
        if (!seen[u]) {
          seen[u] = 1;
          q[qt++] = u;
        }
      }
    }
    return seen;
  };
  // Start nodes.
  const starts = [];
  const startRooms = new Set();
  for (const d of K.KANTO_DOORS) {
    const red = REDIRECTS.find((x) => x.room === d.roomId && x.door === d.doorId);
    const roomId = red ? red.to : d.roomId;
    const r = ROOM.get(roomId);
    if (!r) continue; // validate-data reports missing rooms
    let key = 'default';
    if (red) key = red.spawn;
    else if (r.spec.spawns?.[d.doorId] || SPAWN_ALIASES[roomId]?.[d.doorId]) key = d.doorId;
    const ns = arrivals(null, 0, roomId, key);
    if (!ns.length) report('error', 'reach.bad-entry', d.doorId, `door entry into ${roomId} (spawn '${key}') does not resolve to an open tile`);
    starts.push(...ns);
    startRooms.add(roomId);
  }
  for (const id of MAIN_ENTRIES) {
    if (!ROOM.has(id)) continue;
    starts.push(...arrivals(null, 0, id, 'default'));
    startRooms.add(id);
  }
  const reach = bfs(starts, fwdHead, fwd);
  const safe = bfs([SINK], revHead, rev);

  // Collect failures per room.
  const stateDesc = (r, s) => {
    const parts = [];
    if (r.swBits) parts.push(`switch ${swOf(r, s) ? 'ON' : 'OFF'}`);
    if (r.nb) {
      const pm = pushedMask(r, s);
      parts.push(pm ? `pushed: ${r.boulders.filter((_, k) => (pm >> k) & 1).map((b) => b.id.replace(`${r.id}_`, '')).join('+')}` : 'no boulders pushed');
    }
    if (r.freeCurrent) parts.push(`current ${currentStopped(r, s) ? 'stopped' : 'running'}`);
    return parts.join(', ') || 'static';
  };
  let reachableRooms = 0;
  let reachableNodes = 0;
  const unreachedRooms = [];
  const pockets = [];
  for (const r of ROOM_LIST) {
    const n = r.w * r.h;
    const trappedTiles = new Map(); // tile -> [states]
    let any = false;
    const reachTile = new Uint8Array(n);
    for (let s = 0; s < r.nStates; s++) {
      for (let i = 0; i < n; i++) {
        const v = nodeOf(r, s, i);
        if (!reach[v]) continue;
        any = true;
        reachableNodes++;
        reachTile[i] = 1;
        if (!safe[v]) {
          if (!trappedTiles.has(i)) trappedTiles.set(i, []);
          trappedTiles.get(i).push(s);
        }
      }
    }
    if (!any) {
      unreachedRooms.push(r.id);
      continue;
    }
    reachableRooms++;
    if (trappedTiles.size) {
      const states = new Map();
      for (const [i, ss] of trappedTiles) for (const s of ss) {
        const d = stateDesc(r, s);
        if (!states.has(d)) states.set(d, []);
        states.get(d).push(i);
      }
      const detail = [...states].slice(0, 4).map(([d, is]) => `[${d}] ${is.length} tile(s) e.g. ${is.slice(0, 4).map((i) => `(${i % r.w},${(i / r.w) | 0})`).join(' ')}`).join('; ');
      const noExit = !(r.spec.warps || []).length && !r.elevator;
      report('error', 'reach.trapped', `${name}:${r.id}`, `${trappedTiles.size} reachable tile(s) cannot get back outside${noExit ? ' (room has NO warps/exits at all)' : ''} — ${detail}`);
    }
    // Pockets: open tiles (static rules, all states) never reached — info only.
    let open = 0;
    let unreached = 0;
    const g0 = grids(r, 0).blocked;
    for (let i = 0; i < n; i++) {
      if (g0[i]) continue;
      open++;
      if (!reachTile[i]) unreached++;
    }
    if (unreached) pockets.push(`${r.id} ${unreached}/${open}`);
    // ALL_ON: every item ball in the room must be reachable (its tile or a 4-neighbour, since some
    // balls sit on counters/props) — e.g. Mansion B1F Secret Key / TM22 behind the second statue switch.
    if (sc.flags) {
      for (const it of r.spec.items || []) {
        const ok = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => {
          const x = it.x + dx;
          const y = it.y + dy;
          return x >= 0 && y >= 0 && x < r.w && y < r.h && reachTile[y * r.w + x];
        });
        if (!ok) report('error', 'reach.item-unreachable', it.id, `${it.itemId} at ${r.id} (${it.x},${it.y}) is in a pocket no state can reach`);
      }
    }
  }
  // Mansion switch diagnostics: tiles reachable only with the switch ON that are sealed with it OFF.
  const mansion = [];
  for (const r of ROOM_LIST) {
    if (!r.switchTiles || !r.hasSwitch) continue;
    const n = r.w * r.h;
    const onlyOn = [];
    for (let i = 0; i < n; i++) {
      let on = false;
      let off = false;
      for (let s = 0; s < r.nStates; s++) {
        if (!reach[nodeOf(r, s, i)]) continue;
        if (swOf(r, s)) on = true;
        else off = true;
      }
      if (on && !off) onlyOn.push(i);
    }
    // Of those, which would be trapped if the switch were reset to OFF while standing there?
    let sealed = 0;
    for (const i of onlyOn) {
      for (let s = 0; s < r.nStates; s++) {
        if (swOf(r, s) || grids(r, s).blocked[i]) continue;
        if (!safe[nodeOf(r, s, i)]) {
          sealed++;
          break;
        }
      }
    }
    mansion.push(`${r.id}: ${onlyOn.length} tile(s) reachable only with switch ON; ${sealed} of them sealed if the switch were reset to OFF${sealed ? (SWITCH_PERSISTED ? ' (OK: switch is persisted)' : ' (FAIL: switch not persisted)') : ''}`);
  }
  for (const [k, m] of badLandings) report('error', 'reach.bad-landing', `${name}:${k}`, m);
  infos.push(`${name}: ${N - 1} nodes, ${E} edges; ${reachableRooms}/${ROOM_LIST.length} rooms reachable, ${reachableNodes} reachable nodes, ${starts.length} start nodes`);
  infos.push(`${name}: rooms not reachable in this scenario (${unreachedRooms.length})${VERBOSE || unreachedRooms.length <= 12 ? `: ${unreachedRooms.join(', ')}` : ' (use --verbose)'}`);
  if (VERBOSE) infos.push(`${name}: never-reached open tiles per room: ${pockets.join(', ')}`);
  for (const m of mansion) infos.push(`${name}: ${m}`);
}

for (const [name, sc] of Object.entries(SCENARIOS)) runScenario(name, sc);
infos.unshift(`switch persisted: ${SWITCH_PERSISTED}; switch reach ${SWITCH_REACH.toFixed(2)} tiles; boulder reach ${BOULDER_REACH.toFixed(2)} tiles; elevators: ${Object.entries(ELEVATORS).map(([k, v]) => `${k}[${v.floors.length}]`).join(' ')}`);

for (const [check, ids] of Object.entries(ALLOW)) {
  for (const id of Object.keys(ids)) if (!allowUsed.has(`${check}\u0000${id}`)) warnings.push(`[allowlist.unused] ${check}/${id}: allowlist entry matched nothing (stale?)`);
}
console.log('verify-reachability report');
console.log('='.repeat(72));
for (const m of infos) console.log(`   i ${m}`);
for (const m of errors) console.log(`   ERROR ${m}`);
for (const m of warnings) console.log(`   warn  ${m}`);
for (const m of allowed) console.log(`   allow ${m}`);
console.log('='.repeat(72));
console.log(`${errors.length ? 'FAILED' : 'PASSED'}: ${errors.length} error(s), ${warnings.length} warning(s), ${allowed.length} allowlisted — ${((Date.now() - t0) / 1000).toFixed(2)}s`);
process.exit(errors.length ? 1 : 0);
