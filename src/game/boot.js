/**
 * Boot sequence: preload, construct core UI, prepare the world, install test hooks, wire input.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as creaturesMod from '../data/creatures.js';
import { formatDialogueLines, NPCS, TRAINERS } from '../data/trainers.js';
import { preloadAllModels } from '../engine/assetLoader.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { initAccessibility } from '../engine/accessibility.js';
import { initPwa } from '../engine/swRegister.js';
import { getLastLoadInfo, loadSave, resolveRepairPlacement } from '../engine/saveSystem.js';
import { isInsideWalkableFootprint } from '../data/kantoMapData.js';
import { OpeningIntro } from '../ui/openingIntro.js';
import { OverworldHUD } from '../ui/hud.js';
import { DialogueUI } from '../ui/dialogueUI.js';
import { StartMenuUI } from '../ui/startMenuUI.js';
import { initTouchControls } from '../ui/touchControls.js';
import { G } from './context.js';
import { camera, scene, uiRoot, vfx } from './scene.js';
import { addKeyItem, hasKeyItem, PALLET_FLY_X, PALLET_FLY_Z, state } from './state.js';
import { createLoadingScreen } from './transitions.js';
import { onWorldKey } from './overlays.js';
import { gameState } from './gameState.js';
import { installUnhandledRejectionHandler, setErrorNotifier } from './lazyLoad.js';
import {
  ensureBagUI,
  ensureCatchModalUI,
  ensureEvolutionUI,
  ensureJoedexUI,
  ensureMoveLearnUI,
  ensureOptionsUI,
  ensureTownMapUI,
} from './lazyUI.js';
import { createTradeOfferModal } from '../ui/modals/tradeOfferModal.js';
import { createChoiceModal } from '../ui/modals/choiceModal.js';
import { createFossilChoiceModal } from '../ui/modals/fossilChoiceModal.js';
import { createQuizModal } from '../ui/modals/quizModal.js';
import { applyOptions, applySaveData, getSaveSummary, saveGame } from '../flows/saveFlow.js';
import { enterInterior, enterOpening, enterOverworld, enterProfIntro } from './modes.js';
import { ensureGameplayFlows } from './lazyFlows.js';
import { prepareWorld } from './prepareWorld.js';
import { IS_TEST_MODE } from '../engine/testMode.js';
const {
  SPECIES,
} = creaturesMod;

const CORE_PRELOAD_IDS = [
  'bulbajoe',
  'florajoe',
  'pyrojoe',
  'blazojoe',
  'aquajoe',
  'hydrojoe',
  'aerojoe',
  'galejoe',
  'voltajoe',
  'thundajoe',
  'nidojoe',
  'psyjoe',
  'bouldajoe',
  'titanojoe',
  'spectrajoe',
  'magmajoe',
  'frostajoe',
  'dracojoe',
  'omnijoe',
];

export async function ensureWorldReady(label = 'Loading Copolla Region...') {
  if (G.worldReady) return;
  G.loadingScreen.show(label);
  try {
    await G.worldReadyPromise;
  } finally {
    await G.loadingScreen.hide();
  }
}

export async function boot() {
  // Errors the player should see: failed lazy chunks (loadLazy) and unhandled rejections show a
  // HUD toast (or the console before the HUD exists); stale chunks show the reload banner.
  setErrorNotifier((msg) => {
    if (G.hud?.setToast) {
      G.hud.setToast(msg);
      G.hud.render?.(state);
    } else {
      console.warn(`[copolla] ${msg}`);
    }
  });
  installUnhandledRejectionHandler();
  initAccessibility();
  // Service worker: production builds only (never ?test or under automation); also shows the
  // update-ready and failed-chunk reload banners.
  initPwa();
  G.loadingScreen = createLoadingScreen();
  // Warm the lazily-imported Pokered music data in parallel with Phase 1 GLBs (non-blocking).
  audio.preloadMusicData?.();

  // Phase 1: Immediate blocking boot — only the 10 GLBs needed by Opening Intro + Title Screen
  const phase1Urls = [
    '/models/trainer.glb',
    '/models/joeball.glb',
    SPECIES.spectrajoe?.modelUrl || '/models/creatures/spectrajoe.glb',
    SPECIES.nidojoe?.modelUrl || '/models/creatures/nidojoe.glb',
    SPECIES.bulbajoe?.modelUrl || '/models/creatures/bulbajoe.glb',
    SPECIES.pyrojoe?.modelUrl || '/models/creatures/pyrojoe.glb',
    SPECIES.aquajoe?.modelUrl || '/models/creatures/aquajoe.glb',
    SPECIES.voltajoe?.modelUrl || '/models/creatures/voltajoe.glb',
    '/models/props/tree_oak.glb',
    '/models/props/tall_grass.glb',
  ];
  const dedupedPhase1Urls = [...new Set(phase1Urls.filter(Boolean))];
  G.loadingScreen.setProgress(0, dedupedPhase1Urls.length, 'Loading Opening Intro...');

  await preloadAllModels(dedupedPhase1Urls, (loaded, total) => {
    G.loadingScreen.setProgress(loaded, total, 'Loading Opening Intro...');
  });

  // Preload remaining core 19 story/battle creature GLBs + early-game/core NPCs + world props in Phase 2
  const coreCreatureUrls = CORE_PRELOAD_IDS.map((id) => SPECIES[id]?.modelUrl);
  const earlyNpcBasenames = new Set([
    'mama_joe.glb',
    'prof_copolla.glb',
    'mart_clerk.glb',
    'nurse_joe.glb',
    'trainer_scout.glb',
    'daisy_joe.glb',
    'rival.glb',
    'lass_joe.glb',
  ]);
  const earlyNpcUrls = [...Object.values(NPCS), ...Object.values(TRAINERS)]
    .map((entry) => entry?.modelUrl)
    .filter((url) => url && earlyNpcBasenames.has(url.split('/').pop()));
  const allWorldUrls = [
    ...coreCreatureUrls,
    ...earlyNpcUrls,
    '/models/trainer.glb',
    '/models/joeball.glb',
    '/models/props/tree_oak.glb',
    '/models/props/tree_pine.glb',
    '/models/props/tall_grass.glb',
    '/models/props/rock_prop.glb',
    '/models/props/lab_building.glb',
    '/models/props/joecenter.glb',
    '/models/props/joemart.glb',
    '/models/props/route_sign.glb',
    '/models/props/item_orb.glb',
  ];
  const phase1Set = new Set(dedupedPhase1Urls);
  G.remainingWorldUrls = [...new Set(allWorldUrls.filter((u) => u && !phase1Set.has(u)))];

  G.worldReady = false;
  G.worldReadyPromise = null;
  let isEnteringWorld = false;

  const formatSlotTime = (savedAt) => {
    const ts = Number(savedAt);
    if (!Number.isFinite(ts) || ts <= 0) return '';
    try {
      return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const formatSlotChoiceLabel = (prefix, slotSummary) => {
    const name = String(slotSummary.playerName || 'JOE').toUpperCase();
    const badges = slotSummary.badgeCount ?? 0;
    const loc = String(slotSummary.locationId || 'overworld').replace(/_/g, ' ');
    const when = formatSlotTime(slotSummary.savedAt);
    return `${prefix}: ${name} · ${badges} Badge${badges === 1 ? '' : 's'} · ${loc}${when ? ` (${when})` : ''}`;
  };

  const loadSavedSlot = async (requestedSlot) => {
    if (isEnteringWorld) return;
    isEnteringWorld = true;
    try {
      audio.unlock();
      const summary = getSaveSummary();
      const targetSlot =
        requestedSlot === 'manual' || requestedSlot === 'auto'
          ? requestedSlot
          : summary.activeSlot || 'auto';
      const saved = loadSave({ slot: targetSlot });
      const loadInfo = getLastLoadInfo();
      if (!saved || (!saved.party?.length && !saved.locationId)) return;
      gameState.cancelPendingSave();
      await ensureWorldReady('Loading Copolla Region...');
      applySaveData(saved);
      applyOptions(state.options, { persist: false });
      // Load-time repair: an all-fainted party was healed by loadSave(); put the player outside
      // the last Joe-Center (or on a walkable tile) instead of where they were saved.
      const placement = resolveRepairPlacement(state, loadInfo, {
        getDoorExitPosition: (id) => G.overworld?.getDoorExitPosition?.(id) || G.getDoorExitPosition(id),
        isWalkable: (x, z) => isInsideWalkableFootprint(x, z),
        fallback: { x: PALLET_FLY_X, z: PALLET_FLY_Z, yaw: Math.PI },
      });
      if (placement) Object.assign(state, placement);
      G.overworld.setTrainerPosition(
        state.playerPos?.x ?? PALLET_FLY_X,
        state.playerPos?.z ?? PALLET_FLY_Z,
        state.playerYaw ?? saved.playerYaw ?? Math.PI
      );
      if (state.locationId && state.locationId !== 'overworld') {
        enterInterior(state.locationId, state.interiorPos || 'default', state.returnDoorId || null);
      } else {
        enterOverworld();
      }
      const slotLabel = targetSlot === 'manual' ? 'Manual Save' : 'Auto Save';
      if (loadInfo?.usedBackup) {
        G.hud.setToast(`Your last ${slotLabel} was damaged, so the previous backup was loaded.`);
      } else if (loadInfo?.placeAtHealCenter) {
        G.hud.setToast(`Loaded ${slotLabel}. Your team was patched up at the Joe-Center.`);
      } else {
        G.hud.setToast(`Loaded ${slotLabel} — welcome back, ${state.playerName}!`);
      }
      G.hud.render(state);
    } finally {
      isEnteringWorld = false;
    }
  };

  G.openingIntro = new OpeningIntro(scene, camera, vfx, uiRoot, {
    onContinue: (slot) => loadSavedSlot(slot),
    onNewGame: async () => {
      if (isEnteringWorld) return;
      isEnteringWorld = true;
      try {
        audio.unlock();
        await ensureWorldReady('Loading Copolla Region...');
        await enterProfIntro();
      } finally {
        isEnteringWorld = false;
      }
    },
    onOptions: () => {
      audio.unlock();
      ensureOptionsUI().then((ui) => ui.open(state.options));
    },
    onReplayIntro: () => {
      audio.unlock();
    },
  });

  G.hud = new OverworldHUD(uiRoot, {
    onOpenJoedex: () => {
      if (gameState.canOpenMenu()) {
        audio.playSelect();
        input.releaseAll();
        ensureJoedexUI().then((ui) => {
          if (gameState.canOpenMenu()) {
            ui.open(state);
          }
        });
      }
    },
    onOpenBag: () => {
      if (gameState.canOpenMenu()) {
        audio.playSelect();
        input.releaseAll();
        ensureBagUI().then((ui) => {
          if (gameState.canOpenMenu()) {
            ui.open(state);
          }
        });
      }
    },
    onOpenMenu: () => {
      if (gameState.canOpenMenu()) {
        input.releaseAll();
        G.startMenuUI.open(state);
      }
    },
    onSave: () => {
      if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') saveGame(true, 'manual');
    },
    onToggleMute: (muted) => audio.setMuted(muted),
    onToggleMusic: (muted) => audio.setMusicMuted?.(muted),
    onInteract: () => {
      // HUD/touch interact button: same gate as the keyboard's world layer.
      if (!gameState.canInteract()) return;
      if (state.mode === 'INTERIOR') G.interiors?.interact();
      else G.overworld?.interact();
    },
    onHeal: () => ensureGameplayFlows().then((f) => f.handleInteract({ kind: 'heal' })),
  });

  G.dialogueUI = new DialogueUI(uiRoot);

  G.tradeOfferModal = createTradeOfferModal(uiRoot);
    G.choiceModal = createChoiceModal(uiRoot);
  G.fossilChoiceModal = createFossilChoiceModal(uiRoot);
  G.quizModal = createQuizModal(uiRoot);

  G.startMenuUI = new StartMenuUI(uiRoot, {
    onJoedex: () => {
      input.releaseAll();
      ensureJoedexUI().then((ui) => gameState.canOpenMenu() && ui.open(state, 'joedex'));
    },
    onParty: () => {
      input.releaseAll();
      ensureJoedexUI().then((ui) => gameState.canOpenMenu() && ui.open(state, 'party'));
    },
    onBag: () => {
      input.releaseAll();
      ensureBagUI().then((ui) => gameState.canOpenMenu() && ui.open(state));
    },
    onTownMap: () => {
      input.releaseAll();
      if (hasKeyItem('town_map')) {
        ensureTownMapUI().then((ui) => gameState.canOpenMenu() && ui.open(state, G.overworld?.getMinimapState?.()));
      } else {
        audio.playDialog?.() ?? audio.playSelect();
        const msg = formatDialogueLines(
          ["You don't have a Town Map yet! Visit {RIVAL}'s sister Daisy Joe in Pallet Town!"],
          { playerName: state.playerName, rivalName: state.rivalName }
        )[0];
        G.hud.setToast(msg);
        G.dialogueUI.show({
          speaker: 'Town Map',
          lines: [msg],
        });
      }
    },
    onTrainerCard: () => {
      input.releaseAll();
      ensureJoedexUI().then((ui) => gameState.canOpenMenu() && ui.open(state, 'trainer'));
    },
    onSave: () => {
      saveGame(true, 'manual');
    },
    onLoad: () => {
      input.releaseAll();
      const summary = getSaveSummary();
      const manual = summary.slots?.manual || null;
      const auto = summary.slots?.auto || null;
      if (!manual && !auto) {
        G.hud.setToast('No saved slots available yet. Press SAVE to create a Manual Save!');
        return;
      }
      const choices = [];
      if (manual) {
        choices.push({
          label: formatSlotChoiceLabel('Manual Save', manual),
          onSelect: () => loadSavedSlot('manual'),
        });
      }
      if (auto) {
        choices.push({
          label: formatSlotChoiceLabel('Auto Save', auto),
          onSelect: () => loadSavedSlot('auto'),
        });
      }
      choices.push({ label: 'Cancel', onSelect: () => {} });
      G.choiceModal.open({
        title: 'Load Save Slot',
        message: 'Choose which save slot to load (unsaved progress since then will be replaced):',
        choices,
      });
    },
    onOptions: () => {
      input.releaseAll();
      ensureOptionsUI().then((ui) => gameState.canOpenMenu() && ui.open(state.options));
    },
    onTitleScreen: () => {
      saveGame(false);
      enterOpening();
    },
    onClose: () => {
      if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') G.hud.render(state);
    },
  });

  applyOptions(state.options, { persist: false });

  await G.openingIntro.init();

  G.worldReadyPromise = prepareWorld();
  if (IS_TEST_MODE) {
    const { installEventsTestHooks, installVfxTestHooks } = await import('./testHooks.js');
    installVfxTestHooks();
    installEventsTestHooks();
  }

  const searchParams = new URLSearchParams(window.location.search);
  const inspectSection = searchParams.get('inspect') || searchParams.get('section');
  const INSPECT_COORDS = {
    pallet_town: { x: -153.3, z: 87.5, yaw: Math.PI },
    route_1: { x: -153.3, z: 56.0, yaw: Math.PI },
    viridian_city: { x: -151.9, z: 5.0, yaw: Math.PI },
    viridian_forest_n: { x: -163.1, z: -111.3, yaw: 0 },
    pewter_city: { x: -158.9, z: -150.5, yaw: Math.PI },
    mt_moon: { x: -30.1, z: -181.3, yaw: Math.PI },
    cerulean_city: { x: 97.3, z: -175.0, yaw: Math.PI },
    vermilion_city: { x: 86.1, z: 6.3, yaw: Math.PI },
    saffron_city: { x: 98.7, z: -74.0, yaw: Math.PI },
    celadon_city: { x: -16.1, z: -80.5, yaw: Math.PI },
    lavender_town: { x: 230.3, z: -80.5, yaw: Math.PI },
    fuchsia_city: { x: 13.3, z: 165.9, yaw: Math.PI },
    cinnabar_island: { x: -151.9, z: 244.3, yaw: Math.PI },
    town_map: { x: -153.3, z: 87.5, yaw: Math.PI },
  };
  if (inspectSection && inspectSection.startsWith('interior:')) {
    if (!isEnteringWorld) {
      isEnteringWorld = true;
      try {
        await ensureWorldReady('Loading Copolla Region...');
        const roomId = inspectSection.slice('interior:'.length).trim() || 'bedroom_2f';
        state.hasStarter = true;
        addKeyItem('town_map');
        enterInterior(roomId, 'default');
        G.hud.render(state);
      } finally {
        isEnteringWorld = false;
      }
    }
  } else if (inspectSection && inspectSection.startsWith('world:')) {
    const [wxStr, wzStr] = inspectSection.slice('world:'.length).split(',');
    const wx = Number(wxStr);
    const wz = Number(wzStr);
    if (Number.isFinite(wx) && Number.isFinite(wz) && !isEnteringWorld) {
      isEnteringWorld = true;
      try {
        await ensureWorldReady('Loading Copolla Region...');
        state.hasStarter = true;
        addKeyItem('town_map');
        G.overworld.setTrainerPosition(wx, wz, Math.PI);
        enterOverworld();
        G.hud.render(state);
      } finally {
        isEnteringWorld = false;
      }
    }
  } else if (inspectSection && INSPECT_COORDS[inspectSection]) {
    if (!isEnteringWorld) {
      isEnteringWorld = true;
      try {
        await ensureWorldReady('Loading Copolla Region...');
        const target = INSPECT_COORDS[inspectSection];
        state.hasStarter = true;
        addKeyItem('town_map');
        G.overworld.setTrainerPosition(target.x, target.z, target.yaw);
        enterOverworld();
        G.hud.render(state);
        if (inspectSection === 'town_map') {
          (await ensureTownMapUI()).open(state, G.overworld.getMinimapState());
        }
      } finally {
        isEnteringWorld = false;
      }
    }
  } else {
    await G.loadingScreen.waitForStart();
    await G.loadingScreen.hide();
    enterOpening();
  }

  G.worldReadyPromise
    .then(() => {
      setTimeout(() => {
        ensureJoedexUI().catch(() => {});
        ensureBagUI().catch(() => {});
        ensureTownMapUI().catch(() => {});
        ensureOptionsUI().catch(() => {});
        ensureMoveLearnUI().catch(() => {});
        ensureEvolutionUI().catch(() => {});
        ensureCatchModalUI().catch(() => {});
      }, 3500);
    })
    .catch(() => {});

  // World keys. The input router (src/engine/input.js) delivers a key here ONLY when no overlay
  // layer is open: every overlay pushes its own layer and handles its own cancel/confirm, so the
  // key that closes a box can never fall through to interact() or a door.
  input.setWorldHandler(onWorldKey);

  initTouchControls(uiRoot);
}
