/**
 * Save storage: schema-driven write/load (see saveSchema.js), corruption-resistant writes with
 * two rotating backups, JSON export/import, and pure load-time repair helpers.
 *
 * Storage layout (localStorage):
 *   SAVE_KEY            the current save
 *   SAVE_KEY__tmp       scratch copy, only present while a write is in flight
 *   SAVE_KEY__bak1/2    the previous two good saves (bak1 newest)
 *
 * Write: serialize -> write tmp -> re-read + parse tmp -> rotate primary into bak1 (bak1 into
 * bak2) -> write primary -> verify -> drop tmp. If anything before the primary write fails the
 * old primary is untouched. Load: first parseable of primary, bak1, bak2; which one was used is
 * reported by getLastLoadInfo().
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

export const SAVE_KEY = 'copolla_verse_save_v2';
export const SAVE_TEMP_KEY = `${SAVE_KEY}__tmp`;
export const SAVE_BACKUP_KEYS = Object.freeze([`${SAVE_KEY}__bak1`, `${SAVE_KEY}__bak2`]);

/** `format` tag of exported files (the save itself sits under `save`). */
export const SAVE_EXPORT_FORMAT = 'copolla-verse-save';
const SAVE_EXPORT_FORMAT_VERSION = 1;
/** Anything bigger than this is not a save file (real saves are well under 1 MB). */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

const SOURCES = Object.freeze([
  { id: 'primary', key: SAVE_KEY },
  { id: 'backup1', key: SAVE_BACKUP_KEYS[0] },
  { id: 'backup2', key: SAVE_BACKUP_KEYS[1] },
]);

function getStore() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function safeGet(store, key) {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

function safeRemove(store, key) {
  try {
    store.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

/** Parsed save object, or null when the text is not JSON or not an object. */
function parseStoredSave(text) {
  if (typeof text !== 'string' || !text) return null;
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function isQuotaError(err) {
  return Boolean(
    err &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22 ||
        err.code === 1014)
  );
}

/** setItem + read-back check. Returns 'ok' | 'quota' | 'error'. */
function writeVerified(store, key, json) {
  try {
    store.setItem(key, json);
  } catch (err) {
    return isQuotaError(err) ? 'quota' : 'error';
  }
  const back = safeGet(store, key);
  return back === json && parseStoredSave(back) ? 'ok' : 'error';
}

/** writeVerified, retrying once after dropping the oldest backup when storage is full. */
function writeWithQuotaRetry(store, key, json) {
  let res = writeVerified(store, key, json);
  if (res === 'quota' && safeGet(store, SAVE_BACKUP_KEYS[1]) !== null) {
    safeRemove(store, SAVE_BACKUP_KEYS[1]);
    res = writeVerified(store, key, json);
  }
  return res === 'ok';
}

function rotateBackups(store, newJson) {
  const prev = safeGet(store, SAVE_KEY);
  if (prev === null || prev === newJson || !parseStoredSave(prev)) return;
  const b1 = safeGet(store, SAVE_BACKUP_KEYS[0]);
  try {
    if (b1 !== null && parseStoredSave(b1)) store.setItem(SAVE_BACKUP_KEYS[1], b1);
  } catch {
    // A failed bak2 copy must not block the save.
  }
  try {
    store.setItem(SAVE_BACKUP_KEYS[0], prev);
  } catch {
    // Same for bak1: the old primary is still in place until the promote below succeeds.
  }
}

function commitJson(store, json) {
  if (!writeWithQuotaRetry(store, SAVE_TEMP_KEY, json)) {
    safeRemove(store, SAVE_TEMP_KEY);
    return false;
  }
  rotateBackups(store, json);
  const ok = writeWithQuotaRetry(store, SAVE_KEY, json);
  safeRemove(store, SAVE_TEMP_KEY);
  return ok;
}

/** Schema-normalized JSON payload for a live state (version + savedAt stamped now). */
export function buildSavePayload(state) {
  const { state: canonical } = normalizeSaveState(state, 'save');
  return serializeSaveState(canonical);
}

export function createDefaultSave() {
  return createDefaultSaveState();
}

export function writeSave(state) {
  const store = getStore();
  if (!store || !state || typeof state !== 'object') return false;
  try {
    return commitJson(store, JSON.stringify(buildSavePayload(state)));
  } catch (err) {
    console.warn('Failed to write save:', err);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Load
// ---------------------------------------------------------------------------

function emptyLoadInfo() {
  return {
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

/** Details of the most recent loadSave() call (copy). */
export function getLastLoadInfo() {
  return { ...lastLoadInfo, corrupt: [...lastLoadInfo.corrupt], migrations: [...lastLoadInfo.migrations], repairs: [...lastLoadInfo.repairs] };
}

/** Raw (parsed) save -> migrated, normalized runtime state. Throws only on internal bugs. */
function hydrateRawSave(parsed) {
  const mig = migrateRawSave(parsed);
  const { state, changed, repairs } = normalizeSaveState(mig.data, 'load');
  return { state, mig, changed, repairs };
}

/** First parseable save among primary, bak1, bak2. */
function findStoredSave(store, info) {
  for (const src of SOURCES) {
    const text = safeGet(store, src.key);
    if (text === null) continue;
    const parsed = parseStoredSave(text);
    if (parsed) return { src, parsed };
    info?.corrupt.push(src.id);
  }
  return null;
}

export function loadSave() {
  const info = emptyLoadInfo();
  lastLoadInfo = info;
  const store = getStore();
  if (!store) return null;
  for (const src of SOURCES) {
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
      console.warn(`Failed to load save (${src.id}):`, err);
      info.corrupt.push(src.id);
      continue;
    }
    const { state, mig, changed, repairs } = hydrated;
    Object.assign(info, {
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
      info.rewritten = writeSave(state);
    }
    const repaired = repairLoadedState(state);
    info.repairs = Array.from(new Set([...repairs, ...repaired.repairs]));
    info.placeAtHealCenter = repaired.placeAtHealCenter;
    return repaired.state;
  }
  return null;
}

function isContinuable(parsed) {
  return Boolean(
    parsed &&
      ((Array.isArray(parsed.party) && parsed.party.length > 0) ||
        (typeof parsed.locationId === 'string' && parsed.locationId.trim().length > 0))
  );
}

export function hasSave() {
  const store = getStore();
  if (!store) return false;
  return isContinuable(findStoredSave(store)?.parsed);
}

/** Remove the save, its backups and any half-finished write (New Game). */
export function clearSave() {
  const store = getStore();
  if (!store) return;
  for (const key of [SAVE_KEY, SAVE_TEMP_KEY, ...SAVE_BACKUP_KEYS]) safeRemove(store, key);
}

// ---------------------------------------------------------------------------
// Export / import
// ---------------------------------------------------------------------------

/**
 * Pretty-printed export file for `state` (a live state) or, when omitted, for the stored save
 * (best valid of primary / backups). Returns null when there is nothing to export.
 */
export function exportSaveJson(state) {
  let payload = null;
  if (state && typeof state === 'object') {
    payload = buildSavePayload(state);
  } else {
    const store = getStore();
    const found = store ? findStoredSave(store) : null;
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

/** `copolla-verse-save-2026-12-19-1405.json` */
export function exportSaveFilename(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `copolla-verse-save-${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}.json`;
}

/** Short description of a (runtime) save for confirm prompts. */
export function summarizeSave(state) {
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

function describeJsonType(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'a list';
  return `a ${typeof v}`;
}

/**
 * Validate + normalize an exported save (or a raw save object as stored in localStorage).
 * Returns { ok: true, state, summary, written } or { ok: false, error } with a player-facing
 * message. With write: true (default) the imported save replaces the stored one; the previous
 * save is kept as backup 1 by the normal rotation.
 */
export function importSaveJson(text, { write = true } = {}) {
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
  if (write && !writeSave(state)) {
    return fail('The save is valid but could not be written to browser storage (is it full or blocked?).');
  }
  return { ok: true, state, summary: summarizeSave(state), written: Boolean(write), fromVersion: rawSaveVersion(raw) };
}

// ---------------------------------------------------------------------------
// Load-time repair (pure)
// ---------------------------------------------------------------------------

/** True when the party has at least one member and every member is at 0 HP. */
export function isPartyAllFainted(party) {
  return (
    Array.isArray(party) &&
    party.length > 0 &&
    party.every((c) => !c || typeof c !== 'object' || !(Number(c.hp) > 0))
  );
}

/** Fully healed copy of a creature (HP, status, PP). */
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

function finitePos(pos, keys) {
  return isPlainObject(pos) && keys.every((k) => Number.isFinite(pos[k]));
}

/**
 * Pure repair of a loaded runtime state. Never mutates `state`.
 *  - all-fainted party: healed, field-only flags (surf/bike/safari) cleared, and
 *    placeAtHealCenter = true so the caller moves the player (see resolveRepairPlacement)
 *  - non-finite playerPos / playerYaw / interiorPos: replaced with defaults
 * Returns { state, repairs: string[], placeAtHealCenter }.
 */
export function repairLoadedState(state) {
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
 */
export function resolveRepairPlacement(state, { placeAtHealCenter = false } = {}, world = {}) {
  if (!state || typeof state !== 'object') return null;
  const walkable = (p) => finiteXZ(p) && (typeof world.isWalkable !== 'function' || world.isWalkable(p.x, p.z));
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

function toSet(val) {
  if (val instanceof Set) return new Set(val);
  if (Array.isArray(val)) return new Set(val);
  return new Set();
}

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
