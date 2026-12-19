/**
 * Options apply/persist, save summary, save toast, saveGame and applySaveData.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import { isInsideWalkableFootprint } from '../data/kantoMapData.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { createDefaultSave, listSaveSlots, writeSave } from '../engine/saveSystem.js';
import { G } from '../game/context.js';
import { gameState } from '../game/gameState.js';
import { aq, uiRoot } from '../game/scene.js';
import {
  hasBadge,
  loadStoredOptions,
  PALLET_FLY_X,
  PALLET_FLY_Z,
  persistStoredOptions,
  state,
  WORLD_SAVE_VERSION,
} from '../game/state.js';

export function applyOptions(nextOptions = {}, { persist = true } = {}) {
  const merged = { ...state.options, ...(nextOptions || {}) };
  state.options = merged;
  // Graphics used to be 'high' | 'balanced'; map the legacy value so the Options UI shows it.
  if (merged.graphics === 'balanced') merged.graphics = 'medium';
  if (!['auto', 'high', 'medium', 'low'].includes(merged.graphics)) merged.graphics = 'auto';

  // 'auto' adapts to frame time; 'high' | 'medium' | 'low' fix the level ('balanced' = medium).
  aq.setOverride(merged.graphics);
  G.overworld?.applyGraphicsQuality?.(aq.getState().foliage);

  if (typeof merged.musicVol === 'number') {
    audio.setMusicVolume?.(merged.musicVol);
  }
  if (typeof merged.sfxVol === 'number') {
    audio.setSfxVolume?.(merged.sfxVol);
  }
  G.dialogueUI?.setSpeed?.(merged.textSpeed || 'mid');
  G.battleUI?.setTextSpeed?.(merged.textSpeed || 'mid');
  // Key rebinding (Options > Controls). sanitizeBindings() inside makes bad/missing data safe.
  merged.keyBindings = input.setBindings(merged.keyBindings);
  G.battle?.setOptions?.(merged);

  if (persist) {
    persistStoredOptions(merged);
    // Options also live in OPTIONS_STORAGE_KEY (which wins on load), so only rewrite the save
    // from the field, via saveGame() so the current position is recorded rather than a stale one.
    if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') {
      saveGame(false);
    }
  }
}

function formatSlotSummary(entry) {
  if (!entry?.state) return null;
  const saved = entry.state;
  const badgeTotal = saved.badges instanceof Set ? saved.badges.size : Array.isArray(saved.badges) ? saved.badges.length : 0;
  const caughtTotal =
    saved.joedexCaught instanceof Set
      ? saved.joedexCaught.size
      : Array.isArray(saved.joedexCaught)
      ? saved.joedexCaught.length
      : 0;
  return {
    slot: entry.slot,
    label: entry.slot === 'manual' ? 'MANUAL SAVE' : 'AUTO SAVE',
    usedBackup: Boolean(entry.usedBackup),
    ...saved,
    lead: saved.party?.[0] || null,
    badgeCount: badgeTotal,
    caughtCount: caughtTotal,
  };
}

export function getSaveSummary() {
  const rawSlots = listSaveSlots();
  const manual = formatSlotSummary(rawSlots.manual);
  const auto = formatSlotSummary(rawSlots.auto);
  if (!manual && !auto) {
    return { hasSave: false, activeSlot: null, slots: { manual: null, auto: null } };
  }
  const activeSlot =
    manual && auto
      ? (Number(manual.savedAt) || 0) >= (Number(auto.savedAt) || 0)
        ? 'manual'
        : 'auto'
      : manual
      ? 'manual'
      : 'auto';
  const primary = activeSlot === 'manual' ? manual : auto;
  return {
    hasSave: true,
    activeSlot,
    slots: { manual, auto },
    ...primary,
  };
}

let saveToastEl = null;

let saveToastPhaseTimer = null;

let saveToastHideTimer = null;

function ensureSaveToastStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-save-toast-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-save-toast-styles';
  style.textContent = `
    .joe-save-toast {
      position: fixed;
      top: 66px;
      left: 50%;
      transform: translate(-50%, -8px);
      display: inline-flex;
      align-items: center;
      gap: 9px;
      padding: 8px 14px;
      background: #f8f8f0;
      color: #181818;
      border: 3px solid #181818;
      box-shadow: inset 0 0 0 2px #f8f8f0, inset 0 0 0 4px #181818, 0 8px 22px rgba(2, 6, 23, 0.35);
      border-radius: 6px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 10px;
      line-height: 1.3;
      letter-spacing: 0.04em;
      z-index: 60;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.18s ease, transform 0.18s ease, border-color 0.2s ease;
    }
    .joe-save-toast.is-visible {
      opacity: 1;
      transform: translate(-50%, 0);
    }
    .joe-save-toast.is-saved {
      border-color: #15803d;
      box-shadow: inset 0 0 0 2px #f8f8f0, inset 0 0 0 4px #15803d, 0 8px 22px rgba(21, 128, 61, 0.28);
    }
    .joe-save-ball {
      width: 18px;
      height: 18px;
      flex-shrink: 0;
      display: block;
    }
    .joe-save-ball.spinning {
      animation: copollaJoeballSpin 0.65s linear infinite;
    }
    @keyframes copollaJoeballSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
  `;
  document.head.appendChild(style);
}

function buildMiniJoeballSvg(spinning = false) {
  return `
    <svg class="joe-save-ball${spinning ? ' spinning' : ''}" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#f8fafc" stroke="#181818" stroke-width="2" />
      <path d="M1.8 12a10.2 10.2 0 0 1 20.4 0Z" fill="#dc2626" stroke="#181818" stroke-width="1.6" />
      <line x1="1.8" y1="12" x2="22.2" y2="12" stroke="#181818" stroke-width="2.4" />
      <circle cx="12" cy="12" r="3.4" fill="#facc15" stroke="#181818" stroke-width="1.8" />
    </svg>
  `;
}

function showSaveToast(phase = 'saved', slot = 'manual') {
  if (typeof document === 'undefined') return;
  ensureSaveToastStyles();
  if (!saveToastEl) {
    saveToastEl = document.createElement('div');
    saveToastEl.id = 'joe-save-toast';
    saveToastEl.className = 'joe-save-toast';
    saveToastEl.setAttribute('role', 'status');
    saveToastEl.setAttribute('aria-live', 'polite');
    (uiRoot || document.body).appendChild(saveToastEl);
  }
  const isSaving = phase === 'saving';
  const slotText = slot === 'manual' ? 'Manual Save Slot' : "Joe's Adventure";
  saveToastEl.classList.toggle('is-saved', !isSaving);
  saveToastEl.innerHTML = `${buildMiniJoeballSvg(isSaving)}<span>${
    isSaving ? `Saving to ${slotText}...` : `Saved to ${slotText}!`
  }</span>`;
  saveToastEl.classList.add('is-visible');
  if (saveToastHideTimer) clearTimeout(saveToastHideTimer);
  if (!isSaving) {
    saveToastHideTimer = setTimeout(() => {
      saveToastEl?.classList.remove('is-visible');
    }, 2400);
  }
}

/**
 * Save the game. This is the only path to `writeSave()`. Saves are written only in a stable
 * field state (gameState.canSave(): OVERWORLD / INTERIOR with no room fade or battle swirl
 * running, menus and field scripts included). Requested anywhere else (BATTLE, EVOLUTION,
 * HALL_OF_FAME, TITLE / INTRO, mid-transition) the save is queued and written as soon as the
 * field is back, so the location, party and flags in it are always coherent.
 * Intentional player saves (`showToast = true`) write to the `'manual'` slot; silent autosaves
 * (`showToast = false`) write to the `'auto'` slot so they never overwrite the manual slot.
 * @param {boolean} [showToast=false]
 * @param {'auto'|'manual'} [slot]
 * @returns {boolean} true if written now; false if it failed or was deferred.
 */
export function saveGame(showToast = false, slot = showToast ? 'manual' : 'auto') {
  return gameState.requestSave({ showToast, slot }).ok;
}

/** The raw write, run by the game-state machine when saving is allowed. */
function writeSaveNow(showToast = false, slot = showToast ? 'manual' : 'auto') {
  const targetSlot = slot === 'manual' ? 'manual' : 'auto';
  if (state.mode === 'INTERIOR' && G.interiors?.activeRoomId) {
    state.locationId = G.interiors.activeRoomId;
    state.returnDoorId = G.interiors?.getExitReturnDoorId?.() || state.returnDoorId || null;
    if (G.interiors.trainerPos) {
      state.interiorPos = {
        x: G.interiors.trainerPos.x,
        z: G.interiors.trainerPos.z,
        yaw: G.interiors.trainerYaw ?? 0,
      };
    }
  } else if (state.mode === 'OVERWORLD' && G.overworld?.trainerPos) {
    state.locationId = 'overworld';
    state.interiorPos = null;
    state.returnDoorId = null;
    state.playerPos = { x: G.overworld.trainerPos.x, z: G.overworld.trainerPos.z };
    state.playerYaw = G.overworld.trainerYaw;
  }
  state.worldVersion = WORLD_SAVE_VERSION;
  state.storyFlags?.add?.('world_pokered_v1');
  if (showToast) {
    if (saveToastPhaseTimer) clearTimeout(saveToastPhaseTimer);
    showSaveToast('saving', targetSlot);
  }
  const ok = writeSave(state, { slot: targetSlot });
  if (showToast && ok) {
    saveToastPhaseTimer = setTimeout(() => {
      audio.playSave?.() ?? audio.playSelect();
      showSaveToast('saved', targetSlot);
      if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud?.render(state);
    }, 1100);
  } else if (showToast && !ok) {
    saveToastEl?.classList.remove('is-visible');
  }
  return ok;
}

gameState.setSaveWriter(writeSaveNow);

export function applySaveData(saved) {
  const fresh = createDefaultSave();
  Object.assign(state, fresh, saved);
  if (!(state.joedexCaught instanceof Set)) {
    state.joedexCaught = new Set(state.joedexCaught || []);
  }
  if (!(state.joedexSeen instanceof Set)) {
    state.joedexSeen = new Set(state.joedexSeen || []);
  }
  if (!(state.defeatedTrainers instanceof Set)) {
    state.defeatedTrainers = new Set(state.defeatedTrainers || []);
  }
  if (!(state.collectedOrbs instanceof Set)) {
    state.collectedOrbs = new Set(state.collectedOrbs || []);
  }
  if (!(state.hiddenItemsFound instanceof Set)) {
    state.hiddenItemsFound = new Set(state.hiddenItemsFound || []);
  }
  if (!(state.defeatedStatics instanceof Set)) {
    state.defeatedStatics = new Set(state.defeatedStatics || []);
  }
  if (!(state.storyFlags instanceof Set)) {
    state.storyFlags = new Set(state.storyFlags || []);
  }
  if (!(state.cutBushesCleared instanceof Set)) {
    state.cutBushesCleared = new Set(state.cutBushesCleared || []);
  }
  if (!(state.pushedBoulders instanceof Set)) {
    state.pushedBoulders = new Set(state.pushedBoulders || []);
  }
  if (state.legendaryCaught) {
    state.defeatedStatics.add('static_mewtwo');
  }
  if (!Array.isArray(state.badges)) {
    state.badges = Array.from(state.badges || []);
  }
  if (!Array.isArray(state.keyItems) || state.keyItems.length === 0) {
    state.keyItems = [...fresh.keyItems];
  }
  if (!Array.isArray(state.visitedLandmarks) || state.visitedLandmarks.length === 0) {
    state.visitedLandmarks = ['pallet_town'];
  } else if (!state.visitedLandmarks.includes('pallet_town')) {
    state.visitedLandmarks.unshift('pallet_town');
  }
  state.pcItems = state.pcItems && typeof state.pcItems === 'object' ? state.pcItems : {};
  state.coins = Number.isFinite(Number(state.coins)) ? Math.max(0, Math.floor(Number(state.coins))) : fresh.coins;
  state.stepCount = Math.max(0, Math.floor(Number(state.stepCount) || 0));
  state.tradeCompleted = Boolean(state.tradeCompleted);
  state.diplomaEarned = Boolean(state.diplomaEarned);
  if (!Array.isArray(state.hallOfFameHistory)) {
    state.hallOfFameHistory = [];
  }
  state.repelSteps = Math.max(0, Math.floor(Number(state.repelSteps) || 0));
  state.hasStarter = Boolean(saved?.hasStarter ?? state.hasStarter ?? (state.party?.length > 0));
  if (state.hasStarter) {
    state.storyFlags.add('oak_lab_escort_done');
  }
  state.labRivalDone = Boolean(saved?.labRivalDone ?? state.labRivalDone);
  state.bedroomPotionTaken = Boolean(saved?.bedroomPotionTaken ?? state.bedroomPotionTaken);
  state.lastHealCenterDoorId =
    typeof saved?.lastHealCenterDoorId === 'string' && saved.lastHealCenterDoorId.trim()
      ? saved.lastHealCenterDoorId.trim()
      : fresh.lastHealCenterDoorId;
  state.returnDoorId =
    typeof saved?.returnDoorId === 'string' && saved.returnDoorId.trim()
      ? saved.returnDoorId.trim()
      : null;
  state.bikeActive = Boolean(saved?.bikeActive ?? state.bikeActive);
  state.surfActive = Boolean(saved?.surfActive ?? state.surfActive);
  state.locationId =
    typeof saved?.locationId === 'string' && saved.locationId.trim()
      ? saved.locationId.trim()
      : state.party?.length > 0
      ? 'overworld'
      : 'bedroom_2f';
  state.interiorPos =
    saved?.interiorPos && typeof saved.interiorPos === 'object' ? { ...saved.interiorPos } : null;
  // Device-level options (OPTIONS_STORAGE_KEY, e.g. changed on the title screen) win over the
  // copy embedded in the save; after Object.assign, state.options is the save's object.
  state.options = { ...fresh.options, ...(saved?.options || {}), ...(loadStoredOptions() || {}) };
  state.safari = saved?.safari?.active ? { ...saved.safari } : null;
  state.hallOfFame = Boolean(state.hallOfFame || hasBadge('crown_badge'));
  const hasWorldFlag =
    saved?.worldVersion === WORLD_SAVE_VERSION ||
    state.storyFlags.has('world_pokered_v1');
  const posX = Number(state.playerPos?.x);
  const posZ = Number(state.playerPos?.z);
  const validPos =
    Number.isFinite(posX) &&
    Number.isFinite(posZ) &&
    isInsideWalkableFootprint(posX, posZ);
  if (!hasWorldFlag || !validPos) {
    const safeExit = G.getDoorExitPosition(state.lastHealCenterDoorId || 'house_1f');
    const safeX = isInsideWalkableFootprint(safeExit.x, safeExit.z) ? safeExit.x : PALLET_FLY_X;
    const safeZ = isInsideWalkableFootprint(safeExit.x, safeExit.z) ? safeExit.z : PALLET_FLY_Z;
    state.playerPos = { x: safeX, z: safeZ };
    state.playerYaw = safeExit.yaw ?? Math.PI;
  }
  state.worldVersion = WORLD_SAVE_VERSION;
  state.storyFlags.add('world_pokered_v1');
}
