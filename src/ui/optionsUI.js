import { audio } from '../engine/audio.js';

const DEFAULT_OPTIONS = {
  textSpeed: 'mid',
  battleAnims: true,
  battleStyle: 'shift',
  graphics: 'high',
  musicVol: 0.7,
  sfxVol: 0.85,
};

function ensureOptionsStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-options-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-options-styles';
  style.textContent = `
    :where(.options-card) { width: min(640px, 94vw); }
    :where(.options-grid) { display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px; }
    :where(.option-row) {
      display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;
      background: #ececd8; border: 2px solid #181818;
      border-radius: 3px; padding: 10px 14px; color: #181818;
    }
    :where(.option-label) { display: flex; flex-direction: column; gap: 2px; }
    :where(.option-seg-group) { display: flex; gap: 6px; flex-wrap: wrap; }
    :where(.option-slider-wrap) { display: flex; align-items: center; gap: 10px; min-width: 195px; }
    :where(.option-slider-wrap input[type="range"]) { flex: 1; accent-color: #cc2929; cursor: pointer; }
    :where(.option-vol-val) { width: 46px; text-align: right; font-weight: 800; color: #181818; }
    :where(.options-footer) { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
  `;
  document.head.appendChild(style);
}

export class OptionsUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    ensureOptionsStyles();

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden options-modal';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.options = { ...DEFAULT_OPTIONS };

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });
  }

  open(options = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...(options || {}) };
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

    this.el.innerHTML = `
      <div class="modal-card options-card" role="dialog" aria-label="Game Options">
        <div class="modal-header">
          <div>
            <h2>OPTION</h2>
            <div class="muted">Text speed, battle rules, graphics, and sound settings.</div>
          </div>
          <button type="button" class="hud-btn close" id="btn-close-options">[ESC] CLOSE</button>
        </div>

        <div class="options-grid">
          <div class="option-row">
            <div class="option-label">
              <strong>TEXT SPEED</strong>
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

          <div class="option-row">
            <div class="option-label">
              <strong>BATTLE ANIMS</strong>
              <span class="muted">VFX bursts &amp; attack animations</span>
            </div>
            <div class="option-seg-group">
              ${this._segButtons('battleAnims', [
                { value: true, label: 'ON' },
                { value: false, label: 'OFF' },
              ])}
            </div>
          </div>

          <div class="option-row">
            <div class="option-label">
              <strong>BATTLE STYLE</strong>
              <span class="muted">Shift allows free switch between trainer foes</span>
            </div>
            <div class="option-seg-group">
              ${this._segButtons('battleStyle', [
                { value: 'shift', label: 'SHIFT' },
                { value: 'set', label: 'SET' },
              ])}
            </div>
          </div>

          <div class="option-row">
            <div class="option-label">
              <strong>GRAPHICS</strong>
              <span class="muted">Resolution scaling &amp; distant detail</span>
            </div>
            <div class="option-seg-group">
              ${this._segButtons('graphics', [
                { value: 'high', label: 'HIGH' },
                { value: 'balanced', label: 'BALANCED' },
              ])}
            </div>
          </div>

          <div class="option-row">
            <div class="option-label">
              <strong>MUSIC VOL</strong>
              <span class="muted">Overworld, battle &amp; title synth BGM</span>
            </div>
            <div class="option-slider-wrap">
              <input type="range" id="opt-music-vol" min="0" max="100" value="${musicPct}" />
              <span class="option-vol-val" id="opt-music-val">${musicPct}%</span>
            </div>
          </div>

          <div class="option-row">
            <div class="option-label">
              <strong>SFX VOL</strong>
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

    this.el.querySelectorAll('[data-opt-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.optKey;
        const raw = btn.dataset.optVal;
        const val = raw === 'true' ? true : raw === 'false' ? false : raw;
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
