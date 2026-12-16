import { TYPE_COLORS, STATUS_INFO, getTypeEffectiveness } from '../data/types.js';
import { ITEMS, ITEM_LIST } from '../data/items.js';
import * as creaturesMod from '../data/creatures.js';
import { audio } from '../engine/audio.js';

function getDisplayName(creature) {
  if (!creature) return '';
  if (typeof creaturesMod.getDisplayName === 'function') {
    return creaturesMod.getDisplayName(creature);
  }
  return creature.nickname || creature.name || '';
}

function ensureBattleUiStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('battle-ui-enhanced-styles')) return;
  const style = document.createElement('style');
  style.id = 'battle-ui-enhanced-styles';
  style.textContent = `
    .status-card { position: relative; }
    .battle-root-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }
    .battle-root-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 14px 12px;
      border-radius: 12px;
      border: 1px solid rgba(255,255,255,0.18);
      font-size: 15px;
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #fff;
      cursor: pointer;
      transition: transform 0.12s ease, filter 0.12s ease;
    }
    .battle-root-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.1); }
    .battle-root-btn:disabled { opacity: 0.42; cursor: not-allowed; }
    .battle-root-btn.fight { background: linear-gradient(135deg, #ef4444, #b91c1c); }
    .battle-root-btn.bag { background: linear-gradient(135deg, #f59e0b, #d97706); }
    .battle-root-btn.team { background: linear-gradient(135deg, #10b981, #059669); }
    .battle-root-btn.run { background: linear-gradient(135deg, #3b82f6, #1d4ed8); }
    .eff-immune { background: rgba(100, 116, 139, 0.28); color: #cbd5e1; }
    .dmg-popup {
      position: absolute;
      right: 14px;
      top: -12px;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      pointer-events: none;
      z-index: 10;
      animation: battleDmgPop 1.05s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .dmg-num {
      font-size: 22px;
      font-weight: 900;
      color: #f8fafc;
      text-shadow: 0 2px 8px rgba(0,0,0,0.85), 0 0 2px #0f172a;
    }
    .dmg-popup.is-super .dmg-num { color: #fde047; }
    .dmg-popup.is-crit .dmg-num { color: #fb7185; font-size: 26px; }
    .dmg-popup.is-immune .dmg-num { color: #cbd5e1; font-size: 16px; }
    .dmg-crit-tag {
      background: linear-gradient(135deg, #f43f5e, #f59e0b);
      color: #fff;
      font-size: 10px;
      font-weight: 900;
      padding: 2px 7px;
      border-radius: 999px;
      letter-spacing: 0.08em;
      box-shadow: 0 3px 10px rgba(244, 63, 94, 0.5);
    }
    @keyframes battleDmgPop {
      0% { opacity: 0; transform: translateY(10px) scale(0.75); }
      18% { opacity: 1; transform: translateY(-4px) scale(1.12); }
      75% { opacity: 1; transform: translateY(-16px) scale(1.0); }
      100% { opacity: 0; transform: translateY(-28px) scale(0.95); }
    }
    .shift-prompt-box {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .shift-prompt-text {
      font-size: 13.5px;
      color: #e2e8f0;
      font-weight: 600;
    }
    .move-cat-badge {
      font-size: 10.5px;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 999px;
      letter-spacing: 0.02em;
    }
    .move-cat-badge.cat-phys {
      background: rgba(239, 68, 68, 0.22);
      color: #fca5a5;
      border: 1px solid rgba(239, 68, 68, 0.45);
    }
    .move-cat-badge.cat-spec {
      background: rgba(59, 130, 246, 0.22);
      color: #93c5fd;
      border: 1px solid rgba(59, 130, 246, 0.45);
    }
    .move-cat-badge.cat-stat {
      background: rgba(148, 163, 184, 0.22);
      color: #cbd5e1;
      border: 1px solid rgba(148, 163, 184, 0.4);
    }
    .status-card.low-hp-pulse {
      border-color: rgba(239, 68, 68, 0.85);
      animation: battleLowHpPulse 1.05s ease-in-out infinite;
    }
    @keyframes battleLowHpPulse {
      0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.45), 0 12px 30px rgba(0, 0, 0, 0.4); }
      50% { box-shadow: 0 0 18px 3px rgba(239, 68, 68, 0.72), 0 12px 30px rgba(0, 0, 0, 0.4); }
    }
    .volatile-row {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin-top: 5px;
    }
    .volatile-pill {
      display: inline-flex;
      align-items: center;
      padding: 1px 7px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.05em;
      border: 1px solid rgba(255,255,255,0.22);
    }
    .volatile-pill.vol-conf { background: rgba(250, 204, 21, 0.24); color: #fde047; border-color: rgba(250, 204, 21, 0.5); }
    .volatile-pill.vol-seed { background: rgba(34, 197, 94, 0.24); color: #86efac; border-color: rgba(34, 197, 94, 0.5); }
    .volatile-pill.vol-refl { background: rgba(249, 115, 22, 0.24); color: #fdba74; border-color: rgba(249, 115, 22, 0.5); }
    .volatile-pill.vol-lscr { background: rgba(56, 189, 248, 0.24); color: #7dd3fc; border-color: rgba(56, 189, 248, 0.5); }
    .volatile-pill.vol-crit { background: rgba(244, 63, 94, 0.24); color: #fda4af; border-color: rgba(244, 63, 94, 0.5); }
    .struggle-btn {
      width: 100%;
      margin-bottom: 8px;
      background: linear-gradient(135deg, #dc2626, #991b1b);
      border: 1px solid rgba(252, 165, 165, 0.45);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
  `;
  document.head.appendChild(style);
}

export class BattleUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;
    ensureBattleUiStyles();

    this.el = document.createElement('div');
    this.el.className = 'battle-ui hidden';
    this.rootEl.appendChild(this.el);

    this.subMenu = 'root'; // 'root' | 'fight' | 'bag' | 'switch'
    this.bagTab = 'balls'; // 'balls' | 'medicine'
    this.pendingMedicineId = null;
    this.shiftPicking = false;

    this._lastHitTs = 0;
    this._activePopups = { enemy: null, player: null };
    this._popupTimers = { enemy: null, player: null };

    this.lastState = null;
    this.lastParty = [];
    this.lastBag = {};
  }

  show(state, party, bagOrBalls) {
    this.el.classList.remove('hidden');
    if (state?.busy) {
      this.pendingMedicineId = null;
    }
    this.render(state, party, bagOrBalls);
  }

  hide() {
    this.el.classList.add('hidden');
    this.subMenu = 'root';
    this.pendingMedicineId = null;
    this.shiftPicking = false;
    this._activePopups = { enemy: null, player: null };
    for (const k of ['enemy', 'player']) {
      if (this._popupTimers[k]) {
        clearTimeout(this._popupTimers[k]);
        this._popupTimers[k] = null;
      }
    }
  }

  _normalizeBag(bagOrBalls) {
    if (typeof bagOrBalls === 'number') {
      return { joeball: bagOrBalls };
    }
    return bagOrBalls || {};
  }

  _hpClass(pct) {
    if (pct > 50) return 'hp-high';
    if (pct > 22) return 'hp-mid';
    return 'hp-low';
  }

  _renderTypePills(entity) {
    const types = Array.isArray(entity.types) && entity.types.length ? entity.types : [entity.type];
    return types
      .map((t) => {
        const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
        return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${t}</span>`;
      })
      .join('');
  }

  _renderStatusPill(entity) {
    if (!entity?.status) return '';
    const si = STATUS_INFO?.[entity.status];
    if (!si) return `<span class="status-pill">${entity.status}</span>`;
    return `<span class="status-pill" style="background:${si.color}">${si.shortCode}</span>`;
  }

  _renderVolatileBadges(vol) {
    if (!vol) return '';
    const pills = [];
    if (vol.confused > 0) {
      pills.push('<span class="volatile-pill vol-conf" title="Confused">CONF</span>');
    }
    if (vol.leechSeed) {
      pills.push('<span class="volatile-pill vol-seed" title="Leech Seed">SEED</span>');
    }
    if (vol.reflect > 0) {
      pills.push(`<span class="volatile-pill vol-refl" title="Reflect (${vol.reflect} turns)">REFL</span>`);
    }
    if (vol.lightScreen > 0) {
      pills.push(`<span class="volatile-pill vol-lscr" title="Light Screen (${vol.lightScreen} turns)">LSCR</span>`);
    }
    if (vol.focusEnergy) {
      pills.push('<span class="volatile-pill vol-crit" title="Focus Energy (4× Crit Rate)">CRIT+</span>');
    }
    if (pills.length === 0) return '';
    return `<div class="volatile-row">${pills.join('')}</div>`;
  }

  _effectivenessHint(move, opponent) {
    if (move.category === 'status' || !move.power) {
      return { text: 'Status', cls: 'eff-status' };
    }
    const defTypes = Array.isArray(opponent.types) && opponent.types.length ? opponent.types : [opponent.type];
    const mult = getTypeEffectiveness(move.type, defTypes);
    if (mult === 0) return { text: '0× Immune', cls: 'eff-immune' };
    if (mult >= 2) return { text: `${mult}× Super!`, cls: 'eff-super' };
    if (mult > 1.05) return { text: `${mult}× Strong`, cls: 'eff-super' };
    if (mult <= 0.45) return { text: `${mult}× Weak`, cls: 'eff-weak' };
    if (mult < 0.95) return { text: `${mult}× Resist`, cls: 'eff-resist' };
    return { text: '1× Normal', cls: 'eff-neutral' };
  }

  _categoryBadge(move) {
    const cat = move?.category;
    if (cat === 'special') {
      return '<span class="move-cat-badge cat-spec">✨ Spec</span>';
    }
    if (cat === 'status' || !move?.power) {
      return '<span class="move-cat-badge cat-stat">🌀 Stat</span>';
    }
    return '<span class="move-cat-badge cat-phys">💥 Phys</span>';
  }

  _canUseMedicineOn(item, creature) {
    if (!item || !creature) return false;
    if (item.revive) return creature.hp <= 0;
    if (creature.hp <= 0) return false;
    if (item.curesStatus && item.heal) return creature.hp < creature.maxHp || Boolean(creature.status);
    if (item.curesStatus) return Boolean(creature.status);
    if (item.curesStatusType) return creature.status === item.curesStatusType;
    if (item.restorePp) {
      return (
        Array.isArray(creature.moves) &&
        creature.moves.some((m) => (m.pp ?? m.maxPp ?? 15) < (m.maxPp ?? 15))
      );
    }
    if (item.heal) return creature.hp < creature.maxHp;
    return false;
  }

  _renderHitPopup(targetKey) {
    const p = this._activePopups[targetKey];
    if (!p) return '';
    const elapsed = Math.max(0, Date.now() - p.ts);
    if (elapsed >= 1050) return '';
    const isImmune = p.eff === 0;
    const isSuper = !isImmune && p.eff > 1.05;
    const cls = [
      'dmg-popup',
      p.crit ? 'is-crit' : '',
      isImmune ? 'is-immune' : isSuper ? 'is-super' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return `
      <div class="${cls}" data-popup-target="${targetKey}" data-hit-ts="${p.ts}" style="animation-delay:-${elapsed}ms">
        ${p.crit ? '<span class="dmg-crit-tag">CRITICAL!</span>' : ''}
        <span class="dmg-num">${isImmune ? 'IMMUNE!' : `-${p.dmg}`}</span>
      </div>
    `;
  }

  render(state, party = this.lastParty, bagOrBalls = this.lastBag) {
    if (!state || !state.player) return;
    const opp = state.opponent || state.wild;
    if (!opp) return;

    this.lastState = state;
    this.lastParty = party;
    const bag = this._normalizeBag(bagOrBalls);
    this.lastBag = bag;

    // Track incoming hitEvent for floating damage/crit popup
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
    }

    if (!state.shiftPrompt) {
      this.shiftPicking = false;
    }

    const { player, busy, log, shiftPrompt } = state;
    const mode = state.mode || (state.trainer ? 'trainer' : 'wild');
    const isTrainer = mode === 'trainer';
    const isLegendary = mode === 'legendary';

    const oppPct = Math.max(0, Math.round((opp.hp / opp.maxHp) * 100));
    const playerPct = Math.max(0, Math.round((player.hp / player.maxHp) * 100));
    const isPlayerLowHp = player.hp > 0 && player.maxHp > 0 && player.hp / player.maxHp < 0.2;
    const xpPct = player.nextXp ? Math.min(100, Math.round((player.xp / player.nextXp) * 100)) : 0;

    // Trainer remaining creature dots
    let trainerDotsHtml = '';
    if (isTrainer) {
      const team = state.trainerTeam || state.opponentTeam;
      if (Array.isArray(team) && team.length > 0) {
        const dots = team
          .map((m) => `<span class="trainer-dot ${m.hp > 0 ? 'alive' : 'fainted'}"></span>`)
          .join('');
        trainerDotsHtml = `<div class="trainer-dots-row"><span class="muted">${state.trainerName || state.trainer?.name || 'Trainer'}</span><div class="trainer-dots">${dots}</div></div>`;
      } else if (typeof state.trainerRemaining === 'number' && typeof state.trainerTotal === 'number') {
        const dots = Array.from({ length: state.trainerTotal }, (_, i) => {
          const alive = i < state.trainerRemaining;
          return `<span class="trainer-dot ${alive ? 'alive' : 'fainted'}"></span>`;
        }).join('');
        trainerDotsHtml = `<div class="trainer-dots-row"><span class="muted">${state.trainerName || 'Trainer'}</span><div class="trainer-dots">${dots}</div></div>`;
      }
    }

    const oppPrefix = isTrainer
      ? `${state.trainerName || state.trainer?.name || 'Trainer'}'s `
      : isLegendary
      ? '✨ Legendary '
      : 'Wild ';

    // Stat stage pills for player
    const stageBadges = [
      player.atkStage ? `ATK ${player.atkStage > 0 ? '+' : ''}${player.atkStage}` : '',
      player.defStage ? `DEF ${player.defStage > 0 ? '+' : ''}${player.defStage}` : '',
      player.spAtkStage ? `Sp.A ${player.spAtkStage > 0 ? '+' : ''}${player.spAtkStage}` : '',
      player.spDefStage ? `Sp.D ${player.spDefStage > 0 ? '+' : ''}${player.spDefStage}` : '',
      player.spdStage ? `SPD ${player.spdStage > 0 ? '+' : ''}${player.spdStage}` : '',
    ]
      .filter(Boolean)
      .map((s) => `<span class="stage-pill">${s}</span>`)
      .join('');

    // Moves HTML
    const movesList = Array.isArray(player.moves) ? player.moves : [];
    const allOutOfPp =
      movesList.length > 0 && movesList.every((m) => (m.pp ?? m.maxPp ?? 15) <= 0);
    const movesHtml = movesList
      .map((m, idx) => {
        const tc = TYPE_COLORS[m.type] || TYPE_COLORS.Normal;
        const ppCur = m.pp ?? m.maxPp ?? 15;
        const ppMax = m.maxPp ?? 15;
        const eff = this._effectivenessHint(m, opp);
        const catBadge = this._categoryBadge(m);
        const disabled = busy || ppCur <= 0;
        return `
          <button class="move-btn" data-move="${idx}" ${disabled ? 'disabled' : ''} style="--type-bg:${tc.bg};--type-fg:${tc.text}">
            <div class="move-top-row">
              <span class="move-name">${m.name}</span>
              <span class="eff-tag ${eff.cls}">${eff.text}</span>
            </div>
            <div class="move-meta-row">
              <span class="type-pill" style="background:${tc.bg};color:${tc.text}">${m.type}</span>
              ${catBadge}
              <span>${m.power ? `PWR ${m.power}` : 'Status'}</span>
              <span class="move-pp ${ppCur === 0 ? 'empty' : ''}">PP ${ppCur}/${ppMax}</span>
            </div>
          </button>
        `;
      })
      .join('');

    // Switch HTML (normal or shift-prompt)
    const renderPartyButtons = (attrName, allowWhenBusy = false) =>
      party
        .map((c, idx) => {
          const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
          const isCurrent = c === player || c.uid === player.uid;
          const disabled = (!allowWhenBusy && busy) || c.hp <= 0 || isCurrent;
          return `
            <button class="switch-btn" ${attrName}="${idx}" ${disabled ? 'disabled' : ''}>
              <div class="switch-top">
                <strong>${getDisplayName(c)}</strong>
                ${this._renderStatusPill(c)}
                <span class="muted">Lv.${c.level}</span>
              </div>
              <div class="hp-mini-track"><div class="hp-mini-fill ${this._hpClass(pct)}" style="width:${pct}%"></div></div>
              <div class="muted">${c.hp}/${c.maxHp} HP ${isCurrent ? '• Active' : c.hp <= 0 ? '• Fainted' : ''}</div>
            </button>
          `;
        })
        .join('');

    // Bag HTML
    let bagPanelHtml = '';
    if (this.subMenu === 'bag') {
      const ballItems = ITEM_LIST.filter((i) => i.category === 'ball');
      const medItems = ITEM_LIST.filter(
        (i) =>
          i.category === 'medicine' &&
          !i.rareCandy &&
          !i.repelSteps &&
          (i.heal || i.revive || i.curesStatus || i.curesStatusType || i.restorePp)
      );

      if (this.bagTab === 'medicine' && this.pendingMedicineId) {
        const med = ITEMS[this.pendingMedicineId];
        const targetBtns = party
          .map((c, idx) => {
            const ok = this._canUseMedicineOn(med, c);
            const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
            return `
              <button class="switch-btn" data-med-target="${idx}" ${busy || !ok ? 'disabled' : ''}>
                <div class="switch-top">
                  <strong>${getDisplayName(c)}</strong>
                  ${this._renderStatusPill(c)}
                  <span class="muted">Lv.${c.level}</span>
                </div>
                <div class="hp-mini-track"><div class="hp-mini-fill ${this._hpClass(pct)}" style="width:${pct}%"></div></div>
                <div class="muted">${c.hp}/${c.maxHp} HP ${c.hp <= 0 ? '• Fainted' : ''}</div>
              </button>
            `;
          })
          .join('');
        bagPanelHtml = `
          <div class="battle-subhead">
            <span>Use <strong>${med?.name}</strong> on which Joe-creature?</span>
            <button class="mini-btn" id="btn-cancel-med-target">← Items</button>
          </div>
          <div class="switch-grid">${targetBtns}</div>
        `;
      } else {
        const activeList = this.bagTab === 'balls' ? ballItems : medItems;
        const itemBtns = activeList
          .map((item) => {
            const count = bag[item.id] ?? 0;
            const disabled = busy || count <= 0 || (this.bagTab === 'balls' && isTrainer);
            return `
              <button class="battle-item-btn" data-battle-item="${item.id}" ${disabled ? 'disabled' : ''}>
                <div class="battle-item-top">
                  <strong>${item.name}</strong>
                  <span class="bag-qty">×${count}</span>
                </div>
                <div class="muted">${item.category === 'ball' ? `${item.catchMult}× Catch` : item.desc}</div>
              </button>
            `;
          })
          .join('');

        bagPanelHtml = `
          <div class="battle-bag-tabs">
            <button class="mini-tab ${this.bagTab === 'balls' ? 'active' : ''}" id="tab-battle-balls">🔴 Joeballs</button>
            <button class="mini-tab ${this.bagTab === 'medicine' ? 'active' : ''}" id="tab-battle-meds">🧪 Medicine</button>
            ${isTrainer && this.bagTab === 'balls' ? `<span class="muted">Can't catch trainer creatures!</span>` : ''}
          </div>
          <div class="moves-grid">${itemBtns}</div>
        `;
      }
    }

    const totalBalls =
      (bag.joeball ?? 0) + (bag.great_joeball ?? 0) + (bag.ultra_joeball ?? 0) + (bag.master_joeball ?? 0);

    let commandBodyHtml = '';
    if (shiftPrompt) {
      if (this.shiftPicking) {
        commandBodyHtml = `
          <div class="shift-prompt-box">
            <div class="shift-prompt-text">Choose a Joe-creature to send out against <strong>${shiftPrompt.nextSpeciesName}</strong>:</div>
            <div class="switch-grid">${renderPartyButtons('data-shift-pick', true)}</div>
            <div class="battle-actions-row">
              <button class="action-btn secondary" id="btn-shift-back">← Back</button>
              <button class="action-btn ghost" id="btn-shift-keep">⚔️ Keep Fighting</button>
            </div>
          </div>
        `;
      } else {
        commandBodyHtml = `
          <div class="shift-prompt-box">
            <div class="shift-prompt-text">
              <strong>${shiftPrompt.trainerName}</strong> is about to send out <strong>${shiftPrompt.nextSpeciesName}</strong>${shiftPrompt.nextLevel ? ` (Lv.${shiftPrompt.nextLevel})` : ''}!
            </div>
            <div class="battle-actions-row">
              <button class="action-btn catch" id="btn-shift-switch">⚡ Switch Joe-creature</button>
              <button class="action-btn secondary" id="btn-shift-keep">⚔️ Keep Fighting</button>
            </div>
          </div>
        `;
      }
    } else if (this.subMenu === 'fight') {
      const struggleHtml = allOutOfPp
        ? `<button class="action-btn struggle-btn" id="btn-battle-struggle" ${busy ? 'disabled' : ''}>💥 Struggle <span class="muted">(0 PP fallback • 1/4 recoil)</span></button>`
        : '';
      commandBodyHtml = `
        ${struggleHtml}
        <div class="moves-grid">${movesHtml}</div>
        <div class="battle-actions-row">
          <button class="action-btn secondary" id="btn-battle-back" ${busy ? 'disabled' : ''}>← Back</button>
        </div>
      `;
    } else if (this.subMenu === 'switch') {
      commandBodyHtml = `
        <div class="switch-grid">${renderPartyButtons('data-switch')}</div>
        <div class="battle-actions-row">
          <button class="action-btn secondary" id="btn-battle-back" ${busy ? 'disabled' : ''}>← Back</button>
        </div>
      `;
    } else if (this.subMenu === 'bag') {
      commandBodyHtml = `
        ${bagPanelHtml}
        <div class="battle-actions-row">
          <button class="action-btn secondary" id="btn-battle-back" ${busy ? 'disabled' : ''}>← Back</button>
        </div>
      `;
    } else {
      // Classic 4-Button Root Battle Menu (2×2 Pokémon layout)
      commandBodyHtml = `
        <div class="battle-root-grid">
          <button class="battle-root-btn fight" id="btn-battle-fight" ${busy ? 'disabled' : ''}>
            ⚔️ FIGHT
          </button>
          <button class="battle-root-btn bag" id="btn-battle-bag" ${busy ? 'disabled' : ''} title="${totalBalls} Joeballs">
            🎒 BAG
          </button>
          <button class="battle-root-btn team" id="btn-battle-switch" ${busy || party.length < 2 ? 'disabled' : ''}>
            ⚡ JOE-TEAM
          </button>
          <button
            class="battle-root-btn run"
            id="btn-battle-run"
            ${busy || isTrainer ? 'disabled' : ''}
            title="${isTrainer ? 'Cannot run from a Trainer battle!' : 'Escape back to overworld'}"
          >
            ${isTrainer ? '🚫 NO RUN' : '🏃 RUN'}
          </button>
        </div>
      `;
    }

    this.el.innerHTML = `
      <div class="battle-hud-top">
        <div class="status-card wild-card">
          ${this._renderHitPopup('enemy')}
          ${trainerDotsHtml}
          <div class="status-row">
            <strong>${oppPrefix}${getDisplayName(opp)}</strong>
            <div class="type-row">${this._renderTypePills(opp)}</div>
            ${this._renderStatusPill(opp)}
            <span class="lvl">Lv.${opp.level}</span>
          </div>
          <div class="hp-track"><div class="hp-fill ${this._hpClass(oppPct)}" style="width:${oppPct}%"></div></div>
          <div class="hp-text">${opp.hp} / ${opp.maxHp} HP</div>
          ${this._renderVolatileBadges(state.enemyVolatiles)}
        </div>
      </div>

      <div class="battle-hud-bottom">
        <div class="status-card player-card ${isPlayerLowHp ? 'low-hp-pulse' : ''}">
          ${this._renderHitPopup('player')}
          <div class="status-row">
            <strong>${getDisplayName(player)}</strong>
            <div class="type-row">${this._renderTypePills(player)}</div>
            ${this._renderStatusPill(player)}
            <span class="lvl">Lv.${player.level}</span>
          </div>
          <div class="hp-track"><div class="hp-fill ${this._hpClass(playerPct)}" style="width:${playerPct}%"></div></div>
          <div class="hp-text">${player.hp} / ${player.maxHp} HP • XP ${player.xp}/${player.nextXp} ${stageBadges}</div>
          <div class="xp-mini-track" style="margin-top:5px"><div class="xp-mini-fill" style="width:${xpPct}%"></div></div>
          ${this._renderVolatileBadges(state.playerVolatiles)}
        </div>

        <div class="battle-command-panel">
          <div class="battle-log">${log || ''}</div>
          ${commandBodyHtml}
        </div>
      </div>
    `;

    // Root 2x2 menu handlers
    this.el.querySelector('#btn-battle-fight')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'fight';
      this.render(state, party, bag);
    });

    this.el.querySelector('#btn-battle-bag')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'bag';
      this.pendingMedicineId = null;
      this.bagTab = isTrainer ? 'medicine' : 'balls';
      this.render(state, party, bag);
    });

    this.el.querySelector('#btn-battle-switch')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'switch';
      this.render(state, party, bag);
    });

    this.el.querySelector('#btn-battle-run')?.addEventListener('click', () => {
      if (isTrainer) return;
      audio.playSelect();
      this.handlers.onRun?.();
    });

    this.el.querySelector('#btn-battle-back')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'root';
      this.pendingMedicineId = null;
      this.render(state, party, bag);
    });

    // Fight moves
    this.el.querySelector('#btn-battle-struggle')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'root';
      this.handlers.onMove?.(-1);
    });

    this.el.querySelectorAll('.move-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect();
        this.subMenu = 'root';
        this.handlers.onMove?.(Number(btn.dataset.move));
      });
    });

    // Bag tabs & items
    this.el.querySelector('#tab-battle-balls')?.addEventListener('click', () => {
      audio.playSelect();
      this.bagTab = 'balls';
      this.pendingMedicineId = null;
      this.render(state, party, bag);
    });

    this.el.querySelector('#tab-battle-meds')?.addEventListener('click', () => {
      audio.playSelect();
      this.bagTab = 'medicine';
      this.pendingMedicineId = null;
      this.render(state, party, bag);
    });

    this.el.querySelector('#btn-cancel-med-target')?.addEventListener('click', () => {
      audio.playSelect();
      this.pendingMedicineId = null;
      this.render(state, party, bag);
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
        } else {
          this.pendingMedicineId = itemId;
          this.render(state, party, bag);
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
      this.render(state, party, bag);
    });

    this.el.querySelector('#btn-shift-back')?.addEventListener('click', () => {
      audio.playSelect();
      this.shiftPicking = false;
      this.render(state, party, bag);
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
  }
}
