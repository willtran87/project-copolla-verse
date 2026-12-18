#!/usr/bin/env node
// Compiles exact tile-for-tile Gen 1 layouts, warps, item balls, bgEvents, and objectEvents
// for the remaining 58 playable maps from pret/pokered raw assets into src/data/pokeredParityData.js.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(__dirname, 'pokered_cache');
const OUT_FILE = path.join(ROOT, 'src/data/pokeredParityData.js');
const BASE_URL = 'https://raw.githubusercontent.com/pret/pokered/master/';

export const PARITY_TILES = {
  // Exact match with INTERIOR_TILES (0..29)
  VOID: 0,
  FLOOR: 1,
  WALL: 2,
  PATH: 3,
  TALL_GRASS: 4,
  WATER: 5,
  STAIR_UP: 6,
  STAIR_DOWN: 7,
  WARP_PAD: 8,
  DOOR: 9,
  SPIN_UP: 10,
  SPIN_DOWN: 11,
  SPIN_LEFT: 12,
  SPIN_RIGHT: 13,
  SPIN_STOP: 14,
  HEAL_PAD: 15,
  LEDGE_DOWN: 16,
  PROP: 17,
  GATE_A: 18,
  GATE_B: 19,
  HOLE: 20,
  CARD_DOOR: 21,
  COUNTER: 22,
  TABLE: 23,
  SHELF: 24,
  INVISIBLE_WALL: 25,
  CUT_BUSH: 26,
  TRASH_CAN: 27,
  QUIZ_GATE: 28,
  HIDDEN_STAIRS: 29,
};

const WALKABLE_SET = new Set([
  PARITY_TILES.FLOOR,
  PARITY_TILES.PATH,
  PARITY_TILES.TALL_GRASS,
  PARITY_TILES.STAIR_UP,
  PARITY_TILES.STAIR_DOWN,
  PARITY_TILES.WARP_PAD,
  PARITY_TILES.DOOR,
  PARITY_TILES.SPIN_UP,
  PARITY_TILES.SPIN_DOWN,
  PARITY_TILES.SPIN_LEFT,
  PARITY_TILES.SPIN_RIGHT,
  PARITY_TILES.SPIN_STOP,
  PARITY_TILES.HEAL_PAD,
  PARITY_TILES.LEDGE_DOWN,
  PARITY_TILES.GATE_A,
  PARITY_TILES.GATE_B,
  PARITY_TILES.HOLE,
  PARITY_TILES.CARD_DOOR,
  PARITY_TILES.QUIZ_GATE,
  PARITY_TILES.HIDDEN_STAIRS,
]);

// Tileset -> .bst filename inside gfx/blocksets/ (mirrors data/tilesets/tileset_headers.asm)
const TILESET_TO_BST = {
  REDS_HOUSE_1: 'reds_house',
  REDS_HOUSE_2: 'reds_house',
  MART: 'pokecenter',
  POKECENTER: 'pokecenter',
  DOJO: 'gym',
  GYM: 'gym',
  FOREST: 'forest',
  FOREST_GATE: 'gate',
  MUSEUM: 'gate',
  GATE: 'gate',
  HOUSE: 'house',
  SHIP: 'ship',
  SHIP_PORT: 'ship_port',
  CAVERN: 'cavern',
  LOBBY: 'lobby',
  FACILITY: 'facility',
  CEMETERY: 'cemetery',
  MANSION: 'mansion',
  LAB: 'lab',
  CLUB: 'club',
  INTERIOR: 'interior',
};

// All 58 remaining playable Gen 1 maps
const PARITY_SPECS = [
  // Safari Zone (9)
  { map: 'SafariZoneGate', constName: 'SAFARI_ZONE_GATE', roomId: 'safari_zone_gate', complex: 'safari_zone', title: 'FUCHSIA · SAFARI ZONE GATE', floor: 'Gate' },
  { map: 'SafariZoneCenter', constName: 'SAFARI_ZONE_CENTER', roomId: 'safari_zone_center', complex: 'safari_zone', title: 'SAFARI ZONE · CENTER', floor: 'Center', isDungeon: true, hasWildGrassOnly: true },
  { map: 'SafariZoneEast', constName: 'SAFARI_ZONE_EAST', roomId: 'safari_zone_east', complex: 'safari_zone', title: 'SAFARI ZONE · AREA 1 (EAST)', floor: 'East', isDungeon: true, hasWildGrassOnly: true },
  { map: 'SafariZoneNorth', constName: 'SAFARI_ZONE_NORTH', roomId: 'safari_zone_north', complex: 'safari_zone', title: 'SAFARI ZONE · AREA 2 (NORTH)', floor: 'North', isDungeon: true, hasWildGrassOnly: true },
  { map: 'SafariZoneWest', constName: 'SAFARI_ZONE_WEST', roomId: 'safari_zone_west', complex: 'safari_zone', title: 'SAFARI ZONE · AREA 3 (WEST)', floor: 'West', isDungeon: true, hasWildGrassOnly: true },
  { map: 'SafariZoneCenterRestHouse', constName: 'SAFARI_ZONE_CENTER_REST_HOUSE', roomId: 'safari_zone_center_rest_house', complex: 'safari_zone', title: 'SAFARI ZONE · CENTER REST HOUSE', floor: 'Center Rest' },
  { map: 'SafariZoneEastRestHouse', constName: 'SAFARI_ZONE_EAST_REST_HOUSE', roomId: 'safari_zone_east_rest_house', complex: 'safari_zone', title: 'SAFARI ZONE · EAST REST HOUSE', floor: 'East Rest' },
  { map: 'SafariZoneNorthRestHouse', constName: 'SAFARI_ZONE_NORTH_REST_HOUSE', roomId: 'safari_zone_north_rest_house', complex: 'safari_zone', title: 'SAFARI ZONE · NORTH REST HOUSE', floor: 'North Rest' },
  { map: 'SafariZoneWestRestHouse', constName: 'SAFARI_ZONE_WEST_REST_HOUSE', roomId: 'safari_zone_west_rest_house', complex: 'safari_zone', title: 'SAFARI ZONE · WEST REST HOUSE', floor: 'West Rest' },

  // Vermilion Dock (1)
  { map: 'VermilionDock', constName: 'VERMILION_DOCK', roomId: 'vermilion_dock', complex: 'vermilion_dock', title: 'VERMILION CITY · HARBOR DOCK', floor: 'Dock' },

  // Town NPC Houses (22)
  { map: 'ViridianSchoolHouse', constName: 'VIRIDIAN_SCHOOL_HOUSE', roomId: 'viridian_school_house', complex: 'viridian_school_house', title: 'VIRIDIAN · TRAINER SCHOOL', floor: '1F', level: 1 },
  { map: 'ViridianNicknameHouse', constName: 'VIRIDIAN_NICKNAME_HOUSE', roomId: 'viridian_nickname_house', complex: 'viridian_nickname_house', title: 'VIRIDIAN · NICKNAME HOUSE', floor: '1F', level: 1 },
  { map: 'PewterNidoranHouse', constName: 'PEWTER_NIDORAN_HOUSE', roomId: 'pewter_nidoran_house', complex: 'pewter_nidoran_house', title: 'PEWTER · NIDORAN HOUSE', floor: '1F', level: 1 },
  { map: 'PewterSpeechHouse', constName: 'PEWTER_SPEECH_HOUSE', roomId: 'pewter_speech_house', complex: 'pewter_speech_house', title: 'PEWTER · HOUSE', floor: '1F', level: 1 },
  { map: 'CeruleanTradeHouse', constName: 'CERULEAN_TRADE_HOUSE', roomId: 'cerulean_trade_house', complex: 'cerulean_trade_house', title: 'CERULEAN · TRADE HOUSE', floor: '1F', level: 1 },
  { map: 'CeruleanBadgeHouse', constName: 'CERULEAN_BADGE_HOUSE', roomId: 'cerulean_badge_house', complex: 'cerulean_badge_house', title: 'CERULEAN · BADGE HOUSE', floor: '1F', level: 1 },
  { map: 'VermilionPidgeyHouse', constName: 'VERMILION_PIDGEY_HOUSE', roomId: 'vermilion_pidgey_house', complex: 'vermilion_pidgey_house', title: 'VERMILION · PIDGEY HOUSE', floor: '1F', level: 1 },
  { map: 'VermilionOldRodHouse', constName: 'VERMILION_OLD_ROD_HOUSE', roomId: 'vermilion_old_rod_house', complex: 'vermilion_old_rod_house', title: 'VERMILION · FISHING GURU', floor: '1F', level: 1 },
  { map: 'VermilionTradeHouse', constName: 'VERMILION_TRADE_HOUSE', roomId: 'vermilion_trade_house', complex: 'vermilion_trade_house', title: 'VERMILION · TRADE HOUSE', floor: '1F', level: 1 },
  { map: 'LavenderCuboneHouse', constName: 'LAVENDER_CUBONE_HOUSE', roomId: 'lavender_cubone_house', complex: 'lavender_cubone_house', title: 'LAVENDER · CUBONE HOUSE', floor: '1F', level: 1 },
  { map: 'NameRatersHouse', constName: 'NAME_RATERS_HOUSE', roomId: 'name_raters_house', complex: 'name_raters_house', title: "LAVENDER · NAME RATER'S HOUSE", floor: '1F', level: 1 },
  { map: 'CeladonDiner', constName: 'CELADON_DINER', roomId: 'celadon_diner', complex: 'celadon_diner', title: 'CELADON · DINER', floor: '1F', level: 1 },
  { map: 'CeladonChiefHouse', constName: 'CELADON_CHIEF_HOUSE', roomId: 'celadon_chief_house', complex: 'celadon_chief_house', title: 'CELADON · TEAM ROCKET HOUSE', floor: '1F', level: 1 },
  { map: 'CeladonHotel', constName: 'CELADON_HOTEL', roomId: 'celadon_hotel', complex: 'celadon_hotel', title: 'CELADON · HOTEL', floor: '1F', level: 1 },
  { map: 'FuchsiaBillsGrandpasHouse', constName: 'FUCHSIA_BILLS_GRANDPAS_HOUSE', roomId: 'fuchsia_bills_grandpas_house', complex: 'fuchsia_bills_grandpas_house', title: "FUCHSIA · BILL'S GRANDPA'S HOUSE", floor: '1F', level: 1 },
  { map: 'FuchsiaMeetingRoom', constName: 'FUCHSIA_MEETING_ROOM', roomId: 'fuchsia_meeting_room', complex: 'fuchsia_meeting_room', title: 'FUCHSIA · SAFARI MEETING ROOM', floor: '1F', level: 1 },
  { map: 'FuchsiaGoodRodHouse', constName: 'FUCHSIA_GOOD_ROD_HOUSE', roomId: 'fuchsia_good_rod_house', complex: 'fuchsia_good_rod_house', title: 'FUCHSIA · FISHING BROTHER HOUSE', floor: '1F', level: 1 },
  { map: 'CopycatsHouse1F', constName: 'COPYCATS_HOUSE_1F', roomId: 'copycats_house_1f', complex: 'copycats_house', title: "SAFFRON · COPYCAT'S HOUSE 1F", floor: '1F', level: 1 },
  { map: 'CopycatsHouse2F', constName: 'COPYCATS_HOUSE_2F', roomId: 'copycats_house_2f', complex: 'copycats_house', title: "SAFFRON · COPYCAT'S HOUSE 2F", floor: '2F', level: 2 },
  { map: 'SaffronPidgeyHouse', constName: 'SAFFRON_PIDGEY_HOUSE', roomId: 'saffron_pidgey_house', complex: 'saffron_pidgey_house', title: 'SAFFRON · PIDGEY HOUSE', floor: '1F', level: 1 },
  { map: 'MrPsychicsHouse', constName: 'MR_PSYCHICS_HOUSE', roomId: 'mr_psychics_house', complex: 'mr_psychics_house', title: "SAFFRON · MR. PSYCHIC'S HOUSE", floor: '1F', level: 1 },
  { map: 'Route12SuperRodHouse', constName: 'ROUTE_12_SUPER_ROD_HOUSE', roomId: 'route12_super_rod_house', complex: 'route12_super_rod_house', title: 'ROUTE 12 · FISHING GURU HOUSE', floor: '1F', level: 1 },

  // Route Gates & Cave/Underground Huts (24)
  { map: 'ViridianForestSouthGate', constName: 'VIRIDIAN_FOREST_SOUTH_GATE', roomId: 'viridian_forest_south_gate', complex: 'viridian_forest_south_gate', title: 'VIRIDIAN FOREST · SOUTH GATE', floor: 'Gate' },
  { map: 'ViridianForestNorthGate', constName: 'VIRIDIAN_FOREST_NORTH_GATE', roomId: 'viridian_forest_north_gate', complex: 'viridian_forest_north_gate', title: 'VIRIDIAN FOREST · NORTH GATE', floor: 'Gate' },
  { map: 'Route2Gate', constName: 'ROUTE_2_GATE', roomId: 'route2_gate', complex: 'route2_gate', title: 'ROUTE 2 · GATEHOUSE', floor: 'Gate' },
  { map: 'DiglettsCaveRoute2', constName: 'DIGLETTS_CAVE_ROUTE_2', roomId: 'digletts_cave_route2', complex: 'digletts_cave_route2', title: "DIGLETTJOE'S CAVE · ROUTE 2 HUT", floor: 'North Hut' },
  { map: 'DiglettsCaveRoute11', constName: 'DIGLETTS_CAVE_ROUTE_11', roomId: 'digletts_cave_route11', complex: 'digletts_cave_route11', title: "DIGLETTJOE'S CAVE · ROUTE 11 HUT", floor: 'South Hut' },
  { map: 'UndergroundPathRoute5', constName: 'UNDERGROUND_PATH_ROUTE_5', roomId: 'underground_path_route5', complex: 'underground_path_route5', title: 'UNDERGROUND PATH · ROUTE 5 HUT', floor: 'North Hut' },
  { map: 'UndergroundPathRoute6', constName: 'UNDERGROUND_PATH_ROUTE_6', roomId: 'underground_path_route6', complex: 'underground_path_route6', title: 'UNDERGROUND PATH · ROUTE 6 HUT', floor: 'South Hut' },
  { map: 'UndergroundPathRoute7', constName: 'UNDERGROUND_PATH_ROUTE_7', roomId: 'underground_path_route7', complex: 'underground_path_route7', title: 'UNDERGROUND PATH · ROUTE 7 HUT', floor: 'West Hut' },
  { map: 'UndergroundPathRoute8', constName: 'UNDERGROUND_PATH_ROUTE_8', roomId: 'underground_path_route8', complex: 'underground_path_route8', title: 'UNDERGROUND PATH · ROUTE 8 HUT', floor: 'East Hut' },
  { map: 'Route5Gate', constName: 'ROUTE_5_GATE', roomId: 'route5_gate', complex: 'route5_gate', title: 'ROUTE 5 · SAFFRON GATE', floor: 'Gate' },
  { map: 'Route6Gate', constName: 'ROUTE_6_GATE', roomId: 'route6_gate', complex: 'route6_gate', title: 'ROUTE 6 · SAFFRON GATE', floor: 'Gate' },
  { map: 'Route7Gate', constName: 'ROUTE_7_GATE', roomId: 'route7_gate', complex: 'route7_gate', title: 'ROUTE 7 · SAFFRON GATE', floor: 'Gate' },
  { map: 'Route8Gate', constName: 'ROUTE_8_GATE', roomId: 'route8_gate', complex: 'route8_gate', title: 'ROUTE 8 · SAFFRON GATE', floor: 'Gate' },
  { map: 'Route11Gate1F', constName: 'ROUTE_11_GATE_1F', roomId: 'route11_gate_1f', complex: 'route11_gate', title: 'ROUTE 11 · GATEHOUSE 1F', floor: '1F', level: 1 },
  { map: 'Route11Gate2F', constName: 'ROUTE_11_GATE_2F', roomId: 'route11_gate_2f', complex: 'route11_gate', title: 'ROUTE 11 · GATEHOUSE 2F', floor: '2F', level: 2 },
  { map: 'Route12Gate1F', constName: 'ROUTE_12_GATE_1F', roomId: 'route12_gate_1f', complex: 'route12_gate', title: 'ROUTE 12 · GATEHOUSE 1F', floor: '1F', level: 1 },
  { map: 'Route12Gate2F', constName: 'ROUTE_12_GATE_2F', roomId: 'route12_gate_2f', complex: 'route12_gate', title: 'ROUTE 12 · GATEHOUSE 2F', floor: '2F', level: 2 },
  { map: 'Route15Gate1F', constName: 'ROUTE_15_GATE_1F', roomId: 'route15_gate_1f', complex: 'route15_gate', title: 'ROUTE 15 · GATEHOUSE 1F', floor: '1F', level: 1 },
  { map: 'Route15Gate2F', constName: 'ROUTE_15_GATE_2F', roomId: 'route15_gate_2f', complex: 'route15_gate', title: 'ROUTE 15 · GATEHOUSE 2F', floor: '2F', level: 2 },
  { map: 'Route16Gate1F', constName: 'ROUTE_16_GATE_1F', roomId: 'route16_gate_1f', complex: 'route16_gate', title: 'ROUTE 16 · CYCLING GATE 1F', floor: '1F', level: 1 },
  { map: 'Route16Gate2F', constName: 'ROUTE_16_GATE_2F', roomId: 'route16_gate_2f', complex: 'route16_gate', title: 'ROUTE 16 · CYCLING GATE 2F', floor: '2F', level: 2 },
  { map: 'Route18Gate1F', constName: 'ROUTE_18_GATE_1F', roomId: 'route18_gate_1f', complex: 'route18_gate', title: 'ROUTE 18 · CYCLING GATE 1F', floor: '1F', level: 1 },
  { map: 'Route18Gate2F', constName: 'ROUTE_18_GATE_2F', roomId: 'route18_gate_2f', complex: 'route18_gate', title: 'ROUTE 18 · CYCLING GATE 2F', floor: '2F', level: 2 },
  { map: 'Route22Gate', constName: 'ROUTE_22_GATE', roomId: 'route22_gate', complex: 'route22_gate', title: 'ROUTE 22 · LEAGUE BADGE GATE', floor: 'Gate' },

  // Link Cable Rooms (2)
  { map: 'TradeCenter', constName: 'TRADE_CENTER', roomId: 'trade_center', complex: 'trade_center', title: 'CABLE CLUB · TRADE CENTER', floor: 'Link' },
  { map: 'Colosseum', constName: 'COLOSSEUM', roomId: 'colosseum', complex: 'colosseum', title: 'CABLE CLUB · COLOSSEUM', floor: 'Link' },
];

const CONST_TO_SPEC = new Map(PARITY_SPECS.map((s) => [s.constName, s]));

const ITEM_CONST_MAP = {
  POTION: 'potion',
  SUPER_POTION: 'super_potion',
  HYPER_POTION: 'hyper_potion',
  MAX_POTION: 'max_potion',
  FULL_RESTORE: 'full_restore',
  REVIVE: 'revive',
  MAX_REVIVE: 'max_revive',
  ANTIDOTE: 'antidote',
  BURN_HEAL: 'burn_heal',
  ICE_HEAL: 'ice_heal',
  AWAKENING: 'awakening',
  PARLYZ_HEAL: 'paralyze_heal',
  FULL_HEAL: 'full_heal',
  ETHER: 'ether',
  MAX_ETHER: 'max_ether',
  ELIXER: 'elixir',
  MAX_ELIXER: 'max_elixir',
  POKE_BALL: 'joeball',
  GREAT_BALL: 'great_joeball',
  ULTRA_BALL: 'ultra_joeball',
  MASTER_BALL: 'master_joeball',
  ESCAPE_ROPE: 'escape_rope',
  REPEL: 'repel',
  SUPER_REPEL: 'super_repel',
  MAX_REPEL: 'max_repel',
  RARE_CANDY: 'rare_candy',
  NUGGET: 'joe_nugget',
  MOON_STONE: 'moon_stone',
  FIRE_STONE: 'fire_stone',
  THUNDER_STONE: 'thunder_stone',
  WATER_STONE: 'water_stone',
  LEAF_STONE: 'leaf_stone',
  HP_UP: 'hp_up',
  PROTEIN: 'protein',
  IRON: 'iron',
  CARBOS: 'carbos',
  CALCIUM: 'calcium',
  PP_UP: 'pp_up',
  X_ATTACK: 'x_attack',
  X_DEFEND: 'x_defend',
  X_SPEED: 'x_speed',
  X_SPECIAL: 'x_special',
  X_ACCURACY: 'x_accuracy',
  DIRE_HIT: 'dire_hit',
  GUARD_SPEC: 'guard_spec',
  POKE_DOLL: 'poke_doll',
  GOLD_TEETH: 'gold_teeth',
  LIFT_KEY: 'lift_key',
  CARD_KEY: 'card_key',
  SECRET_KEY: 'secret_key',
  SILPH_SCOPE: 'silph_scope',
  TM_WATER_GUN: 'tm12_water_gun',
  TM_MEGA_PUNCH: 'tm01_mega_punch',
  TM_RAZOR_WIND: 'tm02_razor_wind',
  TM_SWORDS_DANCE: 'tm03_swords_dance',
  TM_WHIRLWIND: 'tm04_whirlwind',
  TM_MEGA_KICK: 'tm05_mega_kick',
  TM_HORN_DRILL: 'tm07_horn_drill',
  TM_BODY_SLAM: 'tm08_body_slam',
  TM_TAKE_DOWN: 'tm09_take_down',
  TM_DOUBLE_EDGE: 'tm10_double_edge',
  TM_ICE_BEAM: 'tm13_ice_beam',
  TM_BLIZZARD: 'tm14_blizzard',
  TM_HYPER_BEAM: 'tm15_hyper_beam',
  TM_PAY_DAY: 'tm16_pay_day',
  TM_SUBMISSION: 'tm17_submission',
  TM_COUNTER: 'tm18_counter',
  TM_SEISMIC_TOSS: 'tm19_seismic_toss',
  TM_RAGE: 'tm20_rage',
  TM_MEGA_DRAIN: 'tm21_mega_drain',
  TM_SOLARBEAM: 'tm22_solar_beam',
  TM_DRAGON_RAGE: 'tm23_dragon_rage',
  TM_THUNDERBOLT: 'tm24_thunderbolt',
  TM_THUNDER: 'tm25_thunder',
  TM_EARTHQUAKE: 'tm26_earthquake',
  TM_FISSURE: 'tm27_fissure',
  TM_DIG: 'tm28_dig',
  TM_PSYCHIC_M: 'tm29_psychic',
  TM_TELEPORT: 'tm30_teleport',
  TM_MIMIC: 'tm31_mimic',
  TM_DOUBLE_TEAM: 'tm32_double_team',
  TM_REFLECT: 'tm33_reflect',
  TM_BIDE: 'tm34_bide',
  TM_METRONOME: 'tm35_metronome',
  TM_SELFDESTRUCT: 'tm36_self_destruct',
  TM_EGG_BOMB: 'tm37_egg_bomb',
  TM_FIRE_BLAST: 'tm38_fire_blast',
  TM_SWIFT: 'tm39_swift',
  TM_SKULL_BASH: 'tm40_skull_bash',
  TM_SOFTBOILED: 'tm41_soft_boiled',
  TM_DREAM_EATER: 'tm42_dream_eater',
  TM_SKY_ATTACK: 'tm43_sky_attack',
  TM_REST: 'tm44_rest',
  TM_THUNDER_WAVE: 'tm45_thunder_wave',
  TM_PSYWAVE: 'tm46_psywave',
  TM_EXPLOSION: 'tm47_explosion',
  TM_ROCK_SLIDE: 'tm48_rock_slide',
  TM_TRI_ATTACK: 'tm49_tri_attack',
  TM_SUBSTITUTE: 'tm50_substitute',
};

async function ensureFile(relPath, optional = false) {
  const localPath = path.join(CACHE_DIR, relPath);
  if (fs.existsSync(localPath)) return fs.readFileSync(localPath);
  const res = await fetch(BASE_URL + relPath);
  if (!res.ok) {
    if (optional) return null;
    throw new Error(`Failed ${relPath}: HTTP ${res.status}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.mkdirSync(path.dirname(localPath), { recursive: true });
  fs.writeFileSync(localPath, buf);
  return buf;
}

function readCacheText(relPath) {
  return fs.readFileSync(path.join(CACHE_DIR, relPath), 'utf8');
}

function readCacheBin(relPath) {
  return fs.readFileSync(path.join(CACHE_DIR, relPath));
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
  const extract = (labels) => {
    for (const lbl of labels) {
      const m = txt.match(new RegExp(`${lbl}::[\\s\\S]*?coll_tiles\\s+([^\\n]*)`));
      if (m) {
        return new Set(
          m[1]
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .map((s) => parseInt(s.replace('$', ''), 16))
            .filter((n) => !Number.isNaN(n))
        );
      }
    }
    return new Set();
  };
  return {
    REDS_HOUSE_1: extract(['RedsHouse1_Coll']),
    REDS_HOUSE_2: extract(['RedsHouse2_Coll']),
    MART: extract(['Mart_Coll']),
    POKECENTER: extract(['Pokecenter_Coll']),
    DOJO: extract(['Dojo_Coll']),
    GYM: extract(['Gym_Coll']),
    HOUSE: extract(['House_Coll']),
    FOREST: extract(['Forest_Coll']),
    FOREST_GATE: extract(['ForestGate_Coll']),
    MUSEUM: extract(['Museum_Coll']),
    GATE: extract(['Gate_Coll']),
    SHIP: extract(['Ship_Coll']),
    SHIP_PORT: extract(['ShipPort_Coll']),
    CAVERN: extract(['Cavern_Coll']),
    CEMETERY: extract(['Cemetery_Coll']),
    INTERIOR: extract(['Interior_Coll']),
    LOBBY: extract(['Lobby_Coll']),
    MANSION: extract(['Mansion_Coll']),
    LAB: extract(['Lab_Coll']),
    CLUB: extract(['Club_Coll']),
    FACILITY: extract(['Facility_Coll']),
  };
}

function parseWarpTileSets() {
  const txt = readCacheText('data/tilesets/warp_tile_ids.asm');
  const parseLine = (label) => {
    const m = txt.match(new RegExp(`\\.${label}:[\\s\\S]*?warp_tiles\\s+([^;\\n]*)`));
    if (!m) return new Set();
    return new Set(
      m[1]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => parseInt(s.replace('$', ''), 16))
        .filter((n) => !Number.isNaN(n))
    );
  };
  return {
    REDS_HOUSE_1: parseLine('RedsHouse1WarpTileIDs'),
    REDS_HOUSE_2: parseLine('RedsHouse2WarpTileIDs'),
    MART: parseLine('MartWarpTileIDs'),
    POKECENTER: parseLine('PokecenterWarpTileIDs'),
    DOJO: parseLine('DojoWarpTileIDs'),
    GYM: parseLine('GymWarpTileIDs'),
    HOUSE: parseLine('HouseWarpTileIDs'),
    FOREST: parseLine('ForestWarpTileIDs'),
    FOREST_GATE: new Set([0x3b, 0x1a, 0x1c]),
    MUSEUM: new Set([0x3b, 0x1a, 0x1c]),
    GATE: new Set([0x3b, 0x1a, 0x1c]),
    SHIP: parseLine('ShipWarpTileIDs'),
    SHIP_PORT: new Set(),
    CAVERN: parseLine('CavernWarpTileIDs'),
    LOBBY: parseLine('LobbyWarpTileIDs'),
    MANSION: parseLine('MansionWarpTileIDs'),
    LAB: parseLine('LabWarpTileIDs'),
    CLUB: new Set(),
    INTERIOR: parseLine('InteriorWarpTileIDs'),
    CEMETERY: new Set([0x1b, 0x13]),
    FACILITY: new Set([0x43, 0x58, 0x20, 0x1b, 0x13]),
  };
}

function parseDoorTileSets() {
  const txt = readCacheText('data/tilesets/door_tile_ids.asm');
  const extract = (label) => {
    const m = txt.match(new RegExp(`\\.${label}:[\\s\\S]*?door_tiles\\s+([^;\\n]*)`));
    if (!m) return new Set();
    return new Set(
      m[1]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => parseInt(s.replace('$', ''), 16))
        .filter((n) => !Number.isNaN(n))
    );
  };
  return {
    MART: extract('MartDoorTileIDs'),
    POKECENTER: extract('MartDoorTileIDs'),
    HOUSE: extract('HouseDoorTileIDs'),
    FOREST: extract('ForestDoorTileIDs'),
    FOREST_GATE: extract('TilesetMuseumDoorTileIDs'),
    MUSEUM: extract('TilesetMuseumDoorTileIDs'),
    GATE: extract('TilesetMuseumDoorTileIDs'),
    SHIP: extract('ShipDoorTileIDs'),
    LOBBY: extract('LobbyDoorTileIDs'),
    MANSION: extract('MansionDoorTileIDs'),
    LAB: extract('LabDoorTileIDs'),
    FACILITY: extract('FacilityDoorTileIDs'),
  };
}

function parseWaterTilesets() {
  const txt = readCacheText('data/tilesets/water_tilesets.asm');
  const set = new Set();
  for (const m of txt.matchAll(/^\s*db\s+([A-Z0-9_]+)/gm)) {
    if (m[1] !== '-1') set.add(m[1]);
  }
  return set;
}

function classifyTile(s10, tileset, collSet, warpTiles, doorTiles, waterTilesets, mapName) {
  const walk = collSet.has(s10);

  if (tileset === 'REDS_HOUSE_1' || tileset === 'REDS_HOUSE_2') {
    if (walk) {
      if (s10 === 0x14) return PARITY_TILES.DOOR;
      if (s10 === 0x1a) return PARITY_TILES.STAIR_DOWN;
      if (s10 === 0x1c) return PARITY_TILES.STAIR_UP;
      return PARITY_TILES.FLOOR;
    }
    if (s10 === 0x30 || s10 === 0x32) return PARITY_TILES.SHELF;
    if (s10 === 0x36 || s10 === 0x38 || s10 === 0x3a || s10 === 0x3c) return PARITY_TILES.TABLE;
    if (s10 === 0x08 || s10 === 0x18 || s10 === 0x16 || s10 === 0x1e || s10 === 0x20 || s10 === 0x26 || s10 === 0x27 || s10 === 0x3d || s10 === 0x3f || s10 === 0x12) {
      return PARITY_TILES.PROP;
    }
    return PARITY_TILES.WALL;
  }

  if (tileset === 'HOUSE') {
    if (walk) {
      if (s10 === 0x14 || s10 === 0x54) return PARITY_TILES.DOOR;
      if (s10 === 0x37 || s10 === 0x44 || s10 === 0x28) return PARITY_TILES.PATH;
      return PARITY_TILES.FLOOR;
    }
    if (s10 === 0x0e || s10 === 0x1e) return PARITY_TILES.SHELF;
    if (s10 === 0x2f || s10 === 0x36 || s10 === 0x3a || s10 === 0x3c || s10 === 0x46) return PARITY_TILES.TABLE;
    if (s10 === 0x08 || s10 === 0x18 || s10 === 0x0c || s10 === 0x35 || s10 === 0x3d || s10 === 0x3f || s10 === 0x52 || s10 === 0x58 || s10 === 0x5a) {
      return PARITY_TILES.PROP;
    }
    return PARITY_TILES.WALL;
  }

  if (tileset === 'POKECENTER' || tileset === 'MART') {
    if (walk) {
      if (s10 === 0x1c || s10 === 0x5e || s10 === 0x1a) return PARITY_TILES.DOOR;
      if (s10 === 0x3c) return PARITY_TILES.PATH;
      return PARITY_TILES.FLOOR;
    }
    if (s10 === 0x18 || s10 === 0x19 || s10 === 0x1e || s10 === 0x14) return PARITY_TILES.COUNTER;
    if (s10 === 0x50 || s10 === 0x51 || s10 === 0x54 || s10 === 0x55) return PARITY_TILES.SHELF;
    if (s10 === 0x34 || s10 === 0x3c || s10 === 0x2a) return PARITY_TILES.TABLE;
    if (s10 === 0x48 || s10 === 0x4b || s10 === 0x13 || s10 === 0x52 || s10 === 0x30 || s10 === 0x32) {
      return PARITY_TILES.PROP;
    }
    return PARITY_TILES.WALL;
  }

  if (tileset === 'LOBBY') {
    if (walk) {
      if (s10 === 0x14 || s10 === 0x38) return PARITY_TILES.DOOR;
      if (s10 === 0x1a || s10 === 0x1c) return PARITY_TILES.STAIR_UP;
      if (s10 === 0x17) return PARITY_TILES.PATH;
      return PARITY_TILES.FLOOR;
    }
    if (s10 === 0x4f) return PARITY_TILES.VOID;
    if (s10 === 0x15 || s10 === 0x36) return PARITY_TILES.COUNTER;
    if (s10 === 0x37 || s10 === 0x55 || s10 === 0x57 || s10 === 0x34 || s10 === 0x1e) return PARITY_TILES.TABLE;
    if (s10 === 0x3a || s10 === 0x3c || s10 === 0x50 || s10 === 0x52 || s10 === 0x22 || s10 === 0x32) return PARITY_TILES.SHELF;
    if (s10 === 0x0a || s10 === 0x12 || s10 === 0x16 || s10 === 0x30 || s10 === 0x3f || s10 === 0x4b || s10 === 0x4d) {
      return PARITY_TILES.PROP;
    }
    return PARITY_TILES.WALL;
  }

  if (tileset === 'GATE' || tileset === 'FOREST_GATE') {
    if (walk) {
      if (s10 === 0x14 || s10 === 0x38 || s10 === 0x3b || s10 === 0x5e) return PARITY_TILES.DOOR;
      if (s10 === 0x1a || s10 === 0x1c) return PARITY_TILES.STAIR_UP;
      if (s10 === 0x12 || s10 === 0x37 || s10 === 0x3c) return PARITY_TILES.PATH;
      return PARITY_TILES.FLOOR;
    }
    if (s10 === 0x17) return PARITY_TILES.COUNTER;
    if (s10 === 0x0e) return PARITY_TILES.SHELF;
    if (s10 === 0x34 || s10 === 0x3e) return PARITY_TILES.PROP;
    return PARITY_TILES.WALL;
  }

  if (tileset === 'FOREST') {
    if (walk) {
      if (s10 === 0x3a) return PARITY_TILES.DOOR;
      if (s10 === 0x20) return PARITY_TILES.TALL_GRASS;
      if (s10 === 0x37) return PARITY_TILES.FLOOR;
      return PARITY_TILES.PATH;
    }
    if ((s10 === 0x14 || s10 === 0x32 || s10 === 0x48) && waterTilesets.has(tileset)) {
      return PARITY_TILES.WATER;
    }
    return PARITY_TILES.WALL;
  }

  if (tileset === 'SHIP_PORT') {
    if (walk) {
      if (s10 === 0x32) return PARITY_TILES.PATH;
      if (s10 === 0x1a || s10 === 0x3b) return PARITY_TILES.DOOR;
      return PARITY_TILES.FLOOR;
    }
    if (s10 === 0x14 && waterTilesets.has(tileset)) return PARITY_TILES.WATER;
    if (s10 === 0x01 || s10 === 0x31) return PARITY_TILES.WALL;
    return PARITY_TILES.PROP;
  }

  if (tileset === 'SHIP') {
    if (walk) {
      if (s10 === 0x37) return PARITY_TILES.STAIR_UP;
      if (s10 === 0x39) return PARITY_TILES.STAIR_DOWN;
      if (s10 === 0x1e || s10 === 0x34 || s10 === 0x4a) return PARITY_TILES.DOOR;
      if (s10 === 0x23) return PARITY_TILES.PATH;
      return PARITY_TILES.FLOOR;
    }
    if (s10 === 0x14 && waterTilesets.has(tileset)) return PARITY_TILES.WATER;
    if (s10 === 0x0b || s10 === 0x17 || s10 === 0x19 || s10 === 0x2c || s10 === 0x3c || s10 === 0x58) {
      return PARITY_TILES.PROP;
    }
    return PARITY_TILES.WALL;
  }

  if (tileset === 'CAVERN') {
    if (walk) {
      if (s10 === 0x1a) return PARITY_TILES.STAIR_UP;
      if (s10 === 0x18) return PARITY_TILES.STAIR_DOWN;
      if (s10 === 0x21) return PARITY_TILES.DOOR;
      if (s10 === 0x20 || s10 === 0x2d) return PARITY_TILES.PATH;
      return PARITY_TILES.FLOOR;
    }
    if ((s10 === 0x14 || s10 === 0x32 || s10 === 0x48) && waterTilesets.has(tileset)) return PARITY_TILES.WATER;
    if (s10 === 0x17 || s10 === 0x26 || s10 === 0x1c || s10 === 0x04) return PARITY_TILES.PROP;
    return PARITY_TILES.WALL;
  }

  if (tileset === 'MANSION') {
    if (walk) {
      if (s10 === 0x14 || s10 === 0x53) return PARITY_TILES.DOOR;
      if (s10 === 0x1a || s10 === 0x1c) return PARITY_TILES.STAIR_UP;
      if (s10 === 0x12 || s10 === 0x05) return PARITY_TILES.PATH;
      return PARITY_TILES.FLOOR;
    }
    if (s10 === 0x08 || s10 === 0x18 || s10 === 0x22 || s10 === 0x32 || s10 === 0x36 || s10 === 0x37 || s10 === 0x3a || s10 === 0x3c) {
      return PARITY_TILES.TABLE;
    }
    if (s10 === 0x16 || s10 === 0x40 || s10 === 0x42 || s10 === 0x3d || s10 === 0x3f || s10 === 0x50) return PARITY_TILES.PROP;
    return PARITY_TILES.WALL;
  }

  if (tileset === 'LAB') {
    if (walk) {
      if (s10 === 0x37 || s10 === 0x34) return PARITY_TILES.DOOR;
      if (s10 === 0x16 || s10 === 0x1e || s10 === 0x0c) return PARITY_TILES.PATH;
      return PARITY_TILES.FLOOR;
    }
    if (s10 === 0x50 || s10 === 0x51 || s10 === 0x53 || s10 === 0x3a) return PARITY_TILES.TABLE;
    if (s10 === 0x43 || s10 === 0x47 || s10 === 0x49 || s10 === 0x55 || s10 === 0x56 || s10 === 0x5a || s10 === 0x5b) {
      return PARITY_TILES.SHELF;
    }
    if (s10 === 0x12 || s10 === 0x14 || s10 === 0x2a || s10 === 0x1a || s10 === 0x1b || s10 === 0x1c || s10 === 0x0a) {
      return PARITY_TILES.PROP;
    }
    return PARITY_TILES.WALL;
  }

  if (tileset === 'CLUB') {
    if (walk) {
      if (s10 === 0x1a) return PARITY_TILES.DOOR;
      if (s10 === 0x0f) return PARITY_TILES.PATH;
      return PARITY_TILES.FLOOR;
    }
    if (s10 === 0x07 || s10 === 0x17) return PARITY_TILES.COUNTER;
    if (s10 === 0x1e || s10 === 0x1c || s10 === 0x15 || s10 === 0x42 || s10 === 0x43) return PARITY_TILES.PROP;
    if (s10 === 0x09 || s10 === 0x1b) return PARITY_TILES.SHELF;
    return PARITY_TILES.WALL;
  }

  if (walk) {
    if (doorTiles?.has(s10) || warpTiles?.has(s10)) return PARITY_TILES.DOOR;
    return PARITY_TILES.FLOOR;
  }
  return PARITY_TILES.WALL;
}

function resolveExternalDoorId(spec, warp, warpIdx) {
  const dest = warp.destMap;
  if (dest === 'SAFARI_ZONE_SECRET_HOUSE') {
    return {
      warpTo: 'safari_secret_house',
      spawnKey: `warp_${Math.max(0, warp.destWarpNum - 1)}`,
      kind: 'door',
    };
  }
  if (dest === 'SS_ANNE_1F') {
    return {
      warpTo: 'ss_anne',
      spawnKey: `warp_${Math.max(0, warp.destWarpNum - 1)}`,
      kind: 'door',
    };
  }
  if (dest === 'VIRIDIAN_FOREST') {
    return {
      warpTo: 'viridian_forest',
      spawnKey: `warp_${Math.max(0, warp.destWarpNum - 1)}`,
      kind: 'door',
    };
  }
  if (dest === 'DIGLETTS_CAVE') {
    return {
      warpTo: 'digletts_cave',
      spawnKey: `warp_${Math.max(0, warp.destWarpNum - 1)}`,
      kind: 'stairs',
    };
  }
  if (dest === 'UNDERGROUND_PATH_NORTH_SOUTH') {
    return {
      warpTo: 'underground_5_6',
      spawnKey: `warp_${Math.max(0, warp.destWarpNum - 1)}`,
      kind: 'stairs',
    };
  }
  if (dest === 'UNDERGROUND_PATH_WEST_EAST') {
    return {
      warpTo: 'underground_7_8',
      spawnKey: `warp_${Math.max(0, warp.destWarpNum - 1)}`,
      kind: 'stairs',
    };
  }

  // Two-door houses & pass-through route gates
  if (spec.roomId === 'cerulean_badge_house') {
    return warpIdx === 0 ? 'cerulean_badge_house_back' : 'cerulean_badge_house';
  }
  if (spec.roomId === 'fuchsia_good_rod_house') {
    return warpIdx === 0 ? 'fuchsia_good_rod_house_back' : 'fuchsia_good_rod_house';
  }
  if (spec.roomId === 'route2_gate' || spec.roomId === 'route12_gate_1f') {
    return warpIdx < 2 ? `${spec.roomId}_n` : `${spec.roomId}_s`;
  }
  if (spec.roomId === 'route5_gate' || spec.roomId === 'route6_gate' || spec.roomId === 'route22_gate') {
    return warpIdx < 2 ? `${spec.roomId}_s` : `${spec.roomId}_n`;
  }
  if (spec.roomId === 'route7_gate' || spec.roomId === 'route8_gate' || spec.roomId === 'route11_gate_1f' || spec.roomId === 'route15_gate_1f' || spec.roomId === 'route18_gate_1f') {
    return warpIdx < 2 ? `${spec.roomId}_w` : `${spec.roomId}_e`;
  }
  if (spec.roomId === 'route16_gate_1f') {
    if (warpIdx < 2) return 'route16_gate_1f_w';
    if (warpIdx < 4) return 'route16_gate_1f_e';
    if (warpIdx < 6) return 'route16_gate_1f_w_upper';
    return 'route16_gate_1f_e_upper';
  }

  return spec.roomId;
}

function findNearestWalkable(grid, w, h, x0, y0) {
  const cx = Math.max(0, Math.min(w - 1, x0));
  const cy = Math.max(0, Math.min(h - 1, y0));
  if (WALKABLE_SET.has(grid[cy * w + cx])) return { x: cx, y: cy };
  for (let r = 1; r <= 6; r++) {
    for (const [dx, dy] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      const nx = cx + dx * r;
      const ny = cy + dy * r;
      if (nx >= 0 && nx < w && ny >= 0 && ny < h && WALKABLE_SET.has(grid[ny * w + nx])) {
        return { x: nx, y: ny };
      }
    }
  }
  return { x: cx, y: cy };
}

function buildPropList(grid, w, h) {
  const PROP_KIND_BY_TILE = {
    [PARITY_TILES.COUNTER]: 'counter',
    [PARITY_TILES.TABLE]: 'table',
    [PARITY_TILES.SHELF]: 'shelf',
    [PARITY_TILES.INVISIBLE_WALL]: 'invisible_wall',
    [PARITY_TILES.CUT_BUSH]: 'cut_bush',
    [PARITY_TILES.TRASH_CAN]: 'trash_can',
    [PARITY_TILES.QUIZ_GATE]: 'quiz_gate',
    [PARITY_TILES.HIDDEN_STAIRS]: 'hidden_stairs',
    [PARITY_TILES.HEAL_PAD]: 'heal_pad',
    [PARITY_TILES.PROP]: 'prop',
    [PARITY_TILES.GATE_A]: 'lock_door',
  };
  const props = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = grid[y * w + x];
      const kind = PROP_KIND_BY_TILE[t];
      if (kind) props.push({ kind, x, y });
    }
  }
  return props;
}

async function main() {
  const required = [
    'constants/map_constants.asm',
    'constants/item_constants.asm',
    'data/tilesets/collision_tile_ids.asm',
    'data/tilesets/warp_tile_ids.asm',
    'data/tilesets/door_tile_ids.asm',
    'data/tilesets/water_tilesets.asm',
    'data/tilesets/tileset_headers.asm',
    'gfx/tilesets.asm',
    ...[...new Set(Object.values(TILESET_TO_BST))].map((b) => `gfx/blocksets/${b}.bst`),
    ...PARITY_SPECS.flatMap((s) => [
      `data/maps/headers/${s.map}.asm`,
      `data/maps/objects/${s.map}.asm`,
      `maps/${s.map}.blk`,
    ]),
  ];
  await Promise.all(required.map((r) => ensureFile(r)));
  await Promise.all(PARITY_SPECS.map((s) => ensureFile(`scripts/${s.map}.asm`, true)));

  const dims = parseMapConstants();
  const collSets = parseCollisionSets();
  const warpTileSets = parseWarpTileSets();
  const doorTileSets = parseDoorTileSets();
  const waterTilesets = parseWaterTilesets();

  const rooms = {};
  let maxW = 0;
  let maxH = 0;
  let maxWMap = '';
  let maxHMap = '';

  for (const spec of PARITY_SPECS) {
    const hdr = readCacheText(`data/maps/headers/${spec.map}.asm`);
    const mh = hdr.match(/map_header\s+\w+,\s*([A-Z0-9_]+),\s*([A-Z0-9_]+)/);
    if (!mh) throw new Error(`Bad map header for ${spec.map}`);
    const dim = dims[mh[1]];
    if (!dim) throw new Error(`Missing map_const for ${mh[1]}`);
    const tileset = mh[2];
    const collSet = collSets[tileset];
    const bstName = TILESET_TO_BST[tileset];
    if (!collSet || !bstName) throw new Error(`Unknown tileset ${tileset} for ${spec.map}`);

    const blk = readCacheBin(`maps/${spec.map}.blk`);
    const bst = readCacheBin(`gfx/blocksets/${bstName}.bst`);

    const wBlocks = dim.wBlocks;
    const hBlocks = Math.min(dim.hBlocks, Math.floor(blk.length / wBlocks));
    const w = wBlocks * 2;
    const h = hBlocks * 2;
    if (w > maxW) {
      maxW = w;
      maxWMap = spec.map;
    }
    if (h > maxH) {
      maxH = h;
      maxHMap = spec.map;
    }

    const grid = new Uint8Array(w * h);

    const getBlockSubtile = (bId, sx, sy) => {
      const base = bId * 16;
      const tx = sx * 2;
      const ty = sy * 2;
      return {
        s00: bst[base + ty * 4 + tx],
        s01: bst[base + ty * 4 + tx + 1],
        s10: bst[base + (ty + 1) * 4 + tx],
        s11: bst[base + (ty + 1) * 4 + tx + 1],
      };
    };

    for (let by = 0; by < hBlocks; by++) {
      for (let bx = 0; bx < wBlocks; bx++) {
        const bId = blk[by * wBlocks + bx];
        for (let sy = 0; sy < 2; sy++) {
          for (let sx = 0; sx < 2; sx++) {
            const { s10 } = getBlockSubtile(bId, sx, sy);
            grid[(by * 2 + sy) * w + (bx * 2 + sx)] = classifyTile(
              s10,
              tileset,
              collSet,
              warpTileSets[tileset],
              doorTileSets[tileset],
              waterTilesets,
              spec.map
            );
          }
        }
      }
    }

    // Parse warps, bg_events, object_events
    const objTxt = readCacheText(`data/maps/objects/${spec.map}.asm`);
    const rawWarps = [...objTxt.matchAll(/warp_event\s+(\d+),\s*(\d+),\s*([A-Z0-9_]+),\s*(\d+)/g)].map(
      (m, idx) => ({
        idx,
        x: +m[1],
        y: +m[2],
        destMap: m[3],
        destWarpNum: +m[4], // 1-based in pokered
      })
    );

    const warps = rawWarps.map((rw) => {
      const clampedX = Math.max(0, Math.min(w - 1, rw.x));
      const clampedY = Math.max(0, Math.min(h - 1, rw.y));
      const baseTile = grid[clampedY * w + clampedX];
      const destSpec = CONST_TO_SPEC.get(rw.destMap);

      if (destSpec) {
        if (typeof spec.level === 'number' && typeof destSpec.level === 'number' && destSpec.complex === spec.complex) {
          if (
            baseTile === PARITY_TILES.FLOOR ||
            baseTile === PARITY_TILES.PATH ||
            baseTile === PARITY_TILES.STAIR_UP ||
            baseTile === PARITY_TILES.STAIR_DOWN ||
            baseTile === PARITY_TILES.DOOR
          ) {
            grid[clampedY * w + clampedX] =
              destSpec.level > spec.level ? PARITY_TILES.STAIR_UP : PARITY_TILES.STAIR_DOWN;
          } else if (!WALKABLE_SET.has(baseTile)) {
            grid[clampedY * w + clampedX] = PARITY_TILES.DOOR;
          }
        } else if (!WALKABLE_SET.has(baseTile)) {
          grid[clampedY * w + clampedX] = PARITY_TILES.DOOR;
        }

        const isStairs = typeof spec.level === 'number' && typeof destSpec.level === 'number' && destSpec.complex === spec.complex;
        return {
          idx: rw.idx,
          x: clampedX,
          y: clampedY,
          warpTo: destSpec.roomId,
          spawnKey: `warp_${Math.max(0, rw.destWarpNum - 1)}`,
          kind: isStairs ? 'stairs' : 'door',
          isElevatorTrigger: false,
        };
      }

      if (!WALKABLE_SET.has(baseTile)) {
        grid[clampedY * w + clampedX] = PARITY_TILES.DOOR;
      }

      const ext = resolveExternalDoorId(spec, rw, rw.idx);
      if (typeof ext === 'object') {
        return {
          idx: rw.idx,
          x: clampedX,
          y: clampedY,
          ...ext,
        };
      }
      return {
        idx: rw.idx,
        x: clampedX,
        y: clampedY,
        exitToOverworld: ext,
        kind: 'exit',
      };
    });

    // Build spawns (warp_0..N + default + named aliases)
    const spawns = {};
    for (const wp of warps) {
      let sx = wp.x;
      let sy = wp.y;
      const onOuterEdge = sy === 0 || sy === h - 1 || sx === 0 || sx === w - 1;
      if (wp.kind === 'exit' || (wp.kind === 'door' && onOuterEdge)) {
        if (sy === h - 1 && sy - 1 >= 0 && WALKABLE_SET.has(grid[(sy - 1) * w + sx])) sy -= 1;
        else if (sy === 0 && sy + 1 < h && WALKABLE_SET.has(grid[(sy + 1) * w + sx])) sy += 1;
        else if (sx === 0 && sx + 1 < w && WALKABLE_SET.has(grid[sy * w + (sx + 1)])) sx += 1;
        else if (sx === w - 1 && sx - 1 >= 0 && WALKABLE_SET.has(grid[sy * w + (sx - 1)])) sx -= 1;
      }
      const snapped = findNearestWalkable(grid, w, h, sx, sy);
      spawns[`warp_${wp.idx}`] = { x: snapped.x, y: snapped.y, warpIdx: wp.idx };
    }

    if (spec.roomId === 'cerulean_badge_house' || spec.roomId === 'fuchsia_good_rod_house') {
      spawns.default = spawns.warp_1 || spawns.warp_0;
      spawns[spec.roomId] = spawns.default;
      spawns[`${spec.roomId}_back`] = spawns.warp_0 || spawns.default;
    } else if (spec.roomId === 'viridian_forest_south_gate') {
      spawns.default = spawns.warp_2 || spawns.warp_0;
    } else if (spec.roomId === 'route2_gate' || spec.roomId === 'route12_gate_1f') {
      spawns.default = spawns.warp_2 || spawns.warp_0;
      spawns[`${spec.roomId}_n`] = spawns.warp_0;
      spawns[`${spec.roomId}_s`] = spawns.warp_2 || spawns.warp_0;
    } else if (spec.roomId === 'route5_gate' || spec.roomId === 'route6_gate' || spec.roomId === 'route22_gate') {
      spawns.default = spawns.warp_0;
      spawns[`${spec.roomId}_s`] = spawns.warp_0;
      spawns[`${spec.roomId}_n`] = spawns.warp_2 || spawns.warp_0;
    } else if (
      spec.roomId === 'route7_gate' ||
      spec.roomId === 'route8_gate' ||
      spec.roomId === 'route11_gate_1f' ||
      spec.roomId === 'route15_gate_1f' ||
      spec.roomId === 'route18_gate_1f'
    ) {
      spawns.default = spawns.warp_0;
      spawns[`${spec.roomId}_w`] = spawns.warp_0;
      spawns[`${spec.roomId}_e`] = spawns.warp_2 || spawns.warp_0;
    } else if (spec.roomId === 'route16_gate_1f') {
      spawns.default = spawns.warp_0;
      spawns.route16_gate_1f_w = spawns.warp_0;
      spawns.route16_gate_1f_e = spawns.warp_2 || spawns.warp_0;
      spawns.route16_gate_1f_w_upper = spawns.warp_4 || spawns.warp_0;
      spawns.route16_gate_1f_e_upper = spawns.warp_6 || spawns.warp_0;
    } else if (spec.roomId === 'trade_center' || spec.roomId === 'colosseum') {
      spawns.default = findNearestWalkable(grid, w, h, 3, 4);
    } else {
      spawns.default = spawns.warp_0 || { x: Math.floor(w / 2), y: Math.floor(h / 2) };
    }

    // Parse bg_events
    const bgEvents = [...objTxt.matchAll(/bg_event\s+(\d+),\s*(\d+),\s*([A-Z0-9_]+)/g)].map((m) => ({
      x: +m[1],
      y: +m[2],
      textId: m[3],
    }));

    // Parse object_events, items & boulders
    const items = [];
    const boulders = [];
    const objectEvents = [];
    let boulderSeq = 1;
    let itemSeq = 1;
    for (const m of objTxt.matchAll(
      /object_event\s+(\d+),\s*(\d+),\s*(SPRITE_[A-Z0-9_]+),\s*([^,\n]+),\s*([^,\n]+),\s*([A-Z0-9_]+)(?:,\s*([^\n]+))?/g
    )) {
      const ox = +m[1];
      const oy = +m[2];
      const sprite = m[3];
      const movement = m[4].trim();
      const dir = m[5].trim();
      const textId = m[6].trim();
      const extraRaw = (m[7] || '').split(';')[0].trim();
      const extraParts = extraRaw ? extraRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];

      const objEntry = { x: ox, y: oy, sprite, movement, dir, textId };

      if (sprite === 'SPRITE_BOULDER') {
        boulders.push({ id: `${spec.roomId}_boulder_${boulderSeq++}`, x: ox, y: oy });
      } else if (sprite === 'SPRITE_POKE_BALL' && extraParts[0]) {
        const mappedItem = ITEM_CONST_MAP[extraParts[0]];
        if (!mappedItem) {
          throw new Error(`Unmapped item constant ${extraParts[0]} in ${spec.map}`);
        }
        objEntry.itemId = mappedItem;
        items.push({
          id: `${spec.roomId}_item_${itemSeq++}_${mappedItem}`,
          itemId: mappedItem,
          x: ox,
          y: oy,
          textId,
        });
      } else if (extraParts[0] && extraParts[0].startsWith('OPP_')) {
        objEntry.trainerClass = extraParts[0];
        if (extraParts[1]) objEntry.trainerId = Number(extraParts[1]) || extraParts[1];
      }

      objectEvents.push(objEntry);
    }

    const props = buildPropList(grid, w, h);

    rooms[spec.roomId] = {
      id: spec.roomId,
      map: spec.map,
      complex: spec.complex,
      title: spec.title,
      floor: spec.floor,
      tileset,
      w,
      h,
      isDungeon: Boolean(spec.isDungeon),
      hasWildGrassOnly: Boolean(spec.hasWildGrassOnly),
      tilesB64: Buffer.from(grid).toString('base64'),
      warps,
      spawns,
      teleports: [],
      items,
      boulders,
      props,
      bgEvents,
      objectEvents,
    };
  }

  // BFS reachability verification across every room in every complex
  const complexEntries = {};
  for (const spec of PARITY_SPECS) {
    if (!complexEntries[spec.complex]) complexEntries[spec.complex] = spec.roomId;
  }

  for (const [comp, startRoomId] of Object.entries(complexEntries)) {
    const compRooms = Object.values(rooms).filter((r) => r.complex === comp);
    const seen = new Set([startRoomId]);
    const queue = [startRoomId];
    while (queue.length > 0) {
      const cid = queue.shift();
      const rm = rooms[cid];
      for (const wp of rm.warps) {
        if (wp.warpTo && rooms[wp.warpTo] && !seen.has(wp.warpTo)) {
          seen.add(wp.warpTo);
          queue.push(wp.warpTo);
        }
      }
    }
    const missing = compRooms.map((r) => r.id).filter((id) => !seen.has(id));
    if (missing.length > 0) {
      throw new Error(`BFS failed for complex ${comp}: unreachable floors [${missing.join(', ')}]`);
    }
  }

  // Verify external cross-file warp targets (pokeredInteriorData.js & pokeredDungeonData.js)
  const { POKERED_INTERIORS } = await import(pathToUrl(path.join(ROOT, 'src/data/pokeredInteriorData.js')));
  const { POKERED_DUNGEONS } = await import(pathToUrl(path.join(ROOT, 'src/data/pokeredDungeonData.js')));
  const allKnownRooms = { ...POKERED_INTERIORS, ...POKERED_DUNGEONS, ...rooms };

  let totalWarps = 0;
  let totalItems = 0;
  let totalProps = 0;
  let totalBgEvents = 0;
  let totalObjectEvents = 0;
  for (const r of Object.values(rooms)) {
    totalItems += r.items.length;
    totalProps += r.props.length;
    totalBgEvents += r.bgEvents.length;
    totalObjectEvents += r.objectEvents.length;
    for (const wp of r.warps) {
      totalWarps++;
      if (wp.warpTo) {
        const target = allKnownRooms[wp.warpTo];
        if (!target) {
          throw new Error(`Broken warp target ${r.id} -> ${wp.warpTo}`);
        }
        if (typeof wp.spawnKey === 'string' && !target.spawns[wp.spawnKey]) {
          throw new Error(`Missing spawnKey ${wp.spawnKey} on ${wp.warpTo} (from ${r.id})`);
        }
      }
    }
  }

  const outJs = `// AUTO-GENERATED by scripts/compile-pokered-parity.mjs from pret/pokered raw assets.
// Do NOT edit by hand — re-run \`node scripts/compile-pokered-parity.mjs\`.

export const PARITY_TILES = ${JSON.stringify(PARITY_TILES, null, 2)};

export const POKERED_PARITY_ORDER = ${JSON.stringify(PARITY_SPECS.map((s) => s.roomId), null, 2)};

export const POKERED_PARITY_MAPS = ${JSON.stringify(rooms)};

const _decodedCache = new Map();

/** Decode and memoize the Uint8Array tile grid for a pokered parity room id. */
export function decodeParityTiles(roomId) {
  let arr = _decodedCache.get(roomId);
  if (arr) return arr;
  const spec = POKERED_PARITY_MAPS[roomId];
  if (!spec) return null;
  const bin = atob(spec.tilesB64);
  arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    arr[i] = bin.charCodeAt(i);
  }
  _decodedCache.set(roomId, arr);
  return arr;
}
`;

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, outJs, 'utf8');
  console.log(
    `[compile-pokered-parity] Compiled ${Object.keys(rooms).length} exact Gen 1 parity maps across ${Object.keys(complexEntries).length} complexes ` +
      `(maxW=${maxW} [${maxWMap}], maxH=${maxH} [${maxHMap}], ${totalWarps} warps, ${totalItems} item balls, ` +
      `${totalProps} props, ${totalBgEvents} bgEvents, ${totalObjectEvents} objectEvents) -> ${path.relative(ROOT, OUT_FILE)} ` +
      `(${(Buffer.byteLength(outJs) / 1024).toFixed(1)} KiB). Multi-floor BFS reachability: ALL PASS.`
  );
}

function pathToUrl(p) {
  return new URL(`file:///${p.replace(/\\/g, '/')}`).href;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
