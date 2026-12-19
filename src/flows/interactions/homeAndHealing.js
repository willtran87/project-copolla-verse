/**
 * handleInteract sub-handler: bedroom PC/TV, Mom, PC terminal, starter balls, lab rival, gym statues,
 * healing, Old Man tutorial, Link Colosseum/trade terminals. (Split out of main.js; dispatched from ./index.js.)
 */
import * as creaturesMod from '../../data/creatures.js';
import { BADGES, formatDialogueLines, getCounterStarter, NPCS, TRAINERS } from '../../data/trainers.js';
import { audio } from '../../engine/audio.js';
import { input } from '../../engine/input.js';
import { addCreatureToCollection } from '../../engine/saveSystem.js';
import { G } from '../../game/context.js';
import { hasBadge, state } from '../../game/state.js';
import { gameState, GS } from '../../game/gameState.js';
import { ensurePCBoxUI, ensureStarterSelect } from '../../game/lazyUI.js';
import { saveGame } from '../saveFlow.js';
import { healParty, syncInteriorsState, syncOverworldState } from '../../game/worldSync.js';
import { startTrainerBattle } from '../battleFlow.js';
import { runLinkColosseumBattle, runLinkTradeTerminal, runOldManTutorial, showNpcDialogue } from '../npcEvents.js';
const {
  SPECIES,
  createCreatureInstance,
} = creaturesMod;

let openingStarterPreview = false;

/** Bedroom PC/TV, Mom, PC terminal, starter balls, lab rival, gym statues, healing, Old Man tutorial, Link Colosseum/trade terminals. Returns true when the prompt was handled. */
export function handleHomeAndHealingInteract(prompt) {
  if (prompt.kind === 'bedroom_pc') {
    if (!state.bedroomPotionTaken) {
      state.bedroomPotionTaken = true;
      state.bag.potion = (state.bag.potion ?? 0) + 1;
      audio.playPcBoot?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
      saveGame(false);
      G.hud.setToast('Retrieved 1x Potion from your PC!');
      G.hud.render(state);
      G.dialogueUI.show({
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
      G.dialogueUI.show({
        speaker: `${state.playerName}'s PC`,
        lines: ['Item Storage is empty! Head downstairs and visit Prof. Joe.'],
      });
    }
    return true;
  }

  if (prompt.kind === 'bedroom_tv') {
    audio.playDialog?.() ?? audio.playSelect();
    G.dialogueUI.show({
      speaker: 'TV',
      lines: [
        "There's a movie on TV! Four kids are walking on railroad tracks...",
        'Better get going too!',
      ],
    });
    return true;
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
      G.hud.setToast('Mama Joe healed your party to full HP & PP!');
      G.hud.render(state);
      G.dialogueUI.show({
        speaker: momNpc?.name || 'Mama Joe',
        lines: [
          `${state.playerName}! You and your Copollamons are looking great!`,
          'Take a quick rest right here... All healed up and ready to go!',
        ],
      });
    } else {
      G.dialogueUI.show({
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
    return true;
  }

  if (prompt.kind === 'pc_terminal') {
    audio.playPcBoot?.() ?? audio.playSelect();
    ensurePCBoxUI().then((ui) => ui.open(state));
    return true;
  }

  if (prompt.kind === 'starter_ball' && prompt.speciesId) {
    if (state.hasStarter) return true;
    if (!state.storyFlags?.has?.('oak_lab_escort_done')) {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: 'Prof. Joe',
        lines: ['Those are Copollaballs! Better wait for Prof. Joe before touching them!'],
      });
      return true;
    }
    if (openingStarterPreview || G.starterUI?.isPreviewOpen) return true;
    audio.playSelect();
    openingStarterPreview = true;
    ensureStarterSelect()
      .then((ui) => {
        if (state.mode !== 'INTERIOR' || !gameState.canWalk() || state.hasStarter || ui.isPreviewOpen) return;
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
            G.hud.setToast(`${starter.name} joined ${state.playerName}'s party!`);
            G.hud.render(state);

            G.dialogueUI.show({
              speaker: 'Prof. Joe',
              lines: formatDialogueLines(
                [
                  `So, you want the ${SPECIES[pickedId]?.type || ''} Copollamon ${starter.name}? Take these 10 Joeballs and your Joedex!`,
                ],
                { playerName: state.playerName, rivalName: state.rivalName }
              ),
              onComplete: () => {
                G.interiors?.playLabStarterRivalPick?.(state.rivalStarterId, {
                  showDialogue: (opts) => G.dialogueUI.show(opts),
                  playerName: state.playerName,
                  rivalName: state.rivalName,
                });
              },
            });
          },
          onCancel: () => {},
        });
      })
      .finally(() => {
        openingStarterPreview = false;
      });
    return true;
  }

  if (prompt.kind === 'lab_rival_trigger') {
    startTrainerBattle(prompt.trainer || TRAINERS.rival_lab);
    return true;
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
    G.dialogueUI.show({
      speaker: `${gymLabel} STATUE`,
      lines: [
        `${gymLabel} - Leader: ${leaderLabel}`,
        `WINNING TRAINERS: ${certified.join(', ')}`,
        `${badgeName} Status: ${earned ? 'EARNED!' : 'NOT YET EARNED'}`,
      ],
    });
    return true;
  }

  if (prompt.kind === 'heal_pad') {
    healParty();
    G.hud.setToast('Purified Sanctuary healed your Copollamons to full HP!');
    G.hud.render(state);
    return true;
  }

  if (prompt.kind === 'heal') {
    if (prompt.npc?.id === 'tower_purify_pad') {
      healParty();
      G.hud.setToast('Purified Sanctuary healed your Copollamons to full HP!');
      G.hud.render(state);
      return true;
    }
    if (gameState.has('nurseHeal') || !gameState.canTransition()) return true;
    audio.playDialog?.() ?? audio.playSelect();
    G.dialogueUI.show({
      speaker: 'Nurse Joe',
      lines: [
        'Welcome to the Copolla Joe-Center! Would you like me to restore your Copollamons to full health?',
      ],
      choices: [
        {
          label: 'Yes, heal my party',
          onSelect: async () => {
            // The heal is a field script: walking, menus, encounters and warps wait for it.
            const release = gameState.hold(GS.FIELD_SCRIPT, 'nurseHeal');
            if (!release) return;
            input.releaseAll();
            try {
              if (state.mode === 'INTERIOR') {
                state.lastHealCenterDoorId = G.interiors?.getExitReturnDoorId?.() || 'joe_center';
              }
              G.hud.setToast("Okay, I'll take your Copollamons for a few seconds...");
              G.hud.render(state);
              const partyCount = Math.max(1, Math.min(6, state.party?.length || 1));
              for (let i = 0; i < partyCount; i++) {
                audio.playBallClick?.();
                await new Promise((r) => setTimeout(r, 240));
              }
              healParty();
              saveGame(false);
              G.hud.setToast('Party restored to full HP & PP!');
              G.hud.render(state);
              await new Promise((r) => setTimeout(r, 2350));
            } finally {
              release();
            }
            G.dialogueUI.show({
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
            G.dialogueUI.show({
              speaker: 'Nurse Joe',
              lines: ['We hope to see you again!'],
            });
          },
        },
      ],
    });
    return true;
  }

  if (prompt.kind === 'silph_heal') {
    const speaker = prompt.npc?.name || 'Silph Co. Nurse';
    audio.playDialog?.() ?? audio.playSelect();
    G.dialogueUI.show({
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
        G.hud.setToast('Rested at Silph Co.! Party fully healed.');
        showNpcDialogue(speaker, ['All done! Your Copollamons are fully rested. Good luck out there, {PLAYER}!']);
      },
    });
    return true;
  }

  if (prompt.kind === 'old_man_tutorial') {
    runOldManTutorial(prompt);
    return true;
  }

  if (prompt.kind === 'link_colosseum_battle') {
    runLinkColosseumBattle(prompt);
    return true;
  }

  if (prompt.kind === 'link_trade_terminal') {
    runLinkTradeTerminal(prompt);
    return true;
  }
  return false;
}
