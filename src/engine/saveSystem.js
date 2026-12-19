// @ts-check
/**
 * Save storage: schema-driven write/load (see saveSchema.js), corruption-resistant writes with
 * two rotating backups, JSON export/import, and pure load-time repair helpers.
 *
 * Storage layout (localStorage):
 *   Auto save slot (default, backward-compatible with single-slot saves):
 *     SAVE_KEY              the current auto save
 *     SAVE_KEY__tmp         scratch copy, only present while a write is in flight
 *     SAVE_KEY__bak1/2      the previous two good auto saves (bak1 newest)
 *   Manual (intentional) save slot:
 *     MANUAL_SAVE_KEY       the current intentional manual save
 *     MANUAL_SAVE_KEY__tmp  scratch copy while writing manual slot
 *     MANUAL_SAVE_KEY__bak1/2 previous two good manual saves
 *
 * Write: serialize -> write tmp -> re-read + parse tmp -> rotate primary into bak1 (bak1 into
 * bak2) -> write primary -> verify -> drop tmp. If anything before the primary write fails the
 * old primary is untouched. Load: first parseable of primary, bak1, bak2 for the requested slot;
 * which one was used is reported by getLastLoadInfo().
 */
import {
  CURRENT_SAVE_VERSION,
  DEFAULT_PLAYER_POS,
  DEFAULT_PLAYER_YAW,
  SAVE_SCHEMA,
  createDefaultSaveState,
  isPlainObject,
  migrateRawSave,
  normalizeSaveState,
  rawSaveVersion,
  serializeSaveState,
  validateRawSaveTypes,
} from './saveSchema.js';

export { CURRENT_SAVE_VERSION, SAVE_SCHEMA };

/** @typedef {import('../types.js').SaveState} SaveState */
/** @typedef {import('../types.js').RawSave} RawSave */
/** @typedef {import('../types.js').Creature} Creature */
/** @typedef {import('../types.js').PoseXZ} PoseXZ */
/** @typedef {import('../types.js').Vec2XZ} Vec2XZ */
/** Storage backend: localStorage, or any object with the same three methods (tests). */
/** @typedef {Pick<Storage, 'getItem'|'setItem'|'removeItem'>} SaveStore */
/** @typedef {'primary'|'backup1'|'backup2'} SaveSourceId */
/** @typedef {'auto'|'manual'} SaveSlot */

/**
 * Details of the last loadSave() call (getLastLoadInfo()).
 * @typedef {object} LoadInfo
 * @property {SaveSlot|null} slot        slot that was loaded ('auto' | 'manual')
 * @property {SaveSourceId|null} source  null = nothing loaded
 * @property {string|null} key
 * @property {boolean} usedBackup
 * @property {SaveSourceId[]} corrupt    sources that existed but could not be parsed / loaded
 * @property {number|null} fromVersion
 * @property {number} toVersion
 * @property {number[]} migrations      `to` versions of the migrations that ran
 * @property {boolean} futureVersion
 * @property {boolean} rewritten        the migrated / back-filled primary was written back
 * @property {string[]} repairs         field names that were repaired
 * @property {boolean} placeAtHealCenter
 */

/**
 * importSaveJson() result.
 * @typedef {{ok: true, state: SaveState, summary: SaveSummary, written: boolean, fromVersion: number} | {ok: false, error: string}} ImportResult
 */

/**
 * summarizeSave() result.
 * @typedef {object} SaveSummary
 * @property {string} playerName
 * @property {number} badgeCount
 * @property {number} partyCount
 * @property {number} caughtCount
 * @property {number} playTimeSec
 * @property {string|null} locationId
 * @property {number|null} savedAt
 */

export const SAVE_KEY = 'copolla_verse_save_v2';
export const SAVE_TEMP_KEY = `${SAVE_KEY}__tmp`;
export const SAVE_BACKUP_KEYS = Object.freeze([`${SAVE_KEY}__bak1`, `${SAVE_KEY}__bak2`]);

export const MANUAL_SAVE_KEY = `${SAVE_KEY}__manual`;
export const MANUAL_SAVE_TEMP_KEY = `${MANUAL_SAVE_KEY}__tmp`;
export const MANUAL_SAVE_BACKUP_KEYS = Object.freeze([`${MANUAL_SAVE_KEY}__bak1`, `${MANUAL_SAVE_KEY}__bak2`]);

/** @type {readonly SaveSlot[]} */
export const SAVE_SLOTS = Object.freeze(['manual', 'auto']);

/** `format` tag of exported files (the save itself sits under `save`). */
export const SAVE_EXPORT_FORMAT = 'copolla-verse-save';
const SAVE_EXPORT_FORMAT_VERSION = 1;
/** Anything bigger than this is not a save file (real saves are well under 1 MB). */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

/**
 * @typedef {object} SlotKeys
 * @property {SaveSlot} slot
 * @property {string} primary
 * @property {string} temp
 * @property {readonly string[]} backups
 * @property {readonly {id: SaveSourceId, key: string}[]} sources
 */

/** @type {Record<SaveSlot, SlotKeys>} */
const SLOT_KEYS = Object.freeze({
  auto: Object.freeze({
    slot: /** @type {SaveSlot} */ ('auto'),
    primary: SAVE_KEY,
    temp: SAVE_TEMP_KEY,
    backups: SAVE_BACKUP_KEYS,
    sources: Object.freeze(
      /** @type {readonly {id: SaveSourceId, key: string}[]} */ ([
        { id: 'primary', key: SAVE_KEY },
        { id: 'backup1', key: SAVE_BACKUP_KEYS[0] },
        { id: 'backup2', key: SAVE_BACKUP_KEYS[1] },
      ])
    ),
  }),
  manual: Object.freeze({
    slot: /** @type {SaveSlot} */ ('manual'),
    primary: MANUAL_SAVE_KEY,
    temp: MANUAL_SAVE_TEMP_KEY,
    backups: MANUAL_SAVE_BACKUP_KEYS,
    sources: Object.freeze(
      /** @type {readonly {id: SaveSourceId, key: string}[]} */ ([
        { id: 'primary', key: MANUAL_SAVE_KEY },
        { id: 'backup1', key: MANUAL_SAVE_BACKUP_KEYS[0] },
        { id: 'backup2', key: MANUAL_SAVE_BACKUP_KEYS[1] },
      ])
    ),
  }),
});

/**
 * @param {SaveSlot|string|null|undefined} slot
 * @returns {SaveSlot}
 */
export function normalizeSaveSlot(slot) {
  return slot === 'manual' ? 'manual' : 'auto';
}

/**
 * Storage keys for a save slot ('auto' | 'manual').
 * @param {SaveSlot|string|null|undefined} [slot='auto']
 * @returns {SlotKeys}
 */
export function getSaveSlotKeys(slot = 'auto') {
  return SLOT_KEYS[normalizeSaveSlot(slot)];
}

/** @returns {SaveStore|null} */
function getStore() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * @param {SaveStore} store
 * @param {string} key
 * @returns {string|null}
 */
function safeGet(store, key) {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

/**
 * @param {SaveStore} store
 * @param {string} key
 */
function safeRemove(store, key) {
  try {
    store.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Parsed save object, or null when the text is not JSON or not an object.
 * @param {unknown} text
 * @returns {RawSave|null}
 */
function parseStoredSave(text) {
  if (typeof text !== 'string' || !text) return null;
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * @param {any} err
 * @returns {boolean}
 */
function isQuotaError(err) {
  return Boolean(
    err &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22 ||
        err.code === 1014)
  );
}

/**
 * setItem + read-back check.
 * @param {SaveStore} store
 * @param {string} key
 * @param {string} json
 * @returns {'ok'|'quota'|'error'}
 */
function writeVerified(store, key, json) {
  try {
    store.setItem(key, json);
  } catch (err) {
    return isQuotaError(err) ? 'quota' : 'error';
  }
  const back = safeGet(store, key);
  return back === json && parseStoredSave(back) ? 'ok' : 'error';
}

/**
 * writeVerified, retrying once after dropping the oldest backup when storage is full.
 * @param {SaveStore} store
 * @param {string} key
 * @param {string} json
 * @param {SlotKeys} keys
 * @returns {boolean}
 */
function writeWithQuotaRetry(store, key, json, keys) {
  let res = writeVerified(store, key, json);
  if (res === 'quota' && safeGet(store, keys.backups[1]) !== null) {
    safeRemove(store, keys.backups[1]);
    res = writeVerified(store, key, json);
  }
  return res === 'ok';
}

/**
 * @param {SaveStore} store
 * @param {string} newJson
 * @param {SlotKeys} keys
 */
function rotateBackups(store, newJson, keys) {
  const prev = safeGet(store, keys.primary);
  if (prev === null || prev === newJson || !parseStoredSave(prev)) return;
  const b1 = safeGet(store, keys.backups[0]);
  try {
    if (b1 !== null && parseStoredSave(b1)) store.setItem(keys.backups[1], b1);
  } catch {
    // A failed bak2 copy must not block the save.
  }
  try {
    store.setItem(keys.backups[0], prev);
  } catch {
    // Same for bak1: the old primary is still in place until the promote below succeeds.
  }
}

/**
 * @param {SaveStore} store
 * @param {string} json
 * @param {SlotKeys} keys
 * @returns {boolean} true when the primary now holds `json`
 */
function commitJson(store, json, keys) {
  if (!writeWithQuotaRetry(store, keys.temp, json, keys)) {
    safeRemove(store, keys.temp);
    return false;
  }
  rotateBackups(store, json, keys);
  const ok = writeWithQuotaRetry(store, keys.primary, json, keys);
  safeRemove(store, keys.temp);
  return ok;
}

/**
 * Schema-normalized JSON payload for a live state (version + savedAt stamped now).
 * @param {object} state  live game state (extra non-save fields are ignored)
 * @returns {RawSave}
 */
export function buildSavePayload(state) {
  const { state: canonical } = normalizeSaveState(state, 'save');
  return serializeSaveState(canonical);
}

/** @returns {SaveState} */
export function createDefaultSave() {
  return createDefaultSaveState();
}

/**
 * Persist a live state to a save slot ('auto' | 'manual', default 'auto') with backup rotation.
 * False when storage is missing or the write failed.
 * @param {object|null|undefined} state
 * @param {{slot?: SaveSlot}} [opts]
 * @returns {boolean}
 */
export function writeSave(state, { slot = 'auto' } = {}) {
  const store = getStore();
  if (!store || !state || typeof state !== 'object') return false;
  const keys = getSaveSlotKeys(slot);
  try {
    return commitJson(store, JSON.stringify(buildSavePayload(state)), keys);
  } catch (err) {
    console.warn('Failed to write save:', err);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Load
// ---------------------------------------------------------------------------

/** @returns {LoadInfo} */
function emptyLoadInfo() {
  return {
    /** 'auto' | 'manual' | null. */
    slot: null,
    /** 'primary' | 'backup1' | 'backup2' | null (nothing loaded). */
    source: null,
    key: null,
    usedBackup: false,
    /** Sources that existed but could not be parsed / loaded, in the order tried. */
    corrupt: [],
    fromVersion: null,
    toVersion: CURRENT_SAVE_VERSION,
    /** `to` versions of the migrations that ran. */
    migrations: [],
    futureVersion: false,
    /** True when the migrated/back-filled primary was written back. */
    rewritten: false,
    /** Field names that were repaired (non-finite positions, all-fainted party ...). */
    repairs: [],
    /** All-fainted party was healed: main.js should move the player to the last heal center. */
    placeAtHealCenter: false,
  };
}

let lastLoadInfo = emptyLoadInfo();

/**
 * Details of the most recent loadSave() call (copy).
 * @returns {LoadInfo}
 */
export function getLastLoadInfo() {
  return { ...lastLoadInfo, corrupt: [...lastLoadInfo.corrupt], migrations: [...lastLoadInfo.migrations], repairs: [...lastLoadInfo.repairs] };
}

/**
 * Raw (parsed) save -> migrated, normalized runtime state. Throws only on internal bugs.
 * @param {RawSave} parsed
 */
function hydrateRawSave(parsed) {
  const mig = migrateRawSave(parsed);
  const { state, changed, repairs } = normalizeSaveState(mig.data, 'load');
  return { state, mig, changed, repairs };
}

/**
 * First parseable save among primary, bak1, bak2 for a slot.
 * @param {SaveStore} store
 * @param {SlotKeys} [keys]
 * @param {LoadInfo} [info]  receives the ids of unparseable sources
 * @returns {{src: {id: SaveSourceId, key: string}, parsed: RawSave}|null}
 */
function findStoredSave(store, keys = SLOT_KEYS.auto, info) {
  for (const src of keys.sources) {
    const text = safeGet(store, src.key);
    if (text === null) continue;
    const parsed = parseStoredSave(text);
    if (parsed) return { src, parsed };
    info?.corrupt.push(src.id);
  }
  return null;
}

/**
 * Load the first good save in `slot` ('auto' | 'manual', default 'auto'): primary, then backups;
 * migrated, normalized and repaired. Null when there is none. Details via getLastLoadInfo().
 * @param {{slot?: SaveSlot}} [opts]
 * @returns {SaveState|null}
 */
export function loadSave({ slot = 'auto' } = {}) {
  const keys = getSaveSlotKeys(slot);
  const info = emptyLoadInfo();
  info.slot = keys.slot;
  lastLoadInfo = info;
  const store = getStore();
  if (!store) return null;
  for (const src of keys.sources) {
    const text = safeGet(store, src.key);
    if (text === null) continue;
    const parsed = parseStoredSave(text);
    if (!parsed) {
      info.corrupt.push(src.id);
      continue;
    }
    let hydrated;
    try {
      hydrated = hydrateRawSave(parsed);
    } catch (err) {
      console.warn(`Failed to load save (${keys.slot}/${src.id}):`, err);
      info.corrupt.push(src.id);
      continue;
    }
    const { state, mig, changed, repairs } = hydrated;
    Object.assign(info, {
      slot: keys.slot,
      source: src.id,
      key: src.key,
      usedBackup: src.id !== 'primary',
      fromVersion: mig.fromVersion,
      migrations: mig.applied,
      futureVersion: mig.futureVersion,
    });
    // Persist migrations/back-fills, but never from a backup (the next normal save restores the
    // primary, and getLastLoadInfo() keeps reporting the backup until then) and never the
    // repairs below (their placement half needs world data that only main.js has). A save with
    // neither party nor location is not a real save; rewriting it would make it "continuable".
    if (src.id === 'primary' && isContinuable(parsed) && (mig.applied.length > 0 || changed)) {
      info.rewritten = writeSave(state, { slot: keys.slot });
    }
    const repaired = repairLoadedState(state);
    info.repairs = Array.from(new Set([...repairs, ...repaired.repairs]));
    info.placeAtHealCenter = repaired.placeAtHealCenter;
    return repaired.state;
  }
  return null;
}

/**
 * Read-only preview of a single save slot without mutating `lastLoadInfo` or rewriting storage.
 * @param {SaveSlot} [slot='auto']
 * @returns {{slot: SaveSlot, state: SaveState, summary: SaveSummary, usedBackup: boolean}|null}
 */
export function peekSaveSlot(slot = 'auto') {
  const store = getStore();
  if (!store) return null;
  const keys = getSaveSlotKeys(slot);
  for (const src of keys.sources) {
    const text = safeGet(store, src.key);
    if (text === null) continue;
    const parsed = parseStoredSave(text);
    if (!parsed || !isContinuable(parsed)) continue;
    try {
      const { state } = hydrateRawSave(parsed);
      return {
        slot: keys.slot,
        state,
        summary: summarizeSave(state),
        usedBackup: src.id !== 'primary',
      };
    } catch {
      continue;
    }
  }
  return null;
}

/**
 * Read-only summaries for both save slots ('manual' and 'auto').
 * @returns {{manual: ReturnType<typeof peekSaveSlot>, auto: ReturnType<typeof peekSaveSlot>}}
 */
export function listSaveSlots() {
  return {
    manual: peekSaveSlot('manual'),
    auto: peekSaveSlot('auto'),
  };
}

/**
 * A save with a party or a location (anything else is not worth continuing / rewriting).
 * @param {RawSave|null|undefined} parsed
 * @returns {boolean}
 */
function isContinuable(parsed) {
  return Boolean(
    parsed &&
      ((Array.isArray(parsed.party) && parsed.party.length > 0) ||
        (typeof parsed.locationId === 'string' && parsed.locationId.trim().length > 0))
  );
}

/**
 * True when a continuable save (primary or backup) is stored.
 * When `slot` is provided ('auto' | 'manual'), checks only that slot; otherwise checks any slot.
 * @param {SaveSlot} [slot]
 * @returns {boolean}
 */
export function hasSave(slot) {
  const store = getStore();
  if (!store) return false;
  if (slot === 'auto' || slot === 'manual') {
    return isContinuable(findStoredSave(store, getSaveSlotKeys(slot))?.parsed);
  }
  return (
    isContinuable(findStoredSave(store, SLOT_KEYS.auto)?.parsed) ||
    isContinuable(findStoredSave(store, SLOT_KEYS.manual)?.parsed)
  );
}

/**
 * Remove a save, its backups and any half-finished write.
 * When `slot` is given ('auto' | 'manual'), clears only that slot; otherwise clears all slots.
 * @param {{slot?: SaveSlot}} [opts]
 */
export function clearSave({ slot } = {}) {
  const store = getStore();
  if (!store) return;
  const slotsToClear = slot === 'auto' || slot === 'manual' ? [slot] : SAVE_SLOTS;
  for (const s of slotsToClear) {
    const keys = getSaveSlotKeys(s);
    for (const key of [keys.primary, keys.temp, ...keys.backups]) safeRemove(store, key);
  }
}

// ---------------------------------------------------------------------------
// Export / import
// ---------------------------------------------------------------------------

/**
 * Pretty-printed export file for `state` (a live state) or, when omitted, for the stored save
 * (best valid of primary / backups in `slot`, falling back to the other slot when `slot` is omitted).
 * Returns null when there is nothing to export.
 * @param {object|null} [state]
 * @param {{slot?: SaveSlot}} [opts]
 * @returns {string|null}
 */
export function exportSaveJson(state, { slot } = {}) {
  /** @type {RawSave|null} */
  let payload = null;
  if (state && typeof state === 'object') {
    payload = buildSavePayload(state);
  } else {
    const store = getStore();
    const found = store
      ? slot === 'auto' || slot === 'manual'
        ? findStoredSave(store, getSaveSlotKeys(slot))
        : findStoredSave(store, SLOT_KEYS.auto) || findStoredSave(store, SLOT_KEYS.manual)
      : null;
    if (!found) return null;
    try {
      payload = serializeSaveState(hydrateRawSave(found.parsed).state);
    } catch (err) {
      console.warn('Failed to export save:', err);
      return null;
    }
  }
  return JSON.stringify(
    {
      format: SAVE_EXPORT_FORMAT,
      formatVersion: SAVE_EXPORT_FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      save: payload,
    },
    null,
    2
  );
}

/**
 * `copolla-verse-save-2026-12-19-1405.json`
 * @param {Date} [date]
 * @returns {string}
 */
export function exportSaveFilename(date = new Date()) {
  /** @param {number} n */
  const p = (n) => String(n).padStart(2, '0');
  return `copolla-verse-save-${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}.json`;
}

/**
 * Short description of a (runtime) save for confirm prompts.
 * @param {Partial<SaveState>|Record<string, any>|null|undefined} state
 * @returns {SaveSummary}
 */
export function summarizeSave(state) {
  /** @param {unknown} v */
  const size = (v) => (v instanceof Set ? v.size : Array.isArray(v) ? v.length : 0);
  return {
    playerName: state?.playerName || 'JOE',
    badgeCount: size(state?.badges),
    partyCount: size(state?.party),
    caughtCount: size(state?.joedexCaught),
    playTimeSec: Math.max(0, Number(state?.playTimeSec) || 0),
    locationId: state?.locationId || null,
    savedAt: Number(state?.savedAt) || null,
  };
}

/**
 * @param {unknown} v
 * @returns {string}
 */
function describeJsonType(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'a list';
  return `a ${typeof v}`;
}

/**
 * Validate + normalize an exported save (or a raw save object as stored in localStorage).
 * Returns { ok: true, state, summary, written } or { ok: false, error } with a player-facing
 * message. With write: true (default) the imported save replaces the stored save in `slot`
 * (default 'auto'); the previous save in that slot is kept as backup 1 by the normal rotation.
 * @param {unknown} text  file contents
 * @param {{write?: boolean, slot?: SaveSlot}} [opts]
 * @returns {ImportResult}
 */
export function importSaveJson(text, { write = true, slot = 'auto' } = {}) {
  /**
   * @param {string} error
   * @returns {ImportResult}
   */
  const fail = (error) => ({ ok: false, error });
  if (typeof text !== 'string' || !text.trim()) return fail('The file is empty.');
  if (text.length > MAX_IMPORT_BYTES) return fail('The file is too large to be a save file.');
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return fail(`The file is not valid JSON (${err?.message || 'parse error'}).`);
  }
  if (!isPlainObject(parsed)) {
    return fail(`Expected a save object but the file contains ${describeJsonType(parsed)}.`);
  }
  let raw = parsed;
  if ('format' in parsed) {
    if (parsed.format !== SAVE_EXPORT_FORMAT) {
      return fail(`Unrecognised file format "${String(parsed.format).slice(0, 40)}".`);
    }
    if (!isPlainObject(parsed.save)) return fail('The export file has no save data in it.');
    raw = parsed.save;
  }
  if ('version' in raw) {
    const v = Number(raw.version);
    if (!Number.isInteger(v) || v < 1) return fail('The save has an invalid version number.');
    if (v > CURRENT_SAVE_VERSION) {
      return fail(`This save was made by a newer version of the game (save v${v}, game v${CURRENT_SAVE_VERSION}).`);
    }
  }
  if (!isContinuable(raw)) {
    return fail('This does not look like a Copolla-verse save (it has no location or party).');
  }
  const typeErrors = validateRawSaveTypes(raw);
  if (typeErrors.length > 0) {
    const more = typeErrors.length > 3 ? ` (+${typeErrors.length - 3} more)` : '';
    return fail(`The save is damaged: ${typeErrors.slice(0, 3).join('; ')}${more}.`);
  }
  let state;
  try {
    state = repairLoadedState(hydrateRawSave(raw).state).state;
  } catch (err) {
    console.warn('Failed to import save:', err);
    return fail('The save could not be read.');
  }
  if (write && !writeSave(state, { slot })) {
    return fail('The save is valid but could not be written to browser storage (is it full or blocked?).');
  }
  return { ok: true, state, summary: summarizeSave(state), written: Boolean(write), fromVersion: rawSaveVersion(raw) };
}

// ---------------------------------------------------------------------------
// Load-time repair (pure)
// ---------------------------------------------------------------------------

/**
 * True when the party has at least one member and every member is at 0 HP.
 * @param {unknown} party
 * @returns {boolean}
 */
export function isPartyAllFainted(party) {
  return (
    Array.isArray(party) &&
    party.length > 0 &&
    party.every((c) => !c || typeof c !== 'object' || !(Number(c.hp) > 0))
  );
}

/**
 * Fully healed copy of a creature (HP, status, PP). Non-objects are returned as is.
 * @param {Creature} c
 * @returns {Creature}
 */
export function healCreature(c) {
  if (!c || typeof c !== 'object') return c;
  const maxHp = Math.max(1, Number(c.maxHp) || 1);
  return {
    ...c,
    hp: maxHp,
    status: null,
    statusTurns: 0,
    moves: Array.isArray(c.moves)
      ? c.moves.map((m) => (m && typeof m === 'object' ? { ...m, pp: Number(m.maxPp) || m.pp || 0 } : m))
      : c.moves,
  };
}

/**
 * @param {unknown} pos
 * @param {string[]} keys
 * @returns {boolean} true when every key of `pos` holds a finite number (no coercion)
 */
function finitePos(pos, keys) {
  return isPlainObject(pos) && keys.every((k) => Number.isFinite(pos[k]));
}

/**
 * Pure repair of a loaded runtime state. Never mutates `state`.
 *  - all-fainted party: healed, field-only flags (surf/bike/safari) cleared, and
 *    placeAtHealCenter = true so the caller moves the player (see resolveRepairPlacement)
 *  - non-finite playerPos / playerYaw / interiorPos: replaced with defaults
 * Returns { state, repairs: string[], placeAtHealCenter }.
 * @param {SaveState} state
 * @returns {{state: SaveState, repairs: string[], placeAtHealCenter: boolean}}
 */
export function repairLoadedState(state) {
  /** @type {string[]} */
  const repairs = [];
  if (!state || typeof state !== 'object') return { state, repairs, placeAtHealCenter: false };
  const out = { ...state };
  let placeAtHealCenter = false;

  if (isPartyAllFainted(out.party)) {
    out.party = out.party.map(healCreature);
    out.surfActive = false;
    out.bikeActive = false;
    out.safari = null;
    placeAtHealCenter = true;
    repairs.push('party');
  }
  if (!finitePos(out.playerPos, ['x', 'z'])) {
    out.playerPos = { ...DEFAULT_PLAYER_POS };
    repairs.push('playerPos');
  }
  if (typeof out.playerYaw !== 'number' || !Number.isFinite(out.playerYaw)) {
    out.playerYaw = DEFAULT_PLAYER_YAW;
    repairs.push('playerYaw');
  }
  if (out.interiorPos !== null && out.interiorPos !== undefined && !finitePos(out.interiorPos, ['x', 'z', 'yaw'])) {
    /** @type {Record<string, any>} */
    const p = isPlainObject(out.interiorPos) ? out.interiorPos : {};
    out.interiorPos = {
      x: Number.isFinite(p.x) ? p.x : 0,
      z: Number.isFinite(p.z) ? p.z : 0,
      yaw: Number.isFinite(p.yaw) ? p.yaw : 0,
    };
    repairs.push('interiorPos');
  }
  return { state: out, repairs, placeAtHealCenter };
}

/** @typedef {{x: number, z: number, yaw?: number}} PlacementPoint */

/**
 * Map knowledge for resolveRepairPlacement() (see its comment).
 * @typedef {object} RepairWorld
 * @property {(doorId: string) => PlacementPoint|null|undefined} [getDoorExitPosition]
 * @property {(x: number, z: number) => boolean} [isWalkable]
 * @property {(x: number, z: number) => PlacementPoint|null|undefined} [findNearestWalkable]
 * @property {PlacementPoint|null} [fallback]
 */

/**
 * @typedef {{locationId: 'overworld', interiorPos: null, returnDoorId: null, playerPos: Vec2XZ, playerYaw: number}} PlacementPatch
 */

/** Anything whose x / z coerce to finite numbers (see finiteXZ). @typedef {{x: any, z: any, yaw?: any}} LooseXZ */

/**
 * True when p.x and p.z coerce to finite numbers.
 * @param {any} p
 * @returns {p is LooseXZ}
 */
function finiteXZ(p) {
  return Boolean(p) && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.z));
}

/**
 * Where the player should stand after load repair. Pure: `world` supplies the map knowledge.
 *   world.getDoorExitPosition(doorId) -> { x, z, yaw? }   (required for heal-center placement)
 *   world.isWalkable(x, z) -> boolean                       (optional)
 *   world.findNearestWalkable(x, z) -> { x, z } | null      (optional)
 *   world.fallback -> { x, z, yaw? }                        (optional, e.g. Pallet Town)
 * Returns a patch { locationId, interiorPos, returnDoorId, playerPos, playerYaw } to apply to
 * the state, or null when nothing needs to move.
 * @param {Partial<SaveState>|null|undefined} state
 * @param {{placeAtHealCenter?: boolean}} [opts]
 * @param {RepairWorld} [world]
 * @returns {PlacementPatch|null}
 */
export function resolveRepairPlacement(state, { placeAtHealCenter = false } = {}, world = {}) {
  if (!state || typeof state !== 'object') return null;
  /**
   * @param {any} p
   * @returns {p is LooseXZ}
   */
  const walkable = (p) => finiteXZ(p) && (typeof world.isWalkable !== 'function' || world.isWalkable(p.x, p.z));
  /**
   * @param {LooseXZ} p
   * @param {unknown} yaw
   * @returns {PlacementPatch}
   */
  const overworldAt = (p, yaw) => ({
    locationId: 'overworld',
    interiorPos: null,
    returnDoorId: null,
    playerPos: { x: Number(p.x), z: Number(p.z) },
    playerYaw: Number.isFinite(Number(yaw)) ? Number(yaw) : DEFAULT_PLAYER_YAW,
  });
  const healExit = () => {
    if (typeof world.getDoorExitPosition !== 'function') return null;
    const exit = world.getDoorExitPosition(state.lastHealCenterDoorId || 'house_1f');
    return walkable(exit) ? exit : null;
  };
  const fallback = () => (finiteXZ(world.fallback) ? overworldAt(world.fallback, world.fallback.yaw) : null);

  if (placeAtHealCenter) {
    const exit = healExit();
    return exit ? overworldAt(exit, exit.yaw) : fallback();
  }
  if (state.locationId !== 'overworld' || typeof world.isWalkable !== 'function') return null;
  if (walkable(state.playerPos)) return null;
  const near = finiteXZ(state.playerPos) ? world.findNearestWalkable?.(state.playerPos.x, state.playerPos.z) : null;
  if (walkable(near)) return overworldAt(near, state.playerYaw);
  const exit = healExit();
  return exit ? overworldAt(exit, exit.yaw) : fallback();
}

// ---------------------------------------------------------------------------

/**
 * @param {unknown} val
 * @returns {Set<string>}
 */
function toSet(val) {
  if (val instanceof Set) return new Set(val);
  if (Array.isArray(val)) return new Set(val);
  return new Set();
}

/**
 * Register a caught creature in the dex and put it in the party (or the PC box when full).
 * Repairs non-Set dex fields and missing party / box arrays on the way.
 * @param {SaveState|null|undefined} state  mutated
 * @param {Creature|null|undefined} creature
 * @returns {{location: 'party'|'pcBox', index: number}|null}
 */
export function addCreatureToCollection(state, creature) {
  if (!state || !creature) return null;
  if (!(state.joedexCaught instanceof Set)) {
    state.joedexCaught = toSet(state.joedexCaught);
  }
  if (!(state.joedexSeen instanceof Set)) {
    state.joedexSeen = toSet(state.joedexSeen);
  }
  state.joedexCaught.add(creature.speciesId);
  state.joedexSeen.add(creature.speciesId);

  if (!Array.isArray(state.party)) state.party = [];
  if (!Array.isArray(state.pcBox)) state.pcBox = [];

  if (state.party.length < 6) {
    state.party.push(creature);
    return { location: 'party', index: state.party.length - 1 };
  }
  state.pcBox.push(creature);
  return { location: 'pcBox', index: state.pcBox.length - 1 };
}
