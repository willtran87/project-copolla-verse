/**
 * handleInteract sub-handler: Day-Care, slot machines, trade NPCs, the professor and generic NPCs.
 * (Split out of main.js; dispatched from ./index.js.)
 */
import * as THREE from 'three';
import * as creaturesMod from '../../data/creatures.js';
import { formatDialogueLines, formatTrainerName, getJoedexRating, NPCS } from '../../data/trainers.js';
import { audio } from '../../engine/audio.js';
import { G } from '../../game/context.js';
import { vfx } from '../../game/scene.js';
import { removeKeyItem, state } from '../../game/state.js';
import { ensureDaycareUI, ensureDiplomaUI, ensureSlotsUI } from '../../game/lazyUI.js';
import { saveGame } from '../saveFlow.js';
import { syncOverworldState } from '../../game/worldSync.js';
const {
  SPECIES,
  SPECIES_LIST,
  createCreatureInstance,
  getDisplayName,
} = creaturesMod;

/** Day-Care, slot machines, trade NPCs, the professor and generic NPCs. Returns true when the prompt was handled. */
export function handleNpcInteract(prompt) {
  if (prompt.kind === 'daycare') {
    audio.playSelect();
    ensureDaycareUI().then((ui) => ui.open(state));
    return true;
  }

  if (prompt.kind === 'slots') {
    audio.playSelect();
    ensureSlotsUI().then((ui) => ui.open(state));
    return true;
  }

  if (prompt.kind === 'trade') {
    const npc = prompt.npc || NPCS.trader_joe;
    const offer = npc?.tradeOffer || {
      wantSpeciesId: 'voltajoe',
      giveSpeciesId: 'psyjoe',
      giveNickname: 'SPOONJOE',
      giveLevel: 8,
      isTraded: true,
    };
    const speakerName = formatTrainerName(npc, state.rivalName) || npc?.name || 'Trader Joe';

    if (state.tradeCompleted) {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: speakerName,
        lines: formatDialogueLines(
          ['Thanks again for trading Pikajoe, {PLAYER}! SPOONJOE earns 1.5x XP in every battle!'],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return true;
    }

    const wantIdx = (state.party || []).findIndex((c) => c && c.speciesId === offer.wantSpeciesId);
    if (wantIdx === -1) {
      audio.playDialog?.() ?? audio.playSelect();
      const wantName = SPECIES[offer.wantSpeciesId]?.name || offer.wantSpeciesId;
      G.dialogueUI.show({
        speaker: speakerName,
        lines: formatDialogueLines(
          [
            ...(npc?.dialogue || []),
            `Bring a ${wantName} in your active party and I'll trade you my Lv.${offer.giveLevel || 8} "${offer.giveNickname || 'SPOONJOE'}"!`,
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return true;
    }

    audio.playSelect();
    G.tradeOfferModal.open({
      npc,
      offeredCreature: state.party[wantIdx],
      partyIdx: wantIdx,
      offer,
      onConfirm: () => {
        const offered = state.party[wantIdx];
        const tradedMon = createCreatureInstance(offer.giveSpeciesId, offer.giveLevel || 8);
        tradedMon.nickname = offer.giveNickname || 'SPOONJOE';
        tradedMon.isTraded = offer.isTraded !== false;
        state.party[wantIdx] = tradedMon;
        state.joedexCaught.add(tradedMon.speciesId);
        state.joedexSeen.add(tradedMon.speciesId);
        state.tradeCompleted = true;
        audio.playCatchSuccess?.() ?? audio.playEvolve?.();
        const activePos = state.mode === 'INTERIOR' ? G.interiors?.trainerPos : G.overworld?.trainerPos;
        if (activePos) {
          vfx.spawnBurst(activePos.clone().add(new THREE.Vector3(0, 1.1, 0)), 'Psychic', 28, 4.0, 0.8);
        }
        syncOverworldState();
        saveGame(false);
        G.hud.setToast(`Traded ${getDisplayName(offered)} for "${tradedMon.nickname}" (Lv.${tradedMon.level} Alakajoe, 1.5x XP)!`);
        G.hud.render(state);
      },
    });
    return true;
  }

  if (prompt.kind === 'professor' || prompt.kind === 'npc') {
    const npc = prompt.npc;
    audio.playDialog?.() ?? audio.playSelect();
    if (prompt.kind === 'professor' || npc?.id === 'prof_copolla') {
      if (!(state.storyFlags instanceof Set)) {
        state.storyFlags = new Set(state.storyFlags || []);
      }
      if (!state.hasStarter) {
        G.dialogueUI.show({
          speaker: formatTrainerName(npc, state.rivalName) || npc?.name || 'Prof. Joe',
          lines: formatDialogueLines(
            [
              'Go ahead, {PLAYER}! Inspect the 3 Joeballs on the lab table and choose your very first Copollamon!',
            ],
            { playerName: state.playerName, rivalName: state.rivalName }
          ),
        });
        return true;
      }
      if (state.storyFlags.has('got_oaks_parcel') && !state.storyFlags.has('delivered_oaks_parcel')) {
        state.storyFlags.add('delivered_oaks_parcel');
        removeKeyItem('oaks_parcel');
        state.bag.joeball = (state.bag.joeball ?? 0) + 5;
        audio.playCatchSuccess?.() ?? audio.playSelect();
        syncOverworldState();
        saveGame(false);
        G.hud.setToast("Delivered PROF. JOE'S PARCEL! Received 5x Joeball!");
        G.hud.render(state);
        G.dialogueUI.show({
          speaker: formatTrainerName(npc, state.rivalName) || npc?.name || 'Prof. Joe',
          lines: formatDialogueLines(
            [
              "Oh, {PLAYER}! My custom Joeball prototype—PROF. JOE'S PARCEL! Thank you! That completes your official Joedex registration—take 5 bonus Joeballs!",
            ],
            { playerName: state.playerName, rivalName: state.rivalName }
          ),
          onComplete: () => {
            G.interiors?.playLabParcelRivalScene?.({
              showDialogue: (opts) => G.dialogueUI.show(opts),
              playerName: state.playerName,
              rivalName: state.rivalName,
            });
          },
        });
        return true;
      }
      const seen = state.joedexSeen instanceof Set ? state.joedexSeen.size : Array.isArray(state.joedexSeen) ? state.joedexSeen.length : 0;
      const caught = state.joedexCaught instanceof Set ? state.joedexCaught.size : Array.isArray(state.joedexCaught) ? state.joedexCaught.length : 0;
      const rating = getJoedexRating(seen, caught);
      const isComplete = caught >= SPECIES_LIST.length;
      G.dialogueUI.show({
        speaker: formatTrainerName(npc, state.rivalName) || npc?.name || 'Prof. Joe',
        lines: formatDialogueLines(
          [
            ...(npc?.dialogue || ['Welcome to Copolla Region!']),
            `Joedex Rating: ${rating}`,
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
        onComplete: () => {
          if (isComplete) {
            state.diplomaEarned = true;
            saveGame(false);
            ensureDiplomaUI().then((ui) => ui.open(state));
          }
        },
      });
      return true;
    }
    G.dialogueUI.show({
      speaker: formatTrainerName(npc, state.rivalName) || npc?.name || 'Townsperson',
      lines: formatDialogueLines(npc?.dialogue || ['Welcome to Copolla Region!'], {
        playerName: state.playerName,
        rivalName: state.rivalName,
      }),
    });
    return true;
  }
  return false;
}
