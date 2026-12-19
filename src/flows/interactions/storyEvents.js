/**
 * handleInteract sub-handler: scripted story events keyed by interaction id (Daisy, Mr. Fuji, Bill,
 * Silph president, Mansion journal). (Split out of main.js; dispatched from ./index.js.)
 */
import * as creaturesMod from '../../data/creatures.js';
import { formatDialogueLines, STORY_NPCS } from '../../data/trainers.js';
import { audio } from '../../engine/audio.js';
import { addCreatureToCollection } from '../../engine/saveSystem.js';
import { G } from '../../game/context.js';
import { addKeyItem, state } from '../../game/state.js';
import { playRoomFade } from '../../game/transitions.js';
import { saveGame } from '../saveFlow.js';
import { syncInteriorsState, syncOverworldState } from '../../game/worldSync.js';
import { getInteriorTrack } from '../../game/music.js';
import { enterInterior } from '../../game/modes.js';
const {
  SPECIES,
  createCreatureInstance,
} = creaturesMod;

/** Scripted story events keyed by interaction id: Daisy, Mr. Fuji, Bill, Silph president, Mansion journal. Returns true when the prompt was handled. */
export function handleStoryEventInteract(prompt, interactionId) {
  if (interactionId === 'daisy_joe') {
    const firstVisit = !state.storyFlags.has('daisy_town_map') && !state.storyFlags.has('got_town_map');
    if (firstVisit) {
      state.storyFlags.add('daisy_town_map');
      state.storyFlags.add('got_town_map');
      addKeyItem('town_map');
      audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
      syncOverworldState();
      syncInteriorsState();
      saveGame(false);
      G.hud.setToast('Received the Town Map from Daisy Joe!');
      G.hud.render(state);
      G.dialogueUI.show({
        speaker: prompt.npc?.name || prompt.storyNpc?.name || 'Daisy Joe',
        lines: formatDialogueLines(
          [
            "Hi {PLAYER}! {RIVAL} is out at Prof. Joe's Lab.",
            "Prof. Joe asked me to give you this! Use the TOWN MAP anytime to find out where you are.",
            '{PLAYER} received a TOWN MAP in the Key Items pocket!',
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
    } else {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: prompt.npc?.name || prompt.storyNpc?.name || 'Daisy Joe',
        lines: formatDialogueLines(
          ['Spend plenty of time with your Copollamons, {PLAYER}! Your TOWN MAP is always ready in the menu.'],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
    }
    return true;
  }

  if (interactionId === 'mr_fuji_joe' || interactionId === 'mr_fuji_home') {
    const alreadySaved = state.storyFlags.has('has_poke_flute') || state.storyFlags.has('fuji_saved');
    if (!alreadySaved) {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: prompt.npc?.name || prompt.storyNpc?.name || 'Mr. Fuji Joe',
        lines: formatDialogueLines(
          [
            "Thank you for calming Copollamon Tower's restless spirits, {PLAYER}!",
            'Come back with me to my house in Lavender Town—I have something for you!',
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
        onComplete: () => {
          state.storyFlags.add('has_poke_flute');
          state.storyFlags.add('fuji_saved');
          addKeyItem('poke_flute');
          audio.playDoorEnter?.();
          playRoomFade(
            () => {
              enterInterior('fuji_house', 'default', 'fuji_house');
              syncOverworldState();
              syncInteriorsState();
              saveGame(false);
              G.hud.setToast('Rescued Mr. Fuji Joe and received the Joe Flute!');
              G.hud.render(state);
              G.dialogueUI.show({
                speaker: 'Mr. Fuji Joe',
                lines: formatDialogueLines(
                  [
                    'Welcome to my sanctuary, {PLAYER}! Please accept this JOE FLUTE!',
                    'When played, even a sleeping Snorlajoe will wake right up!',
                  ],
                  { playerName: state.playerName, rivalName: state.rivalName }
                ),
              });
            },
            { playSfx: false, nextTrack: getInteriorTrack('fuji_house') }
          );
        },
      });
    } else {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: prompt.npc?.name || prompt.storyNpc?.name || 'Mr. Fuji Joe',
        lines: formatDialogueLines(
          ["May the JOE FLUTE's calm melody guide your Copollamons across Copolla, {PLAYER}!"],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
    }
    return true;
  }

  if (interactionId === 'bill_clefairy' || interactionId === 'bill_joe') {
    if (!state.storyFlags.has('bill_helped')) {
      G.interiors?.playBillTransformation?.({
        showDialogue: (opts) => G.dialogueUI.show(opts),
        playerName: state.playerName,
        onAward: () => {
          state.storyFlags.add('bill_helped');
          addKeyItem('ss_ticket');
          audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
          syncOverworldState();
          syncInteriorsState();
          saveGame(false);
          G.hud.setToast('Received the S.S. TICKET from Bill Joe!');
          G.hud.render(state);
        },
      });
    } else {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: 'Bill Joe (Joemaniac)',
        lines: formatDialogueLines(
          ['Thanks again for helping me out, {PLAYER}! Enjoy your voyage aboard the S.S. ANNE!'],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
    }
    return true;
  }

  if (interactionId === 'silph_president') {
    const speaker = prompt.npc?.name || prompt.storyNpc?.name || 'Silph President Joe';
    if (!state.defeatedTrainers.has('silph_giovanni')) {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker,
        lines: formatDialogueLines(
          [
            'Please help us, {PLAYER}! Boss Giovanni Joe and Team Rocket are holding Silph Co. hostage!',
            'Defeat Giovanni Joe before they steal our secret Master Ball prototype!',
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return true;
    }
    if (!state.storyFlags.has('silph_masterball')) {
      state.storyFlags.add('silph_masterball');
      state.storyFlags.add('silph_saved');
      state.bag.master_joeball = (state.bag.master_joeball ?? 0) + 1;
      const npcData = prompt.storyNpc || prompt.npc || STORY_NPCS.find((s) => s.id === 'silph_president');
      let giftNote = '1x Master Ball';
      if (npcData?.giftSpeciesId && SPECIES[npcData.giftSpeciesId]) {
        const giftMon = createCreatureInstance(npcData.giftSpeciesId, npcData.giftLevel || 15);
        const placement = addCreatureToCollection(state, giftMon);
        const whereTag = placement?.location === 'pcBox' ? ' (sent to PC Box)' : '';
        giftNote += ` & Lv.${giftMon.level} ${SPECIES[npcData.giftSpeciesId].name}${whereTag}`;
      }
      audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
      syncOverworldState();
      syncInteriorsState();
      saveGame(false);
      G.hud.setToast(`Received ${giftNote} from Silph Co. President Joe!`);
      G.hud.render(state);
      G.dialogueUI.show({
        speaker,
        lines: formatDialogueLines(
          [
            'Thank you for driving Giovanni Joe and Team Rocket out of Saffron City, {PLAYER}!',
            'Please accept our top-secret prototype: 1x MASTER BALL (Master Joeball)! It catches any Copollamon without fail!',
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
    } else {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker,
        lines: formatDialogueLines(
          ['Saffron City owes you a huge debt, {PLAYER}! Take good care of that Master Joeball!'],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
    }
    return true;
  }

  if (interactionId === 'mansion_journal') {
    const alreadyFound =
      state.storyFlags.has('has_secret_key') || state.storyFlags.has('cinnabar_key_found');
    const diaryLines = [
      'Diary: July 5. Guyana, South America. A new Copollamon was discovered deep in the jungle.',
      'Diary: July 10. We christened the newly discovered Copollamon, MEWJOE.',
      'Diary: Feb. 6. MEWJOE gave birth. We named the newborn MEWTWOJOE (OMNIJOE).',
      'Diary: Sept. 1. MEWTWOJOE is far too powerful. We have failed to curb its vicious tendencies...',
    ];
    if (!alreadyFound) {
      state.storyFlags.add('has_secret_key');
      state.storyFlags.add('cinnabar_key_found');
      addKeyItem('secret_key');
      audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
      syncOverworldState();
      syncInteriorsState();
      saveGame(false);
      G.hud.setToast('Found the Secret Key inside the Cinnabar Mansion Journal!');
      G.hud.render(state);
      diaryLines.push('Tucked inside the final page, {PLAYER} found the SECRET KEY to Cinnabar Gym!');
    } else {
      audio.playDialog?.() ?? audio.playSelect();
    }
    G.dialogueUI.show({
      speaker: prompt.npc?.name || prompt.storyNpc?.name || 'Mansion Journal',
      lines: formatDialogueLines(diaryLines, {
        playerName: state.playerName,
        rivalName: state.rivalName,
      }),
    });
    return true;
  }
  return false;
}
