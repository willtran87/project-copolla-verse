/**
 * Overlay/cutscene/field-input readiness checks, world key handler, battle UI reveal and closeAllModals.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { IS_TEST_MODE } from '../engine/testMode.js';
import { G } from './context.js';
import { state } from './state.js';
import { ensureBagUI, ensureBattleUI, ensureJoedexUI } from './lazyUI.js';
import { toggleBicycle } from '../flows/fieldMoves.js';

function isCutsceneActive() {
  return Boolean(G.overworld?.cutscene?.isActive || G.interiors?.cutscene?.isActive);
}

export function isOverlayOpen() {
  return Boolean(
    G.joedexUI?.isOpen ||
      G.shopUI?.isOpen ||
      G.pcBoxUI?.isOpen ||
      G.bagUI?.isOpen ||
      G.dialogueUI?.isOpen ||
      G.evolutionUI?.isOpen ||
      G.startMenuUI?.isOpen ||
      G.townMapUI?.isOpen ||
      G.optionsUI?.isOpen ||
      G.hallOfFameUI?.isOpen ||
      G.catchModalUI?.isOpen ||
      G.moveLearnUI?.isOpen ||
      G.summaryUI?.isOpen ||
      G.slotsUI?.isOpen ||
      G.nameRaterUI?.isOpen ||
      G.prizeCornerUI?.isOpen ||
      G.safariZoneUI?.isOpen ||
      G.safariEncounterActive ||
      G.choiceModal?.isOpen ||
      G.daycareUI?.isOpen ||
      G.diplomaUI?.isOpen ||
      G.tradeOfferModal?.isOpen ||
      G.fossilChoiceModal?.isOpen ||
      G.quizModal?.isOpen ||
      G.starterUI?.isPreviewOpen ||
      G.interiors?.isModalOpen ||
      isCutsceneActive()
  );
}

/**
 * Scripted sequences during which the field ignores keys even though no overlay layer is open:
 * non-field modes, room fades, battle transitions, the fishing cast, cutscenes, the Safari
 * encounter hand-off.
 */
function isFieldScriptBusy() {
  return (
    (state.mode !== 'OVERWORLD' && state.mode !== 'INTERIOR') ||
    G.isRoomTransitioning ||
    G.isBattleTransitioning ||
    G.fishingBusy ||
    G.safariEncounterActive ||
    isCutsceneActive()
  );
}

/** The field may act on input (open a menu, interact): no overlay layer and no script running. */
export function isFieldInputReady() {
  return input.isWorldFocused() && !isFieldScriptBusy();
}

/**
 * Invariant check: an overlay that is open must own the keyboard through an input layer. Returns
 * the name of an open overlay if the world is (wrongly) receiving keys while it is up.
 */
function findOverlayWithoutLayer() {
  const overlays = {
    joedexUI: G.joedexUI, shopUI: G.shopUI, pcBoxUI: G.pcBoxUI, bagUI: G.bagUI, dialogueUI: G.dialogueUI, evolutionUI: G.evolutionUI, startMenuUI: G.startMenuUI, townMapUI: G.townMapUI, optionsUI: G.optionsUI,
    hallOfFameUI: G.hallOfFameUI, catchModalUI: G.catchModalUI, moveLearnUI: G.moveLearnUI, summaryUI: G.summaryUI, slotsUI: G.slotsUI, nameRaterUI: G.nameRaterUI, prizeCornerUI: G.prizeCornerUI,
    choiceModal: G.choiceModal, daycareUI: G.daycareUI, diplomaUI: G.diplomaUI, tradeOfferModal: G.tradeOfferModal, fossilChoiceModal: G.fossilChoiceModal, quizModal: G.quizModal,
  };
  for (const [name, ui] of Object.entries(overlays)) if (ui?.isOpen) return name;
  if (G.safariZoneUI?.isOpen) return 'safariZoneUI';
  if (G.starterUI?.isPreviewOpen) return 'starterPreview';
  if (G.interiors?.isModalOpen) return 'elevatorPicker';
  return null;
}

function openFieldOverlay(ensure, openFn) {
  input.releaseAll();
  ensure().then((ui) => {
    if (isFieldInputReady()) openFn(ui);
  });
}

/** The input router's world layer: field shortcuts, then the active scene's interact key. */
export function onWorldKey(e, ctx) {
  if (ctx.type !== 'keydown') return;
  if (ctx.code === 'Tab' || ctx.code === 'Space') e.preventDefault?.();
  const stray = findOverlayWithoutLayer();
  if (stray) {
    // Should be impossible: every overlay pushes a layer. Drop the key rather than let it act.
    if (IS_TEST_MODE) console.error(`[input] world received ${ctx.code} while ${stray} is open without a layer`);
    return;
  }
  if (isFieldScriptBusy()) return;

  if (ctx.is('menu')) {
    e.preventDefault?.();
    input.releaseAll();
    G.startMenuUI.open(state);
    return;
  }
  if (ctx.is('dex')) {
    e.preventDefault?.();
    audio.playSelect();
    openFieldOverlay(ensureJoedexUI, (ui) => ui.open(state));
    return;
  }
  if (ctx.is('bag')) {
    e.preventDefault?.();
    audio.playSelect();
    openFieldOverlay(ensureBagUI, (ui) => ui.open(state));
    return;
  }
  if (ctx.is('bike')) {
    if (state.mode === 'OVERWORLD') {
      e.preventDefault?.();
      toggleBicycle();
    }
    return;
  }
  if (state.mode === 'OVERWORLD') G.overworld?.handleKey?.(e, ctx);
  else if (state.mode === 'INTERIOR') G.interiors?.handleKey?.(e, ctx);
}

let battleUiLoadErrorShown = false;

/** Show battle state once the lazily-imported BattleUI chunk is available; surface load failures. */
export function showBattleUIWhenReady(bState) {
  ensureBattleUI()
    .then((ui) => {
      battleUiLoadErrorShown = false;
      if (state.mode === 'BATTLE') ui.show(bState, state.party, state.bag);
    })
    .catch((err) => {
      console.error('[battle] BattleUI failed to load', err);
      if (!battleUiLoadErrorShown) {
        battleUiLoadErrorShown = true;
        G.hud?.setToast?.('Battle menu failed to load. Check your connection, or reload the page if this persists.');
        G.hud?.render?.(state);
      }
    });
}

export function closeAllModals({ keepFlowModals = false } = {}) {
  G.joedexUI?.close();
  G.shopUI?.close();
  G.pcBoxUI?.close();
  G.bagUI?.close();
  G.startMenuUI?.close();
  G.townMapUI?.close();
  G.optionsUI?.close();
  G.hallOfFameUI?.close();
  G.summaryUI?.close();
  G.slotsUI?.close();
  G.nameRaterUI?.close();
  G.prizeCornerUI?.close();
  G.safariZoneUI?.close();
  G.choiceModal?.close();
  G.daycareUI?.close();
  G.diplomaUI?.close();
  G.tradeOfferModal?.close();
  G.fossilChoiceModal?.close();
  G.quizModal?.close();
  G.starterUI?.closeLabBallPreview?.();
  if (!keepFlowModals) {
    G.catchModalUI?.close();
    G.moveLearnUI?.close();
  }
}
