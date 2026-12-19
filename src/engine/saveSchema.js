// @ts-check
/**
 * Save schema: the single declaration of every persisted field, the cross-field invariants,
 * and the numbered migration table. saveSystem.js does the storage I/O on top of this.
 *
 * Pipeline
 *   write:  runtime state --normalizeSaveState(_, 'save')--> canonical runtime --serializeSaveState--> JSON
 *   load:   JSON --migrateRawSave--> current-version raw --normalizeSaveState(_, 'load')--> runtime state
 *
 * Field descriptor
 *   key      property name on `state` and in the JSON payload
 *   type     shape accepted by strict import validation (see TYPE_CHECKS)
 *   default  () => fresh default value (createDefaultSave)
 *   load     (raw, ctx) => runtime value from an untrusted JSON value
 *   save     (value, ctx) => canonical runtime value from live state (defaults to `load`)
 *   toJson   (value) => JSON-safe value (only needed for Sets)
 *
 * Runtime state uses Sets for the *Set fields; the payload stores them as arrays.
 *
 * Legacy id aliases (old landmark / gym / badge ids) are applied by the field normalizers at
 * every version because they are idempotent and existing fixtures rely on that. Migrations are
 * for transforms that must only run once, for saves written before a given version.
 */
import {
  SPECIES as SPECIES_DATA,
  computeStats as computeStatsUntyped,
  ensureCreatureFields,
} from '../data/creatures.js';

/** @typedef {import('../types.js').SaveState} SaveState */
/** @typedef {import('../types.js').RawSave} RawSave */
/** @typedef {import('../types.js').Creature} Creature */
/** @typedef {import('../types.js').Move} Move */
/** @typedef {import('../types.js').Options} Options */
/** @typedef {import('../types.js').SafariSession} SafariSession */
/** @typedef {import('../types.js').PoseXZ} PoseXZ */
/** @typedef {import('../types.js').Vec2XZ} Vec2XZ */

/** @typedef {'save'|'load'} NormalizeMode */
/** @typedef {'number'|'string'|'string?'|'boolean'|'array'|'set'|'object'|'object?'} SaveFieldType */

/**
 * Per-call context handed to field normalizers and invariants.
 * @typedef {object} NormalizeCtx
 * @property {NormalizeMode} mode
 * @property {RawSave} input          the whole (migrated raw / live) input object
 * @property {boolean} hadCrownBadge  set by the badges normalizer (legacy Hall of Fame badge)
 * @property {string[]} repairs       names of fields whose non-finite values were replaced
 */

/**
 * One persisted field (see the file header).
 * @typedef {object} SaveFieldDescriptor
 * @property {keyof SaveState & string} key
 * @property {SaveFieldType} type
 * @property {boolean} [meta]                              version / savedAt bookkeeping
 * @property {() => any} default
 * @property {(raw: any, ctx: NormalizeCtx) => any} load
 * @property {(value: any, ctx: NormalizeCtx) => any} [save]
 * @property {(value: any) => any} [toJson]
 */

/**
 * Cross-field rule run after every field is normalized; apply() returns true when it changed
 * something that warrants rewriting the save.
 * @typedef {object} SaveInvariant
 * @property {string} id
 * @property {NormalizeMode[]} phases
 * @property {(state: SaveState, ctx: NormalizeCtx) => boolean} apply
 */

/**
 * MIGRATIONS[i].up mutates an (already cloned) raw save from version `to - 1` to `to`.
 * @typedef {{to: number, description: string, up: (raw: RawSave) => void}} SaveMigration
 */

// src/data/creatures.js is not type-checked yet, so its exports are re-typed here (same values).
/** @type {Record<string, import('../types.js').Species|undefined>} */
const SPECIES = SPECIES_DATA;
// (Its inferred signature types `nature` / `vitaminUses` as null-only from their defaults.)
const computeStats =
  /** @type {(speciesId: string, level: number, nature?: string|null, vitaminUses?: import('../types.js').VitaminUses|null) => import('../types.js').StatBlock} */ (
    /** @type {unknown} */ (computeStatsUntyped)
  );

/** Version stamped on every write. v6: Safari session (`safari`) is a declared, persisted field. */
export const CURRENT_SAVE_VERSION = 6;

/** A save with no (or a non-numeric) `version` predates versioning and is treated as v2. */
export const LEGACY_DEFAULT_VERSION = 2;

export const DEFAULT_BAG = Object.freeze({
  joeball: 10,
  great_joeball: 0,
  ultra_joeball: 0,
  master_joeball: 0,
  potion: 3,
  super_potion: 0,
  hyper_potion: 0,
  max_potion: 0,
  full_restore: 0,
  antidote: 0,
  paralyze_heal: 0,
  burn_heal: 0,
  awakening: 0,
  full_heal: 1,
  ether: 0,
  revive: 0,
  repel: 0,
  super_repel: 0,
  max_repel: 0,
  rare_candy: 0,
  escape_rope: 0,
  soda_pop: 0,
  lemonade: 0,
  poke_doll: 0,
  joe_nugget: 0,
  fire_stone: 0,
  water_stone: 0,
  thunder_stone: 0,
  leaf_stone: 0,
  moon_stone: 0,
  joe_link_cable: 0,
  tm01_lotus_whip: 0,
  tm02_volt_surge: 0,
  tm03_draco_pulse: 0,
  tm04_pay_day: 0,
  tm05_hyper_beam: 0,
  tm06_toxic: 0,
  tm11_bubble_beam: 0,
  tm13_ice_beam: 0,
  tm21_mega_drain: 0,
  tm24_thunderbolt: 0,
  tm27_fissure: 0,
  tm28_dig: 0,
  tm34_bide: 0,
  tm38_fire_blast: 0,
  tm46_psywave: 0,
  tm48_rock_slide: 0,
  tm49_tri_attack: 0,
});

export const DEFAULT_OPTIONS = Object.freeze({
  textSpeed: 'mid',
  battleAnims: true,
  battleStyle: 'shift',
  graphics: 'auto',
  musicVol: 0.7,
  sfxVol: 0.85,
});

export const DEFAULT_KEY_ITEMS = Object.freeze(['running_shoes', 'joe_finder']);
export const DEFAULT_PLAYER_POS = Object.freeze({ x: 0, z: -2 });
export const DEFAULT_PLAYER_YAW = Math.PI;
/** Where pre-v3 overworld saves are moved to (the old map coordinates are meaningless now). */
export const LEGACY_OVERWORLD_SPAWN = Object.freeze({ x: -77, z: 50, yaw: Math.PI });

/** @type {Record<string, string>} */
const LEGACY_LANDMARK_MAP = {
  village: 'pallet_town',
  verdant_gym: 'pewter_gym',
  ember_gym: 'vermilion_gym',
  apex_summit: 'indigo_plateau',
};

/** @type {Record<string, string>} */
const LEGACY_LOCATION_MAP = {
  verdant_gym: 'pewter_gym',
  ember_gym: 'vermilion_gym',
};

/** @type {Record<string, string>} */
const LEGACY_BADGE_MAP = { sprout_badge: 'boulder_badge' };
/** Pre-v3 "crown badge" meant the player had entered the Hall of Fame. */
const LEGACY_HALL_OF_FAME_BADGE = 'crown_badge';

// ---------------------------------------------------------------------------
// Small value helpers
// ---------------------------------------------------------------------------

/**
 * `value` as a finite number, else `fallback` (null, undefined and '' are never 0).
 * @template F
 * @param {unknown} value
 * @param {F} fallback
 * @returns {number|F}
 */
export function finiteOr(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * A non-null, non-array, non-Set object.
 * @param {unknown} val
 * @returns {val is Record<string, any>}
 */
export function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Set);
}

/**
 * @param {unknown} val
 * @returns {any[]}
 */
function toArray(val) {
  if (val instanceof Set) return Array.from(val);
  if (Array.isArray(val)) return val;
  return [];
}

/**
 * @template F
 * @param {unknown} val
 * @param {F} fallback
 * @returns {string|F}
 */
function trimmedStringOr(val, fallback) {
  return typeof val === 'string' && val.trim() ? val.trim() : fallback;
}

/**
 * @param {unknown} val
 * @returns {string[]}
 */
function uniqueTrimmedStrings(val) {
  return Array.from(
    new Set(
      toArray(val)
        .filter((v) => typeof v === 'string' && v.trim())
        .map((v) => v.trim())
    )
  );
}

/**
 * @param {unknown} val
 * @param {number} [fallback]
 * @returns {number}
 */
function nonNegInt(val, fallback = 0) {
  return Math.max(0, Math.floor(finiteOr(val, fallback)));
}

/**
 * @param {any} raw
 * @returns {Creature|null}
 */
function hydrateCreature(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!SPECIES[raw.speciesId]) return null;
  return ensureCreatureFields({ ...raw });
}

/**
 * @param {unknown} val
 * @returns {Creature[]}
 */
function hydrateCreatureList(val) {
  return Array.isArray(val) ? /** @type {Creature[]} */ (val.map(hydrateCreature).filter(Boolean)) : [];
}

/**
 * Save side: keep live creature objects untouched (no re-hydration), drop non-objects.
 * @param {unknown} val
 * @returns {Creature[]}
 */
function passCreatureList(val) {
  return Array.isArray(val) ? val.filter((c) => c && typeof c === 'object') : [];
}

/**
 * @param {any} raw
 * @returns {boolean}
 */
function isHydratableCreature(raw) {
  return Boolean(raw && typeof raw === 'object' && SPECIES[raw.speciesId]);
}

/**
 * @param {unknown} val
 * @returns {string[]}
 */
function normalizeVisitedLandmarks(val) {
  const arr = toArray(val)
    .filter((v) => typeof v === 'string' && v.trim())
    .map((v) => LEGACY_LANDMARK_MAP[v] || v);
  if (!arr.includes('pallet_town')) arr.unshift('pallet_town');
  return Array.from(new Set(arr));
}

/**
 * @param {unknown} val
 * @returns {string[]}
 */
function normalizeKeyItems(val) {
  return Array.from(new Set([...DEFAULT_KEY_ITEMS, ...uniqueTrimmedStrings(val)]));
}

/**
 * @param {unknown} val
 * @param {NormalizeCtx} ctx
 * @returns {string[]}
 */
function normalizeBadges(val, ctx) {
  /** @type {string[]} */
  const out = [];
  for (const badgeId of toArray(val)) {
    if (typeof badgeId !== 'string' || !badgeId.trim()) continue;
    if (badgeId === LEGACY_HALL_OF_FAME_BADGE) {
      ctx.hadCrownBadge = true;
      continue;
    }
    const mapped = LEGACY_BADGE_MAP[badgeId] || badgeId;
    if (!out.includes(mapped)) out.push(mapped);
  }
  return out;
}

/**
 * @param {unknown} val
 * @returns {import('../types.js').Bag}
 */
function normalizeBag(val) {
  /** @type {Record<string, any>} */
  const merged = { ...DEFAULT_BAG, ...(isPlainObject(val) ? val : {}) };
  for (const [k, v] of Object.entries(merged)) merged[k] = nonNegInt(v, 0);
  return merged;
}

/**
 * @param {unknown} val
 * @returns {import('../types.js').Bag}
 */
function normalizePcItems(val) {
  if (!isPlainObject(val)) return {};
  /** @type {Record<string, number>} */
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    const qty = nonNegInt(v, 0);
    if (qty > 0) out[k] = qty;
  }
  return out;
}

/**
 * @param {unknown} val
 * @returns {Options}
 */
function normalizeOptions(val) {
  return { ...DEFAULT_OPTIONS, ...(isPlainObject(val) ? val : {}) };
}

/**
 * Safari Game session ({ active, steps, maxSteps, balls }) or null.
 * @param {any} raw
 * @returns {SafariSession|null}
 */
function normalizeSafari(raw) {
  if (!raw || typeof raw !== 'object' || !raw.active) return null;
  const maxSteps = Math.max(1, Math.floor(finiteOr(raw.maxSteps, 500)));
  return {
    active: true,
    steps: Math.max(0, Math.min(maxSteps, Math.floor(finiteOr(raw.steps, 0)))),
    maxSteps,
    balls: nonNegInt(raw.balls, 0),
  };
}

/**
 * @param {any} raw
 * @returns {import('../types.js').Daycare|null}
 */
function hydrateDaycare(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.creature) {
    const creature = hydrateCreature(raw.creature);
    return creature ? { ...raw, creature } : null;
  }
  if (raw.speciesId) return hydrateCreature(raw);
  return { ...raw };
}

/**
 * @param {unknown} val
 * @returns {import('../types.js').HallOfFameEntry[]}
 */
function hydrateHallOfFameHistory(val) {
  if (!Array.isArray(val)) return [];
  return /** @type {import('../types.js').HallOfFameEntry[]} */ (
    val
      .map((entry) => {
        if (!isPlainObject(entry)) return null;
        return { ...entry, team: hydrateCreatureList(entry.team) };
      })
      .filter(Boolean)
  );
}

/**
 * @param {NormalizeCtx|null|undefined} ctx
 * @param {string} msg
 */
function noteRepair(ctx, msg) {
  if (ctx && Array.isArray(ctx.repairs) && !ctx.repairs.includes(msg)) ctx.repairs.push(msg);
}

/**
 * True when any of `keys` is present on `obj` but not a finite number.
 * @param {Record<string, any>} obj
 * @param {string[]} keys
 * @returns {boolean}
 */
function hasNonFinite(obj, keys) {
  return keys.some((k) => {
    const v = obj[k];
    if (v === undefined) return false;
    return v === null || v === '' || !Number.isFinite(Number(v));
  });
}

/**
 * @param {unknown} val
 * @param {NormalizeCtx} ctx
 * @returns {Vec2XZ}
 */
function normalizePlayerPos(val, ctx) {
  if (!isPlainObject(val)) return { ...DEFAULT_PLAYER_POS };
  if (hasNonFinite(val, ['x', 'z'])) noteRepair(ctx, 'playerPos');
  return { x: finiteOr(val.x, DEFAULT_PLAYER_POS.x), z: finiteOr(val.z, DEFAULT_PLAYER_POS.z) };
}

/**
 * @param {unknown} val
 * @param {NormalizeCtx} ctx
 * @returns {PoseXZ|null}
 */
function normalizeInteriorPos(val, ctx) {
  if (!isPlainObject(val)) return null;
  if (hasNonFinite(val, ['x', 'z', 'yaw'])) noteRepair(ctx, 'interiorPos');
  return { x: finiteOr(val.x, 0), z: finiteOr(val.z, 0), yaw: finiteOr(val.yaw, 0) };
}

/**
 * @param {unknown} val
 * @param {NormalizeCtx} ctx
 * @returns {number}
 */
function normalizePlayerYaw(val, ctx) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  // null is what JSON makes of a NaN yaw written by older builds.
  if (val !== undefined) noteRepair(ctx, 'playerYaw');
  return DEFAULT_PLAYER_YAW;
}

function randomTrainerId() {
  return Math.floor(10000 + Math.random() * 89999);
}

// ---------------------------------------------------------------------------
// Field declarations
// ---------------------------------------------------------------------------

/** @typedef {SaveFieldDescriptor['key']} SaveFieldKey */

/**
 * @param {SaveFieldKey} key
 * @returns {SaveFieldDescriptor}
 */
const stringSet = (key) => ({
  key,
  type: 'set',
  default: () => new Set(),
  load: (v) => new Set(uniqueTrimmedStrings(v)),
  toJson: (v) => Array.from(v),
});

/**
 * @param {SaveFieldKey} key
 * @returns {SaveFieldDescriptor}
 */
const flag = (key) => ({ key, type: 'boolean', default: () => false, load: (v) => Boolean(v) });

/**
 * @param {SaveFieldKey} key
 * @param {string} def
 * @returns {SaveFieldDescriptor}
 */
const str = (key, def) => ({ key, type: 'string', default: () => def, load: (v) => trimmedStringOr(v, def) });

/**
 * @param {SaveFieldKey} key
 * @returns {SaveFieldDescriptor}
 */
const optStr = (key) => ({ key, type: 'string?', default: () => null, load: (v) => trimmedStringOr(v, null) });

/**
 * Every persisted field, in createDefaultSave() order.
 * @type {readonly SaveFieldDescriptor[]}
 */
export const SAVE_FIELDS = Object.freeze([
  {
    key: 'version',
    type: 'number',
    meta: true,
    default: () => CURRENT_SAVE_VERSION,
    load: () => CURRENT_SAVE_VERSION,
  },
  str('playerName', 'JOE'),
  str('rivalName', 'EVIL JOE'),
  {
    key: 'trainerId',
    type: 'number',
    default: randomTrainerId,
    load: (v) => finiteOr(v, randomTrainerId()),
  },
  optStr('starterId'),
  optStr('rivalStarterId'),
  {
    key: 'locationId',
    type: 'string',
    default: () => 'bedroom_2f',
    load: (v) => {
      const id = trimmedStringOr(v, 'bedroom_2f');
      return LEGACY_LOCATION_MAP[id] || id;
    },
  },
  { key: 'interiorPos', type: 'object?', default: () => null, load: normalizeInteriorPos },
  str('lastHealCenterDoorId', 'house_1f'),
  optStr('returnDoorId'),
  flag('bikeActive'),
  flag('surfActive'),
  {
    key: 'hasStarter',
    type: 'boolean',
    default: () => false,
    // Saves that predate the flag: having any (valid) party member means the starter was picked.
    load: (v, ctx) =>
      typeof v === 'boolean' ? v : toArray(ctx.input?.party).some(isHydratableCreature),
    save: (v) => Boolean(v),
  },
  {
    key: 'labRivalDone',
    type: 'boolean',
    default: () => false,
    load: (v) => (typeof v === 'boolean' ? v : false),
    save: (v) => Boolean(v),
  },
  flag('bedroomPotionTaken'),
  { key: 'repelSteps', type: 'number', default: () => 0, load: (v) => nonNegInt(v, 0) },
  {
    key: 'visitedLandmarks',
    type: 'array',
    default: () => ['pallet_town'],
    load: normalizeVisitedLandmarks,
  },
  { key: 'party', type: 'array', default: () => [], load: hydrateCreatureList, save: passCreatureList },
  { key: 'pcBox', type: 'array', default: () => [], load: hydrateCreatureList, save: passCreatureList },
  stringSet('joedexCaught'),
  stringSet('joedexSeen'),
  { key: 'badges', type: 'array', default: () => [], load: normalizeBadges },
  { key: 'keyItems', type: 'array', default: () => [...DEFAULT_KEY_ITEMS], load: normalizeKeyItems },
  flag('hallOfFame'),
  {
    key: 'hallOfFameTeam',
    type: 'array',
    default: () => [],
    load: hydrateCreatureList,
    save: passCreatureList,
  },
  {
    key: 'hallOfFameHistory',
    type: 'array',
    default: () => [],
    load: hydrateHallOfFameHistory,
    save: (v) => (Array.isArray(v) ? v.filter(isPlainObject) : []),
  },
  flag('diplomaEarned'),
  {
    key: 'playTimeSec',
    type: 'number',
    default: () => 0,
    load: (v) => Math.max(0, finiteOr(v, 0)),
  },
  { key: 'stepCount', type: 'number', default: () => 0, load: (v) => nonNegInt(v, 0) },
  { key: 'money', type: 'number', default: () => 500, load: (v) => Math.max(0, finiteOr(v, 500)) },
  { key: 'coins', type: 'number', default: () => 50, load: (v) => nonNegInt(v, 50) },
  { key: 'bag', type: 'object', default: () => ({ ...DEFAULT_BAG }), load: normalizeBag },
  { key: 'pcItems', type: 'object', default: () => ({}), load: normalizePcItems },
  {
    key: 'daycare',
    type: 'object?',
    default: () => null,
    load: hydrateDaycare,
    save: (v) => (isPlainObject(v) ? { ...v } : null),
  },
  { key: 'options', type: 'object', default: () => ({ ...DEFAULT_OPTIONS }), load: normalizeOptions },
  stringSet('defeatedTrainers'),
  stringSet('defeatedStatics'),
  stringSet('collectedOrbs'),
  stringSet('hiddenItemsFound'),
  stringSet('storyFlags'),
  stringSet('cutBushesCleared'),
  stringSet('pushedBoulders'),
  flag('tradeCompleted'),
  { key: 'safari', type: 'object?', default: () => null, load: normalizeSafari },
  flag('legendaryCaught'),
  {
    key: 'playerPos',
    type: 'object',
    default: () => ({ ...DEFAULT_PLAYER_POS }),
    load: normalizePlayerPos,
  },
  { key: 'playerYaw', type: 'number', default: () => DEFAULT_PLAYER_YAW, load: normalizePlayerYaw },
  {
    key: 'savedAt',
    type: 'number',
    meta: true,
    default: () => Date.now(),
    load: (v) => finiteOr(v, 0) || Date.now(),
    save: () => Date.now(),
  },
]);

export const SAVE_FIELD_KEYS = Object.freeze(SAVE_FIELDS.map((f) => f.key));
export const SAVE_SCHEMA = Object.freeze(Object.fromEntries(SAVE_FIELDS.map((f) => [f.key, f])));

/** @returns {SaveState} fresh defaults for every field */
export function createDefaultSaveState() {
  /** @type {Record<string, any>} */
  const out = {};
  for (const f of SAVE_FIELDS) out[f.key] = f.default();
  return /** @type {SaveState} */ (out);
}

// ---------------------------------------------------------------------------
// Cross-field invariants (run after every field is normalized)
// apply(state, ctx) -> true when it changed something that warrants rewriting the save.
// ---------------------------------------------------------------------------

/**
 * Raise stats that are below what the creature's vitamin uses imply (old builds forgot them).
 * @param {Creature|null|undefined} creature  mutated in place
 * @returns {boolean} true when a stat changed
 */
function reconcileVitaminStats(creature) {
  if (!creature || !SPECIES[creature.speciesId]) return false;
  const vu = creature.vitaminUses;
  if (!vu || typeof vu !== 'object') return false;
  const hasAny = /** @type {const} */ (['hp', 'atk', 'def', 'sp', 'spd']).some((k) => (Number(vu[k]) || 0) > 0);
  if (!hasAny) return false;
  const expected = computeStats(creature.speciesId, creature.level, creature.nature, vu);
  const oldMaxHp = Number(creature.maxHp) || 0;
  let updated = false;
  for (const key of /** @type {const} */ (['maxHp', 'atk', 'def', 'spAtk', 'spDef', 'spd'])) {
    if ((Number(creature[key]) || 0) < expected[key]) {
      creature[key] = expected[key];
      updated = true;
    }
  }
  if (creature.maxHp > oldMaxHp && creature.hp > 0) {
    creature.hp = Math.min(creature.maxHp, creature.hp + (creature.maxHp - oldMaxHp));
  }
  return updated;
}

/**
 * @param {any} daycare  either shape of import('../types.js').Daycare, or garbage
 * @returns {Creature|null}
 */
function daycareCreature(daycare) {
  if (!daycare || typeof daycare !== 'object') return null;
  return daycare.creature || (daycare.speciesId ? daycare : null);
}

/** @type {readonly SaveInvariant[]} */
export const SAVE_INVARIANTS = Object.freeze([
  {
    id: 'legendary-static-sync',
    phases: ['save', 'load'],
    apply(s) {
      if (s.legendaryCaught) s.defeatedStatics.add('static_mewtwo');
      s.legendaryCaught = s.legendaryCaught || s.defeatedStatics.has('static_mewtwo');
      return false;
    },
  },
  {
    id: 'hall-of-fame-flag',
    phases: ['save', 'load'],
    apply(s, ctx) {
      s.hallOfFame = Boolean(s.hallOfFame || ctx.hadCrownBadge || s.hallOfFameTeam.length > 0);
      return false;
    },
  },
  {
    id: 'town-map-with-party',
    phases: ['load'],
    apply(s) {
      if (s.party.length > 0 && !s.keyItems.includes('town_map')) s.keyItems.push('town_map');
      return false;
    },
  },
  {
    id: 'story-flag-backfill',
    phases: ['load'],
    apply(s) {
      let changed = false;
      if (s.defeatedTrainers.has('silph_giovanni') && !s.storyFlags.has('silph_saved')) {
        s.storyFlags.add('silph_saved');
        changed = true;
      }
      if (s.defeatedStatics.has('tower_marowak') && !s.storyFlags.has('tower_marowak_calmed')) {
        s.storyFlags.add('tower_marowak_calmed');
        changed = true;
      }
      if (
        (s.storyFlags.has('has_poke_flute') || s.storyFlags.has('fuji_saved')) &&
        !s.keyItems.includes('poke_flute')
      ) {
        s.keyItems.push('poke_flute');
        changed = true;
      }
      return changed;
    },
  },
  {
    id: 'vitamin-stat-reconcile',
    phases: ['load'],
    apply(s) {
      let changed = false;
      const dc = daycareCreature(s.daycare);
      for (const mon of [...s.party, ...s.pcBox, ...(dc ? [dc] : [])]) {
        if (reconcileVitaminStats(mon)) changed = true;
      }
      return changed;
    },
  },
]);

// ---------------------------------------------------------------------------
// Migrations: MIGRATIONS[i] upgrades a raw save from version (to - 1) to `to`.
// up(raw) mutates the (already cloned) raw JSON object in place.
// ---------------------------------------------------------------------------

/** @typedef {import('../types.js').Species} Species */
/** @typedef {{method: string, level: number}} PreEvolutionLink */

/**
 * Species that evolve directly into `targetSpeciesId`, with how.
 * @param {string} targetSpeciesId
 * @returns {{pre: Species, links: PreEvolutionLink[]}[]}
 */
function collectDirectPreEvolutions(targetSpeciesId) {
  /** @type {{pre: Species, links: PreEvolutionLink[]}[]} */
  const pres = [];
  for (const pre of /** @type {Species[]} */ (Object.values(SPECIES))) {
    if (!pre || !pre.id) continue;
    /** @type {PreEvolutionLink[]} */
    const links = [];
    if (pre.evolvesTo?.speciesId === targetSpeciesId) {
      links.push({ method: 'level', level: Number(pre.evolvesTo.level) || 0 });
    }
    if (Array.isArray(pre.evolutions)) {
      for (const ev of pre.evolutions) {
        if (ev?.speciesId === targetSpeciesId) {
          links.push({ method: ev.method || (ev.level ? 'level' : 'other'), level: Number(ev.level) || 0 });
        }
      }
    }
    if (links.length > 0) pres.push({ pre, links });
  }
  return pres;
}

/**
 * Learnset moves at the levels where this species (or a stone/trade pre-evolution chain) evolves.
 * @param {string} speciesId
 * @returns {import('../types.js').LearnsetEntry[]}
 */
function getEvolutionLevelMovesForSpecies(speciesId) {
  /** @type {Species|undefined} */
  const sp = SPECIES[speciesId];
  if (!sp || !Array.isArray(sp.learnset)) return [];
  /** @type {Set<number>} */
  const evoLevels = new Set();
  const visited = new Set([speciesId]);
  const queue = [speciesId];
  while (queue.length > 0) {
    const curId = /** @type {string} */ (queue.shift());
    for (const { pre, links } of collectDirectPreEvolutions(curId)) {
      let followChain = false;
      for (const link of links) {
        if (link.level > 0) evoLevels.add(link.level);
        else if (link.method === 'trade' || link.method === 'stone') followChain = true;
      }
      if (followChain && !visited.has(pre.id)) {
        visited.add(pre.id);
        queue.push(pre.id);
      }
    }
  }
  if (evoLevels.size === 0) return [];
  const seenMoveIds = new Set();
  /** @type {import('../types.js').LearnsetEntry[]} */
  const results = [];
  for (const entry of sp.learnset) {
    if (!entry?.move || !evoLevels.has(entry.level)) continue;
    if (seenMoveIds.has(entry.move.id)) continue;
    seenMoveIds.add(entry.move.id);
    results.push({ level: entry.level, move: entry.move });
  }
  return results;
}

/**
 * @param {{speciesId?: any, level?: unknown, moves?: unknown}} creature  raw (pre-hydration)
 *        creature object, mutated in place
 * @returns {boolean} true when a move was added
 */
function backfillMissedEvolutionMoves(creature) {
  if (!isHydratableCreature(creature) || !Array.isArray(creature.moves)) return false;
  const evoMoves = getEvolutionLevelMovesForSpecies(creature.speciesId);
  if (evoMoves.length === 0) return false;
  const level = Math.max(1, finiteOr(creature.level, 1));
  let updated = false;
  for (const { level: evoLevel, move } of evoMoves) {
    if (level < evoLevel) continue;
    if (creature.moves.some((m) => m?.id === move.id)) continue;
    if (creature.moves.length >= 4) break;
    const maxPp = Number(move.maxPp) || 15;
    creature.moves.push({ ...move, maxPp, pp: maxPp });
    updated = true;
  }
  return updated;
}

/**
 * Every creature object in a raw save: party, PC box and daycare (either daycare shape).
 * @param {RawSave} raw
 * @returns {any[]}
 */
function rawCreatures(raw) {
  const out = [...toArray(raw.party), ...toArray(raw.pcBox)];
  const dc = raw.daycare;
  if (dc && typeof dc === 'object') {
    if (dc.creature && typeof dc.creature === 'object') out.push(dc.creature);
    else if (dc.speciesId) out.push(dc);
  }
  return out.filter((c) => c && typeof c === 'object');
}

/** @type {readonly SaveMigration[]} */
export const MIGRATIONS = Object.freeze([
  {
    to: 3,
    description:
      'v2 -> v3: saves without locationId but with a party were overworld saves (starter + lab ' +
      'rival done); overworld positions from the old map are moved to the new overworld spawn.',
    /** @param {RawSave} raw */
    up(raw) {
      const hasLegacyParty = toArray(raw.party).some(isHydratableCreature);
      if (hasLegacyParty && !raw.locationId) {
        raw.locationId = 'overworld';
        raw.hasStarter = true;
        raw.labRivalDone = true;
      }
      if (trimmedStringOr(raw.locationId, null) === 'overworld') {
        raw.playerPos = { x: LEGACY_OVERWORLD_SPAWN.x, z: LEGACY_OVERWORLD_SPAWN.z };
        raw.playerYaw = LEGACY_OVERWORLD_SPAWN.yaw;
      }
    },
  },
  {
    to: 4,
    description: 'v3 -> v4: no-op. The writer went straight from v3 to v5; no v4 save was ever written.',
    up() {},
  },
  {
    to: 5,
    description:
      'v4 -> v5: back-fill moves learned exactly at an evolution level, which the old evolve ' +
      'code skipped (party, PC box and daycare).',
    /** @param {RawSave} raw */
    up(raw) {
      for (const mon of rawCreatures(raw)) backfillMissedEvolutionMoves(mon);
    },
  },
  {
    to: 6,
    description:
      'v5 -> v6: the Safari Game session (`safari`) is a declared field. Late v5 builds already ' +
      'wrote it; earlier ones did not, so a missing value becomes null (no active session).',
    /** @param {RawSave} raw */
    up(raw) {
      if (!('safari' in raw)) raw.safari = null;
    },
  },
]);

/**
 * Integer version of a raw save, defaulting legacy (unversioned) saves to v2.
 * @param {any} raw
 * @returns {number}
 */
export function rawSaveVersion(raw) {
  const v = Math.floor(Number(raw?.version));
  return Number.isFinite(v) && v > 0 ? v : LEGACY_DEFAULT_VERSION;
}

/**
 * @typedef {object} MigrationResult
 * @property {RawSave} data           migrated deep clone
 * @property {number} fromVersion
 * @property {number} toVersion
 * @property {number[]} applied       `to` versions of the migrations that ran
 * @property {boolean} futureVersion  saved by a newer build (passed through untouched)
 */

/**
 * Run every migration newer than the save's version. Does not touch `raw` (works on a deep
 * clone). A save from a *newer* build is passed through untouched and flagged.
 * @param {unknown} raw
 * @returns {MigrationResult}
 */
export function migrateRawSave(raw) {
  const fromVersion = rawSaveVersion(raw);
  /** @type {RawSave} */
  const data = isPlainObject(raw) ? structuredCloneSafe(raw) : {};
  /** @type {number[]} */
  const applied = [];
  for (const m of MIGRATIONS) {
    if (m.to > fromVersion && m.to <= CURRENT_SAVE_VERSION) {
      m.up(data);
      applied.push(m.to);
    }
  }
  return {
    data,
    fromVersion,
    toVersion: CURRENT_SAVE_VERSION,
    applied,
    futureVersion: fromVersion > CURRENT_SAVE_VERSION,
  };
}

/**
 * JSON round-trip deep clone (drops undefined / functions, like the stored save would).
 * @param {RawSave} obj
 * @returns {RawSave}
 */
function structuredCloneSafe(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// ---------------------------------------------------------------------------
// Normalize / serialize
// ---------------------------------------------------------------------------

/**
 * Build a canonical runtime state from `input` (live state in 'save' mode, migrated raw JSON in
 * 'load' mode). Never mutates `input`'s containers. Returns { state, changed, repairs }:
 * `changed` = a load-phase invariant rewrote data; `repairs` = non-finite values replaced.
 * @param {unknown} input
 * @param {NormalizeMode} [mode]
 * @returns {{state: SaveState, changed: boolean, repairs: string[]}}
 */
export function normalizeSaveState(input, mode = 'load') {
  const src = isPlainObject(input) ? input : {};
  /** @type {NormalizeCtx} */
  const ctx = { mode, input: src, hadCrownBadge: false, repairs: [] };
  /** @type {Record<string, any>} */
  const out = {};
  for (const f of SAVE_FIELDS) {
    const fn = mode === 'save' && f.save ? f.save : f.load;
    out[f.key] = fn(src[f.key], ctx);
  }
  // Every SAVE_FIELDS key is now set, so `out` has the full SaveState shape.
  const state = /** @type {SaveState} */ (out);
  let changed = false;
  for (const inv of SAVE_INVARIANTS) {
    if (!inv.phases.includes(mode)) continue;
    if (inv.apply(state, ctx)) changed = true;
  }
  return { state, changed, repairs: ctx.repairs };
}

/**
 * Canonical runtime state -> JSON-safe payload (Sets become arrays).
 * @param {SaveState|Record<string, any>} state
 * @returns {RawSave}
 */
export function serializeSaveState(state) {
  /** @type {RawSave} */
  const out = {};
  for (const f of SAVE_FIELDS) {
    const v = state[f.key];
    out[f.key] = f.toJson ? f.toJson(v) : v;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Strict validation (used by import; normal loads stay lenient)
// ---------------------------------------------------------------------------

/** @type {Record<SaveFieldType, (v: unknown) => boolean>} */
const TYPE_CHECKS = {
  // JSON turns NaN into null, so older writers could legitimately store null numbers.
  number: (v) => v === null || (typeof v === 'number' && Number.isFinite(v)),
  string: (v) => typeof v === 'string',
  'string?': (v) => v === null || typeof v === 'string',
  boolean: (v) => typeof v === 'boolean',
  array: (v) => Array.isArray(v),
  set: (v) => Array.isArray(v),
  object: (v) => isPlainObject(v),
  'object?': (v) => v === null || isPlainObject(v),
};

/**
 * @param {unknown} v
 * @returns {string}
 */
function describeType(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v;
}

/** @type {Record<SaveFieldType, string>} */
const TYPE_LABELS = {
  number: 'a number',
  string: 'text',
  'string?': 'text or null',
  boolean: 'true/false',
  array: 'a list',
  set: 'a list',
  object: 'an object',
  'object?': 'an object or null',
};

/**
 * Type-check every schema field present on a raw save. Returns a list of error strings.
 * @param {unknown} raw
 * @returns {string[]}
 */
export function validateRawSaveTypes(raw) {
  /** @type {string[]} */
  const errors = [];
  if (!isPlainObject(raw)) return ['the save is not an object'];
  for (const f of SAVE_FIELDS) {
    if (!(f.key in raw) || raw[f.key] === undefined) continue;
    const check = TYPE_CHECKS[f.type];
    if (check && !check(raw[f.key])) {
      errors.push(`"${f.key}" should be ${TYPE_LABELS[f.type]} (got ${describeType(raw[f.key])})`);
    }
  }
  return errors;
}
