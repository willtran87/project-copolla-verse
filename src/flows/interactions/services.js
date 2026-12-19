/**
 * handleInteract sub-handler: shops, Name Rater, Prize Corner, Safari entry, NPC trades, Magikarp
 * salesman, Jigglypuff, Cable Club, gym guides. (Split out of main.js; dispatched from ./index.js.)
 */
import * as THREE from 'three';
import * as creaturesMod from '../../data/creatures.js';
import { formatDialogueLines, GYM_GUIDES } from '../../data/trainers.js';
import { audio } from '../../engine/audio.js';
import { input } from '../../engine/input.js';
import { POKERED_MART_INVENTORIES, PRIZE_CORNER_CATALOG } from '../../data/pokeredTrades.js';
import { addCreatureToCollection } from '../../engine/saveSystem.js';
import { G } from '../../game/context.js';
import { vfx } from '../../game/scene.js';
import { addKeyItem, ensureStateSet, state } from '../../game/state.js';
import { playRoomFade } from '../../game/transitions.js';
import { ensureNameRaterUI, ensurePrizeCornerUI, ensureShopUI } from '../../game/lazyUI.js';
import { saveGame } from '../saveFlow.js';
import { syncInteriorsState, syncOverworldState } from '../../game/worldSync.js';
import { getInteriorTrack, restoreAreaMusic } from '../../game/music.js';
import { enterInterior } from '../../game/modes.js';
import { showNpcDialogue } from '../npcEvents.js';
import { ensureCoinBalance, hasCoinCase } from '../gameCorner.js';
import { SAFARI_ENTRY_FEE, SAFARI_MAX_STEPS, SAFARI_START_BALLS, startSafariSession } from '../safari.js';
const {
  SPECIES,
  createCreatureInstance,
  getDisplayName,
} = creaturesMod;

/** Shops, Name Rater, Prize Corner, Safari entry, NPC trades, Magikarp salesman, Jigglypuff, Cable Club, gym guides. Returns true when the prompt was handled. */
export function handleServiceInteract(prompt) {
  if (prompt.kind === 'shop') {
    const shopKey = prompt.shopId || G.interiors?.currentReturnDoorId || 'joe_mart';
    const isViridianMart = shopKey === 'joe_mart';
    if (!(state.storyFlags instanceof Set)) {
      state.storyFlags = new Set(state.storyFlags || []);
    }
    if (
      isViridianMart &&
      !state.storyFlags.has('got_oaks_parcel') &&
      !state.storyFlags.has('delivered_oaks_parcel')
    ) {
      state.storyFlags.add('got_oaks_parcel');
      addKeyItem('oaks_parcel');
      audio.playCatchSuccess?.() ?? audio.playSelect();
      saveGame(false);
      G.hud.setToast("Received PROF. JOE'S PARCEL! Deliver it to Prof. Joe in Pallet Town.");
      G.hud.render(state);
      G.dialogueUI.show({
        speaker: prompt.npc?.name || 'Clerk Joe',
        lines: [
          "Hey! You came from Pallet Town? You know Prof. Joe, right? His order came in. Will you take this PROF. JOE'S PARCEL to him?",
          `${state.playerName} put PROF. JOE'S PARCEL in the Key Items pocket!`,
        ],
      });
      return true;
    }
    audio.playSelect();
    const martInv = POKERED_MART_INVENTORIES[shopKey] || POKERED_MART_INVENTORIES.joe_mart;
    ensureShopUI().then((ui) =>
      ui.open(state, martInv ? { title: martInv.title, itemIds: martInv.itemIds } : {})
    );
    return true;
  }

  if (prompt.kind === 'name_rater') {
    const speaker = prompt.npc?.name || 'Name Rater';
    if (!state.party?.length) {
      showNpcDialogue(speaker, ['You have no Copollamon with you for me to rate!']);
      return true;
    }
    audio.playSelect();
    ensureNameRaterUI().then((ui) => ui.open(state));
    return true;
  }

  if (prompt.kind === 'prize_corner') {
    const speaker = prompt.npc?.name || 'Game Corner Clerk';
    ensureCoinBalance();
    if (!hasCoinCase()) {
      showNpcDialogue(speaker, [
        "Oh, you don't have a COIN CASE!",
        'Grab one from the guy at the Celadon Diner, then come back to play and win prizes!',
      ]);
      return true;
    }
    audio.playSelect();
    const tab = prompt.tab === 'prizes' ? 'prizes' : 'cashier';
    ensurePrizeCornerUI().then((ui) => ui.open(state, PRIZE_CORNER_CATALOG, tab));
    return true;
  }

  if (prompt.kind === 'safari_entry') {
    const speaker = prompt.npc?.name || 'Safari Receptionist';
    if (state.safari?.active) {
      showNpcDialogue(speaker, ['Your Safari Game is already underway! Good luck out there!']);
      return true;
    }
    if ((state.money ?? 0) < SAFARI_ENTRY_FEE) {
      showNpcDialogue(speaker, [
        'Welcome to the SAFARI ZONE!',
        `The entry fee is ₽${SAFARI_ENTRY_FEE}, but you only have ₽${(state.money ?? 0).toLocaleString()}.`,
      ]);
      return true;
    }
    showNpcDialogue(
      speaker,
      [
        'Welcome to the SAFARI ZONE!',
        `For just ₽${SAFARI_ENTRY_FEE}, you can catch all the Copollamon you want in the park!`,
        `You get ${SAFARI_START_BALLS} Safari Balls and ${SAFARI_MAX_STEPS} steps. Good luck!`,
      ],
      () => startSafariSession()
    );
    return true;
  }

  if (prompt.kind === 'npc_trade') {
    const trade = prompt.trade;
    if (!trade) return true;
    const speaker = trade.npcName || prompt.npc?.name || 'Trader Joe';
    const lines = trade.dialogue || {};
    const doneFlag = `trade_${trade.id}_done`;
    ensureStateSet('storyFlags');
    if (state.storyFlags.has(doneFlag)) {
      showNpcDialogue(speaker, [lines.after || 'Thanks again for the trade!']);
      return true;
    }
    const wantIdx = (state.party || []).findIndex((c) => c && c.speciesId === trade.wantSpeciesId);
    if (wantIdx === -1) {
      const wantName = trade.wantName || SPECIES[trade.wantSpeciesId]?.name || trade.wantSpeciesId;
      showNpcDialogue(speaker, [
        lines.prompt || `I'm looking for a ${wantName}!`,
        lines.wrongMon || `Bring me a ${wantName} from your party and I'll trade you ${trade.nickname}!`,
      ]);
      return true;
    }
    audio.playSelect();
    const offered = state.party[wantIdx];
    G.tradeOfferModal.open({
      npc: { name: speaker },
      offeredCreature: offered,
      partyIdx: wantIdx,
      offer: {
        wantSpeciesId: trade.wantSpeciesId,
        giveSpeciesId: trade.giveSpeciesId,
        giveNickname: trade.nickname,
        giveLevel: offered.level,
        isTraded: true,
      },
      onConfirm: () => {
        const idx = state.party.indexOf(offered);
        if (idx === -1) return;
        const tradedMon = createCreatureInstance(trade.giveSpeciesId, offered.level);
        tradedMon.nickname = trade.nickname || null;
        tradedMon.isTraded = true;
        state.party[idx] = tradedMon;
        state.joedexCaught.add(tradedMon.speciesId);
        state.joedexSeen.add(tradedMon.speciesId);
        state.storyFlags.add(doneFlag);
        audio.playCatchSuccess?.() ?? audio.playEvolve?.();
        audio.playCry?.(tradedMon.speciesId);
        const activePos = state.mode === 'INTERIOR' ? G.interiors?.trainerPos : G.overworld?.trainerPos;
        if (activePos) {
          vfx.spawnBurst(activePos.clone().add(new THREE.Vector3(0, 1.1, 0)), 'Psychic', 28, 4.0, 0.8);
        }
        syncOverworldState();
        syncInteriorsState();
        saveGame(false);
        G.hud.setToast(
          `Traded ${getDisplayName(offered)} for "${tradedMon.nickname}" (Lv.${tradedMon.level} ${
            SPECIES[tradedMon.speciesId]?.name || tradedMon.speciesId
          })!`
        );
        G.hud.render(state);
        showNpcDialogue(speaker, [lines.accept || `Thanks! Take good care of ${trade.nickname}!`]);
      },
    });
    return true;
  }

  if (prompt.kind === 'magikarp_salesman') {
    const speaker = prompt.npc?.name || 'Shady Salesman';
    const price = 500;
    const flag = 'got_magikarp_salesman';
    ensureStateSet('storyFlags');
    if (state.storyFlags.has(flag)) {
      showNpcDialogue(speaker, ['No refunds! That Magikarpjoe is all yours now, kid. Heh heh!']);
      return true;
    }
    if ((state.money ?? 0) < price) {
      showNpcDialogue(speaker, [
        "Psst... kid! Wanna buy a super-rare MAGIKARPJOE? It's only ₽500!",
        `...But you only have ₽${(state.money ?? 0).toLocaleString()}. Come back with more cash!`,
      ]);
      return true;
    }
    audio.playDialog?.() ?? audio.playSelect();
    G.choiceModal.open({
      title: speaker,
      message: `Psst... kid! Buy a super-rare Lv.5 MAGIKARPJOE for ₽${price}?`,
      choices: [
        {
          label: `Buy (₽${price})`,
          onSelect: () => {
            if ((state.money ?? 0) < price || state.storyFlags.has(flag)) return;
            state.money -= price;
            state.storyFlags.add(flag);
            const mon = createCreatureInstance('magikarpjoe', 5);
            const placement = addCreatureToCollection(state, mon);
            audio.playBuy?.() ?? audio.playCatchSuccess?.();
            audio.playCry?.('magikarpjoe');
            syncOverworldState();
            syncInteriorsState();
            saveGame(false);
            G.hud.setToast(
              `Bought Lv.5 Magikarpjoe for ₽${price}! ${
                placement?.location === 'pcBox' ? '(sent to PC Box)' : '(joined party)'
              }`
            );
            G.hud.render(state);
            showNpcDialogue(speaker, ["Heh heh, pleasure doing business! Don't ask me for a refund!"]);
          },
        },
        {
          label: 'No thanks',
          onSelect: () => showNpcDialogue(speaker, ["Suit yourself, kid! Your loss..."]),
        },
      ],
    });
    return true;
  }

  if (prompt.kind === 'jigglypuff') {
    const speaker = prompt.npc?.name || 'Jigglypuffjoe';
    if (!audio.playJingle?.('jigglypuff')) {
      audio.playMusic?.('jigglypuff');
    }
    showNpcDialogue(
      speaker,
      [
        'Jigglypuffjoe: Jiggly... jigglyyy... puuuff~',
        'It sang a soothing, sleepy lullaby...',
        'Zzz... zzz... everyone nearby is getting drowsy!',
        'Jigglypuffjoe puffed up its cheeks, annoyed that nobody stayed awake to applaud!',
      ],
      () => restoreAreaMusic()
    );
    return true;
  }

  if (prompt.kind === 'cable_club') {
    const speaker = prompt.npc?.name || 'Cable Club Attendant';
    audio.playDialog?.() ?? audio.playSelect();
    G.choiceModal.open({
      title: speaker,
      message: 'Welcome to the Cable Club! Where would you like to go?',
      choices: [
        {
          label: 'Trade Center',
          onSelect: () => {
            const centerDoor = G.interiors?.currentReturnDoorId || state.returnDoorId || 'joe_center';
            input.releaseAll();
            playRoomFade(() => enterInterior('trade_center', 'default', centerDoor), {
              nextTrack: getInteriorTrack('trade_center'),
            });
          },
        },
        {
          label: 'Colosseum',
          onSelect: () => {
            const centerDoor = G.interiors?.currentReturnDoorId || state.returnDoorId || 'joe_center';
            input.releaseAll();
            playRoomFade(() => enterInterior('colosseum', 'default', centerDoor), {
              nextTrack: getInteriorTrack('colosseum'),
            });
          },
        },
        { label: 'Not right now', onSelect: () => {} },
      ],
    });
    return true;
  }

  if (prompt.kind === 'gym_guide') {
    const gymId = prompt.gymId || state.locationId;
    const guide = prompt.guide || GYM_GUIDES?.[gymId];
    const speakerName = guide?.name || 'Gym Guide Joe';
    const lines = guide?.lines?.length
      ? guide.lines
      : ['Yo! Champ in the making! Keep your team healed and watch those type matchups!'];
    audio.playDialog?.() ?? audio.playSelect();
    G.dialogueUI.show({
      speaker: speakerName,
      lines: formatDialogueLines(lines, {
        playerName: state.playerName,
        rivalName: state.rivalName,
      }),
    });
    return true;
  }
  return false;
}
