import { getDisplayName, teachMove } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { audio } from '../engine/audio.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getMoveCategoryMeta(move) {
  const raw = String(move?.category || (move?.power > 0 ? 'physical' : 'status')).toLowerCase();
  if (raw === 'special') return { key: 'special', label: 'Spec', icon: '✨' };
  if (raw === 'status') return { key: 'status', label: 'Stat', icon: '🌀' };
  return { key: 'physical', label: 'Phys', icon: '💥' };
}

export class MoveLearnUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden movelearn-modal';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.creature = null;
    this.move = null;
    this.onComplete = null;
    this.mode = 'replace'; // 'learned' | 'already' | 'replace'
  }

  open({ creature, move, onComplete = null } = {}) {
    if (!creature || !move) {
      onComplete?.(null);
      return;
    }
    const normalizedMove = move.move ? move.move : move;
    this.creature = creature;
    this.move = normalizedMove;
    this.onComplete = onComplete;
    if (!Array.isArray(creature.moves)) creature.moves = [];

    const alreadyKnows = creature.moves.some(
      (m) => (normalizedMove.id && m.id === normalizedMove.id) || (m.name && m.name === normalizedMove.name)
    );
    if (alreadyKnows) {
      this.mode = 'already';
    } else if (creature.moves.length < 4) {
      teachMove(creature, normalizedMove);
      audio.playLevelUp?.() ?? audio.playSelect?.();
      this.mode = 'learned';
    } else {
      this.mode = 'replace';
    }

    this.isOpen = true;
    this.el.classList.remove('hidden');
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _finish(replacedMoveName) {
    if (!this.isOpen) return;
    const cb = this.onComplete;
    this.onComplete = null;
    this.close();
    cb?.(replacedMoveName);
  }

  _renderMoveDetails(m) {
    const tc = TYPE_COLORS[m.type] || TYPE_COLORS.Normal;
    const cat = getMoveCategoryMeta(m);
    const ppCur = m.pp ?? m.maxPp ?? 15;
    const ppMax = m.maxPp ?? ppCur;
    const pwr = m.power ? m.power : '—';
    const acc = m.accuracy ? `${m.accuracy}%` : '—';
    return `
      <div class="movelearn-head-row">
        <strong>${escapeHtml(m.name)}</strong>
        <div class="type-row">
          <span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(m.type || 'Normal')}</span>
          <span class="move-cat-pill ${cat.key}">${cat.icon} ${cat.label}</span>
        </div>
      </div>
      <div class="movelearn-meta-row">
        <span>PWR <b>${pwr}</b></span>
        <span>ACC <b>${acc}</b></span>
        <span>PP <b>${ppCur}/${ppMax}</b></span>
      </div>
      ${m.desc ? `<div class="muted" style="font-size:12px;line-height:1.35">${escapeHtml(m.desc)}</div>` : ''}
    `;
  }

  render() {
    if (!this.isOpen || !this.creature || !this.move) return;
    const c = this.creature;
    const m = this.move;
    const name = getDisplayName(c);

    if (this.mode === 'learned' || this.mode === 'already') {
      const headline =
        this.mode === 'already'
          ? `📖 ${escapeHtml(name)} already knows ${escapeHtml(m.name)}!`
          : `✨ ${escapeHtml(name)} learned ${escapeHtml(m.name)}!`;
      this.el.innerHTML = `
        <div class="modal-card movelearn-card" role="dialog" aria-label="Move Learned">
          <div class="modal-header" style="margin-bottom:0">
            <div>
              <h2>${headline}</h2>
              <div class="muted">Lv.${c.level ?? 1} • ${c.moves.length}/4 moves known</div>
            </div>
          </div>
          <div class="movelearn-new-card">
            ${this._renderMoveDetails(m)}
          </div>
          <button type="button" class="action-btn primary-cta" id="btn-movelearn-ok">Continue</button>
        </div>
      `;
      this.el.querySelector('#btn-movelearn-ok')?.addEventListener('click', () => {
        audio.playSelect?.();
        this._finish(null);
      });
      return;
    }

    const currentMovesHtml = c.moves
      .slice(0, 4)
      .map(
        (cur, idx) => `
          <button type="button" class="movelearn-slot-btn" data-replace-idx="${idx}">
            ${this._renderMoveDetails(cur)}
            <div class="accent-note" style="font-size:11px;margin-top:2px">Click to forget &amp; learn ${escapeHtml(m.name)}</div>
          </button>
        `
      )
      .join('');

    this.el.innerHTML = `
      <div class="modal-card movelearn-card" role="dialog" aria-label="Learn New Move">
        <div class="modal-header" style="margin-bottom:0">
          <div>
            <h2>📖 ${escapeHtml(name)} wants to learn ${escapeHtml(m.name)}!</h2>
            <div class="muted">However, ${escapeHtml(name)} already knows 4 moves. Choose a move to replace, or skip learning ${escapeHtml(m.name)}.</div>
          </div>
        </div>

        <div>
          <div class="starter-section-label">NEW MOVE</div>
          <div class="movelearn-new-card">
            ${this._renderMoveDetails(m)}
          </div>
        </div>

        <div>
          <div class="starter-section-label">CURRENT MOVES (SELECT ONE TO FORGET)</div>
          <div class="movelearn-grid">${currentMovesHtml}</div>
        </div>

        <button type="button" class="action-btn secondary" id="btn-movelearn-skip">Don't learn ${escapeHtml(m.name)}</button>
      </div>
    `;

    this.el.querySelectorAll('[data-replace-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.replaceIdx);
        const replacedName = c.moves[idx]?.name || null;
        teachMove(c, m, idx);
        audio.playLevelUp?.() ?? audio.playSelect?.();
        this._finish(replacedName);
      });
    });

    this.el.querySelector('#btn-movelearn-skip')?.addEventListener('click', () => {
      audio.playSelect?.();
      this._finish(null);
    });
  }
}
