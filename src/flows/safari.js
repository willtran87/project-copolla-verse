/**
 * Safari Zone session (steps, balls, HUD) and Safari encounters.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as creaturesMod from '../data/creatures.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { addCreatureToCollection } from '../engine/saveSystem.js';
import { G } from '../game/context.js';
import { state } from '../game/state.js';
import { gameState, GS } from '../game/gameState.js';
import { clearBattleTransition, playBattleTransition, playRoomFade } from '../game/transitions.js';
import { ensureSafariZoneUI } from '../game/lazyUI.js';
import { saveGame } from './saveFlow.js';
import { syncOverworldState } from '../game/worldSync.js';
import { getInteriorTrack, restoreAreaMusic } from '../game/music.js';
import { enterInterior } from '../game/modes.js';
import { showNpcDialogue } from './npcEvents.js';
const {
  SPECIES,
  createCreatureInstance,
} = creaturesMod;

// ---------------------------------------------------------------------------
// Gen 1 parity systems: Name Rater, Prize Corner, Safari Zone, poison steps
// ---------------------------------------------------------------------------
export const SAFARI_ENTRY_FEE = 500;

export const SAFARI_MAX_STEPS = 500;

export const SAFARI_START_BALLS = 30;

export const SAFARI_ENCOUNTER_ROOMS = new Set([
  'safari_zone_center',
  'safari_zone_east',
  'safari_zone_north',
  'safari_zone_west',
]);

// ---- Safari Zone ----------------------------------------------------------
function isSafariHudRoom(roomId) {
  const id = String(roomId || '');
  return id === 'safari_secret_house' || /^safari_zone_(center|east|north|west)(_rest_house)?$/.test(id);
}

function refreshSafariHud() {
  const sf = state.safari;
  if (sf?.active && state.mode === 'INTERIOR' && isSafariHudRoom(state.locationId)) {
    const show = (ui) => {
      if (!state.safari?.active) return;
      ui.showHud({ steps: state.safari.steps, maxSteps: state.safari.maxSteps, balls: state.safari.balls });
    };
    if (G.safariZoneUI) show(G.safariZoneUI);
    else ensureSafariZoneUI().then(show);
  } else {
    G.safariZoneUI?.hideHud();
  }
}

// Called after every room change: stepping out of the park ends the Safari Game (Gen 1).
export function syncSafariSession(roomId) {
  if (state.safari?.active && !isSafariHudRoom(roomId)) {
    state.safari = null;
    G.hud.setToast('Safari Game ended. Thanks for visiting!');
  }
  refreshSafariHud();
}

function endSafariSession(reason = 'steps') {
  if (!state.safari) return;
  state.safari = null;
  gameState.release('safariEncounter');
  G.safariZoneUI?.hideHud();
  input.releaseAll();
  audio.playAlert?.() ?? audio.playDialog?.();
  G.dialogueUI.show({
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

export function startSafariSession() {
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
  G.hud.setToast(`Paid ₽${SAFARI_ENTRY_FEE}! Received ${SAFARI_START_BALLS} Safari Balls!`);
  saveGame(false);
  G.hud.render(state);
  input.releaseAll();
  playRoomFade(() => enterInterior('safari_zone_center', 'default'), {
    nextTrack: getInteriorTrack('safari_zone_center'),
  });
}

export function handleSafariStep() {
  const sf = state.safari;
  if (!sf?.active || state.mode !== 'INTERIOR' || !SAFARI_ENCOUNTER_ROOMS.has(state.locationId)) return;
  if (gameState.has('safariEncounter') || !gameState.canTransition()) return;
  sf.steps = Math.max(0, sf.steps - 1);
  refreshSafariHud();
  if (sf.steps <= 0) endSafariSession('steps');
}

export function startSafariEncounter(speciesId, level) {
  const sp = SPECIES[speciesId];
  const sf = state.safari;
  if (!sp || !sf?.active || gameState.has('battleStart')) return;
  // The encounter is a field script (mode stays INTERIOR) that pauses the room; the swirl is a
  // TRANSITION. Both are released below on every path (UI close, load failure, session end).
  const releaseEncounter = gameState.hold(GS.FIELD_SCRIPT, 'safariEncounter', { freezeWorld: true });
  if (!releaseEncounter) return;
  const releaseSwirl = gameState.hold(GS.TRANSITION, 'battleStart') || (() => {});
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
      releaseEncounter();
      if (state.safari?.active && state.safari.balls <= 0) {
        endSafariSession('balls');
      } else {
        restoreAreaMusic();
      }
      saveGame(false);
      if (state.mode === 'INTERIOR') G.hud.render(state);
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
      releaseSwirl();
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
    .catch((err) => {
      console.error('[safari] encounter failed to start', err);
      releaseSwirl();
      clearBattleTransition?.();
      releaseEncounter();
      restoreAreaMusic();
    });
}
