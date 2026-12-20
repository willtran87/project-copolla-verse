import { getDisplayName, teachMove } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const HM_MOVE_NAMES = new Set(['cut', 'fly', 'surf', 'strength', 'flash']);

function isHmMove(move) {
  if (!move) return false;
  if (move.isHm) return true;
  const normId = String(move.id || '')
    .toLowerCase()
    .trim()
    .replace(/^(?:hm\d+_|tm_)/, '');
  const normName = String(move.name || '')
    .toLowerCase()
    .trim();
  return HM_MOVE_NAMES.has(normId) || HM_MOVE_NAMES.has(normName);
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
    this.onMoveTaught = null;
    this.mode = 'replace'; // 'learned' | 'already' | 'replace' | 'forgetting'
    this._timers = [];
    this._seqId = 0;
    this._canConfirm = true;
    this._replacedName = null;
    this._forgetStage = 0;

    this._replaceCursor = 0;
    this._openedAt = 0;

    // Keys arrive through the input router: layer pushed in open(), popped in close().
    this._popLayer = null;
    this._onKeyDown = (e, ctx) => {
      if (!this.isOpen) return;
      const isConfirm = ctx.is('confirm');
      const isUp = ctx.isAny('up', 'left');
      const isDown = ctx.isAny('down', 'right');
      const isEsc = ctx.is('cancel');
      if (
        ctx.code === 'Tab' ||
        ctx.code === 'Backspace' ||
        ctx.isAny('menu', 'bag', 'dex', 'bike')
      ) {
        e.preventDefault();
      }
      if (!isConfirm && !isUp && !isDown && !isEsc) return;
      e.preventDefault();
      if (ctx.repeat && !(isUp || isDown)) return;
      // Ignore the keypress that opened this overlay (or one landing in the same instant).
      if (performance.now() - this._openedAt < 250) return;

      if (this.mode === 'replace') {
        if (isUp || isDown) {
          this._moveReplaceCursor(isDown ? 1 : -1);
        } else if (isEsc) {
          audio.playSelect?.();
          this._finish(null);
        } else if (isConfirm) {
          if (this._replaceCursor >= this._replaceSlotCount()) {
            audio.playSelect?.();
            this._finish(null);
          } else {
            this._replaceAt(this._replaceCursor);
          }
        }
        return;
      }

      if (!this._canConfirm) return;
      if (isConfirm || isEsc) {
        audio.playSelect?.();
        const replaced = this.mode === 'forgetting' ? this._replacedName : null;
        this._finish(replaced);
      }
    };
  }

  _clearTimers() {
    while (this._timers.length > 0) {
      clearTimeout(this._timers.pop());
    }
    this._seqId += 1;
  }

  _schedule(seq, delayMs, fn) {
    const id = setTimeout(() => {
      if (!this.isOpen || this._seqId !== seq) return;
      fn();
    }, delayMs);
    this._timers.push(id);
  }

  open({ creature, move, onMoveTaught = null, onComplete = null } = {}) {
    if (!creature || !move) {
      onComplete?.(null);
      return;
    }
    this._clearTimers();
    try {
      if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    } catch {
      // Ignore focus blur errors
    }
    const normalizedMove = move.move ? move.move : move;
    this.creature = creature;
    this.move = normalizedMove;
    this.onMoveTaught = typeof onMoveTaught === 'function' ? onMoveTaught : null;
    this.onComplete = onComplete;
    this._replacedName = null;
    this._forgetStage = 0;
    this._canConfirm = true;
    if (!Array.isArray(creature.moves)) creature.moves = [];

    const seq = this._seqId;
    const alreadyKnows = creature.moves.some(
      (m) => (normalizedMove.id && m.id === normalizedMove.id) || (m.name && m.name === normalizedMove.name)
    );
    if (alreadyKnows) {
      this.mode = 'already';
    } else if (creature.moves.length < 4) {
      const taught = teachMove(creature, normalizedMove);
      if (taught?.learned) {
        this.onMoveTaught?.({ creature, move: normalizedMove, replacedMoveName: null });
      }
      audio.playLevelUp?.() ?? audio.playSelect?.();
      this.mode = 'learned';
      this._canConfirm = false;
      this._schedule(seq, 650, () => {
        this._canConfirm = true;
        const okBtn = this.el.querySelector('#btn-movelearn-ok');
        if (okBtn) okBtn.disabled = false;
      });
    } else {
      this.mode = 'replace';
      const firstFree = creature.moves.slice(0, 4).findIndex((cur) => !isHmMove(cur));
      this._replaceCursor = firstFree >= 0 ? firstFree : Math.min(4, creature.moves.length);
    }

    this._openedAt = performance.now();
    this.isOpen = true;
    this.el.classList.remove('hidden');
    this._popLayer?.();
    this._popLayer = input.pushLayer('moveLearn', this._onKeyDown, { isActive: () => this.isOpen });
    this.render();
  }

  close() {
    this._clearTimers();
    this._popLayer?.();
    this._popLayer = null;
    this.onMoveTaught = null;
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _replaceSlotCount() {
    return Math.min(4, Array.isArray(this.creature?.moves) ? this.creature.moves.length : 0);
  }

  // Cursor positions: 0..slotCount-1 = move slots (HM slots skipped), slotCount = "Don't learn".
  _moveReplaceCursor(delta) {
    const slots = this._replaceSlotCount();
    const total = slots + 1;
    let next = this._replaceCursor;
    for (let i = 0; i < total; i++) {
      next = (next + delta + total) % total;
      if (next >= slots || !isHmMove(this.creature.moves[next])) break;
    }
    if (next === this._replaceCursor) return;
    this._replaceCursor = next;
    audio.playSelect?.();
    this._syncReplaceCursor();
  }

  _syncReplaceCursor() {
    if (this.mode !== 'replace') return;
    const slots = this._replaceSlotCount();
    const buttons = [
      ...this.el.querySelectorAll('[data-replace-idx]'),
      this.el.querySelector('#btn-movelearn-skip'),
    ];
    buttons.forEach((btn, i) => {
      if (!btn) return;
      const selected = i === Math.min(this._replaceCursor, slots);
      btn.classList.toggle('is-kb-selected', selected);
      btn.style.outline = selected ? '3px solid #facc15' : '';
      btn.style.outlineOffset = selected ? '2px' : '';
      if (selected) btn.scrollIntoView?.({ block: 'nearest' });
    });
  }

  _replaceAt(idx) {
    if (this.mode !== 'replace' || !this.isOpen) return;
    const c = this.creature;
    const m = this.move;
    if (!c || !m || !Array.isArray(c.moves) || idx < 0 || idx >= c.moves.length) return;
    if (isHmMove(c.moves[idx])) return;
    const replacedName = c.moves[idx]?.name || null;
    const taught = teachMove(c, m, idx);
    if (taught?.learned) {
      this.onMoveTaught?.({ creature: c, move: m, replacedMoveName: replacedName });
    }
    this._clearTimers();
    const seq = this._seqId;
    this._replacedName = replacedName;
    this.mode = 'forgetting';
    this._canConfirm = false;
    this._forgetStage = 1;
    audio.playSelect?.();
    this.render();
    this._schedule(seq, 580, () => {
      this._forgetStage = 2;
      audio.playSelect?.();
      this.render();
    });
    this._schedule(seq, 1220, () => {
      this._forgetStage = 3;
      audio.playBallPoof?.();
      this.render();
    });
    this._schedule(seq, 1870, () => {
      this._forgetStage = 4;
      audio.playLevelUp?.() ?? audio.playSelect?.();
      this.render();
    });
    this._schedule(seq, 2470, () => {
      this._canConfirm = true;
      const okBtn = this.el.querySelector('#btn-movelearn-ok');
      if (okBtn) okBtn.disabled = false;
    });
  }

  _finish(replacedMoveName) {
    if (!this.isOpen) return;
    const cb = this.onComplete;
    this.onComplete = null;
    this.close();
    cb?.(replacedMoveName);
  }

  _renderMoveDetails(m) {
    const move = m && typeof m === 'object' ? m : {};
    const tc = TYPE_COLORS[move.type] || TYPE_COLORS.Normal;
    const cat = getMoveCategoryMeta(move);
    const ppCur = move.pp ?? move.maxPp ?? 15;
    const ppMax = move.maxPp ?? ppCur;
    const pwr = move.power ? move.power : '—';
    const acc = move.accuracy ? `${move.accuracy}%` : '—';
    return `
      <div class="movelearn-head-row">
        <strong>${escapeHtml(move.name || 'Move')}</strong>
        <div class="type-row">
          <span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(move.type || 'Normal')}</span>
          <span class="move-cat-pill ${cat.key}">${cat.icon} ${cat.label}</span>
        </div>
      </div>
      <div class="movelearn-meta-row">
        <span>PWR <b>${pwr}</b></span>
        <span>ACC <b>${acc}</b></span>
        <span>PP <b>${ppCur}/${ppMax}</b></span>
      </div>
      ${move.desc ? `<div class="muted" style="font-size:12px;line-height:1.35">${escapeHtml(move.desc)}</div>` : ''}
    `;
  }

  render() {
    if (!this.isOpen || !this.creature || !this.move) return;
    const c = this.creature;
    const m = this.move;
    const name = getDisplayName(c);

    if (this.mode === 'forgetting') {
      const oldName = this._replacedName || 'old move';
      let headline = '1, ...';
      let subline = `${escapeHtml(name)} is focusing hard...`;
      if (this._forgetStage === 2) {
        headline = '1, 2, and ...';
        subline = `${escapeHtml(name)} is forgetting ${escapeHtml(oldName)}...`;
      } else if (this._forgetStage === 3) {
        headline = '1, 2, and ... Poof!';
        subline = `${escapeHtml(oldName)} vanished!`;
      } else if (this._forgetStage >= 4) {
        headline = `${escapeHtml(name)} forgot ${escapeHtml(oldName)}!`;
        subline = `And... ${escapeHtml(name)} learned ${escapeHtml(m.name)}!`;
      }
      this.el.innerHTML = `
        <div class="modal-card movelearn-card" role="dialog" aria-modal="true" aria-label="Forgetting Move">
          <div class="modal-header" style="margin-bottom:0">
            <div>
              <h2>${headline}</h2>
              <div class="muted">${subline}</div>
            </div>
          </div>
          <div class="movelearn-new-card">
            ${this._renderMoveDetails(m)}
          </div>
          <button type="button" class="action-btn primary-cta" id="btn-movelearn-ok" ${this._canConfirm ? '' : 'disabled'}>Continue</button>
        </div>
      `;
      this.el.querySelector('#btn-movelearn-ok')?.addEventListener('click', () => {
        if (!this._canConfirm) return;
        audio.playSelect?.();
        this._finish(this._replacedName);
      });
      return;
    }

    if (this.mode === 'learned' || this.mode === 'already') {
      const headline =
        this.mode === 'already'
          ? `📖 ${escapeHtml(name)} already knows ${escapeHtml(m.name)}!`
          : `✨ ${escapeHtml(name)} learned ${escapeHtml(m.name)}!`;
      this.el.innerHTML = `
        <div class="modal-card movelearn-card" role="dialog" aria-modal="true" aria-label="Move Learned">
          <div class="modal-header" style="margin-bottom:0">
            <div>
              <h2>${headline}</h2>
              <div class="muted">Lv.${c.level ?? 1} • ${c.moves.length}/4 moves known</div>
            </div>
          </div>
          <div class="movelearn-new-card">
            ${this._renderMoveDetails(m)}
          </div>
          <button type="button" class="action-btn primary-cta" id="btn-movelearn-ok" ${this._canConfirm ? '' : 'disabled'}>Continue</button>
        </div>
      `;
      this.el.querySelector('#btn-movelearn-ok')?.addEventListener('click', () => {
        if (!this._canConfirm) return;
        audio.playSelect?.();
        this._finish(null);
      });
      return;
    }

    const currentMovesHtml = c.moves
      .slice(0, 4)
      .map((cur, idx) => {
        const locked = isHmMove(cur);
        return `
          <button type="button" class="movelearn-slot-btn${locked ? ' is-hm-locked' : ''}" data-replace-idx="${idx}" ${locked ? 'disabled' : ''}>
            ${this._renderMoveDetails(cur)}
            <div class="accent-note" style="font-size:11px;margin-top:2px">${locked ? 'HM technique — cannot be forgotten!' : `Click to forget &amp; learn ${escapeHtml(m.name)}`}</div>
          </button>
        `;
      })
      .join('');

    this.el.innerHTML = `
      <div class="modal-card movelearn-card" role="dialog" aria-modal="true" aria-label="Learn New Move">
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
        this._replaceAt(Number(btn.dataset.replaceIdx));
      });
    });

    this.el.querySelector('#btn-movelearn-skip')?.addEventListener('click', () => {
      audio.playSelect?.();
      this._finish(null);
    });
    this._syncReplaceCursor();
  }
}
