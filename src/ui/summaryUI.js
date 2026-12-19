import { SPECIES, NATURES, getDisplayName, xpForNextLevel } from '../data/creatures.js';
import { TYPE_COLORS, STATUS_INFO } from '../data/types.js';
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

const STAT_LABELS = {
  hp: 'HP',
  atk: 'ATK',
  def: 'DEF',
  spAtk: 'Sp.ATK',
  spDef: 'Sp.DEF',
  spd: 'SPD',
};

const FIELD_MOVES = new Set([
  'dig',
  'teleport',
  'flash',
  'soft_boiled',
  'softboiled',
  'tm28_dig',
  'tm30_teleport',
  'hm05_flash',
  'tm41_soft_boiled',
]);

function getMoveCategoryMeta(move) {
  const raw = String(move?.category || (move?.power > 0 ? 'physical' : 'status')).toLowerCase();
  if (raw === 'special') return { key: 'special', label: 'Spec', icon: '✨' };
  if (raw === 'status') return { key: 'status', label: 'Stat', icon: '🌀' };
  return { key: 'physical', label: 'Phys', icon: '💥' };
}

function resolveNature(creature) {
  const raw = creature?.nature;
  const list = Array.isArray(NATURES) ? NATURES : Object.values(NATURES || {});
  if (raw && typeof raw === 'object') {
    const matched = list.find((n) => n.id === raw.id || n.name === raw.name);
    return {
      id: raw.id || matched?.id || 'stoic',
      name: raw.name || matched?.name || 'Stoic',
      up: raw.up ?? matched?.up ?? null,
      down: raw.down ?? matched?.down ?? null,
    };
  }
  if (typeof raw === 'string' && raw.trim()) {
    const key = raw.trim().toLowerCase();
    const byKey = !Array.isArray(NATURES) ? NATURES?.[key] || NATURES?.[raw] : null;
    const matched = byKey || list.find((n) => n.id?.toLowerCase() === key || n.name?.toLowerCase() === key);
    if (matched) return matched;
  }
  return { id: 'stoic', name: 'Stoic', up: null, down: null };
}

function ensureSummaryStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-summary-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-summary-styles';
  style.textContent = `
    :where(.summary-card) {
      width: min(680px, 95vw);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    :where(.summary-hero) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 16px;
      padding: 14px 16px;
    }
    :where(.summary-info-grid) {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
    }
    :where(.summary-info-box) {
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    :where(.summary-stats-list) {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    :where(.summary-stat-row) {
      display: grid;
      grid-template-columns: 92px 54px 1fr;
      align-items: center;
      gap: 10px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 11px;
      padding: 8px 12px;
    }
    :where(.summary-stat-label) {
      font-weight: 700;
      font-size: 13px;
      display: flex;
      align-items: center;
      gap: 4px;
    }
    :where(.summary-stat-val) {
      font-weight: 800;
      font-size: 14px;
      text-align: right;
    }
    :where(.summary-stat-track) {
      width: 100%;
      height: 10px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.1);
      overflow: hidden;
    }
    :where(.summary-stat-fill) {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #38bdf8, #22c55e);
      transition: width 0.25s ease;
    }
    :where(.summary-nature-up) { color: #4ade80; font-weight: 900; }
    :where(.summary-nature-down) { color: #f87171; font-weight: 900; }
    :where(.summary-moves-list) {
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    :where(.summary-move-card) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 13px;
      padding: 11px 13px;
    }
    :where(.summary-move-main) {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    :where(.summary-move-head) {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    :where(.summary-move-meta) {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      color: #cbd5e1;
      flex-wrap: wrap;
    }
    :where(.summary-move-order) {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    :where(.summary-order-btn) {
      width: 30px;
      height: 26px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.08);
      color: #fff;
      font-weight: 800;
      cursor: pointer;
    }
    :where(.summary-order-btn:hover:not(:disabled)) {
      border-color: #facc15;
      background: rgba(250, 204, 21, 0.18);
    }
    :where(.summary-order-btn:disabled) {
      opacity: 0.35;
      cursor: not-allowed;
    }
    @media (max-width: 600px) {
      :where(.summary-info-grid) { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(style);
}

export class SummaryUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    ensureSummaryStyles();

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden summary-modal';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.creature = null;
    this.state = null;
    this.activeTab = 'info'; // 'info' | 'stats' | 'moves'
    this._popLayer = null;
    this._kb = new KbCursor(() => this.el, '.summary-card button', {
      preferred: () => this.el.querySelector(`#tab-sum-${this.activeTab}`),
    }).trackPointer();
    this._onKey = (e, ctx) => {
      if (!this.isOpen) return;
      if (ctx.is('cancel')) {
        e.preventDefault();
        audio.playSelect?.();
        this.close();
        return;
      }
      if (ctx.is('confirm')) {
        e.preventDefault();
        this._kb.activate();
        return;
      }
      if (ctx.isDirection()) {
        e.preventDefault();
        const cur = this._kb.current();
        const tabMatch = cur?.id?.match(/^tab-sum-(info|stats|moves)$/);
        if (tabMatch && ctx.dx !== 0) {
          // Left/right on the tab row pages through Info / Stats / Moves.
          const order = ['info', 'stats', 'moves'];
          const next = order[(order.indexOf(tabMatch[1]) + ctx.dx + order.length) % order.length];
          audio.playSelect?.();
          this.activeTab = next;
          this._kb.reset();
          this.render();
          return;
        }
        this._kb.move(ctx);
        return;
      }
      if (ctx.code === 'Tab') e.preventDefault();
    };

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });
  }

  open(creature, state = null, tab = null, { allowFieldMoves = false } = {}) {
    if (!creature) return;
    this.creature = creature;
    this.state = state || this.state || {};
    // Field moves ("Use") only when the opener explicitly allows it (party / start-menu path).
    this.allowFieldMoves = Boolean(allowFieldMoves);
    if (tab && ['info', 'stats', 'moves'].includes(tab)) {
      this.activeTab = tab;
    } else if (!['info', 'stats', 'moves'].includes(this.activeTab)) {
      this.activeTab = 'info';
    }
    this.isOpen = true;
    this._popLayer?.();
    this._popLayer = input.pushLayer('summary', this._onKey, { isActive: () => this.isOpen });
    this._kb.reset();
    this.el.classList.remove('hidden');
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _reorderMove(idx, delta) {
    const moves = this.creature?.moves;
    if (!Array.isArray(moves)) return;
    const nextIdx = idx + delta;
    if (idx < 0 || idx >= moves.length || nextIdx < 0 || nextIdx >= moves.length) return;
    const tmp = moves[idx];
    moves[idx] = moves[nextIdx];
    moves[nextIdx] = tmp;
    audio.playSelect?.();
    this.handlers.onReorderMoves?.(this.creature);
    this.handlers.onChange?.(this.creature);
    const hadCursor = Boolean(this._kb.current());
    this.render();
    if (hadCursor) {
      // Keep the cursor on the moved move's arrow so repeated presses keep moving it.
      const sel = delta < 0 ? `[data-move-up="${nextIdx}"]` : `[data-move-down="${nextIdx}"]`;
      const el = this.el.querySelector(sel);
      if (el && !el.disabled) this._kb.focus(el);
    }
  }

  _renderTypePills(c, sp) {
    const primary = sp?.type || c?.type || sp?.types?.[0] || c?.types?.[0] || 'Normal';
    const secondary =
      sp?.type2 ??
      c?.type2 ??
      (Array.isArray(sp?.types) ? sp.types[1] : null) ??
      (Array.isArray(c?.types) ? c.types[1] : null);
    const types = [primary, secondary].filter((t, i, arr) => Boolean(t) && arr.indexOf(t) === i);
    return types
      .map((t) => {
        const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
        return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(t)}</span>`;
      })
      .join('');
  }

  _renderInfoTab(c, sp, nature) {
    const num = sp.number || '???';
    const speciesName = sp.name || c.name || 'Copollamon';
    const speciesTitle = sp.speciesTitle || 'Copollamon';
    const displayName = getDisplayName(c);
    const hasNick = Boolean(c.nickname && c.nickname.trim() && c.nickname.trim() !== speciesName);
    const ot = this.state?.playerName || 'Joe';
    const trainerId = String(this.state?.trainerId ?? 10420).padStart(5, '0');
    const xp = c.xp ?? 0;
    const nextXp = c.nextXp ?? xpForNextLevel(c.level ?? 1);
    const xpPct = nextXp > 0 ? Math.min(100, Math.round((xp / nextXp) * 100)) : 0;
    const xpRemain = Math.max(0, nextXp - xp);

    const natureModText =
      nature.up && nature.down && nature.up !== nature.down
        ? `<span class="summary-nature-up">+10% ${STAT_LABELS[nature.up] || nature.up}</span> / <span class="summary-nature-down">-10% ${STAT_LABELS[nature.down] || nature.down}</span>`
        : '<span class="muted">Neutral (Balanced)</span>';

    return `
      <div class="summary-info-grid">
        <div class="summary-info-box">
          <div class="muted">Joedex Species</div>
          <div><strong>#${escapeHtml(num)} ${escapeHtml(speciesName)}</strong></div>
          <div class="muted" style="font-size:12px">${escapeHtml(speciesTitle)}</div>
        </div>
        <div class="summary-info-box">
          <div class="muted">Nickname &amp; Type</div>
          <div><strong>${escapeHtml(displayName)}</strong>${hasNick ? ` <span class="muted">(${escapeHtml(speciesName)})</span>` : ''}</div>
          <div class="type-row">${this._renderTypePills(c, sp)}</div>
        </div>
        <div class="summary-info-box">
          <div class="muted">Nature</div>
          <div><strong>${escapeHtml(nature.name)}</strong></div>
          <div style="font-size:12px">${natureModText}</div>
        </div>
        <div class="summary-info-box">
          <div class="muted">Original Trainer (OT)</div>
          <div><strong>${escapeHtml(ot)}</strong></div>
          <div class="muted" style="font-size:12px">ID No. <strong>#${escapeHtml(trainerId)}</strong></div>
        </div>
      </div>

      <div class="summary-info-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <strong>Experience Points (Lv.${c.level ?? 1})</strong>
          <span class="muted">${xp} / ${nextXp} XP (${xpRemain} to next Lv.)</span>
        </div>
        <div class="xp-mini-track" style="height:8px;margin-top:4px">
          <div class="xp-mini-fill" style="width:${xpPct}%"></div>
        </div>
      </div>

      ${sp.lore ? `<div class="muted" style="font-size:12.5px;line-height:1.45">${escapeHtml(sp.lore)}</div>` : ''}
    `;
  }

  _renderStatsTab(c, nature) {
    const statRows = [
      { key: 'hp', label: 'HP', value: c.maxHp ?? c.hp ?? 1, display: `${c.hp ?? 0}/${c.maxHp ?? 1}`, color: '#22c55e' },
      { key: 'atk', label: 'ATK', value: c.atk ?? 0, display: String(c.atk ?? 0), color: '#f97316' },
      { key: 'def', label: 'DEF', value: c.def ?? 0, display: String(c.def ?? 0), color: '#eab308' },
      { key: 'spAtk', label: 'Sp.ATK', value: c.spAtk ?? c.atk ?? 0, display: String(c.spAtk ?? c.atk ?? 0), color: '#38bdf8' },
      { key: 'spDef', label: 'Sp.DEF', value: c.spDef ?? c.def ?? 0, display: String(c.spDef ?? c.def ?? 0), color: '#818cf8' },
      { key: 'spd', label: 'SPD', value: c.spd ?? 0, display: String(c.spd ?? 0), color: '#ec4899' },
    ];
    const maxScale = Math.max(160, ...statRows.map((r) => r.value));

    const rowsHtml = statRows
      .map((row) => {
        const isUp = nature.up === row.key;
        const isDown = nature.down === row.key;
        const arrow = isUp
          ? '<span class="summary-nature-up" title="+10% from Nature">▲</span>'
          : isDown
          ? '<span class="summary-nature-down" title="-10% from Nature">▼</span>'
          : '';
        const pct = Math.max(4, Math.min(100, Math.round((row.value / maxScale) * 100)));
        return `
          <div class="summary-stat-row">
            <div class="summary-stat-label">${row.label} ${arrow}</div>
            <div class="summary-stat-val">${row.display}</div>
            <div class="summary-stat-track">
              <div class="summary-stat-fill" style="width:${pct}%;background:${row.color}"></div>
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <div class="summary-stats-list">${rowsHtml}</div>
      <div class="muted" style="font-size:12px">
        Nature: <strong>${escapeHtml(nature.name)}</strong>
        ${
          nature.up && nature.down && nature.up !== nature.down
            ? ` (<span class="summary-nature-up">▲ ${STAT_LABELS[nature.up]} +10%</span>, <span class="summary-nature-down">▼ ${STAT_LABELS[nature.down]} -10%</span>)`
            : ' (No stat modifiers)'
        }
      </div>
    `;
  }

  _renderMovesTab(c) {
    const moves = Array.isArray(c.moves) ? c.moves : [];
    if (moves.length === 0) {
      return '<div class="muted">This Copollamon does not know any moves yet.</div>';
    }
    const cardsHtml = moves
      .map((m, idx) => {
        const tc = TYPE_COLORS[m.type] || TYPE_COLORS.Normal;
        const cat = getMoveCategoryMeta(m);
        const ppCur = m.pp ?? m.maxPp ?? 15;
        const ppMax = m.maxPp ?? ppCur;
        const pwr = m.power ? m.power : '—';
        const acc = m.accuracy ? `${m.accuracy}%` : '—';
        const moveIdKey = String(m.id || '').toLowerCase();
        const moveNameKey = String(m.name || '').toLowerCase();
        const canUseField =
          Boolean(this.handlers?.onUseFieldMove) &&
          this.allowFieldMoves &&
          Array.isArray(this.state?.party) &&
          this.state.party.includes(c) &&
          (c.hp ?? 0) > 0 &&
          (FIELD_MOVES.has(moveIdKey) || FIELD_MOVES.has(moveNameKey));
        return `
          <div class="summary-move-card">
            <div class="summary-move-main">
              <div class="summary-move-head">
                <strong>${escapeHtml(m.name)}</strong>
                <span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(m.type || 'Normal')}</span>
                <span class="move-cat-pill ${cat.key}">${cat.icon} ${cat.label}</span>
              </div>
              <div class="summary-move-meta">
                <span>PWR <b>${pwr}</b></span>
                <span>ACC <b>${acc}</b></span>
                <span>PP <b>${ppCur}/${ppMax}</b></span>
              </div>
              ${m.desc ? `<div class="muted" style="font-size:12px;line-height:1.35">${escapeHtml(m.desc)}</div>` : ''}
            </div>
            ${canUseField ? `<button type="button" class="hud-btn" data-field-move="${idx}">Use</button>` : ''}
            <div class="summary-move-order">
              <button type="button" class="summary-order-btn" data-move-up="${idx}" title="Move up" ${idx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="summary-order-btn" data-move-down="${idx}" title="Move down" ${idx === moves.length - 1 ? 'disabled' : ''}>↓</button>
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <div class="summary-moves-list">${cardsHtml}</div>
      <div class="muted" style="font-size:11.5px">Use ↑ / ↓ to reorder battle move slots.</div>
    `;
  }

  render() {
    if (!this.isOpen || !this.creature) return;
    const c = this.creature;
    const sp = SPECIES[c.speciesId] || {};
    const nature = resolveNature(c);
    const displayName = getDisplayName(c);
    const si = c.status ? STATUS_INFO?.[c.status] : null;
    const hpPct = c.maxHp ? Math.max(0, Math.round((c.hp / c.maxHp) * 100)) : 0;

    let tabBody = '';
    if (this.activeTab === 'stats') {
      tabBody = this._renderStatsTab(c, nature);
    } else if (this.activeTab === 'moves') {
      tabBody = this._renderMovesTab(c);
    } else {
      tabBody = this._renderInfoTab(c, sp, nature);
    }

    this.el.innerHTML = `
      <div class="modal-card summary-card" role="dialog" aria-modal="true" aria-label="Creature Summary">
        <div class="modal-header" style="margin-bottom:0">
          <div>
            <h2>📋 Creature Summary</h2>
            <div class="muted">#${escapeHtml(sp.number || '???')} ${escapeHtml(sp.name || c.name)} • ${escapeHtml(sp.speciesTitle || 'Copollamon')}</div>
          </div>
          <div class="dex-tab-row">
            <button type="button" class="hud-btn ${this.activeTab === 'info' ? 'active' : ''}" id="tab-sum-info">Info</button>
            <button type="button" class="hud-btn ${this.activeTab === 'stats' ? 'active' : ''}" id="tab-sum-stats">Stats</button>
            <button type="button" class="hud-btn ${this.activeTab === 'moves' ? 'active' : ''}" id="tab-sum-moves">Moves</button>
            <button type="button" class="hud-btn close" id="btn-close-summary">[ESC] CLOSE</button>
          </div>
        </div>

        <div class="summary-hero">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <strong style="font-size:18px">${escapeHtml(displayName)}</strong>
            ${this._renderTypePills(c, sp)}
            ${si ? `<span class="status-pill" style="background:${si.color}">${escapeHtml(si.shortCode)}</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <span class="lvl lvl-accent">Lv.${c.level ?? 1}</span>
            <span class="muted">HP ${c.hp ?? 0}/${c.maxHp ?? 0} (${hpPct}%)</span>
            <button type="button" class="hud-btn cry-btn" id="btn-summary-cry" title="Play cry">🔊 Cry</button>
          </div>
        </div>

        ${tabBody}
      </div>
    `;

    this.el.querySelector('#tab-sum-info')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.activeTab = 'info';
      this.render();
    });
    this.el.querySelector('#tab-sum-stats')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.activeTab = 'stats';
      this.render();
    });
    this.el.querySelector('#tab-sum-moves')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.activeTab = 'moves';
      this.render();
    });
    this.el.querySelector('#btn-close-summary')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.close();
    });
    this.el.querySelector('#btn-summary-cry')?.addEventListener('click', () => {
      audio.playCreatureCry?.(c.speciesId);
    });
    this.el.querySelectorAll('[data-move-up]').forEach((btn) => {
      btn.addEventListener('click', () => this._reorderMove(Number(btn.dataset.moveUp), -1));
    });
    this.el.querySelectorAll('[data-move-down]').forEach((btn) => {
      btn.addEventListener('click', () => this._reorderMove(Number(btn.dataset.moveDown), 1));
    });
    this.el.querySelectorAll('[data-field-move]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.fieldMove);
        const move = Array.isArray(c.moves) ? c.moves[idx] : null;
        if (!move) return;
        audio.playSelect?.();
        this.handlers?.onUseFieldMove?.(c, move);
      });
    });
    this._kb.restore();
  }
}
