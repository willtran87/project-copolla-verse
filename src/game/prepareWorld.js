/**
 * Second boot phase: load world models and lazily-imported world/battle modules, then construct the overworld, interiors, minimap and battle scene with their callbacks.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as creaturesMod from '../data/creatures.js';
import { TRAINERS } from '../data/trainers.js';
import { getDungeonEncounterZone } from '../data/kantoEncounters.js';
import { preloadAllModels } from '../engine/assetLoader.js';
import { warmupSceneGpu } from '../engine/gpuWarmup.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { G } from './context.js';
import { camera, renderer, scene, setFoliageHandler, vfx } from './scene.js';
import { badgeCount, ensureStateSet, hasKeyItem, state } from './state.js';
import { playRoomFade } from './transitions.js';
import { gameState } from './gameState.js';
import { loadLazy } from './lazyLoad.js';
import { ensureGameplayFlows } from './lazyFlows.js';
import { ensureBattleUI } from './lazyUI.js';
import { applyOptions, saveGame } from '../flows/saveFlow.js';
import {
  bindWorldLayersToStore,
  handleWorldStoryFlag,
  recordVisitedLandmark,
  syncInteriorsState,
  syncOverworldState,
} from './worldSync.js';
import { getInteriorTrack, getOverworldTrack, getTrainerEncounterTrack } from './music.js';
import { enterInterior, enterOverworld } from './modes.js';
const {
  awardCreatureXp,
} = creaturesMod;

export async function prepareWorld() {
  G.loadingScreen.setProgress(0, G.remainingWorldUrls.length, 'Loading Copolla Region...');
  const [
    _worldLoadResult,
    { Overworld, getDoorExitPosition: realGetDoorExitPosition },
    { InteriorManager },
    { MinimapRenderer },
    { BattleScene },
    _battleUIInst,
    {
      startWildEncounter,
      startTrainerBattle,
      handleBattleEnd,
      handlePoisonStep,
      handleSafariStep,
      handleInteract,
      testInteractionCounts,
    },
  ] = await Promise.all([
    preloadAllModels(G.remainingWorldUrls, (loaded, total) => {
      G.loadingScreen.setProgress(loaded, total, 'Loading Copolla Region...');
    }),
    loadLazy('The overworld', () => import('../world/overworld.js')),
    loadLazy('Buildings and caves', () => import('../world/interiors.js')),
    loadLazy('The minimap', () => import('../world/minimap.js')),
    loadLazy('The battle scene', () => import('../battle/battleScene.js')),
    ensureBattleUI(),
    ensureGameplayFlows(),
  ]);
  G.getDoorExitPosition = realGetDoorExitPosition;

  G.overworld = new Overworld(scene, camera, vfx, {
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
    if (!targetRoom || state.mode !== 'OVERWORLD' || !gameState.canWalk()) {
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
    } else if (
      (doorId === 'cerulean_trashed_house' || doorId === 'cerulean_trashed_back') &&
      !state.storyFlags.has('bill_helped')
    ) {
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
      G.overworld.doorCooldown = 1.0;
      if (door?.exitX !== undefined && door?.exitZ !== undefined && G.overworld?.trainerPos) {
        const dist = Math.hypot(G.overworld.trainerPos.x - door.x, G.overworld.trainerPos.z - door.z);
        if (dist < 1.1) {
          G.overworld.setTrainerPosition(door.exitX, door.exitZ, door.exitYaw ?? 0);
        }
      }
    };

    if (blockedMsg) {
      nudgeBackFromDoor();
      audio.playBump?.() ?? audio.playDialog?.();
      G.dialogueUI.show({
        speaker: blockedSpeaker,
        lines: blockedMsg,
      });
      return;
    }

    if (doorId === 'pewter_museum') {
      nudgeBackFromDoor();
      audio.playSelect?.();
      G.choiceModal.open({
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
              G.hud.render(state);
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
      audio.playMusic(getOverworldTrack(G.hud.zoneName));
      G.hud.render(state);
    }
    saveGame(false);
  },
  onBikeAutoMount: (active) => {
    state.bikeActive = Boolean(active);
    audio.playMusic?.(getOverworldTrack(G.hud.zoneName));
    G.hud.setToast('Entered Cycling Road — mounted Bicycle!');
    G.hud.render(state);
  },
  onNoStarterBlocked: () => {
    if (state.mode !== 'OVERWORLD' || !gameState.canWalk()) return;
    input.releaseAll();
    audio.playExclamation?.() ?? audio.playAlert?.() ?? audio.playDialog?.() ?? audio.playSelect?.();
    audio.playMusic('meetProfOak');
    G.overworld.playPalletOakRescueCutscene({
      showDialogue: (opts) => G.dialogueUI.show(opts),
      onEnterLab: () => {
        audio.playDoorEnter?.();
        playRoomFade(
          () => {
            enterInterior('prof_lab', 'default', 'prof_lab');
            G.interiors
              ?.playLabOakArrival?.({
                showDialogue: (opts) => G.dialogueUI.show(opts),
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
    if (state.mode !== 'OVERWORLD' || !gameState.canWalk()) return;
    input.releaseAll();
    audio.playMusic('museumGuy');
    Promise.resolve(
      G.overworld.playPewterGuideEscortCutscene?.({
        showDialogue: (opts) => G.dialogueUI.show(opts),
      })
    ).finally(() => {
      if (state.mode === 'OVERWORLD') {
        audio.playMusic(getOverworldTrack(G.hud.zoneName));
      }
    });
  },
  getLeadLevel: () => {
    const lead = state.party.find((c) => c && c.hp > 0) || state.party[0];
    return lead?.level ?? 1;
  },
  onRepelStep: (remaining) => {
    state.repelSteps = Math.max(0, Math.floor(remaining || 0));
    if (state.mode === 'OVERWORLD') G.hud.render(state);
  },
  onRepelWoreOff: () => {
    state.repelSteps = 0;
    G.hud.setToast("Repel's effect wore off!");
    saveGame(false);
    if (state.mode === 'OVERWORLD') G.hud.render(state);
  },
  onShrineProximity: (near) => {
    G.hud.nearShrine = near;
    if (state.mode === 'OVERWORLD') G.hud.render(state);
  },
  onInteractionPrompt: (promptObj) => {
    G.hud.interactionPrompt = promptObj;
    if (state.mode === 'OVERWORLD') G.hud.render(state);
  },
  onZoneChange: (zone) => {
    G.hud.zoneName = zone;
    recordVisitedLandmark(zone);
    if (state.mode === 'OVERWORLD') {
      audio.playMusic(getOverworldTrack(zone));
      G.hud.render(state);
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
    G.hud.setToast('You need a Bicycle to ride on Cycling Road!');
  },
  onNearbyCreature: (label) => {
    if (G.hud.nearbyLabel !== label) {
      G.hud.nearbyLabel = label;
      if (state.mode === 'OVERWORLD') G.hud.render(state);
    }
  },
});

G.interiors = new InteriorManager(scene, camera, vfx, {
  onStoryFlag: (flag, value = true) => handleWorldStoryFlag(flag, value),
  onToast: (msg) => G.hud?.setToast(msg),
  onPoisonStep: () => handlePoisonStep(),
  onSafariStep: () => handleSafariStep(),
  onInteract: (prompt) => handleInteract(prompt),
  onInteractionPrompt: (promptObj) => {
    G.hud.interactionPrompt = promptObj;
    if (state.mode === 'INTERIOR') G.hud.render(state);
  },
  onZoneChange: (label) => {
    G.hud.zoneName = label;
    if (state.mode === 'INTERIOR') G.hud.render(state);
  },
  onTriggerEncounter: (spId, lvl, ref, zone) => {
    if (state.mode !== 'INTERIOR' || !gameState.canEncounter()) {
      return;
    }
    const dZone = zone || getDungeonEncounterZone(state.locationId || G.interiors?.activeRoomId);
    startWildEncounter(spId, lvl, ref, { mode: 'wild', biome: dZone?.biome || 'cave' });
  },
  onRequestWarp: ({ toRoom, spawnKey }) => {
    if (state.mode !== 'INTERIOR' || !gameState.canWalk()) {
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
    if (state.mode !== 'INTERIOR' || !gameState.canWalk()) {
      return;
    }
    input.releaseAll();
    const exitPos = G.overworld?.getDoorExitPosition?.(fromRoomId) || G.getDoorExitPosition(fromRoomId);
    const exitZone =
      G.overworld?._computeZoneLabel?.(G.overworld?._getZoneAt?.(exitPos.x, exitPos.z)) ||
      G.overworld?.currentZoneName ||
      'Pallet Town';
    audio.playDoorEnter?.();
    playRoomFade(() => {
      G.overworld.setTrainerPosition(exitPos.x, exitPos.z, exitPos.yaw ?? 0);
      enterOverworld();
      saveGame(false);
      if (
        (fromRoomId === 'ss_anne' || fromRoomId === 'vermilion_dock') &&
        state.storyFlags.has('got_hm01_cut') &&
        !state.storyFlags.has('ss_anne_departed')
      ) {
        setTimeout(() => {
          G.overworld
            .playSSAnneDepartureCutscene({
              showDialogue: (opts) => G.dialogueUI.show(opts),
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
    if (state.mode !== 'INTERIOR' || !gameState.canWalk()) return;
    input.releaseAll();
    audio.playDialog?.() ?? audio.playSelect?.();
    G.dialogueUI.show({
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
    if (!gameState.canWalk()) return;
    G.interiors.playLabRivalApproach({
      onStartBattle: () => startTrainerBattle(TRAINERS.rival_lab),
    });
  },
  onTrainerSpotted: (trainer) => {
    input.releaseAll();
    audio.playExclamation?.();
    audio.playMusic(getTrainerEncounterTrack(trainer));
  },
  onTriggerTrainerBattle: (trainerData) => {
    if (state.mode !== 'INTERIOR' || !gameState.canEncounter()) {
      return;
    }
    startTrainerBattle(trainerData);
  },
});

  G.battle = new BattleScene(scene, camera, vfx, {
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

  G.minimap = new MinimapRenderer(G.hud.getMinimapCanvas());

  G.overworld.setActive(false);
  G.interiors.setActive(false);
  G.battle.setActive(false);

  G.loadingScreen.setProgress(G.remainingWorldUrls.length, G.remainingWorldUrls.length, 'Building Copolla Region stages...');
  await Promise.all([
    G.overworld.init(),
    G.interiors.init(),
  ]);
  // From here on the world layers read and write the one `state` (no copies to sync).
  bindWorldLayersToStore();

  // Adaptive quality steps foliage density with the quality level (applyOptions applies the
  // current level right below).
  setFoliageHandler((foliage) => G.overworld?.applyGraphicsQuality?.(foliage));
  applyOptions(state.options, { persist: false });

  const isOverworldActive = state.mode === 'OVERWORLD';
  const isInteriorActive = state.mode === 'INTERIOR';
  const isBattleActive = state.mode === 'BATTLE' || state.mode === 'TRAINER_BATTLE';
  G.overworld.setActive(isOverworldActive);
  G.interiors.setActive(isInteriorActive);
  G.battle.setActive(isBattleActive);

  try {
    G.overworld.group.visible = true;
    try {
      await warmupSceneGpu(renderer, scene, camera, G.overworld.group);
    } finally {
      if (state.mode !== 'OVERWORLD') {
        G.overworld.group.visible = false;
      }
    }

    G.interiors.group.visible = true;
    const prevRoomVis = [];
    try {
      for (const rId of ['bedroom_2f', 'prof_lab']) {
        const rm = G.interiors.ensureRoomBuilt?.(rId) || G.interiors.rooms?.get?.(rId);
        if (rm?.group) {
          prevRoomVis.push([rm.group, rm.group.visible]);
          rm.group.visible = true;
        }
      }
      await warmupSceneGpu(renderer, scene, camera, G.interiors.group);
    } finally {
      for (const [grp, wasVis] of prevRoomVis) grp.visible = wasVis;
      if (state.mode !== 'INTERIOR') {
        G.interiors.group.visible = false;
      }
    }

    if (typeof vfx?.prewarmAsync === 'function') {
      await vfx.prewarmAsync(renderer, camera);
    } else {
      vfx?.prewarm?.(renderer, camera);
    }
    if (typeof G.battle?.prewarmAsync === 'function') {
      await G.battle.prewarmAsync(renderer, camera);
    } else {
      G.battle?.prewarm?.(renderer, camera);
    }
  } catch (err) {
    console.warn('Prewarm skipped:', err);
  } finally {
    G.overworld.setActive(state.mode === 'OVERWORLD');
    G.interiors.setActive(state.mode === 'INTERIOR');
    G.battle.setActive(state.mode === 'BATTLE' || state.mode === 'TRAINER_BATTLE');
    if (state.mode === 'OPENING') {
      G.overworld.group.visible = false;
      G.interiors.group.visible = false;
    }
  }

  G.worldReady = true;
}
