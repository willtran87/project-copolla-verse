// Wild encounter tables aligned with pret/pokered (data/wild/maps/*.asm & probabilities.asm)
import { POKERED_MAP_RECTS, tileToWorld } from './pokeredWorldGrid.js';

const RECT_BY_KEY = new Map(POKERED_MAP_RECTS.map((m) => [m.key, m]));

function rectWorld(key) {
  const m = RECT_BY_KEY.get(key);
  if (!m) return { x: 0, z: 0 };
  const tl = tileToWorld(m.tx, m.tz);
  const br = tileToWorld(m.tx + m.w - 1, m.tz + m.h - 1);
  return {
    x: Number(((tl.x + br.x) * 0.5).toFixed(2)),
    z: Number(((tl.z + br.z) * 0.5).toFixed(2)),
  };
}

function tilePt(tx, tz) {
  const p = tileToWorld(tx, tz);
  return {
    x: Number(p.x.toFixed(2)),
    z: Number(p.z.toFixed(2)),
  };
}

export const POKERED_SLOT_THRESHOLDS = [50, 101, 140, 165, 190, 215, 228, 241, 252, 255];

function makeEncounterZone({
  id,
  name,
  biome,
  center,
  radius,
  encounterRate,
  slots,
  grassPatches = [],
  isWater = false,
  isDungeon = false,
  aliases = [],
}) {
  const pool = [...new Set(slots.map((s) => s.speciesId))];
  const levels = slots.length ? slots.map((s) => s.level) : [0];
  return {
    id,
    name,
    biome,
    center,
    radius,
    encounterRate,
    levelRange: [Math.min(...levels), Math.max(...levels)],
    pool,
    slots,
    grassPatches,
    isWater,
    isDungeon,
    aliases,
  };
}

export const KANTO_ENCOUNTER_ZONES = [
  makeEncounterZone({
    id: 'route_1',
    name: 'Route 1',
    biome: 'meadow',
    center: rectWorld('route_1'),
    radius: 25.0,
    encounterRate: 25,
    grassPatches: [
      { x: -148.4, z: 36.4, hw: 5.6, hd: 2.8 },
      { x: -145.6, z: 44.8, hw: 2.8, hd: 2.8 },
      { x: -148.4, z: 58.8, hw: 2.8, hd: 2.8 },
    ],
    slots: [
      { speciesId: 'aerojoe', level: 3 },
      { speciesId: 'rattatajoe', level: 3 },
      { speciesId: 'rattatajoe', level: 3 },
      { speciesId: 'rattatajoe', level: 2 },
      { speciesId: 'aerojoe', level: 2 },
      { speciesId: 'aerojoe', level: 3 },
      { speciesId: 'aerojoe', level: 3 },
      { speciesId: 'rattatajoe', level: 4 },
      { speciesId: 'aerojoe', level: 4 },
      { speciesId: 'aerojoe', level: 5 },
    ],
  }),
  makeEncounterZone({
    id: 'route_2',
    name: 'Route 2',
    biome: 'meadow',
    center: rectWorld('route_2'),
    radius: 36.0,
    encounterRate: 25,
    grassPatches: [
      { x: -162.4, z: -119.0, hw: 5.6, hd: 4.2 },
      { x: -158.9, z: -56.7, hw: 3.5, hd: 2.8 },
    ],
    slots: [
      { speciesId: 'rattatajoe', level: 3 },
      { speciesId: 'aerojoe', level: 3 },
      { speciesId: 'aerojoe', level: 4 },
      { speciesId: 'rattatajoe', level: 4 },
      { speciesId: 'aerojoe', level: 5 },
      { speciesId: 'weedlejoe', level: 3 },
      { speciesId: 'rattatajoe', level: 3 },
      { speciesId: 'rattatajoe', level: 5 },
      { speciesId: 'weedlejoe', level: 4 },
      { speciesId: 'caterpiejoe', level: 5 },
    ],
  }),
  makeEncounterZone({
    id: 'viridian_forest',
    name: 'Viridian Forest',
    biome: 'forest',
    center: tilePt(56, 139),
    radius: 16.0,
    encounterRate: 8,
    grassPatches: [
      { x: -158.9, z: -56.7, hw: 4.2, hd: 2.8 },
    ],
    slots: [
      { speciesId: 'weedlejoe', level: 4 },
      { speciesId: 'kakunajoe', level: 5 },
      { speciesId: 'weedlejoe', level: 3 },
      { speciesId: 'weedlejoe', level: 5 },
      { speciesId: 'kakunajoe', level: 4 },
      { speciesId: 'kakunajoe', level: 5 },
      { speciesId: 'metapodjoe', level: 4 },
      { speciesId: 'caterpiejoe', level: 3 },
      { speciesId: 'voltajoe', level: 3 },
      { speciesId: 'voltajoe', level: 5 },
    ],
  }),
  makeEncounterZone({
    id: 'route_3',
    name: 'Route 3',
    biome: 'rock',
    center: rectWorld('route_3'),
    radius: 49.0,
    encounterRate: 20,
    grassPatches: [
      { x: -82.6, z: -148.4, hw: 9.8, hd: 2.8 },
      { x: -39.2, z: -149.8, hw: 5.6, hd: 4.2 },
    ],
    slots: [
      { speciesId: 'aerojoe', level: 6 },
      { speciesId: 'spearowjoe', level: 5 },
      { speciesId: 'aerojoe', level: 7 },
      { speciesId: 'spearowjoe', level: 6 },
      { speciesId: 'spearowjoe', level: 7 },
      { speciesId: 'aerojoe', level: 8 },
      { speciesId: 'spearowjoe', level: 8 },
      { speciesId: 'jigglypuffjoe', level: 3 },
      { speciesId: 'jigglypuffjoe', level: 5 },
      { speciesId: 'jigglypuffjoe', level: 7 },
    ],
  }),
  makeEncounterZone({
    id: 'route_4',
    name: 'Route 4',
    biome: 'meadow',
    center: rectWorld('route_4'),
    radius: 63.0,
    encounterRate: 20,
    grassPatches: [
      { x: 40.6, z: -172.2, hw: 7.0, hd: 4.2 },
    ],
    slots: [
      { speciesId: 'rattatajoe', level: 10 },
      { speciesId: 'spearowjoe', level: 10 },
      { speciesId: 'rattatajoe', level: 8 },
      { speciesId: 'ekansjoe', level: 8 },
      { speciesId: 'spearowjoe', level: 8 },
      { speciesId: 'ekansjoe', level: 10 },
      { speciesId: 'rattatajoe', level: 12 },
      { speciesId: 'spearowjoe', level: 12 },
      { speciesId: 'sandshrewjoe', level: 8 },
      { speciesId: 'ekansjoe', level: 12 },
    ],
  }),
  makeEncounterZone({
    id: 'route_24',
    name: 'Route 24 · Nugget Bridge',
    biome: 'meadow',
    center: rectWorld('route_24'),
    radius: 25.0,
    encounterRate: 25,
    grassPatches: [
      { x: 91.0, z: -217.0, hw: 1.4, hd: 9.8 },
    ],
    slots: [
      { speciesId: 'weedlejoe', level: 7 },
      { speciesId: 'kakunajoe', level: 8 },
      { speciesId: 'aerojoe', level: 12 },
      { speciesId: 'oddishjoe', level: 12 },
      { speciesId: 'bellsproutjoe', level: 13 },
      { speciesId: 'abrajoe', level: 10 },
      { speciesId: 'oddishjoe', level: 14 },
      { speciesId: 'aerojoe', level: 13 },
      { speciesId: 'abrajoe', level: 8 },
      { speciesId: 'abrajoe', level: 12 },
    ],
  }),
  makeEncounterZone({
    id: 'route_25',
    name: 'Route 25 · Sea Cottage',
    biome: 'meadow',
    center: rectWorld('route_25'),
    radius: 42.0,
    encounterRate: 15,
    grassPatches: [
      { x: 119.0, z: -245.0, hw: 4.2, hd: 1.4 },
    ],
    slots: [
      { speciesId: 'weedlejoe', level: 8 },
      { speciesId: 'caterpiejoe', level: 9 },
      { speciesId: 'oddishjoe', level: 13 },
      { speciesId: 'oddishjoe', level: 12 },
      { speciesId: 'venonatjoe', level: 13 },
      { speciesId: 'abrajoe', level: 12 },
      { speciesId: 'oddishjoe', level: 14 },
      { speciesId: 'bellsproutjoe', level: 13 },
      { speciesId: 'aerojoe', level: 13 },
      { speciesId: 'abrajoe', level: 10 },
    ],
  }),
  makeEncounterZone({
    id: 'route_5',
    name: 'Route 5',
    biome: 'meadow',
    center: rectWorld('route_5'),
    radius: 25.0,
    encounterRate: 15,
    grassPatches: [
      { x: 98.0, z: -144.2, hw: 5.6, hd: 1.4 },
      { x: 98.0, z: -138.6, hw: 5.6, hd: 1.4 },
      { x: 98.0, z: -133.0, hw: 5.6, hd: 1.4 },
    ],
    slots: [
      { speciesId: 'oddishjoe', level: 13 },
      { speciesId: 'aerojoe', level: 13 },
      { speciesId: 'aerojoe', level: 15 },
      { speciesId: 'mankeyjoe', level: 10 },
      { speciesId: 'meowthjoe', level: 12 },
      { speciesId: 'bellsproutjoe', level: 15 },
      { speciesId: 'oddishjoe', level: 16 },
      { speciesId: 'aerojoe', level: 16 },
      { speciesId: 'mankeyjoe', level: 14 },
      { speciesId: 'meowthjoe', level: 16 },
    ],
  }),
  makeEncounterZone({
    id: 'route_6',
    name: 'Route 6',
    biome: 'meadow',
    center: rectWorld('route_6'),
    radius: 25.0,
    encounterRate: 15,
    grassPatches: [
      { x: 95.2, z: -21.0, hw: 11.2, hd: 9.8 },
      { x: 102.2, z: -18.2, hw: 9.8, hd: 12.6 },
    ],
    slots: [
      { speciesId: 'oddishjoe', level: 13 },
      { speciesId: 'aerojoe', level: 13 },
      { speciesId: 'aerojoe', level: 15 },
      { speciesId: 'mankeyjoe', level: 10 },
      { speciesId: 'mankeyjoe', level: 12 },
      { speciesId: 'bellsproutjoe', level: 15 },
      { speciesId: 'oddishjoe', level: 16 },
      { speciesId: 'aerojoe', level: 16 },
      { speciesId: 'meowthjoe', level: 14 },
      { speciesId: 'meowthjoe', level: 16 },
    ],
  }),
  makeEncounterZone({
    id: 'route_7',
    name: 'Route 7',
    biome: 'meadow',
    center: rectWorld('route_7'),
    radius: 14.0,
    encounterRate: 15,
    grassPatches: [
      { x: 58.8, z: -84.0, hw: 5.6, hd: 2.8 },
    ],
    slots: [
      { speciesId: 'aerojoe', level: 19 },
      { speciesId: 'oddishjoe', level: 19 },
      { speciesId: 'aerojoe', level: 22 },
      { speciesId: 'oddishjoe', level: 22 },
      { speciesId: 'pidgeottojoe', level: 20 },
      { speciesId: 'growlithejoe', level: 18 },
      { speciesId: 'vulpixjoe', level: 18 },
      { speciesId: 'growlithejoe', level: 20 },
      { speciesId: 'meowthjoe', level: 18 },
      { speciesId: 'abrajoe', level: 17 },
    ],
  }),
  makeEncounterZone({
    id: 'route_8',
    name: 'Route 8',
    biome: 'meadow',
    center: rectWorld('route_8'),
    radius: 42.0,
    encounterRate: 15,
    grassPatches: [
      { x: 175.0, z: -74.2, hw: 4.2, hd: 4.2 },
    ],
    slots: [
      { speciesId: 'aerojoe', level: 18 },
      { speciesId: 'mankeyjoe', level: 18 },
      { speciesId: 'ekansjoe', level: 17 },
      { speciesId: 'sandshrewjoe', level: 17 },
      { speciesId: 'vulpixjoe', level: 16 },
      { speciesId: 'growlithejoe', level: 18 },
      { speciesId: 'meowthjoe', level: 18 },
      { speciesId: 'pidgeottojoe', level: 20 },
      { speciesId: 'abrajoe', level: 17 },
      { speciesId: 'kadabrajoe', level: 20 },
    ],
  }),
  makeEncounterZone({
    id: 'route_9',
    name: 'Route 9',
    biome: 'rock',
    center: rectWorld('route_9'),
    radius: 42.0,
    encounterRate: 15,
    grassPatches: [
      { x: 141.4, z: -184.8, hw: 7.0, hd: 2.8 },
      { x: 170.8, z: -186.2, hw: 2.8, hd: 1.4 },
    ],
    slots: [
      { speciesId: 'rattatajoe', level: 16 },
      { speciesId: 'spearowjoe', level: 16 },
      { speciesId: 'rattatajoe', level: 14 },
      { speciesId: 'ekansjoe', level: 11 },
      { speciesId: 'spearowjoe', level: 13 },
      { speciesId: 'ekansjoe', level: 15 },
      { speciesId: 'rattatajoe', level: 17 },
      { speciesId: 'nidoranjoe', level: 15 },
      { speciesId: 'nidoranfjoe', level: 15 },
      { speciesId: 'sandshrewjoe', level: 17 },
    ],
  }),
  makeEncounterZone({
    id: 'route_10',
    name: 'Route 10',
    biome: 'rock',
    center: rectWorld('route_10'),
    radius: 50.0,
    encounterRate: 15,
    aliases: ['route_10_rock_tunnel'],
    grassPatches: [
      { x: 222.6, z: -179.2, hw: 7.0, hd: 2.8 },
    ],
    slots: [
      { speciesId: 'voltorbjoe', level: 16 },
      { speciesId: 'spearowjoe', level: 16 },
      { speciesId: 'voltorbjoe', level: 14 },
      { speciesId: 'ekansjoe', level: 11 },
      { speciesId: 'spearowjoe', level: 13 },
      { speciesId: 'ekansjoe', level: 15 },
      { speciesId: 'voltorbjoe', level: 17 },
      { speciesId: 'spearowjoe', level: 17 },
      { speciesId: 'sandshrewjoe', level: 13 },
      { speciesId: 'magnemitejoe', level: 16 },
    ],
  }),
  makeEncounterZone({
    id: 'route_11',
    name: 'Route 11',
    biome: 'ember',
    center: rectWorld('route_11'),
    radius: 42.0,
    encounterRate: 15,
    grassPatches: [
      { x: 163.8, z: 18.2, hw: 4.2, hd: 7.0 },
      { x: 180.6, z: 22.4, hw: 9.8, hd: 11.2 },
    ],
    slots: [
      { speciesId: 'ekansjoe', level: 14 },
      { speciesId: 'spearowjoe', level: 15 },
      { speciesId: 'ekansjoe', level: 12 },
      { speciesId: 'drowzeejoe', level: 13 },
      { speciesId: 'spearowjoe', level: 13 },
      { speciesId: 'drowzeejoe', level: 15 },
      { speciesId: 'spearowjoe', level: 17 },
      { speciesId: 'drowzeejoe', level: 11 },
      { speciesId: 'sandshrewjoe', level: 15 },
      { speciesId: 'drowzeejoe', level: 17 },
    ],
  }),
  makeEncounterZone({
    id: 'route_12_15',
    name: 'Route 12-15 · Silence Bridge',
    biome: 'meadow',
    center: rectWorld('route_13'),
    radius: 75.0,
    encounterRate: 15,
    grassPatches: [
      { x: 218.4, z: 81.2, hw: 2.8, hd: 5.6 },
      { x: 135.8, z: 116.2, hw: 4.2, hd: 4.2 },
    ],
    slots: [
      { speciesId: 'oddishjoe', level: 24 },
      { speciesId: 'oddishjoe', level: 22 },
      { speciesId: 'venonatjoe', level: 24 },
      { speciesId: 'venonatjoe', level: 26 },
      { speciesId: 'bellsproutjoe', level: 26 },
      { speciesId: 'dittojoe', level: 25 },
      { speciesId: 'pidgeottojoe', level: 28 },
      { speciesId: 'gloomjoe', level: 28 },
      { speciesId: 'weepinbelljoe', level: 28 },
      { speciesId: 'farfetchdjoe', level: 26 },
    ],
  }),
  makeEncounterZone({
    id: 'route_16_18',
    name: 'Route 16-18 · Cycling Road',
    biome: 'ember',
    center: rectWorld('route_17'),
    radius: 100.0,
    encounterRate: 25,
    aliases: ['cycling_road'],
    grassPatches: [
      { x: -39.2, z: -84.0, hw: 5.6, hd: 2.8 },
      { x: -63.0, z: -44.8, hw: 4.2, hd: 8.4 },
      { x: -29.4, z: 156.8, hw: 4.2, hd: 2.8 },
    ],
    slots: [
      { speciesId: 'doduojoe', level: 18 },
      { speciesId: 'spearowjoe', level: 22 },
      { speciesId: 'raticatejoe', level: 25 },
      { speciesId: 'doduojoe', level: 20 },
      { speciesId: 'doduojoe', level: 24 },
      { speciesId: 'doduojoe', level: 26 },
      { speciesId: 'doduojoe', level: 28 },
      { speciesId: 'raticatejoe', level: 29 },
      { speciesId: 'fearowjoe', level: 27 },
      { speciesId: 'fearowjoe', level: 29 },
    ],
  }),
  makeEncounterZone({
    id: 'safari_zone',
    name: 'Safari Zone',
    biome: 'meadow',
    center: tilePt(190, 287),
    radius: 18.0,
    encounterRate: 30,
    grassPatches: [
      { x: 71.4, z: 149.8, hw: 4.2, hd: 1.4 },
    ],
    slots: [
      { speciesId: 'nidoranjoe', level: 22 },
      { speciesId: 'rhyhornjoe', level: 25 },
      { speciesId: 'exeggcutejoe', level: 24 },
      { speciesId: 'nidojoe', level: 33 },
      { speciesId: 'nidorinajoe', level: 31 },
      { speciesId: 'scytherjoe', level: 23 },
      { speciesId: 'pinsirjoe', level: 28 },
      { speciesId: 'kangaskhanjoe', level: 25 },
      { speciesId: 'taurosjoe', level: 28 },
      { speciesId: 'chanseyjoe', level: 26 },
    ],
  }),
  makeEncounterZone({
    id: 'route_19_21_water',
    name: 'Route 19-21 · Sea Routes',
    biome: 'water',
    center: rectWorld('route_20'),
    radius: 90.0,
    encounterRate: 5,
    isWater: true,
    grassPatches: [],
    aliases: ['sea_routes_seafoam'],
    slots: [
      { speciesId: 'tentacooljoe', level: 5 },
      { speciesId: 'tentacooljoe', level: 10 },
      { speciesId: 'tentacooljoe', level: 15 },
      { speciesId: 'tentacooljoe', level: 5 },
      { speciesId: 'tentacooljoe', level: 10 },
      { speciesId: 'tentacooljoe', level: 15 },
      { speciesId: 'tentacooljoe', level: 20 },
      { speciesId: 'tentacooljoe', level: 30 },
      { speciesId: 'tentacooljoe', level: 35 },
      { speciesId: 'tentacrueljoe', level: 40 },
    ],
  }),
  makeEncounterZone({
    id: 'cerulean_river',
    name: 'Cerulean River · Route 24 Water',
    biome: 'water',
    center: rectWorld('route_24'),
    radius: 25.0,
    encounterRate: 5,
    isWater: true,
    grassPatches: [],
    slots: [
      { speciesId: 'tentacooljoe', level: 15 },
      { speciesId: 'goldeenjoe', level: 18 },
      { speciesId: 'psyduckjoe', level: 18 },
      { speciesId: 'slowpokejoe', level: 20 },
      { speciesId: 'tentacooljoe', level: 20 },
      { speciesId: 'poliwagjoe', level: 20 },
      { speciesId: 'staryujoe', level: 22 },
      { speciesId: 'goldeenjoe', level: 24 },
      { speciesId: 'psyduckjoe', level: 25 },
      { speciesId: 'tentacrueljoe', level: 30 },
    ],
  }),
  makeEncounterZone({
    id: 'route_21_grass',
    name: 'Route 21 · Cinnabar Coast',
    biome: 'meadow',
    center: tilePt(61, 259),
    radius: 14.0,
    encounterRate: 25,
    grassPatches: [
      { x: -152.6, z: 110.6, hw: 4.2, hd: 4.2 },
    ],
    slots: [
      { speciesId: 'rattatajoe', level: 21 },
      { speciesId: 'aerojoe', level: 23 },
      { speciesId: 'raticatejoe', level: 30 },
      { speciesId: 'rattatajoe', level: 23 },
      { speciesId: 'aerojoe', level: 21 },
      { speciesId: 'pidgeottojoe', level: 30 },
      { speciesId: 'pidgeottojoe', level: 32 },
      { speciesId: 'tangelajoe', level: 28 },
      { speciesId: 'tangelajoe', level: 30 },
      { speciesId: 'tangelajoe', level: 32 },
    ],
  }),
  makeEncounterZone({
    id: 'route_22',
    name: 'Route 22',
    biome: 'rock',
    center: rectWorld('route_22'),
    radius: 28.0,
    encounterRate: 25,
    grassPatches: [
      { x: -211.4, z: 0.0, hw: 4.2, hd: 2.8 },
      { x: -193.2, z: 0.0, hw: 2.8, hd: 2.8 },
    ],
    slots: [
      { speciesId: 'rattatajoe', level: 3 },
      { speciesId: 'nidoranjoe', level: 3 },
      { speciesId: 'rattatajoe', level: 4 },
      { speciesId: 'nidoranfjoe', level: 4 },
      { speciesId: 'rattatajoe', level: 2 },
      { speciesId: 'nidoranjoe', level: 2 },
      { speciesId: 'spearowjoe', level: 3 },
      { speciesId: 'spearowjoe', level: 5 },
      { speciesId: 'nidoranfjoe', level: 3 },
      { speciesId: 'mankeyjoe', level: 5 },
    ],
  }),
  makeEncounterZone({
    id: 'route_23',
    name: 'Route 23',
    biome: 'rock',
    center: rectWorld('route_23'),
    radius: 100.0,
    encounterRate: 10,
    grassPatches: [],
    slots: [
      { speciesId: 'ekansjoe', level: 26 },
      { speciesId: 'dittojoe', level: 33 },
      { speciesId: 'spearowjoe', level: 26 },
      { speciesId: 'fearowjoe', level: 38 },
      { speciesId: 'dittojoe', level: 38 },
      { speciesId: 'fearowjoe', level: 40 },
      { speciesId: 'arbokjoe', level: 41 },
      { speciesId: 'sandslashjoe', level: 41 },
      { speciesId: 'mankeyjoe', level: 34 },
      { speciesId: 'primeapejoe', level: 43 },
    ],
  }),
];

export const DUNGEON_ENCOUNTER_ZONES = [
  makeEncounterZone({
    id: 'mt_moon',
    name: 'Mt. Moon',
    biome: 'cave',
    center: tilePt(151, 49),
    radius: 12.0,
    encounterRate: 10,
    isDungeon: true,
    slots: [
      { speciesId: 'zubatjoe', level: 8 },
      { speciesId: 'zubatjoe', level: 7 },
      { speciesId: 'zubatjoe', level: 9 },
      { speciesId: 'bouldajoe', level: 8 },
      { speciesId: 'zubatjoe', level: 6 },
      { speciesId: 'zubatjoe', level: 10 },
      { speciesId: 'bouldajoe', level: 10 },
      { speciesId: 'parasjoe', level: 8 },
      { speciesId: 'zubatjoe', level: 11 },
      { speciesId: 'clefairyjoe', level: 8 },
    ],
  }),
  makeEncounterZone({
    id: 'digletts_cave',
    name: "Diglettjoe's Cave",
    biome: 'cave',
    center: tilePt(62, 99),
    radius: 10.0,
    encounterRate: 20,
    isDungeon: true,
    slots: [
      { speciesId: 'diglettjoe', level: 18 },
      { speciesId: 'diglettjoe', level: 19 },
      { speciesId: 'diglettjoe', level: 17 },
      { speciesId: 'diglettjoe', level: 20 },
      { speciesId: 'diglettjoe', level: 16 },
      { speciesId: 'diglettjoe', level: 15 },
      { speciesId: 'diglettjoe', level: 21 },
      { speciesId: 'diglettjoe', level: 22 },
      { speciesId: 'dugtriojoe', level: 29 },
      { speciesId: 'dugtriojoe', level: 31 },
    ],
  }),
  makeEncounterZone({
    id: 'rock_tunnel',
    name: 'Rock Tunnel',
    biome: 'cave',
    center: tilePt(328, 79),
    radius: 18.0,
    encounterRate: 15,
    isDungeon: true,
    aliases: ['route_10_rock_tunnel'],
    slots: [
      { speciesId: 'zubatjoe', level: 16 },
      { speciesId: 'zubatjoe', level: 17 },
      { speciesId: 'bouldajoe', level: 17 },
      { speciesId: 'machopjoe', level: 15 },
      { speciesId: 'bouldajoe', level: 16 },
      { speciesId: 'zubatjoe', level: 18 },
      { speciesId: 'machopjoe', level: 17 },
      { speciesId: 'bouldajoe', level: 18 },
      { speciesId: 'onixjoe', level: 13 },
      { speciesId: 'onixjoe', level: 15 },
    ],
  }),
  makeEncounterZone({
    id: 'power_plant',
    name: 'Power Plant',
    biome: 'ember',
    center: tilePt(326, 83),
    radius: 10.0,
    encounterRate: 10,
    isDungeon: true,
    slots: [
      { speciesId: 'voltorbjoe', level: 21 },
      { speciesId: 'magnemitejoe', level: 21 },
      { speciesId: 'voltajoe', level: 20 },
      { speciesId: 'voltajoe', level: 24 },
      { speciesId: 'magnemitejoe', level: 23 },
      { speciesId: 'voltorbjoe', level: 23 },
      { speciesId: 'magnetonjoe', level: 32 },
      { speciesId: 'magnetonjoe', level: 35 },
      { speciesId: 'electabuzzjoe', level: 33 },
      { speciesId: 'electabuzzjoe', level: 35 },
    ],
  }),
  makeEncounterZone({
    id: 'pokemon_tower',
    name: 'Copollamon Tower',
    biome: 'frost',
    center: tilePt(334, 121),
    radius: 10.0,
    encounterRate: 15,
    isDungeon: true,
    aliases: ['lavender_tower'],
    slots: [
      { speciesId: 'gastlyjoe', level: 20 },
      { speciesId: 'gastlyjoe', level: 21 },
      { speciesId: 'gastlyjoe', level: 22 },
      { speciesId: 'gastlyjoe', level: 19 },
      { speciesId: 'gastlyjoe', level: 18 },
      { speciesId: 'gastlyjoe', level: 23 },
      { speciesId: 'gastlyjoe', level: 24 },
      { speciesId: 'cubonejoe', level: 20 },
      { speciesId: 'cubonejoe', level: 22 },
      { speciesId: 'haunterjoe', level: 25 },
    ],
  }),
  makeEncounterZone({
    id: 'pokemon_mansion',
    name: 'Copollamon Mansion',
    biome: 'ember',
    center: tilePt(56, 345),
    radius: 10.0,
    encounterRate: 10,
    isDungeon: true,
    slots: [
      { speciesId: 'koffingjoe', level: 30 },
      { speciesId: 'grimerjoe', level: 30 },
      { speciesId: 'ponytajoe', level: 32 },
      { speciesId: 'growlithejoe', level: 32 },
      { speciesId: 'vulpixjoe', level: 32 },
      { speciesId: 'ponytajoe', level: 34 },
      { speciesId: 'grimerjoe', level: 34 },
      { speciesId: 'mukjoe', level: 38 },
      { speciesId: 'weezingjoe', level: 39 },
      { speciesId: 'magmajoe', level: 34 },
    ],
  }),
  makeEncounterZone({
    id: 'seafoam_islands',
    name: 'Seafoam Islands',
    biome: 'frost',
    center: tilePt(123, 350),
    radius: 12.0,
    encounterRate: 10,
    isDungeon: true,
    slots: [
      { speciesId: 'seeljoe', level: 30 },
      { speciesId: 'slowpokejoe', level: 30 },
      { speciesId: 'shellderjoe', level: 30 },
      { speciesId: 'horseajoe', level: 30 },
      { speciesId: 'psyduckjoe', level: 30 },
      { speciesId: 'staryujoe', level: 30 },
      { speciesId: 'krabbyjoe', level: 30 },
      { speciesId: 'zubatjoe', level: 24 },
      { speciesId: 'golbatjoe', level: 32 },
      { speciesId: 'dewgongjoe', level: 38 },
    ],
  }),
  makeEncounterZone({
    id: 'victory_road',
    name: 'Victory Road',
    biome: 'cave',
    center: tilePt(9, 57),
    radius: 14.0,
    encounterRate: 15,
    isDungeon: true,
    slots: [
      { speciesId: 'machopjoe', level: 24 },
      { speciesId: 'bouldajoe', level: 26 },
      { speciesId: 'zubatjoe', level: 22 },
      { speciesId: 'onixjoe', level: 36 },
      { speciesId: 'gravelerjoe', level: 41 },
      { speciesId: 'machokejoe', level: 42 },
      { speciesId: 'golbatjoe', level: 41 },
      { speciesId: 'marowakjoe', level: 43 },
      { speciesId: 'venomothjoe', level: 40 },
      { speciesId: 'onixjoe', level: 42 },
    ],
  }),
  makeEncounterZone({
    id: 'cerulean_cave',
    name: 'Cerulean Cave',
    biome: 'frost',
    center: tilePt(224, 47),
    radius: 10.0,
    encounterRate: 15,
    isDungeon: true,
    slots: [
      { speciesId: 'golbatjoe', level: 46 },
      { speciesId: 'hypnojoe', level: 46 },
      { speciesId: 'magnetonjoe', level: 46 },
      { speciesId: 'dodriojoe', level: 49 },
      { speciesId: 'venomothjoe', level: 49 },
      { speciesId: 'kadabrajoe', level: 49 },
      { speciesId: 'rhydonjoe', level: 55 },
      { speciesId: 'dittojoe', level: 53 },
      { speciesId: 'thundajoe', level: 58 },
      { speciesId: 'chanseyjoe', level: 64 },
    ],
  }),
  makeEncounterZone({
    id: 'safari_zone_center',
    name: 'Safari Zone · Center',
    biome: 'meadow',
    center: tilePt(178, 273),
    radius: 14.0,
    encounterRate: 30,
    isDungeon: true,
    slots: [
      { speciesId: 'nidoranjoe', level: 22 },
      { speciesId: 'rhyhornjoe', level: 25 },
      { speciesId: 'venonatjoe', level: 22 },
      { speciesId: 'exeggcutejoe', level: 24 },
      { speciesId: 'nidorinajoe', level: 31 },
      { speciesId: 'nidojoe', level: 31 },
      { speciesId: 'parasjoe', level: 25 },
      { speciesId: 'parasectjoe', level: 30 },
      { speciesId: 'scytherjoe', level: 23 },
      { speciesId: 'chanseyjoe', level: 23 },
    ],
  }),
  makeEncounterZone({
    id: 'safari_zone_east',
    name: 'Safari Zone · Area 1 (East)',
    biome: 'meadow',
    center: tilePt(178, 273),
    radius: 14.0,
    encounterRate: 30,
    isDungeon: true,
    slots: [
      { speciesId: 'nidoranjoe', level: 24 },
      { speciesId: 'doduojoe', level: 26 },
      { speciesId: 'parasjoe', level: 22 },
      { speciesId: 'exeggcutejoe', level: 25 },
      { speciesId: 'nidojoe', level: 33 },
      { speciesId: 'exeggcutejoe', level: 23 },
      { speciesId: 'nidorinajoe', level: 25 },
      { speciesId: 'parasectjoe', level: 25 },
      { speciesId: 'kangaskhanjoe', level: 25 },
      { speciesId: 'scytherjoe', level: 28 },
    ],
  }),
  makeEncounterZone({
    id: 'safari_zone_north',
    name: 'Safari Zone · Area 2 (North)',
    biome: 'meadow',
    center: tilePt(178, 273),
    radius: 14.0,
    encounterRate: 30,
    isDungeon: true,
    slots: [
      { speciesId: 'nidoranjoe', level: 22 },
      { speciesId: 'rhyhornjoe', level: 26 },
      { speciesId: 'parasjoe', level: 23 },
      { speciesId: 'exeggcutejoe', level: 25 },
      { speciesId: 'nidojoe', level: 30 },
      { speciesId: 'exeggcutejoe', level: 27 },
      { speciesId: 'nidorinajoe', level: 30 },
      { speciesId: 'venomothjoe', level: 32 },
      { speciesId: 'chanseyjoe', level: 26 },
      { speciesId: 'taurosjoe', level: 28 },
    ],
  }),
  makeEncounterZone({
    id: 'safari_zone_west',
    name: 'Safari Zone · Area 3 (West)',
    biome: 'meadow',
    center: tilePt(178, 273),
    radius: 14.0,
    encounterRate: 30,
    isDungeon: true,
    slots: [
      { speciesId: 'nidoranjoe', level: 22 },
      { speciesId: 'doduojoe', level: 26 },
      { speciesId: 'venonatjoe', level: 23 },
      { speciesId: 'exeggcutejoe', level: 24 },
      { speciesId: 'nidojoe', level: 33 },
      { speciesId: 'tangelajoe', level: 26 },
      { speciesId: 'nidorinajoe', level: 31 },
      { speciesId: 'venomothjoe', level: 31 },
      { speciesId: 'taurosjoe', level: 25 },
      { speciesId: 'pinsirjoe', level: 28 },
    ],
  }),
];

export const FISHING_ENCOUNTERS = {
  old_rod: [
    { speciesId: 'magikarpjoe', level: 5, weight: 100 },
  ],
  good_rod: [
    { speciesId: 'poliwagjoe', level: 10, weight: 40 },
    { speciesId: 'goldeenjoe', level: 10, weight: 40 },
    { speciesId: 'krabbyjoe', level: 10, weight: 20 },
  ],
  super_rod: [
    { speciesId: 'tentacooljoe', level: 18, weight: 25 },
    { speciesId: 'staryujoe', level: 18, weight: 20 },
    { speciesId: 'slowpokejoe', level: 20, weight: 15 },
    { speciesId: 'psyduckjoe', level: 15, weight: 15 },
    { speciesId: 'shellderjoe', level: 18, weight: 10 },
    { speciesId: 'horseajoe', level: 18, weight: 10 },
    { speciesId: 'dratinijoe', level: 20, weight: 5 },
  ],
};

// Per-floor dungeon tables (pokered data/wild/maps/*.asm). Each floor inherits
// biome/center/radius from its base dungeon zone; a floor whose id equals the
// base id replaces the base zone's slots (base zone = first wild floor).
const W = (spec) =>
  spec.split(',').map((pair) => {
    const [level, speciesId] = pair.trim().split(' ');
    return { speciesId, level: Number(level) };
  });
const DUNGEON_FLOOR_TABLES = [
  // Mt. Moon
  { base: 'mt_moon', id: 'mt_moon_b1f', name: 'Mt. Moon B1F', rate: 10,
    slots: W('8 zubatjoe, 7 zubatjoe, 7 bouldajoe, 8 bouldajoe, 9 zubatjoe, 10 parasjoe, 10 zubatjoe, 11 zubatjoe, 9 clefairyjoe, 9 bouldajoe') },
  { base: 'mt_moon', id: 'mt_moon_b2f', name: 'Mt. Moon B2F', rate: 10,
    slots: W('9 zubatjoe, 9 bouldajoe, 10 zubatjoe, 10 bouldajoe, 11 zubatjoe, 10 parasjoe, 12 parasjoe, 10 clefairyjoe, 12 zubatjoe, 12 clefairyjoe') },
  // Copollamon Tower (1F/2F have no wild data in pokered)
  { base: 'pokemon_tower', id: 'pokemon_tower_lobby', name: 'Copollamon Tower', rate: 0, slots: [] },
  { base: 'pokemon_tower', id: 'pokemon_tower', name: 'Copollamon Tower 3F', rate: 10,
    slots: W('20 gastlyjoe, 21 gastlyjoe, 22 gastlyjoe, 23 gastlyjoe, 19 gastlyjoe, 18 gastlyjoe, 24 gastlyjoe, 20 cubonejoe, 22 cubonejoe, 25 haunterjoe') },
  { base: 'pokemon_tower', id: 'pokemon_tower_4f', name: 'Copollamon Tower 4F', rate: 10,
    slots: W('20 gastlyjoe, 21 gastlyjoe, 22 gastlyjoe, 23 gastlyjoe, 19 gastlyjoe, 18 gastlyjoe, 25 haunterjoe, 20 cubonejoe, 22 cubonejoe, 24 gastlyjoe') },
  { base: 'pokemon_tower', id: 'pokemon_tower_5f', name: 'Copollamon Tower 5F', rate: 10,
    slots: W('20 gastlyjoe, 21 gastlyjoe, 22 gastlyjoe, 23 gastlyjoe, 19 gastlyjoe, 18 gastlyjoe, 25 haunterjoe, 20 cubonejoe, 22 cubonejoe, 24 gastlyjoe') },
  { base: 'pokemon_tower', id: 'pokemon_tower_6f', name: 'Copollamon Tower 6F', rate: 15,
    slots: W('21 gastlyjoe, 22 gastlyjoe, 23 gastlyjoe, 24 gastlyjoe, 20 gastlyjoe, 19 gastlyjoe, 26 haunterjoe, 22 cubonejoe, 24 cubonejoe, 28 haunterjoe') },
  { base: 'pokemon_tower', id: 'pokemon_tower_7f', name: 'Copollamon Tower 7F', rate: 15,
    slots: W('21 gastlyjoe, 22 gastlyjoe, 23 gastlyjoe, 24 gastlyjoe, 20 gastlyjoe, 28 haunterjoe, 22 cubonejoe, 24 cubonejoe, 28 haunterjoe, 30 haunterjoe') },
  // Seafoam Islands
  { base: 'seafoam_islands', id: 'seafoam_islands', name: 'Seafoam Islands 1F', rate: 15,
    slots: W('30 seeljoe, 30 slowpokejoe, 30 shellderjoe, 30 horseajoe, 28 horseajoe, 21 zubatjoe, 29 golbatjoe, 28 psyduckjoe, 28 shellderjoe, 38 golduckjoe') },
  { base: 'seafoam_islands', id: 'seafoam_islands_b1f', name: 'Seafoam Islands B1F', rate: 10,
    slots: W('30 staryujoe, 30 horseajoe, 32 shellderjoe, 32 horseajoe, 28 slowpokejoe, 30 seeljoe, 30 slowpokejoe, 28 seeljoe, 38 dewgongjoe, 37 seadrajoe') },
  { base: 'seafoam_islands', id: 'seafoam_islands_b2f', name: 'Seafoam Islands B2F', rate: 10,
    slots: W('30 seeljoe, 30 slowpokejoe, 32 seeljoe, 32 slowpokejoe, 28 horseajoe, 30 staryujoe, 30 horseajoe, 28 shellderjoe, 30 golbatjoe, 37 slowbrojoe') },
  { base: 'seafoam_islands', id: 'seafoam_islands_b3f', name: 'Seafoam Islands B3F', rate: 10,
    slots: W('31 slowpokejoe, 31 seeljoe, 33 slowpokejoe, 33 seeljoe, 29 horseajoe, 31 shellderjoe, 31 horseajoe, 29 shellderjoe, 39 seadrajoe, 37 dewgongjoe') },
  { base: 'seafoam_islands', id: 'seafoam_islands_b4f', name: 'Seafoam Islands B4F', rate: 10,
    slots: W('31 horseajoe, 31 shellderjoe, 33 horseajoe, 33 shellderjoe, 29 slowpokejoe, 31 seeljoe, 31 slowpokejoe, 29 seeljoe, 39 slowbrojoe, 32 golbatjoe') },
  // Victory Road
  { base: 'victory_road', id: 'victory_road', name: 'Victory Road 1F', rate: 15,
    slots: W('24 machopjoe, 26 bouldajoe, 22 zubatjoe, 36 onixjoe, 39 onixjoe, 42 onixjoe, 41 gravelerjoe, 41 golbatjoe, 42 machokejoe, 43 marowakjoe') },
  { base: 'victory_road', id: 'victory_road_2f', name: 'Victory Road 2F', rate: 10,
    slots: W('22 machopjoe, 24 bouldajoe, 26 zubatjoe, 36 onixjoe, 38 onixjoe, 40 onixjoe, 41 machokejoe, 40 golbatjoe, 40 marowakjoe, 43 gravelerjoe') },
  { base: 'victory_road', id: 'victory_road_3f', name: 'Victory Road 3F', rate: 15,
    slots: W('24 machopjoe, 26 bouldajoe, 22 zubatjoe, 42 onixjoe, 40 venomothjoe, 45 onixjoe, 43 gravelerjoe, 41 golbatjoe, 42 machokejoe, 45 machokejoe') },
  // Cerulean Cave
  { base: 'cerulean_cave', id: 'cerulean_cave', name: 'Cerulean Cave 1F', rate: 10,
    slots: W('46 golbatjoe, 46 hypnojoe, 46 magnetonjoe, 49 dodriojoe, 49 venomothjoe, 52 arbokjoe, 49 kadabrajoe, 52 parasectjoe, 53 thundajoe, 53 dittojoe') },
  { base: 'cerulean_cave', id: 'cerulean_cave_2f', name: 'Cerulean Cave 2F', rate: 15,
    slots: W('51 dodriojoe, 51 venomothjoe, 51 kadabrajoe, 52 rhydonjoe, 52 marowakjoe, 52 electrodejoe, 56 chanseyjoe, 54 wigglytuffjoe, 55 dittojoe, 60 dittojoe') },
  { base: 'cerulean_cave', id: 'cerulean_cave_b1f', name: 'Cerulean Cave B1F', rate: 25,
    slots: W('55 rhydonjoe, 55 marowakjoe, 55 electrodejoe, 64 chanseyjoe, 64 parasectjoe, 64 thundajoe, 57 arbokjoe, 65 dittojoe, 63 dittojoe, 67 dittojoe') },
];
for (const floor of DUNGEON_FLOOR_TABLES) {
  const baseIdx = DUNGEON_ENCOUNTER_ZONES.findIndex((z) => z.id === floor.base);
  if (baseIdx < 0) continue;
  const base = DUNGEON_ENCOUNTER_ZONES[baseIdx];
  const zone = makeEncounterZone({
    id: floor.id,
    name: floor.name,
    biome: base.biome,
    center: base.center,
    radius: base.radius,
    encounterRate: floor.rate,
    slots: floor.slots,
    isDungeon: true,
    aliases: floor.id === base.id ? base.aliases : [],
  });
  if (floor.id === base.id) DUNGEON_ENCOUNTER_ZONES[baseIdx] = zone;
  else DUNGEON_ENCOUNTER_ZONES.push(zone);
}

const ALL_ZONES = [...KANTO_ENCOUNTER_ZONES, ...DUNGEON_ENCOUNTER_ZONES];

const ROOM_TO_DUNGEON_ID = {
  viridian_forest: 'viridian_forest',
  mt_moon: 'mt_moon',
  mt_moon_b1f: 'mt_moon_b1f',
  mt_moon_b2f: 'mt_moon_b2f',
  mt_moon_east: 'mt_moon',
  digletts_cave: 'digletts_cave',
  digletts_cave_s: 'digletts_cave',
  rock_tunnel: 'rock_tunnel',
  rock_tunnel_b1f: 'rock_tunnel',
  rock_tunnel_n: 'rock_tunnel',
  rock_tunnel_s: 'rock_tunnel',
  power_plant: 'power_plant',
  pokemon_tower: 'pokemon_tower_lobby',
  pokemon_tower_2f: 'pokemon_tower_lobby',
  pokemon_tower_3f: 'pokemon_tower',
  pokemon_tower_4f: 'pokemon_tower_4f',
  pokemon_tower_5f: 'pokemon_tower_5f',
  pokemon_tower_6f: 'pokemon_tower_6f',
  pokemon_tower_7f: 'pokemon_tower_7f',
  lavender_tower: 'pokemon_tower_lobby',
  pokemon_mansion: 'pokemon_mansion',
  pokemon_mansion_2f: 'pokemon_mansion',
  pokemon_mansion_3f: 'pokemon_mansion',
  pokemon_mansion_b1f: 'pokemon_mansion',
  seafoam_islands: 'seafoam_islands',
  seafoam_islands_b1f: 'seafoam_islands_b1f',
  seafoam_islands_b2f: 'seafoam_islands_b2f',
  seafoam_islands_b3f: 'seafoam_islands_b3f',
  seafoam_islands_b4f: 'seafoam_islands_b4f',
  victory_road: 'victory_road',
  victory_road_2f: 'victory_road_2f',
  victory_road_3f: 'victory_road_3f',
  victory_road_s: 'victory_road',
  victory_road_n: 'victory_road',
  cerulean_cave: 'cerulean_cave',
  cerulean_cave_2f: 'cerulean_cave_2f',
  cerulean_cave_b1f: 'cerulean_cave_b1f',
  safari_zone_center: 'safari_zone_center',
  safari_zone_east: 'safari_zone_east',
  safari_zone_north: 'safari_zone_north',
  safari_zone_west: 'safari_zone_west',
};

const MAP_KEY_TO_ZONE_ID = {
  PalletTown: 'route_1',
  Route1: 'route_1',
  Route2: 'route_2',
  ViridianForest: 'viridian_forest',
  Route3: 'route_3',
  Route4: 'route_4',
  Route5: 'route_5',
  Route6: 'route_6',
  Route7: 'route_7',
  Route8: 'route_8',
  Route9: 'route_9',
  Route10: 'route_10',
  Route11: 'route_11',
  Route12: 'route_12_15',
  Route13: 'route_12_15',
  Route14: 'route_12_15',
  Route15: 'route_12_15',
  Route16: 'route_16_18',
  Route17: 'route_16_18',
  Route18: 'route_16_18',
  Route19: 'route_19_21_water',
  Route20: 'route_19_21_water',
  Route21: 'route_21_grass',
  Route22: 'route_22',
  Route23: 'route_23',
  Route24: 'route_24',
  Route25: 'route_25',
  CeruleanCity: 'route_4',
  FuchsiaCity: 'safari_zone',
  CinnabarIsland: 'route_21_grass',
};

export function getEncounterZoneById(id) {
  if (!id) return null;
  return (
    ALL_ZONES.find(
      (zone) => zone.id === id || (Array.isArray(zone.aliases) && zone.aliases.includes(id))
    ) || null
  );
}

export function getEncounterZoneByMapKey(mapKey, opts = {}) {
  const isWater = typeof opts === 'boolean' ? opts : Boolean(opts?.isWater);
  if (!mapKey) {
    return isWater ? getEncounterZoneById('route_19_21_water') : null;
  }
  const key = String(mapKey).trim();
  if (isWater) {
    if (key === 'CeruleanCity' || key === 'Route24' || key === 'Route25' || key === 'cerulean_city' || key === 'route_24') {
      return getEncounterZoneById('cerulean_river') || getEncounterZoneById('route_19_21_water');
    }
    if (key === 'Route19' || key === 'Route20' || key === 'Route21' || key === 'CinnabarIsland' || key === 'FuchsiaCity' || key === 'PalletTown') {
      return getEncounterZoneById('route_19_21_water');
    }
    return getEncounterZoneById('route_19_21_water');
  }
  const mappedId = MAP_KEY_TO_ZONE_ID[key] || key;
  return getEncounterZoneById(mappedId);
}

export function getDungeonEncounterZone(roomId) {
  if (!roomId) return null;
  const mapped = ROOM_TO_DUNGEON_ID[roomId] || roomId;
  return (
    DUNGEON_ENCOUNTER_ZONES.find((z) => z.id === mapped) ||
    ALL_ZONES.find((z) => z.id === mapped) ||
    null
  );
}

export function rollPokeredEncounter(zone) {
  const targetZone = typeof zone === 'string' ? getEncounterZoneById(zone) : zone;
  if (!targetZone || !Array.isArray(targetZone.slots) || targetZone.slots.length === 0) {
    return null;
  }
  const roll = Math.floor(Math.random() * 256);
  let slotIndex = POKERED_SLOT_THRESHOLDS.findIndex((threshold) => roll <= threshold);
  if (slotIndex < 0 || slotIndex >= targetZone.slots.length) {
    slotIndex = targetZone.slots.length - 1;
  }
  const slot = targetZone.slots[slotIndex];
  return {
    speciesId: slot.speciesId,
    level: slot.level,
  };
}

export const SUPER_ROD_GROUPS = {
  pallet_cinnabar: [
    { speciesId: 'staryujoe', level: 15, weight: 25 },
    { speciesId: 'tentacooljoe', level: 15, weight: 25 },
    { speciesId: 'shellderjoe', level: 15, weight: 20 },
    { speciesId: 'horseajoe', level: 23, weight: 15 },
    { speciesId: 'seadrajoe', level: 23, weight: 15 },
  ],
  viridian_celadon: [
    { speciesId: 'poliwagjoe', level: 15, weight: 30 },
    { speciesId: 'poliwhirljoe', level: 23, weight: 25 },
    { speciesId: 'goldeenjoe', level: 15, weight: 25 },
    { speciesId: 'slowpokejoe', level: 15, weight: 20 },
  ],
  cerulean_north: [
    { speciesId: 'psyduckjoe', level: 15, weight: 25 },
    { speciesId: 'goldeenjoe', level: 15, weight: 25 },
    { speciesId: 'krabbyjoe', level: 15, weight: 20 },
    { speciesId: 'seakingjoe', level: 23, weight: 15 },
    { speciesId: 'slowbrojoe', level: 23, weight: 15 },
  ],
  vermilion_harbor: [
    { speciesId: 'shellderjoe', level: 15, weight: 25 },
    { speciesId: 'krabbyjoe', level: 15, weight: 25 },
    { speciesId: 'tentacooljoe', level: 15, weight: 25 },
    { speciesId: 'horseajoe', level: 15, weight: 25 },
  ],
  silence_bridge: [
    { speciesId: 'tentacooljoe', level: 15, weight: 25 },
    { speciesId: 'krabbyjoe', level: 15, weight: 20 },
    { speciesId: 'goldeenjoe', level: 15, weight: 20 },
    { speciesId: 'magikarpjoe', level: 15, weight: 20 },
    { speciesId: 'gyaradosjoe', level: 23, weight: 15 },
  ],
  fuchsia_safari: [
    { speciesId: 'magikarpjoe', level: 15, weight: 20 },
    { speciesId: 'poliwagjoe', level: 15, weight: 20 },
    { speciesId: 'dratinijoe', level: 15, weight: 15 },
    { speciesId: 'psyduckjoe', level: 15, weight: 15 },
    { speciesId: 'slowpokejoe', level: 15, weight: 15 },
    { speciesId: 'krabbyjoe', level: 15, weight: 15 },
  ],
  seafoam_victory: [
    { speciesId: 'slowpokejoe', level: 23, weight: 20 },
    { speciesId: 'staryujoe', level: 23, weight: 20 },
    { speciesId: 'krabbyjoe', level: 23, weight: 20 },
    { speciesId: 'kinglerjoe', level: 23, weight: 20 },
    { speciesId: 'seadrajoe', level: 23, weight: 20 },
  ],
};

function resolveSuperRodGroup(zoneHint = '') {
  const z = String(zoneHint || '').toLowerCase();
  if (!z) return null;
  if (/safari|fuchsia/.test(z)) return SUPER_ROD_GROUPS.fuchsia_safari;
  if (/seafoam|route\s*23|victory/.test(z)) return SUPER_ROD_GROUPS.seafoam_victory;
  if (/route\s*(12|13|17|18)|silence/.test(z)) return SUPER_ROD_GROUPS.silence_bridge;
  if (/vermilion|harbor|route\s*(6|11)/.test(z)) return SUPER_ROD_GROUPS.vermilion_harbor;
  if (/cerulean|route\s*(4|24|25)/.test(z)) return SUPER_ROD_GROUPS.cerulean_north;
  if (/viridian|celadon|route\s*22/.test(z)) return SUPER_ROD_GROUPS.viridian_celadon;
  if (/pallet|cinnabar|route\s*(19|20|21)/.test(z)) return SUPER_ROD_GROUPS.pallet_cinnabar;
  return null;
}

export function rollFishingEncounter(rodId = 'old_rod', zoneHint = '') {
  const regional = rodId === 'super_rod' ? resolveSuperRodGroup(zoneHint) : null;
  const table = regional || FISHING_ENCOUNTERS[rodId] || FISHING_ENCOUNTERS.old_rod;
  if (!table || table.length === 0) return null;
  const total = table.reduce((acc, row) => acc + (row.weight || 1), 0);
  let r = Math.random() * total;
  for (const row of table) {
    r -= row.weight || 1;
    if (r <= 0) {
      return { speciesId: row.speciesId, level: row.level };
    }
  }
  const last = table[table.length - 1];
  return { speciesId: last.speciesId, level: last.level };
}
