#!/usr/bin/env node
// Audit for pokeredRouteTrainers.js / pokeredExtraItems.js (species, items, models, coords, dup ids).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPECIES } from '../src/data/creatures.js';
import { ITEMS } from '../src/data/items.js';
import { TRAINERS, HIDDEN_ITEMS, ITEM_ORBS } from '../src/data/trainers.js';
import { POKERED_ROUTE_TRAINERS } from '../src/data/pokeredRouteTrainers.js';
import { POKERED_EXTRA_HIDDEN_ITEMS, POKERED_INTERIOR_HIDDEN_ITEMS } from '../src/data/pokeredExtraItems.js';
import { POKERED_DUNGEONS, decodeDungeonTiles } from '../src/data/pokeredDungeonData.js';
import { POKERED_INTERIORS, decodeInteriorTiles } from '../src/data/pokeredInteriorData.js';
import { POKERED_PARITY_MAPS, decodeParityTiles } from '../src/data/pokeredParityData.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bad = { species: [], items: [], models: [], coords: [], dupIds: [], dupPos: [], rooms: [], tiles: [] };

const trainers = Object.values(POKERED_ROUTE_TRAINERS);
const ids = new Set();
for (const t of trainers) {
  if (ids.has(t.id)) bad.dupIds.push(t.id);
  ids.add(t.id);
  if (!(t.id in TRAINERS)) bad.dupIds.push(`${t.id} missing from TRAINERS`);
  for (const p of t.party) {
    if (!SPECIES[p.speciesId]) bad.species.push(`${t.id}:${p.speciesId}`);
    if (!Number.isFinite(p.level)) bad.species.push(`${t.id}: bad level`);
  }
  if (!fs.existsSync(path.join(ROOT, 'public', t.modelUrl))) bad.models.push(`${t.id}:${t.modelUrl}`);
  if (![t.x, t.z, t.pos?.x, t.pos?.z].every(Number.isFinite)) bad.coords.push(t.id);
}
// no duplicate positions among all outdoor trainers
const seenPos = new Map();
for (const t of Object.values(TRAINERS)) {
  if (t.interiorId || !Number.isFinite(t.x)) continue;
  const k = `${t.x.toFixed(2)},${t.z.toFixed(2)}`;
  if (seenPos.has(k)) bad.dupPos.push(`${t.id} == ${seenPos.get(k)}`);
  else seenPos.set(k, t.id);
}
const trainerIdsAll = Object.keys(TRAINERS);
if (new Set(trainerIdsAll).size !== trainerIdsAll.length) bad.dupIds.push('TRAINERS keys');

const overworld = POKERED_EXTRA_HIDDEN_ITEMS;
const hiddenIds = new Set();
for (const h of HIDDEN_ITEMS) {
  if (hiddenIds.has(h.id)) bad.dupIds.push(`hidden ${h.id}`);
  hiddenIds.add(h.id);
  if (!ITEMS[h.itemId]) bad.items.push(`${h.id}:${h.itemId}`);
  if (![h.x, h.z].every(Number.isFinite)) bad.coords.push(h.id);
}
for (const o of ITEM_ORBS) if (!ITEMS[o.itemId]) bad.items.push(`orb ${o.id}:${o.itemId}`);
const hp = new Map();
for (const h of HIDDEN_ITEMS) {
  const k = `${h.x},${h.z}`;
  if (hp.has(k)) bad.dupPos.push(`hidden ${h.id} == ${hp.get(k)}`);
  hp.set(k, h.id);
}

let interiorCount = 0;
const intIds = new Set();
for (const [roomId, list] of Object.entries(POKERED_INTERIOR_HIDDEN_ITEMS)) {
  const spec = POKERED_DUNGEONS[roomId] || POKERED_INTERIORS[roomId] || POKERED_PARITY_MAPS[roomId];
  if (!spec) { bad.rooms.push(roomId); continue; }
  const tiles = POKERED_DUNGEONS[roomId] ? decodeDungeonTiles(roomId)
    : POKERED_INTERIORS[roomId] ? decodeInteriorTiles(roomId) : decodeParityTiles(roomId);
  for (const h of list) {
    interiorCount++;
    if (intIds.has(h.id) || hiddenIds.has(h.id)) bad.dupIds.push(h.id);
    intIds.add(h.id);
    if (h.roomId !== roomId) bad.rooms.push(`${h.id}: roomId mismatch`);
    if (!ITEMS[h.itemId]) bad.items.push(`${h.id}:${h.itemId}`);
    if (!Number.isFinite(h.tx) || !Number.isFinite(h.ty) || h.tx < 0 || h.ty < 0 || h.tx >= spec.w || h.ty >= spec.h) {
      bad.coords.push(`${h.id} out of bounds (${h.tx},${h.ty}) vs ${spec.w}x${spec.h}`);
      continue;
    }
    const code = tiles[h.ty * spec.w + h.tx];
    if (code === 0) bad.tiles.push(`${h.id}: VOID tile at (${h.tx},${h.ty})`);
  }
}

const summary = {
  routeTrainers: trainers.length,
  totalTrainers: Object.keys(TRAINERS).length,
  overworldHidden: overworld.length,
  allOverworldHidden: HIDDEN_ITEMS.length,
  interiorHidden: interiorCount,
  interiorRooms: Object.keys(POKERED_INTERIOR_HIDDEN_ITEMS).length,
  invalidSpecies: bad.species.length,
  invalidItems: bad.items.length,
  missingModels: bad.models.length,
  badCoords: bad.coords.length,
  dupIds: bad.dupIds.length,
  dupPositions: bad.dupPos.length,
  badRooms: bad.rooms.length,
  voidTiles: bad.tiles.length,
};
console.log(JSON.stringify(summary, null, 2));
for (const [k, v] of Object.entries(bad)) if (v.length) console.log(k, v.slice(0, 20));
process.exit(Object.values(bad).some((v) => v.length) ? 1 : 0);
