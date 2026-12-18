#!/usr/bin/env node
// Compiles exact tile-for-tile Gen 1 non-dungeon interior layouts, warps, teleports,
// gym mechanics, boulders, item balls, bgEvents, and objectEvents from pret/pokered
// raw assets into src/data/pokeredInteriorData.js.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(__dirname, 'pokered_cache');
const OUT_FILE = path.join(ROOT, 'src/data/pokeredInteriorData.js');
const BASE_URL = 'https://raw.githubusercontent.com/pret/pokered/master/';

export const INTERIOR_TILES = {
  // Exact superset of DUNGEON_TILES (0..21)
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
  // Indoor-specific markers (22+)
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
  INTERIOR_TILES.FLOOR,
  INTERIOR_TILES.PATH,
  INTERIOR_TILES.TALL_GRASS,
  INTERIOR_TILES.STAIR_UP,
  INTERIOR_TILES.STAIR_DOWN,
  INTERIOR_TILES.WARP_PAD,
  INTERIOR_TILES.DOOR,
  INTERIOR_TILES.SPIN_UP,
  INTERIOR_TILES.SPIN_DOWN,
  INTERIOR_TILES.SPIN_LEFT,
  INTERIOR_TILES.SPIN_RIGHT,
  INTERIOR_TILES.SPIN_STOP,
  INTERIOR_TILES.HEAL_PAD,
  INTERIOR_TILES.LEDGE_DOWN,
  INTERIOR_TILES.GATE_A,
  INTERIOR_TILES.GATE_B,
  INTERIOR_TILES.HOLE,
  INTERIOR_TILES.CARD_DOOR,
  INTERIOR_TILES.QUIZ_GATE,
  INTERIOR_TILES.HIDDEN_STAIRS,
]);

// Tileset -> .bst filename inside gfx/blocksets/ (mirrors gfx/tilesets.asm)
const TILESET_TO_BST = {
  REDS_HOUSE_1: 'reds_house',
  REDS_HOUSE_2: 'reds_house',
  MART: 'pokecenter',
  POKECENTER: 'pokecenter',
  DOJO: 'gym',
  GYM: 'gym',
  FOREST_GATE: 'gate',
  MUSEUM: 'gate',
  GATE: 'gate',
  HOUSE: 'house',
  LOBBY: 'lobby',
  FACILITY: 'facility',
  CEMETERY: 'cemetery',
  MANSION: 'mansion',
  LAB: 'lab',
  CLUB: 'club',
  INTERIOR: 'interior',
};

// All 52 non-dungeon pokered interior maps grouped into complexes.
const INTERIOR_SPECS = [
  // 1. Pallet Town Houses & Lab
  { map: 'RedsHouse2F', constName: 'REDS_HOUSE_2F', roomId: 'bedroom_2f', complex: 'reds_house', title: "{PLAYER}'S ROOM 2F", floor: '2F', level: 2 },
  { map: 'RedsHouse1F', constName: 'REDS_HOUSE_1F', roomId: 'house_1f', complex: 'reds_house', title: "{PLAYER}'S HOUSE 1F", floor: '1F', level: 1 },
  { map: 'OaksLab', constName: 'OAKS_LAB', roomId: 'prof_lab', complex: 'prof_lab', title: "PROF. JOE'S LAB", floor: '1F', level: 1 },
  { map: 'BluesHouse', constName: 'BLUES_HOUSE', roomId: 'rival_house', complex: 'rival_house', title: "{RIVAL}'S HOUSE", floor: '1F', level: 1 },

  // 2. Shared Services & Celadon Game Corner
  { map: 'ViridianPokecenter', constName: 'VIRIDIAN_POKECENTER', roomId: 'joe_center', complex: 'joe_center', title: 'JOE-CENTER', floor: '1F', level: 1 },
  { map: 'ViridianMart', constName: 'VIRIDIAN_MART', roomId: 'joe_mart', complex: 'joe_mart', title: 'JOE-MART', floor: '1F', level: 1 },
  { map: 'GameCorner', constName: 'GAME_CORNER', roomId: 'joe_corner', complex: 'joe_corner', title: 'CELADON GAME CORNER', floor: '1F', level: 1 },
  { map: 'GameCornerPrizeRoom', constName: 'GAME_CORNER_PRIZE_ROOM', roomId: 'joe_corner_prize_room', complex: 'joe_corner_prize_room', title: 'GAME CORNER PRIZE EXCHANGE', floor: '1F', level: 1 },

  // 3. 8 Gyms + Fighting Dojo
  { map: 'PewterGym', constName: 'PEWTER_GYM', roomId: 'pewter_gym', complex: 'pewter_gym', title: 'PEWTER CITY GYM', floor: '1F', level: 1 },
  { map: 'CeruleanGym', constName: 'CERULEAN_GYM', roomId: 'cerulean_gym', complex: 'cerulean_gym', title: 'CERULEAN CITY GYM', floor: '1F', level: 1 },
  { map: 'VermilionGym', constName: 'VERMILION_GYM', roomId: 'vermilion_gym', complex: 'vermilion_gym', title: 'VERMILION CITY GYM', floor: '1F', level: 1 },
  { map: 'CeladonGym', constName: 'CELADON_GYM', roomId: 'celadon_gym', complex: 'celadon_gym', title: 'CELADON CITY GYM', floor: '1F', level: 1 },
  { map: 'FuchsiaGym', constName: 'FUCHSIA_GYM', roomId: 'fuchsia_gym', complex: 'fuchsia_gym', title: 'FUCHSIA CITY GYM', floor: '1F', level: 1 },
  { map: 'SaffronGym', constName: 'SAFFRON_GYM', roomId: 'saffron_gym', complex: 'saffron_gym', title: 'SAFFRON CITY GYM', floor: '1F', level: 1 },
  { map: 'CinnabarGym', constName: 'CINNABAR_GYM', roomId: 'cinnabar_gym', complex: 'cinnabar_gym', title: 'CINNABAR ISLAND GYM', floor: '1F', level: 1 },
  { map: 'ViridianGym', constName: 'VIRIDIAN_GYM', roomId: 'viridian_gym', complex: 'viridian_gym', title: 'VIRIDIAN CITY GYM', floor: '1F', level: 1 },
  { map: 'FightingDojo', constName: 'FIGHTING_DOJO', roomId: 'fighting_dojo', complex: 'fighting_dojo', title: 'SAFFRON FIGHTING DOJO', floor: '1F', level: 1 },

  // 4. Indigo Plateau + Elite Four + Champion + Hall of Fame
  { map: 'IndigoPlateauLobby', constName: 'INDIGO_PLATEAU_LOBBY', roomId: 'indigo_lobby', complex: 'indigo_league', title: 'INDIGO PLATEAU LOBBY', floor: 'Lobby', level: 0 },
  { map: 'LoreleisRoom', constName: 'LORELEIS_ROOM', roomId: 'indigo_league', complex: 'indigo_league', title: "INDIGO LEAGUE · LORELEI'S ROOM", floor: 'E4-1', level: 1 },
  { map: 'BrunosRoom', constName: 'BRUNOS_ROOM', roomId: 'brunos_room', complex: 'indigo_league', title: "INDIGO LEAGUE · BRUNO'S ROOM", floor: 'E4-2', level: 2 },
  { map: 'AgathasRoom', constName: 'AGATHAS_ROOM', roomId: 'agathas_room', complex: 'indigo_league', title: "INDIGO LEAGUE · AGATHA'S ROOM", floor: 'E4-3', level: 3 },
  { map: 'LancesRoom', constName: 'LANCES_ROOM', roomId: 'lances_room', complex: 'indigo_league', title: "INDIGO LEAGUE · LANCE'S ROOM", floor: 'E4-4', level: 4 },
  { map: 'ChampionsRoom', constName: 'CHAMPIONS_ROOM', roomId: 'champions_room', complex: 'indigo_league', title: 'INDIGO LEAGUE · CHAMPION CHAMBER', floor: 'Champ', level: 5 },
  { map: 'HallOfFame', constName: 'HALL_OF_FAME', roomId: 'hall_of_fame', complex: 'indigo_league', title: 'INDIGO LEAGUE · HALL OF FAME', floor: 'HoF', level: 6 },

  // 5a. Pewter Museum (2 floors)
  { map: 'Museum1F', constName: 'MUSEUM_1F', roomId: 'pewter_museum', complex: 'pewter_museum', title: 'PEWTER MUSEUM OF SCIENCE · 1F', floor: '1F', level: 1 },
  { map: 'Museum2F', constName: 'MUSEUM_2F', roomId: 'pewter_museum_2f', complex: 'pewter_museum', title: 'PEWTER MUSEUM OF SCIENCE · 2F', floor: '2F', level: 2 },

  // 5b. Celadon Dept. Store (7 maps)
  { map: 'CeladonMart1F', constName: 'CELADON_MART_1F', roomId: 'celadon_dept', complex: 'celadon_dept', title: 'CELADON DEPT. STORE · 1F', floor: '1F', level: 1 },
  { map: 'CeladonMart2F', constName: 'CELADON_MART_2F', roomId: 'celadon_dept_2f', complex: 'celadon_dept', title: 'CELADON DEPT. STORE · 2F', floor: '2F', level: 2 },
  { map: 'CeladonMart3F', constName: 'CELADON_MART_3F', roomId: 'celadon_dept_3f', complex: 'celadon_dept', title: 'CELADON DEPT. STORE · 3F', floor: '3F', level: 3 },
  { map: 'CeladonMart4F', constName: 'CELADON_MART_4F', roomId: 'celadon_dept_4f', complex: 'celadon_dept', title: 'CELADON DEPT. STORE · 4F', floor: '4F', level: 4 },
  { map: 'CeladonMart5F', constName: 'CELADON_MART_5F', roomId: 'celadon_dept_5f', complex: 'celadon_dept', title: 'CELADON DEPT. STORE · 5F', floor: '5F', level: 5 },
  { map: 'CeladonMartRoof', constName: 'CELADON_MART_ROOF', roomId: 'celadon_dept_roof', complex: 'celadon_dept', title: 'CELADON DEPT. STORE · ROOFTOP', floor: 'Roof', level: 6 },
  { map: 'CeladonMartElevator', constName: 'CELADON_MART_ELEVATOR', roomId: 'celadon_dept_elevator', complex: 'celadon_dept', title: 'CELADON DEPT. STORE · ELEVATOR', floor: 'Elev', level: 0 },

  // 5c. Celadon Mansion (5 maps)
  { map: 'CeladonMansion1F', constName: 'CELADON_MANSION_1F', roomId: 'celadon_mansion', complex: 'celadon_mansion', title: 'CELADON CONDOMINIUMS · 1F', floor: '1F', level: 1 },
  { map: 'CeladonMansion2F', constName: 'CELADON_MANSION_2F', roomId: 'celadon_mansion_2f', complex: 'celadon_mansion', title: 'CELADON CONDOMINIUMS · 2F', floor: '2F', level: 2 },
  { map: 'CeladonMansion3F', constName: 'CELADON_MANSION_3F', roomId: 'celadon_mansion_3f', complex: 'celadon_mansion', title: 'CELADON CONDOMINIUMS · 3F DEV ROOM', floor: '3F', level: 3 },
  { map: 'CeladonMansionRoof', constName: 'CELADON_MANSION_ROOF', roomId: 'celadon_mansion_roof', complex: 'celadon_mansion', title: 'CELADON CONDOMINIUMS · ROOF', floor: 'Roof', level: 4 },
  { map: 'CeladonMansionRoofHouse', constName: 'CELADON_MANSION_ROOF_HOUSE', roomId: 'celadon_mansion_roof_house', complex: 'celadon_mansion', title: 'CELADON CONDOMINIUMS · ROOF PENTHOUSE', floor: 'Penthouse', level: 5 },

  // 5d. Cinnabar Lab (4 maps)
  { map: 'CinnabarLab', constName: 'CINNABAR_LAB', roomId: 'cinnabar_lab', complex: 'cinnabar_lab', title: 'CINNABAR RESEARCH LAB · LOBBY', floor: 'Lobby', level: 0 },
  { map: 'CinnabarLabTradeRoom', constName: 'CINNABAR_LAB_TRADE_ROOM', roomId: 'cinnabar_lab_trade_room', complex: 'cinnabar_lab', title: 'CINNABAR LAB · MEETING ROOM', floor: 'Room 1', level: 1 },
  { map: 'CinnabarLabMetronomeRoom', constName: 'CINNABAR_LAB_METRONOME_ROOM', roomId: 'cinnabar_lab_metronome_room', complex: 'cinnabar_lab', title: 'CINNABAR LAB · R&D ROOM', floor: 'Room 2', level: 1 },
  { map: 'CinnabarLabFossilRoom', constName: 'CINNABAR_LAB_FOSSIL_ROOM', roomId: 'cinnabar_lab_fossil_room', complex: 'cinnabar_lab', title: 'CINNABAR LAB · FOSSIL TESTING ROOM', floor: 'Room 3', level: 1 },

  // 6. Unique Houses & Services
  { map: 'BikeShop', constName: 'BIKE_SHOP', roomId: 'bike_shop', complex: 'bike_shop', title: 'CERULEAN · MIRACLE CYCLE', floor: '1F', level: 1 },
  { map: 'PokemonFanClub', constName: 'POKEMON_FAN_CLUB', roomId: 'vermilion_fan_club', complex: 'vermilion_fan_club', title: 'VERMILION · COPOLLAMON FAN CLUB', floor: '1F', level: 1 },
  { map: 'Route16FlyHouse', constName: 'ROUTE_16_FLY_HOUSE', roomId: 'route16_fly_house', complex: 'route16_fly_house', title: 'ROUTE 16 · SECRET HOUSE', floor: '1F', level: 1 },
  { map: 'Route2TradeHouse', constName: 'ROUTE_2_TRADE_HOUSE', roomId: 'route2_aide_house', complex: 'route2_aide_house', title: 'ROUTE 2 · AIDE HOUSE', floor: '1F', level: 1 },
  { map: 'Daycare', constName: 'DAYCARE', roomId: 'route5_daycare', complex: 'route5_daycare', title: 'ROUTE 5 · COPOLLAMON DAYCARE', floor: '1F', level: 1 },
  { map: 'WardensHouse', constName: 'WARDENS_HOUSE', roomId: 'warden_house', complex: 'warden_house', title: "FUCHSIA · SAFARI WARDEN'S HOUSE", floor: '1F', level: 1 },
  { map: 'SafariZoneSecretHouse', constName: 'SAFARI_ZONE_SECRET_HOUSE', roomId: 'safari_secret_house', complex: 'safari_secret_house', title: 'SAFARI ZONE · SECRET HOUSE', floor: '1F', level: 1 },
  { map: 'BillsHouse', constName: 'BILLS_HOUSE', roomId: 'bills_cottage', complex: 'bills_cottage', title: "ROUTE 25 · BILL'S SEA COTTAGE", floor: '1F', level: 1 },
  { map: 'MrFujisHouse', constName: 'MR_FUJIS_HOUSE', roomId: 'fuji_house', complex: 'fuji_house', title: "LAVENDER · MR. FUJI'S HOUSE", floor: '1F', level: 1 },
  { map: 'CeruleanTrashedHouse', constName: 'CERULEAN_TRASHED_HOUSE', roomId: 'cerulean_trashed_house', complex: 'cerulean_trashed_house', title: 'CERULEAN · BURGLED HOUSE', floor: '1F', level: 1 },
];

const CONST_TO_SPEC = new Map(INTERIOR_SPECS.map((s) => [s.constName, s]));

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
    FOREST_GATE: extract(['ForestGate_Coll']),
    MUSEUM: extract(['Museum_Coll']),
    GATE: extract(['Gate_Coll']),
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
  // Parse explicit warp_tiles lines + fallthroughs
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
    MUSEUM: new Set([0x3b, 0x1a, 0x1c]),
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
    MUSEUM: extract('TilesetMuseumDoorTileIDs'),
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
      if (s10 === 0x14) return INTERIOR_TILES.DOOR;
      if (s10 === 0x1a) return INTERIOR_TILES.STAIR_DOWN;
      if (s10 === 0x1c) return INTERIOR_TILES.STAIR_UP;
      return INTERIOR_TILES.FLOOR;
    }
    if (s10 === 0x30 || s10 === 0x32) return INTERIOR_TILES.SHELF;
    if (s10 === 0x36 || s10 === 0x38 || s10 === 0x3a || s10 === 0x3c) return INTERIOR_TILES.TABLE;
    if (s10 === 0x08 || s10 === 0x18 || s10 === 0x16 || s10 === 0x1e || s10 === 0x20 || s10 === 0x26 || s10 === 0x27 || s10 === 0x3d || s10 === 0x3f || s10 === 0x12) {
      return INTERIOR_TILES.PROP;
    }
    return INTERIOR_TILES.WALL;
  }

  if (tileset === 'HOUSE') {
    if (walk) {
      if (s10 === 0x14 || s10 === 0x54) return INTERIOR_TILES.DOOR;
      if (s10 === 0x37 || s10 === 0x44 || s10 === 0x28) return INTERIOR_TILES.PATH;
      return INTERIOR_TILES.FLOOR;
    }
    if (s10 === 0x0e || s10 === 0x1e) return INTERIOR_TILES.SHELF;
    if (s10 === 0x2f || s10 === 0x36 || s10 === 0x3a || s10 === 0x3c || s10 === 0x46) return INTERIOR_TILES.TABLE;
    if (s10 === 0x08 || s10 === 0x18 || s10 === 0x0c || s10 === 0x35 || s10 === 0x3d || s10 === 0x3f || s10 === 0x52) {
      return INTERIOR_TILES.PROP;
    }
    return INTERIOR_TILES.WALL;
  }

  if (tileset === 'POKECENTER' || tileset === 'MART') {
    if (walk) {
      if (s10 === 0x1c || s10 === 0x5e || s10 === 0x1a) return INTERIOR_TILES.DOOR;
      if (s10 === 0x3c) return INTERIOR_TILES.PATH;
      return INTERIOR_TILES.FLOOR;
    }
    if (s10 === 0x00 && mapName === 'IndigoPlateauLobby') return INTERIOR_TILES.VOID;
    if (s10 === 0x18 || s10 === 0x19 || s10 === 0x1e || s10 === 0x14) return INTERIOR_TILES.COUNTER;
    if (s10 === 0x50 || s10 === 0x51 || s10 === 0x54 || s10 === 0x55) return INTERIOR_TILES.SHELF;
    if (s10 === 0x34 || s10 === 0x3c || s10 === 0x2a) return INTERIOR_TILES.TABLE;
    if (s10 === 0x48 || s10 === 0x4b || s10 === 0x13 || s10 === 0x52 || s10 === 0x30 || s10 === 0x32) {
      return INTERIOR_TILES.PROP;
    }
    return INTERIOR_TILES.WALL;
  }

  if (tileset === 'LOBBY') {
    if (walk) {
      if (s10 === 0x14 || s10 === 0x38) return INTERIOR_TILES.DOOR;
      if (s10 === 0x1a || s10 === 0x1c) return INTERIOR_TILES.STAIR_UP;
      if (s10 === 0x17) return INTERIOR_TILES.PATH;
      return INTERIOR_TILES.FLOOR;
    }
    if (s10 === 0x4f) return INTERIOR_TILES.VOID;
    if (s10 === 0x15) return INTERIOR_TILES.COUNTER;
    if (s10 === 0x36) return mapName === 'GameCorner' ? INTERIOR_TILES.PROP : INTERIOR_TILES.COUNTER;
    if (s10 === 0x37 || s10 === 0x55 || s10 === 0x57 || s10 === 0x34 || s10 === 0x1e) return INTERIOR_TILES.TABLE;
    if (s10 === 0x3a || s10 === 0x3c || s10 === 0x50 || s10 === 0x52 || s10 === 0x22) return INTERIOR_TILES.SHELF;
    if (s10 === 0x32) return mapName === 'CeladonMartRoof' ? INTERIOR_TILES.PROP : INTERIOR_TILES.SHELF;
    if (s10 === 0x0a || s10 === 0x12 || s10 === 0x16 || s10 === 0x30 || s10 === 0x3f || s10 === 0x4b || s10 === 0x4d) {
      return INTERIOR_TILES.PROP;
    }
    return INTERIOR_TILES.WALL;
  }

  if (tileset === 'DOJO' || tileset === 'GYM') {
    if (walk) {
      if (s10 === 0x16 || s10 === 0x4a) return INTERIOR_TILES.DOOR;
      if (s10 === 0x3f) return INTERIOR_TILES.SPIN_STOP;
      if (s10 === 0x3c || s10 === 0x4c || s10 === 0x4d) return INTERIOR_TILES.PATH;
      if (s10 === 0x03 || s10 === 0x2b) return INTERIOR_TILES.PATH;
      return INTERIOR_TILES.FLOOR;
    }
    if (s10 === 0x0f) return INTERIOR_TILES.VOID;
    if (s10 === 0x14 && waterTilesets.has(tileset)) return INTERIOR_TILES.WATER;
    if (s10 === 0x1f) return INTERIOR_TILES.INVISIBLE_WALL;
    if (s10 === 0x1b) return INTERIOR_TILES.TRASH_CAN;
    if (s10 === 0x50) return INTERIOR_TILES.CUT_BUSH;
    if (s10 === 0x3a) return INTERIOR_TILES.COUNTER;
    if (s10 === 0x0d || s10 === 0x1d) return INTERIOR_TILES.TABLE;
    if (s10 === 0x36 || s10 === 0x55 || s10 === 0x4e || s10 === 0x39) return INTERIOR_TILES.SHELF;
    if (s10 === 0x12 || s10 === 0x32 || s10 === 0x30 || s10 === 0x52 || s10 === 0x2e) return INTERIOR_TILES.PROP;
    return INTERIOR_TILES.WALL;
  }

  if (tileset === 'FACILITY') {
    if (walk) {
      if (s10 === 0x20) return INTERIOR_TILES.WARP_PAD;
      if (s10 === 0x42 || s10 === 0x52) return INTERIOR_TILES.DOOR;
      return INTERIOR_TILES.FLOOR;
    }
    if (s10 === 0x27 || s10 === 0x3d || s10 === 0x0d || s10 === 0x4c) return INTERIOR_TILES.PROP;
    return INTERIOR_TILES.WALL;
  }

  if (tileset === 'CEMETERY') {
    if (walk) return INTERIOR_TILES.FLOOR;
    if (s10 === 0x15 || s10 === 0x27 || s10 === 0x3d) return INTERIOR_TILES.PROP;
    return INTERIOR_TILES.WALL;
  }

  if (tileset === 'MUSEUM') {
    if (walk) {
      if (s10 === 0x14) return INTERIOR_TILES.DOOR;
      if (s10 === 0x1a || s10 === 0x1c) return INTERIOR_TILES.STAIR_UP;
      if (s10 === 0x12) return INTERIOR_TILES.PATH;
      return INTERIOR_TILES.FLOOR;
    }
    if (s10 === 0x17) return INTERIOR_TILES.COUNTER;
    if (s10 === 0x30 || s10 === 0x32 || s10 === 0x47 || s10 === 0x3a || s10 === 0x2e) return INTERIOR_TILES.TABLE;
    if (s10 === 0x15 || s10 === 0x35 || s10 === 0x50 || s10 === 0x52 || s10 === 0x54 || s10 === 0x5c) {
      return INTERIOR_TILES.PROP;
    }
    return INTERIOR_TILES.WALL;
  }

  if (tileset === 'MANSION') {
    if (walk) {
      if (s10 === 0x14 || s10 === 0x53) return INTERIOR_TILES.DOOR;
      if (s10 === 0x1a || s10 === 0x1c) return INTERIOR_TILES.STAIR_UP;
      if (s10 === 0x12 || s10 === 0x05) return INTERIOR_TILES.PATH;
      return INTERIOR_TILES.FLOOR;
    }
    if (s10 === 0x08 || s10 === 0x18 || s10 === 0x22 || s10 === 0x32 || s10 === 0x36 || s10 === 0x37 || s10 === 0x3a || s10 === 0x3c) {
      return INTERIOR_TILES.TABLE;
    }
    if (s10 === 0x16 || s10 === 0x40 || s10 === 0x42 || s10 === 0x3d || s10 === 0x3f) return INTERIOR_TILES.PROP;
    return INTERIOR_TILES.WALL;
  }

  if (tileset === 'LAB') {
    if (walk) {
      if (s10 === 0x37 || s10 === 0x34) return INTERIOR_TILES.DOOR;
      if (s10 === 0x16 || s10 === 0x1e || s10 === 0x0c) return INTERIOR_TILES.PATH;
      return INTERIOR_TILES.FLOOR;
    }
    if (s10 === 0x50 || s10 === 0x51 || s10 === 0x53 || s10 === 0x3a) return INTERIOR_TILES.TABLE;
    if (s10 === 0x43 || s10 === 0x47 || s10 === 0x49 || s10 === 0x55 || s10 === 0x56 || s10 === 0x5a || s10 === 0x5b) {
      return INTERIOR_TILES.SHELF;
    }
    if (s10 === 0x12 || s10 === 0x14 || s10 === 0x2a || s10 === 0x1a || s10 === 0x1b || s10 === 0x1c || s10 === 0x0a) {
      return INTERIOR_TILES.PROP;
    }
    return INTERIOR_TILES.WALL;
  }

  if (tileset === 'CLUB') {
    if (walk) {
      if (s10 === 0x1a) return INTERIOR_TILES.DOOR;
      return INTERIOR_TILES.FLOOR;
    }
    if (s10 === 0x07 || s10 === 0x17) return INTERIOR_TILES.COUNTER;
    if (s10 === 0x1e || s10 === 0x1c || s10 === 0x15) return INTERIOR_TILES.PROP;
    if (s10 === 0x09 || s10 === 0x1b) return INTERIOR_TILES.SHELF;
    return INTERIOR_TILES.WALL;
  }

  if (tileset === 'INTERIOR') {
    if (walk) {
      if (s10 === 0x47) return INTERIOR_TILES.DOOR;
      if (s10 === 0x3b) return INTERIOR_TILES.PATH;
      return INTERIOR_TILES.FLOOR;
    }
    if (s10 === 0x40 || s10 === 0x4d || s10 === 0x4f || s10 === 0x51 || s10 === 0x5c || s10 === 0x12) {
      return INTERIOR_TILES.TABLE;
    }
    if (s10 === 0x1b || s10 === 0x1d || s10 === 0x01 || s10 === 0x48) return INTERIOR_TILES.PROP;
    return INTERIOR_TILES.WALL;
  }

  if (walk) {
    if (doorTiles?.has(s10) || warpTiles?.has(s10)) return INTERIOR_TILES.DOOR;
    return INTERIOR_TILES.FLOOR;
  }
  return INTERIOR_TILES.WALL;
}

function parseSpinners(mapName) {
  const scriptPath = path.join(CACHE_DIR, `scripts/${mapName}.asm`);
  if (!fs.existsSync(scriptPath)) return [];
  const txt = fs.readFileSync(scriptPath, 'utf8');
  const routines = {};
  const lines = txt.split('\n');
  let curLabel = null;
  let dirs = [];
  for (const raw of lines) {
    const line = raw.split(';')[0].trim();
    const lm = line.match(/^([A-Za-z0-9_.]+):/);
    if (lm) {
      if (curLabel && dirs.length) routines[curLabel] = dirs;
      curLabel = lm[1];
      dirs = [];
      continue;
    }
    const dm = line.match(/^db\s+PAD_(UP|DOWN|LEFT|RIGHT)\s*,\s*(\d+)/);
    if (dm && curLabel) {
      dirs.push({ dir: dm[1], count: +dm[2] });
    }
  }
  if (curLabel && dirs.length) routines[curLabel] = dirs;

  const out = [];
  for (const m of txt.matchAll(/map_coord_movement\s+(\d+),\s*(\d+),\s*([A-Za-z0-9_]+)/g)) {
    const seq = routines[m[3]];
    if (!seq || seq.length === 0) continue;
    const firstStep = seq[seq.length - 1];
    out.push({ x: +m[1], y: +m[2], dir: firstStep.dir, count: firstStep.count });
  }
  return out;
}

function parseCinnabarQuizGates() {
  const quizPath = path.join(CACHE_DIR, 'engine/events/hidden_events/cinnabar_gym_quiz.asm');
  if (!fs.existsSync(quizPath)) return [];
  const txt = fs.readFileSync(quizPath, 'utf8');
  const gates = [];
  for (const m of txt.matchAll(/gym_gate_coord\s+(\d+),\s*(\d+),\s*(HORIZONTAL_GATE_BLOCK|VERTICAL_GATE_BLOCK)/g)) {
    gates.push({
      gateIndex: gates.length + 1,
      bx: +m[1],
      by: +m[2],
      blockId: m[3] === 'HORIZONTAL_GATE_BLOCK' ? 0x54 : 0x5f,
      orientation: m[3] === 'HORIZONTAL_GATE_BLOCK' ? 'horizontal' : 'vertical',
    });
  }
  return gates;
}

function resolveExternalDoorId(spec, warp, warpIdx) {
  const dest = warp.destMap;
  if (dest === 'ROCKET_HIDEOUT_B1F') {
    return {
      warpTo: 'rocket_hideout',
      spawnKey: `warp_${Math.max(0, warp.destWarpNum - 1)}`,
      kind: 'stairs',
    };
  }
  if (spec.roomId === 'cerulean_trashed_house') {
    return warpIdx === 2 ? 'cerulean_trashed_back' : 'cerulean_trashed_house';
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
    [INTERIOR_TILES.COUNTER]: 'counter',
    [INTERIOR_TILES.TABLE]: 'table',
    [INTERIOR_TILES.SHELF]: 'shelf',
    [INTERIOR_TILES.INVISIBLE_WALL]: 'invisible_wall',
    [INTERIOR_TILES.CUT_BUSH]: 'cut_bush',
    [INTERIOR_TILES.TRASH_CAN]: 'trash_can',
    [INTERIOR_TILES.QUIZ_GATE]: 'quiz_gate',
    [INTERIOR_TILES.HIDDEN_STAIRS]: 'hidden_stairs',
    [INTERIOR_TILES.HEAL_PAD]: 'heal_pad',
    [INTERIOR_TILES.PROP]: 'prop',
    [INTERIOR_TILES.GATE_A]: 'lock_door',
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
    'gfx/tilesets.asm',
    'engine/events/hidden_events/cinnabar_gym_quiz.asm',
    ...[...new Set(Object.values(TILESET_TO_BST))].map((b) => `gfx/blocksets/${b}.bst`),
    ...INTERIOR_SPECS.flatMap((s) => [
      `data/maps/headers/${s.map}.asm`,
      `data/maps/objects/${s.map}.asm`,
      `maps/${s.map}.blk`,
    ]),
  ];
  await Promise.all(required.map((r) => ensureFile(r)));
  await Promise.all(INTERIOR_SPECS.map((s) => ensureFile(`scripts/${s.map}.asm`, true)));

  const dims = parseMapConstants();
  const collSets = parseCollisionSets();
  const warpTileSets = parseWarpTileSets();
  const doorTileSets = parseDoorTileSets();
  const waterTilesets = parseWaterTilesets();
  const cinnabarGates = parseCinnabarQuizGates();

  const rooms = {};

  for (const spec of INTERIOR_SPECS) {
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

    // Apply Pokecenter / Indigo Lobby Nurse Joy healing pad in front of healing counter
    if (spec.map === 'ViridianPokecenter') {
      grid[3 * w + 3] = INTERIOR_TILES.HEAL_PAD;
    } else if (spec.map === 'IndigoPlateauLobby') {
      grid[7 * w + 7] = INTERIOR_TILES.HEAL_PAD;
    }

    // Apply Viridian Gym exact arrow spinner tiles
    const spinners = parseSpinners(spec.map);
    for (const sp of spinners) {
      if (sp.x >= 0 && sp.x < w && sp.y >= 0 && sp.y < h) {
        const tCode = INTERIOR_TILES[`SPIN_${sp.dir}`];
        if (tCode) grid[sp.y * w + sp.x] = tCode;
      }
    }

    // Apply Vermilion Gym electric lock door at block (bx=2, by=2) -> tiles (4,4),(5,4)
    if (spec.map === 'VermilionGym') {
      grid[4 * w + 4] = INTERIOR_TILES.GATE_A;
      grid[4 * w + 5] = INTERIOR_TILES.GATE_A;
    }

    // Apply LancesRoom initial open entrance blocks ($31 at bx=2,by=6; $32 at bx=3,by=6)
    if (spec.map === 'LancesRoom') {
      const openOps = [
        { bx: 2, by: 6, blockId: 0x31 },
        { bx: 3, by: 6, blockId: 0x32 },
      ];
      for (const op of openOps) {
        for (let sy = 0; sy < 2; sy++) {
          for (let sx = 0; sx < 2; sx++) {
            const gx = op.bx * 2 + sx;
            const gy = op.by * 2 + sy;
            const { s10 } = getBlockSubtile(op.blockId, sx, sy);
            grid[gy * w + gx] = classifyTile(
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

    // Apply Cinnabar Gym exact quiz gate blocks
    if (spec.map === 'CinnabarGym') {
      for (const gate of cinnabarGates) {
        for (let sy = 0; sy < 2; sy++) {
          for (let sx = 0; sx < 2; sx++) {
            const gx = gate.bx * 2 + sx;
            const gy = gate.by * 2 + sy;
            if (gx >= w || gy >= h) continue;
            const { s10 } = getBlockSubtile(gate.blockId, sx, sy);
            if (!collSet.has(s10)) {
              grid[gy * w + gx] = INTERIOR_TILES.QUIZ_GATE;
            }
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

    const teleports = [];
    const warps = rawWarps.map((rw) => {
      const clampedX = Math.max(0, Math.min(w - 1, rw.x));
      const clampedY = Math.max(0, Math.min(h - 1, rw.y));
      const baseTile = grid[clampedY * w + clampedX];
      const destSpec = CONST_TO_SPEC.get(rw.destMap);

      // Game Corner hidden poster stairs at (17, 4) -> Rocket Hideout B1F
      if (spec.map === 'GameCorner' && rw.destMap === 'ROCKET_HIDEOUT_B1F') {
        grid[clampedY * w + clampedX] = INTERIOR_TILES.HIDDEN_STAIRS;
      } else if (destSpec) {
        if (spec.roomId.includes('elevator') || destSpec.roomId.includes('elevator')) {
          if (WALKABLE_SET.has(baseTile)) grid[clampedY * w + clampedX] = INTERIOR_TILES.DOOR;
        } else if (destSpec.roomId === spec.roomId && baseTile === INTERIOR_TILES.WARP_PAD) {
          // Saffron Gym intra-room teleport pad
          const destIdx = Math.max(0, rw.destWarpNum - 1);
          const destRw = rawWarps[destIdx];
          if (destRw) {
            teleports.push({
              fromWarpIdx: rw.idx,
              x: clampedX,
              y: clampedY,
              toWarpIdx: destIdx,
              destX: Math.max(0, Math.min(w - 1, destRw.x)),
              destY: Math.max(0, Math.min(h - 1, destRw.y)),
            });
          }
        } else if (destSpec.complex === spec.complex && typeof spec.level === 'number' && typeof destSpec.level === 'number') {
          const isStairOrDoor =
            baseTile === INTERIOR_TILES.FLOOR ||
            baseTile === INTERIOR_TILES.PATH ||
            baseTile === INTERIOR_TILES.STAIR_UP ||
            baseTile === INTERIOR_TILES.STAIR_DOWN ||
            baseTile === INTERIOR_TILES.DOOR;
          if (isStairOrDoor) {
            // Preserve DOOR for flat-floor connectors (E4 doors, CinnabarLab doorways, CeladonMansionRoofHouse door)
            const isFlatDoor =
              spec.complex === 'indigo_league' ||
              spec.complex === 'cinnabar_lab' ||
              (spec.map === 'CeladonMansionRoof' && rw.idx === 2) ||
              (spec.map === 'CeladonMansionRoofHouse');
            if (isFlatDoor) {
              grid[clampedY * w + clampedX] = INTERIOR_TILES.DOOR;
            } else {
              grid[clampedY * w + clampedX] =
                destSpec.level > spec.level ? INTERIOR_TILES.STAIR_UP : INTERIOR_TILES.STAIR_DOWN;
            }
          } else if (!WALKABLE_SET.has(baseTile)) {
            grid[clampedY * w + clampedX] = INTERIOR_TILES.DOOR;
          }
        } else if (!WALKABLE_SET.has(baseTile)) {
          grid[clampedY * w + clampedX] = INTERIOR_TILES.DOOR;
        }
      } else if (!WALKABLE_SET.has(baseTile)) {
        grid[clampedY * w + clampedX] = INTERIOR_TILES.DOOR;
      }

      if (destSpec) {
        const isElevator = destSpec.roomId.includes('elevator') || spec.roomId.includes('elevator');
        const isPad = baseTile === INTERIOR_TILES.WARP_PAD;
        const isFlatDoor =
          spec.complex === 'indigo_league' ||
          spec.complex === 'cinnabar_lab' ||
          (spec.map === 'CeladonMansionRoof' && rw.idx === 2) ||
          spec.map === 'CeladonMansionRoofHouse';
        return {
          idx: rw.idx,
          x: clampedX,
          y: clampedY,
          warpTo: destSpec.roomId,
          spawnKey: `warp_${Math.max(0, rw.destWarpNum - 1)}`,
          kind: isElevator ? 'elevator' : isPad ? 'pad' : isFlatDoor ? 'door' : 'stairs',
          isElevatorTrigger: isElevator,
        };
      }

      const ext = resolveExternalDoorId(spec, rw, rw.idx);
      if (typeof ext === 'object') {
        return {
          idx: rw.idx,
          x: clampedX,
          y: clampedY,
          ...ext,
          kind: ext.kind || 'exit',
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
      if (wp.kind === 'exit') {
        if (sy === h - 1 && sy - 1 >= 0 && WALKABLE_SET.has(grid[(sy - 1) * w + sx])) sy -= 1;
        else if (sy === 0 && sy + 1 < h && WALKABLE_SET.has(grid[(sy + 1) * w + sx])) sy += 1;
        else if (sx === 0 && sx + 1 < w && WALKABLE_SET.has(grid[sy * w + (sx + 1)])) sx += 1;
        else if (sx === w - 1 && sx - 1 >= 0 && WALKABLE_SET.has(grid[sy * w + (sx - 1)])) sx -= 1;
      }
      const snapped = wp.kind === 'pad' ? { x: wp.x, y: wp.y } : findNearestWalkable(grid, w, h, sx, sy);
      spawns[`warp_${wp.idx}`] = { x: snapped.x, y: snapped.y, warpIdx: wp.idx };
    }

    if (spec.roomId === 'bedroom_2f') {
      spawns.default = { x: 3, y: 6, warpIdx: 0 }; // NewGameWarp in special_warps.asm
    } else if (spec.roomId === 'joe_corner') {
      spawns.default = spawns.warp_0;
      spawns.from_hideout = spawns.warp_2
        ? findNearestWalkable(grid, w, h, spawns.warp_2.x, Math.min(h - 1, spawns.warp_2.y + 1))
        : spawns.default;
    } else if (spec.roomId === 'cerulean_trashed_house') {
      spawns.default = spawns.warp_0;
      spawns.cerulean_trashed_house = spawns.warp_0;
      spawns.cerulean_trashed_back = spawns.warp_2 || spawns.default;
    } else if (spec.roomId === 'celadon_dept_elevator') {
      spawns.default = { x: 1, y: 2, warpIdx: 0 };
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
        if (mappedItem) {
          objEntry.itemId = mappedItem;
          items.push({
            id: `${spec.roomId}_item_${itemSeq++}_${mappedItem}`,
            itemId: mappedItem,
            x: ox,
            y: oy,
            textId,
          });
        }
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
      tilesB64: Buffer.from(grid).toString('base64'),
      warps,
      spawns,
      teleports,
      items,
      boulders,
      props,
      bgEvents,
      objectEvents,
    };
  }

  // BFS reachability verification across every room in every interior complex
  const complexEntries = {
    reds_house: 'house_1f',
    prof_lab: 'prof_lab',
    rival_house: 'rival_house',
    joe_center: 'joe_center',
    joe_mart: 'joe_mart',
    joe_corner: 'joe_corner',
    joe_corner_prize_room: 'joe_corner_prize_room',
    pewter_gym: 'pewter_gym',
    cerulean_gym: 'cerulean_gym',
    vermilion_gym: 'vermilion_gym',
    celadon_gym: 'celadon_gym',
    fuchsia_gym: 'fuchsia_gym',
    saffron_gym: 'saffron_gym',
    cinnabar_gym: 'cinnabar_gym',
    viridian_gym: 'viridian_gym',
    fighting_dojo: 'fighting_dojo',
    indigo_league: 'indigo_lobby',
    pewter_museum: 'pewter_museum',
    celadon_dept: 'celadon_dept',
    celadon_mansion: 'celadon_mansion',
    cinnabar_lab: 'cinnabar_lab',
    bike_shop: 'bike_shop',
    vermilion_fan_club: 'vermilion_fan_club',
    route16_fly_house: 'route16_fly_house',
    route2_aide_house: 'route2_aide_house',
    route5_daycare: 'route5_daycare',
    warden_house: 'warden_house',
    safari_secret_house: 'safari_secret_house',
    bills_cottage: 'bills_cottage',
    fuji_house: 'fuji_house',
    cerulean_trashed_house: 'cerulean_trashed_house',
  };

  for (const [comp, startRoomId] of Object.entries(complexEntries)) {
    const compRooms = Object.values(rooms).filter((r) => r.complex === comp);
    const seen = new Set([startRoomId]);
    const queue = [startRoomId];
    while (queue.length > 0) {
      const cid = queue.shift();
      const rm = rooms[cid];
      for (const wp of rm.warps) {
        if (wp.warpTo && rooms[wp.warpTo]) {
          if (!seen.has(wp.warpTo)) {
            seen.add(wp.warpTo);
            queue.push(wp.warpTo);
          }
          if (wp.warpTo === 'celadon_dept_elevator') {
            for (const f of ['celadon_dept', 'celadon_dept_2f', 'celadon_dept_3f', 'celadon_dept_4f', 'celadon_dept_5f']) {
              if (!seen.has(f)) {
                seen.add(f);
                queue.push(f);
              }
            }
          }
        }
      }
    }
    const missing = compRooms.map((r) => r.id).filter((id) => !seen.has(id));
    if (missing.length > 0) {
      throw new Error(`BFS failed for complex ${comp}: unreachable floors [${missing.join(', ')}]`);
    }
  }

  // Verify every warp target & spawn exists
  let totalWarps = 0;
  let totalTeleports = 0;
  let totalItems = 0;
  let totalBoulders = 0;
  let totalProps = 0;
  let totalBgEvents = 0;
  let totalObjectEvents = 0;
  for (const r of Object.values(rooms)) {
    totalTeleports += r.teleports.length;
    totalItems += r.items.length;
    totalBoulders += r.boulders.length;
    totalProps += r.props.length;
    totalBgEvents += r.bgEvents.length;
    totalObjectEvents += r.objectEvents.length;
    for (const wp of r.warps) {
      totalWarps++;
      if (wp.warpTo) {
        if (!rooms[wp.warpTo] && wp.warpTo !== 'rocket_hideout') {
          throw new Error(`Broken warp target ${r.id} -> ${wp.warpTo}`);
        }
        if (typeof wp.spawnKey === 'string' && wp.warpTo !== 'rocket_hideout' && !rooms[wp.warpTo].spawns[wp.spawnKey]) {
          wp.spawnKey = 'default';
        }
      }
    }
  }

  const outJs = `// AUTO-GENERATED by scripts/compile-pokered-interiors.mjs from pret/pokered raw assets.
// Do NOT edit by hand — re-run \`node scripts/compile-pokered-interiors.mjs\`.

export const INTERIOR_TILES = ${JSON.stringify(INTERIOR_TILES, null, 2)};

export const POKERED_INTERIOR_ORDER = ${JSON.stringify(INTERIOR_SPECS.map((s) => s.roomId), null, 2)};

export const POKERED_INTERIORS = ${JSON.stringify(rooms)};

const _decodedCache = new Map();

/** Decode and memoize the Uint8Array tile grid for a pokered interior room id. */
export function decodeInteriorTiles(roomId) {
  let arr = _decodedCache.get(roomId);
  if (arr) return arr;
  const spec = POKERED_INTERIORS[roomId];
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
    `[compile-pokered-interiors] Compiled ${Object.keys(rooms).length} exact Gen 1 interior maps across ${Object.keys(complexEntries).length} complexes ` +
      `(${totalWarps} warps, ${totalTeleports} teleports, ${totalItems} item balls, ${totalBoulders} boulders, ` +
      `${totalProps} props, ${totalBgEvents} bgEvents, ${totalObjectEvents} objectEvents) -> ${path.relative(ROOT, OUT_FILE)} ` +
      `(${(Buffer.byteLength(outJs) / 1024).toFixed(1)} KiB). BFS reachability: ALL PASS.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
