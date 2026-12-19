import { getDisplayName, xpForNextLevel } from '../data/creatures.js';
import { TYPE_COLORS, STATUS_INFO } from '../data/types.js';
import { addCreatureToCollection } from '../engine/saveSystem.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { KbCursor } from './kbCursor.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class DaycareUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.notice = 'Daycare Joe: Leave a Copollamon here and it will gain 1 XP for every step you walk!';
    this._popLayer = null;
    this._kb = new KbCursor(() => this.el, '.daycare-card button', {
      preferred: () =>
        this.el.querySelector('#btn-daycare-withdraw:not([disabled])') ||
        this.el.querySelector('[data-daycare-deposit]:not([disabled])'),
    }).trackPointer();
    this._onKey = (e, ctx) => {
      if (!this.isOpen) return;
      if (ctx.is('cancel')) {
        e.preventDefault();
        audio.playSelect?.();
        this.close();
      } else if (ctx.is('confirm')) {
        e.preventDefault();
        this._kb.activate();
      } else if (ctx.isDirection()) {
        e.preventDefault();
        this._kb.move(ctx);
      } else if (ctx.code === 'Tab') {
        e.preventDefault();
      }
    };

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });
  }

  open(state) {
    this.isOpen = true;
    this._popLayer?.();
    this._popLayer = input.pushLayer('daycare', this._onKey, { isActive: () => this.isOpen });
    this._kb.reset();
    this.state = state;
    this.notice = state?.daycare
      ? 'Your Copollamon is thriving! Check its progress or pay the fee to withdraw.'
      : 'Leave 1 party Copollamon here (requires at least 2 in your party) to earn XP while you explore!';
    this.el.classList.remove('hidden');
    this.render(state);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _getDaycareInfo(state) {
    const dc = state?.daycare;
    if (!dc) return null;
    const creature = dc.creature || (dc.speciesId ? dc : null);
    if (!creature) return null;
    const depositLevel = dc.depositLevel ?? dc.startLevel ?? creature.level ?? 1;
    const levelsGained = Math.max(0, dc.levelsGained ?? (creature.level - depositLevel));
    const stepsWalked = Math.max(0, dc.stepsWalked ?? dc.steps ?? 0);
    const fee = 100 + 100 * levelsGained;
    return { creature, depositLevel, levelsGained, stepsWalked, fee };
  }

  _deposit(partyIdx) {
    if (!this.state) return;
    const party = this.state.party || [];
    if (this.state.daycare) {
      audio.playCatchFail?.();
      this.notice = 'Daycare can only care for 1 Copollamon at a time!';
      this.render(this.state);
      return;
    }
    if (party.length <= 1) {
      audio.playCatchFail?.();
      this.notice = 'You need at least 2 Copollamons in your party to leave one at the Daycare!';
      this.render(this.state);
      return;
    }
    if (!party.some((mon, i) => i !== partyIdx && mon && (mon.hp ?? 0) > 0)) {
      audio.playCatchFail?.();
      this.notice = 'You must keep at least 1 conscious Copollamon in your party!';
      this.render(this.state);
      return;
    }

    const target = party[partyIdx];
    if (!target) return;

    if (this.handlers.onDeposit) {
      const res = this.handlers.onDeposit(partyIdx);
      if (res === false) return;
    } else {
      const [mon] = party.splice(partyIdx, 1);
      this.state.daycare = {
        creature: mon,
        depositLevel: mon.level,
        levelsGained: 0,
        stepsWalked: 0,
      };
    }

    audio.playSelect?.();
    this.notice = `Left ${getDisplayName(target)} in the care of Joe-Daycare!`;
    this.handlers.onChange?.();
    this.render(this.state);
  }

  _withdraw() {
    if (!this.state) return;
    const info = this._getDaycareInfo(this.state);
    if (!info) return;

    const money = this.state.money ?? 0;
    if (money < info.fee) {
      audio.playCatchFail?.();
      this.notice = `Not enough ₽! You need ₽${info.fee.toLocaleString()} to withdraw ${getDisplayName(info.creature)}.`;
      this.render(this.state);
      return;
    }

    if (this.handlers.onWithdraw) {
      const res = this.handlers.onWithdraw(info.fee);
      if (res === false) return;
    } else {
      this.state.money = money - info.fee;
      const mon = info.creature;
      this.state.daycare = null;
      if ((this.state.party?.length ?? 0) < 6) {
        this.state.party.push(mon);
      } else {
        addCreatureToCollection(this.state, mon);
      }
    }

    audio.playHeal?.() ?? audio.playSelect?.();
    this.notice = `Withdrew ${getDisplayName(info.creature)} for ₽${info.fee.toLocaleString()}!`;
    this.handlers.onChange?.();
    this.render(this.state);
  }

  _renderTypePills(c) {
    const types = Array.isArray(c.types) && c.types.length ? c.types : [c.type || 'Normal'];
    return types
      .map((t) => {
        const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
        return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(t)}</span>`;
      })
      .join(' ');
  }

  render(state = this.state) {
    if (!this.isOpen || !state) return;
    this.state = state;
    const money = state.money ?? 0;
    const party = state.party || [];
    const info = this._getDaycareInfo(state);

    let daycareCardHtml = '';
    if (info) {
      const c = info.creature;
      const nextXp = c.nextXp || xpForNextLevel(c.level || 1);
      const xpPct = Math.min(100, Math.round(((c.xp || 0) / Math.max(1, nextXp)) * 100));
      const canAfford = money >= info.fee;
      const destText = party.length < 6 ? 'Returns to Active Party' : 'Party full — will go to PC Box';

      daycareCardHtml = `
        <div class="daycare-slot-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <strong style="font-size:18px">${escapeHtml(getDisplayName(c))}</strong>
              ${this._renderTypePills(c)}
              <span class="lvl lvl-accent">Lv.${c.level}</span>
            </div>
            <button type="button" class="mini-btn" id="btn-daycare-inspect">📋 Summary</button>
          </div>

          <div class="xp-mini-row">
            <span class="muted" style="min-width:65px">EXP</span>
            <div class="xp-mini-track">
              <div class="xp-mini-fill" style="width:${xpPct}%"></div>
            </div>
            <span class="muted">${c.xp ?? 0}/${nextXp}</span>
          </div>

          <div class="daycare-stats-strip">
            <div class="counter-pill">👣 Steps Walked: <strong>${info.stepsWalked.toLocaleString()}</strong></div>
            <div class="counter-pill">📈 Levels Gained: <strong>+${info.levelsGained}</strong> (since Lv.${info.depositLevel})</div>
            <div class="counter-pill">💰 Fee: <strong>₽${info.fee.toLocaleString()}</strong></div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
            <span class="muted">${escapeHtml(destText)} • Formula: ₽100 + ₽100 × levels gained</span>
            <button type="button" class="action-btn primary-cta" id="btn-daycare-withdraw" style="max-width:250px" ${canAfford ? '' : 'disabled'}>
              🤝 Withdraw (₽${info.fee.toLocaleString()})
            </button>
          </div>
        </div>
      `;
    } else {
      daycareCardHtml = `
        <div class="daycare-slot-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
            <div>
              <strong>🏡 Daycare Slot Empty</strong>
              <div class="muted">Select a Copollamon from your party below to raise it (+1 XP per step).</div>
            </div>
            <div class="counter-pill">Base Fee: <strong>₽100</strong> + ₽100/Lv</div>
          </div>
        </div>
      `;
    }

    const canLeaveAny = !info && party.length > 1;
    const partyCardsHtml = party
      .map((c, idx) => {
        const si = c.status ? STATUS_INFO?.[c.status] : null;
        return `
          <div class="pc-slot">
            <div class="pc-slot-top">
              <strong>${idx === 0 ? '👑 ' : ''}${escapeHtml(getDisplayName(c))}</strong>
              ${this._renderTypePills(c)}
              ${si ? `<span class="status-pill" style="background:${si.color}">${escapeHtml(si.shortCode)}</span>` : ''}
              <span class="lvl">Lv.${c.level}</span>
            </div>
            <div class="pc-slot-bottom">
              <span class="muted">${c.hp}/${c.maxHp} HP • XP ${c.xp ?? 0}/${c.nextXp ?? xpForNextLevel(c.level)}</span>
              <button
                type="button"
                class="mini-btn"
                data-daycare-deposit="${idx}"
                ${canLeaveAny ? '' : 'disabled'}
              >Leave</button>
            </div>
          </div>
        `;
      })
      .join('');

    this.el.innerHTML = `
      <div class="modal-card daycare-card" role="dialog" aria-modal="true" aria-label="Joe-Daycare">
        <div class="modal-header">
          <div>
            <h2>🏡 Copolla Joe-Daycare</h2>
            <div class="muted">${escapeHtml(this.notice)}</div>
          </div>
          <div class="modal-header-right">
            <div class="money-pill">₽ ${money.toLocaleString()}</div>
            <button type="button" class="hud-btn close" id="btn-close-daycare">✕ Leave (Esc)</button>
          </div>
        </div>

        ${daycareCardHtml}

        <div>
          <h3 style="margin:0 0 8px;font-size:15px">
            Active Party (${party.length}/6)
            ${party.length <= 1 ? '<span class="muted" style="font-weight:400"> — Need >1 creature to deposit</span>' : ''}
          </h3>
          <div class="daycare-party-grid">${partyCardsHtml}</div>
        </div>
      </div>
    `;

    this.el.querySelector('#btn-close-daycare')?.addEventListener('click', () => this.close());
    this.el.querySelector('#btn-daycare-withdraw')?.addEventListener('click', () => this._withdraw());
    this.el.querySelector('#btn-daycare-inspect')?.addEventListener('click', () => {
      if (!info?.creature) return;
      audio.playSelect?.();
      this.handlers.onInspect?.(info.creature);
    });
    this.el.querySelectorAll('[data-daycare-deposit]').forEach((btn) => {
      btn.addEventListener('click', () => this._deposit(Number(btn.dataset.daycareDeposit)));
    });
    this._kb.restore();
  }
}
