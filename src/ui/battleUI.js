import { ITEMS, ITEM_LIST } from '../data/items.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { announce } from '../engine/accessibility.js';
import { getTextSpeedConfig, calcHpDrainMs } from '../battle/battlePacing.js';
import { escapeHtml } from './escapeHtml.js';
import { getDisplayName } from './battleUI/shared.js';
import { ensureBattleUiStyles } from './battleUI/styles.js';
import { renderHelpersMethods } from './battleUI/renderHelpers.js';
import { patchMethods } from './battleUI/patch.js';
import { keyboardMethods } from './battleUI/keyboard.js';
import { installMethods } from './battleUI/installMethods.js';

export class BattleUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;
    ensureBattleUiStyles();

    this.el = document.createElement('div');
    this.el.className = 'battle-ui hidden';
    this.el.setAttribute('role', 'region');
    this.el.setAttribute('aria-label', 'Battle');
    this.rootEl.appendChild(this.el);

    this.subMenu = 'root'; // 'root' | 'fight' | 'bag' | 'switch'
    this.bagTab = 'balls'; // 'balls' | 'medicine'
    this.pendingMedicineId = null;
    this.shiftPicking = false;
    this.focusedMoveIdx = 0;
    this.textSpeed = 'mid';

    this._logFullText = '';
    this._logCharIdx = 0;
    this._logIsTyping = false;
    this._logTimer = null;
    this._logShowCaret = false;

    this._hpAnim = {
      enemy: { key: null, cur: 0, target: 0, max: 1, raf: null },
      player: { key: null, cur: 0, target: 0, max: 1, raf: null },
    };

    this._lastHitTs = 0;
    this._activePopups = { enemy: null, player: null };
    this._popupTimers = { enemy: null, player: null };
    this._activeImpactFlash = null;
    this._impactFlashTimer = null;
    this._activeHitShake = { enemy: 0, player: 0 };
    this._hitShakeTimers = { enemy: null, player: null };

    this.lastState = null;
    this.lastParty = [];
    this.lastBag = {};
    this._domStructureKey = null;
    this._patchCache = {};
    this._domRefs = {};
    this._lastBlackoutFade = false;
    this._lastBlackoutFull = false;

    // Keyboard: routed through the input router. The 'battle' layer is pushed in show() and
    // popped in hide(); overlays opened during battle (catch modal, move learn, dialogue) push
    // their own layers on top, so this handler never sees their keys.
    this._popLayer = null;
    /** Keyboard cursor: current screen id and index into _kbFocusables(screen). */
    this._kb = { screen: null, idx: 0 };
    this._onKeyDown = (e, ctx) => this._handleKey(e, ctx);
    // Mouse hover moves the keyboard cursor too, so the two never disagree.
    this.el.addEventListener('mouseover', (e) => {
      const btn = e.target?.closest?.('button');
      if (!btn || !this.el.contains(btn)) return;
      const screen = this._kbScreen();
      if (!screen || screen !== this._kb.screen) return;
      const idx = this._kbFocusables(screen).indexOf(btn);
      if (idx >= 0 && idx !== this._kb.idx) {
        this._kb.idx = idx;
        this._applyKbFocus();
      }
    });
  }

  show(state, party, bagOrBalls) {
    const wasHidden = this.el.classList.contains('hidden');
    this.el.classList.remove('hidden', 'is-blackout-fade', 'is-blackout-full');
    // Lets the on-screen touch controls compact and the panel reserve room for them (style.css).
    document.body?.classList.add('battle-ui-open');
    // Push once per showing. A repeat show() while visible must not jump above an overlay
    // (catch modal, move learn) that is currently on top of the battle.
    if (wasHidden || !this._popLayer) {
      this._popLayer?.();
      this._popLayer = input.pushLayer('battle', this._onKeyDown, {
        isActive: () => !this.el.classList.contains('hidden'),
      });
      this._kb = { screen: null, idx: 0 };
    }
    // The classes were just stripped, so the dirty-check cache must forget them too
    // or render() will never re-add them on the next state update.
    this._lastBlackoutFade = false;
    this._lastBlackoutFull = false;
    if (state?.busy) {
      this.pendingMedicineId = null;
    }
    this.render(state, party, bagOrBalls);
  }

  hide() {
    this._popLayer?.();
    this._popLayer = null;
    this._kb = { screen: null, idx: 0 };
    this._stopTypewriter();
    this._stopAllHpAnims();
    this._logFullText = '';
    this._logCharIdx = 0;
    this._logShowCaret = false;
    this._hpAnim.enemy.key = null;
    this._hpAnim.player.key = null;

    this.el.classList.add('hidden');
    document.body?.classList.remove('battle-ui-open');
    this.el.classList.remove('is-blackout-fade', 'is-blackout-full');
    this._lastBlackoutFade = false;
    this._lastBlackoutFull = false;
    this.subMenu = 'root';
    this.pendingMedicineId = null;
    this.shiftPicking = false;
    this.focusedMoveIdx = 0;
    this._domStructureKey = null;
    this._patchCache = {};
    this._invalidateDomRefs();
    this._activePopups = { enemy: null, player: null };
    this._activeImpactFlash = null;
    if (this._impactFlashTimer) {
      clearTimeout(this._impactFlashTimer);
      this._impactFlashTimer = null;
    }
    this._activeHitShake = { enemy: 0, player: 0 };
    for (const k of ['enemy', 'player']) {
      if (this._popupTimers[k]) {
        clearTimeout(this._popupTimers[k]);
        this._popupTimers[k] = null;
      }
      if (this._hitShakeTimers[k]) {
        clearTimeout(this._hitShakeTimers[k]);
        this._hitShakeTimers[k] = null;
      }
    }
  }

  setTextSpeed(speed = 'mid') {
    this.textSpeed = speed || 'mid';
  }

  _stopTypewriter() {
    if (this._logTimer !== null) {
      clearInterval(this._logTimer);
      this._logTimer = null;
    }
    this._logIsTyping = false;
  }

  _invalidateDomRefs() {
    this._domRefs = {};
  }

  _cacheDomRefs() {
    const roles = [
      'impact-flash-host',
      'enemy-box',
      'enemy-popup-host',
      'enemy-balls-host',
      'enemy-status',
      'enemy-level',
      'enemy-hp-fill',
      'enemy-types',
      'enemy-hp-val',
      'enemy-stages-host',
      'enemy-volatiles-host',
      'levelup-host',
      'player-box',
      'player-popup-host',
      'player-balls-host',
      'player-status',
      'player-level',
      'player-hp-fill',
      'player-stages',
      'player-hp-val',
      'player-xp-fill',
      'player-volatiles-host',
      'battle-log',
    ];
    const refs = {};
    for (let i = 0; i < roles.length; i++) {
      const sel = `[data-role="${roles[i]}"]`;
      const el = this.el.querySelector(sel);
      if (el) refs[sel] = el;
    }
    const leftPane = this.el.querySelector('.pkred-left-pane');
    if (leftPane) refs['.pkred-left-pane'] = leftPane;
    const bottomFrame = this.el.querySelector('.pkred-bottom-frame');
    if (bottomFrame) refs['.pkred-bottom-frame'] = bottomFrame;
    this._domRefs = refs;
  }

  _getRef(selector) {
    let el = this._domRefs[selector];
    if (el && el.isConnected !== false) return el;
    el = this.el.querySelector(selector);
    if (el) this._domRefs[selector] = el;
    return el;
  }

  _renderLogNode() {
    const pane = this._getRef('.pkred-left-pane');
    if (pane) {
      const adv = Boolean(this.lastState?.busy && !this.lastState?.shiftPrompt);
      if (this._patchCache.paneAdvanceable !== adv) {
        this._patchCache.paneAdvanceable = adv;
        pane.classList.toggle('is-advanceable', adv);
      }
    }
    const node = this._getRef('[data-role="battle-log"]');
    if (!node) return;
    const shown = this._logFullText.slice(0, this._logCharIdx);
    const showCaret = !this._logIsTyping && this._logShowCaret;
    if (this._patchCache.logShown === shown && this._patchCache.logCaret === showCaret) {
      return;
    }
    this._patchCache.logShown = shown;
    this._patchCache.logCaret = showCaret;
    node.textContent = shown;
    if (showCaret) {
      const caret = document.createElement('span');
      caret.className = 'pkred-log-caret';
      caret.setAttribute('aria-hidden', 'true');
      caret.textContent = '▼';
      node.appendChild(caret);
    }
  }

  _updateBattleLog(fullText, { animate = false, showCaret = false, forceDomSync = false } = {}) {
    const text = String(fullText ?? '');
    this._logShowCaret = Boolean(showCaret);

    if (text === this._logFullText) {
      if (forceDomSync || !this._logIsTyping) {
        this._renderLogNode();
      }
      return;
    }

    this._stopTypewriter();
    this._logFullText = text;
    // Screen readers: speak each new battle message once (the typewriter node is not live).
    if (text) announce(text, { queue: true });

    if (!animate || text.length === 0) {
      this._logCharIdx = text.length;
      this._logIsTyping = false;
      this._renderLogNode();
      return;
    }

    this._logCharIdx = Math.min(1, text.length);
    this._logIsTyping = this._logCharIdx < text.length;
    this._renderLogNode();

    if (this._logIsTyping) {
      const charMs = Math.max(5, getTextSpeedConfig(this.textSpeed).charMs);
      this._logTimer = setInterval(() => {
        this._logCharIdx = Math.min(this._logFullText.length, this._logCharIdx + 1);
        if (this._logCharIdx >= this._logFullText.length) {
          this._stopTypewriter();
        }
        this._renderLogNode();
      }, charMs);
    }
  }

  finishTypewriter() {
    this._stopTypewriter();
    this._logCharIdx = this._logFullText.length;
    this._logIsTyping = false;
    this._renderLogNode();
  }

  _handleAdvanceInput() {
    if (this._logIsTyping) {
      this.finishTypewriter();
      this.handlers.onAdvance?.('finishText');
    } else {
      this.handlers.onAdvance?.('advance');
    }
  }

  _creatureHpKey(c) {
    return `${c?.uid || ''}:${c?.speciesId || c?.id || ''}:${c?.maxHp || 0}`;
  }

  _stopHpAnim(side) {
    const slot = this._hpAnim?.[side];
    if (!slot) return;
    if (slot.raf !== null) {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(slot.raf);
      } else {
        clearTimeout(slot.raf);
      }
      slot.raf = null;
    }
  }

  _stopAllHpAnims() {
    this._stopHpAnim('enemy');
    this._stopHpAnim('player');
  }

  _getDisplayedHp(side, creature) {
    const slot = this._hpAnim?.[side];
    const key = this._creatureHpKey(creature);
    const max = Math.max(1, Number(creature?.maxHp) || 1);
    const actual = Math.max(0, Math.min(max, Number(creature?.hp) || 0));
    if (!slot || slot.key !== key) {
      return { hp: actual, max, pct: Math.max(0, Math.min(100, Math.round((actual / max) * 100))) };
    }
    const cur = Math.max(0, Math.min(max, slot.cur));
    return {
      hp: Math.round(cur),
      max,
      pct: Math.max(0, Math.min(100, (cur / max) * 100)),
    };
  }

  _applyHpDom(side, curHp, maxHp) {
    const max = Math.max(1, Number(maxHp) || 1);
    const clamped = Math.max(0, Math.min(max, Number(curHp) || 0));
    const pct = Math.max(0, Math.min(100, (clamped / max) * 100));
    const fillEl = this._getRef(`[data-role="${side}-hp-fill"]`);
    if (fillEl) {
      const cls = `hp-fill ${this._hpClass(Math.round(pct))}`;
      const clsKey = `hpCls_${side}`;
      if (this._patchCache[clsKey] !== cls) {
        this._patchCache[clsKey] = cls;
        if (fillEl.className !== cls) fillEl.className = cls;
      }
      const w = `${pct.toFixed(2)}%`;
      const wKey = `hpWidth_${side}`;
      if (this._patchCache[wKey] !== w) {
        this._patchCache[wKey] = w;
        if (fillEl.style.width !== w) fillEl.style.width = w;
      }
    }
    this._patchText(`[data-role="${side}-hp-val"]`, `${Math.round(clamped)}/ ${max}`);
  }

  _syncHpDisplay(side, creature, { forceDom = false } = {}) {
    const slot = this._hpAnim?.[side];
    if (!slot || !creature) return;
    const key = this._creatureHpKey(creature);
    const max = Math.max(1, Number(creature.maxHp) || 1);
    const target = Math.max(0, Math.min(max, Number(creature.hp) || 0));

    if (slot.key !== key) {
      this._stopHpAnim(side);
      slot.key = key;
      slot.cur = target;
      slot.target = target;
      slot.max = max;
      this._applyHpDom(side, target, max);
      return;
    }

    if (slot.target !== target) {
      this._stopHpAnim(side);
      const from = slot.cur;
      slot.target = target;
      slot.max = max;
      const duration = calcHpDrainMs(target - from, max, this.textSpeed);
      if (duration <= 0) {
        slot.cur = target;
        this._applyHpDom(side, target, max);
        return;
      }
      const startAt = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
      const step = (ts) => {
        const now = typeof ts === 'number' ? ts : (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
        const t = Math.min(1, Math.max(0, (now - startAt) / duration));
        slot.cur = from + (target - from) * t;
        this._applyHpDom(side, slot.cur, max);
        if (t < 1 && slot.key === key && slot.target === target) {
          slot.raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(step) : setTimeout(() => step(), 16);
        } else {
          slot.cur = target;
          slot.raf = null;
          this._applyHpDom(side, target, max);
        }
      };
      this._applyHpDom(side, from, max);
      slot.raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(step) : setTimeout(() => step(), 16);
      return;
    }

    if (forceDom) {
      this._applyHpDom(side, slot.cur, max);
    }
  }

  render(state, party = this.lastParty, bagOrBalls = this.lastBag) {
    if (!state || !state.player) return;
    const opp = state.opponent || state.wild;
    if (!opp) return;

    if (state.textSpeed) this.textSpeed = state.textSpeed;
    this.lastState = state;
    this.lastParty = party;
    const bag = this._normalizeBag(bagOrBalls);
    this.lastBag = bag;

    const blackoutFade = Boolean(state.blackoutFade);
    if (this._lastBlackoutFade !== blackoutFade) {
      this._lastBlackoutFade = blackoutFade;
      this.el.classList.toggle('is-blackout-fade', blackoutFade);
    }
    const blackoutFull = Boolean(state.blackoutFull);
    if (this._lastBlackoutFull !== blackoutFull) {
      this._lastBlackoutFull = blackoutFull;
      this.el.classList.toggle('is-blackout-full', blackoutFull);
    }

    if (state.hitEvent && state.hitEvent.ts && state.hitEvent.ts !== this._lastHitTs) {
      this._lastHitTs = state.hitEvent.ts;
      const targetKey = state.hitEvent.target === 'player' ? 'player' : 'enemy';
      this._activePopups[targetKey] = { ...state.hitEvent };
      if (this._popupTimers[targetKey]) {
        clearTimeout(this._popupTimers[targetKey]);
      }
      this._popupTimers[targetKey] = setTimeout(() => {
        this._activePopups[targetKey] = null;
        this._popupTimers[targetKey] = null;
        const node = this.el.querySelector(`.dmg-popup[data-popup-target="${targetKey}"]`);
        if (node) node.remove();
      }, 1050);

      const isImmuneHit = state.hitEvent.eff === 0;
      const isSuperHit = !isImmuneHit && state.hitEvent.eff > 1.05;
      const isCritHit = Boolean(state.hitEvent.crit);
      const dmgVal = Number(state.hitEvent.dmg) || 0;

      if (!isImmuneHit && dmgVal > 0) {
        const targetMon = targetKey === 'player' ? state.player : opp;
        const heavyThreshold = Math.max(12, Math.round((targetMon?.maxHp || 100) * 0.2));
        if (isCritHit || isSuperHit || dmgVal >= heavyThreshold) {
          const flashCls = isCritHit
            ? 'is-crit-flash'
            : isSuperHit
            ? 'is-super-flash'
            : 'is-heavy-flash';
          const flashMs = isCritHit ? 480 : isSuperHit ? 440 : 360;
          const tint = this._typeTintInfo(state.hitEvent.moveType);
          this._activeImpactFlash = { cls: flashCls, rgb: tint.rgb, ts: Date.now() };
          if (this._impactFlashTimer) clearTimeout(this._impactFlashTimer);
          this._impactFlashTimer = setTimeout(() => {
            this._activeImpactFlash = null;
            this._impactFlashTimer = null;
            const flashNode = this.el.querySelector('.battle-impact-flash');
            if (flashNode) flashNode.remove();
          }, flashMs);
        }

        this._activeHitShake[targetKey] = Date.now();
        if (this._hitShakeTimers[targetKey]) clearTimeout(this._hitShakeTimers[targetKey]);
        this._hitShakeTimers[targetKey] = setTimeout(() => {
          this._activeHitShake[targetKey] = 0;
          this._hitShakeTimers[targetKey] = null;
          const cardSel = targetKey === 'player' ? '[data-role="player-box"]' : '[data-role="enemy-box"]';
          this._getRef(cardSel)?.classList.remove('is-hit-shake');
        }, 380);
      }
    }

    if (!state.shiftPrompt) {
      this.shiftPicking = false;
    } else if (state.shiftPrompt.forced) {
      // Replacing a fainted creature: go straight to the party picker, no way to back out.
      this.shiftPicking = true;
    }

    const { player, busy, log, shiftPrompt } = state;
    const mode = state.mode || (state.trainer ? 'trainer' : 'wild');
    const isTrainer = mode === 'trainer';
    const isLegendary = mode === 'legendary';

    const oppPct = Math.max(0, Math.round((opp.hp / opp.maxHp) * 100));
    const playerPct = Math.max(0, Math.round((player.hp / player.maxHp) * 100));
    const isPlayerLowHp = player.hp > 0 && player.maxHp > 0 && player.hp / player.maxHp < 0.2;
    const xpPct = player.nextXp ? Math.min(100, Math.round((player.xp / player.nextXp) * 100)) : 0;

    // Trainer & Player Joeball indicators (healthy / status / fainted / empty)
    let trainerBallsHtml = '';
    if (isTrainer) {
      const team = state.trainerTeam || state.opponentTeam;
      const tName = (state.trainerName || state.trainer?.name || 'TRAINER').toUpperCase();
      if (Array.isArray(team) && team.length > 0) {
        trainerBallsHtml = this._renderPartyBallsHtml(team, tName);
      } else if (typeof state.trainerRemaining === 'number' && typeof state.trainerTotal === 'number') {
        const pseudoTeam = Array.from({ length: state.trainerTotal }, (_, i) => ({
          hp: i < state.trainerRemaining ? 1 : 0,
        }));
        trainerBallsHtml = this._renderPartyBallsHtml(pseudoTeam, tName);
      }
    }
    const playerBallsHtml = Array.isArray(party) && party.length > 0 ? this._renderPartyBallsHtml(party) : '';
    const levelUpBoxHtml = this._renderLevelUpBoxHtml(state.levelUpBox);

    const oppNameUpper = (
      isLegendary
        ? `LEGENDARY ${getDisplayName(opp)}`
        : isTrainer
        ? getDisplayName(opp)
        : `WILD ${getDisplayName(opp)}`
    ).toUpperCase();

    const playerNameUpper = getDisplayName(player).toUpperCase();

    // Stat-stage chips (ATK+2, SPD−1, ...) for both HUD cards, from the emitted stage snapshots.
    const stageBadges = this._renderStageBadges(this._stagesFor(state, 'player'));
    const enemyStageRowHtml = this._renderEnemyStageRow(this._stagesFor(state, 'enemy'));

    const movesList = Array.isArray(player.moves) ? player.moves : [];
    const disabledMoveIdx =
      state.playerVolatiles?.disabledTurns > 0 ? state.playerVolatiles.disabledMoveIndex : null;
    const allOutOfPp =
      movesList.length > 0 &&
      movesList.every(
        (m, idx) =>
          (disabledMoveIdx !== null && idx === disabledMoveIdx) || (m.pp ?? m.maxPp ?? 15) <= 0
      );
    if (this.focusedMoveIdx < 0 || this.focusedMoveIdx >= movesList.length) {
      this.focusedMoveIdx = 0;
    }

    const nowMs = Date.now();
    const enemyShakeElapsed = this._activeHitShake.enemy ? nowMs - this._activeHitShake.enemy : 9999;
    const playerShakeElapsed = this._activeHitShake.player ? nowMs - this._activeHitShake.player : 9999;
    const enemyHitShake = enemyShakeElapsed >= 0 && enemyShakeElapsed < 380;
    const playerHitShake = playerShakeElapsed >= 0 && playerShakeElapsed < 380;

    const structureKey = this._computeStructureKey(
      state,
      player,
      opp,
      party,
      isTrainer,
      isLegendary,
      movesList,
      allOutOfPp
    );

    if (
      this._domStructureKey === structureKey &&
      this._getRef('.pkred-bottom-frame')
    ) {
      this._patchInPlace({
        state,
        party,
        bag,
        player,
        opp,
        busy,
        log,
        shiftPrompt,
        isTrainer,
        oppPct,
        playerPct,
        isPlayerLowHp,
        xpPct,
        trainerBallsHtml,
        playerBallsHtml,
        levelUpBoxHtml,
        stageBadges,
        enemyStageRowHtml,
        movesList,
        disabledMoveIdx,
        allOutOfPp,
        enemyHitShake,
        enemyShakeElapsed,
        playerHitShake,
        playerShakeElapsed,
        playerNameUpper,
      });
      this._applyKbFocus();
      return;
    }

    const renderPartyButtons = (attrName, allowWhenBusy = false) =>
      party
        .map((c, idx) => {
          const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
          const isCurrent = c === player || c.uid === player.uid;
          const disabled = (!allowWhenBusy && busy) || c.hp <= 0 || isCurrent;
          const statusHtml = this._renderStatusPill(c);
          return `
            <button class="switch-btn" ${attrName}="${idx}" ${disabled ? 'disabled' : ''}>
              <div class="switch-top">
                <strong>${escapeHtml(getDisplayName(c).toUpperCase())}</strong>
                <span data-role="party-status" style="display:${statusHtml ? 'contents' : 'none'}">${statusHtml}</span>
                <span data-role="party-level">:L${escapeHtml(c.level)}</span>
              </div>
              <div class="hp-mini-track"><div class="hp-mini-fill ${this._hpClass(pct)}" data-role="party-hp-fill" style="width:${pct}%"></div></div>
              <div class="muted" data-role="party-hp-text">${escapeHtml(c.hp)}/${escapeHtml(c.maxHp)} HP${isCurrent ? ' (ACTIVE)' : c.hp <= 0 ? ' (FAINTED)' : ''}</div>
            </button>
          `;
        })
        .join('');

    let bottomFrameInnerHtml = '';
    let activeMove = null;

    if (shiftPrompt) {
      if (this.shiftPicking) {
        bottomFrameInnerHtml = `
          <div class="pkred-subpanel">
            <div class="pkred-subhead">
              <div class="shift-prompt-text">${shiftPrompt.forced ? 'Choose the next Copollamon' : 'Choose a Copollamon to send out'} against ${escapeHtml(shiftPrompt.nextSpeciesName)}:</div>
              ${
                shiftPrompt.forced
                  ? ''
                  : `<div class="battle-actions-row">
                <button class="action-btn secondary" id="btn-shift-back">BACK</button>
                <button class="action-btn ghost" id="btn-shift-keep">KEEP FIGHTING</button>
              </div>`
              }
            </div>
            <div class="switch-grid">${renderPartyButtons('data-shift-pick', true)}</div>
          </div>
        `;
      } else {
        bottomFrameInnerHtml = `
          <div class="pkred-split">
            <div class="pkred-left-pane">
              <p class="pkred-battle-log" data-role="battle-log">${escapeHtml(shiftPrompt.trainerName)} is about to send out ${escapeHtml(shiftPrompt.nextSpeciesName)}${shiftPrompt.nextLevel ? ` (:L${escapeHtml(shiftPrompt.nextLevel)})` : ''}! Will you switch Copollamons?</p>
            </div>
            <div class="pkred-right-pane">
              <button class="pkred-cmd-btn" id="btn-shift-switch"><span class="pkred-cursor">&#9654;</span> SWITCH</button>
              <button class="pkred-cmd-btn" id="btn-shift-keep"><span class="pkred-cursor">&#9654;</span> KEEP FIGHTING</button>
            </div>
          </div>
        `;
      }
    } else if (this.subMenu === 'fight') {
      const movesHtml = allOutOfPp
        ? `<button class="struggle-btn" id="btn-battle-struggle" ${busy ? 'disabled' : ''}>&#9654; STRUGGLE (0 PP FALLBACK)</button>`
        : movesList
            .map((m, idx) => {
              const ppCur = m.pp ?? m.maxPp ?? 15;
              const ppMax = m.maxPp ?? 15;
              const isDisabledMove = disabledMoveIdx !== null && idx === disabledMoveIdx;
              const disabled = busy || ppCur <= 0 || isDisabledMove;
              const focused = idx === this.focusedMoveIdx ? 'is-focused' : '';
              return `
                <button class="move-btn ${focused}" data-move="${idx}" ${disabled ? 'disabled' : ''}>
                  <span class="pkred-cursor">&#9654;</span>
                  <span class="move-name">${escapeHtml(m.name)}</span>
                  <span class="move-pp-mini ${ppCur === 0 || isDisabledMove ? 'empty' : ''}" data-role="move-pp">${isDisabledMove ? 'DIS' : `${escapeHtml(ppCur)}/${escapeHtml(ppMax)}`}</span>
                </button>
              `;
            })
            .join('');

      activeMove = allOutOfPp
        ? { name: 'Struggle', type: 'Normal', category: 'physical', power: 50, isStruggle: true }
        : movesList[this.focusedMoveIdx] || movesList[0];

      bottomFrameInnerHtml = `
        <div class="pkred-split">
          <div class="pkred-left-pane">
            <div class="pkred-moves-list">${movesHtml}</div>
          </div>
          <div class="pkred-right-pane">
            <div class="pkred-move-detail" id="pkred-move-detail">
              ${this._renderMoveDetailHtml(activeMove, opp)}
            </div>
            <div class="battle-actions-row">
              <button class="pkred-back-btn" id="btn-battle-back" ${busy ? 'disabled' : ''}>BACK (ESC)</button>
            </div>
          </div>
        </div>
      `;
    } else if (this.subMenu === 'switch') {
      bottomFrameInnerHtml = `
        <div class="pkred-subpanel">
          <div class="pkred-subhead">
            <p class="pkred-battle-log" data-role="battle-log">${escapeHtml(log || 'Bring out which Copollamon?')}</p>
            <button class="pkred-back-btn" id="btn-battle-back" ${busy ? 'disabled' : ''}>BACK (ESC)</button>
          </div>
          <div class="switch-grid">${renderPartyButtons('data-switch')}</div>
        </div>
      `;
    } else if (this.subMenu === 'bag') {
      const ballItems = ITEM_LIST.filter((i) => i.category === 'ball');
      const medItems = ITEM_LIST.filter(
        (i) =>
          (i.category === 'medicine' || i.category === 'battle') &&
          !i.rareCandy &&
          !i.repelSteps &&
          (i.heal || i.revive || i.curesStatus || i.curesStatusType || i.restorePp || i.battleStat || i.escapeWild)
      );
      if ((state.hasPokeFlute || (bag.poke_flute ?? 0) > 0) && ITEMS.poke_flute) {
        medItems.push(ITEMS.poke_flute);
      }

      let bagBodyHtml = '';
      if (this.bagTab === 'medicine' && this.pendingMedicineId) {
        const med = ITEMS[this.pendingMedicineId];
        const targetBtns = party
          .map((c, idx) => {
            const isActive = c === player || Boolean(player?.uid && c.uid === player.uid);
            const ok = this._canUseMedicineOn(med, c, {
              isActive,
              playerVolatiles: state.playerVolatiles,
            });
            const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
            const statusHtml = this._renderStatusPill(c);
            return `
              <button class="switch-btn" data-med-target="${idx}" ${busy || !ok ? 'disabled' : ''}>
                <div class="switch-top">
                  <strong>${escapeHtml(getDisplayName(c).toUpperCase())}</strong>
                  <span data-role="party-status" style="display:${statusHtml ? 'contents' : 'none'}">${statusHtml}</span>
                  <span data-role="party-level">:L${escapeHtml(c.level)}</span>
                </div>
                <div class="hp-mini-track"><div class="hp-mini-fill ${this._hpClass(pct)}" data-role="party-hp-fill" style="width:${pct}%"></div></div>
                <div class="muted" data-role="party-hp-text">${escapeHtml(c.hp)}/${escapeHtml(c.maxHp)} HP${c.hp <= 0 ? ' (FAINTED)' : ''}</div>
              </button>
            `;
          })
          .join('');
        bagBodyHtml = `
          <div class="pkred-subhead">
            <p class="pkred-battle-log" data-role="battle-log">Use ${escapeHtml(med?.name)} on which Copollamon?</p>
            <button class="mini-btn" id="btn-cancel-med-target">ITEMS</button>
          </div>
          <div class="switch-grid">${targetBtns}</div>
        `;
      } else {
        const activeList = this.bagTab === 'balls' ? ballItems : medItems;
        const itemBtns = activeList
          .map((item) => {
            const isFlute = item.id === 'poke_flute';
            const count = bag[item.id] ?? 0;
            const disabled =
              busy ||
              (!isFlute && count <= 0) ||
              (this.bagTab === 'balls' && isTrainer) ||
              (item.escapeWild && isTrainer);
            return `
              <button class="battle-item-btn" data-battle-item="${escapeHtml(item.id)}" ${disabled ? 'disabled' : ''}>
                <div class="battle-item-top">
                  <strong>${escapeHtml(item.name.toUpperCase())}</strong>
                  <span class="bag-qty" data-role="bag-qty">${isFlute ? 'KEY' : `x${escapeHtml(count)}`}</span>
                </div>
                <div class="muted">${item.category === 'ball' ? `${escapeHtml(item.catchMult)}x Catch` : escapeHtml(item.desc)}</div>
              </button>
            `;
          })
          .join('');

        bagBodyHtml = `
          <div class="pkred-subhead">
            <div class="battle-bag-tabs">
              <button class="mini-tab ${this.bagTab === 'balls' ? 'active' : ''}" id="tab-battle-balls">JOEBALLS</button>
              <button class="mini-tab ${this.bagTab === 'medicine' ? 'active' : ''}" id="tab-battle-meds">MEDICINE</button>
              ${isTrainer && this.bagTab === 'balls' ? `<span class="muted">Can't catch trainer creatures!</span>` : ''}
            </div>
            <button class="pkred-back-btn" id="btn-battle-back" ${busy ? 'disabled' : ''}>BACK (ESC)</button>
          </div>
          <div class="moves-grid">${itemBtns}</div>
        `;
      }
      bottomFrameInnerHtml = `<div class="pkred-subpanel">${bagBodyHtml}</div>`;
    } else {
      const totalBalls =
        (bag.joeball ?? 0) +
        (bag.great_joeball ?? 0) +
        (bag.ultra_joeball ?? 0) +
        (bag.master_joeball ?? 0) +
        (bag.safari_joeball ?? 0);
      const defaultPrompt = `What will ${playerNameUpper} do?`;
      bottomFrameInnerHtml = `
        <div class="pkred-split">
          <div class="pkred-left-pane">
            <p class="pkred-battle-log" data-role="battle-log">${escapeHtml(log || defaultPrompt)}</p>
          </div>
          <div class="pkred-right-pane">
            <div class="battle-root-grid">
              <button class="pkred-cmd-btn fight" id="btn-battle-fight" ${busy ? 'disabled' : ''}>
                <span class="pkred-cursor">&#9654;</span> FIGHT
              </button>
              <button class="pkred-cmd-btn team" id="btn-battle-switch" ${busy || party.length < 2 ? 'disabled' : ''}>
                <span class="pkred-cursor">&#9654;</span> JOE-TEAM
              </button>
              <button class="pkred-cmd-btn bag" id="btn-battle-bag" ${busy ? 'disabled' : ''} title="${totalBalls} Joeballs">
                <span class="pkred-cursor">&#9654;</span> ITEM
              </button>
              <button
                class="pkred-cmd-btn run"
                id="btn-battle-run"
                ${busy || isTrainer ? 'disabled' : ''}
                title="${isTrainer ? 'Cannot run from a Trainer battle!' : 'Escape back to overworld'}"
              >
                <span class="pkred-cursor">&#9654;</span> ${isTrainer ? 'NO RUN' : 'RUN'}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    const impactFlashHtml = this._renderImpactFlashHtml();
    const enemyPopupHtml = this._renderHitPopup('enemy', opp);
    const playerPopupHtml = this._renderHitPopup('player', player);
    const enemyStatusHtml = this._renderStatusPill(opp);
    const playerStatusHtml = this._renderStatusPill(player);
    const enemyTypesHtml = this._renderTypePills(opp);
    const enemyVolatilesHtml = this._renderVolatileBadges(state.enemyVolatiles);
    const playerVolatilesHtml = this._renderVolatileBadges(state.playerVolatiles);

    const oppDisp = this._getDisplayedHp('enemy', opp);
    const playerDisp = this._getDisplayedHp('player', player);

    this._invalidateDomRefs();
    this.el.innerHTML = `
      <div data-role="impact-flash-host" style="display:${impactFlashHtml ? 'contents' : 'none'}">${impactFlashHtml}</div>
      <div class="pkred-hud-top">
        <div class="status-card pkred-enemy-box ${enemyHitShake ? 'is-hit-shake' : ''}" data-role="enemy-box" ${enemyHitShake ? `style="animation-delay:-${enemyShakeElapsed}ms"` : ''}>
          <div data-role="enemy-popup-host" style="display:${enemyPopupHtml ? 'contents' : 'none'}">${enemyPopupHtml}</div>
          <div data-role="enemy-balls-host" style="display:${trainerBallsHtml ? 'contents' : 'none'}">${trainerBallsHtml}</div>
          <div class="pkred-name-row">
            <span class="pkred-mon-name" data-role="enemy-name">${escapeHtml(oppNameUpper)}</span>
            <span class="pkred-name-right">
              <span data-role="enemy-status" style="display:${enemyStatusHtml ? 'contents' : 'none'}">${enemyStatusHtml}</span>
              <span class="pkred-lvl" data-role="enemy-level">:L${escapeHtml(opp.level)}</span>
            </span>
          </div>
          <div class="pkred-hp-bar-row">
            <span class="pkred-hp-tag">HP:</span>
            <div class="hp-track"><div class="hp-fill ${this._hpClass(Math.round(oppDisp.pct))}" data-role="enemy-hp-fill" style="width:${oppDisp.pct.toFixed(2)}%"></div></div>
          </div>
          <div class="pkred-hp-numbers">
            <div class="type-row" data-role="enemy-types">${enemyTypesHtml}</div>
            <span class="pkred-hp-val" data-role="enemy-hp-val">${oppDisp.hp}/ ${oppDisp.max}</span>
          </div>
          <div data-role="enemy-stages-host" style="display:${enemyStageRowHtml ? 'contents' : 'none'}">${enemyStageRowHtml}</div>
          <div data-role="enemy-volatiles-host" style="display:${enemyVolatilesHtml ? 'contents' : 'none'}">${enemyVolatilesHtml}</div>
        </div>
      </div>

      <div data-role="levelup-host" style="display:${levelUpBoxHtml ? 'contents' : 'none'}">${levelUpBoxHtml}</div>

      <div class="pkred-hud-bottom">
        <div class="pkred-player-row">
          <div class="status-card pkred-player-box ${isPlayerLowHp ? 'low-hp-pulse' : ''} ${playerHitShake ? 'is-hit-shake' : ''}" data-role="player-box" ${playerHitShake ? `style="animation-delay:-${playerShakeElapsed}ms"` : ''}>
            <div data-role="player-popup-host" style="display:${playerPopupHtml ? 'contents' : 'none'}">${playerPopupHtml}</div>
            <div data-role="player-balls-host" style="display:${playerBallsHtml ? 'contents' : 'none'}">${playerBallsHtml}</div>
            <div class="pkred-name-row">
              <span class="pkred-mon-name" data-role="player-name">${escapeHtml(playerNameUpper)}</span>
              <span class="pkred-name-right">
                <span data-role="player-status" style="display:${playerStatusHtml ? 'contents' : 'none'}">${playerStatusHtml}</span>
                <span class="pkred-lvl" data-role="player-level">:L${escapeHtml(player.level)}</span>
              </span>
            </div>
            <div class="pkred-hp-bar-row">
              <span class="pkred-hp-tag">HP:</span>
              <div class="hp-track"><div class="hp-fill ${this._hpClass(Math.round(playerDisp.pct))}" data-role="player-hp-fill" style="width:${playerDisp.pct.toFixed(2)}%"></div></div>
            </div>
            <div class="pkred-hp-numbers">
              <div class="stage-row" data-role="player-stages" role="list" aria-label="Your stat changes">${stageBadges}</div>
              <span class="pkred-hp-val" data-role="player-hp-val">${playerDisp.hp}/ ${playerDisp.max}</span>
            </div>
            <div class="pkred-exp-row">
              <span class="pkred-exp-tag">EXP</span>
              <div class="xp-mini-track"><div class="xp-mini-fill" data-role="player-xp-fill" style="width:${xpPct}%"></div></div>
            </div>
            <div data-role="player-volatiles-host" style="display:${playerVolatilesHtml ? 'contents' : 'none'}">${playerVolatilesHtml}</div>
          </div>
        </div>

        <div class="pkred-bottom-frame">
          ${bottomFrameInnerHtml}
        </div>
      </div>
    `;

    this._cacheDomRefs();
    this._domStructureKey = structureKey;
    this._patchCache = {
      impactKey: this._activeImpactFlash
        ? `${this._activeImpactFlash.cls}:${this._activeImpactFlash.ts}`
        : '',
      enemyPopupKey: this._activePopups.enemy ? String(this._activePopups.enemy.ts) : '',
      playerPopupKey: this._activePopups.player ? String(this._activePopups.player.ts) : '',
      enemyShakeTs: enemyHitShake ? this._activeHitShake.enemy : 0,
      playerShakeTs: playerHitShake ? this._activeHitShake.player : 0,
      isPlayerLowHp,
      xpWidth: `${xpPct}%`,
      enemyBallsHtml: trainerBallsHtml,
      playerBallsHtml,
      levelUpBoxHtml,
      enemyStatusHtml,
      playerStatusHtml,
      enemyTypesHtml,
      enemyVolatilesHtml,
      playerStagesHtml: stageBadges,
      enemyStagesHtml: enemyStageRowHtml,
      playerVolatilesHtml,
      moveDetailHtml: activeMove ? this._renderMoveDetailHtml(activeMove, opp) : '',
    };

    this._syncHpDisplay('enemy', opp, { forceDom: true });
    this._syncHpDisplay('player', player, { forceDom: true });
    if (!shiftPrompt && this.subMenu === 'root') {
      const rootLog = log || `What will ${playerNameUpper} do?`;
      this._updateBattleLog(rootLog, {
        animate: Boolean(busy && log),
        showCaret: Boolean(state.awaitingInput || (busy && log)),
        forceDomSync: true,
      });
    }

    this._getRef('.pkred-left-pane')?.addEventListener('click', () => {
      if (this.lastState?.busy && !this.lastState?.shiftPrompt) {
        this._handleAdvanceInput();
      }
    });

    // Root 2x2 menu handlers (always read latest refs from this.lastState / this.lastParty / this.lastBag)
    this.el.querySelector('#btn-battle-fight')?.addEventListener('click', () => {
      const curState = this.lastState;
      const locked = Boolean(
        curState?.playerVolatiles?.chargingMove ||
          curState?.playerVolatiles?.bideTurns > 0 ||
          curState?.playerVolatiles?.rampageTurns > 0
      );
      audio.playSelect();
      if (locked) {
        this.subMenu = 'root';
        this.handlers.onMove?.(0);
        return;
      }
      this.subMenu = 'fight';
      this.render(curState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#btn-battle-bag')?.addEventListener('click', () => {
      const curState = this.lastState;
      const curMode = curState?.mode || (curState?.trainer ? 'trainer' : 'wild');
      audio.playSelect();
      this.subMenu = 'bag';
      this.pendingMedicineId = null;
      this.bagTab = curMode === 'trainer' ? 'medicine' : 'balls';
      this.render(curState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#btn-battle-switch')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'switch';
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#btn-battle-run')?.addEventListener('click', () => {
      const curState = this.lastState;
      const curMode = curState?.mode || (curState?.trainer ? 'trainer' : 'wild');
      if (curMode === 'trainer') return;
      audio.playSelect();
      this.handlers.onRun?.();
    });

    this.el.querySelector('#btn-battle-back')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'root';
      this.pendingMedicineId = null;
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    // Fight moves + focus detail updates
    this.el.querySelector('#btn-battle-struggle')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'root';
      this.handlers.onMove?.(-1);
    });

    const moveBtns = this.el.querySelectorAll('.move-btn');
    moveBtns.forEach((btn) => {
      const idx = Number(btn.dataset.move);
      const updateFocus = () => this._setFocusedMove(idx);
      btn.addEventListener('mouseenter', updateFocus);
      btn.addEventListener('focus', updateFocus);
      btn.addEventListener('click', () => {
        audio.playSelect();
        this.subMenu = 'root';
        this.handlers.onMove?.(idx);
      });
    });

    // Bag tabs & items
    this.el.querySelector('#tab-battle-balls')?.addEventListener('click', () => {
      audio.playSelect();
      this.bagTab = 'balls';
      this.pendingMedicineId = null;
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#tab-battle-meds')?.addEventListener('click', () => {
      audio.playSelect();
      this.bagTab = 'medicine';
      this.pendingMedicineId = null;
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#btn-cancel-med-target')?.addEventListener('click', () => {
      audio.playSelect();
      this.pendingMedicineId = null;
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    this.el.querySelectorAll('[data-battle-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const itemId = btn.dataset.battleItem;
        const item = ITEMS[itemId];
        if (!item) return;
        audio.playSelect();
        if (item.category === 'ball') {
          this.subMenu = 'root';
          this.handlers.onThrowBall?.(itemId);
        } else if (item.category === 'battle' || item.battleStat || item.escapeWild || item.id === 'poke_flute') {
          this.pendingMedicineId = null;
          this.subMenu = 'root';
          this.handlers.onUseItem?.(itemId);
        } else {
          this.pendingMedicineId = itemId;
          this.render(this.lastState, this.lastParty, this.lastBag);
        }
      });
    });

    this.el.querySelectorAll('[data-med-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.pendingMedicineId) return;
        const itemId = this.pendingMedicineId;
        const idx = Number(btn.dataset.medTarget);
        this.pendingMedicineId = null;
        this.subMenu = 'root';
        audio.playSelect();
        this.handlers.onUseItem?.(itemId, idx);
      });
    });

    // Switch party
    this.el.querySelectorAll('.switch-btn[data-switch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect();
        this.subMenu = 'root';
        this.handlers.onSwitch?.(Number(btn.dataset.switch));
      });
    });

    // Shift-mode switch prompt handlers
    this.el.querySelector('#btn-shift-switch')?.addEventListener('click', () => {
      audio.playSelect();
      this.shiftPicking = true;
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#btn-shift-back')?.addEventListener('click', () => {
      audio.playSelect();
      this.shiftPicking = false;
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#btn-shift-keep')?.addEventListener('click', () => {
      audio.playSelect();
      this.shiftPicking = false;
      this.subMenu = 'root';
      this.handlers.onShiftResponse?.(null);
    });

    this.el.querySelectorAll('[data-shift-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect();
        this.shiftPicking = false;
        this.subMenu = 'root';
        this.handlers.onShiftResponse?.(Number(btn.dataset.shiftPick));
      });
    });

    this._applyKbFocus();
  }
}

installMethods(BattleUI, [
  renderHelpersMethods,
  patchMethods,
  keyboardMethods,
]);
