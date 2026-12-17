import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { instantiateModel, preloadModel } from '../engine/assetLoader.js';
import { SPECIES } from '../data/creatures.js';
import * as kantoEncMod from '../data/kantoEncounters.js';
import * as kantoMapMod from '../data/kantoMapData.js';
import {
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  WORLD_BOUNDS,
  TILE_CODES,
  POKERED_GRID,
  POKERED_LEDGES,
  POKERED_CUT_TREES,
  POKERED_MAP_RECTS,
  POKERED_GATE_ARCHES,
  POKERED_WARPS,
  tileToWorld,
  worldToTile,
  getPokeredTile,
  getPokeredMapAt,
  isWalkableTileCode,
  canWalkPokeredTile,
  isSolidPokeredTile,
} from '../data/pokeredWorldGrid.js';
import * as trainersMod from '../data/trainers.js';
import { ITEMS } from '../data/items.js';
import { audio } from '../engine/audio.js';

const {
  KANTO_ENCOUNTER_ZONES = [],
  getEncounterZoneById,
  rollPokeredEncounter,
} = kantoEncMod;

const HM_REQUIREMENTS = kantoMapMod.HM_REQUIREMENTS || {
  hm01_cut: 'cascade_badge',
  hm02_fly: 'thunder_badge',
  hm03_surf: 'soul_badge',
  hm04_strength: 'rainbow_badge',
  hm05_flash: 'boulder_badge',
};

const MAP_ALIGNED = (kantoMapMod.WORLD_BOUNDS?.maxX ?? 0) > 200;

const WARP_DEST_TO_DOOR = {
  REDS_HOUSE_1F: { doorId: 'house_1f', roomId: 'house_1f', label: "{PLAYER}'s House", kind: 'house' },
  BLUES_HOUSE: { doorId: 'rival_house', roomId: 'rival_house', label: "{RIVAL}'s House", kind: 'house' },
  OAKS_LAB: { doorId: 'prof_lab', roomId: 'prof_lab', label: "Prof. Joe Oak's Lab", kind: 'lab' },
  VIRIDIAN_POKECENTER: { doorId: 'joe_center', roomId: 'joe_center', label: 'Viridian Joe-Center', kind: 'center' },
  VIRIDIAN_MART: { doorId: 'joe_mart', roomId: 'joe_mart', label: 'Viridian Joe-Mart', kind: 'mart' },
  VIRIDIAN_GYM: { doorId: 'viridian_gym', roomId: 'viridian_gym', label: 'Viridian Gym', kind: 'gym' },
  PEWTER_POKECENTER: { doorId: 'joe_center_pewter', roomId: 'joe_center', label: 'Pewter Joe-Center', kind: 'center' },
  PEWTER_MART: { doorId: 'joe_mart_pewter', roomId: 'joe_mart', label: 'Pewter Joe-Mart', kind: 'mart' },
  PEWTER_GYM: { doorId: 'pewter_gym', roomId: 'pewter_gym', label: 'Pewter Gym', kind: 'gym' },
  MUSEUM_1F: { doorId: 'pewter_museum', roomId: 'pewter_museum', label: 'Pewter Museum of Science', kind: 'museum' },
  MT_MOON_POKECENTER: { doorId: 'joe_center_mtmoon', roomId: 'joe_center', label: 'Mt. Moon Joe-Center', kind: 'center' },
  MT_MOON_1F: { doorId: 'mt_moon', roomId: 'mt_moon', label: 'Mt. Moon', kind: 'cave' },
  CERULEAN_POKECENTER: { doorId: 'joe_center_cerulean', roomId: 'joe_center', label: 'Cerulean Joe-Center', kind: 'center' },
  CERULEAN_MART: { doorId: 'joe_mart_cerulean', roomId: 'joe_mart', label: 'Cerulean Joe-Mart', kind: 'mart' },
  CERULEAN_GYM: { doorId: 'cerulean_gym', roomId: 'cerulean_gym', label: 'Cerulean Gym', kind: 'gym' },
  BIKE_SHOP: { doorId: 'bike_shop', roomId: 'bike_shop', label: 'Miracle Cycle Bike Shop', kind: 'shop' },
  BILLS_HOUSE: { doorId: 'bills_cottage', roomId: 'bills_cottage', label: "Bill's Sea Cottage", kind: 'house' },
  CERULEAN_CAVE_1F: { doorId: 'cerulean_cave', roomId: 'cerulean_cave', label: 'Cerulean Cave', kind: 'cave' },
  DAYCARE: { doorId: 'route5_daycare', roomId: 'route5_daycare', label: 'Route 5 Copollamon Daycare', kind: 'house' },
  UNDERGROUND_PATH_ROUTE_5: { doorId: 'underground_5_6_n', roomId: 'underground_5_6', label: 'Underground Path (Route 5)', kind: 'underground' },
  UNDERGROUND_PATH_ROUTE_6: { doorId: 'underground_5_6_s', roomId: 'underground_5_6', label: 'Underground Path (Route 6)', kind: 'underground' },
  UNDERGROUND_PATH_ROUTE_7: { doorId: 'underground_7_8_w', roomId: 'underground_7_8', label: 'Underground Path (Route 7)', kind: 'underground' },
  UNDERGROUND_PATH_ROUTE_8: { doorId: 'underground_7_8_e', roomId: 'underground_7_8', label: 'Underground Path (Route 8)', kind: 'underground' },
  VERMILION_POKECENTER: { doorId: 'joe_center_vermilion', roomId: 'joe_center', label: 'Vermilion Joe-Center', kind: 'center' },
  VERMILION_MART: { doorId: 'joe_mart_vermilion', roomId: 'joe_mart', label: 'Vermilion Joe-Mart', kind: 'mart' },
  VERMILION_GYM: { doorId: 'vermilion_gym', roomId: 'vermilion_gym', label: 'Vermilion Gym', kind: 'gym' },
  POKEMON_FAN_CLUB: { doorId: 'vermilion_fan_club', roomId: 'vermilion_fan_club', label: 'Copollamon Fan Club', kind: 'house' },
  VERMILION_DOCK: { doorId: 'ss_anne', roomId: 'ss_anne', label: 'S.S. Anne Cruise Ship', kind: 'ship' },
  SAFFRON_POKECENTER: { doorId: 'joe_center_saffron', roomId: 'joe_center', label: 'Saffron Joe-Center', kind: 'center' },
  SAFFRON_MART: { doorId: 'joe_mart_saffron', roomId: 'joe_mart', label: 'Saffron Joe-Mart', kind: 'mart' },
  SAFFRON_GYM: { doorId: 'saffron_gym', roomId: 'saffron_gym', label: 'Saffron Gym', kind: 'gym' },
  FIGHTING_DOJO: { doorId: 'fighting_dojo', roomId: 'fighting_dojo', label: 'Saffron Fighting Dojo', kind: 'dojo' },
  SILPH_CO_1F: { doorId: 'silph_co', roomId: 'silph_co', label: 'Silph Co. HQ', kind: 'lab' },
  CELADON_POKECENTER: { doorId: 'joe_center_celadon', roomId: 'joe_center', label: 'Celadon Joe-Center', kind: 'center' },
  CELADON_MART_1F: { doorId: 'celadon_dept', roomId: 'celadon_dept', label: 'Celadon Dept. Store', kind: 'mart' },
  GAME_CORNER: { doorId: 'joe_corner', roomId: 'joe_corner', label: 'Celadon Game Corner', kind: 'corner' },
  CELADON_MANSION_1F: { doorId: 'celadon_mansion', roomId: 'celadon_mansion', label: 'Celadon Condominiums', kind: 'house' },
  CELADON_GYM: { doorId: 'celadon_gym', roomId: 'celadon_gym', label: 'Celadon Gym', kind: 'gym' },
  ROCK_TUNNEL_POKECENTER: { doorId: 'joe_center_r10', roomId: 'joe_center', label: 'Route 10 Joe-Center', kind: 'center' },
  ROCK_TUNNEL_1F: { doorId: 'rock_tunnel_n', roomId: 'rock_tunnel', label: 'Rock Tunnel', kind: 'cave' },
  POWER_PLANT: { doorId: 'power_plant', roomId: 'power_plant', label: 'Kanto Power Plant', kind: 'lab' },
  LAVENDER_POKECENTER: { doorId: 'joe_center_lavender', roomId: 'joe_center', label: 'Lavender Joe-Center', kind: 'center' },
  LAVENDER_MART: { doorId: 'joe_mart_lavender', roomId: 'joe_mart', label: 'Lavender Joe-Mart', kind: 'mart' },
  POKEMON_TOWER_1F: { doorId: 'pokemon_tower', roomId: 'pokemon_tower', label: 'Pokemon Tower', kind: 'tower' },
  MR_FUJIS_HOUSE: { doorId: 'fuji_house', roomId: 'fuji_house', label: "Mr. Fuji's Volunteer House", kind: 'house' },
  FUCHSIA_POKECENTER: { doorId: 'joe_center_fuchsia', roomId: 'joe_center', label: 'Fuchsia Joe-Center', kind: 'center' },
  FUCHSIA_MART: { doorId: 'joe_mart_fuchsia', roomId: 'joe_mart', label: 'Fuchsia Joe-Mart', kind: 'mart' },
  FUCHSIA_GYM: { doorId: 'fuchsia_gym', roomId: 'fuchsia_gym', label: 'Fuchsia Gym', kind: 'gym' },
  WARDENS_HOUSE: { doorId: 'warden_house', roomId: 'warden_house', label: "Safari Warden's House", kind: 'house' },
  CINNABAR_POKECENTER: { doorId: 'joe_center_cinnabar', roomId: 'joe_center', label: 'Cinnabar Joe-Center', kind: 'center' },
  CINNABAR_MART: { doorId: 'joe_mart_cinnabar', roomId: 'joe_mart', label: 'Cinnabar Joe-Mart', kind: 'mart' },
  CINNABAR_GYM: { doorId: 'cinnabar_gym', roomId: 'cinnabar_gym', label: 'Cinnabar Gym', kind: 'gym' },
  POKEMON_MANSION_1F: { doorId: 'pokemon_mansion', roomId: 'pokemon_mansion', label: 'Pokemon Mansion', kind: 'lab' },
  CINNABAR_LAB: { doorId: 'cinnabar_lab', roomId: 'cinnabar_lab', label: 'Cinnabar Research Lab', kind: 'lab' },
  DIGLETTS_CAVE_ROUTE_2: { doorId: 'digletts_cave', roomId: 'digletts_cave', label: "Diglett's Cave (North)", kind: 'cave' },
  DIGLETTS_CAVE_ROUTE_11: { doorId: 'digletts_cave_s', roomId: 'digletts_cave', label: "Diglett's Cave (South)", kind: 'cave' },
  ROUTE_2_TRADE_HOUSE: { doorId: 'route2_aide_house', roomId: 'route2_aide_house', label: 'Route 2 Aide House', kind: 'house' },
  ROUTE_16_FLY_HOUSE: { doorId: 'route16_fly_house', roomId: 'route16_fly_house', label: 'Route 16 Secret House', kind: 'house' },
  SEAFOAM_ISLANDS_1F: { doorId: 'seafoam_islands', roomId: 'seafoam_islands', label: 'Seafoam Islands', kind: 'cave' },
  VICTORY_ROAD_1F: { doorId: 'victory_road_s', roomId: 'victory_road', label: 'Victory Road', kind: 'cave' },
  INDIGO_PLATEAU_LOBBY: { doorId: 'indigo_lobby', roomId: 'indigo_lobby', label: 'Indigo Plateau League Hall', kind: 'summit' },
};

const SYNTH_DOORS = (() => {
  const seen = new Set();
  const list = [];
  for (let i = 0; i < POKERED_WARPS.length; i++) {
    const w = POKERED_WARPS[i];
    const mapped = WARP_DEST_TO_DOOR[w.destMap];
    if (!mapped) continue;
    let doorId = mapped.doorId;
    if (seen.has(doorId)) {
      if (w.destMap === 'MT_MOON_1F') doorId = 'mt_moon_east';
      else if (w.destMap === 'ROCK_TUNNEL_1F') doorId = 'rock_tunnel_s';
      else if (w.destMap === 'SEAFOAM_ISLANDS_1F') doorId = 'seafoam_islands_w';
      else if (w.destMap === 'VICTORY_ROAD_1F') doorId = 'victory_road_n';
      else continue;
    }
    seen.add(doorId);
    list.push({
      doorId,
      roomId: mapped.roomId,
      label: mapped.label,
      x: w.x,
      z: w.z,
      exitX: w.x,
      exitZ: w.z + TILE_SIZE,
      exitYaw: 0,
      kind: mapped.kind,
    });
  }
  return list;
})();

const ACTIVE_DOORS = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_DOORS)
  ? kantoMapMod.KANTO_DOORS
  : SYNTH_DOORS;

const ACTIVE_LANDMARKS = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_LANDMARKS)
  ? kantoMapMod.KANTO_LANDMARKS
  : ACTIVE_DOORS.map((d) => ({
      id: d.doorId === 'house_1f' ? 'pallet_house' : d.doorId === 'rival_house' ? 'pallet_rival' : d.doorId,
      kind: d.kind || 'house',
      label: d.label,
      x: d.x,
      z: d.z - TILE_SIZE * 1.5,
      doorId: d.doorId,
    }));

const ACTIVE_CUT_BUSHES =
  MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_CUT_BUSHES) && kantoMapMod.KANTO_CUT_BUSHES.length >= POKERED_CUT_TREES.length
    ? kantoMapMod.KANTO_CUT_BUSHES
    : POKERED_CUT_TREES;

const ACTIVE_WORLD_GATES = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_WORLD_GATES)
  ? kantoMapMod.KANTO_WORLD_GATES
  : [
      {
        id: 'gate_pallet_north',
        name: 'Pallet Town North Exit',
        x: -153.3,
        z: 77.7,
        radius: 2.2,
        orientation: 'ns',
        flagOrCondition: 'hasStarter',
        blockedSpeaker: 'Prof. Joe Oak',
        blockedLines: [
          "Hey! Wait! Don't go out into the tall grass!",
          'Wild Copollamons live in tall grass! Visit my Lab in Pallet Town to pick your first partner!',
        ],
      },
      {
        id: 'gate_cerulean_cave',
        name: 'Cerulean Cave Guard',
        x: 76.3,
        z: -184.1,
        radius: 1.6,
        orientation: 'ns',
        flagOrCondition: 'hallOfFame',
        blockedSpeaker: 'Cerulean Cave Guard',
        blockedLines: [
          'Only trainers who have defeated the Indigo League and entered the Hall of Fame may enter Cerulean Cave!',
          'An immensely powerful Copollamon slumbers deep within...',
        ],
      },
    ];

const ACTIVE_TOWNS = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_TOWNS)
  ? kantoMapMod.KANTO_TOWNS
  : POKERED_MAP_RECTS.filter((r) => r.tileset === 'PLATEAU' || /Town|City|Island|Plateau/.test(r.name)).map((r) => {
      const c = tileToWorld(r.tx + r.w * 0.5, r.tz + r.h * 0.5);
      return { id: r.id, name: r.name, x: c.x, z: c.z, r: Math.max(r.w, r.h) * TILE_SIZE * 0.45 };
    });

const ACTIVE_BRIDGES = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_BRIDGES) ? kantoMapMod.KANTO_BRIDGES : [];
const ACTIVE_SEA_ROUTES = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_SEA_ROUTES) ? kantoMapMod.KANTO_SEA_ROUTES : [];
const ACTIVE_ROADS = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_ROADS) ? kantoMapMod.KANTO_ROADS : [];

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
export { WORLD_BOUNDS };
export const DOORS = ACTIVE_DOORS;
export const LEDGES = POKERED_LEDGES;

const SEA_Y = -0.55;
const CHUNK_COLS = 4;
const CHUNK_ROWS = 4;
const CHUNK_TILE_W = Math.ceil(POKERED_W / CHUNK_COLS); // 85
const CHUNK_TILE_H = Math.ceil(POKERED_H / CHUNK_ROWS); // 90

const CUT_TREE_BY_TILE = new Map();
for (const ct of POKERED_CUT_TREES) {
  if (typeof ct.tx === 'number' && typeof ct.tz === 'number') {
    CUT_TREE_BY_TILE.set(ct.tz * POKERED_W + ct.tx, ct);
  }
}
for (const ct of ACTIVE_CUT_BUSHES) {
  const tx = typeof ct.tx === 'number' ? ct.tx : worldToTile(ct.x, ct.z).tx;
  const tz = typeof ct.tz === 'number' ? ct.tz : worldToTile(ct.x, ct.z).tz;
  const key = tz * POKERED_W + tx;
  if (!CUT_TREE_BY_TILE.has(key)) {
    CUT_TREE_BY_TILE.set(key, ct);
  }
}

const TOWN_MAP_KEYS = new Set([
  'PalletTown',
  'ViridianCity',
  'PewterCity',
  'CeruleanCity',
  'LavenderTown',
  'VermilionCity',
  'CeladonCity',
  'FuchsiaCity',
  'CinnabarIsland',
  'SaffronCity',
]);

const HIGHLAND_MAP_KEYS = new Set([
  'MtMoon',
  'Route3',
  'Route4',
  'Route9',
  'Route10',
  'Route23',
  'IndigoPlateau',
]);

const MAP_KEY_TO_ENCOUNTER_ID = {
  PalletTown: 'route_1',
  ViridianCity: 'route_2',
  CeruleanCity: 'route_4',
  FuchsiaCity: 'safari_zone',
  Route1: 'route_1',
  Route2: 'route_2',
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
};

export function getDoorExitPosition(doorOrRoomId) {
  const door =
    ACTIVE_DOORS.find((d) => d.doorId === doorOrRoomId) ||
    ACTIVE_DOORS.find((d) => d.roomId === doorOrRoomId);
  if (door) {
    return { x: door.exitX, z: door.exitZ, yaw: door.exitYaw ?? 0 };
  }
  const palletHouse = POKERED_WARPS.find((w) => w.destMap === 'REDS_HOUSE_1F');
  if (palletHouse) {
    return { x: palletHouse.x, z: palletHouse.z + TILE_SIZE, yaw: 0 };
  }
  return { x: -160.3, z: 84.7, yaw: 0 };
}

const FALLBACK_STATICS = [];

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function mergeGeoParts(parts) {
  const normalized = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(normalized, false);
  for (let i = 0; i < parts.length; i++) {
    if (normalized[i] !== parts[i]) normalized[i].dispose();
    parts[i].dispose();
  }
  return merged;
}

function hash2D(ix, iz, seed = 0) {
  const h = Math.sin(ix * 127.1 + iz * 311.7 + seed * 74.7) * 43758.5453123;
  return h - Math.floor(h);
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

// Precomputed per-tile heights for fast smooth bilinear terrain sampling
const POKERED_TILE_HEIGHTS = (() => {
  const arr = new Float32Array(POKERED_W * POKERED_H);
  for (let tz = 0; tz < POKERED_H; tz++) {
    for (let tx = 0; tx < POKERED_W; tx++) {
      const code = getPokeredTile(tx, tz);
      const mapInfo = getPokeredMapAt(tx, tz);
      const key = mapInfo?.key || '';

      let h;
      if (code === TILE_CODES.BRIDGE) {
        h = 0.36;
      } else if (code === TILE_CODES.WATER || code === TILE_CODES.VOID) {
        h = -0.85;
      } else if (code === TILE_CODES.CLIFF) {
        h = 0.72;
      } else if (code === TILE_CODES.TREE) {
        h = 0.56;
      } else {
        h = 0.24;
      }

      if (code !== TILE_CODES.WATER && code !== TILE_CODES.VOID) {
        if (key === 'IndigoPlateau') {
          h += 1.95;
        } else if (key === 'Route23') {
          h += smoothstep(168, 26, tz) * 1.95;
        } else if (key === 'Route3' || key === 'Route9' || key === 'Route10') {
          h += 0.26;
        }
      }

      arr[tz * POKERED_W + tx] = h;
    }
  }
  return arr;
})();

export function getTerrainHeight(x, z) {
  const fx = x / TILE_SIZE + 170 - 0.5;
  const fz = z / TILE_SIZE + 180 - 0.5;
  const tx0 = Math.max(0, Math.min(POKERED_W - 1, Math.floor(fx)));
  const tz0 = Math.max(0, Math.min(POKERED_H - 1, Math.floor(fz)));
  const tx1 = Math.min(POKERED_W - 1, tx0 + 1);
  const tz1 = Math.min(POKERED_H - 1, tz0 + 1);
  const u = Math.max(0, Math.min(1, fx - tx0));
  const v = Math.max(0, Math.min(1, fz - tz0));

  const h00 = POKERED_TILE_HEIGHTS[tz0 * POKERED_W + tx0];
  const h10 = POKERED_TILE_HEIGHTS[tz0 * POKERED_W + tx1];
  const h01 = POKERED_TILE_HEIGHTS[tz1 * POKERED_W + tx0];
  const h11 = POKERED_TILE_HEIGHTS[tz1 * POKERED_W + tx1];
  return (h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v;
}

function getEffectiveGroundHeight(x, z, surfActive = false) {
  const { tx, tz } = worldToTile(x, z);
  const code = getPokeredTile(tx, tz);
  const terrainY = getTerrainHeight(x, z);
  if (code === TILE_CODES.BRIDGE) {
    return Math.max(terrainY, 0.42);
  }
  if (surfActive && code === TILE_CODES.WATER) {
    return SEA_Y + 0.08;
  }
  if (code === TILE_CODES.WATER || code === TILE_CODES.VOID) {
    return terrainY;
  }
  return Math.max(terrainY, 0.24);
}

function isCutTreeCleared(tx, tz, cutClearedSet) {
  if (!cutClearedSet || cutClearedSet.size === 0) return false;
  if (cutClearedSet.has(`${tx},${tz}`)) return true;
  const ct = CUT_TREE_BY_TILE.get(tz * POKERED_W + tx);
  return Boolean(ct && cutClearedSet.has(ct.id));
}

export function canWalkAt(x, z, surfActive = false, cutClearedSet = null) {
  const { tx, tz } = worldToTile(x, z);
  const code = getPokeredTile(tx, tz);
  if (code === TILE_CODES.CUT_TREE) {
    return isCutTreeCleared(tx, tz, cutClearedSet);
  }
  return canWalkPokeredTile(tx, tz, { canSurf: Boolean(surfActive), canCut: false });
}

function createPokeredTerrainTexture() {
  const scale = 4;
  const W = POKERED_W * scale; // 1360
  const H = POKERED_H * scale; // 1440
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const data = img.data;

  const setPx = (px, py, r, g, b) => {
    const idx = (py * W + px) * 4;
    data[idx] = r;
    data[idx + 1] = g;
    data[idx + 2] = b;
    data[idx + 3] = 255;
  };

  for (let tz = 0; tz < POKERED_H; tz++) {
    for (let tx = 0; tx < POKERED_W; tx++) {
      const code = getPokeredTile(tx, tz);
      const mapInfo = getPokeredMapAt(tx, tz);
      const key = mapInfo?.key || '';
      const isTown = TOWN_MAP_KEYS.has(key);
      const isHighland = HIGHLAND_MAP_KEYS.has(key);
      const isCinnabar = key === 'CinnabarIsland';

      const nWater =
        getPokeredTile(tx - 1, tz) === TILE_CODES.WATER ||
        getPokeredTile(tx + 1, tz) === TILE_CODES.WATER ||
        getPokeredTile(tx, tz - 1) === TILE_CODES.WATER ||
        getPokeredTile(tx, tz + 1) === TILE_CODES.WATER;
      const nLand =
        getPokeredTile(tx - 1, tz) !== TILE_CODES.WATER &&
        getPokeredTile(tx - 1, tz) !== TILE_CODES.VOID ||
        getPokeredTile(tx + 1, tz) !== TILE_CODES.WATER &&
        getPokeredTile(tx + 1, tz) !== TILE_CODES.VOID ||
        getPokeredTile(tx, tz - 1) !== TILE_CODES.WATER &&
        getPokeredTile(tx, tz - 1) !== TILE_CODES.VOID ||
        getPokeredTile(tx, tz + 1) !== TILE_CODES.WATER &&
        getPokeredTile(tx, tz + 1) !== TILE_CODES.VOID;

      let br = 104, bg = 190, bb = 82;
      let ar = 96, ag = 178, ab = 76;

      if (code === TILE_CODES.VOID) {
        br = 10; bg = 50; bb = 88;
        ar = 8; ag = 44; ab = 78;
      } else if (code === TILE_CODES.WATER) {
        if (nLand) {
          br = 26; bg = 172; bb = 224;
          ar = 18; ag = 152; ab = 212;
        } else {
          br = 12; bg = 132; bb = 208;
          ar = 8; ag = 114; ab = 192;
        }
      } else if (code === TILE_CODES.BRIDGE) {
        br = 166; bg = 108; bb = 44;
        ar = 138; ag = 86; ab = 32;
      } else if (code === TILE_CODES.TREE) {
        br = 26; bg = 82; bb = 40;
        ar = 20; ag = 66; ab = 32;
      } else if (code === TILE_CODES.CLIFF) {
        br = 88; bg = 98; bb = 112;
        ar = 72; ag = 82; ab = 96;
      } else if (code === TILE_CODES.BUILDING) {
        br = 60; bg = 70; bb = 84;
        ar = 52; ag = 62; ab = 76;
      } else if (code === TILE_CODES.TALL_GRASS) {
        br = 34; bg = 124; bb = 50;
        ar = 22; ag = 92; ab = 36;
      } else if (code === TILE_CODES.FLOWER) {
        br = 88; bg = 184; bb = 74;
        ar = 244; ag = 204; ab = 48;
      } else if (code === TILE_CODES.PATH || code === TILE_CODES.DOOR || code === TILE_CODES.GATE_PASS) {
        if (isHighland) {
          br = 198; bg = 188; bb = 168;
          ar = 178; ag = 168; ab = 148;
        } else if (isTown) {
          br = 230; bg = 216; bb = 180;
          ar = 214; ag = 198; ab = 160;
        } else {
          br = 222; bg = 196; bb = 136;
          ar = 206; ag = 178; ab = 118;
        }
        if (code === TILE_CODES.DOOR) {
          br = 212; bg = 188; bb = 146;
        } else if (code === TILE_CODES.GATE_PASS) {
          br = 208; bg = 202; bb = 188;
        }
      } else if (code === TILE_CODES.LEDGE_DOWN || code === TILE_CODES.LEDGE_LEFT || code === TILE_CODES.LEDGE_RIGHT) {
        if (isHighland) {
          br = 96; bg = 104; bb = 114;
          ar = 74; ag = 82; ab = 92;
        } else {
          br = 124; bg = 82; bb = 44;
          ar = 96; ag = 62; ab = 32;
        }
      } else if (code === TILE_CODES.CUT_TREE) {
        br = 46; bg = 108; bb = 50;
        ar = 36; ag = 86; ab = 40;
      } else if (code === TILE_CODES.FENCE) {
        br = isTown ? 120 : 108;
        bg = isTown ? 196 : 184;
        bb = isTown ? 96 : 84;
        ar = 92; ag = 164; ab = 72;
      } else {
        // GROUND
        if (nWater) {
          br = 234; bg = 212; bb = 152;
          ar = 220; ag = 196; ab = 134;
        } else if (isHighland) {
          br = 148; bg = 154; bb = 132;
          ar = 134; ag = 140; ab = 118;
        } else if (isCinnabar) {
          br = 132; bg = 168; bb = 96;
          ar = 150; ag = 136; ab = 106;
        } else {
          const chk = ((tx + tz) & 1) === 0;
          br = chk ? 106 : 98;
          bg = chk ? 192 : 184;
          bb = chk ? 84 : 78;
          ar = 84; ag = 168; ab = 68;
        }
      }

      const h = hash2D(tx, tz, 19);
      const bx0 = tx * scale;
      const by0 = tz * scale;

      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) {
          let r = br, g = bg, b = bb;
          if (code === TILE_CODES.TALL_GRASS) {
            if ((sx + sy) % 2 === 1 || sy === 0) {
              r = ar; g = ag; b = ab;
            }
          } else if (code === TILE_CODES.FLOWER) {
            if ((sx === 1 && sy === 1) || (sx === 2 && sy === 2)) {
              const fc = (tx + tz) % 3;
              if (fc === 0) { r = 239; g = 68; b = 68; }
              else if (fc === 1) { r = 250; g = 204; b = 21; }
              else { r = 96; g = 165; b = 250; }
            }
          } else if (code === TILE_CODES.BRIDGE) {
            if (sy === 0 || sy === 2) {
              r = ar; g = ag; b = ab;
            }
          } else if (code === TILE_CODES.PATH || code === TILE_CODES.DOOR) {
            if ((sx === 0 && sy === 0 && h > 0.55) || (sx === 2 && sy === 3 && h < 0.35)) {
              r = ar; g = ag; b = ab;
            }
          } else if (code === TILE_CODES.TREE || code === TILE_CODES.CLIFF) {
            if (sx === 0 || sy === 0 || ((sx + sy) % 2 === 0 && h > 0.5)) {
              r = ar; g = ag; b = ab;
            }
          } else if (code === TILE_CODES.WATER) {
            if (sy === 1 && (sx === 1 || sx === 2) && h > 0.6) {
              r = Math.min(255, br + 22);
              g = Math.min(255, bg + 22);
              b = Math.min(255, bb + 18);
            } else if ((sx + sy) % 2 === 1) {
              r = ar; g = ag; b = ab;
            }
          } else if (h > 0.72 && sx === 1 && sy === 2) {
            r = ar; g = ag; b = ab;
          }
          setPx(bx0 + sx, by0 + sy, r, g, b);
        }
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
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
    this.cutBushEntities = [];
    this.worldGateEntities = [];
    this.defeatedStatics = new Set();
    this.badges = new Set();
    this.keyItems = new Set();
    this.cutBushesCleared = new Set();
    this.hallOfFame = false;
    this.surfActive = false;
    this.bikeActive = false;
    this._surfEnteredWater = false;
    this._facingWater = false;
    this.surfboardMesh = null;
    this.surfRippleMesh = null;
    this.doors = ACTIVE_DOORS.map((d) => ({ ...d }));
    this.landmarks = ACTIVE_LANDMARKS.map((l) => ({ ...l }));
    this.legendaryEntity = null;
    this.legendaryRing = null;

    const spawnPos = getDoorExitPosition('house_1f');
    this.trainer = null;
    this.trainerPos = new THREE.Vector3(spawnPos.x, 0, spawnPos.z);
    this.trainerYaw = Math.PI; // facing North toward Pallet Town & Route 1
    this.cameraYaw = 0;
    this.cameraDist = 21.5;
    this.cameraPitch = 1.04;
    this._inspectTopDown = null;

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
    this._lastCullX = Infinity;
    this._lastCullZ = Infinity;
    this._camDesiredPos = new THREE.Vector3();
    this._scratchDummy = new THREE.Object3D();
    this._scratchMat4 = new THREE.Matrix4();
    this._archGeos = new Map();
    this._archMats = new Map();
  }

  _cachedGeo(key, factory) {
    let geo = this._archGeos.get(key);
    if (!geo) {
      geo = factory();
      this._archGeos.set(key, geo);
    }
    return geo;
  }

  _boxGeo(w, h, d) {
    const kw = w.toFixed(3);
    const kh = h.toFixed(3);
    const kd = d.toFixed(3);
    return this._cachedGeo(`box:${kw}:${kh}:${kd}`, () => new THREE.BoxGeometry(w, h, d));
  }

  _cachedMat(key, factory) {
    let mat = this._archMats.get(key);
    if (!mat) {
      mat = factory();
      this._archMats.set(key, mat);
    }
    return mat;
  }

  _stdMat(color, opts = {}) {
    const {
      flatShading = false,
      emissive = 0x000000,
      emissiveIntensity = 0.0,
      transparent = false,
      opacity = 1.0,
    } = opts;
    const key = `lambert:${color}:${flatShading ? 1 : 0}:${emissive}:${emissiveIntensity}:${transparent ? 1 : 0}:${opacity}`;
    return this._cachedMat(
      key,
      () =>
        new THREE.MeshLambertMaterial({
          color,
          flatShading,
          emissive,
          emissiveIntensity,
          transparent,
          opacity,
        })
    );
  }

  async init() {
    this._buildTerrain();
    this._buildWater();
    this._buildSeaBridges();
    this._buildLedges();
    this._buildBoundaryWalls();
    this._buildGateArches();
    await this._populateBuildingsAndLandmarks();
    this._buildPalletTownDetails();
    this._buildCutBushes();
    await this._buildWorldGates();
    await this._populateInstancedProps();
    await this._spawnPlayer();
    await this._spawnNpcsAndTrainers();
    await this._spawnStoryNpcs();
    await this._spawnItemOrbs();
    await this._spawnWildCreatures();
    await this._spawnStaticEncounters();
    this._bindInput();
    this._installInspectHook();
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
      this._updateVisibilityCulling(true);
      this._snapCamera();
    }
  }

  _snapCamera() {
    if (this._inspectTopDown) {
      const h = this._inspectTopDown.height || 60;
      this.camera.position.set(
        this.trainerPos.x,
        this.trainerPos.y + h,
        this.trainerPos.z + 0.01
      );
      this.camera.lookAt(this.trainerPos.x, this.trainerPos.y, this.trainerPos.z);
      return;
    }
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

  _installInspectHook() {
    if (typeof window === 'undefined') return;
    const self = this;
    const codeNames = Object.fromEntries(
      Object.entries(TILE_CODES).map(([k, v]) => [v, k])
    );
    window.__COPOLLAMON_INSPECT__ = {
      teleport(x, z, yaw = Math.PI) {
        const y = getEffectiveGroundHeight(x, z, self.surfActive);
        self.trainerPos.set(x, y, z);
        self.trainerYaw = yaw;
        if (self.trainer) {
          self.trainer.root.position.copy(self.trainerPos);
          self.trainer.root.rotation.y = yaw;
        }
        self._snapCamera();
        const zoneLabel = self._computeZoneLabel(null);
        if (zoneLabel !== self.currentZoneName) {
          self.currentZoneName = zoneLabel;
          self.callbacks.onZoneChange?.(zoneLabel);
        }
        self._promptKey = '';
        self._updateInteractionPrompt();
        return this.getState();
      },
      setTopDown(enabled, height = 60) {
        self._inspectTopDown = enabled ? { height: Number(height) || 60 } : null;
        self._snapCamera();
        return Boolean(self._inspectTopDown);
      },
      getState() {
        const { tx, tz } = worldToTile(self.trainerPos.x, self.trainerPos.z);
        const code = getPokeredTile(tx, tz);
        const map = getPokeredMapAt(tx, tz);
        return {
          x: self.trainerPos.x,
          y: self.trainerPos.y,
          z: self.trainerPos.z,
          yaw: self.trainerYaw,
          tx,
          tz,
          tileCode: code,
          tileName: codeNames[code] || 'UNKNOWN',
          mapKey: map?.key || null,
          mapName: map?.name || null,
          zone: self.currentZoneName,
          surfActive: self.surfActive,
          bikeActive: self.bikeActive,
          topDown: Boolean(self._inspectTopDown),
          ledgeJump: Boolean(self._ledgeJump),
        };
      },
      getTileAt(x, z) {
        const { tx, tz } = worldToTile(x, z);
        const code = getPokeredTile(tx, tz);
        const map = getPokeredMapAt(tx, tz);
        return {
          tx,
          tz,
          tileCode: code,
          tileName: codeNames[code] || 'UNKNOWN',
          walkable: canWalkAt(x, z, self.surfActive, self.cutBushesCleared),
          mapKey: map?.key || null,
          mapName: map?.name || null,
          terrainHeight: getTerrainHeight(x, z),
        };
      },
    };
  }

  getDoorExitPosition(doorOrRoomId) {
    return getDoorExitPosition(doorOrRoomId);
  }

  setTrainerPosition(x, z, yaw = Math.PI) {
    const y = getEffectiveGroundHeight(x, z, this.surfActive);
    this.trainerPos.set(x, y, z);
    this.trainerYaw = yaw;
    this.doorCooldown = 0.85;
    if (this.trainer) {
      this.trainer.root.position.copy(this.trainerPos);
      this.trainer.root.rotation.y = this.trainerYaw;
      this.trainer.play('Idle');
    }
    if (this.active) {
      this._updateVisibilityCulling(true);
      this._snapCamera();
    }
  }

  resetToShrine() {
    // Respawn safely in front of Viridian Joe-Center (or Pallet House fallback)
    const viridianDoor =
      this.doors.find((d) => d.doorId === 'joe_center') ||
      this.doors.find((d) => d.roomId === 'joe_center');
    const respawn = viridianDoor
      ? { x: viridianDoor.exitX, z: viridianDoor.exitZ, yaw: viridianDoor.exitYaw ?? 0 }
      : getDoorExitPosition('house_1f');
    this.setTrainerPosition(respawn.x, respawn.z, respawn.yaw);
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

    const resolved = this._resolveCollisions(x, z, 0.36);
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

  setBikeActive(active) {
    this.bikeActive = Boolean(active);
    if (this.bikeActive && this.surfActive) {
      this.surfActive = false;
      this._surfEnteredWater = false;
      if (this.surfboardMesh) this.surfboardMesh.visible = false;
      if (this.surfRippleMesh) this.surfRippleMesh.visible = false;
    }
  }

  setSurfActive(active) {
    const next = Boolean(active);
    this.surfActive = next;
    if (next) {
      this.bikeActive = false;
      const curTile = worldToTile(this.trainerPos.x, this.trainerPos.z);
      if (getPokeredTile(curTile.tx, curTile.tz) === TILE_CODES.WATER) {
        this._surfEnteredWater = true;
      } else {
        this._surfEnteredWater = false;
        // Nudge onto adjacent water along facing direction if launching from shoreline
        const fx = Math.sin(this.trainerYaw);
        const fz = Math.cos(this.trainerYaw);
        for (const dist of [1.1, 1.8, 2.5, 3.2]) {
          const wx = this.trainerPos.x + fx * dist;
          const wz = this.trainerPos.z + fz * dist;
          const wt = worldToTile(wx, wz);
          if (getPokeredTile(wt.tx, wt.tz) === TILE_CODES.WATER) {
            this.trainerPos.x = wx;
            this.trainerPos.z = wz;
            this._surfEnteredWater = true;
            this.vfx?.spawnBurst(
              new THREE.Vector3(wx, SEA_Y + 0.35, wz),
              'Water',
              18,
              3.5,
              0.55
            );
            break;
          }
        }
      }
    } else {
      this._surfEnteredWater = false;
    }

    if (this.surfboardMesh) this.surfboardMesh.visible = this.surfActive;
    if (this.surfRippleMesh) this.surfRippleMesh.visible = this.surfActive;

    this.trainerPos.y = getEffectiveGroundHeight(
      this.trainerPos.x,
      this.trainerPos.z,
      this.surfActive
    );
    if (this.trainer) {
      this.trainer.root.position.copy(this.trainerPos);
    }
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
  }

  _isWorldGateBlocked(gate) {
    if (!gate) return false;
    const cond = gate.flagOrCondition;
    if (!cond) return false;
    if (cond === 'hasStarter') return !this.hasStarter;
    if (cond === 'badges>=8') return this.badges.size < 8;
    if (cond === 'hallOfFame') return !this.hallOfFame;
    if (cond.startsWith('keyItem:')) return !this.keyItems.has(cond.slice(8));
    if (cond.endsWith('_badge')) return !this.badges.has(cond);
    return !this.storyFlags.has(cond);
  }

  _refreshWorldGates() {
    for (const g of this.worldGateEntities) {
      const blocked = this._isWorldGateBlocked(g.data);
      g.blocked = blocked;
      if (g.group) g.group.visible = blocked;
    }
  }

  markCutBushCleared(id) {
    if (!id) return;
    this.cutBushesCleared.add(id);
    const found = this.cutBushEntities.find((b) => b.id === id);
    if (found) {
      found.cleared = true;
      if (found.mesh) found.mesh.visible = false;
      const gy = getEffectiveGroundHeight(found.x, found.z);
      this.vfx?.spawnBurst(new THREE.Vector3(found.x, gy + 0.65, found.z), 'Grass', 26, 4.2, 0.55);
      audio.playSlash?.() ?? audio.playHit?.() ?? audio.playSelect?.();
    }
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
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
    badges,
    keyItems,
    cutBushesCleared,
    surfActive,
    bikeActive,
    hallOfFame,
  } = {}) {
    if (typeof hasStarter === 'boolean') {
      this.hasStarter = hasStarter;
    }
    if (typeof hallOfFame === 'boolean') {
      this.hallOfFame = hallOfFame;
    }
    if (badges) {
      this.badges = badges instanceof Set ? new Set(badges) : new Set(badges);
    }
    if (keyItems) {
      this.keyItems = keyItems instanceof Set ? new Set(keyItems) : new Set(keyItems);
    }
    if (cutBushesCleared) {
      this.cutBushesCleared =
        cutBushesCleared instanceof Set
          ? new Set(cutBushesCleared)
          : new Set(cutBushesCleared);
      for (const b of this.cutBushEntities) {
        b.cleared = this.cutBushesCleared.has(b.id);
        if (b.mesh) b.mesh.visible = !b.cleared;
      }
    }
    if (typeof bikeActive === 'boolean') {
      this.setBikeActive(bikeActive);
    }
    if (typeof surfActive === 'boolean') {
      this.setSurfActive(surfActive);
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
        const isDef = set.has(s.id) || Boolean(s.aliasId && set.has(s.aliasId));
        s.defeated = isDef;
        s.inst.root.visible = !isDef;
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
    }
    this._refreshWorldGates();
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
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
    if (this.active) {
      this._updateVisibilityCulling(true);
    }
  }

  _updateVisibilityCulling(force = false) {
    const px = this.trainerPos.x;
    const pz = this.trainerPos.z;
    if (!force && !this._inspectTopDown) {
      const mdx = px - this._lastCullX;
      const mdz = pz - this._lastCullZ;
      if (mdx * mdx + mdz * mdz < 25) return;
    }
    this._lastCullX = px;
    this._lastCullZ = pz;

    const showAll = Boolean(this._inspectTopDown);
    for (let i = 0; i < this.instancedBatches.length; i++) {
      const inst = this.instancedBatches[i];
      const b = inst.userData?.chunkBounds;
      if (!b) continue;
      if (showAll) {
        inst.visible = true;
      } else {
        const dx = b.cx - px;
        const dz = b.cz - pz;
        const lim = b.r + 75;
        inst.visible = dx * dx + dz * dz <= lim * lim;
      }
    }

    const entCullSq = 68 * 68;
    for (let i = 0; i < this.npcEntities.length; i++) {
      const n = this.npcEntities[i];
      if (!n.inst?.root) continue;
      const dx = n.x - px;
      const dz = n.z - pz;
      n.inst.root.visible = showAll || dx * dx + dz * dz <= entCullSq;
    }
    for (let i = 0; i < this.storyEntities.length; i++) {
      const st = this.storyEntities[i];
      if (!st.inst?.root) continue;
      if (st.isPedestal && st.collected) {
        st.inst.root.visible = false;
        continue;
      }
      const dx = st.x - px;
      const dz = st.z - pz;
      st.inst.root.visible = showAll || dx * dx + dz * dz <= entCullSq;
    }
    for (let i = 0; i < this.worldGateEntities.length; i++) {
      const g = this.worldGateEntities[i];
      if (!g.guardInst?.root) continue;
      if (!g.blocked) {
        g.guardInst.root.visible = false;
        continue;
      }
      const dx = g.x - px;
      const dz = g.z - pz;
      g.guardInst.root.visible = showAll || dx * dx + dz * dz <= entCullSq;
    }
    for (let i = 0; i < this.trainerEntities.length; i++) {
      const t = this.trainerEntities[i];
      if (!t.inst?.root) continue;
      const dx = t.x - px;
      const dz = t.z - pz;
      t.inst.root.visible = showAll || dx * dx + dz * dz <= entCullSq || t.alertTimer > 0;
    }
    for (let i = 0; i < this.staticEntities.length; i++) {
      const s = this.staticEntities[i];
      if (!s.inst?.root) continue;
      if (s.defeated) {
        s.inst.root.visible = false;
        continue;
      }
      const dx = s.x - px;
      const dz = s.z - pz;
      s.inst.root.visible = showAll || dx * dx + dz * dz <= entCullSq;
    }
    for (let i = 0; i < this.wildCreatures.length; i++) {
      const w = this.wildCreatures[i];
      if (!w.inst?.root) continue;
      if (!w.alive) {
        w.inst.root.visible = false;
        continue;
      }
      const dx = w.pos.x - px;
      const dz = w.pos.z - pz;
      w.inst.root.visible = showAll || dx * dx + dz * dz <= entCullSq;
    }
    for (let i = 0; i < this.orbEntities.length; i++) {
      const o = this.orbEntities[i];
      if (!o.inst?.root) continue;
      if (o.collected) {
        o.inst.root.visible = false;
        continue;
      }
      const dx = o.x - px;
      const dz = o.z - pz;
      o.inst.root.visible = showAll || dx * dx + dz * dz <= entCullSq;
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
    const found = this.staticEntities.find(
      (s) => s.id === staticId || s.aliasId === staticId
    );
    if (found) {
      found.defeated = true;
      found.inst.root.visible = false;
      this.defeatedStatics.add(found.id);
      if (found.aliasId) this.defeatedStatics.add(found.aliasId);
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
    const tex = createPokeredTerrainTexture();
    const width = POKERED_W * TILE_SIZE; // 476
    const height = POKERED_H * TILE_SIZE; // 504
    const geo = new THREE.PlaneGeometry(width, height, 170, 180);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, getTerrainHeight(vx, vz));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    const mat = new THREE.MeshLambertMaterial({
      map: tex,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  _buildWater() {
    const width = 520;
    const depth = 540;
    const segX = 104;
    const segZ = 108;
    const indexed = new THREE.PlaneGeometry(width, depth, segX, segZ);
    indexed.rotateX(-Math.PI / 2);

    const ipos = indexed.attributes.position;
    const cols = segX + 1;
    for (let gz = 0; gz <= segZ; gz++) {
      for (let gx = 0; gx <= segX; gx++) {
        const idx = gz * cols + gx;
        const vy = (hash2D(gx, gz, 25) - 0.5) * 0.06;
        ipos.setY(idx, vy);
      }
    }
    const geo = indexed.toNonIndexed();
    indexed.dispose();

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cShore = new THREE.Color('#38bdf8');
    const cMidSea = new THREE.Color('#0ea5e9');
    const cDeepSea = new THREE.Color('#0369a1');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
      const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      const { tx, tz } = worldToTile(cx, cz);

      let nearLand = false;
      for (let dz = -2; dz <= 2 && !nearLand; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          const c = getPokeredTile(tx + dx, tz + dz);
          if (c !== TILE_CODES.WATER && c !== TILE_CODES.VOID) {
            nearLand = true;
            break;
          }
        }
      }

      if (nearLand) {
        tmp.copy(cShore).lerp(cMidSea, 0.35);
      } else if (tx >= 0 && tx < POKERED_W && tz >= 0 && tz < POKERED_H && getPokeredTile(tx, tz) === TILE_CODES.WATER) {
        tmp.copy(cMidSea);
      } else {
        tmp.copy(cMidSea).lerp(cDeepSea, 0.72);
      }

      const f1 = hash2D(Math.round(cx), Math.round(cz), 29);
      tmp.offsetHSL(0, 0, (f1 - 0.5) * 0.05);

      for (let v = 0; v < 3; v++) {
        const vi = (i + v) * 3;
        colors[vi] = tmp.r;
        colors[vi + 1] = tmp.g;
        colors[vi + 2] = tmp.b;
      }
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshPhongMaterial({
      vertexColors: true,
      specular: 0xe0f2fe,
      shininess: 42,
      flatShading: true,
      transparent: true,
      opacity: 0.86,
    });
    this.pondMesh = new THREE.Mesh(geo, mat);
    this.pondMesh.position.set(0, SEA_Y, 0);
    this.pondMesh.receiveShadow = this.graphicsQuality === 'high';
    this.group.add(this.pondMesh);
  }

  _buildPathsAndPlazas() {
    // Unified into _buildTerrain() 1360x1440 CanvasTexture.
  }

  _buildTallGrassBeds() {
    // Unified into _buildTerrain() 1360x1440 CanvasTexture & chunked tall_grass.glb.
  }

  _getChunkIndex(tx, tz) {
    const cx = Math.min(CHUNK_COLS - 1, Math.max(0, Math.floor(tx / CHUNK_TILE_W)));
    const cz = Math.min(CHUNK_ROWS - 1, Math.max(0, Math.floor(tz / CHUNK_TILE_H)));
    return cz * CHUNK_COLS + cx;
  }

  _emitChunkedBatches(buckets, geo, mat, { castShadow = true, receiveShadow = true, isGrass = false, bakedLocal = null } = {}) {
    const dummy = this._scratchDummy;
    const mat4 = this._scratchMat4;
    for (let ci = 0; ci < buckets.length; ci++) {
      const placements = buckets[ci];
      if (!placements || placements.length === 0) continue;
      const inst = new THREE.InstancedMesh(geo, mat, placements.length);
      inst.userData.defaultCastShadow = castShadow;
      inst.castShadow = castShadow && this.graphicsQuality === 'high';
      inst.receiveShadow = receiveShadow;

      const hasColor = typeof placements[0].color === 'number';
      const tmpCol = hasColor ? new THREE.Color() : null;

      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY || 0, 0);
        if (typeof p.sx === 'number') {
          dummy.scale.set(p.sx, p.sy, p.sz);
        } else {
          dummy.scale.setScalar(p.scale || 1);
        }
        dummy.updateMatrix();
        if (bakedLocal) {
          mat4.multiplyMatrices(dummy.matrix, bakedLocal);
          inst.setMatrixAt(i, mat4);
        } else {
          inst.setMatrixAt(i, dummy.matrix);
        }
        if (tmpCol && typeof p.color === 'number') {
          inst.setColorAt(i, tmpCol.setHex(p.color));
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const radius = Math.hypot((maxX - minX) * 0.5, (maxZ - minZ) * 0.5) + 4;
      inst.userData.chunkBounds = { cx, cz, r: radius };
      inst.computeBoundingSphere?.();
      inst.computeBoundingBox?.();
      this.group.add(inst);
      this.instancedBatches.push(inst);
      if (isGrass) {
        this.grassBatches.push({
          instMesh: inst,
          placements,
          bakedLocal,
          cx,
          cz,
          radius: radius + 24,
        });
      }
    }
  }

  _buildSeaBridges() {
    const deckMat = this._stdMat(0xa16207, { flatShading: true });
    const railMat = this._stdMat(0x713f12, { flatShading: true });
    const pilingMat = this._stdMat(0x5c3721, { flatShading: true });

    const deckGeo = this._boxGeo(TILE_SIZE + 0.02, 0.18, TILE_SIZE + 0.02);
    const curbGeo = this._boxGeo(0.14, 0.16, TILE_SIZE + 0.02);
    const pilingGeo = this._cachedGeo('bridge:tilePiling', () => new THREE.CylinderGeometry(0.14, 0.2, 1.35, 6));

    const deckBuckets = Array.from({ length: 16 }, () => []);
    const curbBuckets = Array.from({ length: 16 }, () => []);
    const pilingBuckets = Array.from({ length: 16 }, () => []);

    for (let tz = 0; tz < POKERED_H; tz++) {
      for (let tx = 0; tx < POKERED_W; tx++) {
        if (getPokeredTile(tx, tz) !== TILE_CODES.BRIDGE) continue;
        const { x, z } = tileToWorld(tx, tz);
        const ci = this._getChunkIndex(tx, tz);
        const deckY = 0.42;

        deckBuckets[ci].push({
          x,
          y: deckY - 0.09,
          z,
          rotY: 0,
          scale: 1,
        });

        const nW = getPokeredTile(tx - 1, tz) === TILE_CODES.WATER;
        const nE = getPokeredTile(tx + 1, tz) === TILE_CODES.WATER;
        const nN = getPokeredTile(tx, tz - 1) === TILE_CODES.WATER;
        const nS = getPokeredTile(tx, tz + 1) === TILE_CODES.WATER;

        if (nW) curbBuckets[ci].push({ x: x - TILE_SIZE * 0.45, y: deckY + 0.06, z, rotY: 0, scale: 1 });
        if (nE) curbBuckets[ci].push({ x: x + TILE_SIZE * 0.45, y: deckY + 0.06, z, rotY: 0, scale: 1 });
        if (nN) curbBuckets[ci].push({ x, y: deckY + 0.06, z: z - TILE_SIZE * 0.45, rotY: Math.PI * 0.5, scale: 1 });
        if (nS) curbBuckets[ci].push({ x, y: deckY + 0.06, z: z + TILE_SIZE * 0.45, rotY: Math.PI * 0.5, scale: 1 });

        if ((nW || nE || nN || nS) && ((tx + tz) % 2 === 0)) {
          const px = nW ? x - TILE_SIZE * 0.36 : nE ? x + TILE_SIZE * 0.36 : x;
          const pz = nN ? z - TILE_SIZE * 0.36 : nS ? z + TILE_SIZE * 0.36 : z;
          pilingBuckets[ci].push({ x: px, y: deckY - 0.65, z: pz, rotY: 0, scale: 1 });
        }
      }
    }

    this._emitChunkedBatches(deckBuckets, deckGeo, deckMat, { castShadow: false, receiveShadow: true });
    this._emitChunkedBatches(curbBuckets, curbGeo, railMat, { castShadow: false, receiveShadow: true });
    this._emitChunkedBatches(pilingBuckets, pilingGeo, pilingMat, { castShadow: false, receiveShadow: false });
  }

  _buildLedges() {
    const buttressGeo = this._cachedGeo('ledge:buttress', () => {
      const g = new THREE.CylinderGeometry(0.15, 0.25, 0.36, 5);
      g.scale(1.0, 1.0, 0.65);
      return g;
    });

    for (const ledge of POKERED_LEDGES) {
      const grp = new THREE.Group();
      const baseY = getEffectiveGroundHeight(ledge.x, ledge.z);
      const mapInfo = typeof ledge.tx === 'number' ? getPokeredMapAt(ledge.tx, ledge.tz) : null;
      const isRock = HIGHLAND_MAP_KEYS.has(mapInfo?.key || '');

      const baseColor = isRock ? 0x334155 : 0x3d2314;
      const bodyColor = isRock ? 0x475569 : 0x6b3e24;
      const strataColor = isRock ? 0x64748b : 0x7c4a2d;
      const lipColor = isRock ? 0x94a3b8 : 0x5c8a3a;
      const trimColor = isRock ? 0xcbd5e1 : 0x84cc16;

      const baseMat = this._stdMat(baseColor, { flatShading: true });
      const bodyMat = this._stdMat(bodyColor, { flatShading: true });
      const strataMat = this._stdMat(strataColor, { flatShading: true });
      const lipMat = this._stdMat(lipColor, { flatShading: true });
      const trimMat = this._stdMat(trimColor, { flatShading: true });

      const w = ledge.halfWidth * 2;

      const step1 = new THREE.Mesh(this._boxGeo(w + 0.16, 0.14, 0.94), baseMat);
      step1.position.set(0, 0.07, 0.04);
      step1.receiveShadow = true;
      grp.add(step1);

      const step2 = new THREE.Mesh(this._boxGeo(w + 0.06, 0.18, 0.78), bodyMat);
      step2.position.set(0, 0.22, 0.0);
      step2.receiveShadow = true;
      grp.add(step2);

      const step3 = new THREE.Mesh(this._boxGeo(w, 0.14, 0.7), strataMat);
      step3.position.set(0, 0.36, -0.02);
      step3.receiveShadow = true;
      grp.add(step3);

      const ribCount = Math.max(2, Math.round(w / 1.4));
      for (let ri = 0; ri < ribCount; ri++) {
        const t = ribCount === 1 ? 0.5 : ri / (ribCount - 1);
        const rx = -w * 0.42 + t * (w * 0.84);
        const rib = new THREE.Mesh(buttressGeo, ri % 2 === 0 ? bodyMat : baseMat);
        const s = 0.86 + ((ri * 37) % 10) * 0.026;
        rib.position.set(rx, 0.2, 0.38);
        rib.scale.set(s, 0.92 + (ri % 3) * 0.08, s);
        rib.receiveShadow = true;
        grp.add(rib);
      }

      const capMesh = new THREE.Mesh(this._boxGeo(w + 0.16, 0.09, 0.9), lipMat);
      capMesh.position.set(0, 0.495, 0.08);
      capMesh.receiveShadow = true;
      grp.add(capMesh);

      const jumpTrim = new THREE.Mesh(this._boxGeo(w + 0.12, 0.04, 0.08), trimMat);
      jumpTrim.position.set(0, 0.46, 0.51);
      grp.add(jumpTrim);

      grp.position.set(ledge.x, baseY - 0.06, ledge.z);
      grp.rotation.y = Math.atan2(ledge.dirX || 0, ledge.dirZ ?? 1);
      this.group.add(grp);
    }
  }

  _buildBoundaryWalls() {
    // World bounds & solid borders are enforced by pokeredWorldGrid + chunked 3D trees/cliffs.
  }

  _buildGateArches() {
    const stoneMat = this._stdMat(0x64748b, { flatShading: true });
    const wallMat = this._stdMat(0xdc2626, { flatShading: true });
    const roofMat = this._stdMat(0x1e293b, { flatShading: true });
    const trimMat = this._stdMat(0xfacc15, { emissive: 0xd97706, emissiveIntensity: 0.35 });

    for (const arch of POKERED_GATE_ARCHES) {
      if (!Array.isArray(arch.tiles) || arch.tiles.length === 0) continue;
      let minTx = Infinity, maxTx = -Infinity, minTz = Infinity, maxTz = -Infinity;
      for (let i = 0; i < arch.tiles.length; i++) {
        const [tx, tz] = arch.tiles[i];
        if (tx < minTx) minTx = tx;
        if (tx > maxTx) maxTx = tx;
        if (tz < minTz) minTz = tz;
        if (tz > maxTz) maxTz = tz;
      }
      const spanX = maxTx - minTx + 1;
      const spanZ = maxTz - minTz + 1;
      const c0 = tileToWorld(minTx, minTz);
      const c1 = tileToWorld(maxTx, maxTz);
      const cx = (c0.x + c1.x) * 0.5;
      const cz = (c0.z + c1.z) * 0.5;
      const baseY = getEffectiveGroundHeight(cx, cz);

      const isNS = spanX <= spanZ;
      const passW = (isNS ? spanX : spanZ) * TILE_SIZE;
      const passLen = Math.min(3.2, (isNS ? spanZ : spanX) * TILE_SIZE * 0.45);
      const pillarOffset = passW * 0.5 + 0.42;

      const grp = new THREE.Group();
      grp.position.set(cx, baseY, cz);
      if (!isNS) grp.rotation.y = Math.PI * 0.5;

      for (const side of [-1, 1]) {
        const plinth = new THREE.Mesh(this._boxGeo(0.75, 0.3, passLen + 0.3), stoneMat);
        plinth.position.set(side * pillarOffset, 0.15, 0);
        grp.add(plinth);

        const pillar = new THREE.Mesh(this._boxGeo(0.62, 2.5, passLen), wallMat);
        pillar.position.set(side * pillarOffset, 1.55, 0);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        grp.add(pillar);
      }

      const lintel = new THREE.Mesh(this._boxGeo(passW + 1.5, 0.48, passLen + 0.25), stoneMat);
      lintel.position.set(0, 2.95, 0);
      lintel.castShadow = true;
      grp.add(lintel);

      const roof = new THREE.Mesh(this._boxGeo(passW + 1.85, 0.38, passLen + 0.55), roofMat);
      roof.position.set(0, 3.36, 0);
      roof.castShadow = true;
      grp.add(roof);

      const crest = new THREE.Mesh(this._boxGeo(1.1, 0.22, passLen + 0.32), trimMat);
      crest.position.set(0, 2.96, 0);
      grp.add(crest);

      this.group.add(grp);
    }
  }

  _buildCaveEntrance(lm) {
    const grp = new THREE.Group();
    const baseY = getEffectiveGroundHeight(lm.x, lm.z) - 0.06;
    grp.position.set(lm.x, baseY, lm.z);

    const isIce = lm.id.includes('seafoam');
    const isCrystal = lm.id.includes('cerulean_cave');
    const isEarth = lm.id.includes('diglett');

    const rockDarkMat = this._stdMat(
      isIce ? 0x475569 : isCrystal ? 0x3b0764 : isEarth ? 0x5c3721 : 0x334155,
      { flatShading: true }
    );
    const rockMidMat = this._stdMat(
      isIce ? 0x94a3b8 : isCrystal ? 0x6d28d9 : isEarth ? 0x854d0e : 0x57534e,
      { flatShading: true }
    );
    const rockTopMat = this._stdMat(
      isIce ? 0xe0f2fe : isCrystal ? 0xa855f7 : isEarth ? 0xa16207 : 0x78716c,
      { flatShading: true }
    );
    const voidMat = this._stdMat(0x090d16);
    const torchMat = this._stdMat(0xfef08a, {
      emissive: isIce ? 0x38bdf8 : isCrystal ? 0xc084fc : 0xf59e0b,
      emissiveIntensity: 0.9,
    });
    const postMat = this._stdMat(0x451a03, { flatShading: true });

    // Compact craggy cave entrance fitted cleanly behind its DOOR tile
    const base = new THREE.Mesh(this._boxGeo(3.0, 1.25, 2.2), rockDarkMat);
    base.position.y = 0.625;
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    const mid = new THREE.Mesh(this._boxGeo(2.5, 1.0, 1.9), rockMidMat);
    mid.position.set(0, 1.65, -0.05);
    mid.castShadow = true;
    mid.receiveShadow = true;
    grp.add(mid);

    const peak = new THREE.Mesh(this._boxGeo(1.7, 0.62, 1.4), rockTopMat);
    peak.position.set(0, 2.38, -0.1);
    peak.castShadow = true;
    grp.add(peak);

    for (const sx of [-1, 1]) {
      const boulder = new THREE.Mesh(this._boxGeo(0.72, 1.65, 2.0), rockMidMat);
      boulder.position.set(sx * 1.05, 0.82, 0.08);
      boulder.castShadow = true;
      grp.add(boulder);

      const post = new THREE.Mesh(this._boxGeo(0.14, 1.05, 0.14), postMat);
      post.position.set(sx * 0.85, 0.52, 1.12);
      grp.add(post);

      const lantern = new THREE.Mesh(this._boxGeo(0.2, 0.2, 0.2), torchMat);
      lantern.position.set(sx * 0.85, 1.1, 1.12);
      grp.add(lantern);
    }

    const archLint = new THREE.Mesh(this._boxGeo(1.6, 0.34, 0.42), rockDarkMat);
    archLint.position.set(0, 1.54, 0.98);
    grp.add(archLint);

    const caveVoid = new THREE.Mesh(this._boxGeo(1.22, 1.38, 0.36), voidMat);
    caveVoid.position.set(0, 0.69, 0.96);
    grp.add(caveVoid);

    this.group.add(grp);
  }

  _buildUndergroundPortal(lm) {
    const grp = new THREE.Group();
    const baseY = getEffectiveGroundHeight(lm.x, lm.z) - 0.04;
    grp.position.set(lm.x, baseY, lm.z);

    const brickMat = this._stdMat(0xb91c1c, { flatShading: true });
    const trimMat = this._stdMat(0x94a3b8, { flatShading: true });
    const roofMat = this._stdMat(0x166534, { flatShading: true });
    const stepMat = this._stdMat(0x475569, { flatShading: true });
    const darkMat = this._stdMat(0x0f172a);
    const signGlow = this._stdMat(0xfef08a, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.8,
    });

    const plinth = new THREE.Mesh(this._boxGeo(2.8, 0.2, 2.3), trimMat);
    plinth.position.y = 0.1;
    plinth.receiveShadow = true;
    grp.add(plinth);

    const walls = new THREE.Mesh(this._boxGeo(2.6, 1.85, 2.1), brickMat);
    walls.position.y = 1.12;
    walls.castShadow = true;
    walls.receiveShadow = true;
    grp.add(walls);

    const roof = new THREE.Mesh(this._boxGeo(2.95, 0.32, 2.45), roofMat);
    roof.position.y = 2.18;
    roof.castShadow = true;
    grp.add(roof);

    const headerSign = new THREE.Mesh(this._boxGeo(1.35, 0.26, 0.1), signGlow);
    headerSign.position.set(0, 1.88, 1.08);
    grp.add(headerSign);

    const recess = new THREE.Mesh(this._boxGeo(1.1, 1.38, 0.18), darkMat);
    recess.position.set(0, 0.88, 1.02);
    grp.add(recess);

    for (let si = 0; si < 3; si++) {
      const st = new THREE.Mesh(this._boxGeo(1.02, 0.1, 0.22), stepMat);
      st.position.set(0, 0.2 - si * 0.04, 1.16 - si * 0.14);
      grp.add(st);
    }

    this.group.add(grp);
  }

  _buildSSAnneShip(x, z) {
    // Stylized 3D S.S. Anne Cruise Ship moored in water south of Vermilion Dock pier
    const shipGrp = new THREE.Group();
    shipGrp.position.set(x, SEA_Y + 0.15, z + 3.2);

    const hullNavy = this._stdMat(0x1e3a8a, { flatShading: true });
    const hullRed = this._stdMat(0xb91c1c, { flatShading: true });
    const cabinWhite = this._stdMat(0xf8fafc, { flatShading: true });
    const deckWood = this._stdMat(0xd97706, { flatShading: true });
    const stackYellow = this._stdMat(0xfacc15);
    const darkTrim = this._stdMat(0x0f172a);
    const portholeGlow = this._stdMat(0xfef08a, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
    });

    const lowerHull = new THREE.Mesh(this._boxGeo(12.2, 0.85, 3.8), hullRed);
    lowerHull.position.y = 0.25;
    lowerHull.castShadow = true;
    shipGrp.add(lowerHull);

    const upperHull = new THREE.Mesh(this._boxGeo(12.6, 1.25, 4.1), hullNavy);
    upperHull.position.y = 1.28;
    upperHull.castShadow = true;
    upperHull.receiveShadow = true;
    shipGrp.add(upperHull);

    for (const sx of [-1, 1]) {
      const prow = new THREE.Mesh(this._boxGeo(1.7, 1.85, 2.7), hullNavy);
      prow.position.set(sx * 6.8, 1.05, 0);
      prow.castShadow = true;
      shipGrp.add(prow);
    }

    const promDeck = new THREE.Mesh(this._boxGeo(12.2, 0.14, 4.0), deckWood);
    promDeck.position.y = 1.96;
    promDeck.receiveShadow = true;
    shipGrp.add(promDeck);

    const cabin1 = new THREE.Mesh(this._boxGeo(8.8, 1.35, 3.1), cabinWhite);
    cabin1.position.y = 2.68;
    cabin1.castShadow = true;
    shipGrp.add(cabin1);

    const cabin2 = new THREE.Mesh(this._boxGeo(5.8, 1.05, 2.4), cabinWhite);
    cabin2.position.y = 3.88;
    cabin2.castShadow = true;
    shipGrp.add(cabin2);

    const bridge = new THREE.Mesh(this._boxGeo(2.4, 0.85, 2.7), hullNavy);
    bridge.position.set(-1.6, 4.75, 0);
    bridge.castShadow = true;
    shipGrp.add(bridge);

    const stackGeo = this._cachedGeo('ssanne:stack', () => new THREE.CylinderGeometry(0.42, 0.48, 1.65, 10));
    const bandGeo = this._cachedGeo('ssanne:stackBand', () => new THREE.CylinderGeometry(0.45, 0.46, 0.36, 10));
    for (const fx of [0.8, 2.4]) {
      const stack = new THREE.Mesh(stackGeo, hullRed);
      stack.position.set(fx, 5.1, 0);
      stack.castShadow = true;
      shipGrp.add(stack);

      const band = new THREE.Mesh(bandGeo, stackYellow);
      band.position.set(fx, 5.3, 0);
      shipGrp.add(band);

      const rim = new THREE.Mesh(bandGeo, darkTrim);
      rim.position.set(fx, 5.76, 0);
      shipGrp.add(rim);
    }

    for (const sz of [-2.06, 2.06]) {
      for (let pi = -4; pi <= 4; pi++) {
        const port = new THREE.Mesh(this._boxGeo(0.36, 0.32, 0.08), portholeGlow);
        port.position.set(pi * 1.15, 1.38, sz);
        shipGrp.add(port);
      }
    }

    const gangplank = new THREE.Mesh(this._boxGeo(1.3, 0.12, 2.1), deckWood);
    gangplank.position.set(0, 1.18, -2.55);
    gangplank.rotation.x = 0.38;
    shipGrp.add(gangplank);

    this.group.add(shipGrp);
    this.obstacles.push({ x, z: z + 3.2, hw: 6.2, hd: 2.0 });
  }

  _buildCutBushes() {
    const trunkMat = this._stdMat(0x451a03, { flatShading: true });
    const bushDarkMat = this._stdMat(0x14532d, { flatShading: true });
    const bushMidMat = this._stdMat(0x166534, { flatShading: true });
    const thornMat = this._stdMat(0x84cc16, {
      emissive: 0x3f6212,
      emissiveIntensity: 0.25,
      flatShading: true,
    });

    const crownGeo = this._cachedGeo('cutbush:crown', () => new THREE.DodecahedronGeometry(0.54, 0));
    const thornGeo = this._cachedGeo('cutbush:thorn', () => new THREE.ConeGeometry(0.09, 0.32, 4));
    const trunkGeo = this._cachedGeo('cutbush:trunk', () => new THREE.CylinderGeometry(0.15, 0.2, 0.48, 6));

    for (const b of ACTIVE_CUT_BUSHES) {
      const grp = new THREE.Group();
      const baseY = getEffectiveGroundHeight(b.x, b.z);
      grp.position.set(b.x, baseY, b.z);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.24;
      trunk.castShadow = true;
      grp.add(trunk);

      const mainCrown = new THREE.Mesh(crownGeo, bushDarkMat);
      mainCrown.position.y = 0.76;
      mainCrown.scale.set(1.1, 0.94, 1.1);
      mainCrown.castShadow = true;
      mainCrown.receiveShadow = true;
      grp.add(mainCrown);

      const upperCrown = new THREE.Mesh(crownGeo, bushMidMat);
      upperCrown.position.set(0.08, 1.05, -0.04);
      upperCrown.scale.set(0.7, 0.68, 0.7);
      upperCrown.castShadow = true;
      grp.add(upperCrown);

      for (let ti = 0; ti < 6; ti++) {
        const ang = (ti / 6) * Math.PI * 2;
        const thorn = new THREE.Mesh(thornGeo, thornMat);
        thorn.position.set(Math.cos(ang) * 0.52, 0.76, Math.sin(ang) * 0.52);
        thorn.rotation.z = -Math.cos(ang) * 0.95;
        thorn.rotation.x = Math.sin(ang) * 0.95;
        grp.add(thorn);
      }

      const cleared = this.cutBushesCleared.has(b.id);
      grp.visible = !cleared;
      this.group.add(grp);

      this.cutBushEntities.push({
        id: b.id,
        data: b,
        x: b.x,
        z: b.z,
        mesh: grp,
        cleared,
      });
    }
  }

  async _buildWorldGates() {
    const postMat = this._stdMat(0xdc2626, { flatShading: true });
    const barMat = this._stdMat(0xfef2f2, { flatShading: true });
    const capMat = this._stdMat(0xfacc15, {
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
    });

    const storyList =
      Array.isArray(STORY_NPCS) && STORY_NPCS.length > 0
        ? STORY_NPCS
        : Array.isArray(trainersMod.STORY_NPCS)
        ? trainersMod.STORY_NPCS
        : [];

    for (const gate of ACTIVE_WORLD_GATES) {
      if (gate.id === 'gate_pallet_north') {
        this.obstacles.push({
          x: gate.x,
          z: gate.z,
          hw: 2.2,
          hd: 0.8,
          isActive: () => !this.hasStarter,
        });
        continue;
      }

      const grp = new THREE.Group();
      const gy = getEffectiveGroundHeight(gate.x, gate.z);
      grp.position.set(gate.x, gy, gate.z);

      const isEastWestRoad = gate.orientation
        ? gate.orientation === 'ew'
        : gate.id === 'gate_pewter_east' ||
          gate.id === 'gate_saffron_w' ||
          gate.id === 'gate_saffron_e' ||
          gate.id === 'gate_cerulean_cave';
      const rotY = isEastWestRoad ? Math.PI * 0.5 : 0;

      const barrierGrp = new THREE.Group();
      barrierGrp.rotation.y = rotY;
      for (const sx of [-1.25, 1.25]) {
        const post = new THREE.Mesh(this._boxGeo(0.22, 1.15, 0.22), postMat);
        post.position.set(sx, 0.575, 0);
        barrierGrp.add(post);

        const cap = new THREE.Mesh(this._boxGeo(0.28, 0.14, 0.28), capMat);
        cap.position.set(sx, 1.2, 0);
        barrierGrp.add(cap);
      }
      const crossBar = new THREE.Mesh(this._boxGeo(2.6, 0.16, 0.12), barMat);
      crossBar.position.set(0, 0.85, 0);
      barrierGrp.add(crossBar);
      grp.add(barrierGrp);

      const hasNearbyStoryGuard = storyList.some(
        (sn) => !sn.interiorId && Math.hypot((sn.x ?? 0) - gate.x, (sn.z ?? 0) - gate.z) < 1.8
      );
      let guardInst = null;
      if (!hasNearbyStoryGuard) {
        guardInst = await instantiateModel('/models/npcs/trainer_scout.glb', {
          targetHeight: 1.58,
          fallbackColor: 0x3b82f6,
        });
        guardInst.root.position.set(0, 0, 0.45);
        guardInst.root.rotation.y = rotY;
        guardInst.play('Idle');
        grp.add(guardInst.root);
      }

      const blocked = this._isWorldGateBlocked(gate);
      grp.visible = blocked;
      this.group.add(grp);

      this.worldGateEntities.push({
        id: gate.id,
        data: gate,
        x: gate.x,
        z: gate.z,
        group: grp,
        guardInst,
        blocked,
      });

      if (gate.id === 'gate_cerulean_cave') {
        this.obstacles.push({
          x: gate.x,
          z: gate.z,
          hw: 1.1,
          hd: 1.2,
          isActive: () => this._isWorldGateBlocked(gate),
        });
      } else if (isEastWestRoad) {
        this.obstacles.push({
          x: gate.x,
          z: gate.z,
          hw: 0.75,
          hd: gate.radius || 2.1,
          isActive: () => this._isWorldGateBlocked(gate),
        });
      } else {
        this.obstacles.push({
          x: gate.x,
          z: gate.z,
          hw: gate.radius || 2.1,
          hd: 0.75,
          isActive: () => this._isWorldGateBlocked(gate),
        });
      }
    }
  }

  async _populateBuildingsAndLandmarks() {
    const gymColors = {
      pewter_gym: { roof: 0x78716c, trim: 0xd6d3d1 },
      cerulean_gym: { roof: 0x0284c7, trim: 0xbae6fd },
      vermilion_gym: { roof: 0xeab308, trim: 0x1e293b },
      celadon_gym: { roof: 0x16a34a, trim: 0xbbf7d0 },
      fuchsia_gym: { roof: 0x7e22ce, trim: 0xe9d5ff },
      saffron_gym: { roof: 0xdb2777, trim: 0xfbcfe8 },
      cinnabar_gym: { roof: 0xdc2626, trim: 0xfde047 },
      viridian_gym: { roof: 0xb45309, trim: 0xfef08a },
    };

    const houseColors = {
      pallet_house: { wall: 0xf8fafc, roof: 0xdc2626 },
      pallet_rival: { wall: 0xfef3c7, roof: 0x2563eb },
      route2_aide_house: { wall: 0xf1f5f9, roof: 0x0284c7 },
      bills_cottage: { wall: 0xfefce8, roof: 0x0d9488 },
      route5_daycare: { wall: 0xfff1f2, roof: 0xe11d48 },
      vermilion_fan_club: { wall: 0xfef3c7, roof: 0xd97706 },
      celadon_mansion: { wall: 0xf1f5f9, roof: 0x0f766e, wallHeight: 3.2 },
      route16_fly_house: { wall: 0xf8fafc, roof: 0x7c3aed },
      fuji_house: { wall: 0xf5f3ff, roof: 0x6d28d9 },
      warden_house: { wall: 0xfef9c3, roof: 0x65a30d },
      safari_secret_house: { wall: 0xecfdf5, roof: 0x15803d },
    };

    const coveredBuilding = new Uint8Array(POKERED_W * POKERED_H);
    const claimBuildingFootprint = (lm, maxTilesW = 4, maxTilesD = 3) => {
      const door = lm.doorId ? this.doors.find((d) => d.doorId === lm.doorId) : null;
      const refX = door ? door.x : lm.x;
      const refZ = door ? door.z : lm.z;
      const { tx: rtx, tz: rtz } = worldToTile(refX, refZ);

      let atx = -1;
      let atz = -1;
      const candidates = door
        ? [[rtx, rtz - 1], [rtx, rtz + 1], [rtx - 1, rtz], [rtx + 1, rtz]]
        : [[rtx, rtz], [rtx, rtz - 1], [rtx, rtz + 1], [rtx - 1, rtz], [rtx + 1, rtz]];
      for (const [cx, cz] of candidates) {
        if (
          cx >= 0 && cx < POKERED_W && cz >= 0 && cz < POKERED_H &&
          getPokeredTile(cx, cz) === TILE_CODES.BUILDING &&
          !coveredBuilding[cz * POKERED_W + cx]
        ) {
          atx = cx;
          atz = cz;
          break;
        }
      }
      if (atx < 0) return null;

      let minTx = atx;
      let maxTx = atx;
      while (maxTx - minTx + 1 < maxTilesW) {
        let expanded = false;
        if (
          minTx - 1 >= 0 &&
          getPokeredTile(minTx - 1, atz) === TILE_CODES.BUILDING &&
          !coveredBuilding[atz * POKERED_W + (minTx - 1)]
        ) {
          minTx--;
          expanded = true;
        }
        if (
          maxTx - minTx + 1 < maxTilesW &&
          maxTx + 1 < POKERED_W &&
          getPokeredTile(maxTx + 1, atz) === TILE_CODES.BUILDING &&
          !coveredBuilding[atz * POKERED_W + (maxTx + 1)]
        ) {
          maxTx++;
          expanded = true;
        }
        if (!expanded) break;
      }

      const rowAllFree = (tz) => {
        if (tz < 0 || tz >= POKERED_H) return false;
        for (let tx = minTx; tx <= maxTx; tx++) {
          if (getPokeredTile(tx, tz) !== TILE_CODES.BUILDING || coveredBuilding[tz * POKERED_W + tx]) {
            return false;
          }
        }
        return true;
      };

      let minTz = atz;
      let maxTz = atz;
      const expandNorthFirst = !door || atz <= rtz;
      while (maxTz - minTz + 1 < maxTilesD) {
        let expanded = false;
        if (expandNorthFirst && rowAllFree(minTz - 1)) {
          minTz--;
          expanded = true;
        } else if (!expandNorthFirst && rowAllFree(maxTz + 1)) {
          maxTz++;
          expanded = true;
        } else if (rowAllFree(minTz - 1)) {
          minTz--;
          expanded = true;
        } else if (rowAllFree(maxTz + 1)) {
          maxTz++;
          expanded = true;
        }
        if (!expanded) break;
      }

      for (let tz = minTz; tz <= maxTz; tz++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          coveredBuilding[tz * POKERED_W + tx] = 1;
        }
      }

      const c0 = tileToWorld(minTx, minTz);
      const c1 = tileToWorld(maxTx, maxTz);
      return {
        cx: (c0.x + c1.x) * 0.5,
        cz: (c0.z + c1.z) * 0.5,
        w: (maxTx - minTx + 1) * TILE_SIZE - 0.14,
        d: (maxTz - minTz + 1) * TILE_SIZE - 0.14,
      };
    };

    const placeFittedGlb = async (url, lm, foot, targetHeight, fallbackColor) => {
      const entry = await preloadModel(url);
      const inst = await instantiateModel(url, { targetHeight, fallbackColor });
      const px = foot ? foot.cx : lm.x;
      const pz = foot ? foot.cz : lm.z;
      if (foot && entry && !entry.isFallback && entry.rawSize) {
        const s = entry.rawSize.y > 1e-4 ? targetHeight / entry.rawSize.y : 1;
        const curW = entry.rawSize.x * s;
        const curD = entry.rawSize.z * s;
        const sx = curW > foot.w ? foot.w / curW : 1;
        const sz = curD > foot.d ? foot.d / curD : 1;
        inst.root.scale.set(sx, 1, sz);
      }
      inst.root.position.set(px, getEffectiveGroundHeight(px, pz) - 0.04, pz);
      this.group.add(inst.root);
      this.props.push(inst);
    };

    for (const lm of this.landmarks) {
      if (lm.kind === 'center') {
        const foot = claimBuildingFootprint(lm, 4, 3);
        await placeFittedGlb('/models/props/joecenter.glb', lm, foot, 4.2, 0xf43f5e);
      } else if (lm.kind === 'mart') {
        const maxW = lm.id === 'celadon_dept' ? 6 : 4;
        const foot = claimBuildingFootprint(lm, maxW, 3);
        await placeFittedGlb(
          '/models/props/joemart.glb',
          lm,
          foot,
          lm.id === 'celadon_dept' ? 5.0 : 4.0,
          0x3b82f6
        );
      } else if (lm.kind === 'gym') {
        const foot = claimBuildingFootprint(lm, 6, 3);
        const g = gymColors[lm.id] || { roof: 0x0284c7, trim: 0xbae6fd };
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 4.2,
          depth: foot ? foot.d : 3.2,
          wallHeight: 2.5,
          roofHeight: 1.4,
          wallColor: 0xf1f5f9,
          roofColor: g.roof,
          trimColor: g.trim,
          doorColor: 0x1e293b,
          style: 'gym',
          skipObstacle: true,
        });
      } else if (lm.kind === 'house') {
        const foot = claimBuildingFootprint(lm, 4, 3);
        const hc = houseColors[lm.id] || { wall: 0xf8fafc, roof: 0xdc2626 };
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 3.8,
          depth: foot ? foot.d : 2.8,
          wallHeight: hc.wallHeight || 2.25,
          roofHeight: 1.35,
          wallColor: hc.wall,
          roofColor: hc.roof,
          trimColor: 0x1e293b,
          doorColor: 0x7c2d12,
          style: 'house',
          skipObstacle: true,
        });
      } else if (lm.kind === 'lab') {
        if (lm.id === 'prof_lab') {
          const foot = claimBuildingFootprint(lm, 6, 3);
          await placeFittedGlb('/models/props/lab_building.glb', lm, foot, 4.6, 0xe2e8f0);
        } else if (lm.id === 'silph_co') {
          const foot = claimBuildingFootprint(lm, 6, 4);
          this._buildStylizedBuilding({
            x: foot ? foot.cx : lm.x,
            z: foot ? foot.cz : lm.z,
            width: foot ? foot.w : 5.0,
            depth: foot ? foot.d : 3.6,
            wallHeight: 5.2,
            roofHeight: 1.4,
            wallColor: 0xe2e8f0,
            roofColor: 0x0284c7,
            trimColor: 0x0f172a,
            doorColor: 0x1e293b,
            hasNeonBand: true,
            style: 'hq',
            skipObstacle: true,
          });
        } else if (lm.id === 'pokemon_mansion') {
          const foot = claimBuildingFootprint(lm, 6, 4);
          this._buildStylizedBuilding({
            x: foot ? foot.cx : lm.x,
            z: foot ? foot.cz : lm.z,
            width: foot ? foot.w : 4.6,
            depth: foot ? foot.d : 3.6,
            wallHeight: 2.9,
            roofHeight: 1.4,
            wallColor: 0x9ca3af,
            roofColor: 0x7f1d1d,
            trimColor: 0x451a03,
            doorColor: 0x292524,
            style: 'mansion',
            skipObstacle: true,
          });
        } else if (lm.id === 'power_plant') {
          const foot = claimBuildingFootprint(lm, 6, 3);
          this._buildStylizedBuilding({
            x: foot ? foot.cx : lm.x,
            z: foot ? foot.cz : lm.z,
            width: foot ? foot.w : 4.5,
            depth: foot ? foot.d : 3.4,
            wallHeight: 3.0,
            roofHeight: 1.2,
            wallColor: 0x94a3b8,
            roofColor: 0xeab308,
            trimColor: 0x1e293b,
            doorColor: 0x0f172a,
            hasNeonBand: true,
            style: 'hq',
            skipObstacle: true,
          });
        } else {
          const foot = claimBuildingFootprint(lm, 4, 3);
          this._buildStylizedBuilding({
            x: foot ? foot.cx : lm.x,
            z: foot ? foot.cz : lm.z,
            width: foot ? foot.w : 4.0,
            depth: foot ? foot.d : 3.2,
            wallHeight: 2.5,
            roofHeight: 1.2,
            wallColor: 0xe0f2fe,
            roofColor: 0x0369a1,
            trimColor: 0x0f172a,
            doorColor: 0x1e293b,
            hasNeonBand: true,
            style: 'house',
            skipObstacle: true,
          });
        }
      } else if (lm.kind === 'museum') {
        const foot = claimBuildingFootprint(lm, 8, 4);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 5.4,
          depth: foot ? foot.d : 3.6,
          wallHeight: 2.8,
          roofHeight: 1.4,
          wallColor: 0xe7e5e4,
          roofColor: 0x57534e,
          trimColor: 0x292524,
          doorColor: 0x44403c,
          style: 'mansion',
          skipObstacle: true,
        });
      } else if (lm.kind === 'shop') {
        const foot = claimBuildingFootprint(lm, 4, 3);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 3.8,
          depth: foot ? foot.d : 3.0,
          wallHeight: 2.4,
          roofHeight: 1.2,
          wallColor: 0xf8fafc,
          roofColor: 0x0ea5e9,
          trimColor: 0xef4444,
          doorColor: 0x1e293b,
          hasNeonBand: true,
          style: 'arcade',
          skipObstacle: true,
        });
      } else if (lm.kind === 'corner') {
        const foot = claimBuildingFootprint(lm, 4, 3);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 3.8,
          depth: foot ? foot.d : 3.0,
          wallHeight: 2.55,
          roofHeight: 1.35,
          wallColor: 0xfff1f2,
          roofColor: 0xb91c1c,
          trimColor: 0xfacc15,
          doorColor: 0x312e81,
          hasNeonBand: true,
          style: 'arcade',
          skipObstacle: true,
        });
      } else if (lm.kind === 'dojo') {
        const foot = claimBuildingFootprint(lm, 4, 3);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 4.0,
          depth: foot ? foot.d : 3.0,
          wallHeight: 2.45,
          roofHeight: 1.4,
          wallColor: 0xfef3c7,
          roofColor: 0x991b1b,
          trimColor: 0x451a03,
          doorColor: 0x7c2d12,
          style: 'house',
          skipObstacle: true,
        });
      } else if (lm.kind === 'tower') {
        const foot = claimBuildingFootprint(lm, 4, 4);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 4.2,
          depth: foot ? foot.d : 4.0,
          wallHeight: 4.8,
          roofHeight: 2.0,
          wallColor: 0xede9fe,
          roofColor: 0x6d28d9,
          trimColor: 0x3b0764,
          doorColor: 0x4c1d95,
          style: 'tower',
          skipObstacle: true,
        });
      } else if (lm.kind === 'summit') {
        const foot = claimBuildingFootprint(lm, 8, 4);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 5.8,
          depth: foot ? foot.d : 4.2,
          wallHeight: 3.5,
          roofHeight: 2.1,
          wallColor: 0xe2e8f0,
          roofColor: 0x4f46e5,
          trimColor: 0xfacc15,
          doorColor: 0x1e1b4b,
          hasNeonBand: true,
          style: 'league',
          skipObstacle: true,
        });
      } else if (lm.kind === 'cave') {
        this._buildCaveEntrance(lm);
      } else if (lm.kind === 'underground') {
        const foot = claimBuildingFootprint(lm, 4, 3);
        this._buildUndergroundPortal(foot ? { ...lm, x: foot.cx, z: foot.cz } : lm);
      } else if (lm.kind === 'ship') {
        this._buildSSAnneShip(lm.x, lm.z);
      }
    }

    // Remaining uncovered TILE_BUILDING footprints rendered cleanly per 4x4 chunk
    const unitBoxGeo = this._cachedGeo('bldg:unitBox', () => {
      const g = new THREE.BoxGeometry(1, 1, 1);
      g.translate(0, 0.5, 0);
      return g;
    });
    const plinthBuckets = Array.from({ length: 16 }, () => []);
    const wallBuckets = Array.from({ length: 16 }, () => []);
    const roofBuckets = Array.from({ length: 16 }, () => []);
    const townWallPalette = [0xf8fafc, 0xfef3c7, 0xf1f5f9, 0xe2e8f0];
    const townRoofPalette = [0xdc2626, 0x2563eb, 0x0d9488, 0x475569, 0xb45309];

    for (let tz = 0; tz < POKERED_H; tz++) {
      for (let tx = 0; tx < POKERED_W; tx++) {
        const idx = tz * POKERED_W + tx;
        if (getPokeredTile(tx, tz) !== TILE_CODES.BUILDING || coveredBuilding[idx]) continue;

        let maxX = tx;
        while (
          maxX + 1 < POKERED_W &&
          maxX - tx + 1 < 6 &&
          getPokeredTile(maxX + 1, tz) === TILE_CODES.BUILDING &&
          !coveredBuilding[tz * POKERED_W + (maxX + 1)]
        ) {
          maxX++;
        }
        let maxZ = tz;
        while (maxZ + 1 < POKERED_H && maxZ - tz + 1 < 4) {
          let ok = true;
          for (let cx = tx; cx <= maxX; cx++) {
            const nidx = (maxZ + 1) * POKERED_W + cx;
            if (getPokeredTile(cx, maxZ + 1) !== TILE_CODES.BUILDING || coveredBuilding[nidx]) {
              ok = false;
              break;
            }
          }
          if (!ok) break;
          maxZ++;
        }

        for (let bz = tz; bz <= maxZ; bz++) {
          for (let bx = tx; bx <= maxX; bx++) {
            coveredBuilding[bz * POKERED_W + bx] = 1;
          }
        }

        const c0 = tileToWorld(tx, tz);
        const c1 = tileToWorld(maxX, maxZ);
        const cx = (c0.x + c1.x) * 0.5;
        const cz = (c0.z + c1.z) * 0.5;
        const w = (maxX - tx + 1) * TILE_SIZE - 0.12;
        const d = (maxZ - tz + 1) * TILE_SIZE - 0.12;
        const baseY = getEffectiveGroundHeight(cx, cz) - 0.04;
        const tilesW = maxX - tx + 1;
        const tilesD = maxZ - tz + 1;
        const wallH = tilesW >= 3 && tilesD >= 2 ? 2.15 : 1.45;
        const ci = this._getChunkIndex(tx, tz);
        const seed = tx * 13 + tz * 7;

        plinthBuckets[ci].push({ x: cx, y: baseY, z: cz, sx: w + 0.08, sy: 0.22, sz: d + 0.08 });
        wallBuckets[ci].push({
          x: cx,
          y: baseY + 0.22,
          z: cz,
          sx: w,
          sy: wallH,
          sz: d,
          color: townWallPalette[seed % townWallPalette.length],
        });
        roofBuckets[ci].push({
          x: cx,
          y: baseY + 0.22 + wallH,
          z: cz,
          sx: w + 0.16,
          sy: tilesD >= 2 ? 0.52 : 0.28,
          sz: d + 0.16,
          color: townRoofPalette[seed % townRoofPalette.length],
        });
      }
    }

    this._emitChunkedBatches(plinthBuckets, unitBoxGeo, this._stdMat(0x64748b, { flatShading: true }), {
      castShadow: false,
      receiveShadow: true,
    });
    this._emitChunkedBatches(wallBuckets, unitBoxGeo, this._stdMat(0xffffff, { flatShading: true }), {
      castShadow: true,
      receiveShadow: true,
    });
    this._emitChunkedBatches(roofBuckets, unitBoxGeo, this._stdMat(0xffffff, { flatShading: true }), {
      castShadow: true,
      receiveShadow: true,
    });

    // Red Welcome Door Mats
    this._buildDoorMats();

    // Route Signs
    const signList =
      MAP_ALIGNED && Array.isArray(ROUTE_SIGNS) && ROUTE_SIGNS.length > 0
        ? ROUTE_SIGNS
        : [
            { id: 'sign_pallet', title: 'Pallet Town', x: -153.3, z: 87.5, rotY: 0, lines: ['PALLET TOWN: Shades of your journey await!'] },
            { id: 'sign_viridian', title: 'Viridian City', x: -153.3, z: 10.5, rotY: 0, lines: ['VIRIDIAN CITY: The Eternally Green Paradise.'] },
            { id: 'sign_pewter', title: 'Pewter City', x: -154.7, z: -151.9, rotY: 0, lines: ['PEWTER CITY: A Stone Gray City! Pewter Gym ahead.'] },
            { id: 'sign_cerulean', title: 'Cerulean City', x: 95.9, z: -175.7, rotY: 0, lines: ['CERULEAN CITY: A Mysterious, Blue Aura Surrounds It!'] },
            { id: 'sign_indigo', title: 'Indigo Plateau', x: -224.7, z: -227.5, rotY: 0, lines: ['INDIGO PLATEAU: The Ultimate Goal of Trainers!'] },
          ];
    for (const s of signList) {
      const x = s.x ?? s.pos?.x ?? 0;
      const z = s.z ?? s.pos?.z ?? 0;
      const { tx, tz } = worldToTile(x, z);
      if (!getPokeredMapAt(tx, tz)) continue;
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
      this.obstacles.push({ x, z, radius: 0.4 });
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
      const mat = new THREE.MeshLambertMaterial({
        color: fallbackColor,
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

  async _addChunkedInstancedProp(
    url,
    buckets,
    { targetHeight = 1.0, castShadow = true, receiveShadow = true, fallbackColor = 0x64748b, isGrass = false } = {}
  ) {
    const totalCount = buckets.reduce((acc, b) => acc + (b ? b.length : 0), 0);
    if (totalCount === 0) return;

    const entry = await preloadModel(url);
    if (entry.isFallback || !entry.gltf) {
      const geo = new THREE.ConeGeometry(targetHeight * 0.3, targetHeight, 6);
      geo.translate(0, targetHeight * 0.5, 0);
      const mat = new THREE.MeshLambertMaterial({
        color: fallbackColor,
        flatShading: true,
      });
      this._emitChunkedBatches(buckets, geo, mat, {
        castShadow,
        receiveShadow,
        isGrass,
      });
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
      this._emitChunkedBatches(buckets, cm.geometry, cm.material, {
        castShadow,
        receiveShadow,
        isGrass,
        bakedLocal: cm.bakedLocal,
      });
    }
  }

  _addDetailedWindow(
    grp,
    {
      x,
      y,
      z,
      rotY = 0,
      w = 0.76,
      h = 0.72,
      frameMat,
      glassMat,
      sillMat,
      shutterMat = null,
      awningMat = null,
      hasFlowerBox = false,
      isArched = false,
    }
  ) {
    const winGrp = new THREE.Group();
    winGrp.position.set(x, y, z);
    winGrp.rotation.y = rotY;

    const frame = new THREE.Mesh(this._boxGeo(w + 0.14, h + 0.14, 0.07), frameMat);
    winGrp.add(frame);

    const sill = new THREE.Mesh(this._boxGeo(w + 0.24, 0.065, 0.14), sillMat);
    sill.position.set(0, -(h * 0.5 + 0.055), 0.03);
    winGrp.add(sill);

    const glass = new THREE.Mesh(this._boxGeo(w, h, 0.04), glassMat);
    glass.position.set(0, 0, 0.02);
    winGrp.add(glass);

    // Muntins (crossbars)
    const vBar = new THREE.Mesh(this._boxGeo(0.042, h + 0.02, 0.06), frameMat);
    vBar.position.set(0, 0, 0.025);
    winGrp.add(vBar);

    const hBar = new THREE.Mesh(this._boxGeo(w + 0.02, 0.042, 0.06), frameMat);
    hBar.position.set(0, h * 0.06, 0.025);
    winGrp.add(hBar);

    if (isArched) {
      const r = w * 0.5;
      const archFrameGeo = this._cachedGeo(`archFrame:${r.toFixed(2)}`, () => {
        const s = new THREE.Shape();
        s.absarc(0, 0, r + 0.07, 0, Math.PI, false);
        s.closePath();
        return new THREE.ExtrudeGeometry(s, { depth: 0.065, bevelEnabled: false });
      });
      const archGlassGeo = this._cachedGeo(`archGlass:${r.toFixed(2)}`, () => {
        const s = new THREE.Shape();
        s.absarc(0, 0, r - 0.01, 0, Math.PI, false);
        s.closePath();
        return new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: false });
      });
      const archFrame = new THREE.Mesh(archFrameGeo, frameMat);
      archFrame.position.set(0, h * 0.5, -0.025);
      winGrp.add(archFrame);

      const archGlass = new THREE.Mesh(archGlassGeo, glassMat);
      archGlass.position.set(0, h * 0.5, 0.005);
      winGrp.add(archGlass);
    }

    if (shutterMat) {
      const shutterGeo = this._boxGeo(0.22, h + 0.06, 0.05);
      for (const side of [-1, 1]) {
        const sh = new THREE.Mesh(shutterGeo, shutterMat);
        sh.position.set(side * (w * 0.5 + 0.19), 0, 0.02);
        winGrp.add(sh);
      }
    }

    if (awningMat) {
      const awning = new THREE.Mesh(this._boxGeo(w + 0.22, 0.1, 0.24), awningMat);
      awning.position.set(0, h * 0.5 + 0.1, 0.1);
      awning.rotation.x = 0.28;
      winGrp.add(awning);
    }

    if (hasFlowerBox) {
      const boxWood = this._stdMat(0x78350f, { roughness: 0.85, flatShading: true });
      const boxFoliage = this._stdMat(0x16a34a, { roughness: 0.85, flatShading: true });
      const planter = new THREE.Mesh(this._boxGeo(w + 0.12, 0.13, 0.18), boxWood);
      planter.position.set(0, -(h * 0.5 + 0.14), 0.08);
      winGrp.add(planter);

      const leafBed = new THREE.Mesh(this._boxGeo(w + 0.04, 0.07, 0.13), boxFoliage);
      leafBed.position.set(0, -(h * 0.5 + 0.07), 0.085);
      winGrp.add(leafBed);

      const bloomCols = [0xf43f5e, 0xfacc15, 0x38bdf8];
      const bloomGeo = this._boxGeo(0.09, 0.08, 0.09);
      for (let bi = 0; bi < 3; bi++) {
        const bloom = new THREE.Mesh(
          bloomGeo,
          this._stdMat(bloomCols[bi], { roughness: 0.65, flatShading: true })
        );
        bloom.position.set((bi - 1) * (w * 0.28), -(h * 0.5 + 0.02), 0.09);
        winGrp.add(bloom);
      }
    }

    grp.add(winGrp);
  }

  _addBuildingDoorway(
    grp,
    { depth, plinthHeight, trimMat, doorMat, stoneMat, glassMat, brassMat, style }
  ) {
    const frontZ = depth * 0.5;
    const isDouble =
      style === 'gym' || style === 'league' || style === 'hq' || style === 'mansion';
    const doorW = isDouble ? 1.04 : 0.9;
    const frameW = doorW + 0.28;

    // Outer recessed doorway surround
    const lintel = new THREE.Mesh(this._boxGeo(frameW + 0.08, 0.13, 0.14), trimMat);
    lintel.position.set(0, plinthHeight + 1.56, frontZ + 0.03);
    grp.add(lintel);

    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(this._boxGeo(0.12, 1.56, 0.13), trimMat);
      jamb.position.set(side * (doorW * 0.5 + 0.07), plinthHeight + 0.78, frontZ + 0.03);
      grp.add(jamb);
    }

    // Recessed backing
    const recess = new THREE.Mesh(this._boxGeo(doorW + 0.04, 1.48, 0.05), trimMat);
    recess.position.set(0, plinthHeight + 0.74, frontZ + 0.005);
    grp.add(recess);

    // Door panel
    const doorPanel = new THREE.Mesh(this._boxGeo(doorW, 1.24, 0.07), doorMat);
    doorPanel.position.set(0, plinthHeight + 0.63, frontZ + 0.02);
    grp.add(doorPanel);

    // Kickplate
    const kick = new THREE.Mesh(this._boxGeo(doorW - 0.04, 0.1, 0.08), brassMat);
    kick.position.set(0, plinthHeight + 0.06, frontZ + 0.022);
    grp.add(kick);

    // Transom bar & softly lit transom glass above door
    const tBar = new THREE.Mesh(this._boxGeo(doorW + 0.02, 0.05, 0.09), trimMat);
    tBar.position.set(0, plinthHeight + 1.27, frontZ + 0.025);
    grp.add(tBar);

    const transom = new THREE.Mesh(this._boxGeo(doorW - 0.06, 0.18, 0.06), glassMat);
    transom.position.set(0, plinthHeight + 1.39, frontZ + 0.02);
    grp.add(transom);

    if (isDouble) {
      const seam = new THREE.Mesh(this._boxGeo(0.04, 1.2, 0.085), trimMat);
      seam.position.set(0, plinthHeight + 0.63, frontZ + 0.025);
      grp.add(seam);
      for (const side of [-1, 1]) {
        const handle = new THREE.Mesh(this._boxGeo(0.045, 0.16, 0.05), brassMat);
        handle.position.set(side * 0.09, plinthHeight + 0.64, frontZ + 0.06);
        grp.add(handle);
      }
    } else {
      const insetPanel = new THREE.Mesh(this._boxGeo(doorW - 0.24, 0.42, 0.08), trimMat);
      insetPanel.position.set(0, plinthHeight + 0.36, frontZ + 0.022);
      grp.add(insetPanel);
      const upperWindow = new THREE.Mesh(this._boxGeo(doorW - 0.28, 0.34, 0.08), glassMat);
      upperWindow.position.set(0, plinthHeight + 0.92, frontZ + 0.022);
      grp.add(upperWindow);
      const handle = new THREE.Mesh(this._boxGeo(0.05, 0.13, 0.05), brassMat);
      handle.position.set(0.32, plinthHeight + 0.62, frontZ + 0.06);
      grp.add(handle);
    }

    // Protective entrance porch/canopy (ground columns kept <= depth * 0.5 + 0.44)
    if (style === 'house') {
      const porchRoof = new THREE.Mesh(this._boxGeo(1.54, 0.1, 0.44), trimMat);
      porchRoof.position.set(0, plinthHeight + 1.72, frontZ + 0.22);
      porchRoof.rotation.x = 0.22;
      porchRoof.castShadow = true;
      grp.add(porchRoof);

      const postGeo = this._cachedGeo('bldg:porchPost', () => new THREE.CylinderGeometry(0.042, 0.048, 1.66, 6));
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, trimMat);
        post.position.set(side * 0.64, plinthHeight + 0.83, frontZ + 0.36);
        post.castShadow = true;
        grp.add(post);
      }
    } else if (style === 'mansion') {
      const pedGeo = this._cachedGeo('bldg:mansionPed', () => {
        const s = new THREE.Shape();
        s.moveTo(-0.92, 0);
        s.lineTo(0, 0.42);
        s.lineTo(0.92, 0);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: false });
        g.translate(0, 0, -0.21);
        return g;
      });
      const entablature = new THREE.Mesh(this._boxGeo(1.8, 0.14, 0.44), stoneMat);
      entablature.position.set(0, plinthHeight + 1.72, frontZ + 0.22);
      grp.add(entablature);

      const pediment = new THREE.Mesh(pedGeo, trimMat);
      pediment.position.set(0, plinthHeight + 1.79, frontZ + 0.22);
      grp.add(pediment);

      const colGeo = this._cachedGeo('bldg:mansionCol', () => new THREE.CylinderGeometry(0.075, 0.088, 1.66, 8));
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(colGeo, stoneMat);
        col.position.set(side * 0.72, plinthHeight + 0.83, frontZ + 0.33);
        col.castShadow = true;
        grp.add(col);
      }
    } else if (style === 'hq') {
      const canopy = new THREE.Mesh(this._boxGeo(2.14, 0.1, 0.48), trimMat);
      canopy.position.set(0, plinthHeight + 1.78, frontZ + 0.24);
      canopy.castShadow = true;
      grp.add(canopy);
      const trimGlow = new THREE.Mesh(
        this._boxGeo(2.16, 0.045, 0.04),
        this._stdMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.85, roughness: 0.25 })
      );
      trimGlow.position.set(0, plinthHeight + 1.78, frontZ + 0.49);
      grp.add(trimGlow);
      for (const side of [-1, 1]) {
        const strut = new THREE.Mesh(this._boxGeo(0.07, 1.74, 0.07), trimMat);
        strut.position.set(side * 0.88, plinthHeight + 0.87, frontZ + 0.37);
        grp.add(strut);
      }
    } else if (style === 'tower') {
      const eaveMat = this._stdMat(0x4c1d95, { roughness: 0.78, flatShading: true });
      const canopy = new THREE.Mesh(this._boxGeo(1.66, 0.11, 0.44), eaveMat);
      canopy.position.set(0, plinthHeight + 1.72, frontZ + 0.22);
      canopy.rotation.x = 0.18;
      grp.add(canopy);
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(this._boxGeo(0.1, 1.68, 0.1), trimMat);
        pillar.position.set(side * 0.68, plinthHeight + 0.84, frontZ + 0.32);
        grp.add(pillar);
      }
    }
  }

  _addGableRoof(
    grp,
    { width, depth, roofY, roofHeight, roofMat, trimMat, roofColor, hasChimney = false, hasCresting = false }
  ) {
    const halfW = width * 0.5 + 0.3;
    const roofDepth = depth + 0.52;
    const roofKey = `bldg:gable:${halfW.toFixed(2)}:${roofHeight.toFixed(2)}:${roofDepth.toFixed(2)}`;
    const roofGeo = this._cachedGeo(roofKey, () => {
      const s = new THREE.Shape();
      s.moveTo(-halfW, 0);
      s.lineTo(0, roofHeight);
      s.lineTo(halfW, 0);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: roofDepth, bevelEnabled: false });
      g.translate(0, 0, -roofDepth * 0.5);
      return g;
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = roofY;
    roof.castShadow = true;
    roof.receiveShadow = true;
    grp.add(roof);

    // Eave soffit & ridge beam
    const eave = new THREE.Mesh(this._boxGeo(width + 0.46, 0.12, depth + 0.42), trimMat);
    eave.position.y = roofY - 0.04;
    grp.add(eave);

    const ridge = new THREE.Mesh(this._boxGeo(0.18, 0.13, roofDepth + 0.08), trimMat);
    ridge.position.y = roofY + roofHeight + 0.02;
    grp.add(ridge);

    // Front & back bargeboards + roof shingle ribs
    const slopeLen = Math.hypot(halfW, roofHeight);
    const slopeAngle = Math.atan2(roofHeight, halfW);
    const bargeGeo = this._boxGeo(slopeLen + 0.08, 0.1, 0.08);
    const ribGeo = this._boxGeo(0.06, 0.05, roofDepth - 0.04);
    const ribMat = this._stdMat(roofColor, { roughness: 0.85, flatShading: true });

    for (const side of [-1, 1]) {
      for (const ez of [-roofDepth * 0.5, roofDepth * 0.5]) {
        const barge = new THREE.Mesh(bargeGeo, trimMat);
        barge.position.set(side * halfW * 0.5, roofY + roofHeight * 0.5 + 0.02, ez);
        barge.rotation.z = -side * slopeAngle;
        grp.add(barge);
      }
      for (const frac of [0.28, 0.56, 0.82]) {
        const rib = new THREE.Mesh(ribGeo, ribMat);
        rib.position.set(side * halfW * (1 - frac), roofY + roofHeight * frac + 0.02, 0);
        rib.rotation.z = -side * slopeAngle;
        grp.add(rib);
      }
    }

    if (hasChimney) {
      const brickMat = this._stdMat(0x991b1b, { roughness: 0.9, flatShading: true });
      const capStoneMat = this._stdMat(0xcbd5e1, { roughness: 0.82, flatShading: true });
      const chH = Math.max(0.95, roofHeight * 0.72);
      const cx = width * 0.28;
      const cz = -depth * 0.18;
      const chY = roofY + roofHeight * 0.45 + chH * 0.5;
      const chimney = new THREE.Mesh(this._boxGeo(0.42, chH, 0.42), brickMat);
      chimney.position.set(cx, chY, cz);
      chimney.castShadow = true;
      grp.add(chimney);

      const cap = new THREE.Mesh(this._boxGeo(0.54, 0.1, 0.54), capStoneMat);
      cap.position.set(cx, chY + chH * 0.5 + 0.04, cz);
      grp.add(cap);
    }

    if (hasCresting) {
      const ironMat = this._stdMat(0x1e293b, { roughness: 0.55, metalness: 0.45 });
      const rail = new THREE.Mesh(this._boxGeo(0.05, 0.04, roofDepth - 0.3), ironMat);
      rail.position.y = roofY + roofHeight + 0.18;
      grp.add(rail);
      const spikeGeo = this._boxGeo(0.045, 0.18, 0.045);
      const count = 6;
      for (let i = 0; i < count; i++) {
        const sz = -(roofDepth * 0.38) + (i / (count - 1)) * (roofDepth * 0.76);
        const spike = new THREE.Mesh(spikeGeo, ironMat);
        spike.position.set(0, roofY + roofHeight + 0.16, sz);
        grp.add(spike);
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
    style = 'house',
    obstacleRadius = 2.15,
    boxCollider = null,
    skipObstacle = false,
  }) {
    const grp = new THREE.Group();
    const baseY = getEffectiveGroundHeight(x, z) - 0.04;
    grp.position.set(x, baseY, z);

    const plinthHeight = style === 'league' ? 0.34 : 0.26;
    const footMat = this._stdMat(style === 'mansion' ? 0x334155 : 0x64748b, { roughness: 0.94, flatShading: true });
    const plinthColor = style === 'league' ? 0xe2e8f0 : style === 'mansion' ? 0x475569 : 0x94a3b8;
    const plinthMat = this._stdMat(plinthColor, { roughness: 0.88, flatShading: true });
    const wallMat = this._stdMat(wallColor, { roughness: 0.84, flatShading: true });
    const roofMat = this._stdMat(roofColor, { roughness: 0.7, flatShading: true });
    const trimMat = this._stdMat(trimColor, { roughness: 0.72, flatShading: true });
    const doorMat = this._stdMat(doorColor, { roughness: 0.65 });
    const brassMat = this._stdMat(0xfbbf24, { roughness: 0.28, metalness: 0.72 });
    const sillMat = this._stdMat(style === 'league' ? 0xf8fafc : 0xcbd5e1, { roughness: 0.85, flatShading: true });
    const glassMat = this._stdMat(
      style === 'tower' ? 0xfde68a : style === 'arcade' ? 0xfef08a : 0x7dd3fc,
      {
        color: style === 'tower' ? 0xfde68a : style === 'arcade' ? 0xfef08a : 0x7dd3fc,
        emissive: style === 'tower' ? 0xd97706 : style === 'arcade' ? 0xf59e0b : 0x0284c7,
        emissiveIntensity: style === 'tower' || style === 'arcade' ? 0.55 : 0.26,
        roughness: 0.22,
        metalness: style === 'hq' ? 0.35 : 0.05,
      }
    );

    // 1. Stepped stone foundation plinth & front threshold steps (max Z <= depth * 0.5 + 0.44)
    const footing = new THREE.Mesh(this._boxGeo(width + 0.34, 0.11, depth + 0.34), footMat);
    footing.position.y = 0.055;
    footing.receiveShadow = true;
    grp.add(footing);

    const plinthBody = new THREE.Mesh(
      this._boxGeo(width + 0.22, plinthHeight - 0.11, depth + 0.22),
      plinthMat
    );
    plinthBody.position.y = 0.11 + (plinthHeight - 0.11) * 0.5;
    plinthBody.receiveShadow = true;
    grp.add(plinthBody);

    const baseMolding = new THREE.Mesh(this._boxGeo(width + 0.26, 0.05, depth + 0.26), footMat);
    baseMolding.position.y = plinthHeight;
    grp.add(baseMolding);

    const stepW = style === 'league' ? width * 0.72 : 1.44;
    const stepLow = new THREE.Mesh(this._boxGeo(stepW, 0.1, 0.36), footMat);
    stepLow.position.set(0, 0.05, depth * 0.5 + 0.22);
    stepLow.receiveShadow = true;
    grp.add(stepLow);

    const stepTop = new THREE.Mesh(this._boxGeo(stepW - 0.2, 0.08, 0.22), plinthMat);
    stepTop.position.set(0, plinthHeight - 0.04, depth * 0.5 + 0.11);
    stepTop.receiveShadow = true;
    grp.add(stepTop);

    const frontZ = depth * 0.5;

    // 2. Pagoda Tower has a dedicated 3-tier narrowing silhouette
    if (style === 'tower') {
      const tiers = [
        { scale: 1.0, h: wallHeight * 0.39, y0: plinthHeight },
        { scale: 0.78, h: wallHeight * 0.33, y0: plinthHeight + wallHeight * 0.39 + 0.24 },
        { scale: 0.56, h: wallHeight * 0.28, y0: plinthHeight + wallHeight * 0.72 + 0.46 },
      ];
      const darkVioletMat = this._stdMat(0x3b0764, { roughness: 0.76, flatShading: true });
      const lanternGlow = this._stdMat(0xfef08a, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.75,
        roughness: 0.25,
      });

      tiers.forEach((t, ti) => {
        const tw = width * t.scale;
        const td = depth * t.scale;
        const body = new THREE.Mesh(this._boxGeo(tw, t.h, td), wallMat);
        body.position.y = t.y0 + t.h * 0.5;
        body.castShadow = true;
        body.receiveShadow = true;
        grp.add(body);

        // Dark-violet corner pillars on all 4 corners of each tier
        const pilGeo = this._boxGeo(0.2, t.h + 0.04, 0.2);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const pil = new THREE.Mesh(pilGeo, darkVioletMat);
            pil.position.set(sx * (tw * 0.5 - 0.02), t.y0 + t.h * 0.5, sz * (td * 0.5 - 0.02));
            grp.add(pil);
          }
        }

        // Upturned pagoda eave tier
        const eaveY = t.y0 + t.h;
        const eaveLower = new THREE.Mesh(this._boxGeo(tw + 0.72, 0.1, td + 0.72), darkVioletMat);
        eaveLower.position.y = eaveY + 0.03;
        eaveLower.castShadow = true;
        grp.add(eaveLower);

        const skirtH = ti === 2 ? roofHeight * 0.68 : 0.36;
        const skirtGeo = this._cachedGeo(`tower:skirt:${ti}`, () => {
          const g = new THREE.ConeGeometry((Math.max(tw, td) + 0.78) * 0.68, skirtH, 4);
          g.rotateY(Math.PI * 0.25);
          return g;
        });
        const skirt = new THREE.Mesh(skirtGeo, roofMat);
        skirt.position.y = eaveY + 0.08 + skirtH * 0.5;
        skirt.castShadow = true;
        grp.add(skirt);

        // Upturned corner eave tips
        const tipGeo = this._boxGeo(0.26, 0.08, 0.26);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const tip = new THREE.Mesh(tipGeo, darkVioletMat);
            tip.position.set(sx * (tw * 0.5 + 0.38), eaveY + 0.1, sz * (td * 0.5 + 0.38));
            tip.rotation.z = -sx * 0.32;
            tip.rotation.x = sz * 0.32;
            grp.add(tip);
          }
        }

        // Spirit-lantern windows on front & sides
        if (ti > 0) {
          this._addDetailedWindow(grp, {
            x: 0,
            y: t.y0 + t.h * 0.52,
            z: td * 0.5 + 0.01,
            w: 0.68 * t.scale + 0.18,
            h: 0.66,
            frameMat: darkVioletMat,
            glassMat,
            sillMat: darkVioletMat,
          });
        } else {
          for (const sx of [-1, 1]) {
            this._addDetailedWindow(grp, {
              x: sx * (tw * 0.32),
              y: t.y0 + t.h * 0.56,
              z: td * 0.5 + 0.01,
              w: 0.64,
              h: 0.66,
              frameMat: darkVioletMat,
              glassMat,
              sillMat: darkVioletMat,
            });
            // Hanging corner spirit lanterns under tier 1 eaves
            const lnt = new THREE.Mesh(this._boxGeo(0.16, 0.22, 0.16), lanternGlow);
            lnt.position.set(sx * (tw * 0.5 + 0.24), eaveY - 0.14, td * 0.5 + 0.24);
            grp.add(lnt);
          }
        }
        for (const sx of [-1, 1]) {
          this._addDetailedWindow(grp, {
            x: sx * (tw * 0.5 + 0.01),
            y: t.y0 + t.h * 0.52,
            z: 0,
            rotY: sx * Math.PI * 0.5,
            w: 0.68 * t.scale + 0.16,
            h: 0.64,
            frameMat: darkVioletMat,
            glassMat,
            sillMat: darkVioletMat,
          });
        }
      });

      // Golden spire finial crowning the top tier
      const topTier = tiers[2];
      const topRoofPeakY = topTier.y0 + topTier.h + 0.08 + roofHeight * 0.68;
      const spireBase = new THREE.Mesh(this._boxGeo(0.42, 0.16, 0.42), brassMat);
      spireBase.position.y = topRoofPeakY + 0.04;
      grp.add(spireBase);

      const spireGeo = this._cachedGeo('tower:spire', () => new THREE.CylinderGeometry(0.035, 0.11, 1.05, 8));
      const spire = new THREE.Mesh(spireGeo, brassMat);
      spire.position.y = topRoofPeakY + 0.56;
      grp.add(spire);

      const orbGeo = this._cachedGeo('tower:orb', () => new THREE.SphereGeometry(0.13, 10, 8));
      const orb = new THREE.Mesh(orbGeo, brassMat);
      orb.position.y = topRoofPeakY + 1.1;
      grp.add(orb);

      this._addBuildingDoorway(grp, {
        depth,
        plinthHeight,
        trimMat: darkVioletMat,
        doorMat,
        stoneMat: plinthMat,
        glassMat,
        brassMat,
        style,
      });

      this.group.add(grp);
      if (!skipObstacle) {
        if (boxCollider && typeof boxCollider.hw === 'number' && typeof boxCollider.hd === 'number') {
          this.obstacles.push({ x, z, hw: boxCollider.hw, hd: boxCollider.hd });
        } else {
          this.obstacles.push({ x, z, radius: obstacleRadius });
        }
      }
      return;
    }

    // 3. Standard & Monument Main Walls + Corner Pilasters / Quoins + Mid-Wall Trim
    const walls = new THREE.Mesh(this._boxGeo(width, wallHeight, depth), wallMat);
    walls.position.y = plinthHeight + wallHeight * 0.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    grp.add(walls);

    const pilasterMat = style === 'mansion' ? footMat : style === 'hq' ? trimMat : style === 'league' ? sillMat : trimMat;
    if (style === 'mansion') {
      const quoinGeo = this._boxGeo(0.24, 0.22, 0.24);
      const qCount = Math.max(4, Math.floor(wallHeight / 0.44));
      for (let qi = 0; qi < qCount; qi++) {
        const qy = plinthHeight + 0.16 + qi * (wallHeight / qCount);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const quoin = new THREE.Mesh(quoinGeo, qi % 2 === 0 ? footMat : plinthMat);
            quoin.position.set(sx * (width * 0.5 - 0.02), qy, sz * (depth * 0.5 - 0.02));
            grp.add(quoin);
          }
        }
      }
    } else {
      const pilGeo = this._boxGeo(0.2, wallHeight, 0.2);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pil = new THREE.Mesh(pilGeo, pilasterMat);
          pil.position.set(sx * (width * 0.5 - 0.02), plinthHeight + wallHeight * 0.5, sz * (depth * 0.5 - 0.02));
          grp.add(pil);
        }
      }
    }

    if (wallHeight >= 2.8) {
      const midBand = new THREE.Mesh(this._boxGeo(width + 0.12, 0.09, depth + 0.12), pilasterMat);
      midBand.position.y = plinthHeight + wallHeight * 0.52;
      grp.add(midBand);
    }

    // 4. Recessed Doorway
    this._addBuildingDoorway(grp, {
      depth,
      plinthHeight,
      trimMat,
      doorMat,
      stoneMat: plinthMat,
      glassMat,
      brassMat,
      style,
    });

    // 5. Multi-pane Mullioned Windows on BOTH front & side walls
    const shutterMat =
      style === 'house'
        ? roofMat
        : style === 'mansion'
        ? this._stdMat(0x292524, { roughness: 0.85, flatShading: true })
        : null;
    const awningMat = style === 'arcade' ? roofMat : null;

    if (style === 'hq') {
      // Modern horizontal curtain-wall glass bands wrapping front & sides + vertical steel mullions
      const floorBands = [0.42, 0.62, 0.80];
      for (const frac of floorBands) {
        const by = plinthHeight + wallHeight * frac;
        const band = new THREE.Mesh(this._boxGeo(width + 0.04, 0.62, depth + 0.04), glassMat);
        band.position.y = by;
        grp.add(band);
        const ledge = new THREE.Mesh(this._boxGeo(width + 0.14, 0.07, depth + 0.14), trimMat);
        ledge.position.y = by - 0.34;
        grp.add(ledge);
      }
      for (const mx of [-width * 0.25, 0, width * 0.25]) {
        const mullion = new THREE.Mesh(
          this._boxGeo(0.11, wallHeight * 0.62, depth + 0.08),
          trimMat
        );
        mullion.position.set(mx, plinthHeight + wallHeight * 0.64, 0);
        grp.add(mullion);
      }
      for (const wx of [-width * 0.32, width * 0.32]) {
        this._addDetailedWindow(grp, {
          x: wx,
          y: plinthHeight + 1.05,
          z: frontZ + 0.01,
          w: 0.92,
          h: 1.05,
          frameMat: trimMat,
          glassMat,
          sillMat: trimMat,
        });
      }
    } else if (style === 'gym') {
      // Front upper windows + clerestory side windows
      for (const wx of [-width * 0.33, width * 0.33]) {
        this._addDetailedWindow(grp, {
          x: wx,
          y: plinthHeight + wallHeight * 0.68,
          z: frontZ + 0.01,
          w: 0.72,
          h: 0.62,
          frameMat: trimMat,
          glassMat,
          sillMat,
        });
      }
      for (const sx of [-1, 1]) {
        for (const sz of [-depth * 0.22, depth * 0.22]) {
          this._addDetailedWindow(grp, {
            x: sx * (width * 0.5 + 0.01),
            y: plinthHeight + wallHeight * 0.74,
            z: sz,
            rotY: sx * Math.PI * 0.5,
            w: 0.92,
            h: 0.44,
            frameMat: trimMat,
            glassMat,
            sillMat,
          });
        }
      }
    } else {
      const frontWinY =
        style === 'mansion'
          ? plinthHeight + wallHeight * 0.46
          : style === 'league'
          ? plinthHeight + wallHeight * 0.48
          : plinthHeight + wallHeight * 0.56;
      const winH = style === 'mansion' || style === 'league' ? 1.02 : style === 'arcade' ? 0.94 : 0.72;
      const winW = style === 'arcade' ? 0.86 : 0.72;
      const frontWinX = style === 'league' ? [-width * 0.38, width * 0.38] : [-width * 0.31, width * 0.31];

      for (const wx of frontWinX) {
        this._addDetailedWindow(grp, {
          x: wx,
          y: frontWinY,
          z: frontZ + 0.01,
          w: winW,
          h: winH,
          frameMat: trimMat,
          glassMat,
          sillMat,
          shutterMat,
          awningMat,
          hasFlowerBox: style === 'house',
          isArched: style === 'mansion',
        });
      }

      if (style === 'mansion' || style === 'league') {
        for (const wx of frontWinX) {
          this._addDetailedWindow(grp, {
            x: wx,
            y: plinthHeight + wallHeight * 0.78,
            z: frontZ + 0.01,
            w: 0.64,
            h: 0.54,
            frameMat: trimMat,
            glassMat,
            sillMat,
          });
        }
      }

      // Side windows on left & right walls
      const sideZs = width >= 4.4 ? [-depth * 0.23, depth * 0.23] : [0];
      for (const sx of [-1, 1]) {
        for (const sz of sideZs) {
          this._addDetailedWindow(grp, {
            x: sx * (width * 0.5 + 0.01),
            y: frontWinY,
            z: sz,
            rotY: sx * Math.PI * 0.5,
            w: 0.74,
            h: winH * 0.9,
            frameMat: trimMat,
            glassMat,
            sillMat,
            shutterMat,
            awningMat,
            isArched: style === 'mansion',
          });
        }
      }
    }

    // 6. Roof & Style-Specific Architectural Silhouettes
    const roofY = plinthHeight + wallHeight;

    if (style === 'house') {
      this._addGableRoof(grp, {
        width,
        depth,
        roofY,
        roofHeight,
        roofMat,
        trimMat,
        roofColor,
        hasChimney: true,
      });
    } else if (style === 'mansion') {
      this._addGableRoof(grp, {
        width,
        depth,
        roofY,
        roofHeight,
        roofMat,
        trimMat,
        roofColor,
        hasChimney: false,
        hasCresting: true,
      });
      // Twin stone chimneys
      for (const sx of [-1, 1]) {
        const ch = new THREE.Mesh(this._boxGeo(0.42, roofHeight * 0.85, 0.42), footMat);
        ch.position.set(sx * (width * 0.32), roofY + roofHeight * 0.56, -depth * 0.16);
        ch.castShadow = true;
        grp.add(ch);
        const cap = new THREE.Mesh(this._boxGeo(0.54, 0.11, 0.54), plinthMat);
        cap.position.set(sx * (width * 0.32), roofY + roofHeight * 0.56 + roofHeight * 0.43, -depth * 0.16);
        grp.add(cap);
      }
    } else if (style === 'gym') {
      // Grand colonnaded entrance pillars flanking the door
      const colGeo = this._cachedGeo('gym:col', () => new THREE.CylinderGeometry(0.11, 0.13, 1.72, 8));
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(colGeo, sillMat);
        col.position.set(side * 0.78, plinthHeight + 0.86, frontZ + 0.3);
        col.castShadow = true;
        grp.add(col);
        const cap = new THREE.Mesh(this._boxGeo(0.32, 0.1, 0.32), trimMat);
        cap.position.set(side * 0.78, plinthHeight + 1.72, frontZ + 0.3);
        grp.add(cap);
      }
      const entab = new THREE.Mesh(this._boxGeo(1.94, 0.16, 0.52), roofMat);
      entab.position.set(0, plinthHeight + 1.84, frontZ + 0.24);
      entab.castShadow = true;
      grp.add(entab);

      // Type-colored roof cornice & stepped parapet + hipped arena roof
      const cornice = new THREE.Mesh(this._boxGeo(width + 0.44, 0.18, depth + 0.44), roofMat);
      cornice.position.y = roofY + 0.04;
      cornice.castShadow = true;
      grp.add(cornice);

      const parapet = new THREE.Mesh(this._boxGeo(width + 0.18, 0.36, depth + 0.18), trimMat);
      parapet.position.y = roofY + 0.28;
      grp.add(parapet);

      const monitor = new THREE.Mesh(this._boxGeo(width * 0.76, roofHeight * 0.62, depth * 0.74), roofMat);
      monitor.position.y = roofY + 0.46 + roofHeight * 0.31;
      monitor.castShadow = true;
      grp.add(monitor);

      // Glowing geometric Gym crest medallion above entrance
      const crestRim = new THREE.Mesh(this._boxGeo(0.64, 0.64, 0.1), trimMat);
      crestRim.position.set(0, roofY + 0.16, frontZ + 0.22);
      crestRim.rotation.z = Math.PI * 0.25;
      grp.add(crestRim);

      const crestGlow = new THREE.Mesh(
        this._boxGeo(0.42, 0.42, 0.13),
        this._stdMat(roofColor, { emissive: roofColor, emissiveIntensity: 0.9, roughness: 0.2 })
      );
      crestGlow.position.set(0, roofY + 0.16, frontZ + 0.23);
      crestGlow.rotation.z = Math.PI * 0.25;
      grp.add(crestGlow);

      // Hanging type-colored banners on front facade
      for (const side of [-1, 1]) {
        const bx = side * (width * 0.36);
        const rod = new THREE.Mesh(this._boxGeo(0.44, 0.05, 0.06), trimMat);
        rod.position.set(bx, plinthHeight + 1.48, frontZ + 0.06);
        grp.add(rod);
        const banner = new THREE.Mesh(this._boxGeo(0.32, 0.86, 0.04), roofMat);
        banner.position.set(bx, plinthHeight + 1.02, frontZ + 0.06);
        grp.add(banner);
        const tip = new THREE.Mesh(this._boxGeo(0.22, 0.22, 0.045), brassMat);
        tip.position.set(bx, plinthHeight + 0.59, frontZ + 0.06);
        tip.rotation.z = Math.PI * 0.25;
        grp.add(tip);
      }
    } else if (style === 'arcade') {
      // Retro neon entertainment hall: marquee canopy + multi-color neon bands + rooftop crown sign
      const neonGold = this._stdMat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.25 });
      const neonCyan = this._stdMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 0.9, roughness: 0.25 });
      const neonPink = this._stdMat(0xf472b6, { emissive: 0xec4899, emissiveIntensity: 0.9, roughness: 0.25 });

      const marquee = new THREE.Mesh(this._boxGeo(2.05, 0.26, 0.52), roofMat);
      marquee.position.set(0, plinthHeight + 1.76, frontZ + 0.24);
      marquee.castShadow = true;
      grp.add(marquee);
      const marqueeRim = new THREE.Mesh(this._boxGeo(2.12, 0.07, 0.56), neonGold);
      marqueeRim.position.set(0, plinthHeight + 1.88, frontZ + 0.24);
      grp.add(marqueeRim);

      // Multi-color neon trim bands around upper frieze
      const band1 = new THREE.Mesh(this._boxGeo(width + 0.16, 0.14, depth + 0.16), neonPink);
      band1.position.y = roofY - 0.18;
      grp.add(band1);
      const band2 = new THREE.Mesh(this._boxGeo(width + 0.2, 0.1, depth + 0.2), neonCyan);
      band2.position.y = roofY - 0.02;
      grp.add(band2);

      // Stepped parapet + illuminated rooftop crown sign
      const parapet = new THREE.Mesh(this._boxGeo(width + 0.3, 0.26, depth + 0.3), roofMat);
      parapet.position.y = roofY + 0.13;
      grp.add(parapet);

      const crownSign = new THREE.Mesh(this._boxGeo(2.4, 0.72, 0.22), trimMat);
      crownSign.position.set(0, roofY + 0.62, frontZ * 0.62);
      grp.add(crownSign);
      const crownFace = new THREE.Mesh(this._boxGeo(2.14, 0.5, 0.25), neonPink);
      crownFace.position.set(0, roofY + 0.62, frontZ * 0.62);
      grp.add(crownFace);
      const crownStar = new THREE.Mesh(this._boxGeo(0.36, 0.36, 0.28), neonGold);
      crownStar.position.set(0, roofY + 0.62, frontZ * 0.62);
      crownStar.rotation.z = Math.PI * 0.25;
      grp.add(crownStar);
    } else if (style === 'hq') {
      // Corporate skyscraper crown + glowing blue neon band + rooftop helipad + twin comm spires
      const neonBlue = this._stdMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.9, roughness: 0.22 });
      const padMat = this._stdMat(0x334155, { roughness: 0.85, flatShading: true });
      const steelMat = this._stdMat(0x475569, { roughness: 0.4, metalness: 0.65 });

      const neonBand = new THREE.Mesh(this._boxGeo(width + 0.18, 0.22, depth + 0.18), neonBlue);
      neonBand.position.y = roofY - 0.18;
      grp.add(neonBand);

      const crown = new THREE.Mesh(this._boxGeo(width + 0.28, 0.28, depth + 0.28), trimMat);
      crown.position.y = roofY + 0.14;
      grp.add(crown);

      const roofDeck = new THREE.Mesh(this._boxGeo(width * 0.92, 0.14, depth * 0.92), roofMat);
      roofDeck.position.y = roofY + 0.32;
      grp.add(roofDeck);

      // Helipad
      const heliGeo = this._cachedGeo('hq:helipad', () => new THREE.CylinderGeometry(1.05, 1.05, 0.08, 16));
      const heli = new THREE.Mesh(heliGeo, padMat);
      heli.position.set(-0.55, roofY + 0.42, 0);
      grp.add(heli);
      const hMarkMat = this._stdMat(0xfef08a, { roughness: 0.6 });
      for (const hx of [-0.82, -0.28]) {
        const bar = new THREE.Mesh(this._boxGeo(0.11, 0.09, 0.72), hMarkMat);
        bar.position.set(hx, roofY + 0.43, 0);
        grp.add(bar);
      }
      const hCross = new THREE.Mesh(this._boxGeo(0.54, 0.09, 0.12), hMarkMat);
      hCross.position.set(-0.55, roofY + 0.43, 0);
      grp.add(hCross);

      // Twin communication spires
      const spireGeo = this._cachedGeo('hq:spire', () => new THREE.CylinderGeometry(0.035, 0.09, 1.35, 6));
      const tipMat = this._stdMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 0.95, roughness: 0.2 });
      const tipGeo = this._cachedGeo('hq:spireTip', () => new THREE.SphereGeometry(0.08, 8, 6));
      for (const sz of [-0.65, 0.65]) {
        const spire = new THREE.Mesh(spireGeo, steelMat);
        spire.position.set(width * 0.3, roofY + 0.4 + 0.675, sz);
        grp.add(spire);
        const tip = new THREE.Mesh(tipGeo, tipMat);
        tip.position.set(width * 0.3, roofY + 0.4 + 1.38, sz);
        grp.add(tip);
      }
    } else if (style === 'league') {
      // Grand Pokemon League palace: 4 fluted front marble columns, golden pediment, domed pavilion & royal banners
      const colGeo = this._cachedGeo('league:col', () => new THREE.CylinderGeometry(0.12, 0.145, 2.35, 8));
      for (const cx of [-1.68, -0.78, 0.78, 1.68]) {
        const col = new THREE.Mesh(colGeo, sillMat);
        col.position.set(cx, plinthHeight + 1.18, frontZ + 0.28);
        col.castShadow = true;
        grp.add(col);
        const cap = new THREE.Mesh(this._boxGeo(0.34, 0.1, 0.34), brassMat);
        cap.position.set(cx, plinthHeight + 2.36, frontZ + 0.28);
        grp.add(cap);
      }

      const porticoBeam = new THREE.Mesh(this._boxGeo(width * 0.78, 0.2, 0.56), sillMat);
      porticoBeam.position.set(0, plinthHeight + 2.48, frontZ + 0.26);
      grp.add(porticoBeam);

      const pedW = width * 0.4;
      const pedGeo = this._cachedGeo('league:pediment', () => {
        const s = new THREE.Shape();
        s.moveTo(-pedW, 0);
        s.lineTo(0, 0.88);
        s.lineTo(pedW, 0);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.48, bevelEnabled: false });
        g.translate(0, 0, -0.24);
        return g;
      });
      const pediment = new THREE.Mesh(pedGeo, roofMat);
      pediment.position.set(0, plinthHeight + 2.58, frontZ + 0.26);
      pediment.castShadow = true;
      grp.add(pediment);

      const goldRim = new THREE.Mesh(this._boxGeo(width * 0.82, 0.08, 0.58), brassMat);
      goldRim.position.set(0, plinthHeight + 2.58, frontZ + 0.26);
      grp.add(goldRim);

      // Glowing champion crest in the pediment
      const crest = new THREE.Mesh(
        this._boxGeo(0.42, 0.42, 0.14),
        this._stdMat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.95, roughness: 0.2 })
      );
      crest.position.set(0, plinthHeight + 2.95, frontZ + 0.5);
      crest.rotation.z = Math.PI * 0.25;
      grp.add(crest);

      // Royal banners flanking facade
      const bannerMat = this._stdMat(0xb91c1c, { roughness: 0.72 });
      for (const bx of [-width * 0.22, width * 0.22]) {
        const banner = new THREE.Mesh(this._boxGeo(0.34, 1.35, 0.05), bannerMat);
        banner.position.set(bx, plinthHeight + 1.5, frontZ + 0.05);
        grp.add(banner);
        const trim = new THREE.Mesh(this._boxGeo(0.36, 0.1, 0.06), brassMat);
        trim.position.set(bx, plinthHeight + 0.82, frontZ + 0.055);
        grp.add(trim);
      }

      // Vaulted/domed central roof pavilion with golden finial
      const cornice = new THREE.Mesh(this._boxGeo(width + 0.44, 0.2, depth + 0.44), brassMat);
      cornice.position.y = roofY + 0.06;
      grp.add(cornice);

      const drumGeo = this._cachedGeo('league:drum', () => new THREE.CylinderGeometry(1.55, 1.7, 0.58, 12));
      const drum = new THREE.Mesh(drumGeo, sillMat);
      drum.position.y = roofY + 0.42;
      drum.castShadow = true;
      grp.add(drum);

      const domeGeo = this._cachedGeo(
        'league:dome',
        () => new THREE.SphereGeometry(1.55, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)
      );
      const dome = new THREE.Mesh(domeGeo, roofMat);
      dome.position.y = roofY + 0.7;
      dome.castShadow = true;
      grp.add(dome);

      const finialPole = new THREE.Mesh(
        this._cachedGeo('league:finialPole', () => new THREE.CylinderGeometry(0.05, 0.09, 0.58, 8)),
        brassMat
      );
      finialPole.position.y = roofY + 2.38;
      grp.add(finialPole);
      const finialOrb = new THREE.Mesh(
        this._cachedGeo('league:finialOrb', () => new THREE.SphereGeometry(0.16, 10, 8)),
        brassMat
      );
      finialOrb.position.y = roofY + 2.7;
      grp.add(finialOrb);
    }

    if (hasNeonBand && style !== 'arcade' && style !== 'hq' && style !== 'league') {
      const neonMat = this._stdMat(0xfacc15, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      });
      const band = new THREE.Mesh(this._boxGeo(width + 0.18, 0.22, depth + 0.18), neonMat);
      band.position.y = roofY - 0.28;
      grp.add(band);
    }

    this.group.add(grp);
    if (!skipObstacle) {
      if (boxCollider && typeof boxCollider.hw === 'number' && typeof boxCollider.hd === 'number') {
        this.obstacles.push({ x, z, hw: boxCollider.hw, hd: boxCollider.hd });
      } else {
        this.obstacles.push({ x, z, radius: obstacleRadius });
      }
    }
  }

  _buildDoorMats() {
    const stonePadMat = this._stdMat(0x94a3b8, { roughness: 0.92, flatShading: true });
    const borderMat = this._stdMat(0xfef2f2, { roughness: 0.85 });
    const trimMat = this._stdMat(0x991b1b, { roughness: 0.82 });
    const matFill = this._stdMat(0xdc2626, {
      roughness: 0.78,
      emissive: 0x991b1b,
      emissiveIntensity: 0.24,
    });
    const accentMat = this._stdMat(0xfef3c7, { roughness: 0.7 });

    const padGeo = this._boxGeo(1.58, 0.036, 1.04);
    const outerGeo = this._boxGeo(1.42, 0.038, 0.9);
    const trimGeo = this._boxGeo(1.28, 0.044, 0.76);
    const innerGeo = this._boxGeo(1.16, 0.048, 0.64);
    const cornerGeo = this._boxGeo(0.11, 0.052, 0.11);
    const stripeGeo = this._boxGeo(0.86, 0.052, 0.045);
    const arrowBarGeo = this._boxGeo(0.18, 0.054, 0.055);
    const arrowTipGeo = this._boxGeo(0.12, 0.054, 0.12);

    for (const d of this.doors) {
      const y = getEffectiveGroundHeight(d.x, d.z) + 0.055;
      const matGrp = new THREE.Group();
      matGrp.position.set(d.x, y, d.z);

      const stonePad = new THREE.Mesh(padGeo, stonePadMat);
      stonePad.position.y = -0.018;
      stonePad.receiveShadow = true;
      matGrp.add(stonePad);

      const outer = new THREE.Mesh(outerGeo, borderMat);
      outer.position.y = 0.003;
      outer.receiveShadow = true;
      matGrp.add(outer);

      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.y = 0.008;
      trim.receiveShadow = true;
      matGrp.add(trim);

      const inner = new THREE.Mesh(innerGeo, matFill);
      inner.position.y = 0.013;
      inner.receiveShadow = true;
      matGrp.add(inner);

      for (const cx of [-0.52, 0.52]) {
        for (const cz of [-0.26, 0.26]) {
          const corner = new THREE.Mesh(cornerGeo, accentMat);
          corner.position.set(cx, 0.015, cz);
          matGrp.add(corner);
        }
      }

      for (const sz of [-0.24, 0.24]) {
        const stripe = new THREE.Mesh(stripeGeo, borderMat);
        stripe.position.set(0, 0.015, sz);
        matGrp.add(stripe);
      }

      const arrowShaft = new THREE.Mesh(arrowBarGeo, accentMat);
      arrowShaft.position.set(0, 0.016, 0.05);
      arrowShaft.rotation.y = Math.PI * 0.5;
      matGrp.add(arrowShaft);

      const arrowHead = new THREE.Mesh(arrowTipGeo, accentMat);
      arrowHead.position.set(0, 0.016, -0.06);
      arrowHead.rotation.y = Math.PI * 0.25;
      matGrp.add(arrowHead);

      this.group.add(matGrp);
    }
  }

  _isClearForProp(x, z) {
    return canWalkAt(x, z, false, this.cutBushesCleared);
  }

  _buildPalletTownDetails() {
    // Pallet Town's exact PalletTown.blk FENCE & FLOWER tiles are rendered from pokeredWorldGrid
    // inside _populateInstancedProps() so no hardcoded perimeter fence blocks exits.
  }

  async _populateInstancedProps() {
    // BFS Manhattan distance <= 4 from walkable land or water tiles
    const dist = new Int8Array(POKERED_W * POKERED_H).fill(99);
    const bfsQ = new Int32Array(POKERED_W * POKERED_H * 2);
    let qHead = 0;
    let qTail = 0;

    for (let tz = 0; tz < POKERED_H; tz++) {
      for (let tx = 0; tx < POKERED_W; tx++) {
        const c = getPokeredTile(tx, tz);
        if (isWalkableTileCode(c) || c === TILE_CODES.WATER) {
          dist[tz * POKERED_W + tx] = 0;
          bfsQ[qTail++] = tx;
          bfsQ[qTail++] = tz;
        }
      }
    }

    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (qHead < qTail) {
      const tx = bfsQ[qHead++];
      const tz = bfsQ[qHead++];
      const d = dist[tz * POKERED_W + tx];
      if (d >= 4) continue;
      for (let di = 0; di < 4; di++) {
        const nx = tx + dirs[di][0];
        const nz = tz + dirs[di][1];
        if (nx < 0 || nx >= POKERED_W || nz < 0 || nz >= POKERED_H) continue;
        const idx = nz * POKERED_W + nx;
        if (dist[idx] > d + 1) {
          dist[idx] = d + 1;
          bfsQ[qTail++] = nx;
          bfsQ[qTail++] = nz;
        }
      }
    }

    const makeBuckets = () => Array.from({ length: 16 }, () => []);
    const grassBuckets = makeBuckets();
    const oakBuckets = makeBuckets();
    const pineBuckets = makeBuckets();
    const cliffBaseBuckets = makeBuckets();
    const cliffTopBuckets = makeBuckets();
    const rockBuckets = makeBuckets();
    const flowerBuckets = makeBuckets();
    const whitePostBuckets = makeBuckets();
    const whiteRailBuckets = makeBuckets();
    const whitePicketBuckets = makeBuckets();
    const woodPostBuckets = makeBuckets();
    const woodRailBuckets = makeBuckets();

    const flowerPalette = [0xef4444, 0xfacc15, 0x38bdf8, 0xf472b6];

    for (let tz = 0; tz < POKERED_H; tz++) {
      for (let tx = 0; tx < POKERED_W; tx++) {
        const code = getPokeredTile(tx, tz);
        if (
          code !== TILE_CODES.TALL_GRASS &&
          code !== TILE_CODES.TREE &&
          code !== TILE_CODES.CLIFF &&
          code !== TILE_CODES.FENCE &&
          code !== TILE_CODES.FLOWER
        ) {
          continue;
        }

        const idx = tz * POKERED_W + tx;
        const dWalk = dist[idx];
        const { x, z } = tileToWorld(tx, tz);
        const ci = this._getChunkIndex(tx, tz);
        const mapInfo = getPokeredMapAt(tx, tz);
        const mapKey = mapInfo?.key || '';
        const h = hash2D(tx, tz, 71);

        if (code === TILE_CODES.TALL_GRASS) {
          grassBuckets[ci].push({
            x,
            y: getEffectiveGroundHeight(x, z) - 0.04,
            z,
            rotY: h * Math.PI * 2,
            scale: 0.92 + ((tx + tz) % 3) * 0.08,
          });
        } else if (code === TILE_CODES.TREE) {
          if (dWalk > 4) continue;
          const isPine =
            mapKey === 'Route2' ||
            mapKey === 'Route23' ||
            mapKey === 'IndigoPlateau' ||
            mapKey === 'PewterCity' ||
            ((tx + tz) % 3 === 0);
          const item = {
            x,
            y: getTerrainHeight(x, z) - 0.06,
            z,
            rotY: h * Math.PI * 2,
            scale: 0.88 + ((tx * 3 + tz) % 4) * 0.07,
          };
          if (isPine) pineBuckets[ci].push(item);
          else oakBuckets[ci].push(item);
        } else if (code === TILE_CODES.CLIFF) {
          if (dWalk > 4) continue;
          const baseY = getTerrainHeight(x, z) - 0.14;
          const h1 = 1.05 + h * 0.45;
          const h2 = 0.65 + hash2D(tx, tz, 73) * 0.35;
          cliffBaseBuckets[ci].push({
            x,
            y: baseY,
            z,
            sx: TILE_SIZE + 0.06,
            sy: h1,
            sz: TILE_SIZE + 0.06,
          });
          cliffTopBuckets[ci].push({
            x,
            y: baseY + h1 - 0.06,
            z,
            sx: TILE_SIZE * 0.82,
            sy: h2,
            sz: TILE_SIZE * 0.82,
          });
          if (dWalk === 1 && ((tx + tz) % 2 === 0)) {
            rockBuckets[ci].push({
              x,
              y: baseY + h1 + h2 * 0.68,
              z,
              rotY: h * Math.PI * 2,
              scale: 0.65 + h * 0.3,
            });
          }
        } else if (code === TILE_CODES.FLOWER) {
          flowerBuckets[ci].push({
            x,
            y: getEffectiveGroundHeight(x, z) - 0.01,
            z,
            rotY: h * Math.PI * 2,
            scale: 0.95 + ((tx + tz) % 3) * 0.1,
            color: flowerPalette[(tx + tz * 3) % flowerPalette.length],
          });
        } else if (code === TILE_CODES.FENCE) {
          const baseY = getEffectiveGroundHeight(tx * 1.4 - 238 + 0.7, tz * 1.4 - 252 + 0.7) - 0.03;
          const nE = getPokeredTile(tx + 1, tz) === TILE_CODES.FENCE;
          const nW = getPokeredTile(tx - 1, tz) === TILE_CODES.FENCE;
          const nN = getPokeredTile(tx, tz - 1) === TILE_CODES.FENCE;
          const nS = getPokeredTile(tx, tz + 1) === TILE_CODES.FENCE;
          const isVertical = !nE && !nW && (nN || nS);
          const rotY = isVertical ? Math.PI * 0.5 : 0;
          const cosR = Math.cos(rotY);
          const sinR = Math.sin(rotY);
          const isTownFence = TOWN_MAP_KEYS.has(mapKey);

          if (isTownFence) {
            for (const off of [-0.52, 0.52]) {
              whitePostBuckets[ci].push({ x: x + cosR * off, y: baseY, z: z - sinR * off, rotY, scale: 1 });
            }
            for (const ry of [0.24, 0.56]) {
              whiteRailBuckets[ci].push({ x, y: baseY + ry, z, rotY, scale: 1 });
            }
            for (const po of [-0.3, 0, 0.3]) {
              whitePicketBuckets[ci].push({ x: x + cosR * po, y: baseY, z: z - sinR * po, rotY, scale: 1 });
            }
          } else {
            for (const off of [-0.52, 0.52]) {
              woodPostBuckets[ci].push({ x: x + cosR * off, y: baseY, z: z - sinR * off, rotY, scale: 1 });
            }
            for (const ry of [0.28, 0.62]) {
              woodRailBuckets[ci].push({ x, y: baseY + ry, z, rotY, scale: 1 });
            }
          }
        }
      }
    }

    await this._addChunkedInstancedProp('/models/props/tall_grass.glb', grassBuckets, {
      targetHeight: 0.78,
      castShadow: false,
      fallbackColor: 0x16a34a,
      isGrass: true,
    });
    await this._addChunkedInstancedProp('/models/props/tree_oak.glb', oakBuckets, {
      targetHeight: 3.0,
      fallbackColor: 0x22c55e,
    });
    await this._addChunkedInstancedProp('/models/props/tree_pine.glb', pineBuckets, {
      targetHeight: 3.4,
      fallbackColor: 0x15803d,
    });
    await this._addChunkedInstancedProp('/models/props/rock_prop.glb', rockBuckets, {
      targetHeight: 1.05,
      fallbackColor: 0x78716c,
    });

    const unitBoxGeo = this._cachedGeo('cliff:unitBox', () => {
      const g = new THREE.BoxGeometry(1, 1, 1);
      g.translate(0, 0.5, 0);
      return g;
    });
    this._emitChunkedBatches(cliffBaseBuckets, unitBoxGeo, this._stdMat(0x334155, { flatShading: true }), {
      castShadow: true,
      receiveShadow: true,
    });
    this._emitChunkedBatches(cliffTopBuckets, unitBoxGeo, this._stdMat(0x475569, { flatShading: true }), {
      castShadow: true,
      receiveShadow: true,
    });

    // Fences (Town white picket & Route timber)
    const whiteWoodMat = this._stdMat(0xf8fafc, { flatShading: true });
    const postGeo = this._cachedGeo('pokered:fencePost', () => {
      const shaft = new THREE.BoxGeometry(0.16, 0.74, 0.16);
      shaft.translate(0, 0.37, 0);
      const cap = new THREE.ConeGeometry(0.13, 0.12, 4);
      cap.rotateY(Math.PI * 0.25);
      cap.translate(0, 0.8, 0);
      return mergeGeoParts([shaft, cap]);
    });
    const whiteRailGeo = this._boxGeo(TILE_SIZE, 0.1, 0.08);
    const picketGeo = this._cachedGeo('pokered:fencePicket', () => {
      const slat = new THREE.BoxGeometry(0.11, 0.58, 0.05);
      slat.translate(0, 0.35, 0);
      const tip = new THREE.ConeGeometry(0.075, 0.1, 4);
      tip.rotateY(Math.PI * 0.25);
      tip.scale(1.0, 1.0, 0.45);
      tip.translate(0, 0.69, 0);
      return mergeGeoParts([slat, tip]);
    });

    this._emitChunkedBatches(whitePostBuckets, postGeo, whiteWoodMat, { castShadow: false, receiveShadow: true });
    this._emitChunkedBatches(whiteRailBuckets, whiteRailGeo, whiteWoodMat, { castShadow: false, receiveShadow: true });
    this._emitChunkedBatches(whitePicketBuckets, picketGeo, whiteWoodMat, { castShadow: false, receiveShadow: true });

    const woodPostGeo = this._cachedGeo('pokered:woodPost', () => {
      const g = new THREE.BoxGeometry(0.2, 0.88, 0.2);
      g.translate(0, 0.44, 0);
      return g;
    });
    const woodRailGeo = this._boxGeo(TILE_SIZE, 0.11, 0.1);
    this._emitChunkedBatches(woodPostBuckets, woodPostGeo, this._stdMat(0x78350f, { flatShading: true }), {
      castShadow: false,
      receiveShadow: true,
    });
    this._emitChunkedBatches(woodRailBuckets, woodRailGeo, this._stdMat(0x92400e, { flatShading: true }), {
      castShadow: false,
      receiveShadow: true,
    });

    // Flowers (bright 3-blossom clusters across every FLOWER tile)
    const leafGeo = this._cachedGeo('pokered:flowerLeaf', () => {
      const parts = [];
      for (let li = 0; li < 6; li++) {
        const ang = (li / 6) * Math.PI * 2;
        const blade = new THREE.ConeGeometry(0.095, 0.3, 4);
        blade.rotateX(Math.PI * 0.42);
        blade.scale(1.0, 0.45, 1.0);
        blade.translate(0, 0.045, 0.15);
        blade.rotateY(ang);
        parts.push(blade);
      }
      return mergeGeoParts(parts);
    });
    const blossomCenters = [
      { x: 0, y: 0.19, z: 0, s: 1.08 },
      { x: -0.14, y: 0.135, z: 0.1, s: 0.82 },
      { x: 0.14, y: 0.145, z: -0.09, s: 0.86 },
    ];
    const petalGeo = this._cachedGeo('pokered:flowerPetals', () => {
      const parts = [];
      for (const bc of blossomCenters) {
        for (let pi = 0; pi < 5; pi++) {
          const ang = (pi / 5) * Math.PI * 2;
          const petal = new THREE.SphereGeometry(0.056 * bc.s, 6, 5);
          petal.scale(1.05, 0.55, 1.38);
          petal.translate(0, 0, 0.075 * bc.s);
          petal.rotateX(-0.18);
          petal.rotateY(ang);
          petal.translate(bc.x, bc.y, bc.z);
          parts.push(petal);
        }
      }
      return mergeGeoParts(parts);
    });
    const stamenGeo = this._cachedGeo('pokered:flowerStamen', () => {
      const parts = [];
      for (const bc of blossomCenters) {
        const dome = new THREE.SphereGeometry(0.044 * bc.s, 6, 5);
        dome.scale(1.0, 0.75, 1.0);
        dome.translate(bc.x, bc.y + 0.015, bc.z);
        parts.push(dome);
      }
      return mergeGeoParts(parts);
    });

    const flowerBaseBuckets = flowerBuckets.map((list) =>
      list.map(({ x, y, z, rotY, scale }) => ({ x, y, z, rotY, scale }))
    );
    this._emitChunkedBatches(flowerBaseBuckets, leafGeo, this._stdMat(0x22c55e, { flatShading: true }), {
      castShadow: false,
      receiveShadow: true,
    });
    this._emitChunkedBatches(flowerBuckets, petalGeo, this._stdMat(0xffffff, { flatShading: true }), {
      castShadow: false,
      receiveShadow: true,
    });
    this._emitChunkedBatches(
      flowerBaseBuckets,
      stamenGeo,
      this._stdMat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 0.25 }),
      { castShadow: false, receiveShadow: false }
    );
  }

  _buildGroundClutter() {
    // Handled cleanly by chunked FLOWER and TALL_GRASS instanced batches.
  }

  async _spawnPlayer() {
    this.trainer = await instantiateModel('/models/trainer.glb', { targetHeight: 1.58 });
    const spawnPos = getDoorExitPosition('house_1f');
    this.trainerPos.set(spawnPos.x, getEffectiveGroundHeight(spawnPos.x, spawnPos.z), spawnPos.z);
    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.play('Idle');

    // Glowing Surfboard + water-ripple ring attached to player (visible only when surfActive)
    const boardGrp = new THREE.Group();
    const boardMat = this._stdMat(0x06b6d4, {
      roughness: 0.25,
      metalness: 0.15,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
    });
    const stripeMat = this._stdMat(0xf8fafc, {
      roughness: 0.35,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.35,
    });
    const boardGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.09, 14);
    boardGeo.scale(0.95, 1.0, 2.25);
    const boardMesh = new THREE.Mesh(boardGeo, boardMat);
    boardMesh.position.y = 0.05;
    boardGrp.add(boardMesh);

    const stripeMesh = new THREE.Mesh(this._boxGeo(0.16, 0.1, 1.5), stripeMat);
    stripeMesh.position.y = 0.06;
    boardGrp.add(stripeMesh);

    boardGrp.visible = this.surfActive;
    this.surfboardMesh = boardGrp;
    this.trainer.root.add(boardGrp);

    const rippleGeo = new THREE.RingGeometry(0.66, 0.94, 24);
    rippleGeo.rotateX(-Math.PI / 2);
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.68,
    });
    this.surfRippleMesh = new THREE.Mesh(rippleGeo, rippleMat);
    this.surfRippleMesh.position.y = 0.03;
    this.surfRippleMesh.visible = this.surfActive;
    this.trainer.root.add(this.surfRippleMesh);

    this.group.add(this.trainer.root);
  }

  async _spawnNpcsAndTrainers() {
    const npcList = Array.isArray(NPCS) ? NPCS : Object.values(NPCS || {});
    for (const npc of npcList) {
      if (npc?.interiorId) continue;
      const x = npc.x ?? npc.pos?.x ?? 0;
      const z = npc.z ?? npc.pos?.z ?? 0;
      if (!MAP_ALIGNED) continue;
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
      this.obstacles.push({ x, z, radius: 0.5 });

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
      if (!MAP_ALIGNED) continue;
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
      const obstacleRef = { x, z, radius: 0.52 };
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
    if (!MAP_ALIGNED) return;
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
        radius: 0.52,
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
    if (!MAP_ALIGNED) return;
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
    // Collect real TALL_GRASS tiles per encounter zone id from pokeredWorldGrid
    const zoneGrassTiles = new Map();
    for (let tz = 0; tz < POKERED_H; tz++) {
      for (let tx = 0; tx < POKERED_W; tx++) {
        if (getPokeredTile(tx, tz) !== TILE_CODES.TALL_GRASS) continue;
        const mapInfo = getPokeredMapAt(tx, tz);
        const zObj = this._resolveZoneByMapKey(mapInfo?.key, tx, tz);
        if (!zObj) continue;
        let arr = zoneGrassTiles.get(zObj.id);
        if (!arr) {
          arr = [];
          zoneGrassTiles.set(zObj.id, arr);
        }
        arr.push(tileToWorld(tx, tz));
      }
    }

    for (let zi = 0; zi < ZONES.length; zi++) {
      const zone = ZONES[zi];
      if (zone.isWater) continue;
      const spId =
        zone.pool?.find((id) => Boolean(SPECIES[id])) ||
        zone.slots?.find((s) => Boolean(SPECIES[s.speciesId]))?.speciesId;
      if (!spId) continue;

      const grassTiles = zoneGrassTiles.get(zone.id);
      if (grassTiles && grassTiles.length > 0) {
        const pt = grassTiles[Math.floor(grassTiles.length * 0.5)];
        await this._createWildInstance(zone, spId, pt.x, pt.z, {
          x: pt.x,
          z: pt.z,
          hw: TILE_SIZE * 0.45,
          hd: TILE_SIZE * 0.45,
        });
      } else if (MAP_ALIGNED) {
        const patches = zone.grassPatches;
        if (Array.isArray(patches) && patches.length > 0) {
          const homePatch = patches[zi % patches.length];
          await this._createWildInstance(zone, spId, homePatch.x, homePatch.z, homePatch);
        }
      }
    }
  }

  async _createWildInstance(zone, speciesId, x, z, homePatch = null) {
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
      homePatch,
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
    if (!MAP_ALIGNED) return;
    const staticsList =
      Array.isArray(STATIC_ENCOUNTERS) && STATIC_ENCOUNTERS.length > 0
        ? STATIC_ENCOUNTERS
        : FALLBACK_STATICS;

    for (const stat of staticsList) {
      if (stat.interiorId) continue;
      const spec = SPECIES[stat.speciesId];
      const groundY = getEffectiveGroundHeight(stat.x, stat.z);
      const isFloating =
        stat.isMewtwo ||
        stat.speciesId === 'articunojoe' ||
        stat.speciesId === 'zapdosjoe' ||
        stat.speciesId === 'moltresjoe';
      const baseY = groundY + (stat.isMewtwo ? 0.95 : isFloating ? 0.45 : 0.02);

      const inst = await instantiateModel(
        spec?.modelUrl || `/models/creatures/${stat.speciesId}.glb`,
        {
          targetHeight:
            spec?.targetHeight ||
            (stat.isMewtwo ? 1.72 : stat.speciesId === 'snorlaxjoe' ? 1.85 : 1.35),
          fallbackColor: stat.isMewtwo ? 0xfef08a : 0x38bdf8,
        }
      );
      inst.root.position.set(stat.x, baseY, stat.z);
      inst.play('Idle');
      this.group.add(inst.root);

      const isDefeated =
        this.defeatedStatics.has(stat.id) ||
        Boolean(stat.aliasId && this.defeatedStatics.has(stat.aliasId));

      const entity = {
        data: stat,
        id: stat.id,
        aliasId: stat.aliasId || null,
        speciesId: stat.speciesId,
        level: stat.level,
        isMewtwo: Boolean(stat.isMewtwo),
        isFloating,
        inst,
        x: stat.x,
        baseY,
        z: stat.z,
        defeated: isDefeated,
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
      if (code === 'Space') e.preventDefault();
      this.keys.add(code);
      if (
        !e.repeat &&
        (code === 'KeyF' || code === 'Space' || code === 'Enter' || code === 'KeyZ') &&
        this.currentPrompt &&
        !this._trainerAlertPending
      ) {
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
      const moveSpeed = this.bikeActive ? 11.6 : sprinting ? 9.6 : 6.2;

      const camFwdX = -Math.sin(this.cameraYaw);
      const camFwdZ = -Math.cos(this.cameraYaw);
      const camRightX = Math.cos(this.cameraYaw);
      const camRightZ = -Math.sin(this.cameraYaw);

      let mx = camFwdX * forward + camRightX * strafe;
      let mz = camFwdZ * forward + camRightZ * strafe;
      const len = Math.hypot(mx, mz);

      const curPx = this.trainerPos.x;
      const curPz = this.trainerPos.z;
      const onCyclingRoad = !this.surfActive && this._isOnCyclingRoad(curPx, curPz);
      const cyclingDriftZ = onCyclingRoad && forward <= 0 ? 2.2 * dt : 0;

      if (len > 0.01 || cyclingDriftZ > 0) {
        if (len > 0.01) {
          mx /= len;
          mz /= len;
        } else {
          mx = 0;
          mz = 1;
        }

        const nx =
          len > 0.01
            ? this.trainerPos.x + mx * moveSpeed * dt
            : this.trainerPos.x;
        const nz =
          (len > 0.01
            ? this.trainerPos.z + mz * moveSpeed * dt
            : this.trainerPos.z) + cyclingDriftZ;
        const hopLedge =
          !this.surfActive && len > 0.01
            ? this._checkLedgeHop(
                this.trainerPos.x,
                this.trainerPos.z,
                nx,
                nz,
                mx,
                mz
              )
            : null;

        if (hopLedge) {
          const fx = hopLedge.dirX || 0;
          const fz = hopLedge.dirZ ?? 1;
          const tx = fz;
          const tz = -fx;
          const curT =
            (this.trainerPos.x - hopLedge.x) * tx +
            (this.trainerPos.z - hopLedge.z) * tz;
          const maxSpan = Math.max(0, hopLedge.halfWidth - 0.35);
          const clampedT = THREE.MathUtils.clamp(curT, -maxSpan, maxSpan);
          const landDist = 1.05 * TILE_SIZE;
          const rawLandX = hopLedge.x + tx * clampedT + fx * landDist;
          const rawLandZ = hopLedge.z + tz * clampedT + fz * landDist;
          const landTarget = this._resolveCollisions(
            rawLandX,
            rawLandZ,
            0.36,
            true
          );
          this._ledgeJump = {
            startX: this.trainerPos.x,
            startY: this.trainerPos.y,
            startZ: this.trainerPos.z,
            endX: landTarget.x,
            endY: getEffectiveGroundHeight(landTarget.x, landTarget.z, this.surfActive),
            endZ: landTarget.z,
            t: 0,
            duration: 0.42,
          };
          this.trainerYaw = Math.atan2(fx, fz);
          this.trainer.play('Run', { timeScale: 1.15 });
          audio.playLedgeHop?.();
        } else {
          let targetX = nx;
          let targetZ = nz;
          let guardTriggered = false;

          // Guard barrier before starter: keep player in Pallet Town and block Route 1 north exit
          if (!this.hasStarter) {
            const nt = worldToTile(nx, nz);
            if (nt.tz < 236 || (nt.tz === 236 && nt.tx >= 59 && nt.tx <= 62 && nz < 79.0)) {
              targetZ = Math.max(targetZ, 79.2);
              guardTriggered = true;
            }
          }

          if (!this.surfActive) {
            const tTile = worldToTile(targetX, targetZ);
            this._facingWater = getPokeredTile(tTile.tx, tTile.tz) === TILE_CODES.WATER;
          } else {
            this._facingWater = false;
          }

          const resolved = this._resolveCollisions(targetX, targetZ, 0.36);
          const movedDist = Math.hypot(
            resolved.x - this.trainerPos.x,
            resolved.z - this.trainerPos.z
          );
          const intendedDist = Math.hypot(
            nx - this.trainerPos.x,
            nz - this.trainerPos.z
          );
          const blockedDist = Math.hypot(resolved.x - targetX, resolved.z - targetZ);

          if (!guardTriggered && !this._facingWater && intendedDist > 0.001 && blockedDist > intendedDist * 0.55 && movedDist < intendedDist * 0.35) {
            audio.playBump?.();
          }

          this.trainerPos.x = resolved.x;
          this.trainerPos.z = resolved.z;

          if (
            !this.surfActive &&
            !this.bikeActive &&
            this.keyItems.has('bicycle') &&
            this._isOnCyclingRoad(this.trainerPos.x, this.trainerPos.z)
          ) {
            this.setBikeActive(true);
            this.callbacks.onBikeAutoMount?.(true);
          }

          if (this.surfActive) {
            const curT = worldToTile(this.trainerPos.x, this.trainerPos.z);
            const curCode = getPokeredTile(curT.tx, curT.tz);
            if (curCode === TILE_CODES.WATER) {
              this._surfEnteredWater = true;
            } else if (this._surfEnteredWater && isWalkableTileCode(curCode)) {
              this.setSurfActive(false);
              this.callbacks.onSurfStateChange?.(false);
            }
          }

          this.trainerPos.y = getEffectiveGroundHeight(
            this.trainerPos.x,
            this.trainerPos.z,
            this.surfActive
          );

          if (len > 0.01) {
            const targetYaw = Math.atan2(mx, mz);
            let diff = targetYaw - this.trainerYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            this.trainerYaw += diff * Math.min(1, dt * 20);
          }

          this.trainer.play(this.bikeActive || sprinting ? 'Run' : 'Walk', {
            timeScale: this.bikeActive ? 1.25 : sprinting ? 1.15 : 1.0,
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

          const curT = worldToTile(this.trainerPos.x, this.trainerPos.z);
          const inWater = this.surfActive && getPokeredTile(curT.tx, curT.tz) === TILE_CODES.WATER;

          let encounterZone = null;
          if (inWater) {
            const curMap = getPokeredMapAt(curT.tx, curT.tz);
            const isCeruleanRiver = curMap?.key === 'CeruleanCity' || curMap?.key === 'Route24';
            encounterZone = isCeruleanRiver
              ? getEncounterZoneById('cerulean_river') ||
                getEncounterZoneById('route_19_21_water')
              : getEncounterZoneById('route_19_21_water');
          } else {
            encounterZone = this._getGrassPatchAt(this.trainerPos.x, this.trainerPos.z)?.zone || null;
          }

          if (encounterZone && movedDist > 0 && this.repelSteps > 0) {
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

          if (encounterZone && this.encounterCooldown <= 0) {
            this.grassStepAccum += movedDist;
            if (this.grassStepAccum > 4.6) {
              this.grassStepAccum = 0;
              const rateProb = Math.min(
                0.85,
                Math.max(0.18, ((encounterZone.encounterRate ?? 20) / 256) * 4.5)
              );
              if (Math.random() < rateProb) {
                const rolled = rollPokeredEncounter(encounterZone);
                let spId = rolled?.speciesId;
                let lvl = rolled?.level;
                if (!spId || !SPECIES[spId]) {
                  const validPool = (encounterZone.pool || []).filter((id) => Boolean(SPECIES[id]));
                  if (validPool.length > 0) {
                    spId = validPool[Math.floor(Math.random() * validPool.length)];
                    const minL = encounterZone.levelRange?.[0] ?? 3;
                    const maxL = encounterZone.levelRange?.[1] ?? minL;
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
          } else if (!encounterZone) {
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

    if (this.surfActive) {
      if (this.surfboardMesh) {
        this.surfboardMesh.visible = true;
        this.surfboardMesh.position.y = 0.04 + Math.sin(elapsed * 4.4) * 0.02;
      }
      if (this.surfRippleMesh) {
        this.surfRippleMesh.visible = true;
        const rs = 1.0 + Math.sin(elapsed * 5.2) * 0.14;
        this.surfRippleMesh.scale.set(rs, rs, 1);
      }
    }

    this._frameCount = (this._frameCount + 1) | 0;
    const cullRadius = this.animCullRadius;
    const cullSq = cullRadius * cullRadius;
    const px = this.trainerPos.x;
    const pz = this.trainerPos.z;
    this._updateVisibilityCulling(false);

    if (this.grassSwayEnabled && (this._frameCount & 1) === 0 && this.grassBatches.length > 0) {
      for (let bi = 0; bi < this.grassBatches.length; bi++) {
        const batch = this.grassBatches[bi];
        if (typeof batch.cx === 'number') {
          const bdx = batch.cx - px;
          const bdz = batch.cz - pz;
          if (bdx * bdx + bdz * bdz > batch.radius * batch.radius) continue;
        }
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
        if (d.doorId === 'cerulean_cave' && !this.hallOfFame) continue;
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
      }
    }
    for (let i = 0; i < this.worldGateEntities.length; i++) {
      const g = this.worldGateEntities[i];
      if (!g.blocked || !g.guardInst) continue;
      const dx = g.x - px;
      const dz = g.z - pz;
      if (dx * dx + dz * dz <= cullSq) {
        g.guardInst.update(dt);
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
          if (w.homePatch) {
            const p = w.homePatch;
            w.pos.set(
              p.x + (Math.random() - 0.5) * 2 * Math.max(0.3, p.hw - 0.45),
              0,
              p.z + (Math.random() - 0.5) * 2 * Math.max(0.3, p.hd - 0.45)
            );
          } else {
            w.pos.set(
              w.zone.center.x + (Math.random() - 0.5) * 3.6,
              0,
              w.zone.center.z + (Math.random() - 0.5) * 3.6
            );
          }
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
            if (w.homePatch) {
              w.pos.x = THREE.MathUtils.clamp(
                w.pos.x,
                w.homePatch.x - Math.max(0.25, w.homePatch.hw - 0.35),
                w.homePatch.x + Math.max(0.25, w.homePatch.hw - 0.35)
              );
              w.pos.z = THREE.MathUtils.clamp(
                w.pos.z,
                w.homePatch.z - Math.max(0.25, w.homePatch.hd - 0.35),
                w.homePatch.z + Math.max(0.25, w.homePatch.hd - 0.35)
              );
            }
            w.pos.y = getEffectiveGroundHeight(w.pos.x, w.pos.z);
            w.inst.root.position.copy(w.pos);
            w.inst.root.rotation.y = Math.atan2(dx, dz);
            w.inst.play('Walk');
          }
        } else {
          w.waitTimer -= dt;
          w.inst.play('Idle');
          if (w.waitTimer <= 0) {
            if (w.homePatch) {
              const p = w.homePatch;
              w.target.set(
                p.x + (Math.random() - 0.5) * 2 * Math.max(0.3, p.hw - 0.4),
                0,
                p.z + (Math.random() - 0.5) * 2 * Math.max(0.3, p.hd - 0.4)
              );
            } else {
              const ang = Math.random() * Math.PI * 2;
              const r = Math.random() * Math.max(1.2, w.zone.radius - 1.5);
              w.target.set(
                w.zone.center.x + Math.cos(ang) * r,
                0,
                w.zone.center.z + Math.sin(ang) * r
              );
            }
            w.moving = true;
          }
        }
        w.inst.update(dt);
      }

      if (dSq < 33.64) {
        const dTrainer = Math.sqrt(dSq);
        if (dTrainer < 5.8 && dTrainer < nearestDist) {
          nearestDist = dTrainer;
          const spName = SPECIES[w.speciesId]?.name || w.speciesId;
          nearestWildLabel = `Wild ${spName} (Lv.${w.level})`;
        }
        if (
          dTrainer < 1.35 &&
          this.encounterCooldown <= 0 &&
          !this._trainerAlertPending &&
          this._isInGrassPatch(px, pz)
        ) {
          this.encounterCooldown = 3.0;
          this.callbacks.onTriggerEncounter?.(w.speciesId, w.level, w);
          return;
        }
      }
    }

    this.callbacks.onNearbyCreature?.(nearestWildLabel);

    if (this._inspectTopDown) {
      const h = this._inspectTopDown.height || 60;
      this.camera.position.set(px, this.trainerPos.y + h, pz + 0.01);
      this.camera.lookAt(px, this.trainerPos.y, pz);
      return;
    }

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
          if (dot > 0.72 && this._hasLineOfSight(t.x, t.z, px, pz, t.obstacleRef)) {
            this._triggerTrainerSightAlert(t);
            return;
          }
        }
      }
    }
  }

  _hasLineOfSight(ax, az, bx, bz, ignoreObstacle = null) {
    const dx = bx - ax;
    const dz = bz - az;
    const segLenSq = dx * dx + dz * dz;
    if (segLenSq < 1e-4) return true;

    const dist = Math.sqrt(segLenSq);
    const steps = Math.max(2, Math.ceil(dist / 0.55));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const sx = ax + dx * t;
      const sz = az + dz * t;
      const { tx, tz } = worldToTile(sx, sz);
      const code = getPokeredTile(tx, tz);
      if (
        code === TILE_CODES.TREE ||
        code === TILE_CODES.CLIFF ||
        code === TILE_CODES.BUILDING ||
        (code === TILE_CODES.CUT_TREE && !isCutTreeCleared(tx, tz, this.cutBushesCleared))
      ) {
        return false;
      }
    }

    for (let i = 0; i < this.obstacles.length; i++) {
      const obs = this.obstacles[i];
      if (!obs || obs === ignoreObstacle) continue;
      if (obs.isActive && !obs.isActive()) continue;
      if (Math.hypot(obs.x - ax, obs.z - az) < 0.72) continue;

      if (typeof obs.hw === 'number' && typeof obs.hd === 'number') {
        const minX = obs.x - obs.hw;
        const maxX = obs.x + obs.hw;
        const minZ = obs.z - obs.hd;
        const maxZ = obs.z + obs.hd;
        let tmin = 0;
        let tmax = 1;

        if (Math.abs(dx) < 1e-8) {
          if (ax < minX || ax > maxX) continue;
        } else {
          const invDx = 1 / dx;
          let t1 = (minX - ax) * invDx;
          let t2 = (maxX - ax) * invDx;
          if (t1 > t2) [t1, t2] = [t2, t1];
          tmin = Math.max(tmin, t1);
          tmax = Math.min(tmax, t2);
          if (tmin > tmax) continue;
        }

        if (Math.abs(dz) < 1e-8) {
          if (az < minZ || az > maxZ) continue;
        } else {
          const invDz = 1 / dz;
          let t1 = (minZ - az) * invDz;
          let t2 = (maxZ - az) * invDz;
          if (t1 > t2) [t1, t2] = [t2, t1];
          tmin = Math.max(tmin, t1);
          tmax = Math.min(tmax, t2);
          if (tmin > tmax) continue;
        }

        return false;
      }

      const r = obs.radius || 0;
      if (r < 0.4) continue;
      const d = distToSegment(obs.x, obs.z, ax, az, bx, bz);
      if (d < r * 0.92) {
        return false;
      }
    }
    return true;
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

    // 4. Static Copollamons (Snorlax blockers)
    for (const stat of this.staticEntities) {
      if (stat.defeated) continue;
      const d = Math.hypot(this.trainerPos.x - stat.x, this.trainerPos.z - stat.z);
      const maxRange = stat.isMewtwo ? 4.0 : stat.speciesId === 'snorlaxjoe' ? 3.8 : 3.4;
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

    // 5. Cuttable Bushes (KANTO_CUT_BUSHES)
    for (const b of this.cutBushEntities) {
      if (b.cleared || this.cutBushesCleared.has(b.id)) continue;
      const d = Math.hypot(this.trainerPos.x - b.x, this.trainerPos.z - b.z);
      if (d < Math.min(bestDist, 2.8)) {
        bestDist = d;
        const canCut =
          this.keyItems.has('hm01_cut') &&
          this.badges.has(HM_REQUIREMENTS.hm01_cut || 'cascade_badge');
        best = {
          kind: 'cut_bush',
          id: b.id,
          bush: b.data,
          canCut,
          label: canCut
            ? 'Cut Bush (HM01 Cut)'
            : 'Thorny Tree (Needs HM01 Cut + Cascade Badge)',
        };
      }
    }

    // 6. Active World Progression Gates (KANTO_WORLD_GATES)
    for (const g of this.worldGateEntities) {
      if (!this._isWorldGateBlocked(g.data)) continue;
      const d = Math.hypot(this.trainerPos.x - g.x, this.trainerPos.z - g.z);
      const gatePromptRange = Math.max(3.2, (g.data.radius || 2.6) + 1.0);
      if (d < gatePromptRange && d < bestDist + 0.5) {
        bestDist = d;
        best = {
          kind: 'world_gate',
          id: g.id,
          gate: g.data,
          label: `Talk to ${g.data.blockedSpeaker || g.data.name || 'Guard'}`,
        };
      }
    }

    // 7. Water Edge (Surf & Fishing prompt when facing deep water)
    if (!best && !this.surfActive) {
      const fx = Math.sin(this.trainerYaw);
      const fz = Math.cos(this.trainerYaw);
      let facingWater = this._facingWater;
      let facingSurfZoneWater = false;
      for (const probeDist of [0.9, 1.45, 2.0]) {
        const wx = this.trainerPos.x + fx * probeDist;
        const wz = this.trainerPos.z + fz * probeDist;
        const wt = worldToTile(wx, wz);
        if (getPokeredTile(wt.tx, wt.tz) === TILE_CODES.WATER) {
          facingWater = true;
          facingSurfZoneWater = true;
          break;
        }
      }
      if (facingWater) {
        const canSurf =
          facingSurfZoneWater &&
          this.keyItems.has('hm03_surf') &&
          this.badges.has(HM_REQUIREMENTS.hm03_surf || 'soul_badge');
        const rodId = this.keyItems.has('super_rod')
          ? 'super_rod'
          : this.keyItems.has('good_rod')
          ? 'good_rod'
          : this.keyItems.has('old_rod')
          ? 'old_rod'
          : null;
        const canFish = Boolean(rodId);
        best = {
          kind: 'water_edge',
          id: 'surf_water',
          label: canSurf
            ? 'Use HM03 Surf'
            : facingSurfZoneWater
            ? 'Deep Water (Needs HM03 Surf + Soul Badge)'
            : canFish
            ? 'Fish Here (Non-Surfable Waters)'
            : 'Deep Water (Non-Surfable)',
          canSurf,
          canFish,
          rodId,
        };
      }
    }

    const nearHeal = best?.kind === 'heal';
    if (nearHeal !== this.nearShrine) {
      this.nearShrine = nearHeal;
      this.callbacks.onShrineProximity?.(nearHeal);
    }

    const nextKey = best
      ? `${best.kind}:${best.id}:${best.defeated ? 1 : 0}:${best.canSurf ? 1 : 0}:${best.canCut ? 1 : 0}:${best.label || ''}`
      : '';
    if (nextKey !== this._promptKey) {
      this._promptKey = nextKey;
      this.currentPrompt = best;
      this.callbacks.onInteractionPrompt?.(best);
    }
  }

  _isOnCyclingRoad(x, z) {
    const { tx, tz } = worldToTile(x, z);
    const mapInfo = getPokeredMapAt(tx, tz);
    const key = mapInfo?.key;
    if (key === 'Route17') return true;
    const code = getPokeredTile(tx, tz);
    if (code === TILE_CODES.BRIDGE && (key === 'Route16' || key === 'Route18')) return true;
    if (key === 'Route16' && tx < 127) return true;
    if (key === 'Route18' && tx < 127) return true;
    return false;
  }

  _resolveZoneByMapKey(mapKey, tx, tz) {
    if (!mapKey) return null;
    if (typeof kantoEncMod.getEncounterZoneByMapKey === 'function') {
      const found = kantoEncMod.getEncounterZoneByMapKey(mapKey, { tx, tz, isWater: Boolean(this.surfActive) });
      if (found) return found;
    }
    if (mapKey === 'Route2' && typeof tz === 'number' && tz >= 108 && tz <= 144) {
      const vf = getEncounterZoneById?.('viridian_forest');
      if (vf) return vf;
    }
    const encId = MAP_KEY_TO_ENCOUNTER_ID[mapKey];
    if (encId && typeof getEncounterZoneById === 'function') {
      const z = getEncounterZoneById(encId);
      if (z) return z;
    }
    const normalized = mapKey.toLowerCase();
    return ZONES.find((z) => z.id.replace(/_/g, '') === normalized) || null;
  }

  _computeZoneLabel(_activeZone) {
    const { tx, tz } = worldToTile(this.trainerPos.x, this.trainerPos.z);
    return getPokeredMapAt(tx, tz)?.name || 'Kanto Region';
  }

  _getGrassPatchAt(x, z) {
    const { tx, tz } = worldToTile(x, z);
    if (getPokeredTile(tx, tz) !== TILE_CODES.TALL_GRASS) return null;
    const mapInfo = getPokeredMapAt(tx, tz);
    const zone = this._resolveZoneByMapKey(mapInfo?.key, tx, tz);
    if (!zone) return null;
    return { zone, patch: null };
  }

  _isInGrassPatch(x, z) {
    return Boolean(this._getGrassPatchAt(x, z));
  }

  _getZoneAt(x, z) {
    const grassHit = this._getGrassPatchAt(x, z);
    if (grassHit) return grassHit.zone;
    const { tx, tz } = worldToTile(x, z);
    const mapInfo = getPokeredMapAt(tx, tz);
    return this._resolveZoneByMapKey(mapInfo?.key, tx, tz);
  }

  _isTileSolid(tx, tz, ignoreLedges = false) {
    const code = getPokeredTile(tx, tz);
    if (
      ignoreLedges &&
      (code === TILE_CODES.LEDGE_DOWN ||
        code === TILE_CODES.LEDGE_LEFT ||
        code === TILE_CODES.LEDGE_RIGHT)
    ) {
      return false;
    }
    if (code === TILE_CODES.CUT_TREE) {
      return !isCutTreeCleared(tx, tz, this.cutBushesCleared);
    }
    return isSolidPokeredTile(tx, tz, { canSurf: this.surfActive, canCut: false });
  }

  _checkLedgeHop(px, pz, nx, nz, mx, mz) {
    for (let i = 0; i < POKERED_LEDGES.length; i++) {
      const ledge = POKERED_LEDGES[i];
      const fx = ledge.dirX || 0;
      const fz = ledge.dirZ ?? 1;
      const tx = fz;
      const tz = -fx;

      const moveDot = mx * fx + mz * fz;
      if (moveDot <= 0.25) continue;

      const nextAlongT = (nx - ledge.x) * tx + (nz - ledge.z) * tz;
      if (Math.abs(nextAlongT) > ledge.halfWidth + 0.15) continue;

      const prevAlongF = (px - ledge.x) * fx + (pz - ledge.z) * fz;
      const nextAlongF = (nx - ledge.x) * fx + (nz - ledge.z) * fz;
      if (
        prevAlongF >= -1.35 &&
        prevAlongF <= -0.5 &&
        nextAlongF >= -1.15 &&
        nextAlongF <= 0.1
      ) {
        return ledge;
      }
    }
    return null;
  }

  _resolveCollisions(x, z, playerRad = 0.36, ignoreLedges = false) {
    let rx = Math.max(WORLD_BOUNDS.minX + playerRad, Math.min(WORLD_BOUNDS.maxX - playerRad, x));
    let rz = Math.max(WORLD_BOUNDS.minZ + playerRad, Math.min(WORLD_BOUNDS.maxZ - playerRad, z));

    // Fast 3x3 neighborhood tile-AABB push-out (2 passes prevent inner-corner wedging)
    const half = TILE_SIZE * 0.5;
    const expand = half + playerRad;
    for (let pass = 0; pass < 2; pass++) {
      const { tx: centerTx, tz: centerTz } = worldToTile(rx, rz);
      for (let dtz = -1; dtz <= 1; dtz++) {
        for (let dtx = -1; dtx <= 1; dtx++) {
          const ntx = centerTx + dtx;
          const ntz = centerTz + dtz;
          if (!this._isTileSolid(ntx, ntz, ignoreLedges)) continue;
          const tc = tileToWorld(ntx, ntz);
          const dx = rx - tc.x;
          const dz = rz - tc.z;
          if (Math.abs(dx) < expand && Math.abs(dz) < expand) {
            const overlapX = expand - Math.abs(dx);
            const overlapZ = expand - Math.abs(dz);
            if (overlapX < overlapZ) {
              rx = tc.x + (dx >= 0 ? expand : -expand);
            } else {
              rz = tc.z + (dz >= 0 ? expand : -expand);
            }
          }
        }
      }
    }

    if (!ignoreLedges) {
      for (let i = 0; i < POKERED_LEDGES.length; i++) {
        const ledge = POKERED_LEDGES[i];
        const fx = ledge.dirX || 0;
        const fz = ledge.dirZ ?? 1;
        const tx = fz;
        const tz = -fx;
        const alongT = (rx - ledge.x) * tx + (rz - ledge.z) * tz;
        if (Math.abs(alongT) <= ledge.halfWidth + playerRad * 0.5) {
          const alongF = (rx - ledge.x) * fx + (rz - ledge.z) * fz;
          const minFDist = (ledge.thickness || 0.45) + playerRad;
          if (Math.abs(alongF) < minFDist) {
            const prevAlongF =
              (this.trainerPos.x - ledge.x) * fx + (this.trainerPos.z - ledge.z) * fz;
            const targetAlongF = prevAlongF >= 0 ? minFDist : -minFDist;
            const deltaF = targetAlongF - alongF;
            rx += fx * deltaF;
            rz += fz * deltaF;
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
      const statRad = stat.speciesId === 'snorlaxjoe' ? 1.5 : 0.75;
      const minD = statRad + playerRad;
      if (d < minD && d > 1e-4) {
        rx = stat.x + (dx / d) * minD;
        rz = stat.z + (dz / d) * minD;
      }
    }

    // Prevent stepping onto non-walkable tiles
    if (!canWalkAt(rx, rz, this.surfActive, this.cutBushesCleared)) {
      if (canWalkAt(rx, this.trainerPos.z, this.surfActive, this.cutBushesCleared)) {
        rz = this.trainerPos.z;
      } else if (canWalkAt(this.trainerPos.x, rz, this.surfActive, this.cutBushesCleared)) {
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
      surfActive: this.surfActive,
      bikeActive: this.bikeActive,
      zones: ZONES.map((z) => ({
        id: z.id,
        name: z.name,
        biome: z.biome,
        x: z.center.x,
        z: z.center.z,
        radius: z.radius,
        isWater: Boolean(z.isWater),
        grassPatches: z.grassPatches || [],
      })),
      landmarks: this.landmarks,
      roads: ACTIVE_ROADS,
      bridges: ACTIVE_BRIDGES,
      seaRoutes: ACTIVE_SEA_ROUTES,
      cutBushes: this.cutBushEntities
        .filter((b) => !b.cleared && !this.cutBushesCleared.has(b.id))
        .map((b) => ({ id: b.id, x: b.x, z: b.z })),
      worldGates: this.worldGateEntities
        .filter((g) => this._isWorldGateBlocked(g.data))
        .map((g) => ({ id: g.id, x: g.x, z: g.z })),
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
