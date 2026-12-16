import * as THREE from 'three';
import './style.css';
import {
  SPECIES,
  SPECIES_LIST,
  createCreatureInstance,
  healCreature,
} from './data/creatures.js';
import { ITEMS } from './data/items.js';
import {
  BADGES,
  NPCS,
  TRAINERS,
  formatTrainerName,
  formatDialogueLines,
} from './data/trainers.js';
import { preloadAllModels } from './engine/assetLoader.js';
import { audio } from './engine/audio.js';
import { VfxManager } from './engine/vfx.js';
import {
  createDefaultSave,
  loadSave,
  writeSave,
  clearSave,
  hasSave,
  addCreatureToCollection,
} from './engine/saveSystem.js';
import { Overworld } from './world/overworld.js';
import { MinimapRenderer } from './world/minimap.js';
import { BattleScene } from './battle/battleScene.js';
import { OpeningIntro } from './ui/openingIntro.js';
import { ProfIntro } from './ui/profIntro.js';
import { StarterSelect } from './ui/starterSelect.js';
import { OverworldHUD } from './ui/hud.js';
import { BattleUI } from './ui/battleUI.js';
import { JoedexUI } from './ui/joedexUI.js';
import { DialogueUI } from './ui/dialogueUI.js';
import { ShopUI } from './ui/shopUI.js';
import { PCBoxUI } from './ui/pcBoxUI.js';
import { BagUI } from './ui/bagUI.js';
import { EvolutionUI } from './ui/evolutionUI.js';
import { StartMenuUI } from './ui/startMenuUI.js';
import { TownMapUI } from './ui/townMapUI.js';
import { OptionsUI } from './ui/optionsUI.js';
import { HallOfFameUI } from './ui/hallOfFameUI.js';

const OPTIONS_STORAGE_KEY = 'copolla_verse_options_v1';

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fd3fe);
scene.fog = new THREE.FogExp2(0xa3dcff, 0.0085);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 240);

// Sunlit stylized lighting
const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x3b6e38, 1.08);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff5db, 1.55);
sun.position.set(24, 38, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 120;
const shadowBound = 42;
sun.shadow.camera.left = -shadowBound;
sun.shadow.camera.right = shadowBound;
sun.shadow.camera.top = shadowBound;
sun.shadow.camera.bottom = -shadowBound;
sun.shadow.bias = -0.0005;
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

// Game state
const defaultSave = createDefaultSave();
const state = {
  mode: 'LOADING', // 'LOADING' | 'OPENING' | 'PROF_INTRO' | 'STARTER' | 'OVERWORLD' | 'BATTLE' | 'EVOLUTION' | 'HALL_OF_FAME'
  ...defaultSave,
  options: { ...defaultSave.options, ...(loadStoredOptions() || {}) },
  activeWildRef: null,
  activeBattleMeta: null,
};

let pendingNames = { playerName: 'Joe', rivalName: 'Vance' };
let isBattleTransitioning = false;

let overworld;
let minimap;
let battle;
let openingIntro;
let profIntro;
let starterUI;
let hud;
let battleUI;
let joedexUI;
let dialogueUI;
let shopUI;
let pcBoxUI;
let bagUI;
let evolutionUI;
let startMenuUI;
let townMapUI;
let optionsUI;
let hallOfFameUI;
let battleTransitionEl;

function createLoadingScreen() {
  const el = document.createElement('div');
  el.id = 'loading-screen';
  el.className = 'loading-screen';
  el.innerHTML = `
    <div class="loading-card">
      <div class="brand-badge">3D POKÉMON-STYLE RPG • JOE VERSION</div>
      <h1 class="loading-logo">COPOLLA-VERSE</h1>
      <div class="muted" id="loading-status">Preparing Copolla Region assets...</div>
      <div class="loading-bar-track">
        <div class="loading-bar-fill" id="loading-bar-fill"></div>
      </div>
      <div class="loading-meta">
        <span id="loading-count">0 / 0 models</span>
        <strong id="loading-pct">0%</strong>
      </div>
    </div>
  `;
  uiRoot.appendChild(el);

  const fillEl = el.querySelector('#loading-bar-fill');
  const pctEl = el.querySelector('#loading-pct');
  const countEl = el.querySelector('#loading-count');
  const statusEl = el.querySelector('#loading-status');

  return {
    setProgress(loaded, total, label = null) {
      const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 100;
      if (fillEl) fillEl.style.width = `${pct}%`;
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (countEl) countEl.textContent = `${loaded} / ${total} models`;
      if (statusEl && label) statusEl.textContent = label;
    },
    async hide() {
      el.classList.add('fade-out');
      await new Promise((r) => setTimeout(r, 340));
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
  battleTransitionEl.innerHTML = `
    <div class="battle-transition-flash"></div>
    <div class="battle-shutter-top"></div>
    <div class="battle-shutter-bottom"></div>
  `;
  battleTransitionEl.classList.remove('hidden');
  return new Promise((resolve) => {
    setTimeout(resolve, 680);
  });
}

function clearBattleTransition() {
  if (!battleTransitionEl) return;
  battleTransitionEl.classList.add('hidden');
  battleTransitionEl.innerHTML = '';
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
      hallOfFameUI?.isOpen
  );
}

function closeAllModals() {
  joedexUI?.close();
  shopUI?.close();
  pcBoxUI?.close();
  bagUI?.close();
  startMenuUI?.close();
  townMapUI?.close();
  optionsUI?.close();
  hallOfFameUI?.close();
}

function applyOptions(nextOptions = {}, { persist = true } = {}) {
  const merged = { ...state.options, ...(nextOptions || {}) };
  state.options = merged;

  const pixelRatio = merged.graphics === 'balanced' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pixelRatio);
  overworld?.applyGraphicsQuality?.(merged.graphics);

  if (typeof merged.musicVol === 'number') {
    audio.setMusicVolume?.(merged.musicVol);
  }
  if (typeof merged.sfxVol === 'number') {
    audio.setSfxVolume?.(merged.sfxVol);
  }
  dialogueUI?.setSpeed?.(merged.textSpeed || 'mid');
  battle?.setOptions?.(merged);

  if (persist) {
    persistStoredOptions(merged);
    if (state.party?.length > 0 && state.mode !== 'OPENING' && state.mode !== 'PROF_INTRO' && state.mode !== 'STARTER') {
      writeSave(state);
    }
  }
}

function getSaveSummary() {
  if (!hasSave()) return { hasSave: false };
  const saved = loadSave();
  if (!saved || !saved.party?.length) return { hasSave: false };
  const badgeTotal = saved.badges instanceof Set ? saved.badges.size : Array.isArray(saved.badges) ? saved.badges.length : 0;
  const caughtTotal = saved.joedexCaught instanceof Set ? saved.joedexCaught.size : Array.isArray(saved.joedexCaught) ? saved.joedexCaught.length : 0;
  return {
    hasSave: true,
    ...saved,
    lead: saved.party[0] || null,
    badgeCount: badgeTotal,
    caughtCount: caughtTotal,
  };
}

function saveGame(showToast = false) {
  if (overworld?.trainerPos) {
    state.playerPos = { x: overworld.trainerPos.x, z: overworld.trainerPos.z };
    state.playerYaw = overworld.trainerYaw;
  }
  const ok = writeSave(state);
  if (showToast && ok) {
    audio.playSelect();
    hud?.setToast('💾 Adventure saved!');
    if (state.mode === 'OVERWORLD') hud?.render(state);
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
  if (!Array.isArray(state.badges)) {
    state.badges = Array.from(state.badges || []);
  }
  if (!Array.isArray(state.keyItems) || state.keyItems.length === 0) {
    state.keyItems = [...fresh.keyItems];
  }
  state.options = { ...fresh.options, ...(saved?.options || {}), ...(state.options || {}) };
  state.hallOfFame = Boolean(state.hallOfFame || hasBadge('crown_badge'));
}

function healParty({ silent = false } = {}) {
  for (const c of state.party) {
    healCreature(c);
  }
  if ((state.bag?.joeball ?? 0) < 5) {
    state.bag.joeball = 5;
  }
  if (!silent) {
    audio.playHeal();
    if (overworld?.trainerPos) {
      vfx.spawnBurst(overworld.trainerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 'Heal', 28, 3.8, 0.8);
    }
    hud?.setToast('💖 Party healed to full HP & PP!');
  }
  saveGame(false);
  if (state.mode === 'OVERWORLD') hud?.render(state);
}

function enterOpening() {
  closeAllModals();
  dialogueUI?.close();
  state.mode = 'OPENING';
  overworld.setActive(false);
  battle.setActive(false);
  battleUI.hide();
  hud.hide();
  profIntro?.hide();
  starterUI?.hide();
  openingIntro.show(getSaveSummary());
}

function enterProfIntro() {
  closeAllModals();
  state.mode = 'PROF_INTRO';
  openingIntro.hide();
  starterUI.hide();
  overworld.setActive(false);
  battle.setActive(false);
  hud.hide();
  audio.playMusic('title');
  profIntro.show();
}

function enterStarterSelect() {
  closeAllModals();
  state.mode = 'STARTER';
  openingIntro.hide();
  profIntro.hide();
  overworld.setActive(false);
  battle.setActive(false);
  hud.hide();
  audio.playMusic('title');
  starterUI.show();
}

function enterOverworld() {
  state.mode = 'OVERWORLD';
  openingIntro?.hide();
  profIntro?.hide();
  starterUI?.hide();
  battle.setActive(false);
  battleUI.hide();
  overworld.setActive(true);
  overworld.syncWorldState({
    defeatedTrainers: state.defeatedTrainers,
    collectedOrbs: state.collectedOrbs,
    omnijoeDefeated: Boolean(state.legendaryCaught),
    playerName: state.playerName,
    rivalName: state.rivalName,
  });
  hud.show(state);
  audio.playMusic('overworld');
}

function getBiomeAt(x, z) {
  if (z < -72) return 'summit';
  if (z < -30) return 'frost';
  if (x > 16) return 'ember';
  return 'meadow';
}

async function startWildEncounter(speciesId, level, wildRef, { mode = 'wild' } = {}) {
  if (state.mode !== 'OVERWORLD' || isOverlayOpen() || isBattleTransitioning) return;
  isBattleTransitioning = true;
  state.mode = 'BATTLE';
  state.activeWildRef = wildRef || null;
  state.activeBattleMeta = { mode, trainer: null, isLegendary: mode === 'legendary' };

  state.joedexSeen?.add(speciesId);
  overworld.keys.clear();
  audio.playEncounter();
  audio.playMusic(mode === 'legendary' ? 'gym' : 'battle');

  await playBattleTransition();

  overworld.setActive(false);
  hud.hide();

  const px = overworld?.trainerPos?.x ?? 0;
  const pz = overworld?.trainerPos?.z ?? 0;

  try {
    await battle.startBattle({
      mode,
      party: state.party,
      wildSpeciesId: speciesId,
      wildLevel: level,
      biome: mode === 'legendary' ? 'summit' : getBiomeAt(px, pz),
      options: state.options,
      playerName: state.playerName,
      rivalName: state.rivalName,
      onStateUpdate: (bState) => {
        battleUI.show(bState, state.party, state.bag);
      },
    });
  } finally {
    clearBattleTransition();
    isBattleTransitioning = false;
  }
}

async function startTrainerBattle(trainer, skipIntroDialogue = false) {
  if (!trainer || state.mode !== 'OVERWORLD' || isBattleTransitioning) return;
  if (state.defeatedTrainers.has(trainer.id)) return;

  const speakerName = formatTrainerName(trainer, state.rivalName);

  if (!skipIntroDialogue && Array.isArray(trainer.dialogueBefore) && trainer.dialogueBefore.length > 0) {
    overworld.keys.clear();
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
  state.mode = 'BATTLE';
  state.activeWildRef = null;
  state.activeBattleMeta = { mode: 'trainer', trainer, isLegendary: false };

  for (const slot of trainer.party || []) {
    if (slot.speciesId) state.joedexSeen?.add(slot.speciesId);
  }

  overworld.keys.clear();
  audio.playEncounter();
  audio.playMusic(trainer.isGymLeader || trainer.isChampion ? 'gym' : 'battle');

  await playBattleTransition();

  overworld.setActive(false);
  hud.hide();

  const tx = trainer.x ?? trainer.pos?.x ?? overworld?.trainerPos?.x ?? 0;
  const tz = trainer.z ?? trainer.pos?.z ?? overworld?.trainerPos?.z ?? 0;

  try {
    await battle.startBattle({
      mode: 'trainer',
      party: state.party,
      trainer,
      biome: getBiomeAt(tx, tz),
      options: state.options,
      playerName: state.playerName,
      rivalName: state.rivalName,
      onStateUpdate: (bState) => {
        battleUI.show(bState, state.party, state.bag);
      },
    });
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
        queue.push({ creature, toSpeciesId: targetId });
      }
    }
  }

  // Fallback check on party in case XP pushed a creature past its evolution threshold
  for (const c of state.party) {
    const evo = SPECIES[c.speciesId]?.evolvesTo;
    if (evo && c.level >= evo.level && SPECIES[evo.speciesId] && !seenUids.has(c.uid)) {
      seenUids.add(c.uid);
      queue.push({ creature: c, toSpeciesId: evo.speciesId });
    }
  }
  return queue;
}

function runEvolutionQueue(queue, onAllDone) {
  if (!queue || queue.length === 0) {
    onAllDone?.();
    return;
  }
  state.mode = 'EVOLUTION';
  battle.setActive(false);
  battleUI.hide();

  const next = queue.shift();
  evolutionUI.start(next.creature, next.toSpeciesId, (evolvedSpeciesId) => {
    if (evolvedSpeciesId) {
      state.joedexCaught.add(evolvedSpeciesId);
      state.joedexSeen.add(evolvedSpeciesId);
      hud?.setToast(`✨ ${next.creature.name} registered to Joedex!`);
      saveGame(false);
    }
    runEvolutionQueue(queue, onAllDone);
  });
}

function handleBattleEnd(res = {}) {
  const {
    outcome,
    caughtCreature,
    rewardMoney = 0,
    badge = null,
    evolutionsPending = [],
    trainerId = null,
  } = res;

  const meta = state.activeBattleMeta;
  let postDialog = null;
  let triggerHallOfFame = false;

  if (outcome === 'caught' && caughtCreature) {
    const placement = addCreatureToCollection(state, caughtCreature);
    if (placement?.location === 'pcBox') {
      hud.setToast(`📦 Party full! ${caughtCreature.name} sent to Joe-Center PC Box!`);
    } else {
      hud.setToast(`🎉 ${caughtCreature.name} joined your party!`);
    }
    if (state.activeWildRef) {
      overworld.markWildDefeated(state.activeWildRef);
    }
    if (meta?.isLegendary || caughtCreature.speciesId === 'omnijoe') {
      state.legendaryCaught = true;
      overworld.markLegendaryDefeated();
    }
  } else if (outcome === 'win') {
    if (state.activeWildRef) {
      overworld.markWildDefeated(state.activeWildRef);
    }
    if (meta?.isLegendary) {
      state.legendaryCaught = true;
      overworld.markLegendaryDefeated();
    }
    const wonTrainerId = trainerId || meta?.trainer?.id;
    if (wonTrainerId) {
      state.defeatedTrainers.add(wonTrainerId);
      overworld.markTrainerDefeated(wonTrainerId);

      const tr = TRAINERS[wonTrainerId] || meta?.trainer;
      const trainerDisplayName = formatTrainerName(tr, state.rivalName);
      const prize = rewardMoney || tr?.rewardMoney || 0;
      if (prize > 0) {
        state.money = (state.money ?? 0) + prize;
      }

      const earnedBadgeId = badge || tr?.badgeId;
      const newlyEarnedBadge = earnedBadgeId ? addBadge(earnedBadgeId) : false;
      if (newlyEarnedBadge) {
        audio.playBadge?.() ?? audio.playLevelUp();
        const badgeObj = BADGES[earnedBadgeId];
        hud.setToast(`🏅 Earned the ${badgeObj?.name || earnedBadgeId}! (+₽${prize})`);
      } else if (prize > 0) {
        hud.setToast(`💰 Defeated ${trainerDisplayName || 'Trainer'}! Earned ₽${prize}!`);
      }

      if (earnedBadgeId === 'crown_badge' || tr?.isChampion) {
        state.hallOfFame = true;
        state.hallOfFameTeam = state.party.map((c) => JSON.parse(JSON.stringify(c)));
        triggerHallOfFame = true;
        audio.playMusic('victory');
      }

      if (tr?.dialogueAfter?.length) {
        postDialog = {
          speaker: trainerDisplayName,
          lines: formatDialogueLines(
            [
              ...tr.dialogueAfter,
              ...(newlyEarnedBadge && BADGES[earnedBadgeId]
                ? [`You received the ${BADGES[earnedBadgeId].name}!`]
                : []),
              ...(tr.isChampion
                ? ['Congratulations, {PLAYER}! Your team is immortalized in the Hall of Fame!']
                : []),
            ],
            { playerName: state.playerName, rivalName: state.rivalName }
          ),
        };
      }
    } else if (rewardMoney > 0) {
      state.money = (state.money ?? 0) + rewardMoney;
      hud.setToast(`✨ Victory! Earned ₽${rewardMoney}!`);
    }
  } else if (outcome === 'blackout') {
    overworld.resetToShrine();
    healParty({ silent: true });
    hud.setToast('🏥 Returned to Joe-Center and restored your party!');
  }

  state.activeWildRef = null;
  state.activeBattleMeta = null;

  const evoQueue = outcome === 'blackout' ? [] : collectPendingEvolutions(evolutionsPending);
  saveGame(false);

  runEvolutionQueue(evoQueue, () => {
    enterOverworld();
    if (triggerHallOfFame) {
      audio.playMusic('victory');
      const openHof = () => {
        state.mode = 'HALL_OF_FAME';
        overworld.keys.clear();
        hallOfFameUI.open(state);
      };
      if (postDialog) {
        dialogueUI.show({
          ...postDialog,
          onComplete: openHof,
        });
      } else {
        openHof();
      }
    } else if (postDialog) {
      dialogueUI.show(postDialog);
    }
  });
}

function handleInteract(prompt) {
  if (!prompt || state.mode !== 'OVERWORLD' || isOverlayOpen()) return;
  overworld.keys.clear();

  if (prompt.kind === 'heal') {
    healParty();
    pcBoxUI.open(state);
    return;
  }

  if (prompt.kind === 'shop') {
    audio.playSelect();
    shopUI.open(state);
    return;
  }

  if (prompt.kind === 'professor' || prompt.kind === 'npc') {
    const npc = prompt.npc;
    audio.playDialog?.() ?? audio.playSelect();
    dialogueUI.show({
      speaker: formatTrainerName(npc, state.rivalName) || npc?.name || 'Townsperson',
      lines: formatDialogueLines(npc?.dialogue || ['Welcome to Copolla Region!'], {
        playerName: state.playerName,
        rivalName: state.rivalName,
      }),
    });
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
    hud.setToast(`🎁 Picked up ${qty}× ${itemName}!`);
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

  if (prompt.kind === 'legendary') {
    audio.playAlert?.() ?? audio.playEncounter();
    dialogueUI.show({
      speaker: '✨ Apex Summit Altar',
      lines: formatDialogueLines(
        [
          'A celestial presence descends from the golden rings above the altar...',
          'Legendary Lv.18 Omnijoe challenges {PLAYER} with Joe’s calmest gaze!',
        ],
        { playerName: state.playerName, rivalName: state.rivalName }
      ),
      onComplete: () => {
        startWildEncounter(prompt.speciesId || 'omnijoe', prompt.level || 18, null, {
          mode: 'legendary',
        });
      },
    });
  }
}

function useItemInOverworld(itemId, partyIdx) {
  const item = ITEMS[itemId];
  const creature = state.party[partyIdx];
  const count = state.bag?.[itemId] ?? 0;
  if (!item || !creature || count <= 0) return false;

  if (item.revive) {
    if (creature.hp > 0) return false;
    creature.hp = Math.max(1, Math.round(creature.maxHp * item.revive));
    creature.status = null;
    creature.statusTurns = 0;
  } else {
    if (creature.hp <= 0) return false;
    let used = false;
    if (item.heal && creature.hp < creature.maxHp) {
      creature.hp = Math.min(creature.maxHp, creature.hp + item.heal);
      used = true;
    }
    if (item.curesStatus && creature.status) {
      creature.status = null;
      creature.statusTurns = 0;
      used = true;
    }
    if (!used) return false;
  }

  state.bag[itemId] = count - 1;
  saveGame(false);
  hud.render(state);
  return true;
}

async function boot() {
  const loadingScreen = createLoadingScreen();

  // Deduplicated preload list for all 18 creature GLBs, NPCs, props, and player/ball models
  const npcUrls = Object.values(NPCS).map((n) => n.modelUrl);
  const trainerUrls = Object.values(TRAINERS).map((t) => t.modelUrl);
  const urls = [
    ...SPECIES_LIST.map((s) => s.modelUrl),
    ...npcUrls,
    ...trainerUrls,
    '/models/trainer.glb',
    '/models/joeball.glb',
    '/models/props/tree_oak.glb',
    '/models/props/tree_pine.glb',
    '/models/props/tall_grass.glb',
    '/models/props/rock_prop.glb',
    '/models/props/healing_shrine.glb',
    '/models/props/lab_building.glb',
    '/models/props/joecenter.glb',
    '/models/props/joemart.glb',
    '/models/props/gym_gate.glb',
    '/models/props/route_sign.glb',
    '/models/props/bridge.glb',
    '/models/props/fence.glb',
    '/models/props/item_orb.glb',
    '/models/props/summit_altar.glb',
    '/models/props/crystal_pillar.glb',
    '/models/props/pine_snow.glb',
    '/models/props/cactus_ember.glb',
  ];
  const dedupedUrls = [...new Set(urls.filter(Boolean))];
  loadingScreen.setProgress(0, dedupedUrls.length, 'Loading 3D Joe-creatures & Copolla Region...');

  await preloadAllModels(dedupedUrls, (loaded, total) => {
    loadingScreen.setProgress(loaded, total, 'Loading 3D Joe-creatures & Copolla Region...');
  });

  loadingScreen.setProgress(dedupedUrls.length, dedupedUrls.length, 'Building Copolla Region stages...');

  overworld = new Overworld(scene, camera, vfx, {
    onTriggerEncounter: (spId, lvl, ref) => startWildEncounter(spId, lvl, ref, { mode: 'wild' }),
    onTriggerTrainerBattle: (trainerData) => startTrainerBattle(trainerData),
    onInteract: (prompt) => handleInteract(prompt),
    onHealAtShrine: () => healParty(),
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
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
    onNearbyCreature: (label) => {
      if (hud.nearbyLabel !== label) {
        hud.nearbyLabel = label;
        if (state.mode === 'OVERWORLD') hud.render(state);
      }
    },
  });

  battle = new BattleScene(scene, camera, vfx, {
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

  openingIntro = new OpeningIntro(scene, camera, vfx, uiRoot, {
    onContinue: () => {
      audio.unlock();
      const saved = loadSave();
      if (!saved || !saved.party?.length) return;
      applySaveData(saved);
      applyOptions(state.options, { persist: false });
      overworld.setTrainerPosition(
        saved.playerPos?.x ?? 0,
        saved.playerPos?.z ?? -2,
        saved.playerYaw ?? Math.PI
      );
      enterOverworld();
      hud.setToast(`👋 Welcome back to Copolla Region, ${state.playerName}!`);
      hud.render(state);
    },
    onNewGame: () => {
      audio.unlock();
      enterProfIntro();
    },
    onOptions: () => {
      audio.unlock();
      optionsUI.open(state.options);
    },
    onReplayIntro: () => {
      audio.unlock();
    },
  });

  profIntro = new ProfIntro(scene, camera, uiRoot, {
    onComplete: ({ playerName, rivalName }) => {
      pendingNames = {
        playerName: (playerName || 'Joe').trim() || 'Joe',
        rivalName: (rivalName || 'Vance').trim() || 'Vance',
      };
      enterStarterSelect();
    },
  });

  starterUI = new StarterSelect(scene, camera, uiRoot, {
    onNewGame: (starterId) => {
      audio.unlock();
      const keptOptions = { ...state.options };
      clearSave();
      applySaveData(createDefaultSave());
      state.playerName = pendingNames.playerName || 'Joe';
      state.rivalName = pendingNames.rivalName || 'Vance';
      state.options = keptOptions;
      applyOptions(state.options, { persist: false });

      const starter = createCreatureInstance(starterId, 5);
      addCreatureToCollection(state, starter);
      overworld.setTrainerPosition(0, 2, Math.PI);
      saveGame(false);
      enterOverworld();
      hud.setToast(`🌟 ${starter.name} (with Joe's face) joined ${state.playerName}'s adventure!`);
      hud.render(state);
    },
    onBackToTitle: () => {
      enterOpening();
    },
  });

  hud = new OverworldHUD(uiRoot, {
    onOpenJoedex: () => {
      if (state.mode === 'OVERWORLD' && !isOverlayOpen()) {
        audio.playSelect();
        overworld.keys.clear();
        joedexUI.open(state);
      }
    },
    onOpenBag: () => {
      if (state.mode === 'OVERWORLD' && !isOverlayOpen()) {
        audio.playSelect();
        overworld.keys.clear();
        bagUI.open(state);
      }
    },
    onOpenMenu: () => {
      if (state.mode === 'OVERWORLD' && !isOverlayOpen()) {
        overworld.keys.clear();
        startMenuUI.open(state);
      }
    },
    onSave: () => {
      if (state.mode === 'OVERWORLD') saveGame(true);
    },
    onToggleMute: (muted) => audio.setMuted(muted),
    onToggleMusic: (muted) => audio.setMusicMuted?.(muted),
    onInteract: () => overworld.interact(),
    onHeal: () => healParty(),
  });

  minimap = new MinimapRenderer(hud.getMinimapCanvas());

  battleUI = new BattleUI(uiRoot, {
    onMove: (idx) => battle.executeMove(idx),
    onThrowBall: (ballId) => battle.throwJoeball(ballId),
    onUseItem: (itemId, targetPartyIdx) => {
      if (typeof battle.useItemInBattle === 'function') {
        battle.useItemInBattle(itemId, targetPartyIdx);
      }
    },
    onSwitch: (idx) => battle.switchCreature(idx),
    onRun: () => battle.tryRun(),
    onShiftResponse: (idx) => battle.respondShiftPrompt?.(idx),
  });

  joedexUI = new JoedexUI(uiRoot, {
    onSetLead: (idx) => {
      if (idx > 0 && idx < state.party.length) {
        const [picked] = state.party.splice(idx, 1);
        state.party.unshift(picked);
        saveGame(false);
        hud.render(state);
      }
    },
    onClose: () => {
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
  });

  dialogueUI = new DialogueUI(uiRoot);

  shopUI = new ShopUI(uiRoot, {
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
    onClose: () => {
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
  });

  pcBoxUI = new PCBoxUI(uiRoot, {
    onHealAll: () => healParty(),
    onChange: () => {
      saveGame(false);
      hud.render(state);
    },
    onClose: () => {
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
  });

  bagUI = new BagUI(uiRoot, {
    onUseItem: (itemId, partyIdx) => useItemInOverworld(itemId, partyIdx),
    onOpenMap: () => {
      if (state.mode === 'OVERWORLD') {
        overworld.keys.clear();
        townMapUI.open(state, overworld.getMinimapState());
      }
    },
    onClose: () => {
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
  });

  evolutionUI = new EvolutionUI(uiRoot);

  townMapUI = new TownMapUI(uiRoot, {
    onClose: () => {
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
  });

  optionsUI = new OptionsUI(uiRoot, {
    onChange: (opts) => {
      applyOptions(opts, { persist: true });
    },
    onClose: () => {
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
  });

  startMenuUI = new StartMenuUI(uiRoot, {
    onJoedex: () => {
      overworld.keys.clear();
      joedexUI.open(state, 'joedex');
    },
    onParty: () => {
      overworld.keys.clear();
      joedexUI.open(state, 'party');
    },
    onBag: () => {
      overworld.keys.clear();
      bagUI.open(state);
    },
    onTownMap: () => {
      overworld.keys.clear();
      townMapUI.open(state, overworld.getMinimapState());
    },
    onTrainerCard: () => {
      overworld.keys.clear();
      joedexUI.open(state, 'trainer');
    },
    onSave: () => {
      saveGame(true);
    },
    onOptions: () => {
      overworld.keys.clear();
      optionsUI.open(state.options);
    },
    onTitleScreen: () => {
      saveGame(false);
      enterOpening();
    },
    onClose: () => {
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
  });

  hallOfFameUI = new HallOfFameUI(uiRoot, {
    onContinue: () => {
      saveGame(false);
      enterOverworld();
    },
    onClose: () => {
      if (state.mode === 'HALL_OF_FAME') {
        saveGame(false);
        enterOverworld();
      }
    },
  });

  await Promise.all([
    overworld.init(),
    openingIntro.init(),
    profIntro.init(),
    starterUI.init(),
  ]);

  applyOptions(state.options, { persist: false });

  overworld.setActive(false);
  battle.setActive(false);
  await loadingScreen.hide();
  enterOpening();

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (state.mode === 'EVOLUTION' && evolutionUI.isOpen && evolutionUI.phase === 'done') {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        evolutionUI.close();
      }
      return;
    }

    if (hallOfFameUI.isOpen) {
      if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        audio.playSelect();
        hallOfFameUI.close();
      }
      return;
    }

    if (dialogueUI.isOpen) {
      return; // DialogueUI handles Space/Enter directly
    }

    if (optionsUI.isOpen) {
      if (e.code === 'Escape') {
        e.preventDefault();
        audio.playSelect();
        optionsUI.close();
      }
      return;
    }

    if (e.code === 'Escape') {
      if (
        joedexUI.isOpen ||
        shopUI.isOpen ||
        pcBoxUI.isOpen ||
        bagUI.isOpen ||
        townMapUI.isOpen ||
        startMenuUI.isOpen
      ) {
        e.preventDefault();
        audio.playSelect();
        closeAllModals();
        return;
      }
      if (state.mode === 'OVERWORLD' && !isOverlayOpen()) {
        e.preventDefault();
        overworld.keys.clear();
        startMenuUI.open(state);
      }
      return;
    }

    if (state.mode !== 'OVERWORLD') return;

    if (e.code === 'KeyM') {
      e.preventDefault();
      if (startMenuUI.isOpen) {
        audio.playSelect();
        startMenuUI.close();
      } else if (!isOverlayOpen()) {
        overworld.keys.clear();
        startMenuUI.open(state);
      }
    } else if (e.code === 'Tab') {
      e.preventDefault();
      if (joedexUI.isOpen) {
        audio.playSelect();
        joedexUI.close();
      } else if (!isOverlayOpen()) {
        audio.playSelect();
        overworld.keys.clear();
        joedexUI.open(state);
      }
    } else if (e.code === 'KeyB') {
      e.preventDefault();
      if (bagUI.isOpen) {
        audio.playSelect();
        bagUI.close();
      } else if (!isOverlayOpen()) {
        audio.playSelect();
        overworld.keys.clear();
        bagUI.open(state);
      }
    }
  });
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  if (state.mode === 'OPENING') {
    openingIntro?.update(dt, elapsed);
  } else if (state.mode === 'PROF_INTRO') {
    profIntro?.update(dt, elapsed);
  } else if (state.mode === 'STARTER') {
    starterUI?.update(dt, elapsed);
  } else if (state.mode === 'OVERWORLD') {
    state.playTimeSec += dt;
    if (!isOverlayOpen()) {
      overworld?.update(dt, elapsed);
      minimap?.render(overworld?.getMinimapState());
    } else if (joedexUI?.isOpen) {
      joedexUI.update(dt);
    }
  } else if (state.mode === 'BATTLE') {
    battle?.update(dt);
  } else if (state.mode === 'EVOLUTION') {
    evolutionUI?.update(dt);
  }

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
  } else if (overworld?.trainerPos) {
    sun.position.set(overworld.trainerPos.x + 24, overworld.trainerPos.y + 38, overworld.trainerPos.z + 20);
    sun.target.position.copy(overworld.trainerPos);
  }
  sun.target.updateMatrixWorld();

  vfx.update(dt);
  renderer.render(scene, camera);
}

boot().catch((err) => {
  console.error('Failed to initialize Copolla-verse:', err);
});
animate();
