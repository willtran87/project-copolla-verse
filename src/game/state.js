/**
 * The game state store (`state`), stored options, and small state helpers (badges, key items, party lead, league gauntlet).
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as creaturesMod from '../data/creatures.js';
import { KANTO_TOWNS } from '../data/kantoMapData.js';
import { createDefaultSave } from '../engine/saveSystem.js';
import { syncInteriorsState } from './worldSync.js';
import { gameState } from './gameState.js';
const {
  getDisplayName,
} = creaturesMod;

const OPTIONS_STORAGE_KEY = 'copolla_verse_options_v1';

export function loadStoredOptions() {
  try {
    const raw = localStorage.getItem(OPTIONS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function persistStoredOptions(opts) {
  try {
    localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify(opts));
  } catch {
    // Ignore storage errors
  }
}

export const PALLET_FLY_X = KANTO_TOWNS[0]?.flyX ?? -160.3;

export const PALLET_FLY_Z = KANTO_TOWNS[0]?.flyZ ?? 84.7;

export const WORLD_SAVE_VERSION = 'pokered_v1';

// Game state
const defaultSave = createDefaultSave();

export const state = {
  ...defaultSave,
  worldVersion: WORLD_SAVE_VERSION,
  options: { ...defaultSave.options, ...(loadStoredOptions() || {}) },
  activeWildRef: null,
  activeBattleMeta: null,
  returnLocationId: 'overworld',
  returnInteriorPos: null,
};

// `state.mode`: 'LOADING' | 'OPENING' | 'PROF_INTRO' | 'STARTER' | 'OVERWORLD' | 'INTERIOR' |
// 'BATTLE' | 'EVOLUTION' | 'HALL_OF_FAME'. An accessor so the game-state machine hears every
// mode change (it flushes a deferred save once the field is back). Reads/writes stay plain.
let currentMode = 'LOADING';
Object.defineProperty(state, 'mode', {
  enumerable: true,
  configurable: false,
  get: () => currentMode,
  set: (next) => {
    if (next === currentMode) return;
    currentMode = next;
    gameState.notifyModeChange();
  },
});
gameState.configure({ getMode: () => currentMode });

export function getHmUserName() {
  const c = (state.party || []).find((p) => p && (p.hp ?? 0) > 0) || state.party?.[0];
  return c ? getDisplayName(c) : 'Your Copollamon';
}

export function hasBadge(id) {
  if (state.badges instanceof Set) return state.badges.has(id);
  return Array.isArray(state.badges) && state.badges.includes(id);
}

export function addBadge(id) {
  if (!id || hasBadge(id)) return false;
  if (state.badges instanceof Set) state.badges.add(id);
  else state.badges.push(id);
  return true;
}

export function badgeCount() {
  if (state.badges instanceof Set) return state.badges.size;
  return Array.isArray(state.badges) ? state.badges.length : 0;
}

export function hasKeyItem(id) {
  if (!id) return false;
  if (state.keyItems instanceof Set) return state.keyItems.has(id);
  return Array.isArray(state.keyItems) && state.keyItems.includes(id);
}

export function addKeyItem(id) {
  if (!id) return false;
  if (state.keyItems instanceof Set) {
    if (state.keyItems.has(id)) return false;
    state.keyItems.add(id);
    return true;
  }
  if (!Array.isArray(state.keyItems)) state.keyItems = [];
  if (state.keyItems.includes(id)) return false;
  state.keyItems.push(id);
  return true;
}

export function removeKeyItem(id) {
  if (!id) return false;
  if (state.keyItems instanceof Set) {
    return state.keyItems.delete(id);
  }
  if (!Array.isArray(state.keyItems)) return false;
  const before = state.keyItems.length;
  state.keyItems = state.keyItems.filter((k) => k !== id);
  return state.keyItems.length !== before;
}

export function getBestFishingRod() {
  if (hasKeyItem('super_rod')) return 'super_rod';
  if (hasKeyItem('good_rod')) return 'good_rod';
  if (hasKeyItem('old_rod')) return 'old_rod';
  return null;
}

export function getLeadLevel() {
  const lead = state.party.find((c) => c && c.hp > 0) || state.party[0];
  return lead?.level ?? 1;
}

export function ensureStateSet(prop) {
  if (!(state[prop] instanceof Set)) {
    state[prop] = new Set(state[prop] || []);
  }
  return state[prop];
}

const LEAGUE_GAUNTLET_IDS = ['e4_lorelei', 'e4_bruno', 'e4_agatha', 'e4_lance', 'champion_rival'];

export function resetLeagueGauntlet() {
  if (!(state.defeatedTrainers instanceof Set)) return false;
  let cleared = false;
  for (const id of LEAGUE_GAUNTLET_IDS) {
    if (state.defeatedTrainers.delete(id)) cleared = true;
  }
  if (cleared) syncInteriorsState();
  return cleared;
}
