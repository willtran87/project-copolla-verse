// Battle PRESENTATION: Text/animation pacing and UI state emission: every wait the rules await,
// dialogue advance, shift prompts and the onStateUpdate payload.
// Installed on BattleScene.prototype.
import { audio } from '../../engine/audio.js';
import { getTextSpeedConfig, calcTypewriterMs, calcHpDrainMs } from '../battlePacing.js';
import { TURN_PHASE, stageSnapshot } from '../engine/battleState.js';

export const pacingMethods = {
  _textSpeedMult() {
    return getTextSpeedConfig(this.options?.textSpeed || 'mid').holdMult;
  },

  _wait(ms, isAnim = false) {
    const animOff = this.options?.battleAnims === false;
    const cfg = getTextSpeedConfig(this.options?.textSpeed || 'mid');
    const scaled = isAnim
      ? animOff
        ? Math.min(ms, Math.max(20, Math.round(ms * 0.22)))
        : Math.round(ms * cfg.animMult)
      : Math.round(ms * this._textSpeedMult());
    return this._trackAnimation(new Promise((r) => setTimeout(r, scaled)));
  },

  /**
   * Marks the turn ANIMATING while `promise` (a presentation wait) is pending, then back to
   * RESOLVING. Waits from an older battle (epoch) are ignored. Returns `promise` unchanged.
   */
  _trackAnimation(promise) {
    const epoch = this._battleEpoch;
    this._animDepth += 1;
    if (this.turnPhase === TURN_PHASE.RESOLVING) this.turnPhase = TURN_PHASE.ANIMATING;
    const done = () => {
      if (epoch !== this._battleEpoch) return;
      this._animDepth = Math.max(0, this._animDepth - 1);
      if (this._animDepth === 0 && this.turnPhase === TURN_PHASE.ANIMATING) {
        this.turnPhase = TURN_PHASE.RESOLVING;
      }
    };
    promise.then(done, done);
    return promise;
  },

  _clearActiveMsgWait() {
    const w = this._activeMsgWait;
    if (!w) return;
    this._activeMsgWait = null;
    if (w.timer) {
      clearTimeout(w.timer);
      w.timer = null;
    }
    w.resolve?.();
  },

  advanceDialogue(mode = 'advance') {
    const w = this._activeMsgWait;
    if (!w) return false;
    const elapsed = Date.now() - w.startAt;
    if (mode === 'finishText') {
      w.textFinished = true;
      if (w.timer) {
        clearTimeout(w.timer);
        w.timer = null;
      }
      if (w.waitForInput) {
        return true;
      }
      const remaining = Math.max(180, Math.min(w.totalMs - elapsed, Math.round(w.holdMs * 0.65)));
      w.timer = setTimeout(() => {
        if (this._activeMsgWait === w) {
          this._activeMsgWait = null;
        }
        w.timer = null;
        w.resolve();
      }, remaining);
      return true;
    }
    const minWait = w.waitForInput ? Math.max(180, Number(w.minWaitMs) || 0) : 120;
    if (elapsed < minWait) return false;
    this._activeMsgWait = null;
    if (w.timer) {
      clearTimeout(w.timer);
      w.timer = null;
    }
    w.resolve();
    return true;
  },

  _waitMessage(typeMs, holdMs, { waitForInput = false, minWaitMs = 0 } = {}) {
    this._clearActiveMsgWait();
    const totalMs = Math.max(120, Math.round((Number(typeMs) || 0) + (Number(holdMs) || 0)));
    return this._trackAnimation(new Promise((resolve) => {
      const waitObj = {
        startAt: Date.now(),
        holdMs: Math.max(0, Number(holdMs) || 0),
        totalMs,
        waitForInput: Boolean(waitForInput),
        minWaitMs: Math.max(0, Number(minWaitMs) || 0),
        textFinished: false,
        timer: null,
        resolve,
      };
      this._activeMsgWait = waitObj;
      if (!waitObj.waitForInput) {
        waitObj.timer = setTimeout(() => {
          if (this._activeMsgWait === waitObj) {
            this._activeMsgWait = null;
          }
          waitObj.timer = null;
          resolve();
        }, totalMs);
      }
    }));
  },

  async _say(text, holdMs = 850, extra = {}) {
    if (!this.active) return;
    const { waitForInput = false, minWaitMs = 0, ...uiExtra } = extra || {};
    this._emitUI(text, { ...uiExtra, awaitingInput: Boolean(waitForInput) });
    const speed = this.options?.textSpeed || 'mid';
    const typeMs = calcTypewriterMs(text, speed);
    const scaledHold = Math.round(holdMs * this._textSpeedMult());
    await this._waitMessage(typeMs, scaledHold, { waitForInput, minWaitMs });
  },

  async _waitHpDrain(hpDelta, maxHp, settleMs = 200) {
    if (!this.active) return;
    const speed = this.options?.textSpeed || 'mid';
    const drainMs = calcHpDrainMs(hpDelta, maxHp, speed);
    if (drainMs <= 0) return;
    await this._waitRealMs(drainMs);
    if (!this.active) return;
    if (settleMs > 0) {
      await this._wait(settleMs);
    }
  },

  async _waitTurnBeat(ms = 380) {
    if (!this.active || ms <= 0) return;
    await this._wait(ms);
  },

  _waitRealMs(ms) {
    const safeMs = Math.max(0, Number(ms) || 0);
    if (safeMs <= 0) return Promise.resolve();
    return this._trackAnimation(new Promise((r) => setTimeout(r, safeMs)));
  },

  /** Wait for "X used Y!" to type out plus `holdMs`. */
  _waitAnnounce(text, holdMs) {
    return this._waitMessage(calcTypewriterMs(text, this.options?.textSpeed || 'mid'), holdMs);
  },

  /** Pause between multi-hit strikes long enough for the HP bar to drain. */
  _waitBetweenHits(hpLoss, maxHp) {
    return this._waitRealMs(Math.max(360, calcHpDrainMs(hpLoss, maxHp, this.options?.textSpeed || 'mid')));
  },

  respondShiftPrompt(partyIdx = null) {
    if (!this._shiftResolve) return;
    const resolve = this._shiftResolve;
    this._shiftResolve = null;
    resolve(typeof partyIdx === 'number' ? partyIdx : null);
  },

  _promptShiftSwitch(shiftPrompt) {
    return new Promise((resolve) => {
      this._shiftResolve = resolve;
      this._emitUI(
        shiftPrompt.forced
          ? 'Choose the next Copollamon!'
          : `${shiftPrompt.trainerName} is about to send out ${shiftPrompt.nextSpeciesName}! Will you switch Copollamons?`,
        { shiftPrompt }
      );
    });
  },

  _syncLowHpAlarm() {
    const low = Boolean(
      this.active &&
        this.playerCreature &&
        this.playerCreature.hp > 0 &&
        this.playerCreature.maxHp > 0 &&
        this.playerCreature.hp / this.playerCreature.maxHp < 0.2
    );
    audio.setLowHpAlarm?.(low);
  },

  _emitUI(logText, extra = {}) {
    this._syncLowHpAlarm();
    this._syncPersistentEffects();
    this.onStateUpdate?.({
      mode: this.mode,
      player: this.playerCreature,
      wild: this.wildCreature,
      opponent: this.wildCreature,
      trainer: this.trainer,
      trainerName: this.trainerDisplayName || (this.trainer ? `${this.trainer.name}` : null),
      trainerTeam: this.enemyTeam,
      opponentTeam: this.enemyTeam,
      enemyIndex: this.enemyIndex,
      playerVolatiles: { ...this.playerVolatiles },
      enemyVolatiles: { ...this.enemyVolatiles },
      // Stat stages of both active creatures for the HUD chips (ATK+2, SPD-1, ...).
      playerStages: stageSnapshot(this.playerCreature),
      enemyStages: stageSnapshot(this.wildCreature),
      hasPokeFlute: Boolean(this.callbacks?.hasKeyItem?.('poke_flute')),
      payDayCoins: this.payDayCoins,
      busy: this.busy,
      turnPhase: this.turnPhase,
      log: logText,
      textSpeed: this.options?.textSpeed || 'mid',
      ...extra,
    });
  },
};
