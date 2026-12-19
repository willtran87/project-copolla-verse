/**
 * Shared mutable game context. Every former module-level `let` of main.js that more than one module
 * reads or writes lives here as a property of `G` (e.g. G.overworld, G.hud), so all modules see one
 * live value. Immutable singletons (state, scene, camera, ...) are plain exports.
 *
 * Busy/transition flags do NOT live here: room fades, battle-start swirls, fishing, HM use, the
 * Nurse heal and the Safari encounter are holds on the game-state machine (src/game/gameState.js).
 */
import { PALLET_FLY_X, PALLET_FLY_Z } from './state.js';

export const G = {
  overworld: null,
  interiors: null,
  minimap: null,
  battle: null,
  getDoorExitPosition: () => ({ x: PALLET_FLY_X, z: PALLET_FLY_Z, yaw: Math.PI }),
  openingIntro: undefined,
  profIntro: null,
  starterUI: null,
  hud: undefined,
  battleUI: null,
  joedexUI: null,
  dialogueUI: undefined,
  shopUI: null,
  pcBoxUI: null,
  bagUI: null,
  evolutionUI: null,
  startMenuUI: undefined,
  townMapUI: null,
  optionsUI: null,
  hallOfFameUI: null,
  catchModalUI: null,
  moveLearnUI: null,
  summaryUI: null,
  slotsUI: null,
  nameRaterUI: null,
  prizeCornerUI: null,
  safariZoneUI: null,
  choiceModal: null,
  daycareUI: null,
  diplomaUI: null,
  tradeOfferModal: undefined,
  fossilChoiceModal: undefined,
  quizModal: undefined,
  // Extra simulated time from test-mode step()/fixedStep frames, so `elapsed` keeps advancing
  // monotonically with simulated dt. Always 0 in normal play.
  testTimeOffset: 0,
  // boot() phase state shared with prepareWorld / test hooks
  loadingScreen: null,
  remainingWorldUrls: null,
  worldReady: false,
  worldReadyPromise: null,
};
