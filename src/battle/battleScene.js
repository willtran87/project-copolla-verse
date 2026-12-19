// BattleScene: the public battle API used by main.js (startBattle, executeMove, throwJoeball,
// useItemInBattle, switchCreature, tryRun, advanceDialogue, respondShiftPrompt, setActive,
// setOptions, update, prewarm, dispose, ...). The class itself only holds state and the turn
// state machine; behaviour lives in method groups installed on its prototype:
//
//   engine/        battle RULES, no three.js / DOM (they reach presentation only through the
//                  presenter seam: this._say/_wait*/_emitUI, this.sfx, this.battleVfx, model
//                  handles and the helpers in presentation/fxSeam.js)
//   presentation/  three.js arena, models, camera, VFX choreography, pacing and UI state
//
// Subclasses (the headless fuzzer) can still override any individual method.
import {
  TURN_PHASE,
  DEFAULT_BATTLE_OPTIONS,
  clearCreatureVolatiles,
  createEmptyVolatiles,
} from './engine/battleState.js';
import { arenaMethods } from './presentation/arena.js';
import { pacingMethods } from './presentation/pacing.js';
import { modelMethods } from './presentation/models.js';
import { cameraMethods } from './presentation/camera.js';
import { fxSeamMethods } from './presentation/fxSeam.js';
import { introMethods } from './presentation/intros.js';
import { setupMethods } from './engine/setup.js';
import { ruleMethods } from './engine/rules.js';
import { turnFlowMethods } from './engine/turnFlow.js';
import { attackMethods } from './engine/attack.js';
import { supportMoveMethods } from './engine/supportMoves.js';
import { damageMethods } from './engine/damage.js';
import { actionMethods } from './engine/actions.js';
import { faintMethods } from './engine/faint.js';
import { xpMethods } from './engine/xp.js';

export { TURN_PHASE };

export class BattleScene {
  constructor(scene, camera, vfx, callbacks) {
    this.callbacks = callbacks || {};

    this.active = false;
    /** Turn state machine (see TURN_PHASE); `busy` is derived from it for battleUI/main.js. */
    this.turnPhase = TURN_PHASE.CHOOSING;
    this._animDepth = 0;
    this._battleEpoch = 0;
    this.mode = 'wild'; // 'wild' | 'trainer' | 'legendary'
    this.trainer = null;
    this.enemyTeam = [];
    this.enemyIndex = 0;
    this.evolutionsPending = [];
    this.pendingMoveLearns = [];
    this.escapeAttempts = 0;
    this.joedexCaught = null;
    this.badgeCount = 0;
    this.badges = new Set();
    this.payDayCoins = 0;
    this.participants = new Set();
    this.enemyUsedItemCount = 0;
    this.turnCount = 0;
    this.playerVolatiles = createEmptyVolatiles();
    this.enemyVolatiles = createEmptyVolatiles();
    this.playerCreature = null;
    this.wildCreature = null;

    this.options = { ...DEFAULT_BATTLE_OPTIONS };
    this.playerName = 'Joe';
    this.rivalName = 'EVIL JOE';
    this.rivalStarterId = null;
    this.trainerDisplayName = null;

    // three.js arena, models, camera, VFX controller and the audio facade (presentation/arena.js).
    this._initPresentation(scene, camera, vfx);
  }

  /**
   * Compatibility view of the turn state machine: true while RESOLVING or ANIMATING. main.js and
   * the dev hooks still assign it; true moves CHOOSING → RESOLVING, false returns to CHOOSING.
   * Once the battle reached END it stays there until the next startBattle().
   */
  get busy() {
    return this.turnPhase === TURN_PHASE.RESOLVING || this.turnPhase === TURN_PHASE.ANIMATING;
  }

  set busy(value) {
    if (this.turnPhase === TURN_PHASE.END) return;
    if (!value) this.turnPhase = TURN_PHASE.CHOOSING;
    else if (this.turnPhase !== TURN_PHASE.ANIMATING) this.turnPhase = TURN_PHASE.RESOLVING;
  }

  setOptions(options = {}) {
    if (!options || typeof options !== 'object') return;
    this.options = {
      ...this.options,
      ...options,
    };
  }

  /** True only while the player may issue a command (CHOOSING in an active battle). */
  _acceptsInput() {
    return this.active && this.turnPhase === TURN_PHASE.CHOOSING;
  }

  setActive(val) {
    this.active = val;
    this.group.visible = val;
    if (!val) {
      this.turnPhase = TURN_PHASE.END;
      this.unidentifiedGhost = false;
      this._clearActiveMsgWait();
      this.sfx.setLowHpAlarm?.(false);
      if (this._shiftResolve) this.respondShiftPrompt(null);
      clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
      clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);
      this._teardownPresentation();
    } else {
      this._syncLowHpAlarm();
    }
  }

  /** Enter END and report the result to main.js (exactly once per battle). */
  _finishBattle(result) {
    this.turnPhase = TURN_PHASE.END;
    this.callbacks.onBattleEnd?.(result);
  }
}

/** Copy method groups onto the prototype with class-method semantics (non-enumerable). */
function installMethods(proto, ...groups) {
  for (const group of groups) {
    for (const [name, desc] of Object.entries(Object.getOwnPropertyDescriptors(group))) {
      if (Object.prototype.hasOwnProperty.call(proto, name)) {
        throw new Error(`BattleScene method ${name} defined twice`);
      }
      Object.defineProperty(proto, name, { ...desc, enumerable: false });
    }
  }
}

installMethods(
  BattleScene.prototype,
  arenaMethods,
  pacingMethods,
  modelMethods,
  cameraMethods,
  fxSeamMethods,
  introMethods,
  setupMethods,
  ruleMethods,
  turnFlowMethods,
  attackMethods,
  supportMoveMethods,
  damageMethods,
  actionMethods,
  faintMethods,
  xpMethods,
);
