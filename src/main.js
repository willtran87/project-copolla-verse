import * as THREE from 'three';
import './style.css';
import * as creaturesMod from './data/creatures.js';
const {
  SPECIES,
  SPECIES_LIST,
  createCreatureInstance,
  healCreature,
  getDisplayName,
  applyRareCandy,
  awardCreatureXp,
  getEvolutionLearnedMoves,
  TM_MOVES,
  canLearnTm,
} = creaturesMod;
import { ITEMS, getSellPrice } from './data/items.js';
import {
  BADGES,
  BADGE_LIST,
  NPCS,
  TRAINERS,
  STATIC_ENCOUNTERS,
  STORY_NPCS,
  GYM_GUIDES,
  formatTrainerName,
  formatDialogueLines,
  getCounterStarter,
  getJoedexRating,
  getStaticEncounterById,
} from './data/trainers.js';
import {
  HM_REQUIREMENTS,
  KANTO_DOORS,
  KANTO_TOWNS,
  KANTO_WORLD_GATES,
  isInsideWalkableFootprint,
} from './data/kantoMapData.js';
import {
  TILE_CODES,
  worldToTile,
  getPokeredTile,
  getPokeredMapAt,
} from './data/pokeredWorldGrid.js';
import {
  rollFishingEncounter,
  getDungeonEncounterZone,
} from './data/kantoEncounters.js';
import { preloadAllModels, preloadModel } from './engine/assetLoader.js';
import { audio } from './engine/audio.js';
import { input } from './engine/input.js';
import { IS_TEST_MODE, IS_FIXED_STEP, FIXED_STEP_DT } from './engine/testMode.js';
import { POKERED_MART_INVENTORIES, PRIZE_CORNER_CATALOG } from './data/pokeredTrades.js';
import { VfxManager } from './engine/vfx.js';
import {
  createDefaultSave,
  loadSave,
  writeSave,
  clearSave,
  hasSave,
  addCreatureToCollection,
} from './engine/saveSystem.js';
import { OpeningIntro } from './ui/openingIntro.js';
import { OverworldHUD } from './ui/hud.js';
import { DialogueUI } from './ui/dialogueUI.js';
import { StartMenuUI } from './ui/startMenuUI.js';
import { navTargets, setKbFocus, stepKbFocus, currentKbFocus } from './ui/kbFocusNav.js';
import { initTouchControls } from './ui/touchControls.js';

const OPTIONS_STORAGE_KEY = 'copolla_verse_options_v1';

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const OVERWORLD_BG_COLOR = 0x8fd3fe;
const OVERWORLD_FOG_COLOR = 0xaadfff;
const OVERWORLD_FOG_DENSITY = 0.0065;

const scene = new THREE.Scene();
scene.background = new THREE.Color(OVERWORLD_BG_COLOR);
scene.fog = new THREE.FogExp2(OVERWORLD_FOG_COLOR, OVERWORLD_FOG_DENSITY);

function applyOverworldSceneAtmosphere() {
  if (scene.background?.isColor) {
    scene.background.setHex(OVERWORLD_BG_COLOR);
  } else {
    scene.background = new THREE.Color(OVERWORLD_BG_COLOR);
  }
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.setHex(OVERWORLD_FOG_COLOR);
    scene.fog.density = OVERWORLD_FOG_DENSITY;
  } else {
    scene.fog = new THREE.FogExp2(OVERWORLD_FOG_COLOR, OVERWORLD_FOG_DENSITY);
  }
}

const SAFARI_OUTDOOR_ROOMS = new Set([
  'safari_zone_center',
  'safari_zone_east',
  'safari_zone_north',
  'safari_zone_west',
]);

const DAYLIGHT_OUTDOOR_ROOMS = new Set([
  'vermilion_dock',
  'ss_anne_bow',
  'celadon_dept_roof',
  'celadon_mansion_roof',
]);

function resolveInteriorAtmosphere(roomInfo) {
  const roomId = String(roomInfo?.roomId || roomInfo?.id || state.locationId || '').toLowerCase();
  const complex = String(roomInfo?.complex || '').toLowerCase();
  const tileset = String(roomInfo?.tileset || '').toUpperCase();
  const theme = String(roomInfo?.theme?.name || roomInfo?.theme || '').toLowerCase();
  const isDarkCave = Boolean(roomInfo?.isDarkCave);

  if (SAFARI_OUTDOOR_ROOMS.has(roomId)) {
    return { bgColor: 0x7ec8e3, fogColor: 0xdbeee8, fogDensity: 0.0042 };
  }
  if (DAYLIGHT_OUTDOOR_ROOMS.has(roomId)) {
    return { bgColor: 0x87cefa, fogColor: 0xd2ecfc, fogDensity: 0.0038 };
  }
  if (complex === 'viridian_forest' || roomId === 'viridian_forest') {
    return { bgColor: 0x132216, fogColor: 0x132216, fogDensity: 0.0085 };
  }
  if (complex === 'seafoam_islands' || roomId.startsWith('seafoam_islands')) {
    return { bgColor: 0x152333, fogColor: 0x152333, fogDensity: 0.009 };
  }
  if (complex === 'pokemon_tower' || roomId.startsWith('pokemon_tower') || tileset === 'CEMETERY') {
    return { bgColor: 0x171422, fogColor: 0x171422, fogDensity: 0.011 };
  }
  if (
    isDarkCave ||
    theme === 'cave' ||
    theme === 'underground' ||
    tileset === 'CAVERN' ||
    tileset === 'UNDERGROUND' ||
    complex === 'rocket_hideout' ||
    complex === 'pokemon_mansion' ||
    roomId.startsWith('rocket_hideout') ||
    roomId.startsWith('pokemon_mansion') ||
    roomId.startsWith('mt_moon') ||
    roomId.startsWith('rock_tunnel') ||
    roomId.startsWith('victory_road') ||
    roomId.startsWith('cerulean_cave') ||
    roomId.startsWith('digletts_cave') ||
    roomId.startsWith('underground_') ||
    roomId === 'power_plant'
  ) {
    return {
      bgColor: 0x090d16,
      fogColor: 0x090d16,
      fogDensity: isDarkCave ? 0.014 : 0.009,
    };
  }
  return { bgColor: 0x10141f, fogColor: 0x10141f, fogDensity: 0.0055 };
}

function applyInteriorSceneAtmosphere(roomInfo) {
  const { bgColor, fogColor, fogDensity } = resolveInteriorAtmosphere(roomInfo);
  if (scene.background?.isColor) {
    scene.background.setHex(bgColor);
  } else {
    scene.background = new THREE.Color(bgColor);
  }
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.setHex(fogColor);
    scene.fog.density = fogDensity;
  } else {
    scene.fog = new THREE.FogExp2(fogColor, fogDensity);
  }
}

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 240);

function setCameraFov(fov) {
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

// Sunlit stylized lighting
const hemi = new THREE.HemisphereLight(0xf2faff, 0x4a7d42, 1.12);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff4d6, 1.62);
sun.position.set(24, 38, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 120;
let currentShadowBound = null;
function setSunShadowBounds(bound) {
  if (currentShadowBound === bound) return;
  currentShadowBound = bound;
  sun.shadow.camera.left = -bound;
  sun.shadow.camera.right = bound;
  sun.shadow.camera.top = bound;
  sun.shadow.camera.bottom = -bound;
  sun.shadow.camera.updateProjectionMatrix();
}
setSunShadowBounds(38);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.04;
scene.add(sun);

const vfx = new VfxManager(scene);

function loadStoredOptions() {
  try {
    const raw = localStorage.getItem(OPTIONS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function persistStoredOptions(opts) {
  try {
    localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify(opts));
  } catch {
    // Ignore storage errors
  }
}

const PALLET_FLY_X = KANTO_TOWNS[0]?.flyX ?? -160.3;
const PALLET_FLY_Z = KANTO_TOWNS[0]?.flyZ ?? 84.7;
const WORLD_SAVE_VERSION = 'pokered_v1';

// Game state
const defaultSave = createDefaultSave();
const state = {
  mode: 'LOADING', // 'LOADING' | 'OPENING' | 'PROF_INTRO' | 'STARTER' | 'OVERWORLD' | 'INTERIOR' | 'BATTLE' | 'EVOLUTION' | 'HALL_OF_FAME'
  ...defaultSave,
  worldVersion: WORLD_SAVE_VERSION,
  options: { ...defaultSave.options, ...(loadStoredOptions() || {}) },
  activeWildRef: null,
  activeBattleMeta: null,
  returnLocationId: 'overworld',
  returnInteriorPos: null,
};

let pendingNames = { playerName: 'JOE', rivalName: 'EVIL JOE' };
let isBattleTransitioning = false;
let isRoomTransitioning = false;

let overworld = null;
let interiors = null;
let minimap = null;
let battle = null;
let getDoorExitPosition = () => ({ x: PALLET_FLY_X, z: PALLET_FLY_Z, yaw: Math.PI });
let openingIntro;
let profIntro = null;
let starterUI = null;
let hud;
let battleUI = null;
let joedexUI = null;
let dialogueUI;
let shopUI = null;
let pcBoxUI = null;
let bagUI = null;
let evolutionUI = null;
let startMenuUI;
let townMapUI = null;
let optionsUI = null;
let hallOfFameUI = null;
let catchModalUI = null;
let moveLearnUI = null;
let summaryUI = null;
let slotsUI = null;
let nameRaterUI = null;
let prizeCornerUI = null;
let safariZoneUI = null;
let choiceModal = null;
let safariEncounterActive = false;
let daycareUI = null;
let diplomaUI = null;
let tradeOfferModal;
let fossilChoiceModal;
let quizModal;
let battleTransitionEl;
let roomFadeEl;

function createLoadingScreen() {
  const el = document.createElement('div');
  el.id = 'loading-screen';
  el.className = 'loading-screen';
  el.innerHTML = `
    <div class="loading-card">
      <div class="brand-badge">3D COPOLLAMON RPG • ALL-JOE VERSION</div>
      <h1 class="loading-logo">COPOLLAMON</h1>
      <div class="muted" id="loading-status">Preparing Copolla Region assets...</div>
      <div class="loading-bar-track">
        <div class="loading-bar-fill" id="loading-bar-fill"></div>
      </div>
      <div class="loading-meta">
        <span id="loading-count">0 / 0 models</span>
        <strong id="loading-pct">0%</strong>
      </div>
      <div class="loading-start-wrap hidden" id="loading-start-wrap">
        <button type="button" class="action-btn primary-cta loading-start-btn" id="btn-cold-start">
          &#9654; POWER ON
        </button>
      </div>
    </div>
  `;
  uiRoot.appendChild(el);

  const fillEl = el.querySelector('#loading-bar-fill');
  const pctEl = el.querySelector('#loading-pct');
  const countEl = el.querySelector('#loading-count');
  const statusEl = el.querySelector('#loading-status');
  const startWrapEl = el.querySelector('#loading-start-wrap');
  const startBtnEl = el.querySelector('#btn-cold-start');
  let hideToken = 0;
  let waitingForStart = false;

  return {
    setProgress(loaded, total, label = null) {
      if (waitingForStart) return;
      const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 100;
      if (fillEl) fillEl.style.width = `${pct}%`;
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (countEl) countEl.textContent = `${loaded} / ${total} models`;
      if (statusEl && label) statusEl.textContent = label;
    },
    waitForStart() {
      this.show('Cartridge ready!');
      waitingForStart = true;
      if (fillEl) fillEl.style.width = '100%';
      if (pctEl) pctEl.textContent = '100%';
      if (countEl) countEl.textContent = 'Audio & visuals ready';
      if (startWrapEl) startWrapEl.classList.remove('hidden');
      if (startBtnEl) {
        startBtnEl.disabled = false;
        requestAnimationFrame(() => startBtnEl.focus?.());
      }
      return new Promise((resolve) => {
        let settled = false;
        const activate = async (e) => {
          if (settled) return;
          if (e) {
            e.preventDefault?.();
            e.stopPropagation?.();
          }
          settled = true;
          waitingForStart = false;
          if (startBtnEl) startBtnEl.disabled = true;
          startBtnEl?.removeEventListener('click', onClick);
          popLayer();
          await audio.ensureResumed();
          audio.playBootChime();
          await new Promise((r) => setTimeout(r, 220));
          resolve();
        };
        const onClick = (e) => {
          activate(e);
        };
        const onKeyDown = (e, ctx) => {
          if (ctx.is('confirm') || e.code === 'Enter' || e.code === 'Space') {
            activate(e);
          }
        };
        startBtnEl?.addEventListener('click', onClick);
        const popLayer = input.pushLayer('powerOn', onKeyDown);
      });
    },
    show(label = null) {
      hideToken += 1;
      waitingForStart = false;
      if (!el.parentNode) {
        uiRoot.appendChild(el);
      }
      if (startWrapEl) startWrapEl.classList.add('hidden');
      if (startBtnEl) startBtnEl.disabled = false;
      el.classList.remove('hidden', 'fade-out');
      if (statusEl && label) statusEl.textContent = label;
    },
    async hide() {
      const token = ++hideToken;
      waitingForStart = false;
      if (startWrapEl) startWrapEl.classList.add('hidden');
      el.classList.add('fade-out');
      await new Promise((r) => setTimeout(r, 340));
      if (token !== hideToken) return;
      el.classList.add('hidden');
      el.remove();
    },
  };
}

function playBattleTransition() {
  if (!battleTransitionEl) {
    battleTransitionEl = document.createElement('div');
    battleTransitionEl.className = 'battle-transition-overlay hidden';
    uiRoot.appendChild(battleTransitionEl);
  }
  const barsHtml = Array.from(
    { length: 8 },
    (_, idx) => `<div class="battle-shutter-bar" style="--bar-idx:${idx}"></div>`
  ).join('');
  battleTransitionEl.innerHTML = `
    <div class="battle-transition-flash"></div>
    <div class="battle-shutter-bars">${barsHtml}</div>
    <div class="battle-shutter-top"></div>
    <div class="battle-shutter-bottom"></div>
  `;
  battleTransitionEl.classList.remove('hidden', 'is-active');
  void battleTransitionEl.offsetWidth;
  battleTransitionEl.classList.add('is-active');
  return new Promise((resolve) => {
    setTimeout(resolve, 1700);
  });
}

function clearBattleTransition() {
  if (!battleTransitionEl) return;
  battleTransitionEl.classList.remove('is-active');
  battleTransitionEl.classList.add('hidden');
  battleTransitionEl.innerHTML = '';
}

async function playRoomFade(midFn, { playSfx = true, nextTrack = null, preDelayMs = 0, holdMs = 140 } = {}) {
  if (isRoomTransitioning) return;
  isRoomTransitioning = true;
  try {
    input.releaseAll();
    if (!roomFadeEl) {
      roomFadeEl = document.createElement('div');
      roomFadeEl.className = 'room-fade-curtain';
      uiRoot.appendChild(roomFadeEl);
    }
    if (playSfx) audio.playSelect?.();
    if (preDelayMs > 0) {
      await new Promise((r) => setTimeout(r, preDelayMs));
    }
    if (nextTrack && !audio.isSameTrack?.(nextTrack)) {
      audio.fadeOutMusic?.(0.32);
    }
    roomFadeEl.classList.add('active');
    await new Promise((r) => setTimeout(r, 320));
    try {
      await midFn?.();
    } catch (err) {
      // Never leave the curtain down (black screen) if the room swap throws.
      console.error('[roomFade] transition failed', err);
    }
    const midHold = Math.max(0, Number(holdMs) || 0);
    if (midHold > 0) {
      await new Promise((r) => setTimeout(r, midHold));
    }
    roomFadeEl.classList.remove('active');
    await new Promise((r) => setTimeout(r, 320));
  } finally {
    roomFadeEl?.classList.remove('active');
    isRoomTransitioning = false;
  }
}

let hmFieldBusy = false;
function getHmUserName() {
  const c = (state.party || []).find((p) => p && (p.hp ?? 0) > 0) || state.party?.[0];
  return c ? getDisplayName(c) : 'Your Copollamon';
}

function hasBadge(id) {
  if (state.badges instanceof Set) return state.badges.has(id);
  return Array.isArray(state.badges) && state.badges.includes(id);
}

function addBadge(id) {
  if (!id || hasBadge(id)) return false;
  if (state.badges instanceof Set) state.badges.add(id);
  else state.badges.push(id);
  return true;
}

function badgeCount() {
  if (state.badges instanceof Set) return state.badges.size;
  return Array.isArray(state.badges) ? state.badges.length : 0;
}

function hasKeyItem(id) {
  if (!id) return false;
  if (state.keyItems instanceof Set) return state.keyItems.has(id);
  return Array.isArray(state.keyItems) && state.keyItems.includes(id);
}

function addKeyItem(id) {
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

function removeKeyItem(id) {
  if (!id) return false;
  if (state.keyItems instanceof Set) {
    return state.keyItems.delete(id);
  }
  if (!Array.isArray(state.keyItems)) return false;
  const before = state.keyItems.length;
  state.keyItems = state.keyItems.filter((k) => k !== id);
  return state.keyItems.length !== before;
}

function getBestFishingRod() {
  if (hasKeyItem('super_rod')) return 'super_rod';
  if (hasKeyItem('good_rod')) return 'good_rod';
  if (hasKeyItem('old_rod')) return 'old_rod';
  return null;
}

function getLeadLevel() {
  const lead = state.party.find((c) => c && c.hp > 0) || state.party[0];
  return lead?.level ?? 1;
}

function ensureStateSet(prop) {
  if (!(state[prop] instanceof Set)) {
    state[prop] = new Set(state[prop] || []);
  }
  return state[prop];
}

function isCutsceneActive() {
  return Boolean(overworld?.cutscene?.isActive || interiors?.cutscene?.isActive);
}

function isOverlayOpen() {
  return Boolean(
    joedexUI?.isOpen ||
      shopUI?.isOpen ||
      pcBoxUI?.isOpen ||
      bagUI?.isOpen ||
      dialogueUI?.isOpen ||
      evolutionUI?.isOpen ||
      startMenuUI?.isOpen ||
      townMapUI?.isOpen ||
      optionsUI?.isOpen ||
      hallOfFameUI?.isOpen ||
      catchModalUI?.isOpen ||
      moveLearnUI?.isOpen ||
      summaryUI?.isOpen ||
      slotsUI?.isOpen ||
      nameRaterUI?.isOpen ||
      prizeCornerUI?.isOpen ||
      safariZoneUI?.isOpen ||
      safariEncounterActive ||
      choiceModal?.isOpen ||
      daycareUI?.isOpen ||
      diplomaUI?.isOpen ||
      tradeOfferModal?.isOpen ||
      fossilChoiceModal?.isOpen ||
      quizModal?.isOpen ||
      starterUI?.isPreviewOpen ||
      interiors?.isModalOpen ||
      isCutsceneActive()
  );
}

/**
 * Scripted sequences during which the field ignores keys even though no overlay layer is open:
 * non-field modes, room fades, battle transitions, the fishing cast, cutscenes, the Safari
 * encounter hand-off.
 */
function isFieldScriptBusy() {
  return (
    (state.mode !== 'OVERWORLD' && state.mode !== 'INTERIOR') ||
    isRoomTransitioning ||
    isBattleTransitioning ||
    fishingBusy ||
    safariEncounterActive ||
    isCutsceneActive()
  );
}

/** The field may act on input (open a menu, interact): no overlay layer and no script running. */
function isFieldInputReady() {
  return input.isWorldFocused() && !isFieldScriptBusy();
}

/**
 * Invariant check: an overlay that is open must own the keyboard through an input layer. Returns
 * the name of an open overlay if the world is (wrongly) receiving keys while it is up.
 */
function findOverlayWithoutLayer() {
  const overlays = {
    joedexUI, shopUI, pcBoxUI, bagUI, dialogueUI, evolutionUI, startMenuUI, townMapUI, optionsUI,
    hallOfFameUI, catchModalUI, moveLearnUI, summaryUI, slotsUI, nameRaterUI, prizeCornerUI,
    choiceModal, daycareUI, diplomaUI, tradeOfferModal, fossilChoiceModal, quizModal,
  };
  for (const [name, ui] of Object.entries(overlays)) if (ui?.isOpen) return name;
  if (safariZoneUI?.isOpen) return 'safariZoneUI';
  if (starterUI?.isPreviewOpen) return 'starterPreview';
  if (interiors?.isModalOpen) return 'elevatorPicker';
  return null;
}

function openFieldOverlay(ensure, openFn) {
  input.releaseAll();
  ensure().then((ui) => {
    if (isFieldInputReady()) openFn(ui);
  });
}

/** The input router's world layer: field shortcuts, then the active scene's interact key. */
function onWorldKey(e, ctx) {
  if (ctx.type !== 'keydown') return;
  if (ctx.code === 'Tab' || ctx.code === 'Space') e.preventDefault?.();
  const stray = findOverlayWithoutLayer();
  if (stray) {
    // Should be impossible: every overlay pushes a layer. Drop the key rather than let it act.
    if (IS_TEST_MODE) console.error(`[input] world received ${ctx.code} while ${stray} is open without a layer`);
    return;
  }
  if (isFieldScriptBusy()) return;

  if (ctx.is('menu')) {
    e.preventDefault?.();
    input.releaseAll();
    startMenuUI.open(state);
    return;
  }
  if (ctx.is('dex')) {
    e.preventDefault?.();
    audio.playSelect();
    openFieldOverlay(ensureJoedexUI, (ui) => ui.open(state));
    return;
  }
  if (ctx.is('bag')) {
    e.preventDefault?.();
    audio.playSelect();
    openFieldOverlay(ensureBagUI, (ui) => ui.open(state));
    return;
  }
  if (ctx.is('bike')) {
    if (state.mode === 'OVERWORLD') {
      e.preventDefault?.();
      toggleBicycle();
    }
    return;
  }
  if (state.mode === 'OVERWORLD') overworld?.handleKey?.(e, ctx);
  else if (state.mode === 'INTERIOR') interiors?.handleKey?.(e, ctx);
}

let battleUiLoadErrorShown = false;
/** Show battle state once the lazily-imported BattleUI chunk is available; surface load failures. */
function showBattleUIWhenReady(bState) {
  ensureBattleUI()
    .then((ui) => {
      battleUiLoadErrorShown = false;
      if (state.mode === 'BATTLE') ui.show(bState, state.party, state.bag);
    })
    .catch((err) => {
      console.error('[battle] BattleUI failed to load', err);
      if (!battleUiLoadErrorShown) {
        battleUiLoadErrorShown = true;
        hud?.setToast?.('Battle menu failed to load. Check your connection, or reload the page if this persists.');
        hud?.render?.(state);
      }
    });
}

function closeAllModals({ keepFlowModals = false } = {}) {
  joedexUI?.close();
  shopUI?.close();
  pcBoxUI?.close();
  bagUI?.close();
  startMenuUI?.close();
  townMapUI?.close();
  optionsUI?.close();
  hallOfFameUI?.close();
  summaryUI?.close();
  slotsUI?.close();
  nameRaterUI?.close();
  prizeCornerUI?.close();
  safariZoneUI?.close();
  choiceModal?.close();
  daycareUI?.close();
  diplomaUI?.close();
  tradeOfferModal?.close();
  fossilChoiceModal?.close();
  quizModal?.close();
  starterUI?.closeLabBallPreview?.();
  if (!keepFlowModals) {
    catchModalUI?.close();
    moveLearnUI?.close();
  }
}

/** Memoize dynamic UI imports so concurrent triggers share one instance. */
function createLazySingleton(getCurrent, setCurrent, factory) {
  let pending = null;
  return () => {
    const existing = getCurrent();
    if (existing) return Promise.resolve(existing);
    if (!pending) {
      pending = factory()
        .then((instance) => {
          setCurrent(instance);
          return instance;
        })
        .catch((err) => {
          pending = null;
          throw err;
        });
    }
    return pending;
  };
}

const ensureJoedexUI = createLazySingleton(
  () => joedexUI,
  (inst) => {
    joedexUI = inst;
  },
  async () => {
    const { JoedexUI } = await import('./ui/joedexUI.js');
    return new JoedexUI(uiRoot, {
      onSetLead: (idx) => {
        if (idx > 0 && idx < state.party.length) {
          const [picked] = state.party.splice(idx, 1);
          state.party.unshift(picked);
          syncOverworldState();
          saveGame(false);
          hud.render(state);
        }
      },
      onOpenSummary: (creature) => {
        // Joedex party tab = the Start Menu party path; field moves close the Joedex too.
        if (creature) ensureSummaryUI().then((ui) => ui.open(creature, state, null, { allowFieldMoves: true }));
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
    });
  }
);

const ensureProfIntro = createLazySingleton(
  () => profIntro,
  (inst) => {
    profIntro = inst;
  },
  async () => {
    const { ProfIntro } = await import('./ui/profIntro.js');
    const inst = new ProfIntro(scene, camera, uiRoot, {
      onComplete: ({ playerName, rivalName }) => {
        pendingNames = {
          playerName: (playerName || 'JOE').trim() || 'JOE',
          rivalName: (rivalName || 'EVIL JOE').trim() || 'EVIL JOE',
        };
        const keptOptions = { ...state.options };
        clearSave();
        applySaveData(createDefaultSave());
        state.playerName = pendingNames.playerName;
        state.rivalName = pendingNames.rivalName;
        state.hasStarter = false;
        state.labRivalDone = false;
        state.bedroomPotionTaken = false;
        state.starterId = null;
        state.rivalStarterId = null;
        state.party = [];
        state.locationId = 'bedroom_2f';
        state.interiorPos = null;
        state.visitedLandmarks = ['pallet_town'];
        state.options = keptOptions;
        applyOptions(state.options, { persist: false });
        overworld.setTrainerPosition(PALLET_FLY_X, PALLET_FLY_Z, Math.PI);
        saveGame(false);
        enterInterior('bedroom_2f', 'default');
        hud.setToast(`Welcome home, ${state.playerName}! Head downstairs or check your PC!`);
        hud.render(state);
      },
    });
    await inst.init();
    return inst;
  }
);

const ensureStarterSelect = createLazySingleton(
  () => starterUI,
  (inst) => {
    starterUI = inst;
  },
  async () => {
    const { StarterSelect } = await import('./ui/starterSelect.js');
    const inst = new StarterSelect(scene, camera, uiRoot, {
      onNewGame: (starterId) => {
        audio.unlock();
        const keptOptions = { ...state.options };
        clearSave();
        applySaveData(createDefaultSave());
        state.playerName = pendingNames.playerName || 'JOE';
        state.rivalName = pendingNames.rivalName || 'EVIL JOE';
        state.starterId = starterId;
        state.rivalStarterId = getCounterStarter(starterId);
        state.hasStarter = true;
        state.locationId = 'overworld';
        state.visitedLandmarks = ['pallet_town'];
        state.options = keptOptions;
        applyOptions(state.options, { persist: false });

        const starter = createCreatureInstance(starterId, 5);
        addCreatureToCollection(state, starter);
        overworld.setTrainerPosition(PALLET_FLY_X, PALLET_FLY_Z, Math.PI);
        saveGame(false);
        enterOverworld();
        hud.setToast(`${starter.name} joined ${state.playerName}'s adventure!`);
        hud.render(state);

        const rivalStarterName = SPECIES[state.rivalStarterId]?.name || 'Squirtjoe';
        dialogueUI.show({
          speaker: 'Prof. Joe',
          lines: formatDialogueLines(
            [
              `You chose ${starter.name}! {RIVAL} grabbed ${rivalStarterName} and headed north! Take these 10 Joeballs and your Joedex!`,
              'Explore Copolla to earn all 8 Gym Badges, then challenge the Indigo League!',
            ],
            { playerName: state.playerName, rivalName: state.rivalName }
          ),
        });
      },
      onBackToTitle: () => {
        enterOpening();
      },
    });
    await inst.init();
    return inst;
  }
);

const ensureBattleUI = createLazySingleton(
  () => battleUI,
  (inst) => {
    battleUI = inst;
  },
  async () => {
    const { BattleUI } = await import('./ui/battleUI.js');
    const inst = new BattleUI(uiRoot, {
      onMove: (idx) => battle?.executeMove(idx),
      onThrowBall: (ballId) => battle?.throwJoeball(ballId),
      onUseItem: (itemId, targetPartyIdx) => {
        if (typeof battle?.useItemInBattle === 'function') {
          battle.useItemInBattle(itemId, targetPartyIdx);
        }
      },
      onSwitch: (idx) => battle?.switchCreature(idx),
      onRun: () => battle?.tryRun(),
      onShiftResponse: (idx) => battle?.respondShiftPrompt?.(idx),
      onAdvance: (mode) => battle?.advanceDialogue?.(mode),
    });
    inst.setTextSpeed?.(state.options?.textSpeed || 'mid');
    return inst;
  }
);

const ensureCatchModalUI = createLazySingleton(
  () => catchModalUI,
  (inst) => {
    catchModalUI = inst;
  },
  async () => {
    const { CatchModalUI } = await import('./ui/catchModalUI.js');
    return new CatchModalUI(uiRoot);
  }
);

const ensureMoveLearnUI = createLazySingleton(
  () => moveLearnUI,
  (inst) => {
    moveLearnUI = inst;
  },
  async () => {
    const { MoveLearnUI } = await import('./ui/moveLearnUI.js');
    return new MoveLearnUI(uiRoot);
  }
);

const ensureSummaryUI = createLazySingleton(
  () => summaryUI,
  (inst) => {
    summaryUI = inst;
  },
  async () => {
    const { SummaryUI } = await import('./ui/summaryUI.js');
    return new SummaryUI(uiRoot, {
      onReorderMoves: () => {
        saveGame(false);
      },
      onChange: () => {
        saveGame(false);
        if (joedexUI?.isOpen) joedexUI.render();
        if (pcBoxUI?.isOpen) pcBoxUI.render(state);
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
      onUseFieldMove: (creature, move) => handleUseFieldMove(creature, move),
    });
  }
);

const ensureShopUI = createLazySingleton(
  () => shopUI,
  (inst) => {
    shopUI = inst;
  },
  async () => {
    const { ShopUI } = await import('./ui/shopUI.js');
    return new ShopUI(uiRoot, {
      onBuy: (itemId, qty) => {
        const item = ITEMS[itemId];
        if (!item) return;
        const cost = item.price * qty;
        if ((state.money ?? 0) < cost) return;
        state.money -= cost;
        state.bag[itemId] = (state.bag[itemId] ?? 0) + qty;
        saveGame(false);
        hud.render(state);
      },
      onSell: (itemId, qty) => {
        const item = ITEMS[itemId];
        if (!item) return false;
        const owned = state.bag?.[itemId] ?? 0;
        const sellQty = Math.min(owned, Math.max(1, qty));
        const unitPrice = getSellPrice(itemId);
        if (sellQty <= 0 || unitPrice <= 0) return false;
        state.bag[itemId] = Math.max(0, owned - sellQty);
        state.money = (state.money ?? 0) + unitPrice * sellQty;
        saveGame(false);
        hud.render(state);
        return true;
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
    });
  }
);

const ensurePCBoxUI = createLazySingleton(
  () => pcBoxUI,
  (inst) => {
    pcBoxUI = inst;
  },
  async () => {
    const { PCBoxUI } = await import('./ui/pcBoxUI.js');
    return new PCBoxUI(uiRoot, {
      onHealAll: () => healParty(),
      onInspect: (creature) => {
        if (creature) ensureSummaryUI().then((ui) => ui.open(creature, state));
      },
      onOpenDiploma: () => {
        state.diplomaEarned = true;
        saveGame(false);
        ensureDiplomaUI().then((ui) => ui.open(state));
      },
      onChange: () => {
        syncOverworldState();
        syncInteriorsState();
        saveGame(false);
        hud.render(state);
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
    });
  }
);

const ensureBagUI = createLazySingleton(
  () => bagUI,
  (inst) => {
    bagUI = inst;
  },
  async () => {
    const { BagUI } = await import('./ui/bagUI.js');
    return new BagUI(uiRoot, {
      onUseItem: (itemId, partyIdx) => useItemInOverworld(itemId, partyIdx),
      onTeachTm: (tmId, partyIdx) => teachTmInOverworld(tmId, partyIdx),
      onChange: () => {
        saveGame(false);
        hud.render(state);
      },
      onUseItemfinder: () => {
        if (state.mode === 'INTERIOR') {
          audio.playItemfinderPing?.() ?? audio.playSelect?.();
          const found = interiors?.findNearestInteriorHiddenItem?.();
          if (!found) {
            hud.setToast('Joe-Finder: No hidden items detected in this area.');
          } else if (found.dist <= 2.2) {
            hud.setToast('Joe-Finder: Ping! Something is hidden RIGHT HERE - press F!');
          } else {
            hud.setToast(`Joe-Finder: Ping! Hidden item ~${found.dist}m ${found.dirLabel}!`);
          }
          return;
        }
        if (state.mode !== 'OVERWORLD') {
          hud.setToast('Joe-Finder only works outdoors or inside dungeons!');
          return;
        }
        audio.playItemfinderPing?.() ?? audio.playSelect?.();
        const scan = overworld?.scanHiddenItems?.();
        if (!scan?.found) {
          hud.setToast('Joe-Finder: All hidden items in Copolla Region have been found!');
        } else if (scan.distance <= 2.2) {
          hud.setToast('Joe-Finder: Ping! Something is buried RIGHT UNDERFOOT - press F!');
        } else {
          hud.setToast(`Joe-Finder: Ping! Hidden item ~${scan.distance}m ${scan.direction}!`);
        }
      },
      onToggleBike: () => toggleBicycle(),
      onUseRod: (rodId) => startFishingWithRod(rodId),
      onUseEscapeRope: (itemId = 'escape_rope') => {
        if (state.mode !== 'OVERWORLD' && state.mode !== 'INTERIOR') return false;
        if (isRoomTransitioning) return false;
        const count = state.bag?.[itemId] ?? 0;
        if (count <= 0) return false;
        state.bag[itemId] = count - 1;
        audio.playWarp?.() ?? audio.playRun?.() ?? audio.playSelect?.();
        if (state.surfActive) {
          state.surfActive = false;
          overworld?.setSurfActive?.(false);
        }
        if (state.mode === 'INTERIOR') {
          const roomMeta = interiors?.getActiveRoomMeta?.();
          const targetDoorId = roomMeta?.isDungeon
            ? roomMeta.dungeonEntranceDoorId || roomMeta.roomId
            : state.lastHealCenterDoorId || 'house_1f';
          const exitPos = overworld?.getDoorExitPosition?.(targetDoorId) || getDoorExitPosition(targetDoorId);
          const toastMsg = roomMeta?.isDungeon
            ? 'Used Escape Rope! Escaped outside the dungeon!'
            : 'Used Escape Rope! Warped back to safety!';
          const exitZone =
            overworld?._computeZoneLabel?.(overworld?._getZoneAt?.(exitPos.x, exitPos.z)) ||
            overworld?.currentZoneName ||
            'Pallet Town';
          playRoomFade(() => {
            overworld.setTrainerPosition(exitPos.x, exitPos.z, exitPos.yaw ?? 0);
            enterOverworld();
            recordVisitedLandmark(hud.zoneName, exitPos.x, exitPos.z);
            hud.setToast(toastMsg);
            saveGame(false);
            hud.render(state);
          }, { playSfx: false, preDelayMs: 360, holdMs: 220, nextTrack: getOverworldTrack(exitZone) });
        } else {
          const targetDoorId = state.lastHealCenterDoorId || 'house_1f';
          const exitPos = overworld?.getDoorExitPosition?.(targetDoorId) || getDoorExitPosition(targetDoorId);
          const exitZone =
            overworld?._computeZoneLabel?.(overworld?._getZoneAt?.(exitPos.x, exitPos.z)) ||
            overworld?.currentZoneName ||
            'Pallet Town';
          playRoomFade(() => {
            overworld.fastTravelTo(exitPos.x, exitPos.z, exitPos.yaw ?? Math.PI);
            recordVisitedLandmark(hud.zoneName, exitPos.x, exitPos.z);
            hud.setToast('Used Escape Rope! Warped back to your last heal point!');
            saveGame(false);
            hud.render(state);
          }, { playSfx: false, preDelayMs: 360, holdMs: 220, nextTrack: getOverworldTrack(exitZone) });
        }
        return true;
      },
      onOpenMap: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') {
          input.releaseAll();
          ensureTownMapUI().then((ui) => ui.open(state, overworld?.getMinimapState?.()));
        }
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
    });
  }
);

const ensureSlotsUI = createLazySingleton(
  () => slotsUI,
  (inst) => {
    slotsUI = inst;
  },
  async () => {
    const { SlotsUI } = await import('./ui/slotsUI.js');
    return new SlotsUI(uiRoot, {
      onBuyCoins: (amount, cost) => handlePrizeCornerBuyCoins(amount, cost),
      onRedeemPrize: (prize) => handlePrizeCornerRedeem(prize),
      hasCoinCase: () => hasCoinCase(),
      maxCoins: MAX_GAME_COINS,
      onChange: () => {
        syncOverworldState();
        saveGame(false);
        hud.render(state);
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
    });
  }
);

const ensureNameRaterUI = createLazySingleton(
  () => nameRaterUI,
  (inst) => {
    nameRaterUI = inst;
  },
  async () => {
    const { NameRaterUI } = await import('./ui/nameRaterUI.js');
    return new NameRaterUI(uiRoot, {
      onRename: (idx, newName) => handleNameRaterRename(idx, newName),
      onChange: () => {
        syncOverworldState();
        saveGame(false);
        hud.render(state);
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
    });
  }
);

const ensurePrizeCornerUI = createLazySingleton(
  () => prizeCornerUI,
  (inst) => {
    prizeCornerUI = inst;
  },
  async () => {
    const { PrizeCornerUI } = await import('./ui/prizeCornerUI.js');
    return new PrizeCornerUI(uiRoot, {
      onBuyCoins: (amount, cost) => handlePrizeCornerBuyCoins(amount, cost),
      onRedeemPrize: (prize) => handlePrizeCornerRedeem(prize),
      onChange: () => {
        syncOverworldState();
        saveGame(false);
        hud.render(state);
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
    });
  }
);

const ensureSafariZoneUI = createLazySingleton(
  () => safariZoneUI,
  (inst) => {
    safariZoneUI = inst;
  },
  async () => {
    const { SafariZoneUI } = await import('./ui/safariZoneUI.js');
    return new SafariZoneUI(uiRoot, {
      onClose: () => {
        // Also fires when closeAllModals() force-closes an encounter.
        safariEncounterActive = false;
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
    });
  }
);

const ensureDaycareUI = createLazySingleton(
  () => daycareUI,
  (inst) => {
    daycareUI = inst;
  },
  async () => {
    const { DaycareUI } = await import('./ui/daycareUI.js');
    return new DaycareUI(uiRoot, {
      onInspect: (creature) => {
        if (creature) ensureSummaryUI().then((ui) => ui.open(creature, state));
      },
      onChange: () => {
        syncOverworldState();
        saveGame(false);
        hud.render(state);
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
    });
  }
);

const ensureDiplomaUI = createLazySingleton(
  () => diplomaUI,
  (inst) => {
    diplomaUI = inst;
  },
  async () => {
    const { DiplomaUI } = await import('./ui/diplomaUI.js');
    return new DiplomaUI(uiRoot, {
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
    });
  }
);

const ensureEvolutionUI = createLazySingleton(
  () => evolutionUI,
  (inst) => {
    evolutionUI = inst;
  },
  async () => {
    const { EvolutionUI } = await import('./ui/evolutionUI.js');
    return new EvolutionUI(uiRoot);
  }
);

const ensureTownMapUI = createLazySingleton(
  () => townMapUI,
  (inst) => {
    townMapUI = inst;
  },
  async () => {
    const { TownMapUI } = await import('./ui/townMapUI.js');
    return new TownMapUI(uiRoot, {
      onFlyTo: (loc) => {
        if (!loc || !state.hasStarter || (state.mode !== 'OVERWORLD' && state.mode !== 'INTERIOR')) return;
        if (isRoomTransitioning) return;
        closeAllModals();
        if (state.surfActive) {
          state.surfActive = false;
          overworld?.setSurfActive?.(false);
        }
        const fromInterior = state.mode === 'INTERIOR';
        audio.playIntroWhoosh?.() ?? audio.playWarp?.();
        hud.setToast(`Flying to ${loc.name}...`);
        playRoomFade(() => {
          if (fromInterior) enterOverworld();
          overworld.fastTravelTo(loc.x, loc.z, loc.yaw ?? Math.PI);
          audio.playLedgeHop?.();
          recordVisitedLandmark(hud.zoneName, loc.x, loc.z);
          hud.setToast(`Flew to ${loc.name}!`);
          saveGame(false);
          hud.render(state);
        }, { playSfx: false, preDelayMs: 420, holdMs: 260, nextTrack: getOverworldTrack(loc.name) });
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
    });
  }
);

const ensureOptionsUI = createLazySingleton(
  () => optionsUI,
  (inst) => {
    optionsUI = inst;
  },
  async () => {
    const { OptionsUI } = await import('./ui/optionsUI.js');
    return new OptionsUI(uiRoot, {
      onChange: (opts) => {
        applyOptions(opts, { persist: true });
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
    });
  }
);

const LEAGUE_GAUNTLET_IDS = ['e4_lorelei', 'e4_bruno', 'e4_agatha', 'e4_lance', 'champion_rival'];

function resetLeagueGauntlet() {
  if (!(state.defeatedTrainers instanceof Set)) return false;
  let cleared = false;
  for (const id of LEAGUE_GAUNTLET_IDS) {
    if (state.defeatedTrainers.delete(id)) cleared = true;
  }
  if (cleared) syncInteriorsState();
  return cleared;
}

const ensureHallOfFameUI = createLazySingleton(
  () => hallOfFameUI,
  (inst) => {
    hallOfFameUI = inst;
  },
  async () => {
    const { HallOfFameUI } = await import('./ui/hallOfFameUI.js');
    // Return the new Champion to Pallet Town. Save only *after* enterOverworld(): saveGame()
    // records the location only in OVERWORLD/INTERIOR mode, so saving while still in
    // HALL_OF_FAME kept the league room as the save location with the gauntlet reset.
    const returnHomeAsChampion = () => {
      if (state.mode !== 'HALL_OF_FAME') return;
      resetLeagueGauntlet();
      overworld?.setTrainerPosition?.(PALLET_FLY_X, PALLET_FLY_Z, Math.PI);
      enterOverworld();
      saveGame(false);
      hud?.setToast(`Welcome home to Pallet Town, Champion ${state.playerName}!`);
      hud?.render(state);
    };
    return new HallOfFameUI(uiRoot, {
      onContinue: returnHomeAsChampion,
      onClose: returnHomeAsChampion,
    });
  }
);

/**
 * Keyboard cursor for the small main.js modals (trade / choice / fossil / quiz): pushes an input
 * layer, arrows/WASD move a visible `.kb-focus` cursor over `selector` buttons, confirm clicks
 * the focused one, cancel calls onCancel. Returns the layer's pop function.
 */
function attachModalKeyNav(el, { name, selector = 'button', initial = null, onCancel, isOpen }) {
  const targets = () => navTargets(el, selector);
  const items = targets();
  setKbFocus(el, (initial && items.find((b) => b.matches(initial))) || items[0] || null, false);
  return input.pushLayer(
    name,
    (e, ctx) => {
      if (ctx.is('cancel')) {
        e.preventDefault();
        onCancel?.();
      } else if (ctx.isDirection()) {
        e.preventDefault();
        const list = targets();
        if (!list.length) return;
        stepKbFocus(el, list, ctx);
        audio.playSelect?.();
      } else if (ctx.is('confirm')) {
        e.preventDefault();
        const list = targets();
        (currentKbFocus(el, list) || list[0])?.click();
      } else if (ctx.code === 'Tab' || ctx.isAny('menu', 'bag', 'dex')) {
        e.preventDefault();
      }
    },
    { isActive: isOpen }
  );
}

function createTradeOfferModal(rootEl) {
  const el = document.createElement('div');
  el.className = 'modal-backdrop hidden';
  rootEl.appendChild(el);

  let currentOpts = null;
  let popLayer = null;
  const api = {
    isOpen: false,
    open(opts) {
      currentOpts = opts;
      api.isOpen = true;
      const { npc, offeredCreature, offer } = opts;
      const giveSp = SPECIES[offer.giveSpeciesId];
      const speaker = npc?.name || 'Trader Joe';
      el.innerHTML = `
        <div class="modal-card trade-card" role="dialog" aria-label="Link Trade Offer">
          <div class="modal-header">
            <div>
              <h2>${speaker} - Link Trade</h2>
              <div class="muted">Traded Copollamons earn <strong>1.5x XP</strong> in battle!</div>
            </div>
            <button type="button" class="hud-btn close" id="btn-close-trade">Cancel (Esc)</button>
          </div>
          <div class="trade-swap-row">
            <div class="trade-mon-box">
              <div class="muted">You Send</div>
              <strong>${getDisplayName(offeredCreature)}</strong>
              <div>Lv.${offeredCreature.level} - ${SPECIES[offeredCreature.speciesId]?.name || offeredCreature.speciesId}</div>
            </div>
            <div class="trade-arrow">-&gt;</div>
            <div class="trade-mon-box highlight">
              <div class="muted">You Receive (1.5x XP!)</div>
              <strong>"${offer.giveNickname || 'SPOONJOE'}"</strong>
              <div>Lv.${offer.giveLevel || 8} - ${giveSp?.name || offer.giveSpeciesId}</div>
            </div>
          </div>
          <div class="trade-actions">
            <button type="button" class="action-btn secondary" id="btn-trade-decline">Maybe Later</button>
            <button type="button" class="action-btn primary-cta" id="btn-trade-confirm">Confirm Trade</button>
          </div>
        </div>
      `;
      el.classList.remove('hidden');
      el.querySelector('#btn-close-trade')?.addEventListener('click', () => {
        audio.playSelect();
        api.close();
      });
      el.querySelector('#btn-trade-decline')?.addEventListener('click', () => {
        audio.playSelect();
        api.close();
      });
      el.querySelector('#btn-trade-confirm')?.addEventListener('click', () => {
        const confirmFn = currentOpts?.onConfirm;
        api.close();
        confirmFn?.();
      });
      popLayer?.();
      popLayer = attachModalKeyNav(el, {
        name: 'tradeOffer',
        selector: '.trade-actions button, #btn-close-trade',
        initial: '#btn-trade-confirm',
        onCancel: () => {
          audio.playSelect();
          api.close();
        },
        isOpen: () => api.isOpen,
      });
    },
    close() {
      if (!api.isOpen) return;
      api.isOpen = false;
      popLayer?.();
      popLayer = null;
      currentOpts = null;
      el.classList.add('hidden');
    },
  };
  el.addEventListener('click', (e) => {
    if (e.target === el) {
      audio.playSelect();
      api.close();
    }
  });
  return api;
}

// Small generic multi-choice modal (used by the Cable Club attendant).
function createChoiceModal(rootEl) {
  const el = document.createElement('div');
  el.className = 'modal-backdrop hidden';
  rootEl.appendChild(el);
  let popLayer = null;
  const api = {
    isOpen: false,
    open({ title = 'Choose', message = '', choices = [] } = {}) {
      api.isOpen = true;
      const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      el.innerHTML = `
        <div class="modal-card trade-card" role="dialog" aria-label="${esc(title)}">
          <div class="modal-header">
            <div><h2>${esc(title)}</h2><div class="muted">${esc(message)}</div></div>
            <button type="button" class="hud-btn close" data-choice-cancel>Close (Esc)</button>
          </div>
          <div class="trade-actions" style="flex-wrap:wrap;gap:8px;">
            ${choices
              .map(
                (c, i) =>
                  `<button type="button" class="action-btn ${i === 0 ? 'primary-cta' : 'secondary'}" data-choice-idx="${i}">${esc(c.label)}</button>`
              )
              .join('')}
          </div>
        </div>`;
      el.classList.remove('hidden');
      el.querySelector('[data-choice-cancel]')?.addEventListener('click', () => {
        audio.playSelect?.();
        api.close();
      });
      el.querySelectorAll('[data-choice-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const choice = choices[Number(btn.dataset.choiceIdx)];
          audio.playSelect?.();
          api.close();
          choice?.onSelect?.();
        });
      });
      // Keyboard: arrows/WASD move the cursor, confirm picks, cancel closes (input router layer).
      popLayer?.();
      popLayer = attachModalKeyNav(el, {
        name: 'choiceModal',
        selector: '[data-choice-idx]',
        onCancel: () => {
          audio.playSelect?.();
          api.close();
        },
        isOpen: () => api.isOpen,
      });
    },
    close() {
      if (!api.isOpen) return;
      api.isOpen = false;
      el.classList.add('hidden');
      popLayer?.();
      popLayer = null;
    },
  };
  el.addEventListener('click', (e) => {
    if (e.target === el) api.close();
  });
  return api;
}

function createFossilChoiceModal(rootEl) {
  const el = document.createElement('div');
  el.className = 'modal-backdrop hidden';
  rootEl.appendChild(el);

  let currentOpts = null;
  let popLayer = null;
  const api = {
    isOpen: false,
    open(opts) {
      currentOpts = opts;
      api.isOpen = true;
      const { npc, options = [] } = opts;
      const desc =
        npc?.dialogue?.[0] ||
        'Two ancient fossils rest in Mt. Moon. Choose one to revive into a Copollamon!';
      const btnsHtml = options
        .map((opt, idx) => {
          const icon = opt.choice === 'helix' ? '🐚' : opt.choice === 'amber' ? '🟠' : '🦀';
          return `<button type="button" class="action-btn primary-cta" data-fossil-idx="${idx}">${icon} ${opt.label}</button>`;
        })
        .join('');
      el.innerHTML = `
        <div class="modal-card trade-card" role="dialog" aria-label="${npc?.name || 'Fossils'}">
          <div class="modal-header">
            <div>
              <h2>${npc?.name || 'Mt. Moon Fossils'}</h2>
              <div class="muted">${desc}</div>
            </div>
            <button type="button" class="hud-btn close" id="btn-close-fossil">Cancel (Esc)</button>
          </div>
          <div class="trade-actions" style="flex-direction:column;align-items:stretch;gap:10px">
            ${btnsHtml}
            <button type="button" class="action-btn secondary" id="btn-fossil-later">Leave Fossils for Now</button>
          </div>
        </div>
      `;
      el.classList.remove('hidden');
      el.querySelector('#btn-close-fossil')?.addEventListener('click', () => {
        audio.playSelect();
        api.close();
      });
      el.querySelector('#btn-fossil-later')?.addEventListener('click', () => {
        audio.playSelect();
        api.close();
      });
      el.querySelectorAll('[data-fossil-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const picked = options[Number(btn.dataset.fossilIdx)];
          const onChoose = currentOpts?.onChoose;
          api.close();
          if (picked) onChoose?.(picked);
        });
      });
      popLayer?.();
      popLayer = attachModalKeyNav(el, {
        name: 'fossilChoice',
        selector: '.trade-actions button, #btn-close-fossil',
        initial: '[data-fossil-idx]',
        onCancel: () => {
          audio.playSelect();
          api.close();
        },
        isOpen: () => api.isOpen,
      });
    },
    close() {
      if (!api.isOpen) return;
      api.isOpen = false;
      popLayer?.();
      popLayer = null;
      currentOpts = null;
      el.classList.add('hidden');
    },
  };
  el.addEventListener('click', (e) => {
    if (e.target === el) {
      audio.playSelect();
      api.close();
    }
  });
  return api;
}

function createQuizModal(rootEl) {
  const el = document.createElement('div');
  el.className = 'modal-backdrop hidden';
  rootEl.appendChild(el);

  let currentOpts = null;
  let popLayer = null;
  const api = {
    isOpen: false,
    open(opts) {
      currentOpts = opts;
      api.isOpen = true;
      const { quizIndex = 0, question = '', choices = [] } = opts;
      const btnsHtml = choices
        .map((label, idx) => `<button type="button" class="action-btn primary-cta" data-quiz-choice="${idx}">${label}</button>`)
        .join('');
      el.innerHTML = `
        <div class="modal-card trade-card" role="dialog" aria-label="Cinnabar Gym Quiz">
          <div class="modal-header">
            <div>
              <h2>Cinnabar Quiz Machine #${quizIndex + 1}</h2>
              <div class="muted">${question}</div>
            </div>
            <button type="button" class="hud-btn close" id="btn-close-quiz">Cancel (Esc)</button>
          </div>
          <div class="trade-actions" style="flex-direction:column;align-items:stretch;gap:10px">
            ${btnsHtml}
          </div>
        </div>
      `;
      el.classList.remove('hidden');
      el.querySelector('#btn-close-quiz')?.addEventListener('click', () => {
        audio.playSelect();
        api.close();
      });
      el.querySelectorAll('[data-quiz-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.quizChoice);
          const onAnswer = currentOpts?.onAnswer;
          api.close();
          onAnswer?.(idx);
        });
      });
      popLayer?.();
      popLayer = attachModalKeyNav(el, {
        name: 'quiz',
        selector: '[data-quiz-choice], #btn-close-quiz',
        initial: '[data-quiz-choice]',
        onCancel: () => {
          audio.playSelect();
          api.close();
        },
        isOpen: () => api.isOpen,
      });
    },
    close() {
      if (!api.isOpen) return;
      api.isOpen = false;
      popLayer?.();
      popLayer = null;
      currentOpts = null;
      el.classList.add('hidden');
    },
  };
  el.addEventListener('click', (e) => {
    if (e.target === el) {
      audio.playSelect();
      api.close();
    }
  });
  return api;
}

function applyOptions(nextOptions = {}, { persist = true } = {}) {
  const merged = { ...state.options, ...(nextOptions || {}) };
  state.options = merged;

  const pixelRatio = merged.graphics === 'balanced' ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pixelRatio);
  const shadowSize = merged.graphics === 'balanced' ? 1024 : 2048;
  if (sun.shadow.mapSize.x !== shadowSize || sun.shadow.mapSize.y !== shadowSize) {
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  overworld?.applyGraphicsQuality?.(merged.graphics);

  if (typeof merged.musicVol === 'number') {
    audio.setMusicVolume?.(merged.musicVol);
  }
  if (typeof merged.sfxVol === 'number') {
    audio.setSfxVolume?.(merged.sfxVol);
  }
  dialogueUI?.setSpeed?.(merged.textSpeed || 'mid');
  battleUI?.setTextSpeed?.(merged.textSpeed || 'mid');
  // Key rebinding (Options > Controls). sanitizeBindings() inside makes bad/missing data safe.
  merged.keyBindings = input.setBindings(merged.keyBindings);
  battle?.setOptions?.(merged);

  if (persist) {
    persistStoredOptions(merged);
    // Options also live in OPTIONS_STORAGE_KEY (which wins on load), so only rewrite the save
    // from the field, via saveGame() so the current position is recorded rather than a stale one.
    if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') {
      saveGame(false);
    }
  }
}

function getSaveSummary() {
  if (!hasSave()) return { hasSave: false };
  const saved = loadSave();
  if (!saved || (!saved.party?.length && !saved.locationId)) return { hasSave: false };
  const badgeTotal = saved.badges instanceof Set ? saved.badges.size : Array.isArray(saved.badges) ? saved.badges.length : 0;
  const caughtTotal = saved.joedexCaught instanceof Set ? saved.joedexCaught.size : Array.isArray(saved.joedexCaught) ? saved.joedexCaught.length : 0;
  return {
    hasSave: true,
    ...saved,
    lead: saved.party?.[0] || null,
    badgeCount: badgeTotal,
    caughtCount: caughtTotal,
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

function showSaveToast(phase = 'saved') {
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
  saveToastEl.classList.toggle('is-saved', !isSaving);
  saveToastEl.innerHTML = `${buildMiniJoeballSvg(isSaving)}<span>${
    isSaving ? "Saving Joe's Adventure..." : "Saved Joe's Adventure!"
  }</span>`;
  saveToastEl.classList.add('is-visible');
  if (saveToastHideTimer) clearTimeout(saveToastHideTimer);
  if (!isSaving) {
    saveToastHideTimer = setTimeout(() => {
      saveToastEl?.classList.remove('is-visible');
    }, 2400);
  }
}

function saveGame(showToast = false) {
  if (state.mode === 'INTERIOR' && interiors?.activeRoomId) {
    state.locationId = interiors.activeRoomId;
    state.returnDoorId = interiors?.getExitReturnDoorId?.() || state.returnDoorId || null;
    if (interiors.trainerPos) {
      state.interiorPos = {
        x: interiors.trainerPos.x,
        z: interiors.trainerPos.z,
        yaw: interiors.trainerYaw ?? 0,
      };
    }
  } else if (state.mode === 'OVERWORLD' && overworld?.trainerPos) {
    state.locationId = 'overworld';
    state.interiorPos = null;
    state.returnDoorId = null;
    state.playerPos = { x: overworld.trainerPos.x, z: overworld.trainerPos.z };
    state.playerYaw = overworld.trainerYaw;
  }
  state.worldVersion = WORLD_SAVE_VERSION;
  state.storyFlags?.add?.('world_pokered_v1');
  if (showToast) {
    if (saveToastPhaseTimer) clearTimeout(saveToastPhaseTimer);
    showSaveToast('saving');
  }
  const ok = writeSave(state);
  if (showToast && ok) {
    saveToastPhaseTimer = setTimeout(() => {
      audio.playSave?.() ?? audio.playSelect();
      showSaveToast('saved');
      if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud?.render(state);
    }, 1100);
  } else if (showToast && !ok) {
    saveToastEl?.classList.remove('is-visible');
  }
  return ok;
}

function applySaveData(saved) {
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
    const safeExit = getDoorExitPosition(state.lastHealCenterDoorId || 'house_1f');
    const safeX = isInsideWalkableFootprint(safeExit.x, safeExit.z) ? safeExit.x : PALLET_FLY_X;
    const safeZ = isInsideWalkableFootprint(safeExit.x, safeExit.z) ? safeExit.z : PALLET_FLY_Z;
    state.playerPos = { x: safeX, z: safeZ };
    state.playerYaw = safeExit.yaw ?? Math.PI;
  }
  state.worldVersion = WORLD_SAVE_VERSION;
  state.storyFlags.add('world_pokered_v1');
}

function recordVisitedLandmark(zoneLabel = '', x = overworld?.trainerPos?.x ?? PALLET_FLY_X, z = overworld?.trainerPos?.z ?? PALLET_FLY_Z) {
  if (!Array.isArray(state.visitedLandmarks)) {
    state.visitedLandmarks = ['pallet_town'];
  }
  const add = (id) => {
    if (id && !state.visitedLandmarks.includes(id)) {
      state.visitedLandmarks.push(id);
    }
  };
  add('pallet_town');
  if (zoneLabel) add(zoneLabel);
  const zl = String(zoneLabel || '').toLowerCase();
  const { tx, tz } = worldToTile(x, z);
  const mapId = getPokeredMapAt(tx, tz)?.id || '';

  if (zl.includes('pallet') || mapId === 'pallet_town') add('pallet_town');
  if ((zl.includes('route 1') && !zl.includes('route 10') && !zl.includes('route 11') && !zl.includes('route 12')) || mapId === 'route_1') {
    add('route_1');
  }
  if (zl.includes('viridian city') || zl.includes('viridian gym') || mapId === 'viridian_city') {
    add('viridian_city');
  }
  if (zl.includes('viridian forest')) add('viridian_forest');
  if (zl.includes('pewter') || mapId === 'pewter_city') {
    add('pewter_city');
  }
  if (zl.includes('mt. moon') || zl.includes('mt moon')) add('mt_moon');
  if (zl.includes('cerulean city') || zl.includes('cerulean gym') || mapId === 'cerulean_city') {
    add('cerulean_city');
  }
  if (zl.includes('cerulean cave')) add('cerulean_cave');
  if (zl.includes('route 24') || zl.includes('route 25') || mapId === 'route_24' || mapId === 'route_25') {
    add('route_24');
  }
  if (zl.includes('power plant')) add('power_plant');
  if (zl.includes('lavender') || mapId === 'lavender_town') {
    add('lavender_town');
  }
  if (zl.includes('vermilion') || mapId === 'vermilion_city') {
    add('vermilion_city');
  }
  if (zl.includes('saffron') || mapId === 'saffron_city') {
    add('saffron_city');
  }
  if (zl.includes('celadon') || mapId === 'celadon_city') {
    add('celadon_city');
  }
  if (zl.includes('cycling road') || zl.includes('route 16') || mapId === 'route_16' || mapId === 'route_17' || mapId === 'route_18') {
    add('cycling_road');
  }
  if (zl.includes('fuchsia') || mapId === 'fuchsia_city') {
    add('fuchsia_city');
  }
  if (zl.includes('safari zone')) add('safari_zone');
  if (zl.includes('seafoam') || zl.includes('route 19') || zl.includes('route 20') || zl.includes('route 21') || mapId === 'route_19' || mapId === 'route_20' || mapId === 'route_21') {
    add('seafoam_islands');
  }
  if (zl.includes('cinnabar') || mapId === 'cinnabar_island') {
    add('cinnabar_island');
  }
  if (zl.includes('victory road') || zl.includes('route 22') || zl.includes('route 23') || mapId === 'route_22' || mapId === 'route_23') {
    add('victory_road');
  }
  if (zl.includes('indigo') || mapId === 'indigo_plateau') {
    add('indigo_plateau');
  }
}

function healParty({ silent = false } = {}) {
  for (const c of state.party) {
    healCreature(c);
  }
  // Anti-softlock only: a trainer with no Joeballs and no money for one gets a small refill.
  // (Topping up to 5 on every heal made balls free.)
  const ballPrice = Number(ITEMS.joeball?.price) || 200;
  if (state.hasStarter && state.bag && (state.bag.joeball ?? 0) <= 0 && (state.money ?? 0) < ballPrice) {
    state.bag.joeball = 5;
  }
  if (!silent) {
    if (!audio.playJingle?.('pkmnHealed')) {
      audio.playHeal();
    }
    const activePos = state.mode === 'INTERIOR' ? interiors?.trainerPos : overworld?.trainerPos;
    if (activePos) {
      vfx.spawnBurst(activePos.clone().add(new THREE.Vector3(0, 1.0, 0)), 'Heal', 28, 3.8, 0.8);
    }
    hud?.setToast('Party healed to full HP & PP!');
  }
  // Outside the field (e.g. the blackout path in BATTLE mode) the location isn't current yet;
  // the caller saves once the player is back at the Joe-Center.
  if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') {
    saveGame(false);
    hud?.render(state);
  }
}

/**
 * Persist a story flag raised (or cleared) by the world/interior layer — boulder switches,
 * Seafoam currents, the Mansion switch, Silph doors — into the canonical main state so a
 * later syncInteriorsState()/syncOverworldState() doesn't discard it and it reaches the save.
 */
function handleWorldStoryFlag(flag, value = true) {
  if (!flag) return;
  // The world layer already updated its own copy; just mirror it into main state (the next
  // sync/save picks it up). Re-syncing here would swap the interiors' Set mid-puzzle-step.
  const flags = ensureStateSet('storyFlags');
  if (value) flags.add(flag);
  else flags.delete(flag);
}

function syncInteriorsState() {
  interiors?.syncState({
    hasStarter: Boolean(state.hasStarter),
    starterId: state.starterId || null,
    rivalStarterId: state.rivalStarterId || null,
    labRivalDone: Boolean(state.labRivalDone),
    defeatedTrainers: state.defeatedTrainers,
    badges: state.badges,
    badgeCount: badgeCount(),
    storyFlags: state.storyFlags,
    keyItems: state.keyItems,
    defeatedStatics: state.defeatedStatics,
    cutBushesCleared: state.cutBushesCleared,
    pushedBoulders: state.pushedBoulders,
    hallOfFame: Boolean(state.hallOfFame),
    repelSteps: state.repelSteps ?? 0,
    leadLevel: getLeadLevel(),
    playerName: state.playerName,
    rivalName: state.rivalName,
  });
}

function syncOverworldState() {
  const leadLevel = getLeadLevel();
  overworld?.syncWorldState({
    defeatedTrainers: state.defeatedTrainers,
    defeatedStatics: state.defeatedStatics,
    storyFlags: state.storyFlags,
    collectedOrbs: state.collectedOrbs,
    hiddenItemsFound: state.hiddenItemsFound,
    omnijoeDefeated: Boolean(state.legendaryCaught || state.defeatedStatics?.has?.('static_mewtwo')),
    playerName: state.playerName,
    rivalName: state.rivalName,
    repelSteps: state.repelSteps ?? 0,
    leadLevel,
    party: state.party,
    hasStarter: Boolean(state.hasStarter),
    badges: state.badges,
    keyItems: state.keyItems,
    cutBushesCleared: state.cutBushesCleared,
    bikeActive: Boolean(state.bikeActive),
    surfActive: Boolean(state.surfActive),
    hallOfFame: Boolean(state.hallOfFame),
  });
}

function getOverworldTrack(zoneName = '') {
  if (state.surfActive) return 'surfing';
  if (state.bikeActive) return 'bikeRiding';
  const z = String(zoneName || '').toLowerCase();
  // Explicit route numbers match pret/pokered data/maps/songs.asm before landmark substrings
  if (/\broute\s*23\b/.test(z)) return 'indigo';
  if (/\broute\s*(?:24|25)\b/.test(z) || z.includes('nugget bridge') || z.includes('sea cottage')) {
    return 'routes2';
  }
  if (/\broute\s*(?:1[1-5])\b/.test(z) || z.includes('silence')) return 'routes4';
  if (/\broute\s*[12]\b/.test(z)) return 'route1';
  if (/\broute\s*(?:[3-9]|10|1[6-9]|2[0-2])\b/.test(z) || z.includes('cycling road') || z.includes('sea route')) {
    return 'routes3';
  }
  if (z.includes('safari zone')) return 'safariZone';
  if (z.includes('viridian forest') || z.includes('diglett') || z.includes('seafoam')) return 'forest';
  if (z.includes('vermilion harbor') || z.includes('s.s. anne') || z.includes('ss anne')) {
    return 'ssAnne';
  }
  if (z.includes('mt. moon') || z.includes('mt moon') || z.includes('rock tunnel') || z.includes('victory road')) {
    return 'dungeon3';
  }
  if (z.includes('power plant') || z.includes('cerulean cave')) return 'cave';
  if (z.includes('indigo plateau') || z.includes('pokemon league') || z.includes('copollamon league')) return 'indigo';
  if (z.includes('lavender') || z.includes('pokemon tower') || z.includes('copollamon tower')) return 'lavender';
  if (z.includes('cinnabar')) return 'cinnabar';
  if (z.includes('pallet')) return 'pallet';
  if (z.includes('viridian') || z.includes('pewter') || z.includes('saffron')) return 'city';
  if (z.includes('cerulean') || z.includes('fuchsia')) return 'cerulean';
  if (z.includes('vermilion')) return 'vermilion';
  if (z.includes('celadon')) return 'celadon';
  if (z.includes('route')) return 'routes3';
  return 'route1';
}

const INTERIOR_TRACKS = {
  indigo_league: 'gym',
  indigo_lobby: 'indigo',
  brunos_room: 'cave',
  agathas_room: 'pokemonTower',
  lances_room: 'indigo',
  champions_room: 'indigo',
  hall_of_fame: 'hallOfFame',
  prof_lab: 'lab',
  joe_center: 'center',
  joe_mart: 'center',
  joe_corner: 'gamecorner',
  joe_corner_prize_room: 'celadon',
  pokemon_tower: 'pokemonTower',
  silph_co: 'silphCo',
  pokemon_mansion: 'cinnabarMansion',
  rival_house: 'pallet',
  house_1f: 'pallet',
  bedroom_2f: 'pallet',
  ss_anne: 'ssAnne',
  rocket_hideout: 'cave',
  mt_moon: 'dungeon3',
  rock_tunnel: 'dungeon3',
  digletts_cave: 'forest',
  viridian_forest: 'forest',
  victory_road: 'dungeon3',
  cerulean_cave: 'cave',
  seafoam_islands: 'forest',
  underground_5_6: 'route1',
  underground_7_8: 'route1',
  power_plant: 'cave',
  pewter_museum: 'city',
  pewter_museum_2f: 'city',
  bike_shop: 'cerulean',
  vermilion_fan_club: 'vermilion',
  fighting_dojo: 'city',
  celadon_dept: 'center',
  celadon_dept_2f: 'center',
  celadon_dept_3f: 'center',
  celadon_dept_4f: 'center',
  celadon_dept_5f: 'center',
  celadon_dept_roof: 'center',
  celadon_dept_elevator: 'center',
  celadon_mansion: 'celadon',
  celadon_mansion_2f: 'celadon',
  celadon_mansion_3f: 'celadon',
  celadon_mansion_roof: 'celadon',
  celadon_mansion_roof_house: 'celadon',
  warden_house: 'cerulean',
  cinnabar_lab: 'cinnabar',
  cinnabar_lab_trade_room: 'cinnabar',
  cinnabar_lab_metronome_room: 'cinnabar',
  cinnabar_lab_fossil_room: 'cinnabar',
  fuji_house: 'lavender',
  bills_cottage: 'cerulean',
  route16_fly_house: 'celadon',
  route2_aide_house: 'city',
  route5_daycare: 'city',
  safari_secret_house: 'safariZone',
  cerulean_trashed_house: 'cerulean',
  safari_zone_gate: 'cerulean',
  safari_zone_center: 'safariZone',
  safari_zone_east: 'safariZone',
  safari_zone_north: 'safariZone',
  safari_zone_west: 'safariZone',
  safari_zone_center_rest_house: 'safariZone',
  safari_zone_east_rest_house: 'safariZone',
  safari_zone_north_rest_house: 'safariZone',
  safari_zone_west_rest_house: 'safariZone',
  vermilion_dock: 'ssAnne',
  viridian_school_house: 'city',
  viridian_nickname_house: 'city',
  pewter_nidoran_house: 'city',
  pewter_speech_house: 'city',
  cerulean_trade_house: 'cerulean',
  cerulean_badge_house: 'city',
  vermilion_pidgey_house: 'vermilion',
  vermilion_old_rod_house: 'cerulean',
  vermilion_trade_house: 'vermilion',
  lavender_cubone_house: 'lavender',
  name_raters_house: 'cerulean',
  celadon_diner: 'celadon',
  celadon_chief_house: 'celadon',
  celadon_hotel: 'celadon',
  fuchsia_bills_grandpas_house: 'cerulean',
  fuchsia_meeting_room: 'cerulean',
  fuchsia_good_rod_house: 'cerulean',
  copycats_house_1f: 'city',
  copycats_house_2f: 'city',
  saffron_pidgey_house: 'city',
  mr_psychics_house: 'city',
  route12_super_rod_house: 'celadon',
  viridian_forest_south_gate: 'city',
  viridian_forest_north_gate: 'city',
  route2_gate: 'city',
  digletts_cave_route2: 'forest',
  digletts_cave_route11: 'forest',
  underground_path_route5: 'city',
  underground_path_route6: 'city',
  underground_path_route7: 'city',
  underground_path_route8: 'city',
  route5_gate: 'city',
  route6_gate: 'city',
  route7_gate: 'city',
  route8_gate: 'city',
  route11_gate_1f: 'vermilion',
  route11_gate_2f: 'vermilion',
  route12_gate_1f: 'city',
  route12_gate_2f: 'city',
  route15_gate_1f: 'city',
  route15_gate_2f: 'city',
  route16_gate_1f: 'city',
  route16_gate_2f: 'city',
  route18_gate_1f: 'city',
  route18_gate_2f: 'city',
  route22_gate: 'forest',
  trade_center: 'celadon',
  colosseum: 'celadon',
};

// Prefix rules (checked in order) so every floor/wing of a multi-room dungeon shares its Gen 1 BGM.
const INTERIOR_TRACK_PREFIXES = [
  ['ss_anne', 'ssAnne'],
  ['silph_co', 'silphCo'],
  ['pokemon_tower', 'pokemonTower'],
  ['pokemon_mansion', 'cinnabarMansion'],
  ['rocket_hideout', 'cave'],
  ['mt_moon', 'dungeon3'],
  ['rock_tunnel', 'dungeon3'],
  ['digletts_cave', 'forest'],
  ['victory_road', 'dungeon3'],
  ['cerulean_cave', 'cave'],
  ['seafoam_islands', 'forest'],
  ['power_plant', 'cave'],
  ['hall_of_fame', 'hallOfFame'],
];

function getInteriorTrack(roomId = '') {
  const id = String(roomId || '');
  if (id.endsWith('_gym')) return 'gym';
  for (const [prefix, track] of INTERIOR_TRACK_PREFIXES) {
    if (id.startsWith(prefix)) return track;
  }
  return INTERIOR_TRACKS[id] || 'pallet';
}

// Gen 1 trainer-sight jingle: rival / evil / female / male variants.
const EVIL_TRAINER_RE = /rocket|burglar|scientist|channeler|juggler|giovanni|biker|cue_?ball/i;
const FEMALE_TRAINER_RE = /lass|jr_?trainer_?f|cooltrainer_?f|beauty|swimmer_?f|girl|waitress|\bf\b|_f_|female|erika|sabrina|misty|lorelei|agatha/i;

function getTrainerEncounterTrack(trainer) {
  if (!trainer) return 'meetmaletrainer';
  if (trainer.encounterMusic) return trainer.encounterMusic;
  const id = String(trainer.id || '');
  if (id.startsWith('rival') && id !== 'champion_rival') return 'meetrival';
  const tag = `${trainer.trainerClass || ''} ${trainer.title || ''} ${id}`;
  if (EVIL_TRAINER_RE.test(tag)) return 'meeteviltrainer';
  if (FEMALE_TRAINER_RE.test(tag)) return 'meetfemaletrainer';
  return 'meetmaletrainer';
}

function getTrainerBattleTrack(trainer) {
  if (trainer?.battleMusic) return trainer.battleMusic;
  if (trainer?.id === 'champion_rival' || trainer?.isChampion) return 'champion';
  if (trainer?.isGymLeader || String(trainer?.id || '').startsWith('e4_')) return 'gymbattle';
  return 'trainerbattle';
}

function enterOpening() {
  hmFieldBusy = false;
  fishingBusy = false;
  closeAllModals();
  dialogueUI?.close();
  hud?.setDarkCaveMode?.(false);
  state.mode = 'OPENING';
  applyOverworldSceneAtmosphere();
  setCameraFov(38);
  setSunShadowBounds(38);
  overworld?.setActive(false);
  interiors?.setActive(false);
  battle?.setActive(false);
  battleUI?.hide();
  hud.hide();
  profIntro?.hide();
  starterUI?.hide();
  audio.playMusic?.('title');
  openingIntro.show(getSaveSummary());
}

async function enterProfIntro() {
  hmFieldBusy = false;
  fishingBusy = false;
  closeAllModals();
  hud?.setDarkCaveMode?.(false);
  state.mode = 'PROF_INTRO';
  applyOverworldSceneAtmosphere();
  setCameraFov(38);
  setSunShadowBounds(38);
  openingIntro.hide();
  starterUI?.hide();
  overworld?.setActive(false);
  interiors?.setActive(false);
  battle?.setActive(false);
  hud.hide();
  audio.playMusic('meetProfOak');
  const ui = await ensureProfIntro();
  if (state.mode === 'PROF_INTRO') ui.show();
}

async function enterStarterSelect() {
  closeAllModals();
  hud?.setDarkCaveMode?.(false);
  state.mode = 'STARTER';
  applyOverworldSceneAtmosphere();
  setCameraFov(38);
  setSunShadowBounds(38);
  openingIntro.hide();
  profIntro?.hide();
  overworld?.setActive(false);
  interiors?.setActive(false);
  battle?.setActive(false);
  hud.hide();
  audio.playMusic('lab');
  const ui = await ensureStarterSelect();
  if (state.mode === 'STARTER') ui.show();
}

function promotePendingFossilsOnExit(prevRoomId) {
  if (prevRoomId !== 'cinnabar_lab_fossil_room') return;
  const flags = ensureStateSet('storyFlags');
  for (const choice of ['amber', 'helix', 'dome']) {
    const pendingKey = `fossil_pending_${choice}`;
    if (flags.has(pendingKey)) {
      flags.delete(pendingKey);
      flags.add(`fossil_ready_${choice}`);
    }
  }
}

function enterInterior(roomId, spawnKeyOrPos = 'default', returnDoorId = null) {
  const targetRoom = roomId || 'bedroom_2f';
  if (state.locationId && state.locationId !== targetRoom) {
    promotePendingFossilsOnExit(state.locationId);
  }
  input.releaseAll();
  overworld?.setActive(false);
  openingIntro?.hide();
  profIntro?.hide();
  starterUI?.hide();
  starterUI?.closeLabBallPreview?.();
  battle?.setActive(false);
  battleUI?.hide();

  if (targetRoom === 'indigo_lobby') {
    resetLeagueGauntlet();
  }
  state.mode = 'INTERIOR';
  state.locationId = targetRoom;
  setCameraFov(34);
  setSunShadowBounds(22);
  interiors.setActive(true);
  syncInteriorsState();
  const roomInfo = interiors.enterRoom(targetRoom, spawnKeyOrPos, returnDoorId);
  applyInteriorSceneAtmosphere(roomInfo);
  state.returnDoorId = roomInfo?.returnDoorId || interiors.getExitReturnDoorId?.() || returnDoorId || null;
  hud.zoneName = roomInfo?.label || interiors.getRoomLabel(targetRoom) || targetRoom;
  hud.interactionPrompt = null;
  hud.nearShrine = false;
  hud.nearbyLabel = null;
  hud.setInteriorMode(true);
  const isDarkRockTunnel =
    Boolean(roomInfo?.isDarkCave || targetRoom.startsWith('rock_tunnel')) &&
    !(hasKeyItem('hm05_flash') && hasBadge(HM_REQUIREMENTS.hm05_flash || 'boulder_badge'));
  hud.setDarkCaveMode?.(isDarkRockTunnel);
  hud.show(state);

  audio.playMusic(getInteriorTrack(targetRoom));
  syncSafariSession(targetRoom);

  if (
    targetRoom === 'joe_mart' &&
    (returnDoorId === 'joe_mart' || state.returnDoorId === 'joe_mart') &&
    state.hasStarter &&
    !state.storyFlags.has('got_oaks_parcel') &&
    !state.storyFlags.has('delivered_oaks_parcel')
  ) {
    setTimeout(() => {
      if (state.mode !== 'INTERIOR' || state.locationId !== 'joe_mart') return;
      interiors?.playViridianMartParcelScene?.({
        showDialogue: (opts) => dialogueUI.show(opts),
        playerName: state.playerName,
        onGiveParcel: () => {
          ensureStateSet('storyFlags').add('got_oaks_parcel');
          addKeyItem('oaks_parcel');
          syncOverworldState();
          syncInteriorsState();
          audio.playCatchSuccess?.() ?? audio.playSelect();
          saveGame(false);
          hud.setToast("Received PROF. JOE'S PARCEL! Deliver it to Prof. Joe in Pallet Town.");
          hud.render(state);
        },
      });
    }, 140);
  }
}

function enterOverworld() {
  resetLeagueGauntlet();
  if (state.locationId && state.locationId !== 'overworld') {
    promotePendingFossilsOnExit(state.locationId);
  }
  if (state.safari) {
    state.safari = null;
    safariZoneUI?.hideHud();
  }
  input.releaseAll();
  interiors?.setActive(false);
  hud?.setDarkCaveMode?.(false);
  state.mode = 'OVERWORLD';
  state.locationId = 'overworld';
  state.interiorPos = null;
  state.returnDoorId = null;
  applyOverworldSceneAtmosphere();
  setCameraFov(34);
  setSunShadowBounds(38);
  openingIntro?.hide();
  profIntro?.hide();
  starterUI?.hide();
  starterUI?.closeLabBallPreview?.();
  battle?.setActive(false);
  battleUI?.hide();
  overworld?.setActive(true);
  hud.setInteriorMode(false);
  const px = overworld?.trainerPos?.x ?? PALLET_FLY_X;
  const pz = overworld?.trainerPos?.z ?? PALLET_FLY_Z;
  const ovZone =
    overworld?._computeZoneLabel?.(overworld?._getZoneAt?.(px, pz)) ||
    overworld?.currentZoneName ||
    'Pallet Town';
  if (overworld) overworld.currentZoneName = ovZone;
  hud.zoneName = ovZone;
  hud.interactionPrompt = null;
  hud.nearShrine = false;
  hud.nearbyLabel = null;
  recordVisitedLandmark(ovZone, px, pz);
  syncOverworldState();
  hud.show(state);
  audio.playMusic(getOverworldTrack(ovZone));
}

function getBiomeAt(x, z) {
  const { tx, tz } = worldToTile(x, z);
  if (getPokeredTile(tx, tz) === TILE_CODES.WATER) return 'water';
  const mapId = getPokeredMapAt(tx, tz)?.id || '';
  if (mapId === 'indigo_plateau') return 'summit';
  if (mapId === 'route_23' || mapId === 'route_22' || mapId === 'route_3' || mapId === 'route_9' || mapId === 'route_10') return 'cave';
  if (mapId === 'route_19' || mapId === 'route_20' || mapId === 'route_21') return 'water';
  if (mapId === 'lavender_town') return 'frost';
  if (mapId === 'cinnabar_island' || mapId === 'route_16' || mapId === 'route_17' || mapId === 'route_18') return 'ember';
  return 'meadow';
}

/**
 * battle.startBattle() threw after state.mode was already set to 'BATTLE': put the player back
 * where they were instead of leaving the world inactive in a dead battle (softlock).
 */
function recoverFromFailedBattleStart(err) {
  console.error('[battle] failed to start battle', err);
  try {
    battle?.setActive(false);
  } catch {
    // ignore
  }
  battleUI?.hide();
  state.activeBattleMeta = null;
  state.activeWildRef = null;
  const loc = state.returnLocationId || 'overworld';
  if (loc !== 'overworld') {
    enterInterior(loc, state.returnInteriorPos || 'keep', state.returnDoorId || null);
  } else {
    enterOverworld();
  }
  state.returnLocationId = 'overworld';
  state.returnInteriorPos = null;
  restoreAreaMusic();
  hud?.setToast?.('The battle could not be started. Please try again.');
  hud?.render?.(state);
}

async function startWildEncounter(speciesId, level, wildRef, { mode = 'wild', staticId = null, biome = null } = {}) {
  const canEncounter = state.mode === 'OVERWORLD' || state.mode === 'INTERIOR';
  if (!canEncounter || isOverlayOpen() || isBattleTransitioning || isRoomTransitioning) return;
  // Never send a 0-HP creature out (e.g. a save written with an all-fainted party).
  if (!(state.party || []).some((c) => c && (c.hp ?? 0) > 0)) return;
  if (
    state.safari?.active &&
    state.mode === 'INTERIOR' &&
    SAFARI_ENCOUNTER_ROOMS.has(state.locationId) &&
    mode === 'wild'
  ) {
    startSafariEncounter(speciesId, level);
    return;
  }
  isBattleTransitioning = true;
  const fromInterior = state.mode === 'INTERIOR';
  state.returnLocationId = fromInterior ? state.locationId || interiors?.activeRoomId || 'prof_lab' : 'overworld';
  state.returnInteriorPos =
    fromInterior && interiors?.trainerPos
      ? { x: interiors.trainerPos.x, z: interiors.trainerPos.z, yaw: interiors.trainerYaw ?? 0 }
      : null;
  state.returnDoorId = fromInterior ? interiors?.getExitReturnDoorId?.() || state.returnDoorId || null : null;
  state.mode = 'BATTLE';
  state.activeWildRef = wildRef || null;
  state.activeBattleMeta = {
    mode,
    trainer: null,
    isLegendary: mode === 'legendary',
    staticId: staticId || null,
  };

  const isUnidentifiedGhost =
    mode === 'wild' &&
    fromInterior &&
    String(state.returnLocationId || '').startsWith('pokemon_tower') &&
    !hasKeyItem('silph_scope');

  if (!isUnidentifiedGhost) {
    state.joedexSeen?.add(speciesId);
  }
  input.releaseAll();
  hud?.setDarkCaveMode?.(false);
  setCameraFov(38);
  audio.playEncounter();
  audio.playMusic('battle');

  const lead = state.party?.find((c) => c && c.hp > 0) || state.party?.[0];
  const preloads = [
    SPECIES[speciesId]?.modelUrl && preloadModel(SPECIES[speciesId].modelUrl),
    lead && SPECIES[lead.speciesId]?.modelUrl && preloadModel(SPECIES[lead.speciesId].modelUrl),
  ].filter(Boolean);

  await Promise.all([playBattleTransition(), ...preloads]);

  overworld.setActive(false);
  interiors?.setActive(false);
  hud.hide();
  setSunShadowBounds(22);

  const px = overworld?.trainerPos?.x ?? PALLET_FLY_X;
  const pz = overworld?.trainerPos?.z ?? PALLET_FLY_Z;
  const resolvedBiome =
    biome ||
    (fromInterior ? getDungeonEncounterZone(state.returnLocationId)?.biome || 'cave' : getBiomeAt(px, pz));

  try {
    await battle.startBattle({
      mode,
      party: state.party,
      wildSpeciesId: speciesId,
      wildLevel: level,
      biome: mode === 'legendary' ? (resolvedBiome === 'meadow' ? 'summit' : resolvedBiome) : resolvedBiome,
      options: state.options,
      playerName: state.playerName,
      rivalName: state.rivalName,
      joedexCaught: state.joedexCaught,
      badges: state.badges,
      badgeCount: badgeCount(),
      unidentifiedGhost: isUnidentifiedGhost,
      staticId: staticId || null,
      onStateUpdate: (bState) => {
        // A late update after the battle ended must not re-show the battle UI (its input layer
        // would then swallow every field key).
        if (state.mode !== 'BATTLE') return;
        if (battleUI) battleUI.show(bState, state.party, state.bag);
        else showBattleUIWhenReady(bState);
      },
    });
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
    await new Promise((r) => requestAnimationFrame(r));
  } catch (err) {
    recoverFromFailedBattleStart(err);
  } finally {
    clearBattleTransition();
    isBattleTransitioning = false;
  }
}

async function startTrainerBattle(trainer, skipIntroDialogue = false) {
  const canFightFromMode = state.mode === 'OVERWORLD' || state.mode === 'INTERIOR';
  if (!trainer || !canFightFromMode || isBattleTransitioning || isRoomTransitioning) return;
  if (state.defeatedTrainers.has(trainer.id)) return;

  const speakerName = formatTrainerName(trainer, state.rivalName);

  if (!skipIntroDialogue && trainer.requiresBadges && badgeCount() < trainer.requiresBadges) {
    input.releaseAll();
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker: speakerName,
      lines: formatDialogueLines(
        trainer.dialogueLocked || [`Come back with ${trainer.requiresBadges} Copolla Gym Badges!`],
        { playerName: state.playerName, rivalName: state.rivalName }
      ),
    });
    return;
  }

  if (!skipIntroDialogue && Array.isArray(trainer.dialogueBefore) && trainer.dialogueBefore.length > 0) {
    input.releaseAll();
    const encTrack = trainer.id === 'champion_rival' ? null : getTrainerEncounterTrack(trainer);
    if (encTrack) {
      audio.playMusic?.(encTrack);
    }
    dialogueUI.show({
      speaker: speakerName,
      lines: formatDialogueLines(trainer.dialogueBefore, {
        playerName: state.playerName,
        rivalName: state.rivalName,
      }),
      onComplete: () => startTrainerBattle(trainer, true),
    });
    return;
  }

  isBattleTransitioning = true;
  const fromInterior = state.mode === 'INTERIOR';
  state.returnLocationId = fromInterior ? state.locationId || interiors?.activeRoomId || 'prof_lab' : 'overworld';
  state.returnInteriorPos =
    fromInterior && interiors?.trainerPos
      ? { x: interiors.trainerPos.x, z: interiors.trainerPos.z, yaw: interiors.trainerYaw ?? 0 }
      : null;
  state.returnDoorId = fromInterior ? interiors?.getExitReturnDoorId?.() || state.returnDoorId || null : null;

  state.mode = 'BATTLE';
  state.activeWildRef = null;
  state.activeBattleMeta = { mode: 'trainer', trainer, isLegendary: false };

  for (const slot of trainer.party || []) {
    if (slot.speciesId) state.joedexSeen?.add(slot.speciesId);
  }

  input.releaseAll();
  hud?.setDarkCaveMode?.(false);
  setCameraFov(38);
  audio.playEncounter();
  audio.playMusic(getTrainerBattleTrack(trainer));

  const lead = state.party?.find((c) => c && c.hp > 0) || state.party?.[0];
  const trainerFirstSpeciesId = trainer.party?.[0]?.speciesId || trainer.team?.[0]?.speciesId;
  const rivalBaseId = state.rivalStarterId || getCounterStarter(state.starterId || 'pyrojoe');
  const rivalFirstId = trainer.partyByRivalStarter?.[rivalBaseId]?.[0]?.speciesId;
  const preloadUrls = [
    trainer.modelUrl || '/models/npcs/trainer_scout.glb',
    lead && SPECIES[lead.speciesId]?.modelUrl,
    trainerFirstSpeciesId && SPECIES[trainerFirstSpeciesId]?.modelUrl,
    rivalFirstId && SPECIES[rivalFirstId]?.modelUrl,
    (trainer.usesRivalStarter || trainer.usesRivalEvolvedStarter) && SPECIES[rivalBaseId]?.modelUrl,
    trainer.usesRivalEvolvedStarter && SPECIES[SPECIES[rivalBaseId]?.evolvesTo?.speciesId]?.modelUrl,
  ];
  const preloads = [...new Set(preloadUrls.filter(Boolean))].map((u) => preloadModel(u));

  await Promise.all([playBattleTransition(), ...preloads]);

  overworld.setActive(false);
  interiors?.setActive(false);
  hud.hide();
  setSunShadowBounds(22);

  const tx = trainer.x ?? trainer.pos?.x ?? overworld?.trainerPos?.x ?? PALLET_FLY_X;
  const tz = trainer.z ?? trainer.pos?.z ?? overworld?.trainerPos?.z ?? PALLET_FLY_Z;
  const battleBiome =
    trainer.interiorId === 'prof_lab' || trainer.isLabBattle
      ? 'lab'
      : trainer.isChampion || trainer.interiorId === 'indigo_league'
      ? 'summit'
      : trainer.isGymLeader || String(trainer.interiorId || '').endsWith('_gym')
      ? 'gym'
      : getBiomeAt(tx, tz);

  try {
    await battle.startBattle({
      mode: 'trainer',
      party: state.party,
      trainer,
      biome: battleBiome,
      options: state.options,
      playerName: state.playerName,
      rivalName: state.rivalName,
      rivalStarterId: state.rivalStarterId,
      starterId: state.starterId,
      joedexCaught: state.joedexCaught,
      badges: state.badges,
      badgeCount: badgeCount(),
      onStateUpdate: (bState) => {
        // A late update after the battle ended must not re-show the battle UI (its input layer
        // would then swallow every field key).
        if (state.mode !== 'BATTLE') return;
        if (battleUI) battleUI.show(bState, state.party, state.bag);
        else showBattleUIWhenReady(bState);
      },
    });
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
    await new Promise((r) => requestAnimationFrame(r));
  } catch (err) {
    recoverFromFailedBattleStart(err);
  } finally {
    clearBattleTransition();
    isBattleTransitioning = false;
  }
}

function collectPendingEvolutions(rawPending) {
  const queue = [];
  const seenUids = new Set();

  if (Array.isArray(rawPending)) {
    for (const entry of rawPending) {
      const creature = entry?.creature || state.party.find((c) => c.uid === entry?.uid);
      const targetId = entry?.toSpeciesId || entry?.targetSpeciesId || entry?.speciesId;
      if (creature && targetId && SPECIES[targetId] && creature.speciesId !== targetId && !seenUids.has(creature.uid)) {
        seenUids.add(creature.uid);
        queue.push({
          creature,
          toSpeciesId: targetId,
          levelsGained: Math.max(1, Number(entry?.levelsGained) || 1),
          canCancel: entry?.canCancel !== false,
        });
      }
    }
  }

  return queue;
}

function flattenMoveLearnQueue(rawPending) {
  const queue = [];
  if (!Array.isArray(rawPending)) return queue;
  for (const entry of rawPending) {
    const creature = entry?.creature || state.party.find((c) => c.uid === entry?.uid);
    if (!creature) continue;
    const moves = Array.isArray(entry?.moves) ? entry.moves : entry?.move ? [entry.move] : [];
    for (const mv of moves) {
      if (!mv) continue;
      const alreadyQueued = queue.some((q) => q.creature === creature && q.move.id === mv.id);
      const alreadyKnown = Array.isArray(creature.moves) && creature.moves.some((m) => m.id === mv.id);
      if (!alreadyQueued && !alreadyKnown) {
        queue.push({ creature, move: mv });
      }
    }
  }
  return queue;
}

async function runMoveLearnQueue(rawPendingOrQueue, onAllDone) {
  const queue = Array.isArray(rawPendingOrQueue) && rawPendingOrQueue[0]?.move
    ? [...rawPendingOrQueue]
    : flattenMoveLearnQueue(rawPendingOrQueue);
  if (queue.length === 0) {
    onAllDone?.();
    return;
  }
  const next = queue.shift();
  const ui = await ensureMoveLearnUI();
  ui.open({
    creature: next.creature,
    move: next.move,
    onComplete: (replacedMoveName) => {
      if (replacedMoveName) {
        hud?.setToast(`${getDisplayName(next.creature)} forgot ${replacedMoveName} and learned ${next.move.name}!`);
      } else if (next.creature.moves?.some((m) => m.id === next.move.id)) {
        hud?.setToast(`${getDisplayName(next.creature)} learned ${next.move.name}!`);
      }
      saveGame(false);
      if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud?.render(state);
      runMoveLearnQueue(queue, onAllDone);
    },
  });
}

async function runEvolutionQueue(queue, onAllDone) {
  if (!queue || queue.length === 0) {
    onAllDone?.();
    return;
  }
  hud?.setDarkCaveMode?.(false);
  state.mode = 'EVOLUTION';
  battle.setActive(false);
  battleUI?.hide();
  // Field evolutions (stones, Rare Candy, post-catch) start from OVERWORLD/INTERIOR: pause the
  // world so its keydown listeners/updates don't run under the evolution screen. Every caller
  // re-enters the location in onAllDone (enterInterior/enterOverworld).
  input.releaseAll();
  overworld?.setActive(false);
  interiors?.setActive(false);
  hud?.hide?.();
  audio.playMusic?.('safariZone');

  const next = queue.shift();
  let ui = null;
  try {
    ui = await ensureEvolutionUI();
  } catch (err) {
    // Never strand the player in EVOLUTION mode if the chunk fails to load: skip this one.
    console.error('[evolution] EvolutionUI failed to load', err);
    runEvolutionQueue(queue, onAllDone);
    return;
  }
  ui.start(next.creature, next.toSpeciesId, (evolvedSpeciesId) => {
    if (evolvedSpeciesId) {
      state.joedexCaught.add(evolvedSpeciesId);
      state.joedexSeen.add(evolvedSpeciesId);
      hud?.setToast(`${getDisplayName(next.creature)} registered to Joedex!`);
      saveGame(false);
      const evoMoves = getEvolutionLearnedMoves(next.creature, {
        levelsGained: next.levelsGained || 1,
      });
      if (evoMoves.length > 0) {
        runMoveLearnQueue(evoMoves, () => runEvolutionQueue(queue, onAllDone));
        return;
      }
    }
    runEvolutionQueue(queue, onAllDone);
  }, { canCancel: next.canCancel !== false });
}

function handleBattleEnd(res = {}) {
  const {
    outcome,
    caughtCreature,
    isNewSpecies,
    rewardMoney = 0,
    payDayCoins = 0,
    badge = null,
    tmReward = null,
    evolutionsPending = [],
    pendingMoveLearns = [],
    trainerId = null,
    dialogueShownInBattle = false,
    badgeAnnouncedInBattle = false,
  } = res;

  const meta = state.activeBattleMeta;
  if (outcome === 'demo_done') {
    const demoSpeaker = meta?.demoSpeaker || 'Old Man';
    battle.setActive(false);
    battleUI?.hide();
    isBattleTransitioning = false;
    clearBattleTransition();
    setCameraFov(44);
    enterOverworld();
    audio.playMusic(getOverworldTrack(hud.zoneName));
    ensureStateSet('storyFlags').add('old_man_tutorial_seen');
    state.joedexSeen?.add?.('weedlejoe');
    syncOverworldState();
    saveGame(false);
    hud.render(state);
    showNpcDialogue(demoSpeaker, [
      "See? That's how it's done! Lower its HP, and status problems like sleep help too.",
      'Now, you go on and catch plenty of your own, {PLAYER}!',
    ]);
    return;
  }
  let finalReturnLoc = state.returnLocationId || 'overworld';
  let finalReturnPos = state.returnInteriorPos || 'keep';
  let finalReturnDoorId = state.returnDoorId || null;
  let postDialog = null;
  let triggerHallOfFame = false;
  let playHealOnReturn = false;
  let caughtPlacement = null;
  let wasNewSpecies = false;

  const payDayBonus = outcome !== 'blackout' ? Math.max(0, Math.floor(Number(payDayCoins) || 0)) : 0;
  if (payDayBonus > 0) {
    state.money = (state.money ?? 0) + payDayBonus;
  }
  const payDaySuffix = payDayBonus > 0 ? ` (+₽${payDayBonus} Pay Day)` : '';

  let postCutsceneFn = null;

  if (outcome === 'caught' && caughtCreature) {
    wasNewSpecies =
      typeof isNewSpecies === 'boolean'
        ? isNewSpecies
        : !state.joedexCaught?.has(caughtCreature.speciesId);
    caughtPlacement = addCreatureToCollection(state, caughtCreature);
    if (state.activeWildRef) {
      overworld.markWildDefeated(state.activeWildRef);
    }
    if (meta?.staticId) {
      ensureStateSet('defeatedStatics').add(meta.staticId);
      if (meta.staticId === 'tower_marowak') {
        ensureStateSet('storyFlags').add('marowak_calmed');
        state.storyFlags.add('tower_marowak_calmed');
        postCutsceneFn = () => interiors?.playTowerMarowakAscend?.();
      } else if (meta.staticId === 'static_snorlax_r16' || meta.staticId === 'static_snorlax_r12' || meta.staticId === 'static_snorlax') {
        overworld.markStaticDefeated?.(meta.staticId, { deferHide: true });
        postCutsceneFn = () => overworld?.playSnorlaxDeparture?.(meta.staticId);
      } else {
        overworld.markStaticDefeated?.(meta.staticId);
      }
      syncInteriorsState();
    }
    if (meta?.isLegendary || meta?.staticId === 'static_mewtwo' || caughtCreature.speciesId === 'omnijoe') {
      state.legendaryCaught = true;
      state.defeatedStatics?.add?.('static_mewtwo');
      overworld.markStaticDefeated?.('static_mewtwo');
      overworld.markLegendaryDefeated?.();
    }
  } else if (outcome === 'win') {
    if (state.activeWildRef) {
      overworld.markWildDefeated(state.activeWildRef);
    }
    if (meta?.staticId) {
      ensureStateSet('defeatedStatics').add(meta.staticId);
      if (meta.staticId === 'tower_marowak') {
        ensureStateSet('storyFlags').add('marowak_calmed');
        state.storyFlags.add('tower_marowak_calmed');
        postCutsceneFn = () => interiors?.playTowerMarowakAscend?.();
      } else if (meta.staticId === 'static_snorlax_r16' || meta.staticId === 'static_snorlax_r12' || meta.staticId === 'static_snorlax') {
        overworld.markStaticDefeated?.(meta.staticId, { deferHide: true });
        postCutsceneFn = () => overworld?.playSnorlaxDeparture?.(meta.staticId);
      } else {
        overworld.markStaticDefeated?.(meta.staticId);
      }
      syncInteriorsState();
    }
    if (meta?.isLegendary || meta?.staticId === 'static_mewtwo') {
      state.legendaryCaught = true;
      state.defeatedStatics?.add?.('static_mewtwo');
      overworld.markStaticDefeated?.('static_mewtwo');
      overworld.markLegendaryDefeated?.();
    }
    const wonTrainerId = trainerId || meta?.trainer?.id;
    if (wonTrainerId) {
      const tr = TRAINERS[wonTrainerId] || meta?.trainer;
      const shouldDepart = Boolean(tr?.despawnsOnDefeat);
      state.defeatedTrainers.add(wonTrainerId);
      if (tr?.repeatable) state.defeatedTrainers.delete(wonTrainerId);
      if (shouldDepart) {
        interiors?.markTrainerDeparting?.(wonTrainerId);
      }
      overworld.markTrainerDefeated(wonTrainerId, { deferDeparture: shouldDepart });
      if (wonTrainerId === 'rival_lab') {
        state.labRivalDone = true;
        interiors?.markTrainerDeparting?.('rival_lab');
      }
      const trainerDisplayName = formatTrainerName(tr, state.rivalName);
      const prize = rewardMoney || tr?.rewardMoney || 0;
      if (prize > 0) {
        state.money = (state.money ?? 0) + prize;
      }

      if (tr?.interiorId) recordVisitedLandmark(tr.interiorId);
      if (wonTrainerId === 'champion_rival' || tr?.isChampion) {
        recordVisitedLandmark('indigo_plateau');
      }

      if (tr?.storyFlag) {
        ensureStateSet('storyFlags').add(tr.storyFlag);
      }
      if (wonTrainerId === 'nugget_bridge_rocket' && !state.storyFlags?.has?.('got_nugget_bridge_prize')) {
        ensureStateSet('storyFlags').add('got_nugget_bridge_prize');
        state.bag.joe_nugget = (state.bag.joe_nugget ?? 0) + 1;
      }
      if (wonTrainerId === 'silph_giovanni') {
        ensureStateSet('storyFlags').add('silph_saved');
      }
      const giftedKeyItemId = tr?.giftKeyItemId || null;
      const newlyEarnedKeyItem = Boolean(giftedKeyItemId && !hasKeyItem(giftedKeyItemId));
      if (giftedKeyItemId) {
        addKeyItem(giftedKeyItemId);
      }

      const earnedBadgeId = badge || tr?.badgeId;
      const newlyEarnedBadge = earnedBadgeId ? addBadge(earnedBadgeId) : false;

      const earnedTmId = tmReward || tr?.tmReward || null;
      const earnedTmItem = earnedTmId ? ITEMS[earnedTmId] : null;
      const newlyEarnedTm = Boolean(earnedTmItem && (state.bag?.[earnedTmId] ?? 0) <= 0);
      if (earnedTmItem) {
        state.bag[earnedTmId] = Math.max(1, state.bag?.[earnedTmId] ?? 0);
      }

      if (newlyEarnedBadge) {
        if (!badgeAnnouncedInBattle) {
          audio.playBadge?.() ?? audio.playLevelUp();
        }
        const badgeObj = BADGES[earnedBadgeId];
        hud.setToast(
          `Earned the ${badgeObj?.name || earnedBadgeId}${
            newlyEarnedTm && earnedTmItem ? ` & ${earnedTmItem.name}` : ''
          }! (+₽${prize})${payDaySuffix}`
        );
      } else if (newlyEarnedKeyItem && ITEMS[giftedKeyItemId]) {
        audio.playBadge?.() ?? audio.playCatchSuccess?.();
        hud.setToast(
          `Defeated ${trainerDisplayName || 'Trainer'} & received ${ITEMS[giftedKeyItemId].name}! (+₽${prize})${payDaySuffix}`
        );
      } else if (newlyEarnedTm && earnedTmItem) {
        hud.setToast(`Received ${earnedTmItem.name}! (+₽${prize})${payDaySuffix}`);
      } else if (prize > 0) {
        hud.setToast(`Defeated ${trainerDisplayName || 'Trainer'}! Earned ₽${prize}!${payDaySuffix}`);
      } else if (payDayBonus > 0) {
        hud.setToast(`Picked up ₽${payDayBonus.toLocaleString()} scattered by Pay Day!`);
      }
      syncInteriorsState();

      if (wonTrainerId === 'champion_rival' || tr?.isChampion || earnedBadgeId === 'crown_badge') {
        state.hallOfFame = true;
        const teamSnapshot = state.party.map((c) => JSON.parse(JSON.stringify(c)));
        state.hallOfFameTeam = teamSnapshot;
        if (!Array.isArray(state.hallOfFameHistory)) {
          state.hallOfFameHistory = [];
        }
        state.hallOfFameHistory.push({
          date: Date.now(),
          playerName: state.playerName || 'JOE',
          playTimeSec: Math.floor(state.playTimeSec ?? 0),
          badges: badgeCount(),
          team: teamSnapshot,
        });
        triggerHallOfFame = true;
      }

      const afterLines = dialogueShownInBattle
        ? (tr?.dialogueAfter || []).slice(1)
        : (tr?.dialogueAfter || []);
      const followUpLines = [
        ...afterLines,
        ...(!badgeAnnouncedInBattle && newlyEarnedBadge && BADGES[earnedBadgeId]
          ? [`You received the ${BADGES[earnedBadgeId].name}!`]
          : []),
        ...(newlyEarnedTm && earnedTmItem
          ? [`You also received ${earnedTmItem.name}! Teach it from your Bag's TMs pocket.`]
          : []),
        ...(tr?.isChampion
          ? ['Congratulations, {PLAYER}! Your team is immortalized in the Hall of Fame!']
          : []),
      ];
      if (followUpLines.length > 0) {
        postDialog = {
          speaker: trainerDisplayName,
          lines: formatDialogueLines(followUpLines, {
            playerName: state.playerName,
            rivalName: state.rivalName,
          }),
        };
      }
      if (wonTrainerId === 'rival_lab') {
        postCutsceneFn = () => interiors?.playLabRivalExit?.();
      } else if (tr?.despawnsOnDefeat) {
        postCutsceneFn = () =>
          finalReturnLoc === 'overworld'
            ? overworld?.playTrainerDeparture?.(wonTrainerId)
            : interiors?.playIndoorTrainerDeparture?.(wonTrainerId);
      }
    } else if (rewardMoney > 0) {
      state.money = (state.money ?? 0) + rewardMoney;
      hud.setToast(`Victory! Earned ₽${rewardMoney}!${payDaySuffix}`);
    } else if (payDayBonus > 0) {
      hud.setToast(`Picked up ₽${payDayBonus.toLocaleString()} scattered by Pay Day!`);
    }
  } else if (outcome === 'calmed_doll' || res.calmedWithDoll) {
    if (state.activeWildRef) {
      overworld.markWildDefeated(state.activeWildRef);
    }
    if (meta?.staticId === 'tower_marowak') {
      ensureStateSet('defeatedStatics').add('tower_marowak');
      ensureStateSet('storyFlags').add('marowak_calmed');
      state.storyFlags.add('tower_marowak_calmed');
      postCutsceneFn = () => interiors?.playTowerMarowakAscend?.();
      syncInteriorsState();
      hud.setToast("Tossed a Joe Doll! Marowakjoe's spirit was calmed!");
    }
  } else if (outcome === 'blackout') {
    const failedTrainerId = trainerId || meta?.trainer?.id;
    if (failedTrainerId === 'rival_lab') {
      state.labRivalDone = true;
      state.defeatedTrainers.add('rival_lab');
      interiors?.markTrainerDeparting?.('rival_lab');
      healParty({ silent: true });
      finalReturnLoc = 'prof_lab';
      finalReturnPos = state.returnInteriorPos || 'keep';
      finalReturnDoorId = 'prof_lab';
      hud.setToast('What a close match! Party healed for the road ahead!');
      const rivalTr = TRAINERS.rival_lab;
      postDialog = {
        speaker: formatTrainerName(rivalTr, state.rivalName),
        lines: formatDialogueLines(
          rivalTr?.dialogueAfter || [
            'Whoa, what a close match! All right, I am training across Copolla Region — catch you at the North Gate!',
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      };
      postCutsceneFn = () => interiors?.playLabRivalExit?.();
    } else {
      resetLeagueGauntlet();
      const lost = Math.floor((state.money ?? 0) / 2);
      state.money = Math.max(0, (state.money ?? 0) - lost);
      healParty({ silent: true });
      const healDoorId = state.lastHealCenterDoorId || 'house_1f';
      const isHome = healDoorId === 'house_1f';
      finalReturnLoc = isHome ? 'house_1f' : 'joe_center';
      finalReturnPos = 'default';
      finalReturnDoorId = healDoorId;
      state.surfActive = false;
      state.bikeActive = false;
      playHealOnReturn = true;
      hud.setToast(
        lost > 0
          ? `Blacked out! Dropped ₽${lost.toLocaleString()} and scurried to safety!`
          : 'Blacked out! Scurried back to safety!'
      );
      postDialog = {
        speaker: isHome ? 'Mama Joe' : 'Nurse Joe',
        lines: [
          ...(lost > 0
            ? [
                `${state.playerName} scurried back to ${isHome ? 'home' : 'the Copolla Joe-Center'}, dropping ₽${lost.toLocaleString()} in a panic...`,
              ]
            : []),
          isHome
            ? "You and your Copollamons were exhausted! Rest up—you're all healed and ready!"
            : "We've restored your Copollamons to full health! We hope to see you again!",
        ],
      };
    }
  } else if (outcome === 'ran' || outcome === 'run') {
    const isSnorlaxRun =
      meta?.staticId === 'static_snorlax' ||
      meta?.staticId === 'static_snorlax_r16' ||
      meta?.staticId === 'static_snorlax_r12';
    if (isSnorlaxRun) {
      ensureStateSet('defeatedStatics').add(meta.staticId);
      overworld.markStaticDefeated?.(meta.staticId, { deferHide: true });
      postCutsceneFn = () => overworld?.playSnorlaxDeparture?.(meta.staticId);
      postDialog = {
        speaker: 'Snorlajoe',
        lines: ['Snorlajoe yawned loudly and retreated into the mountains!'],
      };
    }
  } else if (payDayBonus > 0) {
    hud.setToast(`Picked up ₽${payDayBonus.toLocaleString()} scattered by Pay Day!`);
  }

  state.activeWildRef = null;
  state.activeBattleMeta = null;

  const moveLearnQueue = outcome === 'blackout' ? [] : flattenMoveLearnQueue(pendingMoveLearns);
  const evoQueue = outcome === 'blackout' ? [] : collectPendingEvolutions(evolutionsPending);
  const hasPostModals =
    moveLearnQueue.length > 0 || evoQueue.length > 0 || Boolean(outcome === 'caught' && caughtCreature);
  if (hasPostModals) {
    saveGame(false);
  }

  let locationRestored = false;
  const restoreLocation = () => {
    locationRestored = true;
    if (finalReturnLoc && finalReturnLoc !== 'overworld') {
      enterInterior(finalReturnLoc, finalReturnPos || 'keep', finalReturnDoorId);
    } else {
      enterOverworld();
    }
  };

  const finishPostModals = () => {
    runEvolutionQueue(evoQueue, () => {
      // Re-enter only if not already back in the field (a catch / move-learn restores early;
      // an evolution switches to EVOLUTION mode and pauses the world, so it needs re-entry).
      if (!locationRestored || (state.mode !== 'OVERWORLD' && state.mode !== 'INTERIOR')) {
        restoreLocation();
      }
      if (playHealOnReturn) {
        if (!audio.playJingle?.('pkmnHealed')) {
          audio.playHeal?.();
        }
      }
      state.returnLocationId = 'overworld';
      state.returnInteriorPos = null;
      setTimeout(() => saveGame(false), 180);
      if (triggerHallOfFame) {
        const openHof = () => {
          state.mode = 'HALL_OF_FAME';
          input.releaseAll();
          audio.playMusic('hallOfFame');
          ensureHallOfFameUI().then((ui) => ui.open(state));
        };
        const runOakThenHof = () => {
          if (interiors?.playChampionOakEntrance) {
            interiors.playChampionOakEntrance({
              showDialogue: (opts) => dialogueUI.show(opts),
              playerName: state.playerName,
              rivalName: state.rivalName,
              onEnterHallOfFame: openHof,
            });
          } else {
            openHof();
          }
        };
        if (postDialog) {
          dialogueUI.show({
            ...postDialog,
            onComplete: runOakThenHof,
          });
        } else {
          runOakThenHof();
        }
      } else if (postDialog) {
        dialogueUI.show({
          ...postDialog,
          onComplete: () => {
            postCutsceneFn?.();
          },
        });
      } else if (postCutsceneFn) {
        postCutsceneFn();
      }
    });
  };

  const runMovesThenEvolutions = () => {
    runMoveLearnQueue(moveLearnQueue, finishPostModals);
  };

  if ((outcome === 'caught' && caughtCreature) || moveLearnQueue.length > 0) {
    restoreLocation();
  }

  if (outcome === 'caught' && caughtCreature) {
    ensureCatchModalUI().then((ui) =>
      ui.open({
        creature: caughtCreature,
        isNewSpecies: wasNewSpecies,
        onComplete: () => {
          const displayName = getDisplayName(caughtCreature);
          if (caughtPlacement?.location === 'pcBox') {
            hud.setToast(`Party full! ${displayName} sent to Joe-Center PC Box!`);
          } else {
            hud.setToast(`${displayName} joined your party!`);
          }
          saveGame(false);
          hud.render(state);
          runMovesThenEvolutions();
        },
      })
    );
  } else {
    runMovesThenEvolutions();
  }
}

function toggleBicycle() {
  if (state.mode !== 'OVERWORLD') {
    hud.setToast("You can't ride your Bicycle indoors!");
    hud.render(state);
    return false;
  }
  if (!hasKeyItem('bicycle')) {
    hud.setToast("You don't have a Bicycle yet! Visit Cerulean's Miracle Cycle!");
    hud.render(state);
    return false;
  }
  if (state.surfActive) {
    hud.setToast("You can't ride your Bicycle while Surfing!");
    hud.render(state);
    return false;
  }
  state.bikeActive = !state.bikeActive;
  overworld.setBikeActive(state.bikeActive);
  audio.playSelect?.();
  audio.playMusic(getOverworldTrack(hud.zoneName));
  hud.setToast(state.bikeActive ? 'Mounted the Bicycle!' : 'Got off the Bicycle.');
  saveGame(false);
  hud.render(state);
  return true;
}

let fishingBusy = false;
function startFishingWithRod(rodId = 'old_rod') {
  if (fishingBusy || isRoomTransitioning || isBattleTransitioning) return false;
  if (state.mode !== 'OVERWORLD') {
    hud.setToast("You can't fish indoors!");
    hud.render(state);
    return false;
  }
  const nearWater =
    overworld?.currentPrompt?.kind === 'water_edge' ||
    Boolean(state.surfActive) ||
    (overworld?.trainerPos?.y ?? 0) < -0.02 ||
    /sea|harbor|bridge|river|coast/i.test(hud.zoneName || '');
  if (!nearWater) {
    hud.setToast('Face the water or stand by a shoreline/pier to fish!');
    hud.render(state);
    return false;
  }
  const enc = rollFishingEncounter(rodId, hud.zoneName || state.locationId || '');
  const rodName = ITEMS[rodId]?.name || 'Fishing Rod';
  fishingBusy = true;
  bagUI?.close?.();
  input.releaseAll();
  audio.playSplash?.();
  hud.setToast(`Casting the ${rodName}...`);
  hud.render(state);

  (async () => {
    let handedToDialogue = false;
    try {
      const waitMs = 1500 + Math.floor(Math.random() * 650);
      await new Promise((r) => setTimeout(r, waitMs));
      if (state.mode !== 'OVERWORLD') return;
      if (!enc || !enc.speciesId) {
        hud.setToast('Not even a nibble...');
        hud.render(state);
        dialogueUI.show({
          speaker: rodName,
          lines: ['Not even a nibble...'],
        });
        return;
      }
      audio.playExclamation?.() ?? audio.playAlert?.();
      handedToDialogue = true;
      dialogueUI.show({
        speaker: rodName,
        lines: ['Oh! A bite!'],
        onComplete: () => {
          fishingBusy = false;
          startWildEncounter(enc.speciesId, enc.level, null, { mode: 'wild', biome: 'water' });
        },
        onCancel: () => {
          fishingBusy = false;
        },
      });
    } finally {
      if (!handedToDialogue) fishingBusy = false;
    }
  })();
  return true;
}

function handleFossilRevive(npc) {
  const FOSSIL_MAP = [
    { keyItemId: 'old_amber', choice: 'amber', label: 'Revive Old Amber -> Aerodactyljoe (Lv.30)', speciesId: 'aerodactyljoe', level: 30 },
    { keyItemId: 'helix_fossil', choice: 'helix', label: 'Revive Helix Fossil -> Omanytejoe (Lv.30)', speciesId: 'omanytejoe', level: 30 },
    { keyItemId: 'dome_fossil', choice: 'dome', label: 'Revive Dome Fossil -> Kabutojoe (Lv.30)', speciesId: 'kabutojoe', level: 30 },
  ];
  const flags = ensureStateSet('storyFlags');
  const readyFossil = FOSSIL_MAP.find((f) => flags.has(`fossil_ready_${f.choice}`));
  if (readyFossil) {
    flags.delete(`fossil_ready_${readyFossil.choice}`);
    const mon = createCreatureInstance(readyFossil.speciesId, readyFossil.level || 30);
    const placement = addCreatureToCollection(state, mon);
    const monName = SPECIES[readyFossil.speciesId]?.name || readyFossil.speciesId;
    const whereMsg =
      placement?.location === 'pcBox'
        ? 'Party full — sent to Joe-Center PC Box!'
        : `${monName} joined your party!`;
    audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
    syncOverworldState();
    syncInteriorsState();
    saveGame(false);
    hud.setToast(`Revived ${monName} (Lv.${mon.level})! ${whereMsg}`);
    hud.render(state);
    dialogueUI.show({
      speaker: npc?.name || 'Cinnabar Fossil Scientist',
      lines: [
        `Where were you? Your ${ITEMS[readyFossil.keyItemId]?.name || readyFossil.keyItemId} is back to life! It was ${monName} just like I thought!`,
        whereMsg,
      ],
    });
    return;
  }
  const pendingFossil = FOSSIL_MAP.find((f) => flags.has(`fossil_pending_${f.choice}`));
  if (pendingFossil) {
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker: npc?.name || 'Cinnabar Fossil Scientist',
      lines: [
        `I'm still extracting ancient DNA from your ${ITEMS[pendingFossil.keyItemId]?.name || pendingFossil.keyItemId}!`,
        'Go for a little walk outside the lab and come right back to claim it!',
      ],
    });
    return;
  }
  const owned = FOSSIL_MAP.filter((f) => hasKeyItem(f.keyItemId));
  if (owned.length === 0) {
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker: npc?.name || 'Cinnabar Fossil Scientist',
      lines: formatDialogueLines(
        npc?.dialogue || [
          "I'm an expert in ancient DNA! Bring me Old Amber, a Helix Fossil, or a Dome Fossil and I'll revive it into a living Copollamon!",
        ],
        { playerName: state.playerName, rivalName: state.rivalName }
      ),
    });
    return;
  }
  audio.playSelect();
  fossilChoiceModal.open({
    npc: {
      ...(npc || {}),
      name: npc?.name || 'Cinnabar Fossil Scientist',
      dialogue: ['Which ancient fossil would you like me to revive into a Lv.30 Copollamon?'],
    },
    options: owned,
    onChoose: (picked) => {
      removeKeyItem(picked.keyItemId);
      flags.add(`fossil_pending_${picked.choice}`);
      const itemLabel = ITEMS[picked.keyItemId]?.name || picked.keyItemId;
      audio.playSelect?.();
      syncOverworldState();
      syncInteriorsState();
      saveGame(false);
      hud.setToast(`Left ${itemLabel} at the lab! Step outside and come back to claim it.`);
      hud.render(state);
      dialogueUI.show({
        speaker: npc?.name || 'Cinnabar Fossil Scientist',
        lines: [
          `Okay! I'll take good care of your ${itemLabel}!`,
          "Go for a little walk outside the lab and come back—it'll be revived in no time!",
        ],
      });
    },
  });
}

// ---------------------------------------------------------------------------
// Gen 1 parity systems: Name Rater, Prize Corner, Safari Zone, poison steps
// ---------------------------------------------------------------------------
const SAFARI_ENTRY_FEE = 500;
const SAFARI_MAX_STEPS = 500;
const SAFARI_START_BALLS = 30;
const SAFARI_ENCOUNTER_ROOMS = new Set([
  'safari_zone_center',
  'safari_zone_east',
  'safari_zone_north',
  'safari_zone_west',
]);
const MAX_GAME_COINS = 9999;

function showNpcDialogue(speaker, lines, onComplete) {
  audio.playDialog?.() ?? audio.playSelect?.();
  dialogueUI.show({
    speaker,
    lines: formatDialogueLines(lines, { playerName: state.playerName, rivalName: state.rivalName }),
    onComplete,
  });
}

async function startOldManDemoBattle(speaker) {
  if (state.mode !== 'OVERWORLD' || isOverlayOpen() || isBattleTransitioning || isRoomTransitioning) return;
  isBattleTransitioning = true;
  state.returnLocationId = 'overworld';
  state.returnInteriorPos = null;
  state.returnDoorId = null;
  state.mode = 'BATTLE';
  state.activeWildRef = null;
  state.activeBattleMeta = { mode: 'demo', trainer: null, demoSpeaker: speaker };

  input.releaseAll();
  hud?.setDarkCaveMode?.(false);
  setCameraFov(38);
  audio.playEncounter();
  audio.playMusic('battle');

  const preloads = [SPECIES.weedlejoe?.modelUrl && preloadModel(SPECIES.weedlejoe.modelUrl)].filter(Boolean);
  await Promise.all([playBattleTransition(), ...preloads]);

  overworld.setActive(false);
  interiors?.setActive(false);
  hud.hide();
  setSunShadowBounds(22);

  try {
    await battle.startBattle({
      mode: 'demo',
      party: [createCreatureInstance('pidgeyjoe', 5)],
      wildSpeciesId: 'weedlejoe',
      wildLevel: 5,
      biome: 'meadow',
      options: state.options,
      playerName: state.playerName,
      rivalName: state.rivalName,
      onStateUpdate: (bState) => {
        // A late update after the battle ended must not re-show the battle UI (its input layer
        // would then swallow every field key).
        if (state.mode !== 'BATTLE') return;
        if (battleUI) battleUI.show(bState, state.party, state.bag);
        else showBattleUIWhenReady(bState);
      },
    });
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
    await new Promise((r) => requestAnimationFrame(r));
  } catch (err) {
    recoverFromFailedBattleStart(err);
  } finally {
    clearBattleTransition();
    isBattleTransitioning = false;
  }
}

function runOldManTutorial(prompt) {
  const speaker = prompt.npc?.name || 'Old Man';
  const done = state.storyFlags?.has?.('old_man_tutorial_seen');
  const demoLines = [
    'Ahh, I h-had my coffee nice and early this morning!',
    done
      ? 'Want to see how to catch a Copollamon again? Watch closely, kid!'
      : "You want to know how to catch Copollamon? Fine, I'll show you!",
    'First, weaken the wild Copollamon. Then toss a Joeball at it!',
  ];
  showNpcDialogue(speaker, demoLines, () => {
    startOldManDemoBattle(speaker);
  });
}

const LINK_COLOSSEUM_ROSTER = [
  'galejoe',
  'spectrajoe',
  'gyaradosjoe',
  'psyjoe',
  'blazojoe',
  'snorlaxjoe',
];

function runLinkColosseumBattle(prompt) {
  const speaker = prompt.npc?.name || 'Link Opponent';
  const alive = (state.party || []).some((c) => c && c.hp > 0);
  if (!alive) {
    showNpcDialogue(speaker, ['Your Copollamons are all fainted! Heal up before the Link Battle!']);
    return;
  }
  const size = Math.max(3, Math.min(6, (state.party || []).length || 3));
  const party = LINK_COLOSSEUM_ROSTER.filter((id) => SPECIES[id])
    .slice(0, size)
    .map((speciesId) => ({ speciesId, level: prompt.npc?.linkLevel || 50 }));
  const trainer = {
    id: 'link_colosseum_rival',
    name: speaker,
    title: 'Link Battle Opponent',
    zone: 'Cable Club · Colosseum',
    interiorId: 'colosseum',
    sightRange: 0,
    repeatable: true,
    battleMusic: 'champion',
    modelUrl: prompt.npc?.modelUrl || '/models/npcs/rival.glb',
    rewardMoney: 0,
    dialogueBefore: ['Link established! This is a Lv.50 Colosseum match - no holding back, {PLAYER}!'],
    dialogueAfter: ['Great battle! Come back to the Colosseum anytime for a rematch!'],
    party,
  };
  state.defeatedTrainers?.delete?.(trainer.id);
  startTrainerBattle(trainer);
}

const LINK_TRADE_PAIRS = [
  ['ekansjoe', 'sandshrewjoe'],
  ['oddishjoe', 'bellsproutjoe'],
  ['growlithejoe', 'vulpixjoe'],
  ['mankeyjoe', 'meowthjoe'],
  ['electabuzzjoe', 'magmajoe'],
  ['scytherjoe', 'pinsirjoe'],
];

function runLinkTradeTerminal(prompt) {
  const speaker = prompt.label || 'Link Trade Terminal';
  const choices = [];
  for (const mon of state.party || []) {
    if (!mon) continue;
    for (const [a, b] of LINK_TRADE_PAIRS) {
      const give = mon.speciesId === a ? b : mon.speciesId === b ? a : null;
      if (!give || !SPECIES[give]) continue;
      choices.push({
        label: `${getDisplayName(mon)} Lv.${mon.level} → ${SPECIES[give].name}`,
        onSelect: () => performLinkTrade(mon, give),
      });
    }
  }
  if (!choices.length) {
    const names = LINK_TRADE_PAIRS.map(([a, b]) => `${SPECIES[a]?.name || a}↔${SPECIES[b]?.name || b}`).join(', ');
    showNpcDialogue(speaker, [
      'Offline Link Trade ready. Bring a version-exclusive Copollamon in your party to swap with the visiting partner trainer.',
      `Available trades: ${names}.`,
    ]);
    return;
  }
  choices.push({ label: 'Cancel', onSelect: () => {} });
  audio.playSelect?.();
  choiceModal.open({
    title: speaker,
    message: 'Choose a Copollamon to trade with the visiting partner trainer:',
    choices,
  });
}

function performLinkTrade(offered, giveSpeciesId) {
  const idx = state.party.indexOf(offered);
  if (idx === -1 || !SPECIES[giveSpeciesId]) return;
  // The partner's creature is a different individual: it must not inherit the nickname of
  // the one we sent away.
  const tradedMon = createCreatureInstance(giveSpeciesId, offered.level);
  tradedMon.isTraded = true;
  state.party[idx] = tradedMon;
  state.joedexCaught.add(tradedMon.speciesId);
  state.joedexSeen.add(tradedMon.speciesId);
  audio.playCry?.(tradedMon.speciesId);
  audio.playCatchSuccess?.() ?? audio.playEvolve?.();
  const activePos = state.mode === 'INTERIOR' ? interiors?.trainerPos : overworld?.trainerPos;
  if (activePos) {
    vfx.spawnBurst(activePos.clone().add(new THREE.Vector3(0, 1.1, 0)), 'Psychic', 28, 4.0, 0.8);
  }
  syncOverworldState();
  syncInteriorsState();
  saveGame(false);
  hud.setToast(
    `Link Trade complete! ${getDisplayName(offered)} → ${SPECIES[tradedMon.speciesId].name} (Lv.${tradedMon.level})`
  );
  hud.render(state);
}

function hasCoinCase() {
  return hasKeyItem('coin_case') || (state.bag?.coin_case ?? 0) > 0;
}

function ensureCoinBalance() {
  if (!Number.isFinite(Number(state.coins))) state.coins = 0;
  state.coins = Math.max(0, Math.floor(Number(state.coins)));
  return state.coins;
}

function handleNameRaterRename(idx, newName) {
  const mon = state.party?.[idx];
  if (!mon) return false;
  const speciesName = SPECIES[mon.speciesId]?.name || mon.name;
  const clean = String(newName ?? '').trim().slice(0, 12);
  mon.nickname = !clean || clean === speciesName ? null : clean;
  syncOverworldState();
  saveGame(false);
  hud.setToast(
    mon.nickname
      ? `${speciesName} is now named "${mon.nickname}"!`
      : `${speciesName} went back to its original name!`
  );
  hud.render(state);
  return true;
}

function handlePrizeCornerBuyCoins(amount, cost) {
  if (!hasCoinCase()) {
    hud.setToast('You need a Coin Case first! Ask around the Celadon Diner.');
    return false;
  }
  ensureCoinBalance();
  if ((state.money ?? 0) < cost) return false;
  if (state.coins + amount > MAX_GAME_COINS) {
    hud.setToast(`Your Coin Case only holds ${MAX_GAME_COINS.toLocaleString()} Coins!`);
    return false;
  }
  state.money -= cost;
  state.coins += amount;
  return true;
}

function handlePrizeCornerRedeem(prize) {
  if (!prize) return false;
  if (!hasCoinCase()) {
    hud.setToast('You need a Coin Case first! Ask around the Celadon Diner.');
    return false;
  }
  ensureCoinBalance();
  const cost = Number(prize.coins ?? prize.cost ?? prize.price ?? 0);
  if (state.coins < cost) return false;
  const isItem = Boolean(prize.itemId) && prize.kind !== 'species';
  if (isItem) {
    if (!ITEMS[prize.itemId]) return false;
    state.coins -= cost;
    state.bag[prize.itemId] = (state.bag[prize.itemId] ?? 0) + 1;
    hud.setToast(`Exchanged ${cost.toLocaleString()} Coins for ${ITEMS[prize.itemId].name}!`);
  } else if (prize.speciesId && SPECIES[prize.speciesId]) {
    state.coins -= cost;
    const mon = createCreatureInstance(prize.speciesId, prize.level || 12);
    const placement = addCreatureToCollection(state, mon);
    audio.playCry?.(prize.speciesId);
    hud.setToast(
      `Lv.${mon.level} ${SPECIES[prize.speciesId].name} ${
        placement?.location === 'pcBox' ? 'was sent to the PC Box!' : 'joined your party!'
      }`
    );
  } else {
    return false;
  }
  return true;
}

function restoreAreaMusic() {
  if (state.mode === 'INTERIOR') audio.playMusic(getInteriorTrack(state.locationId));
  else if (state.mode === 'OVERWORLD') audio.playMusic(getOverworldTrack(hud.zoneName));
}

// ---- Poison step tick (4 steps) -------------------------------------------
function handlePoisonStep() {
  if (state.mode !== 'OVERWORLD' && state.mode !== 'INTERIOR') return;
  if (isRoomTransitioning || isBattleTransitioning || dialogueUI?.isOpen) return;
  if (!Array.isArray(state.party) || state.party.length === 0) return;
  const poisoned = state.party.filter(
    (c) => c && c.hp > 0 && (c.status === 'poison' || c.status === 'toxic')
  );
  if (poisoned.length === 0) return;
  const faintedNames = [];
  for (const c of poisoned) {
    c.hp = Math.max(0, c.hp - 1);
    if (c.hp === 0) {
      c.status = null;
      c.statusTurns = 0;
      faintedNames.push(getDisplayName(c));
    }
  }
  hud.triggerPoisonFlash?.();
  audio.playPoisonTick?.();

  const anyAlive = state.party.some((c) => c && c.hp > 0);
  if (!anyAlive) {
    const lost = Math.floor((state.money ?? 0) / 2);
    state.money = Math.max(0, (state.money ?? 0) - lost);
    audio.playBlackout?.();
    healParty({ silent: true });
    const healDoorId = state.lastHealCenterDoorId || 'house_1f';
    const targetRoom = healDoorId === 'house_1f' ? 'house_1f' : 'joe_center';
    state.surfActive = false;
    state.bikeActive = false;
    state.safari = null;
    safariZoneUI?.hideHud();
    input.releaseAll();
    const toastMsg =
      lost > 0
        ? `Blacked out! Dropped ₽${lost.toLocaleString()} and scurried to safety!`
        : 'Blacked out! Scurried back to safety!';
    saveGame(false);
    const lines = [
      ...faintedNames.map((n) => `${n} fainted!`),
      `${state.playerName} is out of usable Copollamon!`,
      lost > 0
        ? `${state.playerName} blacked out and dropped ₽${lost.toLocaleString()}!`
        : `${state.playerName} blacked out!`,
    ];
    dialogueUI.show({
      speaker: 'Blackout',
      lines,
      onComplete: () => {
        hud.setToast(toastMsg);
        playRoomFade(() => enterInterior(targetRoom, 'default', healDoorId), {
          playSfx: false,
          preDelayMs: 180,
          holdMs: 260,
          nextTrack: getInteriorTrack(targetRoom),
        });
      },
    });
  } else if (faintedNames.length > 0) {
    input.releaseAll();
    syncOverworldState();
    syncInteriorsState();
    hud.setToast(`${faintedNames.join(', ')} fainted from poison!`);
    saveGame(false);
    if (!dialogueUI.isOpen) {
      dialogueUI.show({
        speaker: 'Poison',
        lines: faintedNames.map((n) => `${n} fainted!`),
      });
    }
  }
  if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
}

// ---- Safari Zone ----------------------------------------------------------
function isSafariHudRoom(roomId) {
  return /^safari_zone_(center|east|north|west)(_rest_house)?$/.test(String(roomId || ''));
}

function refreshSafariHud() {
  const sf = state.safari;
  if (sf?.active && state.mode === 'INTERIOR' && isSafariHudRoom(state.locationId)) {
    const show = (ui) => {
      if (!state.safari?.active) return;
      ui.showHud({ steps: state.safari.steps, maxSteps: state.safari.maxSteps, balls: state.safari.balls });
    };
    if (safariZoneUI) show(safariZoneUI);
    else ensureSafariZoneUI().then(show);
  } else {
    safariZoneUI?.hideHud();
  }
}

// Called after every room change: stepping out of the park ends the Safari Game (Gen 1).
function syncSafariSession(roomId) {
  if (state.safari?.active && !isSafariHudRoom(roomId)) {
    state.safari = null;
    hud.setToast('Safari Game ended. Thanks for visiting!');
  }
  refreshSafariHud();
}

function endSafariSession(reason = 'steps') {
  if (!state.safari) return;
  state.safari = null;
  safariEncounterActive = false;
  safariZoneUI?.hideHud();
  input.releaseAll();
  audio.playAlert?.() ?? audio.playDialog?.();
  dialogueUI.show({
    speaker: 'Safari Zone PA',
    lines: [
      'Ding-dong! Your Safari Game is over!',
      reason === 'balls' ? 'You are out of Safari Balls!' : 'You ran out of steps!',
    ],
    onComplete: () => {
      if (state.mode !== 'INTERIOR') return;
      saveGame(false);
      playRoomFade(() => enterInterior('safari_zone_gate', 'default'), {
        playSfx: false,
        nextTrack: getInteriorTrack('safari_zone_gate'),
      });
    },
  });
}

function startSafariSession() {
  if ((state.money ?? 0) < SAFARI_ENTRY_FEE) {
    showNpcDialogue('Safari Receptionist', [
      `Sorry! The entry fee is ₽${SAFARI_ENTRY_FEE}. Come back when you can pay!`,
    ]);
    return;
  }
  state.money -= SAFARI_ENTRY_FEE;
  state.safari = {
    active: true,
    steps: SAFARI_MAX_STEPS,
    maxSteps: SAFARI_MAX_STEPS,
    balls: SAFARI_START_BALLS,
  };
  audio.playBuy?.() ?? audio.playCatchSuccess?.();
  hud.setToast(`Paid ₽${SAFARI_ENTRY_FEE}! Received ${SAFARI_START_BALLS} Safari Balls!`);
  saveGame(false);
  hud.render(state);
  input.releaseAll();
  playRoomFade(() => enterInterior('safari_zone_center', 'default'), {
    nextTrack: getInteriorTrack('safari_zone_center'),
  });
}

function handleSafariStep() {
  const sf = state.safari;
  if (!sf?.active || state.mode !== 'INTERIOR' || !SAFARI_ENCOUNTER_ROOMS.has(state.locationId)) return;
  if (safariEncounterActive || isRoomTransitioning) return;
  sf.steps = Math.max(0, sf.steps - 1);
  refreshSafariHud();
  if (sf.steps <= 0) endSafariSession('steps');
}

function startSafariEncounter(speciesId, level) {
  const sp = SPECIES[speciesId];
  const sf = state.safari;
  if (!sp || !sf?.active || safariEncounterActive || isBattleTransitioning) return;
  safariEncounterActive = true;
  isBattleTransitioning = true;
  input.releaseAll();
  state.joedexSeen?.add(speciesId);
  audio.playEncounter?.();
  audio.playMusic('battle');

  const rand = (n) => Math.floor(Math.random() * n);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let angryTurns = 0;
  let eatingTurns = 0;
  let resolved = false;
  let actionBusy = false;
  const baseCatch = sp.catchRate ?? 45;
  const fleeBase = Math.min(255, (sp.baseStats?.spd ?? 50) * 2);
  let ui = null;

  const isAlive = () => !resolved && Boolean(ui?.isOpen);

  const finish = (delayMs = 1000) => {
    resolved = true;
    actionBusy = true;
    setTimeout(() => {
      ui?.closeEncounter();
      safariEncounterActive = false;
      if (state.safari?.active && state.safari.balls <= 0) {
        endSafariSession('balls');
      } else {
        restoreAreaMusic();
      }
      saveGame(false);
      if (state.mode === 'INTERIOR') hud.render(state);
    }, delayMs);
  };

  const status = (msg, busy = actionBusy) =>
    ui?.updateStatus(msg, {
      balls: sf.balls,
      angry: angryTurns > 0,
      eating: eatingTurns > 0,
      busy,
    });

  // After each player action the wild mon may flee (Gen 1: speed*2, x2 angry, /4 eating).
  const wildTurn = async () => {
    if (!isAlive()) return;
    let fleeChance = fleeBase;
    if (angryTurns > 0) fleeChance = Math.min(255, fleeChance * 2);
    if (eatingTurns > 0) fleeChance = Math.floor(fleeChance / 4);
    if (rand(256) < fleeChance) {
      audio.playRun?.();
      status(`Wild ${sp.name} ran away!`, true);
      finish(1100);
      return;
    }
    const mood = angryTurns > 0 ? 'is angry!' : eatingTurns > 0 ? 'is eating!' : 'is watching carefully!';
    if (angryTurns > 0) angryTurns -= 1;
    if (eatingTurns > 0) eatingTurns -= 1;
    status(`Wild ${sp.name} ${mood}`, true);
    await sleep(650);
    if (!isAlive()) return;
    if (sf.balls <= 0) {
      status("You're out of Safari Balls!", true);
      finish(1350);
      return;
    }
    actionBusy = false;
    status(`Wild ${sp.name} ${mood}`, false);
  };

  const onAction = async (action) => {
    if (resolved || actionBusy || !state.safari?.active) return;
    if (action === 'ball') {
      if (sf.balls <= 0) return;
      actionBusy = true;
      sf.balls -= 1;
      audio.playThrow?.();
      status(`${state.playerName} threw a SAFARI BALL!`, true);
      await sleep(620);
      if (!isAlive()) return;

      let rate = baseCatch;
      if (angryTurns > 0) rate = Math.min(255, rate * 2);
      if (eatingTurns > 0) rate = Math.floor(rate / 2);
      // Gen 1 catch: N <= catch rate, then full-HP W check (255 / (12 * 0.25) = 85).
      const caught = rand(256) <= rate && rand(256) <= 85;
      const wobbles = caught ? 3 : rate > 120 ? 3 : rate > 60 ? 2 : 1;

      for (let w = 1; w <= wobbles; w += 1) {
        audio.playWobble?.();
        status(`${'.'.repeat(w)} The SAFARI BALL wobbled!`, true);
        const holdMs = caught && w === 3 ? 620 : 1100;
        await sleep(holdMs);
        if (!isAlive()) return;
      }

      if (caught) {
        audio.playBallClick?.();
        await sleep(220);
        if (!isAlive()) return;
        const mon = createCreatureInstance(speciesId, level);
        const wasNew = !state.joedexCaught?.has(speciesId);
        const placement = addCreatureToCollection(state, mon);
        audio.playCatchSuccess?.();
        syncOverworldState();
        status(
          `Gotcha! ${sp.name} was caught!${wasNew ? ' (New Joedex entry!)' : ''} ${
            placement?.location === 'pcBox' ? 'Sent to the PC Box.' : 'Added to your party.'
          }`,
          true
        );
        finish(2900);
        return;
      }
      audio.playCatchFail?.();
      const breakMsg =
        wobbles >= 3
          ? 'Aargh! Almost had it!'
          : wobbles === 2
            ? 'Aww! It appeared to be caught!'
            : 'Darn! It broke free!';
      status(breakMsg, true);
      await sleep(900);
      if (!isAlive()) return;
      await wildTurn();
    } else if (action === 'bait') {
      actionBusy = true;
      eatingTurns = 1 + rand(5);
      angryTurns = 0;
      audio.playThrow?.();
      status(`${state.playerName} threw some Bait!`, true);
      await sleep(850);
      if (!isAlive()) return;
      await wildTurn();
    } else if (action === 'rock') {
      actionBusy = true;
      angryTurns = 1 + rand(5);
      eatingTurns = 0;
      audio.playThrow?.();
      status(`${state.playerName} threw a Rock!`, true);
      await sleep(420);
      if (!isAlive()) return;
      audio.playHit?.();
      await sleep(520);
      if (!isAlive()) return;
      await wildTurn();
    } else if (action === 'run') {
      actionBusy = true;
      audio.playRun?.() ?? audio.playSelect?.();
      status('Got away safely!', true);
      finish(950);
    }
  };

  Promise.all([playBattleTransition(), ensureSafariZoneUI()])
    .then(([, instance]) => {
      isBattleTransitioning = false;
      clearBattleTransition?.();
      ui = instance;
      audio.playCry?.(speciesId);
      ui.openEncounter({
        species: speciesId,
        level,
        balls: sf.balls,
        angry: false,
        eating: false,
        busy: false,
        onAction,
      });
    })
    .catch(() => {
      isBattleTransitioning = false;
      clearBattleTransition?.();
      safariEncounterActive = false;
      restoreAreaMusic();
    });
}

/**
 * Consumes Fresh Water, Soda Pop, or Lemonade (in that preference order) to
 * unlock the Saffron City gates and step the thirsty guard aside.
 */
function tryGiveDrinkToSaffronGuard(gate = null, npcOverride = null) {
  let drinkLabel = null;
  if (hasKeyItem('fresh_water')) {
    removeKeyItem('fresh_water');
    drinkLabel = 'Fresh Water';
  } else if ((state.bag?.soda_pop ?? 0) > 0) {
    state.bag.soda_pop -= 1;
    drinkLabel = 'Soda Pop';
  } else if ((state.bag?.lemonade ?? 0) > 0) {
    state.bag.lemonade -= 1;
    drinkLabel = 'Lemonade';
  }
  if (!drinkLabel) return false;

  ensureStateSet('storyFlags').add('saffron_unlocked');
  audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
  syncOverworldState();
  saveGame(false);
  hud.setToast(`Shared ${drinkLabel} with the Saffron Gate Guard! Saffron City gates are open!`);
  hud.render(state);
  const guardNpc = npcOverride || STORY_NPCS.find((s) => s.id === 'saffron_thirsty_guard');
  dialogueUI.show({
    speaker: gate?.blockedSpeaker || guardNpc?.name || 'Saffron Gate Guard',
    lines: formatDialogueLines(
      guardNpc?.dialogueSuccess || [
        `Oh! ${drinkLabel}?! Glug, glug... Phew, thanks a ton! You can pass into Saffron City anytime!`,
      ],
      { playerName: state.playerName, rivalName: state.rivalName }
    ),
    onComplete: () => {
      overworld?.playStoryNpcStepAside?.('saffron_thirsty_guard');
    },
  });
  return true;
}

/** Field interaction counters (read by the e2e overlay matrix via the test API). */
const testInteractionCounts = { interact: 0, door: 0 };

function handleInteract(prompt) {
  testInteractionCounts.interact += 1;
  if (!prompt || (state.mode !== 'OVERWORLD' && state.mode !== 'INTERIOR') || isOverlayOpen()) return;
  input.releaseAll();

  ensureStateSet('storyFlags');
  const interactionId =
    prompt.storyNpc?.id || prompt.npc?.id || prompt.storyNpcId || prompt.id || prompt.kind;

  if (interactionId === 'daisy_joe') {
    const firstVisit = !state.storyFlags.has('daisy_town_map') && !state.storyFlags.has('got_town_map');
    if (firstVisit) {
      state.storyFlags.add('daisy_town_map');
      state.storyFlags.add('got_town_map');
      addKeyItem('town_map');
      audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
      syncOverworldState();
      syncInteriorsState();
      saveGame(false);
      hud.setToast('Received the Town Map from Daisy Joe!');
      hud.render(state);
      dialogueUI.show({
        speaker: prompt.npc?.name || prompt.storyNpc?.name || 'Daisy Joe',
        lines: formatDialogueLines(
          [
            "Hi {PLAYER}! {RIVAL} is out at Prof. Joe's Lab.",
            "Prof. Joe asked me to give you this! Use the TOWN MAP anytime to find out where you are.",
            '{PLAYER} received a TOWN MAP in the Key Items pocket!',
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
    } else {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: prompt.npc?.name || prompt.storyNpc?.name || 'Daisy Joe',
        lines: formatDialogueLines(
          ['Spend plenty of time with your Copollamons, {PLAYER}! Your TOWN MAP is always ready in the menu.'],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
    }
    return;
  }

  if (interactionId === 'mr_fuji_joe' || interactionId === 'mr_fuji_home') {
    const alreadySaved = state.storyFlags.has('has_poke_flute') || state.storyFlags.has('fuji_saved');
    if (!alreadySaved) {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: prompt.npc?.name || prompt.storyNpc?.name || 'Mr. Fuji Joe',
        lines: formatDialogueLines(
          [
            "Thank you for calming Copollamon Tower's restless spirits, {PLAYER}!",
            'Come back with me to my house in Lavender Town—I have something for you!',
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
        onComplete: () => {
          state.storyFlags.add('has_poke_flute');
          state.storyFlags.add('fuji_saved');
          addKeyItem('poke_flute');
          audio.playDoorEnter?.();
          playRoomFade(
            () => {
              enterInterior('fuji_house', 'default', 'fuji_house');
              syncOverworldState();
              syncInteriorsState();
              saveGame(false);
              hud.setToast('Rescued Mr. Fuji Joe and received the Joe Flute!');
              hud.render(state);
              dialogueUI.show({
                speaker: 'Mr. Fuji Joe',
                lines: formatDialogueLines(
                  [
                    'Welcome to my sanctuary, {PLAYER}! Please accept this JOE FLUTE!',
                    'When played, even a sleeping Snorlajoe will wake right up!',
                  ],
                  { playerName: state.playerName, rivalName: state.rivalName }
                ),
              });
            },
            { playSfx: false, nextTrack: getInteriorTrack('fuji_house') }
          );
        },
      });
    } else {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: prompt.npc?.name || prompt.storyNpc?.name || 'Mr. Fuji Joe',
        lines: formatDialogueLines(
          ["May the JOE FLUTE's calm melody guide your Copollamons across Copolla, {PLAYER}!"],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
    }
    return;
  }

  if (interactionId === 'bill_clefairy' || interactionId === 'bill_joe') {
    if (!state.storyFlags.has('bill_helped')) {
      interiors?.playBillTransformation?.({
        showDialogue: (opts) => dialogueUI.show(opts),
        playerName: state.playerName,
        onAward: () => {
          state.storyFlags.add('bill_helped');
          addKeyItem('ss_ticket');
          audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
          syncOverworldState();
          syncInteriorsState();
          saveGame(false);
          hud.setToast('Received the S.S. TICKET from Bill Joe!');
          hud.render(state);
        },
      });
    } else {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: 'Bill Joe (Joemaniac)',
        lines: formatDialogueLines(
          ['Thanks again for helping me out, {PLAYER}! Enjoy your voyage aboard the S.S. ANNE!'],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
    }
    return;
  }

  if (interactionId === 'silph_president') {
    const speaker = prompt.npc?.name || prompt.storyNpc?.name || 'Silph President Joe';
    if (!state.defeatedTrainers.has('silph_giovanni')) {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker,
        lines: formatDialogueLines(
          [
            'Please help us, {PLAYER}! Boss Giovanni Joe and Team Rocket are holding Silph Co. hostage!',
            'Defeat Giovanni Joe before they steal our secret Master Ball prototype!',
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return;
    }
    if (!state.storyFlags.has('silph_masterball')) {
      state.storyFlags.add('silph_masterball');
      state.storyFlags.add('silph_saved');
      state.bag.master_joeball = (state.bag.master_joeball ?? 0) + 1;
      const npcData = prompt.storyNpc || prompt.npc || STORY_NPCS.find((s) => s.id === 'silph_president');
      let giftNote = '1x Master Ball';
      if (npcData?.giftSpeciesId && SPECIES[npcData.giftSpeciesId]) {
        const giftMon = createCreatureInstance(npcData.giftSpeciesId, npcData.giftLevel || 15);
        const placement = addCreatureToCollection(state, giftMon);
        const whereTag = placement?.location === 'pcBox' ? ' (sent to PC Box)' : '';
        giftNote += ` & Lv.${giftMon.level} ${SPECIES[npcData.giftSpeciesId].name}${whereTag}`;
      }
      audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
      syncOverworldState();
      syncInteriorsState();
      saveGame(false);
      hud.setToast(`Received ${giftNote} from Silph Co. President Joe!`);
      hud.render(state);
      dialogueUI.show({
        speaker,
        lines: formatDialogueLines(
          [
            'Thank you for driving Giovanni Joe and Team Rocket out of Saffron City, {PLAYER}!',
            'Please accept our top-secret prototype: 1x MASTER BALL (Master Joeball)! It catches any Copollamon without fail!',
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
    } else {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker,
        lines: formatDialogueLines(
          ['Saffron City owes you a huge debt, {PLAYER}! Take good care of that Master Joeball!'],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
    }
    return;
  }

  if (interactionId === 'mansion_journal') {
    const alreadyFound =
      state.storyFlags.has('has_secret_key') || state.storyFlags.has('cinnabar_key_found');
    const diaryLines = [
      'Diary: July 5. Guyana, South America. A new Copollamon was discovered deep in the jungle.',
      'Diary: July 10. We christened the newly discovered Copollamon, MEWJOE.',
      'Diary: Feb. 6. MEWJOE gave birth. We named the newborn MEWTWOJOE (OMNIJOE).',
      'Diary: Sept. 1. MEWTWOJOE is far too powerful. We have failed to curb its vicious tendencies...',
    ];
    if (!alreadyFound) {
      state.storyFlags.add('has_secret_key');
      state.storyFlags.add('cinnabar_key_found');
      addKeyItem('secret_key');
      audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
      syncOverworldState();
      syncInteriorsState();
      saveGame(false);
      hud.setToast('Found the Secret Key inside the Cinnabar Mansion Journal!');
      hud.render(state);
      diaryLines.push('Tucked inside the final page, {PLAYER} found the SECRET KEY to Cinnabar Gym!');
    } else {
      audio.playDialog?.() ?? audio.playSelect();
    }
    dialogueUI.show({
      speaker: prompt.npc?.name || prompt.storyNpc?.name || 'Mansion Journal',
      lines: formatDialogueLines(diaryLines, {
        playerName: state.playerName,
        rivalName: state.rivalName,
      }),
    });
    return;
  }

  if (prompt.kind === 'bedroom_pc') {
    if (!state.bedroomPotionTaken) {
      state.bedroomPotionTaken = true;
      state.bag.potion = (state.bag.potion ?? 0) + 1;
      audio.playPcBoot?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
      saveGame(false);
      hud.setToast('Retrieved 1x Potion from your PC!');
      hud.render(state);
      dialogueUI.show({
        speaker: `${state.playerName}'s PC`,
        lines: [
          'Booted up the PC!',
          `${state.playerName} withdrew 1x Potion from Item Storage and put it in the Bag!`,
        ],
      });
    } else if (state.hasStarter) {
      audio.playPcBoot?.() ?? audio.playSelect();
      ensurePCBoxUI().then((ui) => ui.open(state));
    } else {
      audio.playPcBoot?.() ?? audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: `${state.playerName}'s PC`,
        lines: ['Item Storage is empty! Head downstairs and visit Prof. Joe.'],
      });
    }
    return;
  }

  if (prompt.kind === 'bedroom_tv') {
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker: 'TV',
      lines: [
        "There's a movie on TV! Four kids are walking on railroad tracks...",
        'Better get going too!',
      ],
    });
    return;
  }

  if (prompt.kind === 'mom') {
    const momNpc = prompt.npc || NPCS.mom;
    audio.playDialog?.() ?? audio.playSelect();
    if (state.hasStarter && state.party.length > 0) {
      state.lastHealCenterDoorId = 'house_1f';
      healParty({ silent: true });
      if (!audio.playJingle?.('pkmnHealed')) {
        audio.playHeal();
      }
      hud.setToast('Mama Joe healed your party to full HP & PP!');
      hud.render(state);
      dialogueUI.show({
        speaker: momNpc?.name || 'Mama Joe',
        lines: [
          `${state.playerName}! You and your Copollamons are looking great!`,
          'Take a quick rest right here... All healed up and ready to go!',
        ],
      });
    } else {
      dialogueUI.show({
        speaker: momNpc?.name || 'Mama Joe',
        lines: formatDialogueLines(
          momNpc?.dialogue || [
            'Right! All kids leave home someday. It said so on TV!',
            'Prof. Joe next door is looking for you, {PLAYER}.',
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
    }
    return;
  }

  if (prompt.kind === 'pc_terminal') {
    audio.playPcBoot?.() ?? audio.playSelect();
    ensurePCBoxUI().then((ui) => ui.open(state));
    return;
  }

  if (prompt.kind === 'starter_ball' && prompt.speciesId) {
    if (state.hasStarter) return;
    if (!state.storyFlags?.has?.('oak_lab_escort_done')) {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: 'Prof. Joe',
        lines: ['Those are Copollaballs! Better wait for Prof. Joe before touching them!'],
      });
      return;
    }
    audio.playSelect();
    ensureStarterSelect().then((ui) => {
      if (state.mode !== 'INTERIOR' || isOverlayOpen() || state.hasStarter) return;
      ui.openLabBallPreview(prompt.speciesId, {
        onConfirm: (pickedId) => {
          if (state.hasStarter) return;
          const starter = createCreatureInstance(pickedId, 5);
          addCreatureToCollection(state, starter);
          state.starterId = pickedId;
          state.rivalStarterId = getCounterStarter(pickedId);
          state.hasStarter = true;
          syncInteriorsState();
          syncOverworldState();
          saveGame(false);
          hud.setToast(`${starter.name} joined ${state.playerName}'s party!`);
          hud.render(state);

          dialogueUI.show({
            speaker: 'Prof. Joe',
            lines: formatDialogueLines(
              [
                `So, you want the ${SPECIES[pickedId]?.type || ''} Copollamon ${starter.name}? Take these 10 Joeballs and your Joedex!`,
              ],
              { playerName: state.playerName, rivalName: state.rivalName }
            ),
            onComplete: () => {
              interiors?.playLabStarterRivalPick?.(state.rivalStarterId, {
                showDialogue: (opts) => dialogueUI.show(opts),
                playerName: state.playerName,
                rivalName: state.rivalName,
              });
            },
          });
        },
        onCancel: () => {},
      });
    });
    return;
  }

  if (prompt.kind === 'lab_rival_trigger') {
    startTrainerBattle(prompt.trainer || TRAINERS.rival_lab);
    return;
  }

  if (prompt.kind === 'gym_statue') {
    const GYM_STATUS = {
      pewter_gym: { gymLabel: 'PEWTER GYM', leaderLabel: 'Gym Leader Brock Joe', badgeId: 'boulder_badge' },
      cerulean_gym: { gymLabel: 'CERULEAN GYM', leaderLabel: 'Gym Leader Misty Joe', badgeId: 'cascade_badge' },
      vermilion_gym: { gymLabel: 'VERMILION GYM', leaderLabel: 'Gym Leader Lt. Joe', badgeId: 'thunder_badge' },
      celadon_gym: { gymLabel: 'CELADON GYM', leaderLabel: 'Gym Leader Erika Joe', badgeId: 'rainbow_badge' },
      fuchsia_gym: { gymLabel: 'FUCHSIA GYM', leaderLabel: 'Gym Leader Koga Joe', badgeId: 'soul_badge' },
      saffron_gym: { gymLabel: 'SAFFRON GYM', leaderLabel: 'Gym Leader Sabrina Joe', badgeId: 'marsh_badge' },
      cinnabar_gym: { gymLabel: 'CINNABAR GYM', leaderLabel: 'Gym Leader Blaine Joe', badgeId: 'volcano_badge' },
      viridian_gym: { gymLabel: 'VIRIDIAN GYM', leaderLabel: 'Gym Leader Giovanni Joe', badgeId: 'earth_badge' },
    };
    const info = GYM_STATUS[prompt.gymId] || {};
    const badgeId = prompt.badgeId || info.badgeId || 'boulder_badge';
    const badgeObj = BADGES[badgeId];
    const gymLabel = prompt.gymTitle || info.gymLabel || (badgeObj?.gym ? badgeObj.gym.toUpperCase() : 'COPOLLA GYM');
    const leaderLabel = prompt.leaderName || info.leaderLabel || badgeObj?.leader || 'Gym Leader';
    const badgeName = badgeObj?.name || badgeId;
    const earned = hasBadge(badgeId);
    const certified = [state.rivalName, earned ? state.playerName : null].filter(Boolean);
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker: `${gymLabel} STATUE`,
      lines: [
        `${gymLabel} - Leader: ${leaderLabel}`,
        `WINNING TRAINERS: ${certified.join(', ')}`,
        `${badgeName} Status: ${earned ? 'EARNED!' : 'NOT YET EARNED'}`,
      ],
    });
    return;
  }

  if (prompt.kind === 'heal_pad') {
    healParty();
    hud.setToast('Purified Sanctuary healed your Copollamons to full HP!');
    hud.render(state);
    return;
  }

  if (prompt.kind === 'heal') {
    if (prompt.npc?.id === 'tower_purify_pad') {
      healParty();
      hud.setToast('Purified Sanctuary healed your Copollamons to full HP!');
      hud.render(state);
      return;
    }
    if (isRoomTransitioning) return;
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker: 'Nurse Joe',
      lines: [
        'Welcome to the Copolla Joe-Center! Would you like me to restore your Copollamons to full health?',
      ],
      choices: [
        {
          label: 'Yes, heal my party',
          onSelect: async () => {
            if (isRoomTransitioning) return;
            isRoomTransitioning = true;
            input.releaseAll();
            try {
              if (state.mode === 'INTERIOR') {
                state.lastHealCenterDoorId = interiors?.getExitReturnDoorId?.() || 'joe_center';
              }
              hud.setToast("Okay, I'll take your Copollamons for a few seconds...");
              hud.render(state);
              const partyCount = Math.max(1, Math.min(6, state.party?.length || 1));
              for (let i = 0; i < partyCount; i++) {
                audio.playBallClick?.();
                await new Promise((r) => setTimeout(r, 240));
              }
              healParty();
              saveGame(false);
              hud.setToast('Party restored to full HP & PP!');
              hud.render(state);
              await new Promise((r) => setTimeout(r, 2350));
            } finally {
              isRoomTransitioning = false;
            }
            dialogueUI.show({
              speaker: 'Nurse Joe',
              lines: [
                "Thank you for waiting! We've restored your Copollamons to full health.",
                'We hope to see you again!',
              ],
            });
          },
        },
        {
          label: 'Open PC Storage',
          onSelect: () => {
            ensurePCBoxUI().then((ui) => ui.open(state));
          },
        },
        {
          label: 'No, thanks',
          onSelect: () => {
            dialogueUI.show({
              speaker: 'Nurse Joe',
              lines: ['We hope to see you again!'],
            });
          },
        },
      ],
    });
    return;
  }

  if (prompt.kind === 'silph_heal') {
    const speaker = prompt.npc?.name || 'Silph Co. Nurse';
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker,
      lines: formatDialogueLines(
        [
          'Welcome to the Silph Co. rest suite! You look exhausted, {PLAYER}. Lie down and relax for a moment...',
          'Zzz... Your Copollamons are resting peacefully on the Silph bed.',
        ],
        { playerName: state.playerName, rivalName: state.rivalName }
      ),
      onComplete: () => {
        healParty();
        hud.setToast('Rested at Silph Co.! Party fully healed.');
        showNpcDialogue(speaker, ['All done! Your Copollamons are fully rested. Good luck out there, {PLAYER}!']);
      },
    });
    return;
  }

  if (prompt.kind === 'old_man_tutorial') {
    runOldManTutorial(prompt);
    return;
  }

  if (prompt.kind === 'link_colosseum_battle') {
    runLinkColosseumBattle(prompt);
    return;
  }

  if (prompt.kind === 'link_trade_terminal') {
    runLinkTradeTerminal(prompt);
    return;
  }

  if (prompt.kind === 'world_gate') {
    const gate = prompt.gate;
    if (gate?.flagOrCondition === 'saffron_unlocked' && tryGiveDrinkToSaffronGuard(gate)) {
      return;
    }
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker: gate?.blockedSpeaker || gate?.name || 'Guard',
      lines: formatDialogueLines(
        gate?.blockedLines || ['The path ahead is currently closed!'],
        { playerName: state.playerName, rivalName: state.rivalName }
      ),
    });
    return;
  }

  if (prompt.kind === 'water_edge') {
    const canSurf = Boolean(
      prompt.canSurf ||
        (hasKeyItem('hm03_surf') && hasBadge(HM_REQUIREMENTS.hm03_surf || 'soul_badge'))
    );
    const rodId = prompt.rodId || getBestFishingRod();
    const canFish = Boolean(prompt.canFish || rodId);
    if (canSurf) {
      if (hmFieldBusy) return;
      hmFieldBusy = true;
      input.releaseAll();
      dialogueUI.show({
        speaker: 'HM03 SURF',
        lines: [`${getHmUserName()} got on the water with SURF!`],
        onComplete: async () => {
          try {
            audio.playSplash?.();
            await new Promise((r) => setTimeout(r, 240));
            state.bikeActive = false;
            state.surfActive = true;
            overworld.setSurfActive(true);
            audio.playMusic(getOverworldTrack(hud.zoneName));
            hud.setToast('Surfing on Copolla waters!');
            saveGame(false);
            hud.render(state);
          } finally {
            hmFieldBusy = false;
          }
        },
        onCancel: () => {
          hmFieldBusy = false;
        },
      });
      return;
    }
    if (canFish) {
      startFishingWithRod(rodId);
      return;
    }
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker: 'Deep Water',
      lines: [
        'The water is deep blue and inviting! With HM03 SURF (Safari Zone Secret House) and Fuchsia’s Soul Badge, you can Surf across!',
        'You can also cast a line here once you get a Fishing Rod from the Fishing Gurus!',
      ],
    });
    return;
  }

  if (prompt.kind === 'cut_bush') {
    const canCut = hasKeyItem('hm01_cut') && hasBadge(HM_REQUIREMENTS.hm01_cut || 'cascade_badge');
    if (canCut) {
      if (hmFieldBusy) return;
      hmFieldBusy = true;
      input.releaseAll();
      const isInterior = state.mode === 'INTERIOR';
      dialogueUI.show({
        speaker: 'HM01 CUT',
        lines: [`${getHmUserName()} hacked away with CUT!`],
        onComplete: async () => {
          try {
            audio.playCut?.();
            await new Promise((r) => setTimeout(r, 280));
            ensureStateSet('cutBushesCleared').add(prompt.id);
            if (isInterior) {
              interiors?.markCutBushCleared?.(prompt.id);
            } else {
              overworld?.markCutBushCleared?.(prompt.id);
            }
            syncOverworldState();
            syncInteriorsState();
            saveGame(false);
            hud.setToast('Cut down the thorny bush!');
            hud.render(state);
          } finally {
            hmFieldBusy = false;
          }
        },
        onCancel: () => {
          hmFieldBusy = false;
        },
      });
      return;
    }
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker: 'Thorny Bush',
      lines: [
        'This thorny tree can be cut down!',
        'Requires HM01 CUT (from S.S. Anne Captain in Vermilion) and the Cascade Badge (Cerulean Gym).',
      ],
    });
    return;
  }

  if (prompt.kind === 'strength_boulder') {
    const canPush = hasKeyItem('hm04_strength') && hasBadge(HM_REQUIREMENTS.hm04_strength || 'rainbow_badge');
    if (canPush) {
      if (hmFieldBusy) return;
      hmFieldBusy = true;
      input.releaseAll();
      const userName = getHmUserName();
      dialogueUI.show({
        speaker: 'HM04 STRENGTH',
        lines: [
          `${userName} used STRENGTH!`,
          `${userName} can move boulders!`,
        ],
        onComplete: async () => {
          try {
            audio.playPush?.();
            await new Promise((r) => setTimeout(r, 260));
            ensureStateSet('pushedBoulders').add(prompt.id);
            interiors?.markBoulderPushed?.(prompt.id);
            syncInteriorsState();
            saveGame(false);
            hud.setToast('Used HM04 Strength to push the heavy boulder!');
            hud.render(state);
          } finally {
            hmFieldBusy = false;
          }
        },
        onCancel: () => {
          hmFieldBusy = false;
        },
      });
      return;
    }
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker: 'Heavy Boulder',
      lines: [
        'A massive cavern boulder blocks the passage!',
        'Requires HM04 STRENGTH (Safari Warden in Fuchsia City) and the Rainbow Badge (Celadon Gym).',
      ],
    });
    return;
  }

  if (prompt.kind === 'trash_can') {
    const res = prompt.result || interiors?.solveTrashCan?.(prompt.canIndex ?? prompt.index);
    if (res?.status === 'solved') {
      state.storyFlags.add('vermilion_gym_solved');
      audio.playBadge?.() ?? audio.playSwitch?.();
      syncInteriorsState();
      saveGame(false);
    } else if (res?.status === 'first_switch') {
      audio.playSwitch?.() ?? audio.playSelect();
    } else {
      audio.playDialog?.() ?? audio.playSelect();
    }
    dialogueUI.show({
      speaker: prompt.npc?.name || 'Trash Can',
      lines: [res?.message || prompt.npc?.dialogue?.[0] || 'Nope! There is only trash here.'],
    });
    return;
  }

  if (prompt.kind === 'quiz_machine') {
    const idx = Number(prompt.quizIndex ?? 0);
    const alreadySolved = Boolean(prompt.solved || interiors?.isCinnabarChamberOpen?.(idx));
    if (alreadySolved) {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: 'Cinnabar Quiz Machine',
        lines: [`Quiz Machine #${idx + 1} is already solved! The laser barrier ahead is open.`],
      });
      return;
    }
    audio.playSelect();
    quizModal.open({
      quizIndex: idx,
      question: prompt.question || `Quiz Question #${idx + 1}`,
      choices: prompt.choices || [],
      correctIndex: prompt.correctIndex ?? 0,
      trainerId: prompt.trainerId,
      onAnswer: (choiceIdx) => {
        if (choiceIdx === (prompt.correctIndex ?? 0)) {
          interiors?.solveCinnabarQuiz?.(idx);
          state.storyFlags.add(`cinnabar_quiz_${idx}`);
          audio.playBadge?.();
          syncInteriorsState();
          saveGame(false);
          hud.setToast(`Correct! Cinnabar Gym barrier #${idx + 1} opened!`);
          hud.render(state);
          dialogueUI.show({
            speaker: 'Cinnabar Quiz Machine',
            lines: ['DING DING DING! Correct answer! The chamber barrier deactivated!'],
          });
        } else {
          audio.playExclamation?.() ?? audio.playBump?.();
          const tr = prompt.trainerId ? TRAINERS[prompt.trainerId] : null;
          if (tr && !state.defeatedTrainers.has(tr.id)) {
            startTrainerBattle(tr);
          } else {
            dialogueUI.show({
              speaker: 'Cinnabar Quiz Machine',
              lines: ['BZZT! Incorrect answer! Try again!'],
            });
          }
        }
      },
    });
    return;
  }

  if (prompt.kind === 'rocket_poster') {
    if (!state.defeatedTrainers.has('corner_poster_grunt') && !interiors?.isRocketPosterOpened?.()) {
      startTrainerBattle(TRAINERS.corner_poster_grunt);
      return;
    }
    if (!prompt.opened) {
      interiors?.openRocketPoster?.();
    }
    state.storyFlags.add('rocket_poster_opened');
    audio.playSwitch?.() ?? audio.playStairs?.();
    syncInteriorsState();
    saveGame(false);
    dialogueUI.show({
      speaker: prompt.npc?.name || 'Team Rocket Poster',
      lines: prompt.npc?.dialogue || [
        "Hey! A switch behind the poster! Let's push it! A secret staircase appeared!",
      ],
    });
    return;
  }

  if (prompt.kind === 'mansion_switch') {
    const active = typeof prompt.active === 'boolean' ? prompt.active : interiors?.toggleMansionSwitch?.();
    audio.playSwitch?.();
    dialogueUI.show({
      speaker: prompt.npc?.name || 'Mewtwojoe Statue Switch',
      lines: prompt.npc?.dialogue || [
        `Pressed the secret switch! The Mansion security doors ${active ? 'shifted open' : 'reset'}!`,
      ],
    });
    return;
  }

  if (prompt.kind === 'tower_marowak') {
    const hasScope = hasKeyItem('silph_scope') || Boolean(prompt.hasSilphScope);
    if (!hasScope) {
      if ((state.bag?.poke_doll ?? 0) > 0) {
        audio.playSelect?.();
        choiceModal.open({
          title: 'Restless Ghost',
          message: 'A menacing Ghost blocks the stairs! Toss a Joe Doll to calm its spirit?',
          choices: [
            {
              label: 'Toss Joe Doll (Calm Spirit)',
              onSelect: () => {
                state.bag.poke_doll = Math.max(0, (state.bag?.poke_doll ?? 0) - 1);
                ensureStateSet('defeatedStatics').add('tower_marowak');
                ensureStateSet('storyFlags').add('marowak_calmed');
                state.storyFlags.add('tower_marowak_calmed');
                interiors?.playTowerMarowakAscend?.();
                audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect?.();
                syncOverworldState();
                syncInteriorsState();
                saveGame(false);
                hud.setToast("Tossed a Joe Doll! Marowakjoe's spirit was calmed!");
                hud.render(state);
              },
            },
            {
              label: 'Step Back',
              onSelect: () => {},
            },
          ],
        });
        return;
      }
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: 'Restless Ghost',
        lines: ['GET OUT... GET OUT... (Need Silph Scope from Celadon Rocket Hideout!)'],
      });
      return;
    }
    audio.playAlert?.();
    dialogueUI.show({
      speaker: 'Restless Spirit',
      lines: [
        "The Silph Scope unveiled the Ghost as Marowakjoe's restless spirit!",
        'A Lv.30 Marowakjoe appeared!',
      ],
      onComplete: () => {
        if (!state.defeatedStatics?.has?.('tower_marowak')) {
          startWildEncounter('marowakjoe', 30, null, {
            mode: 'static',
            staticId: 'tower_marowak',
            biome: 'frost',
          });
        } else {
          interiors?.calmTowerMarowak?.();
          state.storyFlags.add('marowak_calmed');
          state.storyFlags.add('tower_marowak_calmed');
          syncInteriorsState();
          saveGame(false);
        }
      },
    });
    return;
  }

  if (prompt.kind === 'card_key_pickup') {
    addKeyItem('card_key');
    interiors?.pickupSilphCardKey?.();
    state.storyFlags.add('silph_card_key_taken');
    audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
    syncOverworldState();
    syncInteriorsState();
    saveGame(false);
    hud.setToast('Found the Silph Co. Card Key!');
    hud.render(state);
    dialogueUI.show({
      speaker: prompt.npc?.name || 'Silph Card Key',
      lines: formatDialogueLines(
        prompt.npc?.dialogue || [
          '{PLAYER} found the Silph Co. CARD KEY! It unlocks the executive boardroom door!',
        ],
        { playerName: state.playerName, rivalName: state.rivalName }
      ),
    });
    return;
  }

  if (prompt.kind === 'card_key_door') {
    const hasCardKey = hasKeyItem('card_key') || Boolean(prompt.hasCardKey);
    if (hasCardKey) {
      interiors?.openSilphCardDoor?.();
      state.storyFlags.add('silph_card_door_open');
      audio.playSwitch?.();
      syncInteriorsState();
      saveGame(false);
      hud.setToast('Unlocked the Silph Co. security door with Card Key!');
      hud.render(state);
      dialogueUI.show({
        speaker: prompt.npc?.name || 'Silph Security Door',
        lines: prompt.npc?.dialogue || ['BEEP! Used the CARD KEY to unlock the boardroom door!'],
      });
    } else {
      audio.playBump?.() ?? audio.playDialog?.();
      dialogueUI.show({
        speaker: prompt.npc?.name || 'Silph Security Door',
        lines: prompt.npc?.dialogue || ['It is locked with a CARD KEY! Search the West Wing of Silph Co. HQ!'],
      });
    }
    return;
  }

  if (prompt.kind === 'dojo_pedestal') {
    if (!state.defeatedTrainers.has('karate_master')) {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: 'Fighting Dojo Pedestal',
        lines: ['Defeat Blackbelt Koichi Joe first before claiming a Fighting Dojo disciple!'],
      });
      return;
    }
    if (state.storyFlags.has('dojo_mon_taken') || state.storyFlags.has('dojo_disciple_taken')) {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: 'Fighting Dojo Pedestal',
        lines: ['The pedestal is empty—you have already chosen your Fighting Dojo disciple!'],
      });
      return;
    }
    const speciesId = prompt.speciesId || 'hitmonleejoe';
    const mon = createCreatureInstance(speciesId, 30);
    const placement = addCreatureToCollection(state, mon);
    const monName = SPECIES[speciesId]?.name || speciesId;
    const whereMsg = placement?.location === 'pcBox' ? ' (sent to PC Box)' : ' (joined party)';
    state.storyFlags.add('dojo_mon_taken');
    state.storyFlags.add('dojo_disciple_taken');
    audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
    syncInteriorsState();
    saveGame(false);
    hud.setToast(`Claimed Lv.30 ${monName}${whereMsg}!`);
    hud.render(state);
    dialogueUI.show({
      speaker: 'Fighting Dojo Pedestal',
      lines: [`${state.playerName} chose Lv.30 ${monName} as your Fighting Dojo disciple!${whereMsg}`],
    });
    return;
  }

  if (prompt.kind === 'fossil_revive') {
    handleFossilRevive(prompt.npc || prompt.storyNpc);
    return;
  }

  if (prompt.kind === 'sign' && prompt.sign) {
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker: prompt.sign.title || 'Route Sign',
      lines: formatDialogueLines(prompt.sign.lines || [], {
        playerName: state.playerName,
        rivalName: state.rivalName,
      }),
    });
    return;
  }

  if (prompt.kind === 'shop') {
    const shopKey = prompt.shopId || interiors?.currentReturnDoorId || 'joe_mart';
    const isViridianMart = shopKey === 'joe_mart';
    if (!(state.storyFlags instanceof Set)) {
      state.storyFlags = new Set(state.storyFlags || []);
    }
    if (
      isViridianMart &&
      !state.storyFlags.has('got_oaks_parcel') &&
      !state.storyFlags.has('delivered_oaks_parcel')
    ) {
      state.storyFlags.add('got_oaks_parcel');
      addKeyItem('oaks_parcel');
      audio.playCatchSuccess?.() ?? audio.playSelect();
      saveGame(false);
      hud.setToast("Received PROF. JOE'S PARCEL! Deliver it to Prof. Joe in Pallet Town.");
      hud.render(state);
      dialogueUI.show({
        speaker: prompt.npc?.name || 'Clerk Joe',
        lines: [
          "Hey! You came from Pallet Town? You know Prof. Joe, right? His order came in. Will you take this PROF. JOE'S PARCEL to him?",
          `${state.playerName} put PROF. JOE'S PARCEL in the Key Items pocket!`,
        ],
      });
      return;
    }
    audio.playSelect();
    const martInv = POKERED_MART_INVENTORIES[shopKey] || POKERED_MART_INVENTORIES.joe_mart;
    ensureShopUI().then((ui) =>
      ui.open(state, martInv ? { title: martInv.title, itemIds: martInv.itemIds } : {})
    );
    return;
  }

  if (prompt.kind === 'name_rater') {
    const speaker = prompt.npc?.name || 'Name Rater';
    if (!state.party?.length) {
      showNpcDialogue(speaker, ['You have no Copollamon with you for me to rate!']);
      return;
    }
    audio.playSelect();
    ensureNameRaterUI().then((ui) => ui.open(state));
    return;
  }

  if (prompt.kind === 'prize_corner') {
    const speaker = prompt.npc?.name || 'Game Corner Clerk';
    ensureCoinBalance();
    if (!hasCoinCase()) {
      showNpcDialogue(speaker, [
        "Oh, you don't have a COIN CASE!",
        'Grab one from the guy at the Celadon Diner, then come back to play and win prizes!',
      ]);
      return;
    }
    audio.playSelect();
    const tab = prompt.tab === 'prizes' ? 'prizes' : 'cashier';
    ensurePrizeCornerUI().then((ui) => ui.open(state, PRIZE_CORNER_CATALOG, tab));
    return;
  }

  if (prompt.kind === 'safari_entry') {
    const speaker = prompt.npc?.name || 'Safari Receptionist';
    if (state.safari?.active) {
      showNpcDialogue(speaker, ['Your Safari Game is already underway! Good luck out there!']);
      return;
    }
    if ((state.money ?? 0) < SAFARI_ENTRY_FEE) {
      showNpcDialogue(speaker, [
        'Welcome to the SAFARI ZONE!',
        `The entry fee is ₽${SAFARI_ENTRY_FEE}, but you only have ₽${(state.money ?? 0).toLocaleString()}.`,
      ]);
      return;
    }
    showNpcDialogue(
      speaker,
      [
        'Welcome to the SAFARI ZONE!',
        `For just ₽${SAFARI_ENTRY_FEE}, you can catch all the Copollamon you want in the park!`,
        `You get ${SAFARI_START_BALLS} Safari Balls and ${SAFARI_MAX_STEPS} steps. Good luck!`,
      ],
      () => startSafariSession()
    );
    return;
  }

  if (prompt.kind === 'npc_trade') {
    const trade = prompt.trade;
    if (!trade) return;
    const speaker = trade.npcName || prompt.npc?.name || 'Trader Joe';
    const lines = trade.dialogue || {};
    const doneFlag = `trade_${trade.id}_done`;
    ensureStateSet('storyFlags');
    if (state.storyFlags.has(doneFlag)) {
      showNpcDialogue(speaker, [lines.after || 'Thanks again for the trade!']);
      return;
    }
    const wantIdx = (state.party || []).findIndex((c) => c && c.speciesId === trade.wantSpeciesId);
    if (wantIdx === -1) {
      const wantName = trade.wantName || SPECIES[trade.wantSpeciesId]?.name || trade.wantSpeciesId;
      showNpcDialogue(speaker, [
        lines.prompt || `I'm looking for a ${wantName}!`,
        lines.wrongMon || `Bring me a ${wantName} from your party and I'll trade you ${trade.nickname}!`,
      ]);
      return;
    }
    audio.playSelect();
    const offered = state.party[wantIdx];
    tradeOfferModal.open({
      npc: { name: speaker },
      offeredCreature: offered,
      partyIdx: wantIdx,
      offer: {
        wantSpeciesId: trade.wantSpeciesId,
        giveSpeciesId: trade.giveSpeciesId,
        giveNickname: trade.nickname,
        giveLevel: offered.level,
        isTraded: true,
      },
      onConfirm: () => {
        const idx = state.party.indexOf(offered);
        if (idx === -1) return;
        const tradedMon = createCreatureInstance(trade.giveSpeciesId, offered.level);
        tradedMon.nickname = trade.nickname || null;
        tradedMon.isTraded = true;
        state.party[idx] = tradedMon;
        state.joedexCaught.add(tradedMon.speciesId);
        state.joedexSeen.add(tradedMon.speciesId);
        state.storyFlags.add(doneFlag);
        audio.playCatchSuccess?.() ?? audio.playEvolve?.();
        audio.playCry?.(tradedMon.speciesId);
        const activePos = state.mode === 'INTERIOR' ? interiors?.trainerPos : overworld?.trainerPos;
        if (activePos) {
          vfx.spawnBurst(activePos.clone().add(new THREE.Vector3(0, 1.1, 0)), 'Psychic', 28, 4.0, 0.8);
        }
        syncOverworldState();
        syncInteriorsState();
        saveGame(false);
        hud.setToast(
          `Traded ${getDisplayName(offered)} for "${tradedMon.nickname}" (Lv.${tradedMon.level} ${
            SPECIES[tradedMon.speciesId]?.name || tradedMon.speciesId
          })!`
        );
        hud.render(state);
        showNpcDialogue(speaker, [lines.accept || `Thanks! Take good care of ${trade.nickname}!`]);
      },
    });
    return;
  }

  if (prompt.kind === 'magikarp_salesman') {
    const speaker = prompt.npc?.name || 'Shady Salesman';
    const price = 500;
    const flag = 'got_magikarp_salesman';
    ensureStateSet('storyFlags');
    if (state.storyFlags.has(flag)) {
      showNpcDialogue(speaker, ['No refunds! That Magikarpjoe is all yours now, kid. Heh heh!']);
      return;
    }
    if ((state.money ?? 0) < price) {
      showNpcDialogue(speaker, [
        "Psst... kid! Wanna buy a super-rare MAGIKARPJOE? It's only ₽500!",
        `...But you only have ₽${(state.money ?? 0).toLocaleString()}. Come back with more cash!`,
      ]);
      return;
    }
    audio.playDialog?.() ?? audio.playSelect();
    choiceModal.open({
      title: speaker,
      message: `Psst... kid! Buy a super-rare Lv.5 MAGIKARPJOE for ₽${price}?`,
      choices: [
        {
          label: `Buy (₽${price})`,
          onSelect: () => {
            if ((state.money ?? 0) < price || state.storyFlags.has(flag)) return;
            state.money -= price;
            state.storyFlags.add(flag);
            const mon = createCreatureInstance('magikarpjoe', 5);
            const placement = addCreatureToCollection(state, mon);
            audio.playBuy?.() ?? audio.playCatchSuccess?.();
            audio.playCry?.('magikarpjoe');
            syncOverworldState();
            syncInteriorsState();
            saveGame(false);
            hud.setToast(
              `Bought Lv.5 Magikarpjoe for ₽${price}! ${
                placement?.location === 'pcBox' ? '(sent to PC Box)' : '(joined party)'
              }`
            );
            hud.render(state);
            showNpcDialogue(speaker, ["Heh heh, pleasure doing business! Don't ask me for a refund!"]);
          },
        },
        {
          label: 'No thanks',
          onSelect: () => showNpcDialogue(speaker, ["Suit yourself, kid! Your loss..."]),
        },
      ],
    });
    return;
  }

  if (prompt.kind === 'jigglypuff') {
    const speaker = prompt.npc?.name || 'Jigglypuffjoe';
    if (!audio.playJingle?.('jigglypuff')) {
      audio.playMusic?.('jigglypuff');
    }
    showNpcDialogue(
      speaker,
      [
        'Jigglypuffjoe: Jiggly... jigglyyy... puuuff~',
        'It sang a soothing, sleepy lullaby...',
        'Zzz... zzz... everyone nearby is getting drowsy!',
        'Jigglypuffjoe puffed up its cheeks, annoyed that nobody stayed awake to applaud!',
      ],
      () => restoreAreaMusic()
    );
    return;
  }

  if (prompt.kind === 'cable_club') {
    const speaker = prompt.npc?.name || 'Cable Club Attendant';
    audio.playDialog?.() ?? audio.playSelect();
    choiceModal.open({
      title: speaker,
      message: 'Welcome to the Cable Club! Where would you like to go?',
      choices: [
        {
          label: 'Trade Center',
          onSelect: () => {
            input.releaseAll();
            playRoomFade(() => enterInterior('trade_center', 'default'), {
              nextTrack: getInteriorTrack('trade_center'),
            });
          },
        },
        {
          label: 'Colosseum',
          onSelect: () => {
            input.releaseAll();
            playRoomFade(() => enterInterior('colosseum', 'default'), {
              nextTrack: getInteriorTrack('colosseum'),
            });
          },
        },
        { label: 'Not right now', onSelect: () => {} },
      ],
    });
    return;
  }

  if (prompt.kind === 'gym_guide') {
    const gymId = prompt.gymId || state.locationId;
    const guide = prompt.guide || GYM_GUIDES?.[gymId];
    const speakerName = guide?.name || 'Gym Guide Joe';
    const lines = guide?.lines?.length
      ? guide.lines
      : ['Yo! Champ in the making! Keep your team healed and watch those type matchups!'];
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker: speakerName,
      lines: formatDialogueLines(lines, {
        playerName: state.playerName,
        rivalName: state.rivalName,
      }),
    });
    return;
  }

  if (prompt.kind === 'story_npc') {
    const npc =
      prompt.storyNpc ||
      prompt.npc ||
      STORY_NPCS.find((s) => s.id === prompt.id || s.id === prompt.storyNpcId);
    if (!npc) return;
    ensureStateSet('storyFlags');
    const flag = npc.storyFlag;

    if (npc.kindType === 'fossil_revive') {
      handleFossilRevive(npc);
      return;
    }

    if (npc.kindType === 'coin_patron') {
      if (!hasCoinCase()) {
        audio.playDialog?.() ?? audio.playSelect();
        dialogueUI.show({
          speaker: npc.name || 'Game Corner Patron',
          lines: ["Oh, you don't have a Coin Case! Visit the Celadon Diner to get one first!"],
        });
        return;
      }
      if (flag && state.storyFlags.has(flag)) {
        audio.playDialog?.() ?? audio.playSelect();
        dialogueUI.show({
          speaker: npc.name || 'Game Corner Patron',
          lines: formatDialogueLines(
            npc.dialogueDone || ["Hope you're enjoying the Game Corner!"],
            { playerName: state.playerName, rivalName: state.rivalName }
          ),
        });
        return;
      }
      ensureCoinBalance();
      const amount = Math.max(0, Number(npc.coinAmount ?? 10) || 10);
      const nextCoins = Math.min(MAX_GAME_COINS, state.coins + amount);
      const added = Math.max(0, nextCoins - state.coins);
      state.coins = nextCoins;
      if (flag) state.storyFlags.add(flag);
      audio.playBuy?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
      syncOverworldState();
      syncInteriorsState();
      saveGame(false);
      hud.setToast(`Received ${added} Coins!`);
      hud.render(state);
      dialogueUI.show({
        speaker: npc.name || 'Game Corner Patron',
        lines: formatDialogueLines(
          npc.dialogue || [`Here, take ${added} Coins for the slot machines!`],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return;
    }

    if (npc.kindType === 'vending_machine') {
      const drinks = [
        { id: 'fresh_water', label: 'Fresh Water (₽200)', name: 'Fresh Water', cost: 200, isKey: true },
        { id: 'soda_pop', label: 'Soda Pop — Joe-Cola (₽300)', name: 'Soda Pop', cost: 300, isKey: false },
        { id: 'lemonade', label: 'Lemonade (₽350)', name: 'Lemonade', cost: 350, isKey: false },
      ];
      audio.playSelect?.();
      choiceModal.open({
        title: npc.name || 'Rooftop Vending Machine',
        message: `Chilled Joe-Cola, Fresh Water & rooftop fizz! (Joe-Bucks: ₽${(state.money ?? 0).toLocaleString()})`,
        choices: drinks.map((drink) => ({
          label: drink.label,
          onSelect: () => {
            if (drink.isKey && hasKeyItem(drink.id)) {
              audio.playDialog?.() ?? audio.playSelect();
              dialogueUI.show({
                speaker: npc.name || 'Rooftop Vending Machine',
                lines: [
                  'You already carry a crisp FRESH WATER! Bring it to a thirsty Saffron Gate Guard or the girl on the rooftop!',
                ],
              });
              return;
            }
            if ((state.money ?? 0) < drink.cost) {
              audio.playBump?.() ?? audio.playDialog?.();
              dialogueUI.show({
                speaker: npc.name || 'Rooftop Vending Machine',
                lines: [
                  `${drink.name} costs ₽${drink.cost}, but you only have ₽${(state.money ?? 0).toLocaleString()}!`,
                ],
              });
              return;
            }
            state.money -= drink.cost;
            if (drink.isKey) {
              addKeyItem(drink.id);
            } else {
              state.bag[drink.id] = (state.bag?.[drink.id] ?? 0) + 1;
            }
            if (flag) state.storyFlags.add(flag);
            audio.playBuy?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
            syncOverworldState();
            syncInteriorsState();
            saveGame(false);
            const joeColaNote = drink.id === 'soda_pop' ? ' (Joe-Cola!)' : '';
            hud.setToast(`Bought ${drink.name}${joeColaNote} for ₽${drink.cost}!`);
            hud.render(state);
            dialogueUI.show({
              speaker: npc.name || 'Rooftop Vending Machine',
              lines: [
                drink.id === 'soda_pop'
                  ? `Clank! Bought a frosty ${drink.name.toUpperCase()} — fresh from the Joe-Cola vault — for ₽${drink.cost}!`
                  : `Clank! Bought a crisp ${drink.name.toUpperCase()} from the Joe-Cola vending machine for ₽${drink.cost}!`,
              ],
            });
          },
        })),
      });
      return;
    }

    if (npc.kindType === 'rooftop_thirsty_girl') {
      const drinkTrades = [
        {
          flag: 'rooftop_girl_fresh_water',
          drinkId: 'fresh_water',
          drinkName: 'Fresh Water',
          isKey: true,
          tmId: 'tm13_ice_beam',
          tmName: 'TM13 Ice Beam',
        },
        {
          flag: 'rooftop_girl_soda_pop',
          drinkId: 'soda_pop',
          drinkName: 'Soda Pop',
          isKey: false,
          tmId: 'tm48_rock_slide',
          tmName: 'TM48 Rock Slide',
        },
        {
          flag: 'rooftop_girl_lemonade',
          drinkId: 'lemonade',
          drinkName: 'Lemonade',
          isKey: false,
          tmId: 'tm49_tri_attack',
          tmName: 'TM49 Tri Attack',
        },
      ];
      const needed = drinkTrades.filter((d) => !state.storyFlags.has(d.flag));
      if (needed.length === 0) {
        audio.playDialog?.() ?? audio.playSelect();
        dialogueUI.show({
          speaker: npc.name || 'Thirsty Rooftop Girl',
          lines: [
            'Thanks for all the delicious drinks! Put those TMs—Ice Beam, Rock Slide, and Tri Attack—to good use!',
          ],
        });
        return;
      }
      const held = needed.filter((d) =>
        d.isKey ? hasKeyItem(d.drinkId) : (state.bag?.[d.drinkId] ?? 0) > 0
      );
      if (held.length > 0) {
        audio.playSelect?.();
        choiceModal.open({
          title: npc.name || 'Thirsty Rooftop Girl',
          message: "I'm so thirsty! Which drink will you share with me?",
          choices: [
            ...held.map((d) => ({
              label: `Give ${d.drinkName} -> ${d.tmName}`,
              onSelect: () => {
                if (d.isKey) {
                  removeKeyItem(d.drinkId);
                } else {
                  state.bag[d.drinkId] = Math.max(0, (state.bag?.[d.drinkId] ?? 0) - 1);
                }
                state.storyFlags.add(d.flag);
                state.bag[d.tmId] = (state.bag?.[d.tmId] ?? 0) + 1;
                audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
                syncOverworldState();
                syncInteriorsState();
                saveGame(false);
                hud.setToast(`Gave ${d.drinkName} and received ${d.tmName}!`);
                hud.render(state);
                dialogueUI.show({
                  speaker: npc.name || 'Thirsty Rooftop Girl',
                  lines: [
                    d.drinkId === 'soda_pop'
                      ? `Yay! ${d.drinkName} — a frosty Joe-Cola classic! Glug, glug... So fizzy and refreshing!`
                      : `Yay! ${d.drinkName}! Glug, glug... So refreshing!`,
                    `Here, take ${d.tmName} as thanks!`,
                  ],
                });
              },
            })),
            { label: 'Maybe Later', onSelect: () => {} },
          ],
        });
        return;
      }
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: npc.name || 'Thirsty Rooftop Girl',
        lines: [
          "I'm parched! If you buy me a drink from the vending machine, I'll trade you a rare TM!",
          `Still looking for: ${needed.map((d) => `${d.drinkName} -> ${d.tmName}`).join(', ')}.`,
        ],
      });
      return;
    }

    if (npc.id === 'saffron_thirsty_guard') {
      if (state.storyFlags.has('saffron_unlocked')) {
        audio.playDialog?.() ?? audio.playSelect();
        dialogueUI.show({
          speaker: npc.name || 'Saffron Gate Guard',
          lines: formatDialogueLines(
            npc.dialogueDone || [
              'Thanks again for the drink! You can pass into Saffron City anytime!',
            ],
            { playerName: state.playerName, rivalName: state.rivalName }
          ),
        });
        return;
      }
      if (tryGiveDrinkToSaffronGuard(null, npc)) {
        return;
      }
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: npc.name || 'Saffron Gate Guard',
        lines: formatDialogueLines(
          npc.dialogue || [
            "I'm on guard duty and awfully thirsty... If only I had Fresh Water, Soda Pop, or Lemonade!",
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return;
    }

    const alreadyDone = Boolean(
      flag &&
        (state.storyFlags.has(flag) ||
          (flag === 'dojo_disciple_taken' && state.storyFlags.has('dojo_mon_taken')))
    );
    if (alreadyDone) {
      const doneLines = {
        route1_aide: [
          'Visit our Joe-Mart in Viridian City! We carry Joeballs, Potions, and Repels!',
        ],
        bill_joe: [
          'Thanks again for helping me out, {PLAYER}! Enjoy that S.S. TICKET!',
        ],
        mr_fuji_joe: [
          "May the JOE-FLUTE's calm melody guide your Copollamons across Copolla, {PLAYER}!",
        ],
        silph_president: [
          'Saffron City owes you a huge debt, {PLAYER}! Take good care of that Master Joeball!',
        ],
        mtmoon_fossils: [
          'Only one ancient fossil remained here—bring your chosen fossil to Cinnabar Research Lab!',
        ],
      };
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: npc.name || 'Copolla Citizen',
        lines: formatDialogueLines(
          npc.dialogueDone ||
            doneLines[npc.id] ||
            ['Good luck on your Copolla Copollamon League challenge, {PLAYER}!'],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return;
    }

    if (npc.kindType === 'fossil_choice' && Array.isArray(npc.options)) {
      audio.playSelect();
      fossilChoiceModal.open({
        npc: {
          ...npc,
          dialogue: [
            npc.dialogue?.[0] ||
              'Two ancient fossils rest in Mt. Moon. Choose one to take to Cinnabar Island Lab!',
          ],
        },
        options: npc.options.map((opt) => ({
          ...opt,
          label: opt.choice === 'helix' ? 'Helix Fossil' : 'Dome Fossil',
        })),
        onChoose: (picked) => {
          const fossilItemId = picked.choice === 'helix' ? 'helix_fossil' : 'dome_fossil';
          const fossilName = ITEMS[fossilItemId]?.name || picked.label;
          if (flag) state.storyFlags.add(flag);
          addKeyItem(fossilItemId);
          audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
          syncOverworldState();
          syncInteriorsState();
          saveGame(false);
          hud.setToast(`Picked up the ${fossilName}! Revive it at Cinnabar Research Lab!`);
          hud.render(state);
          if (interiors?.playMtMoonFossilTakeScene) {
            interiors.playMtMoonFossilTakeScene(picked.choice, {
              showDialogue: (opts) => dialogueUI.show(opts),
            });
          } else {
            dialogueUI.show({
              speaker: npc.name || 'Mt. Moon Fossils',
              lines: [
                `${state.playerName} picked up the ${fossilName}!`,
                'Bring it to the Cinnabar Island Research Lab someday to revive its ancient DNA!',
              ],
            });
          }
        },
      });
      return;
    }

    const caughtTotal =
      state.joedexCaught instanceof Set
        ? state.joedexCaught.size
        : Array.isArray(state.joedexCaught)
        ? state.joedexCaught.length
        : 0;
    const reqMet =
      (!npc.requiresKeyItemId || hasKeyItem(npc.requiresKeyItemId)) &&
      (!npc.requiresItemId || (state.bag?.[npc.requiresItemId] ?? 0) > 0) &&
      (!npc.requiresPokedexCaught || caughtTotal >= npc.requiresPokedexCaught) &&
      (!npc.requiresBadgeId || hasBadge(npc.requiresBadgeId)) &&
      (!npc.requiresBadges || badgeCount() >= npc.requiresBadges) &&
      (!npc.requiresHallOfFame || Boolean(state.hallOfFame));

    if (!reqMet) {
      audio.playDialog?.() ?? audio.playSelect();
      const missingItemHint =
        npc.requiresItemId && (state.bag?.[npc.requiresItemId] ?? 0) <= 0
          ? [`(Bring a ${ITEMS[npc.requiresItemId]?.name || npc.requiresItemId} for me!)`]
          : [];
      dialogueUI.show({
        speaker: npc.name || 'Copolla Citizen',
        lines: formatDialogueLines(
          [...(npc.dialogue || ['Come back when you are ready, {PLAYER}!']), ...missingItemHint],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return;
    }

    const hasRewards = Boolean(npc.giftKeyItemId || npc.giftItemId || npc.giftSpeciesId);
    if (!flag && !hasRewards) {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: npc.name || 'Copolla Citizen',
        lines: formatDialogueLines(
          npc.dialogueDone || npc.dialogueSuccess || npc.dialogue || ['Safe travels, {PLAYER}!'],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return;
    }

    if (
      npc.requiresKeyItemId &&
      ['fresh_water', 'bike_voucher', 'gold_teeth'].includes(npc.requiresKeyItemId)
    ) {
      removeKeyItem(npc.requiresKeyItemId);
    }
    if (flag) state.storyFlags.add(flag);
    if (npc.requiresItemId && (state.bag?.[npc.requiresItemId] ?? 0) > 0) {
      state.bag[npc.requiresItemId] -= 1;
    }
    if (flag === 'dojo_disciple_taken') state.storyFlags.add('dojo_mon_taken');

    const rewardNotes = [];
    if (npc.giftKeyItemId) {
      addKeyItem(npc.giftKeyItemId);
      rewardNotes.push(ITEMS[npc.giftKeyItemId]?.name || npc.giftKeyItemId);
    }
    if (npc.giftItemId) {
      const qty = npc.giftQty ?? 1;
      state.bag[npc.giftItemId] = (state.bag[npc.giftItemId] ?? 0) + qty;
      rewardNotes.push(`${qty}x ${ITEMS[npc.giftItemId]?.name || npc.giftItemId}`);
    }
    if (npc.giftSpeciesId) {
      const mon = createCreatureInstance(npc.giftSpeciesId, npc.giftLevel || 15);
      const placement = addCreatureToCollection(state, mon);
      const monName = SPECIES[npc.giftSpeciesId]?.name || npc.giftSpeciesId;
      const whereTag = placement?.location === 'pcBox' ? ' (sent to PC Box)' : ' (joined party)';
      rewardNotes.push(`Lv.${mon.level} ${monName}${whereTag}`);
    }
    audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
    syncOverworldState();
    syncInteriorsState();
    saveGame(false);
    if (rewardNotes.length > 0) {
      hud.setToast(`Received ${rewardNotes.join(' & ')}!`);
    }
    hud.render(state);
    const lines = npc.dialogueSuccess || (npc.dialogue?.length ? npc.dialogue : [`Received ${rewardNotes.join(' & ')}!`]);
    dialogueUI.show({
      speaker: npc.name || 'Copolla Citizen',
      lines: formatDialogueLines(lines, {
        playerName: state.playerName,
        rivalName: state.rivalName,
      }),
    });
    return;
  }

  if (prompt.kind === 'daycare') {
    audio.playSelect();
    ensureDaycareUI().then((ui) => ui.open(state));
    return;
  }

  if (prompt.kind === 'slots') {
    audio.playSelect();
    ensureSlotsUI().then((ui) => ui.open(state));
    return;
  }

  if (prompt.kind === 'trade') {
    const npc = prompt.npc || NPCS.trader_joe;
    const offer = npc?.tradeOffer || {
      wantSpeciesId: 'voltajoe',
      giveSpeciesId: 'psyjoe',
      giveNickname: 'SPOONJOE',
      giveLevel: 8,
      isTraded: true,
    };
    const speakerName = formatTrainerName(npc, state.rivalName) || npc?.name || 'Trader Joe';

    if (state.tradeCompleted) {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: speakerName,
        lines: formatDialogueLines(
          ['Thanks again for trading Pikajoe, {PLAYER}! SPOONJOE earns 1.5x XP in every battle!'],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return;
    }

    const wantIdx = (state.party || []).findIndex((c) => c && c.speciesId === offer.wantSpeciesId);
    if (wantIdx === -1) {
      audio.playDialog?.() ?? audio.playSelect();
      const wantName = SPECIES[offer.wantSpeciesId]?.name || offer.wantSpeciesId;
      dialogueUI.show({
        speaker: speakerName,
        lines: formatDialogueLines(
          [
            ...(npc?.dialogue || []),
            `Bring a ${wantName} in your active party and I'll trade you my Lv.${offer.giveLevel || 8} "${offer.giveNickname || 'SPOONJOE'}"!`,
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return;
    }

    audio.playSelect();
    tradeOfferModal.open({
      npc,
      offeredCreature: state.party[wantIdx],
      partyIdx: wantIdx,
      offer,
      onConfirm: () => {
        const offered = state.party[wantIdx];
        const tradedMon = createCreatureInstance(offer.giveSpeciesId, offer.giveLevel || 8);
        tradedMon.nickname = offer.giveNickname || 'SPOONJOE';
        tradedMon.isTraded = offer.isTraded !== false;
        state.party[wantIdx] = tradedMon;
        state.joedexCaught.add(tradedMon.speciesId);
        state.joedexSeen.add(tradedMon.speciesId);
        state.tradeCompleted = true;
        audio.playCatchSuccess?.() ?? audio.playEvolve?.();
        const activePos = state.mode === 'INTERIOR' ? interiors?.trainerPos : overworld?.trainerPos;
        if (activePos) {
          vfx.spawnBurst(activePos.clone().add(new THREE.Vector3(0, 1.1, 0)), 'Psychic', 28, 4.0, 0.8);
        }
        syncOverworldState();
        saveGame(false);
        hud.setToast(`Traded ${getDisplayName(offered)} for "${tradedMon.nickname}" (Lv.${tradedMon.level} Alakajoe, 1.5x XP)!`);
        hud.render(state);
      },
    });
    return;
  }

  if (prompt.kind === 'professor' || prompt.kind === 'npc') {
    const npc = prompt.npc;
    audio.playDialog?.() ?? audio.playSelect();
    if (prompt.kind === 'professor' || npc?.id === 'prof_copolla') {
      if (!(state.storyFlags instanceof Set)) {
        state.storyFlags = new Set(state.storyFlags || []);
      }
      if (!state.hasStarter) {
        dialogueUI.show({
          speaker: formatTrainerName(npc, state.rivalName) || npc?.name || 'Prof. Joe',
          lines: formatDialogueLines(
            [
              'Go ahead, {PLAYER}! Inspect the 3 Joeballs on the lab table and choose your very first Copollamon!',
            ],
            { playerName: state.playerName, rivalName: state.rivalName }
          ),
        });
        return;
      }
      if (state.storyFlags.has('got_oaks_parcel') && !state.storyFlags.has('delivered_oaks_parcel')) {
        state.storyFlags.add('delivered_oaks_parcel');
        removeKeyItem('oaks_parcel');
        state.bag.joeball = (state.bag.joeball ?? 0) + 5;
        audio.playCatchSuccess?.() ?? audio.playSelect();
        syncOverworldState();
        saveGame(false);
        hud.setToast("Delivered PROF. JOE'S PARCEL! Received 5x Joeball!");
        hud.render(state);
        dialogueUI.show({
          speaker: formatTrainerName(npc, state.rivalName) || npc?.name || 'Prof. Joe',
          lines: formatDialogueLines(
            [
              "Oh, {PLAYER}! My custom Joeball prototype—PROF. JOE'S PARCEL! Thank you! That completes your official Joedex registration—take 5 bonus Joeballs!",
            ],
            { playerName: state.playerName, rivalName: state.rivalName }
          ),
          onComplete: () => {
            interiors?.playLabParcelRivalScene?.({
              showDialogue: (opts) => dialogueUI.show(opts),
              playerName: state.playerName,
              rivalName: state.rivalName,
            });
          },
        });
        return;
      }
      const seen = state.joedexSeen instanceof Set ? state.joedexSeen.size : Array.isArray(state.joedexSeen) ? state.joedexSeen.length : 0;
      const caught = state.joedexCaught instanceof Set ? state.joedexCaught.size : Array.isArray(state.joedexCaught) ? state.joedexCaught.length : 0;
      const rating = getJoedexRating(seen, caught);
      const isComplete = caught >= SPECIES_LIST.length;
      dialogueUI.show({
        speaker: formatTrainerName(npc, state.rivalName) || npc?.name || 'Prof. Joe',
        lines: formatDialogueLines(
          [
            ...(npc?.dialogue || ['Welcome to Copolla Region!']),
            `Joedex Rating: ${rating}`,
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
        onComplete: () => {
          if (isComplete) {
            state.diplomaEarned = true;
            saveGame(false);
            ensureDiplomaUI().then((ui) => ui.open(state));
          }
        },
      });
      return;
    }
    dialogueUI.show({
      speaker: formatTrainerName(npc, state.rivalName) || npc?.name || 'Townsperson',
      lines: formatDialogueLines(npc?.dialogue || ['Welcome to Copolla Region!'], {
        playerName: state.playerName,
        rivalName: state.rivalName,
      }),
    });
    return;
  }

  if (prompt.kind === 'hidden_item' && prompt.interior === true) {
    const hid = prompt.hiddenItem || prompt.item || prompt;
    const hidId = prompt.id || hid.id;
    const hidItemId = prompt.itemId || hid.itemId;
    if (!hidId || !hidItemId) return;
    ensureStateSet('storyFlags');
    if (state.storyFlags.has(hidId) || state.storyFlags.has(`interior_hidden_item_${hidId}`)) return;
    const hidQty = Math.max(1, prompt.qty ?? hid.qty ?? 1);
    const hidDef = ITEMS[hidItemId];
    if (hidDef?.category === 'key') {
      addKeyItem(hidItemId);
    } else {
      state.bag[hidItemId] = (state.bag[hidItemId] ?? 0) + hidQty;
    }
    state.storyFlags.add(hidId);
    interiors?.markInteriorHiddenItemCollected?.(hidId);
    if (!state.hiddenItemsFound) state.hiddenItemsFound = new Set();
    state.hiddenItemsFound.add(hidId);
    audio.playCatchSuccess?.() ?? audio.playSelect?.();
    hud.setToast(`Found hidden ${hidQty}x ${hidDef?.name || prompt.itemName || hidItemId}!`);
    syncInteriorsState();
    saveGame(false);
    hud.render(state);
    return;
  }

  if (prompt.kind === 'hidden_item' && (prompt.hiddenItem || prompt.item)) {
    const hidden = prompt.hiddenItem || prompt.item;
    if (!state.hiddenItemsFound) state.hiddenItemsFound = new Set();
    if (state.hiddenItemsFound.has(hidden.id)) return;
    state.hiddenItemsFound.add(hidden.id);
    overworld.markHiddenItemCollected(hidden.id);
    const qty = hidden.qty ?? hidden.quantity ?? 1;
    state.bag[hidden.itemId] = (state.bag[hidden.itemId] ?? 0) + qty;
    audio.playCatchSuccess();
    const itemName = ITEMS[hidden.itemId]?.name || hidden.itemId;
    hud.setToast(`Found hidden ${qty}x ${itemName}!`);
    saveGame(false);
    hud.render(state);
    return;
  }

  if (prompt.kind === 'item' && prompt.orb) {
    const orb = prompt.orb;
    if (state.collectedOrbs.has(orb.id)) return;
    state.collectedOrbs.add(orb.id);
    overworld.markOrbCollected(orb.id);
    const qty = orb.qty ?? orb.quantity ?? 1;
    state.bag[orb.itemId] = (state.bag[orb.itemId] ?? 0) + qty;
    audio.playCatchSuccess();
    const itemName = ITEMS[orb.itemId]?.name || orb.itemId;
    hud.setToast(`Picked up ${qty}x ${itemName}!`);
    saveGame(false);
    hud.render(state);
    return;
  }

  if (prompt.kind === 'trainer' && prompt.trainer) {
    const tr = prompt.trainer;
    const speakerName = formatTrainerName(tr, state.rivalName);
    if (prompt.defeated || state.defeatedTrainers.has(tr.id)) {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: speakerName,
        lines: formatDialogueLines(tr.dialogueAfter || ['What a great match we had!'], {
          playerName: state.playerName,
          rivalName: state.rivalName,
        }),
      });
      return;
    }
    if (tr.requiresBadges && badgeCount() < tr.requiresBadges) {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: speakerName,
        lines: formatDialogueLines(
          tr.dialogueLocked || [`Come back with ${tr.requiresBadges} Gym Badges!`],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return;
    }
    startTrainerBattle(tr);
    return;
  }

  if (prompt.kind === 'legendary' || prompt.kind === 'static_encounter') {
    const staticId = prompt.staticId || (prompt.kind === 'legendary' ? 'static_mewtwo' : null);
    if (staticId && state.defeatedStatics?.has?.(staticId)) return;
    const staticDef =
      (staticId && getStaticEncounterById?.(staticId)) ||
      (staticId && Array.isArray(STATIC_ENCOUNTERS)
        ? STATIC_ENCOUNTERS.find((s) => s.id === staticId)
        : null);
    const speciesId = prompt.speciesId || staticDef?.speciesId || 'omnijoe';
    const level =
      prompt.level ||
      staticDef?.level ||
      (speciesId === 'omnijoe' ? 70 : speciesId === 'snorlaxjoe' ? 30 : 50);
    const isLeg =
      prompt.kind === 'legendary' ||
      Boolean(prompt.isMewtwo) ||
      Boolean(staticDef?.isMewtwo) ||
      ['articunojoe', 'zapdosjoe', 'moltresjoe', 'omnijoe'].includes(speciesId);
    const monName = SPECIES[speciesId]?.name || staticDef?.name || prompt.name || speciesId;
    const zoneLabel = prompt.zone || staticDef?.zone || (isLeg ? 'Legendary Chamber' : 'Copolla Road');
    const isSnorlax =
      staticId === 'static_snorlax' ||
      staticId === 'static_snorlax_r16' ||
      staticId === 'static_snorlax_r12' ||
      speciesId === 'snorlaxjoe';
    const hasPokeFlute =
      state.storyFlags?.has?.('has_poke_flute') ||
      state.storyFlags?.has?.('fuji_saved') ||
      hasKeyItem('poke_flute');

    if (isSnorlax && !hasPokeFlute) {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: zoneLabel,
        lines: [
          `A huge sleeping ${monName} is blocking the road!`,
          "It's fast asleep... Rescue Mr. Fuji Joe in Lavender Town's Copollamon Tower to obtain the JOE FLUTE!",
        ],
      });
      return;
    }

    if (isSnorlax && hasPokeFlute) {
      if (hmFieldBusy) return;
      hmFieldBusy = true;
      input.releaseAll();
      dialogueUI.show({
        speaker: zoneLabel,
        lines: [`${state.playerName} played the JOE FLUTE!`],
        onComplete: async () => {
          let handedToWakeDialogue = false;
          try {
            input.releaseAll();
            audio.playFlute?.();
            await new Promise((r) => setTimeout(r, 2200));
            if (state.mode !== 'OVERWORLD') return;
            audio.playCry?.(speciesId);
            handedToWakeDialogue = true;
            dialogueUI.show({
              speaker: zoneLabel,
              lines: [
                "Now that's a catchy tune!",
                `${monName} woke up in a grumpy mood and attacked! (Lv.${level})`,
              ],
              onComplete: () => {
                hmFieldBusy = false;
                startWildEncounter(speciesId, level, null, {
                  mode: 'static',
                  staticId,
                });
              },
              onCancel: () => {
                hmFieldBusy = false;
              },
            });
          } finally {
            if (!handedToWakeDialogue) hmFieldBusy = false;
          }
        },
        onCancel: () => {
          hmFieldBusy = false;
        },
      });
      return;
    }

    audio.playAlert?.() ?? audio.playEncounter();
    dialogueUI.show({
      speaker: zoneLabel,
      lines: formatDialogueLines(
        isLeg
          ? [
              `A fierce aura radiates across ${zoneLabel}!`,
              `Legendary Lv.${level} ${monName} appeared!`,
            ]
          : [
              `A huge ${monName} is blocking the road!`,
              `It woke up in a grumpy mood and attacked! (Lv.${level})`,
            ],
        { playerName: state.playerName, rivalName: state.rivalName }
      ),
      onComplete: () => {
        startWildEncounter(speciesId, level, null, {
          mode: isLeg ? 'legendary' : 'static',
          staticId,
        });
      },
    });
  }
}

function handleUseFieldMove(creature, move) {
  if (state.mode !== 'OVERWORLD' && state.mode !== 'INTERIOR') return false;
  const moveKey = String(move?.id || move?.name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  if (
    moveKey !== 'dig' &&
    moveKey !== 'teleport' &&
    moveKey !== 'flash' &&
    moveKey !== 'soft_boiled' &&
    moveKey !== 'softboiled' &&
    moveKey !== 'tm41_soft_boiled'
  ) {
    return false;
  }

  const monLabel =
    creature?.nickname || SPECIES[creature?.speciesId]?.name || creature?.name || 'Your Copollamon';
  // Field moves only work for a conscious party member (Summary can be opened from the
  // PC Box, Day-Care and Joedex too).
  if (!creature || !(state.party || []).includes(creature)) {
    audio.playBump?.() ?? audio.playDialog?.();
    hud.setToast(`${monLabel} must be in your party to use that move!`);
    hud.render(state);
    return false;
  }
  if ((creature.hp ?? 0) <= 0) {
    audio.playBump?.() ?? audio.playDialog?.();
    hud.setToast(`${monLabel} has fainted and can't use that move!`);
    hud.render(state);
    return false;
  }

  // Close every menu the Summary may have been opened from (PC, Day-Care, Joedex...).
  closeAllModals({ keepFlowModals: true });
  summaryUI?.close();
  startMenuUI?.close();

  if (moveKey === 'soft_boiled' || moveKey === 'softboiled' || moveKey === 'tm41_soft_boiled') {
    const shareHp = Math.floor((creature?.maxHp || 1) * 0.2);
    if ((creature?.hp ?? 0) <= shareHp || shareHp < 1) {
      audio.playBump?.() ?? audio.playDialog?.();
      hud.setToast(`${monLabel} does not have enough HP to share with Soft-Boiled!`);
      hud.render(state);
      return false;
    }
    const allies = (state.party || [])
      .map((ally, idx) => ({ ally, idx }))
      .filter(({ ally }) => ally && ally !== creature && ally.hp > 0 && ally.hp < ally.maxHp);
    if (allies.length === 0) {
      audio.playDialog?.() ?? audio.playSelect?.();
      hud.setToast('No injured teammates need Soft-Boiled right now!');
      hud.render(state);
      return false;
    }
    // createChoiceModal reads { title, message, choices: [{ label, onSelect }] }.
    const shareWith = (targetIdx) => {
      const target = state.party?.[targetIdx];
      if (!target || target === creature || target.hp <= 0) return;
      if ((creature?.hp ?? 0) <= shareHp) return;
      creature.hp = Math.max(1, creature.hp - shareHp);
      target.hp = Math.min(target.maxHp, target.hp + shareHp);
      audio.playHeal?.() ?? audio.playSelect?.();
      hud.setToast(`${monLabel} shared ${shareHp} HP with ${getDisplayName(target)}!`);
      saveGame(false);
      hud.render(state);
    };
    choiceModal.open({
      title: `${monLabel} — Soft-Boiled`,
      message: `Share ${shareHp} HP with which teammate?`,
      choices: allies.map(({ ally, idx }) => ({
        label: `${getDisplayName(ally)} (${ally.hp}/${ally.maxHp} HP) → +${shareHp} HP`,
        onSelect: () => shareWith(idx),
      })),
    });
    return true;
  }

  if (moveKey === 'dig') {
    const roomMeta = state.mode === 'INTERIOR' ? interiors?.getActiveRoomMeta?.() : null;
    if (state.mode !== 'INTERIOR' || !roomMeta?.isDungeon) {
      audio.playBump?.() ?? audio.playDialog?.();
      hud.setToast('Dig can only be used inside a cave or dungeon!');
      hud.render(state);
      return false;
    }
    audio.playWarp?.() ?? audio.playRun?.() ?? audio.playSelect?.();
    if (state.surfActive) {
      state.surfActive = false;
      overworld?.setSurfActive?.(false);
    }
    const targetDoorId = roomMeta.dungeonEntranceDoorId || roomMeta.roomId;
    const exitPos = overworld?.getDoorExitPosition?.(targetDoorId) || getDoorExitPosition(targetDoorId);
    const exitZone =
      overworld?._computeZoneLabel?.(overworld?._getZoneAt?.(exitPos.x, exitPos.z)) ||
      overworld?.currentZoneName ||
      'Pallet Town';
    playRoomFade(() => {
      overworld.setTrainerPosition(exitPos.x, exitPos.z, exitPos.yaw ?? 0);
      enterOverworld();
      recordVisitedLandmark(hud.zoneName, exitPos.x, exitPos.z);
      hud.setToast(`${monLabel} used Dig! Escaped outside the dungeon!`);
      saveGame(false);
      hud.render(state);
    }, { nextTrack: getOverworldTrack(exitZone) });
    return true;
  }

  if (moveKey === 'teleport') {
    if (state.mode !== 'OVERWORLD') {
      audio.playBump?.() ?? audio.playDialog?.();
      hud.setToast('Teleport can only be used outdoors!');
      hud.render(state);
      return false;
    }
    audio.playWarp?.() ?? audio.playRun?.() ?? audio.playSelect?.();
    if (state.surfActive) {
      state.surfActive = false;
      overworld?.setSurfActive?.(false);
    }
    const targetDoorId = state.lastHealCenterDoorId || 'house_1f';
    const exitPos = overworld?.getDoorExitPosition?.(targetDoorId) || getDoorExitPosition(targetDoorId);
    overworld.fastTravelTo(exitPos.x, exitPos.z, exitPos.yaw ?? Math.PI);
    recordVisitedLandmark(hud.zoneName, exitPos.x, exitPos.z);
    hud.setToast(`${monLabel} used Teleport! Warped back to your last heal point!`);
    saveGame(false);
    hud.render(state);
    return true;
  }

  // moveKey === 'flash'
  const reqBadge = HM_REQUIREMENTS.hm05_flash || 'boulder_badge';
  if (!hasBadge(reqBadge)) {
    const badgeName = BADGES[reqBadge]?.name || 'Boulder Badge';
    audio.playBump?.() ?? audio.playDialog?.();
    hud.setToast(`Flash requires the ${badgeName} to use outside of battle!`);
    hud.render(state);
    return false;
  }
  const roomMeta =
    state.mode === 'INTERIOR'
      ? interiors?.getActiveRoomMeta?.() || interiors?.getCurrentRoom?.() || null
      : null;
  const inDarkCave =
    state.mode === 'INTERIOR' &&
    Boolean(roomMeta?.isDarkCave || String(state.locationId || '').startsWith('rock_tunnel'));
  if (!inDarkCave) {
    audio.playDialog?.() ?? audio.playSelect?.();
    hud.setToast('Flash can only be used inside a dark cave like Rock Tunnel!');
    hud.render(state);
    return false;
  }
  return triggerFlashFieldMove(monLabel);
}

function triggerFlashFieldMove(userLabel) {
  if (hmFieldBusy) return false;
  hmFieldBusy = true;
  bagUI?.close?.();
  input.releaseAll();
  dialogueUI.show({
    speaker: 'HM05 FLASH',
    lines: [
      `${userLabel} used FLASH!`,
      'A blinding FLASH lights the area!',
    ],
    onComplete: async () => {
      try {
        audio.playBadge?.() ?? audio.playHeal?.() ?? audio.playSelect?.();
        const activePos = interiors?.trainerPos || overworld?.trainerPos;
        if (activePos) {
          vfx.spawnBurst(activePos.clone().add(new THREE.Vector3(0, 1.1, 0)), 'Electric', 28, 4.2, 0.8);
        }
        await new Promise((r) => setTimeout(r, 380));
        hud.setDarkCaveMode?.(false);
        hud.setToast(`${userLabel} used Flash! Lit up the dark cave!`);
        hud.render(state);
      } finally {
        hmFieldBusy = false;
      }
    },
    onCancel: () => {
      hmFieldBusy = false;
    },
  });
  return true;
}

function useItemInOverworld(itemId, partyIdx) {
  const item = ITEMS[itemId];
  const count = state.bag?.[itemId] ?? 0;

  if (itemId === 'hm05_flash') {
    if (!hasKeyItem('hm05_flash') && count <= 0) return false;
    const reqBadge = HM_REQUIREMENTS.hm05_flash || 'boulder_badge';
    if (!hasBadge(reqBadge)) {
      const badgeName = BADGES[reqBadge]?.name || 'Boulder Badge';
      audio.playBump?.() ?? audio.playDialog?.();
      hud.setToast(`HM05 Flash requires the ${badgeName} to use outside of battle!`);
      hud.render(state);
      return false;
    }
    const curRoom = state.mode === 'INTERIOR' ? interiors?.getCurrentRoom?.() || null : null;
    const inDarkCave =
      state.mode === 'INTERIOR' &&
      Boolean(curRoom?.isDarkCave || String(state.locationId || '').startsWith('rock_tunnel'));
    if (!inDarkCave) {
      audio.playDialog?.() ?? audio.playSelect?.();
      hud.setToast('HM05 Flash can only be used inside a dark cave like Rock Tunnel!');
      hud.render(state);
      return false;
    }
    return triggerFlashFieldMove(getHmUserName());
  }

  if (!item || count <= 0) return false;

  if (item.repelSteps) {
    if ((state.repelSteps ?? 0) > 0) {
      audio.playBump?.() ?? audio.playDialog?.();
      hud.setToast("REPEL's effect still lingers!");
      hud.render(state);
      return false;
    }
    state.bag[itemId] = count - 1;
    state.repelSteps = Math.max(state.repelSteps ?? 0, item.repelSteps);
    syncOverworldState();
    saveGame(false);
    hud.setToast(`Repel active for ${state.repelSteps} grass steps!`);
    hud.render(state);
    return true;
  }

  const creature = state.party[partyIdx];
  if (!creature) return false;

  if (item.category === 'stone') {
    const targetId = creaturesMod.getStoneEvolutionTarget?.(creature.speciesId, item.id);
    if (!targetId || !SPECIES[targetId]) return false;
    state.bag[itemId] = count - 1;
    const returnRoom = state.mode === 'INTERIOR' ? state.locationId : null;
    const returnDoorId = state.mode === 'INTERIOR' ? interiors?.getExitReturnDoorId?.() || state.returnDoorId || null : null;
    const returnRoomPos =
      state.mode === 'INTERIOR' && interiors?.trainerPos
        ? { x: interiors.trainerPos.x, z: interiors.trainerPos.z, yaw: interiors.trainerYaw ?? 0 }
        : 'keep';
    bagUI?.close();
    saveGame(false);
    runEvolutionQueue([{ creature, toSpeciesId: targetId, canCancel: false }], () => {
      syncOverworldState();
      if (returnRoom) {
        enterInterior(returnRoom, returnRoomPos, returnDoorId);
      } else {
        enterOverworld();
      }
      saveGame(false);
      hud.render(state);
    });
    return true;
  }

  if (item.rareCandy) {
    if ((creature.level ?? 1) >= 100) {
      audio.playBump?.() ?? audio.playDialog?.();
      hud.setToast(`${getDisplayName(creature)} is already at Lv.100!`);
      hud.render(state);
      return false;
    }
    const candyRes = applyRareCandy(creature);
    if (!candyRes?.leveledUp) {
      audio.playBump?.() ?? audio.playDialog?.();
      hud.setToast(`${getDisplayName(creature)} is already at Lv.100!`);
      hud.render(state);
      return false;
    }
    state.bag[itemId] = count - 1;
    audio.playLevelUp?.() ?? audio.playHeal();
    syncOverworldState();
    hud.setToast(`${getDisplayName(creature)} grew to Lv.${creature.level}!`);
    saveGame(false);
    hud.render(state);

    const pendingMoves = Array.isArray(candyRes?.pendingMoves) ? candyRes.pendingMoves : [];
    const evoTarget = candyRes?.canEvolveTo || null;
    if (pendingMoves.length > 0 || evoTarget) {
      const returnRoom = state.mode === 'INTERIOR' ? state.locationId : null;
      const returnDoorId = state.mode === 'INTERIOR' ? interiors?.getExitReturnDoorId?.() || state.returnDoorId || null : null;
      const returnRoomPos =
        state.mode === 'INTERIOR' && interiors?.trainerPos
          ? { x: interiors.trainerPos.x, z: interiors.trainerPos.z, yaw: interiors.trainerYaw ?? 0 }
          : 'keep';
      bagUI?.close();
      const afterMoves = () => {
        const evoQueue = evoTarget
          ? collectPendingEvolutions([{ creature, toSpeciesId: evoTarget, levelsGained: 1 }])
          : [];
        if (evoQueue.length === 0) {
          saveGame(false);
          hud.render(state);
          return;
        }
        runEvolutionQueue(evoQueue, () => {
          if (returnRoom) {
            enterInterior(returnRoom, returnRoomPos, returnDoorId);
          } else {
            enterOverworld();
          }
          saveGame(false);
          hud.render(state);
        });
      };
      if (pendingMoves.length > 0) {
        runMoveLearnQueue([{ creature, moves: pendingMoves }], afterMoves);
      } else {
        afterMoves();
      }
    }
    return true;
  }

  if (item.revive) {
    if (creature.hp > 0) return false;
    creature.hp = Math.max(1, Math.round(creature.maxHp * item.revive));
    creature.status = null;
    creature.statusTurns = 0;
  } else {
    if (creature.hp <= 0) return false;
    let used = false;
    if (item.fullRestore) {
      if (creature.hp < creature.maxHp || creature.status) {
        creature.hp = creature.maxHp;
        creature.status = null;
        creature.statusTurns = 0;
        used = true;
      }
    } else {
      if (item.heal && creature.hp < creature.maxHp) {
        creature.hp = Math.min(creature.maxHp, creature.hp + item.heal);
        used = true;
      }
      if (item.curesStatus && creature.status) {
        creature.status = null;
        creature.statusTurns = 0;
        used = true;
      }
    }
    if (item.vitaminStat) {
      const stat = item.vitaminStat;
      if (stat === 'pp') {
        if (!Array.isArray(creature.moves) || !creature.moves.some((m) => (m.ppUps ?? 0) < 3)) {
          return false;
        }
        for (const m of creature.moves) {
          if ((m.ppUps ?? 0) >= 3) continue;
          const base = m.basePp ?? m.maxPp ?? 15;
          m.basePp = base;
          const gain = Math.max(1, Math.floor(base / 5));
          m.maxPp = Math.min(64, (m.maxPp ?? base) + gain);
          m.pp = Math.min(m.maxPp, (m.pp ?? m.maxPp) + gain);
          m.ppUps = (m.ppUps ?? 0) + 1;
          used = true;
        }
      } else {
        const curUses = Number(creature.vitaminUses?.[stat]) || 0;
        if (curUses >= 10) return false;
        creature.vitaminUses = { ...(creature.vitaminUses || {}), [stat]: curUses + 1 };
        if (stat === 'hp') {
          creature.maxHp = (creature.maxHp || 20) + 4;
          creature.hp = Math.min(creature.maxHp, (creature.hp || 0) + 4);
          used = true;
        } else if (stat === 'atk') {
          creature.atk = (creature.atk || 10) + 3;
          used = true;
        } else if (stat === 'def') {
          creature.def = (creature.def || 10) + 3;
          used = true;
        } else if (stat === 'spd') {
          creature.spd = (creature.spd || 10) + 3;
          used = true;
        } else if (stat === 'sp') {
          creature.spAtk = (creature.spAtk || 10) + 3;
          creature.spDef = (creature.spDef || 10) + 3;
          used = true;
        } else {
          return false;
        }
      }
    }
    if (
      item.curesStatusType &&
      (creature.status === item.curesStatusType ||
        (item.curesStatusType === 'poison' && creature.status === 'toxic'))
    ) {
      creature.status = null;
      creature.statusTurns = 0;
      used = true;
    }
    if (item.restorePp && Array.isArray(creature.moves)) {
      if (item.restoreAllMoves) {
        for (const m of creature.moves) {
          const maxPp = m.maxPp ?? 15;
          const before = m.pp ?? maxPp;
          if (before < maxPp) {
            m.pp = Math.min(maxPp, before + item.restorePp);
            used = true;
          }
        }
      } else {
        const targetMove = creature.moves.find((m) => (m.pp ?? m.maxPp ?? 15) < (m.maxPp ?? 15));
        if (targetMove) {
          const maxPp = targetMove.maxPp ?? 15;
          targetMove.pp = Math.min(maxPp, (targetMove.pp ?? 0) + item.restorePp);
          used = true;
        }
      }
    }
    if (!used) return false;
  }

  state.bag[itemId] = count - 1;
  saveGame(false);
  hud.render(state);
  return true;
}

function teachTmInOverworld(tmId, partyIdx) {
  const tmEntry = TM_MOVES?.[tmId];
  const moveObj = tmEntry?.move || tmEntry;
  const creature = state.party[partyIdx];
  if (!tmEntry || !moveObj || !creature) return false;
  if (!canLearnTm(creature, tmId)) {
    hud.setToast(`${getDisplayName(creature)} cannot learn ${moveObj.name}!`);
    return false;
  }
  bagUI?.close();
  ensureMoveLearnUI().then((ui) =>
    ui.open({
      creature,
      move: moveObj,
      onComplete: (replacedMoveName) => {
        if (replacedMoveName) {
          hud.setToast(`${getDisplayName(creature)} forgot ${replacedMoveName} and learned ${moveObj.name}!`);
        } else if (creature.moves?.some((m) => m.id === moveObj.id)) {
          hud.setToast(`${getDisplayName(creature)} learned ${moveObj.name}!`);
        }
        saveGame(false);
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
      },
    })
  );
  return true;
}

const CORE_PRELOAD_IDS = [
  'bulbajoe',
  'florajoe',
  'pyrojoe',
  'blazojoe',
  'aquajoe',
  'hydrojoe',
  'aerojoe',
  'galejoe',
  'voltajoe',
  'thundajoe',
  'nidojoe',
  'psyjoe',
  'bouldajoe',
  'titanojoe',
  'spectrajoe',
  'magmajoe',
  'frostajoe',
  'dracojoe',
  'omnijoe',
];

async function boot() {
  const loadingScreen = createLoadingScreen();
  // Warm the lazily-imported Pokered music data in parallel with Phase 1 GLBs (non-blocking).
  audio.preloadMusicData?.();

  // Phase 1: Immediate blocking boot — only the 10 GLBs needed by Opening Intro + Title Screen
  const phase1Urls = [
    '/models/trainer.glb',
    '/models/joeball.glb',
    SPECIES.spectrajoe?.modelUrl || '/models/creatures/spectrajoe.glb',
    SPECIES.nidojoe?.modelUrl || '/models/creatures/nidojoe.glb',
    SPECIES.bulbajoe?.modelUrl || '/models/creatures/bulbajoe.glb',
    SPECIES.pyrojoe?.modelUrl || '/models/creatures/pyrojoe.glb',
    SPECIES.aquajoe?.modelUrl || '/models/creatures/aquajoe.glb',
    SPECIES.voltajoe?.modelUrl || '/models/creatures/voltajoe.glb',
    '/models/props/tree_oak.glb',
    '/models/props/tall_grass.glb',
  ];
  const dedupedPhase1Urls = [...new Set(phase1Urls.filter(Boolean))];
  loadingScreen.setProgress(0, dedupedPhase1Urls.length, 'Loading Opening Intro...');

  await preloadAllModels(dedupedPhase1Urls, (loaded, total) => {
    loadingScreen.setProgress(loaded, total, 'Loading Opening Intro...');
  });

  // Preload remaining core 19 story/battle creature GLBs + early-game/core NPCs + world props in Phase 2
  const coreCreatureUrls = CORE_PRELOAD_IDS.map((id) => SPECIES[id]?.modelUrl);
  const earlyNpcBasenames = new Set([
    'mama_joe.glb',
    'prof_copolla.glb',
    'mart_clerk.glb',
    'nurse_joe.glb',
    'trainer_scout.glb',
    'daisy_joe.glb',
    'rival.glb',
    'lass_joe.glb',
  ]);
  const earlyNpcUrls = [...Object.values(NPCS), ...Object.values(TRAINERS)]
    .map((entry) => entry?.modelUrl)
    .filter((url) => url && earlyNpcBasenames.has(url.split('/').pop()));
  const allWorldUrls = [
    ...coreCreatureUrls,
    ...earlyNpcUrls,
    '/models/trainer.glb',
    '/models/joeball.glb',
    '/models/props/tree_oak.glb',
    '/models/props/tree_pine.glb',
    '/models/props/tall_grass.glb',
    '/models/props/rock_prop.glb',
    '/models/props/lab_building.glb',
    '/models/props/joecenter.glb',
    '/models/props/joemart.glb',
    '/models/props/route_sign.glb',
    '/models/props/item_orb.glb',
  ];
  const phase1Set = new Set(dedupedPhase1Urls);
  const remainingWorldUrls = [...new Set(allWorldUrls.filter((u) => u && !phase1Set.has(u)))];

  let worldReady = false;
  let worldReadyPromise = null;
  let isEnteringWorld = false;

  async function ensureWorldReady(label = 'Loading Copolla Region...') {
    if (worldReady) return;
    loadingScreen.show(label);
    try {
      await worldReadyPromise;
    } finally {
      await loadingScreen.hide();
    }
  }

  openingIntro = new OpeningIntro(scene, camera, vfx, uiRoot, {
    onContinue: async () => {
      if (isEnteringWorld) return;
      isEnteringWorld = true;
      try {
        audio.unlock();
        const saved = loadSave();
        if (!saved || (!saved.party?.length && !saved.locationId)) return;
        await ensureWorldReady('Loading Copolla Region...');
        applySaveData(saved);
        applyOptions(state.options, { persist: false });
        overworld.setTrainerPosition(
          state.playerPos?.x ?? PALLET_FLY_X,
          state.playerPos?.z ?? PALLET_FLY_Z,
          state.playerYaw ?? saved.playerYaw ?? Math.PI
        );
        if (saved.locationId && saved.locationId !== 'overworld') {
          enterInterior(saved.locationId, saved.interiorPos || 'default', saved.returnDoorId || null);
        } else {
          enterOverworld();
        }
        hud.setToast(`Welcome back to Copolla, ${state.playerName}!`);
        hud.render(state);
      } finally {
        isEnteringWorld = false;
      }
    },
    onNewGame: async () => {
      if (isEnteringWorld) return;
      isEnteringWorld = true;
      try {
        audio.unlock();
        await ensureWorldReady('Loading Copolla Region...');
        await enterProfIntro();
      } finally {
        isEnteringWorld = false;
      }
    },
    onOptions: () => {
      audio.unlock();
      ensureOptionsUI().then((ui) => ui.open(state.options));
    },
    onReplayIntro: () => {
      audio.unlock();
    },
  });

  hud = new OverworldHUD(uiRoot, {
    onOpenJoedex: () => {
      if (isFieldInputReady()) {
        audio.playSelect();
        input.releaseAll();
        ensureJoedexUI().then((ui) => {
          if (isFieldInputReady()) {
            ui.open(state);
          }
        });
      }
    },
    onOpenBag: () => {
      if (isFieldInputReady()) {
        audio.playSelect();
        input.releaseAll();
        ensureBagUI().then((ui) => {
          if (isFieldInputReady()) {
            ui.open(state);
          }
        });
      }
    },
    onOpenMenu: () => {
      if (isFieldInputReady()) {
        input.releaseAll();
        startMenuUI.open(state);
      }
    },
    onSave: () => {
      if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') saveGame(true);
    },
    onToggleMute: (muted) => audio.setMuted(muted),
    onToggleMusic: (muted) => audio.setMusicMuted?.(muted),
    onInteract: () => {
      // HUD/touch interact button: same gate as the keyboard's world layer.
      if (!isFieldInputReady()) return;
      if (state.mode === 'INTERIOR') interiors?.interact();
      else overworld?.interact();
    },
    onHeal: () => handleInteract({ kind: 'heal' }),
  });

  dialogueUI = new DialogueUI(uiRoot);

  tradeOfferModal = createTradeOfferModal(uiRoot);
    choiceModal = createChoiceModal(uiRoot);
  fossilChoiceModal = createFossilChoiceModal(uiRoot);
  quizModal = createQuizModal(uiRoot);

  startMenuUI = new StartMenuUI(uiRoot, {
    onJoedex: () => {
      input.releaseAll();
      ensureJoedexUI().then((ui) => isFieldInputReady() && ui.open(state, 'joedex'));
    },
    onParty: () => {
      input.releaseAll();
      ensureJoedexUI().then((ui) => isFieldInputReady() && ui.open(state, 'party'));
    },
    onBag: () => {
      input.releaseAll();
      ensureBagUI().then((ui) => isFieldInputReady() && ui.open(state));
    },
    onTownMap: () => {
      input.releaseAll();
      if (hasKeyItem('town_map')) {
        ensureTownMapUI().then((ui) => isFieldInputReady() && ui.open(state, overworld?.getMinimapState?.()));
      } else {
        audio.playDialog?.() ?? audio.playSelect();
        const msg = formatDialogueLines(
          ["You don't have a Town Map yet! Visit {RIVAL}'s sister Daisy Joe in Pallet Town!"],
          { playerName: state.playerName, rivalName: state.rivalName }
        )[0];
        hud.setToast(msg);
        dialogueUI.show({
          speaker: 'Town Map',
          lines: [msg],
        });
      }
    },
    onTrainerCard: () => {
      input.releaseAll();
      ensureJoedexUI().then((ui) => isFieldInputReady() && ui.open(state, 'trainer'));
    },
    onSave: () => {
      saveGame(true);
    },
    onOptions: () => {
      input.releaseAll();
      ensureOptionsUI().then((ui) => isFieldInputReady() && ui.open(state.options));
    },
    onTitleScreen: () => {
      saveGame(false);
      enterOpening();
    },
    onClose: () => {
      if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') hud.render(state);
    },
  });

  applyOptions(state.options, { persist: false });

  await openingIntro.init();

  async function prepareWorld() {
    loadingScreen.setProgress(0, remainingWorldUrls.length, 'Loading Copolla Region...');
    const [
      _worldLoadResult,
      { Overworld, getDoorExitPosition: realGetDoorExitPosition },
      { InteriorManager },
      { MinimapRenderer },
      { BattleScene },
      _battleUIInst,
    ] = await Promise.all([
      preloadAllModels(remainingWorldUrls, (loaded, total) => {
        loadingScreen.setProgress(loaded, total, 'Loading Copolla Region...');
      }),
      import('./world/overworld.js'),
      import('./world/interiors.js'),
      import('./world/minimap.js'),
      import('./battle/battleScene.js'),
      ensureBattleUI(),
    ]);
    getDoorExitPosition = realGetDoorExitPosition;

    overworld = new Overworld(scene, camera, vfx, {
    onStoryFlag: (flag, value = true) => handleWorldStoryFlag(flag, value),
    onTriggerEncounter: (spId, lvl, ref) => startWildEncounter(spId, lvl, ref, { mode: 'wild' }),
    onTrainerSpotted: (trainer) => {
      input.releaseAll();
      audio.playExclamation?.();
      audio.playMusic(getTrainerEncounterTrack(trainer));
    },
    onTriggerTrainerBattle: (trainerData) => startTrainerBattle(trainerData),
    onInteract: (prompt) => handleInteract(prompt),
    onHealAtShrine: () => handleInteract({ kind: 'heal' }),
    onEnterInterior: (door) => {
      testInteractionCounts.door += 1;
      const targetRoom = door?.roomId || door?.doorId;
      if (!targetRoom || state.mode !== 'OVERWORLD' || isOverlayOpen() || isRoomTransitioning || isBattleTransitioning) {
        return;
      }
      input.releaseAll();

      const doorId = door?.doorId || targetRoom;
      let blockedMsg = null;
      let blockedSpeaker = door?.label || 'Locked Door';
      if ((doorId === 'cinnabar_gym' || targetRoom === 'cinnabar_gym') && !hasKeyItem('secret_key')) {
        blockedSpeaker = 'Cinnabar Gym Door';
        blockedMsg = [
          "The Cinnabar Gym doors are sealed tight!",
          "Search the ruined Copollamon Mansion on Cinnabar Island to find the SECRET KEY!",
        ];
      } else if ((doorId === 'viridian_gym' || targetRoom === 'viridian_gym') && badgeCount() < 7) {
        blockedSpeaker = 'Viridian Gym Door';
        blockedMsg = [
          `Viridian Gym is locked! Earn at least 7 Copolla Gym Badges before challenging the final Gym Leader! (Current: ${badgeCount()}/8)`,
        ];
      } else if ((doorId === 'ss_anne' || targetRoom === 'ss_anne') && state.storyFlags.has('ss_anne_departed')) {
        blockedSpeaker = 'S.S. Anne Pier';
        blockedMsg = ['The S.S. ANNE has already set sail! It will return next year.'];
      } else if ((doorId === 'ss_anne' || targetRoom === 'ss_anne') && !hasKeyItem('ss_ticket')) {
        blockedSpeaker = 'S.S. Anne Ticket Guard';
        blockedMsg = [
          "Hold on! You need an S.S. TICKET to board the S.S. Anne!",
          "Visit Bill Joe at Route 25's Sea Cottage north of Cerulean City!",
        ];
      } else if ((doorId === 'cerulean_cave' || targetRoom === 'cerulean_cave') && !state.hallOfFame) {
        blockedSpeaker = 'Cerulean Cave Guard';
        blockedMsg = [
          'Only Copolla League Champions who have entered the Hall of Fame may enter Cerulean Cave!',
        ];
      } else if (doorId === 'cerulean_trashed_house' && !state.storyFlags.has('bill_helped')) {
        blockedSpeaker = 'Officer Joe';
        blockedMsg = [
          'Hold it! Team Rocket just burgled this house!',
          '(Cross Nugget Bridge north of Cerulean City and help Bill Joe at Route 25 Sea Cottage first!)',
        ];
      } else if ((doorId === 'indigo_league' || targetRoom === 'indigo_league') && badgeCount() < 8) {
        blockedSpeaker = 'Indigo League Gatekeeper';
        blockedMsg = [
          `Halt! You need all 8 Copolla Gym Badges to enter the Indigo League! (Current: ${badgeCount()}/8)`,
        ];
      } else if (
        (doorId === 'saffron_gym' || targetRoom === 'saffron_gym') &&
        !state.storyFlags.has('silph_saved') &&
        !state.defeatedTrainers.has('silph_giovanni')
      ) {
        blockedSpeaker = 'Team Rocket Grunt';
        blockedMsg = [
          'Hey! Saffron Gym is off-limits while Team Rocket occupies Silph Co.!',
          '(Defeat Giovanni at Silph Co. first!)',
        ];
      } else if (doorId === 'pewter_museum' && (state.money ?? 0) < 50) {
        blockedSpeaker = 'Pewter Museum Receptionist';
        blockedMsg = [
          'A ticket for the Pewter Museum of Science costs ₽50. Come back when you have enough!',
        ];
      }

      const nudgeBackFromDoor = () => {
        overworld.doorCooldown = 1.0;
        if (door?.exitX !== undefined && door?.exitZ !== undefined && overworld?.trainerPos) {
          const dist = Math.hypot(overworld.trainerPos.x - door.x, overworld.trainerPos.z - door.z);
          if (dist < 1.1) {
            overworld.setTrainerPosition(door.exitX, door.exitZ, door.exitYaw ?? 0);
          }
        }
      };

      if (blockedMsg) {
        nudgeBackFromDoor();
        audio.playBump?.() ?? audio.playDialog?.();
        dialogueUI.show({
          speaker: blockedSpeaker,
          lines: blockedMsg,
        });
        return;
      }

      if (doorId === 'pewter_museum') {
        nudgeBackFromDoor();
        audio.playSelect?.();
        choiceModal.open({
          title: 'Pewter Museum of Science',
          message: `Admission is ₽50! Would you like to buy a ticket? (Money: ₽${(state.money ?? 0).toLocaleString()})`,
          choices: [
            {
              label: 'Pay ₽50 & Enter',
              onSelect: () => {
                if ((state.money ?? 0) < 50) return;
                state.money -= 50;
                audio.playBuy?.() ?? audio.playSelect?.();
                audio.playDoorEnter?.();
                hud.render(state);
                saveGame(false);
                playRoomFade(() => enterInterior(targetRoom, 'default', 'pewter_museum'), {
                  playSfx: false,
                  nextTrack: getInteriorTrack(targetRoom),
                });
              },
            },
            {
              label: 'Maybe Later',
              onSelect: () => {},
            },
          ],
        });
        return;
      }

      const returnDoorId = door?.doorId || targetRoom;
      audio.playDoorEnter?.();
      playRoomFade(() => enterInterior(targetRoom, 'default', returnDoorId), {
        playSfx: false,
        nextTrack: getInteriorTrack(targetRoom),
      });
    },
    onSurfStateChange: (surfing) => {
      state.surfActive = Boolean(surfing);
      if (state.surfActive) {
        state.bikeActive = false;
      }
      audio.playSplash?.();
      if (state.mode === 'OVERWORLD') {
        audio.playMusic(getOverworldTrack(hud.zoneName));
        hud.render(state);
      }
      saveGame(false);
    },
    onBikeAutoMount: (active) => {
      state.bikeActive = Boolean(active);
      audio.playMusic?.(getOverworldTrack(hud.zoneName));
      hud.setToast('Entered Cycling Road — mounted Bicycle!');
      hud.render(state);
    },
    onNoStarterBlocked: () => {
      if (state.mode !== 'OVERWORLD' || dialogueUI.isOpen || isOverlayOpen() || isRoomTransitioning) return;
      input.releaseAll();
      audio.playExclamation?.() ?? audio.playAlert?.() ?? audio.playDialog?.() ?? audio.playSelect?.();
      audio.playMusic('meetProfOak');
      overworld.playPalletOakRescueCutscene({
        showDialogue: (opts) => dialogueUI.show(opts),
        onEnterLab: () => {
          audio.playDoorEnter?.();
          playRoomFade(
            () => {
              enterInterior('prof_lab', 'default', 'prof_lab');
              interiors
                ?.playLabOakArrival?.({
                  showDialogue: (opts) => dialogueUI.show(opts),
                  playerName: state.playerName,
                  rivalName: state.rivalName,
                })
                ?.then?.(() => {
                  ensureStateSet('storyFlags').add('oak_lab_escort_done');
                  syncOverworldState();
                  syncInteriorsState();
                  saveGame(false);
                });
            },
            { playSfx: false, nextTrack: getInteriorTrack('prof_lab') }
          );
        },
      });
    },
    onPewterGuideBlocked: () => {
      if (state.mode !== 'OVERWORLD' || dialogueUI.isOpen || isOverlayOpen() || isRoomTransitioning) return;
      input.releaseAll();
      audio.playMusic('museumGuy');
      Promise.resolve(
        overworld.playPewterGuideEscortCutscene?.({
          showDialogue: (opts) => dialogueUI.show(opts),
        })
      ).finally(() => {
        if (state.mode === 'OVERWORLD') {
          audio.playMusic(getOverworldTrack(hud.zoneName));
        }
      });
    },
    getLeadLevel: () => {
      const lead = state.party.find((c) => c && c.hp > 0) || state.party[0];
      return lead?.level ?? 1;
    },
    onRepelStep: (remaining) => {
      state.repelSteps = Math.max(0, Math.floor(remaining || 0));
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
    onRepelWoreOff: () => {
      state.repelSteps = 0;
      hud.setToast("Repel's effect wore off!");
      saveGame(false);
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
    onShrineProximity: (near) => {
      hud.nearShrine = near;
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
    onInteractionPrompt: (promptObj) => {
      hud.interactionPrompt = promptObj;
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
    onZoneChange: (zone) => {
      hud.zoneName = zone;
      recordVisitedLandmark(zone);
      if (state.mode === 'OVERWORLD') {
        audio.playMusic(getOverworldTrack(zone));
        hud.render(state);
      }
    },
    onPlayerStep: () => {
      state.stepCount = (state.stepCount ?? 0) + 1;

      if (state.daycare) {
        const dcCreature = state.daycare.creature || (state.daycare.speciesId ? state.daycare : null);
        if (dcCreature) {
          state.daycare.stepsWalked = (state.daycare.stepsWalked ?? 0) + 1;
          const xpRes = awardCreatureXp(dcCreature, 1);
          if (xpRes?.levelsGained > 0) {
            state.daycare.levelsGained = (state.daycare.levelsGained ?? 0) + xpRes.levelsGained;
          }
          if (Array.isArray(xpRes?.pendingMoves) && xpRes.pendingMoves.length > 0) {
            if (!Array.isArray(dcCreature.moves)) dcCreature.moves = [];
            for (const mv of xpRes.pendingMoves) {
              if (!mv || dcCreature.moves.some((m) => m.id === mv.id)) continue;
              const learned = { ...mv, pp: mv.maxPp ?? mv.pp ?? 15 };
              if (dcCreature.moves.length < 4) {
                dcCreature.moves.push(learned);
              } else {
                // Gen 1 Daycare rule: drop oldest move slot and append new move
                dcCreature.moves.shift();
                dcCreature.moves.push(learned);
              }
            }
          }
        }
      }

      if (state.stepCount % 20 === 0) {
        saveGame(false);
      }
    },
    onPoisonStep: () => handlePoisonStep(),
    onCyclingRoadBlocked: () => {
      if (state.mode !== 'OVERWORLD') return;
      hud.setToast('You need a Bicycle to ride on Cycling Road!');
    },
    onNearbyCreature: (label) => {
      if (hud.nearbyLabel !== label) {
        hud.nearbyLabel = label;
        if (state.mode === 'OVERWORLD') hud.render(state);
      }
    },
  });

  interiors = new InteriorManager(scene, camera, vfx, {
    onStoryFlag: (flag, value = true) => handleWorldStoryFlag(flag, value),
    onToast: (msg) => hud?.setToast(msg),
    onPoisonStep: () => handlePoisonStep(),
    onSafariStep: () => handleSafariStep(),
    onInteract: (prompt) => handleInteract(prompt),
    onInteractionPrompt: (promptObj) => {
      hud.interactionPrompt = promptObj;
      if (state.mode === 'INTERIOR') hud.render(state);
    },
    onZoneChange: (label) => {
      hud.zoneName = label;
      if (state.mode === 'INTERIOR') hud.render(state);
    },
    onTriggerEncounter: (spId, lvl, ref, zone) => {
      if (state.mode !== 'INTERIOR' || isOverlayOpen() || isBattleTransitioning || isRoomTransitioning) {
        return;
      }
      const dZone = zone || getDungeonEncounterZone(state.locationId || interiors?.activeRoomId);
      startWildEncounter(spId, lvl, ref, { mode: 'wild', biome: dZone?.biome || 'cave' });
    },
    onRequestWarp: ({ toRoom, spawnKey }) => {
      if (state.mode !== 'INTERIOR' || isOverlayOpen() || isRoomTransitioning || isBattleTransitioning) {
        return;
      }
      input.releaseAll();
      const isStairs =
        (state.locationId === 'bedroom_2f' && toRoom === 'house_1f') ||
        (state.locationId === 'house_1f' && toRoom === 'bedroom_2f') ||
        String(spawnKey || '').toLowerCase().includes('stair');
      if (isStairs) {
        audio.playStairs?.();
      } else {
        audio.playWarp?.() ?? audio.playDoorEnter?.();
      }
      playRoomFade(() => enterInterior(toRoom, spawnKey || 'default'), {
        playSfx: false,
        nextTrack: getInteriorTrack(toRoom),
      });
    },
    onExitToOverworld: (fromRoomId) => {
      if (state.mode !== 'INTERIOR' || isOverlayOpen() || isRoomTransitioning || isBattleTransitioning) {
        return;
      }
      input.releaseAll();
      const exitPos = overworld?.getDoorExitPosition?.(fromRoomId) || getDoorExitPosition(fromRoomId);
      const exitZone =
        overworld?._computeZoneLabel?.(overworld?._getZoneAt?.(exitPos.x, exitPos.z)) ||
        overworld?.currentZoneName ||
        'Pallet Town';
      audio.playDoorEnter?.();
      playRoomFade(() => {
        overworld.setTrainerPosition(exitPos.x, exitPos.z, exitPos.yaw ?? 0);
        enterOverworld();
        saveGame(false);
        if (
          (fromRoomId === 'ss_anne' || fromRoomId === 'vermilion_dock') &&
          state.storyFlags.has('got_hm01_cut') &&
          !state.storyFlags.has('ss_anne_departed')
        ) {
          setTimeout(() => {
            overworld
              .playSSAnneDepartureCutscene({
                showDialogue: (opts) => dialogueUI.show(opts),
              })
              ?.then(() => {
                state.storyFlags.add('ss_anne_departed');
                syncOverworldState();
                saveGame(false);
              });
          }, 160);
        }
      }, { playSfx: false, nextTrack: getOverworldTrack(exitZone) });
    },
    onLabNeedStarter: () => {
      if (state.mode !== 'INTERIOR' || dialogueUI.isOpen || isOverlayOpen()) return;
      input.releaseAll();
      audio.playDialog?.() ?? audio.playSelect?.();
      dialogueUI.show({
        speaker: 'Prof. Joe',
        lines: [
          `Hold on, ${state.playerName}! Choose one of the 3 Joeballs on the lab table before heading outside!`,
        ],
      });
    },
    onLabRivalChallenge: () => {
      if (state.mode !== 'INTERIOR' || state.labRivalDone || state.defeatedTrainers.has('rival_lab')) {
        return;
      }
      if (dialogueUI.isOpen || isOverlayOpen() || isBattleTransitioning || isRoomTransitioning) return;
      interiors.playLabRivalApproach({
        onStartBattle: () => startTrainerBattle(TRAINERS.rival_lab),
      });
    },
    onTrainerSpotted: (trainer) => {
      input.releaseAll();
      audio.playExclamation?.();
      audio.playMusic(getTrainerEncounterTrack(trainer));
    },
    onTriggerTrainerBattle: (trainerData) => {
      if (state.mode !== 'INTERIOR' || isOverlayOpen() || isBattleTransitioning || isRoomTransitioning) {
        return;
      }
      startTrainerBattle(trainerData);
    },
  });

    battle = new BattleScene(scene, camera, vfx, {
      hasKeyItem: (id) => hasKeyItem(id),
      consumeJoeball: (ballId = 'joeball') => {
        const count = state.bag?.[ballId] ?? 0;
        if (count <= 0) return false;
        state.bag[ballId] = count - 1;
        return true;
      },
      consumeItem: (itemId) => {
        const count = state.bag?.[itemId] ?? 0;
        if (count <= 0) return false;
        state.bag[itemId] = count - 1;
        return true;
      },
      onBattleEnd: (res) => handleBattleEnd(res),
    });

    minimap = new MinimapRenderer(hud.getMinimapCanvas());

    overworld.setActive(false);
    interiors.setActive(false);
    battle.setActive(false);

    loadingScreen.setProgress(remainingWorldUrls.length, remainingWorldUrls.length, 'Building Copolla Region stages...');
    await Promise.all([
      overworld.init(),
      interiors.init(),
    ]);

    applyOptions(state.options, { persist: false });

    const isOverworldActive = state.mode === 'OVERWORLD';
    const isInteriorActive = state.mode === 'INTERIOR';
    const isBattleActive = state.mode === 'BATTLE' || state.mode === 'TRAINER_BATTLE';
    overworld.setActive(isOverworldActive);
    interiors.setActive(isInteriorActive);
    battle.setActive(isBattleActive);

    try {
      overworld.group.visible = true;
      try {
        renderer.compile(scene, camera);
      } finally {
        if (state.mode !== 'OVERWORLD') {
          overworld.group.visible = false;
        }
      }

      interiors.group.visible = true;
      const prevRoomVis = [];
      try {
        for (const rId of ['bedroom_2f', 'prof_lab']) {
          const rm = interiors.ensureRoomBuilt?.(rId) || interiors.rooms?.get?.(rId);
          if (rm?.group) {
            prevRoomVis.push([rm.group, rm.group.visible]);
            rm.group.visible = true;
          }
        }
        renderer.compile(scene, camera);
      } finally {
        for (const [grp, wasVis] of prevRoomVis) grp.visible = wasVis;
        if (state.mode !== 'INTERIOR') {
          interiors.group.visible = false;
        }
      }

      vfx?.prewarm?.(renderer, camera);
      battle?.prewarm?.(renderer, camera);
    } catch (err) {
      console.warn('Prewarm skipped:', err);
    } finally {
      overworld.setActive(state.mode === 'OVERWORLD');
      interiors.setActive(state.mode === 'INTERIOR');
      battle.setActive(state.mode === 'BATTLE' || state.mode === 'TRAINER_BATTLE');
      if (state.mode === 'OPENING') {
        overworld.group.visible = false;
        interiors.group.visible = false;
      }
    }

    worldReady = true;
  }

  worldReadyPromise = prepareWorld();

  if (typeof window !== 'undefined' && IS_TEST_MODE) {
    window.__copollaVfxTest = {
      async startShowcaseBattle(playerSpeciesId = 'blazojoe', wildSpeciesId = 'aquajoe', biome = 'meadow') {
        if (!battle || !battleUI) return null;
        isBattleTransitioning = false;
        isRoomTransitioning = false;
        hmFieldBusy = false;
        fishingBusy = false;
        clearBattleTransition();
        closeAllModals();
        dialogueUI?.close?.();
        openingIntro?.hide?.();
        profIntro?.hide?.();
        starterUI?.hide?.();
        starterUI?.closeLabBallPreview?.();
        input.releaseAll();
        overworld?.setActive?.(false);
        interiors?.setActive?.(false);
        hud?.setDarkCaveMode?.(false);
        hud?.hide?.();

        if (!Array.isArray(state.party) || state.party.length === 0) {
          state.party = [createCreatureInstance(playerSpeciesId, 36)];
        } else if (state.party[0]?.speciesId !== playerSpeciesId || state.party[0].hp <= 0) {
          state.party[0] = createCreatureInstance(playerSpeciesId, 36);
        }
        state.bag = {
          ...(state.bag || {}),
          joeball: Math.max(10, state.bag?.joeball || 0),
          ultra_joeball: Math.max(10, state.bag?.ultra_joeball || 0),
          master_joeball: Math.max(1, state.bag?.master_joeball || 0),
        };

        const isLegendary = Boolean(SPECIES[wildSpeciesId]?.isLegendary);
        const mode = isLegendary ? 'legendary' : 'wild';
        state.mode = 'BATTLE';
        state.activeWildRef = null;
        state.activeBattleMeta = { mode, trainer: null, isLegendary, staticId: null };
        applyOverworldSceneAtmosphere();
        setCameraFov(38);
        setSunShadowBounds(22);

        await battle.startBattle({
          mode,
          party: state.party,
          wildSpeciesId,
          wildLevel: 36,
          biome,
          options: state.options,
          playerName: state.playerName,
          rivalName: state.rivalName,
          joedexCaught: state.joedexCaught,
          badges: state.badges,
          badgeCount: badgeCount(),
          skipIntro: true,
          onStateUpdate: (bState) => {
            battleUI?.show(bState, state.party, state.bag);
          },
        });
        return this.getInfo();
      },

      async triggerMove(moveObj, isPlayerAttack = true) {
        if (!battle || !battle.active) return null;
        const move =
          typeof moveObj === 'string'
            ? {
                id: moveObj.toLowerCase().replace(/\s+/g, '_'),
                name: moveObj,
                type: 'Normal',
                power: 60,
                accuracy: 100,
                category: 'special',
                vfx: 'Normal',
              }
            : {
                id: 'showcase_move',
                name: 'Showcase Attack',
                type: 'Fire',
                power: 75,
                accuracy: 100,
                category: 'special',
                vfx: moveObj?.vfx || moveObj?.type || 'Fire',
                ...(moveObj || {}),
              };

        const atk = isPlayerAttack ? battle.playerCreature : battle.wildCreature;
        const def = isPlayerAttack ? battle.wildCreature : battle.playerCreature;
        const atkModel = isPlayerAttack ? battle.playerModel : battle.wildModel;
        const defModel = isPlayerAttack ? battle.wildModel : battle.playerModel;
        if (!atk || !def || !atkModel || !defModel) return null;
        if (atk.hp <= 0) atk.hp = atk.maxHp;
        if (def.hp <= 0) def.hp = def.maxHp;

        if (battle.busy) {
          const fromPos = atkModel.root.position.clone().add(new THREE.Vector3(0, 0.75, 0));
          const toPos = defModel.root.position.clone().add(new THREE.Vector3(0, 0.75, 0));
          const animOff = battle.options?.battleAnims === false;
          if (move.category === 'status' || !move.power) {
            const kind = move.selfHeal
              ? 'heal'
              : move.screen || (move.focusEnergy ? 'focusEnergy' : null) || (move.leechSeed ? 'leechSeed' : null) || (move.confuseChance ? 'confuse' : null) || (move.statBoost ? 'statUp' : null) || (move.targetStatDrop ? 'statDown' : 'statusInflict');
            battle.battleVfx?.playStatusMove(kind, fromPos, toPos, {
              style: move.vfx || move.type || 'Status',
              move,
              animOff,
            });
          } else {
            battle.battleVfx?.playMoveWindup(move, fromPos, toPos, { animOff });
            const travelMs = Number(battle.battleVfx?.playMoveTravel(move, fromPos, toPos, { animOff })) || 260;
            await new Promise((r) => setTimeout(r, Math.max(80, Math.min(1800, travelMs))));
            battle.battleVfx?.playMoveImpact(move, toPos, {
              eff: 1,
              crit: false,
              hitIndex: 0,
              totalHits: 1,
              isOhko: Boolean(move.ohko),
              isExplode: Boolean(move.explode),
              animOff,
            });
          }
          battle._emitUI(`Triggered ${move.name}`);
          return this.getInfo();
        }

        battle.busy = true;
        try {
          const atkVol = isPlayerAttack ? battle.playerVolatiles : battle.enemyVolatiles;
          const isContinuation = Boolean(atkVol?.chargingMove && atkVol.chargingMove.id === move.id);
          await battle._performAttack(atk, def, atkModel, defModel, move, isPlayerAttack, isContinuation);
        } finally {
          if (battle.active) {
            battle._setHeroCamera();
            battle.busy = false;
            battle._emitUI(`What will ${getDisplayName(battle.playerCreature)} do?`);
          }
        }
        return this.getInfo();
      },

      setStatus(side, status) {
        if (!battle) return null;
        const target = side === 'enemy' || side === 'wild' ? battle.wildCreature : battle.playerCreature;
        if (!target) return null;
        target.status = status || null;
        target.statusTurns = status === 'sleep' ? 3 : 0;
        this.syncPersistent();
        battle._emitUI(battleUI?.lastState?.log || `Set ${side} status: ${status || 'none'}`);
        return this.getInfo();
      },

      setVolatile(side, key, val) {
        if (!battle || !key) return null;
        const vol = side === 'enemy' || side === 'wild' ? battle.enemyVolatiles : battle.playerVolatiles;
        if (!vol) return null;
        vol[key] = val;
        this.syncPersistent();
        battle._emitUI(battleUI?.lastState?.log || `Set ${side}.${key} = ${val}`);
        return this.getInfo();
      },

      syncPersistent() {
        if (!battle) return;
        battle._syncPersistentEffects?.();
      },

      async throwBall(ballId = 'ultra_joeball') {
        if (!battle || !battle.active) return null;
        state.bag = state.bag || {};
        state.bag[ballId] = Math.max(1, state.bag[ballId] || 0);
        await battle.throwJoeball(ballId);
        return this.getInfo();
      },

      getInfo() {
        return {
          mode: state.mode,
          battleActive: Boolean(battle?.active),
          busy: Boolean(battle?.busy),
          turnCount: battle?.turnCount ?? 0,
          hasBloomComposer: false,
          player: battle?.playerCreature
            ? {
                speciesId: battle.playerCreature.speciesId,
                name: getDisplayName(battle.playerCreature),
                hp: battle.playerCreature.hp,
                maxHp: battle.playerCreature.maxHp,
                status: battle.playerCreature.status || null,
              }
            : null,
          enemy: battle?.wildCreature
            ? {
                speciesId: battle.wildCreature.speciesId,
                name: getDisplayName(battle.wildCreature),
                hp: battle.wildCreature.hp,
                maxHp: battle.wildCreature.maxHp,
                status: battle.wildCreature.status || null,
              }
            : null,
          playerVolatiles: battle?.playerVolatiles ? { ...battle.playerVolatiles } : null,
          enemyVolatiles: battle?.enemyVolatiles ? { ...battle.enemyVolatiles } : null,
        };
      },
    };
  }

  if (typeof window !== 'undefined' && IS_TEST_MODE) {
    window.__COPOLLA_EVENTS_TEST__ = {
      getState: () => ({
        mode: state.mode,
        locationId: state.locationId,
        hasStarter: state.hasStarter,
        labRivalDone: state.labRivalDone,
        storyFlags: Array.from(state.storyFlags || []),
        defeatedTrainers: Array.from(state.defeatedTrainers || []),
        keyItems: Array.from(state.keyItems || []),
        overworldCutscene: Boolean(overworld?.cutscene?.isActive),
        interiorCutscene: Boolean(interiors?.cutscene?.isActive),
        dialogueOpen: Boolean(dialogueUI?.isOpen),
        trainerPos: overworld?.trainerPos
          ? { x: overworld.trainerPos.x, y: overworld.trainerPos.y, z: overworld.trainerPos.z }
          : null,
        interiorTrainerPos: interiors?.trainerPos
          ? { x: interiors.trainerPos.x, y: interiors.trainerPos.y, z: interiors.trainerPos.z }
          : null,
      }),
      closeUI: () => {
        openingIntro?.hide?.();
        profIntro?.hide?.();
        starterUI?.hide?.();
        dialogueUI?.close?.();
        closeAllModals();
      },
      advanceDialogue: () => {
        let guard = 0;
        while (dialogueUI?.isOpen && guard++ < 12) {
          dialogueUI.advance?.();
        }
      },
      enterOverworldAt: (x, z, yaw = Math.PI) => {
        const apply = () => {
          openingIntro?.hide?.();
          profIntro?.hide?.();
          starterUI?.hide?.();
          dialogueUI?.close?.();
          overworld.setTrainerPosition(x, z, yaw);
          enterOverworld();
          syncOverworldState();
          hud.render(state);
        };
        if (worldReady) {
          apply();
          return;
        }
        return ensureWorldReady('Loading Copolla Region...').then(apply);
      },
      enterInteriorRoom: (roomId, spawnKey = 'default', returnDoorId = null) => {
        const apply = () => {
          openingIntro?.hide?.();
          profIntro?.hide?.();
          starterUI?.hide?.();
          dialogueUI?.close?.();
          enterInterior(roomId, spawnKey, returnDoorId || roomId);
          syncInteriorsState();
          hud.render(state);
        };
        if (worldReady) {
          apply();
          return;
        }
        return ensureWorldReady('Loading Copolla Region...').then(apply);
      },
      triggerPalletOakRescue: () => {
        state.hasStarter = false;
        state.labRivalDone = false;
        state.party = [];
        syncOverworldState();
        syncInteriorsState();
        return overworld.playPalletOakRescueCutscene({
          showDialogue: (opts) => dialogueUI.show(opts),
          onEnterLab: () => enterInterior('prof_lab', 'default', 'prof_lab'),
        });
      },
      triggerLabStarterPick: (starterId = 'pyrojoe') => {
        const picked = SPECIES[starterId] ? starterId : 'pyrojoe';
        if (state.party.length === 0) {
          addCreatureToCollection(state, createCreatureInstance(picked, 5));
        }
        state.starterId = picked;
        state.rivalStarterId = getCounterStarter(picked);
        state.hasStarter = true;
        state.labRivalDone = false;
        syncInteriorsState();
        syncOverworldState();
        return interiors.playLabStarterRivalPick(state.rivalStarterId, {
          showDialogue: (opts) => dialogueUI.show(opts),
          playerName: state.playerName,
          rivalName: state.rivalName,
        });
      },
      triggerLabRivalExit: () => {
        state.labRivalDone = true;
        state.defeatedTrainers.add('rival_lab');
        interiors.markTrainerDeparting('rival_lab');
        return interiors.playLabRivalExit();
      },
      triggerLabParcelScene: () => {
        state.hasStarter = true;
        state.labRivalDone = true;
        state.storyFlags.add('got_oaks_parcel');
        state.storyFlags.add('delivered_oaks_parcel');
        syncInteriorsState();
        syncOverworldState();
        return interiors.playLabParcelRivalScene({
          showDialogue: (opts) => dialogueUI.show(opts),
          playerName: state.playerName,
          rivalName: state.rivalName,
        });
      },
      triggerOverworldTrainerDepart: (trainerId = 'rival_r22') => {
        state.defeatedTrainers.add(trainerId);
        overworld.markTrainerDefeated(trainerId, { deferDeparture: true });
        return overworld.playTrainerDeparture(trainerId);
      },
      triggerIndoorTrainerDepart: (trainerId = 'silph_giovanni') => {
        state.defeatedTrainers.add(trainerId);
        interiors.markTrainerDeparting(trainerId);
        return interiors.playIndoorTrainerDeparture(trainerId);
      },
      triggerBillTransform: () => {
        state.storyFlags.delete('bill_helped');
        syncInteriorsState();
        return interiors.playBillTransformation({
          showDialogue: (opts) => dialogueUI.show(opts),
          playerName: state.playerName,
          onAward: () => {
            state.storyFlags.add('bill_helped');
            addKeyItem('ss_ticket');
            syncOverworldState();
            syncInteriorsState();
          },
        });
      },
      triggerSSAnneDeparture: () => {
        state.storyFlags.delete('ss_anne_departed');
        state.storyFlags.add('got_hm01_cut');
        syncOverworldState();
        return overworld
          .playSSAnneDepartureCutscene({
            showDialogue: (opts) => dialogueUI.show(opts),
          })
          ?.then(() => {
            state.storyFlags.add('ss_anne_departed');
            syncOverworldState();
          });
      },
      triggerFujiRescue: () => {
        state.storyFlags.add('fuji_saved');
        state.storyFlags.add('has_poke_flute');
        addKeyItem('poke_flute');
        syncInteriorsState();
        syncOverworldState();
        enterInterior('fuji_house', 'default', 'fuji_house');
        syncInteriorsState();
      },
      triggerSaffronGuardStepAside: () => {
        state.storyFlags.add('saffron_unlocked');
        overworld._refreshWorldGates?.();
        return overworld.playStoryNpcStepAside('saffron_thirsty_guard');
      },
      triggerChampionOak: () => {
        openingIntro?.hide?.();
        profIntro?.hide?.();
        starterUI?.hide?.();
        dialogueUI?.close?.();
        enterInterior('champions_room', { tx: 4, ty: 3, yaw: Math.PI }, 'indigo_league');
        return interiors.playChampionOakEntrance({
          showDialogue: (opts) => dialogueUI.show(opts),
          playerName: state.playerName,
          rivalName: state.rivalName,
          onEnterHallOfFame: () => {},
        });
      },
      resetLabBeforeOak: () => {
        state.hasStarter = false;
        state.labRivalDone = false;
        state.party = [];
        state.storyFlags.delete('oak_lab_escort_done');
        syncOverworldState();
        syncInteriorsState();
      },
      triggerLabOakArrival: () => {
        openingIntro?.hide?.();
        profIntro?.hide?.();
        starterUI?.hide?.();
        dialogueUI?.close?.();
        state.hasStarter = false;
        state.labRivalDone = false;
        state.party = [];
        state.storyFlags.delete('oak_lab_escort_done');
        enterInterior('prof_lab', 'default', 'prof_lab');
        return interiors
          .playLabOakArrival({
            showDialogue: (opts) => dialogueUI.show(opts),
            playerName: state.playerName,
            rivalName: state.rivalName,
          })
          ?.then?.(() => {
            ensureStateSet('storyFlags').add('oak_lab_escort_done');
            syncOverworldState();
            syncInteriorsState();
          });
      },
      triggerViridianMartParcel: () => {
        openingIntro?.hide?.();
        profIntro?.hide?.();
        starterUI?.hide?.();
        dialogueUI?.close?.();
        state.hasStarter = true;
        state.storyFlags.delete('got_oaks_parcel');
        state.storyFlags.delete('delivered_oaks_parcel');
        enterInterior('joe_mart', 'default', 'joe_mart');
        return null;
      },
      triggerPewterGuideEscort: () => {
        if (state.badges instanceof Set) {
          state.badges.delete('boulder_badge');
        } else if (Array.isArray(state.badges)) {
          state.badges = state.badges.filter((b) => b !== 'boulder_badge');
        }
        overworld.badges?.delete?.('boulder_badge');
        const guide = overworld?.storyEntities?.find((s) => s.data?.id === 'pewter_guide');
        const gx = guide ? guide.origX : -132;
        const gz = guide ? guide.origZ : -151;
        overworld.setTrainerPosition(gx - 1.2, gz, -Math.PI * 0.5);
        enterOverworld();
        syncOverworldState();
        audio.playMusic('museumGuy');
        return Promise.resolve(
          overworld.playPewterGuideEscortCutscene({
            showDialogue: (opts) => dialogueUI.show(opts),
          })
        ).finally(() => {
          if (state.mode === 'OVERWORLD') {
            audio.playMusic(getOverworldTrack(hud.zoneName));
          }
        });
      },
      triggerMtMoonFossilScene: (choice = 'helix') => {
        state.storyFlags.delete('mtmoon_fossil_taken');
        state.defeatedTrainers.delete('super_nerd_moon');
        enterInterior('mt_moon_b2f', 'default', 'mt_moon');
        syncInteriorsState();
        state.storyFlags.add('mtmoon_fossil_taken');
        return interiors.playMtMoonFossilTakeScene(choice, {
          showDialogue: (opts) => dialogueUI.show(opts),
        });
      },
      triggerCornerPosterGruntDepart: () => {
        state.defeatedTrainers.add('corner_poster_grunt');
        interiors.markTrainerDeparting('corner_poster_grunt');
        return interiors.playIndoorTrainerDeparture('corner_poster_grunt');
      },
      triggerTowerRocketDepart: () => {
        state.defeatedTrainers.add('tower_rocket');
        interiors.markTrainerDeparting('tower_rocket');
        return interiors.playIndoorTrainerDeparture('tower_rocket');
      },
      triggerNuggetRocketDepart: () => {
        state.defeatedTrainers.add('nugget_bridge_rocket');
        overworld.markTrainerDefeated('nugget_bridge_rocket', { deferDeparture: true });
        return overworld.playTrainerDeparture('nugget_bridge_rocket');
      },
      setBillHelped: (val = true) => {
        if (val) state.storyFlags.add('bill_helped');
        else state.storyFlags.delete('bill_helped');
        syncOverworldState();
        syncInteriorsState();
      },
      triggerCeruleanBurglarDepart: () => {
        state.storyFlags.add('bill_helped');
        state.defeatedTrainers.add('cerulean_burglar_rocket');
        syncOverworldState();
        overworld.markTrainerDefeated('cerulean_burglar_rocket', { deferDeparture: true });
        return overworld.playTrainerDeparture('cerulean_burglar_rocket');
      },
      triggerFujiTowerInteract: () => {
        state.storyFlags.delete('fuji_saved');
        state.storyFlags.delete('has_poke_flute');
        enterInterior('pokemon_tower_7f', 'default', 'pokemon_tower');
        syncInteriorsState();
        const fuji = interiors?.rooms?.get?.('pokemon_tower_7f')?.entities?.find((e) => e.id === 'mr_fuji_joe');
        handleInteract({
          kind: 'story_npc',
          id: 'mr_fuji_joe',
          storyNpc: fuji?.storyNpc || fuji?.npc || STORY_NPCS.find((s) => s.id === 'mr_fuji_joe'),
        });
      },
      isTrainerOffScreen: (trainerId, margin = 0.1) => {
        const t = overworld?.trainerEntities?.find((e) => e.data?.id === trainerId);
        if (!t || !overworld?.camera) return true;
        const p = new THREE.Vector3(t.x, t.y ?? 0, t.z).project(overworld.camera);
        return Math.abs(p.x) > 1 + margin || Math.abs(p.y) > 1 + margin || p.z > 1 || p.z < -1;
      },
      inspectOverworldEntities: () => ({
        ssAnneVisible: Boolean(overworld?.ssAnneGroup?.visible),
        ssAnneActiveObstacle: Boolean(overworld?.ssAnneObstacle?.isActive?.()),
        tempActors: overworld?.cutscene?._tempActors?.length ?? 0,
        rivals: (overworld?.trainerEntities || [])
          .filter(
            (t) =>
              t.data?.id?.startsWith('rival_') ||
              ['nugget_bridge_rocket', 'cerulean_burglar_rocket'].includes(t.data?.id)
          )
          .map((t) => ({
            id: t.data.id,
            visible: Boolean(t.inst?.root?.visible),
            defeated: Boolean(t.defeated),
            departed: Boolean(t.departed),
            departing: Boolean(t.departing),
            obstacleActive: Boolean(t.obstacleRef?.isActive?.()),
            x: t.x,
            z: t.z,
          })),
        storyBlockers: (overworld?.storyEntities || [])
          .filter((s) => s.data?.unlockedOffset)
          .map((s) => ({
            id: s.data.id,
            x: s.x,
            z: s.z,
            origX: s.origX,
            origZ: s.origZ,
            steppedAside: Boolean(s.steppedAside),
          })),
        duplicateOutdoorStory: (overworld?.storyEntities || [])
          .filter((s) => ['bill_joe', 'mtmoon_fossils', 'celadon_eevee'].includes(s.data?.id))
          .map((s) => s.data.id),
        duplicateOutdoorTrainers: (overworld?.trainerEntities || [])
          .filter((t) => ['super_nerd_moon', 'corner_poster_grunt', 'tower_rocket'].includes(t.data?.id))
          .map((t) => t.data.id),
      }),
      inspectRoomEntities: (roomId = interiors?.activeRoomId) => {
        if (!roomId) return null;
        const room = interiors?.ensureRoomBuilt?.(roomId) || interiors?.rooms?.get?.(roomId);
        if (!room) return null;
        return {
          roomId,
          tempActors: interiors?.cutscene?._tempActors?.length ?? 0,
          helixVisible: room.mtMoonHelixMesh ? Boolean(room.mtMoonHelixMesh.visible) : null,
          domeVisible: room.mtMoonDomeMesh ? Boolean(room.mtMoonDomeMesh.visible) : null,
          entities: room.entities.map((e) => ({
            id: e.id,
            kind: e.kind,
            visible: Boolean(e.inst ? e.inst.root.visible : e.mesh ? e.mesh.visible : true),
            defeated: Boolean(e.defeated),
            departed: Boolean(e.departed),
            obstacleActive: e.obstacleRef?.checkVisible ? Boolean(e.obstacleRef.checkVisible()) : true,
            x: e.x,
            z: e.z,
          })),
        };
      },
    };
  }

  const searchParams = new URLSearchParams(window.location.search);
  const inspectSection = searchParams.get('inspect') || searchParams.get('section');
  const INSPECT_COORDS = {
    pallet_town: { x: -153.3, z: 87.5, yaw: Math.PI },
    route_1: { x: -153.3, z: 56.0, yaw: Math.PI },
    viridian_city: { x: -151.9, z: 5.0, yaw: Math.PI },
    viridian_forest_n: { x: -163.1, z: -111.3, yaw: 0 },
    pewter_city: { x: -158.9, z: -150.5, yaw: Math.PI },
    mt_moon: { x: -30.1, z: -181.3, yaw: Math.PI },
    cerulean_city: { x: 97.3, z: -175.0, yaw: Math.PI },
    vermilion_city: { x: 86.1, z: 6.3, yaw: Math.PI },
    saffron_city: { x: 98.7, z: -74.0, yaw: Math.PI },
    celadon_city: { x: -16.1, z: -80.5, yaw: Math.PI },
    lavender_town: { x: 230.3, z: -80.5, yaw: Math.PI },
    fuchsia_city: { x: 13.3, z: 165.9, yaw: Math.PI },
    cinnabar_island: { x: -151.9, z: 244.3, yaw: Math.PI },
    town_map: { x: -153.3, z: 87.5, yaw: Math.PI },
  };
  if (inspectSection && inspectSection.startsWith('interior:')) {
    if (!isEnteringWorld) {
      isEnteringWorld = true;
      try {
        await ensureWorldReady('Loading Copolla Region...');
        const roomId = inspectSection.slice('interior:'.length).trim() || 'bedroom_2f';
        state.hasStarter = true;
        addKeyItem('town_map');
        enterInterior(roomId, 'default');
        hud.render(state);
      } finally {
        isEnteringWorld = false;
      }
    }
  } else if (inspectSection && inspectSection.startsWith('world:')) {
    const [wxStr, wzStr] = inspectSection.slice('world:'.length).split(',');
    const wx = Number(wxStr);
    const wz = Number(wzStr);
    if (Number.isFinite(wx) && Number.isFinite(wz) && !isEnteringWorld) {
      isEnteringWorld = true;
      try {
        await ensureWorldReady('Loading Copolla Region...');
        state.hasStarter = true;
        addKeyItem('town_map');
        overworld.setTrainerPosition(wx, wz, Math.PI);
        enterOverworld();
        hud.render(state);
      } finally {
        isEnteringWorld = false;
      }
    }
  } else if (inspectSection && INSPECT_COORDS[inspectSection]) {
    if (!isEnteringWorld) {
      isEnteringWorld = true;
      try {
        await ensureWorldReady('Loading Copolla Region...');
        const target = INSPECT_COORDS[inspectSection];
        state.hasStarter = true;
        addKeyItem('town_map');
        overworld.setTrainerPosition(target.x, target.z, target.yaw);
        enterOverworld();
        hud.render(state);
        if (inspectSection === 'town_map') {
          (await ensureTownMapUI()).open(state, overworld.getMinimapState());
        }
      } finally {
        isEnteringWorld = false;
      }
    }
  } else {
    await loadingScreen.waitForStart();
    await loadingScreen.hide();
    enterOpening();
  }

  worldReadyPromise
    .then(() => {
      setTimeout(() => {
        ensureJoedexUI().catch(() => {});
        ensureBagUI().catch(() => {});
        ensureTownMapUI().catch(() => {});
        ensureOptionsUI().catch(() => {});
      }, 3500);
    })
    .catch(() => {});

  // World keys. The input router (src/engine/input.js) delivers a key here ONLY when no overlay
  // layer is open: every overlay pushes its own layer and handles its own cancel/confirm, so the
  // key that closes a box can never fall through to interact() or a door.
  input.setWorldHandler(onWorldKey);

  initTouchControls(uiRoot);
}

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const pr = Math.min(window.devicePixelRatio || 1, 1.5);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h);
});

const clock = new THREE.Clock();
// Extra simulated time from test-mode step()/fixedStep frames, so `elapsed` keeps advancing
// monotonically with simulated dt. Always 0 in normal play.
let testTimeOffset = 0;

/** All per-frame simulation/update logic (no rendering). */
function tick(dt, elapsed) {
  if (state.mode === 'OPENING') {
    openingIntro?.update(dt, elapsed);
  } else if (state.mode === 'PROF_INTRO') {
    profIntro?.update(dt, elapsed);
  } else if (state.mode === 'STARTER') {
    starterUI?.update(dt, elapsed);
  } else if (state.mode === 'OVERWORLD') {
    state.playTimeSec += dt;
    // Scripted field sequences (Nurse heal, fishing cast, fades) freeze player movement.
    if ((isRoomTransitioning || fishingBusy || isBattleTransitioning) && !overworld?.cutscene?.isActive) {
      input.releaseAll();
    }
    if (overworld?.cutscene?.isActive || !isOverlayOpen()) {
      overworld?.update(dt, elapsed);
      if (minimap && (!minimap.shouldRender || minimap.shouldRender())) {
        minimap.render(overworld?.getMinimapState(), true);
      }
    } else if (joedexUI?.isOpen) {
      joedexUI.update(dt);
    }
  } else if (state.mode === 'INTERIOR') {
    state.playTimeSec += dt;
    if ((isRoomTransitioning || fishingBusy || isBattleTransitioning) && !interiors?.cutscene?.isActive) {
      input.releaseAll();
    }
    if (interiors?.cutscene?.isActive || !isOverlayOpen()) {
      interiors?.update(dt, elapsed);
    } else if (joedexUI?.isOpen) {
      joedexUI.update(dt);
    }
  } else if (state.mode === 'BATTLE') {
    battle?.update(dt);
  } else if (state.mode === 'EVOLUTION') {
    evolutionUI?.update(dt);
  }

  vfx.update(dt);
}

function renderFrame() {
  // Keep directional sun shadow centered on active camera region
  if (state.mode === 'OPENING') {
    sun.position.set(16, 148, 16);
    sun.target.position.set(0, 120, 0);
  } else if (state.mode === 'PROF_INTRO') {
    sun.position.set(14, 186, 14);
    sun.target.position.set(0, 160, 0);
  } else if (state.mode === 'STARTER') {
    sun.position.set(16, 68, 16);
    sun.target.position.set(0, 40, 0);
  } else if (state.mode === 'BATTLE') {
    sun.position.set(16, 114, 16);
    sun.target.position.set(0, 80, 0);
  } else if (state.mode === 'INTERIOR' && interiors?.trainerPos) {
    sun.position.set(interiors.trainerPos.x + 18, interiors.trainerPos.y + 32, interiors.trainerPos.z + 16);
    sun.target.position.copy(interiors.trainerPos);
  } else if (overworld?.trainerPos) {
    sun.position.set(overworld.trainerPos.x + 24, overworld.trainerPos.y + 38, overworld.trainerPos.z + 20);
    sun.target.position.copy(overworld.trainerPos);
  }
  sun.target.updateMatrixWorld();

  renderer.render(scene, camera);
}

function animate() {
  requestAnimationFrame(animate);
  const realDt = clock.getDelta();
  let dt;
  if (IS_FIXED_STEP) {
    // Deterministic loop for e2e runs: one fixed sim step per rendered frame.
    dt = FIXED_STEP_DT;
    testTimeOffset += FIXED_STEP_DT - realDt;
  } else {
    dt = Math.min(0.05, realDt);
  }
  tick(dt, clock.elapsedTime + testTimeOffset);
  renderFrame();
}

if (IS_TEST_MODE && typeof window !== 'undefined') {
  installTestApi();
}

/**
 * Deterministic test API (test mode only): step() advances the simulation synchronously
 * without rendering, so e2e tests don't depend on headless WebGL frame rate.
 */
function installTestApi() {
  const dispatchLog = [];
  input.onDispatch((d) => {
    dispatchLog.push({ target: d.target, code: d.code, actions: d.actions, mode: state.mode });
    if (dispatchLog.length > 500) dispatchLog.shift();
  });
  const vec = (v) => (v ? { x: v.x, y: v.y, z: v.z } : null);
  const promptInfo = (p) => (p ? { kind: p.kind || null, id: p.id || null, label: p.label || null } : null);
  const creatureInfo = (c) =>
    c
      ? {
          speciesId: c.speciesId,
          name: getDisplayName(c),
          level: c.level,
          hp: c.hp,
          maxHp: c.maxHp,
        }
      : null;

  const api = {
    step(frames = 1, dt = FIXED_STEP_DT) {
      const n = Math.max(0, Math.floor(Number(frames) || 0));
      const stepDt = Math.max(0, Number(dt) || FIXED_STEP_DT);
      for (let i = 0; i < n; i++) {
        testTimeOffset += stepDt;
        tick(stepDt, clock.elapsedTime + testTimeOffset);
      }
      return api.getState();
    },
    getMode: () => state.mode,
    isOverlayOpen: () => isOverlayOpen(),
    isFieldInputReady: () => isFieldInputReady(),
    /** Input router introspection: live layers and a log of where each key press was routed. */
    input: {
      layers: () => input.layerNames(),
      log: () => dispatchLog.slice(),
      clearLog: () => {
        dispatchLog.length = 0;
      },
      bindings: () => input.getBindings(),
    },
    /** Counts of field interactions (interact() reaching handleInteract / doors / trainers). */
    interactions: () => ({ ...testInteractionCounts }),
    /**
     * Open an overlay the way its NPC / menu would (for the overlay keyboard matrix). Resolves
     * once it is on screen.
     */
    async openOverlay(name) {
      const lead = (state.party || [])[0] || null;
      switch (name) {
        case 'shop': {
          const inv = POKERED_MART_INVENTORIES.joe_mart || Object.values(POKERED_MART_INVENTORIES)[0];
          (await ensureShopUI()).open(state, inv ? { title: inv.title, itemIds: inv.itemIds } : {});
          break;
        }
        case 'pcBox':
          (await ensurePCBoxUI()).open(state);
          break;
        case 'daycare':
          (await ensureDaycareUI()).open(state);
          break;
        case 'slots':
          (await ensureSlotsUI()).open(state);
          break;
        case 'prizeCorner':
          (await ensurePrizeCornerUI()).open(state, PRIZE_CORNER_CATALOG, 'cashier');
          break;
        case 'nameRater':
          (await ensureNameRaterUI()).open(state);
          break;
        case 'summary':
          if (lead) (await ensureSummaryUI()).open(lead, state);
          break;
        case 'diploma':
          (await ensureDiplomaUI()).open(state);
          break;
        case 'townMap':
          (await ensureTownMapUI()).open(state, overworld?.getMinimapState?.());
          break;
        case 'options':
          (await ensureOptionsUI()).open(state.options);
          break;
        case 'tradeOffer':
          if (lead) {
            tradeOfferModal.open({
              npc: { name: 'Test Trader' },
              offeredCreature: lead,
              partyIdx: 0,
              offer: { wantSpeciesId: lead.speciesId, giveSpeciesId: lead.speciesId, giveNickname: 'TESTJOE', giveLevel: lead.level },
              onConfirm: () => {},
            });
          }
          break;
        case 'fossilChoice':
          fossilChoiceModal.open({
            npc: { name: 'Test Fossils' },
            options: [
              { choice: 'helix', label: 'Helix Fossil' },
              { choice: 'dome', label: 'Dome Fossil' },
            ],
            onChoose: () => {},
          });
          break;
        case 'quiz':
          quizModal.open({ quizIndex: 0, question: 'Test question?', choices: ['Yes', 'No'], onAnswer: () => {} });
          break;
        case 'choice':
          choiceModal.open({
            title: 'Test',
            message: 'Pick one',
            choices: [
              { label: 'First', onSelect: () => {} },
              { label: 'Second', onSelect: () => {} },
            ],
          });
          break;
        default:
          throw new Error(`openOverlay: unknown overlay ${name}`);
      }
      return api.getState();
    },
    getState() {
      return {
        mode: state.mode,
        locationId: state.locationId,
        playerName: state.playerName,
        rivalName: state.rivalName,
        hasStarter: Boolean(state.hasStarter),
        party: (state.party || []).map(creatureInfo),
        worldLoaded: Boolean(overworld && interiors),
        overlayOpen: isOverlayOpen(),
        inputLayers: input.layerNames(),
        dialogueOpen: Boolean(dialogueUI?.isOpen),
        startMenuOpen: Boolean(startMenuUI?.isOpen),
        openingPhase: state.mode === 'OPENING' ? openingIntro?.phase || null : null,
        profIntroStep: state.mode === 'PROF_INTRO' ? profIntro?.step || null : null,
        roomTransitioning: isRoomTransitioning,
        battleTransitioning: isBattleTransitioning,
        interior:
          state.mode === 'INTERIOR' && interiors
            ? {
                roomId: interiors.activeRoomId,
                pos: vec(interiors.trainerPos),
                yaw: interiors.trainerYaw,
                prompt: promptInfo(interiors.currentPrompt),
              }
            : null,
        overworld:
          state.mode === 'OVERWORLD' && overworld
            ? {
                pos: vec(overworld.trainerPos),
                yaw: overworld.trainerYaw,
                zone: overworld.currentZoneName || null,
                prompt: promptInfo(overworld.currentPrompt),
              }
            : null,
        battle:
          state.mode === 'BATTLE' && battle
            ? {
                active: Boolean(battle.active),
                busy: Boolean(battle.busy),
                uiVisible: Boolean(battleUI?.el && !battleUI.el.classList.contains('hidden')),
                uiBusy: Boolean(battleUI?.lastState?.busy),
                log: battleUI?.lastState?.log ?? null,
                player: creatureInfo(battle.playerCreature),
                enemy: creatureInfo(battle.wildCreature),
              }
            : null,
      };
    },
    dialogue: {
      isOpen: () => Boolean(dialogueUI?.isOpen),
      text: () => (dialogueUI?.isOpen ? String(dialogueUI.lines?.[dialogueUI.lineIdx] ?? '') : null),
      speaker: () => (dialogueUI?.isOpen ? dialogueUI.speaker || '' : null),
      isRevealing: () => Boolean(dialogueUI?.isRevealing),
    },
    startMenu: {
      isOpen: () => Boolean(startMenuUI?.isOpen),
      focusIdx: () => startMenuUI?.focusIdx ?? -1,
      items: () => (startMenuUI?._items || []).map((it) => it.id),
    },
    /** World-space positions of the active room's interactables and warps (for walking to them). */
    getInteriorLayout() {
      if (state.mode !== 'INTERIOR' || !interiors) return null;
      const room = interiors.rooms?.get?.(interiors.activeRoomId);
      if (!room) return null;
      const ox = room.offsetX || 0;
      return {
        roomId: room.id,
        entities: (room.entities || []).map((e) => ({ id: e.id, kind: e.kind, x: ox + e.x, z: e.z })),
        warps: (room.warps || []).map((w) => ({
          x: ox + w.x,
          z: w.z,
          warpTo: w.warpTo || null,
          exitToOverworld: w.exitToOverworld || null,
        })),
      };
    },
    hasSave: () => hasSave(),
    /** Skip the lab story segment: put a starter straight into the party. */
    giveStarter(speciesId = 'pyrojoe', level = 5) {
      const picked = SPECIES[speciesId] ? speciesId : 'pyrojoe';
      if (!(state.party || []).length) {
        addCreatureToCollection(state, createCreatureInstance(picked, level));
      }
      state.starterId = picked;
      state.rivalStarterId = getCounterStarter(picked);
      state.hasStarter = true;
      syncInteriorsState();
      syncOverworldState();
      hud?.render?.(state);
      return api.getState();
    },
    /** Start a wild battle through the real encounter path (returns when the battle is set up). */
    startWildEncounter(speciesId = 'nidojoe', level = 3) {
      return startWildEncounter(speciesId, level, null, { mode: 'wild' }).then(() => state.mode);
    },
  };
  window.__COPOLLA_TEST__ = api;
}

boot().catch((err) => {
  console.error('Failed to initialize Copolla-verse:', err);
});
animate();
