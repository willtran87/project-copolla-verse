/**
 * Battle start (wild/trainer) and battle end handling.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as creaturesMod from '../data/creatures.js';
import { ITEMS } from '../data/items.js';
import { BADGES, formatDialogueLines, formatTrainerName, getCounterStarter, TRAINERS } from '../data/trainers.js';
import { getDungeonEncounterZone } from '../data/kantoEncounters.js';
import { preloadModel } from '../engine/assetLoader.js';
import { warmupSceneGpu } from '../engine/gpuWarmup.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { addCreatureToCollection } from '../engine/saveSystem.js';
import { G } from '../game/context.js';
import { camera, renderer, scene, setCameraFov, setSunShadowBounds } from '../game/scene.js';
import {
  addBadge,
  addKeyItem,
  badgeCount,
  ensureStateSet,
  hasKeyItem,
  PALLET_FLY_X,
  PALLET_FLY_Z,
  resetLeagueGauntlet,
  state,
} from '../game/state.js';
import { clearBattleTransition, playBattleTransition } from '../game/transitions.js';
import { showBattleUIWhenReady } from '../game/overlays.js';
import { gameState, GS } from '../game/gameState.js';
import { ensureCatchModalUI, ensureHallOfFameUI } from '../game/lazyUI.js';
import { saveGame } from './saveFlow.js';
import { healParty, recordVisitedLandmark, syncInteriorsState, syncOverworldState } from '../game/worldSync.js';
import {
  getOverworldTrack,
  getTrainerBattleTrack,
  getTrainerEncounterTrack,
  restoreAreaMusic,
} from '../game/music.js';
import { enterInterior, enterOverworld, getBiomeAt } from '../game/modes.js';
import {
  collectPendingEvolutions,
  flattenMoveLearnQueue,
  runEvolutionQueue,
  runMoveLearnQueue,
} from './evolutionFlow.js';
import { showNpcDialogue } from './npcEvents.js';
import { SAFARI_ENCOUNTER_ROOMS, startSafariEncounter } from './safari.js';
const {
  SPECIES,
  getDisplayName,
} = creaturesMod;

/**
 * battle.startBattle() threw after state.mode was already set to 'BATTLE': put the player back
 * where they were instead of leaving the world inactive in a dead battle (softlock).
 */
export function recoverFromFailedBattleStart(err) {
  console.error('[battle] failed to start battle', err);
  try {
    G.battle?.setActive(false);
  } catch {
    // ignore
  }
  G.battleUI?.hide();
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
  G.hud?.setToast?.('The battle could not be started. Please try again.');
  G.hud?.render?.(state);
}

export async function startWildEncounter(speciesId, level, wildRef, { mode = 'wild', staticId = null, biome = null } = {}) {
  if (!gameState.canEncounter()) return;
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
  const release = gameState.hold(GS.TRANSITION, 'battleStart');
  if (!release) return;
  try {
    await runWildBattleStart(speciesId, level, wildRef, { mode, staticId, biome });
  } catch (err) {
    // Anything that throws after the mode switch (preload, swirl, startBattle) puts the
    // player back in the field instead of leaving a dead battle.
    recoverFromFailedBattleStart(err);
  } finally {
    clearBattleTransition();
    release();
  }
}

async function runWildBattleStart(speciesId, level, wildRef, { mode, staticId, biome }) {
  const fromInterior = state.mode === 'INTERIOR';
  state.returnLocationId = fromInterior ? state.locationId || G.interiors?.activeRoomId || 'prof_lab' : 'overworld';
  state.returnInteriorPos =
    fromInterior && G.interiors?.trainerPos
      ? { x: G.interiors.trainerPos.x, z: G.interiors.trainerPos.z, yaw: G.interiors.trainerYaw ?? 0 }
      : null;
  state.returnDoorId = fromInterior ? G.interiors?.getExitReturnDoorId?.() || state.returnDoorId || null : null;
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
  G.hud?.setDarkCaveMode?.(false);
  setCameraFov(38);
  audio.playEncounter();
  audio.playMusic('battle');

  const lead = state.party?.find((c) => c && c.hp > 0) || state.party?.[0];
  const preloads = [
    SPECIES[speciesId]?.modelUrl && preloadModel(SPECIES[speciesId].modelUrl),
    lead && SPECIES[lead.speciesId]?.modelUrl && preloadModel(SPECIES[lead.speciesId].modelUrl),
  ].filter(Boolean);

  await Promise.all([playBattleTransition(), ...preloads]);

  G.overworld.setActive(false);
  G.interiors?.setActive(false);
  G.hud.hide();
  setSunShadowBounds(22);

  const px = G.overworld?.trainerPos?.x ?? PALLET_FLY_X;
  const pz = G.overworld?.trainerPos?.z ?? PALLET_FLY_Z;
  const resolvedBiome =
    biome ||
    (fromInterior ? getDungeonEncounterZone(state.returnLocationId)?.biome || 'cave' : getBiomeAt(px, pz));

  await G.battle.startBattle({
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
      if (G.battleUI) G.battleUI.show(bState, state.party, state.bag);
      else showBattleUIWhenReady(bState);
    },
  });
  await warmupSceneGpu(renderer, scene, camera, G.battle?.group || scene);
  renderer.render(scene, camera);
  await new Promise((r) => requestAnimationFrame(r));
}

export async function startTrainerBattle(trainer, skipIntroDialogue = false) {
  if (!trainer || !gameState.canStartBattle()) return;
  if (state.defeatedTrainers.has(trainer.id)) return;

  const speakerName = formatTrainerName(trainer, state.rivalName);

  if (!skipIntroDialogue && trainer.requiresBadges && badgeCount() < trainer.requiresBadges) {
    input.releaseAll();
    audio.playDialog?.() ?? audio.playSelect();
    G.dialogueUI.show({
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
    G.dialogueUI.show({
      speaker: speakerName,
      lines: formatDialogueLines(trainer.dialogueBefore, {
        playerName: state.playerName,
        rivalName: state.rivalName,
      }),
      onComplete: () => startTrainerBattle(trainer, true),
    });
    return;
  }

  const release = gameState.hold(GS.TRANSITION, 'battleStart');
  if (!release) return;
  try {
    await runTrainerBattleStart(trainer);
  } catch (err) {
    recoverFromFailedBattleStart(err);
  } finally {
    clearBattleTransition();
    release();
  }
}

async function runTrainerBattleStart(trainer) {
  const fromInterior = state.mode === 'INTERIOR';
  state.returnLocationId = fromInterior ? state.locationId || G.interiors?.activeRoomId || 'prof_lab' : 'overworld';
  state.returnInteriorPos =
    fromInterior && G.interiors?.trainerPos
      ? { x: G.interiors.trainerPos.x, z: G.interiors.trainerPos.z, yaw: G.interiors.trainerYaw ?? 0 }
      : null;
  state.returnDoorId = fromInterior ? G.interiors?.getExitReturnDoorId?.() || state.returnDoorId || null : null;

  state.mode = 'BATTLE';
  state.activeWildRef = null;
  state.activeBattleMeta = { mode: 'trainer', trainer, isLegendary: false };

  for (const slot of trainer.party || []) {
    if (slot.speciesId) state.joedexSeen?.add(slot.speciesId);
  }

  input.releaseAll();
  G.hud?.setDarkCaveMode?.(false);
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

  G.overworld.setActive(false);
  G.interiors?.setActive(false);
  G.hud.hide();
  setSunShadowBounds(22);

  const tx = trainer.x ?? trainer.pos?.x ?? G.overworld?.trainerPos?.x ?? PALLET_FLY_X;
  const tz = trainer.z ?? trainer.pos?.z ?? G.overworld?.trainerPos?.z ?? PALLET_FLY_Z;
  const battleBiome =
    trainer.interiorId === 'prof_lab' || trainer.isLabBattle
      ? 'lab'
      : trainer.isChampion || trainer.interiorId === 'indigo_league'
      ? 'summit'
      : trainer.isGymLeader || String(trainer.interiorId || '').endsWith('_gym')
      ? 'gym'
      : getBiomeAt(tx, tz);

  await G.battle.startBattle({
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
      if (G.battleUI) G.battleUI.show(bState, state.party, state.bag);
      else showBattleUIWhenReady(bState);
    },
  });
  await warmupSceneGpu(renderer, scene, camera, G.battle?.group || scene);
  renderer.render(scene, camera);
  await new Promise((r) => requestAnimationFrame(r));
}

export function handleBattleEnd(res = {}) {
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
    G.battle.setActive(false);
    G.battleUI?.hide();
    gameState.release('battleStart');
    clearBattleTransition();
    setCameraFov(44);
    enterOverworld();
    audio.playMusic(getOverworldTrack(G.hud.zoneName));
    ensureStateSet('storyFlags').add('old_man_tutorial_seen');
    state.joedexSeen?.add?.('weedlejoe');
    syncOverworldState();
    saveGame(false);
    G.hud.render(state);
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
      G.overworld.markWildDefeated(state.activeWildRef);
    }
    if (meta?.staticId) {
      ensureStateSet('defeatedStatics').add(meta.staticId);
      if (meta.staticId === 'tower_marowak') {
        ensureStateSet('storyFlags').add('marowak_calmed');
        state.storyFlags.add('tower_marowak_calmed');
        postCutsceneFn = () => G.interiors?.playTowerMarowakAscend?.();
      } else if (meta.staticId === 'static_snorlax_r16' || meta.staticId === 'static_snorlax_r12' || meta.staticId === 'static_snorlax') {
        G.overworld.markStaticDefeated?.(meta.staticId, { deferHide: true });
        postCutsceneFn = () => G.overworld?.playSnorlaxDeparture?.(meta.staticId);
      } else {
        G.overworld.markStaticDefeated?.(meta.staticId);
      }
      syncInteriorsState();
    }
    if (meta?.isLegendary || meta?.staticId === 'static_mewtwo' || caughtCreature.speciesId === 'omnijoe') {
      state.legendaryCaught = true;
      state.defeatedStatics?.add?.('static_mewtwo');
      G.overworld.markStaticDefeated?.('static_mewtwo');
      G.overworld.markLegendaryDefeated?.();
    }
  } else if (outcome === 'win') {
    if (state.activeWildRef) {
      G.overworld.markWildDefeated(state.activeWildRef);
    }
    if (meta?.staticId) {
      ensureStateSet('defeatedStatics').add(meta.staticId);
      if (meta.staticId === 'tower_marowak') {
        ensureStateSet('storyFlags').add('marowak_calmed');
        state.storyFlags.add('tower_marowak_calmed');
        postCutsceneFn = () => G.interiors?.playTowerMarowakAscend?.();
      } else if (meta.staticId === 'static_snorlax_r16' || meta.staticId === 'static_snorlax_r12' || meta.staticId === 'static_snorlax') {
        G.overworld.markStaticDefeated?.(meta.staticId, { deferHide: true });
        postCutsceneFn = () => G.overworld?.playSnorlaxDeparture?.(meta.staticId);
      } else {
        G.overworld.markStaticDefeated?.(meta.staticId);
      }
      syncInteriorsState();
    }
    if (meta?.isLegendary || meta?.staticId === 'static_mewtwo') {
      state.legendaryCaught = true;
      state.defeatedStatics?.add?.('static_mewtwo');
      G.overworld.markStaticDefeated?.('static_mewtwo');
      G.overworld.markLegendaryDefeated?.();
    }
    const wonTrainerId = trainerId || meta?.trainer?.id;
    if (wonTrainerId) {
      const tr = TRAINERS[wonTrainerId] || meta?.trainer;
      const shouldDepart = Boolean(tr?.despawnsOnDefeat);
      state.defeatedTrainers.add(wonTrainerId);
      if (shouldDepart) {
        G.interiors?.markTrainerDeparting?.(wonTrainerId);
      }
      G.overworld.markTrainerDefeated(wonTrainerId, { deferDeparture: shouldDepart });
      // After markTrainerDefeated: the overworld writes the shared defeatedTrainers Set, so a
      // repeatable trainer is removed again here or the rematch would be saved as beaten.
      if (tr?.repeatable) state.defeatedTrainers.delete(wonTrainerId);
      if (wonTrainerId === 'rival_lab') {
        state.labRivalDone = true;
        G.interiors?.markTrainerDeparting?.('rival_lab');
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
        G.hud.setToast(
          `Earned the ${badgeObj?.name || earnedBadgeId}${
            newlyEarnedTm && earnedTmItem ? ` & ${earnedTmItem.name}` : ''
          }! (+₽${prize})${payDaySuffix}`
        );
      } else if (newlyEarnedKeyItem && ITEMS[giftedKeyItemId]) {
        audio.playBadge?.() ?? audio.playCatchSuccess?.();
        G.hud.setToast(
          `Defeated ${trainerDisplayName || 'Trainer'} & received ${ITEMS[giftedKeyItemId].name}! (+₽${prize})${payDaySuffix}`
        );
      } else if (newlyEarnedTm && earnedTmItem) {
        G.hud.setToast(`Received ${earnedTmItem.name}! (+₽${prize})${payDaySuffix}`);
      } else if (prize > 0) {
        G.hud.setToast(`Defeated ${trainerDisplayName || 'Trainer'}! Earned ₽${prize}!${payDaySuffix}`);
      } else if (payDayBonus > 0) {
        G.hud.setToast(`Picked up ₽${payDayBonus.toLocaleString()} scattered by Pay Day!`);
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
        postCutsceneFn = () => G.interiors?.playLabRivalExit?.();
      } else if (tr?.despawnsOnDefeat) {
        postCutsceneFn = () =>
          finalReturnLoc === 'overworld'
            ? G.overworld?.playTrainerDeparture?.(wonTrainerId)
            : G.interiors?.playIndoorTrainerDeparture?.(wonTrainerId);
      }
    } else if (rewardMoney > 0) {
      state.money = (state.money ?? 0) + rewardMoney;
      G.hud.setToast(`Victory! Earned ₽${rewardMoney}!${payDaySuffix}`);
    } else if (payDayBonus > 0) {
      G.hud.setToast(`Picked up ₽${payDayBonus.toLocaleString()} scattered by Pay Day!`);
    }
  } else if (outcome === 'calmed_doll' || res.calmedWithDoll) {
    if (state.activeWildRef) {
      G.overworld.markWildDefeated(state.activeWildRef);
    }
    if (meta?.staticId === 'tower_marowak') {
      ensureStateSet('defeatedStatics').add('tower_marowak');
      ensureStateSet('storyFlags').add('marowak_calmed');
      state.storyFlags.add('tower_marowak_calmed');
      postCutsceneFn = () => G.interiors?.playTowerMarowakAscend?.();
      syncInteriorsState();
      G.hud.setToast("Tossed a Joe Doll! Marowakjoe's spirit was calmed!");
    }
  } else if (outcome === 'blackout') {
    const failedTrainerId = trainerId || meta?.trainer?.id;
    if (failedTrainerId === 'rival_lab') {
      state.labRivalDone = true;
      state.defeatedTrainers.add('rival_lab');
      G.interiors?.markTrainerDeparting?.('rival_lab');
      healParty({ silent: true });
      finalReturnLoc = 'prof_lab';
      finalReturnPos = state.returnInteriorPos || 'keep';
      finalReturnDoorId = 'prof_lab';
      G.hud.setToast('What a close match! Party healed for the road ahead!');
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
      postCutsceneFn = () => G.interiors?.playLabRivalExit?.();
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
      G.hud.setToast(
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
      G.overworld.markStaticDefeated?.(meta.staticId, { deferHide: true });
      postCutsceneFn = () => G.overworld?.playSnorlaxDeparture?.(meta.staticId);
      postDialog = {
        speaker: 'Snorlajoe',
        lines: ['Snorlajoe yawned loudly and retreated into the mountains!'],
      };
    }
  } else if (payDayBonus > 0) {
    G.hud.setToast(`Picked up ₽${payDayBonus.toLocaleString()} scattered by Pay Day!`);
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
          ensureHallOfFameUI()
            .then((ui) => ui.open(state))
            .catch(() => {
              // loadLazy() showed the error; don't strand the Champion in HALL_OF_FAME mode.
              if (state.mode !== 'HALL_OF_FAME') return;
              resetLeagueGauntlet();
              G.overworld?.setTrainerPosition?.(PALLET_FLY_X, PALLET_FLY_Z, Math.PI);
              enterOverworld();
              saveGame(false);
            });
        };
        const runOakThenHof = () => {
          if (G.interiors?.playChampionOakEntrance) {
            G.interiors.playChampionOakEntrance({
              showDialogue: (opts) => G.dialogueUI.show(opts),
              playerName: state.playerName,
              rivalName: state.rivalName,
              onEnterHallOfFame: openHof,
            });
          } else {
            openHof();
          }
        };
        if (postDialog) {
          G.dialogueUI.show({
            ...postDialog,
            onComplete: runOakThenHof,
          });
        } else {
          runOakThenHof();
        }
      } else if (postDialog) {
        G.dialogueUI.show({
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

  let releasePostBattleHold = null;
  const releasePostHold = () => {
    releasePostBattleHold?.();
    releasePostBattleHold = null;
  };
  if ((outcome === 'caught' && caughtCreature) || moveLearnQueue.length > 0) {
    releasePostBattleHold = gameState.hold(GS.FIELD_SCRIPT, 'postBattleModalLoad', {
      exclusive: false,
      freezeWorld: true,
      watchdogMs: 0,
    });
    restoreLocation();
  }

  if (outcome === 'caught' && caughtCreature) {
    ensureCatchModalUI()
      .then((ui) => {
        ui.open({
          creature: caughtCreature,
          isNewSpecies: wasNewSpecies,
          onComplete: () => {
            const displayName = getDisplayName(caughtCreature);
            if (caughtPlacement?.location === 'pcBox') {
              G.hud.setToast(`Party full! ${displayName} sent to Joe-Center PC Box!`);
            } else {
              G.hud.setToast(`${displayName} joined your party!`);
            }
            saveGame(false);
            G.hud.render(state);
            runMovesThenEvolutions();
          },
        });
        releasePostHold();
      })
      .catch(() => {
        releasePostHold();
        // loadLazy() showed the error; the catch itself is already saved, carry on.
        runMovesThenEvolutions();
      });
  } else {
    Promise.resolve(runMovesThenEvolutions()).finally(releasePostHold);
  }
}
