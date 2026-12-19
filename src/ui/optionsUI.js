import { audio } from '../engine/audio.js';
import { input, ACTIONS, ACTION_LABELS, formatKeyCode } from '../engine/input.js';
import { exportSaveJson, exportSaveFilename, importSaveJson, MAX_IMPORT_BYTES } from '../engine/saveSystem.js';
import {
  TEXT_SCALE_PRESETS,
  getAccessibilitySettings,
  setTextScale,
  setHighContrast,
  setReducedMotion,
  resetAccessibility,
  announce,
} from '../engine/accessibility.js';

const DEFAULT_OPTIONS = {
  textSpeed: 'mid',
  battleAnims: true,
  battleStyle: 'shift',
  graphics: 'auto',
  musicVol: 0.7,
  sfxVol: 0.85,
};

const OPTION_ROWS = [
  { key: 'textSpeed', type: 'seg', values: ['slow', 'mid', 'fast'], title: 'TEXT SPEED' },
  { key: 'battleAnims', type: 'seg', values: [true, false], title: 'BATTLE ANIMS' },
  { key: 'battleStyle', type: 'seg', values: ['shift', 'set'], title: 'BATTLE STYLE' },
  { key: 'graphics', type: 'seg', values: ['auto', 'high', 'medium', 'low'], title: 'GRAPHICS' },
  { key: 'musicVol', type: 'slider', title: 'MUSIC VOL' },
  { key: 'sfxVol', type: 'slider', title: 'SFX VOL' },
];

/**
 * Accessibility rows. These are not game options: accessibility.js stores them per browser
 * (localStorage 'copolla.a11y.v1') and applies them to <html> immediately.
 */
export const A11Y_ROWS = [
  {
    key: 'textScale',
    title: 'TEXT SIZE',
    subtitle: 'Dialogue, menus &amp; battle text',
    values: [...TEXT_SCALE_PRESETS],
    label: (v) => `${Math.round(v * 100)}%`,
    apply: (v) => setTextScale(v),
  },
  {
    key: 'highContrast',
    title: 'HIGH CONTRAST',
    subtitle: 'Stronger colours &amp; a bold focus outline',
    values: [false, true],
    label: (v) => (v ? 'ON' : 'OFF'),
    apply: (v) => setHighContrast(v),
  },
  {
    key: 'reducedMotion',
    title: 'REDUCED MOTION',
    subtitle: 'Less shake, flashing &amp; animation (AUTO follows your device)',
    values: [null, true, false],
    label: (v) => (v === null ? 'AUTO' : v ? 'ON' : 'OFF'),
    apply: (v) => setReducedMotion(v),
  },
];

/** Index of `value` in the row's choices (text size snaps to the nearest preset). */
export function a11yValueIndex(row, value) {
  if (row.key === 'textScale') {
    let best = 0;
    row.values.forEach((v, i) => {
      if (Math.abs(v - value) < Math.abs(row.values[best] - value)) best = i;
    });
    return best;
  }
  const idx = row.values.indexOf(value);
  return idx >= 0 ? idx : 0;
}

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

function formatPlayTime(sec) {
  const total = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}`;
}

/** Trigger a browser download of `text` as `filename`. */
function downloadTextFile(text, filename) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Handlers:
 *   onChange(options)              option / binding changed
 *   onClose()                      modal closed
 *   onBeforeExport()               optional: flush the live game to storage before "Export save"
 *   onSaveImported(state, summary) optional: an imported save was written to storage. Without it
 *                                  the page reloads so the running game cannot overwrite the
 *                                  imported save with its in-memory state.
 */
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
    /** Save export/import feedback line: { text, tone: 'ok' | 'error' | 'info' } or null. */
    this.saveStatus = null;
    /** Validated import awaiting confirmation: { text, summary, fileName } or null. */
    this.pendingImport = null;
    /** Focused button of the import confirm prompt: 0 = yes, 1 = no. */
    this.confirmIdx = 1;
    /** Set after an import when the page is about to reload: ignore further input. */
    this._importLocked = false;

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });

    // Keys arrive through the input router (layer pushed in open(), popped in close()).
    this._onKeyDown = (e, ctx) => {
      if (!this.isOpen || this.capturingAction) return;
      if (this._importLocked) {
        e.preventDefault();
        return;
      }
      if (this.pendingImport) {
        e.preventDefault();
        if (ctx.is('cancel')) {
          this._confirmImport(false);
        } else if (ctx.is('left') || ctx.is('right') || ctx.is('up') || ctx.is('down')) {
          this.confirmIdx = 1 - this.confirmIdx;
          audio.playSelect?.();
          this.render();
        } else if (ctx.is('confirm')) {
          this._confirmImport(this.confirmIdx === 0);
        }
        return;
      }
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
        else if (row?.kind === 'a11y') this._stepA11y(row.idx, ctx.is('right') ? 1 : -1);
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
    this.pendingImport = null;
    this.saveStatus = null;
    this.el.classList.remove('hidden');
    this._popLayer?.();
    this._popLayer = input.pushLayer('options', this._onKeyDown, { isActive: () => this.isOpen });
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this._stopCapture();
    this.pendingImport = null;
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  /** Every keyboard-focusable row, top to bottom. */
  _rows() {
    const rows = OPTION_ROWS.map((_, idx) => ({ kind: 'opt', idx }));
    A11Y_ROWS.forEach((_, idx) => rows.push({ kind: 'a11y', idx }));
    for (const action of ACTIONS) rows.push({ kind: 'bind', action });
    rows.push(
      { kind: 'resetBinds' },
      { kind: 'exportSave' },
      { kind: 'importSave' },
      { kind: 'resetAll' },
      { kind: 'done' }
    );
    return rows;
  }

  _activateRow(row) {
    if (!row) return;
    if (row.kind === 'opt') {
      const def = OPTION_ROWS[row.idx];
      if (def?.type === 'seg') this._stepRowOption(row.idx, 1);
    } else if (row.kind === 'a11y') {
      this._stepA11y(row.idx, 1);
    } else if (row.kind === 'bind') {
      this._startCapture(row.action);
    } else if (row.kind === 'resetBinds') {
      this._resetBindings();
    } else if (row.kind === 'exportSave') {
      this._exportSave();
    } else if (row.kind === 'importSave') {
      this._pickImportFile();
    } else if (row.kind === 'resetAll') {
      this._resetOptions();
    } else if (row.kind === 'done') {
      audio.playSelect?.();
      this.close();
    }
  }

  _setSaveStatus(text, tone = 'info') {
    this.saveStatus = text ? { text, tone } : null;
    this.render();
  }

  _exportSave() {
    audio.playSelect?.();
    try {
      this.handlers.onBeforeExport?.();
    } catch (err) {
      console.warn('onBeforeExport failed:', err);
    }
    const json = exportSaveJson();
    if (!json) {
      this._setSaveStatus('There is no save to export yet. Save your game first.', 'error');
      return;
    }
    const filename = exportSaveFilename();
    try {
      downloadTextFile(json, filename);
      this._setSaveStatus(`Save exported as ${filename}. Keep it somewhere safe.`, 'ok');
    } catch (err) {
      console.warn('Save export failed:', err);
      this._setSaveStatus('The browser blocked the download.', 'error');
    }
  }

  _pickImportFile() {
    audio.playSelect?.();
    const fileEl = document.createElement('input');
    fileEl.type = 'file';
    fileEl.accept = '.json,application/json';
    fileEl.style.display = 'none';
    fileEl.tabIndex = -1;
    const cleanup = () => fileEl.remove();
    fileEl.addEventListener(
      'change',
      async () => {
        const file = fileEl.files?.[0];
        cleanup();
        if (!file || !this.isOpen) return;
        if (file.size > MAX_IMPORT_BYTES) {
          this._setSaveStatus('That file is too large to be a save file.', 'error');
          return;
        }
        let text;
        try {
          text = await file.text();
        } catch {
          this._setSaveStatus('The file could not be read.', 'error');
          return;
        }
        if (!this.isOpen) return;
        const check = importSaveJson(text, { write: false });
        if (!check.ok) {
          audio.playBump?.();
          this._setSaveStatus(check.error, 'error');
          return;
        }
        this.pendingImport = { text, summary: check.summary, fileName: file.name };
        this.confirmIdx = 1;
        this.saveStatus = null;
        audio.playSelect?.();
        this.render();
      },
      { once: true }
    );
    fileEl.addEventListener('cancel', cleanup, { once: true });
    document.body.appendChild(fileEl);
    fileEl.click();
  }

  _confirmImport(accepted) {
    const pending = this.pendingImport;
    this.pendingImport = null;
    audio.playSelect?.();
    if (!accepted || !pending) {
      this._setSaveStatus('Import cancelled. Your save was not changed.', 'info');
      return;
    }
    const res = importSaveJson(pending.text);
    if (!res.ok) {
      this._setSaveStatus(res.error, 'error');
      return;
    }
    if (typeof this.handlers.onSaveImported === 'function') {
      this._setSaveStatus(`Imported ${res.summary.playerName}'s save.`, 'ok');
      this.handlers.onSaveImported(res.state, res.summary);
      return;
    }
    this._importLocked = true;
    this._setSaveStatus(`Imported ${res.summary.playerName}'s save. Reloading the game to load it...`, 'ok');
    setTimeout(() => window.location.reload(), 1200);
  }

  _saveSectionHtml(rowIdxOf, focusCls) {
    const exportIdx = rowIdxOf((r) => r.kind === 'exportSave');
    const importIdx = rowIdxOf((r) => r.kind === 'importSave');
    const mark = (idx) => (this.focusRowIdx === idx && !this.pendingImport ? '▶ ' : '');
    let confirmHtml = '';
    if (this.pendingImport) {
      const s = this.pendingImport.summary;
      const detail = `${escapeHtml(s.playerName)} · ${s.badgeCount} badge${s.badgeCount === 1 ? '' : 's'} · ${s.partyCount} in party · ${formatPlayTime(s.playTimeSec)} played`;
      const btn = (idx, label, val) =>
        `<button type="button" class="option-seg-btn ${this.confirmIdx === idx ? 'active kb-focus' : ''}" data-import-confirm="${val}">${this.confirmIdx === idx ? '▶ ' : ''}${label}</button>`;
      confirmHtml = `
        <div class="option-row option-save-confirm focused" role="alertdialog" aria-label="Replace your save?">
          <div class="option-label">
            <strong>REPLACE YOUR SAVE WITH THIS FILE?</strong>
            <span class="muted">${detail}. Your current save is kept as a backup.</span>
          </div>
          <div class="option-seg-group">${btn(0, 'YES, IMPORT', 'yes')}${btn(1, 'NO', 'no')}</div>
        </div>
      `;
    }
    const st = this.saveStatus;
    const statusColor = st?.tone === 'error' ? '#ff8a80' : st?.tone === 'ok' ? '#9be89b' : 'inherit';
    const statusHtml = st
      ? `<div class="options-save-status" role="status" aria-live="polite" data-tone="${st.tone}" style="padding:6px 12px;font-size:0.85em;color:${statusColor};">${escapeHtml(st.text)}</div>`
      : '<div class="options-save-status" role="status" aria-live="polite"></div>';
    return `
      <div class="options-section-title">SAVE DATA <span class="muted">(back up your progress or move it to another browser)</span></div>
      <div class="options-grid options-bind-grid options-save-grid">
        <div class="option-row option-bind-row ${focusCls(exportIdx)}" data-opt-row="${exportIdx}" data-title="EXPORT SAVE">
          <div class="option-label"><strong>${mark(exportIdx)}EXPORT SAVE</strong><span class="muted">Download your save as a .json file</span></div>
          <button type="button" class="option-seg-btn" id="btn-export-save">DOWNLOAD</button>
        </div>
        <div class="option-row option-bind-row ${focusCls(importIdx)}" data-opt-row="${importIdx}" data-title="IMPORT SAVE">
          <div class="option-label"><strong>${mark(importIdx)}IMPORT SAVE</strong><span class="muted">Load a .json save file (replaces your save)</span></div>
          <button type="button" class="option-seg-btn" id="btn-import-save">CHOOSE FILE</button>
        </div>
        ${confirmHtml}
        ${statusHtml}
      </div>
    `;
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
    resetAccessibility();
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

  /** Step an accessibility row's value (wrapping) and apply it straight away. */
  _stepA11y(idx, dir) {
    const row = A11Y_ROWS[idx];
    if (!row) return;
    const cur = a11yValueIndex(row, getAccessibilitySettings()[row.key]);
    this._setA11y(idx, (cur + dir + row.values.length) % row.values.length);
  }

  _setA11y(idx, valueIdx) {
    const row = A11Y_ROWS[idx];
    if (!row || valueIdx < 0 || valueIdx >= row.values.length) return;
    row.apply(row.values[valueIdx]);
    audio.playSelect?.();
    this.render();
    announce(`${row.title.toLowerCase()}: ${row.label(row.values[valueIdx])}`);
  }

  _a11ySectionHtml(rowIdxOf, focusCls) {
    const settings = getAccessibilitySettings();
    const rowsHtml = A11Y_ROWS.map((row, i) => {
      const idx = rowIdxOf((r) => r.kind === 'a11y' && r.idx === i);
      const focused = this.focusRowIdx === idx;
      const activeIdx = a11yValueIndex(row, settings[row.key]);
      const buttons = row.values
        .map((v, vi) => {
          const active = vi === activeIdx;
          return `<button type="button" class="option-seg-btn ${active ? 'active' : ''}" data-a11y-row="${i}" data-a11y-val="${vi}" aria-pressed="${active}">${active ? '▶ ' : ''}${row.label(v)}</button>`;
        })
        .join('');
      return `
        <div class="option-row ${focusCls(idx)}" data-opt-row="${idx}" data-title="${row.title}">
          <div class="option-label">
            <strong>${focused ? `▶ ${row.title}` : row.title}</strong>
            <span class="muted">${row.subtitle}</span>
          </div>
          <div class="option-seg-group" role="group" aria-label="${row.title}">${buttons}</div>
        </div>
      `;
    }).join('');
    return `
      <div class="options-section-title">ACCESSIBILITY <span class="muted">(saved in this browser, applies right away)</span></div>
      <div class="options-grid options-a11y-grid">${rowsHtml}</div>
    `;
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
      <div class="modal-card options-card" role="dialog" aria-modal="true" aria-label="Game Options">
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
              { value: 'auto', label: 'AUTO' },
              { value: 'high', label: 'HIGH' },
              { value: 'medium', label: 'MED' },
              { value: 'low', label: 'LOW' },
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

        ${this._a11ySectionHtml(rowIdxOf, focusCls)}

        <div class="options-section-title">CONTROLS <span class="muted">(gamepad: A confirm · B cancel · START menu · SELECT bag · Y dex · X run)</span></div>
        <div class="options-grid options-bind-grid">
          ${bindRowsHtml}
          <div class="option-row option-bind-row option-bind-reset ${focusCls(resetBindsIdx)}" data-opt-row="${resetBindsIdx}" data-title="RESET CONTROLS">
            <div class="option-label"><strong>${this.focusRowIdx === resetBindsIdx ? '▶ ' : ''}RESET CONTROLS</strong></div>
            <button type="button" class="option-seg-btn" id="btn-reset-bindings">DEFAULT KEYS</button>
          </div>
        </div>

        ${this._saveSectionHtml(rowIdxOf, focusCls)}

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

    const focusRowKind = (kind) => {
      const idx = rows.findIndex((r) => r.kind === kind);
      if (idx >= 0) this.focusRowIdx = idx;
    };
    this.el.querySelector('#btn-export-save')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.pendingImport || this._importLocked) return;
      focusRowKind('exportSave');
      this._exportSave();
    });
    this.el.querySelector('#btn-import-save')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.pendingImport || this._importLocked) return;
      focusRowKind('importSave');
      this._pickImportFile();
    });
    this.el.querySelectorAll('[data-import-confirm]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._confirmImport(btn.dataset.importConfirm === 'yes');
      });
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

    this.el.querySelectorAll('[data-a11y-row]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = Number(btn.dataset.a11yRow);
        const rIdx = rows.findIndex((r) => r.kind === 'a11y' && r.idx === i);
        if (rIdx >= 0) this.focusRowIdx = rIdx;
        this._setA11y(i, Number(btn.dataset.a11yVal));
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
