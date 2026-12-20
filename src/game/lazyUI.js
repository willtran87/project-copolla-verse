/**
 * Lazily constructed UI singletons (`ensure*UI`): each dynamic-imports its module on first use.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as creaturesMod from '../data/creatures.js';
import { getSellPrice, ITEMS } from '../data/items.js';
import { formatDialogueLines, getCounterStarter } from '../data/trainers.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { addCreatureToCollection, clearSave, createDefaultSave } from '../engine/saveSystem.js';
import { G } from './context.js';
import { camera, scene, uiRoot } from './scene.js';
import { PALLET_FLY_X, PALLET_FLY_Z, resetLeagueGauntlet, state } from './state.js';
import { playRoomFade } from './transitions.js';
import { closeAllModals } from './overlays.js';
import { gameState } from './gameState.js';
import { loadLazy } from './lazyLoad.js';
import { applyOptions, applySaveData, saveGame } from '../flows/saveFlow.js';
import { healParty, recordVisitedLandmark, syncInteriorsState, syncOverworldState } from './worldSync.js';
import { getOverworldTrack } from './music.js';
import { enterInterior, enterOpening, enterOverworld } from './modes.js';
import { ensureGameplayFlows } from './lazyFlows.js';
const {
  SPECIES,
  createCreatureInstance,
} = creaturesMod;

let pendingNames = { playerName: 'JOE', rivalName: 'EVIL JOE' };

/** Memoize dynamic UI imports so concurrent triggers share one instance. */
function createLazySingleton(getCurrent, setCurrent, factory) {
  let pending = null;
  return () => {
    const existing = getCurrent();
    if (existing) return Promise.resolve(existing);
    if (!pending) {
      pending = factory()
        .then((instance) => {
          setCurrent(instance);
          return instance;
        })
        .catch((err) => {
          pending = null;
          throw err;
        });
    }
    return pending;
  };
}

export const ensureJoedexUI = createLazySingleton(
  () => G.joedexUI,
  (inst) => {
    G.joedexUI = inst;
  },
  async () => {
    const { JoedexUI } = await loadLazy('The Joedex', () => import('../ui/joedexUI.js'));
    return new JoedexUI(uiRoot, {
      onSetLead: (idx) => {
        if (idx > 0 && idx < state.party.length) {
          const [picked] = state.party.splice(idx, 1);
          state.party.unshift(picked);
          syncOverworldState();
          saveGame(false);
          G.hud.render(state);
        }
      },
      onOpenSummary: (creature) => {
        // Joedex party tab = the Start Menu party path; field moves close the Joedex too.
        if (creature) ensureSummaryUI().then((ui) => ui.open(creature, state, null, { allowFieldMoves: true }));
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
      },
    });
  }
);

export const ensureProfIntro = createLazySingleton(
  () => G.profIntro,
  (inst) => {
    G.profIntro = inst;
  },
  async () => {
    const { ProfIntro } = await loadLazy('The intro', () => import('../ui/profIntro.js'));
    const inst = new ProfIntro(scene, camera, uiRoot, {
      onComplete: ({ playerName, rivalName }) => {
        pendingNames = {
          playerName: (playerName || 'JOE').trim() || 'JOE',
          rivalName: (rivalName || 'EVIL JOE').trim() || 'EVIL JOE',
        };
        const keptOptions = { ...state.options };
        clearSave({ slot: 'auto' });
        applySaveData(createDefaultSave());
        state.playerName = pendingNames.playerName;
        state.rivalName = pendingNames.rivalName;
        state.hasStarter = false;
        state.labRivalDone = false;
        state.bedroomPotionTaken = false;
        state.starterId = null;
        state.rivalStarterId = null;
        state.party = [];
        state.locationId = 'bedroom_2f';
        state.interiorPos = null;
        state.visitedLandmarks = ['pallet_town'];
        state.options = keptOptions;
        applyOptions(state.options, { persist: false });
        G.overworld.setTrainerPosition(PALLET_FLY_X, PALLET_FLY_Z, Math.PI);
        saveGame(false);
        enterInterior('bedroom_2f', 'default');
        G.hud.setToast(`Welcome home, ${state.playerName}! Head downstairs or check your PC!`);
        G.hud.render(state);
      },
    });
    await inst.init();
    return inst;
  }
);

export const ensureStarterSelect = createLazySingleton(
  () => G.starterUI,
  (inst) => {
    G.starterUI = inst;
  },
  async () => {
    const { StarterSelect } = await loadLazy('Starter select', () => import('../ui/starterSelect.js'));
    const inst = new StarterSelect(scene, camera, uiRoot, {
      onNewGame: (starterId) => {
        audio.unlock();
        const keptOptions = { ...state.options };
        clearSave({ slot: 'auto' });
        applySaveData(createDefaultSave());
        state.playerName = pendingNames.playerName || 'JOE';
        state.rivalName = pendingNames.rivalName || 'EVIL JOE';
        state.starterId = starterId;
        state.rivalStarterId = getCounterStarter(starterId);
        state.hasStarter = true;
        state.locationId = 'overworld';
        state.visitedLandmarks = ['pallet_town'];
        state.options = keptOptions;
        applyOptions(state.options, { persist: false });

        const starter = createCreatureInstance(starterId, 5);
        addCreatureToCollection(state, starter);
        G.overworld.setTrainerPosition(PALLET_FLY_X, PALLET_FLY_Z, Math.PI);
        saveGame(false);
        enterOverworld();
        G.hud.setToast(`${starter.name} joined ${state.playerName}'s adventure!`);
        G.hud.render(state);

        const rivalStarterName = SPECIES[state.rivalStarterId]?.name || 'Squirtjoe';
        G.dialogueUI.show({
          speaker: 'Prof. Joe',
          lines: formatDialogueLines(
            [
              `You chose ${starter.name}! {RIVAL} grabbed ${rivalStarterName} and headed north! Take these 10 Joeballs and your Joedex!`,
              'Explore Copolla to earn all 8 Gym Badges, then challenge the Indigo League!',
            ],
            { playerName: state.playerName, rivalName: state.rivalName }
          ),
        });
      },
      onBackToTitle: () => {
        enterOpening();
      },
    });
    return inst;
  }
);

export const ensureBattleUI = createLazySingleton(
  () => G.battleUI,
  (inst) => {
    G.battleUI = inst;
  },
  async () => {
    const { BattleUI } = await loadLazy('The battle menu', () => import('../ui/battleUI.js'));
    const inst = new BattleUI(uiRoot, {
      onMove: (idx) => G.battle?.executeMove(idx),
      onThrowBall: (ballId) => G.battle?.throwJoeball(ballId),
      onUseItem: (itemId, targetPartyIdx) => {
        if (typeof G.battle?.useItemInBattle === 'function') {
          G.battle.useItemInBattle(itemId, targetPartyIdx);
        }
      },
      onSwitch: (idx) => G.battle?.switchCreature(idx),
      onRun: () => G.battle?.tryRun(),
      onShiftResponse: (idx) => G.battle?.respondShiftPrompt?.(idx),
      onAdvance: (mode) => G.battle?.advanceDialogue?.(mode),
    });
    inst.setTextSpeed?.(state.options?.textSpeed || 'mid');
    return inst;
  }
);

export const ensureCatchModalUI = createLazySingleton(
  () => G.catchModalUI,
  (inst) => {
    G.catchModalUI = inst;
  },
  async () => {
    const { CatchModalUI } = await loadLazy('The catch screen', () => import('../ui/catchModalUI.js'));
    return new CatchModalUI(uiRoot);
  }
);

export const ensureMoveLearnUI = createLazySingleton(
  () => G.moveLearnUI,
  (inst) => {
    G.moveLearnUI = inst;
  },
  async () => {
    const { MoveLearnUI } = await loadLazy('The move-learn screen', () => import('../ui/moveLearnUI.js'));
    return new MoveLearnUI(uiRoot);
  }
);

export const ensureSummaryUI = createLazySingleton(
  () => G.summaryUI,
  (inst) => {
    G.summaryUI = inst;
  },
  async () => {
    const [{ SummaryUI }, flows] = await Promise.all([
      loadLazy('The summary screen', () => import('../ui/summaryUI.js')),
      ensureGameplayFlows(),
    ]);
    return new SummaryUI(uiRoot, {
      onReorderMoves: () => {
        saveGame(false);
      },
      onChange: () => {
        saveGame(false);
        if (G.joedexUI?.isOpen) G.joedexUI.render();
        if (G.pcBoxUI?.isOpen) G.pcBoxUI.render(state);
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
      },
      onUseFieldMove: (creature, move) => flows.handleUseFieldMove(creature, move),
    });
  }
);

export const ensureShopUI = createLazySingleton(
  () => G.shopUI,
  (inst) => {
    G.shopUI = inst;
  },
  async () => {
    const { ShopUI } = await loadLazy('The shop', () => import('../ui/shopUI.js'));
    return new ShopUI(uiRoot, {
      onBuy: (itemId, qty) => {
        const item = ITEMS[itemId];
        if (!item) return;
        const cost = item.price * qty;
        if ((state.money ?? 0) < cost) return;
        state.money -= cost;
        state.bag[itemId] = (state.bag[itemId] ?? 0) + qty;
        saveGame(false);
        G.hud.render(state);
      },
      onSell: (itemId, qty) => {
        const item = ITEMS[itemId];
        if (!item) return false;
        const owned = state.bag?.[itemId] ?? 0;
        const sellQty = Math.min(owned, Math.max(1, qty));
        const unitPrice = getSellPrice(itemId);
        if (sellQty <= 0 || unitPrice <= 0) return false;
        state.bag[itemId] = Math.max(0, owned - sellQty);
        state.money = (state.money ?? 0) + unitPrice * sellQty;
        saveGame(false);
        G.hud.render(state);
        return true;
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
      },
    });
  }
);

export const ensurePCBoxUI = createLazySingleton(
  () => G.pcBoxUI,
  (inst) => {
    G.pcBoxUI = inst;
  },
  async () => {
    const { PCBoxUI } = await loadLazy('The PC', () => import('../ui/pcBoxUI.js'));
    return new PCBoxUI(uiRoot, {
      onHealAll: () => healParty(),
      onInspect: (creature) => {
        if (creature) ensureSummaryUI().then((ui) => ui.open(creature, state));
      },
      onOpenDiploma: () => {
        state.diplomaEarned = true;
        saveGame(false);
        ensureDiplomaUI().then((ui) => ui.open(state));
      },
      onChange: () => {
        syncOverworldState();
        syncInteriorsState();
        saveGame(false);
        G.hud.render(state);
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
      },
    });
  }
);

export const ensureBagUI = createLazySingleton(
  () => G.bagUI,
  (inst) => {
    G.bagUI = inst;
  },
  async () => {
    const [{ BagUI }, flows] = await Promise.all([
      loadLazy('The Bag', () => import('../ui/bagUI.js')),
      ensureGameplayFlows(),
    ]);
    return new BagUI(uiRoot, {
      onUseItem: (itemId, partyIdx) => flows.useItemInOverworld(itemId, partyIdx),
      onTeachTm: (tmId, partyIdx) => flows.teachTmInOverworld(tmId, partyIdx),
      onChange: () => {
        saveGame(false);
        G.hud.render(state);
      },
      onUseItemfinder: () => {
        if (state.mode === 'INTERIOR') {
          audio.playItemfinderPing?.() ?? audio.playSelect?.();
          const found = G.interiors?.findNearestInteriorHiddenItem?.();
          if (!found) {
            G.hud.setToast('Joe-Finder: No hidden items detected in this area.');
          } else if (found.dist <= 2.2) {
            G.hud.setToast('Joe-Finder: Ping! Something is hidden RIGHT HERE - press F!');
          } else {
            G.hud.setToast(`Joe-Finder: Ping! Hidden item ~${found.dist}m ${found.dirLabel}!`);
          }
          return;
        }
        if (state.mode !== 'OVERWORLD') {
          G.hud.setToast('Joe-Finder only works outdoors or inside dungeons!');
          return;
        }
        audio.playItemfinderPing?.() ?? audio.playSelect?.();
        const scan = G.overworld?.scanHiddenItems?.();
        if (!scan?.found) {
          G.hud.setToast('Joe-Finder: All hidden items in Copolla Region have been found!');
        } else if (scan.distance <= 2.2) {
          G.hud.setToast('Joe-Finder: Ping! Something is buried RIGHT UNDERFOOT - press F!');
        } else {
          G.hud.setToast(`Joe-Finder: Ping! Hidden item ~${scan.distance}m ${scan.direction}!`);
        }
      },
      onToggleBike: () => flows.toggleBicycle(),
      onUseRod: (rodId) => flows.startFishingWithRod(rodId),
      onUseEscapeRope: (itemId = 'escape_rope') => {
        if (state.mode !== 'OVERWORLD' && state.mode !== 'INTERIOR') return false;
        if (!gameState.canTransition()) return false;
        const count = state.bag?.[itemId] ?? 0;
        if (count <= 0) return false;
        state.bag[itemId] = count - 1;
        audio.playWarp?.() ?? audio.playRun?.() ?? audio.playSelect?.();
        if (state.surfActive) {
          state.surfActive = false;
          G.overworld?.setSurfActive?.(false);
        }
        if (state.mode === 'INTERIOR') {
          const roomMeta = G.interiors?.getActiveRoomMeta?.();
          const targetDoorId = roomMeta?.isDungeon
            ? roomMeta.dungeonEntranceDoorId || roomMeta.roomId
            : state.lastHealCenterDoorId || 'house_1f';
          const exitPos = G.overworld?.getDoorExitPosition?.(targetDoorId) || G.getDoorExitPosition(targetDoorId);
          const toastMsg = roomMeta?.isDungeon
            ? 'Used Escape Rope! Escaped outside the dungeon!'
            : 'Used Escape Rope! Warped back to safety!';
          const exitZone =
            G.overworld?._computeZoneLabel?.(G.overworld?._getZoneAt?.(exitPos.x, exitPos.z)) ||
            G.overworld?.currentZoneName ||
            'Pallet Town';
          playRoomFade(() => {
            G.overworld.setTrainerPosition(exitPos.x, exitPos.z, exitPos.yaw ?? 0);
            enterOverworld();
            recordVisitedLandmark(G.hud.zoneName, exitPos.x, exitPos.z);
            G.hud.setToast(toastMsg);
            saveGame(false);
            G.hud.render(state);
          }, { playSfx: false, preDelayMs: 360, holdMs: 220, nextTrack: getOverworldTrack(exitZone) });
        } else {
          const targetDoorId = state.lastHealCenterDoorId || 'house_1f';
          const exitPos = G.overworld?.getDoorExitPosition?.(targetDoorId) || G.getDoorExitPosition(targetDoorId);
          const exitZone =
            G.overworld?._computeZoneLabel?.(G.overworld?._getZoneAt?.(exitPos.x, exitPos.z)) ||
            G.overworld?.currentZoneName ||
            'Pallet Town';
          playRoomFade(() => {
            G.overworld.fastTravelTo(exitPos.x, exitPos.z, exitPos.yaw ?? Math.PI);
            recordVisitedLandmark(G.hud.zoneName, exitPos.x, exitPos.z);
            G.hud.setToast('Used Escape Rope! Warped back to your last heal point!');
            saveGame(false);
            G.hud.render(state);
          }, { playSfx: false, preDelayMs: 360, holdMs: 220, nextTrack: getOverworldTrack(exitZone) });
        }
        return true;
      },
      onOpenMap: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') {
          input.releaseAll();
          ensureTownMapUI().then((ui) => ui.open(state, G.overworld?.getMinimapState?.()));
        }
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
      },
    });
  }
);

export const ensureSlotsUI = createLazySingleton(
  () => G.slotsUI,
  (inst) => {
    G.slotsUI = inst;
  },
  async () => {
    const [{ SlotsUI }, flows] = await Promise.all([
      loadLazy('The slot machine', () => import('../ui/slotsUI.js')),
      ensureGameplayFlows(),
    ]);
    return new SlotsUI(uiRoot, {
      onBuyCoins: (amount, cost) => flows.handlePrizeCornerBuyCoins(amount, cost),
      onRedeemPrize: (prize) => flows.handlePrizeCornerRedeem(prize),
      hasCoinCase: () => flows.hasCoinCase(),
      maxCoins: flows.MAX_GAME_COINS,
      onChange: () => {
        syncOverworldState();
        saveGame(false);
        G.hud.render(state);
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
      },
    });
  }
);

export const ensureNameRaterUI = createLazySingleton(
  () => G.nameRaterUI,
  (inst) => {
    G.nameRaterUI = inst;
  },
  async () => {
    const [{ NameRaterUI }, flows] = await Promise.all([
      loadLazy('The Name Rater', () => import('../ui/nameRaterUI.js')),
      ensureGameplayFlows(),
    ]);
    return new NameRaterUI(uiRoot, {
      onRename: (idx, newName) => flows.handleNameRaterRename(idx, newName),
      onChange: () => {
        syncOverworldState();
        saveGame(false);
        G.hud.render(state);
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
      },
    });
  }
);

export const ensurePrizeCornerUI = createLazySingleton(
  () => G.prizeCornerUI,
  (inst) => {
    G.prizeCornerUI = inst;
  },
  async () => {
    const [{ PrizeCornerUI }, flows] = await Promise.all([
      loadLazy('The Prize Corner', () => import('../ui/prizeCornerUI.js')),
      ensureGameplayFlows(),
    ]);
    return new PrizeCornerUI(uiRoot, {
      onBuyCoins: (amount, cost) => flows.handlePrizeCornerBuyCoins(amount, cost),
      onRedeemPrize: (prize) => flows.handlePrizeCornerRedeem(prize),
      onChange: () => {
        syncOverworldState();
        saveGame(false);
        G.hud.render(state);
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
      },
    });
  }
);

export const ensureSafariZoneUI = createLazySingleton(
  () => G.safariZoneUI,
  (inst) => {
    G.safariZoneUI = inst;
  },
  async () => {
    const { SafariZoneUI } = await loadLazy('The Safari Zone screen', () => import('../ui/safariZoneUI.js'));
    return new SafariZoneUI(uiRoot, {
      onClose: () => {
        // Also fires when closeAllModals() force-closes an encounter.
        gameState.release('safariEncounter');
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
      },
    });
  }
);

export const ensureDaycareUI = createLazySingleton(
  () => G.daycareUI,
  (inst) => {
    G.daycareUI = inst;
  },
  async () => {
    const { DaycareUI } = await loadLazy('The Day-Care', () => import('../ui/daycareUI.js'));
    return new DaycareUI(uiRoot, {
      onInspect: (creature) => {
        if (creature) ensureSummaryUI().then((ui) => ui.open(creature, state));
      },
      onChange: () => {
        syncOverworldState();
        saveGame(false);
        G.hud.render(state);
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
      },
    });
  }
);

export const ensureDiplomaUI = createLazySingleton(
  () => G.diplomaUI,
  (inst) => {
    G.diplomaUI = inst;
  },
  async () => {
    const { DiplomaUI } = await loadLazy('The diploma', () => import('../ui/diplomaUI.js'));
    return new DiplomaUI(uiRoot, {
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
      },
    });
  }
);

export const ensureEvolutionUI = createLazySingleton(
  () => G.evolutionUI,
  (inst) => {
    G.evolutionUI = inst;
  },
  async () => {
    const { EvolutionUI } = await loadLazy('The evolution screen', () => import('../ui/evolutionUI.js'));
    return new EvolutionUI(uiRoot);
  }
);

export const ensureTownMapUI = createLazySingleton(
  () => G.townMapUI,
  (inst) => {
    G.townMapUI = inst;
  },
  async () => {
    const { TownMapUI } = await loadLazy('The Town Map', () => import('../ui/townMapUI.js'));
    return new TownMapUI(uiRoot, {
      onFlyTo: (loc) => {
        if (!loc || !state.hasStarter || (state.mode !== 'OVERWORLD' && state.mode !== 'INTERIOR')) return;
        if (!gameState.canTransition()) return;
        closeAllModals();
        if (state.surfActive) {
          state.surfActive = false;
          G.overworld?.setSurfActive?.(false);
        }
        const fromInterior = state.mode === 'INTERIOR';
        audio.playIntroWhoosh?.() ?? audio.playWarp?.();
        G.hud.setToast(`Flying to ${loc.name}...`);
        playRoomFade(() => {
          if (fromInterior) enterOverworld();
          G.overworld.fastTravelTo(loc.x, loc.z, loc.yaw ?? Math.PI);
          audio.playLedgeHop?.();
          recordVisitedLandmark(G.hud.zoneName, loc.x, loc.z);
          G.hud.setToast(`Flew to ${loc.name}!`);
          saveGame(false);
          G.hud.render(state);
        }, { playSfx: false, preDelayMs: 420, holdMs: 260, nextTrack: getOverworldTrack(loc.name) });
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
      },
    });
  }
);

export const ensureOptionsUI = createLazySingleton(
  () => G.optionsUI,
  (inst) => {
    G.optionsUI = inst;
  },
  async () => {
    const { OptionsUI } = await loadLazy('Options', () => import('../ui/optionsUI.js'));
    return new OptionsUI(uiRoot, {
      onChange: (opts) => {
        applyOptions(opts, { persist: true });
      },
      onClose: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
      },
      // Flush the live game before exporting. Import leaves onSaveImported unset so the UI
      // reloads the page; applying it in place would let the next autosave overwrite it.
      onBeforeExport: () => {
        if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') saveGame(false);
      },
    });
  }
);

export const ensureHallOfFameUI = createLazySingleton(
  () => G.hallOfFameUI,
  (inst) => {
    G.hallOfFameUI = inst;
  },
  async () => {
    const { HallOfFameUI } = await loadLazy('The Hall of Fame', () => import('../ui/hallOfFameUI.js'));
    // Return the new Champion to Pallet Town. Save only *after* enterOverworld(): saveGame()
    // records the location only in OVERWORLD/INTERIOR mode, so saving while still in
    // HALL_OF_FAME kept the league room as the save location with the gauntlet reset.
    const returnHomeAsChampion = () => {
      if (state.mode !== 'HALL_OF_FAME') return;
      resetLeagueGauntlet();
      G.overworld?.setTrainerPosition?.(PALLET_FLY_X, PALLET_FLY_Z, Math.PI);
      enterOverworld();
      saveGame(false);
      G.hud?.setToast(`Welcome home to Pallet Town, Champion ${state.playerName}!`);
      G.hud?.render(state);
    };
    return new HallOfFameUI(uiRoot, {
      onContinue: returnHomeAsChampion,
      onClose: returnHomeAsChampion,
    });
  }
);
