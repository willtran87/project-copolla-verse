/**
 * handleInteract sub-handler: hidden items, item orbs, trainers, legendary/static encounters.
 * (Split out of main.js; dispatched from ./index.js.)
 */
import * as creaturesMod from '../../data/creatures.js';
import { ITEMS } from '../../data/items.js';
import {
  formatDialogueLines,
  formatTrainerName,
  getStaticEncounterById,
  STATIC_ENCOUNTERS,
} from '../../data/trainers.js';
import { audio } from '../../engine/audio.js';
import { input } from '../../engine/input.js';
import { G } from '../../game/context.js';
import { addKeyItem, badgeCount, ensureStateSet, hasKeyItem, state } from '../../game/state.js';
import { saveGame } from '../saveFlow.js';
import { syncInteriorsState } from '../../game/worldSync.js';
import { startTrainerBattle, startWildEncounter } from '../battleFlow.js';
const {
  SPECIES,
} = creaturesMod;

/** Hidden items, item orbs, trainers, legendary/static encounters. Returns true when the prompt was handled. */
export function handlePickupAndEncounterInteract(prompt) {
  if (prompt.kind === 'hidden_item' && prompt.interior === true) {
    const hid = prompt.hiddenItem || prompt.item || prompt;
    const hidId = prompt.id || hid.id;
    const hidItemId = prompt.itemId || hid.itemId;
    if (!hidId || !hidItemId) return true;
    ensureStateSet('storyFlags');
    if (state.storyFlags.has(hidId) || state.storyFlags.has(`interior_hidden_item_${hidId}`)) return true;
    const hidQty = Math.max(1, prompt.qty ?? hid.qty ?? 1);
    const hidDef = ITEMS[hidItemId];
    if (hidDef?.category === 'key') {
      addKeyItem(hidItemId);
    } else {
      state.bag[hidItemId] = (state.bag[hidItemId] ?? 0) + hidQty;
    }
    state.storyFlags.add(hidId);
    G.interiors?.markInteriorHiddenItemCollected?.(hidId);
    if (!state.hiddenItemsFound) state.hiddenItemsFound = new Set();
    state.hiddenItemsFound.add(hidId);
    audio.playCatchSuccess?.() ?? audio.playSelect?.();
    G.hud.setToast(`Found hidden ${hidQty}x ${hidDef?.name || prompt.itemName || hidItemId}!`);
    syncInteriorsState();
    saveGame(false);
    G.hud.render(state);
    return true;
  }

  if (prompt.kind === 'hidden_item' && (prompt.hiddenItem || prompt.item)) {
    const hidden = prompt.hiddenItem || prompt.item;
    if (!state.hiddenItemsFound) state.hiddenItemsFound = new Set();
    if (state.hiddenItemsFound.has(hidden.id)) return true;
    state.hiddenItemsFound.add(hidden.id);
    G.overworld.markHiddenItemCollected(hidden.id);
    const qty = hidden.qty ?? hidden.quantity ?? 1;
    state.bag[hidden.itemId] = (state.bag[hidden.itemId] ?? 0) + qty;
    audio.playCatchSuccess();
    const itemName = ITEMS[hidden.itemId]?.name || hidden.itemId;
    G.hud.setToast(`Found hidden ${qty}x ${itemName}!`);
    saveGame(false);
    G.hud.render(state);
    return true;
  }

  if (prompt.kind === 'item' && prompt.orb) {
    const orb = prompt.orb;
    if (state.collectedOrbs.has(orb.id)) return true;
    state.collectedOrbs.add(orb.id);
    G.overworld.markOrbCollected(orb.id);
    const qty = orb.qty ?? orb.quantity ?? 1;
    state.bag[orb.itemId] = (state.bag[orb.itemId] ?? 0) + qty;
    audio.playCatchSuccess();
    const itemName = ITEMS[orb.itemId]?.name || orb.itemId;
    G.hud.setToast(`Picked up ${qty}x ${itemName}!`);
    saveGame(false);
    G.hud.render(state);
    return true;
  }

  if (prompt.kind === 'trainer' && prompt.trainer) {
    const tr = prompt.trainer;
    const speakerName = formatTrainerName(tr, state.rivalName);
    if (prompt.defeated || state.defeatedTrainers.has(tr.id)) {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: speakerName,
        lines: formatDialogueLines(tr.dialogueAfter || ['What a great match we had!'], {
          playerName: state.playerName,
          rivalName: state.rivalName,
        }),
      });
      return true;
    }
    if (tr.requiresBadges && badgeCount() < tr.requiresBadges) {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: speakerName,
        lines: formatDialogueLines(
          tr.dialogueLocked || [`Come back with ${tr.requiresBadges} Gym Badges!`],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return true;
    }
    startTrainerBattle(tr);
    return true;
  }

  if (prompt.kind === 'legendary' || prompt.kind === 'static_encounter') {
    const staticId = prompt.staticId || (prompt.kind === 'legendary' ? 'static_mewtwo' : null);
    if (staticId && state.defeatedStatics?.has?.(staticId)) return true;
    const staticDef =
      (staticId && getStaticEncounterById?.(staticId)) ||
      (staticId && Array.isArray(STATIC_ENCOUNTERS)
        ? STATIC_ENCOUNTERS.find((s) => s.id === staticId)
        : null);
    const speciesId = prompt.speciesId || staticDef?.speciesId || 'omnijoe';
    const level =
      prompt.level ||
      staticDef?.level ||
      (speciesId === 'omnijoe' ? 70 : speciesId === 'snorlaxjoe' ? 30 : 50);
    const isLeg =
      prompt.kind === 'legendary' ||
      Boolean(prompt.isMewtwo) ||
      Boolean(staticDef?.isMewtwo) ||
      ['articunojoe', 'zapdosjoe', 'moltresjoe', 'omnijoe'].includes(speciesId);
    const monName = SPECIES[speciesId]?.name || staticDef?.name || prompt.name || speciesId;
    const zoneLabel = prompt.zone || staticDef?.zone || (isLeg ? 'Legendary Chamber' : 'Copolla Road');
    const isSnorlax =
      staticId === 'static_snorlax' ||
      staticId === 'static_snorlax_r16' ||
      staticId === 'static_snorlax_r12' ||
      speciesId === 'snorlaxjoe';
    const hasPokeFlute =
      state.storyFlags?.has?.('has_poke_flute') ||
      state.storyFlags?.has?.('fuji_saved') ||
      hasKeyItem('poke_flute');

    if (isSnorlax && !hasPokeFlute) {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: zoneLabel,
        lines: [
          `A huge sleeping ${monName} is blocking the road!`,
          "It's fast asleep... Rescue Mr. Fuji Joe in Lavender Town's Copollamon Tower to obtain the JOE FLUTE!",
        ],
      });
      return true;
    }

    if (isSnorlax && hasPokeFlute) {
      if (G.hmFieldBusy) return true;
      G.hmFieldBusy = true;
      input.releaseAll();
      G.dialogueUI.show({
        speaker: zoneLabel,
        lines: [`${state.playerName} played the JOE FLUTE!`],
        onComplete: async () => {
          let handedToWakeDialogue = false;
          try {
            input.releaseAll();
            audio.playFlute?.();
            await new Promise((r) => setTimeout(r, 2200));
            if (state.mode !== 'OVERWORLD') return;
            audio.playCry?.(speciesId);
            handedToWakeDialogue = true;
            G.dialogueUI.show({
              speaker: zoneLabel,
              lines: [
                "Now that's a catchy tune!",
                `${monName} woke up in a grumpy mood and attacked! (Lv.${level})`,
              ],
              onComplete: () => {
                G.hmFieldBusy = false;
                startWildEncounter(speciesId, level, null, {
                  mode: 'static',
                  staticId,
                });
              },
              onCancel: () => {
                G.hmFieldBusy = false;
              },
            });
          } finally {
            if (!handedToWakeDialogue) G.hmFieldBusy = false;
          }
        },
        onCancel: () => {
          G.hmFieldBusy = false;
        },
      });
      return true;
    }

    audio.playAlert?.() ?? audio.playEncounter();
    G.dialogueUI.show({
      speaker: zoneLabel,
      lines: formatDialogueLines(
        isLeg
          ? [
              `A fierce aura radiates across ${zoneLabel}!`,
              `Legendary Lv.${level} ${monName} appeared!`,
            ]
          : [
              `A huge ${monName} is blocking the road!`,
              `It woke up in a grumpy mood and attacked! (Lv.${level})`,
            ],
        { playerName: state.playerName, rivalName: state.rivalName }
      ),
      onComplete: () => {
        startWildEncounter(speciesId, level, null, {
          mode: isLeg ? 'legendary' : 'static',
          staticId,
        });
      },
    });
  }
  return false;
}
