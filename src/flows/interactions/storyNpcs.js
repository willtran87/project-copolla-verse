/**
 * handleInteract sub-handler: story NPCs (prompt.kind === 'story_npc').
 * (Split out of main.js; dispatched from src/flows/interactions/index.js.)
 */
import * as creaturesMod from '../../data/creatures.js';
import { ITEMS } from '../../data/items.js';
import { formatDialogueLines, STORY_NPCS } from '../../data/trainers.js';
import { audio } from '../../engine/audio.js';
import { addCreatureToCollection } from '../../engine/saveSystem.js';
import { G } from '../../game/context.js';
import {
  addKeyItem,
  badgeCount,
  ensureStateSet,
  hasBadge,
  hasKeyItem,
  removeKeyItem,
  state,
} from '../../game/state.js';
import { saveGame } from '../saveFlow.js';
import { syncInteriorsState, syncOverworldState } from '../../game/worldSync.js';
import { handleFossilRevive, tryGiveDrinkToSaffronGuard } from '../npcEvents.js';
import { ensureCoinBalance, hasCoinCase, MAX_GAME_COINS } from '../gameCorner.js';
const {
  SPECIES,
  createCreatureInstance,
} = creaturesMod;

/** Story NPCs (prompt.kind === "story_npc"). Returns true when the prompt was handled. */
export function handleStoryNpcInteract(prompt) {
  if (prompt.kind === 'story_npc') {
    const npc =
      prompt.storyNpc ||
      prompt.npc ||
      STORY_NPCS.find((s) => s.id === prompt.id || s.id === prompt.storyNpcId);
    if (!npc) return true;
    ensureStateSet('storyFlags');
    const flag = npc.storyFlag;

    if (npc.kindType === 'fossil_revive') {
      handleFossilRevive(npc);
      return true;
    }

    if (npc.kindType === 'coin_patron') {
      if (!hasCoinCase()) {
        audio.playDialog?.() ?? audio.playSelect();
        G.dialogueUI.show({
          speaker: npc.name || 'Game Corner Patron',
          lines: ["Oh, you don't have a Coin Case! Visit the Celadon Diner to get one first!"],
        });
        return true;
      }
      if (flag && state.storyFlags.has(flag)) {
        audio.playDialog?.() ?? audio.playSelect();
        G.dialogueUI.show({
          speaker: npc.name || 'Game Corner Patron',
          lines: formatDialogueLines(
            npc.dialogueDone || ["Hope you're enjoying the Game Corner!"],
            { playerName: state.playerName, rivalName: state.rivalName }
          ),
        });
        return true;
      }
      ensureCoinBalance();
      const amount = Math.max(0, Number(npc.coinAmount ?? 10) || 10);
      const nextCoins = Math.min(MAX_GAME_COINS, state.coins + amount);
      const added = Math.max(0, nextCoins - state.coins);
      state.coins = nextCoins;
      if (flag) state.storyFlags.add(flag);
      audio.playBuy?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
      syncOverworldState();
      syncInteriorsState();
      saveGame(false);
      G.hud.setToast(`Received ${added} Coins!`);
      G.hud.render(state);
      G.dialogueUI.show({
        speaker: npc.name || 'Game Corner Patron',
        lines: formatDialogueLines(
          npc.dialogue || [`Here, take ${added} Coins for the slot machines!`],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return true;
    }

    if (npc.kindType === 'vending_machine') {
      const drinks = [
        { id: 'fresh_water', label: 'Fresh Water (₽200)', name: 'Fresh Water', cost: 200, isKey: true },
        { id: 'soda_pop', label: 'Soda Pop — Joe-Cola (₽300)', name: 'Soda Pop', cost: 300, isKey: false },
        { id: 'lemonade', label: 'Lemonade (₽350)', name: 'Lemonade', cost: 350, isKey: false },
      ];
      audio.playSelect?.();
      G.choiceModal.open({
        title: npc.name || 'Rooftop Vending Machine',
        message: `Chilled Joe-Cola, Fresh Water & rooftop fizz! (Joe-Bucks: ₽${(state.money ?? 0).toLocaleString()})`,
        choices: drinks.map((drink) => ({
          label: drink.label,
          onSelect: () => {
            if (drink.isKey && hasKeyItem(drink.id)) {
              audio.playDialog?.() ?? audio.playSelect();
              G.dialogueUI.show({
                speaker: npc.name || 'Rooftop Vending Machine',
                lines: [
                  'You already carry a crisp FRESH WATER! Bring it to a thirsty Saffron Gate Guard or the girl on the rooftop!',
                ],
              });
              return;
            }
            if ((state.money ?? 0) < drink.cost) {
              audio.playBump?.() ?? audio.playDialog?.();
              G.dialogueUI.show({
                speaker: npc.name || 'Rooftop Vending Machine',
                lines: [
                  `${drink.name} costs ₽${drink.cost}, but you only have ₽${(state.money ?? 0).toLocaleString()}!`,
                ],
              });
              return;
            }
            state.money -= drink.cost;
            if (drink.isKey) {
              addKeyItem(drink.id);
            } else {
              state.bag[drink.id] = (state.bag?.[drink.id] ?? 0) + 1;
            }
            if (flag) state.storyFlags.add(flag);
            audio.playBuy?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
            syncOverworldState();
            syncInteriorsState();
            saveGame(false);
            const joeColaNote = drink.id === 'soda_pop' ? ' (Joe-Cola!)' : '';
            G.hud.setToast(`Bought ${drink.name}${joeColaNote} for ₽${drink.cost}!`);
            G.hud.render(state);
            G.dialogueUI.show({
              speaker: npc.name || 'Rooftop Vending Machine',
              lines: [
                drink.id === 'soda_pop'
                  ? `Clank! Bought a frosty ${drink.name.toUpperCase()} — fresh from the Joe-Cola vault — for ₽${drink.cost}!`
                  : `Clank! Bought a crisp ${drink.name.toUpperCase()} from the Joe-Cola vending machine for ₽${drink.cost}!`,
              ],
            });
          },
        })),
      });
      return true;
    }

    if (npc.kindType === 'rooftop_thirsty_girl') {
      const drinkTrades = [
        {
          flag: 'rooftop_girl_fresh_water',
          drinkId: 'fresh_water',
          drinkName: 'Fresh Water',
          isKey: true,
          tmId: 'tm13_ice_beam',
          tmName: 'TM13 Ice Beam',
        },
        {
          flag: 'rooftop_girl_soda_pop',
          drinkId: 'soda_pop',
          drinkName: 'Soda Pop',
          isKey: false,
          tmId: 'tm48_rock_slide',
          tmName: 'TM48 Rock Slide',
        },
        {
          flag: 'rooftop_girl_lemonade',
          drinkId: 'lemonade',
          drinkName: 'Lemonade',
          isKey: false,
          tmId: 'tm49_tri_attack',
          tmName: 'TM49 Tri Attack',
        },
      ];
      const needed = drinkTrades.filter((d) => !state.storyFlags.has(d.flag));
      if (needed.length === 0) {
        audio.playDialog?.() ?? audio.playSelect();
        G.dialogueUI.show({
          speaker: npc.name || 'Thirsty Rooftop Girl',
          lines: [
            'Thanks for all the delicious drinks! Put those TMs—Ice Beam, Rock Slide, and Tri Attack—to good use!',
          ],
        });
        return true;
      }
      const held = needed.filter((d) =>
        d.isKey ? hasKeyItem(d.drinkId) : (state.bag?.[d.drinkId] ?? 0) > 0
      );
      if (held.length > 0) {
        audio.playSelect?.();
        G.choiceModal.open({
          title: npc.name || 'Thirsty Rooftop Girl',
          message: "I'm so thirsty! Which drink will you share with me?",
          choices: [
            ...held.map((d) => ({
              label: `Give ${d.drinkName} -> ${d.tmName}`,
              onSelect: () => {
                if (d.isKey) {
                  removeKeyItem(d.drinkId);
                } else {
                  state.bag[d.drinkId] = Math.max(0, (state.bag?.[d.drinkId] ?? 0) - 1);
                }
                state.storyFlags.add(d.flag);
                state.bag[d.tmId] = (state.bag?.[d.tmId] ?? 0) + 1;
                audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
                syncOverworldState();
                syncInteriorsState();
                saveGame(false);
                G.hud.setToast(`Gave ${d.drinkName} and received ${d.tmName}!`);
                G.hud.render(state);
                G.dialogueUI.show({
                  speaker: npc.name || 'Thirsty Rooftop Girl',
                  lines: [
                    d.drinkId === 'soda_pop'
                      ? `Yay! ${d.drinkName} — a frosty Joe-Cola classic! Glug, glug... So fizzy and refreshing!`
                      : `Yay! ${d.drinkName}! Glug, glug... So refreshing!`,
                    `Here, take ${d.tmName} as thanks!`,
                  ],
                });
              },
            })),
            { label: 'Maybe Later', onSelect: () => {} },
          ],
        });
        return true;
      }
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: npc.name || 'Thirsty Rooftop Girl',
        lines: [
          "I'm parched! If you buy me a drink from the vending machine, I'll trade you a rare TM!",
          `Still looking for: ${needed.map((d) => `${d.drinkName} -> ${d.tmName}`).join(', ')}.`,
        ],
      });
      return true;
    }

    if (npc.id === 'saffron_thirsty_guard') {
      if (state.storyFlags.has('saffron_unlocked')) {
        audio.playDialog?.() ?? audio.playSelect();
        G.dialogueUI.show({
          speaker: npc.name || 'Saffron Gate Guard',
          lines: formatDialogueLines(
            npc.dialogueDone || [
              'Thanks again for the drink! You can pass into Saffron City anytime!',
            ],
            { playerName: state.playerName, rivalName: state.rivalName }
          ),
        });
        return true;
      }
      if (tryGiveDrinkToSaffronGuard(null, npc)) {
        return true;
      }
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: npc.name || 'Saffron Gate Guard',
        lines: formatDialogueLines(
          npc.dialogue || [
            "I'm on guard duty and awfully thirsty... If only I had Fresh Water, Soda Pop, or Lemonade!",
          ],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return true;
    }

    const alreadyDone = Boolean(
      flag &&
        (state.storyFlags.has(flag) ||
          (flag === 'dojo_disciple_taken' && state.storyFlags.has('dojo_mon_taken')))
    );
    if (alreadyDone) {
      const doneLines = {
        route1_aide: [
          'Visit our Joe-Mart in Viridian City! We carry Joeballs, Potions, and Repels!',
        ],
        bill_joe: [
          'Thanks again for helping me out, {PLAYER}! Enjoy that S.S. TICKET!',
        ],
        mr_fuji_joe: [
          "May the JOE-FLUTE's calm melody guide your Copollamons across Copolla, {PLAYER}!",
        ],
        silph_president: [
          'Saffron City owes you a huge debt, {PLAYER}! Take good care of that Master Joeball!',
        ],
        mtmoon_fossils: [
          'Only one ancient fossil remained here—bring your chosen fossil to Cinnabar Research Lab!',
        ],
      };
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: npc.name || 'Copolla Citizen',
        lines: formatDialogueLines(
          npc.dialogueDone ||
            doneLines[npc.id] ||
            ['Good luck on your Copolla Copollamon League challenge, {PLAYER}!'],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return true;
    }

    if (npc.kindType === 'fossil_choice' && Array.isArray(npc.options)) {
      audio.playSelect();
      G.fossilChoiceModal.open({
        npc: {
          ...npc,
          dialogue: [
            npc.dialogue?.[0] ||
              'Two ancient fossils rest in Mt. Moon. Choose one to take to Cinnabar Island Lab!',
          ],
        },
        options: npc.options.map((opt) => ({
          ...opt,
          label: opt.choice === 'helix' ? 'Helix Fossil' : 'Dome Fossil',
        })),
        onChoose: (picked) => {
          const fossilItemId = picked.choice === 'helix' ? 'helix_fossil' : 'dome_fossil';
          const fossilName = ITEMS[fossilItemId]?.name || picked.label;
          if (flag) state.storyFlags.add(flag);
          addKeyItem(fossilItemId);
          audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
          syncOverworldState();
          syncInteriorsState();
          saveGame(false);
          G.hud.setToast(`Picked up the ${fossilName}! Revive it at Cinnabar Research Lab!`);
          G.hud.render(state);
          if (G.interiors?.playMtMoonFossilTakeScene) {
            G.interiors.playMtMoonFossilTakeScene(picked.choice, {
              showDialogue: (opts) => G.dialogueUI.show(opts),
            });
          } else {
            G.dialogueUI.show({
              speaker: npc.name || 'Mt. Moon Fossils',
              lines: [
                `${state.playerName} picked up the ${fossilName}!`,
                'Bring it to the Cinnabar Island Research Lab someday to revive its ancient DNA!',
              ],
            });
          }
        },
      });
      return true;
    }

    const caughtTotal =
      state.joedexCaught instanceof Set
        ? state.joedexCaught.size
        : Array.isArray(state.joedexCaught)
        ? state.joedexCaught.length
        : 0;
    const reqMet =
      (!npc.requiresKeyItemId || hasKeyItem(npc.requiresKeyItemId)) &&
      (!npc.requiresItemId || (state.bag?.[npc.requiresItemId] ?? 0) > 0) &&
      (!npc.requiresPokedexCaught || caughtTotal >= npc.requiresPokedexCaught) &&
      (!npc.requiresBadgeId || hasBadge(npc.requiresBadgeId)) &&
      (!npc.requiresBadges || badgeCount() >= npc.requiresBadges) &&
      (!npc.requiresHallOfFame || Boolean(state.hallOfFame));

    if (!reqMet) {
      audio.playDialog?.() ?? audio.playSelect();
      const missingItemHint =
        npc.requiresItemId && (state.bag?.[npc.requiresItemId] ?? 0) <= 0
          ? [`(Bring a ${ITEMS[npc.requiresItemId]?.name || npc.requiresItemId} for me!)`]
          : [];
      G.dialogueUI.show({
        speaker: npc.name || 'Copolla Citizen',
        lines: formatDialogueLines(
          [...(npc.dialogue || ['Come back when you are ready, {PLAYER}!']), ...missingItemHint],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return true;
    }

    const hasRewards = Boolean(npc.giftKeyItemId || npc.giftItemId || npc.giftSpeciesId);
    if (!flag && !hasRewards) {
      audio.playDialog?.() ?? audio.playSelect();
      G.dialogueUI.show({
        speaker: npc.name || 'Copolla Citizen',
        lines: formatDialogueLines(
          npc.dialogueDone || npc.dialogueSuccess || npc.dialogue || ['Safe travels, {PLAYER}!'],
          { playerName: state.playerName, rivalName: state.rivalName }
        ),
      });
      return true;
    }

    if (
      npc.requiresKeyItemId &&
      ['fresh_water', 'bike_voucher', 'gold_teeth'].includes(npc.requiresKeyItemId)
    ) {
      removeKeyItem(npc.requiresKeyItemId);
    }
    if (flag) state.storyFlags.add(flag);
    if (npc.requiresItemId && (state.bag?.[npc.requiresItemId] ?? 0) > 0) {
      state.bag[npc.requiresItemId] -= 1;
    }
    if (flag === 'dojo_disciple_taken') state.storyFlags.add('dojo_mon_taken');

    const rewardNotes = [];
    if (npc.giftKeyItemId) {
      addKeyItem(npc.giftKeyItemId);
      rewardNotes.push(ITEMS[npc.giftKeyItemId]?.name || npc.giftKeyItemId);
    }
    if (npc.giftItemId) {
      const qty = npc.giftQty ?? 1;
      state.bag[npc.giftItemId] = (state.bag[npc.giftItemId] ?? 0) + qty;
      rewardNotes.push(`${qty}x ${ITEMS[npc.giftItemId]?.name || npc.giftItemId}`);
    }
    if (npc.giftSpeciesId) {
      const mon = createCreatureInstance(npc.giftSpeciesId, npc.giftLevel || 15);
      const placement = addCreatureToCollection(state, mon);
      const monName = SPECIES[npc.giftSpeciesId]?.name || npc.giftSpeciesId;
      const whereTag = placement?.location === 'pcBox' ? ' (sent to PC Box)' : ' (joined party)';
      rewardNotes.push(`Lv.${mon.level} ${monName}${whereTag}`);
    }
    audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
    syncOverworldState();
    syncInteriorsState();
    saveGame(false);
    if (rewardNotes.length > 0) {
      G.hud.setToast(`Received ${rewardNotes.join(' & ')}!`);
    }
    G.hud.render(state);
    const lines = npc.dialogueSuccess || (npc.dialogue?.length ? npc.dialogue : [`Received ${rewardNotes.join(' & ')}!`]);
    G.dialogueUI.show({
      speaker: npc.name || 'Copolla Citizen',
      lines: formatDialogueLines(lines, {
        playerName: state.playerName,
        rivalName: state.rivalName,
      }),
    });
    return true;
  }
  return false;
}
