import * as THREE from 'three';
import { instantiateModel, preloadModel } from '../engine/assetLoader.js';
import { SPECIES } from '../data/creatures.js';
import { KANTO_ENCOUNTER_ZONES, rollPokeredEncounter } from '../data/kantoEncounters.js';
import * as trainersMod from '../data/trainers.js';
import { ITEMS } from '../data/items.js';
import { audio } from '../engine/audio.js';

const {
  NPCS = {},
  TRAINERS = {},
  ITEM_ORBS = [],
  HIDDEN_ITEMS = [],
  ROUTE_SIGNS = [],
  STATIC_ENCOUNTERS = [],
  STORY_NPCS = [],
} = trainersMod;

export const ZONES = KANTO_ENCOUNTER_ZONES;

export const WORLD_BOUNDS = { minX: -120, maxX: 120, minZ: -120, maxZ: 120 };

const SEA_Y = -0.55;
const BRIDGE_DECK_Y = 0.42;
const BRIDGE_HALF_WIDTH = 1.65;

export const LEDGES = [
  {
    id: 'ledge_r1_1',
    name: 'Route 1 South Ledge',
    x: -77,
    z: 36,
    halfWidth: 3.0,
    thickness: 0.45,
    dirX: 0,
    dirZ: 1,
    jumpDist: 2.3,
  },
  {
    id: 'ledge_r1_2',
    name: 'Route 1 Ridge Ledge',
    x: -77,
    z: 24,
    halfWidth: 3.0,
    thickness: 0.45,
    dirX: 0,
    dirZ: 1,
    jumpDist: 2.3,
  },
  {
    id: 'ledge_r3',
    name: 'Route 3 Canyon Ledge',
    x: -49,
    z: -59,
    halfWidth: 3.0,
    thickness: 0.45,
    dirX: 0,
    dirZ: 1,
    jumpDist: 2.3,
  },
  {
    id: 'ledge_r9',
    name: 'Route 9 Cliff Ledge',
    x: 77,
    z: -72,
    halfWidth: 3.0,
    thickness: 0.45,
    dirX: 0,
    dirZ: 1,
    jumpDist: 2.3,
  },
];

const LANDMARKS = [
  // Pallet Town
  { id: 'pallet_house', kind: 'house', label: "Player's House", x: -83, z: 45 },
  { id: 'pallet_rival', kind: 'house', label: "Rival's House", x: -71, z: 45 },
  { id: 'prof_lab', kind: 'lab', label: "Prof. Joe's Lab", x: -71, z: 54.5 },

  // Viridian City
  { id: 'viridian_center', kind: 'center', label: 'Viridian Joe-Center', x: -84, z: 7 },
  { id: 'viridian_mart', kind: 'mart', label: 'Viridian Joe-Mart', x: -70, z: 7 },
  { id: 'viridian_gym', kind: 'gym', label: 'Viridian Gym', x: -70, z: -1.2 },

  // Pewter City
  { id: 'pewter_center', kind: 'center', label: 'Pewter Joe-Center', x: -85, z: -60 },
  { id: 'pewter_gym', kind: 'gym', label: 'Pewter Gym', x: -77, z: -68.2 },

  // Cerulean City
  { id: 'cerulean_center', kind: 'center', label: 'Cerulean Joe-Center', x: 28, z: -77 },
  { id: 'cerulean_gym', kind: 'gym', label: 'Cerulean Gym', x: 41, z: -78.2 },

  // Saffron City
  { id: 'saffron_center', kind: 'center', label: 'Saffron Joe-Center', x: 28, z: -33 },
  { id: 'saffron_gym', kind: 'gym', label: 'Saffron Gym', x: 42, z: -37.2 },
  { id: 'silph_co', kind: 'lab', label: 'Silph Co. HQ', x: 35, z: -42.4 },

  // Vermilion City
  { id: 'vermilion_center', kind: 'center', label: 'Vermilion Joe-Center', x: 28, z: 21 },
  { id: 'vermilion_gym', kind: 'gym', label: 'Vermilion Gym', x: 41, z: 20.8 },

  // Celadon City
  { id: 'celadon_mart', kind: 'mart', label: 'Celadon Dept. Store', x: -7, z: -41 },
  { id: 'celadon_gym', kind: 'gym', label: 'Celadon Gym', x: -13, z: -31.2 },
  { id: 'celadon_corner', kind: 'mart', label: 'Celadon Game Corner', x: -1, z: -31.2 },

  // Lavender Town
  { id: 'lavender_tower', kind: 'tower', label: 'Pokemon Tower', x: 95, z: -35 },

  // Fuchsia City
  { id: 'fuchsia_center', kind: 'center', label: 'Fuchsia Joe-Center', x: 0, z: 77 },
  { id: 'fuchsia_gym', kind: 'gym', label: 'Fuchsia Gym', x: 13, z: 76.8 },

  // Cinnabar Island
  { id: 'cinnabar_center', kind: 'center', label: 'Cinnabar Joe-Center', x: -84, z: 104 },
  { id: 'cinnabar_gym', kind: 'gym', label: 'Cinnabar Gym', x: -71, z: 103.8 },
  { id: 'pokemon_mansion', kind: 'lab', label: 'Pokemon Mansion', x: -84, z: 95.6 },

  // Indigo Plateau
  { id: 'indigo_league', kind: 'summit', label: 'Indigo Plateau League', x: -105, z: -83 },
];

export const DOORS = [
  // Pallet Town
  { doorId: 'house_1f', roomId: 'house_1f', label: "{PLAYER}'s House", x: -83, z: 47.8, exitX: -83, exitZ: 49.0 },
  { doorId: 'rival_house', roomId: 'rival_house', label: "{RIVAL}'s House", x: -71, z: 47.8, exitX: -71, exitZ: 49.0 },
  { doorId: 'prof_lab', roomId: 'prof_lab', label: "Prof. Joe's Lab", x: -71, z: 57.6, exitX: -71, exitZ: 59.0 },

  // Viridian City
  { doorId: 'joe_center', roomId: 'joe_center', label: 'Viridian Joe-Center', x: -84, z: 10.2, exitX: -84, exitZ: 11.5 },
  { doorId: 'joe_mart', roomId: 'joe_mart', label: 'Viridian Joe-Mart', x: -70, z: 10.2, exitX: -70, exitZ: 11.5 },
  { doorId: 'viridian_gym', roomId: 'viridian_gym', label: 'Viridian Gym', x: -70, z: 1.6, exitX: -70, exitZ: 3.0 },

  // Pewter City
  { doorId: 'pewter_gym', roomId: 'pewter_gym', label: 'Pewter Gym', x: -77, z: -65.4, exitX: -77, exitZ: -64.0 },
  { doorId: 'joe_center_pewter', roomId: 'joe_center', label: 'Pewter Joe-Center', x: -85, z: -56.8, exitX: -85, exitZ: -55.5 },

  // Cerulean City
  { doorId: 'cerulean_gym', roomId: 'cerulean_gym', label: 'Cerulean Gym', x: 41, z: -75.4, exitX: 41, exitZ: -74.0 },
  { doorId: 'joe_center_cerulean', roomId: 'joe_center', label: 'Cerulean Joe-Center', x: 28, z: -73.8, exitX: 28, exitZ: -72.5 },

  // Saffron City
  { doorId: 'saffron_gym', roomId: 'saffron_gym', label: 'Saffron Gym', x: 42, z: -34.4, exitX: 42, exitZ: -33.0 },
  { doorId: 'silph_co', roomId: 'silph_co', label: 'Silph Co. HQ', x: 35, z: -39.5, exitX: 35, exitZ: -38.1 },
  { doorId: 'joe_center_saffron', roomId: 'joe_center', label: 'Saffron Joe-Center', x: 28, z: -29.8, exitX: 28, exitZ: -28.5 },

  // Vermilion City
  { doorId: 'vermilion_gym', roomId: 'vermilion_gym', label: 'Vermilion Gym', x: 41, z: 23.6, exitX: 41, exitZ: 25.0 },
  { doorId: 'joe_center_vermilion', roomId: 'joe_center', label: 'Vermilion Joe-Center', x: 28, z: 24.2, exitX: 28, exitZ: 25.5 },

  // Celadon City
  { doorId: 'celadon_gym', roomId: 'celadon_gym', label: 'Celadon Gym', x: -13, z: -28.4, exitX: -13, exitZ: -27.0 },
  { doorId: 'joe_corner', roomId: 'joe_corner', label: 'Celadon Game Corner', x: -1, z: -28.4, exitX: -1, exitZ: -27.0 },
  { doorId: 'joe_mart_celadon', roomId: 'joe_mart', label: 'Celadon Dept. Store', x: -7, z: -37.8, exitX: -7, exitZ: -36.5 },

  // Lavender Town
  { doorId: 'pokemon_tower', roomId: 'pokemon_tower', label: 'Pokemon Tower', x: 95, z: -31.8, exitX: 95, exitZ: -30.5 },

  // Fuchsia City
  { doorId: 'fuchsia_gym', roomId: 'fuchsia_gym', label: 'Fuchsia Gym', x: 13, z: 79.6, exitX: 13, exitZ: 81.0 },
  { doorId: 'joe_center_fuchsia', roomId: 'joe_center', label: 'Fuchsia Joe-Center', x: 0, z: 80.2, exitX: 0, exitZ: 81.5 },

  // Cinnabar Island
  { doorId: 'cinnabar_gym', roomId: 'cinnabar_gym', label: 'Cinnabar Gym', x: -71, z: 106.6, exitX: -71, exitZ: 108.0 },
  { doorId: 'pokemon_mansion', roomId: 'pokemon_mansion', label: 'Pokemon Mansion', x: -84, z: 98.5, exitX: -84, exitZ: 99.9 },
  { doorId: 'joe_center_cinnabar', roomId: 'joe_center', label: 'Cinnabar Joe-Center', x: -84, z: 107.2, exitX: -84, exitZ: 108.5 },

  // Indigo Plateau
  { doorId: 'indigo_league', roomId: 'indigo_league', label: 'Indigo Plateau League', x: -105, z: -79.5, exitX: -105, exitZ: -78.0 },
];

export function getDoorExitPosition(doorOrRoomId) {
  const door =
    DOORS.find((d) => d.doorId === doorOrRoomId) ||
    DOORS.find((d) => d.roomId === doorOrRoomId);
  if (door) {
    return { x: door.exitX, z: door.exitZ, yaw: 0 };
  }
  return { x: -77, z: 50, yaw: Math.PI };
}

const SEA_BRIDGES = [
  // Route 21: Pallet South Shore -> Cinnabar Island
  { id: 'bridge_r21', points: [[-77, 58], [-77, 94]], halfWidth: BRIDGE_HALF_WIDTH, deckY: BRIDGE_DECK_Y },
  // Route 20 West: Cinnabar Island -> Seafoam Islands
  { id: 'bridge_r20', points: [[-64, 105], [-47, 105]], halfWidth: BRIDGE_HALF_WIDTH, deckY: BRIDGE_DECK_Y },
  // Route 19-20 East: Seafoam Islands -> Fuchsia Coast
  { id: 'bridge_r19', points: [[-28, 105], [7, 85], [7, 82]], halfWidth: BRIDGE_HALF_WIDTH, deckY: BRIDGE_DECK_Y },
  // Route 12-13 Silence Bridge North: Lavender/Route 11 -> Silence Peninsula
  { id: 'bridge_r12_n', points: [[91, 24], [91, 35], [81, 49]], halfWidth: BRIDGE_HALF_WIDTH, deckY: BRIDGE_DECK_Y },
  // Route 13-15 Silence Bridge South: Silence Peninsula -> Fuchsia City
  { id: 'bridge_r13_s', points: [[69, 62], [49, 77], [18, 77]], halfWidth: BRIDGE_HALF_WIDTH, deckY: BRIDGE_DECK_Y },
  // Route 16-18 Cycling Road Causeway: Route 16 -> Cycling Road -> Fuchsia
  { id: 'bridge_cycling', points: [[-35, -35], [-42, 14], [-21, 77], [-2, 77]], halfWidth: 1.85, deckY: BRIDGE_DECK_Y + 0.08 },
  // Route 24 Nugget Bridge
  { id: 'bridge_nugget', points: [[35, -80], [35, -94]], halfWidth: BRIDGE_HALF_WIDTH, deckY: BRIDGE_DECK_Y },
  // Cerulean Cave Bridge
  { id: 'bridge_cerulean_cave', points: [[33, -84], [24, -90]], halfWidth: BRIDGE_HALF_WIDTH, deckY: BRIDGE_DECK_Y },
];

const ROADS = [
  // Pallet Town streets & Lab spur
  { points: [[-83, 49], [-77, 49], [-71, 49]], width: 2.2 },
  { points: [[-77, 49], [-77, 59], [-71, 59]], width: 1.9 },
  // Route 1 (main bypass west of the 2 south ledges + straight ledge path)
  { points: [[-77, 49], [-77, 40], [-82.5, 36], [-82.5, 24], [-77, 19], [-77, 7]], width: 2.0 },
  { points: [[-77, 40], [-77, 19]], width: 1.6 },
  // Viridian City streets
  { points: [[-84, 11.5], [-77, 11.5], [-70, 11.5]], width: 2.2 },
  { points: [[-77, 7], [-77, 11.5]], width: 2.0 },
  { points: [[-70, 11.5], [-70, 3.0]], width: 1.8 },
  // Route 2 & Viridian Forest -> Pewter City
  { points: [[-77, 7], [-77, -38], [-77, -63]], width: 2.1 },
  // Pewter City streets
  { points: [[-85, -55.5], [-77, -55.5], [-77, -64.0]], width: 2.1 },
  // Route 3 -> Mt. Moon -> Route 4 -> Cerulean City
  { points: [[-77, -63], [-49, -63], [-21, -77], [7, -77], [35, -77]], width: 2.1 },
  // Cerulean City streets
  { points: [[28, -72.5], [35, -72.5], [41, -74.0]], width: 2.0 },
  { points: [[35, -77], [35, -72.5]], width: 1.9 },
  // Cerulean Cape (Route 24-25) & Cerulean Cave
  { points: [[35, -77], [35, -96], [56, -102]], width: 1.9 },
  { points: [[35, -84], [21, -92]], width: 1.8 },
  // Route 9 -> Route 10 (Rock Tunnel) -> Power Plant -> Lavender Town
  { points: [[35, -77], [77, -77], [91, -77], [91, -56], [91, -35]], width: 2.1 },
  { points: [[91, -56], [103, -49]], width: 1.8 },
  // Route 5 -> Saffron City -> Route 6 -> Vermilion City -> Route 11
  { points: [[35, -77], [35, -56], [35, -35], [35, -7], [35, 21]], width: 2.1 },
  { points: [[28, -28.5], [35, -28.5], [42, -33.0]], width: 2.0 },
  { points: [[35, -35], [35, -28.5]], width: 1.9 },
  { points: [[28, 25.5], [35, 25.5], [41, 25.0]], width: 2.0 },
  { points: [[35, 21], [35, 25.5]], width: 1.9 },
  { points: [[35, 21], [63, 21], [91, 21]], width: 2.1 },
  // Lavender -> Route 8 -> Saffron -> Route 7 -> Celadon -> Route 16
  { points: [[91, -35], [35, -35], [14, -35], [-7, -35], [-35, -35]], width: 2.1 },
  // Celadon City streets
  { points: [[-13, -27.0], [-7, -27.0], [-1, -27.0]], width: 2.1 },
  { points: [[-7, -27.0], [-7, -36.5]], width: 2.0 },
  // Cycling Road (Celadon/Route 16 -> Fuchsia)
  { points: [[-35, -35], [-42, 14], [-21, 77], [7, 77]], width: 2.1 },
  // Fuchsia City & Safari Zone
  { points: [[0, 81.5], [7, 81.5], [13, 81.0]], width: 2.0 },
  { points: [[7, 77], [7, 81.5]], width: 1.9 },
  { points: [[7, 77], [7, 58]], width: 2.0 },
  // Route 12-15 Silence Bridge (Lavender -> Silence Peninsula -> Fuchsia)
  { points: [[91, -35], [91, 35], [77, 56], [49, 77], [7, 77]], width: 2.0 },
  // Route 19-20 Seafoam Islands -> Cinnabar Island -> Route 21 -> Pallet Town
  { points: [[7, 77], [7, 85], [-38, 105], [-77, 105], [-77, 58]], width: 2.0 },
  // Cinnabar Island streets
  { points: [[-84, 108.5], [-77, 108.5], [-71, 108.0]], width: 2.0 },
  { points: [[-77, 105], [-77, 108.5]], width: 1.9 },
  // Route 22 -> Route 23 Victory Road -> Indigo Plateau
  { points: [[-77, 7], [-105, 7], [-105, -78]], width: 2.2 },
];

const TOWN_CENTERS = [
  { name: 'Pallet Town', x: -77, z: 49, r: 10.5 },
  { name: 'Viridian City', x: -77, z: 7, r: 11.0 },
  { name: 'Pewter City', x: -77, z: -63, r: 11.0 },
  { name: 'Cerulean City', x: 35, z: -77, r: 10.5 },
  { name: 'Saffron City', x: 35, z: -35, r: 11.0 },
  { name: 'Vermilion City', x: 35, z: 21, r: 10.5 },
  { name: 'Celadon City', x: -7, z: -35, r: 12.0 },
  { name: 'Lavender Town', x: 91, z: -35, r: 9.5 },
  { name: 'Fuchsia City', x: 7, z: 77, r: 10.5 },
  { name: 'Cinnabar Island', x: -77, z: 105, r: 11.0 },
  { name: 'Indigo Plateau', x: -105, z: -77, r: 11.0 },
];

const FALLBACK_STATICS = [
  { id: 'static_snorlax', speciesId: 'snorlaxjoe', name: 'Snorlajoe', level: 30, x: -32, z: -35, zone: 'Route 16 · Cycling Road Gate' },
  { id: 'static_articuno', speciesId: 'articunojoe', name: 'Articunojoe', level: 50, x: -41, z: 109, zone: 'Seafoam Islands' },
  { id: 'static_zapdos', speciesId: 'zapdosjoe', name: 'Zapdosjoe', level: 50, x: 105, z: -51, zone: 'Power Plant' },
  { id: 'static_moltres', speciesId: 'moltresjoe', name: 'Moltresjoe', level: 50, x: -108, z: -50, zone: 'Victory Road' },
  { id: 'static_mewtwo', speciesId: 'omnijoe', name: 'Mewtwojoe', level: 70, x: 21, z: -96, zone: 'Cerulean Cave', isMewtwo: true },
];

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? clamp01((wx * vx + wz * vz) / lenSq) : 0;
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

function minRoadDistance(x, z) {
  let minD = 999;
  for (let ri = 0; ri < ROADS.length; ri++) {
    const r = ROADS[ri];
    for (let i = 0; i < r.points.length - 1; i++) {
      const [ax, az] = r.points[i];
      const [bx, bz] = r.points[i + 1];
      const d = distToSegment(x, z, ax, az, bx, bz) - r.width;
      if (d < minD) minD = d;
    }
  }
  return minD;
}

function getBridgeAt(x, z) {
  for (let bi = 0; bi < SEA_BRIDGES.length; bi++) {
    const b = SEA_BRIDGES[bi];
    for (let i = 0; i < b.points.length - 1; i++) {
      const [ax, az] = b.points[i];
      const [bx, bz] = b.points[i + 1];
      if (distToSegment(x, z, ax, az, bx, bz) <= b.halfWidth) {
        return b;
      }
    }
  }
  return null;
}

function computeSeaMask(x, z) {
  // Southern Kanto Sea (south of z = 83)
  let sea = smoothstep(82, 88, z);

  // Western Bay (Route 21 sea corridor between Pallet south z=61 and Cinnabar, plus west of Cycling Road)
  const r21Sea =
    smoothstep(-93, -88, x) *
    (1 - smoothstep(-66, -61, x)) *
    smoothstep(61, 66, z) *
    (1 - smoothstep(86, 92, z));
  const westBay =
    smoothstep(-65, -59, x) *
    (1 - smoothstep(-51, -46, x)) *
    smoothstep(24, 30, z) *
    (1 - smoothstep(78, 84, z));
  sea = Math.max(sea, r21Sea, westBay);

  // Vermilion Harbor / Bay
  const vermilionBay =
    smoothstep(22, 27, x) *
    (1 - smoothstep(61, 66, x)) *
    smoothstep(29, 34, z) *
    (1 - smoothstep(66, 72, z));
  sea = Math.max(sea, vermilionBay);

  // Eastern Coastal Sea (east of Fuchsia/Silence Bridge)
  const eastSea = smoothstep(83, 89, x) * smoothstep(28, 34, z);
  const southEastBay = smoothstep(46, 54, x) * smoothstep(78, 85, z);
  sea = Math.max(sea, eastSea, southEastBay);

  // Cerulean Cave moat/river separating Cerulean Cave from Route 4/Cerulean City
  const ceruleanMoat =
    smoothstep(10, 14, x) *
    (1 - smoothstep(32, 36, x)) *
    smoothstep(-99, -95, z) *
    (1 - smoothstep(-85, -81, z));
  sea = Math.max(sea, ceruleanMoat * 0.95);

  // Land islands rising out of the sea
  const cinnabarDist = Math.hypot(x + 77, z - 105);
  const cinnabarIsland = 1 - smoothstep(11.5, 15.5, cinnabarDist);

  const seafoamDist = Math.hypot(x + 38, z - 105);
  const seafoamIsland = 1 - smoothstep(9.0, 12.5, seafoamDist);

  const silenceDist = Math.hypot(x - 77, z - 56);
  const silenceIsland = 1 - smoothstep(8.8, 12.0, silenceDist);

  const ceruleanCaveDist = Math.hypot(x - 21, z + 94);
  const ceruleanCaveIsland = 1 - smoothstep(6.8, 9.6, ceruleanCaveDist);

  // Keep Cycling Road land strip dry along its southern curve near (-21, 77)
  const cyclingLand =
    smoothstep(-47, -42, x) *
    (1 - smoothstep(-14, -10, x)) *
    smoothstep(70, 74, z) *
    (1 - smoothstep(80, 84, z));

  const landProtect = Math.max(
    cinnabarIsland,
    seafoamIsland,
    silenceIsland,
    ceruleanCaveIsland,
    cyclingLand
  );
  return clamp01(sea * (1 - landProtect));
}

export function getTerrainHeight(x, z) {
  const seaMask = computeSeaMask(x, z);

  // Flat city pads
  let cityFlat = 0;
  for (let i = 0; i < TOWN_CENTERS.length; i++) {
    const tc = TOWN_CENTERS[i];
    const d = Math.hypot(x - tc.x, z - tc.z);
    if (d < tc.r + 3) {
      cityFlat = Math.max(cityFlat, 1 - smoothstep(tc.r * 0.65, tc.r + 3, d));
    }
  }

  // Indigo Plateau & Victory Road highland climb (x < -92, z < 4)
  const indigoFactor = (1 - smoothstep(-95, -88, x)) * smoothstep(2, -72, z);
  const indigoClimb = indigoFactor * 2.6;

  // Mt. Moon / Route 3 / Rock Tunnel highland ripples
  const mtMoon = Math.max(0, 1 - Math.hypot(x + 21, z + 77) / 14) * 0.85;
  const rockTunnel = Math.max(0, 1 - Math.hypot(x - 91, z + 56) / 13) * 0.75;

  // Northern & Side Mountain Rim (only on land borders, never in southern ocean)
  const northRim = Math.max(0, -106 - z) * 0.34;
  const westRim = z < 45 ? Math.max(0, -112 - x) * 0.32 : 0;
  const eastRim = z < 32 ? Math.max(0, x - 112) * 0.32 : 0;

  // Gentle rolling landscape waves
  const waves =
    (Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.18 +
      Math.sin((x - z) * 0.045) * 0.12) *
    (1 - cityFlat * 0.9) *
    (1 - seaMask);

  let h = 0.34 + indigoClimb + mtMoon + rockTunnel + northRim + westRim + eastRim + waves;

  // Smooth roads
  const roadDist = minRoadDistance(x, z);
  if (roadDist < 1.2 && seaMask < 0.35) {
    const roadFlatten = clamp01(1 - (roadDist + 0.2) / 1.4);
    const targetRoadH = 0.26 + indigoClimb * 0.92 + mtMoon * 0.7 + rockTunnel * 0.7;
    h = THREE.MathUtils.lerp(h, targetRoadH, roadFlatten * 0.72);
  }

  if (cityFlat > 0) {
    const cityH = x < -92 && z < -60 ? 2.8 : 0.24;
    h = THREE.MathUtils.lerp(h, cityH, cityFlat * 0.88);
  }

  // Dip underwater in ocean/bay regions
  if (seaMask > 0) {
    h = THREE.MathUtils.lerp(h, -1.25, seaMask);
  }

  return h;
}

function getEffectiveGroundHeight(x, z) {
  const terrainY = getTerrainHeight(x, z);
  const bridge = getBridgeAt(x, z);
  if (bridge) {
    return Math.max(terrainY, bridge.deckY);
  }
  return terrainY;
}

function canWalkAt(x, z) {
  if (getBridgeAt(x, z)) return true;
  return getTerrainHeight(x, z) >= -0.22;
}

function parseFacingYaw(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const s = raw.toLowerCase();
    if (s === 'north' || s === 'n') return Math.PI;
    if (s === 'south' || s === 's') return 0;
    if (s === 'east' || s === 'e') return Math.PI * 0.5;
    if (s === 'west' || s === 'w') return -Math.PI * 0.5;
  }
  if (raw && typeof raw === 'object' && typeof raw.x === 'number' && typeof raw.z === 'number') {
    return Math.atan2(raw.x, raw.z);
  }
  return 0;
}

function createAlertSprite() {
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
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.78, 0.78, 0.78);
  sprite.renderOrder = 999;
  sprite.visible = false;
  return sprite;
}

export class Overworld {
  constructor(scene, camera, vfx, callbacks) {
    this.scene = scene;
    this.camera = camera;
    this.vfx = vfx;
    this.callbacks = callbacks || {};

    this.group = new THREE.Group();
    this.group.name = 'OverworldGroup';
    this.scene.add(this.group);

    this.obstacles = [];
    this.instancedBatches = [];
    this.props = [];
    this.wildCreatures = [];
    this.npcEntities = [];
    this.storyEntities = [];
    this.storyFlags = new Set();
    this.trainerEntities = [];
    this.orbEntities = [];
    this.signEntities = [];
    this.staticEntities = [];
    this.defeatedStatics = new Set();
    this.doors = DOORS.map((d) => ({ ...d }));
    this.legendaryEntity = null;
    this.legendaryRing = null;

    this.trainer = null;
    this.trainerPos = new THREE.Vector3(-77, 0, 50);
    this.trainerYaw = Math.PI; // facing North toward Pallet Town & Route 1
    this.cameraYaw = 0;
    this.cameraDist = 21.5;
    this.cameraPitch = 1.04;

    this.keys = new Set();
    this.draggingOrbit = false;
    this.lastPointerX = 0;
    this.stepAccum = 0;
    this.grassStepAccum = 0;
    this.repelStepAccum = 0;
    this.repelSteps = 0;
    this.leadLevel = 1;
    this.encounterCooldown = 0;
    this.doorCooldown = 0;
    this._guardCooldown = 0;
    this.hasStarter = true;
    this.nearShrine = false;
    this.currentZoneName = 'Pallet Town';
    this.currentPrompt = null;
    this._promptKey = '';
    this._trainerAlertPending = false;
    this._trainerApproach = null;
    this._ledgeJump = null;
    this.hiddenItemsFound = new Set();

    this.pondMesh = null;
    this.active = false;
    this._boundListeners = false;

    this.playerName = 'JOE';
    this.rivalName = 'EVIL JOE';
    this.graphicsQuality = 'high';
    this.animCullRadius = 42;
    this.grassSwayEnabled = true;
    this.grassBatches = [];

    this._frameCount = 0;
    this._camDesiredPos = new THREE.Vector3();
    this._scratchDummy = new THREE.Object3D();
    this._scratchMat4 = new THREE.Matrix4();
  }

  async init() {
    this._buildTerrain();
    this._buildWater();
    this._buildSeaBridges();
    this._buildLedges();
    await this._populateBuildingsAndLandmarks();
    this._buildPalletTownDetails();
    await this._populateInstancedProps();
    await this._spawnPlayer();
    await this._spawnNpcsAndTrainers();
    await this._spawnStoryNpcs();
    await this._spawnItemOrbs();
    await this._spawnWildCreatures();
    await this._spawnStaticEncounters();
    this._bindInput();
  }

  setActive(isActive) {
    this.active = isActive;
    this.group.visible = isActive;
    if (!isActive) {
      this.keys.clear();
      this.draggingOrbit = false;
      this._ledgeJump = null;
      this._clearTrainerApproach();
    } else if (this.trainer) {
      this._snapCamera();
    }
  }

  _snapCamera() {
    this.cameraYaw = 0;
    const camOffX =
      Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
    const camOffZ =
      Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
    const camOffY = Math.sin(this.cameraPitch) * this.cameraDist + 1.5;
    this.camera.position.set(
      this.trainerPos.x + camOffX,
      this.trainerPos.y + camOffY,
      this.trainerPos.z + camOffZ
    );
    this.camera.lookAt(
      this.trainerPos.x,
      this.trainerPos.y + 1.15,
      this.trainerPos.z
    );
  }

  getDoorExitPosition(doorOrRoomId) {
    return getDoorExitPosition(doorOrRoomId);
  }

  setTrainerPosition(x, z, yaw = Math.PI) {
    const y = getEffectiveGroundHeight(x, z);
    this.trainerPos.set(x, y, z);
    this.trainerYaw = yaw;
    this.doorCooldown = 0.85;
    if (this.trainer) {
      this.trainer.root.position.copy(this.trainerPos);
      this.trainer.root.rotation.y = this.trainerYaw;
      this.trainer.play('Idle');
    }
    if (this.active) {
      this._snapCamera();
    }
  }

  resetToShrine() {
    // Respawn safely in front of Viridian Joe-Center
    this.setTrainerPosition(-84, 11.5, 0);
    this.encounterCooldown = 2.5;
    this.stepAccum = 0;
    this.grassStepAccum = 0;
    this._clearTrainerApproach();
    this._ledgeJump = null;
  }

  fastTravelTo(x, z, yaw = Math.PI) {
    this.keys.clear();
    this.draggingOrbit = false;
    this._clearTrainerApproach();
    this._ledgeJump = null;
    this.stepAccum = 0;
    this.grassStepAccum = 0;
    this.encounterCooldown = 2.0;

    if (this.vfx && this.active) {
      this.vfx.spawnBurst(
        this.trainerPos.clone().add(new THREE.Vector3(0, 0.9, 0)),
        'Flying',
        22,
        4.2,
        0.6
      );
    }

    const resolved = this._resolveCollisions(x, z, 0.52);
    this.setTrainerPosition(resolved.x, resolved.z, yaw);

    this._snapCamera();

    if (this.vfx) {
      this.vfx.spawnBurst(
        this.trainerPos.clone().add(new THREE.Vector3(0, 0.9, 0)),
        'Evolve',
        28,
        4.6,
        0.75
      );
    }
    audio.playSelect?.();

    const activeZone = this._getZoneAt(this.trainerPos.x, this.trainerPos.z);
    const zoneLabel = this._computeZoneLabel(activeZone);
    if (zoneLabel !== this.currentZoneName) {
      this.currentZoneName = zoneLabel;
      this.callbacks.onZoneChange?.(zoneLabel);
    }
    this._promptKey = '';
    this.currentPrompt = null;
    this.callbacks.onInteractionPrompt?.(null);
    this._updateInteractionPrompt();
  }

  setNames({ playerName, rivalName } = {}) {
    if (typeof playerName === 'string' && playerName.trim()) {
      this.playerName = playerName.trim();
    }
    if (typeof rivalName === 'string' && rivalName.trim()) {
      this.rivalName = rivalName.trim();
    }
    this._promptKey = '';
    this.currentPrompt = null;
    this.callbacks.onInteractionPrompt?.(null);
    this._updateInteractionPrompt();
  }

  applyGraphicsQuality(quality = 'high') {
    const q = quality === 'balanced' ? 'balanced' : 'high';
    this.graphicsQuality = q;
    this.animCullRadius = q === 'balanced' ? 26 : 42;
    this.grassSwayEnabled = q === 'high';

    for (const instMesh of this.instancedBatches) {
      if (instMesh.userData?.defaultCastShadow) {
        instMesh.castShadow = q === 'high';
      }
    }
    if (this.pondMesh) {
      this.pondMesh.receiveShadow = q === 'high';
    }
    if (!this.grassSwayEnabled) {
      this._resetGrassSway();
    }
  }

  _resetGrassSway() {
    for (const batch of this.grassBatches) {
      const { instMesh, placements, bakedLocal } = batch;
      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        this._scratchDummy.position.set(p.x, p.y, p.z);
        this._scratchDummy.rotation.set(0, p.rotY || 0, 0);
        this._scratchDummy.scale.setScalar(p.scale || 1);
        this._scratchDummy.updateMatrix();
        if (bakedLocal) {
          this._scratchMat4.multiplyMatrices(this._scratchDummy.matrix, bakedLocal);
          instMesh.setMatrixAt(i, this._scratchMat4);
        } else {
          instMesh.setMatrixAt(i, this._scratchDummy.matrix);
        }
      }
      instMesh.instanceMatrix.needsUpdate = true;
    }
  }

  _formatTrainerName(tr) {
    if (!tr) return 'Trainer';
    if (typeof trainersMod.formatTrainerName === 'function') {
      return trainersMod.formatTrainerName(tr, this.rivalName);
    }
    let name = tr.name || 'Trainer';
    if (this.rivalName) {
      name = name.replace(/\{RIVAL\}/g, this.rivalName).replace(/\bVance\b/g, this.rivalName);
    }
    if (!tr.title) return name;
    return `${tr.title} ${name}`;
  }

  syncWorldState({
    defeatedTrainers,
    collectedOrbs,
    hiddenItemsFound,
    defeatedStatics,
    storyFlags,
    omnijoeDefeated,
    playerName,
    rivalName,
    repelSteps,
    leadLevel,
    party,
    hasStarter,
  } = {}) {
    if (typeof hasStarter === 'boolean') {
      this.hasStarter = hasStarter;
    }
    if (playerName || rivalName) {
      this.setNames({ playerName, rivalName });
    }
    if (typeof repelSteps === 'number' && Number.isFinite(repelSteps)) {
      this.repelSteps = Math.max(0, Math.floor(repelSteps));
      if (this.repelSteps === 0) this.repelStepAccum = 0;
    }
    if (typeof leadLevel === 'number' && Number.isFinite(leadLevel)) {
      this.leadLevel = Math.max(1, Math.floor(leadLevel));
    } else if (Array.isArray(party) && party.length > 0) {
      const lead = party.find((c) => c && c.hp > 0) || party[0];
      if (lead && typeof lead.level === 'number') {
        this.leadLevel = Math.max(1, Math.floor(lead.level));
      }
    }
    if (defeatedTrainers) {
      const set = defeatedTrainers instanceof Set ? defeatedTrainers : new Set(defeatedTrainers);
      for (const t of this.trainerEntities) {
        t.defeated = set.has(t.data.id);
      }
    }
    if (collectedOrbs) {
      const set = collectedOrbs instanceof Set ? collectedOrbs : new Set(collectedOrbs);
      for (const o of this.orbEntities) {
        o.collected = set.has(o.data.id);
        o.inst.root.visible = !o.collected;
      }
    }
    if (hiddenItemsFound) {
      this.hiddenItemsFound =
        hiddenItemsFound instanceof Set
          ? new Set(hiddenItemsFound)
          : new Set(hiddenItemsFound);
    }
    if (defeatedStatics) {
      const set = defeatedStatics instanceof Set ? defeatedStatics : new Set(defeatedStatics);
      this.defeatedStatics = new Set(set);
      for (const s of this.staticEntities) {
        s.defeated = set.has(s.id);
        s.inst.root.visible = !s.defeated;
      }
      if (this.legendaryRing) {
        this.legendaryRing.visible = !set.has('static_mewtwo');
      }
    }
    if (storyFlags) {
      const set = storyFlags instanceof Set ? storyFlags : new Set(storyFlags);
      this.storyFlags = new Set(set);
      for (const st of this.storyEntities) {
        const done = Boolean(st.storyFlag && set.has(st.storyFlag));
        st.collected = done;
        if (st.isPedestal && st.inst?.root) {
          st.inst.root.visible = !done;
        }
      }
      this._promptKey = '';
      this.currentPrompt = null;
      this._updateInteractionPrompt();
    }
    if (typeof omnijoeDefeated === 'boolean') {
      if (omnijoeDefeated) {
        this.markStaticDefeated('static_mewtwo');
      } else if (!defeatedStatics) {
        this.defeatedStatics.delete('static_mewtwo');
        const m2 = this.staticEntities.find((s) => s.id === 'static_mewtwo');
        if (m2) {
          m2.defeated = false;
          m2.inst.root.visible = true;
        }
        if (this.legendaryRing) this.legendaryRing.visible = true;
      }
    }
  }

  markTrainerDefeated(trainerId) {
    const found = this.trainerEntities.find((t) => t.data.id === trainerId);
    if (found) found.defeated = true;
    this.encounterCooldown = 2.0;
  }

  markOrbCollected(orbId) {
    const found = this.orbEntities.find((o) => o.data.id === orbId);
    if (found) {
      found.collected = true;
      found.inst.root.visible = false;
    }
  }

  markHiddenItemCollected(hiddenId) {
    if (!hiddenId) return;
    this.hiddenItemsFound.add(hiddenId);
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
  }

  markStaticDefeated(staticId) {
    if (!staticId) return;
    this.defeatedStatics.add(staticId);
    const found = this.staticEntities.find((s) => s.id === staticId);
    if (found) {
      found.defeated = true;
      found.inst.root.visible = false;
    }
    if (staticId === 'static_mewtwo') {
      if (this.legendaryEntity) this.legendaryEntity.defeated = true;
      if (this.legendaryRing) this.legendaryRing.visible = false;
    }
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
  }

  markLegendaryDefeated() {
    this.markStaticDefeated('static_mewtwo');
  }

  _getHiddenItems() {
    return Array.isArray(HIDDEN_ITEMS) && HIDDEN_ITEMS.length > 0
      ? HIDDEN_ITEMS
      : Array.isArray(trainersMod.HIDDEN_ITEMS)
      ? trainersMod.HIDDEN_ITEMS
      : [];
  }

  scanHiddenItems() {
    const items = this._getHiddenItems().filter((h) => h && !this.hiddenItemsFound.has(h.id));
    if (items.length === 0) {
      return { found: false, distance: null, direction: null, item: null };
    }

    let nearest = null;
    let nearestDist = Infinity;
    for (const h of items) {
      const hx = h.x ?? h.pos?.x ?? 0;
      const hz = h.z ?? h.pos?.z ?? 0;
      const d = Math.hypot(hx - this.trainerPos.x, hz - this.trainerPos.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = h;
      }
    }

    if (!nearest) {
      return { found: false, distance: null, direction: null, item: null };
    }

    const hx = nearest.x ?? nearest.pos?.x ?? 0;
    const hz = nearest.z ?? nearest.pos?.z ?? 0;
    const dx = hx - this.trainerPos.x;
    const dz = hz - this.trainerPos.z;
    const distance = Math.round(nearestDist * 10) / 10;

    let direction = 'Right here';
    if (nearestDist > 2.2) {
      const deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
      const norm = ((deg % 360) + 360) % 360;
      const dirs = [
        'North',
        'Northeast',
        'East',
        'Southeast',
        'South',
        'Southwest',
        'West',
        'Northwest',
      ];
      direction = dirs[Math.round(norm / 45) % 8];
    }

    const itemY = getEffectiveGroundHeight(hx, hz) + 0.45;
    this.vfx?.spawnBurst(new THREE.Vector3(hx, itemY, hz), 'Catch', 34, 4.8, 1.15);
    if (nearestDist > 10 && nearestDist > 1e-3) {
      const ux = dx / nearestDist;
      const uz = dz / nearestDist;
      const px = this.trainerPos.x + ux * 2.4;
      const pz = this.trainerPos.z + uz * 2.4;
      this.vfx?.spawnBurst(
        new THREE.Vector3(px, getEffectiveGroundHeight(px, pz) + 0.85, pz),
        'Electric',
        16,
        3.2,
        0.7
      );
    }

    return { found: true, distance, direction, item: nearest };
  }

  markWildDefeated(wildRef) {
    if (!wildRef) return;
    wildRef.alive = false;
    wildRef.inst.root.visible = false;
    wildRef.respawnTimer = 14.0;
  }

  _buildTerrain() {
    const size = 244;
    const segs = 160;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cMeadow = new THREE.Color('#5cb85c');
    const cMeadowAlt = new THREE.Color('#449d44');
    const cForest = new THREE.Color('#2f7a3e');
    const cCityPlaza = new THREE.Color('#cfc6b0');
    const cRoad = new THREE.Color('#dec89a');
    const cRoadRock = new THREE.Color('#b6b1a6');
    const cRock = new THREE.Color('#8c7a6b');
    const cVolcano = new THREE.Color('#9c4432');
    const cSand = new THREE.Color('#e8d5a3');
    const cFrost = new THREE.Color('#dce8f5');
    const cMystic = new THREE.Color('#8f7ac7');
    const cGrassMeadow = new THREE.Color('#2c7a38');
    const cGrassForest = new THREE.Color('#1f612d');
    const cGrassRock = new THREE.Color('#826846');
    const cGrassCave = new THREE.Color('#5b5470');
    const cGrassEmber = new THREE.Color('#a6542d');
    const cGrassFrost = new THREE.Color('#6f49b5');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      const n = 0.5 + 0.5 * Math.sin(x * 0.16) * Math.cos(z * 0.16);
      tmp.copy(cMeadow).lerp(cMeadowAlt, n * 0.65);

      // Viridian Forest deep green
      const vfMix = 1 - smoothstep(10, 18, Math.hypot(x + 77, z + 38));
      if (vfMix > 0) tmp.lerp(cForest, vfMix * 0.72);

      // Northern mountains / Mt. Moon / Rock Tunnel / Route 3 & 9 rocky tones
      const rockMix = Math.max(
        smoothstep(-62, -88, z) * (1 - smoothstep(10, 48, x)) * 0.65,
        1 - smoothstep(8, 16, Math.hypot(x + 21, z + 77)),
        1 - smoothstep(8, 16, Math.hypot(x - 91, z + 56)),
        smoothstep(-102, -114, z)
      );
      if (rockMix > 0) tmp.lerp(cRock, clamp01(rockMix) * 0.75);

      // Indigo Plateau royal slate/stone
      const indigoMix = (1 - smoothstep(-94, -86, x)) * smoothstep(0, -68, z);
      if (indigoMix > 0) tmp.lerp(cRoadRock, indigoMix * 0.78);

      // Cinnabar volcanic stone
      const cinnabarMix = 1 - smoothstep(7, 14, Math.hypot(x + 77, z - 105));
      if (cinnabarMix > 0) tmp.lerp(cVolcano, cinnabarMix * 0.55);

      // Seafoam icy snow
      const seafoamMix = 1 - smoothstep(5, 11, Math.hypot(x + 38, z - 105));
      if (seafoamMix > 0) tmp.lerp(cFrost, seafoamMix * 0.85);

      // Lavender & Cerulean Cave mystic tint
      const mysticMix = Math.max(
        1 - smoothstep(7, 14, Math.hypot(x - 91, z + 30)),
        1 - smoothstep(6, 12, Math.hypot(x - 21, z + 92))
      );
      if (mysticMix > 0) tmp.lerp(cMystic, mysticMix * 0.48);

      // City Plazas
      for (let ti = 0; ti < TOWN_CENTERS.length; ti++) {
        const tc = TOWN_CENTERS[ti];
        const td = Math.hypot(x - tc.x, z - tc.z);
        if (td < tc.r) {
          tmp.lerp(cCityPlaza, clamp01(1 - td / tc.r) * 0.75);
        }
      }

      // Roads
      const rd = minRoadDistance(x, z);
      if (rd < 0.75 && y >= -0.2) {
        const roadMix = clamp01(1 - (rd + 0.1) / 0.85);
        tmp.lerp(rockMix > 0.45 || indigoMix > 0.45 ? cRoadRock : cRoad, roadMix * 0.8);
      }

      // Sandy beaches near coastal sea transitions
      const seaMask = computeSeaMask(x, z);
      if (seaMask > 0.04 && seaMask < 0.58) {
        const sandMix = 1 - Math.abs(seaMask - 0.3) / 0.3;
        tmp.lerp(cSand, clamp01(sandMix) * 0.88);
      }

      // Wild encounter tall-grass patches
      for (let zi = 0; zi < ZONES.length; zi++) {
        const zone = ZONES[zi];
        const dz = Math.hypot(x - zone.center.x, z - zone.center.z);
        if (dz < zone.radius) {
          const zCol =
            zone.biome === 'forest'
              ? cGrassForest
              : zone.biome === 'rock'
              ? cGrassRock
              : zone.biome === 'cave'
              ? cGrassCave
              : zone.biome === 'ember'
              ? cGrassEmber
              : zone.biome === 'frost'
              ? cGrassFrost
              : cGrassMeadow;
          tmp.lerp(zCol, 0.58 * (1 - dz / zone.radius));
        }
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  _buildWater() {
    const geo = new THREE.PlaneGeometry(250, 250, 16, 16);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.18,
      metalness: 0.22,
      transparent: true,
      opacity: 0.84,
    });
    this.pondMesh = new THREE.Mesh(geo, mat);
    this.pondMesh.position.set(0, SEA_Y, 0);
    this.pondMesh.receiveShadow = this.graphicsQuality === 'high';
    this.group.add(this.pondMesh);
  }

  _buildSeaBridges() {
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xa16207,
      roughness: 0.86,
      flatShading: true,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x713f12,
      roughness: 0.9,
      flatShading: true,
    });

    for (const bridge of SEA_BRIDGES) {
      const w = bridge.halfWidth * 2;
      for (let i = 0; i < bridge.points.length - 1; i++) {
        const [ax, az] = bridge.points[i];
        const [bx, bz] = bridge.points[i + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 0.2) continue;

        const cx = (ax + bx) * 0.5;
        const cz = (az + bz) * 0.5;
        const yaw = Math.atan2(dx, dz);

        const segGrp = new THREE.Group();
        segGrp.position.set(cx, bridge.deckY, cz);
        segGrp.rotation.y = yaw;

        const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, len + 0.9), deckMat);
        deck.position.y = -0.11;
        deck.castShadow = true;
        deck.receiveShadow = true;
        segGrp.add(deck);

        for (const side of [-1, 1]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, len + 0.6), railMat);
          rail.position.set(side * (bridge.halfWidth - 0.1), 0.1, 0);
          rail.castShadow = true;
          segGrp.add(rail);
        }

        const postCount = Math.max(2, Math.floor(len / 6));
        for (let pi = 0; pi <= postCount; pi++) {
          const pz = -len * 0.5 + (pi / postCount) * len;
          for (const side of [-1, 1]) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.5, 0.24), railMat);
            post.position.set(side * (bridge.halfWidth - 0.1), -0.6, pz);
            segGrp.add(post);
          }
        }

        this.group.add(segGrp);
      }
    }
  }

  _buildLedges() {
    for (const ledge of LEDGES) {
      const grp = new THREE.Group();
      const baseY = getTerrainHeight(ledge.x, ledge.z);
      const isRock = ledge.z < -40;

      const bodyColor = isRock ? 0x64748b : 0x7c4a2d;
      const lipColor = isRock ? 0x94a3b8 : 0x5c3721;
      const cliffColor = isRock ? 0x334155 : 0x3d2314;

      const w = ledge.halfWidth * 2;
      const bodyGeo = new THREE.BoxGeometry(w, 0.46, 0.72);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: bodyColor,
        roughness: 0.92,
        flatShading: true,
      });
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      bodyMesh.position.set(0, 0.16, 0);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      grp.add(bodyMesh);

      const capGeo = new THREE.BoxGeometry(w + 0.12, 0.14, 0.84);
      const capMat = new THREE.MeshStandardMaterial({
        color: lipColor,
        roughness: 0.88,
        flatShading: true,
      });
      const capMesh = new THREE.Mesh(capGeo, capMat);
      capMesh.position.set(0, 0.42, 0.04);
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      grp.add(capMesh);

      const cliffGeo = new THREE.BoxGeometry(w + 0.04, 0.34, 0.12);
      const cliffMat = new THREE.MeshStandardMaterial({
        color: cliffColor,
        roughness: 0.96,
        flatShading: true,
      });
      const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
      cliffMesh.position.set(0, 0.16, 0.38);
      grp.add(cliffMesh);

      grp.position.set(ledge.x, baseY - 0.06, ledge.z);
      this.group.add(grp);
    }
  }

  async _populateBuildingsAndLandmarks() {
    // 1. GLB Buildings: Prof. Joe's Lab, 7 Joe-Centers, 2 Joe-Marts
    const glbBuildings = [
      { url: '/models/props/lab_building.glb', x: -71, z: 54.5, height: 5.0, radius: 2.5, fallbackColor: 0xe2e8f0 },
      // Joe-Centers
      { url: '/models/props/joecenter.glb', x: -84, z: 7, height: 4.7, radius: 2.5, fallbackColor: 0xf43f5e },
      { url: '/models/props/joecenter.glb', x: -85, z: -60, height: 4.7, radius: 2.5, fallbackColor: 0xf43f5e },
      { url: '/models/props/joecenter.glb', x: 28, z: -77, height: 4.7, radius: 2.5, fallbackColor: 0xf43f5e },
      { url: '/models/props/joecenter.glb', x: 28, z: -33, height: 4.7, radius: 2.5, fallbackColor: 0xf43f5e },
      { url: '/models/props/joecenter.glb', x: 28, z: 21, height: 4.7, radius: 2.5, fallbackColor: 0xf43f5e },
      { url: '/models/props/joecenter.glb', x: 0, z: 77, height: 4.7, radius: 2.5, fallbackColor: 0xf43f5e },
      { url: '/models/props/joecenter.glb', x: -84, z: 104, height: 4.7, radius: 2.5, fallbackColor: 0xf43f5e },
      // Joe-Marts
      { url: '/models/props/joemart.glb', x: -70, z: 7, height: 4.5, radius: 2.5, fallbackColor: 0x3b82f6 },
      { url: '/models/props/joemart.glb', x: -7, z: -41, height: 4.8, radius: 2.5, fallbackColor: 0x3b82f6 },
    ];

    for (const b of glbBuildings) {
      const inst = await instantiateModel(b.url, {
        targetHeight: b.height,
        fallbackColor: b.fallbackColor,
      });
      inst.root.position.set(b.x, getTerrainHeight(b.x, b.z) - 0.04, b.z);
      this.group.add(inst.root);
      this.props.push(inst);
      this.obstacles.push({ x: b.x, z: b.z, radius: b.radius });
    }

    // 2. Pallet Town Houses (Player's House & Rival's House)
    this._buildStylizedBuilding({
      x: -83,
      z: 45,
      width: 4.1,
      depth: 3.6,
      wallHeight: 2.35,
      roofHeight: 1.55,
      wallColor: 0xf8fafc,
      roofColor: 0xdc2626,
      trimColor: 0x1e293b,
      doorColor: 0x7c2d12,
      obstacleRadius: 2.15,
    });
    this._buildStylizedBuilding({
      x: -71,
      z: 45,
      width: 4.1,
      depth: 3.6,
      wallHeight: 2.35,
      roofHeight: 1.55,
      wallColor: 0xfef3c7,
      roofColor: 0x2563eb,
      trimColor: 0x1e293b,
      doorColor: 0x7c2d12,
      boxCollider: { hw: 2.05, hd: 1.8 },
    });

    // 3. Celadon Game Corner
    this._buildStylizedBuilding({
      x: -1,
      z: -31.2,
      width: 3.8,
      depth: 3.4,
      wallHeight: 2.55,
      roofHeight: 1.35,
      wallColor: 0xfff1f2,
      roofColor: 0xb91c1c,
      trimColor: 0xfacc15,
      doorColor: 0x312e81,
      hasNeonBand: true,
      obstacleRadius: 2.15,
    });

    // 4. All 8 Kanto Gym Halls
    const gymSpecs = [
      { x: -77, z: -68.2, roof: 0x78716c, trim: 0xd6d3d1 }, // Pewter (Rock)
      { x: 41, z: -78.2, roof: 0x0284c7, trim: 0xbae6fd },  // Cerulean (Water)
      { x: 41, z: 20.8, roof: 0xeab308, trim: 0x1e293b },   // Vermilion (Electric)
      { x: -13, z: -31.2, roof: 0x16a34a, trim: 0xbbf7d0 }, // Celadon (Grass)
      { x: 13, z: 76.8, roof: 0x7e22ce, trim: 0xe9d5ff },   // Fuchsia (Poison)
      { x: 42, z: -37.2, roof: 0xdb2777, trim: 0xfbcfe8 },  // Saffron (Psychic)
      { x: -71, z: 103.8, roof: 0xdc2626, trim: 0xfde047 }, // Cinnabar (Fire)
      { x: -70, z: -1.2, roof: 0xb45309, trim: 0xfef08a },  // Viridian (Ground)
    ];
    for (const g of gymSpecs) {
      this._buildStylizedBuilding({
        x: g.x,
        z: g.z,
        width: 4.3,
        depth: 3.6,
        wallHeight: 2.6,
        roofHeight: 1.5,
        wallColor: 0xf1f5f9,
        roofColor: g.roof,
        trimColor: g.trim,
        doorColor: 0x1e293b,
        obstacleRadius: 2.15,
      });
    }

    // 5. Lavender Town Pokemon Tower, Saffron Silph Co. HQ, Cinnabar Pokemon Mansion & Indigo Plateau League Hall
    this._buildStylizedBuilding({
      x: 95,
      z: -35,
      width: 4.2,
      depth: 4.0,
      wallHeight: 4.8,
      roofHeight: 2.0,
      wallColor: 0xede9fe,
      roofColor: 0x6d28d9,
      trimColor: 0x3b0764,
      doorColor: 0x4c1d95,
      boxCollider: { hw: 2.1, hd: 2.0 },
    });
    this._buildStylizedBuilding({
      x: 35,
      z: -42.4,
      width: 5.0,
      depth: 3.6,
      wallHeight: 5.4,
      roofHeight: 1.4,
      wallColor: 0xe2e8f0,
      roofColor: 0x0284c7,
      trimColor: 0x0f172a,
      doorColor: 0x1e293b,
      hasNeonBand: true,
      boxCollider: { hw: 2.5, hd: 1.8 },
    });
    this._buildStylizedBuilding({
      x: -84,
      z: 95.6,
      width: 4.6,
      depth: 3.6,
      wallHeight: 2.9,
      roofHeight: 1.4,
      wallColor: 0x9ca3af,
      roofColor: 0x7f1d1d,
      trimColor: 0x451a03,
      doorColor: 0x292524,
      boxCollider: { hw: 2.3, hd: 1.8 },
    });
    this._buildStylizedBuilding({
      x: -105,
      z: -83,
      width: 5.8,
      depth: 4.2,
      wallHeight: 3.5,
      roofHeight: 2.1,
      wallColor: 0xe2e8f0,
      roofColor: 0x4f46e5,
      trimColor: 0xfacc15,
      doorColor: 0x1e1b4b,
      hasNeonBand: true,
      obstacleRadius: 2.65,
    });

    // 6. Red Welcome Door Mats
    this._buildDoorMats();

    // 7. Landmark Gates (Indigo Plateau Gate & Safari Zone Gate)
    const gates = [
      { x: -105, z: -74, h: 5.4, col: 0xa855f7 },
      { x: 7, z: 66, h: 5.0, col: 0x22c55e },
    ];
    for (const g of gates) {
      const gate = await instantiateModel('/models/props/gym_gate.glb', {
        targetHeight: g.h,
        fallbackColor: g.col,
      });
      gate.root.position.set(g.x, getTerrainHeight(g.x, g.z) - 0.05, g.z);
      this.group.add(gate.root);
      this.props.push(gate);
      this.obstacles.push({ x: g.x - 2.3, z: g.z, radius: 0.72 });
      this.obstacles.push({ x: g.x + 2.3, z: g.z, radius: 0.72 });
    }

    // 8. Route Signs
    const signList =
      Array.isArray(ROUTE_SIGNS) && ROUTE_SIGNS.length > 0
        ? ROUTE_SIGNS
        : [
            { id: 'sign_pallet', title: 'Pallet Town', x: -73.5, z: 42.5, rotY: 0, lines: ['PALLET TOWN: Shades of your journey await!'] },
            { id: 'sign_viridian', title: 'Viridian City', x: -73.5, z: 14.5, rotY: 0, lines: ['VIRIDIAN CITY: The Eternally Green Paradise.'] },
            { id: 'sign_pewter', title: 'Pewter City', x: -73.5, z: -56.5, rotY: 0, lines: ['PEWTER CITY: A Stone Gray City! Pewter Gym ahead.'] },
            { id: 'sign_cerulean', title: 'Cerulean City', x: 31.5, z: -70.5, rotY: 0, lines: ['CERULEAN CITY: A Mysterious, Blue Aura Surrounds It!'] },
            { id: 'sign_indigo', title: 'Indigo Plateau', x: -101.5, z: -71.5, rotY: 0, lines: ['INDIGO PLATEAU: The Ultimate Goal of Trainers!'] },
          ];
    for (const s of signList) {
      const x = s.x ?? s.pos?.x ?? 0;
      const z = s.z ?? s.pos?.z ?? 0;
      const rotY =
        typeof s.rotY === 'number'
          ? s.rotY
          : s.yaw !== undefined
          ? parseFacingYaw(s.yaw)
          : 0;
      const sign = await instantiateModel('/models/props/route_sign.glb', {
        targetHeight: 1.45,
        fallbackColor: 0xa16207,
      });
      sign.root.position.set(x, getEffectiveGroundHeight(x, z) - 0.03, z);
      sign.root.rotation.y = rotY;
      this.group.add(sign.root);
      this.props.push(sign);
      this.obstacles.push({ x, z, radius: 0.45 });
      this.signEntities.push({ data: s, inst: sign, x, z });
    }
  }

  async _addInstancedProp(
    url,
    placements,
    { targetHeight = 1.0, castShadow = true, receiveShadow = true, fallbackColor = 0x64748b, obstacleRadius = 0, isGrass = false } = {}
  ) {
    if (!placements || placements.length === 0) return;

    const entry = await preloadModel(url);
    const dummy = new THREE.Object3D();
    const mat4 = new THREE.Matrix4();

    if (entry.isFallback || !entry.gltf) {
      const geo = new THREE.ConeGeometry(targetHeight * 0.3, targetHeight, 6);
      geo.translate(0, targetHeight * 0.5, 0);
      const mat = new THREE.MeshStandardMaterial({
        color: fallbackColor,
        roughness: 0.85,
        flatShading: true,
      });
      const instMesh = new THREE.InstancedMesh(geo, mat, placements.length);
      instMesh.userData.defaultCastShadow = castShadow;
      instMesh.castShadow = castShadow && this.graphicsQuality === 'high';
      instMesh.receiveShadow = receiveShadow;
      placements.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY || 0, 0);
        dummy.scale.setScalar(p.scale || 1);
        dummy.updateMatrix();
        instMesh.setMatrixAt(i, dummy.matrix);
        if (obstacleRadius > 0) {
          this.obstacles.push({ x: p.x, z: p.z, radius: obstacleRadius * (p.scale || 1) });
        }
      });
      instMesh.instanceMatrix.needsUpdate = true;
      this.group.add(instMesh);
      this.instancedBatches.push(instMesh);
      if (isGrass) {
        this.grassBatches.push({ instMesh, placements, bakedLocal: null });
      }
      return;
    }

    const { gltf, rawBox, rawSize, rawCenter } = entry;
    const rootScene = gltf.scene || gltf.scenes[0];
    rootScene.updateMatrixWorld(true);
    const baseScale = rawSize.y > 1e-4 ? targetHeight / rawSize.y : 1.0;

    const rootInv = new THREE.Matrix4().copy(rootScene.matrixWorld).invert();
    const normMat = new THREE.Matrix4().makeTranslation(
      -rawCenter.x * baseScale,
      -rawBox.min.y * baseScale,
      -rawCenter.z * baseScale
    );
    normMat.multiply(new THREE.Matrix4().makeScale(baseScale, baseScale, baseScale));

    const childMeshes = [];
    rootScene.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        const localMat = new THREE.Matrix4().multiplyMatrices(rootInv, obj.matrixWorld);
        const bakedLocal = new THREE.Matrix4().multiplyMatrices(normMat, localMat);
        childMeshes.push({
          geometry: obj.geometry,
          material: obj.material,
          bakedLocal,
        });
      }
    });

    for (const cm of childMeshes) {
      const instMesh = new THREE.InstancedMesh(cm.geometry, cm.material, placements.length);
      instMesh.userData.defaultCastShadow = castShadow;
      instMesh.castShadow = castShadow && this.graphicsQuality === 'high';
      instMesh.receiveShadow = receiveShadow;
      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY || 0, 0);
        dummy.scale.setScalar(p.scale || 1);
        dummy.updateMatrix();
        mat4.multiplyMatrices(dummy.matrix, cm.bakedLocal);
        instMesh.setMatrixAt(i, mat4);
      }
      instMesh.instanceMatrix.needsUpdate = true;
      this.group.add(instMesh);
      this.instancedBatches.push(instMesh);
      if (isGrass) {
        this.grassBatches.push({ instMesh, placements, bakedLocal: cm.bakedLocal });
      }
    }

    if (obstacleRadius > 0) {
      for (const p of placements) {
        this.obstacles.push({ x: p.x, z: p.z, radius: obstacleRadius * (p.scale || 1) });
      }
    }
  }

  _buildStylizedBuilding({
    x,
    z,
    width = 4.0,
    depth = 3.5,
    wallHeight = 2.3,
    roofHeight = 1.5,
    wallColor = 0xf8fafc,
    roofColor = 0xdc2626,
    trimColor = 0x1e293b,
    doorColor = 0x7c2d12,
    hasNeonBand = false,
    obstacleRadius = 2.15,
    boxCollider = null,
  }) {
    const grp = new THREE.Group();
    const baseY = getTerrainHeight(x, z) - 0.04;
    grp.position.set(x, baseY, z);

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.24, 0.22, depth + 0.24),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, flatShading: true })
    );
    plinth.position.y = 0.11;
    plinth.receiveShadow = true;
    grp.add(plinth);

    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(width, wallHeight, depth),
      new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.85, flatShading: true })
    );
    walls.position.y = 0.22 + wallHeight * 0.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    grp.add(walls);

    const roofShape = new THREE.Shape();
    const halfW = width * 0.5 + 0.28;
    roofShape.moveTo(-halfW, 0);
    roofShape.lineTo(0, roofHeight);
    roofShape.lineTo(halfW, 0);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: depth + 0.44,
      bevelEnabled: false,
    });
    roofGeo.translate(0, 0, -(depth + 0.44) * 0.5);
    const roofMat = new THREE.MeshStandardMaterial({
      color: roofColor,
      roughness: 0.72,
      flatShading: true,
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 0.22 + wallHeight;
    roof.castShadow = true;
    roof.receiveShadow = true;
    grp.add(roof);

    const eave = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.36, 0.14, depth + 0.36),
      new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.75, flatShading: true })
    );
    eave.position.y = 0.22 + wallHeight - 0.04;
    grp.add(eave);

    const frontZ = depth * 0.5 + 0.02;
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 1.56, 0.1),
      new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.7 })
    );
    doorFrame.position.set(0, 0.22 + 0.78, frontZ);
    grp.add(doorFrame);

    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 1.4, 0.12),
      new THREE.MeshStandardMaterial({ color: doorColor, roughness: 0.65 })
    );
    doorPanel.position.set(0, 0.22 + 0.72, frontZ + 0.02);
    grp.add(doorPanel);

    const winFrameMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.7 });
    const winGlassMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.22,
      roughness: 0.25,
    });
    for (const wx of [-width * 0.3, width * 0.3]) {
      const wf = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.76, 0.08), winFrameMat);
      wf.position.set(wx, 0.22 + wallHeight * 0.56, frontZ);
      grp.add(wf);
      const wg = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.58, 0.1), winGlassMat);
      wg.position.set(wx, 0.22 + wallHeight * 0.56, frontZ + 0.01);
      grp.add(wg);
    }

    if (hasNeonBand) {
      const neonMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      });
      const band = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, 0.24, depth + 0.18), neonMat);
      band.position.y = 0.22 + wallHeight - 0.32;
      grp.add(band);

      const signBox = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.44, 0.14),
        new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          emissive: 0xef4444,
          emissiveIntensity: 0.45,
          roughness: 0.4,
        })
      );
      signBox.position.set(0, 0.22 + wallHeight - 0.32, frontZ + 0.08);
      grp.add(signBox);
    }

    this.group.add(grp);
    if (boxCollider && typeof boxCollider.hw === 'number' && typeof boxCollider.hd === 'number') {
      this.obstacles.push({ x, z, hw: boxCollider.hw, hd: boxCollider.hd });
    } else {
      this.obstacles.push({ x, z, radius: obstacleRadius });
    }
  }

  _buildDoorMats() {
    const borderMat = new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.85 });
    const matFill = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.25,
      roughness: 0.8,
    });
    for (const d of this.doors) {
      const y = getEffectiveGroundHeight(d.x, d.z) + 0.04;
      const matGrp = new THREE.Group();
      matGrp.position.set(d.x, y, d.z);

      const base = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.05, 0.92), borderMat);
      base.receiveShadow = true;
      matGrp.add(base);

      const inner = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.68), matFill);
      inner.position.y = 0.01;
      inner.receiveShadow = true;
      matGrp.add(inner);

      this.group.add(matGrp);
    }
  }

  _isClearForProp(x, z, minRoadClear = 2.6) {
    if (getTerrainHeight(x, z) < 0.02) return false;
    if (getBridgeAt(x, z)) return false;
    if (minRoadDistance(x, z) < minRoadClear) return false;

    for (const tc of TOWN_CENTERS) {
      if (Math.hypot(x - tc.x, z - tc.z) < tc.r * 0.88) return false;
    }
    for (const lm of LANDMARKS) {
      if (Math.hypot(x - lm.x, z - lm.z) < 5.5) return false;
    }
    for (const d of this.doors) {
      if (Math.hypot(x - d.x, z - d.z) < 3.6) return false;
      if (Math.hypot(x - d.exitX, z - d.exitZ) < 3.2) return false;
    }
    for (const zObj of ZONES) {
      if (Math.hypot(x - zObj.center.x, z - zObj.center.z) < zObj.radius + 1.1) return false;
    }
    for (const ledge of LEDGES) {
      if (Math.abs(x - ledge.x) < ledge.halfWidth + 1.8 && Math.abs(z - ledge.z) < 2.8) {
        return false;
      }
    }
    const statics =
      Array.isArray(STATIC_ENCOUNTERS) && STATIC_ENCOUNTERS.length > 0
        ? STATIC_ENCOUNTERS
        : FALLBACK_STATICS;
    for (const st of statics) {
      if (Math.hypot(x - st.x, z - st.z) < 3.5) return false;
    }
    const storyList =
      Array.isArray(STORY_NPCS) && STORY_NPCS.length > 0
        ? STORY_NPCS
        : Array.isArray(trainersMod.STORY_NPCS)
        ? trainersMod.STORY_NPCS
        : [];
    for (const sn of storyList) {
      if (sn?.interiorId) continue;
      const sx = sn?.x ?? sn?.pos?.x;
      const sz = sn?.z ?? sn?.pos?.z;
      if (typeof sx === 'number' && typeof sz === 'number' && Math.hypot(x - sx, z - sz) < 3.0) {
        return false;
      }
    }
    return true;
  }

  _buildPalletTownDetails() {
    // Authentic pokered Pallet Town: crisp white wooden perimeter/lawn fences & bright flower patches
    // Kept clear of Player's House door (-83, 47.8), Prof. Joe's Lab door (-71, 57.6), and all roads.
    const fenceSegments = [];
    const addFenceRunX = (xs, z) => {
      for (const x of xs) fenceSegments.push({ x, z, rotY: 0 });
    };
    const addFenceRunZ = (x, zs) => {
      for (const z of zs) fenceSegments.push({ x, z, rotY: Math.PI * 0.5 });
    };

    // North border flanking Route 1 exit (gap at x = -77)
    addFenceRunX([-87.2, -84.8, -82.4, -80.2, -73.8, -71.6, -69.2, -66.8], 40.2);
    // South border flanking Route 21 bridge & Lab road (gap at x = -77)
    addFenceRunX([-87.2, -84.8, -82.4, -80.2, -73.8, -71.4, -69.0, -66.6], 60.4);
    // West & East Pallet Town perimeter borders
    addFenceRunZ(-88.8, [42.0, 44.5, 47.0, 49.5, 52.0, 54.5, 57.0, 59.0]);
    addFenceRunZ(-65.2, [42.0, 44.5, 47.0, 49.5, 52.0, 54.5, 57.0, 59.0]);
    // Iconic Pallet Town interior white wooden fence south of Player's House
    addFenceRunX([-84.4, -82.4], 52.8);

    const whiteWoodMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.72,
      flatShading: true,
    });
    const postGeo = new THREE.BoxGeometry(0.18, 0.92, 0.18);
    postGeo.translate(0, 0.46, 0);
    const railGeo = new THREE.BoxGeometry(2.18, 0.14, 0.1);

    const postInst = new THREE.InstancedMesh(postGeo, whiteWoodMat, fenceSegments.length * 2);
    const railInst = new THREE.InstancedMesh(railGeo, whiteWoodMat, fenceSegments.length * 2);
    postInst.castShadow = this.graphicsQuality === 'high';
    postInst.receiveShadow = true;
    railInst.castShadow = this.graphicsQuality === 'high';
    railInst.receiveShadow = true;
    postInst.userData.defaultCastShadow = true;
    railInst.userData.defaultCastShadow = true;

    const dummy = new THREE.Object3D();
    let postIdx = 0;
    let railIdx = 0;
    for (const seg of fenceSegments) {
      const baseY = getTerrainHeight(seg.x, seg.z) - 0.03;
      const cosR = Math.cos(seg.rotY);
      const sinR = Math.sin(seg.rotY);

      for (const endOff of [-0.96, 0.96]) {
        dummy.position.set(seg.x + cosR * endOff, baseY, seg.z - sinR * endOff);
        dummy.rotation.set(0, seg.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postInst.setMatrixAt(postIdx++, dummy.matrix);
      }
      for (const railY of [0.34, 0.68]) {
        dummy.position.set(seg.x, baseY + railY, seg.z);
        dummy.rotation.set(0, seg.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        railInst.setMatrixAt(railIdx++, dummy.matrix);
      }

      this.obstacles.push({ x: seg.x, z: seg.z, radius: 0.56 });
    }
    postInst.instanceMatrix.needsUpdate = true;
    railInst.instanceMatrix.needsUpdate = true;
    this.group.add(postInst, railInst);
    this.instancedBatches.push(postInst, railInst);

    // Small bright Pallet Town flower patches (walkable, non-blocking)
    const flowerSpots = [
      // West Pallet lawn (south of interior white fence)
      { x: -84.8, z: 55.2, c: 0xef4444 },
      { x: -83.7, z: 55.2, c: 0xfacc15 },
      { x: -82.6, z: 55.2, c: 0x38bdf8 },
      { x: -84.8, z: 56.3, c: 0xf472b6 },
      { x: -83.7, z: 56.3, c: 0xef4444 },
      { x: -82.6, z: 56.3, c: 0xfacc15 },
      // East Pallet lawn (east of Lab, south of road)
      { x: -67.6, z: 51.0, c: 0xfacc15 },
      { x: -66.6, z: 51.0, c: 0xef4444 },
      { x: -67.6, z: 52.1, c: 0x38bdf8 },
      { x: -66.6, z: 52.1, c: 0xf472b6 },
      { x: -67.6, z: 53.2, c: 0xef4444 },
      { x: -66.6, z: 53.2, c: 0xfacc15 },
      // Cozy doorstep lawn accents clear of doors (-83, 47.8) & (-71, 57.6)
      { x: -86.2, z: 47.3, c: 0xf472b6 },
      { x: -86.2, z: 48.1, c: 0xfacc15 },
      { x: -67.6, z: 47.3, c: 0x38bdf8 },
      { x: -67.6, z: 48.1, c: 0xef4444 },
    ];

    const leafGeo = new THREE.BoxGeometry(0.42, 0.08, 0.42);
    leafGeo.translate(0, 0.04, 0);
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.88,
      flatShading: true,
    });
    const petalGeo = new THREE.BoxGeometry(0.28, 0.14, 0.28);
    petalGeo.translate(0, 0.14, 0);
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      flatShading: true,
    });

    const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, flowerSpots.length);
    const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, flowerSpots.length);
    leafInst.receiveShadow = true;
    const tmpCol = new THREE.Color();

    flowerSpots.forEach((fl, i) => {
      const fy = getTerrainHeight(fl.x, fl.z) - 0.01;
      dummy.position.set(fl.x, fy, fl.z);
      dummy.rotation.set(0, (i * 0.7) % Math.PI, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      leafInst.setMatrixAt(i, dummy.matrix);
      petalInst.setMatrixAt(i, dummy.matrix);
      petalInst.setColorAt(i, tmpCol.setHex(fl.c));
    });
    leafInst.instanceMatrix.needsUpdate = true;
    petalInst.instanceMatrix.needsUpdate = true;
    if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;
    this.group.add(leafInst, petalInst);
    this.instancedBatches.push(leafInst, petalInst);
  }

  async _populateInstancedProps() {
    // 1. Tall Grass across all 22 Kanto Encounter Zones (9 tufts each = 198 instances)
    const grassPlacements = [];
    for (let zi = 0; zi < ZONES.length; zi++) {
      const zone = ZONES[zi];
      for (let i = 0; i < 9; i++) {
        const ang = (i / 9) * Math.PI * 2 + ((zi + i) % 3) * 0.42;
        const dist = (0.24 + ((i * 31 + zi * 17) % 100) / 145) * (zone.radius - 1.1);
        const gx = zone.center.x + Math.cos(ang) * dist;
        const gz = zone.center.z + Math.sin(ang) * dist;
        if (getTerrainHeight(gx, gz) < -0.15) continue;
        grassPlacements.push({
          x: gx,
          y: getEffectiveGroundHeight(gx, gz) - 0.04,
          z: gz,
          rotY: ang * 1.6,
          scale: 0.92 + (i % 3) * 0.12,
        });
      }
    }
    await this._addInstancedProp('/models/props/tall_grass.glb', grassPlacements, {
      targetHeight: 0.85,
      castShadow: false,
      fallbackColor: 0x16a34a,
      isGrass: true,
    });

    // 2. Oak & Pine Trees across Kanto mainland, Viridian Forest, Routes 1-8, Safari Zone (~200 instances)
    const oakPlacements = [];
    const pinePlacements = [];
    for (let i = 0; i < 360; i++) {
      // Deterministic golden-angle spread across Kanto [-110..110]
      const t = i / 360;
      const x = -110 + ((i * 73) % 220);
      const z = -98 + Math.floor((t * 195 + ((i * 29) % 37)) % 195);
      if (z < -68 && x > -90 && x < 20) continue; // Rocky Mt. Moon region uses boulders/snow pines
      if (!this._isClearForProp(x, z, 2.7)) continue;

      const inViridianForest = Math.hypot(x + 77, z + 38) < 18;
      const isNorth = z < -45;
      const p = {
        x,
        y: getTerrainHeight(x, z) - 0.06,
        z,
        rotY: (x * 0.37 + z * 0.51) % (Math.PI * 2),
        scale: 0.88 + (i % 4) * 0.11,
      };
      if (inViridianForest || isNorth || i % 3 === 0) {
        if (pinePlacements.length < 95) pinePlacements.push(p);
      } else if (oakPlacements.length < 115) {
        oakPlacements.push(p);
      }
      if (oakPlacements.length >= 115 && pinePlacements.length >= 95) break;
    }

    await this._addInstancedProp('/models/props/tree_oak.glb', oakPlacements, {
      targetHeight: 4.3,
      fallbackColor: 0x22c55e,
      obstacleRadius: 1.0,
    });
    await this._addInstancedProp('/models/props/tree_pine.glb', pinePlacements, {
      targetHeight: 4.8,
      fallbackColor: 0x15803d,
      obstacleRadius: 0.95,
    });

    // 3. Mountain Boulders along Mt. Moon, Route 3, Route 9, Rock Tunnel, Victory Road, Cinnabar (~60 instances)
    const rockPlacements = [];
    const rockHubs = [
      [-49, -63], [-21, -77], [7, -77], [77, -77], [91, -56], [103, -49], [-105, -38], [-105, -62], [-77, 105],
    ];
    for (let hi = 0; hi < rockHubs.length; hi++) {
      const [hx, hz] = rockHubs[hi];
      for (let k = 0; k < 8; k++) {
        const ang = k * 0.82 + hi * 1.1;
        const rad = 8.5 + (k % 3) * 4.2;
        const rx = hx + Math.cos(ang) * rad;
        const rz = hz + Math.sin(ang) * rad;
        if (!this._isClearForProp(rx, rz, 2.4)) continue;
        rockPlacements.push({
          x: rx,
          y: getTerrainHeight(rx, rz) - 0.05,
          z: rz,
          rotY: ang * 1.3,
          scale: 0.85 + (k % 3) * 0.22,
        });
      }
    }
    await this._addInstancedProp('/models/props/rock_prop.glb', rockPlacements, {
      targetHeight: 1.5,
      fallbackColor: 0x78716c,
      obstacleRadius: 0.85,
    });

    // 4. Snow Pines on Northern Mountain Rim & Seafoam Islands (~32 instances)
    const snowPinePlacements = [];
    for (let i = 0; i < 48; i++) {
      const x = -112 + ((i * 19) % 224);
      const z = i < 40 ? -102 - (i % 4) * 3.5 : 102 + (i % 3) * 3.5;
      if (i >= 40 && Math.hypot(x + 38, z - 105) > 10) continue;
      if (!this._isClearForProp(x, z, 2.6)) continue;
      snowPinePlacements.push({
        x,
        y: getTerrainHeight(x, z) - 0.06,
        z,
        rotY: i * 0.7,
        scale: 0.88 + (i % 3) * 0.14,
      });
    }
    await this._addInstancedProp('/models/props/pine_snow.glb', snowPinePlacements, {
      targetHeight: 4.5,
      fallbackColor: 0xcbd5e1,
      obstacleRadius: 0.95,
    });

    // 5. Mystic Crystal Pillars around Cerulean Cave, Power Plant, Lavender Tower, Indigo Plateau (~20 instances)
    const crystalHubs = [
      [21, -92], [103, -49], [95, -35], [-105, -80],
    ];
    const crystalPlacements = [];
    for (let hi = 0; hi < crystalHubs.length; hi++) {
      const [cx, cz] = crystalHubs[hi];
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + hi * 0.5;
        const rad = 5.5 + (k % 2) * 3.2;
        const x = cx + Math.cos(ang) * rad;
        const z = cz + Math.sin(ang) * rad;
        if (!this._isClearForProp(x, z, 2.3)) continue;
        crystalPlacements.push({
          x,
          y: getTerrainHeight(x, z) - 0.05,
          z,
          rotY: ang,
          scale: 0.9 + (k % 3) * 0.14,
        });
      }
    }
    await this._addInstancedProp('/models/props/crystal_pillar.glb', crystalPlacements, {
      targetHeight: 2.6,
      fallbackColor: 0xa855f7,
      obstacleRadius: 0.7,
    });

    // 6. Ember Cacti / Dry Scrub along Cycling Road, Route 11 & Cinnabar (~24 instances)
    const cactusPlacements = [];
    const scrubHubs = [[63, 21], [-42, 14], [-77, 105]];
    for (let hi = 0; hi < scrubHubs.length; hi++) {
      const [sx, sz] = scrubHubs[hi];
      for (let k = 0; k < 10; k++) {
        const ang = k * 0.68 + hi;
        const rad = 8.5 + (k % 3) * 3.2;
        const x = sx + Math.cos(ang) * rad;
        const z = sz + Math.sin(ang) * rad;
        if (!this._isClearForProp(x, z, 2.5)) continue;
        cactusPlacements.push({
          x,
          y: getTerrainHeight(x, z) - 0.05,
          z,
          rotY: ang,
          scale: 0.85 + (k % 3) * 0.14,
        });
      }
    }
    await this._addInstancedProp('/models/props/cactus_ember.glb', cactusPlacements, {
      targetHeight: 2.3,
      fallbackColor: 0xea580c,
      obstacleRadius: 0.65,
    });
  }

  async _spawnPlayer() {
    this.trainer = await instantiateModel('/models/trainer.glb', { targetHeight: 1.58 });
    this.trainerPos.set(-77, getEffectiveGroundHeight(-77, 50), 50);
    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.play('Idle');
    this.group.add(this.trainer.root);
  }

  async _spawnNpcsAndTrainers() {
    const npcList = Array.isArray(NPCS) ? NPCS : Object.values(NPCS || {});
    for (const npc of npcList) {
      if (npc?.interiorId) continue;
      const x = npc.x ?? npc.pos?.x ?? 0;
      const z = npc.z ?? npc.pos?.z ?? 0;
      const y = getEffectiveGroundHeight(x, z);
      const yaw = parseFacingYaw(npc.yaw ?? npc.facing ?? 0);
      const inst = await instantiateModel(npc.modelUrl || '/models/npcs/prof_copolla.glb', {
        targetHeight: 1.6,
        fallbackColor: 0x38bdf8,
      });
      inst.root.position.set(x, y, z);
      inst.root.rotation.y = yaw;
      inst.play('Idle');
      this.group.add(inst.root);
      this.obstacles.push({ x, z, radius: 0.6 });

      let kind = npc.kind || npc.role || 'npc';
      if (npc.id === 'nurse_joe') kind = 'heal';
      else if (npc.id === 'mart_clerk') kind = 'shop';

      this.npcEntities.push({
        data: npc,
        kind,
        inst,
        x,
        y,
        z,
        yaw,
      });
    }

    const trainerList = Array.isArray(TRAINERS) ? TRAINERS : Object.values(TRAINERS || {});
    for (const tr of trainerList) {
      if (tr?.interiorId) continue;
      const x = tr.x ?? tr.pos?.x ?? 0;
      const z = tr.z ?? tr.pos?.z ?? 0;
      const y = getEffectiveGroundHeight(x, z);
      const yaw = parseFacingYaw(tr.yaw ?? tr.facing ?? 0);
      const inst = await instantiateModel(tr.modelUrl || '/models/npcs/trainer_scout.glb', {
        targetHeight: 1.62,
        fallbackColor: 0xf43f5e,
      });
      inst.root.position.set(x, y, z);
      inst.root.rotation.y = yaw;
      inst.play('Idle');
      this.group.add(inst.root);
      const obstacleRef = { x, z, radius: 0.62 };
      this.obstacles.push(obstacleRef);

      const alertSprite = createAlertSprite();
      alertSprite.position.set(0, 2.15, 0);
      inst.root.add(alertSprite);

      const isBoss = Boolean(tr.badge || tr.badgeId || tr.isGymLeader || tr.isChampion);
      const sightRange =
        typeof tr.sightRange === 'number' ? tr.sightRange : isBoss ? 0 : 7.0;

      this.trainerEntities.push({
        data: tr,
        inst,
        alertSprite,
        alertTimer: 0,
        obstacleRef,
        x,
        y,
        z,
        yaw,
        sightRange,
        isBoss,
        defeated: false,
      });
    }
  }

  async _spawnStoryNpcs() {
    const storyList =
      Array.isArray(STORY_NPCS) && STORY_NPCS.length > 0
        ? STORY_NPCS
        : Array.isArray(trainersMod.STORY_NPCS)
        ? trainersMod.STORY_NPCS
        : [];

    for (let i = 0; i < storyList.length; i++) {
      const s = storyList[i];
      if (!s || s.interiorId) continue;
      const x = s.x ?? s.pos?.x ?? 0;
      const z = s.z ?? s.pos?.z ?? 0;
      const groundY = getEffectiveGroundHeight(x, z);
      const yaw = parseFacingYaw(s.yaw ?? s.facing ?? 0);
      const isPedestal = !s.modelUrl;
      const modelUrl = s.modelUrl
        ? s.modelUrl
        : s.id === 'celadon_eevee'
        ? '/models/joeball.glb'
        : '/models/props/item_orb.glb';

      const inst = await instantiateModel(modelUrl, {
        targetHeight: isPedestal ? 0.58 : 1.6,
        fallbackColor: isPedestal ? 0xfacc15 : 0x38bdf8,
      });

      const baseY = isPedestal ? groundY + 0.1 : groundY;
      inst.root.position.set(x, baseY, z);
      inst.root.rotation.y = yaw;
      if (!isPedestal) {
        inst.play('Idle');
      }

      const collected = Boolean(s.storyFlag && this.storyFlags.has(s.storyFlag));
      if (isPedestal) {
        inst.root.visible = !collected;
      }

      this.group.add(inst.root);

      const entity = {
        data: s,
        kind: 'story_npc',
        storyFlag: s.storyFlag || null,
        isPedestal,
        collected,
        inst,
        x,
        baseY,
        z,
        yaw,
        phase: i * 0.85,
      };
      this.storyEntities.push(entity);
      this.obstacles.push({
        x,
        z,
        radius: 0.58,
        isActive: () => !(entity.isPedestal && entity.collected),
      });
    }
  }

  _faceEntityTowardPlayer(ent) {
    if (!ent || !ent.inst?.root || ent.isPedestal) return;
    const dx = this.trainerPos.x - ent.x;
    const dz = this.trainerPos.z - ent.z;
    if (dx * dx + dz * dz < 1e-6) return;
    const yaw = Math.atan2(dx, dz);
    ent.yaw = yaw;
    ent.inst.root.rotation.y = yaw;
  }

  async _spawnItemOrbs() {
    const orbList = Array.isArray(ITEM_ORBS) ? ITEM_ORBS : Object.values(ITEM_ORBS || {});
    for (let i = 0; i < orbList.length; i++) {
      const orb = orbList[i];
      const x = orb.x ?? orb.pos?.x ?? 0;
      const z = orb.z ?? orb.pos?.z ?? 0;
      const y = getEffectiveGroundHeight(x, z);
      const inst = await instantiateModel('/models/props/item_orb.glb', {
        targetHeight: 0.58,
        fallbackColor: 0xfacc15,
      });
      inst.root.position.set(x, y + 0.08, z);
      this.group.add(inst.root);
      this.orbEntities.push({
        data: orb,
        inst,
        x,
        baseY: y + 0.08,
        z,
        phase: i * 0.9,
        collected: false,
      });
    }
  }

  async _spawnWildCreatures() {
    // Spawn 1 wandering animated wild Copollamon per Kanto zone (22 total)
    for (let zi = 0; zi < ZONES.length; zi++) {
      const zone = ZONES[zi];
      const spId =
        zone.pool?.find((id) => Boolean(SPECIES[id])) ||
        zone.slots?.find((s) => Boolean(SPECIES[s.speciesId]))?.speciesId;
      if (!spId) continue;
      const dx = zi % 2 === 0 ? 1.4 : -1.4;
      const dz = zi % 3 === 0 ? -1.2 : 1.2;
      await this._createWildInstance(zone, spId, zone.center.x + dx, zone.center.z + dz);
    }
  }

  async _createWildInstance(zone, speciesId, x, z) {
    const spec = SPECIES[speciesId];
    const inst = await instantiateModel(spec.modelUrl, {
      targetHeight: spec.targetHeight || 1.0,
    });
    const y = getEffectiveGroundHeight(x, z);
    inst.root.position.set(x, y, z);
    inst.play('Idle');
    this.group.add(inst.root);

    const minLvl = zone.levelRange?.[0] ?? 3;
    const maxLvl = zone.levelRange?.[1] ?? minLvl;
    const level = minLvl + Math.floor(Math.random() * (maxLvl - minLvl + 1));

    const wild = {
      zone,
      speciesId,
      level,
      inst,
      pos: new THREE.Vector3(x, y, z),
      target: new THREE.Vector3(x, 0, z),
      waitTimer: 1 + Math.random() * 2.5,
      moving: false,
      respawnTimer: 0,
      alive: true,
    };
    this.wildCreatures.push(wild);
    return wild;
  }

  async _spawnStaticEncounters() {
    const staticsList =
      Array.isArray(STATIC_ENCOUNTERS) && STATIC_ENCOUNTERS.length > 0
        ? STATIC_ENCOUNTERS
        : FALLBACK_STATICS;

    for (const stat of staticsList) {
      const spec = SPECIES[stat.speciesId];
      const groundY = getEffectiveGroundHeight(stat.x, stat.z);
      const isFloating = stat.isMewtwo || stat.speciesId === 'articunojoe' || stat.speciesId === 'zapdosjoe' || stat.speciesId === 'moltresjoe';
      const baseY = groundY + (stat.isMewtwo ? 0.95 : isFloating ? 0.45 : 0.02);

      const inst = await instantiateModel(
        spec?.modelUrl || `/models/creatures/${stat.speciesId}.glb`,
        {
          targetHeight: spec?.targetHeight || (stat.isMewtwo ? 1.72 : 1.35),
          fallbackColor: stat.isMewtwo ? 0xfef08a : 0x38bdf8,
        }
      );
      inst.root.position.set(stat.x, baseY, stat.z);
      inst.play('Idle');
      this.group.add(inst.root);

      const entity = {
        data: stat,
        id: stat.id,
        speciesId: stat.speciesId,
        level: stat.level,
        isMewtwo: Boolean(stat.isMewtwo),
        isFloating,
        inst,
        x: stat.x,
        baseY,
        z: stat.z,
        defeated: this.defeatedStatics.has(stat.id),
      };
      entity.inst.root.visible = !entity.defeated;
      this.staticEntities.push(entity);

      if (stat.isMewtwo) {
        const legGeo = new THREE.RingGeometry(2.1, 2.5, 36);
        legGeo.rotateX(-Math.PI / 2);
        const legMat = new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
        });
        this.legendaryRing = new THREE.Mesh(legGeo, legMat);
        this.legendaryRing.position.set(stat.x, groundY + 0.1, stat.z);
        this.legendaryRing.visible = !entity.defeated;
        this.group.add(this.legendaryRing);
        this.legendaryEntity = entity;
      }
    }
  }

  _bindInput() {
    if (this._boundListeners) return;
    this._boundListeners = true;

    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      const code = e.code;
      this.keys.add(code);
      if (code === 'KeyF' && this.currentPrompt && !this._trainerAlertPending) {
        this.interact();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    const canvas = document.getElementById('game-canvas');
    if (canvas) {
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  interact() {
    if (!this.currentPrompt || this._trainerAlertPending) return;
    this.keys.clear();
    if (this.currentPrompt.kind === 'door' && this.currentPrompt.door) {
      this.doorCooldown = 0.85;
      this.callbacks.onEnterInterior?.(this.currentPrompt.door);
      return;
    }

    const promptKind = this.currentPrompt.kind;
    const promptId = this.currentPrompt.id;
    if (promptKind === 'story_npc') {
      const ent = this.storyEntities.find((s) => s.data?.id === promptId);
      if (ent) this._faceEntityTowardPlayer(ent);
    } else if (promptKind === 'trainer') {
      const ent = this.trainerEntities.find((t) => t.data?.id === promptId);
      if (ent) this._faceEntityTowardPlayer(ent);
    } else if (
      promptKind === 'npc' ||
      promptKind === 'heal' ||
      promptKind === 'shop' ||
      promptKind === 'trade' ||
      promptKind === 'daycare' ||
      promptKind === 'slots'
    ) {
      const ent = this.npcEntities.find((n) => n.data?.id === promptId);
      if (ent) this._faceEntityTowardPlayer(ent);
    }

    if (this.callbacks.onInteract) {
      this.callbacks.onInteract(this.currentPrompt);
    } else if (this.currentPrompt.kind === 'heal') {
      this.callbacks.onHealAtShrine?.();
    }
  }

  update(dt, elapsed) {
    if (!this.active || !this.trainer) return;

    this.encounterCooldown = Math.max(0, this.encounterCooldown - dt);
    this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    this._guardCooldown = Math.max(0, this._guardCooldown - dt);

    if (this._ledgeJump) {
      const j = this._ledgeJump;
      j.t += dt / j.duration;
      if (j.t >= 1) {
        this.trainerPos.set(j.endX, j.endY, j.endZ);
        this._ledgeJump = null;
        this.trainer.play('Idle');
        this.vfx?.spawnBurst(
          this.trainerPos.clone().add(new THREE.Vector3(0, 0.25, 0)),
          'Normal',
          8,
          2.2,
          0.32
        );
      } else {
        this.trainerPos.x = THREE.MathUtils.lerp(j.startX, j.endX, j.t);
        this.trainerPos.z = THREE.MathUtils.lerp(j.startZ, j.endZ, j.t);
        this.trainerPos.y =
          THREE.MathUtils.lerp(j.startY, j.endY, j.t) + Math.sin(j.t * Math.PI) * 1.15;
        this.trainer.play('Run', { timeScale: 1.1 });
      }
    } else if (!this._trainerAlertPending) {
      let forward = 0;
      let strafe = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;

      const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const moveSpeed = sprinting ? 10.2 : 6.2;

      const camFwdX = -Math.sin(this.cameraYaw);
      const camFwdZ = -Math.cos(this.cameraYaw);
      const camRightX = Math.cos(this.cameraYaw);
      const camRightZ = -Math.sin(this.cameraYaw);

      let mx = camFwdX * forward + camRightX * strafe;
      let mz = camFwdZ * forward + camRightZ * strafe;
      const len = Math.hypot(mx, mz);

      if (len > 0.01) {
        mx /= len;
        mz /= len;

        const nx = this.trainerPos.x + mx * moveSpeed * dt;
        const nz = this.trainerPos.z + mz * moveSpeed * dt;
        const hopLedge = this._checkLedgeHop(
          this.trainerPos.x,
          this.trainerPos.z,
          nx,
          nz,
          mx,
          mz
        );

        if (hopLedge) {
          const clampedX = THREE.MathUtils.clamp(
            this.trainerPos.x,
            hopLedge.x - hopLedge.halfWidth + 0.45,
            hopLedge.x + hopLedge.halfWidth - 0.45
          );
          const landTarget = this._resolveCollisions(
            clampedX,
            hopLedge.z + 1.45,
            0.52,
            true
          );
          this._ledgeJump = {
            startX: this.trainerPos.x,
            startY: this.trainerPos.y,
            startZ: this.trainerPos.z,
            endX: landTarget.x,
            endY: getEffectiveGroundHeight(landTarget.x, landTarget.z),
            endZ: landTarget.z,
            t: 0,
            duration: 0.42,
          };
          this.trainerYaw = Math.atan2(hopLedge.dirX, hopLedge.dirZ);
          this.trainer.play('Run', { timeScale: 1.15 });
          audio.playLedgeHop?.();
        } else {
          let targetX = nx;
          let targetZ = nz;
          let guardTriggered = false;

          // Guard barrier before starter: keep player in Pallet Town and block Route 1 north exit
          if (!this.hasStarter) {
            if (nz < 40 && Math.abs(nx + 77) < 16) {
              targetZ = 40.2;
              guardTriggered = true;
            }
            if (nx < -89 || nx > -65 || nz > 59.5 || nz < 40) {
              targetX = THREE.MathUtils.clamp(nx, -89.0, -65.0);
              targetZ = THREE.MathUtils.clamp(nz, 40.2, 59.5);
              if (nz < 40) guardTriggered = true;
            }
          }

          const resolved = this._resolveCollisions(targetX, targetZ, 0.52);
          const movedDist = Math.hypot(
            resolved.x - this.trainerPos.x,
            resolved.z - this.trainerPos.z
          );
          const intendedDist = Math.hypot(
            nx - this.trainerPos.x,
            nz - this.trainerPos.z
          );
          const blockedDist = Math.hypot(resolved.x - targetX, resolved.z - targetZ);

          if (!guardTriggered && intendedDist > 0.001 && blockedDist > intendedDist * 0.55 && movedDist < intendedDist * 0.35) {
            audio.playBump?.();
          }

          this.trainerPos.x = resolved.x;
          this.trainerPos.z = resolved.z;
          this.trainerPos.y = getEffectiveGroundHeight(this.trainerPos.x, this.trainerPos.z);

          const targetYaw = Math.atan2(mx, mz);
          let diff = targetYaw - this.trainerYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.trainerYaw += diff * Math.min(1, dt * 20);

          this.trainer.play(sprinting ? 'Run' : 'Walk', {
            timeScale: sprinting ? 1.15 : 1.0,
          });

          if (guardTriggered) {
            this.keys.clear();
            if (this._guardCooldown <= 0) {
              this._guardCooldown = 1.6;
              this.trainer.root.position.copy(this.trainerPos);
              this.trainer.root.rotation.y = this.trainerYaw;
              this.trainer.play('Idle');
              this.callbacks.onNoStarterBlocked?.();
              return;
            }
          }

          if (movedDist > 0) {
            this.stepAccum += movedDist;
            while (this.stepAccum >= 1.8) {
              this.stepAccum -= 1.8;
              this.callbacks.onPlayerStep?.();
            }
          }

          const zone = this._getZoneAt(this.trainerPos.x, this.trainerPos.z);
          if (zone && movedDist > 0 && this.repelSteps > 0) {
            this.repelStepAccum += movedDist;
            while (this.repelStepAccum >= 1.8 && this.repelSteps > 0) {
              this.repelStepAccum -= 1.8;
              this.repelSteps = Math.max(0, this.repelSteps - 1);
              this.callbacks.onRepelStep?.(this.repelSteps);
              if (this.repelSteps === 0) {
                this.repelStepAccum = 0;
                this.callbacks.onRepelWoreOff?.();
                break;
              }
            }
          }

          if (zone && this.encounterCooldown <= 0) {
            this.grassStepAccum += movedDist;
            if (this.grassStepAccum > 4.6) {
              this.grassStepAccum = 0;
              const rateProb = Math.min(
                0.85,
                Math.max(0.18, ((zone.encounterRate ?? 20) / 256) * 4.5)
              );
              if (Math.random() < rateProb) {
                const rolled = rollPokeredEncounter(zone);
                let spId = rolled?.speciesId;
                let lvl = rolled?.level;
                if (!spId || !SPECIES[spId]) {
                  const validPool = (zone.pool || []).filter((id) => Boolean(SPECIES[id]));
                  if (validPool.length > 0) {
                    spId = validPool[Math.floor(Math.random() * validPool.length)];
                    const minL = zone.levelRange?.[0] ?? 3;
                    const maxL = zone.levelRange?.[1] ?? minL;
                    lvl = minL + Math.floor(Math.random() * (maxL - minL + 1));
                  }
                }
                if (spId && SPECIES[spId]) {
                  const leadLvl =
                    typeof this.callbacks.getLeadLevel === 'function'
                      ? this.callbacks.getLeadLevel()
                      : this.leadLevel;
                  if (!(this.repelSteps > 0 && lvl < leadLvl)) {
                    this.encounterCooldown = 3.0;
                    this.callbacks.onTriggerEncounter?.(spId, lvl, null);
                    return;
                  }
                }
              }
            }
          } else if (!zone) {
            this.grassStepAccum = Math.max(0, this.grassStepAccum - dt * 1.5);
          }
        }
      } else {
        this.trainer.play('Idle');
      }
    } else {
      this.trainer.play('Idle');
    }

    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.update(dt);

    this._frameCount = (this._frameCount + 1) | 0;
    const cullRadius = this.animCullRadius;
    const cullSq = cullRadius * cullRadius;
    const px = this.trainerPos.x;
    const pz = this.trainerPos.z;

    if (this.grassSwayEnabled && (this._frameCount & 1) === 0 && this.grassBatches.length > 0) {
      for (let bi = 0; bi < this.grassBatches.length; bi++) {
        const batch = this.grassBatches[bi];
        const { instMesh, placements, bakedLocal } = batch;
        let touched = false;
        for (let i = 0; i < placements.length; i++) {
          const p = placements[i];
          const gdx = p.x - px;
          const gdz = p.z - pz;
          if (gdx * gdx + gdz * gdz > 676) continue;
          touched = true;
          const sway = Math.sin(elapsed * 2.5 + p.x * 0.65 + p.z * 0.5) * 0.08;
          this._scratchDummy.position.set(p.x, p.y, p.z);
          this._scratchDummy.rotation.set(sway * 0.5, p.rotY || 0, sway);
          this._scratchDummy.scale.setScalar(p.scale || 1);
          this._scratchDummy.updateMatrix();
          if (bakedLocal) {
            this._scratchMat4.multiplyMatrices(this._scratchDummy.matrix, bakedLocal);
            instMesh.setMatrixAt(i, this._scratchMat4);
          } else {
            instMesh.setMatrixAt(i, this._scratchDummy.matrix);
          }
        }
        if (touched) {
          instMesh.instanceMatrix.needsUpdate = true;
        }
      }
    }

    if (this.legendaryRing && this.legendaryRing.visible) {
      const pulse = 1 + Math.sin(elapsed * 2.8) * 0.08;
      this.legendaryRing.scale.set(pulse, pulse, 1);
    }

    // Check building Door Mats
    if (this.doorCooldown <= 0 && !this._trainerAlertPending) {
      for (const d of this.doors) {
        if (Math.hypot(px - d.x, pz - d.z) < 0.85) {
          this.doorCooldown = 0.85;
          this.keys.clear();
          this.callbacks.onEnterInterior?.(d);
          return;
        }
      }
    }

    // Update NPCs, Story NPCs & Trainers
    for (let i = 0; i < this.npcEntities.length; i++) {
      const n = this.npcEntities[i];
      const dx = n.x - px;
      const dz = n.z - pz;
      if (dx * dx + dz * dz <= cullSq) {
        n.inst.update(dt);
      } else if (((this._frameCount + i) & 3) === 0) {
        n.inst.update(dt * 4);
      }
    }
    for (let i = 0; i < this.storyEntities.length; i++) {
      const st = this.storyEntities[i];
      if (st.isPedestal && st.collected) continue;
      const dx = st.x - px;
      const dz = st.z - pz;
      const distSq = dx * dx + dz * dz;
      if (st.isPedestal) {
        if (distSq <= cullSq) {
          st.inst.root.position.y = st.baseY + Math.sin(elapsed * 2.8 + st.phase) * 0.08;
          st.inst.root.rotation.y = elapsed * 1.2 + st.phase;
        }
      } else if (distSq <= cullSq) {
        st.inst.update(dt);
      } else if (((this._frameCount + i) & 3) === 0) {
        st.inst.update(dt * 4);
      }
    }
    this._checkTrainerSight(dt, elapsed, px, pz, cullSq);

    // Animate collectible item orbs
    for (const o of this.orbEntities) {
      if (o.collected) continue;
      const odx = o.x - px;
      const odz = o.z - pz;
      if (odx * odx + odz * odz <= cullSq) {
        o.inst.root.position.y = o.baseY + Math.sin(elapsed * 3.0 + o.phase) * 0.12;
        o.inst.root.rotation.y = elapsed * 1.4 + o.phase;
      }
    }

    // Animate Static Copollamons (Snorlax, Articuno, Zapdos, Moltres, Mewtwo)
    for (let i = 0; i < this.staticEntities.length; i++) {
      const s = this.staticEntities[i];
      if (s.defeated) continue;
      const sdx = s.x - px;
      const sdz = s.z - pz;
      if (sdx * sdx + sdz * sdz <= cullSq) {
        if (s.isFloating) {
          s.inst.root.position.y = s.baseY + Math.sin(elapsed * 2.2 + i) * 0.18;
          s.inst.root.rotation.y = Math.sin(elapsed * 0.6 + i) * 0.35;
        }
        s.inst.update(dt);
      } else if (((this._frameCount + i) & 3) === 0) {
        s.inst.update(dt * 4);
      }
    }

    this._updateInteractionPrompt();

    const activeZone = this._getZoneAt(px, pz);
    const zoneLabel = this._computeZoneLabel(activeZone);
    if (zoneLabel !== this.currentZoneName) {
      this.currentZoneName = zoneLabel;
      this.callbacks.onZoneChange?.(zoneLabel);
    }

    // Update wandering wild creatures
    let nearestWildLabel = null;
    let nearestDist = 999;

    for (let i = 0; i < this.wildCreatures.length; i++) {
      const w = this.wildCreatures[i];
      if (!w.alive) {
        w.respawnTimer -= dt;
        if (w.respawnTimer <= 0) {
          w.alive = true;
          w.pos.set(
            w.zone.center.x + (Math.random() - 0.5) * 3.6,
            0,
            w.zone.center.z + (Math.random() - 0.5) * 3.6
          );
          w.pos.y = getEffectiveGroundHeight(w.pos.x, w.pos.z);
          w.inst.root.position.copy(w.pos);
          w.inst.root.visible = true;
        }
        continue;
      }

      const wdx = w.pos.x - px;
      const wdz = w.pos.z - pz;
      const dSq = wdx * wdx + wdz * wdz;

      if (dSq <= cullSq) {
        if (w.moving) {
          const dx = w.target.x - w.pos.x;
          const dz = w.target.z - w.pos.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.25) {
            w.moving = false;
            w.waitTimer = 1.6 + Math.random() * 2.8;
            w.inst.play('Idle');
          } else {
            const spd = 1.65;
            w.pos.x += (dx / d) * spd * dt;
            w.pos.z += (dz / d) * spd * dt;
            w.pos.y = getEffectiveGroundHeight(w.pos.x, w.pos.z);
            w.inst.root.position.copy(w.pos);
            w.inst.root.rotation.y = Math.atan2(dx, dz);
            w.inst.play('Walk');
          }
        } else {
          w.waitTimer -= dt;
          w.inst.play('Idle');
          if (w.waitTimer <= 0) {
            const ang = Math.random() * Math.PI * 2;
            const r = Math.random() * Math.max(1.2, w.zone.radius - 1.5);
            w.target.set(
              w.zone.center.x + Math.cos(ang) * r,
              0,
              w.zone.center.z + Math.sin(ang) * r
            );
            w.moving = true;
          }
        }
        w.inst.update(dt);
      } else if (((this._frameCount + i) & 3) === 0) {
        w.inst.update(dt * 4);
      }

      if (dSq < 33.64) {
        const dTrainer = Math.sqrt(dSq);
        if (dTrainer < 5.8 && dTrainer < nearestDist) {
          nearestDist = dTrainer;
          const spName = SPECIES[w.speciesId]?.name || w.speciesId;
          nearestWildLabel = `Wild ${spName} (Lv.${w.level})`;
        }
        if (dTrainer < 1.35 && this.encounterCooldown <= 0 && !this._trainerAlertPending) {
          this.encounterCooldown = 3.0;
          this.callbacks.onTriggerEncounter?.(w.speciesId, w.level, w);
          return;
        }
      }
    }

    this.callbacks.onNearbyCreature?.(nearestWildLabel);

    this.cameraYaw = 0;
    const camOffX =
      Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
    const camOffZ =
      Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
    const camOffY = Math.sin(this.cameraPitch) * this.cameraDist + 1.5;

    this._camDesiredPos.set(
      px + camOffX,
      this.trainerPos.y + camOffY,
      pz + camOffZ
    );
    this.camera.position.lerp(this._camDesiredPos, Math.min(1, dt * 10));
    this.camera.lookAt(
      px,
      this.trainerPos.y + 1.15,
      pz
    );
  }

  _clearTrainerApproach() {
    if (this._trainerApproach?.trainerEntity) {
      const t = this._trainerApproach.trainerEntity;
      t.alertSprite.visible = false;
      t.alertTimer = 0;
      t.inst.play('Idle');
    }
    this._trainerApproach = null;
    this._trainerAlertPending = false;
  }

  _checkTrainerSight(dt, elapsed, px, pz, cullSq) {
    if (this._trainerApproach) {
      const ap = this._trainerApproach;
      const t = ap.trainerEntity;
      if (!t || t.defeated) {
        this._clearTrainerApproach();
        return;
      }

      const dx = px - t.x;
      const dz = pz - t.z;
      const dist = Math.hypot(dx, dz);

      if (ap.phase === 'alert') {
        ap.timer -= dt;
        t.alertSprite.visible = true;
        t.alertSprite.position.y = 2.18 + Math.abs(Math.sin(elapsed * 12)) * 0.14;
        t.inst.update(dt);
        if (ap.timer <= 0) {
          ap.phase = dist > 1.85 ? 'walk' : 'finish';
          ap.walkTimer = 0;
        }
        return;
      }

      if (ap.phase === 'walk') {
        ap.walkTimer += dt;
        t.alertSprite.visible = true;
        t.alertSprite.position.y = 2.15;
        const stopDist = 1.8;
        if (dist > stopDist + 0.05 && ap.walkTimer < 2.2) {
          const walkSpeed = 4.6;
          const step = Math.min(dist - stopDist, walkSpeed * dt);
          const ux = dx / dist;
          const uz = dz / dist;
          t.x += ux * step;
          t.z += uz * step;
          t.y = getEffectiveGroundHeight(t.x, t.z);
          t.yaw = Math.atan2(dx, dz);
          t.inst.root.position.set(t.x, t.y, t.z);
          t.inst.root.rotation.y = t.yaw;
          t.inst.play('Walk');
          t.inst.update(dt);
          if (t.obstacleRef) {
            t.obstacleRef.x = t.x;
            t.obstacleRef.z = t.z;
          }
          this.trainerYaw = Math.atan2(-dx, -dz);
          this.trainer.root.rotation.y = this.trainerYaw;
          return;
        }
        ap.phase = 'finish';
      }

      if (ap.phase === 'finish') {
        if (dist > 1e-4) {
          t.yaw = Math.atan2(dx, dz);
          t.inst.root.rotation.y = t.yaw;
          this.trainerYaw = Math.atan2(-dx, -dz);
          this.trainer.root.rotation.y = this.trainerYaw;
        }
        t.alertSprite.visible = false;
        t.alertTimer = 0;
        t.inst.play('Idle');
        const challenged = t.data;
        this._trainerApproach = null;
        this._trainerAlertPending = false;
        this.encounterCooldown = 2.5;
        if (typeof this.callbacks.onTrainerChallenge === 'function') {
          this.callbacks.onTrainerChallenge(challenged);
        } else {
          this.callbacks.onTriggerTrainerBattle?.(challenged);
        }
        return;
      }
    }

    for (let i = 0; i < this.trainerEntities.length; i++) {
      const t = this.trainerEntities[i];
      const dx = px - t.x;
      const dz = pz - t.z;
      const distSq = dx * dx + dz * dz;
      if (distSq <= cullSq || t.alertTimer > 0) {
        t.inst.update(dt);
      } else if (((this._frameCount + i) & 3) === 0) {
        t.inst.update(dt * 4);
      }

      if (t.alertTimer > 0 && !this._trainerApproach) {
        t.alertTimer -= dt;
        if (t.alertTimer <= 0) t.alertSprite.visible = false;
      }

      if (
        !t.defeated &&
        t.sightRange > 0 &&
        this.encounterCooldown <= 0 &&
        !this._trainerAlertPending
      ) {
        if (distSq <= t.sightRange * t.sightRange && distSq > 0.49) {
          const d = Math.sqrt(distSq);
          const fx = Math.sin(t.yaw);
          const fz = Math.cos(t.yaw);
          const dot = (dx * fx + dz * fz) / d;
          if (dot > 0.72) {
            this._triggerTrainerSightAlert(t);
            return;
          }
        }
      }
    }
  }

  _triggerTrainerSightAlert(t) {
    this._trainerAlertPending = true;
    this.keys.clear();
    this.trainer?.play('Idle');

    const dx = this.trainerPos.x - t.x;
    const dz = this.trainerPos.z - t.z;
    if (dx * dx + dz * dz > 1e-4) {
      t.yaw = Math.atan2(dx, dz);
      t.inst.root.rotation.y = t.yaw;
      this.trainerYaw = Math.atan2(-dx, -dz);
      if (this.trainer) this.trainer.root.rotation.y = this.trainerYaw;
    }

    t.alertSprite.position.set(0, 2.15, 0);
    t.alertSprite.visible = true;
    t.alertTimer = 3.0;
    t.inst.play('Idle');

    if (typeof this.callbacks.onTrainerSpotted === 'function') {
      this.callbacks.onTrainerSpotted(t.data);
    } else {
      audio.playExclamation?.() ?? audio.playAlert?.() ?? audio.playEncounter?.();
    }

    const displayName = this._formatTrainerName(t.data);
    this.callbacks.onInteractionPrompt?.({
      kind: 'alert',
      id: t.data.id,
      label: `! ${displayName} spotted you!`,
    });

    this._trainerApproach = {
      trainerEntity: t,
      phase: 'alert',
      timer: 0.52,
      walkTimer: 0,
    };
  }

  _updateInteractionPrompt() {
    let best = null;
    let bestDist = 3.4;

    // 1. Friendly NPCs
    for (const n of this.npcEntities) {
      const d = Math.hypot(this.trainerPos.x - n.x, this.trainerPos.z - n.z);
      if (d < bestDist) {
        bestDist = d;
        const label =
          n.kind === 'heal'
            ? 'Heal Party & Open PC Box (Joe-Center)'
            : n.kind === 'shop'
            ? 'Shop at Joe-Mart'
            : n.kind === 'trade'
            ? `Trade with ${n.data.name || 'Trader Joe'}`
            : n.kind === 'daycare'
            ? `Visit Joe-Daycare (${n.data.name || 'Daycare Joe'})`
            : n.kind === 'slots'
            ? `Play Joe-Corner Slots (${n.data.name || 'Dealer Joe'})`
            : `Talk to ${n.data.name || 'NPC'}`;
        best = {
          kind: n.kind,
          id: n.data.id,
          label,
          npc: n.data,
        };
      }
    }

    // 1b. Story NPCs & Gift Pedestals
    for (const st of this.storyEntities) {
      if (st.isPedestal && st.collected) continue;
      if (st.inst?.root && !st.inst.root.visible) continue;
      const d = Math.hypot(this.trainerPos.x - st.x, this.trainerPos.z - st.z);
      if (d < bestDist) {
        bestDist = d;
        best = {
          kind: 'story_npc',
          id: st.data.id,
          label: st.data.label || `Talk to ${st.data.name || 'NPC'}`,
          storyNpc: st.data,
        };
      }
    }

    // 2. Trainers
    for (const t of this.trainerEntities) {
      const d = Math.hypot(this.trainerPos.x - t.x, this.trainerPos.z - t.z);
      if (d < bestDist) {
        bestDist = d;
        const titleName = this._formatTrainerName(t.data);
        best = {
          kind: 'trainer',
          id: t.data.id,
          label: t.defeated ? `Talk to ${titleName}` : `Challenge ${titleName}`,
          trainer: t.data,
          defeated: t.defeated,
        };
      }
    }

    // 3. Collectible Item Orbs
    for (const o of this.orbEntities) {
      if (o.collected) continue;
      const d = Math.hypot(this.trainerPos.x - o.x, this.trainerPos.z - o.z);
      if (d < Math.min(bestDist, 2.7)) {
        bestDist = d;
        const itemName = ITEMS?.[o.data.itemId]?.name || o.data.itemId;
        const qty = o.data.qty ?? o.data.quantity ?? 1;
        best = {
          kind: 'item',
          id: o.data.id,
          label: `Pick up ${qty > 1 ? `${qty}x ` : ''}${itemName}`,
          orb: o.data,
        };
      }
    }

    // 3b. Hidden Items
    for (const h of this._getHiddenItems()) {
      if (!h || this.hiddenItemsFound.has(h.id)) continue;
      const hx = h.x ?? h.pos?.x ?? 0;
      const hz = h.z ?? h.pos?.z ?? 0;
      const d = Math.hypot(this.trainerPos.x - hx, this.trainerPos.z - hz);
      if (d < Math.min(bestDist, 2.2)) {
        bestDist = d;
        best = {
          kind: 'hidden_item',
          id: h.id,
          label: 'Pick up Hidden Item',
          item: h,
          hiddenItem: h,
        };
      }
    }

    // 3c. Route Signs
    for (const s of this.signEntities) {
      const d = Math.hypot(this.trainerPos.x - s.x, this.trainerPos.z - s.z);
      if (d < Math.min(bestDist, 2.8)) {
        bestDist = d;
        best = {
          kind: 'sign',
          id: s.data.id || `sign_${Math.round(s.x)}_${Math.round(s.z)}`,
          label: 'Read Sign',
          sign: s.data,
        };
      }
    }

    // 3d. Building Door Mats
    for (const d of this.doors) {
      const dist = Math.hypot(this.trainerPos.x - d.x, this.trainerPos.z - d.z);
      if (dist < Math.min(bestDist, 2.1)) {
        bestDist = dist;
        const doorLabel = String(d.label || d.doorId)
          .replace(/\{PLAYER\}/gi, this.playerName || 'JOE')
          .replace(/\{RIVAL\}/gi, this.rivalName || 'EVIL JOE');
        best = {
          kind: 'door',
          id: d.doorId,
          label: `Enter ${doorLabel}`,
          door: d,
        };
      }
    }

    // 4. Static Copollamons (Snorlax, Articuno, Zapdos, Moltres, Mewtwo)
    for (const stat of this.staticEntities) {
      if (stat.defeated) continue;
      const d = Math.hypot(this.trainerPos.x - stat.x, this.trainerPos.z - stat.z);
      const maxRange = stat.isMewtwo ? 4.0 : 3.4;
      if (d < maxRange && d < bestDist + 0.6) {
        bestDist = d;
        const spName = stat.data?.name || SPECIES[stat.speciesId]?.name || stat.speciesId;
        best = {
          kind: stat.isMewtwo ? 'legendary' : 'static_encounter',
          id: stat.id,
          staticId: stat.id,
          speciesId: stat.speciesId,
          level: stat.level,
          label: stat.isMewtwo
            ? `Challenge Legendary Lv.${stat.level} ${spName}!`
            : `Challenge Lv.${stat.level} ${spName}!`,
        };
      }
    }

    const nearHeal = best?.kind === 'heal';
    if (nearHeal !== this.nearShrine) {
      this.nearShrine = nearHeal;
      this.callbacks.onShrineProximity?.(nearHeal);
    }

    const nextKey = best ? `${best.kind}:${best.id}:${best.defeated ? 1 : 0}` : '';
    if (nextKey !== this._promptKey) {
      this._promptKey = nextKey;
      this.currentPrompt = best;
      this.callbacks.onInteractionPrompt?.(best);
    }
  }

  _computeZoneLabel(activeZone) {
    if (activeZone) return activeZone.name;
    const x = this.trainerPos.x;
    const z = this.trainerPos.z;

    if (Math.hypot(x + 77, z - 49) < 13.5) return 'Pallet Town';
    if (Math.hypot(x + 77, z - 7) < 13.0) return 'Viridian City';
    if (Math.hypot(x + 77, z + 63) < 13.0) return 'Pewter City';
    if (Math.hypot(x - 35, z + 77) < 13.0) return 'Cerulean City';
    if (Math.hypot(x - 91, z + 35) < 12.0) return 'Lavender Town';
    if (Math.hypot(x - 35, z + 35) < 13.0) return 'Saffron City';
    if (Math.hypot(x + 7, z + 35) < 14.0) return 'Celadon City';
    if (Math.hypot(x - 35, z - 21) < 13.0) return 'Vermilion City';
    if (Math.hypot(x - 7, z - 77) < 13.0) return 'Fuchsia City';
    if (Math.hypot(x + 77, z - 105) < 15.0) return 'Cinnabar Island';
    if (x < -94 && z < -66) return 'Indigo Plateau';

    if (x < -94 && z >= -66 && z < 0) return 'Route 23 · Victory Road';
    if (x < -86 && z >= 0 && z < 20) return 'Route 22';
    if (x >= -88 && x <= -66 && z >= 20 && z < 41) return 'Route 1';
    if (x >= -88 && x <= -66 && z >= -26 && z < -5) return 'Route 2';
    if (x >= -88 && x <= -66 && z >= -52 && z < -26) return 'Viridian Forest';
    if (x >= -64 && x < -34 && z >= -72 && z < -50) return 'Route 3';
    if (x >= -34 && x < -6 && z >= -86 && z < -66) return 'Mt. Moon';
    if (x >= -6 && x < 22 && z >= -86 && z < -66) return 'Route 4';
    if (x >= 12 && x <= 30 && z < -84) return 'Cerulean Cave';
    if (x >= 24 && x <= 46 && z < -86) return 'Route 24 · Nugget Bridge';
    if (x > 46 && z < -86) return 'Route 25 · Sea Cottage';
    if (x >= 48 && x < 86 && z < -64) return 'Route 9';
    if (x >= 82 && z >= -68 && z < -44) return 'Route 10 · Rock Tunnel';
    if (x >= 24 && x <= 46 && z >= -66 && z < -46) return 'Route 5';
    if (x >= 24 && x <= 46 && z >= -22 && z < 10) return 'Route 6';
    if (x >= 4 && x <= 24 && z >= -46 && z < -24) return 'Route 7';
    if (x >= 48 && x < 82 && z >= -46 && z < -24) return 'Route 8';
    if (x >= 48 && x < 84 && z >= 10 && z < 32) return 'Route 11';
    if (x >= 42 && z >= 24 && z <= 86) return 'Route 12-15 · Silence Bridge';
    if (x >= -56 && x <= -16 && z >= -44 && z <= 84) return 'Route 16-18 · Cycling Road';
    if (Math.hypot(x - 7, z - 58) < 13) return 'Safari Zone';
    if (x >= -64 && x <= 20 && z > 84) return 'Route 19-20 · Seafoam Islands';
    if (x <= -64 && z >= 60 && z <= 94) return 'Route 21 · Sea Route';

    return 'Kanto Region';
  }

  _getZoneAt(x, z) {
    for (const zone of ZONES) {
      if (Math.hypot(x - zone.center.x, z - zone.center.z) <= zone.radius) {
        return zone;
      }
    }
    return null;
  }

  _checkLedgeHop(px, pz, nx, nz, mx, mz) {
    if (mz <= 0.25) return null;
    for (const ledge of LEDGES) {
      if (Math.abs(nx - ledge.x) > ledge.halfWidth + 0.1) continue;
      const approachBoundary = ledge.z - (ledge.thickness + 0.56);
      if (pz < ledge.z - 0.05 && pz >= ledge.z - 1.35 && nz >= approachBoundary) {
        return ledge;
      }
    }
    return null;
  }

  _resolveCollisions(x, z, playerRad, ignoreLedges = false) {
    let rx = Math.max(WORLD_BOUNDS.minX + 1.5, Math.min(WORLD_BOUNDS.maxX - 1.5, x));
    let rz = Math.max(WORLD_BOUNDS.minZ + 1.5, Math.min(WORLD_BOUNDS.maxZ - 1.5, z));

    if (!ignoreLedges) {
      for (const ledge of LEDGES) {
        if (Math.abs(rx - ledge.x) <= ledge.halfWidth + playerRad * 0.55) {
          const minZDist = ledge.thickness + playerRad;
          if (Math.abs(rz - ledge.z) < minZDist) {
            rz =
              this.trainerPos.z >= ledge.z
                ? ledge.z + minZDist
                : ledge.z - minZDist;
          }
        }
      }
    }

    for (const obs of this.obstacles) {
      if (obs.isActive && !obs.isActive()) continue;
      if (typeof obs.hw === 'number' && typeof obs.hd === 'number') {
        const expandW = obs.hw + playerRad;
        const expandD = obs.hd + playerRad;
        const dx = rx - obs.x;
        const dz = rz - obs.z;
        if (Math.abs(dx) < expandW && Math.abs(dz) < expandD) {
          const overlapX = expandW - Math.abs(dx);
          const overlapZ = expandD - Math.abs(dz);
          if (overlapX < overlapZ) {
            rx = obs.x + (dx >= 0 ? expandW : -expandW);
          } else {
            rz = obs.z + (dz >= 0 ? expandD : -expandD);
          }
        }
        continue;
      }
      const dx = rx - obs.x;
      const dz = rz - obs.z;
      const d = Math.hypot(dx, dz);
      const minD = obs.radius + playerRad;
      if (d < minD && d > 1e-4) {
        rx = obs.x + (dx / d) * minD;
        rz = obs.z + (dz / d) * minD;
      }
    }

    for (const stat of this.staticEntities) {
      if (stat.defeated) continue;
      const dx = rx - stat.x;
      const dz = rz - stat.z;
      const d = Math.hypot(dx, dz);
      const minD = 0.85 + playerRad;
      if (d < minD && d > 1e-4) {
        rx = stat.x + (dx / d) * minD;
        rz = stat.z + (dz / d) * minD;
      }
    }

    // Prevent walking into deep sea outside bridges/land
    if (!canWalkAt(rx, rz)) {
      if (canWalkAt(rx, this.trainerPos.z)) {
        rz = this.trainerPos.z;
      } else if (canWalkAt(this.trainerPos.x, rz)) {
        rx = this.trainerPos.x;
      } else {
        rx = this.trainerPos.x;
        rz = this.trainerPos.z;
      }
    }

    return { x: rx, z: rz };
  }

  getMinimapState() {
    return {
      worldBounds: WORLD_BOUNDS,
      player: {
        x: this.trainerPos.x,
        z: this.trainerPos.z,
        yaw: this.trainerYaw,
      },
      zones: ZONES.map((z) => ({
        id: z.id,
        name: z.name,
        biome: z.biome,
        x: z.center.x,
        z: z.center.z,
        radius: z.radius,
      })),
      landmarks: LANDMARKS,
      roads: ROADS,
      bridges: SEA_BRIDGES,
      trainers: this.trainerEntities.map((t) => ({
        id: t.data.id,
        name: t.data.name,
        x: t.x,
        z: t.z,
        isBoss: t.isBoss,
        defeated: t.defeated,
      })),
      orbs: this.orbEntities
        .filter((o) => !o.collected)
        .map((o) => ({ id: o.data.id, x: o.x, z: o.z })),
      statics: this.staticEntities
        .filter((s) => !s.defeated)
        .map((s) => ({ id: s.id, x: s.x, z: s.z, isMewtwo: s.isMewtwo })),
      storyNpcs: this.storyEntities
        .filter((st) => !(st.isPedestal && st.collected))
        .map((st) => ({
          id: st.data?.id,
          x: st.x,
          z: st.z,
          isPedestal: st.isPedestal,
          collected: st.collected,
        })),
    };
  }
}
