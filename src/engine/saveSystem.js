import { SPECIES, ensureCreatureFields } from '../data/creatures.js';

export const SAVE_KEY = 'copolla_verse_save_v2';

const DEFAULT_BAG = {
  joeball: 10,
  great_joeball: 0,
  ultra_joeball: 0,
  master_joeball: 0,
  potion: 3,
  super_potion: 0,
  hyper_potion: 0,
  antidote: 0,
  paralyze_heal: 0,
  burn_heal: 0,
  awakening: 0,
  full_heal: 1,
  ether: 0,
  revive: 0,
  repel: 0,
  rare_candy: 0,
  tm01_lotus_whip: 0,
  tm02_volt_surge: 0,
  tm03_draco_pulse: 0,
};

const DEFAULT_OPTIONS = {
  textSpeed: 'mid',
  battleAnims: true,
  battleStyle: 'shift',
  graphics: 'high',
  musicVol: 0.7,
  sfxVol: 0.85,
};

const DEFAULT_KEY_ITEMS = ['town_map', 'running_shoes'];

function toArray(val) {
  if (val instanceof Set) return Array.from(val);
  if (Array.isArray(val)) return val;
  return [];
}

function toSet(val) {
  if (val instanceof Set) return new Set(val);
  if (Array.isArray(val)) return new Set(val);
  return new Set();
}

function normalizeVisitedLandmarks(val) {
  const arr = toArray(val).filter((v) => typeof v === 'string' && v.trim());
  if (!arr.includes('village')) {
    arr.unshift('village');
  }
  return Array.from(new Set(arr));
}

function hydrateCreature(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!SPECIES[raw.speciesId]) return null;
  return ensureCreatureFields({ ...raw });
}

export function createDefaultSave() {
  return {
    version: 2,
    playerName: 'Joe',
    rivalName: 'Vance',
    trainerId: Math.floor(10000 + Math.random() * 89999),
    starterId: null,
    rivalStarterId: null,
    repelSteps: 0,
    visitedLandmarks: ['village'],
    party: [],
    pcBox: [],
    joedexCaught: new Set(),
    joedexSeen: new Set(),
    badges: [],
    keyItems: [...DEFAULT_KEY_ITEMS],
    hallOfFame: false,
    hallOfFameTeam: [],
    playTimeSec: 0,
    money: 500,
    bag: { ...DEFAULT_BAG },
    options: { ...DEFAULT_OPTIONS },
    defeatedTrainers: new Set(),
    collectedOrbs: new Set(),
    legendaryCaught: false,
    playerPos: { x: 0, z: -2 },
    playerYaw: Math.PI,
    savedAt: Date.now(),
  };
}

export function writeSave(state) {
  if (typeof localStorage === 'undefined' || !state) return false;
  try {
    const hallOfFameTeam = Array.isArray(state.hallOfFameTeam) ? state.hallOfFameTeam : [];
    const payload = {
      version: 2,
      playerName: typeof state.playerName === 'string' && state.playerName.trim() ? state.playerName.trim() : 'Joe',
      rivalName: typeof state.rivalName === 'string' && state.rivalName.trim() ? state.rivalName.trim() : 'Vance',
      trainerId: Number.isFinite(Number(state.trainerId))
        ? Number(state.trainerId)
        : Math.floor(10000 + Math.random() * 89999),
      starterId: typeof state.starterId === 'string' && state.starterId.trim() ? state.starterId.trim() : null,
      rivalStarterId:
        typeof state.rivalStarterId === 'string' && state.rivalStarterId.trim()
          ? state.rivalStarterId.trim()
          : null,
      repelSteps: Math.max(0, Math.floor(Number(state.repelSteps) || 0)),
      visitedLandmarks: normalizeVisitedLandmarks(state.visitedLandmarks),
      party: Array.isArray(state.party) ? state.party : [],
      pcBox: Array.isArray(state.pcBox) ? state.pcBox : [],
      joedexCaught: toArray(state.joedexCaught),
      joedexSeen: toArray(state.joedexSeen),
      badges: toArray(state.badges),
      keyItems: Array.isArray(state.keyItems) ? [...state.keyItems] : [...DEFAULT_KEY_ITEMS],
      hallOfFame: Boolean(state.hallOfFame || hallOfFameTeam.length > 0),
      hallOfFameTeam,
      playTimeSec: Math.max(0, Number(state.playTimeSec) || 0),
      money: Math.max(0, Number(state.money ?? 500)),
      bag: { ...DEFAULT_BAG, ...(state.bag || {}) },
      options: { ...DEFAULT_OPTIONS, ...(state.options && typeof state.options === 'object' ? state.options : {}) },
      defeatedTrainers: toArray(state.defeatedTrainers),
      collectedOrbs: toArray(state.collectedOrbs),
      legendaryCaught: Boolean(state.legendaryCaught),
      playerPos: state.playerPos
        ? { x: Number(state.playerPos.x) || 0, z: Number(state.playerPos.z) || -2 }
        : { x: 0, z: -2 },
      playerYaw: Number(state.playerYaw ?? Math.PI),
      savedAt: Date.now(),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.warn('Failed to write save:', err);
    return false;
  }
}

export function loadSave() {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const defaults = createDefaultSave();
    const party = (Array.isArray(parsed.party) ? parsed.party : [])
      .map(hydrateCreature)
      .filter(Boolean);
    const pcBox = (Array.isArray(parsed.pcBox) ? parsed.pcBox : [])
      .map(hydrateCreature)
      .filter(Boolean);
    const hallOfFameTeam = Array.isArray(parsed.hallOfFameTeam)
      ? parsed.hallOfFameTeam.map(hydrateCreature).filter(Boolean)
      : defaults.hallOfFameTeam;

    return {
      ...defaults,
      version: parsed.version || 2,
      playerName: typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.trim()
        : defaults.playerName,
      rivalName: typeof parsed.rivalName === 'string' && parsed.rivalName.trim()
        ? parsed.rivalName.trim()
        : defaults.rivalName,
      trainerId: Number.isFinite(Number(parsed.trainerId))
        ? Number(parsed.trainerId)
        : defaults.trainerId,
      starterId: typeof parsed.starterId === 'string' && parsed.starterId.trim()
        ? parsed.starterId.trim()
        : defaults.starterId,
      rivalStarterId: typeof parsed.rivalStarterId === 'string' && parsed.rivalStarterId.trim()
        ? parsed.rivalStarterId.trim()
        : defaults.rivalStarterId,
      repelSteps: Math.max(0, Math.floor(Number(parsed.repelSteps ?? defaults.repelSteps) || 0)),
      visitedLandmarks: normalizeVisitedLandmarks(parsed.visitedLandmarks),
      party,
      pcBox,
      joedexCaught: toSet(parsed.joedexCaught),
      joedexSeen: toSet(parsed.joedexSeen),
      badges: toArray(parsed.badges),
      keyItems: Array.isArray(parsed.keyItems) ? parsed.keyItems : [...defaults.keyItems],
      hallOfFame: Boolean(parsed.hallOfFame || hallOfFameTeam.length > 0),
      hallOfFameTeam,
      playTimeSec: Math.max(0, Number(parsed.playTimeSec ?? defaults.playTimeSec) || 0),
      money: Math.max(0, Number(parsed.money ?? defaults.money)),
      bag: { ...DEFAULT_BAG, ...(parsed.bag && typeof parsed.bag === 'object' ? parsed.bag : {}) },
      options: { ...defaults.options, ...(parsed.options && typeof parsed.options === 'object' ? parsed.options : {}) },
      defeatedTrainers: toSet(parsed.defeatedTrainers),
      collectedOrbs: toSet(parsed.collectedOrbs),
      legendaryCaught: Boolean(parsed.legendaryCaught),
      playerPos: parsed.playerPos
        ? { x: Number(parsed.playerPos.x) || 0, z: Number(parsed.playerPos.z) || -2 }
        : defaults.playerPos,
      playerYaw: Number.isFinite(parsed.playerYaw) ? parsed.playerYaw : defaults.playerYaw,
      savedAt: Number(parsed.savedAt) || Date.now(),
    };
  } catch (err) {
    console.warn('Failed to load save:', err);
    return null;
  }
}

export function hasSave() {
  if (typeof localStorage === 'undefined') return false;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && Array.isArray(parsed.party) && parsed.party.length > 0);
  } catch {
    return false;
  }
}

export function clearSave() {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore storage errors
  }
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
