/**
 * Deterministic test API (window.__COPOLLA_TEST__), test mode only.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as creaturesMod from '../data/creatures.js';
import { getCounterStarter } from '../data/trainers.js';
import { input } from '../engine/input.js';
import { FIXED_STEP_DT } from '../engine/testMode.js';
import { POKERED_MART_INVENTORIES, PRIZE_CORNER_CATALOG } from '../data/pokeredTrades.js';
import { addCreatureToCollection, hasSave } from '../engine/saveSystem.js';
import { G } from './context.js';
import { renderer } from './scene.js';
import { state } from './state.js';
import { isFieldInputReady, isOverlayOpen } from './overlays.js';
import {
  ensureDaycareUI,
  ensureDiplomaUI,
  ensureNameRaterUI,
  ensureOptionsUI,
  ensurePCBoxUI,
  ensurePrizeCornerUI,
  ensureShopUI,
  ensureSlotsUI,
  ensureSummaryUI,
  ensureTownMapUI,
} from './lazyUI.js';
import { syncInteriorsState, syncOverworldState } from './worldSync.js';
import { startWildEncounter } from '../flows/battleFlow.js';
import { testInteractionCounts } from '../flows/interactions/index.js';
import { clock, tick } from './loop.js';
const {
  SPECIES,
  createCreatureInstance,
  getDisplayName,
} = creaturesMod;

/**
 * Deterministic test API (test mode only): step() advances the simulation synchronously
 * without rendering, so e2e tests don't depend on headless WebGL frame rate.
 */
export function installTestApi() {
  const dispatchLog = [];
  input.onDispatch((d) => {
    dispatchLog.push({ target: d.target, code: d.code, actions: d.actions, mode: state.mode });
    if (dispatchLog.length > 500) dispatchLog.shift();
  });
  const vec = (v) => (v ? { x: v.x, y: v.y, z: v.z } : null);
  const promptInfo = (p) => (p ? { kind: p.kind || null, id: p.id || null, label: p.label || null } : null);
  const creatureInfo = (c) =>
    c
      ? {
          speciesId: c.speciesId,
          name: getDisplayName(c),
          level: c.level,
          hp: c.hp,
          maxHp: c.maxHp,
        }
      : null;

  const api = {
    getRendererInfo() {
      return {
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        programs: renderer.info.programs?.length ?? 0,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      };
    },
    step(frames = 1, dt = FIXED_STEP_DT) {
      const n = Math.max(0, Math.floor(Number(frames) || 0));
      const stepDt = Math.max(0, Number(dt) || FIXED_STEP_DT);
      for (let i = 0; i < n; i++) {
        G.testTimeOffset += stepDt;
        tick(stepDt, clock.elapsedTime + G.testTimeOffset);
      }
      return api.getState();
    },
    getMode: () => state.mode,
    isOverlayOpen: () => isOverlayOpen(),
    isFieldInputReady: () => isFieldInputReady(),
    /** Input router introspection: live layers and a log of where each key press was routed. */
    input: {
      layers: () => input.layerNames(),
      log: () => dispatchLog.slice(),
      clearLog: () => {
        dispatchLog.length = 0;
      },
      bindings: () => input.getBindings(),
    },
    /** Counts of field interactions (interact() reaching handleInteract / doors / trainers). */
    interactions: () => ({ ...testInteractionCounts }),
    /**
     * Open an overlay the way its NPC / menu would (for the overlay keyboard matrix). Resolves
     * once it is on screen.
     */
    async openOverlay(name) {
      const lead = (state.party || [])[0] || null;
      switch (name) {
        case 'shop': {
          const inv = POKERED_MART_INVENTORIES.joe_mart || Object.values(POKERED_MART_INVENTORIES)[0];
          (await ensureShopUI()).open(state, inv ? { title: inv.title, itemIds: inv.itemIds } : {});
          break;
        }
        case 'pcBox':
          (await ensurePCBoxUI()).open(state);
          break;
        case 'daycare':
          (await ensureDaycareUI()).open(state);
          break;
        case 'slots':
          (await ensureSlotsUI()).open(state);
          break;
        case 'prizeCorner':
          (await ensurePrizeCornerUI()).open(state, PRIZE_CORNER_CATALOG, 'cashier');
          break;
        case 'nameRater':
          (await ensureNameRaterUI()).open(state);
          break;
        case 'summary':
          if (lead) (await ensureSummaryUI()).open(lead, state);
          break;
        case 'diploma':
          (await ensureDiplomaUI()).open(state);
          break;
        case 'townMap':
          (await ensureTownMapUI()).open(state, G.overworld?.getMinimapState?.());
          break;
        case 'options':
          (await ensureOptionsUI()).open(state.options);
          break;
        case 'tradeOffer':
          if (lead) {
            G.tradeOfferModal.open({
              npc: { name: 'Test Trader' },
              offeredCreature: lead,
              partyIdx: 0,
              offer: { wantSpeciesId: lead.speciesId, giveSpeciesId: lead.speciesId, giveNickname: 'TESTJOE', giveLevel: lead.level },
              onConfirm: () => {},
            });
          }
          break;
        case 'fossilChoice':
          G.fossilChoiceModal.open({
            npc: { name: 'Test Fossils' },
            options: [
              { choice: 'helix', label: 'Helix Fossil' },
              { choice: 'dome', label: 'Dome Fossil' },
            ],
            onChoose: () => {},
          });
          break;
        case 'quiz':
          G.quizModal.open({ quizIndex: 0, question: 'Test question?', choices: ['Yes', 'No'], onAnswer: () => {} });
          break;
        case 'choice':
          G.choiceModal.open({
            title: 'Test',
            message: 'Pick one',
            choices: [
              { label: 'First', onSelect: () => {} },
              { label: 'Second', onSelect: () => {} },
            ],
          });
          break;
        default:
          throw new Error(`openOverlay: unknown overlay ${name}`);
      }
      return api.getState();
    },
    getState() {
      return {
        mode: state.mode,
        locationId: state.locationId,
        playerName: state.playerName,
        rivalName: state.rivalName,
        hasStarter: Boolean(state.hasStarter),
        party: (state.party || []).map(creatureInfo),
        worldLoaded: Boolean(G.overworld && G.interiors),
        overlayOpen: isOverlayOpen(),
        inputLayers: input.layerNames(),
        dialogueOpen: Boolean(G.dialogueUI?.isOpen),
        startMenuOpen: Boolean(G.startMenuUI?.isOpen),
        openingPhase: state.mode === 'OPENING' ? G.openingIntro?.phase || null : null,
        profIntroStep: state.mode === 'PROF_INTRO' ? G.profIntro?.step || null : null,
        roomTransitioning: G.isRoomTransitioning,
        battleTransitioning: G.isBattleTransitioning,
        interior:
          state.mode === 'INTERIOR' && G.interiors
            ? {
                roomId: G.interiors.activeRoomId,
                pos: vec(G.interiors.trainerPos),
                yaw: G.interiors.trainerYaw,
                prompt: promptInfo(G.interiors.currentPrompt),
              }
            : null,
        overworld:
          state.mode === 'OVERWORLD' && G.overworld
            ? {
                pos: vec(G.overworld.trainerPos),
                yaw: G.overworld.trainerYaw,
                zone: G.overworld.currentZoneName || null,
                prompt: promptInfo(G.overworld.currentPrompt),
              }
            : null,
        battle:
          state.mode === 'BATTLE' && G.battle
            ? {
                active: Boolean(G.battle.active),
                busy: Boolean(G.battle.busy),
                uiVisible: Boolean(G.battleUI?.el && !G.battleUI.el.classList.contains('hidden')),
                uiBusy: Boolean(G.battleUI?.lastState?.busy),
                log: G.battleUI?.lastState?.log ?? null,
                player: creatureInfo(G.battle.playerCreature),
                enemy: creatureInfo(G.battle.wildCreature),
              }
            : null,
      };
    },
    dialogue: {
      isOpen: () => Boolean(G.dialogueUI?.isOpen),
      text: () => (G.dialogueUI?.isOpen ? String(G.dialogueUI.lines?.[G.dialogueUI.lineIdx] ?? '') : null),
      speaker: () => (G.dialogueUI?.isOpen ? G.dialogueUI.speaker || '' : null),
      isRevealing: () => Boolean(G.dialogueUI?.isRevealing),
    },
    startMenu: {
      isOpen: () => Boolean(G.startMenuUI?.isOpen),
      focusIdx: () => G.startMenuUI?.focusIdx ?? -1,
      items: () => (G.startMenuUI?._items || []).map((it) => it.id),
    },
    /** World-space positions of the active room's interactables and warps (for walking to them). */
    getInteriorLayout() {
      if (state.mode !== 'INTERIOR' || !G.interiors) return null;
      const room = G.interiors.rooms?.get?.(G.interiors.activeRoomId);
      if (!room) return null;
      const ox = room.offsetX || 0;
      return {
        roomId: room.id,
        entities: (room.entities || []).map((e) => ({ id: e.id, kind: e.kind, x: ox + e.x, z: e.z })),
        warps: (room.warps || []).map((w) => ({
          x: ox + w.x,
          z: w.z,
          warpTo: w.warpTo || null,
          exitToOverworld: w.exitToOverworld || null,
        })),
      };
    },
    hasSave: () => hasSave(),
    /** Skip the lab story segment: put a starter straight into the party. */
    giveStarter(speciesId = 'pyrojoe', level = 5) {
      const picked = SPECIES[speciesId] ? speciesId : 'pyrojoe';
      if (!(state.party || []).length) {
        addCreatureToCollection(state, createCreatureInstance(picked, level));
      }
      state.starterId = picked;
      state.rivalStarterId = getCounterStarter(picked);
      state.hasStarter = true;
      syncInteriorsState();
      syncOverworldState();
      G.hud?.render?.(state);
      return api.getState();
    },
    /** Start a wild battle through the real encounter path (returns when the battle is set up). */
    startWildEncounter(speciesId = 'nidojoe', level = 3) {
      return startWildEncounter(speciesId, level, null, { mode: 'wild' }).then(() => state.mode);
    },
  };
  window.__COPOLLA_TEST__ = api;
}
