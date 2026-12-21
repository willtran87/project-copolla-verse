/**
 * Bicycle, fishing, poison step damage, HM/field moves used from the party menu and Flash.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as THREE from 'three';
import * as creaturesMod from '../data/creatures.js';
import { ITEMS } from '../data/items.js';
import { BADGES } from '../data/trainers.js';
import { HM_REQUIREMENTS } from '../data/kantoMapData.js';
import { rollFishingEncounter } from '../data/kantoEncounters.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { G } from '../game/context.js';
import { vfx } from '../game/scene.js';
import { hasBadge, hasKeyItem, state } from '../game/state.js';
import { gameState, GS } from '../game/gameState.js';
import { playRoomFade } from '../game/transitions.js';
import { closeAllModals } from '../game/overlays.js';
import { saveGame } from './saveFlow.js';
import { healParty, recordVisitedLandmark, syncInteriorsState, syncOverworldState } from '../game/worldSync.js';
import { getInteriorTrack, getOverworldTrack } from '../game/music.js';
import { enterInterior, enterOverworld } from '../game/modes.js';
import { startWildEncounter } from './battleFlow.js';
const {
  SPECIES,
  getDisplayName,
} = creaturesMod;

export function toggleBicycle() {
  if (state.mode !== 'OVERWORLD') {
    G.hud.setToast("You can't ride your Bicycle indoors!");
    G.hud.render(state);
    return false;
  }
  if (!hasKeyItem('bicycle')) {
    G.hud.setToast("You don't have a Bicycle yet! Visit Cerulean's Miracle Cycle!");
    G.hud.render(state);
    return false;
  }
  if (state.surfActive) {
    G.hud.setToast("You can't ride your Bicycle while Surfing!");
    G.hud.render(state);
    return false;
  }
  state.bikeActive = !state.bikeActive;
  G.overworld.setBikeActive(state.bikeActive);
  audio.playSelect?.();
  audio.playMusic(getOverworldTrack(G.hud.zoneName));
  G.hud.setToast(state.bikeActive ? 'Mounted the Bicycle!' : 'Got off the Bicycle.');
  saveGame(false);
  G.hud.render(state);
  return true;
}

export function startFishingWithRod(rodId = 'old_rod') {
  if (gameState.has('fishing') || !gameState.canTransition()) return false;
  if (state.mode !== 'OVERWORLD') {
    G.hud.setToast("You can't fish indoors!");
    G.hud.render(state);
    return false;
  }
  const nearWater =
    G.overworld?.currentPrompt?.kind === 'water_edge' ||
    Boolean(state.surfActive) ||
    (G.overworld?.trainerPos?.y ?? 0) < -0.02 ||
    /sea|harbor|bridge|river|coast/i.test(G.hud.zoneName || '');
  if (!nearWater) {
    G.hud.setToast('Face the water or stand by a shoreline/pier to fish!');
    G.hud.render(state);
    return false;
  }
  const enc = rollFishingEncounter(rodId, G.hud.zoneName || state.locationId || '');
  const rodName = ITEMS[rodId]?.name || 'Fishing Rod';
  const release = gameState.hold(GS.FIELD_SCRIPT, 'fishing');
  if (!release) return false;
  G.bagUI?.close?.();
  input.releaseAll();
  if (state.bikeActive && !state.surfActive) {
    state.bikeActive = false;
    G.overworld?.setBikeActive?.(false);
  }
  G.overworld?.startFishingVisual?.(rodId);
  audio.playSplash?.();
  G.hud.setToast(`Casting the ${rodName}...`);
  G.hud.render(state);

  (async () => {
    let handedToDialogue = false;
    try {
      const waitMs = 1500 + Math.floor(Math.random() * 650);
      await new Promise((r) => setTimeout(r, waitMs));
      if (state.mode !== 'OVERWORLD') return;
      if (!enc || !enc.speciesId) {
        G.hud.setToast('Not even a nibble...');
        G.hud.render(state);
        handedToDialogue = true;
        G.dialogueUI.show({
          speaker: rodName,
          lines: ['Not even a nibble...'],
          onComplete: () => {
            G.overworld?.stopFishingVisual?.();
            release();
          },
          onCancel: () => {
            G.overworld?.stopFishingVisual?.();
            release();
          },
        });
        return;
      }
      audio.playExclamation?.() ?? audio.playAlert?.();
      G.overworld?.setFishingPhase?.('bite');
      handedToDialogue = true;
      G.dialogueUI.show({
        speaker: rodName,
        lines: ['Oh! A bite!'],
        onComplete: () => {
          G.overworld?.stopFishingVisual?.();
          release();
          startWildEncounter(enc.speciesId, enc.level, null, { mode: 'wild', biome: 'water' });
        },
        onCancel: () => {
          G.overworld?.stopFishingVisual?.();
          release();
        },
      });
    } finally {
      if (!handedToDialogue) {
        G.overworld?.stopFishingVisual?.();
        release();
      }
    }
  })().catch((err) => console.error('[fishing] cast failed', err));
  return true;
}

// ---- Poison step tick (4 steps) -------------------------------------------
export function handlePoisonStep() {
  if (state.mode !== 'OVERWORLD' && state.mode !== 'INTERIOR') return;
  if (!gameState.canTransition() || gameState.has('nurseHeal') || G.dialogueUI?.isOpen) return;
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
  G.hud.triggerPoisonFlash?.();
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
    G.safariZoneUI?.hideHud();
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
    G.dialogueUI.show({
      speaker: 'Blackout',
      lines,
      onComplete: () => {
        G.hud.setToast(toastMsg);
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
    G.hud.setToast(`${faintedNames.join(', ')} fainted from poison!`);
    saveGame(false);
    if (!G.dialogueUI.isOpen) {
      G.dialogueUI.show({
        speaker: 'Poison',
        lines: faintedNames.map((n) => `${n} fainted!`),
      });
    }
  }
  if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
}

export function handleUseFieldMove(creature, move) {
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
    G.hud.setToast(`${monLabel} must be in your party to use that move!`);
    G.hud.render(state);
    return false;
  }
  if ((creature.hp ?? 0) <= 0) {
    audio.playBump?.() ?? audio.playDialog?.();
    G.hud.setToast(`${monLabel} has fainted and can't use that move!`);
    G.hud.render(state);
    return false;
  }

  // Close every menu the Summary may have been opened from (PC, Day-Care, Joedex...).
  closeAllModals({ keepFlowModals: true });
  G.summaryUI?.close();
  G.startMenuUI?.close();

  if (moveKey === 'soft_boiled' || moveKey === 'softboiled' || moveKey === 'tm41_soft_boiled') {
    const shareHp = Math.floor((creature?.maxHp || 1) * 0.2);
    if ((creature?.hp ?? 0) <= shareHp || shareHp < 1) {
      audio.playBump?.() ?? audio.playDialog?.();
      G.hud.setToast(`${monLabel} does not have enough HP to share with Soft-Boiled!`);
      G.hud.render(state);
      return false;
    }
    const allies = (state.party || [])
      .map((ally, idx) => ({ ally, idx }))
      .filter(({ ally }) => ally && ally !== creature && ally.hp > 0 && ally.hp < ally.maxHp);
    if (allies.length === 0) {
      audio.playDialog?.() ?? audio.playSelect?.();
      G.hud.setToast('No injured teammates need Soft-Boiled right now!');
      G.hud.render(state);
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
      G.hud.setToast(`${monLabel} shared ${shareHp} HP with ${getDisplayName(target)}!`);
      saveGame(false);
      G.hud.render(state);
    };
    G.choiceModal.open({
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
    const roomMeta = state.mode === 'INTERIOR' ? G.interiors?.getActiveRoomMeta?.() : null;
    if (state.mode !== 'INTERIOR' || !roomMeta?.isDungeon) {
      audio.playBump?.() ?? audio.playDialog?.();
      G.hud.setToast('Dig can only be used inside a cave or dungeon!');
      G.hud.render(state);
      return false;
    }
    audio.playWarp?.() ?? audio.playRun?.() ?? audio.playSelect?.();
    if (state.surfActive) {
      state.surfActive = false;
      G.overworld?.setSurfActive?.(false);
    }
    const targetDoorId = roomMeta.dungeonEntranceDoorId || roomMeta.roomId;
    const exitPos = G.overworld?.getDoorExitPosition?.(targetDoorId) || G.getDoorExitPosition(targetDoorId);
    const exitZone =
      G.overworld?._computeZoneLabel?.(G.overworld?._getZoneAt?.(exitPos.x, exitPos.z)) ||
      G.overworld?.currentZoneName ||
      'Pallet Town';
    playRoomFade(() => {
      G.overworld.setTrainerPosition(exitPos.x, exitPos.z, exitPos.yaw ?? 0);
      enterOverworld();
      recordVisitedLandmark(G.hud.zoneName, exitPos.x, exitPos.z);
      G.hud.setToast(`${monLabel} used Dig! Escaped outside the dungeon!`);
      saveGame(false);
      G.hud.render(state);
    }, { nextTrack: getOverworldTrack(exitZone) });
    return true;
  }

  if (moveKey === 'teleport') {
    if (state.mode !== 'OVERWORLD') {
      audio.playBump?.() ?? audio.playDialog?.();
      G.hud.setToast('Teleport can only be used outdoors!');
      G.hud.render(state);
      return false;
    }
    audio.playWarp?.() ?? audio.playRun?.() ?? audio.playSelect?.();
    if (state.surfActive) {
      state.surfActive = false;
      G.overworld?.setSurfActive?.(false);
    }
    const targetDoorId = state.lastHealCenterDoorId || 'house_1f';
    const exitPos = G.overworld?.getDoorExitPosition?.(targetDoorId) || G.getDoorExitPosition(targetDoorId);
    G.overworld.fastTravelTo(exitPos.x, exitPos.z, exitPos.yaw ?? Math.PI);
    recordVisitedLandmark(G.hud.zoneName, exitPos.x, exitPos.z);
    G.hud.setToast(`${monLabel} used Teleport! Warped back to your last heal point!`);
    saveGame(false);
    G.hud.render(state);
    return true;
  }

  // moveKey === 'flash'
  const reqBadge = HM_REQUIREMENTS.hm05_flash || 'boulder_badge';
  if (!hasBadge(reqBadge)) {
    const badgeName = BADGES[reqBadge]?.name || 'Boulder Badge';
    audio.playBump?.() ?? audio.playDialog?.();
    G.hud.setToast(`Flash requires the ${badgeName} to use outside of battle!`);
    G.hud.render(state);
    return false;
  }
  const roomMeta =
    state.mode === 'INTERIOR'
      ? G.interiors?.getActiveRoomMeta?.() || G.interiors?.getCurrentRoom?.() || null
      : null;
  const inDarkCave =
    state.mode === 'INTERIOR' &&
    Boolean(roomMeta?.isDarkCave || String(state.locationId || '').startsWith('rock_tunnel'));
  if (!inDarkCave) {
    audio.playDialog?.() ?? audio.playSelect?.();
    G.hud.setToast('Flash can only be used inside a dark cave like Rock Tunnel!');
    G.hud.render(state);
    return false;
  }
  return triggerFlashFieldMove(monLabel);
}

export function triggerFlashFieldMove(userLabel) {
  const release = gameState.hold(GS.FIELD_SCRIPT, 'hmField');
  if (!release) return false;
  G.bagUI?.close?.();
  input.releaseAll();
  G.dialogueUI.show({
    speaker: 'HM05 FLASH',
    lines: [
      `${userLabel} used FLASH!`,
      'A blinding FLASH lights the area!',
    ],
    onComplete: async () => {
      try {
        audio.playBadge?.() ?? audio.playHeal?.() ?? audio.playSelect?.();
        const activePos = G.interiors?.trainerPos || G.overworld?.trainerPos;
        if (activePos) {
          vfx.spawnBurst(activePos.clone().add(new THREE.Vector3(0, 1.1, 0)), 'Electric', 28, 4.2, 0.8);
        }
        await new Promise((r) => setTimeout(r, 380));
        G.hud.setDarkCaveMode?.(false);
        G.hud.setToast(`${userLabel} used Flash! Lit up the dark cave!`);
        G.hud.render(state);
      } finally {
        release();
      }
    },
    onCancel: release,
  });
  return true;
}
