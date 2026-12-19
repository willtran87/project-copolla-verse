import { audio } from '../engine/audio.js';

const DEFAULT_OPTIONS = {
  textSpeed: 'mid',
  battleAnims: true,
  battleStyle: 'shift',
  graphics: 'high',
  musicVol: 0.7,
  sfxVol: 0.85,
};

const OPTION_ROWS = [
  { key: 'textSpeed', type: 'seg', values: ['slow', 'mid', 'fast'] },
  { key: 'battleAnims', type: 'seg', values: [true, false] },
  { key: 'battleStyle', type: 'seg', values: ['shift', 'set'] },
  { key: 'graphics', type: 'seg', values: ['high', 'balanced'] },
  { key: 'musicVol', type: 'slider' },
  { key: 'sfxVol', type: 'slider' },
];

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

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      const count = OPTION_ROWS.length;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.focusRowIdx = (this.focusRowIdx + 1) % count;
        this._syncFocusedRow();
        audio.playSelect?.();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.focusRowIdx = (this.focusRowIdx + count - 1) % count;
        this._syncFocusedRow();
        audio.playSelect?.();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        const dir = e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : -1;
        e.preventDefault();
        e.stopImmediatePropagation();
        this._stepRowOption(this.focusRowIdx, dir);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        const row = OPTION_ROWS[this.focusRowIdx];
        if (row?.type === 'seg' && row.values.length === 2) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this._stepRowOption(this.focusRowIdx, 1);
        }
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  open(options = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...(options || {}) };
    this.isOpen = true;
    this.focusRowIdx = 0;
    this.el.classList.remove('hidden');
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _syncFocusedRow() {
    const titles = ['TEXT SPEED', 'BATTLE ANIMS', 'BATTLE STYLE', 'GRAPHICS', 'MUSIC VOL', 'SFX VOL'];
    this.el.querySelectorAll('.option-row').forEach((rowEl, idx) => {
      const focused = idx === this.focusRowIdx;
      rowEl.classList.toggle('focused', focused);
      const strongEl = rowEl.querySelector('.option-label strong');
      if (strongEl && titles[idx]) {
        strongEl.textContent = focused ? `▶ ${titles[idx]}` : titles[idx];
      }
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

  render() {
    if (!this.isOpen) return;
    const o = this.options;
    const musicPct = Math.round((o.musicVol ?? 0.7) * 100);
    const sfxPct = Math.round((o.sfxVol ?? 0.85) * 100);
    const titleFor = (idx, text) => (this.focusRowIdx === idx ? `▶ ${text}` : text);

    this.el.innerHTML = `
      <div class="modal-card options-card" role="dialog" aria-label="Game Options">
        <div class="modal-header">
          <div>
            <h2>⚙️ OPTION</h2>
            <div class="muted">Text speed, battle rules, graphics, and sound settings.</div>
          </div>
          <button type="button" class="hud-btn close" id="btn-close-options">[ESC] CLOSE</button>
        </div>

        <div class="options-grid">
          <div class="option-row ${this.focusRowIdx === 0 ? 'focused' : ''}" data-opt-row="0">
            <div class="option-label">
              <strong>${titleFor(0, 'TEXT SPEED')}</strong>
              <span class="muted">Dialogue reveal &amp; battle pace</span>
            </div>
            <div class="option-seg-group">
              ${this._segButtons('textSpeed', [
                { value: 'slow', label: 'SLOW' },
                { value: 'mid', label: 'MID' },
                { value: 'fast', label: 'FAST' },
              ])}
            </div>
          </div>

          <div class="option-row ${this.focusRowIdx === 1 ? 'focused' : ''}" data-opt-row="1">
            <div class="option-label">
              <strong>${titleFor(1, 'BATTLE ANIMS')}</strong>
              <span class="muted">VFX bursts &amp; attack animations</span>
            </div>
            <div class="option-seg-group">
              ${this._segButtons('battleAnims', [
                { value: true, label: 'ON' },
                { value: false, label: 'OFF' },
              ])}
            </div>
          </div>

          <div class="option-row ${this.focusRowIdx === 2 ? 'focused' : ''}" data-opt-row="2">
            <div class="option-label">
              <strong>${titleFor(2, 'BATTLE STYLE')}</strong>
              <span class="muted">Shift allows free switch between trainer foes</span>
            </div>
            <div class="option-seg-group">
              ${this._segButtons('battleStyle', [
                { value: 'shift', label: 'SHIFT' },
                { value: 'set', label: 'SET' },
              ])}
            </div>
          </div>

          <div class="option-row ${this.focusRowIdx === 3 ? 'focused' : ''}" data-opt-row="3">
            <div class="option-label">
              <strong>${titleFor(3, 'GRAPHICS')}</strong>
              <span class="muted">Resolution scaling &amp; distant detail</span>
            </div>
            <div class="option-seg-group">
              ${this._segButtons('graphics', [
                { value: 'high', label: 'HIGH' },
                { value: 'balanced', label: 'BALANCED' },
              ])}
            </div>
          </div>

          <div class="option-row ${this.focusRowIdx === 4 ? 'focused' : ''}" data-opt-row="4">
            <div class="option-label">
              <strong>${titleFor(4, 'MUSIC VOL')}</strong>
              <span class="muted">Overworld, battle &amp; title synth BGM</span>
            </div>
            <div class="option-slider-wrap">
              <input type="range" id="opt-music-vol" min="0" max="100" value="${musicPct}" />
              <span class="option-vol-val" id="opt-music-val">${musicPct}%</span>
            </div>
          </div>

          <div class="option-row ${this.focusRowIdx === 5 ? 'focused' : ''}" data-opt-row="5">
            <div class="option-label">
              <strong>${titleFor(5, 'SFX VOL')}</strong>
              <span class="muted">Menu blips, cries, hits &amp; chimes</span>
            </div>
            <div class="option-slider-wrap">
              <input type="range" id="opt-sfx-vol" min="0" max="100" value="${sfxPct}" />
              <span class="option-vol-val" id="opt-sfx-val">${sfxPct}%</span>
            </div>
          </div>
        </div>

        <div class="options-footer">
          <button type="button" class="action-btn secondary" id="btn-reset-options">RESET DEFAULTS</button>
          <button type="button" class="action-btn primary-cta-inline" id="btn-done-options">SAVE &amp; CLOSE</button>
        </div>
        <div class="options-hint">UP/DOWN SELECT · LEFT/RIGHT ADJUST · ESC CLOSE</div>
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

    this.el.querySelector('#btn-reset-options')?.addEventListener('click', () => {
      this.options = { ...DEFAULT_OPTIONS };
      audio.playSelect?.();
      this.handlers.onChange?.({ ...this.options });
      this.render();
    });

    this.el.querySelectorAll('[data-opt-row]').forEach((rowEl) => {
      rowEl.addEventListener('mouseenter', () => {
        const idx = Number(rowEl.dataset.optRow);
        if (Number.isFinite(idx) && idx !== this.focusRowIdx) {
          this.focusRowIdx = idx;
          this._syncFocusedRow();
        }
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
  }
}
