import { audio } from '../engine/audio.js';
import { input, ACTIONS, ACTION_LABELS, formatKeyCode } from '../engine/input.js';

const DEFAULT_OPTIONS = {
  textSpeed: 'mid',
  battleAnims: true,
  battleStyle: 'shift',
  graphics: 'high',
  musicVol: 0.7,
  sfxVol: 0.85,
};

const OPTION_ROWS = [
  { key: 'textSpeed', type: 'seg', values: ['slow', 'mid', 'fast'], title: 'TEXT SPEED' },
  { key: 'battleAnims', type: 'seg', values: [true, false], title: 'BATTLE ANIMS' },
  { key: 'battleStyle', type: 'seg', values: ['shift', 'set'], title: 'BATTLE STYLE' },
  { key: 'graphics', type: 'seg', values: ['high', 'balanced'], title: 'GRAPHICS' },
  { key: 'musicVol', type: 'slider', title: 'MUSIC VOL' },
  { key: 'sfxVol', type: 'slider', title: 'SFX VOL' },
];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Give `action` a new primary key. If another action already uses that key, it takes over the
 * replaced key instead (a swap), so no action is left unbound and no key does two things —
 * except Escape, which is deliberately shared by cancel and menu.
 */
export function rebindPrimary(bindings, action, code) {
  const next = {};
  for (const a of ACTIONS) next[a] = [...(bindings[a] || [])];
  const list = next[action] || [];
  const oldPrimary = list[0] || null;
  if (oldPrimary === code) return next;
  next[action] = [code, ...list.slice(1).filter((c) => c !== code)];
  for (const a of ACTIONS) {
    if (a === action || !next[a].includes(code)) continue;
    if (code === 'Escape' && ((action === 'cancel' && a === 'menu') || (action === 'menu' && a === 'cancel'))) continue;
    let replaced = next[a].map((c) => (c === code ? oldPrimary : c)).filter(Boolean);
    replaced = [...new Set(replaced)];
    next[a] = replaced.length ? replaced : oldPrimary ? [oldPrimary] : [];
  }
  return next;
}

export class OptionsUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden options-modal';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.options = { ...DEFAULT_OPTIONS };
    this.focusRowIdx = 0;
    /** Action currently waiting for a key press (rebinding), or null. */
    this.capturingAction = null;
    this._cancelCapture = null;
    this._popLayer = null;

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });

    // Keys arrive through the input router (layer pushed in open(), popped in close()).
    this._onKeyDown = (e, ctx) => {
      if (!this.isOpen || this.capturingAction) return;
      const rows = this._rows();
      const count = rows.length;
      if (ctx.is('cancel')) {
        e.preventDefault();
        audio.playSelect?.();
        this.close();
      } else if (ctx.is('down')) {
        e.preventDefault();
        this.focusRowIdx = (this.focusRowIdx + 1) % count;
        this._syncFocusedRow();
        audio.playSelect?.();
      } else if (ctx.is('up')) {
        e.preventDefault();
        this.focusRowIdx = (this.focusRowIdx + count - 1) % count;
        this._syncFocusedRow();
        audio.playSelect?.();
      } else if (ctx.is('left') || ctx.is('right')) {
        e.preventDefault();
        const row = rows[this.focusRowIdx];
        if (row?.kind === 'opt') this._stepRowOption(row.idx, ctx.is('right') ? 1 : -1);
      } else if (ctx.is('confirm')) {
        e.preventDefault();
        this._activateRow(rows[this.focusRowIdx]);
      } else if (ctx.code === 'Tab') {
        e.preventDefault();
      }
    };
  }

  open(options = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...(options || {}), keyBindings: input.getBindings() };
    this.isOpen = true;
    this.focusRowIdx = 0;
    this.capturingAction = null;
    this.el.classList.remove('hidden');
    this._popLayer?.();
    this._popLayer = input.pushLayer('options', this._onKeyDown, { isActive: () => this.isOpen });
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this._stopCapture();
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  /** Every keyboard-focusable row, top to bottom. */
  _rows() {
    const rows = OPTION_ROWS.map((_, idx) => ({ kind: 'opt', idx }));
    for (const action of ACTIONS) rows.push({ kind: 'bind', action });
    rows.push({ kind: 'resetBinds' }, { kind: 'resetAll' }, { kind: 'done' });
    return rows;
  }

  _activateRow(row) {
    if (!row) return;
    if (row.kind === 'opt') {
      const def = OPTION_ROWS[row.idx];
      if (def?.type === 'seg') this._stepRowOption(row.idx, 1);
    } else if (row.kind === 'bind') {
      this._startCapture(row.action);
    } else if (row.kind === 'resetBinds') {
      this._resetBindings();
    } else if (row.kind === 'resetAll') {
      this._resetOptions();
    } else if (row.kind === 'done') {
      audio.playSelect?.();
      this.close();
    }
  }

  _startCapture(action) {
    this._stopCapture();
    this.capturingAction = action;
    audio.playSelect?.();
    const onCaptured = (code, e) => {
      // Auto-repeat of the key that started the capture, or a browser-reserved key: keep waiting.
      if (e?.repeat || /^(F5|F11|F12|Meta)/.test(code)) {
        if (this.capturingAction === action) this._cancelCapture = input.captureNextKey(onCaptured);
        return;
      }
      this._cancelCapture = null;
      this.capturingAction = null;
      if (code !== 'Escape' && this.isOpen) {
        const next = rebindPrimary(input.getBindings(), action, code);
        this._applyBindings(next);
      } else {
        audio.playSelect?.();
        this.render();
      }
    };
    this._cancelCapture = input.captureNextKey(onCaptured);
    this.render();
  }

  _stopCapture() {
    this._cancelCapture?.();
    this._cancelCapture = null;
    this.capturingAction = null;
  }

  _applyBindings(map) {
    input.setBindings(map);
    this.options.keyBindings = input.getBindings();
    audio.playSelect?.();
    this.handlers.onChange?.({ ...this.options });
    this.render();
  }

  _resetBindings() {
    this._stopCapture();
    this._applyBindings(null);
  }

  _resetOptions() {
    this.options = { ...DEFAULT_OPTIONS, keyBindings: input.getBindings() };
    audio.playSelect?.();
    this.handlers.onChange?.({ ...this.options });
    this.render();
  }

  _syncFocusedRow() {
    this.el.querySelectorAll('[data-opt-row]').forEach((rowEl) => {
      const idx = Number(rowEl.dataset.optRow);
      const focused = idx === this.focusRowIdx;
      rowEl.classList.toggle('focused', focused);
      rowEl.classList.toggle('kb-focus', focused);
      const strongEl = rowEl.querySelector('.option-label strong');
      const title = rowEl.dataset.title;
      if (strongEl && title) strongEl.textContent = focused ? `▶ ${title}` : title;
      if (focused) rowEl.scrollIntoView?.({ block: 'nearest' });
    });
  }

  _stepRowOption(rowIdx, dir) {
    const row = OPTION_ROWS[rowIdx];
    if (!row) return;
    if (row.type === 'seg') {
      const curIdx = Math.max(0, row.values.indexOf(this.options[row.key]));
      const nextIdx = (curIdx + dir + row.values.length) % row.values.length;
      this._updateOption(row.key, row.values[nextIdx], true);
    } else if (row.type === 'slider') {
      const curPct = Math.round((this.options[row.key] ?? 0.7) * 100);
      const nextPct = Math.max(0, Math.min(100, curPct + dir * 5));
      this._updateOption(row.key, nextPct / 100, true);
    }
  }

  _updateOption(key, value, playSound = true) {
    this.options[key] = value;
    if (playSound) audio.playSelect?.();
    this.handlers.onChange?.({ ...this.options });
    this.render();
  }

  _segButtons(key, choices) {
    return choices
      .map(({ value, label }) => {
        const active = this.options[key] === value;
        return `
          <button
            type="button"
            class="option-seg-btn ${active ? 'active' : ''}"
            data-opt-key="${key}"
            data-opt-val="${String(value)}"
          >${active ? '▶ ' : ''}${label}</button>
        `;
      })
      .join('');
  }

  _optRow(idx, subtitle, controlHtml) {
    const title = OPTION_ROWS[idx].title;
    const focused = this.focusRowIdx === idx;
    return `
      <div class="option-row ${focused ? 'focused kb-focus' : ''}" data-opt-row="${idx}" data-title="${title}">
        <div class="option-label">
          <strong>${focused ? `▶ ${title}` : title}</strong>
          <span class="muted">${subtitle}</span>
        </div>
        ${controlHtml}
      </div>
    `;
  }

  render() {
    if (!this.isOpen) return;
    const o = this.options;
    const musicPct = Math.round((o.musicVol ?? 0.7) * 100);
    const sfxPct = Math.round((o.sfxVol ?? 0.85) * 100);
    const rows = this._rows();
    const rowIdxOf = (pred) => rows.findIndex(pred);
    const bindings = input.getBindings();
    const focusCls = (idx) => (this.focusRowIdx === idx ? 'focused kb-focus' : '');

    const bindRowsHtml = ACTIONS.map((action) => {
      const idx = rowIdxOf((r) => r.kind === 'bind' && r.action === action);
      const capturing = this.capturingAction === action;
      const keys = (bindings[action] || []).map(formatKeyCode);
      const label = ACTION_LABELS[action] || action;
      const keysHtml = capturing
        ? '<span class="option-bind-capture">Press a key&hellip; (Esc cancels)</span>'
        : keys.map((k, i) => `<kbd class="option-key ${i === 0 ? 'primary' : ''}">${escapeHtml(k)}</kbd>`).join('');
      return `
        <div class="option-row option-bind-row ${focusCls(idx)} ${capturing ? 'capturing' : ''}" data-opt-row="${idx}" data-bind-action="${action}" data-title="${escapeHtml(label.toUpperCase())}">
          <div class="option-label"><strong>${this.focusRowIdx === idx ? '▶ ' : ''}${escapeHtml(label.toUpperCase())}</strong></div>
          <div class="option-bind-keys">${keysHtml}</div>
        </div>
      `;
    }).join('');

    const resetBindsIdx = rowIdxOf((r) => r.kind === 'resetBinds');
    const resetAllIdx = rowIdxOf((r) => r.kind === 'resetAll');
    const doneIdx = rowIdxOf((r) => r.kind === 'done');
    const confirmKey = input.describeAction('confirm', 1);
    const cancelKey = input.describeAction('cancel', 1);

    this.el.innerHTML = `
      <div class="modal-card options-card" role="dialog" aria-label="Game Options">
        <div class="modal-header">
          <div>
            <h2>⚙️ OPTION</h2>
            <div class="muted">Text speed, battle rules, graphics, sound and controls.</div>
          </div>
          <button type="button" class="hud-btn close" id="btn-close-options">[${escapeHtml(cancelKey.toUpperCase())}] CLOSE</button>
        </div>

        <div class="options-grid">
          ${this._optRow(
            0,
            'Dialogue reveal &amp; battle pace',
            `<div class="option-seg-group">${this._segButtons('textSpeed', [
              { value: 'slow', label: 'SLOW' },
              { value: 'mid', label: 'MID' },
              { value: 'fast', label: 'FAST' },
            ])}</div>`
          )}
          ${this._optRow(
            1,
            'VFX bursts &amp; attack animations',
            `<div class="option-seg-group">${this._segButtons('battleAnims', [
              { value: true, label: 'ON' },
              { value: false, label: 'OFF' },
            ])}</div>`
          )}
          ${this._optRow(
            2,
            'Shift allows free switch between trainer foes',
            `<div class="option-seg-group">${this._segButtons('battleStyle', [
              { value: 'shift', label: 'SHIFT' },
              { value: 'set', label: 'SET' },
            ])}</div>`
          )}
          ${this._optRow(
            3,
            'Resolution scaling &amp; distant detail',
            `<div class="option-seg-group">${this._segButtons('graphics', [
              { value: 'high', label: 'HIGH' },
              { value: 'balanced', label: 'BALANCED' },
            ])}</div>`
          )}
          ${this._optRow(
            4,
            'Overworld, battle &amp; title synth BGM',
            `<div class="option-slider-wrap">
              <input type="range" id="opt-music-vol" min="0" max="100" value="${musicPct}" tabindex="-1" />
              <span class="option-vol-val" id="opt-music-val">${musicPct}%</span>
            </div>`
          )}
          ${this._optRow(
            5,
            'Menu blips, cries, hits &amp; chimes',
            `<div class="option-slider-wrap">
              <input type="range" id="opt-sfx-vol" min="0" max="100" value="${sfxPct}" tabindex="-1" />
              <span class="option-vol-val" id="opt-sfx-val">${sfxPct}%</span>
            </div>`
          )}
        </div>

        <div class="options-section-title">CONTROLS <span class="muted">(gamepad: A confirm · B cancel · START menu · SELECT bag · Y dex · X run)</span></div>
        <div class="options-grid options-bind-grid">
          ${bindRowsHtml}
          <div class="option-row option-bind-row option-bind-reset ${focusCls(resetBindsIdx)}" data-opt-row="${resetBindsIdx}" data-title="RESET CONTROLS">
            <div class="option-label"><strong>${this.focusRowIdx === resetBindsIdx ? '▶ ' : ''}RESET CONTROLS</strong></div>
            <button type="button" class="option-seg-btn" id="btn-reset-bindings">DEFAULT KEYS</button>
          </div>
        </div>

        <div class="options-footer">
          <button type="button" class="action-btn secondary ${focusCls(resetAllIdx)}" id="btn-reset-options" data-opt-row="${resetAllIdx}">RESET DEFAULTS</button>
          <button type="button" class="action-btn primary-cta-inline ${focusCls(doneIdx)}" id="btn-done-options" data-opt-row="${doneIdx}">SAVE &amp; CLOSE</button>
        </div>
        <div class="options-hint">UP/DOWN SELECT · LEFT/RIGHT ADJUST · ${escapeHtml(confirmKey.toUpperCase())} CHANGE/REBIND · ${escapeHtml(cancelKey.toUpperCase())} CLOSE</div>
      </div>
    `;

    this.el.querySelector('#btn-close-options')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.close();
    });

    this.el.querySelector('#btn-done-options')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.close();
    });

    this.el.querySelector('#btn-reset-options')?.addEventListener('click', () => this._resetOptions());
    this.el.querySelector('#btn-reset-bindings')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this._resetBindings();
    });

    this.el.querySelectorAll('[data-opt-row]').forEach((rowEl) => {
      rowEl.addEventListener('mouseenter', () => {
        const idx = Number(rowEl.dataset.optRow);
        if (Number.isFinite(idx) && idx !== this.focusRowIdx && !this.capturingAction) {
          this.focusRowIdx = idx;
          this._syncFocusedRow();
        }
      });
    });

    this.el.querySelectorAll('[data-bind-action]').forEach((rowEl) => {
      rowEl.addEventListener('click', () => {
        const idx = Number(rowEl.dataset.optRow);
        if (Number.isFinite(idx)) this.focusRowIdx = idx;
        this._startCapture(rowEl.dataset.bindAction);
      });
    });

    this.el.querySelectorAll('[data-opt-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.optKey;
        const raw = btn.dataset.optVal;
        const val = raw === 'true' ? true : raw === 'false' ? false : raw;
        const rIdx = OPTION_ROWS.findIndex((r) => r.key === key);
        if (rIdx >= 0) this.focusRowIdx = rIdx;
        this._updateOption(key, val, true);
      });
    });

    const musicSlider = this.el.querySelector('#opt-music-vol');
    const musicValEl = this.el.querySelector('#opt-music-val');
    musicSlider?.addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      this.options.musicVol = Math.max(0, Math.min(1, pct / 100));
      if (musicValEl) musicValEl.textContent = `${pct}%`;
      this.handlers.onChange?.({ ...this.options });
    });

    const sfxSlider = this.el.querySelector('#opt-sfx-vol');
    const sfxValEl = this.el.querySelector('#opt-sfx-val');
    sfxSlider?.addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      this.options.sfxVol = Math.max(0, Math.min(1, pct / 100));
      if (sfxValEl) sfxValEl.textContent = `${pct}%`;
      this.handlers.onChange?.({ ...this.options });
    });
    sfxSlider?.addEventListener('change', () => {
      audio.playSelect?.();
    });

    this.el.querySelector('.kb-focus')?.scrollIntoView?.({ block: 'nearest' });
  }
}
