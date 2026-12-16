import * as THREE from 'three';
import './style.css';
import {
  SPECIES,
  SPECIES_LIST,
  createCreatureInstance,
  healCreature,
} from './data/creatures.js';
import { ITEMS } from './data/items.js';
import { BADGES, NPCS, TRAINERS } from './data/trainers.js';
import { preloadAllModels } from './engine/assetLoader.js';
import { audio } from './engine/audio.js';
import { VfxManager } from './engine/vfx.js';
import {
  createDefaultSave,
  loadSave,
  writeSave,
  clearSave,
  addCreatureToCollection,
} from './engine/saveSystem.js';
import { Overworld } from './world/overworld.js';
import { MinimapRenderer } from './world/minimap.js';
import { BattleScene } from './battle/battleScene.js';
import { StarterSelect } from './ui/starterSelect.js';
import { OverworldHUD } from './ui/hud.js';
import { BattleUI } from './ui/battleUI.js';
import { JoedexUI } from './ui/joedexUI.js';
import { DialogueUI } from './ui/dialogueUI.js';
import { ShopUI } from './ui/shopUI.js';
import { PCBoxUI } from './ui/pcBoxUI.js';
import { BagUI } from './ui/bagUI.js';
import { EvolutionUI } from './ui/evolutionUI.js';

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

// Game state
const state = {
  mode: 'LOADING', // 'STARTER' | 'OVERWORLD' | 'BATTLE' | 'EVOLUTION'
  ...createDefaultSave(),
  activeWildRef: null,
  activeBattleMeta: null,
  hallOfFame: false,
  playTimeSec: 0,
};

let overworld;
let minimap;
let battle;
let starterUI;
let hud;
let battleUI;
let joedexUI;
let dialogueUI;
let shopUI;
let pcBoxUI;
let bagUI;
let evolutionUI;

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
      evolutionUI?.isOpen
  );
}

function closeAllModals() {
  joedexUI?.close();
  shopUI?.close();
  pcBoxUI?.close();
  bagUI?.close();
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
  state.hallOfFame = hasBadge('crown_badge');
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

function enterOverworld() {
  state.mode = 'OVERWORLD';
  starterUI.hide();
  battle.setActive(false);
  battleUI.hide();
  overworld.setActive(true);
  overworld.syncWorldState({
    defeatedTrainers: state.defeatedTrainers,
    collectedOrbs: state.collectedOrbs,
    omnijoeDefeated: Boolean(state.legendaryCaught),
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
  if (state.mode !== 'OVERWORLD' || isOverlayOpen()) return;
  state.mode = 'BATTLE';
  state.activeWildRef = wildRef || null;
  state.activeBattleMeta = { mode, trainer: null, isLegendary: mode === 'legendary' };

  state.joedexSeen?.add(speciesId);
  audio.playEncounter();
  audio.playMusic(mode === 'legendary' ? 'gym' : 'battle');

  overworld.setActive(false);
  hud.hide();

  const px = overworld?.trainerPos?.x ?? 0;
  const pz = overworld?.trainerPos?.z ?? 0;

  await battle.startBattle({
    mode,
    party: state.party,
    wildSpeciesId: speciesId,
    wildLevel: level,
    biome: mode === 'legendary' ? 'summit' : getBiomeAt(px, pz),
    onStateUpdate: (bState) => {
      battleUI.show(bState, state.party, state.bag);
    },
  });
}

async function startTrainerBattle(trainer, skipIntroDialogue = false) {
  if (!trainer || state.mode !== 'OVERWORLD') return;
  if (state.defeatedTrainers.has(trainer.id)) return;

  if (!skipIntroDialogue && Array.isArray(trainer.dialogueBefore) && trainer.dialogueBefore.length > 0) {
    dialogueUI.show({
      speaker: trainer.title ? `${trainer.title} ${trainer.name}` : trainer.name,
      lines: trainer.dialogueBefore,
      onComplete: () => startTrainerBattle(trainer, true),
    });
    return;
  }

  state.mode = 'BATTLE';
  state.activeWildRef = null;
  state.activeBattleMeta = { mode: 'trainer', trainer, isLegendary: false };

  for (const slot of trainer.party || []) {
    if (slot.speciesId) state.joedexSeen?.add(slot.speciesId);
  }

  audio.playEncounter();
  audio.playMusic(trainer.isGymLeader || trainer.isChampion ? 'gym' : 'battle');

  overworld.setActive(false);
  hud.hide();

  const tx = trainer.x ?? trainer.pos?.x ?? overworld?.trainerPos?.x ?? 0;
  const tz = trainer.z ?? trainer.pos?.z ?? overworld?.trainerPos?.z ?? 0;

  await battle.startBattle({
    mode: 'trainer',
    party: state.party,
    trainer,
    biome: getBiomeAt(tx, tz),
    onStateUpdate: (bState) => {
      battleUI.show(bState, state.party, state.bag);
    },
  });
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
        hud.setToast(`💰 Defeated ${tr?.name || 'Trainer'}! Earned ₽${prize}!`);
      }

      if (earnedBadgeId === 'crown_badge' || tr?.isChampion) {
        state.hallOfFame = true;
        audio.playMusic('victory');
      }

      if (tr?.dialogueAfter?.length) {
        postDialog = {
          speaker: tr.title ? `${tr.title} ${tr.name}` : tr.name,
          lines: [
            ...tr.dialogueAfter,
            ...(newlyEarnedBadge && BADGES[earnedBadgeId]
              ? [`You received the ${BADGES[earnedBadgeId].name}!`]
              : []),
            ...(tr.isChampion
              ? ['Congratulations, Copolla-verse Champion! Your team is immortalized in the Hall of Fame!']
              : []),
          ],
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
    if (postDialog) {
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
      speaker: npc?.name || 'Townsperson',
      lines: npc?.dialogue || ['Welcome to Copolla Region!'],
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
    if (prompt.defeated || state.defeatedTrainers.has(tr.id)) {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: tr.title ? `${tr.title} ${tr.name}` : tr.name,
        lines: tr.dialogueAfter || ['What a great match we had!'],
      });
      return;
    }
    if (tr.requiresBadges && badgeCount() < tr.requiresBadges) {
      audio.playDialog?.() ?? audio.playSelect();
      dialogueUI.show({
        speaker: tr.title ? `${tr.title} ${tr.name}` : tr.name,
        lines: tr.dialogueLocked || [`Come back with ${tr.requiresBadges} Gym Badges!`],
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
      lines: [
        'A celestial presence descends from the golden rings above the altar...',
        'Legendary Lv.18 Omnijoe challenges you with Joe’s calmest gaze!',
      ],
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
  // Preload all 18 creature GLBs, NPCs, props, and player/ball models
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
  await preloadAllModels(urls);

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

  starterUI = new StarterSelect(scene, camera, uiRoot, {
    onNewGame: (starterId) => {
      audio.unlock();
      clearSave();
      applySaveData(createDefaultSave());
      const starter = createCreatureInstance(starterId, 5);
      addCreatureToCollection(state, starter);
      overworld.setTrainerPosition(0, 2, Math.PI);
      saveGame(false);
      enterOverworld();
      hud.setToast(`🌟 ${starter.name} (with Joe's face) joined your adventure!`);
      hud.render(state);
    },
    onContinue: () => {
      audio.unlock();
      const saved = loadSave();
      if (!saved || !saved.party?.length) return;
      applySaveData(saved);
      overworld.setTrainerPosition(
        saved.playerPos?.x ?? 0,
        saved.playerPos?.z ?? -2,
        saved.playerYaw ?? Math.PI
      );
      enterOverworld();
      hud.setToast('👋 Welcome back to Copolla Region!');
      hud.render(state);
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
    onClose: () => {
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
  });

  evolutionUI = new EvolutionUI(uiRoot);

  await Promise.all([overworld.init(), starterUI.init()]);

  overworld.setActive(false);
  battle.setActive(false);
  state.mode = 'STARTER';
  starterUI.show();
  audio.playMusic('title');

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (state.mode === 'EVOLUTION' && evolutionUI.isOpen && evolutionUI.phase === 'done') {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        evolutionUI.close();
      }
      return;
    }

    if (dialogueUI.isOpen) {
      return; // DialogueUI handles Space/Enter directly
    }

    if (e.code === 'Escape') {
      if (joedexUI.isOpen || shopUI.isOpen || pcBoxUI.isOpen || bagUI.isOpen) {
        e.preventDefault();
        audio.playSelect();
        closeAllModals();
      }
      return;
    }

    if (state.mode !== 'OVERWORLD') return;

    if (e.code === 'Tab') {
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

  if (state.mode === 'STARTER') {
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
  if (state.mode === 'BATTLE') {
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
