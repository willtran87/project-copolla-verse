/**
 * Post-battle evolution and move-learn queues.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as creaturesMod from '../data/creatures.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { G } from '../game/context.js';
import { gameState, GS } from '../game/gameState.js';
import { state } from '../game/state.js';
import { ensureEvolutionUI, ensureMoveLearnUI } from '../game/lazyUI.js';
import { saveGame } from './saveFlow.js';
const {
  SPECIES,
  getDisplayName,
  getEvolutionLearnedMoves,
} = creaturesMod;

export function collectPendingEvolutions(rawPending) {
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

export function flattenMoveLearnQueue(rawPending) {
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

export async function runMoveLearnQueue(rawPendingOrQueue, onAllDone) {
  const queue = Array.isArray(rawPendingOrQueue) && rawPendingOrQueue[0]?.move
    ? [...rawPendingOrQueue]
    : flattenMoveLearnQueue(rawPendingOrQueue);
  if (queue.length === 0) {
    onAllDone?.();
    return;
  }
  const next = queue.shift();
  // Hold the field frozen while MoveLearnUI loads so world movement, trainers, warps, and
  // menu shortcuts cannot run in the async gap before the modal opens.
  const releaseLoadHold = gameState.hold(GS.FIELD_SCRIPT, 'moveLearnLoad', {
    exclusive: false,
    freezeWorld: true,
    watchdogMs: 0,
  });
  input.releaseAll();
  let ui = null;
  try {
    ui = await ensureMoveLearnUI();
  } catch (err) {
    releaseLoadHold?.();
    // loadLazy() showed the error; skip the move prompts rather than strand the queue (an
    // evolution's moves run in EVOLUTION mode, which only onAllDone leaves).
    console.error('[moveLearn] MoveLearnUI failed to load', err);
    onAllDone?.();
    return;
  }
  ui.open({
    creature: next.creature,
    move: next.move,
    onMoveTaught: () => {
      // Persist immediately once teachMove() runs so an unexpected reload mid-animation never
      // leaves the creature leveled up without the move it just learned.
      saveGame(false);
      if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud?.render(state);
    },
    onComplete: (replacedMoveName) => {
      if (replacedMoveName) {
        G.hud?.setToast(`${getDisplayName(next.creature)} forgot ${replacedMoveName} and learned ${next.move.name}!`);
      } else if (next.creature.moves?.some((m) => m.id === next.move.id)) {
        G.hud?.setToast(`${getDisplayName(next.creature)} learned ${next.move.name}!`);
      }
      saveGame(false);
      if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud?.render(state);
      runMoveLearnQueue(queue, onAllDone);
    },
  });
  releaseLoadHold?.();
}

export async function runEvolutionQueue(queue, onAllDone) {
  if (!queue || queue.length === 0) {
    onAllDone?.();
    return;
  }
  G.hud?.setDarkCaveMode?.(false);
  state.mode = 'EVOLUTION';
  G.battle.setActive(false);
  G.battleUI?.hide();
  // Field evolutions (stones, Rare Candy, post-catch) start from OVERWORLD/INTERIOR: pause the
  // world so its keydown listeners/updates don't run under the evolution screen. Every caller
  // re-enters the location in onAllDone (enterInterior/enterOverworld).
  input.releaseAll();
  G.overworld?.setActive(false);
  G.interiors?.setActive(false);
  G.hud?.hide?.();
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
      G.hud?.setToast(`${getDisplayName(next.creature)} registered to Joedex!`);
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
