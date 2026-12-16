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
    :where(.options-card) { width: min(620px, 94vw); }
    :where(.options-grid) { display: flex; flex-direction: column; gap: 12px; margin-bottom: 16px; }
    :where(.option-row) {
      display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;
      background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
      border-radius: 14px; padding: 12px 14px;
    }
    :where(.option-label) { display: flex; flex-direction: column; gap: 2px; }
    :where(.option-label strong) { font-size: 14px; }
    :where(.option-seg-group) { display: flex; gap: 6px; flex-wrap: wrap; }
    :where(.option-seg-btn) {
      border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.07);
      color: #e2e8f0; border-radius: 10px; padding: 7px 12px; font-size: 12.5px; font-weight: 700; cursor: pointer;
    }
    :where(.option-seg-btn.active) {
      background: #2563eb; border-color: #60a5fa; color: #fff; box-shadow: 0 4px 12px rgba(37,99,235,0.35);
    }
    :where(.option-slider-wrap) { display: flex; align-items: center; gap: 10px; min-width: 190px; }
    :where(.option-slider-wrap input[type="range"]) { flex: 1; accent-color: #facc15; cursor: pointer; }
    :where(.option-vol-val) { width: 42px; text-align: right; font-weight: 800; font-size: 12.5px; color: #facc15; }
    :where(.options-footer) { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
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
      .map(
        ({ value, label }) => `
          <button
            type="button"
            class="option-seg-btn ${this.options[key] === value ? 'active' : ''}"
            data-opt-key="${key}"
            data-opt-val="${String(value)}"
          >${label}</button>
        `
      )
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
            <h2>⚙️ Options</h2>
            <div class="muted">Customize text speed, battle rules, graphics, and audio.</div>
          </div>
          <button class="hud-btn close" id="btn-close-options">✕ Close (Esc)</button>
        </div>

        <div class="options-grid">
          <div class="option-row">
            <div class="option-label">
              <strong>💬 Text Speed</strong>
              <span class="muted">Dialogue reveal &amp; battle pace</span>
            </div>
            <div class="option-seg-group">
              ${this._segButtons('textSpeed', [
                { value: 'slow', label: 'Slow' },
                { value: 'mid', label: 'Mid' },
                { value: 'fast', label: 'Fast' },
              ])}
            </div>
          </div>

          <div class="option-row">
            <div class="option-label">
              <strong>✨ Battle Animations</strong>
              <span class="muted">VFX bursts and cinematic attack pauses</span>
            </div>
            <div class="option-seg-group">
              ${this._segButtons('battleAnims', [
                { value: true, label: 'On' },
                { value: false, label: 'Off' },
              ])}
            </div>
          </div>

          <div class="option-row">
            <div class="option-label">
              <strong>⚔️ Battle Style</strong>
              <span class="muted">Shift prompts a free switch before trainer foes</span>
            </div>
            <div class="option-seg-group">
              ${this._segButtons('battleStyle', [
                { value: 'shift', label: 'Shift' },
                { value: 'set', label: 'Set' },
              ])}
            </div>
          </div>

          <div class="option-row">
            <div class="option-label">
              <strong>🖥️ Graphics Quality</strong>
              <span class="muted">Resolution scaling &amp; distant animation detail</span>
            </div>
            <div class="option-seg-group">
              ${this._segButtons('graphics', [
                { value: 'high', label: 'High' },
                { value: 'balanced', label: 'Balanced' },
              ])}
            </div>
          </div>

          <div class="option-row">
            <div class="option-label">
              <strong>🎵 Music Volume</strong>
              <span class="muted">Overworld, battle &amp; title synth soundtrack</span>
            </div>
            <div class="option-slider-wrap">
              <input type="range" id="opt-music-vol" min="0" max="100" value="${musicPct}" />
              <span class="option-vol-val" id="opt-music-val">${musicPct}%</span>
            </div>
          </div>

          <div class="option-row">
            <div class="option-label">
              <strong>🔊 SFX Volume</strong>
              <span class="muted">Menu blips, cries, hits &amp; Joeball chimes</span>
            </div>
            <div class="option-slider-wrap">
              <input type="range" id="opt-sfx-vol" min="0" max="100" value="${sfxPct}" />
              <span class="option-vol-val" id="opt-sfx-val">${sfxPct}%</span>
            </div>
          </div>
        </div>

        <div class="options-footer">
          <button type="button" class="action-btn secondary" id="btn-reset-options">↺ Reset Defaults</button>
          <button type="button" class="action-btn" id="btn-done-options">✓ Save &amp; Close</button>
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
