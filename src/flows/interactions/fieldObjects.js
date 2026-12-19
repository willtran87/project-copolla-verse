/**
 * handleInteract sub-handler: world gates, water edges, Cut bushes, Strength boulders, trash cans, quiz
 * machine, Rocket poster, Mansion switch, Tower Marowak, card keys/doors, Dojo pedestals, fossil revive,
 * signs. (Split out of main.js; dispatched from ./index.js.)
 */
import * as creaturesMod from '../../data/creatures.js';
import { formatDialogueLines, TRAINERS } from '../../data/trainers.js';
import { HM_REQUIREMENTS } from '../../data/kantoMapData.js';
import { audio } from '../../engine/audio.js';
import { input } from '../../engine/input.js';
import { addCreatureToCollection } from '../../engine/saveSystem.js';
import { G } from '../../game/context.js';
import {
  addKeyItem,
  ensureStateSet,
  getBestFishingRod,
  getHmUserName,
  hasBadge,
  hasKeyItem,
  state,
} from '../../game/state.js';
import { saveGame } from '../saveFlow.js';
import { syncInteriorsState, syncOverworldState } from '../../game/worldSync.js';
import { getOverworldTrack } from '../../game/music.js';
import { startTrainerBattle, startWildEncounter } from '../battleFlow.js';
import { startFishingWithRod } from '../fieldMoves.js';
import { handleFossilRevive, tryGiveDrinkToSaffronGuard } from '../npcEvents.js';
const {
  SPECIES,
  createCreatureInstance,
} = creaturesMod;

/** World gates, water edges, Cut bushes, Strength boulders, trash cans, quiz machine, Rocket poster, Mansion switch, Tower Marowak, card keys/doors, Dojo pedestals, fossil revive, signs. Returns true when the prompt was handled. */
export function handleFieldObjectInteract(prompt) {
  if (prompt.kind === 'world_gate') {
    const gate = prompt.gate;
    if (gate?.flagOrCondition === 'saffron_unlocked' && tryGiveDrinkToSaffronGuard(gate)) {
      return true;
    }
    audio.playDialog?.() ?? audio.playSelect();
    G.dialogueUI.show({
      speaker: gate?.blockedSpeaker || gate?.name || 'Guard',
      lines: formatDialogueLines(
        gate?.blockedLines || ['The path ahead is currently closed!'],
        { playerName: state.playerName, rivalName: state.rivalName }
      ),
    });
    return true;
  }

  if (prompt.kind === 'water_edge') {
    const canSurf = Boolean(
      prompt.canSurf ||
        (hasKeyItem('hm03_surf') && hasBadge(HM_REQUIREMENTS.hm03_surf || 'soul_badge'))
    );
    const rodId = prompt.rodId || getBestFishingRod();
    const canFish = Boolean(prompt.canFish || rodId);
    if (canSurf) {
      if (G.hmFieldBusy) return true;
      G.hmFieldBusy = true;
      input.releaseAll();
      G.dialogueUI.show({
        speaker: 'HM03 SURF',
        lines: [`${getHmUserName()} got on the water with SURF!`],
        onComplete: async () => {
          try {
            audio.playSplash?.();
            await new Promise((r) => setTimeout(r, 240));
            state.bikeActive = false;
            state.surfActive = true;
            G.overworld.setSurfActive(true);
            audio.playMusic(getOverworldTrack(G.hud.zoneName));
            G.hud.setToast('Surfing on Copolla waters!');
            saveGame(false);
            G.hud.render(state);
          } finally {
            G.hmFieldBusy = false;
          }
        },
        onCancel: () => {
          G.hmFieldBusy = false;
        },
      });
      return true;
    }
    if (canFish) {
      startFishingWithRod(rodId);
      return true;
    }
    audio.playDialog?.() ?? audio.playSelect();
    G.dialogueUI.show({
      speaker: 'Deep Water',
      lines: [
        'The water is deep blue and inviting! With HM03 SURF (Safari Zone Secret House) and Fuchsia’s Soul Badge, you can Surf across!',
        'You can also cast a line here once you get a Fishing Rod from the Fishing Gurus!',
      ],
    });
    return true;
  }

  if (prompt.kind === 'cut_bush') {
    const canCut = hasKeyItem('hm01_cut') && hasBadge(HM_REQUIREMENTS.hm01_cut || 'cascade_badge');
    if (canCut) {
      if (G.hmFieldBusy) return true;
      G.hmFieldBusy = true;
      input.releaseAll();
      const isInterior = state.mode === 'INTERIOR';
      G.dialogueUI.show({
        speaker: 'HM01 CUT',
        lines: [`${getHmUserName()} hacked away with CUT!`],
        onComplete: async () => {
          try {
            audio.playCut?.();
            await new Promise((r) => setTimeout(r, 280));
            ensureStateSet('cutBushesCleared').add(prompt.id);
            if (isInterior) {
              G.interiors?.markCutBushCleared?.(prompt.id);
            } else {
              G.overworld?.markCutBushCleared?.(prompt.id);
            }
            syncOverworldState();
            syncInteriorsState();
            saveGame(false);
            G.hud.setToast('Cut down the thorny bush!');
            G.hud.render(state);
          } finally {
            G.hmFieldBusy = false;
          }
        },
        onCancel: () => {
          G.hmFieldBusy = false;
        },
      });
      return true;
    }
    audio.playDialog?.() ?? audio.playSelect();
    G.dialogueUI.show({
      speaker: 'Thorny Bush',
      lines: [
        'This thorny tree can be cut down!',
        'Requires HM01 CUT (from S.S. Anne Captain in Vermilion) and the Cascade Badge (Cerulean Gym).',
      ],
    });
    return true;
  }

  if (prompt.kind === 'strength_boulder') {
    const canPush = hasKeyItem('hm04_strength') && hasBadge(HM_REQUIREMENTS.hm04_strength || 'rainbow_badge');
    if (canPush) {
      if (G.hmFieldBusy) return true;
      G.hmFieldBusy = true;
      input.releaseAll();
      const userName = getHmUserName();
      G.dialogueUI.show({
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
            G.interiors?.markBoulderPushed?.(prompt.id);
            syncInteriorsState();
            saveGame(false);
            G.hud.setToast('Used HM04 Strength to push the heavy boulder!');
            G.hud.render(state);
          } finally {
            G.hmFieldBusy = false;
          }
        },
        onCancel: () => {
          G.hmFieldBusy = false;
        },
      });
      return true;
    }
    audio.playDialog?.() ?? audio.playSelect();
    G.dialogueUI.show({
      speaker: 'Heavy Boulder',
      lines: [
        'A massive cavern boulder blocks the passage!',
        'Requires HM04 STRENGTH (Safari Warden in Fuchsia City) and the Rainbow Badge (Celadon Gym).',
      ],
    });
    return true;
  }

  if (prompt.kind === 'trash_can') {
    const res = prompt.result || G.interiors?.solveTrashCan?.(prompt.canIndex ?? prompt.index);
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
    G.dialogueUI.show({
      speaker: prompt.npc?.name || 'Trash Can',
      lines: [res?.message || prompt.npc?.dialogue?.[0] || 'Nope! There is only trash here.'],
    });
    return true;
  }

  if (prompt.kind === 'quiz_machine') {
    const idx = Number(prompt.quizIndex ?? 0);
    const alreadySolved = Boolean(prompt.solved || G.interiors?.isCinnabarChamberOpen?.(idx));
    if (alreadySolved) {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: 'Cinnabar Quiz Machine',
        lines: [`Quiz Machine #${idx + 1} is already solved! The laser barrier ahead is open.`],
      });
      return true;
    }
    audio.playSelect();
    G.quizModal.open({
      quizIndex: idx,
      question: prompt.question || `Quiz Question #${idx + 1}`,
      choices: prompt.choices || [],
      correctIndex: prompt.correctIndex ?? 0,
      trainerId: prompt.trainerId,
      onAnswer: (choiceIdx) => {
        if (choiceIdx === (prompt.correctIndex ?? 0)) {
          G.interiors?.solveCinnabarQuiz?.(idx);
          state.storyFlags.add(`cinnabar_quiz_${idx}`);
          audio.playBadge?.();
          syncInteriorsState();
          saveGame(false);
          G.hud.setToast(`Correct! Cinnabar Gym barrier #${idx + 1} opened!`);
          G.hud.render(state);
          G.dialogueUI.show({
            speaker: 'Cinnabar Quiz Machine',
            lines: ['DING DING DING! Correct answer! The chamber barrier deactivated!'],
          });
        } else {
          audio.playExclamation?.() ?? audio.playBump?.();
          const tr = prompt.trainerId ? TRAINERS[prompt.trainerId] : null;
          if (tr && !state.defeatedTrainers.has(tr.id)) {
            startTrainerBattle(tr);
          } else {
            G.dialogueUI.show({
              speaker: 'Cinnabar Quiz Machine',
              lines: ['BZZT! Incorrect answer! Try again!'],
            });
          }
        }
      },
    });
    return true;
  }

  if (prompt.kind === 'rocket_poster') {
    if (!state.defeatedTrainers.has('corner_poster_grunt') && !G.interiors?.isRocketPosterOpened?.()) {
      startTrainerBattle(TRAINERS.corner_poster_grunt);
      return true;
    }
    if (!prompt.opened) {
      G.interiors?.openRocketPoster?.();
    }
    state.storyFlags.add('rocket_poster_opened');
    audio.playSwitch?.() ?? audio.playStairs?.();
    syncInteriorsState();
    saveGame(false);
    G.dialogueUI.show({
      speaker: prompt.npc?.name || 'Team Rocket Poster',
      lines: prompt.npc?.dialogue || [
        "Hey! A switch behind the poster! Let's push it! A secret staircase appeared!",
      ],
    });
    return true;
  }

  if (prompt.kind === 'mansion_switch') {
    const active = typeof prompt.active === 'boolean' ? prompt.active : G.interiors?.toggleMansionSwitch?.();
    audio.playSwitch?.();
    G.dialogueUI.show({
      speaker: prompt.npc?.name || 'Mewtwojoe Statue Switch',
      lines: prompt.npc?.dialogue || [
        `Pressed the secret switch! The Mansion security doors ${active ? 'shifted open' : 'reset'}!`,
      ],
    });
    return true;
  }

  if (prompt.kind === 'tower_marowak') {
    const hasScope = hasKeyItem('silph_scope') || Boolean(prompt.hasSilphScope);
    if (!hasScope) {
      if ((state.bag?.poke_doll ?? 0) > 0) {
        audio.playSelect?.();
        G.choiceModal.open({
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
                G.interiors?.playTowerMarowakAscend?.();
                audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect?.();
                syncOverworldState();
                syncInteriorsState();
                saveGame(false);
                G.hud.setToast("Tossed a Joe Doll! Marowakjoe's spirit was calmed!");
                G.hud.render(state);
              },
            },
            {
              label: 'Step Back',
              onSelect: () => {},
            },
          ],
        });
        return true;
      }
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: 'Restless Ghost',
        lines: ['GET OUT... GET OUT... (Need Silph Scope from Celadon Rocket Hideout!)'],
      });
      return true;
    }
    audio.playAlert?.();
    G.dialogueUI.show({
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
          G.interiors?.calmTowerMarowak?.();
          state.storyFlags.add('marowak_calmed');
          state.storyFlags.add('tower_marowak_calmed');
          syncInteriorsState();
          saveGame(false);
        }
      },
    });
    return true;
  }

  if (prompt.kind === 'card_key_pickup') {
    addKeyItem('card_key');
    G.interiors?.pickupSilphCardKey?.();
    state.storyFlags.add('silph_card_key_taken');
    audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
    syncOverworldState();
    syncInteriorsState();
    saveGame(false);
    G.hud.setToast('Found the Silph Co. Card Key!');
    G.hud.render(state);
    G.dialogueUI.show({
      speaker: prompt.npc?.name || 'Silph Card Key',
      lines: formatDialogueLines(
        prompt.npc?.dialogue || [
          '{PLAYER} found the Silph Co. CARD KEY! It unlocks the executive boardroom door!',
        ],
        { playerName: state.playerName, rivalName: state.rivalName }
      ),
    });
    return true;
  }

  if (prompt.kind === 'card_key_door') {
    const hasCardKey = hasKeyItem('card_key') || Boolean(prompt.hasCardKey);
    if (hasCardKey) {
      G.interiors?.openSilphCardDoor?.();
      state.storyFlags.add('silph_card_door_open');
      audio.playSwitch?.();
      syncInteriorsState();
      saveGame(false);
      G.hud.setToast('Unlocked the Silph Co. security door with Card Key!');
      G.hud.render(state);
      G.dialogueUI.show({
        speaker: prompt.npc?.name || 'Silph Security Door',
        lines: prompt.npc?.dialogue || ['BEEP! Used the CARD KEY to unlock the boardroom door!'],
      });
    } else {
      audio.playBump?.() ?? audio.playDialog?.();
      G.dialogueUI.show({
        speaker: prompt.npc?.name || 'Silph Security Door',
        lines: prompt.npc?.dialogue || ['It is locked with a CARD KEY! Search the West Wing of Silph Co. HQ!'],
      });
    }
    return true;
  }

  if (prompt.kind === 'dojo_pedestal') {
    if (!state.defeatedTrainers.has('karate_master')) {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: 'Fighting Dojo Pedestal',
        lines: ['Defeat Blackbelt Koichi Joe first before claiming a Fighting Dojo disciple!'],
      });
      return true;
    }
    if (state.storyFlags.has('dojo_mon_taken') || state.storyFlags.has('dojo_disciple_taken')) {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: 'Fighting Dojo Pedestal',
        lines: ['The pedestal is empty—you have already chosen your Fighting Dojo disciple!'],
      });
      return true;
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
    G.hud.setToast(`Claimed Lv.30 ${monName}${whereMsg}!`);
    G.hud.render(state);
    G.dialogueUI.show({
      speaker: 'Fighting Dojo Pedestal',
      lines: [`${state.playerName} chose Lv.30 ${monName} as your Fighting Dojo disciple!${whereMsg}`],
    });
    return true;
  }

  if (prompt.kind === 'fossil_revive') {
    handleFossilRevive(prompt.npc || prompt.storyNpc);
    return true;
  }

  if (prompt.kind === 'sign' && prompt.sign) {
    audio.playDialog?.() ?? audio.playSelect();
    G.dialogueUI.show({
      speaker: prompt.sign.title || 'Route Sign',
      lines: formatDialogueLines(prompt.sign.lines || [], {
        playerName: state.playerName,
        rivalName: state.rivalName,
      }),
    });
    return true;
  }
  return false;
}
