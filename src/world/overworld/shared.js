/**
 * Overworld shared data and pure helpers: door/gate/landmark tables, map-key encounter mapping,
 * terrain height + walkability, small geometry/material utilities. Extracted verbatim from
 * ../overworld.js; every top-level binding is exported for the method modules.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ensureIndexedGeometry } from '../../engine/mergeStaticMeshes.js';
import * as kantoEncMod from '../../data/kantoEncounters.js';
import * as kantoMapMod from '../../data/kantoMapData.js';
import {
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  WORLD_BOUNDS,
  TILE_CODES,
  POKERED_LEDGES,
  POKERED_CUT_TREES,
  POKERED_MAP_RECTS,
  POKERED_WARPS,
  tileToWorld,
  worldToTile,
  getPokeredTile,
  getPokeredMapAt,
  canWalkPokeredTile,
} from '../../data/pokeredWorldGrid.js';
import * as trainersMod from '../../data/trainers.js';


export const {
  KANTO_ENCOUNTER_ZONES = [],
  getEncounterZoneById,
  getEncounterZoneByMapKey,
  rollPokeredEncounter,
} = kantoEncMod;

export const HM_REQUIREMENTS = kantoMapMod.HM_REQUIREMENTS || {
  hm01_cut: 'cascade_badge',
  hm02_fly: 'thunder_badge',
  hm03_surf: 'soul_badge',
  hm04_strength: 'rainbow_badge',
  hm05_flash: 'boulder_badge',
};

export const MAP_ALIGNED = (kantoMapMod.WORLD_BOUNDS?.maxX ?? 0) > 200;

export const RED_WALK_TILES_PER_SEC = 59.73 / 16;
export const RED_BIKE_TILES_PER_SEC = 59.73 / 8;
export const RED_OVERWORLD_WALK_SPEED = RED_WALK_TILES_PER_SEC * TILE_SIZE;
export const RED_OVERWORLD_BIKE_SPEED = RED_BIKE_TILES_PER_SEC * TILE_SIZE;
export const RED_OVERWORLD_SPRINT_SPEED = RED_OVERWORLD_WALK_SPEED * 1.5;

export const WARP_DEST_TO_DOOR = {
  REDS_HOUSE_1F: { doorId: 'house_1f', roomId: 'house_1f', label: "{PLAYER}'s House", kind: 'house' },
  BLUES_HOUSE: { doorId: 'rival_house', roomId: 'rival_house', label: "{RIVAL}'s House", kind: 'house' },
  OAKS_LAB: { doorId: 'prof_lab', roomId: 'prof_lab', label: "Prof. Joe's Lab", kind: 'lab' },
  VIRIDIAN_POKECENTER: { doorId: 'joe_center', roomId: 'joe_center', label: 'Viridian Joe-Center', kind: 'center' },
  VIRIDIAN_MART: { doorId: 'joe_mart', roomId: 'joe_mart', label: 'Viridian Joe-Mart', kind: 'mart' },
  VIRIDIAN_SCHOOL_HOUSE: { doorId: 'viridian_school_house', roomId: 'viridian_school_house', label: 'Viridian Trainer School', kind: 'house' },
  VIRIDIAN_NICKNAME_HOUSE: { doorId: 'viridian_nickname_house', roomId: 'viridian_nickname_house', label: 'Viridian Nickname House', kind: 'house' },
  VIRIDIAN_GYM: { doorId: 'viridian_gym', roomId: 'viridian_gym', label: 'Viridian Gym', kind: 'gym' },
  PEWTER_POKECENTER: { doorId: 'joe_center_pewter', roomId: 'joe_center', label: 'Pewter Joe-Center', kind: 'center' },
  PEWTER_MART: { doorId: 'joe_mart_pewter', roomId: 'joe_mart', label: 'Pewter Joe-Mart', kind: 'mart' },
  PEWTER_GYM: { doorId: 'pewter_gym', roomId: 'pewter_gym', label: 'Pewter Gym', kind: 'gym' },
  MUSEUM_1F: { doorId: 'pewter_museum', roomId: 'pewter_museum', label: 'Pewter Museum of Science', kind: 'museum' },
  PEWTER_NIDORAN_HOUSE: { doorId: 'pewter_nidoran_house', roomId: 'pewter_nidoran_house', label: 'Pewter Nidoranjoe House', kind: 'house' },
  PEWTER_SPEECH_HOUSE: { doorId: 'pewter_speech_house', roomId: 'pewter_speech_house', label: 'Pewter Town House', kind: 'house' },
  MT_MOON_POKECENTER: { doorId: 'joe_center_mtmoon', roomId: 'joe_center', label: 'Mt. Moon Joe-Center', kind: 'center' },
  MT_MOON_1F: { doorId: 'mt_moon', roomId: 'mt_moon', label: 'Mt. Moon', kind: 'cave' },
  CERULEAN_POKECENTER: { doorId: 'joe_center_cerulean', roomId: 'joe_center', label: 'Cerulean Joe-Center', kind: 'center' },
  CERULEAN_MART: { doorId: 'joe_mart_cerulean', roomId: 'joe_mart', label: 'Cerulean Joe-Mart', kind: 'mart' },
  CERULEAN_GYM: { doorId: 'cerulean_gym', roomId: 'cerulean_gym', label: 'Cerulean Gym', kind: 'gym' },
  BIKE_SHOP: { doorId: 'bike_shop', roomId: 'bike_shop', label: 'Miracle Cycle Bike Shop', kind: 'shop' },
  CERULEAN_TRADE_HOUSE: { doorId: 'cerulean_trade_house', roomId: 'cerulean_trade_house', label: 'Cerulean Trade House', kind: 'house' },
  CERULEAN_BADGE_HOUSE: { doorId: 'cerulean_badge_house', roomId: 'cerulean_badge_house', label: 'Cerulean Badge House', kind: 'house' },
  BILLS_HOUSE: { doorId: 'bills_cottage', roomId: 'bills_cottage', label: "Bill's Sea Cottage", kind: 'house' },
  CERULEAN_CAVE_1F: { doorId: 'cerulean_cave', roomId: 'cerulean_cave', label: 'Cerulean Cave', kind: 'cave' },
  DAYCARE: { doorId: 'route5_daycare', roomId: 'route5_daycare', label: 'Route 5 Copollamon Daycare', kind: 'house' },
  UNDERGROUND_PATH_ROUTE_5: { doorId: 'underground_5_6_n', roomId: 'underground_path_route5', label: 'Underground Path (Route 5)', kind: 'underground' },
  UNDERGROUND_PATH_ROUTE_6: { doorId: 'underground_5_6_s', roomId: 'underground_path_route6', label: 'Underground Path (Route 6)', kind: 'underground' },
  UNDERGROUND_PATH_ROUTE_7: { doorId: 'underground_7_8_w', roomId: 'underground_path_route7', label: 'Underground Path (Route 7)', kind: 'underground' },
  UNDERGROUND_PATH_ROUTE_8: { doorId: 'underground_7_8_e', roomId: 'underground_path_route8', label: 'Underground Path (Route 8)', kind: 'underground' },
  VERMILION_POKECENTER: { doorId: 'joe_center_vermilion', roomId: 'joe_center', label: 'Vermilion Joe-Center', kind: 'center' },
  VERMILION_MART: { doorId: 'joe_mart_vermilion', roomId: 'joe_mart', label: 'Vermilion Joe-Mart', kind: 'mart' },
  VERMILION_GYM: { doorId: 'vermilion_gym', roomId: 'vermilion_gym', label: 'Vermilion Gym', kind: 'gym' },
  POKEMON_FAN_CLUB: { doorId: 'vermilion_fan_club', roomId: 'vermilion_fan_club', label: 'Copollamon Fan Club', kind: 'house' },
  VERMILION_PIDGEY_HOUSE: { doorId: 'vermilion_pidgey_house', roomId: 'vermilion_pidgey_house', label: 'Vermilion Pidgeyjoe House', kind: 'house' },
  VERMILION_OLD_ROD_HOUSE: { doorId: 'vermilion_old_rod_house', roomId: 'vermilion_old_rod_house', label: 'Vermilion Fishing Guru', kind: 'house' },
  VERMILION_TRADE_HOUSE: { doorId: 'vermilion_trade_house', roomId: 'vermilion_trade_house', label: 'Vermilion Trade House', kind: 'house' },
  VERMILION_DOCK: { doorId: 'ss_anne', roomId: 'vermilion_dock', label: 'Vermilion Harbor Dock', kind: 'ship' },
  SAFFRON_POKECENTER: { doorId: 'joe_center_saffron', roomId: 'joe_center', label: 'Saffron Joe-Center', kind: 'center' },
  SAFFRON_MART: { doorId: 'joe_mart_saffron', roomId: 'joe_mart', label: 'Saffron Joe-Mart', kind: 'mart' },
  SAFFRON_GYM: { doorId: 'saffron_gym', roomId: 'saffron_gym', label: 'Saffron Gym', kind: 'gym' },
  FIGHTING_DOJO: { doorId: 'fighting_dojo', roomId: 'fighting_dojo', label: 'Saffron Fighting Dojo', kind: 'dojo' },
  SILPH_CO_1F: { doorId: 'silph_co', roomId: 'silph_co', label: 'Silph Joe Co. HQ', kind: 'lab' },
  COPYCATS_HOUSE_1F: { doorId: 'copycats_house_1f', roomId: 'copycats_house_1f', label: "Copycat's House", kind: 'house' },
  SAFFRON_PIDGEY_HOUSE: { doorId: 'saffron_pidgey_house', roomId: 'saffron_pidgey_house', label: 'Saffron Pidgeyjoe House', kind: 'house' },
  MR_PSYCHICS_HOUSE: { doorId: 'mr_psychics_house', roomId: 'mr_psychics_house', label: "Mr. Psychic's House", kind: 'house' },
  CELADON_POKECENTER: { doorId: 'joe_center_celadon', roomId: 'joe_center', label: 'Celadon Joe-Center', kind: 'center' },
  CELADON_MART_1F: { doorId: 'celadon_dept', roomId: 'celadon_dept', label: 'Celadon Dept. Store', kind: 'mart' },
  GAME_CORNER: { doorId: 'joe_corner', roomId: 'joe_corner', label: 'Celadon Joe Corner', kind: 'corner' },
  GAME_CORNER_PRIZE_ROOM: { doorId: 'joe_corner_prize_room', roomId: 'joe_corner_prize_room', label: 'Joe Corner Prize Exchange', kind: 'corner' },
  CELADON_MANSION_1F: { doorId: 'celadon_mansion', roomId: 'celadon_mansion', label: 'Celadon Condominiums', kind: 'house' },
  CELADON_GYM: { doorId: 'celadon_gym', roomId: 'celadon_gym', label: 'Celadon Gym', kind: 'gym' },
  CELADON_DINER: { doorId: 'celadon_diner', roomId: 'celadon_diner', label: 'Celadon Diner', kind: 'house' },
  CELADON_CHIEF_HOUSE: { doorId: 'celadon_chief_house', roomId: 'celadon_chief_house', label: 'Celadon Team Rocket House', kind: 'house' },
  CELADON_HOTEL: { doorId: 'celadon_hotel', roomId: 'celadon_hotel', label: 'Celadon Hotel', kind: 'house' },
  ROCK_TUNNEL_POKECENTER: { doorId: 'joe_center_r10', roomId: 'joe_center', label: 'Route 10 Joe-Center', kind: 'center' },
  ROCK_TUNNEL_1F: { doorId: 'rock_tunnel_n', roomId: 'rock_tunnel', label: 'Rock Tunnel', kind: 'cave' },
  POWER_PLANT: { doorId: 'power_plant', roomId: 'power_plant', label: 'Copolla Power Plant', kind: 'lab' },
  LAVENDER_POKECENTER: { doorId: 'joe_center_lavender', roomId: 'joe_center', label: 'Lavender Joe-Center', kind: 'center' },
  LAVENDER_MART: { doorId: 'joe_mart_lavender', roomId: 'joe_mart', label: 'Lavender Joe-Mart', kind: 'mart' },
  POKEMON_TOWER_1F: { doorId: 'pokemon_tower', roomId: 'pokemon_tower', label: 'Copollamon Tower', kind: 'tower' },
  MR_FUJIS_HOUSE: { doorId: 'fuji_house', roomId: 'fuji_house', label: "Mr. Fuji's Volunteer House", kind: 'house' },
  LAVENDER_CUBONE_HOUSE: { doorId: 'lavender_cubone_house', roomId: 'lavender_cubone_house', label: 'Lavender Cubonejoe House', kind: 'house' },
  NAME_RATERS_HOUSE: { doorId: 'name_raters_house', roomId: 'name_raters_house', label: "Name Rater's House", kind: 'house' },
  FUCHSIA_POKECENTER: { doorId: 'joe_center_fuchsia', roomId: 'joe_center', label: 'Fuchsia Joe-Center', kind: 'center' },
  FUCHSIA_MART: { doorId: 'joe_mart_fuchsia', roomId: 'joe_mart', label: 'Fuchsia Joe-Mart', kind: 'mart' },
  FUCHSIA_GYM: { doorId: 'fuchsia_gym', roomId: 'fuchsia_gym', label: 'Fuchsia Gym', kind: 'gym' },
  WARDENS_HOUSE: { doorId: 'warden_house', roomId: 'warden_house', label: "Safari Warden's House", kind: 'house' },
  SAFARI_ZONE_GATE: { doorId: 'safari_secret_house', roomId: 'safari_zone_gate', label: 'Safari Zone Gate', kind: 'house' },
  FUCHSIA_BILLS_GRANDPAS_HOUSE: { doorId: 'fuchsia_bills_grandpas_house', roomId: 'fuchsia_bills_grandpas_house', label: "Bill's Grandpa's House", kind: 'house' },
  FUCHSIA_MEETING_ROOM: { doorId: 'fuchsia_meeting_room', roomId: 'fuchsia_meeting_room', label: 'Safari Meeting Room', kind: 'house' },
  FUCHSIA_GOOD_ROD_HOUSE: { doorId: 'fuchsia_good_rod_house', roomId: 'fuchsia_good_rod_house', label: 'Fishing Brother House', kind: 'house' },
  CINNABAR_POKECENTER: { doorId: 'joe_center_cinnabar', roomId: 'joe_center', label: 'Cinnabar Joe-Center', kind: 'center' },
  CINNABAR_MART: { doorId: 'joe_mart_cinnabar', roomId: 'joe_mart', label: 'Cinnabar Joe-Mart', kind: 'mart' },
  CINNABAR_GYM: { doorId: 'cinnabar_gym', roomId: 'cinnabar_gym', label: 'Cinnabar Gym', kind: 'gym' },
  POKEMON_MANSION_1F: { doorId: 'pokemon_mansion', roomId: 'pokemon_mansion', label: 'Copollamon Mansion', kind: 'lab' },
  CINNABAR_LAB: { doorId: 'cinnabar_lab', roomId: 'cinnabar_lab', label: 'Cinnabar Research Lab', kind: 'lab' },
  VIRIDIAN_FOREST_SOUTH_GATE: { doorId: 'viridian_forest_s', roomId: 'viridian_forest_south_gate', label: 'Viridian Forest (South Gate)', kind: 'cave' },
  VIRIDIAN_FOREST_NORTH_GATE: { doorId: 'viridian_forest_n', roomId: 'viridian_forest_north_gate', label: 'Viridian Forest (North Gate)', kind: 'cave' },
  ROUTE_2_GATE: { doorId: 'route2_gate_s', roomId: 'route2_gate', label: 'Route 2 Gatehouse', kind: 'house' },
  ROUTE_5_GATE: { doorId: 'route5_gate_s', roomId: 'route5_gate', label: 'Route 5 Saffron Gate', kind: 'house' },
  ROUTE_6_GATE: { doorId: 'route6_gate_s', roomId: 'route6_gate', label: 'Route 6 Saffron Gate', kind: 'house' },
  ROUTE_7_GATE: { doorId: 'route7_gate_w', roomId: 'route7_gate', label: 'Route 7 Saffron Gate', kind: 'house' },
  ROUTE_8_GATE: { doorId: 'route8_gate_w', roomId: 'route8_gate', label: 'Route 8 Saffron Gate', kind: 'house' },
  ROUTE_11_GATE_1F: { doorId: 'route11_gate_1f_w', roomId: 'route11_gate_1f', label: 'Route 11 Gatehouse', kind: 'house' },
  ROUTE_12_GATE_1F: { doorId: 'route12_gate_1f_s', roomId: 'route12_gate_1f', label: 'Route 12 Gatehouse', kind: 'house' },
  ROUTE_12_SUPER_ROD_HOUSE: { doorId: 'route12_super_rod_house', roomId: 'route12_super_rod_house', label: 'Route 12 Fishing Guru House', kind: 'house' },
  ROUTE_15_GATE_1F: { doorId: 'route15_gate_1f_w', roomId: 'route15_gate_1f', label: 'Route 15 Gatehouse', kind: 'house' },
  ROUTE_16_GATE_1F: { doorId: 'route16_gate_1f_w', roomId: 'route16_gate_1f', label: 'Route 16 Cycling Gate', kind: 'house' },
  ROUTE_18_GATE_1F: { doorId: 'route18_gate_1f_w', roomId: 'route18_gate_1f', label: 'Route 18 Cycling Gate', kind: 'house' },
  ROUTE_22_GATE: { doorId: 'route22_gate_s', roomId: 'route22_gate', label: 'Route 22 League Badge Gate', kind: 'house' },
  DIGLETTS_CAVE_ROUTE_2: { doorId: 'digletts_cave', roomId: 'digletts_cave_route2', label: "Diglettjoe's Cave (North)", kind: 'cave' },
  DIGLETTS_CAVE_ROUTE_11: { doorId: 'digletts_cave_s', roomId: 'digletts_cave_route11', label: "Diglettjoe's Cave (South)", kind: 'cave' },
  ROUTE_2_TRADE_HOUSE: { doorId: 'route2_aide_house', roomId: 'route2_aide_house', label: 'Route 2 Aide House', kind: 'house' },
  ROUTE_16_FLY_HOUSE: { doorId: 'route16_fly_house', roomId: 'route16_fly_house', label: 'Route 16 Secret House', kind: 'house' },
  SEAFOAM_ISLANDS_1F: { doorId: 'seafoam_islands', roomId: 'seafoam_islands', label: 'Seafoam Islands', kind: 'cave' },
  VICTORY_ROAD_1F: { doorId: 'victory_road_s', roomId: 'victory_road', label: 'Victory Road', kind: 'cave' },
  INDIGO_PLATEAU_LOBBY: { doorId: 'indigo_lobby', roomId: 'indigo_lobby', label: 'Indigo Plateau League Hall', kind: 'summit' },
};

export const SYNTH_DOORS = (() => {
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

export const ACTIVE_DOORS = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_DOORS)
  ? kantoMapMod.KANTO_DOORS
  : SYNTH_DOORS;

export const ACTIVE_LANDMARKS = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_LANDMARKS)
  ? kantoMapMod.KANTO_LANDMARKS
  : ACTIVE_DOORS.map((d) => ({
      id: d.doorId === 'house_1f' ? 'pallet_house' : d.doorId === 'rival_house' ? 'pallet_rival' : d.doorId,
      kind: d.kind || 'house',
      label: d.label,
      x: d.x,
      z: d.z - TILE_SIZE * 1.5,
      doorId: d.doorId,
    }));

export const ACTIVE_CUT_BUSHES =
  MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_CUT_BUSHES) && kantoMapMod.KANTO_CUT_BUSHES.length >= POKERED_CUT_TREES.length
    ? kantoMapMod.KANTO_CUT_BUSHES
    : POKERED_CUT_TREES;

export const CERULEAN_CAVE_DOOR = ACTIVE_DOORS.find((d) => d.doorId === 'cerulean_cave');
export const RAW_ACTIVE_WORLD_GATES = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_WORLD_GATES)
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
        blockedSpeaker: 'Prof. Joe',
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
        radius: 2.0,
        orientation: 'ns',
        flagOrCondition: 'hallOfFame',
        blockedSpeaker: 'Cerulean Cave Guard',
        blockedLines: [
          'Only trainers who have defeated the Indigo League and entered the Hall of Fame may enter Cerulean Cave!',
          'An immensely powerful Copollamon slumbers deep within...',
        ],
      },
    ];

export const ACTIVE_WORLD_GATES = RAW_ACTIVE_WORLD_GATES.map((g) => {
  if (g && g.id === 'gate_cerulean_cave' && CERULEAN_CAVE_DOOR) {
    return {
      ...g,
      x: CERULEAN_CAVE_DOOR.x,
      z: CERULEAN_CAVE_DOOR.exitZ ?? CERULEAN_CAVE_DOOR.z + 1.4,
      orientation: 'ns',
      radius: 2.0,
      hw: 1.35,
      hd: 0.65,
    };
  }
  return g;
});

export const ACTIVE_TOWNS = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_TOWNS)
  ? kantoMapMod.KANTO_TOWNS
  : POKERED_MAP_RECTS.filter((r) => r.tileset === 'PLATEAU' || /Town|City|Island|Plateau/.test(r.name)).map((r) => {
      const c = tileToWorld(r.tx + r.w * 0.5, r.tz + r.h * 0.5);
      return { id: r.id, name: r.name, x: c.x, z: c.z, r: Math.max(r.w, r.h) * TILE_SIZE * 0.45 };
    });

export const ACTIVE_BRIDGES = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_BRIDGES) ? kantoMapMod.KANTO_BRIDGES : [];
export const ACTIVE_SEA_ROUTES = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_SEA_ROUTES) ? kantoMapMod.KANTO_SEA_ROUTES : [];
export const ACTIVE_ROADS = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_ROADS) ? kantoMapMod.KANTO_ROADS : [];

export const {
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

export const SEA_Y = -0.55;
export const WATER_PROBE_DISTS = [0.9, 1.45, 2.0];
export const CHUNK_COLS = 4;
export const CHUNK_ROWS = 4;
export const CHUNK_TILE_W = Math.ceil(POKERED_W / CHUNK_COLS); // 85
export const CHUNK_TILE_H = Math.ceil(POKERED_H / CHUNK_ROWS); // 90

export const CUT_TREE_BY_TILE = new Map();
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

export const TOWN_MAP_KEYS = new Set([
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

export const HIGHLAND_MAP_KEYS = new Set([
  'MtMoon',
  'Route3',
  'Route4',
  'Route9',
  'Route10',
  'Route23',
  'IndigoPlateau',
]);

export const MAP_KEY_TO_ENCOUNTER_ID = {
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

export const FALLBACK_STATICS = [];

export function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function mergeGeoParts(parts) {
  const normalized = parts.map((g) => ensureIndexedGeometry(g));
  const merged = mergeGeometries(normalized, false);
  for (let i = 0; i < parts.length; i++) {
    normalized[i].dispose();
    parts[i].dispose();
  }
  return merged;
}

export function hash2D(ix, iz, seed = 0) {
  const h = Math.sin(ix * 127.1 + iz * 311.7 + seed * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

export function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? clamp01((wx * vx + wz * vz) / lenSq) : 0;
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

// Precomputed set of cliff tiles directly behind cave mouths or Lavender Tower stairs
// whose visual terrain height should stay flush with the approach ground instead of rising to 0.72.
export const FLAT_APPROACH_CLIFF_SET = (() => {
  const set = new Set(['333,120', '334,120', '335,120']);
  for (const d of ACTIVE_DOORS) {
    if (d.kind !== 'cave') continue;
    const { tx, tz } = worldToTile(d.x, d.z);
    if (tz > 0 && getPokeredTile(tx, tz - 1) === TILE_CODES.CLIFF) {
      set.add(`${tx},${tz - 1}`);
    }
  }
  return set;
})();

// Precomputed per-tile heights for fast smooth bilinear terrain sampling
export const POKERED_TILE_HEIGHTS = (() => {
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
      } else if (code === TILE_CODES.CLIFF && !FLAT_APPROACH_CLIFF_SET.has(`${tx},${tz}`)) {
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

export function isPierBridgeDeckTile(tx, tz) {
  if (tz <= 0 || tz >= POKERED_H - 1) return false;
  const code = getPokeredTile(tx, tz);
  if (code === TILE_CODES.BRIDGE) return true;
  const n = getPokeredTile(tx, tz - 1);
  const s = getPokeredTile(tx, tz + 1);
  return (
    (code === TILE_CODES.FENCE && (n === TILE_CODES.DOOR || n === TILE_CODES.BRIDGE) && s === TILE_CODES.BRIDGE) ||
    (code === TILE_CODES.DOOR && n === TILE_CODES.BRIDGE && s === TILE_CODES.FENCE)
  );
}

export function getEffectiveGroundHeight(x, z, surfActive = false) {
  const { tx, tz } = worldToTile(x, z);
  const code = getPokeredTile(tx, tz);
  const terrainY = getTerrainHeight(x, z);
  if (isPierBridgeDeckTile(tx, tz)) {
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

export function isCutTreeCleared(tx, tz, cutClearedSet) {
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

export function parseFacingYaw(raw) {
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

export function createAlertSprite() {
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

export const _fastLambertCache = new WeakMap();

/**
 * Converts matte MeshStandardMaterial instances from loaded GLB props/foliage
 * into cached MeshLambertMaterial instances for faster shading and instanced batching.
 */
export function toFastLambertIfMatte(mat) {
  if (!mat) return mat;
  if (Array.isArray(mat)) return mat.map(toFastLambertIfMatte);
  if (!mat.isMeshStandardMaterial) return mat;
  if (
    (mat.metalness ?? 0) > 0.15 ||
    mat.normalMap ||
    mat.roughnessMap ||
    mat.metalnessMap ||
    mat.envMap
  ) {
    return mat;
  }
  const cached = _fastLambertCache.get(mat);
  if (cached) return cached;
  const lambert = new THREE.MeshLambertMaterial({
    color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
    map: mat.map || null,
    emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
    emissiveIntensity: mat.emissiveIntensity ?? 1,
    emissiveMap: mat.emissiveMap || null,
    vertexColors: !!mat.vertexColors,
    transparent: !!mat.transparent,
    opacity: mat.opacity ?? 1,
    alphaTest: mat.alphaTest ?? 0,
    side: mat.side ?? THREE.FrontSide,
    flatShading: !!mat.flatShading,
    depthWrite: mat.depthWrite ?? true,
  });
  if (mat.name) lambert.name = mat.name;
  _fastLambertCache.set(mat, lambert);
  return lambert;
}
