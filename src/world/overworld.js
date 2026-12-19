import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeStaticGroupMeshes } from '../engine/mergeStaticMeshes.js';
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
import { ITEMS, getItemModelUrl } from '../data/items.js';
import { audio } from '../engine/audio.js';
import { buildPokeredTerrainMesh, buildPokeredWaterMesh } from './terrainRenderer.js';
import {
  createCoherentMaterialFactory,
  buildUnclaimedTownBuildings,
  buildDetailedGateArches,
  buildPalletWelcomeArch,
  getJoeBuildingSignMaterial,
} from './townArchitecture.js';
import {
  buildDetailedCliffs,
  buildDetailedBridges,
  buildDetailedLedges,
  buildDetailedFences,
  buildGroundAccents,
  buildJoeStatues,
  buildMtRushJoeAndTotems,
  buildJoeVendingMachines,
  createJoePennant,
  buildJoeSkyCloud,
} from './envStructures.js';
import { CutsceneRunner } from './cutsceneRunner.js';
import {
  playPalletOakRescue,
  playOverworldTrainerDeparture,
  playSSAnneDeparture,
  playStoryNpcStepAside,
  playSnorlaxLeave,
  playPewterGuideEscort,
} from './overworldCutscenes.js';

const {
  KANTO_ENCOUNTER_ZONES = [],
  getEncounterZoneById,
  getEncounterZoneByMapKey,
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

const RED_WALK_TILES_PER_SEC = 59.73 / 16;
const RED_BIKE_TILES_PER_SEC = 59.73 / 8;
const RED_OVERWORLD_WALK_SPEED = RED_WALK_TILES_PER_SEC * TILE_SIZE;
const RED_OVERWORLD_BIKE_SPEED = RED_BIKE_TILES_PER_SEC * TILE_SIZE;
const RED_OVERWORLD_SPRINT_SPEED = RED_OVERWORLD_WALK_SPEED * 1.5;

const WARP_DEST_TO_DOOR = {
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

const CERULEAN_CAVE_DOOR = ACTIVE_DOORS.find((d) => d.doorId === 'cerulean_cave');
const RAW_ACTIVE_WORLD_GATES = MAP_ALIGNED && Array.isArray(kantoMapMod.KANTO_WORLD_GATES)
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

const ACTIVE_WORLD_GATES = RAW_ACTIVE_WORLD_GATES.map((g) => {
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
const WATER_PROBE_DISTS = [0.9, 1.45, 2.0];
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

function isTextEntryTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
}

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

// Precomputed set of cliff tiles directly behind cave mouths or Lavender Tower stairs
// whose visual terrain height should stay flush with the approach ground instead of rising to 0.72.
const FLAT_APPROACH_CLIFF_SET = (() => {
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

function isPierBridgeDeckTile(tx, tz) {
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

function getEffectiveGroundHeight(x, z, surfActive = false) {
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

const _fastLambertCache = new WeakMap();

/**
 * Converts matte MeshStandardMaterial instances from loaded GLB props/foliage
 * into cached MeshLambertMaterial instances for faster shading and instanced batching.
 */
function toFastLambertIfMatte(mat) {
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
    this.staticChunkObjects = [];
    this.props = [];
    this.wildCreatures = [];
    this.npcEntities = [];
    this.storyEntities = [];
    this.storyFlags = new Set();
    this.trainerEntities = [];
    this.defeatedTrainers = new Set();
    this.ssAnneGroup = null;
    this.ssAnneObstacle = null;
    this.cutscene = new CutsceneRunner({
      scene,
      vfx,
      audio,
      getGroundY: (x, z) => getEffectiveGroundHeight(x, z),
    });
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
    this.poisonStepAccum = 0;
    this.grassStepAccum = 0;
    this.repelStepAccum = 0;
    this.repelSteps = 0;
    this.leadLevel = 1;
    this.encounterCooldown = 0;
    this.doorCooldown = 0;
    this._guardCooldown = 0;
    this._pewterGuideCooldown = 0;
    this._cyclingWarnCooldown = 0;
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
    this._grassSwayUniforms = {
      uGrassTime: { value: 0 },
      uGrassSwayAmp: { value: 1.0 },
    };
    this._cachedMinimapZones = null;
    this._spatialCellSize = 8;
    this._obstacleGrid = null;
    this._obstacleGridCount = -1;
    this._obstacleSeen = null;
    this._dynamicObstacles = [];
    this._ledgeGrid = null;
    this._ledgeSeen = null;
    this._spatialStamp = 0;

    this._frameCount = 0;
    // Pre-filtered active-nearby entity lists (rebuilt by _rebuildNearbyLists)
    this._nearbyDirty = true;
    this._nearbyDoors = [];
    this._nearbyNpcs = [];
    this._nearbyStory = [];
    this._nearbyGates = [];
    this._nearbyOrbs = [];
    this._nearbyStatic = [];
    this._nearbyWild = [];
    this._nearbyTrainers = [];
    this._deadWild = [];
    this._nearbyLenSig = '';
    this._promptLastX = NaN;
    this._promptLastZ = NaN;
    this._promptLastYaw = NaN;
    this._promptLastZone = null;
    this._lastCullX = Infinity;
    this._lastCullZ = Infinity;
    this._camDesiredPos = new THREE.Vector3();
    this._scratchVec3 = new THREE.Vector3();
    this._scratchDummy = new THREE.Object3D();
    this._scratchMat4 = new THREE.Matrix4();
    this._resolvedPos = { x: 0, z: 0 };
    this._lastZoneTx = NaN;
    this._lastZoneTz = NaN;
    this._lastZoneLabel = 'Pallet Town';
    this._archGeos = new Map();
    this._archMats = new Map();
    this._animatedPennants = [];
    this._joeNeonMarqueeMats = [];
    this._joeSkyCloud = null;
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
    if (!this._stdMatFn) {
      this._stdMatFn = createCoherentMaterialFactory(this._cachedMat.bind(this));
    }
    return this._stdMatFn(color, opts);
  }

  _initTileSets() {
    this.functionalDoorSet = new Set();
    for (const d of this.doors) {
      const tiles =
        Array.isArray(d.pairTiles) && d.pairTiles.length > 0
          ? d.pairTiles
          : (() => {
              const { tx, tz } = worldToTile(d.x, d.z);
              return [[tx, tz]];
            })();
      let minTx = Infinity;
      let maxTx = -Infinity;
      let minTz = Infinity;
      let maxTz = -Infinity;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [tx, tz] of tiles) {
        this.functionalDoorSet.add(`${tx},${tz}`);
        if (tx < minTx) minTx = tx;
        if (tx > maxTx) maxTx = tx;
        if (tz < minTz) minTz = tz;
        if (tz > maxTz) maxTz = tz;
        const p = tileToWorld(tx, tz);
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      if (Array.isArray(d.pairTiles) && d.pairTiles.length > 0) {
        d._cx = (minX + maxX) * 0.5;
        d._cz = (minZ + maxZ) * 0.5;
        d._hw = (maxX - minX) * 0.5;
        d._hd = (maxZ - minZ) * 0.5;
        d._spanX = maxTx - minTx + 1;
        d._spanZ = maxTz - minTz + 1;
      } else {
        d._cx = d.x;
        d._cz = d.z;
        d._hw = 0;
        d._hd = 0;
        d._spanX = 1;
        d._spanZ = 1;
      }
    }
    this.excludeCliffSet = new Set();
    for (const lm of this.landmarks) {
      if (lm.kind !== 'cave' && lm.id !== 'lavender_tower') continue;
      const door = lm.doorId ? this.doors.find((d) => d.doorId === lm.doorId) : null;
      const refX = door ? door.x : lm.x;
      const refZ = door ? door.z : lm.z;
      const { tx: dtx, tz: dtz } = worldToTile(refX, refZ);
      for (let tx = dtx - 1; tx <= dtx + 1; tx++) {
        const tz = dtz - 1;
        if (
          tx >= 0 &&
          tx < POKERED_W &&
          tz >= 0 &&
          tz < POKERED_H &&
          getPokeredTile(tx, tz) === TILE_CODES.CLIFF
        ) {
          this.excludeCliffSet.add(`${tx},${tz}`);
        }
      }
    }
  }

  async init() {
    this._initTileSets();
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
    await this._preloadNearbyEntityModels(85);
    this._bindInput();
    this._installInspectHook();
    this._updateVisibilityCulling(true);
  }

  setActive(isActive) {
    this.active = isActive;
    this.group.visible = isActive;
    if (!isActive) {
      this.keys.clear();
      this.draggingOrbit = false;
      if (this._ledgeJump) {
        // Land the hop instead of freezing the player mid-air over the ledge tile.
        const j = this._ledgeJump;
        this.trainerPos.set(j.endX, j.endY, j.endZ);
        this._ledgeJump = null;
      }
      this._clearTrainerApproach();
      this.cutscene?.cancel?.();
    } else if (this.trainer) {
      this._restoreApproachedTrainers();
      this._updateVisibilityCulling(true);
      this._snapCamera();
    }
  }

  /** Walk undefeated trainers that approached the player back to their post (e.g. after a whiteout or flee). */
  _restoreApproachedTrainers() {
    for (const t of this.trainerEntities || []) {
      const home = t._approachHome;
      if (!home) continue;
      t._approachHome = null;
      if (t.defeated) continue;
      t.x = home.x;
      t.z = home.z;
      t.yaw = home.yaw;
      t.y = getEffectiveGroundHeight(t.x, t.z);
      if (t.inst?.root) {
        t.inst.root.position.set(t.x, t.y, t.z);
        t.inst.root.rotation.y = t.yaw;
      }
      if (t.obstacleRef) {
        t.obstacleRef.x = t.x;
        t.obstacleRef.z = t.z;
      }
    }
    this._nearbyDirty = true;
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
        self._lastCullX = Infinity;
        self._lastCullZ = Infinity;
        self._updateVisibilityCulling(true);
        return this.getState();
      },
      setTopDown(enabled, height = 60) {
        self._inspectTopDown = enabled ? { height: Number(height) || 60 } : null;
        self._updateVisibilityCulling(true);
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

  getGroundY(x, z, surfActive = false) {
    return getEffectiveGroundHeight(x, z, surfActive);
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
    this._lastCullX = Infinity;
    this._lastCullZ = Infinity;
    this._updateVisibilityCulling(true);
    if (this.active) {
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
    this.poisonStepAccum = 0;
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
    this.poisonStepAccum = 0;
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
    this._grassSwayUniforms.uGrassSwayAmp.value = this.grassSwayEnabled ? 1.0 : 0.0;

    for (const instMesh of this.instancedBatches) {
      if (instMesh.userData?.defaultCastShadow) {
        instMesh.castShadow = q === 'high';
      }
    }
    if (this.pondMesh) {
      const receiveWaterShadow = q === 'high';
      this.pondMesh.traverse((o) => {
        if (o.isMesh) o.receiveShadow = receiveWaterShadow;
      });
    }
    if (!this.grassSwayEnabled) {
      this._resetGrassSway();
    }
  }

  _resetGrassSway() {
    this._grassSwayUniforms.uGrassSwayAmp.value = 0.0;
  }

  _attachGrassSwayShader(material) {
    if (!material) return material;
    const patchSingle = (srcMat) => {
      const mat = srcMat.clone();
      const prevKey =
        typeof srcMat.customProgramCacheKey === 'function' ? srcMat.customProgramCacheKey() : '';
      const prevCompile = srcMat.onBeforeCompile;
      mat.customProgramCacheKey = () => `${prevKey}|pokered-grass-sway-v1`;
      mat.onBeforeCompile = (shader, renderer) => {
        if (typeof prevCompile === 'function') {
          prevCompile.call(mat, shader, renderer);
        }
        shader.uniforms.uGrassTime = this._grassSwayUniforms.uGrassTime;
        shader.uniforms.uGrassSwayAmp = this._grassSwayUniforms.uGrassSwayAmp;
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
uniform float uGrassTime;
uniform float uGrassSwayAmp;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
#ifdef USE_INSTANCING
{
  float grassH = max(0.0, transformed.y);
  float grassPhase = instanceMatrix[3].x * 0.65 + instanceMatrix[3].z * 0.5;
  float grassSway = sin(uGrassTime * 2.5 + grassPhase) * 0.09 * uGrassSwayAmp;
  transformed.x += grassSway * grassH;
  transformed.z += grassSway * 0.5 * grassH;
}
#endif`
          );
      };
      mat.needsUpdate = true;
      return mat;
    };
    return Array.isArray(material) ? material.map(patchSingle) : patchSingle(material);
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
        // March forward in small steps; abort at the first solid non-water tile
        // (fence, tree, cut tree, ledge, building) so Surf can't hop through obstacles.
        for (let dist = 0.35; dist <= 3.2 + 1e-6; dist += 0.35) {
          const wx = this.trainerPos.x + fx * dist;
          const wz = this.trainerPos.z + fz * dist;
          const wt = worldToTile(wx, wz);
          if (wt.tx === curTile.tx && wt.tz === curTile.tz) continue;
          const code = getPokeredTile(wt.tx, wt.tz);
          if (code !== TILE_CODES.WATER && this._isTileSolid(wt.tx, wt.tz)) break;
          if (code === TILE_CODES.WATER) {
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

  _isTrainerRemoved(t) {
    return Boolean(
      t &&
        (t.departed ||
          (t.defeated && t.data?.despawnsOnDefeat && !t.departing) ||
          (t.data?.clearedByTrainer && this.defeatedTrainers.has(t.data.clearedByTrainer)) ||
          (t.data?.clearedByFlag && this.storyFlags.has(t.data.clearedByFlag)) ||
          (t.data?.requiresStoryFlag && !this.storyFlags.has(t.data.requiresStoryFlag)) ||
          (typeof t.data?.requiresBadges === 'number' && this.badges.size < t.data.requiresBadges))
    );
  }

  _isStoryNpcUnlocked(st) {
    const d = st?.data;
    if (!d) return false;
    let hasCond = false;
    if (d.storyFlag) {
      hasCond = true;
      if (!this.storyFlags.has(d.storyFlag)) return false;
    }
    if (d.requiresBadgeId) {
      hasCond = true;
      if (!this.badges.has(d.requiresBadgeId)) return false;
    }
    if (typeof d.requiresBadges === 'number') {
      hasCond = true;
      if (this.badges.size < d.requiresBadges) return false;
    }
    if (d.requiresHallOfFame) {
      hasCond = true;
      if (!this.hallOfFame) return false;
    }
    return hasCond;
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
    this._nearbyDirty = true;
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
      this.defeatedTrainers = new Set(set);
      for (const t of this.trainerEntities) {
        t.defeated = set.has(t.data.id);
        if (!set.has(t.data.id)) {
          t.departed = false;
          t.departing = false;
        } else {
          t._approachHome = null; // defeated trainers stay where the battle happened
        }
      }
    }
    if (collectedOrbs) {
      const set = collectedOrbs instanceof Set ? collectedOrbs : new Set(collectedOrbs);
      for (const o of this.orbEntities) {
        o.collected = set.has(o.data.id);
        if (o.inst?.root) o.inst.root.visible = !o.collected;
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
        if (s.inst?.root) s.inst.root.visible = !isDef;
      }
      if (this.legendaryRing) {
        this.legendaryRing.visible = !set.has('static_mewtwo');
      }
    }
    if (storyFlags) {
      const set = storyFlags instanceof Set ? storyFlags : new Set(storyFlags);
      this.storyFlags = new Set(set);
    }
    if (defeatedTrainers || storyFlags || badges) {
      for (const t of this.trainerEntities) {
        if (t.inst?.root) {
          t.inst.root.visible = !this._isTrainerRemoved(t);
        }
      }
    }
    for (const st of this.storyEntities) {
      const done = Boolean(st.storyFlag && this.storyFlags.has(st.storyFlag));
      st.collected = done;
      if (st.isPedestal) {
        if (st.inst?.root) st.inst.root.visible = !done;
      } else {
        if (st.inst?.root) st.inst.root.visible = !st.departed;
        if (st.data?.unlockedOffset) {
          if (this._isStoryNpcUnlocked(st) && !st.departed) {
            const off = st.data.unlockedOffset;
            const tx = (st.origX ?? st.x) + (off.dx || 0);
            const tz = (st.origZ ?? st.z) + (off.dz || 0);
            const tyaw = typeof off.yaw === 'number' ? off.yaw : (st.origYaw ?? st.yaw);
            const gy = getEffectiveGroundHeight(tx, tz);
            st.x = tx;
            st.z = tz;
            st.yaw = tyaw;
            st.baseY = gy;
            st.steppedAside = true;
            if (st.inst?.root) {
              st.inst.root.position.set(tx, gy, tz);
              st.inst.root.rotation.y = tyaw;
            }
            if (st.obstacleRef) {
              st.obstacleRef.x = tx;
              st.obstacleRef.z = tz;
            }
          } else if (typeof st.origX === 'number' && typeof st.origZ === 'number') {
            const gy = getEffectiveGroundHeight(st.origX, st.origZ);
            st.x = st.origX;
            st.z = st.origZ;
            st.yaw = st.origYaw ?? 0;
            st.baseY = gy;
            st.steppedAside = false;
            if (st.inst?.root) {
              st.inst.root.position.set(st.origX, gy, st.origZ);
              st.inst.root.rotation.y = st.yaw;
            }
            if (st.obstacleRef) {
              st.obstacleRef.x = st.origX;
              st.obstacleRef.z = st.origZ;
            }
          }
        }
      }
    }
    if (this.ssAnneGroup) {
      this.ssAnneGroup.visible = !this.storyFlags.has('ss_anne_departed');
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
          if (m2.inst?.root) m2.inst.root.visible = true;
        }
        if (this.legendaryRing) this.legendaryRing.visible = true;
      }
    }
    if (this.active) {
      this._updateVisibilityCulling(true);
    }
  }

  _computeNearbyLenSig() {
    // numeric fingerprint (no per-frame string allocation)
    let h = this.doors.length;
    h = h * 8191 + this.npcEntities.length;
    h = h * 8191 + this.storyEntities.length;
    h = h * 8191 + this.worldGateEntities.length;
    h = h * 8191 + this.orbEntities.length;
    h = h * 8191 + this.staticEntities.length;
    h = h * 8191 + this.wildCreatures.length;
    h = h * 8191 + this.trainerEntities.length;
    return h % 2147483647;
  }

  /**
   * Build pre-filtered arrays of entities within a padded radius (entCullRadius 68 + 10 = 78u,
   * or everything when top-down inspect is on) so update() never scans the full Kanto arrays.
   * Dead wild creatures are tracked separately so they always respawn.
   */
  _rebuildNearbyLists(px, pz) {
    this._nearbyDirty = false;
    this._nearbyLenSig = this._computeNearbyLenSig();
    const showAll = Boolean(this._inspectTopDown);
    const rad = showAll ? Infinity : 78;
    const rSq = showAll ? Infinity : rad * rad;

    const doors = this._nearbyDoors;
    doors.length = 0;
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const dcx = typeof d._cx === 'number' ? d._cx : d.x;
      const dcz = typeof d._cz === 'number' ? d._cz : d.z;
      const nx = Math.max(dcx - (d._hw || 0), Math.min(dcx + (d._hw || 0), px));
      const nz = Math.max(dcz - (d._hd || 0), Math.min(dcz + (d._hd || 0), pz));
      const ddx = px - nx;
      const ddz = pz - nz;
      if (ddx * ddx + ddz * ddz <= rSq) doors.push(d);
    }

    const fill = (out, src) => {
      out.length = 0;
      for (let i = 0; i < src.length; i++) {
        const e = src[i];
        const dx = e.x - px;
        const dz = e.z - pz;
        if (showAll || dx * dx + dz * dz <= rSq) out.push(e);
      }
    };
    fill(this._nearbyNpcs, this.npcEntities);
    fill(this._nearbyStory, this.storyEntities);
    fill(this._nearbyGates, this.worldGateEntities);
    fill(this._nearbyOrbs, this.orbEntities);
    for (let i = 0; i < this.staticEntities.length; i++) this.staticEntities[i]._animIdx = i;
    fill(this._nearbyStatic, this.staticEntities);
    fill(this._nearbyTrainers, this.trainerEntities);

    const nearWild = this._nearbyWild;
    const dead = this._deadWild;
    nearWild.length = 0;
    dead.length = 0;
    for (let i = 0; i < this.wildCreatures.length; i++) {
      const w = this.wildCreatures[i];
      if (!w.alive) {
        dead.push(w);
        continue;
      }
      const dx = w.pos.x - px;
      const dz = w.pos.z - pz;
      if (showAll || dx * dx + dz * dz <= rSq) nearWild.push(w);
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
    this._rebuildNearbyLists(px, pz);

    const showAll = Boolean(this._inspectTopDown);
    const cullDist = 75;
    for (let i = 0; i < this.instancedBatches.length; i++) {
      const inst = this.instancedBatches[i];
      const b = inst.userData?.chunkBounds;
      if (!b) continue;
      if (showAll) {
        inst.visible = true;
      } else {
        const dx = b.cx - px;
        const dz = b.cz - pz;
        const lim = b.r + cullDist;
        inst.visible = dx * dx + dz * dz <= lim * lim;
      }
    }
    for (let i = 0; i < this.staticChunkObjects.length; i++) {
      const entry = this.staticChunkObjects[i];
      if (!entry.obj) continue;
      if (entry.isVisible && !entry.isVisible()) {
        entry.obj.visible = false;
        continue;
      }
      if (showAll) {
        entry.obj.visible = true;
      } else {
        const dx = entry.cx - px;
        const dz = entry.cz - pz;
        const lim = entry.r + cullDist;
        entry.obj.visible = dx * dx + dz * dz <= lim * lim;
      }
    }

    const entCullSq = 68 * 68;
    for (let i = 0; i < this.npcEntities.length; i++) {
      const n = this.npcEntities[i];
      const dx = n.x - px;
      const dz = n.z - pz;
      const vis = showAll || dx * dx + dz * dz <= entCullSq;
      if (vis && !n.inst) this._ensureEntityModel(n);
      if (n.inst?.root) n.inst.root.visible = vis;
    }
    for (let i = 0; i < this.storyEntities.length; i++) {
      const st = this.storyEntities[i];
      if ((st.isPedestal && st.collected) || st.departed) {
        if (st.inst?.root) st.inst.root.visible = false;
        continue;
      }
      const dx = st.x - px;
      const dz = st.z - pz;
      const vis = showAll || dx * dx + dz * dz <= entCullSq;
      if (vis && !st.inst) this._ensureEntityModel(st);
      if (st.inst?.root) st.inst.root.visible = vis;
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
      if (this._isTrainerRemoved(t)) {
        if (t.inst?.root) t.inst.root.visible = false;
        continue;
      }
      const dx = t.x - px;
      const dz = t.z - pz;
      const vis = showAll || dx * dx + dz * dz <= entCullSq || t.alertTimer > 0;
      if (vis && !t.inst) this._ensureEntityModel(t);
      if (t.inst?.root) t.inst.root.visible = vis;
    }
    for (let i = 0; i < this.staticEntities.length; i++) {
      const s = this.staticEntities[i];
      if (s.defeated) {
        if (s.inst?.root) s.inst.root.visible = false;
        continue;
      }
      const dx = s.x - px;
      const dz = s.z - pz;
      const vis = showAll || dx * dx + dz * dz <= entCullSq;
      if (vis && !s.inst) this._ensureEntityModel(s);
      if (s.inst?.root) s.inst.root.visible = vis;
    }
    for (let i = 0; i < this.wildCreatures.length; i++) {
      const w = this.wildCreatures[i];
      if (!w.alive) {
        if (w.inst?.root) w.inst.root.visible = false;
        continue;
      }
      const dx = w.pos.x - px;
      const dz = w.pos.z - pz;
      const vis = showAll || dx * dx + dz * dz <= entCullSq;
      if (vis && !w.inst) this._ensureEntityModel(w);
      if (w.inst?.root) w.inst.root.visible = vis;
    }
    for (let i = 0; i < this.orbEntities.length; i++) {
      const o = this.orbEntities[i];
      if (o.collected) {
        if (o.inst?.root) o.inst.root.visible = false;
        continue;
      }
      const dx = o.x - px;
      const dz = o.z - pz;
      const vis = showAll || dx * dx + dz * dz <= entCullSq;
      if (vis && !o.inst) this._ensureEntityModel(o);
      if (o.inst?.root) o.inst.root.visible = vis;
    }
  }

  markTrainerDefeated(trainerId, { deferDeparture = false } = {}) {
    if (trainerId) this.defeatedTrainers.add(trainerId);
    const found = this.trainerEntities.find((t) => t.data.id === trainerId);
    if (found) {
      found.defeated = true;
      if (found.data?.despawnsOnDefeat) {
        if (deferDeparture) {
          found.departing = true;
        } else {
          found.departing = false;
          found.departed = true;
          if (found.inst?.root) found.inst.root.visible = false;
        }
      }
    }
    for (const t of this.trainerEntities) {
      if (t === found) continue;
      if (this._isTrainerRemoved(t) && t.inst?.root) {
        t.inst.root.visible = false;
      }
    }
    this._nearbyDirty = true;
    this.encounterCooldown = 2.0;
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
  }

  isTrainerTransient(trainerId) {
    const found = this.trainerEntities.find((t) => t.data?.id === trainerId);
    const data =
      found?.data ||
      (Array.isArray(TRAINERS) ? TRAINERS.find((tr) => tr?.id === trainerId) : TRAINERS?.[trainerId]);
    return Boolean(data?.despawnsOnDefeat || data?.departMode);
  }

  playPalletOakRescueCutscene(opts) {
    return playPalletOakRescue(this, opts);
  }

  async playTrainerDeparture(trainerId) {
    const found = this.trainerEntities.find((ent) => ent.data?.id === trainerId);
    if (found && !found.inst) await this._ensureEntityModel(found);
    return playOverworldTrainerDeparture(this, trainerId);
  }

  playSSAnneDepartureCutscene(opts) {
    return playSSAnneDeparture(this, opts);
  }

  async playStoryNpcStepAside(storyNpcId) {
    const found = this.storyEntities.find((ent) => ent.data?.id === storyNpcId);
    if (found && !found.inst) await this._ensureEntityModel(found);
    return playStoryNpcStepAside(this, storyNpcId);
  }

  async playSnorlaxDeparture(staticId) {
    const found = this.staticEntities.find(
      (ent) => ent.id === staticId || ent.aliasId === staticId
    );
    if (found && !found.inst) await this._ensureEntityModel(found);
    return playSnorlaxLeave(this, staticId);
  }

  async playPewterGuideEscortCutscene(opts) {
    const found = this.storyEntities.find((ent) => ent.data?.id === 'pewter_guide');
    if (found && !found.inst) await this._ensureEntityModel(found);
    return playPewterGuideEscort(this, opts);
  }

  markOrbCollected(orbId) {
    const found = this.orbEntities.find((o) => o.data.id === orbId);
    if (found) {
      found.collected = true;
      if (found.inst?.root) found.inst.root.visible = false;
    }
    this._nearbyDirty = true;
  }

  markHiddenItemCollected(hiddenId) {
    if (!hiddenId) return;
    this.hiddenItemsFound.add(hiddenId);
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
  }

  markStaticDefeated(staticId, { deferHide = false } = {}) {
    if (!staticId) return;
    this.defeatedStatics.add(staticId);
    const found = this.staticEntities.find(
      (s) => s.id === staticId || s.aliasId === staticId
    );
    if (found) {
      found.defeated = true;
      if (!deferHide && found.inst?.root) found.inst.root.visible = false;
      this.defeatedStatics.add(found.id);
      if (found.aliasId) this.defeatedStatics.add(found.aliasId);
    }
    this._nearbyDirty = true;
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
    if (wildRef.inst?.root) wildRef.inst.root.visible = false;
    wildRef.respawnTimer = 14.0;
    if (!this._deadWild.includes(wildRef)) this._deadWild.push(wildRef);
    this._nearbyDirty = true;
  }

  _buildTerrain() {
    const mesh = buildPokeredTerrainMesh({
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      getPokeredTile,
      getPokeredMapAt,
      getTerrainHeight,
      TOWN_MAP_KEYS,
      HIGHLAND_MAP_KEYS,
      roads: kantoMapMod.KANTO_ROADS || [],
      worldToTile,
      hash2D,
      functionalDoorSet: this.functionalDoorSet,
    });
    this.group.add(mesh);
  }

  _buildWater() {
    this.pondMesh = buildPokeredWaterMesh({
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      SEA_Y,
      getPokeredTile,
      worldToTile,
      hash2D,
      receiveShadow: this.graphicsQuality === 'high',
    });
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
      inst.updateMatrix();
      inst.matrixAutoUpdate = false;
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
    buildDetailedBridges({
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      getPokeredTile,
      tileToWorld,
      getChunkIndex: this._getChunkIndex.bind(this),
      emitChunkedBatches: this._emitChunkedBatches.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      boxGeo: this._boxGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      mergeGeoParts,
    });
  }

  _freezeStaticTree(root) {
    if (!root) return;
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      obj.matrixAutoUpdate = false;
    });
  }

  _registerStaticGroup(grp, cx, cz, r = 8, { freezeRoot = true, isVisible = null } = {}) {
    if (!grp) return;
    mergeStaticGroupMeshes(grp);
    this._freezeStaticTree(grp);
    if (!freezeRoot) {
      grp.matrixAutoUpdate = true;
    }
    this.group.add(grp);
    this.staticChunkObjects.push({ obj: grp, cx, cz, r, isVisible });
  }

  _buildLedges() {
    buildDetailedLedges({
      POKERED_LEDGES,
      HIGHLAND_MAP_KEYS,
      getPokeredMapAt,
      getEffectiveGroundHeight,
      cachedGeo: this._cachedGeo.bind(this),
      boxGeo: this._boxGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      group: this.group,
      graphicsQuality: this.graphicsQuality,
      registerStaticChunk: (grp, cx, cz, r) => this._registerStaticGroup(grp, cx, cz, r),
    });
  }

  _buildBoundaryWalls() {
    // World bounds & solid borders are enforced by pokeredWorldGrid + chunked 3D trees/cliffs.
  }

  _buildGateArches() {
    buildDetailedGateArches({
      POKERED_GATE_ARCHES,
      TILE_SIZE,
      tileToWorld,
      getEffectiveGroundHeight,
      boxGeo: this._boxGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      group: this.group,
      cachedGeo: this._cachedGeo.bind(this),
    });
    // Iconic "WELCOME TO PALLET JOE" arch spanning Pallet Town's north exit (tx=60..61, tz=235)
    const p0 = tileToWorld(60, 235);
    const p1 = tileToWorld(61, 235);
    const archX = (p0.x + p1.x) * 0.5;
    const archZ = p0.z;
    buildPalletWelcomeArch({
      x: archX,
      z: archZ,
      baseY: getEffectiveGroundHeight(archX, archZ) - 0.03,
      boxGeo: this._boxGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      group: this.group,
    });
  }

  _facetedRockGeo(key, rTop, rBot, height, radialSegs = 7, heightSegs = 2, jitterR = 0.1, jitterY = 0.05, seed = 17) {
    return this._cachedGeo(key, () => {
      const geo = new THREE.CylinderGeometry(rTop, rBot, height, radialSegs, heightSegs);
      geo.translate(0, height * 0.5, 0);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        if (Math.hypot(vx, vz) < 1e-4) continue;
        const qx = Math.round(vx * 100);
        const qy = Math.round(vy * 100);
        const qz = Math.round(vz * 100);
        const hRad = hash2D(qx + qy * 7, qz - qy * 5, seed);
        const hVer = hash2D(qz + qy * 3, qx + qy * 11, seed + 17);
        const scaleR = 1 + (hRad - 0.5) * 2 * jitterR;
        const dy = vy > 0.05 && vy < height - 0.05 ? (hVer - 0.5) * 2 * jitterY : 0;
        pos.setXYZ(i, vx * scaleR, vy + dy, vz * scaleR);
      }
      pos.needsUpdate = true;
      const nonIdx = geo.toNonIndexed();
      geo.dispose();
      nonIdx.computeVertexNormals();
      return nonIdx;
    });
  }

  _buildCaveEntrance(lm, foot = null) {
    const door = lm.doorId ? this.doors.find((d) => d.doorId === lm.doorId) : null;
    const px = door ? door.x : lm.x;
    const doorZ = door ? door.z : lm.z + 2.2;
    const pz = doorZ - 1.48; // Front arch at pz + 1.12 = doorZ - 0.36 (clear of doormat)

    const isSeafoam = lm.id.includes('seafoam');
    const isCerulean = lm.id.includes('cerulean_cave');
    const isMtMoon = lm.id.includes('mt_moon');
    const isVictory = lm.id.includes('victory_road');
    const isDiglett = lm.id.includes('diglett');

    const grp = new THREE.Group();
    const doorGroundY = Math.max(getEffectiveGroundHeight(px, doorZ), isSeafoam ? 0.40 : 0);
    const baseY = doorGroundY - 0.04;
    grp.position.set(px, baseY, pz);

    const biome = isSeafoam
      ? {
          rockDark: 0x1e3a5f,
          rockMid: 0x64748b,
          rockCap: 0xe0f2fe,
          lintel: 0x334155,
          torch: 0x7dd3fc,
          torchEmissive: 0x38bdf8,
          crystal: 0x38bdf8,
          crystalEmissive: 0x0284c7,
          crystalGlow: 0.55,
          style: 'crystal',
        }
      : isCerulean
      ? {
          rockDark: 0x1e293b,
          rockMid: 0x334155,
          rockCap: 0x4c1d95,
          lintel: 0x1e1b4b,
          torch: 0xe9d5ff,
          torchEmissive: 0xa855f7,
          crystal: 0xc084fc,
          crystalEmissive: 0x9333ea,
          crystalGlow: 0.72,
          style: 'crystal',
        }
      : isMtMoon
      ? {
          rockDark: 0x475569,
          rockMid: 0x94a3b8,
          rockCap: 0xe2e8f0,
          lintel: 0x64748b,
          torch: 0xfef08a,
          torchEmissive: 0xf59e0b,
          cluster: 0xcbd5e1,
          style: 'moonstone',
        }
      : isVictory
      ? {
          rockDark: 0x78350f,
          rockMid: 0xb45309,
          rockCap: 0xfbbf24,
          lintel: 0x92400e,
          torch: 0xfef08a,
          torchEmissive: 0xf97316,
          style: 'victory',
        }
      : isDiglett
      ? {
          rockDark: 0x5c3721,
          rockMid: 0x854d0e,
          rockCap: 0xb45309,
          lintel: 0x451a03,
          torch: 0xfef08a,
          torchEmissive: 0xf59e0b,
          style: 'earth',
        }
      : {
          // Rock Tunnel dark slate
          rockDark: 0x1e293b,
          rockMid: 0x334155,
          rockCap: 0x64748b,
          lintel: 0x451a03,
          torch: 0xfef08a,
          torchEmissive: 0xf59e0b,
          style: 'tunnel',
        };

    const rockDarkMat = this._stdMat(biome.rockDark, { flatShading: true, roughness: 0.9 });
    const rockMidMat = this._stdMat(biome.rockMid, { flatShading: true, roughness: 0.86 });
    const rockCapMat = this._stdMat(biome.rockCap, { flatShading: true, roughness: 0.82 });
    const voidMat = this._stdMat(0x060911, { roughness: 0.95 });
    const torchMat = this._stdMat(biome.torch, {
      emissive: biome.torchEmissive,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    const timberMat = this._stdMat(biome.lintel, { flatShading: true, roughness: 0.86 });
    const ironMat = this._stdMat(0x1e293b, { roughness: 0.55, metalness: 0.45 });

    const pierGeo = this._facetedRockGeo('cave:pier', 0.62, 0.84, 1.88, 7, 2, 0.11, 0.06, 23);
    const rearGeo = this._facetedRockGeo('cave:rear', 1.25, 1.62, 1.75, 8, 2, 0.09, 0.05, 31);
    const archCrownGeo = this._facetedRockGeo('cave:crown', 0.92, 1.32, 0.96, 7, 2, 0.12, 0.05, 43);
    const peakGeo = this._cachedGeo('cave:peak', () => new THREE.DodecahedronGeometry(0.76, 0));

    // Rear cliff mound backing the tunnel mouth
    const rearMound = new THREE.Mesh(rearGeo, rockDarkMat);
    rearMound.position.set(0, 0, -0.18);
    rearMound.scale.set(1.22, 1.05, 0.84);
    rearMound.castShadow = true;
    rearMound.receiveShadow = true;
    grp.add(rearMound);

    const rearMid = new THREE.Mesh(archCrownGeo, rockMidMat);
    rearMid.position.set(0, 1.48, -0.22);
    rearMid.scale.set(1.38, 1.0, 0.88);
    rearMid.castShadow = true;
    grp.add(rearMid);

    // Left & right faceted rock piers flanking the cave mouth
    for (const sx of [-1, 1]) {
      const pier = new THREE.Mesh(pierGeo, rockDarkMat);
      pier.position.set(sx * 1.12, 0, 0.24);
      pier.rotation.y = sx * 0.45;
      pier.scale.set(1.0, 1.0, 0.95);
      pier.castShadow = true;
      pier.receiveShadow = true;
      grp.add(pier);

      const shoulder = new THREE.Mesh(peakGeo, rockMidMat);
      shoulder.position.set(sx * 1.02, 1.72, 0.12);
      shoulder.scale.set(0.95, 0.72, 0.88);
      shoulder.rotation.set(0.2 * sx, 0.5 * sx, 0.15);
      shoulder.castShadow = true;
      grp.add(shoulder);

      const sideBoulder = new THREE.Mesh(peakGeo, rockCapMat);
      sideBoulder.position.set(sx * 1.48, 0.55, 0.34);
      sideBoulder.scale.set(0.62, 0.52, 0.62);
      sideBoulder.castShadow = true;
      grp.add(sideBoulder);
    }

    // Layered faceted arch strata & summit peak
    const archUpper = new THREE.Mesh(archCrownGeo, rockMidMat);
    archUpper.position.set(0, 1.66, 0.22);
    archUpper.scale.set(1.18, 0.76, 0.74);
    archUpper.castShadow = true;
    grp.add(archUpper);

    const summitCap = new THREE.Mesh(peakGeo, rockCapMat);
    summitCap.position.set(0.05, 2.38, -0.05);
    summitCap.scale.set(1.22, 0.68, 0.92);
    summitCap.rotation.y = 0.4;
    summitCap.castShadow = true;
    grp.add(summitCap);

    // Biome-specific crystal shards, moonstone clusters, or carved sandstone wings + braziers
    if (biome.style === 'crystal') {
      const crystalMat = this._stdMat(biome.crystal, {
        emissive: biome.crystalEmissive,
        emissiveIntensity: biome.crystalGlow,
        flatShading: true,
        roughness: 0.25,
      });
      const shardGeo = this._cachedGeo('cave:crystalShard', () => {
        const g = new THREE.CylinderGeometry(0.02, 0.15, 0.85, 5);
        g.translate(0, 0.425, 0);
        return g;
      });
      for (const sx of [-1, 1]) {
        const mainShard = new THREE.Mesh(shardGeo, crystalMat);
        mainShard.position.set(sx * 1.24, 0.85, 0.56);
        mainShard.rotation.set(0.18, sx * 0.4, -sx * 0.34);
        mainShard.scale.set(1.05, 1.05, 1.05);
        grp.add(mainShard);

        const subShard = new THREE.Mesh(shardGeo, crystalMat);
        subShard.position.set(sx * 1.44, 0.42, 0.68);
        subShard.rotation.set(0.24, sx * 0.2, -sx * 0.52);
        subShard.scale.set(0.72, 0.72, 0.72);
        grp.add(subShard);
      }
      const crownShard = new THREE.Mesh(shardGeo, crystalMat);
      crownShard.position.set(-0.22, 2.25, 0.24);
      crownShard.rotation.set(0.16, 0.2, 0.24);
      crownShard.scale.set(0.92, 0.88, 0.92);
      grp.add(crownShard);
    } else if (biome.style === 'moonstone') {
      const moonMat = this._stdMat(biome.cluster, { flatShading: true, roughness: 0.76 });
      for (const sx of [-1, 1]) {
        const moonNode = new THREE.Mesh(peakGeo, moonMat);
        moonNode.position.set(sx * 1.28, 1.18, 0.46);
        moonNode.scale.set(0.42, 0.38, 0.42);
        moonNode.rotation.set(0.3, sx * 0.6, 0.2);
        moonNode.castShadow = true;
        grp.add(moonNode);
      }
    } else if (biome.style === 'victory') {
      // Carved sandstone bastion wings covering claimed Route 23 gatehouse tiles + twin lit braziers
      if (foot && foot.w > 2.8) {
        const wallW = foot.w;
        const wallOffX = foot.cx - px;
        const bastion = new THREE.Mesh(this._boxGeo(wallW, 2.15, 1.56), rockDarkMat);
        bastion.position.set(wallOffX, 1.075, -0.14);
        bastion.castShadow = true;
        bastion.receiveShadow = true;
        grp.add(bastion);

        const coping = new THREE.Mesh(this._boxGeo(wallW + 0.16, 0.22, 1.72), rockCapMat);
        coping.position.set(wallOffX, 2.22, -0.14);
        coping.castShadow = true;
        grp.add(coping);

        const band = new THREE.Mesh(this._boxGeo(wallW + 0.1, 0.16, 1.66), rockMidMat);
        band.position.set(wallOffX, 1.25, -0.14);
        grp.add(band);
      }
      const brazierPedGeo = this._cachedGeo('cave:brazierPed', () => new THREE.CylinderGeometry(0.16, 0.22, 0.68, 6));
      const brazierBowlGeo = this._cachedGeo('cave:brazierBowl', () => new THREE.CylinderGeometry(0.24, 0.14, 0.2, 6));
      const flameGeo = this._cachedGeo('cave:brazierFlame', () => new THREE.OctahedronGeometry(0.16, 0));
      for (const sx of [-1, 1]) {
        const bx = sx * 1.16;
        const bz = 0.98;
        const ped = new THREE.Mesh(brazierPedGeo, rockMidMat);
        ped.position.set(bx, 0.34, bz);
        ped.castShadow = true;
        grp.add(ped);
        const bowl = new THREE.Mesh(brazierBowlGeo, ironMat);
        bowl.position.set(bx, 0.74, bz);
        grp.add(bowl);
        const flame = new THREE.Mesh(flameGeo, torchMat);
        flame.position.set(bx, 0.92, bz);
        flame.scale.set(0.85, 1.35, 0.85);
        grp.add(flame);
      }
    }

    // Tightly framed, deep dark recessed tunnel mouth (flush behind doormat at doorZ - 0.48)
    const caveBack = new THREE.Mesh(this._boxGeo(1.42, 1.56, 0.48), voidMat);
    caveBack.position.set(0, 0.78, 0.44);
    grp.add(caveBack);

    const caveCeiling = new THREE.Mesh(this._boxGeo(1.48, 0.12, 0.56), voidMat);
    caveCeiling.position.set(0, 1.52, 0.68);
    grp.add(caveCeiling);

    for (const sx of [-1, 1]) {
      const innerCheek = new THREE.Mesh(this._boxGeo(0.14, 1.56, 0.56), voidMat);
      innerCheek.position.set(sx * 0.72, 0.78, 0.68);
      grp.add(innerCheek);
    }

    const floorSill = new THREE.Mesh(this._boxGeo(1.72, 0.1, 0.58), rockDarkMat);
    floorSill.position.set(0, 0.05, 0.71);
    floorSill.receiveShadow = true;
    grp.add(floorSill);

    // Timber / carved stone lintel beam, posts & hanging glowing lanterns
    const lintel = new THREE.Mesh(this._boxGeo(1.88, 0.24, 0.34), timberMat);
    lintel.position.set(0, 1.6, 0.88);
    lintel.castShadow = true;
    grp.add(lintel);

    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(this._boxGeo(0.18, 1.58, 0.18), timberMat);
      post.position.set(sx * 0.79, 0.79, 0.92);
      post.castShadow = true;
      grp.add(post);

      if (biome.style !== 'victory') {
        const bracket = new THREE.Mesh(this._boxGeo(0.12, 0.08, 0.24), timberMat);
        bracket.position.set(sx * 0.86, 1.38, 1.02);
        grp.add(bracket);

        const cap = new THREE.Mesh(this._boxGeo(0.24, 0.07, 0.24), ironMat);
        cap.position.set(sx * 0.86, 1.24, 1.08);
        grp.add(cap);

        const lantern = new THREE.Mesh(this._boxGeo(0.18, 0.22, 0.18), torchMat);
        lantern.position.set(sx * 0.86, 1.11, 1.08);
        grp.add(lantern);

        const baseCap = new THREE.Mesh(this._boxGeo(0.22, 0.05, 0.22), ironMat);
        baseCap.position.set(sx * 0.86, 0.99, 1.08);
        grp.add(baseCap);
      }
    }

    const cullR = foot ? Math.max(8, foot.w * 0.65) : 8;
    this._registerStaticGroup(grp, px, pz, cullR);
  }

  _buildUndergroundPortal(lm, foot = null) {
    const door = lm.doorId ? this.doors.find((d) => d.doorId === lm.doorId) : null;
    const px = door ? door.x : foot ? foot.cx : lm.x;
    const depth = foot ? Math.min(foot.d, 2.7) : 2.5;
    const width = foot
      ? Math.max(2.6, Math.min(3.8, foot.w - 2 * Math.abs(foot.doorOffsetX ?? 0)))
      : 3.4;
    const doorZ = door ? door.z : lm.z + 2.2;
    const pz = foot ? foot.cz + (foot.d - depth) * 0.5 : doorZ - 0.30 - depth * 0.5;

    const grp = new THREE.Group();
    const baseY = getEffectiveGroundHeight(px, pz) - 0.04;
    grp.position.set(px, baseY, pz);

    const plinthDarkMat = this._stdMat(0x64748b, { flatShading: true, roughness: 0.92 });
    const plinthMidMat = this._stdMat(0x788496, { flatShading: true, roughness: 0.88 });
    const stuccoMat = this._stdMat(0xf3efe4, { flatShading: true, roughness: 0.84 });
    const brickMat = this._stdMat(0x9a3412, { flatShading: true, roughness: 0.88 });
    const trimMat = this._stdMat(0x1e293b, { flatShading: true, roughness: 0.72 });
    const roofMat = this._stdMat(0x334155, { flatShading: true, roughness: 0.72 });
    const stepMat = this._stdMat(0x94a3b8, { flatShading: true, roughness: 0.85 });
    const darkMat = this._stdMat(0x090d16, { roughness: 0.95 });
    const signGlow = this._stdMat(0xfef08a, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });

    // 1. Stepped stone plinth (matching townArchitecture.js)
    const plinthLow = new THREE.Mesh(this._boxGeo(width + 0.24, 0.11, depth + 0.24), plinthDarkMat);
    plinthLow.position.y = 0.055;
    plinthLow.receiveShadow = true;
    grp.add(plinthLow);

    const plinthHi = new THREE.Mesh(this._boxGeo(width + 0.12, 0.13, depth + 0.12), plinthMidMat);
    plinthHi.position.y = 0.175;
    plinthHi.receiveShadow = true;
    grp.add(plinthHi);

    const plinthH = 0.24;
    const wallH = 1.92;
    const frontZ = depth * 0.5;

    // 2. Warm brick lower wainscot + stucco upper walls + corner pilasters
    const wainscot = new THREE.Mesh(this._boxGeo(width + 0.04, 0.54, depth + 0.04), brickMat);
    wainscot.position.y = plinthH + 0.27;
    wainscot.castShadow = true;
    wainscot.receiveShadow = true;
    grp.add(wainscot);

    const walls = new THREE.Mesh(this._boxGeo(width, wallH - 0.5, depth), stuccoMat);
    walls.position.y = plinthH + 0.5 + (wallH - 0.5) * 0.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    grp.add(walls);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pil = new THREE.Mesh(this._boxGeo(0.2, wallH, 0.2), trimMat);
        pil.position.set(sx * (width * 0.5 - 0.02), plinthH + wallH * 0.5, sz * (frontZ - 0.02));
        grp.add(pil);
      }
    }

    // Eave fascia trim
    const fascia = new THREE.Mesh(this._boxGeo(width + 0.24, 0.11, depth + 0.24), trimMat);
    fascia.position.y = plinthH + wallH - 0.04;
    grp.add(fascia);

    // 3. Dark slate hipped roof + ridge trim (matching townArchitecture.js)
    const hippedGeo = this._cachedGeo('ug:hippedRoof', () => {
      const bx = 0.5, bz = 0.5, rx = 0.28, rz = 0.04;
      const b0 = [-bx, 0, bz], b1 = [bx, 0, bz], b2 = [bx, 0, -bz], b3 = [-bx, 0, -bz];
      const t0 = [-rx, 1, rz], t1 = [rx, 1, rz], t2 = [rx, 1, -rz], t3 = [-rx, 1, -rz];
      const pos = [];
      const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      const pushQuad = (a, b, c, d) => { pushTri(a, b, c); pushTri(a, c, d); };
      pushQuad(b0, b1, t1, t0);
      pushQuad(b1, b2, t2, t1);
      pushQuad(b2, b3, t3, t2);
      pushQuad(b3, b0, t0, t3);
      pushQuad(t0, t1, t2, t3);
      pushQuad(b0, b3, b2, b1);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return g;
    });
    const roofH = Math.min(1.05, depth * 0.34);
    const roof = new THREE.Mesh(hippedGeo, roofMat);
    roof.position.y = plinthH + wallH + 0.01;
    roof.scale.set(width + 0.34, roofH, depth + 0.34);
    roof.castShadow = true;
    roof.receiveShadow = true;
    grp.add(roof);

    const ridge = new THREE.Mesh(this._boxGeo((width + 0.34) * 0.58, 0.08, 0.18), trimMat);
    ridge.position.y = plinthH + wallH + roofH;
    grp.add(ridge);

    // 4. Glowing gold header sign inside framed signbox
    const signFrame = new THREE.Mesh(this._boxGeo(1.74, 0.34, 0.1), trimMat);
    signFrame.position.set(0, plinthH + wallH - 0.28, frontZ + 0.04);
    grp.add(signFrame);

    const headerSign = new THREE.Mesh(this._boxGeo(1.56, 0.22, 0.11), signGlow);
    headerSign.position.set(0, plinthH + wallH - 0.28, frontZ + 0.048);
    grp.add(headerSign);

    // 5. Recessed dark descending stairwell with concrete treads & portal jambs
    const portalW = 1.24;
    const portalH = 1.44;
    const lintel = new THREE.Mesh(this._boxGeo(portalW + 0.28, 0.14, 0.18), trimMat);
    lintel.position.set(0, plinthH + portalH + 0.05, frontZ + 0.04);
    grp.add(lintel);

    for (const sx of [-1, 1]) {
      const jamb = new THREE.Mesh(this._boxGeo(0.14, portalH + 0.06, 0.18), trimMat);
      jamb.position.set(sx * (portalW * 0.5 + 0.07), plinthH + portalH * 0.5, frontZ + 0.04);
      grp.add(jamb);
    }

    const recess = new THREE.Mesh(this._boxGeo(portalW, portalH, 0.24), darkMat);
    recess.position.set(0, plinthH + portalH * 0.5 - 0.04, frontZ - 0.05);
    grp.add(recess);

    // 4 concrete stair treads descending cleanly inward without overhanging door.z
    for (let si = 0; si < 4; si++) {
      const st = new THREE.Mesh(this._boxGeo(portalW - 0.06, 0.09, 0.22), stepMat);
      st.position.set(0, plinthH - 0.04 - si * 0.065, frontZ + 0.12 - si * 0.14);
      st.receiveShadow = true;
      grp.add(st);
    }

    this._registerStaticGroup(grp, px, pz, Math.hypot(width, depth) * 0.5 + 4);
  }

  _buildSSAnneShip(x, z) {
    // Vermilion Pier Boarding Arch at the dock entrance (door.x, door.z = z - 3.2)
    const doorZ = z - 3.2;
    const archGrp = new THREE.Group();
    archGrp.position.set(x, 0.42, doorZ);
    const navyTrim = this._stdMat(0x1e3a8a, { flatShading: true });
    const whiteBeam = this._stdMat(0xf8fafc, { flatShading: true });
    const brassCap = this._stdMat(0xfacc15, { roughness: 0.3, metalness: 0.65 });
    const dockLantern = this._stdMat(0xfef08a, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.22,
    });
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(this._boxGeo(0.26, 2.2, 0.26), whiteBeam);
      post.position.set(sx * 1.38, 1.1, 0);
      post.castShadow = true;
      archGrp.add(post);
      const collar = new THREE.Mesh(this._boxGeo(0.32, 0.24, 0.32), navyTrim);
      collar.position.set(sx * 1.38, 0.12, 0);
      archGrp.add(collar);
      const cap = new THREE.Mesh(this._boxGeo(0.32, 0.12, 0.32), brassCap);
      cap.position.set(sx * 1.38, 2.22, 0);
      archGrp.add(cap);
      const lnt = new THREE.Mesh(this._boxGeo(0.18, 0.24, 0.18), dockLantern);
      lnt.position.set(sx * 1.38, 1.84, -0.22);
      archGrp.add(lnt);
    }
    const lintel = new THREE.Mesh(this._boxGeo(3.16, 0.36, 0.32), navyTrim);
    lintel.position.set(0, 2.38, 0);
    lintel.castShadow = true;
    archGrp.add(lintel);
    const signBoard = new THREE.Mesh(this._boxGeo(2.04, 0.24, 0.36), brassCap);
    signBoard.position.set(0, 2.38, 0);
    archGrp.add(signBoard);
    if (typeof document !== 'undefined') {
      const archSignMat = getJoeBuildingSignMaterial('ss_anne_arch');
      const archSignGeo = new THREE.PlaneGeometry(1.94, 0.34);
      for (const side of [1, -1]) {
        const face = new THREE.Mesh(archSignGeo, archSignMat);
        face.position.set(0, 2.4, side * 0.19);
        if (side < 0) face.rotation.y = Math.PI;
        archGrp.add(face);
      }
    }
    this._registerStaticGroup(archGrp, x, doorZ, 6);

    // Animated fluttering "J" pennants flanking the Vermilion Pier boarding arch
    for (const [idx, sx] of [[-1, -1], [1, 1]]) {
      const pen = createJoePennant({
        x: x + sx * 1.38,
        y: 2.6,
        z: doorZ,
        color: 0x1e3a8a,
        accentColor: 0xfacc15,
        height: 1.5,
        phase: idx * 0.9,
        boxGeo: this._boxGeo.bind(this),
        cachedGeo: this._cachedGeo.bind(this),
        stdMat: this._stdMat.bind(this),
      });
      if (pen) {
        this.group.add(pen.grp);
        this._animatedPennants.push(pen);
      }
    }

    // Stylized 3D S.S. Joe-Anne Cruise Ship moored cleanly south of the Vermilion Dock pier end
    const shipZ = z + 5.1;
    const shipGrp = new THREE.Group();
    shipGrp.position.set(x, SEA_Y + 0.15, shipZ);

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

    // Bold golden "S.S. JOE-ANNE" lettering along both hull sides
    if (typeof document !== 'undefined') {
      const hullNameMat = getJoeBuildingSignMaterial('ss_anne');
      const hullNameGeo = new THREE.PlaneGeometry(5.6, 0.78);
      for (const side of [1, -1]) {
        const label = new THREE.Mesh(hullNameGeo, hullNameMat);
        label.position.set(0, 0.86, side * 2.09);
        if (side < 0) label.rotation.y = Math.PI;
        shipGrp.add(label);
      }
    }

    // Angled wooden gangplank connecting promenade deck cleanly down onto pier end (tz=215)
    const gangplank = new THREE.Mesh(this._boxGeo(1.4, 0.12, 2.45), deckWood);
    gangplank.position.set(0, 1.36, -2.55);
    gangplank.rotation.x = 0.44;
    shipGrp.add(gangplank);

    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(this._boxGeo(0.08, 0.34, 2.45), cabinWhite);
      rail.position.set(sx * 0.68, 1.54, -2.55);
      rail.rotation.x = 0.44;
      shipGrp.add(rail);
    }

    this.ssAnneGroup = shipGrp;
    this.ssAnneObstacle = {
      x,
      z: shipZ,
      hw: 6.2,
      hd: 2.0,
      isActive: () => !this.storyFlags.has('ss_anne_departed'),
    };
    shipGrp.visible = !this.storyFlags.has('ss_anne_departed');
    this._registerStaticGroup(shipGrp, x, shipZ, 12, {
      freezeRoot: false,
      isVisible: () => !this.storyFlags.has('ss_anne_departed'),
    });
    this.obstacles.push(this.ssAnneObstacle);
  }

  _buildCutBushes() {
    const soilCollarMat = this._stdMat(0x291a14, { flatShading: true, roughness: 0.96 });
    const soilMat = this._stdMat(0x4a2c1d, { flatShading: true, roughness: 0.94 });
    const trunkMat = this._stdMat(0x451a03, { flatShading: true });
    const bushDarkMat = this._stdMat(0x14532d, { flatShading: true });
    const bushMidMat = this._stdMat(0x16a34a, { flatShading: true });
    const thornMat = this._stdMat(0xa3e635, {
      emissive: 0x65a30d,
      emissiveIntensity: 0.52,
      flatShading: true,
    });

    const soilCollarGeo = this._cachedGeo('cutbush:collar', () => new THREE.CylinderGeometry(0.58, 0.64, 0.04, 10));
    const soilRingGeo = this._cachedGeo('cutbush:soil', () => new THREE.CylinderGeometry(0.46, 0.55, 0.075, 10));
    const crownGeo = this._cachedGeo('cutbush:crown', () => new THREE.DodecahedronGeometry(0.54, 0));
    const thornGeo = this._cachedGeo('cutbush:thorn', () => new THREE.ConeGeometry(0.115, 0.38, 4));
    const trunkGeo = this._cachedGeo('cutbush:trunk', () => new THREE.CylinderGeometry(0.15, 0.2, 0.48, 6));

    for (const b of ACTIVE_CUT_BUSHES) {
      const grp = new THREE.Group();
      const baseY = getEffectiveGroundHeight(b.x, b.z);
      grp.position.set(b.x, baseY, b.z);

      const collar = new THREE.Mesh(soilCollarGeo, soilCollarMat);
      collar.position.y = 0.015;
      collar.receiveShadow = true;
      grp.add(collar);

      const soilRing = new THREE.Mesh(soilRingGeo, soilMat);
      soilRing.position.y = 0.04;
      soilRing.receiveShadow = true;
      grp.add(soilRing);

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
        thorn.position.set(Math.cos(ang) * 0.54, 0.76, Math.sin(ang) * 0.54);
        thorn.rotation.z = -Math.cos(ang) * 0.98;
        thorn.rotation.x = Math.sin(ang) * 0.98;
        grp.add(thorn);
      }

      for (let ti = 0; ti < 4; ti++) {
        const ang = (ti / 4) * Math.PI * 2 + Math.PI * 0.25;
        const thorn = new THREE.Mesh(thornGeo, thornMat);
        thorn.scale.setScalar(0.8);
        thorn.position.set(Math.cos(ang) * 0.38, 1.08, Math.sin(ang) * 0.38);
        thorn.rotation.z = -Math.cos(ang) * 0.7;
        thorn.rotation.x = Math.sin(ang) * 0.7;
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

      const isCeruleanGate = gate.id === 'gate_cerulean_cave';
      const isEastWestRoad = gate.orientation
        ? gate.orientation === 'ew'
        : gate.id === 'gate_pewter_east' ||
          gate.id === 'gate_saffron_w' ||
          gate.id === 'gate_saffron_e' ||
          isCeruleanGate;
      const rotY = isEastWestRoad ? Math.PI * 0.5 : 0;

      const barrierGrp = new THREE.Group();
      barrierGrp.rotation.y = rotY;
      const postSpan = isCeruleanGate ? 1.05 : 1.25;
      const barWidth = isCeruleanGate ? 2.2 : 2.6;
      for (const sx of [-postSpan, postSpan]) {
        const post = new THREE.Mesh(this._boxGeo(0.22, 1.15, 0.22), postMat);
        post.position.set(sx, 0.575, 0);
        barrierGrp.add(post);

        const cap = new THREE.Mesh(this._boxGeo(0.28, 0.14, 0.28), capMat);
        cap.position.set(sx, 1.2, 0);
        barrierGrp.add(cap);
      }
      const crossBar = new THREE.Mesh(this._boxGeo(barWidth, 0.16, 0.12), barMat);
      crossBar.position.set(0, 0.85, 0);
      barrierGrp.add(crossBar);
      for (const bx of [-0.66, 0, 0.66]) {
        const stripe = new THREE.Mesh(this._boxGeo(0.28, 0.17, 0.13), postMat);
        stripe.position.set(bx, 0.85, 0);
        barrierGrp.add(stripe);
      }
      grp.add(barrierGrp);

      const hasNearbyStoryGuard = storyList.some(
        (sn) =>
          !sn.interiorId &&
          ((isCeruleanGate && sn.id === 'cerulean_cave_guard') ||
            Math.hypot((sn.x ?? 0) - gate.x, (sn.z ?? 0) - gate.z) < 1.8)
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

      if (isCeruleanGate) {
        this.obstacles.push({
          x: gate.x,
          z: gate.z,
          hw: 1.35,
          hd: 0.65,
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
      viridian_forest_s: { wall: 0xf1f5ec, roof: 0x15803d },
      viridian_forest_n: { wall: 0xf1f5ec, roof: 0x15803d },
      route2_aide_house: { wall: 0xf1f5f9, roof: 0x0284c7 },
      bills_cottage: { wall: 0xfefce8, roof: 0x0d9488 },
      route5_daycare: { wall: 0xfff1f2, roof: 0xe11d48 },
      vermilion_fan_club: { wall: 0xfaf3e6, roof: 0xb8651f, trim: 0x5c3419, door: 0x7c3f1d },
      cerulean_badge_house: { wall: 0xf1f5f9, roof: 0x0284c7 },
      cerulean_trashed_house: { wall: 0xf1f5f9, roof: 0x2563eb },
      celadon_mansion: { wall: 0xf1f5f9, roof: 0x0f766e, wallHeight: 3.2 },
      route16_fly_house: { wall: 0xf8fafc, roof: 0x7c3aed },
      fuji_house: { wall: 0xf5f3ff, roof: 0x6d28d9 },
      warden_house: { wall: 0xfef9c3, roof: 0x65a30d },
      fuchsia_good_rod_house: { wall: 0xfdf2f8, roof: 0xbe185d },
      safari_secret_house: { wall: 0xecfdf5, roof: 0x15803d },
    };

    const coveredBuilding = new Uint8Array(POKERED_W * POKERED_H);
    const isUnclaimedBuildingRange = (tx0, tx1, tz) => {
      if (tx0 < 0 || tx1 >= POKERED_W || tz < 0 || tz >= POKERED_H) return false;
      for (let tx = tx0; tx <= tx1; tx++) {
        if (
          getPokeredTile(tx, tz) !== TILE_CODES.BUILDING ||
          coveredBuilding[tz * POKERED_W + tx]
        ) {
          return false;
        }
      }
      return true;
    };

    const claimBuildingFootprint = (lm, maxTilesW = 4, maxTilesD = 4) => {
      const door = lm.doorId ? this.doors.find((d) => d.doorId === lm.doorId) : null;
      const backDoor = lm.backDoorId ? this.doors.find((d) => d.doorId === lm.backDoorId) : null;
      const refX = door ? door.x : lm.x;
      const refZ = door ? door.z : lm.z;
      const { tx: rtx, tz: rtz } = worldToTile(refX, refZ);

      let atx = -1;
      let atz = -1;
      const candidates =
        lm.kind === 'tower'
          ? [[rtx, rtz - 1], [rtx, rtz - 2], [rtx, rtz + 1], [rtx - 1, rtz], [rtx + 1, rtz]]
          : door
          ? [[rtx, rtz - 1], [rtx, rtz + 1], [rtx - 1, rtz], [rtx + 1, rtz]]
          : [[rtx, rtz], [rtx, rtz - 1], [rtx, rtz + 1], [rtx - 1, rtz], [rtx + 1, rtz]];
      for (const [cx, cz] of candidates) {
        if (
          cx >= 0 &&
          cx < POKERED_W &&
          cz >= 0 &&
          cz < POKERED_H &&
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
      let presetMatched = false;
      if (door && maxTilesW === 4 && isUnclaimedBuildingRange(rtx - 1, rtx + 2, atz)) {
        minTx = rtx - 1;
        maxTx = rtx + 2;
        presetMatched = true;
      } else if (
        door &&
        (lm.id === 'prof_lab' || lm.id === 'cinnabar_lab') &&
        maxTilesW === 6 &&
        isUnclaimedBuildingRange(rtx - 2, rtx + 3, atz)
      ) {
        minTx = rtx - 2;
        maxTx = rtx + 3;
        presetMatched = true;
      } else if (door && lm.kind === 'gym' && maxTilesW === 6) {
        if (isUnclaimedBuildingRange(rtx - 4, rtx + 1, atz)) {
          minTx = rtx - 4;
          maxTx = rtx + 1;
          presetMatched = true;
        } else if (isUnclaimedBuildingRange(rtx - 1, rtx + 4, atz)) {
          minTx = rtx - 1;
          maxTx = rtx + 4;
          presetMatched = true;
        } else if (isUnclaimedBuildingRange(rtx - 2, rtx + 3, atz)) {
          minTx = rtx - 2;
          maxTx = rtx + 3;
          presetMatched = true;
        }
      }

      if (!presetMatched) {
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
      }

      const rowAllBuildingOrDoor = (tz) => {
        if (tz < 0 || tz >= POKERED_H) return false;
        let hasUnclaimedBuilding = false;
        for (let tx = minTx; tx <= maxTx; tx++) {
          const code = getPokeredTile(tx, tz);
          if (code === TILE_CODES.BUILDING && !coveredBuilding[tz * POKERED_W + tx]) {
            hasUnclaimedBuilding = true;
          } else if (code !== TILE_CODES.DOOR) {
            return false;
          }
        }
        return hasUnclaimedBuilding;
      };

      let minTz = atz;
      let maxTz = atz;
      if (door && Math.abs(rtz - atz) === 1 && rowAllBuildingOrDoor(rtz)) {
        minTz = Math.min(minTz, rtz);
        maxTz = Math.max(maxTz, rtz);
      }
      const expandNorthFirst = !door || atz <= rtz;
      while (maxTz - minTz + 1 < maxTilesD) {
        let expanded = false;
        if (expandNorthFirst && rowAllBuildingOrDoor(minTz - 1)) {
          minTz--;
          expanded = true;
        } else if (!expandNorthFirst && rowAllBuildingOrDoor(maxTz + 1)) {
          maxTz++;
          expanded = true;
        } else if (rowAllBuildingOrDoor(minTz - 1)) {
          minTz--;
          expanded = true;
        } else if (rowAllBuildingOrDoor(maxTz + 1)) {
          maxTz++;
          expanded = true;
        }
        if (!expanded) break;
      }

      let southHasDoor = false;
      for (let tz = minTz; tz <= maxTz; tz++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          if (
            tz === maxTz &&
            getPokeredTile(tx, tz) === TILE_CODES.DOOR &&
            (!this.functionalDoorSet || this.functionalDoorSet.has(`${tx},${tz}`))
          ) {
            southHasDoor = true;
          }
          coveredBuilding[tz * POKERED_W + tx] = 1;
        }
      }

      const doorFacing =
        door &&
        ((door.exitZ ?? door.z) < door.z ||
          (getPokeredTile(rtx, rtz + 1) === TILE_CODES.BUILDING &&
            getPokeredTile(rtx, rtz - 1) !== TILE_CODES.BUILDING))
          ? 'north'
          : 'south';
      const northHasDoor = Boolean(door && doorFacing === 'north' && rtz === minTz);

      const c0 = tileToWorld(minTx, minTz);
      const c1 = tileToWorld(maxTx, maxTz);
      const cx = (c0.x + c1.x) * 0.5;
      let northEdge;
      let southEdge;
      if (northHasDoor) {
        northEdge = door.z + 0.46;
        southEdge = tileToWorld(minTx, maxTz).z + TILE_SIZE * 0.5 - 0.08;
      } else if (doorFacing === 'north') {
        northEdge = tileToWorld(minTx, minTz).z - TILE_SIZE * 0.5 + 0.08;
        southEdge = tileToWorld(minTx, maxTz).z + TILE_SIZE * 0.5 - 0.08;
      } else if (southHasDoor) {
        southEdge = tileToWorld(minTx, maxTz).z - 0.46;
        northEdge = tileToWorld(minTx, minTz).z - TILE_SIZE * 0.5 + 0.08;
      } else {
        northEdge = tileToWorld(minTx, minTz).z - TILE_SIZE * 0.5 + 0.07;
        southEdge = tileToWorld(minTx, maxTz).z + TILE_SIZE * 0.5 - 0.07;
      }
      const cz = (northEdge + southEdge) * 0.5;
      const w = (maxTx - minTx + 1) * TILE_SIZE - 0.14;
      const d = Math.max(1.6, southEdge - northEdge);

      const clampOffset = (off) => {
        const limit = Math.max(0, w * 0.5 - 0.85);
        return Math.max(-limit, Math.min(limit, off));
      };
      const doorOffsetX = door ? clampOffset(door.x - cx) : 0;
      const extraDoorOffsetsX = [];
      if (door) {
        const frontTz = doorFacing === 'north' ? minTz : maxTz;
        for (let tx = minTx; tx <= maxTx; tx++) {
          if (
            getPokeredTile(tx, frontTz) === TILE_CODES.DOOR &&
            (!this.functionalDoorSet || this.functionalDoorSet.has(`${tx},${frontTz}`))
          ) {
            const dw = tileToWorld(tx, frontTz);
            if (Math.abs(dw.x - door.x) > TILE_SIZE * 0.6) {
              extraDoorOffsetsX.push(clampOffset(dw.x - cx));
            }
          }
        }
      }
      const backDoorOffsetX = backDoor ? clampOffset(backDoor.x - cx) : null;

      return {
        minTx,
        maxTx,
        minTz,
        maxTz,
        cx,
        cz,
        w,
        d,
        doorFacing,
        doorOffsetX,
        extraDoorOffsetsX,
        backDoorOffsetX,
      };
    };

    const placeFittedGlb = async (url, lm, foot, targetHeight, fallbackColor) => {
      const entry = await preloadModel(url);
      const inst = await instantiateModel(url, { targetHeight, fallbackColor });
      const labAlignX = lm.id === 'prof_lab' ? -0.16 : 0;
      const px = (foot ? foot.cx : lm.x) + labAlignX;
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

    const doorwayOpts = (foot) =>
      foot
        ? {
            doorOffsetX: foot.doorOffsetX ?? 0,
            doorFacing: foot.doorFacing || 'south',
            extraDoorOffsetsX: foot.extraDoorOffsetsX || [],
            backDoorOffsetX: foot.backDoorOffsetX ?? null,
          }
        : {};

    for (const lm of this.landmarks) {
      if (lm.kind === 'center') {
        const foot = claimBuildingFootprint(lm, 4, 4);
        await placeFittedGlb('/models/props/joecenter.glb', lm, foot, 4.2, 0xf43f5e);
        if (typeof document !== 'undefined') {
          const sx = foot ? foot.cx : lm.x;
          const sz = (foot ? foot.cz : lm.z) + (foot ? foot.d * 0.5 : 1.75) + 0.08;
          const sy = getEffectiveGroundHeight(sx, sz) + 2.55;
          const signGrp = new THREE.Group();
          signGrp.position.set(sx, sy, sz);
          const backing = new THREE.Mesh(this._boxGeo(2.58, 0.68, 0.12), this._stdMat(0x7f1d1d, { flatShading: true }));
          signGrp.add(backing);
          const face = new THREE.Mesh(new THREE.PlaneGeometry(2.44, 0.6), getJoeBuildingSignMaterial('center'));
          face.position.z = 0.07;
          signGrp.add(face);
          this._registerStaticGroup(signGrp, sx, sz, 6);
        }
      } else if (lm.kind === 'mart') {
        if (lm.id === 'celadon_dept') {
          const foot = claimBuildingFootprint(lm, 8, 8);
          this._buildStylizedBuilding({
            x: foot ? foot.cx : lm.x,
            z: foot ? foot.cz : lm.z,
            width: foot ? foot.w : 10.8,
            depth: foot ? foot.d : 7.2,
            wallHeight: 5.4,
            roofHeight: 1.3,
            wallColor: 0xf1f5f9,
            roofColor: 0x1d4ed8,
            trimColor: 0x0f172a,
            doorColor: 0x1e3a8a,
            hasNeonBand: true,
            style: 'dept',
            skipObstacle: true,
            ...doorwayOpts(foot),
          });
          const claimPlazaWing = (tx0, tz0, tx1, tz1) => {
            for (let wz = tz0; wz <= tz1; wz++) {
              for (let wx = tx0; wx <= tx1; wx++) {
                if (
                  getPokeredTile(wx, wz) !== TILE_CODES.BUILDING ||
                  coveredBuilding[wz * POKERED_W + wx]
                ) {
                  return null;
                }
              }
            }
            for (let wz = tz0; wz <= tz1; wz++) {
              for (let wx = tx0; wx <= tx1; wx++) {
                coveredBuilding[wz * POKERED_W + wx] = 1;
              }
            }
            const wc0 = tileToWorld(tx0, tz0);
            const wc1 = tileToWorld(tx1, tz1);
            return {
              cx: (wc0.x + wc1.x) * 0.5,
              cz: (wc0.z + wc1.z) * 0.5,
              w: (tx1 - tx0 + 1) * TILE_SIZE - 0.14,
              d: (tz1 - tz0 + 1) * TILE_SIZE - 0.14,
            };
          };
          for (const [wx0, wz0, wx1, wz1] of [
            [152, 112, 155, 117],
            [164, 114, 169, 117],
          ]) {
            const wing = claimPlazaWing(wx0, wz0, wx1, wz1);
            if (wing) {
              this._buildStylizedBuilding({
                x: wing.cx,
                z: wing.cz,
                width: wing.w,
                depth: wing.d,
                wallHeight: 3.1,
                roofHeight: 0.9,
                wallColor: 0xf1f5f9,
                roofColor: 0x1d4ed8,
                trimColor: 0x0f172a,
                doorColor: 0x1e3a8a,
                hasNeonBand: true,
                hasDoor: false,
                style: 'dept_wing',
                skipObstacle: true,
              });
            }
          }
        } else {
          const foot = claimBuildingFootprint(lm, 4, 4);
          await placeFittedGlb('/models/props/joemart.glb', lm, foot, 4.0, 0x3b82f6);
          if (typeof document !== 'undefined') {
            const sx = foot ? foot.cx : lm.x;
            const sz = (foot ? foot.cz : lm.z) + (foot ? foot.d * 0.5 : 1.7) + 0.08;
            const sy = getEffectiveGroundHeight(sx, sz) + 2.48;
            const signGrp = new THREE.Group();
            signGrp.position.set(sx, sy, sz);
            const backing = new THREE.Mesh(this._boxGeo(2.38, 0.64, 0.12), this._stdMat(0x1e3a8a, { flatShading: true }));
            signGrp.add(backing);
            const face = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 0.56), getJoeBuildingSignMaterial('mart'));
            face.position.z = 0.07;
            signGrp.add(face);
            this._registerStaticGroup(signGrp, sx, sz, 6);
          }
        }
      } else if (lm.kind === 'gym') {
        const foot = claimBuildingFootprint(lm, 6, 4);
        const g = gymColors[lm.id] || { roof: 0x0284c7, trim: 0xbae6fd };
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 4.2,
          depth: foot ? foot.d : 3.2,
          wallHeight: 2.65,
          roofHeight: 1.45,
          wallColor: 0xf1f5f9,
          roofColor: g.roof,
          trimColor: 0x1e293b,
          accentColor: g.trim,
          doorColor: 0x1e293b,
          style: 'gym',
          skipObstacle: true,
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'house') {
        const isTrashed = lm.id === 'cerulean_trashed_house';
        const isForestGate = lm.id === 'viridian_forest_s' || lm.id === 'viridian_forest_n';
        const isCeladonMansion = lm.id === 'celadon_mansion';
        const isSafariGate = lm.id === 'safari_secret_house';
        const maxW = isTrashed || isCeladonMansion || isSafariGate ? 6 : 4;
        const maxD = isTrashed ? 2 : isCeladonMansion ? 6 : 4;
        const foot = claimBuildingFootprint(lm, maxW, maxD);
        const hc = houseColors[lm.id] || { wall: 0xf8fafc, roof: 0xdc2626 };
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 3.8,
          depth: foot ? foot.d : 2.8,
          wallHeight: isForestGate ? 2.35 : hc.wallHeight || 2.25,
          roofHeight: 1.35,
          wallColor: isForestGate ? 0xe7ede4 : hc.wall,
          roofColor: isForestGate ? 0x166534 : hc.roof,
          trimColor: isForestGate ? 0x452719 : hc.trim ?? 0x1e293b,
          doorColor: isForestGate ? 0x5c3721 : hc.door ?? 0x7c2d12,
          style: isForestGate ? 'forest_gate' : 'house',
          skipObstacle: true,
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'lab') {
        if (lm.id === 'prof_lab') {
          const foot = claimBuildingFootprint(lm, 6, 4);
          await placeFittedGlb('/models/props/lab_building.glb', lm, foot, 4.6, 0xe2e8f0);
        } else if (lm.id === 'silph_co') {
          const foot = claimBuildingFootprint(lm, 10, 6);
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
            signKind: 'silph',
            ...doorwayOpts(foot),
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
            ...doorwayOpts(foot),
          });
        } else if (lm.id === 'power_plant') {
          const foot = claimBuildingFootprint(lm, 8, 6);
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
            ...doorwayOpts(foot),
          });
        } else {
          const foot = claimBuildingFootprint(lm, 6, 4);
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
            ...doorwayOpts(foot),
          });
        }
      } else if (lm.kind === 'museum') {
        const foot = claimBuildingFootprint(lm, 12, 6);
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
          ...doorwayOpts(foot),
        });
        if (lm.id === 'pewter_museum') {
          let wingOk = true;
          for (let wz = 56; wz <= 59 && wingOk; wz++) {
            for (let wx = 58; wx <= 63; wx++) {
              const c = getPokeredTile(wx, wz);
              if (
                (c !== TILE_CODES.BUILDING && c !== TILE_CODES.DOOR) ||
                coveredBuilding[wz * POKERED_W + wx]
              ) {
                wingOk = false;
                break;
              }
            }
          }
          if (wingOk) {
            for (let wz = 56; wz <= 59; wz++) {
              for (let wx = 58; wx <= 63; wx++) {
                coveredBuilding[wz * POKERED_W + wx] = 1;
              }
            }
            const wc0 = tileToWorld(58, 56);
            const wc1 = tileToWorld(63, 59);
            const wingCx = (wc0.x + wc1.x) * 0.5;
            const northEdge = wc0.z - TILE_SIZE * 0.5 + 0.08;
            const southEdge = wc1.z - 0.46;
            const wingCz = (northEdge + southEdge) * 0.5;
            this._buildStylizedBuilding({
              x: wingCx,
              z: wingCz,
              width: 6 * TILE_SIZE - 0.14,
              depth: Math.max(1.6, southEdge - northEdge),
              wallHeight: 2.45,
              roofHeight: 1.15,
              wallColor: 0xe7e5e4,
              roofColor: 0x57534e,
              trimColor: 0x292524,
              accentColor: 0xfacc15,
              doorColor: 0x78350f,
              hasNeonBand: true,
              style: 'mansion',
              skipObstacle: true,
              doorOffsetX: tileToWorld(59, 59).x - wingCx,
              doorFacing: 'south',
            });
            // Distinct East Wing entrance cornice & museum gold lanterns
            const eDoorPos = tileToWorld(59, 59);
            const wingDoorZ = southEdge + 0.04;
            const wingBaseY = getEffectiveGroundHeight(eDoorPos.x, wingDoorZ) - 0.04;
            const wingSign = new THREE.Group();
            wingSign.position.set(eDoorPos.x, wingBaseY, wingDoorZ);
            const signMat = this._stdMat(0x1e293b, { flatShading: true, roughness: 0.72 });
            const goldAccent = this._stdMat(0xfacc15, {
              emissive: 0xd97706,
              emissiveIntensity: 0.35,
              roughness: 0.3,
              metalness: 0.6,
            });
            const plaque = new THREE.Mesh(this._boxGeo(1.75, 0.24, 0.12), signMat);
            plaque.position.set(0, 1.98, 0.14);
            wingSign.add(plaque);
            const goldBar = new THREE.Mesh(this._boxGeo(1.55, 0.1, 0.05), goldAccent);
            goldBar.position.set(0, 1.98, 0.2);
            wingSign.add(goldBar);
            for (const sx of [-0.72, 0.72]) {
              const post = new THREE.Mesh(this._boxGeo(0.14, 1.72, 0.14), signMat);
              post.position.set(sx, 0.98, 0.16);
              wingSign.add(post);
              const lamp = new THREE.Mesh(this._boxGeo(0.14, 0.18, 0.14), goldAccent);
              lamp.position.set(sx, 1.56, 0.22);
              wingSign.add(lamp);
            }
            this._registerStaticGroup(wingSign, eDoorPos.x, wingDoorZ, 4);
          }
        }
      } else if (lm.kind === 'shop') {
        const foot = claimBuildingFootprint(lm, 4, 4);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 3.8,
          depth: foot ? foot.d : 3.0,
          wallHeight: 2.45,
          roofHeight: 1.32,
          wallColor: 0xf8fafc,
          roofColor: 0x0284c7,
          trimColor: 0x0f172a,
          accentColor: 0xdc2626,
          doorColor: 0x1e3a5f,
          hasNeonBand: false,
          style: 'bike_shop',
          skipObstacle: true,
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'corner') {
        const foot = claimBuildingFootprint(lm, 5, 4);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 6.2,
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
          signKind: 'corner',
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'prize_exchange') {
        const foot = claimBuildingFootprint(lm, 5, 4);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 6.2,
          depth: foot ? foot.d : 3.0,
          wallHeight: 2.45,
          roofHeight: 1.25,
          wallColor: 0xfefce8,
          roofColor: 0x7e22ce,
          trimColor: 0xfacc15,
          accentColor: 0x10b981,
          doorColor: 0x4c1d95,
          hasNeonBand: true,
          style: 'arcade',
          skipObstacle: true,
          signKind: 'prize',
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'dojo') {
        const foot = claimBuildingFootprint(lm, 4, 4);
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
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'tower') {
        const foot = claimBuildingFootprint(lm, 6, 5);
        const towerDoor = lm.doorId ? this.doors.find((d) => d.doorId === lm.doorId) : null;
        const frontStairsDepth =
          lm.id === 'lavender_tower' && foot && towerDoor
            ? Math.max(0, towerDoor.z - 0.48 - (foot.cz + foot.d * 0.5))
            : 0;
        const frontStairsEndY =
          lm.id === 'lavender_tower' && foot && towerDoor
            ? getEffectiveGroundHeight(towerDoor.x, towerDoor.z)
            : null;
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
          frontStairsDepth,
          frontStairsEndY,
          ...doorwayOpts(foot),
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
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'cave') {
        let foot = null;
        if (lm.id === 'victory_road_s') {
          foot = claimBuildingFootprint(lm, 9, 2);
        } else if (lm.id === 'victory_road_n') {
          foot = claimBuildingFootprint(lm, 5, 2);
        }
        this._buildCaveEntrance(lm, foot);
      } else if (lm.kind === 'underground') {
        const foot = claimBuildingFootprint(lm, 4, 4);
        this._buildUndergroundPortal(lm, foot);
      } else if (lm.kind === 'ship') {
        this._buildSSAnneShip(lm.x, lm.z);
      }
    }

    // Remaining uncovered TILE_BUILDING footprints rendered cleanly per 4x4 chunk
    buildUnclaimedTownBuildings({
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      getPokeredTile,
      getPokeredMapAt,
      tileToWorld,
      getEffectiveGroundHeight,
      coveredBuilding,
      functionalDoorSet: this.functionalDoorSet,
      getChunkIndex: this._getChunkIndex.bind(this),
      emitChunkedBatches: this._emitChunkedBatches.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      mergeGeoParts,
    });

    // Vermilion City Machop Construction Lot (non-blocking timber framing, stakes & lumber stacks)
    this._buildVermilionConstructionLot();

    // Red Welcome Door Mats
    this._buildDoorMats();

    // Joe Monument Statues (non-blocking plaza/courtyard accents at Pewter Museum, Celadon Plaza, Indigo Plateau steps)
    const pewterStatuePos = tileToWorld(56, 62);
    const celadonStatuePos = tileToWorld(165, 122);
    const indigoStatuePos = tileToWorld(6, 14);
    buildJoeStatues({
      placements: [
        { x: pewterStatuePos.x, z: pewterStatuePos.z, label: 'PEWTER JOE STATUE', portraitKey: 'brock_joe', rotY: 0, scale: 1.0 },
        { x: celadonStatuePos.x, z: celadonStatuePos.z, label: 'CELADON JOE PLAZA', portraitKey: 'erika_joe', rotY: 0, scale: 1.05 },
        { x: indigoStatuePos.x, z: indigoStatuePos.z, label: 'CHAMPION JOE', portraitKey: 'lance_joe', rotY: 0.25, scale: 1.15 },
      ],
      getEffectiveGroundHeight,
      boxGeo: this._boxGeo.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      registerStaticGroup: this._registerStaticGroup.bind(this),
      obstacles: this.obstacles,
    });

    // Cliffside "Mt. Rush-Joe" carved reliefs (Mt. Moon & Indigo Plateau) + carved stone "J" totems
    const rushMoonPos = tileToWorld(149.5, 46.2);
    const rushIndigoPos = tileToWorld(9.5, 9.5);
    const totemPlacements = [];
    const vicDoor = this.doors.find((d) => d.doorId === 'victory_road_s');
    if (vicDoor) {
      totemPlacements.push(
        { x: vicDoor.x - 1.75, z: vicDoor.z + 0.85, rotY: 0 },
        { x: vicDoor.x + 1.75, z: vicDoor.z + 0.85, rotY: 0 }
      );
    }
    const indDoor = this.doors.find((d) => d.doorId === 'indigo_lobby');
    if (indDoor) {
      const i0 = tileToWorld(9, 13);
      const i1 = tileToWorld(10, 13);
      const ix = (i0.x + i1.x) * 0.5;
      const iz = i0.z + 0.65;
      totemPlacements.push(
        { x: ix - 2.35, z: iz, rotY: 0 },
        { x: ix + 2.35, z: iz, rotY: 0 }
      );
    }
    buildMtRushJoeAndTotems({
      rushPlacements: [
        { x: rushMoonPos.x, z: rushMoonPos.z, y: getEffectiveGroundHeight(rushMoonPos.x, rushMoonPos.z) + 1.45, scale: 1.0, label: 'MT. RUSH-JOE', portraitKey: 'brock_joe' },
        { x: rushIndigoPos.x, z: rushIndigoPos.z, y: getEffectiveGroundHeight(rushIndigoPos.x, rushIndigoPos.z) + 2.65, scale: 1.15, label: 'INDIGO RUSH-JOE', portraitKey: 'prof_joe' },
      ],
      totemPlacements,
      getEffectiveGroundHeight,
      boxGeo: this._boxGeo.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      registerStaticGroup: this._registerStaticGroup.bind(this),
    });

    // Branded "JOE-COLA" vending machines near Celadon Dept, Cinnabar, and Viridian plazas (off walkable paths)
    const vendCeladon = tileToWorld(164.0, 121.6);
    const vendCinnabar = tileToWorld(67.6, 353.8);
    const vendViridian = tileToWorld(66.4, 187.4);
    buildJoeVendingMachines({
      placements: [
        { x: vendCeladon.x, z: vendCeladon.z, rotY: 0 },
        { x: vendCinnabar.x, z: vendCinnabar.z, rotY: 0 },
        { x: vendViridian.x, z: vendViridian.z, rotY: 0 },
      ],
      getEffectiveGroundHeight,
      boxGeo: this._boxGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      registerStaticGroup: this._registerStaticGroup.bind(this),
      obstacles: this.obstacles,
    });

    // Subtle Joe-shaped cloud drifting slowly high across the Kanto sky
    this._joeSkyCloud = buildJoeSkyCloud({
      x: -45,
      y: 42,
      z: -60,
      scale: 1.15,
      stdMat: this._stdMat.bind(this),
      group: this.group,
    });

    // Route Signs with charming Joe flair
    const JOE_SIGN_OVERRIDES = {
      sign_pallet_town: {
        title: "Pallet Town · Shades of Joe's Journey Await!",
        lines: [
          "PALLET TOWN: Shades of Joe's Journey Await! North leads to Route 1 and Viridian City.",
          "TRAINER TIPS: Press M for the Kanto Joe-Map! Visit Prof. Joe's Lab for your first Copollamon.",
        ],
      },
      sign_route1: {
        title: 'Route 1 · Pallet Town to Viridian City',
        lines: [
          'ROUTE 1: Wild Aerojoe and Rattatajoe roam the tall grass. Hop south ledges for a quick shortcut!',
          'TRAINER TIPS: Press M for the Kanto Joe-Map! Sleep or Paralysis makes wild Copollamons easier to catch.',
        ],
      },
      sign_pewter_gym: {
        title: 'Pewter City · Home of the Joe Monument',
        lines: [
          'PEWTER CITY: A Stone Gray City! Challenge Brock Joe at Pewter Gym for the Boulder Badge.',
          'Viridian Forest: Watch Out for Wild Bug-Joes! East leads past Mt. Rush-Joe to Cerulean City.',
        ],
      },
      sign_cerulean_city: {
        title: 'Cerulean City · Floral Joe Lagoon',
        lines: [
          'CERULEAN CITY: A Mysterious, Blue Joe Aura Surrounds It! Challenge Misty Joe for the Cascade Badge.',
          'TRAINER TIPS: Press M for the Kanto Joe-Map! Strong champions may dare enter Cerulean Cave.',
        ],
      },
      sign_saffron_city: {
        title: 'Saffron City · Silph Joe Co. Crossroads',
        lines: [
          'SAFFRON CITY: Shining, Golden Land of Joe Commerce! Look up to spot SILPH JOE CO. Tower.',
          'West: Celadon Joe Corner & Plaza | East: Lavender Town | South: Vermilion S.S. Joe-Anne Pier.',
        ],
      },
      sign_lavender_town: {
        title: 'Lavender Town · Silence Joe Bridge',
        lines: [
          'LAVENDER TOWN: The Noble Purple Town! Copollamon Tower rises just to the south.',
          "Route 12's Silence Joe Bridge continues south toward Fuchsia City and the Safari Zone.",
        ],
      },
      sign_cinnabar_island: {
        title: 'Cinnabar Island · Volcanic Joe Resort',
        lines: [
          'CINNABAR ISLAND: The Fiery Town of Burning Joe Desire! Challenge Blaine Joe for the Volcano Badge.',
          'Grab a refreshing JOE-COLA at the plaza before surfing toward Seafoam Islands or Pallet Town!',
        ],
      },
      sign_route22: {
        title: 'Route 22 · Joe League Ahead',
        lines: [
          'ROUTE 22: West of Viridian City, climbing past Victory Road to the Indigo Joe League!',
          'LEAGUE NOTICE: All 8 Kanto Joe Gym Badges are required to pass the Route 22 Badge Gate.',
        ],
      },
      sign_indigo_plateau: {
        title: 'Indigo Plateau · Kanto Joe League',
        lines: [
          'INDIGO PLATEAU: The Ultimate Goal of Joe Trainers! Stand beneath Mt. Rush-Joe and claim glory.',
          'TRAINER TIPS: Heal at the Joe-Center inside and press M for the Kanto Joe-Map anytime!',
        ],
      },
    };
    const signList =
      MAP_ALIGNED && Array.isArray(ROUTE_SIGNS) && ROUTE_SIGNS.length > 0
        ? ROUTE_SIGNS
        : [
            { id: 'sign_pallet_town', title: "Pallet Town · Shades of Joe's Journey Await!", x: -153.3, z: 87.5, rotY: 0, lines: ["PALLET TOWN: Shades of Joe's Journey Await!"] },
            { id: 'sign_viridian', title: 'Viridian City · Bug-Joe Forest North', x: -153.3, z: 10.5, rotY: 0, lines: ['VIRIDIAN CITY: The Eternally Green Joe Paradise.', 'Viridian Forest: Watch Out for Wild Bug-Joes!'] },
            { id: 'sign_pewter_gym', title: 'Pewter City', x: -154.7, z: -151.9, rotY: 0, lines: ['PEWTER CITY: A Stone Gray City! Pewter Gym ahead.'] },
            { id: 'sign_cerulean_city', title: 'Cerulean City', x: 95.9, z: -175.7, rotY: 0, lines: ['CERULEAN CITY: A Mysterious, Blue Joe Aura Surrounds It!'] },
            { id: 'sign_indigo_plateau', title: 'Indigo Plateau', x: -224.7, z: -227.5, rotY: 0, lines: ['INDIGO PLATEAU: The Ultimate Goal of Joe Trainers!'] },
          ];
    for (const rawSign of signList) {
      const ov = JOE_SIGN_OVERRIDES[rawSign.id];
      const s = ov ? { ...rawSign, ...ov } : rawSign;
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
      const baseMat = new THREE.MeshLambertMaterial({
        color: fallbackColor,
        flatShading: true,
      });
      const mat = isGrass ? this._attachGrassSwayShader(baseMat) : baseMat;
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
      instMesh.updateMatrix();
      instMesh.matrixAutoUpdate = false;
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
      const fastMat = toFastLambertIfMatte(cm.material);
      const mat = isGrass ? this._attachGrassSwayShader(fastMat) : fastMat;
      const instMesh = new THREE.InstancedMesh(cm.geometry, mat, placements.length);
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
      instMesh.updateMatrix();
      instMesh.matrixAutoUpdate = false;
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
      const baseMat = new THREE.MeshLambertMaterial({
        color: fallbackColor,
        flatShading: true,
      });
      const mat = isGrass ? this._attachGrassSwayShader(baseMat) : baseMat;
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
      const fastMat = toFastLambertIfMatte(cm.material);
      const mat = isGrass ? this._attachGrassSwayShader(fastMat) : fastMat;
      this._emitChunkedBatches(buckets, cm.geometry, mat, {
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

  _computeFacadeWindowPositions(width, doorXs = [], winW = 0.72, cornerClear = 0.34, doorHalfClear = 0.86) {
    const minX = -width * 0.5 + cornerClear;
    const maxX = width * 0.5 - cornerClear;
    if (maxX - minX < winW) return [];

    const blocked = doorXs
      .filter((dx) => typeof dx === 'number' && Number.isFinite(dx))
      .map((dx) => [dx - doorHalfClear, dx + doorHalfClear])
      .sort((a, b) => a[0] - b[0]);

    const segments = [];
    let cursor = minX;
    for (const [bStart, bEnd] of blocked) {
      if (bStart > cursor) {
        segments.push([cursor, Math.min(maxX, bStart)]);
      }
      cursor = Math.max(cursor, bEnd);
    }
    if (cursor < maxX) {
      segments.push([cursor, maxX]);
    }

    const positions = [];
    for (const [s0, s1] of segments) {
      const span = s1 - s0;
      if (span < winW + 0.08) continue;
      const step = winW + 0.58;
      const count = Math.min(4, Math.max(1, Math.floor((span + 0.38) / step)));
      if (count === 1) {
        positions.push((s0 + s1) * 0.5);
      } else {
        const usable = span - winW;
        for (let i = 0; i < count; i++) {
          positions.push(s0 + winW * 0.5 + (usable * i) / (count - 1));
        }
      }
    }
    return positions;
  }

  _addThresholdSteps(
    grp,
    { offsetX = 0, face = 'south', depth, plinthHeight, stepW = 1.4, footMat, plinthMat }
  ) {
    const stepGrp = new THREE.Group();
    stepGrp.position.set(offsetX, 0, 0);
    if (face === 'north') stepGrp.rotation.y = Math.PI;

    const frontZ = depth * 0.5;
    const stepLow = new THREE.Mesh(this._boxGeo(stepW, 0.1, 0.16), footMat);
    stepLow.position.set(0, 0.05, frontZ + 0.14);
    stepLow.receiveShadow = true;
    stepGrp.add(stepLow);

    const stepTop = new THREE.Mesh(this._boxGeo(Math.max(0.9, stepW - 0.18), 0.08, 0.12), plinthMat);
    stepTop.position.set(0, plinthHeight - 0.04, frontZ + 0.06);
    stepTop.receiveShadow = true;
    stepGrp.add(stepTop);

    grp.add(stepGrp);
  }

  _addBuildingDoorway(
    grp,
    { depth, plinthHeight, trimMat, doorMat, stoneMat, glassMat, brassMat, style, offsetX = 0, face = 'south' }
  ) {
    const doorGrp = new THREE.Group();
    doorGrp.position.set(offsetX, 0, 0);
    if (face === 'north') doorGrp.rotation.y = Math.PI;

    const frontZ = depth * 0.5;
    const isDouble =
      style === 'gym' ||
      style === 'league' ||
      style === 'hq' ||
      style === 'dept' ||
      style === 'mansion';
    const doorW = isDouble ? 1.04 : 0.9;
    const frameW = doorW + 0.28;

    // Outer recessed doorway surround
    const lintel = new THREE.Mesh(this._boxGeo(frameW + 0.08, 0.13, 0.14), trimMat);
    lintel.position.set(0, plinthHeight + 1.56, frontZ + 0.03);
    doorGrp.add(lintel);

    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(this._boxGeo(0.12, 1.56, 0.13), trimMat);
      jamb.position.set(side * (doorW * 0.5 + 0.07), plinthHeight + 0.78, frontZ + 0.03);
      doorGrp.add(jamb);
    }

    // Recessed backing
    const recess = new THREE.Mesh(this._boxGeo(doorW + 0.04, 1.48, 0.05), trimMat);
    recess.position.set(0, plinthHeight + 0.74, frontZ + 0.005);
    doorGrp.add(recess);

    // Door panel
    const doorPanel = new THREE.Mesh(this._boxGeo(doorW, 1.24, 0.07), doorMat);
    doorPanel.position.set(0, plinthHeight + 0.63, frontZ + 0.02);
    doorGrp.add(doorPanel);

    // Kickplate
    const kick = new THREE.Mesh(this._boxGeo(doorW - 0.04, 0.1, 0.08), brassMat);
    kick.position.set(0, plinthHeight + 0.06, frontZ + 0.022);
    doorGrp.add(kick);

    // Transom bar & softly lit transom glass above door
    const tBar = new THREE.Mesh(this._boxGeo(doorW + 0.02, 0.05, 0.09), trimMat);
    tBar.position.set(0, plinthHeight + 1.27, frontZ + 0.025);
    doorGrp.add(tBar);

    const transom = new THREE.Mesh(this._boxGeo(doorW - 0.06, 0.18, 0.06), glassMat);
    transom.position.set(0, plinthHeight + 1.39, frontZ + 0.02);
    doorGrp.add(transom);

    if (isDouble) {
      const seam = new THREE.Mesh(this._boxGeo(0.04, 1.2, 0.085), trimMat);
      seam.position.set(0, plinthHeight + 0.63, frontZ + 0.025);
      doorGrp.add(seam);
      for (const side of [-1, 1]) {
        const handle = new THREE.Mesh(this._boxGeo(0.045, 0.16, 0.05), brassMat);
        handle.position.set(side * 0.09, plinthHeight + 0.64, frontZ + 0.06);
        doorGrp.add(handle);
      }
    } else {
      const insetPanel = new THREE.Mesh(this._boxGeo(doorW - 0.24, 0.42, 0.08), trimMat);
      insetPanel.position.set(0, plinthHeight + 0.36, frontZ + 0.022);
      doorGrp.add(insetPanel);
      const upperWindow = new THREE.Mesh(this._boxGeo(doorW - 0.28, 0.34, 0.08), glassMat);
      upperWindow.position.set(0, plinthHeight + 0.92, frontZ + 0.022);
      doorGrp.add(upperWindow);
      const handle = new THREE.Mesh(this._boxGeo(0.05, 0.13, 0.05), brassMat);
      handle.position.set(0.32, plinthHeight + 0.62, frontZ + 0.06);
      doorGrp.add(handle);
    }

    // Protective entrance porch/canopy (kept <= frontZ + 0.28 so red doormats stay 100% unobstructed)
    if (style === 'house') {
      const porchRoof = new THREE.Mesh(this._boxGeo(1.48, 0.1, 0.32), trimMat);
      porchRoof.position.set(0, plinthHeight + 1.72, frontZ + 0.16);
      porchRoof.rotation.x = 0.22;
      porchRoof.castShadow = true;
      doorGrp.add(porchRoof);

      const postGeo = this._cachedGeo('bldg:porchPost', () => new THREE.CylinderGeometry(0.042, 0.048, 1.66, 6));
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, trimMat);
        post.position.set(side * 0.62, plinthHeight + 0.83, frontZ + 0.24);
        post.castShadow = true;
        doorGrp.add(post);
      }
    } else if (style === 'mansion') {
      const pedGeo = this._cachedGeo('bldg:mansionPed', () => {
        const s = new THREE.Shape();
        s.moveTo(-0.92, 0);
        s.lineTo(0, 0.42);
        s.lineTo(0.92, 0);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: false });
        g.translate(0, 0, -0.16);
        return g;
      });
      const entablature = new THREE.Mesh(this._boxGeo(1.8, 0.14, 0.32), stoneMat);
      entablature.position.set(0, plinthHeight + 1.72, frontZ + 0.16);
      doorGrp.add(entablature);

      const pediment = new THREE.Mesh(pedGeo, trimMat);
      pediment.position.set(0, plinthHeight + 1.79, frontZ + 0.16);
      doorGrp.add(pediment);

      const colGeo = this._cachedGeo('bldg:mansionCol', () => new THREE.CylinderGeometry(0.075, 0.088, 1.66, 8));
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(colGeo, stoneMat);
        col.position.set(side * 0.72, plinthHeight + 0.83, frontZ + 0.24);
        col.castShadow = true;
        doorGrp.add(col);
      }
    } else if (style === 'hq' || style === 'dept') {
      const canopy = new THREE.Mesh(this._boxGeo(1.98, 0.1, 0.3), trimMat);
      canopy.position.set(0, plinthHeight + 1.78, frontZ + 0.15);
      canopy.castShadow = true;
      doorGrp.add(canopy);
      const trimGlow = new THREE.Mesh(
        this._boxGeo(2.0, 0.045, 0.04),
        this._stdMat(style === 'dept' ? 0xfacc15 : 0x38bdf8, {
          emissive: style === 'dept' ? 0xf59e0b : 0x0284c7,
          emissiveIntensity: 0.85,
          roughness: 0.25,
        })
      );
      trimGlow.position.set(0, plinthHeight + 1.78, frontZ + 0.3);
      doorGrp.add(trimGlow);
      for (const side of [-1, 1]) {
        const strut = new THREE.Mesh(this._boxGeo(0.07, 1.74, 0.07), trimMat);
        strut.position.set(side * 0.84, plinthHeight + 0.87, frontZ + 0.23);
        doorGrp.add(strut);
      }
    } else if (style === 'forest_gate') {
      // Timber-and-stone arched portico with crisp header beam & twin hanging lanterns
      const cedarMat = trimMat;
      const ironMat = this._stdMat(0x1e293b, { roughness: 0.45, metalness: 0.5 });
      const lanternGlowMat = this._stdMat(0xfef08a, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.92,
        roughness: 0.22,
      });
      for (const side of [-1, 1]) {
        const px = side * 0.72;
        const stoneBase = new THREE.Mesh(this._boxGeo(0.24, 0.34, 0.24), stoneMat);
        stoneBase.position.set(px, plinthHeight + 0.17, frontZ + 0.2);
        doorGrp.add(stoneBase);

        const post = new THREE.Mesh(this._boxGeo(0.14, 1.38, 0.14), cedarMat);
        post.position.set(px, plinthHeight + 1.03, frontZ + 0.2);
        post.castShadow = true;
        doorGrp.add(post);

        const brace = new THREE.Mesh(this._boxGeo(0.28, 0.08, 0.12), cedarMat);
        brace.position.set(side * 0.56, plinthHeight + 1.56, frontZ + 0.2);
        brace.rotation.z = side * 0.65;
        doorGrp.add(brace);

        // Twin hanging lanterns on wrought-iron brackets
        const bracket = new THREE.Mesh(this._boxGeo(0.18, 0.045, 0.05), ironMat);
        bracket.position.set(side * 0.85, plinthHeight + 1.48, frontZ + 0.22);
        doorGrp.add(bracket);

        const cap = new THREE.Mesh(this._boxGeo(0.16, 0.05, 0.16), ironMat);
        cap.position.set(side * 0.92, plinthHeight + 1.42, frontZ + 0.22);
        doorGrp.add(cap);

        const lantern = new THREE.Mesh(this._boxGeo(0.12, 0.18, 0.12), lanternGlowMat);
        lantern.position.set(side * 0.92, plinthHeight + 1.31, frontZ + 0.22);
        doorGrp.add(lantern);
      }

      // Crisp header beam & arched forest-slate crest plaque
      const headerBeam = new THREE.Mesh(this._boxGeo(1.86, 0.18, 0.32), cedarMat);
      headerBeam.position.set(0, plinthHeight + 1.76, frontZ + 0.18);
      headerBeam.castShadow = true;
      doorGrp.add(headerBeam);

      const archCrest = new THREE.Mesh(
        this._boxGeo(0.46, 0.22, 0.08),
        this._stdMat(0x166534, { roughness: 0.72, flatShading: true })
      );
      archCrest.position.set(0, plinthHeight + 1.76, frontZ + 0.33);
      doorGrp.add(archCrest);

      const crestGem = new THREE.Mesh(this._boxGeo(0.12, 0.12, 0.09), brassMat);
      crestGem.position.set(0, plinthHeight + 1.76, frontZ + 0.34);
      crestGem.rotation.z = Math.PI * 0.25;
      doorGrp.add(crestGem);
    } else if (style === 'tower') {
      const eaveMat = this._stdMat(0x4c1d95, { roughness: 0.78, flatShading: true });
      const canopy = new THREE.Mesh(this._boxGeo(1.66, 0.11, 0.32), eaveMat);
      canopy.position.set(0, plinthHeight + 1.72, frontZ + 0.16);
      canopy.rotation.x = 0.18;
      doorGrp.add(canopy);
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(this._boxGeo(0.1, 1.68, 0.1), trimMat);
        pillar.position.set(side * 0.68, plinthHeight + 0.84, frontZ + 0.22);
        doorGrp.add(pillar);
      }
    }

    grp.add(doorGrp);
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

  _getGymSignMaterial(roofColor, accentColor) {
    const key = `gymSign:${roofColor}:${accentColor}`;
    if (this._matCache?.has(key)) return this._matCache.get(key);
    let mat;
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      const roofHex = '#' + new THREE.Color(roofColor).getHexString();
      const accentHex = '#' + new THREE.Color(accentColor).getHexString();

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 256, 96);

      ctx.strokeStyle = roofHex;
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 248, 88);

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.strokeRect(11, 11, 234, 74);

      // Stylized Gym Joeball/Badge crest emblem on the left
      ctx.fillStyle = roofHex;
      ctx.beginPath();
      ctx.arc(54, 48, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(54, 48, 20, 0, Math.PI);
      ctx.fill();

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(33, 48);
      ctx.lineTo(75, 48);
      ctx.stroke();

      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.arc(54, 48, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 11px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('J', 54, 49);

      // Bold "GYM" typography
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 48px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GYM', 162, 50);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      mat = new THREE.MeshBasicMaterial({ map: tex });
    } else {
      mat = this._stdMat(roofColor, { emissive: roofColor, emissiveIntensity: 0.65 });
    }
    this._matCache?.set(key, mat);
    return mat;
  }

  _getHippedRoofGeo(ridgeRatioX = 0.28, ridgeRatioZ = 0.04) {
    return this._cachedGeo(`bldg:hipped:${ridgeRatioX}:${ridgeRatioZ}`, () => {
      const bx = 0.5;
      const bz = 0.5;
      const rx = ridgeRatioX;
      const rz = ridgeRatioZ;
      const b0 = [-bx, 0, bz];
      const b1 = [bx, 0, bz];
      const b2 = [bx, 0, -bz];
      const b3 = [-bx, 0, -bz];
      const t0 = [-rx, 1, rz];
      const t1 = [rx, 1, rz];
      const t2 = [rx, 1, -rz];
      const t3 = [-rx, 1, -rz];
      const pos = [];
      const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      const pushQuad = (a, b, c, d) => { pushTri(a, b, c); pushTri(a, c, d); };
      pushQuad(b0, b1, t1, t0);
      pushQuad(b1, b2, t2, t1);
      pushQuad(b2, b3, t3, t2);
      pushQuad(b3, b0, t0, t3);
      pushQuad(t0, t1, t2, t3);
      pushQuad(b0, b3, b2, b1);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return g;
    });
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
    accentColor = null,
    doorColor = 0x7c2d12,
    hasNeonBand = false,
    hasDoor = true,
    style = 'house',
    obstacleRadius = 2.15,
    boxCollider = null,
    skipObstacle = false,
    doorOffsetX = 0,
    doorFacing = 'south',
    extraDoorOffsetsX = [],
    backDoorOffsetX = null,
    frontStairsDepth = 0,
    frontStairsEndY = null,
    signKind = null,
  }) {
    const grp = new THREE.Group();
    const baseY = getEffectiveGroundHeight(x, z) - 0.04;
    grp.position.set(x, baseY, z);

    const isNorthFront = doorFacing === 'north';
    const frontFaceSign = isNorthFront ? -1 : 1;
    const frontFaceRotY = isNorthFront ? Math.PI : 0;
    const rearFaceSign = -frontFaceSign;
    const rearFaceRotY = isNorthFront ? 0 : Math.PI;
    const frontDoorXs = hasDoor
      ? [doorOffsetX, ...(Array.isArray(extraDoorOffsetsX) ? extraDoorOffsetsX : [])]
      : [];
    const rearDoorXs = hasDoor && typeof backDoorOffsetX === 'number' ? [backDoorOffsetX] : [];
    const backFaceName = isNorthFront ? 'south' : 'north';

    const plinthHeight = style === 'league' ? 0.34 : 0.26;
    const footMat = this._stdMat(style === 'mansion' ? 0x334155 : 0x64748b, { roughness: 0.94, flatShading: true });
    const plinthColor = style === 'league' ? 0xe2e8f0 : style === 'mansion' ? 0x475569 : 0x94a3b8;
    const plinthMat = this._stdMat(plinthColor, { roughness: 0.88, flatShading: true });
    const wallMat = this._stdMat(wallColor, { roughness: 0.84, flatShading: true });
    const roofMat = this._stdMat(roofColor, { roughness: 0.7, flatShading: true });
    const trimMat = this._stdMat(trimColor, { roughness: 0.72, flatShading: true });
    const accentMat = this._stdMat(accentColor ?? roofColor, { roughness: 0.65, flatShading: true });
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
        metalness: style === 'hq' || style === 'dept' ? 0.35 : 0.05,
      }
    );

    // 1. Stepped stone foundation plinth & front threshold steps (kept short of door.z)
    const footing = new THREE.Mesh(this._boxGeo(width + 0.24, 0.11, depth + 0.24), footMat);
    footing.position.y = 0.055;
    footing.receiveShadow = true;
    grp.add(footing);

    const plinthBody = new THREE.Mesh(
      this._boxGeo(width + 0.16, plinthHeight - 0.11, depth + 0.16),
      plinthMat
    );
    plinthBody.position.y = 0.11 + (plinthHeight - 0.11) * 0.5;
    plinthBody.receiveShadow = true;
    grp.add(plinthBody);

    const baseMolding = new THREE.Mesh(this._boxGeo(width + 0.2, 0.05, depth + 0.2), footMat);
    baseMolding.position.y = plinthHeight;
    grp.add(baseMolding);

    const stepW = style === 'league' ? Math.min(width * 0.72, 3.2) : 1.4;
    if (hasDoor && frontStairsDepth <= 0.15) {
      for (const dx of frontDoorXs) {
        this._addThresholdSteps(grp, {
          offsetX: dx,
          face: doorFacing,
          depth,
          plinthHeight,
          stepW,
          footMat,
          plinthMat,
        });
      }
    }
    for (const bx of rearDoorXs) {
      this._addThresholdSteps(grp, {
        offsetX: bx,
        face: backFaceName,
        depth,
        plinthHeight,
        stepW: 1.36,
        footMat,
        plinthMat,
      });
    }

    const frontZ = depth * 0.5;
    if (frontStairsDepth > 0.15) {
      const steps = 5;
      const runStep = frontStairsDepth / steps;
      const startY = plinthHeight;
      const endY =
        typeof frontStairsEndY === 'number'
          ? Math.max(0.02, frontStairsEndY - baseY - 0.01)
          : 0.04;
      for (let si = 0; si < steps; si++) {
        const frac = (si + 1) / steps;
        const treadTop = startY + (endY - startY) * frac;
        const treadH = Math.max(0.08, treadTop + 0.06);
        const tread = new THREE.Mesh(
          this._boxGeo(1.68, treadH, runStep + 0.06),
          si % 2 === 0 ? plinthMat : footMat
        );
        tread.position.set(
          doorOffsetX,
          treadH * 0.5 - 0.04,
          frontFaceSign * (frontZ + (si + 0.5) * runStep)
        );
        tread.receiveShadow = true;
        tread.castShadow = true;
        grp.add(tread);
      }
      for (const side of [-1, 1]) {
        const cheek = new THREE.Mesh(
          this._boxGeo(0.18, 0.34, frontStairsDepth),
          trimMat
        );
        cheek.position.set(
          doorOffsetX + side * 0.92,
          0.17,
          frontFaceSign * (frontZ + frontStairsDepth * 0.5)
        );
        cheek.castShadow = true;
        cheek.receiveShadow = true;
        grp.add(cheek);
      }
    }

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
            z: frontFaceSign * (td * 0.5 + 0.01),
            rotY: frontFaceRotY,
            w: 0.68 * t.scale + 0.18,
            h: 0.66,
            frameMat: darkVioletMat,
            glassMat,
            sillMat: darkVioletMat,
          });
        } else {
          const tier1WinXs = this._computeFacadeWindowPositions(tw, frontDoorXs, 0.64, 0.48, 1.0);
          for (const wx of tier1WinXs) {
            this._addDetailedWindow(grp, {
              x: wx,
              y: t.y0 + t.h * 0.56,
              z: frontFaceSign * (td * 0.5 + 0.01),
              rotY: frontFaceRotY,
              w: 0.64,
              h: 0.66,
              frameMat: darkVioletMat,
              glassMat,
              sillMat: darkVioletMat,
            });
          }
          for (const sx of [-1, 1]) {
            // Hanging corner spirit lanterns under tier 1 eaves
            const lnt = new THREE.Mesh(this._boxGeo(0.16, 0.22, 0.16), lanternGlow);
            lnt.position.set(sx * (tw * 0.5 + 0.24), eaveY - 0.14, frontFaceSign * (td * 0.5 + 0.24));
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

      for (const dx of frontDoorXs) {
        this._addBuildingDoorway(grp, {
          depth,
          plinthHeight,
          trimMat: darkVioletMat,
          doorMat,
          stoneMat: plinthMat,
          glassMat,
          brassMat,
          style,
          offsetX: dx,
          face: doorFacing,
        });
      }

      this._registerStaticGroup(grp, x, z, Math.hypot(width, depth) * 0.5 + 4);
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

    const pilasterMat =
      style === 'mansion'
        ? footMat
        : style === 'hq' || style === 'dept'
        ? trimMat
        : style === 'league'
        ? sillMat
        : trimMat;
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

    // 4. Recessed Doorway(s) aligned to doorOffsetX / extraDoorOffsetsX / backDoorOffsetX
    for (const dx of frontDoorXs) {
      this._addBuildingDoorway(grp, {
        depth,
        plinthHeight,
        trimMat,
        doorMat,
        stoneMat: plinthMat,
        glassMat,
        brassMat,
        style,
        offsetX: dx,
        face: doorFacing,
      });
    }
    for (const bx of rearDoorXs) {
      this._addBuildingDoorway(grp, {
        depth,
        plinthHeight,
        trimMat,
        doorMat,
        stoneMat: plinthMat,
        glassMat,
        brassMat,
        style,
        offsetX: bx,
        face: backFaceName,
      });
    }

    // 5. Dynamic Mullioned Windows on Front, Rear (if back door exists), & Side Walls
    const shutterMat =
      style === 'house'
        ? roofMat
        : style === 'forest_gate'
        ? trimMat
        : style === 'mansion'
        ? this._stdMat(0x292524, { roughness: 0.85, flatShading: true })
        : null;
    const awningMat = style === 'arcade' || style === 'dept' || style === 'dept_wing' ? roofMat : null;

    if (style === 'hq' || style === 'dept' || style === 'dept_wing') {
      // Horizontal curtain-wall glass bands on upper stories + vertical mullions
      const floorBands =
        style === 'dept_wing'
          ? [0.68]
          : style === 'dept'
          ? [0.46, 0.65, 0.84]
          : [0.42, 0.62, 0.8];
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
          this._boxGeo(0.11, wallHeight * (style === 'dept_wing' ? 0.35 : 0.62), depth + 0.08),
          trimMat
        );
        mullion.position.set(mx, plinthHeight + wallHeight * (style === 'dept_wing' ? 0.68 : 0.64), 0);
        grp.add(mullion);
      }
      const groundWinW = style === 'dept' || style === 'dept_wing' ? 1.04 : 0.92;
      const groundWinH = style === 'dept' || style === 'dept_wing' ? 1.18 : 1.05;
      const groundWinXs = this._computeFacadeWindowPositions(
        width,
        frontDoorXs,
        groundWinW,
        0.34,
        1.08
      );
      for (const wx of groundWinXs) {
        this._addDetailedWindow(grp, {
          x: wx,
          y: plinthHeight + 1.05,
          z: frontFaceSign * (frontZ + 0.01),
          rotY: frontFaceRotY,
          w: groundWinW,
          h: groundWinH,
          frameMat: trimMat,
          glassMat,
          sillMat: trimMat,
          awningMat,
        });
      }
      if (style === 'dept_wing') {
        for (const sx of [-1, 1]) {
          this._addDetailedWindow(grp, {
            x: sx * (width * 0.5 + 0.01),
            y: plinthHeight + 1.05,
            z: 0,
            rotY: sx * Math.PI * 0.5,
            w: Math.min(1.2, depth * 0.38),
            h: 1.15,
            frameMat: trimMat,
            glassMat,
            sillMat: trimMat,
            awningMat,
          });
        }
      }
    } else if (style === 'gym') {
      // Type-colored lower dado belt & upper frieze accent bands wrapping all 4 walls
      const dadoBand = new THREE.Mesh(this._boxGeo(width + 0.12, 0.1, depth + 0.12), roofMat);
      dadoBand.position.y = plinthHeight + 0.72;
      grp.add(dadoBand);

      const accentBand = new THREE.Mesh(this._boxGeo(width + 0.14, 0.16, depth + 0.14), accentMat);
      accentBand.position.y = plinthHeight + wallHeight - 0.22;
      grp.add(accentBand);

      // Dynamic upper front windows avoiding colonnade/doorway + clerestory side windows
      const gymWinXs = this._computeFacadeWindowPositions(width, frontDoorXs, 0.72, 0.4, 1.18);
      for (const wx of gymWinXs) {
        this._addDetailedWindow(grp, {
          x: wx,
          y: plinthHeight + wallHeight * 0.54,
          z: frontFaceSign * (frontZ + 0.01),
          rotY: frontFaceRotY,
          w: 0.72,
          h: 0.64,
          frameMat: trimMat,
          glassMat,
          sillMat,
        });
      }
      for (const sx of [-1, 1]) {
        for (const sz of [-depth * 0.22, depth * 0.22]) {
          this._addDetailedWindow(grp, {
            x: sx * (width * 0.5 + 0.01),
            y: plinthHeight + wallHeight * 0.62,
            z: sz,
            rotY: sx * Math.PI * 0.5,
            w: 0.92,
            h: 0.48,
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
      const winH = style === 'mansion' || style === 'league' ? 1.02 : style === 'arcade' ? 0.94 : 0.68;
      const winW = style === 'arcade' ? 0.82 : shutterMat ? 0.54 : 0.68;
      const cornerClr = shutterMat ? 0.42 : 0.34;
      const doorClr = shutterMat ? 0.92 : style === 'league' ? 1.85 : 0.92;
      const frontWinX =
        style === 'bike_shop'
          ? []
          : this._computeFacadeWindowPositions(width, frontDoorXs, winW, cornerClr, doorClr);

      for (const wx of frontWinX) {
        this._addDetailedWindow(grp, {
          x: wx,
          y: frontWinY,
          z: frontFaceSign * (frontZ + 0.01),
          rotY: frontFaceRotY,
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

      if (rearDoorXs.length > 0) {
        const rearWinX = this._computeFacadeWindowPositions(width, rearDoorXs, winW, cornerClr, doorClr);
        for (const wx of rearWinX) {
          this._addDetailedWindow(grp, {
            x: wx,
            y: frontWinY,
            z: rearFaceSign * (frontZ + 0.01),
            rotY: rearFaceRotY,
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
      }

      if (style === 'mansion' || style === 'league') {
        for (const wx of frontWinX) {
          this._addDetailedWindow(grp, {
            x: wx,
            y: plinthHeight + wallHeight * 0.78,
            z: frontFaceSign * (frontZ + 0.01),
            rotY: frontFaceRotY,
            w: 0.64,
            h: 0.54,
            frameMat: trimMat,
            glassMat,
            sillMat,
          });
        }
      }

      // Side windows on left & right walls (skip when depth is shallow 2-tile house)
      if (depth >= 2.2) {
        const sideZs = width >= 4.4 && depth >= 3.2 ? [-depth * 0.23, depth * 0.23] : [0];
        for (const sx of [-1, 1]) {
          for (const sz of sideZs) {
            this._addDetailedWindow(grp, {
              x: sx * (width * 0.5 + 0.01),
              y: frontWinY,
              z: sz,
              rotY: sx * Math.PI * 0.5,
              w: Math.min(0.74, depth * 0.36),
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
    } else if (style === 'forest_gate') {
      // Wide hipped emerald-slate overhanging roof + heavy cedar timber eaves + ridge cupola (NO chimney!)
      const eaveFacia = new THREE.Mesh(this._boxGeo(width + 0.56, 0.14, depth + 0.56), trimMat);
      eaveFacia.position.y = roofY + 0.01;
      eaveFacia.castShadow = true;
      grp.add(eaveFacia);

      const hipRoof = new THREE.Mesh(this._getHippedRoofGeo(0.28, 0.05), roofMat);
      hipRoof.scale.set(width + 0.68, roofHeight, depth + 0.68);
      hipRoof.position.y = roofY + 0.06;
      hipRoof.castShadow = true;
      hipRoof.receiveShadow = true;
      grp.add(hipRoof);

      const ridgeBeam = new THREE.Mesh(this._boxGeo((width + 0.68) * 0.58, 0.12, 0.24), trimMat);
      ridgeBeam.position.y = roofY + 0.06 + roofHeight;
      grp.add(ridgeBeam);

      for (const side of [-1, 1]) {
        const finial = new THREE.Mesh(this._boxGeo(0.16, 0.18, 0.16), brassMat);
        finial.position.set(side * ((width + 0.68) * 0.28), roofY + 0.14 + roofHeight, 0);
        grp.add(finial);
      }

      // Clerestory timber lantern cupola
      const cupolaBase = new THREE.Mesh(this._boxGeo(1.05, 0.26, 0.85), trimMat);
      cupolaBase.position.y = roofY + roofHeight - 0.02;
      grp.add(cupolaBase);
      const cupolaGlow = new THREE.Mesh(this._boxGeo(0.76, 0.12, 0.88), glassMat);
      cupolaGlow.position.y = roofY + roofHeight;
      grp.add(cupolaGlow);
      const cupolaRoof = new THREE.Mesh(this._getHippedRoofGeo(0.2, 0.05), roofMat);
      cupolaRoof.scale.set(1.24, 0.34, 1.04);
      cupolaRoof.position.y = roofY + roofHeight + 0.11;
      grp.add(cupolaRoof);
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
      // Twin front portico columns flanking doorway + layered entablature + bold framed "GYM" emblem signboard
      const gymEnt = new THREE.Group();
      gymEnt.position.set(doorOffsetX, 0, 0);
      gymEnt.rotation.y = frontFaceRotY;

      const colGeo = this._cachedGeo('gym:col', () => new THREE.CylinderGeometry(0.115, 0.145, 1.56, 8));
      for (const side of [-1, 1]) {
        const colBase = new THREE.Mesh(this._boxGeo(0.36, 0.14, 0.36), footMat);
        colBase.position.set(side * 0.8, plinthHeight + 0.07, frontZ + 0.22);
        gymEnt.add(colBase);

        const col = new THREE.Mesh(colGeo, sillMat);
        col.position.set(side * 0.8, plinthHeight + 0.92, frontZ + 0.22);
        col.castShadow = true;
        gymEnt.add(col);

        const ring = new THREE.Mesh(this._boxGeo(0.28, 0.05, 0.28), brassMat);
        ring.position.set(side * 0.8, plinthHeight + 1.66, frontZ + 0.22);
        gymEnt.add(ring);

        const cap = new THREE.Mesh(this._boxGeo(0.36, 0.1, 0.36), trimMat);
        cap.position.set(side * 0.8, plinthHeight + 1.74, frontZ + 0.22);
        gymEnt.add(cap);
      }
      const entab = new THREE.Mesh(this._boxGeo(2.08, 0.16, 0.38), trimMat);
      entab.position.set(0, plinthHeight + 1.87, frontZ + 0.17);
      entab.castShadow = true;
      gymEnt.add(entab);

      const entabAccent = new THREE.Mesh(this._boxGeo(2.14, 0.08, 0.42), roofMat);
      entabAccent.position.set(0, plinthHeight + 1.98, frontZ + 0.17);
      gymEnt.add(entabAccent);

      const gymPedGeo = this._cachedGeo('gym:pediment', () => {
        const s = new THREE.Shape();
        s.moveTo(-1.04, 0);
        s.lineTo(0, 0.42);
        s.lineTo(1.04, 0);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false });
        g.translate(0, 0, -0.17);
        return g;
      });
      const porticoPed = new THREE.Mesh(gymPedGeo, roofMat);
      porticoPed.position.set(0, plinthHeight + 2.02, frontZ + 0.17);
      porticoPed.castShadow = true;
      gymEnt.add(porticoPed);

      // Bold framed "GYM" crest emblem signboard mounted above the portico
      const signY = roofY + 0.18;
      const signFrame = new THREE.Mesh(this._boxGeo(1.88, 0.68, 0.14), trimMat);
      signFrame.position.set(0, signY, frontZ + 0.22);
      gymEnt.add(signFrame);

      const signTrim = new THREE.Mesh(this._boxGeo(1.94, 0.74, 0.08), brassMat);
      signTrim.position.set(0, signY, frontZ + 0.19);
      gymEnt.add(signTrim);

      const signFace = new THREE.Mesh(
        this._boxGeo(1.72, 0.56, 0.03),
        this._getGymSignMaterial(roofColor, accentColor ?? roofColor)
      );
      signFace.position.set(0, signY, frontZ + 0.285);
      gymEnt.add(signFace);
      grp.add(gymEnt);

      // Animated fluttering "J" pennants crowning the Gym parapet corners
      for (const side of [-1, 1]) {
        const pen = createJoePennant({
          x: x + side * (width * 0.44),
          y: baseY + roofY + 0.55,
          z: z + frontFaceSign * (frontZ * 0.72),
          color: roofColor,
          accentColor: 0xfacc15,
          height: 1.55,
          phase: (x + side) * 0.21,
          boxGeo: this._boxGeo.bind(this),
          cachedGeo: this._cachedGeo.bind(this),
          stdMat: this._stdMat.bind(this),
        });
        if (pen) {
          this.group.add(pen.grp);
          this._animatedPennants.push(pen);
        }
      }

      // Layered parapet roof + corner parapet piers + tapered clerestory + skylight dome
      const cornice = new THREE.Mesh(this._boxGeo(width + 0.46, 0.14, depth + 0.46), trimMat);
      cornice.position.y = roofY + 0.04;
      cornice.castShadow = true;
      grp.add(cornice);

      const copingBand = new THREE.Mesh(this._boxGeo(width + 0.38, 0.12, depth + 0.38), roofMat);
      copingBand.position.y = roofY + 0.16;
      grp.add(copingBand);

      const parapet = new THREE.Mesh(this._boxGeo(width + 0.18, 0.28, depth + 0.18), wallMat);
      parapet.position.y = roofY + 0.34;
      grp.add(parapet);

      const parapetCap = new THREE.Mesh(this._boxGeo(width + 0.24, 0.07, depth + 0.24), accentMat);
      parapetCap.position.y = roofY + 0.5;
      grp.add(parapetCap);

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pier = new THREE.Mesh(this._boxGeo(0.4, 0.46, 0.4), trimMat);
          pier.position.set(sx * (width * 0.5 + 0.02), roofY + 0.36, sz * (depth * 0.5 + 0.02));
          grp.add(pier);
          const finial = new THREE.Mesh(this._boxGeo(0.28, 0.1, 0.28), brassMat);
          finial.position.set(sx * (width * 0.5 + 0.02), roofY + 0.63, sz * (depth * 0.5 + 0.02));
          grp.add(finial);
        }
      }

      // Tapered arena clerestory tier
      const arenaTier = new THREE.Mesh(this._getHippedRoofGeo(0.62, 0.52), roofMat);
      arenaTier.scale.set(width * 0.82, 0.48, depth * 0.78);
      arenaTier.position.y = roofY + 0.48;
      arenaTier.castShadow = true;
      arenaTier.receiveShadow = true;
      grp.add(arenaTier);

      // Stepped drum collar & luminous skylight dome
      const skyDrumGeo = this._cachedGeo('gym:skyDrum', () => new THREE.CylinderGeometry(0.95, 1.08, 0.22, 12));
      const skyDrum = new THREE.Mesh(skyDrumGeo, trimMat);
      skyDrum.position.y = roofY + 1.04;
      skyDrum.scale.set(Math.min(1.2, width / 5.5), 1, Math.min(1.0, depth / 4.2));
      grp.add(skyDrum);

      const skyDomeGeo = this._cachedGeo(
        'gym:skyDome',
        () => new THREE.SphereGeometry(0.92, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.5)
      );
      const skyGlassMat = this._stdMat(0x7dd3fc, {
        color: 0xbae6fd,
        emissive: 0x0284c7,
        emissiveIntensity: 0.42,
        roughness: 0.18,
        metalness: 0.25,
      });
      const skyDome = new THREE.Mesh(skyDomeGeo, skyGlassMat);
      skyDome.position.y = roofY + 1.14;
      skyDome.scale.set(Math.min(1.2, width / 5.5), 0.78, Math.min(1.0, depth / 4.2));
      grp.add(skyDome);

      const skyFinial = new THREE.Mesh(
        this._cachedGeo('gym:skyFinial', () => new THREE.CylinderGeometry(0.04, 0.1, 0.24, 8)),
        brassMat
      );
      skyFinial.position.y = roofY + 1.9;
      grp.add(skyFinial);

      // Hanging type-colored banners flanking the colonnade inside wall bounds
      for (const side of [-1, 1]) {
        const bx = doorOffsetX + side * 1.32;
        if (Math.abs(bx) > width * 0.5 - 0.38) continue;
        const rod = new THREE.Mesh(this._boxGeo(0.44, 0.05, 0.06), trimMat);
        rod.position.set(bx, plinthHeight + 1.48, frontFaceSign * (frontZ + 0.06));
        grp.add(rod);
        const banner = new THREE.Mesh(this._boxGeo(0.32, 0.86, 0.04), roofMat);
        banner.position.set(bx, plinthHeight + 1.02, frontFaceSign * (frontZ + 0.06));
        grp.add(banner);
        const tip = new THREE.Mesh(this._boxGeo(0.22, 0.22, 0.045), brassMat);
        tip.position.set(bx, plinthHeight + 0.59, frontFaceSign * (frontZ + 0.06));
        tip.rotation.z = Math.PI * 0.25;
        grp.add(tip);
      }
    } else if (style === 'bike_shop') {
      // Miracle Cycle Bike Shop: pitched overhanging storefront roof, red/white striped awning,
      // display bay window with silhouette bike wheels, and rooftop bicycle crest sign.
      const whiteMat = this._stdMat(0xf8fafc, { roughness: 0.78, flatShading: true });
      const stripeRedMat = this._stdMat(accentColor ?? 0xdc2626, { roughness: 0.72, flatShading: true });
      const warmBayMat = this._stdMat(0x0c4a6e, {
        color: 0x0ea5e9,
        emissive: 0x0284c7,
        emissiveIntensity: 0.34,
        roughness: 0.25,
        metalness: 0.2,
      });
      const wheelMat = this._stdMat(0x1e293b, { roughness: 0.45, metalness: 0.4 });
      const bikeFrameMat = this._stdMat(0xfacc15, {
        emissive: 0xd97706,
        emissiveIntensity: 0.28,
        roughness: 0.32,
        metalness: 0.55,
      });

      // Overhanging pitched storefront gable roof
      this._addGableRoof(grp, {
        width: width + 0.2,
        depth: depth + 0.24,
        roofY,
        roofHeight,
        roofMat,
        trimMat,
        roofColor,
        hasChimney: false,
      });

      // Full-width red-and-white striped storefront awning projecting over door & bay window
      const awningW = width - 0.16;
      const awningY = plinthHeight + 1.54;
      const awningZ = frontFaceSign * (frontZ + 0.38);
      const awningTilt = frontFaceSign * 0.28;
      const stripeCount = Math.max(6, Math.round(awningW / 0.48));
      const stripeW = awningW / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        const sx = (-0.5 + (i + 0.5) / stripeCount) * awningW;
        const sm = i % 2 === 0 ? stripeRedMat : whiteMat;
        const slat = new THREE.Mesh(this._boxGeo(stripeW - 0.01, 0.07, 0.72), sm);
        slat.position.set(sx, awningY, awningZ);
        slat.rotation.x = awningTilt;
        slat.castShadow = true;
        grp.add(slat);
        const valance = new THREE.Mesh(this._boxGeo(stripeW - 0.01, 0.15, 0.05), sm);
        valance.position.set(sx, awningY - 0.14, frontFaceSign * (frontZ + 0.7));
        grp.add(valance);
      }
      const awningBar = new THREE.Mesh(this._boxGeo(awningW + 0.1, 0.08, 0.08), trimMat);
      awningBar.position.set(0, awningY + 0.08, frontFaceSign * (frontZ + 0.04));
      grp.add(awningBar);

      // Display bay window on the non-door side of the storefront facade
      const baySide = doorOffsetX >= 0 ? -1 : 1;
      const bayX = baySide * Math.min(width * 0.26, Math.max(0.85, width * 0.5 - 1.15));
      if (Math.abs(bayX - doorOffsetX) >= 1.1) {
        const bayW = Math.min(1.65, width * 0.38);
        const bayBase = new THREE.Mesh(this._boxGeo(bayW + 0.2, 0.12, 0.36), sillMat);
        bayBase.position.set(bayX, plinthHeight + 0.34, frontFaceSign * (frontZ + 0.14));
        grp.add(bayBase);
        const bayFrame = new THREE.Mesh(this._boxGeo(bayW + 0.16, 1.02, 0.28), trimMat);
        bayFrame.position.set(bayX, plinthHeight + 0.9, frontFaceSign * (frontZ + 0.12));
        grp.add(bayFrame);
        const bayGlass = new THREE.Mesh(this._boxGeo(bayW - 0.06, 0.86, 0.06), warmBayMat);
        bayGlass.position.set(bayX, plinthHeight + 0.9, frontFaceSign * (frontZ + 0.24));
        grp.add(bayGlass);
        const bayMullion = new THREE.Mesh(this._boxGeo(0.06, 0.88, 0.09), trimMat);
        bayMullion.position.set(bayX, plinthHeight + 0.9, frontFaceSign * (frontZ + 0.245));
        grp.add(bayMullion);
        const bayCap = new THREE.Mesh(this._boxGeo(bayW + 0.24, 0.1, 0.38), roofMat);
        bayCap.position.set(bayX, plinthHeight + 1.44, frontFaceSign * (frontZ + 0.15));
        grp.add(bayCap);
      }

      // Bicycle crest sign mounted above the awning on the storefront fascia
      const signGrp = new THREE.Group();
      signGrp.position.set(0, roofY - 0.02, frontFaceSign * (frontZ + 0.24));
      signGrp.rotation.y = frontFaceRotY;
      const signBacking = new THREE.Mesh(this._boxGeo(1.76, 0.68, 0.12), trimMat);
      signGrp.add(signBacking);
      const signTrim = new THREE.Mesh(this._boxGeo(1.84, 0.76, 0.08), roofMat);
      signTrim.position.z = -0.02;
      signGrp.add(signTrim);
      const signField = new THREE.Mesh(this._boxGeo(1.58, 0.52, 0.05), whiteMat);
      signField.position.z = 0.05;
      signGrp.add(signField);
      const torusGeo = this._cachedGeo('bikeShop:wheel', () => new THREE.TorusGeometry(0.16, 0.032, 6, 12));
      for (const wx of [-0.34, 0.34]) {
        const wh = new THREE.Mesh(torusGeo, wheelMat);
        wh.position.set(wx, -0.04, 0.095);
        signGrp.add(wh);
        const hub = new THREE.Mesh(this._boxGeo(0.06, 0.06, 0.05), bikeFrameMat);
        hub.position.set(wx, -0.04, 0.095);
        signGrp.add(hub);
      }
      const topTube = new THREE.Mesh(this._boxGeo(0.46, 0.05, 0.04), stripeRedMat);
      topTube.position.set(0.0, 0.08, 0.1);
      signGrp.add(topTube);
      const seatPost = new THREE.Mesh(this._boxGeo(0.05, 0.24, 0.04), stripeRedMat);
      seatPost.position.set(-0.14, 0.07, 0.1);
      seatPost.rotation.z = 0.25;
      signGrp.add(seatPost);
      const downTube = new THREE.Mesh(this._boxGeo(0.05, 0.3, 0.04), stripeRedMat);
      downTube.position.set(0.16, 0.06, 0.1);
      downTube.rotation.z = 0.45;
      signGrp.add(downTube);
      const saddle = new THREE.Mesh(this._boxGeo(0.16, 0.045, 0.05), wheelMat);
      saddle.position.set(-0.18, 0.2, 0.1);
      signGrp.add(saddle);
      const handlebar = new THREE.Mesh(this._boxGeo(0.16, 0.04, 0.05), bikeFrameMat);
      handlebar.position.set(0.24, 0.2, 0.1);
      signGrp.add(handlebar);
      grp.add(signGrp);
    } else if (style === 'arcade') {
      // Retro neon entertainment hall: marquee canopy aligned to doorOffsetX + neon bands + rooftop crown sign
      const neonGold = this._stdMat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.25 });
      const neonCyan = this._stdMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 0.9, roughness: 0.25 });
      const neonPink = this._stdMat(0xf472b6, { emissive: 0xec4899, emissiveIntensity: 0.9, roughness: 0.25 });

      const marquee = new THREE.Mesh(this._boxGeo(1.92, 0.26, 0.32), roofMat);
      marquee.position.set(doorOffsetX, plinthHeight + 1.76, frontFaceSign * (frontZ + 0.16));
      marquee.castShadow = true;
      grp.add(marquee);
      const marqueeRim = new THREE.Mesh(this._boxGeo(1.98, 0.07, 0.36), neonGold);
      marqueeRim.position.set(doorOffsetX, plinthHeight + 1.88, frontFaceSign * (frontZ + 0.16));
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

      const crownSign = new THREE.Mesh(this._boxGeo(3.2, 0.88, 0.24), trimMat);
      crownSign.position.set(0, roofY + 0.68, frontFaceSign * frontZ * 0.62);
      grp.add(crownSign);
      if (typeof document !== 'undefined') {
        const marqueeMat = getJoeBuildingSignMaterial(signKind === 'prize' ? 'prize' : 'corner');
        if (!this._joeNeonMarqueeMats.includes(marqueeMat)) {
          this._joeNeonMarqueeMats.push(marqueeMat);
        }
        const marqueeFace = new THREE.Mesh(new THREE.PlaneGeometry(3.04, 0.76), marqueeMat);
        marqueeFace.position.set(0, roofY + 0.68, frontFaceSign * (frontZ * 0.62 + 0.13));
        if (frontFaceSign < 0) marqueeFace.rotation.y = Math.PI;
        grp.add(marqueeFace);
      } else {
        const crownFace = new THREE.Mesh(this._boxGeo(2.9, 0.6, 0.25), neonPink);
        crownFace.position.set(0, roofY + 0.68, frontFaceSign * frontZ * 0.62);
        grp.add(crownFace);
      }
    } else if (style === 'hq' || style === 'dept' || style === 'dept_wing') {
      // Corporate skyscraper / Celadon Dept Store crown, blue/cyan neon trim & rooftop features
      const isDept = style === 'dept' || style === 'dept_wing';
      const isWing = style === 'dept_wing';
      const accentGlow = this._stdMat(isDept ? 0xfacc15 : 0x38bdf8, {
        emissive: isDept ? 0xf59e0b : 0x0284c7,
        emissiveIntensity: 0.9,
        roughness: 0.22,
      });
      const padMat = this._stdMat(0x334155, { roughness: 0.85, flatShading: true });
      const steelMat = this._stdMat(0x475569, { roughness: 0.4, metalness: 0.65 });

      const neonBand = new THREE.Mesh(this._boxGeo(width + 0.18, 0.22, depth + 0.18), accentGlow);
      neonBand.position.y = roofY - 0.18;
      grp.add(neonBand);

      const crown = new THREE.Mesh(
        this._boxGeo(width + 0.28, 0.28, depth + 0.28),
        isDept ? roofMat : trimMat
      );
      crown.position.y = roofY + 0.14;
      grp.add(crown);

      const roofDeck = new THREE.Mesh(this._boxGeo(width * 0.94, 0.18, depth * 0.94), roofMat);
      roofDeck.position.y = roofY + 0.32;
      roofDeck.castShadow = true;
      grp.add(roofDeck);

      if (isWing) {
        const wingSkylight = new THREE.Mesh(this._boxGeo(width * 0.54, 0.22, depth * 0.48), glassMat);
        wingSkylight.position.y = roofY + 0.46;
        grp.add(wingSkylight);
      } else if (isDept) {
        // Storefront fascia sign spanning above the dual Celadon Dept doors
        const fasciaSign = new THREE.Mesh(this._boxGeo(width * 0.72, 0.36, 0.16), roofMat);
        fasciaSign.position.set(0, plinthHeight + 2.12, frontFaceSign * (frontZ + 0.08));
        grp.add(fasciaSign);
        const signGlow = new THREE.Mesh(this._boxGeo(width * 0.66, 0.2, 0.18), accentGlow);
        signGlow.position.set(0, plinthHeight + 2.12, frontFaceSign * (frontZ + 0.09));
        grp.add(signGlow);

        // Rooftop vending-deck penthouse & skybridge awning
        const penthouse = new THREE.Mesh(this._boxGeo(width * 0.56, 0.92, depth * 0.48), wallMat);
        penthouse.position.set(0, roofY + 0.86, -depth * 0.12);
        penthouse.castShadow = true;
        grp.add(penthouse);
        const pentRoof = new THREE.Mesh(this._boxGeo(width * 0.62, 0.24, depth * 0.54), roofMat);
        pentRoof.position.set(0, roofY + 1.42, -depth * 0.12);
        pentRoof.castShadow = true;
        grp.add(pentRoof);
        const deptBanner = new THREE.Mesh(this._boxGeo(3.6, 0.72, 0.22), roofMat);
        deptBanner.position.set(0, roofY + 0.88, frontFaceSign * (frontZ * 0.62));
        grp.add(deptBanner);
        if (typeof document !== 'undefined') {
          const deptFace = new THREE.Mesh(new THREE.PlaneGeometry(3.42, 0.62), getJoeBuildingSignMaterial('dept'));
          deptFace.position.set(0, roofY + 0.88, frontFaceSign * (frontZ * 0.62 + 0.12));
          if (frontFaceSign < 0) deptFace.rotation.y = Math.PI;
          grp.add(deptFace);
        } else {
          const deptBannerFace = new THREE.Mesh(this._boxGeo(3.1, 0.4, 0.22), accentGlow);
          deptBannerFace.position.set(0, roofY + 0.85, frontFaceSign * (frontZ * 0.62));
          grp.add(deptBannerFace);
        }
      } else {
        // Silph Joe Co. rooftop skyscraper sign
        if (signKind === 'silph' && typeof document !== 'undefined') {
          const silphBack = new THREE.Mesh(this._boxGeo(4.1, 1.06, 0.26), trimMat);
          silphBack.position.set(0, roofY + 0.96, frontFaceSign * (frontZ * 0.74));
          grp.add(silphBack);
          const silphMat = getJoeBuildingSignMaterial('silph');
          const silphFace = new THREE.Mesh(new THREE.PlaneGeometry(3.88, 0.94), silphMat);
          silphFace.position.set(0, roofY + 0.96, frontFaceSign * (frontZ * 0.74 + 0.145));
          if (frontFaceSign < 0) silphFace.rotation.y = Math.PI;
          grp.add(silphFace);
        }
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
      }
    } else if (style === 'league') {
      // Grand Copollamon League palace: portico aligned to doorOffsetX, domed pavilion & royal banners
      for (const side of [-1, 1]) {
        const pen = createJoePennant({
          x: x + side * (width * 0.44),
          y: baseY + roofY + 0.22,
          z: z + frontFaceSign * (frontZ * 0.76),
          color: 0x4f46e5,
          accentColor: 0xfacc15,
          height: 2.0,
          phase: side * 0.7,
          boxGeo: this._boxGeo.bind(this),
          cachedGeo: this._cachedGeo.bind(this),
          stdMat: this._stdMat.bind(this),
        });
        if (pen) {
          this.group.add(pen.grp);
          this._animatedPennants.push(pen);
        }
      }
      const leaguePortico = new THREE.Group();
      leaguePortico.position.set(doorOffsetX, 0, 0);
      leaguePortico.rotation.y = frontFaceRotY;

      const colGeo = this._cachedGeo('league:col', () => new THREE.CylinderGeometry(0.12, 0.145, 2.35, 8));
      for (const cx of [-1.68, -0.78, 0.78, 1.68]) {
        const col = new THREE.Mesh(colGeo, sillMat);
        col.position.set(cx, plinthHeight + 1.18, frontZ + 0.22);
        col.castShadow = true;
        leaguePortico.add(col);
        const cap = new THREE.Mesh(this._boxGeo(0.34, 0.1, 0.34), brassMat);
        cap.position.set(cx, plinthHeight + 2.36, frontZ + 0.22);
        leaguePortico.add(cap);
      }

      const porticoW = Math.min(width * 0.78, 4.4);
      const porticoBeam = new THREE.Mesh(this._boxGeo(porticoW, 0.2, 0.42), sillMat);
      porticoBeam.position.set(0, plinthHeight + 2.48, frontZ + 0.2);
      leaguePortico.add(porticoBeam);

      const pedW = porticoW * 0.52;
      const pedGeo = this._cachedGeo(`league:pediment:${pedW.toFixed(2)}`, () => {
        const s = new THREE.Shape();
        s.moveTo(-pedW, 0);
        s.lineTo(0, 0.88);
        s.lineTo(pedW, 0);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: false });
        g.translate(0, 0, -0.18);
        return g;
      });
      const pediment = new THREE.Mesh(pedGeo, roofMat);
      pediment.position.set(0, plinthHeight + 2.58, frontZ + 0.2);
      pediment.castShadow = true;
      leaguePortico.add(pediment);

      const goldRim = new THREE.Mesh(this._boxGeo(porticoW * 1.04, 0.08, 0.44), brassMat);
      goldRim.position.set(0, plinthHeight + 2.58, frontZ + 0.2);
      leaguePortico.add(goldRim);

      // Glowing champion crest in the pediment
      const crest = new THREE.Mesh(
        this._boxGeo(0.42, 0.42, 0.14),
        this._stdMat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.95, roughness: 0.2 })
      );
      crest.position.set(0, plinthHeight + 2.95, frontZ + 0.38);
      crest.rotation.z = Math.PI * 0.25;
      leaguePortico.add(crest);
      grp.add(leaguePortico);

      // Royal banners flanking facade
      const bannerMat = this._stdMat(0xb91c1c, { roughness: 0.72 });
      for (const side of [-1, 1]) {
        const bx = doorOffsetX + side * 1.24;
        if (Math.abs(bx) > width * 0.5 - 0.35) continue;
        const banner = new THREE.Mesh(this._boxGeo(0.34, 1.35, 0.05), bannerMat);
        banner.position.set(bx, plinthHeight + 1.5, frontFaceSign * (frontZ + 0.05));
        grp.add(banner);
        const trim = new THREE.Mesh(this._boxGeo(0.36, 0.1, 0.06), brassMat);
        trim.position.set(bx, plinthHeight + 0.82, frontFaceSign * (frontZ + 0.055));
        grp.add(trim);
      }

      // Vaulted/domed central roof pavilion with golden finial
      const cornice = new THREE.Mesh(this._boxGeo(width + 0.44, 0.2, depth + 0.44), brassMat);
      cornice.position.y = roofY + 0.06;
      grp.add(cornice);

      const drumGeo = this._cachedGeo('league:drum', () => new THREE.CylinderGeometry(1.4, 1.55, 0.58, 12));
      const drum = new THREE.Mesh(drumGeo, sillMat);
      drum.position.y = roofY + 0.42;
      drum.scale.set(1, 1, Math.min(1, depth / 3.4));
      drum.castShadow = true;
      grp.add(drum);

      const domeGeo = this._cachedGeo(
        'league:dome',
        () => new THREE.SphereGeometry(1.4, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)
      );
      const dome = new THREE.Mesh(domeGeo, roofMat);
      dome.position.y = roofY + 0.7;
      dome.scale.set(1, 1, Math.min(1, depth / 3.4));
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

    if (hasNeonBand && style !== 'arcade' && style !== 'hq' && style !== 'dept' && style !== 'dept_wing' && style !== 'league') {
      const neonMat = this._stdMat(0xfacc15, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      });
      const band = new THREE.Mesh(this._boxGeo(width + 0.18, 0.22, depth + 0.18), neonMat);
      band.position.y = roofY - 0.28;
      grp.add(band);
    }

    this._registerStaticGroup(grp, x, z, Math.hypot(width, depth) * 0.5 + 4);
    if (!skipObstacle) {
      if (boxCollider && typeof boxCollider.hw === 'number' && typeof boxCollider.hd === 'number') {
        this.obstacles.push({ x, z, hw: boxCollider.hw, hd: boxCollider.hd });
      } else {
        this.obstacles.push({ x, z, radius: obstacleRadius });
      }
    }
  }

  // Non-blocking low-poly wooden framing, corner stakes & stacked timber planks
  // decorating the bare grey foundation tiles of Vermilion City's Machop construction lot.
  _buildVermilionConstructionLot() {
    const c0 = tileToWorld(248, 186);
    const c1 = tileToWorld(251, 189);
    const cx = (c0.x + c1.x) * 0.5;
    const cz = (c0.z + c1.z) * 0.5;
    const baseY = getEffectiveGroundHeight(cx, cz);

    const lotW = 3 * TILE_SIZE + 0.8;
    const lotD = 3 * TILE_SIZE + 0.8;
    const hw = lotW * 0.5;
    const hd = lotD * 0.5;

    const timberDark = this._stdMat(0x7c4d27, { flatShading: true, roughness: 0.88 });
    const timberWarm = this._stdMat(0xb57d47, { flatShading: true, roughness: 0.82 });
    const plankLight = this._stdMat(0xd4a36a, { flatShading: true, roughness: 0.8 });
    const stakePaint = this._stdMat(0xdc2626, { flatShading: true, roughness: 0.72 });
    const stringMat = this._stdMat(0xfef08a, { roughness: 0.65 });
    const concreteMat = this._stdMat(0x94a3b8, { flatShading: true, roughness: 0.92 });

    const grp = new THREE.Group();
    grp.position.set(cx, baseY, cz);

    // Subtle foundation perimeter curb stones
    for (const sz of [-1, 1]) {
      const curbZ = new THREE.Mesh(this._boxGeo(lotW + 0.25, 0.08, 0.22), concreteMat);
      curbZ.position.set(0, 0.02, sz * hd);
      curbZ.receiveShadow = true;
      grp.add(curbZ);
    }
    for (const sx of [-1, 1]) {
      const curbX = new THREE.Mesh(this._boxGeo(0.22, 0.08, lotD + 0.25), concreteMat);
      curbX.position.set(sx * hw, 0.02, 0);
      curbX.receiveShadow = true;
      grp.add(curbX);
    }

    // Corner wooden stakes with red safety caps + low string lines along N/E/S sides
    const corners = [
      [-hw, -hd],
      [hw, -hd],
      [hw, hd],
      [-hw, hd],
    ];
    for (const [px, pz] of corners) {
      const stake = new THREE.Mesh(this._boxGeo(0.14, 0.86, 0.14), timberDark);
      stake.position.set(px, 0.43, pz);
      stake.castShadow = true;
      grp.add(stake);
      const cap = new THREE.Mesh(this._boxGeo(0.18, 0.12, 0.18), stakePaint);
      cap.position.set(px, 0.88, pz);
      grp.add(cap);
    }
    // Safety string lines around north & east edges (leaving front open for clear walking)
    const northLine = new THREE.Mesh(this._boxGeo(lotW, 0.04, 0.04), stringMat);
    northLine.position.set(0, 0.68, -hd);
    grp.add(northLine);
    const eastLine = new THREE.Mesh(this._boxGeo(0.04, 0.04, lotD), stringMat);
    eastLine.position.set(hw, 0.68, 0);
    grp.add(eastLine);

    // Partially raised wooden post-and-beam structural frame at the north edge
    const postXs = [-hw + 0.35, -0.55, 0.85, hw - 0.35];
    for (const px of postXs) {
      const post = new THREE.Mesh(this._boxGeo(0.18, 2.05, 0.18), timberWarm);
      post.position.set(px, 1.02, -hd + 0.32);
      post.castShadow = true;
      grp.add(post);
      const foot = new THREE.Mesh(this._boxGeo(0.32, 0.14, 0.32), concreteMat);
      foot.position.set(px, 0.07, -hd + 0.32);
      grp.add(foot);
    }
    const topBeam = new THREE.Mesh(this._boxGeo(lotW - 0.5, 0.18, 0.2), timberDark);
    topBeam.position.set(0, 2.02, -hd + 0.32);
    topBeam.castShadow = true;
    grp.add(topBeam);
    // Diagonal timber braces on outer bays
    for (const side of [-1, 1]) {
      const brace = new THREE.Mesh(this._boxGeo(0.1, 0.95, 0.1), timberWarm);
      brace.position.set(side * (hw - 0.72), 1.62, -hd + 0.32);
      brace.rotation.z = side * 0.72;
      grp.add(brace);
    }
    // Partial side rafters projecting forward over the north edge
    for (const rx of [-hw + 0.35, hw - 0.35]) {
      const rPost = new THREE.Mesh(this._boxGeo(0.18, 1.68, 0.18), timberWarm);
      rPost.position.set(rx, 0.84, -hd + 1.55);
      rPost.castShadow = true;
      grp.add(rPost);
      const rafter = new THREE.Mesh(this._boxGeo(0.16, 0.16, 1.65), timberDark);
      rafter.position.set(rx, 1.85, -hd + 0.96);
      rafter.rotation.x = 0.22;
      grp.add(rafter);
    }

    // Stacked timber planks neatly off the southwest corner of the foundation
    const stackGrp = new THREE.Group();
    stackGrp.position.set(-hw + 0.95, 0, hd - 0.55);
    stackGrp.rotation.y = 0.18;
    for (const bx of [-0.55, 0.55]) {
      const sleeper = new THREE.Mesh(this._boxGeo(0.14, 0.1, 0.68), timberDark);
      sleeper.position.set(bx, 0.05, 0);
      stackGrp.add(sleeper);
    }
    for (let layer = 0; layer < 4; layer++) {
      for (let row = 0; row < 3; row++) {
        const len = 1.65 + ((layer + row) % 2) * 0.22;
        const plank = new THREE.Mesh(
          this._boxGeo(len, 0.08, 0.18),
          (layer + row) % 2 === 0 ? plankLight : timberWarm
        );
        plank.position.set(0, 0.14 + layer * 0.09, (row - 1) * 0.21);
        plank.castShadow = true;
        plank.receiveShadow = true;
        stackGrp.add(plank);
      }
    }
    grp.add(stackGrp);

    // Second low pile of short lumber blocks & a small sawhorse near the east side
    const blockGrp = new THREE.Group();
    blockGrp.position.set(hw - 0.72, 0, 0.45);
    blockGrp.rotation.y = -0.35;
    for (let i = 0; i < 3; i++) {
      const beam = new THREE.Mesh(this._boxGeo(0.22, 0.2, 1.25), i === 2 ? plankLight : timberWarm);
      beam.position.set((i % 2 - 0.5) * 0.28, 0.1 + Math.floor(i / 2) * 0.2, 0);
      beam.castShadow = true;
      blockGrp.add(beam);
    }
    grp.add(blockGrp);

    this._registerStaticGroup(grp, cx, cz, 5);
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

    const padGeo = this._boxGeo(1.56, 0.30, 0.86);
    const outerGeo = this._boxGeo(1.40, 0.036, 0.72);
    const trimGeo = this._boxGeo(1.26, 0.042, 0.58);
    const innerGeo = this._boxGeo(1.14, 0.046, 0.46);
    const cornerGeo = this._boxGeo(0.11, 0.05, 0.11);
    const stripeGeo = this._boxGeo(0.84, 0.05, 0.045);
    const arrowBarGeo = this._boxGeo(0.16, 0.052, 0.055);
    const arrowTipGeo = this._boxGeo(0.11, 0.052, 0.11);

    for (const d of this.doors) {
      const dir = d.preferDir || ((d.exitZ ?? d.z) < d.z ? 'n' : 's');
      const isNorth = dir === 'n';
      const isEast = dir === 'e';
      const isWest = dir === 'w';
      const isEWFace = isEast || isWest;
      const matCx = typeof d._cx === 'number' ? d._cx : d.x;
      const matCz = typeof d._cz === 'number' ? d._cz : d.z;
      const spanX = d._spanX || 1;
      const spanZ = d._spanZ || 1;
      const isDouble =
        spanX >= 2 ||
        spanZ >= 2 ||
        d.doorId === 'ss_anne' ||
        d.doorId === 'indigo_lobby' ||
        d.doorId === 'celadon_mansion_back';
      const isBridgeAdj =
        d.doorId === 'ss_anne' ||
        d.doorId === 'seafoam_islands' ||
        d.doorId === 'seafoam_islands_w';
      const shift =
        d.kind !== 'cave' && d.kind !== 'ship' && d.doorId !== 'pokemon_tower'
          ? 0.06
          : 0;
      const mx = matCx + (isWest ? -shift : isEast ? shift : 0);
      const mz = matCz + (isNorth ? -shift : !isEWFace ? shift : 0);

      let groundY = Math.max(
        getEffectiveGroundHeight(mx, mz),
        getEffectiveGroundHeight(mx - 0.65, mz - 0.42),
        getEffectiveGroundHeight(mx + 0.65, mz - 0.42),
        getEffectiveGroundHeight(mx - 0.65, mz + 0.42),
        getEffectiveGroundHeight(mx + 0.65, mz + 0.42)
      );
      if (isBridgeAdj) {
        groundY = Math.max(
          groundY,
          getEffectiveGroundHeight(mx, matCz + (isNorth ? -TILE_SIZE : TILE_SIZE))
        );
      }

      const matGrp = new THREE.Group();
      matGrp.position.set(mx, groundY + 0.055, mz);
      if (isNorth) {
        matGrp.rotation.y = Math.PI;
      } else if (isWest) {
        matGrp.rotation.y = -Math.PI * 0.5;
      } else if (isEast) {
        matGrp.rotation.y = Math.PI * 0.5;
      }
      if (isDouble) {
        const stretch = isEWFace ? Math.max(1.55, spanZ * 0.85) : Math.max(1.55, spanX * 0.85);
        matGrp.scale.set(stretch, 1, 1);
      }

      const stonePad = new THREE.Mesh(padGeo, stonePadMat);
      stonePad.position.y = -0.15;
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

      for (const cx of [-0.51, 0.51]) {
        for (const cz of [-0.17, 0.17]) {
          const corner = new THREE.Mesh(cornerGeo, accentMat);
          corner.position.set(cx, 0.015, cz);
          matGrp.add(corner);
        }
      }

      for (const sz of [-0.16, 0.16]) {
        const stripe = new THREE.Mesh(stripeGeo, borderMat);
        stripe.position.set(0, 0.015, sz);
        matGrp.add(stripe);
      }

      const arrowShaft = new THREE.Mesh(arrowBarGeo, accentMat);
      arrowShaft.position.set(0, 0.016, 0.04);
      arrowShaft.rotation.y = Math.PI * 0.5;
      matGrp.add(arrowShaft);

      const arrowHead = new THREE.Mesh(arrowTipGeo, accentMat);
      arrowHead.position.set(0, 0.016, -0.05);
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
    const cliffTiles = [];
    const rockBuckets = makeBuckets();
    const flowerBuckets = makeBuckets();

    const flowerPalette = [0xef4444, 0xfacc15, 0x38bdf8, 0xf472b6];

    for (let tz = 0; tz < POKERED_H; tz++) {
      for (let tx = 0; tx < POKERED_W; tx++) {
        const code = getPokeredTile(tx, tz);
        if (
          code !== TILE_CODES.TALL_GRASS &&
          code !== TILE_CODES.TREE &&
          code !== TILE_CODES.CLIFF &&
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
          const tuftOffsets = [
            [-0.31, -0.27, 0.0, 0.90],
            [0.29, -0.25, 0.28, 1.02],
            [-0.25, 0.29, 0.54, 0.98],
            [0.30, 0.25, 0.81, 0.88],
            [0.01, 0.02, 0.14, 1.08],
          ];
          for (let ti = 0; ti < tuftOffsets.length; ti++) {
            const [ox, oz, rotOff, sBase] = tuftOffsets[ti];
            const gx = x + ox;
            const gz = z + oz;
            grassBuckets[ci].push({
              x: gx,
              y: getEffectiveGroundHeight(gx, gz) - 0.04,
              z: gz,
              rotY: (h + rotOff) * Math.PI * 2,
              scale: sBase + ((tx + tz + ti) % 3) * 0.05,
            });
          }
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
          if (this.excludeCliffSet?.has(`${tx},${tz}`)) continue;
          const baseY = getTerrainHeight(x, z) - 0.14;
          const h1 = 1.05 + h * 0.45;
          const h2 = 0.65 + hash2D(tx, tz, 73) * 0.35;
          cliffTiles.push({
            tx,
            tz,
            x,
            z,
            baseY,
            h1,
            h2,
            h,
            dWalk,
            mapKey,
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
        }
      }
    }

    await this._addChunkedInstancedProp('/models/props/tall_grass.glb', grassBuckets, {
      targetHeight: 0.86,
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

    buildDetailedCliffs({
      cliffTiles,
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      HIGHLAND_MAP_KEYS,
      getPokeredTile,
      getPokeredMapAt,
      tileToWorld,
      getTerrainHeight,
      hash2D,
      excludeCliffSet: this.excludeCliffSet,
      getChunkIndex: this._getChunkIndex.bind(this),
      emitChunkedBatches: this._emitChunkedBatches.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      stdMat: this._stdMat.bind(this),
    });

    buildDetailedFences({
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      TOWN_MAP_KEYS,
      getPokeredTile,
      getPokeredMapAt,
      tileToWorld,
      getEffectiveGroundHeight,
      getChunkIndex: this._getChunkIndex.bind(this),
      emitChunkedBatches: this._emitChunkedBatches.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      boxGeo: this._boxGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      mergeGeoParts,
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

    this._buildGroundClutter();
  }

  _buildGroundClutter() {
    buildGroundAccents({
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      getPokeredTile,
      getPokeredMapAt,
      tileToWorld,
      getEffectiveGroundHeight,
      TOWN_MAP_KEYS,
      HIGHLAND_MAP_KEYS,
      hash2D,
      getChunkIndex: this._getChunkIndex.bind(this),
      emitChunkedBatches: this._emitChunkedBatches.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      mergeGeoParts,
    });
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

  _applyEntityModelState(ent) {
    const inst = ent?.inst;
    if (!inst?.root) return;

    const px = this.trainerPos.x;
    const pz = this.trainerPos.z;
    const ex = ent.pos ? ent.pos.x : ent.x;
    const ez = ent.pos ? ent.pos.z : ent.z;
    const dx = ex - px;
    const dz = ez - pz;
    const inView = Boolean(this._inspectTopDown) || dx * dx + dz * dz <= 68 * 68;

    switch (ent._entityKind) {
      case 'npc':
        inst.root.position.set(ent.x, ent.y, ent.z);
        inst.root.rotation.y = ent.yaw;
        inst.play?.('Idle');
        inst.root.visible = inView;
        break;
      case 'trainer':
        inst.root.position.set(ent.x, ent.y, ent.z);
        inst.root.rotation.y = ent.yaw;
        inst.play?.('Idle');
        if (!ent.alertSprite) {
          const alertSprite = createAlertSprite();
          alertSprite.position.set(0, 2.15, 0);
          ent.alertSprite = alertSprite;
        }
        if (ent.alertSprite.parent !== inst.root) {
          inst.root.add(ent.alertSprite);
        }
        ent.alertSprite.visible = ent.alertTimer > 0;
        inst.root.visible = !this._isTrainerRemoved(ent) && (inView || ent.alertTimer > 0);
        break;
      case 'story':
        inst.root.position.set(ent.x, ent.baseY, ent.z);
        inst.root.rotation.y = ent.yaw;
        if (!ent.isPedestal) {
          inst.play?.('Idle');
        }
        inst.root.visible = !((ent.isPedestal && ent.collected) || ent.departed) && inView;
        break;
      case 'orb':
        inst.root.position.set(ent.x, ent.baseY, ent.z);
        inst.root.visible = !ent.collected && inView;
        break;
      case 'wild':
        inst.root.position.copy(ent.pos);
        inst.play?.('Idle');
        inst.root.visible = Boolean(ent.alive) && inView;
        break;
      case 'static':
        inst.root.position.set(ent.x, ent.baseY, ent.z);
        inst.play?.('Idle');
        inst.root.visible = !ent.defeated && inView;
        break;
      default:
        break;
    }
  }

  async _ensureEntityModel(ent) {
    if (!ent || ent.inst || ent._loadingModel || !ent._spawnModel) return ent?.inst || null;
    ent._loadingModel = true;
    try {
      const inst = await ent._spawnModel();
      if (!inst) return null;
      ent.inst = inst;
      this._applyEntityModelState(ent);
      if (inst.root && inst.root.parent !== this.group) {
        this.group.add(inst.root);
      }
      return inst;
    } finally {
      ent._loadingModel = false;
    }
  }

  async _preloadNearbyEntityModels(radius = 85) {
    const px = this.trainerPos.x;
    const pz = this.trainerPos.z;
    const rSq = radius * radius;
    const promises = [];
    const queueIfNear = (ent, isActive) => {
      if (!ent || ent.inst || ent._loadingModel || !ent._spawnModel || !isActive) return;
      const ex = ent.pos ? ent.pos.x : ent.x;
      const ez = ent.pos ? ent.pos.z : ent.z;
      const dx = ex - px;
      const dz = ez - pz;
      if (dx * dx + dz * dz <= rSq) {
        promises.push(this._ensureEntityModel(ent));
      }
    };
    for (let i = 0; i < this.npcEntities.length; i++) {
      queueIfNear(this.npcEntities[i], true);
    }
    for (let i = 0; i < this.trainerEntities.length; i++) {
      const t = this.trainerEntities[i];
      queueIfNear(t, !this._isTrainerRemoved(t));
    }
    for (let i = 0; i < this.storyEntities.length; i++) {
      const st = this.storyEntities[i];
      queueIfNear(st, !((st.isPedestal && st.collected) || st.departed));
    }
    for (let i = 0; i < this.orbEntities.length; i++) {
      const o = this.orbEntities[i];
      queueIfNear(o, !o.collected);
    }
    for (let i = 0; i < this.wildCreatures.length; i++) {
      const w = this.wildCreatures[i];
      queueIfNear(w, w.alive);
    }
    for (let i = 0; i < this.staticEntities.length; i++) {
      const s = this.staticEntities[i];
      queueIfNear(s, !s.defeated);
    }
    if (promises.length > 0) {
      await Promise.all(promises);
    }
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
      this.obstacles.push({ x, z, radius: 0.5 });

      let kind = npc.kind || npc.role || 'npc';
      if (npc.id === 'nurse_joe') kind = 'heal';
      else if (npc.id === 'mart_clerk') kind = 'shop';

      this.npcEntities.push({
        _entityKind: 'npc',
        data: npc,
        kind,
        inst: null,
        _loadingModel: false,
        _spawnModel: () =>
          instantiateModel(npc.modelUrl || '/models/npcs/prof_copolla.glb', {
            targetHeight: 1.6,
            fallbackColor: 0x38bdf8,
          }),
        x,
        y,
        z,
        yaw,
      });
    }

    // Viridian City Old Man (catching demo) — stands on the open lawn just east of the
    // north road (tile 21,5 of ViridianCity) so he never blocks the Route 2 path or any door.
    const viridianRect = POKERED_MAP_RECTS.find((m) => m.key === 'ViridianCity');
    if (MAP_ALIGNED && viridianRect) {
      const pt = tileToWorld(viridianRect.tx + 21, viridianRect.tz + 5);
      const ox = Number(pt.x.toFixed(2));
      const oz = Number(pt.z.toFixed(2));
      this.obstacles.push({ x: ox, z: oz, radius: 0.5 });
      this.npcEntities.push({
        _entityKind: 'npc',
        data: {
          id: 'viridian_old_man_tutorial',
          name: 'Old Man',
          kind: 'old_man_tutorial',
          label: 'Talk to Old Man (Catching Demo)',
          modelUrl: '/models/npcs/mr_fuji.glb',
          x: ox,
          z: oz,
          yaw: -Math.PI * 0.5,
        },
        kind: 'old_man_tutorial',
        inst: null,
        _loadingModel: false,
        _spawnModel: () =>
          instantiateModel('/models/npcs/mr_fuji.glb', {
            targetHeight: 1.6,
            fallbackColor: 0xa8a29e,
          }),
        x: ox,
        y: getEffectiveGroundHeight(ox, oz),
        z: oz,
        yaw: -Math.PI * 0.5,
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
      const obstacleRef = { x, z, radius: 0.52, dynamic: true };

      const isBoss = Boolean(tr.badge || tr.badgeId || tr.isGymLeader || tr.isChampion);
      const sightRange =
        typeof tr.sightRange === 'number' ? tr.sightRange : isBoss ? 0 : 7.0;

      const trainerEntity = {
        _entityKind: 'trainer',
        data: tr,
        inst: null,
        _loadingModel: false,
        _spawnModel: () =>
          instantiateModel(tr.modelUrl || '/models/npcs/trainer_scout.glb', {
            targetHeight: 1.62,
            fallbackColor: 0xf43f5e,
          }),
        alertSprite: null,
        alertTimer: 0,
        obstacleRef,
        x,
        y,
        z,
        yaw,
        sightRange,
        isBoss,
        defeated: false,
        departing: false,
        departed: false,
      };
      obstacleRef.isActive = () => !this._isTrainerRemoved(trainerEntity);
      this.obstacles.push(obstacleRef);
      this.trainerEntities.push(trainerEntity);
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
      const raw = storyList[i];
      if (!raw || raw.interiorId) continue;
      let s = raw;
      if (raw.id === 'cerulean_cave_guard' && CERULEAN_CAVE_DOOR) {
        s = {
          ...raw,
          x: CERULEAN_CAVE_DOOR.x - 1.65,
          z: (CERULEAN_CAVE_DOOR.exitZ ?? CERULEAN_CAVE_DOOR.z + 1.4) + 0.05,
          yaw: 0,
          unlockedOffset: { dx: -0.05, dz: 0.25, yaw: Math.PI * 0.5 },
        };
      }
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

      const baseY = isPedestal ? groundY + 0.1 : groundY;
      const collected = Boolean(s.storyFlag && this.storyFlags.has(s.storyFlag));

      const entity = {
        _entityKind: 'story',
        data: s,
        kind: 'story_npc',
        storyFlag: s.storyFlag || null,
        isPedestal,
        collected,
        inst: null,
        _loadingModel: false,
        _spawnModel: () =>
          instantiateModel(modelUrl, {
            targetHeight: isPedestal ? 0.58 : 1.6,
            fallbackColor: isPedestal ? 0xfacc15 : 0x38bdf8,
          }),
        x,
        baseY,
        z,
        yaw,
        origX: x,
        origZ: z,
        origYaw: yaw,
        steppedAside: false,
        departed: false,
        obstacleRef: null,
        phase: i * 0.85,
      };
      const obstacleRef = {
        x,
        z,
        radius: 0.52,
        dynamic: true,
        isActive: () => !(entity.isPedestal && entity.collected) && !entity.departed,
      };
      entity.obstacleRef = obstacleRef;
      this.storyEntities.push(entity);
      this.obstacles.push(obstacleRef);
    }
  }

  _faceEntityTowardPlayer(ent) {
    if (!ent || ent.isPedestal) return;
    const dx = this.trainerPos.x - ent.x;
    const dz = this.trainerPos.z - ent.z;
    if (dx * dx + dz * dz < 1e-6) return;
    const yaw = Math.atan2(dx, dz);
    ent.yaw = yaw;
    if (ent.inst?.root) {
      ent.inst.root.rotation.y = yaw;
    }
  }

  async _spawnItemOrbs() {
    if (!MAP_ALIGNED) return;
    const orbList = Array.isArray(ITEM_ORBS) ? ITEM_ORBS : Object.values(ITEM_ORBS || {});
    for (let i = 0; i < orbList.length; i++) {
      const orb = orbList[i];
      const x = orb.x ?? orb.pos?.x ?? 0;
      const z = orb.z ?? orb.pos?.z ?? 0;
      const y = getEffectiveGroundHeight(x, z);
      this.orbEntities.push({
        _entityKind: 'orb',
        data: orb,
        inst: null,
        _loadingModel: false,
        _spawnModel: () =>
          instantiateModel(getItemModelUrl(orb.itemId) || '/models/props/item_orb.glb', {
            targetHeight: 0.54,
            fallbackColor: 0xfacc15,
          }),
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
        this._createWildInstance(zone, spId, pt.x, pt.z, {
          x: pt.x,
          z: pt.z,
          hw: TILE_SIZE * 0.45,
          hd: TILE_SIZE * 0.45,
        });
      } else if (MAP_ALIGNED) {
        const patches = zone.grassPatches;
        if (Array.isArray(patches) && patches.length > 0) {
          const homePatch = patches[zi % patches.length];
          this._createWildInstance(zone, spId, homePatch.x, homePatch.z, homePatch);
        }
      }
    }
  }

  _createWildInstance(zone, speciesId, x, z, homePatch = null) {
    const spec = SPECIES[speciesId];
    const y = getEffectiveGroundHeight(x, z);

    const minLvl = zone.levelRange?.[0] ?? 3;
    const maxLvl = zone.levelRange?.[1] ?? minLvl;
    const level = minLvl + Math.floor(Math.random() * (maxLvl - minLvl + 1));

    const wild = {
      _entityKind: 'wild',
      zone,
      homePatch,
      speciesId,
      level,
      inst: null,
      _loadingModel: false,
      _spawnModel: () =>
        instantiateModel(spec.modelUrl, {
          targetHeight: spec.targetHeight || 1.0,
        }),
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

      const isDefeated =
        this.defeatedStatics.has(stat.id) ||
        Boolean(stat.aliasId && this.defeatedStatics.has(stat.aliasId));

      const entity = {
        _entityKind: 'static',
        data: stat,
        id: stat.id,
        aliasId: stat.aliasId || null,
        speciesId: stat.speciesId,
        level: stat.level,
        isMewtwo: Boolean(stat.isMewtwo),
        isFloating,
        inst: null,
        _loadingModel: false,
        _spawnModel: () =>
          instantiateModel(
            spec?.modelUrl || `/models/creatures/${stat.speciesId}.glb`,
            {
              targetHeight:
                spec?.targetHeight ||
                (stat.isMewtwo ? 1.72 : stat.speciesId === 'snorlaxjoe' ? 1.85 : 1.35),
              fallbackColor: stat.isMewtwo ? 0xfef08a : 0x38bdf8,
            }
          ),
        x: stat.x,
        baseY,
        z: stat.z,
        defeated: isDefeated,
      };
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
      if (isTextEntryTarget(e.target)) return;
      const code = e.code;
      if (code === 'Space') e.preventDefault();
      this.keys.add(code);
      if (this.callbacks.isInputBlocked?.()) return;
      if (
        !e.repeat &&
        (code === 'KeyF' || code === 'Space' || code === 'Enter' || code === 'KeyZ') &&
        this.currentPrompt &&
        !this._trainerAlertPending &&
        !this.cutscene?.isActive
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
    if (!this.currentPrompt || this._trainerAlertPending || this.cutscene?.isActive) return;
    if (this.callbacks.isInputBlocked?.()) return;
    if (this._ledgeJump) return;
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
      promptKind === 'slots' ||
      promptKind === 'old_man_tutorial'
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

    if (this.cutscene?.isActive) {
      this.cutscene.update(dt, elapsed);
      this.trainer.root.position.copy(this.trainerPos);
      this.trainer.root.rotation.y = this.trainerYaw;
      this.trainer.update(dt);

      const cpx = this.trainerPos.x;
      const cpz = this.trainerPos.z;
      const cullSq = this.animCullRadius * this.animCullRadius;
      for (let i = 0; i < this.npcEntities.length; i++) {
        const n = this.npcEntities[i];
        if (n.inst?.root?.visible && (n.x - cpx) ** 2 + (n.z - cpz) ** 2 <= cullSq) {
          n.inst.update(dt);
        }
      }
      for (let i = 0; i < this.storyEntities.length; i++) {
        const st = this.storyEntities[i];
        if (!st.inst?.root?.visible || st.isPedestal) continue;
        if ((st.x - cpx) ** 2 + (st.z - cpz) ** 2 <= cullSq) {
          st.inst.update(dt);
        }
      }
      for (let i = 0; i < this.trainerEntities.length; i++) {
        const t = this.trainerEntities[i];
        if (!t.inst?.root?.visible) continue;
        if ((t.x - cpx) ** 2 + (t.z - cpz) ** 2 <= cullSq) {
          t.inst.update(dt);
        }
      }
      for (let i = 0; i < this.staticEntities.length; i++) {
        const s = this.staticEntities[i];
        if (s.defeated || !s.inst?.root?.visible) continue;
        if ((s.x - cpx) ** 2 + (s.z - cpz) ** 2 <= cullSq) {
          s.inst.update(dt);
        }
      }
      for (let i = 0; i < this.wildCreatures.length; i++) {
        const w = this.wildCreatures[i];
        if (!w.alive || !w.inst?.root?.visible) continue;
        if ((w.pos.x - cpx) ** 2 + (w.pos.z - cpz) ** 2 <= cullSq) {
          w.inst.update(dt);
        }
      }

      const target = this.cutscene.cameraTarget || this.trainerPos;
      this.cameraYaw = 0;
      const camOffX =
        Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
      const camOffZ =
        Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
      const camOffY = Math.sin(this.cameraPitch) * this.cameraDist + 1.5;

      this._camDesiredPos.set(
        target.x + camOffX,
        target.y + camOffY,
        target.z + camOffZ
      );
      this.camera.position.lerp(this._camDesiredPos, Math.min(1, dt * 8));
      this.camera.lookAt(target.x, target.y + 1.15, target.z);
      return;
    }

    this.encounterCooldown = Math.max(0, this.encounterCooldown - dt);
    this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    this._guardCooldown = Math.max(0, this._guardCooldown - dt);
    this._pewterGuideCooldown = Math.max(0, this._pewterGuideCooldown - dt);
    this._cyclingWarnCooldown = Math.max(0, this._cyclingWarnCooldown - dt);

    if (this._ledgeJump) {
      const j = this._ledgeJump;
      j.t += dt / j.duration;
      if (j.t >= 1) {
        this.trainerPos.set(j.endX, j.endY, j.endZ);
        this._ledgeJump = null;
        this.trainer.play('Idle');
        this.vfx?.spawnBurst(
          this._scratchVec3.copy(this.trainerPos).setY(this.trainerPos.y + 0.25),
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
      const moveSpeed = this.surfActive
        ? RED_OVERWORLD_WALK_SPEED
        : this.bikeActive
          ? RED_OVERWORLD_BIKE_SPEED
          : sprinting
            ? RED_OVERWORLD_SPRINT_SPEED
            : RED_OVERWORLD_WALK_SPEED;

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
      const cyclingDriftZ = onCyclingRoad && this.bikeActive && forward <= 0 ? 2.8 * dt : 0;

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
            duration: 0.52,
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

          // Pewter City East Exit guide escort: stop player without Boulder Badge from entering Route 3
          if (
            !this.badges.has('boulder_badge') &&
            this._pewterGuideCooldown <= 0 &&
            !this.cutscene?.isActive &&
            mx > 0.05
          ) {
            const pewterGate = this.worldGateEntities.find(
              (g) => g.id === 'gate_pewter_east'
            );
            if (
              pewterGate &&
              Math.abs(nx - pewterGate.x) < 1.65 &&
              Math.abs(nz - pewterGate.z) < 3.6 &&
              nx > pewterGate.x - 1.55
            ) {
              this._pewterGuideCooldown = 2.0;
              this.keys.clear();
              this.trainer.root.position.copy(this.trainerPos);
              this.trainer.root.rotation.y = this.trainerYaw;
              this.trainer.play('Idle');
              this.callbacks.onPewterGuideBlocked?.();
              return;
            }
          }

          if (!this.surfActive) {
            const tTile = worldToTile(targetX, targetZ);
            this._facingWater = getPokeredTile(tTile.tx, tTile.tz) === TILE_CODES.WATER;
          } else {
            this._facingWater = false;
          }

          const resolved = this._resolveCollisions(targetX, targetZ, 0.36);

          if (
            !this.surfActive &&
            !this.bikeActive &&
            !this.keyItems.has('bicycle') &&
            this._isOnCyclingRoad(resolved.x, resolved.z)
          ) {
            if (this._cyclingWarnCooldown <= 0) {
              this._cyclingWarnCooldown = 2.5;
              audio.playBump?.();
              this.callbacks.onCyclingRoadBlocked?.();
            }
            if (!onCyclingRoad) {
              resolved.x = curPx;
              resolved.z = curPz;
            }
          }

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
            this.poisonStepAccum += movedDist;
            while (this.poisonStepAccum >= TILE_SIZE * 4) {
              this.poisonStepAccum -= TILE_SIZE * 4;
              this.callbacks.onPoisonStep?.();
            }
          }

          const curT = worldToTile(this.trainerPos.x, this.trainerPos.z);
          const inWater = this.surfActive && getPokeredTile(curT.tx, curT.tz) === TILE_CODES.WATER;

          let encounterZone = null;
          if (inWater) {
            const curMap = getPokeredMapAt(curT.tx, curT.tz);
            // Same water-table routing as getEncounterZoneByMapKey (Cerulean/Route 24/Route 25 river).
            encounterZone =
              (curMap?.key && getEncounterZoneByMapKey?.(curMap.key, { isWater: true })) ||
              getEncounterZoneById('route_19_21_water');
          } else {
            encounterZone = this._getGrassPatchAt(this.trainerPos.x, this.trainerPos.z)?.zone || null;
          }

          if (movedDist > 0 && this.repelSteps > 0) {
            this.repelStepAccum += movedDist;
            while (this.repelStepAccum >= TILE_SIZE && this.repelSteps > 0) {
              this.repelStepAccum -= TILE_SIZE;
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
    if (
      this._nearbyDirty ||
      (this._frameCount % 30) === 0 ||
      this._nearbyLenSig !== this._computeNearbyLenSig()
    ) {
      this._rebuildNearbyLists(px, pz);
    }
    const frameCount = this._frameCount;
    const LOD_SQ = 26 * 26;
    this._grassSwayUniforms.uGrassTime.value = elapsed;
    this._grassSwayUniforms.uGrassSwayAmp.value = this.grassSwayEnabled ? 1.0 : 0.0;

    if (this.legendaryRing && this.legendaryRing.visible) {
      const pulse = 1 + Math.sin(elapsed * 2.8) * 0.08;
      this.legendaryRing.scale.set(pulse, pulse, 1);
    }

    // Subtle zero-allocation animations: fluttering "J" pennants, neon marquee pulse, drifting Joe cloud
    if (this._animatedPennants.length > 0) {
      for (let i = 0; i < this._animatedPennants.length; i++) {
        const pen = this._animatedPennants[i];
        pen.pivot.rotation.y = Math.sin(elapsed * 3.8 + pen.phase) * 0.34;
      }
    }
    if (this._joeNeonMarqueeMats.length > 0) {
      const neonGlow = 0.78 + Math.sin(elapsed * 4.2) * 0.28;
      for (let i = 0; i < this._joeNeonMarqueeMats.length; i++) {
        this._joeNeonMarqueeMats[i].emissiveIntensity = neonGlow;
      }
    }
    if (this._joeSkyCloud) {
      const cl = this._joeSkyCloud;
      let cx = cl.grp.position.x + cl.speed * dt;
      if (cx > cl.maxX) cx = cl.minX;
      cl.grp.position.x = cx;
      cl.grp.position.y = cl.baseY + Math.sin(elapsed * 0.25) * 0.9;
    }

    // Check building Door Mats (never mid-ledge-hop)
    if (this.doorCooldown <= 0 && !this._trainerAlertPending && !this._ledgeJump) {
      const nearDoors = this._nearbyDoors;
      for (let i = 0; i < nearDoors.length; i++) {
        const d = nearDoors[i];
        if (d.doorId === 'cerulean_cave' && !this.hallOfFame) continue;
        const dcx = typeof d._cx === 'number' ? d._cx : d.x;
        const dcz = typeof d._cz === 'number' ? d._cz : d.z;
        const dhw = d._hw || 0;
        const dhd = d._hd || 0;
        const nx = Math.max(dcx - dhw, Math.min(dcx + dhw, px));
        const nz = Math.max(dcz - dhd, Math.min(dcz + dhd, pz));
        const ddx = px - nx;
        const ddz = pz - nz;
        if (ddx * ddx + ddz * ddz < 0.7225) {
          this.doorCooldown = 0.85;
          this.keys.clear();
          this.callbacks.onEnterInterior?.(d);
          return;
        }
      }
    }

    // Update NPCs, Story NPCs & Trainers (pre-filtered nearby lists; >26u gets 30 Hz anim LOD)
    const nearNpcs = this._nearbyNpcs;
    for (let i = 0; i < nearNpcs.length; i++) {
      const n = nearNpcs[i];
      const dx = n.x - px;
      const dz = n.z - pz;
      const distSq = dx * dx + dz * dz;
      if (distSq <= cullSq) {
        if (distSq > LOD_SQ) {
          if (((frameCount + i) & 1) === 0) n.inst?.update(dt * 2);
        } else {
          n.inst?.update(dt);
        }
      }
    }
    const nearStory = this._nearbyStory;
    for (let i = 0; i < nearStory.length; i++) {
      const st = nearStory[i];
      if (st.departed || (st.isPedestal && st.collected)) continue;
      const dx = st.x - px;
      const dz = st.z - pz;
      const distSq = dx * dx + dz * dz;
      if (distSq > cullSq) continue;
      const lod = distSq > LOD_SQ;
      if (lod && ((frameCount + i) & 1) !== 0) continue;
      if (st.isPedestal) {
        if (st.inst?.root) {
          st.inst.root.position.y = st.baseY + Math.sin(elapsed * 2.8 + st.phase) * 0.08;
          st.inst.root.rotation.y = elapsed * 1.2 + st.phase;
        }
      } else {
        st.inst?.update(lod ? dt * 2 : dt);
      }
    }
    const nearGates = this._nearbyGates;
    for (let i = 0; i < nearGates.length; i++) {
      const g = nearGates[i];
      if (!g.blocked || !g.guardInst) continue;
      const dx = g.x - px;
      const dz = g.z - pz;
      const distSq = dx * dx + dz * dz;
      if (distSq <= cullSq) {
        if (distSq > LOD_SQ) {
          if (((frameCount + i) & 1) === 0) g.guardInst.update(dt * 2);
        } else {
          g.guardInst.update(dt);
        }
      }
    }
    this._checkTrainerSight(dt, elapsed, px, pz, cullSq);

    // Animate collectible item orbs
    const nearOrbs = this._nearbyOrbs;
    for (let i = 0; i < nearOrbs.length; i++) {
      const o = nearOrbs[i];
      if (o.collected) continue;
      const odx = o.x - px;
      const odz = o.z - pz;
      if (odx * odx + odz * odz <= cullSq && o.inst?.root) {
        o.inst.root.position.y = o.baseY + Math.sin(elapsed * 3.0 + o.phase) * 0.12;
        o.inst.root.rotation.y += dt * 1.15;
      }
    }

    // Animate Static Copollamons (Snorlax, Articuno, Zapdos, Moltres, Mewtwo)
    const nearStatic = this._nearbyStatic;
    for (let i = 0; i < nearStatic.length; i++) {
      const s = nearStatic[i];
      if (s.defeated) continue;
      const sdx = s.x - px;
      const sdz = s.z - pz;
      const sdSq = sdx * sdx + sdz * sdz;
      if (sdSq <= cullSq) {
        const lod = sdSq > LOD_SQ;
        if (lod && ((frameCount + i) & 1) !== 0) continue;
        if (s.isFloating && s.inst?.root) {
          s.inst.root.position.y = s.baseY + Math.sin(elapsed * 2.2 + s._animIdx) * 0.18;
          s.inst.root.rotation.y = Math.sin(elapsed * 0.6 + s._animIdx) * 0.35;
        }
        s.inst?.update(lod ? dt * 2 : dt);
      }
    }

    {
      const pdx = px - this._promptLastX;
      const pdz = pz - this._promptLastZ;
      let pdyaw = this.trainerYaw - this._promptLastYaw;
      if (pdyaw < 0) pdyaw = -pdyaw;
      const settled =
        this._promptLastZone === this.currentZoneName &&
        pdx * pdx + pdz * pdz < 0.04 * 0.04 &&
        pdyaw < 0.04;
      if (!settled || (frameCount & 3) === 0) {
        this._promptLastX = px;
        this._promptLastZ = pz;
        this._promptLastYaw = this.trainerYaw;
        this._promptLastZone = this.currentZoneName;
        this._updateInteractionPrompt();
      }
    }

    const zTx = Math.floor(px / TILE_SIZE + 170);
    const zTz = Math.floor(pz / TILE_SIZE + 180);
    if (zTx !== this._lastZoneTx || zTz !== this._lastZoneTz) {
      this._lastZoneTx = zTx;
      this._lastZoneTz = zTz;
      this._lastZoneLabel = getPokeredMapAt(zTx, zTz)?.name || 'Copolla Region';
    }
    const zoneLabel = this._lastZoneLabel;
    if (zoneLabel !== this.currentZoneName) {
      this.currentZoneName = zoneLabel;
      this.callbacks.onZoneChange?.(zoneLabel);
    }

    // Update wandering wild creatures (dead ones respawn from _deadWild regardless of distance)
    let nearestWildLabel = null;
    let nearestDist = 999;

    const deadWild = this._deadWild;
    for (let i = deadWild.length - 1; i >= 0; i--) {
      const w = deadWild[i];
      if (w.alive) {
        deadWild[i] = deadWild[deadWild.length - 1];
        deadWild.pop();
        this._nearbyDirty = true;
        continue;
      }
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
        if (w.inst?.root) {
          w.inst.root.position.copy(w.pos);
          w.inst.root.visible = true;
        } else {
          const rdx = w.pos.x - px;
          const rdz = w.pos.z - pz;
          if (this._inspectTopDown || rdx * rdx + rdz * rdz <= 68 * 68) {
            this._ensureEntityModel(w);
          }
        }
        deadWild[i] = deadWild[deadWild.length - 1];
        deadWild.pop();
        this._nearbyDirty = true;
      }
    }

    const nearWild = this._nearbyWild;
    for (let i = 0; i < nearWild.length; i++) {
      const w = nearWild[i];
      if (!w.alive) {
        if (!deadWild.includes(w)) deadWild.push(w);
        continue;
      }

      const wdx = w.pos.x - px;
      const wdz = w.pos.z - pz;
      const dSq = wdx * wdx + wdz * wdz;

      if (dSq <= cullSq && !(dSq > LOD_SQ && ((frameCount + i) & 1) !== 0)) {
        const wdt = dSq > LOD_SQ ? dt * 2 : dt;
        if (w.moving) {
          const dx = w.target.x - w.pos.x;
          const dz = w.target.z - w.pos.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.25) {
            w.moving = false;
            w.waitTimer = 1.6 + Math.random() * 2.8;
            w.inst?.play('Idle');
          } else {
            const spd = 1.65;
            w.pos.x += (dx / d) * spd * wdt;
            w.pos.z += (dz / d) * spd * wdt;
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
            if (w.inst?.root) {
              w.inst.root.position.copy(w.pos);
              w.inst.root.rotation.y = Math.atan2(dx, dz);
            }
            w.inst?.play('Walk');
          }
        } else {
          w.waitTimer -= wdt;
          w.inst?.play('Idle');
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
        w.inst?.update(wdt);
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
          !this._ledgeJump &&
          this._isInGrassPatch(px, pz)
        ) {
          // Repel applies to visible wild contacts too (same rule as the grass roll).
          const leadLvl =
            typeof this.callbacks.getLeadLevel === 'function'
              ? this.callbacks.getLeadLevel()
              : this.leadLevel;
          if (!(this.repelSteps > 0 && w.level < leadLvl)) {
            this.encounterCooldown = 3.0;
            this.callbacks.onTriggerEncounter?.(w.speciesId, w.level, w);
            return;
          }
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
      if (t.alertSprite) t.alertSprite.visible = false;
      t.alertTimer = 0;
      t.inst?.play('Idle');
    }
    this._trainerApproach = null;
    this._trainerAlertPending = false;
  }

  _checkTrainerSight(dt, elapsed, px, pz, cullSq) {
    if (this._trainerApproach) {
      const ap = this._trainerApproach;
      const t = ap.trainerEntity;
      if (!t || t.defeated || this._isTrainerRemoved(t)) {
        this._clearTrainerApproach();
        return;
      }

      const dx = px - t.x;
      const dz = pz - t.z;
      const dist = Math.hypot(dx, dz);

      if (ap.phase === 'alert') {
        ap.timer -= dt;
        if (t.alertSprite) {
          t.alertSprite.visible = true;
          t.alertSprite.position.y = 2.18 + Math.abs(Math.sin(elapsed * 12)) * 0.14;
        }
        t.inst?.update(dt);
        if (ap.timer <= 0) {
          ap.phase = dist > 1.85 ? 'walk' : 'finish';
          ap.walkTimer = 0;
        }
        return;
      }

      if (ap.phase === 'walk') {
        ap.walkTimer += dt;
        if (t.alertSprite) {
          t.alertSprite.visible = true;
          t.alertSprite.position.y = 2.15;
        }
        const stopDist = 1.8;
        if (dist > stopDist + 0.05 && ap.walkTimer < 2.2) {
          const walkSpeed = 4.6;
          const step = Math.min(dist - stopDist, walkSpeed * dt);
          const ux = dx / dist;
          const uz = dz / dist;
          const nx = t.x + ux * step;
          const nz = t.z + uz * step;
          if (this._isTrainerWalkBlocked(t, nx, nz)) {
            // Can't walk through fences/trees/water: challenge from here.
            ap.phase = 'finish';
            return;
          }
          t.x = nx;
          t.z = nz;
          t.y = getEffectiveGroundHeight(t.x, t.z);
          t.yaw = Math.atan2(dx, dz);
          if (t.inst?.root) {
            t.inst.root.position.set(t.x, t.y, t.z);
            t.inst.root.rotation.y = t.yaw;
          }
          t.inst?.play('Walk');
          t.inst?.update(dt);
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
          if (t.inst?.root) t.inst.root.rotation.y = t.yaw;
          this.trainerYaw = Math.atan2(-dx, -dz);
          this.trainer.root.rotation.y = this.trainerYaw;
        }
        if (t.alertSprite) t.alertSprite.visible = false;
        t.alertTimer = 0;
        t.inst?.play('Idle');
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

    for (let i = 0; i < this._nearbyTrainers.length; i++) {
      const t = this._nearbyTrainers[i];
      if (this._isTrainerRemoved(t)) continue;
      const dx = px - t.x;
      const dz = pz - t.z;
      const distSq = dx * dx + dz * dz;
      if (distSq <= cullSq || t.alertTimer > 0) {
        t.inst?.update(dt);
      }

      if (t.alertTimer > 0 && !this._trainerApproach) {
        t.alertTimer -= dt;
        if (t.alertTimer <= 0 && t.alertSprite) t.alertSprite.visible = false;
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

  /** True if an approaching trainer stepping to (nx, nz) would enter a tile it can't walk on. */
  _isTrainerWalkBlocked(t, nx, nz) {
    const cur = worldToTile(t.x, t.z);
    const next = worldToTile(nx, nz);
    if (cur.tx === next.tx && cur.tz === next.tz) return false;
    const code = getPokeredTile(next.tx, next.tz);
    if (code === TILE_CODES.CUT_TREE) return !isCutTreeCleared(next.tx, next.tz, this.cutBushesCleared);
    const onWater = getPokeredTile(cur.tx, cur.tz) === TILE_CODES.WATER;
    return isSolidPokeredTile(next.tx, next.tz, { canSurf: onWater, canCut: false });
  }

  _hasLineOfSight(ax, az, bx, bz, ignoreObstacle = null) {
    const dx = bx - ax;
    const dz = bz - az;
    const segLenSq = dx * dx + dz * dz;
    if (segLenSq < 1e-4) return true;

    const dist = Math.sqrt(segLenSq);
    const steps = Math.max(2, Math.ceil(dist / 0.55));
    // Water between two land points means the target is across a channel the trainer can't cross.
    const aT = worldToTile(ax, az);
    const bT = worldToTile(bx, bz);
    const waterBlocks =
      getPokeredTile(aT.tx, aT.tz) !== TILE_CODES.WATER && getPokeredTile(bT.tx, bT.tz) !== TILE_CODES.WATER;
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
        code === TILE_CODES.FENCE ||
        (waterBlocks && code === TILE_CODES.WATER) ||
        (code === TILE_CODES.CUT_TREE && !isCutTreeCleared(tx, tz, this.cutBushesCleared))
      ) {
        return false;
      }
    }

    const obsGrid = this._ensureObstacleGrid();
    const obsSeen = this._obstacleSeen;
    const stamp = this._nextSpatialStamp();
    const cs = this._spatialCellSize;
    const minCx = Math.floor((Math.min(ax, bx) - 1) / cs);
    const maxCx = Math.floor((Math.max(ax, bx) + 1) / cs);
    const minCz = Math.floor((Math.min(az, bz) - 1) / cs);
    const maxCz = Math.floor((Math.max(az, bz) + 1) / cs);

    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = obsGrid.get((cx + 1024) * 2048 + (cz + 1024));
        if (!bucket) continue;
        for (let bi = 0; bi < bucket.length; bi++) {
          const oi = bucket[bi];
          if (obsSeen[oi] === stamp) continue;
          obsSeen[oi] = stamp;

          const obs = this.obstacles[oi];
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
      }
    }
    return true;
  }

  _triggerTrainerSightAlert(t) {
    this._trainerAlertPending = true;
    this.keys.clear();
    this.trainer?.play('Idle');
    if (!t.inst) this._ensureEntityModel(t);

    const dx = this.trainerPos.x - t.x;
    const dz = this.trainerPos.z - t.z;
    if (dx * dx + dz * dz > 1e-4) {
      t.yaw = Math.atan2(dx, dz);
      if (t.inst?.root) t.inst.root.rotation.y = t.yaw;
      this.trainerYaw = Math.atan2(-dx, -dz);
      if (this.trainer) this.trainer.root.rotation.y = this.trainerYaw;
    }

    if (t.alertSprite) {
      t.alertSprite.position.set(0, 2.15, 0);
      t.alertSprite.visible = true;
    }
    t.alertTimer = 3.0;
    t.inst?.play('Idle');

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

    if (!t._approachHome) t._approachHome = { x: t.x, z: t.z, yaw: t.yaw };
    this._trainerApproach = {
      trainerEntity: t,
      phase: 'alert',
      timer: 1.0,
      walkTimer: 0,
    };
  }

  _updateInteractionPrompt() {
    let best = null;
    let bestDist = 3.4;
    let bestDistSq = bestDist * bestDist;
    const px = this.trainerPos.x;
    const pz = this.trainerPos.z;

    // 1. Friendly NPCs
    for (let i = 0; i < this.npcEntities.length; i++) {
      const n = this.npcEntities[i];
      const dx = px - n.x;
      const dz = pz - n.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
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
            : n.kind === 'old_man_tutorial'
            ? n.data.label || 'Talk to Old Man (Catching Demo)'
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
    for (let i = 0; i < this.storyEntities.length; i++) {
      const st = this.storyEntities[i];
      if (st.departed || (st.isPedestal && st.collected)) continue;
      if (st.inst?.root && !st.inst.root.visible) continue;
      const dx = px - st.x;
      const dz = pz - st.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        best = {
          kind: 'story_npc',
          id: st.data.id,
          label: st.data.label || `Talk to ${st.data.name || 'NPC'}`,
          storyNpc: st.data,
        };
      }
    }

    // 2. Trainers
    for (let i = 0; i < this.trainerEntities.length; i++) {
      const t = this.trainerEntities[i];
      if (this._isTrainerRemoved(t)) continue;
      const dx = px - t.x;
      const dz = pz - t.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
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
    let orbLim = Math.min(bestDist, 2.7);
    let orbLimSq = orbLim * orbLim;
    for (let i = 0; i < this.orbEntities.length; i++) {
      const o = this.orbEntities[i];
      if (o.collected) continue;
      const dx = px - o.x;
      const dz = pz - o.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < orbLimSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        orbLim = bestDist;
        orbLimSq = dSq;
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
    const hiddenItems = this._getHiddenItems();
    let hiddenLim = Math.min(bestDist, 2.2);
    let hiddenLimSq = hiddenLim * hiddenLim;
    for (let i = 0; i < hiddenItems.length; i++) {
      const h = hiddenItems[i];
      if (!h || this.hiddenItemsFound.has(h.id)) continue;
      const hx = h.x ?? h.pos?.x ?? 0;
      const hz = h.z ?? h.pos?.z ?? 0;
      const dx = px - hx;
      const dz = pz - hz;
      const dSq = dx * dx + dz * dz;
      if (dSq < hiddenLimSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        hiddenLim = bestDist;
        hiddenLimSq = dSq;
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
    let signLim = Math.min(bestDist, 2.8);
    let signLimSq = signLim * signLim;
    for (let i = 0; i < this.signEntities.length; i++) {
      const s = this.signEntities[i];
      const dx = px - s.x;
      const dz = pz - s.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < signLimSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        signLim = bestDist;
        signLimSq = dSq;
        best = {
          kind: 'sign',
          id: s.data.id || `sign_${Math.round(s.x)}_${Math.round(s.z)}`,
          label: 'Read Sign',
          sign: s.data,
        };
      }
    }

    // 3d. Building Door Mats
    let doorLim = Math.min(bestDist, 2.1);
    let doorLimSq = doorLim * doorLim;
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const dcx = typeof d._cx === 'number' ? d._cx : d.x;
      const dcz = typeof d._cz === 'number' ? d._cz : d.z;
      const dhw = d._hw || 0;
      const dhd = d._hd || 0;
      const nx = Math.max(dcx - dhw, Math.min(dcx + dhw, px));
      const nz = Math.max(dcz - dhd, Math.min(dcz + dhd, pz));
      const dx = px - nx;
      const dz = pz - nz;
      const dSq = dx * dx + dz * dz;
      if (dSq < doorLimSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        doorLim = bestDist;
        doorLimSq = dSq;
        const doorLabel = String(d.label || d.doorId)
          .replace(/\{PLAYER\}/gi, this.playerName || 'JOE')
          .replace(/\{RIVAL\}/gi, this.rivalName || 'EVIL JOE');
        const ssAnneDeparted =
          d.doorId === 'ss_anne' && this.storyFlags.has('ss_anne_departed');
        best = {
          kind: 'door',
          id: d.doorId,
          label: ssAnneDeparted ? 'Inspect Vermilion Harbor Pier' : `Enter ${doorLabel}`,
          door: d,
        };
      }
    }

    // 4. Static Copollamons (Snorlax blockers)
    for (let i = 0; i < this.staticEntities.length; i++) {
      const stat = this.staticEntities[i];
      if (stat.defeated) continue;
      const dx = px - stat.x;
      const dz = pz - stat.z;
      const dSq = dx * dx + dz * dz;
      const maxRange = stat.isMewtwo ? 4.0 : stat.speciesId === 'snorlaxjoe' ? 3.8 : 3.4;
      const thresh = Math.min(maxRange, bestDist + 0.6);
      if (dSq < thresh * thresh) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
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
    let bushLim = Math.min(bestDist, 2.8);
    let bushLimSq = bushLim * bushLim;
    for (let i = 0; i < this.cutBushEntities.length; i++) {
      const b = this.cutBushEntities[i];
      if (b.cleared || this.cutBushesCleared.has(b.id)) continue;
      const dx = px - b.x;
      const dz = pz - b.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bushLimSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        bushLim = bestDist;
        bushLimSq = dSq;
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
    for (let i = 0; i < this.worldGateEntities.length; i++) {
      const g = this.worldGateEntities[i];
      if (!this._isWorldGateBlocked(g.data)) continue;
      const dx = px - g.x;
      const dz = pz - g.z;
      const dSq = dx * dx + dz * dz;
      const gatePromptRange = Math.max(3.2, (g.data.radius || 2.6) + 1.0);
      const thresh = Math.min(gatePromptRange, bestDist + 0.5);
      if (dSq < thresh * thresh) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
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
      for (let pi = 0; pi < WATER_PROBE_DISTS.length; pi++) {
        const probeDist = WATER_PROBE_DISTS[pi];
        const wx = px + fx * probeDist;
        const wz = pz + fz * probeDist;
        const wtx = Math.floor(wx / TILE_SIZE + 170);
        const wtz = Math.floor(wz / TILE_SIZE + 180);
        if (getPokeredTile(wtx, wtz) === TILE_CODES.WATER) {
          facingWater = true;
          facingSurfZoneWater = true;
          break;
        }
        // Don't "see" water past a fence/tree/ledge between the player and the shore.
        const ptx = Math.floor(px / TILE_SIZE + 170);
        const ptz = Math.floor(pz / TILE_SIZE + 180);
        if ((wtx !== ptx || wtz !== ptz) && this._isTileSolid(wtx, wtz)) break;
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
    return getPokeredMapAt(tx, tz)?.name || 'Copolla Region';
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

  _nextSpatialStamp() {
    this._spatialStamp = (this._spatialStamp + 1) >>> 0;
    if (this._spatialStamp === 0) {
      if (this._obstacleSeen) this._obstacleSeen.fill(0);
      if (this._ledgeSeen) this._ledgeSeen.fill(0);
      this._spatialStamp = 1;
    }
    return this._spatialStamp;
  }

  _insertRectToGrid(grid, idx, minX, maxX, minZ, maxZ) {
    const cs = this._spatialCellSize;
    const cMinX = Math.floor(minX / cs);
    const cMaxX = Math.floor(maxX / cs);
    const cMinZ = Math.floor(minZ / cs);
    const cMaxZ = Math.floor(maxZ / cs);
    for (let cz = cMinZ; cz <= cMaxZ; cz++) {
      for (let cx = cMinX; cx <= cMaxX; cx++) {
        const key = (cx + 1024) * 2048 + (cz + 1024);
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(idx);
      }
    }
  }

  _removeRectFromGrid(grid, idx, minX, maxX, minZ, maxZ) {
    const cs = this._spatialCellSize;
    const cMinX = Math.floor(minX / cs);
    const cMaxX = Math.floor(maxX / cs);
    const cMinZ = Math.floor(minZ / cs);
    const cMaxZ = Math.floor(maxZ / cs);
    for (let cz = cMinZ; cz <= cMaxZ; cz++) {
      for (let cx = cMinX; cx <= cMaxX; cx++) {
        const key = (cx + 1024) * 2048 + (cz + 1024);
        const bucket = grid.get(key);
        if (!bucket) continue;
        const pos = bucket.indexOf(idx);
        if (pos !== -1) {
          bucket[pos] = bucket[bucket.length - 1];
          bucket.pop();
        }
      }
    }
  }

  _ensureLedgeGrid() {
    if (this._ledgeGrid) return this._ledgeGrid;
    const grid = new Map();
    for (let i = 0; i < POKERED_LEDGES.length; i++) {
      const ledge = POKERED_LEDGES[i];
      const fx = ledge.dirX || 0;
      const fz = ledge.dirZ ?? 1;
      const th = (ledge.thickness || 0.45) + 1.0;
      const hw = ledge.halfWidth + 0.5;
      const hx = Math.abs(fz) * hw + Math.abs(fx) * th;
      const hz = Math.abs(fx) * hw + Math.abs(fz) * th;
      this._insertRectToGrid(grid, i, ledge.x - hx, ledge.x + hx, ledge.z - hz, ledge.z + hz);
    }
    this._ledgeGrid = grid;
    this._ledgeSeen = new Uint32Array(POKERED_LEDGES.length);
    return grid;
  }

  _ensureObstacleGrid() {
    if (!this._obstacleGrid || this._obstacleGridCount !== this.obstacles.length) {
      const grid = new Map();
      const dynamic = [];
      const len = this.obstacles.length;
      for (let i = 0; i < len; i++) {
        const obs = this.obstacles[i];
        if (!obs) continue;
        const hasBox = typeof obs.hw === 'number' && typeof obs.hd === 'number';
        const hx = hasBox ? obs.hw : obs.radius || 0.5;
        const hz = hasBox ? obs.hd : obs.radius || 0.5;
        this._insertRectToGrid(grid, i, obs.x - hx, obs.x + hx, obs.z - hz, obs.z + hz);
        if (obs.dynamic) {
          obs._gx = obs.x;
          obs._gz = obs.z;
          dynamic.push(i);
        }
      }
      this._obstacleGrid = grid;
      this._obstacleGridCount = len;
      this._obstacleSeen = new Uint32Array(len);
      this._dynamicObstacles = dynamic;
      return grid;
    }

    const dyn = this._dynamicObstacles;
    for (let i = 0; i < dyn.length; i++) {
      const idx = dyn[i];
      const obs = this.obstacles[idx];
      if (!obs || (obs.x === obs._gx && obs.z === obs._gz)) continue;
      const hasBox = typeof obs.hw === 'number' && typeof obs.hd === 'number';
      const hx = hasBox ? obs.hw : obs.radius || 0.5;
      const hz = hasBox ? obs.hd : obs.radius || 0.5;
      this._removeRectFromGrid(
        this._obstacleGrid,
        idx,
        obs._gx - hx,
        obs._gx + hx,
        obs._gz - hz,
        obs._gz + hz
      );
      this._insertRectToGrid(
        this._obstacleGrid,
        idx,
        obs.x - hx,
        obs.x + hx,
        obs.z - hz,
        obs.z + hz
      );
      obs._gx = obs.x;
      obs._gz = obs.z;
    }
    return this._obstacleGrid;
  }

  _checkLedgeHop(px, pz, nx, nz, mx, mz) {
    const ledgeGrid = this._ensureLedgeGrid();
    const ledgeSeen = this._ledgeSeen;
    const stamp = this._nextSpatialStamp();
    const cs = this._spatialCellSize;
    const cx = Math.floor(nx / cs);
    const cz = Math.floor(nz / cs);

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bucket = ledgeGrid.get((cx + dx + 1024) * 2048 + (cz + dz + 1024));
        if (!bucket) continue;
        for (let bi = 0; bi < bucket.length; bi++) {
          const li = bucket[bi];
          if (ledgeSeen[li] === stamp) continue;
          ledgeSeen[li] = stamp;

          const ledge = POKERED_LEDGES[li];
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
      const centerTx = Math.floor(rx / TILE_SIZE + 170);
      const centerTz = Math.floor(rz / TILE_SIZE + 180);
      for (let dtz = -1; dtz <= 1; dtz++) {
        for (let dtx = -1; dtx <= 1; dtx++) {
          const ntx = centerTx + dtx;
          const ntz = centerTz + dtz;
          if (!this._isTileSolid(ntx, ntz, ignoreLedges)) continue;
          const tcx = (ntx + 0.5 - 170) * TILE_SIZE;
          const tcz = (ntz + 0.5 - 180) * TILE_SIZE;
          const dx = rx - tcx;
          const dz = rz - tcz;
          if (Math.abs(dx) < expand && Math.abs(dz) < expand) {
            const overlapX = expand - Math.abs(dx);
            const overlapZ = expand - Math.abs(dz);
            if (overlapX < overlapZ) {
              rx = tcx + (dx >= 0 ? expand : -expand);
            } else {
              rz = tcz + (dz >= 0 ? expand : -expand);
            }
          }
        }
      }
    }

    const cs = this._spatialCellSize;
    if (!ignoreLedges) {
      const ledgeGrid = this._ensureLedgeGrid();
      const ledgeSeen = this._ledgeSeen;
      const lStamp = this._nextSpatialStamp();
      const lcx = Math.floor(rx / cs);
      const lcz = Math.floor(rz / cs);

      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const bucket = ledgeGrid.get((lcx + dx + 1024) * 2048 + (lcz + dz + 1024));
          if (!bucket) continue;
          for (let bi = 0; bi < bucket.length; bi++) {
            const li = bucket[bi];
            if (ledgeSeen[li] === lStamp) continue;
            ledgeSeen[li] = lStamp;

            const ledge = POKERED_LEDGES[li];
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
      }
    }

    const obsGrid = this._ensureObstacleGrid();
    const obsSeen = this._obstacleSeen;
    const oStamp = this._nextSpatialStamp();
    const ocx = Math.floor(rx / cs);
    const ocz = Math.floor(rz / cs);

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bucket = obsGrid.get((ocx + dx + 1024) * 2048 + (ocz + dz + 1024));
        if (!bucket) continue;
        for (let bi = 0; bi < bucket.length; bi++) {
          const oi = bucket[bi];
          if (obsSeen[oi] === oStamp) continue;
          obsSeen[oi] = oStamp;

          const obs = this.obstacles[oi];
          if (!obs || (obs.isActive && !obs.isActive())) continue;
          if (typeof obs.hw === 'number' && typeof obs.hd === 'number') {
            const expandW = obs.hw + playerRad;
            const expandD = obs.hd + playerRad;
            const odx = rx - obs.x;
            const odz = rz - obs.z;
            if (Math.abs(odx) < expandW && Math.abs(odz) < expandD) {
              const overlapX = expandW - Math.abs(odx);
              const overlapZ = expandD - Math.abs(odz);
              if (overlapX < overlapZ) {
                rx = obs.x + (odx >= 0 ? expandW : -expandW);
              } else {
                rz = obs.z + (odz >= 0 ? expandD : -expandD);
              }
            }
            continue;
          }
          const odx = rx - obs.x;
          const odz = rz - obs.z;
          const d = Math.hypot(odx, odz);
          const minD = obs.radius + playerRad;
          if (d < minD && d > 1e-4) {
            rx = obs.x + (odx / d) * minD;
            rz = obs.z + (odz / d) * minD;
          }
        }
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

    this._resolvedPos.x = rx;
    this._resolvedPos.z = rz;
    return this._resolvedPos;
  }

  getMinimapState() {
    if (!this._cachedMinimapZones) {
      this._cachedMinimapZones = ZONES.map((z) => ({
        id: z.id,
        name: z.name,
        biome: z.biome,
        x: z.center.x,
        z: z.center.z,
        radius: z.radius,
        isWater: Boolean(z.isWater),
        grassPatches: z.grassPatches || [],
      }));
    }

    const cutBushes = [];
    for (let i = 0; i < this.cutBushEntities.length; i++) {
      const b = this.cutBushEntities[i];
      if (!b.cleared && !this.cutBushesCleared.has(b.id)) {
        cutBushes.push({ id: b.id, x: b.x, z: b.z });
      }
    }

    const worldGates = [];
    for (let i = 0; i < this.worldGateEntities.length; i++) {
      const g = this.worldGateEntities[i];
      if (this._isWorldGateBlocked(g.data)) {
        worldGates.push({ id: g.id, x: g.x, z: g.z });
      }
    }

    const trainers = [];
    for (let i = 0; i < this.trainerEntities.length; i++) {
      const t = this.trainerEntities[i];
      if (!this._isTrainerRemoved(t)) {
        trainers.push({
          id: t.data.id,
          name: t.data.name,
          x: t.x,
          z: t.z,
          isBoss: t.isBoss,
          defeated: t.defeated,
        });
      }
    }

    const orbs = [];
    for (let i = 0; i < this.orbEntities.length; i++) {
      const o = this.orbEntities[i];
      if (!o.collected) {
        orbs.push({ id: o.data.id, x: o.x, z: o.z });
      }
    }

    const statics = [];
    for (let i = 0; i < this.staticEntities.length; i++) {
      const s = this.staticEntities[i];
      if (!s.defeated) {
        statics.push({ id: s.id, x: s.x, z: s.z, isMewtwo: s.isMewtwo });
      }
    }

    const storyNpcs = [];
    for (let i = 0; i < this.storyEntities.length; i++) {
      const st = this.storyEntities[i];
      if (!(st.isPedestal && st.collected)) {
        storyNpcs.push({
          id: st.data?.id,
          x: st.x,
          z: st.z,
          isPedestal: st.isPedestal,
          collected: st.collected,
        });
      }
    }

    return {
      worldBounds: WORLD_BOUNDS,
      player: {
        x: this.trainerPos.x,
        z: this.trainerPos.z,
        yaw: this.trainerYaw,
      },
      surfActive: this.surfActive,
      bikeActive: this.bikeActive,
      zones: this._cachedMinimapZones,
      landmarks: this.landmarks,
      roads: ACTIVE_ROADS,
      bridges: ACTIVE_BRIDGES,
      seaRoutes: ACTIVE_SEA_ROUTES,
      cutBushes,
      worldGates,
      trainers,
      orbs,
      statics,
      storyNpcs,
    };
  }
}
