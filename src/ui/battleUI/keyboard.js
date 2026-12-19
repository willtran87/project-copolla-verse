/**
 * BattleUI: keyboard / gamepad cursor over the command, move, bag and switch menus.
 * Methods are installed on BattleUI.prototype by ../battleUI.js (`this` is the BattleUI).
 */
import { audio } from '../../engine/audio.js';
import { setCursorAria, announceCursor } from '../kbCursor.js';

export const keyboardMethods = {
  // ---------------------------------------------------------------------------
  // Keyboard navigation
  // ---------------------------------------------------------------------------

  /** Which interactive screen is up, or null while text/animations play (advance-only). */
  _kbScreen() {
    const s = this.lastState;
    if (!s || this.el.classList.contains('hidden')) return null;
    if (s.shiftPrompt) return this.shiftPicking ? 'shiftPick' : 'shiftPrompt';
    if (s.busy) return null;
    if (this.subMenu === 'fight') return 'fight';
    if (this.subMenu === 'switch') return 'switch';
    if (this.subMenu === 'bag') return this.bagTab === 'medicine' && this.pendingMedicineId ? 'medTarget' : 'bag';
    return 'root';
  },

  /** Buttons the cursor can visit on a screen, in a stable order. */
  _kbFocusables(screen) {
    const q = (sel) => this.el.querySelector(sel);
    const qa = (sel) => [...this.el.querySelectorAll(sel)];
    let list = [];
    switch (screen) {
      case 'root':
        list = [q('#btn-battle-fight'), q('#btn-battle-switch'), q('#btn-battle-bag'), q('#btn-battle-run')];
        break;
      case 'fight':
        list = [...qa('.move-btn[data-move]'), q('#btn-battle-struggle'), q('#btn-battle-back')];
        break;
      case 'switch':
        list = [...qa('.switch-btn[data-switch]'), q('#btn-battle-back')];
        break;
      case 'bag':
        list = [q('#tab-battle-balls'), q('#tab-battle-meds'), ...qa('[data-battle-item]'), q('#btn-battle-back')];
        break;
      case 'medTarget':
        list = [...qa('[data-med-target]'), q('#btn-cancel-med-target')];
        break;
      case 'shiftPrompt':
        list = [q('#btn-shift-switch'), q('#btn-shift-keep')];
        break;
      case 'shiftPick':
        list = [...qa('[data-shift-pick]'), q('#btn-shift-back'), q('#btn-shift-keep')];
        break;
      default:
        list = [];
    }
    return list.filter(Boolean);
  },

  _kbDefaultIdx(screen, items) {
    if (screen === 'root' || screen === 'shiftPrompt') return 0; // FIGHT / SWITCH
    if (screen === 'fight') {
      const i = items.findIndex((b) => Number(b.dataset?.move) === this.focusedMoveIdx);
      return i >= 0 ? i : 0;
    }
    const isEntry = (b) =>
      b.matches?.('[data-switch], [data-shift-pick], [data-med-target], [data-battle-item]') && !b.disabled;
    const firstEnabledEntry = items.findIndex(isEntry);
    if (firstEnabledEntry >= 0) return firstEnabledEntry;
    const firstEnabled = items.findIndex((b) => !b.disabled);
    return firstEnabled >= 0 ? firstEnabled : 0;
  },

  /** Re-apply the visible cursor after any (re)render. */
  _applyKbFocus() {
    const screen = this._kbScreen();
    this.el.querySelectorAll('.kb-focus').forEach((b) => {
      b.classList.remove('kb-focus');
      setCursorAria(b, false);
    });
    this.el.classList.toggle('kb-nav', Boolean(screen));
    if (!screen) return;
    const items = this._kbFocusables(screen);
    if (!items.length) return;
    if (screen !== this._kb.screen) {
      this._kb.screen = screen;
      this._kb.idx = this._kbDefaultIdx(screen, items);
    }
    this._kb.idx = Math.max(0, Math.min(items.length - 1, this._kb.idx));
    const btn = items[this._kb.idx];
    btn.classList.add('kb-focus');
    setCursorAria(btn, true);
    announceCursor(this.el, btn);
    if (screen === 'fight' && btn.dataset?.move != null) {
      const moveIdx = Number(btn.dataset.move);
      if (moveIdx !== this.focusedMoveIdx) this._setFocusedMove(moveIdx);
    }
  },

  /** Focus a move: highlight it and show its type / power / accuracy / PP in the detail pane. */
  _setFocusedMove(idx) {
    const curState = this.lastState;
    const curMoves = Array.isArray(curState?.player?.moves) ? curState.player.moves : [];
    const curOpp = curState?.opponent || curState?.wild;
    this.focusedMoveIdx = idx;
    this.el.querySelectorAll('.move-btn').forEach((b) => b.classList.toggle('is-focused', Number(b.dataset.move) === idx));
    const detailBox = this.el.querySelector('#pkred-move-detail');
    if (detailBox && curMoves[idx] && curOpp) {
      const nextHtml = this._renderMoveDetailHtml(curMoves[idx], curOpp);
      this._patchCache.moveDetailHtml = nextHtml;
      detailBox.innerHTML = nextHtml;
    }
  },

  /**
   * Pick the next button in a direction by on-screen geometry (works for the 2x2 move grid,
   * 3-column party/item grids, tab rows and side buttons alike). Falls back to list order when
   * there is no layout (e.g. hidden or non-rendering environments).
   */
  _kbPickNeighbor(items, idx, dx, dy) {
    const n = items.length;
    const rects = items.map((b) => b.getBoundingClientRect?.());
    const cur = rects[idx];
    const hasLayout = cur && (cur.width > 0 || cur.height > 0);
    if (!hasLayout) {
      const step = dx || dy;
      return (idx + step + n) % n;
    }
    const cx = cur.left + cur.width / 2;
    const cy = cur.top + cur.height / 2;
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < n; i++) {
      if (i === idx) continue;
      const r = rects[i];
      if (!r || (r.width <= 0 && r.height <= 0)) continue;
      const ox = r.left + r.width / 2 - cx;
      const oy = r.top + r.height / 2 - cy;
      const primary = dx ? ox * dx : oy * dy;
      if (primary <= 4) continue;
      const secondary = Math.abs(dx ? oy : ox);
      const score = primary + secondary * 2;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    return best;
  },

  _kbMove(dx, dy) {
    const screen = this._kbScreen();
    if (!screen) return;
    if (screen !== this._kb.screen) this._applyKbFocus();
    const items = this._kbFocusables(screen);
    if (!items.length) return;
    const idx = Math.max(0, Math.min(items.length - 1, this._kb.idx));
    let next;
    if (screen === 'root') {
      // Fixed 2x2: FIGHT | JOE-TEAM / ITEM | RUN. The cursor may rest on a disabled command.
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const nc = Math.max(0, Math.min(1, col + dx));
      const nr = Math.max(0, Math.min(1, row + dy));
      next = Math.min(items.length - 1, nr * 2 + nc);
    } else {
      next = this._kbPickNeighbor(items, idx, dx, dy);
    }
    if (next < 0 || next === idx) return;
    this._kb.idx = next;
    audio.playSelect?.();
    this._applyKbFocus();
  },

  _kbConfirm() {
    const screen = this._kbScreen();
    if (!screen) return;
    if (screen !== this._kb.screen) this._applyKbFocus();
    const items = this._kbFocusables(screen);
    const btn = items[this._kb.idx];
    if (!btn || btn.disabled) return;
    btn.click();
  },

  _kbCancel() {
    const screen = this._kbScreen();
    if (!screen || screen === 'root') return;
    if (screen === 'shiftPrompt') {
      // "No" — keep fighting.
      this.el.querySelector('#btn-shift-keep')?.click();
      return;
    }
    if (screen === 'shiftPick') {
      // A forced replacement after a faint can't be backed out of.
      if (this.lastState?.shiftPrompt?.forced) return;
      this.el.querySelector('#btn-shift-back')?.click();
      return;
    }
    audio.playSelect();
    if (screen === 'medTarget') {
      this.pendingMedicineId = null;
    } else {
      this.subMenu = 'root';
      this.pendingMedicineId = null;
    }
    this.render(this.lastState, this.lastParty, this.lastBag);
  },

  _handleKey(e, ctx) {
    if (ctx.type !== 'keydown' || this.el.classList.contains('hidden')) return;
    const s = this.lastState;

    // Text / animation playing: confirm advances, everything else is swallowed.
    if (s?.busy && !s?.shiftPrompt) {
      if (ctx.is('confirm')) {
        e.preventDefault();
        if (!ctx.repeat) this._handleAdvanceInput();
      } else if (ctx.isDirection() || ctx.code === 'Tab' || ctx.code === 'Space') {
        e.preventDefault();
      }
      return;
    }

    if (ctx.isDirection()) {
      e.preventDefault();
      this._kbMove(ctx.dx, ctx.dy);
    } else if (ctx.is('confirm')) {
      e.preventDefault();
      if (!ctx.repeat) this._kbConfirm();
    } else if (ctx.is('cancel')) {
      e.preventDefault();
      this._kbCancel();
    } else if (ctx.code === 'Tab') {
      e.preventDefault();
    }
  },

  /** Read-only snapshot of the keyboard cursor (tests / diagnostics). */
  getKeyboardFocus() {
    const screen = this._kbScreen();
    if (!screen) return { menu: null, index: -1, id: null };
    const items = this._kbFocusables(screen);
    const btn = items[this._kb.idx] || null;
    const id =
      btn?.id ||
      (btn?.dataset?.move != null ? `move:${btn.dataset.move}` : null) ||
      (btn?.dataset?.battleItem ? `item:${btn.dataset.battleItem}` : null) ||
      (btn?.dataset?.switch != null ? `switch:${btn.dataset.switch}` : null) ||
      (btn?.dataset?.shiftPick != null ? `shift:${btn.dataset.shiftPick}` : null) ||
      (btn?.dataset?.medTarget != null ? `med:${btn.dataset.medTarget}` : null);
    return { menu: screen, index: this._kb.screen === screen ? this._kb.idx : -1, id };
  },
};
