/**
 * Using items and teaching TMs/HMs outside battle.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as creaturesMod from '../data/creatures.js';
import { ITEMS } from '../data/items.js';
import { BADGES } from '../data/trainers.js';
import { HM_REQUIREMENTS } from '../data/kantoMapData.js';
import { audio } from '../engine/audio.js';
import { G } from '../game/context.js';
import { gameState, GS } from '../game/gameState.js';
import { getHmUserName, hasBadge, hasKeyItem, state } from '../game/state.js';
import { ensureMoveLearnUI } from '../game/lazyUI.js';
import { saveGame } from './saveFlow.js';
import { syncOverworldState } from '../game/worldSync.js';
import { enterInterior, enterOverworld } from '../game/modes.js';
import { collectPendingEvolutions, runEvolutionQueue, runMoveLearnQueue } from './evolutionFlow.js';
import { triggerFlashFieldMove } from './fieldMoves.js';
const {
  SPECIES,
  getDisplayName,
  applyRareCandy,
  TM_MOVES,
  canLearnTm,
} = creaturesMod;

export function useItemInOverworld(itemId, partyIdx) {
  const item = ITEMS[itemId];
  const count = state.bag?.[itemId] ?? 0;

  if (itemId === 'hm05_flash') {
    if (!hasKeyItem('hm05_flash') && count <= 0) return false;
    const reqBadge = HM_REQUIREMENTS.hm05_flash || 'boulder_badge';
    if (!hasBadge(reqBadge)) {
      const badgeName = BADGES[reqBadge]?.name || 'Boulder Badge';
      audio.playBump?.() ?? audio.playDialog?.();
      G.hud.setToast(`HM05 Flash requires the ${badgeName} to use outside of battle!`);
      G.hud.render(state);
      return false;
    }
    const curRoom = state.mode === 'INTERIOR' ? G.interiors?.getCurrentRoom?.() || null : null;
    const inDarkCave =
      state.mode === 'INTERIOR' &&
      Boolean(curRoom?.isDarkCave || String(state.locationId || '').startsWith('rock_tunnel'));
    if (!inDarkCave) {
      audio.playDialog?.() ?? audio.playSelect?.();
      G.hud.setToast('HM05 Flash can only be used inside a dark cave like Rock Tunnel!');
      G.hud.render(state);
      return false;
    }
    return triggerFlashFieldMove(getHmUserName());
  }

  if (!item || count <= 0) return false;

  if (item.repelSteps) {
    if ((state.repelSteps ?? 0) > 0) {
      audio.playBump?.() ?? audio.playDialog?.();
      G.hud.setToast("REPEL's effect still lingers!");
      G.hud.render(state);
      return false;
    }
    state.bag[itemId] = count - 1;
    state.repelSteps = Math.max(state.repelSteps ?? 0, item.repelSteps);
    syncOverworldState();
    saveGame(false);
    G.hud.setToast(`Repel active for ${state.repelSteps} grass steps!`);
    G.hud.render(state);
    return true;
  }

  const creature = state.party[partyIdx];
  if (!creature) return false;

  if (item.category === 'stone') {
    const targetId = creaturesMod.getStoneEvolutionTarget?.(creature.speciesId, item.id);
    if (!targetId || !SPECIES[targetId]) return false;
    state.bag[itemId] = count - 1;
    const returnRoom = state.mode === 'INTERIOR' ? state.locationId : null;
    const returnDoorId = state.mode === 'INTERIOR' ? G.interiors?.getExitReturnDoorId?.() || state.returnDoorId || null : null;
    const returnRoomPos =
      state.mode === 'INTERIOR' && G.interiors?.trainerPos
        ? { x: G.interiors.trainerPos.x, z: G.interiors.trainerPos.z, yaw: G.interiors.trainerYaw ?? 0 }
        : 'keep';
    G.bagUI?.close();
    saveGame(false);
    runEvolutionQueue([{ creature, toSpeciesId: targetId, canCancel: false }], () => {
      syncOverworldState();
      if (returnRoom) {
        enterInterior(returnRoom, returnRoomPos, returnDoorId);
      } else {
        enterOverworld();
      }
      saveGame(false);
      G.hud.render(state);
    });
    return true;
  }

  if (item.rareCandy) {
    if ((creature.level ?? 1) >= 100) {
      audio.playBump?.() ?? audio.playDialog?.();
      G.hud.setToast(`${getDisplayName(creature)} is already at Lv.100!`);
      G.hud.render(state);
      return false;
    }
    const candyRes = applyRareCandy(creature);
    if (!candyRes?.leveledUp) {
      audio.playBump?.() ?? audio.playDialog?.();
      G.hud.setToast(`${getDisplayName(creature)} is already at Lv.100!`);
      G.hud.render(state);
      return false;
    }
    state.bag[itemId] = count - 1;
    audio.playLevelUp?.() ?? audio.playHeal();
    syncOverworldState();
    G.hud.setToast(`${getDisplayName(creature)} grew to Lv.${creature.level}!`);
    saveGame(false);
    G.hud.render(state);

    const pendingMoves = Array.isArray(candyRes?.pendingMoves) ? candyRes.pendingMoves : [];
    const evoTarget = candyRes?.canEvolveTo || null;
    if (pendingMoves.length > 0 || evoTarget) {
      const returnRoom = state.mode === 'INTERIOR' ? state.locationId : null;
      const returnDoorId = state.mode === 'INTERIOR' ? G.interiors?.getExitReturnDoorId?.() || state.returnDoorId || null : null;
      const returnRoomPos =
        state.mode === 'INTERIOR' && G.interiors?.trainerPos
          ? { x: G.interiors.trainerPos.x, z: G.interiors.trainerPos.z, yaw: G.interiors.trainerYaw ?? 0 }
          : 'keep';
      G.bagUI?.close();
      const afterMoves = () => {
        const evoQueue = evoTarget
          ? collectPendingEvolutions([{ creature, toSpeciesId: evoTarget, levelsGained: 1 }])
          : [];
        if (evoQueue.length === 0) {
          saveGame(false);
          G.hud.render(state);
          return;
        }
        runEvolutionQueue(evoQueue, () => {
          if (returnRoom) {
            enterInterior(returnRoom, returnRoomPos, returnDoorId);
          } else {
            enterOverworld();
          }
          saveGame(false);
          G.hud.render(state);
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
  G.hud.render(state);
  return true;
}

export function teachTmInOverworld(tmId, partyIdx) {
  const tmEntry = TM_MOVES?.[tmId];
  const moveObj = tmEntry?.move || tmEntry;
  const creature = state.party[partyIdx];
  if (!tmEntry || !moveObj || !creature) return false;
  if (!canLearnTm(creature, tmId)) {
    G.hud.setToast(`${getDisplayName(creature)} cannot learn ${moveObj.name}!`);
    return false;
  }
  G.bagUI?.close();
  const releaseTmHold = gameState.hold(GS.FIELD_SCRIPT, 'tmMoveLearnLoad', {
    exclusive: false,
    freezeWorld: true,
    watchdogMs: 0,
  });
  ensureMoveLearnUI()
    .then((ui) => {
      ui.open({
        creature,
        move: moveObj,
        onMoveTaught: () => {
          saveGame(false);
          if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
        },
        onComplete: (replacedMoveName) => {
          if (replacedMoveName) {
            G.hud.setToast(`${getDisplayName(creature)} forgot ${replacedMoveName} and learned ${moveObj.name}!`);
          } else if (creature.moves?.some((m) => m.id === moveObj.id)) {
            G.hud.setToast(`${getDisplayName(creature)} learned ${moveObj.name}!`);
          }
          saveGame(false);
          if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
        },
      });
      releaseTmHold?.();
    })
    .catch((err) => {
      releaseTmHold?.();
      console.error('[teachTm] MoveLearnUI failed to load', err);
    });
  return true;
}
