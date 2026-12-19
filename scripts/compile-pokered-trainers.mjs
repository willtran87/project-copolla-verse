#!/usr/bin/env node
// Compiles all remaining Gen 1 dungeon/gym floor trainers, Power Plant Voltorb/Electrode traps,
// 9 in-game NPC trades, per-town Mart + Celadon Dept. Store inventories, and Celadon Game Corner
// Prize Corner catalog from pret/pokered raw ASM assets.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPECIES } from '../src/data/creatures.js';
import { ITEMS } from '../src/data/items.js';
import { TRAINERS } from '../src/data/trainers.js';
import { POKERED_INTERIOR_TRAINERS } from '../src/data/pokeredInteriorExtras.js';
import { POKERED_DUNGEONS } from '../src/data/pokeredDungeonData.js';
import { POKERED_INTERIORS } from '../src/data/pokeredInteriorData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(__dirname, 'pokered_cache');
const OUT_TRAINERS = path.join(ROOT, 'src/data/pokeredAllTrainers.js');
const OUT_TRADES = path.join(ROOT, 'src/data/pokeredTrades.js');

function readCache(relPath) {
  const full = path.join(CACHE_DIR, relPath);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing cached pokered file: ${relPath}`);
  }
  return fs.readFileSync(full, 'utf8');
}

// ---------------------------------------------------------------------------
// 1. Species & Item Constant Mappers
// ---------------------------------------------------------------------------
const SPECIES_OVERRIDES = {
  BULBASAUR: 'bulbajoe',
  VENUSAUR: 'florajoe',
  CHARMANDER: 'pyrojoe',
  CHARIZARD: 'blazojoe',
  SQUIRTLE: 'aquajoe',
  BLASTOISE: 'hydrojoe',
  PIDGEY: 'aerojoe',
  PIDGEOT: 'galejoe',
  PIKACHU: 'voltajoe',
  RAICHU: 'thundajoe',
  NIDORAN_F: 'nidoranfjoe',
  NIDORAN_M: 'nidoranjoe',
  NIDORINO: 'nidojoe',
  ALAKAZAM: 'psyjoe',
  GEODUDE: 'bouldajoe',
  GOLEM: 'titanojoe',
  FARFETCHD: 'farfetchdjoe',
  GENGAR: 'spectrajoe',
  MR_MIME: 'mrmimejoe',
  MAGMAR: 'magmajoe',
  LAPRAS: 'frostajoe',
  DRAGONITE: 'dracojoe',
  MEWTWO: 'omnijoe',
};

function mapSpeciesConst(pokeredConst) {
  const key = pokeredConst.trim();
  const sid = SPECIES_OVERRIDES[key] || `${key.toLowerCase().replace(/[^a-z0-9]/g, '')}joe`;
  if (!SPECIES[sid]) {
    throw new Error(`Unmapped pokered species constant: ${pokeredConst} -> ${sid}`);
  }
  return sid;
}

const ITEM_CONST_MAP = {
  POKE_BALL: 'joeball',
  GREAT_BALL: 'great_joeball',
  ULTRA_BALL: 'ultra_joeball',
  MASTER_BALL: 'master_joeball',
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
  ESCAPE_ROPE: 'escape_rope',
  REPEL: 'repel',
  SUPER_REPEL: 'super_repel',
  MAX_REPEL: 'max_repel',
  POKE_DOLL: 'poke_doll',
  FIRE_STONE: 'fire_stone',
  THUNDER_STONE: 'thunder_stone',
  WATER_STONE: 'water_stone',
  LEAF_STONE: 'leaf_stone',
  MOON_STONE: 'moon_stone',
  HP_UP: 'hp_up',
  PROTEIN: 'protein',
  IRON: 'iron',
  CARBOS: 'carbos',
  CALCIUM: 'calcium',
  X_ACCURACY: 'x_accuracy',
  GUARD_SPEC: 'guard_spec',
  DIRE_HIT: 'dire_hit',
  X_ATTACK: 'x_attack',
  X_DEFEND: 'x_defend',
  X_SPEED: 'x_speed',
  X_SPECIAL: 'x_special',
  TM_MEGA_PUNCH: 'tm01_mega_punch',
  TM_RAZOR_WIND: 'tm02_razor_wind',
  TM_MEGA_KICK: 'tm05_mega_kick',
  TM_HORN_DRILL: 'tm07_horn_drill',
  TM_TAKE_DOWN: 'tm09_take_down',
  TM_HYPER_BEAM: 'tm15_hyper_beam',
  TM_SUBMISSION: 'tm17_submission',
  TM_DRAGON_RAGE: 'tm23_dragon_rage',
  TM_DOUBLE_TEAM: 'tm32_double_team',
  TM_REFLECT: 'tm33_reflect',
  TM_EGG_BOMB: 'tm37_egg_bomb',
  TM_SUBSTITUTE: 'tm50_substitute',
};

function mapItemConst(pokeredConst) {
  const key = pokeredConst.trim();
  const itemId = ITEM_CONST_MAP[key];
  if (!itemId || !ITEMS[itemId]) {
    throw new Error(`Unmapped pokered item constant: ${pokeredConst} -> ${itemId}`);
  }
  return itemId;
}

// ---------------------------------------------------------------------------
// 2. Trainer Class Metadata & Parties Parsing
// ---------------------------------------------------------------------------
const CLASS_DISPLAY_TITLE = {
  YOUNGSTER: 'Youngster',
  BUG_CATCHER: 'Bug Catcher',
  LASS: 'Lass',
  SAILOR: 'Sailor',
  JR_TRAINER_M: 'Jr. Trainer',
  JR_TRAINER_F: 'Jr. Trainer',
  POKEMANIAC: 'PokéManiac',
  SUPER_NERD: 'Super Nerd',
  HIKER: 'Hiker',
  BIKER: 'Biker',
  BURGLAR: 'Burglar',
  ENGINEER: 'Engineer',
  UNUSED_JUGGLER: 'Juggler',
  FISHER: 'Fisher',
  SWIMMER: 'Swimmer',
  CUE_BALL: 'Cue Ball',
  GAMBLER: 'Gambler',
  BEAUTY: 'Beauty',
  PSYCHIC_TR: 'Psychic',
  ROCKER: 'Rocker',
  JUGGLER: 'Juggler',
  TAMER: 'Tamer',
  BIRD_KEEPER: 'Bird Keeper',
  BLACKBELT: 'Blackbelt',
  RIVAL1: 'Rival',
  PROF_OAK: 'Prof. Joe',
  CHIEF: 'Chief',
  SCIENTIST: 'Scientist',
  GIOVANNI: 'Team Rocket Boss',
  ROCKET: 'Team Rocket',
  COOLTRAINER_M: 'Cooltrainer',
  COOLTRAINER_F: 'Cooltrainer',
  BRUNO: 'Elite Four',
  BROCK: 'Pewter Gym Leader',
  MISTY: 'Cerulean Gym Leader',
  LT_SURGE: 'Vermilion Gym Leader',
  ERIKA: 'Celadon Gym Leader',
  KOGA: 'Fuchsia Gym Leader',
  BLAINE: 'Cinnabar Gym Leader',
  SABRINA: 'Saffron Gym Leader',
  GENTLEMAN: 'Gentleman',
  RIVAL2: 'Rival',
  RIVAL3: 'Indigo Champion',
  LORELEI: 'Elite Four',
  CHANNELER: 'Channeler',
  AGATHA: 'Elite Four',
  LANCE: 'Elite Four',
};

const CLASS_MODEL_URL = {
  YOUNGSTER: '/models/npcs/trainer_scout.glb',
  BUG_CATCHER: '/models/npcs/bug_catcher.glb',
  LASS: '/models/npcs/lass_joe.glb',
  SAILOR: '/models/npcs/captain_joe.glb',
  JR_TRAINER_M: '/models/npcs/trainer_scout.glb',
  JR_TRAINER_F: '/models/npcs/lass_joe.glb',
  POKEMANIAC: '/models/npcs/super_nerd.glb',
  SUPER_NERD: '/models/npcs/super_nerd.glb',
  HIKER: '/models/npcs/hiker_joe.glb',
  BIKER: '/models/npcs/biker_joe.glb',
  BURGLAR: '/models/npcs/burglar_joe.glb',
  ENGINEER: '/models/npcs/scientist_joe.glb',
  UNUSED_JUGGLER: '/models/npcs/super_nerd.glb',
  FISHER: '/models/npcs/fishing_guru.glb',
  SWIMMER: '/models/npcs/swimmer_joe.glb',
  CUE_BALL: '/models/npcs/biker_joe.glb',
  GAMBLER: '/models/npcs/cooltrainer_joe.glb',
  BEAUTY: '/models/npcs/daisy_joe.glb',
  PSYCHIC_TR: '/models/npcs/super_nerd.glb',
  ROCKER: '/models/npcs/biker_joe.glb',
  JUGGLER: '/models/npcs/super_nerd.glb',
  TAMER: '/models/npcs/cooltrainer_joe.glb',
  BIRD_KEEPER: '/models/npcs/trainer_scout.glb',
  BLACKBELT: '/models/npcs/blackbelt_joe.glb',
  RIVAL1: '/models/npcs/rival.glb',
  PROF_OAK: '/models/npcs/prof_copolla.glb',
  CHIEF: '/models/npcs/mr_fuji.glb',
  SCIENTIST: '/models/npcs/scientist_joe.glb',
  GIOVANNI: '/models/npcs/giovanni_joe.glb',
  ROCKET: '/models/npcs/rocket_grunt.glb',
  COOLTRAINER_M: '/models/npcs/cooltrainer_joe.glb',
  COOLTRAINER_F: '/models/npcs/lass_joe.glb',
  BRUNO: '/models/npcs/bruno_joe.glb',
  BROCK: '/models/npcs/brock_joe.glb',
  MISTY: '/models/npcs/misty_joe.glb',
  LT_SURGE: '/models/npcs/lt_surge_joe.glb',
  ERIKA: '/models/npcs/erika_joe.glb',
  KOGA: '/models/npcs/koga_joe.glb',
  BLAINE: '/models/npcs/blaine_joe.glb',
  SABRINA: '/models/npcs/sabrina_joe.glb',
  GENTLEMAN: '/models/npcs/mr_fuji.glb',
  RIVAL2: '/models/npcs/rival.glb',
  RIVAL3: '/models/npcs/rival.glb',
  LORELEI: '/models/npcs/lorelei_joe.glb',
  CHANNELER: '/models/npcs/channeler_joe.glb',
  AGATHA: '/models/npcs/agatha_joe.glb',
  LANCE: '/models/npcs/lance_joe.glb',
};

function parseTrainerTables() {
  const constsTxt = readCache('constants/trainer_constants.asm');
  const classes = [...constsTxt.matchAll(/trainer_const\s+([A-Z0-9_]+)/g)]
    .map((m) => m[1])
    .filter((c) => c !== 'NOBODY');

  const namesTxt = readCache('data/trainers/names.asm');
  const rawNames = [...namesTxt.matchAll(/^\s*li\s+"([^"]+)"/gm)].map((m) => m[1]);
  if (rawNames.length !== classes.length) {
    throw new Error(`Trainer names (${rawNames.length}) != classes (${classes.length})`);
  }

  const moneyTxt = readCache('data/trainers/pic_pointers_money.asm');
  const baseMoneyList = [...moneyTxt.matchAll(/^\s*pic_money\s+[^,]+,\s*(\d+)/gm)].map(
    (m) => Math.floor(Number(m[1]) / 100)
  );
  if (baseMoneyList.length !== classes.length) {
    throw new Error(`Trainer baseMoney (${baseMoneyList.length}) != classes (${classes.length})`);
  }

  const partiesTxt = readCache('data/trainers/parties.asm');
  const ptrs = [...partiesTxt.matchAll(/^\s*dw\s+([A-Za-z0-9_]+)/gm)].map((m) => m[1]);
  if (ptrs.length !== classes.length) {
    throw new Error(`TrainerDataPointers (${ptrs.length}) != classes (${classes.length})`);
  }

  const sections = {};
  let cur = null;
  for (const line of partiesTxt.split(/\r?\n/)) {
    const lm = line.match(/^([A-Za-z0-9_]+):/);
    if (lm) {
      cur = lm[1];
      sections[cur] = [];
      continue;
    }
    if (cur && /^\s*db\s+/.test(line)) {
      const clean = line.replace(/;.*$/, '').trim().replace(/^db\s+/, '');
      const parts = clean.split(',').map((s) => s.trim()).filter(Boolean);
      const party = [];
      if (parts[0] === '$FF') {
        for (let i = 1; i < parts.length - 1; i += 2) {
          if (parts[i] === '0') break;
          party.push({
            speciesId: mapSpeciesConst(parts[i + 1]),
            level: Number(parts[i]),
          });
        }
      } else {
        const lvl = Number(parts[0]);
        for (let i = 1; i < parts.length; i++) {
          if (parts[i] === '0') break;
          party.push({
            speciesId: mapSpeciesConst(parts[i]),
            level: lvl,
          });
        }
      }
      sections[cur].push(party);
    }
  }

  const byOppClass = new Map();
  for (let i = 0; i < classes.length; i++) {
    const cls = classes[i];
    byOppClass.set(`OPP_${cls}`, {
      cls,
      oppClass: `OPP_${cls}`,
      rawName: rawNames[i],
      title: CLASS_DISPLAY_TITLE[cls] || rawNames[i],
      baseMoney: baseMoneyList[i],
      modelUrl: CLASS_MODEL_URL[cls] || '/models/npcs/trainer_scout.glb',
      parties: sections[ptrs[i]] || [],
    });
  }
  return byOppClass;
}

function dirStrToYaw(dir) {
  if (dir === 'UP') return Math.PI;
  if (dir === 'LEFT') return -Math.PI * 0.5;
  if (dir === 'RIGHT') return Math.PI * 0.5;
  return 0;
}

// ---------------------------------------------------------------------------
// 3. Strict Deduplication Against Existing TRAINERS & POKERED_INTERIOR_TRAINERS
// ---------------------------------------------------------------------------
function buildExistingDedupeSet() {
  const occupiedCoords = new Set(); // `${roomId}:${tx}:${ty}`
  const existingIds = new Set([
    ...Object.keys(TRAINERS),
    ...Object.keys(POKERED_INTERIOR_TRAINERS),
  ]);

  // 3a. Replicate pokeredInteriorBuilder.js mapRoomTrainersToObjectEvents exactly
  const allTrainers = Object.values(TRAINERS);
  const classRules = [
    ['gym_pewter', (o) => o.trainerClass === 'OPP_BROCK'],
    ['gym_cerulean', (o) => o.trainerClass === 'OPP_MISTY'],
    ['gym_vermilion', (o) => o.trainerClass === 'OPP_LT_SURGE'],
    ['gym_celadon', (o) => o.trainerClass === 'OPP_ERIKA'],
    ['gym_fuchsia', (o) => o.trainerClass === 'OPP_KOGA'],
    ['gym_saffron', (o) => o.trainerClass === 'OPP_SABRINA'],
    ['gym_cinnabar', (o) => o.trainerClass === 'OPP_BLAINE'],
    ['gym_viridian', (o) => o.trainerClass === 'OPP_GIOVANNI'],
    ['e4_lorelei', (o) => o.trainerClass === 'OPP_LORELEI'],
    ['e4_bruno', (o) => o.trainerClass === 'OPP_BRUNO'],
    ['e4_agatha', (o) => o.trainerClass === 'OPP_AGATHA'],
    ['e4_lance', (o) => o.trainerClass === 'OPP_LANCE'],
    ['champion_rival', (o) => o.sprite === 'SPRITE_BLUE'],
    ['rival_lab', (o) => o.trainerClass === 'OPP_RIVAL1'],
    ['corner_poster_grunt', (o) => o.trainerClass === 'OPP_ROCKET'],
    ['cerulean_swimmer_1', (o) => o.trainerClass === 'OPP_SWIMMER'],
    ['karate_master', (o) => o.trainerClass === 'OPP_BLACKBELT' && o.trainerId === 1],
    ['dojo_blackbelt_1', (o) => o.trainerClass === 'OPP_BLACKBELT' && o.trainerId !== 1],
    ['cinnabar_quiz_1', (o) => o.trainerClass === 'OPP_BURGLAR' && o.y === 8 && o.x === 17],
    ['cinnabar_quiz_2', (o) => o.trainerClass === 'OPP_SUPER_NERD' && o.y === 4 && o.x === 11],
    ['cinnabar_quiz_3', (o) => o.trainerClass === 'OPP_BURGLAR' && o.y === 8 && o.x === 11],
    ['cinnabar_jr', (o) => o.trainerClass === 'OPP_SUPER_NERD' && o.y === 8 && o.x === 3],
  ];

  for (const [roomId, spec] of Object.entries(POKERED_INTERIORS)) {
    const roomTrainers = allTrainers.filter((t) => {
      if (!t) return false;
      if (t.interiorId === roomId) return true;
      // E4 Bruno, Agatha, Lance live in brunos_room / agathas_room / lances_room
      if (roomId === 'brunos_room' && t.id === 'e4_bruno') return true;
      if (roomId === 'agathas_room' && t.id === 'e4_agatha') return true;
      if (roomId === 'lances_room' && t.id === 'e4_lance') return true;
      return false;
    });
    const objs = spec.objectEvents || [];
    const usedObjIdx = new Set();
    const pickObj = (pred) => {
      for (let i = 0; i < objs.length; i++) {
        if (usedObjIdx.has(i)) continue;
        if (pred(objs[i])) {
          usedObjIdx.add(i);
          return objs[i];
        }
      }
      return null;
    };

    const assigned = new Set();
    for (const [tid, pred] of classRules) {
      const tr = roomTrainers.find((t) => t.id === tid);
      if (!tr) continue;
      const obj = pickObj(pred);
      if (obj) {
        assigned.add(tid);
        occupiedCoords.add(`${roomId}:${obj.x}:${obj.y}`);
      }
    }
    for (const tr of roomTrainers) {
      if (assigned.has(tr.id)) continue;
      const obj = pickObj((o) => Boolean(o.trainerClass));
      if (obj) occupiedCoords.add(`${roomId}:${obj.x}:${obj.y}`);
    }
  }

  // 3b. Exact dungeonBuilder.js placed trainers (roomId, tx, ty)
  const dungeonPlaced = [
    ['viridian_forest', 30, 33],
    ['viridian_forest', 30, 19],
    ['viridian_forest', 2, 18],
    ['mt_moon_b2f', 12, 8],
    ['mt_moon_b2f', 11, 16],
    ['ss_anne_2f', 36, 4],
    ['rocket_hideout_b4f', 25, 3],
    ['rocket_hideout_b4f', 23, 12],
    ['rocket_hideout_b4f', 26, 12],
    ['pokemon_tower_5f', 17, 7],
    ['pokemon_tower_5f', 14, 3],
    ['pokemon_tower_7f', 9, 11],
    ['silph_co_5f', 8, 16],
    ['silph_co_7f', 3, 7],
    ['silph_co_11f', 6, 9],
  ];
  for (const [roomId, tx, ty] of dungeonPlaced) {
    occupiedCoords.add(`${roomId}:${tx}:${ty}`);
  }

  // 3c. Explicit (roomId/interiorId, tx, ty) on any existing TRAINERS / POKERED_INTERIOR_TRAINERS
  for (const t of [...Object.values(TRAINERS), ...Object.values(POKERED_INTERIOR_TRAINERS)]) {
    if (!t) continue;
    const rid = t.roomId || t.interiorId;
    if (rid && Number.isFinite(t.tx) && Number.isFinite(t.ty)) {
      occupiedCoords.add(`${rid}:${t.tx}:${t.ty}`);
    }
  }

  return { occupiedCoords, existingIds };
}

function makeTrainerDialogue(title, roomTitle, oppClass) {
  const loc = roomTitle.replace(/\s*·\s*/g, ' ').replace(/\{[^}]+\}/g, 'Kanto');
  if (oppClass === 'OPP_ROCKET' || oppClass === 'OPP_SCIENTIST') {
    return {
      before: [`Hold it right there! Nobody gets past me in ${loc}!`],
      after: [`Urgh... Team Rocket will remember this setback in ${loc}!`],
    };
  }
  if (oppClass === 'OPP_CHANNELER') {
    return {
      before: [`Begone... The restless spirits of ${loc} answer only to me!`],
      after: [`The fog lifts... Your Copollamons carry a calm, steady aura.`],
    };
  }
  if (oppClass === 'OPP_BLACKBELT') {
    return {
      before: [`Hiyah! Test your spirit against my martial arts in ${loc}!`],
      after: [`Masterful form! You bested my training with pure resolve!`],
    };
  }
  if (oppClass === 'OPP_SAILOR' || oppClass === 'OPP_GENTLEMAN') {
    return {
      before: [`Ahoy, challenger! Let's enjoy a spirited battle aboard ${loc}!`],
      after: [`Splendid match! Fair winds and calm seas to your team!`],
    };
  }
  return {
    before: [`Hey! Our eyes met in ${loc}—that means a Copollamon battle!`],
    after: [`Whoa, you're tough! Good luck clearing ${loc}!`],
  };
}

function compileInteriorTrainers(trainerMeta) {
  const { occupiedCoords, existingIds } = buildExistingDedupeSet();
  const allRooms = [
    ...Object.values(POKERED_DUNGEONS),
    ...Object.values(POKERED_INTERIORS),
  ];

  const byRoom = {};
  let totalIncluded = 0;
  let totalSkipped = 0;

  for (const room of allRooms) {
    const objTxt = readCache(`data/maps/objects/${room.map}.asm`);
    const matches = [
      ...objTxt.matchAll(
        /object_event\s+(\d+),\s*(\d+),\s*(SPRITE_[A-Z0-9_]+),\s*([^,\n]+),\s*([^,\n]+),\s*([A-Z0-9_]+)(?:,\s*([^\n]+))?/g
      ),
    ];

    const list = [];
    for (const m of matches) {
      const tx = Number(m[1]);
      const ty = Number(m[2]);
      const dir = m[5].trim();
      const extraRaw = (m[7] || '').split(';')[0].trim();
      const extra = extraRaw ? extraRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];
      if (!extra[0] || !extra[0].startsWith('OPP_')) continue;

      const coordKey = `${room.id}:${tx}:${ty}`;
      if (occupiedCoords.has(coordKey)) {
        totalSkipped++;
        continue;
      }

      const oppClass = extra[0];
      const trainerIdx = Number(extra[1]);
      const meta = trainerMeta.get(oppClass);
      if (!meta) throw new Error(`Unknown trainerClass ${oppClass} in ${room.map}`);

      const party = meta.parties[trainerIdx - 1];
      if (!party || party.length === 0) {
        throw new Error(`Missing party for ${oppClass} #${trainerIdx} in ${room.map}`);
      }

      const lastLevel = party[party.length - 1].level;
      const reward = meta.baseMoney * lastLevel;
      const classSlug = meta.cls.toLowerCase();
      let id = `${room.id}_${classSlug}_${trainerIdx}`;
      if (existingIds.has(id)) {
        id = `${room.id}_${classSlug}_${tx}_${ty}`;
      }
      if (existingIds.has(id)) {
        throw new Error(`Trainer ID collision: ${id}`);
      }
      existingIds.add(id);

      const { before, after } = makeTrainerDialogue(meta.title, room.title || room.id, oppClass);
      list.push({
        id,
        name: `${meta.title} Joe`,
        title: meta.title,
        trainerClass: oppClass,
        roomId: room.id,
        tx,
        ty,
        yaw: Number(dirStrToYaw(dir).toFixed(4)),
        sightRange: 4.5,
        modelUrl: meta.modelUrl,
        party,
        reward,
        dialogueBefore: before,
        dialogueAfter: after,
      });
      totalIncluded++;
    }

    if (list.length > 0) {
      byRoom[room.id] = list;
    }
  }

  return { byRoom, totalIncluded, totalSkipped };
}

// ---------------------------------------------------------------------------
// 4. Power Plant Voltorb / Electrode Traps
// ---------------------------------------------------------------------------
function compilePowerPlantTraps() {
  const txt = readCache('data/maps/objects/PowerPlant.asm');
  const traps = [];
  let seq = 1;
  for (const m of txt.matchAll(
    /object_event\s+(\d+),\s*(\d+),\s*SPRITE_POKE_BALL,\s*[^,\n]+,\s*[^,\n]+,\s*([A-Z0-9_]+),\s*(VOLTORB|ELECTRODE),\s*(\d+)/g
  )) {
    const tx = Number(m[1]);
    const ty = Number(m[2]);
    const speciesId = mapSpeciesConst(m[4]);
    const level = Number(m[5]);
    traps.push({
      id: `power_plant_trap_${seq++}_${speciesId}_${tx}_${ty}`,
      speciesId,
      name: SPECIES[speciesId].name,
      level,
      tx,
      ty,
    });
  }
  return traps;
}

// ---------------------------------------------------------------------------
// 5. 9 In-Game NPC Trades
// ---------------------------------------------------------------------------
const TRADE_ROOM_MAP = {
  ROUTE_11_GATE_2F: {
    roomId: 'route11_gate_2f',
    map: 'Route11Gate2F',
    textMatch: 'TEXT_ROUTE11GATE2F_YOUNGSTER',
    npcName: 'Route 11 Trader Joe',
    modelUrl: '/models/npcs/trainer_scout.glb',
  },
  ROUTE_2_TRADE_HOUSE: {
    roomId: 'route2_aide_house',
    map: 'Route2TradeHouse',
    textMatch: 'TEXT_ROUTE2TRADEHOUSE_GAMEBOY_KID',
    npcName: 'Route 2 Trader Joe',
    modelUrl: '/models/npcs/trainer_scout.glb',
  },
  CINNABAR_LAB_FOSSIL_ROOM: {
    roomId: 'cinnabar_lab_fossil_room',
    map: 'CinnabarLabFossilRoom',
    textMatch: 'TEXT_CINNABARLABFOSSILROOM_SCIENTIST2',
    npcName: 'Lab Researcher Joe',
    modelUrl: '/models/npcs/scientist_joe.glb',
  },
  VERMILION_TRADE_HOUSE: {
    roomId: 'vermilion_trade_house',
    map: 'VermilionTradeHouse',
    textMatch: 'TEXT_VERMILIONTRADEHOUSE_LITTLE_GIRL',
    npcName: 'Vermilion Trader Joe',
    modelUrl: '/models/npcs/lass_joe.glb',
  },
  ROUTE_18_GATE_2F: {
    roomId: 'route18_gate_2f',
    map: 'Route18Gate2F',
    textMatch: 'TEXT_ROUTE18GATE2F_YOUNGSTER',
    npcName: 'Route 18 Trader Joe',
    modelUrl: '/models/npcs/trainer_scout.glb',
  },
  CERULEAN_TRADE_HOUSE: {
    roomId: 'cerulean_trade_house',
    map: 'CeruleanTradeHouse',
    textMatch: 'TEXT_CERULEANTRADEHOUSE_GAMBLER',
    npcName: 'Cerulean Collector Joe',
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
  },
  CINNABAR_LAB_TRADE_ROOM_DORIS: {
    roomId: 'cinnabar_lab_trade_room',
    map: 'CinnabarLabTradeRoom',
    textMatch: 'TEXT_CINNABARLABTRADEROOM_GRAMPS',
    npcName: 'Senior Scientist Joe',
    modelUrl: '/models/npcs/mr_fuji.glb',
  },
  CINNABAR_LAB_TRADE_ROOM_CRINKLES: {
    roomId: 'cinnabar_lab_trade_room',
    map: 'CinnabarLabTradeRoom',
    textMatch: 'TEXT_CINNABARLABTRADEROOM_BEAUTY',
    npcName: 'Lab Specialist Joe',
    modelUrl: '/models/npcs/daisy_joe.glb',
  },
  UNDERGROUND_PATH_ROUTE_5: {
    roomId: 'underground_path_route5',
    map: 'UndergroundPathRoute5',
    textMatch: 'TEXT_UNDERGROUNDPATHROUTE5_LITTLE_GIRL',
    npcName: 'Route 5 Trader Joe',
    modelUrl: '/models/npcs/lass_joe.glb',
  },
};

function findNpcCoords(mapName, textMatch) {
  const txt = readCache(`data/maps/objects/${mapName}.asm`);
  for (const m of txt.matchAll(
    /object_event\s+(\d+),\s*(\d+),\s*SPRITE_[A-Z0-9_]+,\s*[^,\n]+,\s*[^,\n]+,\s*([A-Z0-9_]+)/g
  )) {
    if (m[3] === textMatch) {
      return { tx: Number(m[1]), ty: Number(m[2]) };
    }
  }
  throw new Error(`Could not find trade NPC ${textMatch} in ${mapName}.asm`);
}

function compileInGameTrades() {
  const txt = readCache('data/events/trades.asm');
  const trades = [];

  for (const line of txt.split(/\r?\n/)) {
    if (!/^\s*npctrade\s+/.test(line)) continue;
    if (/;\s*unused\b/i.test(line)) continue;

    const m = line.match(
      /npctrade\s+([A-Z0-9_]+),\s*([A-Z0-9_]+),\s*([A-Z0-9_]+),\s*"([^"]+)"\s*;\s*used in\s+([A-Z0-9_]+)/
    );
    if (!m) throw new Error(`Could not parse npctrade line: ${line}`);

    const wantSpeciesId = mapSpeciesConst(m[1]);
    const giveSpeciesId = mapSpeciesConst(m[2]);
    const dialogSet = m[3];
    const nickname = m[4];
    let locKey = m[5];
    if (locKey === 'CINNABAR_LAB_TRADE_ROOM') {
      locKey = `CINNABAR_LAB_TRADE_ROOM_${nickname}`;
    }

    const loc = TRADE_ROOM_MAP[locKey];
    if (!loc) throw new Error(`Unknown trade room mapping: ${locKey}`);

    const { tx, ty } = findNpcCoords(loc.map, loc.textMatch);
    const wantName = SPECIES[wantSpeciesId].name;
    const giveName = SPECIES[giveSpeciesId].name;

    const dialogue =
      dialogSet === 'TRADE_DIALOGSET_EVOLUTION'
        ? {
            prompt: `Hey! Want to trade your ${wantName} for my ${giveName} (${nickname})?`,
            accept: `Awesome! Look after ${nickname}—my ${giveName} is thrilled to join you!`,
            decline: `Aw, come back anytime if you change your mind about trading ${wantName}.`,
            wrongMon: `Hmm, that's not a ${wantName}! Come back with a ${wantName} to trade for ${nickname}.`,
            after: `Thanks for the ${wantName}! How is ${nickname} doing?`,
          }
        : dialogSet === 'TRADE_DIALOGSET_HAPPY'
        ? {
            prompt: `Hi! I'm looking for a ${wantName}! Wanna trade one for my ${giveName} named ${nickname}?`,
            accept: `Yay! Take good care of ${nickname} (${giveName})!`,
            decline: `Oh, that's okay! Let me know if you ever want to trade for ${nickname}.`,
            wrongMon: `Wait—I really need a ${wantName} for this trade!`,
            after: `${nickname} and I used to play together every day—hope you two are best pals!`,
          }
        : {
            prompt: `I'm looking for ${wantName}! Would you trade one for my ${giveName}, ${nickname}?`,
            accept: `Thanks! Please take care of ${nickname} the ${giveName}!`,
            decline: `Too bad! Come see me if you decide to trade a ${wantName}.`,
            wrongMon: `That isn't a ${wantName}! Bring me a ${wantName} if you want ${nickname}.`,
            after: `My new ${wantName} is doing great—hope ${nickname} is helping your team!`,
          };

    trades.push({
      id: `trade_${loc.roomId}_${nickname.toLowerCase()}`,
      roomId: loc.roomId,
      tx,
      ty,
      npcName: loc.npcName,
      modelUrl: loc.modelUrl,
      wantSpeciesId,
      wantName,
      giveSpeciesId,
      giveName,
      nickname,
      dialogSet,
      dialogue,
    });
  }

  return trades;
}

// ---------------------------------------------------------------------------
// 6. Per-Town Mart & Celadon Dept. Store Inventories
// ---------------------------------------------------------------------------
function compileMartInventories() {
  const txt = readCache('data/items/marts.asm');
  const rawClerks = {};
  let curLabel = null;
  for (const line of txt.split(/\r?\n/)) {
    const lm = line.match(/^([A-Za-z0-9_]+)::/);
    if (lm) {
      curLabel = lm[1].startsWith('Unused') ? null : lm[1];
      continue;
    }
    if (curLabel && /^\s*script_mart\s+/.test(line)) {
      const items = line
        .replace(/^\s*script_mart\s+/, '')
        .replace(/;.*$/, '')
        .split(',')
        .map((s) => mapItemConst(s.trim()));
      rawClerks[curLabel] = items;
      curLabel = null;
    }
  }

  return {
    joe_mart: {
      title: 'Viridian Joe-Mart',
      itemIds: rawClerks.ViridianMartClerkText,
    },
    joe_mart_pewter: {
      title: 'Pewter Joe-Mart',
      itemIds: rawClerks.PewterMartClerkText,
    },
    joe_mart_cerulean: {
      title: 'Cerulean Joe-Mart',
      itemIds: rawClerks.CeruleanMartClerkText,
    },
    joe_mart_vermilion: {
      title: 'Vermilion Joe-Mart',
      itemIds: rawClerks.VermilionMartClerkText,
    },
    joe_mart_lavender: {
      title: 'Lavender Joe-Mart',
      itemIds: rawClerks.LavenderMartClerkText,
    },
    celadon_dept_2f_items: {
      title: "Celadon Dept. Store 2F · Trainer's Market",
      itemIds: rawClerks.CeladonMart2FClerk1Text,
    },
    celadon_dept_2f_tms: {
      title: 'Celadon Dept. Store 2F · Technical Machines',
      itemIds: rawClerks.CeladonMart2FClerk2Text,
    },
    celadon_dept_2f: {
      title: "Celadon Dept. Store 2F · Trainer's Market & TMs",
      itemIds: [
        ...rawClerks.CeladonMart2FClerk1Text,
        ...rawClerks.CeladonMart2FClerk2Text,
      ],
    },
    celadon_dept_4f: {
      title: 'Celadon Dept. Store 4F · Wiseman Gifts',
      itemIds: [...rawClerks.CeladonMart4FClerkText, 'joe_link_cable'],
    },
    celadon_dept_5f_x_items: {
      title: 'Celadon Dept. Store 5F · Battle Boosters',
      itemIds: rawClerks.CeladonMart5FClerk1Text,
    },
    celadon_dept_5f_vitamins: {
      title: 'Celadon Dept. Store 5F · Vitamins',
      itemIds: rawClerks.CeladonMart5FClerk2Text,
    },
    celadon_dept_5f: {
      title: 'Celadon Dept. Store 5F · Drug Store',
      itemIds: [
        ...rawClerks.CeladonMart5FClerk1Text,
        ...rawClerks.CeladonMart5FClerk2Text,
      ],
    },
    joe_mart_fuchsia: {
      title: 'Fuchsia Joe-Mart',
      itemIds: rawClerks.FuchsiaMartClerkText,
    },
    joe_mart_saffron: {
      title: 'Saffron Joe-Mart',
      itemIds: rawClerks.SaffronMartClerkText,
    },
    joe_mart_cinnabar: {
      title: 'Cinnabar Joe-Mart',
      itemIds: rawClerks.CinnabarMartClerkText,
    },
    indigo_lobby: {
      title: 'Indigo Plateau · League Mart',
      itemIds: rawClerks.IndigoPlateauLobbyClerkText,
    },
  };
}

// ---------------------------------------------------------------------------
// 7. Celadon Game Corner Prize Corner Catalog
// ---------------------------------------------------------------------------
function compilePrizeCornerCatalog() {
  const levelsTxt = readCache('data/events/prize_mon_levels.asm');
  const prizesTxt = readCache('data/events/prizes.asm');

  // Parse Red + Blue levels
  const levelMap = new Map();
  for (const m of levelsTxt.matchAll(/^\s*db\s+([A-Z0-9_]+),\s*(\d+)/gm)) {
    const sp = m[1];
    const lvl = Number(m[2]);
    if (!levelMap.has(sp)) levelMap.set(sp, lvl);
  }

  // Parse TMs and prices cleanly from prizes.asm
  // Red canonical + Blue exclusives (Nidorino, Pinsir) so all Gen 1 Game Corner prizes are obtainable
  const parseBlock = (label, regex) => {
    const idx = prizesTxt.indexOf(`${label}:`);
    if (idx === -1) throw new Error(`Missing label ${label} in prizes.asm`);
    const slice = prizesTxt.slice(idx, prizesTxt.indexOf('db "@"', idx));
    return [...slice.matchAll(regex)].map((m) => m[1]);
  };

  // Verify expected constants appear in prizes.asm
  const tmEntries = parseBlock('PrizeMenuTMsEntries', /^\s*db\s+(TM_[A-Z0-9_]+)/gm);
  const tmCosts = parseBlock('PrizeMenuTMsCost', /^\s*bcd2\s+(\d+)/gm).map(Number);
  if (tmEntries.length !== tmCosts.length) {
    throw new Error('TM prize entries != TM prize costs');
  }

  const monDefs = [
    { constName: 'ABRA', coins: 180, vendor: 1 },
    { constName: 'CLEFAIRY', coins: 500, vendor: 1 },
    { constName: 'NIDORINA', coins: 1200, vendor: 1 },
    { constName: 'NIDORINO', coins: 1200, vendor: 1 },
    { constName: 'PINSIR', coins: 2500, vendor: 2 },
    { constName: 'DRATINI', coins: 2800, vendor: 2 },
    { constName: 'SCYTHER', coins: 5500, vendor: 2 },
    { constName: 'PORYGON', coins: 9999, vendor: 2 },
  ];

  const catalog = [];
  for (const def of monDefs) {
    if (!prizesTxt.includes(def.constName)) {
      throw new Error(`Missing prize species ${def.constName} in prizes.asm`);
    }
    const speciesId = mapSpeciesConst(def.constName);
    const level = levelMap.get(def.constName);
    if (!level) throw new Error(`Missing level for prize ${def.constName}`);
    catalog.push({
      id: `prize_${speciesId}`,
      kind: 'species',
      speciesId,
      name: SPECIES[speciesId].name,
      level,
      coins: def.coins,
      vendor: def.vendor,
    });
  }

  for (let i = 0; i < tmEntries.length; i++) {
    const itemId = mapItemConst(tmEntries[i]);
    catalog.push({
      id: `prize_${itemId}`,
      kind: 'item',
      itemId,
      name: ITEMS[itemId].name,
      coins: tmCosts[i],
      vendor: 3,
    });
  }

  return catalog;
}

// ---------------------------------------------------------------------------
// 8. Verification & File Emission
// ---------------------------------------------------------------------------
function verifyAssets({ trainersByRoom, traps, trades, marts, prizes }) {
  for (const [roomId, list] of Object.entries(trainersByRoom)) {
    for (const tr of list) {
      if (!tr.party.length) throw new Error(`Empty party for ${tr.id} in ${roomId}`);
      for (const mon of tr.party) {
        if (!SPECIES[mon.speciesId]) throw new Error(`Invalid speciesId ${mon.speciesId}`);
      }
      const modelPath = path.join(ROOT, 'public', tr.modelUrl.replace(/^\//, ''));
      if (!fs.existsSync(modelPath)) throw new Error(`Missing NPC model ${modelPath}`);
    }
  }
  for (const trap of traps) {
    if (!SPECIES[trap.speciesId]) throw new Error(`Invalid trap speciesId ${trap.speciesId}`);
  }
  for (const trade of trades) {
    if (!SPECIES[trade.wantSpeciesId]) throw new Error(`Invalid wantSpeciesId ${trade.wantSpeciesId}`);
    if (!SPECIES[trade.giveSpeciesId]) throw new Error(`Invalid giveSpeciesId ${trade.giveSpeciesId}`);
    const modelPath = path.join(ROOT, 'public', trade.modelUrl.replace(/^\//, ''));
    if (!fs.existsSync(modelPath)) throw new Error(`Missing trade NPC model ${modelPath}`);
  }
  for (const [martId, mart] of Object.entries(marts)) {
    for (const itemId of mart.itemIds) {
      if (!ITEMS[itemId]) throw new Error(`Invalid mart itemId ${itemId} in ${martId}`);
    }
  }
  for (const prize of prizes) {
    if (prize.kind === 'species' && !SPECIES[prize.speciesId]) {
      throw new Error(`Invalid prize speciesId ${prize.speciesId}`);
    }
    if (prize.kind === 'item' && !ITEMS[prize.itemId]) {
      throw new Error(`Invalid prize itemId ${prize.itemId}`);
    }
  }
}

function main() {
  const trainerMeta = parseTrainerTables();
  const { byRoom, totalIncluded, totalSkipped } = compileInteriorTrainers(trainerMeta);
  const traps = compilePowerPlantTraps();
  const trades = compileInGameTrades();
  const marts = compileMartInventories();
  const prizes = compilePrizeCornerCatalog();

  verifyAssets({ trainersByRoom: byRoom, traps, trades, marts, prizes });

  const trainersOut = `// AUTO-GENERATED by scripts/compile-pokered-trainers.mjs from pret/pokered raw assets.
// Do NOT edit by hand — re-run \`node scripts/compile-pokered-trainers.mjs\`.

export const POKERED_ALL_INTERIOR_TRAINERS = ${JSON.stringify(byRoom, null, 2)};

export const POWER_PLANT_VOLTORB_TRAPS = ${JSON.stringify(traps, null, 2)};
`;

  const tradesOut = `// AUTO-GENERATED by scripts/compile-pokered-trainers.mjs from pret/pokered raw assets.
// Do NOT edit by hand — re-run \`node scripts/compile-pokered-trainers.mjs\`.

export const POKERED_IN_GAME_TRADES = ${JSON.stringify(trades, null, 2)};

export const POKERED_MART_INVENTORIES = ${JSON.stringify(marts, null, 2)};

export const PRIZE_CORNER_CATALOG = ${JSON.stringify(prizes, null, 2)};
`;

  fs.writeFileSync(OUT_TRAINERS, trainersOut, 'utf8');
  fs.writeFileSync(OUT_TRADES, tradesOut, 'utf8');

  console.log(
    JSON.stringify(
      {
        interiorTrainerRooms: Object.keys(byRoom).length,
        interiorTrainersIncluded: totalIncluded,
        interiorTrainersDeduplicated: totalSkipped,
        powerPlantVoltorbTraps: traps.length,
        inGameTrades: trades.length,
        martInventories: Object.keys(marts).length,
        prizeCornerEntries: prizes.length,
      },
      null,
      2
    )
  );
}

main();
