import { TYPE_COLORS, STATUS_INFO, getTypeEffectiveness } from '../data/types.js';
import { ITEMS, ITEM_LIST } from '../data/items.js';
import { audio } from '../engine/audio.js';

export class BattleUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;
    this.el = document.createElement('div');
    this.el.className = 'battle-ui hidden';
    this.rootEl.appendChild(this.el);

    this.subMenu = 'main'; // 'main' | 'bag' | 'switch'
    this.bagTab = 'balls'; // 'balls' | 'medicine'
    this.pendingMedicineId = null;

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
    this.subMenu = 'main';
    this.pendingMedicineId = null;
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

  _effectivenessHint(move, opponent) {
    if (move.category === 'status' || !move.power) {
      return { text: 'Status', cls: 'eff-status' };
    }
    const defTypes = Array.isArray(opponent.types) && opponent.types.length ? opponent.types : [opponent.type];
    const mult = getTypeEffectiveness(move.type, defTypes);
    if (mult >= 2) return { text: `${mult}× Super!`, cls: 'eff-super' };
    if (mult > 1.05) return { text: `${mult}× Strong`, cls: 'eff-super' };
    if (mult <= 0.45) return { text: `${mult}× Weak`, cls: 'eff-weak' };
    if (mult < 0.95) return { text: `${mult}× Resist`, cls: 'eff-resist' };
    return { text: '1× Normal', cls: 'eff-neutral' };
  }

  _canUseMedicineOn(item, creature) {
    if (!item || !creature) return false;
    if (item.revive) return creature.hp <= 0;
    if (creature.hp <= 0) return false;
    if (item.curesStatus && item.heal) return creature.hp < creature.maxHp || Boolean(creature.status);
    if (item.curesStatus) return Boolean(creature.status);
    if (item.heal) return creature.hp < creature.maxHp;
    return false;
  }

  render(state, party = this.lastParty, bagOrBalls = this.lastBag) {
    if (!state || !state.player) return;
    const opp = state.opponent || state.wild;
    if (!opp) return;

    this.lastState = state;
    this.lastParty = party;
    const bag = this._normalizeBag(bagOrBalls);
    this.lastBag = bag;

    const { player, busy, log } = state;
    const mode = state.mode || (state.trainer ? 'trainer' : 'wild');
    const isTrainer = mode === 'trainer';
    const isLegendary = mode === 'legendary';

    const oppPct = Math.max(0, Math.round((opp.hp / opp.maxHp) * 100));
    const playerPct = Math.max(0, Math.round((player.hp / player.maxHp) * 100));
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
      player.spdStage ? `SPD ${player.spdStage > 0 ? '+' : ''}${player.spdStage}` : '',
    ]
      .filter(Boolean)
      .map((s) => `<span class="stage-pill">${s}</span>`)
      .join('');

    // Moves HTML
    const movesHtml = (player.moves || [])
      .map((m, idx) => {
        const tc = TYPE_COLORS[m.type] || TYPE_COLORS.Normal;
        const ppCur = m.pp ?? m.maxPp ?? 15;
        const ppMax = m.maxPp ?? 15;
        const eff = this._effectivenessHint(m, opp);
        const disabled = busy || ppCur <= 0;
        return `
          <button class="move-btn" data-move="${idx}" ${disabled ? 'disabled' : ''} style="--type-bg:${tc.bg};--type-fg:${tc.text}">
            <div class="move-top-row">
              <span class="move-name">${m.name}</span>
              <span class="eff-tag ${eff.cls}">${eff.text}</span>
            </div>
            <div class="move-meta-row">
              <span class="type-pill" style="background:${tc.bg};color:${tc.text}">${m.type}</span>
              <span>${m.power ? `PWR ${m.power}` : 'Status'}</span>
              <span class="move-pp ${ppCur === 0 ? 'empty' : ''}">PP ${ppCur}/${ppMax}</span>
            </div>
          </button>
        `;
      })
      .join('');

    // Switch HTML
    const switchHtml = party
      .map((c, idx) => {
        const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
        const isCurrent = c === player || c.uid === player.uid;
        const disabled = busy || c.hp <= 0 || isCurrent;
        return `
          <button class="switch-btn" data-switch="${idx}" ${disabled ? 'disabled' : ''}>
            <div class="switch-top">
              <strong>${c.name}</strong>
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
      const medItems = ITEM_LIST.filter((i) => i.category !== 'ball');

      if (this.bagTab === 'medicine' && this.pendingMedicineId) {
        const med = ITEMS[this.pendingMedicineId];
        const targetBtns = party
          .map((c, idx) => {
            const ok = this._canUseMedicineOn(med, c);
            const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
            return `
              <button class="switch-btn" data-med-target="${idx}" ${busy || !ok ? 'disabled' : ''}>
                <div class="switch-top">
                  <strong>${c.name}</strong>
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
    if (this.subMenu === 'switch') {
      commandBodyHtml = `
        <div class="switch-grid">${switchHtml}</div>
        <div class="battle-actions-row">
          <button class="action-btn secondary" id="btn-back-main" ${busy ? 'disabled' : ''}>← Back to Moves</button>
        </div>
      `;
    } else if (this.subMenu === 'bag') {
      commandBodyHtml = `
        ${bagPanelHtml}
        <div class="battle-actions-row">
          <button class="action-btn secondary" id="btn-back-main" ${busy ? 'disabled' : ''}>← Back to Moves</button>
        </div>
      `;
    } else {
      commandBodyHtml = `
        <div class="moves-grid">${movesHtml}</div>
        <div class="battle-actions-row">
          <button class="action-btn catch" id="btn-battle-bag" ${busy ? 'disabled' : ''}>
            🎒 Bag (${totalBalls} Balls)
          </button>
          <button class="action-btn secondary" id="btn-open-switch" ${busy || party.length < 2 ? 'disabled' : ''}>
            🔄 Switch (${party.length})
          </button>
          <button
            class="action-btn ghost"
            id="btn-run-battle"
            ${busy || isTrainer ? 'disabled' : ''}
            title="${isTrainer ? 'Cannot run from a Trainer battle!' : 'Escape back to overworld'}"
          >
            ${isTrainer ? '🚫 No Run' : '🏃 Run'}
          </button>
        </div>
      `;
    }

    this.el.innerHTML = `
      <div class="battle-hud-top">
        <div class="status-card wild-card">
          ${trainerDotsHtml}
          <div class="status-row">
            <strong>${oppPrefix}${opp.name}</strong>
            <div class="type-row">${this._renderTypePills(opp)}</div>
            ${this._renderStatusPill(opp)}
            <span class="lvl">Lv.${opp.level}</span>
          </div>
          <div class="hp-track"><div class="hp-fill ${this._hpClass(oppPct)}" style="width:${oppPct}%"></div></div>
          <div class="hp-text">${opp.hp} / ${opp.maxHp} HP</div>
        </div>
      </div>

      <div class="battle-hud-bottom">
        <div class="status-card player-card">
          <div class="status-row">
            <strong>${player.name}</strong>
            <div class="type-row">${this._renderTypePills(player)}</div>
            ${this._renderStatusPill(player)}
            <span class="lvl">Lv.${player.level}</span>
          </div>
          <div class="hp-track"><div class="hp-fill ${this._hpClass(playerPct)}" style="width:${playerPct}%"></div></div>
          <div class="hp-text">${player.hp} / ${player.maxHp} HP • XP ${player.xp}/${player.nextXp} ${stageBadges}</div>
          <div class="xp-mini-track" style="margin-top:5px"><div class="xp-mini-fill" style="width:${xpPct}%"></div></div>
        </div>

        <div class="battle-command-panel">
          <div class="battle-log">${log || ''}</div>
          ${commandBodyHtml}
        </div>
      </div>
    `;

    this.el.querySelectorAll('.move-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect();
        this.handlers.onMove?.(Number(btn.dataset.move));
      });
    });

    this.el.querySelector('#btn-battle-bag')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'bag';
      this.pendingMedicineId = null;
      this.bagTab = isTrainer ? 'medicine' : 'balls';
      this.render(state, party, bag);
    });

    this.el.querySelector('#btn-open-switch')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'switch';
      this.render(state, party, bag);
    });

    this.el.querySelector('#btn-back-main')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'main';
      this.pendingMedicineId = null;
      this.render(state, party, bag);
    });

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
          this.subMenu = 'main';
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
        this.subMenu = 'main';
        audio.playSelect();
        this.handlers.onUseItem?.(itemId, idx);
      });
    });

    this.el.querySelectorAll('.switch-btn[data-switch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect();
        this.subMenu = 'main';
        this.handlers.onSwitch?.(Number(btn.dataset.switch));
      });
    });

    this.el.querySelector('#btn-run-battle')?.addEventListener('click', () => {
      if (isTrainer) return;
      audio.playSelect();
      this.handlers.onRun?.();
    });
  }
}
