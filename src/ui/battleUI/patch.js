/**
 * BattleUI: in-place DOM patching between full renders (structure key, text/HTML patches, party buttons).
 * Methods are installed on BattleUI.prototype by ../battleUI.js (`this` is the BattleUI).
 */
import { ITEMS } from '../../data/items.js';
import { getDisplayName } from './shared.js';

export const patchMethods = {
  _computeStructureKey(state, player, opp, party, isTrainer, isLegendary, movesList, allOutOfPp) {
    const shiftPrompt = state.shiftPrompt;
    const playerId = `${player.uid || ''}:${player.speciesId || player.id || ''}:${player.name || ''}:${player.nickname || ''}`;
    const oppId = `${opp.uid || ''}:${opp.speciesId || opp.id || ''}:${opp.name || ''}:${opp.nickname || ''}`;
    const trainerLabel = isTrainer ? (state.trainerName || state.trainer?.name || 'TRAINER') : '';
    let subKey = this.subMenu;
    if (shiftPrompt) {
      subKey = `shift:${shiftPrompt.forced ? 'forced:' : ''}${this.shiftPicking ? 'pick' : 'ask'}:${shiftPrompt.trainerName || ''}:${shiftPrompt.nextSpeciesName || ''}:${shiftPrompt.nextLevel || ''}`;
      if (this.shiftPicking) {
        const partyKey = Array.isArray(party)
          ? party.map((c) => `${c.uid || ''}:${c.speciesId || c.id || ''}:${getDisplayName(c)}`).join(',')
          : '';
        subKey += `:${partyKey}`;
      }
    } else if (this.subMenu === 'fight') {
      subKey = allOutOfPp
        ? 'fight:struggle'
        : `fight:${movesList.map((m) => m.name || m.id || '').join('|')}`;
    } else if (this.subMenu === 'switch') {
      const partyKey = Array.isArray(party)
        ? party.map((c) => `${c.uid || ''}:${c.speciesId || c.id || ''}:${getDisplayName(c)}`).join(',')
        : '';
      subKey = `switch:${partyKey}`;
    } else if (this.subMenu === 'bag') {
      subKey = `bag:${this.bagTab}:${this.pendingMedicineId || ''}`;
      if (this.bagTab === 'medicine' && this.pendingMedicineId) {
        const partyKey = Array.isArray(party)
          ? party.map((c) => `${c.uid || ''}:${c.speciesId || c.id || ''}:${getDisplayName(c)}`).join(',')
          : '';
        subKey += `:${partyKey}`;
      }
    }
    return [
      subKey,
      state.phase || '',
      isTrainer ? '1' : '0',
      isLegendary ? '1' : '0',
      trainerLabel,
      playerId,
      oppId,
    ].join('||');
  },

  _patchHtml(cacheKey, selector, html, useDisplayContents = false) {
    if (this._patchCache[cacheKey] === html) return;
    this._patchCache[cacheKey] = html;
    const node = this._getRef(selector);
    if (!node) return;
    node.innerHTML = html;
    if (useDisplayContents) {
      node.style.display = html ? 'contents' : 'none';
    }
  },

  _patchText(selector, text) {
    const cacheKey = `text:${selector}`;
    if (this._patchCache[cacheKey] === text) return;
    this._patchCache[cacheKey] = text;
    const node = this._getRef(selector);
    if (node && node.textContent !== text) {
      node.textContent = text;
    }
  },

  _patchPartyButtons(selector, party, player, busy, allowWhenBusy = false, med = null, playerVolatiles = null) {
    const btns = this.el.querySelectorAll(selector);
    btns.forEach((btn, idx) => {
      const c = party[idx];
      if (!c) return;
      const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
      let disabled = false;
      let suffix = '';
      if (med) {
        const isActive = c === player || Boolean(player?.uid && c.uid === player.uid);
        const ok = this._canUseMedicineOn(med, c, { isActive, playerVolatiles });
        disabled = Boolean(busy || !ok);
        suffix = c.hp <= 0 ? ' (FAINTED)' : '';
      } else {
        const isCurrent = c === player || c.uid === player.uid;
        disabled = Boolean((!allowWhenBusy && busy) || c.hp <= 0 || isCurrent);
        suffix = isCurrent ? ' (ACTIVE)' : c.hp <= 0 ? ' (FAINTED)' : '';
      }
      if (btn.disabled !== disabled) btn.disabled = disabled;

      const statusHost = btn.querySelector('[data-role="party-status"]');
      if (statusHost) {
        const statusHtml = this._renderStatusPill(c);
        if (statusHost.dataset.lastHtml !== statusHtml) {
          statusHost.dataset.lastHtml = statusHtml;
          statusHost.innerHTML = statusHtml;
          statusHost.style.display = statusHtml ? 'contents' : 'none';
        }
      }
      const lvlEl = btn.querySelector('[data-role="party-level"]');
      const lvlText = `:L${c.level}`;
      if (lvlEl && lvlEl.textContent !== lvlText) lvlEl.textContent = lvlText;

      const fillEl = btn.querySelector('[data-role="party-hp-fill"]');
      if (fillEl) {
        const nextClass = `hp-mini-fill ${this._hpClass(pct)}`;
        if (fillEl.className !== nextClass) fillEl.className = nextClass;
        const nextWidth = `${pct}%`;
        if (fillEl.style.width !== nextWidth) fillEl.style.width = nextWidth;
      }
      const hpTextEl = btn.querySelector('[data-role="party-hp-text"]');
      const hpText = `${c.hp}/${c.maxHp} HP${suffix}`;
      if (hpTextEl && hpTextEl.textContent !== hpText) hpTextEl.textContent = hpText;
    });
  },

  _patchInPlace({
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
    enemyStageRowHtml = '',
    movesList,
    disabledMoveIdx,
    allOutOfPp,
    enemyHitShake,
    enemyShakeElapsed,
    playerHitShake,
    playerShakeElapsed,
    playerNameUpper,
  }) {
    const impactKey = this._activeImpactFlash
      ? `${this._activeImpactFlash.cls}:${this._activeImpactFlash.ts}`
      : '';
    if (this._patchCache.impactKey !== impactKey) {
      this._patchCache.impactKey = impactKey;
      const host = this._getRef('[data-role="impact-flash-host"]');
      if (host) {
        const html = this._renderImpactFlashHtml();
        host.innerHTML = html;
        host.style.display = html ? 'contents' : 'none';
      }
    }

    const enemyPopupKey = this._activePopups.enemy ? String(this._activePopups.enemy.ts) : '';
    if (this._patchCache.enemyPopupKey !== enemyPopupKey) {
      this._patchCache.enemyPopupKey = enemyPopupKey;
      const host = this._getRef('[data-role="enemy-popup-host"]');
      if (host) {
        const html = this._renderHitPopup('enemy', opp);
        host.innerHTML = html;
        host.style.display = html ? 'contents' : 'none';
      }
    }

    const playerPopupKey = this._activePopups.player ? String(this._activePopups.player.ts) : '';
    if (this._patchCache.playerPopupKey !== playerPopupKey) {
      this._patchCache.playerPopupKey = playerPopupKey;
      const host = this._getRef('[data-role="player-popup-host"]');
      if (host) {
        const html = this._renderHitPopup('player', player);
        host.innerHTML = html;
        host.style.display = html ? 'contents' : 'none';
      }
    }

    const enemyBox = this._getRef('[data-role="enemy-box"]');
    if (enemyBox) {
      const enemyShakeTs = enemyHitShake ? this._activeHitShake.enemy : 0;
      if (this._patchCache.enemyShakeTs !== enemyShakeTs) {
        this._patchCache.enemyShakeTs = enemyShakeTs;
        enemyBox.classList.toggle('is-hit-shake', enemyHitShake);
        enemyBox.style.animationDelay = enemyHitShake ? `-${enemyShakeElapsed}ms` : '';
      }
    }

    const playerBox = this._getRef('[data-role="player-box"]');
    if (playerBox) {
      if (this._patchCache.isPlayerLowHp !== isPlayerLowHp) {
        this._patchCache.isPlayerLowHp = isPlayerLowHp;
        playerBox.classList.toggle('low-hp-pulse', isPlayerLowHp);
      }
      const playerShakeTs = playerHitShake ? this._activeHitShake.player : 0;
      if (this._patchCache.playerShakeTs !== playerShakeTs) {
        this._patchCache.playerShakeTs = playerShakeTs;
        playerBox.classList.toggle('is-hit-shake', playerHitShake);
        playerBox.style.animationDelay = playerHitShake ? `-${playerShakeElapsed}ms` : '';
      }
    }

    this._patchHtml('enemyBallsHtml', '[data-role="enemy-balls-host"]', trainerBallsHtml, true);
    this._patchHtml('playerBallsHtml', '[data-role="player-balls-host"]', playerBallsHtml, true);
    this._patchHtml('levelUpBoxHtml', '[data-role="levelup-host"]', levelUpBoxHtml, true);

    const enemyStatusHtml = this._renderStatusPill(opp);
    this._patchHtml('enemyStatusHtml', '[data-role="enemy-status"]', enemyStatusHtml, true);
    this._patchText('[data-role="enemy-level"]', `:L${opp.level}`);
    this._syncHpDisplay('enemy', opp);
    this._patchHtml('enemyTypesHtml', '[data-role="enemy-types"]', this._renderTypePills(opp));
    this._patchHtml('enemyStagesHtml', '[data-role="enemy-stages-host"]', enemyStageRowHtml, true);
    this._patchHtml('enemyVolatilesHtml', '[data-role="enemy-volatiles-host"]', this._renderVolatileBadges(state.enemyVolatiles), true);

    const playerStatusHtml = this._renderStatusPill(player);
    this._patchHtml('playerStatusHtml', '[data-role="player-status"]', playerStatusHtml, true);
    this._patchText('[data-role="player-level"]', `:L${player.level}`);
    this._syncHpDisplay('player', player);
    this._patchHtml('playerStagesHtml', '[data-role="player-stages"]', stageBadges);
    const xpFill = this._getRef('[data-role="player-xp-fill"]');
    if (xpFill) {
      const xw = `${xpPct}%`;
      if (this._patchCache.xpWidth !== xw) {
        this._patchCache.xpWidth = xw;
        if (xpFill.style.width !== xw) xpFill.style.width = xw;
      }
    }
    this._patchHtml('playerVolatilesHtml', '[data-role="player-volatiles-host"]', this._renderVolatileBadges(state.playerVolatiles), true);

    if (shiftPrompt) {
      if (this.shiftPicking) {
        this._patchPartyButtons('[data-shift-pick]', party, player, busy, true);
      }
      return;
    }

    if (this.subMenu === 'fight') {
      if (allOutOfPp) {
        const struggleBtn = this._getRef('#btn-battle-struggle');
        if (struggleBtn && struggleBtn.disabled !== Boolean(busy)) {
          struggleBtn.disabled = Boolean(busy);
        }
      } else {
        const moveBtns = this.el.querySelectorAll('.move-btn');
        moveBtns.forEach((btn) => {
          const idx = Number(btn.dataset.move);
          const m = movesList[idx];
          if (!m) return;
          const ppCur = m.pp ?? m.maxPp ?? 15;
          const ppMax = m.maxPp ?? 15;
          const isDisabledMove = disabledMoveIdx !== null && idx === disabledMoveIdx;
          const disabled = Boolean(busy || ppCur <= 0 || isDisabledMove);
          if (btn.disabled !== disabled) btn.disabled = disabled;
          btn.classList.toggle('is-focused', idx === this.focusedMoveIdx);
          const ppEl = btn.querySelector('[data-role="move-pp"]');
          if (ppEl) {
            ppEl.classList.toggle('empty', ppCur === 0 || isDisabledMove);
            const ppText = isDisabledMove ? 'DIS' : `${ppCur}/${ppMax}`;
            if (ppEl.textContent !== ppText) ppEl.textContent = ppText;
          }
        });
      }
      const activeMove = allOutOfPp
        ? { name: 'Struggle', type: 'Normal', category: 'physical', power: 50, isStruggle: true }
        : movesList[this.focusedMoveIdx] || movesList[0];
      const detailHtml = this._renderMoveDetailHtml(activeMove, opp);
      this._patchHtml('moveDetailHtml', '#pkred-move-detail', detailHtml);
      const backBtn = this._getRef('#btn-battle-back');
      if (backBtn && backBtn.disabled !== Boolean(busy)) backBtn.disabled = Boolean(busy);
      return;
    }

    if (this.subMenu === 'switch') {
      // Route through the log state so a still-running typewriter can't overwrite the prompt.
      this._updateBattleLog(log || 'Bring out which Copollamon?', { animate: false });
      const backBtn = this._getRef('#btn-battle-back');
      if (backBtn && backBtn.disabled !== Boolean(busy)) backBtn.disabled = Boolean(busy);
      this._patchPartyButtons('.switch-btn[data-switch]', party, player, busy, false);
      return;
    }

    if (this.subMenu === 'bag') {
      if (this.bagTab === 'medicine' && this.pendingMedicineId) {
        const med = ITEMS[this.pendingMedicineId];
        this._updateBattleLog(`Use ${med?.name} on which Copollamon?`, { animate: false });
        this._patchPartyButtons('[data-med-target]', party, player, busy, false, med, state.playerVolatiles);
      } else {
        this.el.querySelectorAll('[data-battle-item]').forEach((btn) => {
          const itemId = btn.dataset.battleItem;
          const item = ITEMS[itemId];
          const isFlute = itemId === 'poke_flute';
          const count = bag[itemId] ?? 0;
          const disabled = Boolean(
            busy ||
              (!isFlute && count <= 0) ||
              (this.bagTab === 'balls' && isTrainer) ||
              (item?.escapeWild && isTrainer)
          );
          if (btn.disabled !== disabled) btn.disabled = disabled;
          const qtyEl = btn.querySelector('[data-role="bag-qty"]');
          const qtyText = isFlute ? 'KEY' : `x${count}`;
          if (qtyEl && qtyEl.textContent !== qtyText) qtyEl.textContent = qtyText;
        });
        const backBtn = this._getRef('#btn-battle-back');
        if (backBtn && backBtn.disabled !== Boolean(busy)) backBtn.disabled = Boolean(busy);
      }
      return;
    }

    const totalBalls =
      (bag.joeball ?? 0) +
      (bag.great_joeball ?? 0) +
      (bag.ultra_joeball ?? 0) +
      (bag.master_joeball ?? 0) +
      (bag.safari_joeball ?? 0);
    const defaultPrompt = `What will ${playerNameUpper} do?`;
    this._updateBattleLog(log || defaultPrompt, {
      animate: Boolean(busy && log),
      showCaret: Boolean(state.awaitingInput || (busy && log)),
    });

    const fightBtn = this._getRef('#btn-battle-fight');
    if (fightBtn && fightBtn.disabled !== Boolean(busy)) fightBtn.disabled = Boolean(busy);
    const switchBtn = this._getRef('#btn-battle-switch');
    const switchDisabled = Boolean(busy || party.length < 2);
    if (switchBtn && switchBtn.disabled !== switchDisabled) switchBtn.disabled = switchDisabled;
    const bagBtn = this._getRef('#btn-battle-bag');
    if (bagBtn) {
      if (bagBtn.disabled !== Boolean(busy)) bagBtn.disabled = Boolean(busy);
      const bagTitle = `${totalBalls} Joeballs`;
      if (bagBtn.title !== bagTitle) bagBtn.title = bagTitle;
    }
    const runBtn = this._getRef('#btn-battle-run');
    const runDisabled = Boolean(busy || isTrainer);
    if (runBtn && runBtn.disabled !== runDisabled) runBtn.disabled = runDisabled;
  },
};
