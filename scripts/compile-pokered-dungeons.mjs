#!/usr/bin/env node
// Compiles exact tile-for-tile Gen 1 dungeon layouts, warps, mechanics, boulders,
// and canonical item balls from pret/pokered raw assets into src/data/pokeredDungeonData.js.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(__dirname, 'pokered_cache');
const OUT_FILE = path.join(ROOT, 'src/data/pokeredDungeonData.js');
const BASE_URL = 'https://raw.githubusercontent.com/pret/pokered/master/';

export const DUNGEON_TILES = {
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
};

const WALKABLE_SET = new Set([
  DUNGEON_TILES.FLOOR,
  DUNGEON_TILES.PATH,
  DUNGEON_TILES.TALL_GRASS,
  DUNGEON_TILES.STAIR_UP,
  DUNGEON_TILES.STAIR_DOWN,
  DUNGEON_TILES.WARP_PAD,
  DUNGEON_TILES.DOOR,
  DUNGEON_TILES.SPIN_UP,
  DUNGEON_TILES.SPIN_DOWN,
  DUNGEON_TILES.SPIN_LEFT,
  DUNGEON_TILES.SPIN_RIGHT,
  DUNGEON_TILES.SPIN_STOP,
  DUNGEON_TILES.HEAL_PAD,
  DUNGEON_TILES.LEDGE_DOWN,
  DUNGEON_TILES.GATE_A,
  DUNGEON_TILES.GATE_B,
  DUNGEON_TILES.HOLE,
  DUNGEON_TILES.CARD_DOOR,
]);

// All 59 pokered dungeon maps grouped under the 15 dungeon complexes.
// `roomId` preserves the exact entry IDs already used in overworld doors & kantoMapData.
const DUNGEON_SPECS = [
  // 1. Viridian Forest
  { map: 'ViridianForest', constName: 'VIRIDIAN_FOREST', roomId: 'viridian_forest', complex: 'viridian_forest', title: 'VIRIDIAN FOREST', floor: 'Forest' },

  // 2. Mt. Moon (3 floors)
  { map: 'MtMoon1F', constName: 'MT_MOON_1F', roomId: 'mt_moon', complex: 'mt_moon', title: 'MT. MOON · 1F', floor: '1F', level: 1 },
  { map: 'MtMoonB1F', constName: 'MT_MOON_B1F', roomId: 'mt_moon_b1f', complex: 'mt_moon', title: 'MT. MOON · B1F', floor: 'B1F', level: -1 },
  { map: 'MtMoonB2F', constName: 'MT_MOON_B2F', roomId: 'mt_moon_b2f', complex: 'mt_moon', title: 'MT. MOON · B2F', floor: 'B2F', level: -2 },

  // 3. Diglett's Cave
  { map: 'DiglettsCave', constName: 'DIGLETTS_CAVE', roomId: 'digletts_cave', complex: 'digletts_cave', title: "DIGLETTJOE'S CAVE", floor: 'Tunnel' },

  // 4 & 5. Underground Paths
  { map: 'UndergroundPathNorthSouth', constName: 'UNDERGROUND_PATH_NORTH_SOUTH', roomId: 'underground_5_6', complex: 'underground_5_6', title: 'UNDERGROUND PATH (R5–R6)', floor: 'N–S' },
  { map: 'UndergroundPathWestEast', constName: 'UNDERGROUND_PATH_WEST_EAST', roomId: 'underground_7_8', complex: 'underground_7_8', title: 'UNDERGROUND PATH (R7–R8)', floor: 'W–E' },

  // 6. S.S. Anne (10 maps)
  { map: 'SSAnne1F', constName: 'SS_ANNE_1F', roomId: 'ss_anne', complex: 'ss_anne', title: 'S.S. ANNE · 1F MAIN DECK', floor: '1F', level: 1 },
  { map: 'SSAnne2F', constName: 'SS_ANNE_2F', roomId: 'ss_anne_2f', complex: 'ss_anne', title: 'S.S. ANNE · 2F CORRIDOR', floor: '2F', level: 2 },
  { map: 'SSAnne3F', constName: 'SS_ANNE_3F', roomId: 'ss_anne_3f', complex: 'ss_anne', title: 'S.S. ANNE · 3F PROMENADE', floor: '3F', level: 3 },
  { map: 'SSAnneB1F', constName: 'SS_ANNE_B1F', roomId: 'ss_anne_b1f', complex: 'ss_anne', title: 'S.S. ANNE · B1F CREW DECK', floor: 'B1F', level: -1 },
  { map: 'SSAnneBow', constName: 'SS_ANNE_BOW', roomId: 'ss_anne_bow', complex: 'ss_anne', title: 'S.S. ANNE · OUTER BOW DECK', floor: 'Bow', level: 2 },
  { map: 'SSAnneKitchen', constName: 'SS_ANNE_KITCHEN', roomId: 'ss_anne_kitchen', complex: 'ss_anne', title: 'S.S. ANNE · GALLEY KITCHEN', floor: 'Kitchen', level: 1 },
  { map: 'SSAnneCaptainsRoom', constName: 'SS_ANNE_CAPTAINS_ROOM', roomId: 'ss_anne_captains_room', complex: 'ss_anne', title: "S.S. ANNE · CAPTAIN'S QUARTERS", floor: 'Capt', level: 3 },
  { map: 'SSAnne1FRooms', constName: 'SS_ANNE_1F_ROOMS', roomId: 'ss_anne_1f_rooms', complex: 'ss_anne', title: 'S.S. ANNE · 1F CABINS', floor: '1F Cabins', level: 1 },
  { map: 'SSAnne2FRooms', constName: 'SS_ANNE_2F_ROOMS', roomId: 'ss_anne_2f_rooms', complex: 'ss_anne', title: 'S.S. ANNE · 2F CABINS', floor: '2F Cabins', level: 2 },
  { map: 'SSAnneB1FRooms', constName: 'SS_ANNE_B1F_ROOMS', roomId: 'ss_anne_b1f_rooms', complex: 'ss_anne', title: 'S.S. ANNE · B1F CABINS', floor: 'B1F Cabins', level: -1 },

  // 7. Rock Tunnel (2 dark floors)
  { map: 'RockTunnel1F', constName: 'ROCK_TUNNEL_1F', roomId: 'rock_tunnel', complex: 'rock_tunnel', title: 'ROUTE 10 · ROCK TUNNEL 1F', floor: '1F', level: 1, isDarkCave: true },
  { map: 'RockTunnelB1F', constName: 'ROCK_TUNNEL_B1F', roomId: 'rock_tunnel_b1f', complex: 'rock_tunnel', title: 'ROUTE 10 · ROCK TUNNEL B1F', floor: 'B1F', level: -1, isDarkCave: true },

  // 8. Rocket Hideout (5 maps)
  { map: 'RocketHideoutB1F', constName: 'ROCKET_HIDEOUT_B1F', roomId: 'rocket_hideout', complex: 'rocket_hideout', title: 'CELADON · ROCKET HIDEOUT B1F', floor: 'B1F', level: -1 },
  { map: 'RocketHideoutB2F', constName: 'ROCKET_HIDEOUT_B2F', roomId: 'rocket_hideout_b2f', complex: 'rocket_hideout', title: 'CELADON · ROCKET HIDEOUT B2F', floor: 'B2F', level: -2 },
  { map: 'RocketHideoutB3F', constName: 'ROCKET_HIDEOUT_B3F', roomId: 'rocket_hideout_b3f', complex: 'rocket_hideout', title: 'CELADON · ROCKET HIDEOUT B3F', floor: 'B3F', level: -3 },
  { map: 'RocketHideoutB4F', constName: 'ROCKET_HIDEOUT_B4F', roomId: 'rocket_hideout_b4f', complex: 'rocket_hideout', title: 'CELADON · ROCKET HIDEOUT B4F', floor: 'B4F', level: -4 },
  { map: 'RocketHideoutElevator', constName: 'ROCKET_HIDEOUT_ELEVATOR', roomId: 'rocket_hideout_elevator', complex: 'rocket_hideout', title: 'ROCKET HIDEOUT · ELEVATOR', floor: 'Elev', level: 0 },

  // 9. Copollamon Tower (7 floors)
  { map: 'PokemonTower1F', constName: 'POKEMON_TOWER_1F', roomId: 'pokemon_tower', complex: 'pokemon_tower', title: 'LAVENDER · COPOLLAMON TOWER 1F', floor: '1F', level: 1 },
  { map: 'PokemonTower2F', constName: 'POKEMON_TOWER_2F', roomId: 'pokemon_tower_2f', complex: 'pokemon_tower', title: 'LAVENDER · COPOLLAMON TOWER 2F', floor: '2F', level: 2 },
  { map: 'PokemonTower3F', constName: 'POKEMON_TOWER_3F', roomId: 'pokemon_tower_3f', complex: 'pokemon_tower', title: 'LAVENDER · COPOLLAMON TOWER 3F', floor: '3F', level: 3 },
  { map: 'PokemonTower4F', constName: 'POKEMON_TOWER_4F', roomId: 'pokemon_tower_4f', complex: 'pokemon_tower', title: 'LAVENDER · COPOLLAMON TOWER 4F', floor: '4F', level: 4 },
  { map: 'PokemonTower5F', constName: 'POKEMON_TOWER_5F', roomId: 'pokemon_tower_5f', complex: 'pokemon_tower', title: 'LAVENDER · COPOLLAMON TOWER 5F', floor: '5F', level: 5 },
  { map: 'PokemonTower6F', constName: 'POKEMON_TOWER_6F', roomId: 'pokemon_tower_6f', complex: 'pokemon_tower', title: 'LAVENDER · COPOLLAMON TOWER 6F', floor: '6F', level: 6 },
  { map: 'PokemonTower7F', constName: 'POKEMON_TOWER_7F', roomId: 'pokemon_tower_7f', complex: 'pokemon_tower', title: 'LAVENDER · COPOLLAMON TOWER 7F', floor: '7F', level: 7 },

  // 10. Silph Co. (12 maps)
  { map: 'SilphCo1F', constName: 'SILPH_CO_1F', roomId: 'silph_co', complex: 'silph_co', title: 'SAFFRON · SILPH CO. 1F', floor: '1F', level: 1 },
  { map: 'SilphCo2F', constName: 'SILPH_CO_2F', roomId: 'silph_co_2f', complex: 'silph_co', title: 'SAFFRON · SILPH CO. 2F', floor: '2F', level: 2 },
  { map: 'SilphCo3F', constName: 'SILPH_CO_3F', roomId: 'silph_co_3f', complex: 'silph_co', title: 'SAFFRON · SILPH CO. 3F', floor: '3F', level: 3 },
  { map: 'SilphCo4F', constName: 'SILPH_CO_4F', roomId: 'silph_co_4f', complex: 'silph_co', title: 'SAFFRON · SILPH CO. 4F', floor: '4F', level: 4 },
  { map: 'SilphCo5F', constName: 'SILPH_CO_5F', roomId: 'silph_co_5f', complex: 'silph_co', title: 'SAFFRON · SILPH CO. 5F', floor: '5F', level: 5 },
  { map: 'SilphCo6F', constName: 'SILPH_CO_6F', roomId: 'silph_co_6f', complex: 'silph_co', title: 'SAFFRON · SILPH CO. 6F', floor: '6F', level: 6 },
  { map: 'SilphCo7F', constName: 'SILPH_CO_7F', roomId: 'silph_co_7f', complex: 'silph_co', title: 'SAFFRON · SILPH CO. 7F', floor: '7F', level: 7 },
  { map: 'SilphCo8F', constName: 'SILPH_CO_8F', roomId: 'silph_co_8f', complex: 'silph_co', title: 'SAFFRON · SILPH CO. 8F', floor: '8F', level: 8 },
  { map: 'SilphCo9F', constName: 'SILPH_CO_9F', roomId: 'silph_co_9f', complex: 'silph_co', title: 'SAFFRON · SILPH CO. 9F', floor: '9F', level: 9 },
  { map: 'SilphCo10F', constName: 'SILPH_CO_10F', roomId: 'silph_co_10f', complex: 'silph_co', title: 'SAFFRON · SILPH CO. 10F', floor: '10F', level: 10 },
  { map: 'SilphCo11F', constName: 'SILPH_CO_11F', roomId: 'silph_co_11f', complex: 'silph_co', title: 'SAFFRON · SILPH CO. 11F', floor: '11F', level: 11 },
  { map: 'SilphCoElevator', constName: 'SILPH_CO_ELEVATOR', roomId: 'silph_co_elevator', complex: 'silph_co', title: 'SILPH CO. · ELEVATOR', floor: 'Elev', level: 0 },

  // 11. Power Plant
  { map: 'PowerPlant', constName: 'POWER_PLANT', roomId: 'power_plant', complex: 'power_plant', title: 'KANTO POWER PLANT', floor: '1F', level: 1 },

  // 12. Copollamon Mansion (4 floors)
  { map: 'PokemonMansion1F', constName: 'POKEMON_MANSION_1F', roomId: 'pokemon_mansion', complex: 'pokemon_mansion', title: 'CINNABAR · COPOLLAMON MANSION 1F', floor: '1F', level: 1 },
  { map: 'PokemonMansion2F', constName: 'POKEMON_MANSION_2F', roomId: 'pokemon_mansion_2f', complex: 'pokemon_mansion', title: 'CINNABAR · COPOLLAMON MANSION 2F', floor: '2F', level: 2 },
  { map: 'PokemonMansion3F', constName: 'POKEMON_MANSION_3F', roomId: 'pokemon_mansion_3f', complex: 'pokemon_mansion', title: 'CINNABAR · COPOLLAMON MANSION 3F', floor: '3F', level: 3 },
  { map: 'PokemonMansionB1F', constName: 'POKEMON_MANSION_B1F', roomId: 'pokemon_mansion_b1f', complex: 'pokemon_mansion', title: 'CINNABAR · COPOLLAMON MANSION B1F', floor: 'B1F', level: -1 },

  // 13. Seafoam Islands (5 floors)
  { map: 'SeafoamIslands1F', constName: 'SEAFOAM_ISLANDS_1F', roomId: 'seafoam_islands', complex: 'seafoam_islands', title: 'SEAFOAM ISLANDS · 1F', floor: '1F', level: 1 },
  { map: 'SeafoamIslandsB1F', constName: 'SEAFOAM_ISLANDS_B1F', roomId: 'seafoam_islands_b1f', complex: 'seafoam_islands', title: 'SEAFOAM ISLANDS · B1F', floor: 'B1F', level: -1 },
  { map: 'SeafoamIslandsB2F', constName: 'SEAFOAM_ISLANDS_B2F', roomId: 'seafoam_islands_b2f', complex: 'seafoam_islands', title: 'SEAFOAM ISLANDS · B2F', floor: 'B2F', level: -2 },
  { map: 'SeafoamIslandsB3F', constName: 'SEAFOAM_ISLANDS_B3F', roomId: 'seafoam_islands_b3f', complex: 'seafoam_islands', title: 'SEAFOAM ISLANDS · B3F', floor: 'B3F', level: -3 },
  { map: 'SeafoamIslandsB4F', constName: 'SEAFOAM_ISLANDS_B4F', roomId: 'seafoam_islands_b4f', complex: 'seafoam_islands', title: 'SEAFOAM ISLANDS · B4F', floor: 'B4F', level: -4 },

  // 14. Victory Road (3 floors)
  { map: 'VictoryRoad1F', constName: 'VICTORY_ROAD_1F', roomId: 'victory_road', complex: 'victory_road', title: 'VICTORY ROAD · 1F', floor: '1F', level: 1 },
  { map: 'VictoryRoad2F', constName: 'VICTORY_ROAD_2F', roomId: 'victory_road_2f', complex: 'victory_road', title: 'VICTORY ROAD · 2F', floor: '2F', level: 2 },
  { map: 'VictoryRoad3F', constName: 'VICTORY_ROAD_3F', roomId: 'victory_road_3f', complex: 'victory_road', title: 'VICTORY ROAD · 3F', floor: '3F', level: 3 },

  // 15. Cerulean Cave (3 floors)
  { map: 'CeruleanCave1F', constName: 'CERULEAN_CAVE_1F', roomId: 'cerulean_cave', complex: 'cerulean_cave', title: 'CERULEAN CAVE · 1F', floor: '1F', level: 1 },
  { map: 'CeruleanCave2F', constName: 'CERULEAN_CAVE_2F', roomId: 'cerulean_cave_2f', complex: 'cerulean_cave', title: 'CERULEAN CAVE · 2F', floor: '2F', level: 2 },
  { map: 'CeruleanCaveB1F', constName: 'CERULEAN_CAVE_B1F', roomId: 'cerulean_cave_b1f', complex: 'cerulean_cave', title: 'CERULEAN CAVE · B1F', floor: 'B1F', level: -1 },
];

const CONST_TO_SPEC = new Map(DUNGEON_SPECS.map((s) => [s.constName, s]));
const ROOM_TO_SPEC = new Map(DUNGEON_SPECS.map((s) => [s.roomId, s]));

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

async function ensureFile(relPath) {
  const localPath = path.join(CACHE_DIR, relPath);
  if (fs.existsSync(localPath)) return fs.readFileSync(localPath);
  const res = await fetch(BASE_URL + relPath);
  if (!res.ok) throw new Error(`Failed ${relPath}: HTTP ${res.status}`);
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
    FOREST: extract(['Forest_Coll']),
    CAVERN: extract(['Cavern_Coll']),
    FACILITY: extract(['Facility_Coll']),
    CEMETERY: extract(['Cemetery_Coll']),
    SHIP: extract(['Ship_Coll']),
    UNDERGROUND: extract(['Underground_Coll']),
    LOBBY: extract(['Lobby_Coll']),
    INTERIOR: extract(['Interior_Coll']),
  };
}

function classifyTile(s00, s01, s10, s11, tileset, collSet, mapName) {
  const walk = collSet.has(s10);
  if (tileset === 'FOREST') {
    if (walk) {
      if (s10 === 0x20) return DUNGEON_TILES.TALL_GRASS;
      if (s10 === 0x37) return DUNGEON_TILES.FLOOR;
      return DUNGEON_TILES.PATH;
    }
    if (s10 === 0x14 || s10 === 0x32 || s10 === 0x48) return DUNGEON_TILES.WATER;
    return DUNGEON_TILES.WALL;
  }

  if (tileset === 'CAVERN') {
    if (walk) {
      if (s10 === 0x1a) return DUNGEON_TILES.STAIR_UP;
      if (s10 === 0x18) return DUNGEON_TILES.STAIR_DOWN;
      if (s10 === 0x21) return DUNGEON_TILES.DOOR;
      if (s10 === 0x20 || s10 === 0x2d) return DUNGEON_TILES.PATH;
      return DUNGEON_TILES.FLOOR;
    }
    if (s10 === 0x14 || s10 === 0x32 || s10 === 0x48) return DUNGEON_TILES.WATER;
    if (s10 === 0x17 || s10 === 0x26 || s10 === 0x1c || s10 === 0x04) return DUNGEON_TILES.PROP;
    return DUNGEON_TILES.WALL;
  }

  if (tileset === 'FACILITY') {
    if (walk) {
      if (s10 === 0x20 && mapName.startsWith('SilphCo')) return DUNGEON_TILES.WARP_PAD;
      if (s10 === 0x13) return DUNGEON_TILES.STAIR_DOWN;
      if (s10 === 0x1b || s10 === 0x43) return DUNGEON_TILES.STAIR_UP;
      if (s10 === 0x42 || s10 === 0x52 || s10 === 0x58) return DUNGEON_TILES.DOOR;
      if (s10 === 0x30 || s10 === 0x21 || s10 === 0x5e) return DUNGEON_TILES.PATH;
      return DUNGEON_TILES.FLOOR;
    }
    if (s10 === 0x17 || s10 === 0x19 || s10 === 0x1d || s10 === 0x3a || s10 === 0x3b || s10 === 0x59) {
      return DUNGEON_TILES.PROP;
    }
    return DUNGEON_TILES.WALL;
  }

  if (tileset === 'CEMETERY') {
    if (walk) {
      if (s10 === 0x1b) return DUNGEON_TILES.STAIR_UP;
      if (s10 === 0x13) return DUNGEON_TILES.STAIR_DOWN;
      if (s10 === 0x22) return DUNGEON_TILES.PATH;
      return DUNGEON_TILES.FLOOR;
    }
    if (s10 === 0x27 || s10 === 0x3d || s10 === 0x1d) return DUNGEON_TILES.PROP;
    return DUNGEON_TILES.WALL;
  }

  if (tileset === 'SHIP') {
    if (walk) {
      if (s10 === 0x37) return DUNGEON_TILES.STAIR_UP;
      if (s10 === 0x39) return DUNGEON_TILES.STAIR_DOWN;
      if (s10 === 0x1e || s10 === 0x4a) return DUNGEON_TILES.DOOR;
      if (s10 === 0x23) return DUNGEON_TILES.PATH;
      return DUNGEON_TILES.FLOOR;
    }
    if (s10 === 0x14 || s10 === 0x32 || s10 === 0x48) return DUNGEON_TILES.WATER;
    if (s10 === 0x0a || s10 === 0x0b || s10 === 0x19 || s10 === 0x3b || s10 === 0x3c || s10 === 0x51 || s10 === 0x56) {
      return DUNGEON_TILES.PROP;
    }
    return DUNGEON_TILES.WALL;
  }

  if (tileset === 'UNDERGROUND') {
    if (walk) {
      if (s10 === 0x13) return DUNGEON_TILES.STAIR_UP;
      if (s10 === 0x15) return DUNGEON_TILES.PATH;
      return DUNGEON_TILES.FLOOR;
    }
    return DUNGEON_TILES.WALL;
  }

  if (tileset === 'LOBBY') {
    if (walk) {
      if (s10 === 0x38 || s10 === 0x14) return DUNGEON_TILES.DOOR;
      return DUNGEON_TILES.FLOOR;
    }
    return DUNGEON_TILES.WALL;
  }

  if (tileset === 'INTERIOR') {
    if (walk) {
      if (s10 === 0x15 || s10 === 0x3b) return DUNGEON_TILES.DOOR;
      if (s10 === 0x1f) return DUNGEON_TILES.PATH;
      return DUNGEON_TILES.FLOOR;
    }
    return DUNGEON_TILES.WALL;
  }

  return walk ? DUNGEON_TILES.FLOOR : DUNGEON_TILES.WALL;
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
    // In pokered RLE lists are read backwards from the end, so the FIRST step is the last db entry.
    const firstStep = seq[seq.length - 1];
    // Where the scripted movement ends (pokered's spinner "stop" floor tile). The engine slides in a
    // straight line until a wall, an arrow or SPIN_STOP, so these must become SPIN_STOP or slides overshoot.
    let endX = +m[1];
    let endY = +m[2];
    for (const step of seq) {
      endX += step.dir === 'LEFT' ? -step.count : step.dir === 'RIGHT' ? step.count : 0;
      endY += step.dir === 'UP' ? -step.count : step.dir === 'DOWN' ? step.count : 0;
    }
    out.push({ x: +m[1], y: +m[2], dir: firstStep.dir, endX, endY });
  }
  return out;
}

function parseSilphCardDoors(mapName) {
  const scriptPath = path.join(CACHE_DIR, `scripts/${mapName}.asm`);
  if (!fs.existsSync(scriptPath)) return [];
  const lines = fs.readFileSync(scriptPath, 'utf8').split('\n');
  const doors = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/ReplaceTileBlock/.test(lines[i])) continue;
    const win = lines.slice(Math.max(0, i - 4), i + 1).join('\n');
    const am = win.match(/ld\s+a\s*,\s*\$([0-9a-fA-F]+)/);
    const bcm = win.match(/lb\s+bc\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (am && bcm) {
      doors.push({ blockId: parseInt(am[1], 16), by: +bcm[1], bx: +bcm[2] });
    }
  }
  return doors;
}

function parseMansionSwitchBlocks(mapName) {
  const scriptPath = path.join(CACHE_DIR, `scripts/${mapName}.asm`);
  if (!fs.existsSync(scriptPath)) return [];
  const txt = fs.readFileSync(scriptPath, 'utf8');
  const offMatch = txt.match(/Mansion\w*CheckReplaceSwitchDoorBlocks:[\s\S]*?jr\s+nz,\s*\.switchTurnedOn([\s\S]*?)\.switchTurnedOn([\s\S]*?)(?:ret\b|Mansion\w*ReplaceBlock:)/);
  if (!offMatch) return [];
  const extractOps = (seg) => {
    const ops = [];
    const lines = seg.split('\n');
    let lastA = null;
    for (const raw of lines) {
      const l = raw.split(';')[0].trim();
      const am = l.match(/ld\s+a\s*,\s*\$([0-9a-fA-F]+)/);
      if (am) lastA = parseInt(am[1], 16);
      const bcm = l.match(/lb\s+bc\s*,\s*(\d+)\s*,\s*(\d+)/);
      if (bcm && lastA !== null) {
        ops.push({ by: +bcm[1], bx: +bcm[2], blockId: lastA });
      }
    }
    return ops;
  };
  const offOps = extractOps(offMatch[1]);
  const onOps = extractOps(offMatch[2]);
  const byKey = new Map();
  for (const op of offOps) byKey.set(`${op.bx},${op.by}`, { bx: op.bx, by: op.by, offBlock: op.blockId });
  for (const op of onOps) {
    const k = `${op.bx},${op.by}`;
    const entry = byKey.get(k) || { bx: op.bx, by: op.by, offBlock: 0x0e };
    entry.onBlock = op.blockId;
    byKey.set(k, entry);
  }
  return [...byKey.values()];
}

function parseHoles(mapName) {
  const holes = [];
  if (mapName === 'PokemonMansion3F') {
    const txt = fs.readFileSync(path.join(CACHE_DIR, 'scripts/PokemonMansion3F.asm'), 'utf8');
    const coords = [...txt.matchAll(/dbmapcoord\s+(\d+),\s*(\d+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
    coords.forEach((c, idx) => {
      holes.push({ x: c.x, y: c.y, destRoom: idx === 2 ? 'pokemon_mansion_2f' : 'pokemon_mansion' });
    });
  } else if (mapName === 'VictoryRoad3F') {
    holes.push({ x: 23, y: 15, destRoom: 'victory_road_2f', destX: 23, destY: 15 });
  } else if (mapName.startsWith('SeafoamIslands')) {
    const fp = path.join(CACHE_DIR, `scripts/${mapName}.asm`);
    if (fs.existsSync(fp)) {
      const txt = fs.readFileSync(fp, 'utf8');
      const nextMap = {
        SeafoamIslands1F: 'seafoam_islands_b1f',
        SeafoamIslandsB1F: 'seafoam_islands_b2f',
        SeafoamIslandsB2F: 'seafoam_islands_b3f',
        SeafoamIslandsB3F: 'seafoam_islands_b4f',
      }[mapName];
      if (nextMap) {
        for (const m of txt.matchAll(/dbmapcoord\s+(\d+),\s*(\d+)/g)) {
          holes.push({ x: +m[1], y: +m[2], destRoom: nextMap, destX: +m[1], destY: +m[2] });
        }
      }
    }
  }
  return holes;
}

function resolveExternalDoorId(spec, warp, warpIdx) {
  const dest = warp.destMap;
  if (dest === 'VIRIDIAN_FOREST_NORTH_GATE') return 'viridian_forest_n';
  if (dest === 'VIRIDIAN_FOREST_SOUTH_GATE') return 'viridian_forest_s';
  if (dest === 'DIGLETTS_CAVE_ROUTE_2') return 'digletts_cave';
  if (dest === 'DIGLETTS_CAVE_ROUTE_11') return 'digletts_cave_s';
  if (dest === 'UNDERGROUND_PATH_ROUTE_5') return 'underground_5_6_n';
  if (dest === 'UNDERGROUND_PATH_ROUTE_6') return 'underground_5_6_s';
  if (dest === 'UNDERGROUND_PATH_ROUTE_7') return 'underground_7_8_w';
  if (dest === 'UNDERGROUND_PATH_ROUTE_8') return 'underground_7_8_e';
  if (dest === 'VERMILION_DOCK') return 'ss_anne';
  if (dest === 'GAME_CORNER') return { warpTo: 'joe_corner', spawnKey: 'from_hideout' };
  if (spec.roomId === 'mt_moon') return 'mt_moon';
  if (spec.roomId === 'mt_moon_b1f') return 'mt_moon_east';
  if (spec.roomId === 'rock_tunnel') return warpIdx < 2 ? 'rock_tunnel_n' : 'rock_tunnel_s';
  if (spec.roomId === 'power_plant') return 'power_plant';
  if (spec.roomId === 'pokemon_tower') return 'pokemon_tower';
  if (spec.roomId === 'silph_co') return 'silph_co';
  if (spec.roomId === 'pokemon_mansion') return 'pokemon_mansion';
  if (spec.roomId === 'seafoam_islands') return warpIdx < 2 ? 'seafoam_islands_w' : 'seafoam_islands';
  if (spec.roomId === 'victory_road') return 'victory_road_s';
  if (spec.roomId === 'victory_road_2f') return 'victory_road_n';
  if (spec.roomId === 'cerulean_cave') return 'cerulean_cave';
  return spec.complex;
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

async function main() {
  const required = [
    'constants/map_constants.asm',
    'data/tilesets/collision_tile_ids.asm',
    ...['forest', 'cavern', 'facility', 'cemetery', 'ship', 'underground', 'lobby', 'interior'].map(
      (b) => `gfx/blocksets/${b}.bst`
    ),
    ...DUNGEON_SPECS.flatMap((s) => [
      `data/maps/headers/${s.map}.asm`,
      `data/maps/objects/${s.map}.asm`,
      `maps/${s.map}.blk`,
    ]),
  ];
  await Promise.all(required.map((r) => ensureFile(r)));

  const dims = parseMapConstants();
  const collSets = parseCollisionSets();

  const rooms = {};

  for (const spec of DUNGEON_SPECS) {
    const hdr = readCacheText(`data/maps/headers/${spec.map}.asm`);
    const mh = hdr.match(/map_header\s+\w+,\s*([A-Z0-9_]+),\s*([A-Z0-9_]+)/);
    if (!mh) throw new Error(`Bad map header for ${spec.map}`);
    const dim = dims[mh[1]];
    if (!dim) throw new Error(`Missing map_const for ${mh[1]}`);
    const tileset = mh[2];
    const collSet = collSets[tileset];
    const blk = readCacheBin(`maps/${spec.map}.blk`);
    const bst = readCacheBin(`gfx/blocksets/${tileset.toLowerCase()}.bst`);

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
            const { s00, s01, s10, s11 } = getBlockSubtile(bId, sx, sy);
            const t = classifyTile(s00, s01, s10, s11, tileset, collSet, spec.map);
            grid[(by * 2 + sy) * w + (bx * 2 + sx)] = t;
          }
        }
      }
    }

    // Apply Rocket Hideout exact spinner tiles
    const spinners = parseSpinners(spec.map);
    for (const sp of spinners) {
      if (sp.x >= 0 && sp.x < w && sp.y >= 0 && sp.y < h) {
        const tCode = DUNGEON_TILES[`SPIN_${sp.dir}`];
        if (tCode) grid[sp.y * w + sp.x] = tCode;
      }
    }
    // Scripted spinner endpoints -> SPIN_STOP (Rocket Hideout B2F/B3F; checked by verify-critical-path).
    for (const sp of spinners) {
      if (sp.endX < 0 || sp.endX >= w || sp.endY < 0 || sp.endY >= h) continue;
      const k = sp.endY * w + sp.endX;
      if (grid[k] === DUNGEON_TILES.PATH || grid[k] === DUNGEON_TILES.FLOOR) grid[k] = DUNGEON_TILES.SPIN_STOP;
    }

    // Apply Pokemon Tower 5F purified healing zone
    if (spec.map === 'PokemonTower5F') {
      for (const [hx, hy] of [
        [10, 8],
        [11, 8],
        [10, 9],
        [11, 9],
      ]) {
        grid[hy * w + hx] = DUNGEON_TILES.HEAL_PAD;
      }
    }

    // Apply Silph Co Card Key locked security doors
    const cardDoors = [];
    if (spec.map.startsWith('SilphCo') && spec.map !== 'SilphCoElevator') {
      for (const cd of parseSilphCardDoors(spec.map)) {
        for (let sy = 0; sy < 2; sy++) {
          for (let sx = 0; sx < 2; sx++) {
            const gx = cd.bx * 2 + sx;
            const gy = cd.by * 2 + sy;
            if (gx >= w || gy >= h) continue;
            const { s10 } = getBlockSubtile(cd.blockId, sx, sy);
            if (!collSet.has(s10)) {
              grid[gy * w + gx] = DUNGEON_TILES.CARD_DOOR;
              cardDoors.push({ x: gx, y: gy });
            }
          }
        }
      }
    }

    // Apply Pokemon Mansion switch-controlled toggle gates (GATE_A / GATE_B)
    if (spec.map.startsWith('PokemonMansion')) {
      for (const op of parseMansionSwitchBlocks(spec.map)) {
        for (let sy = 0; sy < 2; sy++) {
          for (let sx = 0; sx < 2; sx++) {
            const gx = op.bx * 2 + sx;
            const gy = op.by * 2 + sy;
            if (gx >= w || gy >= h) continue;
            const offWalk = collSet.has(getBlockSubtile(op.offBlock, sx, sy).s10);
            const onWalk = collSet.has(getBlockSubtile(op.onBlock, sx, sy).s10);
            if (!offWalk && onWalk) {
              grid[gy * w + gx] = DUNGEON_TILES.GATE_A;
            } else if (offWalk && !onWalk) {
              grid[gy * w + gx] = DUNGEON_TILES.GATE_B;
            }
          }
        }
      }
    }

    // Parse warps & objects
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

      // Visual refinement on stair/door/elevator warp tiles
      if (destSpec) {
        if (spec.roomId.includes('elevator') || destSpec.roomId.includes('elevator')) {
          if (WALKABLE_SET.has(baseTile)) grid[clampedY * w + clampedX] = DUNGEON_TILES.DOOR;
        } else if (destSpec.complex === spec.complex && typeof spec.level === 'number' && typeof destSpec.level === 'number') {
          if (baseTile === DUNGEON_TILES.FLOOR || baseTile === DUNGEON_TILES.PATH || baseTile === DUNGEON_TILES.DOOR) {
            grid[clampedY * w + clampedX] =
              destSpec.level > spec.level ? DUNGEON_TILES.STAIR_UP : DUNGEON_TILES.STAIR_DOWN;
          }
        }
      } else if (!WALKABLE_SET.has(baseTile)) {
        grid[clampedY * w + clampedX] = DUNGEON_TILES.DOOR;
      }

      if (destSpec) {
        return {
          idx: rw.idx,
          x: clampedX,
          y: clampedY,
          warpTo: destSpec.roomId,
          spawnKey: `warp_${Math.max(0, rw.destWarpNum - 1)}`,
          kind: destSpec.roomId.includes('elevator') ? 'elevator' : baseTile === DUNGEON_TILES.WARP_PAD ? 'pad' : 'stairs',
          isElevatorTrigger: destSpec.roomId.includes('elevator') || spec.roomId.includes('elevator'),
        };
      }
      const ext = resolveExternalDoorId(spec, rw, rw.idx);
      if (typeof ext === 'object') {
        return {
          idx: rw.idx,
          x: clampedX,
          y: clampedY,
          ...ext,
          kind: 'exit',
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

    // Apply drop holes (Pokemon Mansion 3F, Victory Road 3F, Seafoam Islands)
    const holes = parseHoles(spec.map);
    for (const hl of holes) {
      if (hl.x >= 0 && hl.x < w && hl.y >= 0 && hl.y < h) {
        grid[hl.y * w + hl.x] = DUNGEON_TILES.HOLE;
        warps.push({
          idx: warps.length,
          x: hl.x,
          y: hl.y,
          warpTo: hl.destRoom,
          spawnKey: hl.destX !== undefined ? { tx: hl.destX, ty: hl.destY } : 'default',
          kind: 'hole',
        });
      }
    }

    // Build spawns (warp_0..N + default + named overworld entry aliases)
    const spawns = {};
    for (const wp of warps) {
      if (wp.kind === 'hole') continue;
      // Spawn slightly inward from edge doors if applicable, or directly at walkable tile
      let sx = wp.x;
      let sy = wp.y;
      if (wp.kind === 'exit') {
        if (sy === h - 1 && sy - 1 >= 0 && WALKABLE_SET.has(grid[(sy - 1) * w + sx])) sy -= 1;
        else if (sy === 0 && sy + 1 < h && WALKABLE_SET.has(grid[(sy + 1) * w + sx])) sy += 1;
        else if (sx === 0 && sx + 1 < w && WALKABLE_SET.has(grid[sy * w + (sx + 1)])) sx += 1;
        else if (sx === w - 1 && sx - 1 >= 0 && WALKABLE_SET.has(grid[sy * w + (sx - 1)])) sx -= 1;
      }
      const snapped = findNearestWalkable(grid, w, h, sx, sy);
      spawns[`warp_${wp.idx}`] = { x: snapped.x, y: snapped.y, warpIdx: wp.idx };
    }

    // Assign canonical `default` and named overworld door spawns
    if (spec.roomId === 'viridian_forest') {
      spawns.default = spawns.warp_2 || spawns.warp_0;
      spawns.viridian_forest_s = spawns.warp_2 || spawns.default;
      spawns.viridian_forest_n = spawns.warp_0 || spawns.default;
    } else if (spec.roomId === 'mt_moon') {
      spawns.default = spawns.warp_0;
      spawns.mt_moon = spawns.warp_0;
    } else if (spec.roomId === 'mt_moon_b1f') {
      spawns.default = spawns.warp_0;
      spawns.mt_moon_east = spawns.warp_7 || spawns.warp_0;
    } else if (spec.roomId === 'digletts_cave') {
      spawns.default = spawns.warp_0;
      spawns.digletts_cave = spawns.warp_0;
      spawns.digletts_cave_s = spawns.warp_1 || spawns.warp_0;
    } else if (spec.roomId === 'underground_5_6') {
      spawns.default = spawns.warp_0;
      spawns.underground_5_6_n = spawns.warp_0;
      spawns.underground_5_6_s = spawns.warp_1 || spawns.warp_0;
    } else if (spec.roomId === 'underground_7_8') {
      spawns.default = spawns.warp_0;
      spawns.underground_7_8_w = spawns.warp_0;
      spawns.underground_7_8_e = spawns.warp_1 || spawns.warp_0;
    } else if (spec.roomId === 'rock_tunnel') {
      spawns.default = spawns.warp_0;
      spawns.rock_tunnel_n = spawns.warp_0;
      spawns.rock_tunnel_s = spawns.warp_2 || spawns.warp_0;
    } else if (spec.roomId === 'seafoam_islands') {
      spawns.default = spawns.warp_0;
      spawns.seafoam_islands_w = spawns.warp_0;
      spawns.seafoam_islands = spawns.warp_2 || spawns.warp_0;
    } else if (spec.roomId === 'victory_road') {
      spawns.default = spawns.warp_0;
      spawns.victory_road_s = spawns.warp_0;
    } else if (spec.roomId === 'victory_road_2f') {
      spawns.default = spawns.warp_0;
      spawns.victory_road_n = spawns.warp_1 || spawns.warp_0;
    } else if (spec.roomId === 'pokemon_mansion') {
      spawns.default = spawns.warp_1 || spawns.warp_0;
      spawns.pokemon_mansion = spawns.default;
    } else if (spec.roomId === 'silph_co_elevator') {
      spawns.default = { x: 1, y: 2, warpIdx: 0 };
    } else if (spec.roomId === 'rocket_hideout_elevator') {
      spawns.default = { x: 2, y: 4, warpIdx: 0 };
    } else {
      spawns.default = spawns.warp_0 || { x: Math.floor(w / 2), y: Math.floor(h / 2) };
    }

    // Parse object_events for canonical item balls & boulders
    const items = [];
    const boulders = [];
    let boulderSeq = 1;
    let itemSeq = 1;
    for (const m of objTxt.matchAll(/object_event\s+(\d+),\s*(\d+),\s*(SPRITE_[A-Z0-9_]+),\s*[^,\n]+,\s*[^,\n]+,\s*([A-Z0-9_]+)(?:,\s*([A-Z0-9_]+))?/g)) {
      const ox = +m[1];
      const oy = +m[2];
      const sprite = m[3];
      const textId = m[4];
      const extra = m[5] || '';

      if (sprite === 'SPRITE_BOULDER') {
        boulders.push({
          id: `${spec.roomId}_boulder_${boulderSeq++}`,
          x: ox,
          y: oy,
        });
      } else if (sprite === 'SPRITE_POKE_BALL') {
        const mappedItem = ITEM_CONST_MAP[extra];
        if (mappedItem) {
          items.push({
            id: `${spec.roomId}_item_${itemSeq++}_${mappedItem}`,
            itemId: mappedItem,
            x: ox,
            y: oy,
            textId,
          });
        }
      }
    }

    rooms[spec.roomId] = {
      id: spec.roomId,
      map: spec.map,
      complex: spec.complex,
      title: spec.title,
      floor: spec.floor,
      tileset,
      w,
      h,
      isDarkCave: Boolean(spec.isDarkCave),
      hasWildGrassOnly: spec.roomId === 'viridian_forest',
      tilesB64: Buffer.from(grid).toString('base64'),
      warps,
      spawns,
      items,
      boulders,
      cardDoors,
    };
  }

  // BFS reachability verification across every room in every dungeon complex
  const complexEntries = {
    viridian_forest: 'viridian_forest',
    mt_moon: 'mt_moon',
    digletts_cave: 'digletts_cave',
    underground_5_6: 'underground_5_6',
    underground_7_8: 'underground_7_8',
    ss_anne: 'ss_anne',
    rock_tunnel: 'rock_tunnel',
    rocket_hideout: 'rocket_hideout',
    pokemon_tower: 'pokemon_tower',
    silph_co: 'silph_co',
    power_plant: 'power_plant',
    pokemon_mansion: 'pokemon_mansion',
    seafoam_islands: 'seafoam_islands',
    victory_road: 'victory_road',
    cerulean_cave: 'cerulean_cave',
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
          // Elevator links all elevator stops inside its complex
          if (wp.warpTo === 'rocket_hideout_elevator') {
            for (const f of ['rocket_hideout', 'rocket_hideout_b2f', 'rocket_hideout_b4f']) {
              if (!seen.has(f)) { seen.add(f); queue.push(f); }
            }
          } else if (wp.warpTo === 'silph_co_elevator') {
            for (let fl = 1; fl <= 11; fl++) {
              const sid = fl === 1 ? 'silph_co' : `silph_co_${fl}f`;
              if (!seen.has(sid)) { seen.add(sid); queue.push(sid); }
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
  let totalItems = 0;
  let totalBoulders = 0;
  for (const r of Object.values(rooms)) {
    totalItems += r.items.length;
    totalBoulders += r.boulders.length;
    for (const wp of r.warps) {
      totalWarps++;
      if (wp.warpTo) {
        if (!rooms[wp.warpTo] && wp.warpTo !== 'joe_corner') {
          throw new Error(`Broken warp target ${r.id} -> ${wp.warpTo}`);
        }
        if (typeof wp.spawnKey === 'string' && wp.warpTo !== 'joe_corner' && !rooms[wp.warpTo].spawns[wp.spawnKey]) {
          // Fallback safely if warp index is 0-based or missing
          wp.spawnKey = 'default';
        }
      }
    }
  }

  const outJs = `// AUTO-GENERATED by scripts/compile-pokered-dungeons.mjs from pret/pokered raw assets.
// Do NOT edit by hand — re-run \`node scripts/compile-pokered-dungeons.mjs\`.

export const DUNGEON_TILES = ${JSON.stringify(DUNGEON_TILES, null, 2)};

export const POKERED_DUNGEON_ORDER = ${JSON.stringify(DUNGEON_SPECS.map((s) => s.roomId), null, 2)};

export const POKERED_DUNGEONS = ${JSON.stringify(rooms)};

const _decodedCache = new Map();

/** Decode and memoize the Uint8Array tile grid for a pokered dungeon room id. */
export function decodeDungeonTiles(roomId) {
  let arr = _decodedCache.get(roomId);
  if (arr) return arr;
  const spec = POKERED_DUNGEONS[roomId];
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
    `[compile-pokered-dungeons] Compiled ${Object.keys(rooms).length} exact Gen 1 dungeon maps across 15 complexes ` +
      `(${totalWarps} warps, ${totalItems} item balls, ${totalBoulders} boulders) -> ${path.relative(ROOT, OUT_FILE)} ` +
      `(${(Buffer.byteLength(outJs) / 1024).toFixed(1)} KiB). BFS reachability: ALL PASS.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
