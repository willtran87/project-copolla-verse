import { SPECIES, getDisplayName } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { audio } from '../engine/audio.js';

const NICKNAME_PRESETS = ['JOE JR.', 'LIL JOE', 'SUPER JOE', 'COOL JOE', 'CHILL JOE', 'PRIME JOE'];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ensureCatchModalStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-catch-modal-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-catch-modal-styles';
  style.textContent = `
    :where(.catch-modal) {
      z-index: 35;
    }
    :where(.catch-modal-card) {
      width: min(540px, 94vw);
      background: #f8f8f0;
      color: #181818;
      border: 3px solid #181818;
      box-shadow: inset 0 0 0 3px #f8f8f0, inset 0 0 0 6px #181818, 4px 4px 0 rgba(24, 24, 24, 0.35);
      border-radius: 4px;
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      font-family: var(--font-rpg, 'VT323', 'Consolas', 'Courier New', monospace);
    }
    :where(.catch-header-title) {
      margin: 0 0 4px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 14px;
      line-height: 1.4;
      color: #cc2929;
    }
    :where(.catch-header-sub) {
      font-size: 20px;
      line-height: 1.25;
      color: #52525b;
    }
    :where(.catch-new-banner) {
      background: #ececd8;
      border: 2px solid #181818;
      border-radius: 3px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    :where(.catch-new-pill) {
      display: inline-block;
      align-self: flex-start;
      padding: 3px 9px;
      border-radius: 2px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 9.5px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      background: #c98a00;
      color: #f8f8f0;
      border: 2px solid #181818;
    }
    :where(.catch-dex-head) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    :where(.catch-dex-title) {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 13px;
      color: #181818;
    }
    :where(.catch-dex-species-sub) {
      font-size: 20px;
      font-weight: 700;
      color: #3f3f46;
    }
    :where(.catch-dex-metrics) {
      display: flex;
      gap: 14px;
      font-size: 19px;
      color: #3f3f46;
      flex-wrap: wrap;
    }
    :where(.catch-dex-lore) {
      margin: 0;
      font-size: 20px;
      line-height: 1.25;
      color: #181818;
    }
    :where(.catch-nickname-box) {
      background: #f8f8f0;
      border: 2px solid #181818;
      border-radius: 3px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    :where(.catch-nickname-prompt) {
      font-size: 21px;
      line-height: 1.25;
      color: #181818;
      font-weight: 700;
    }
    :where(.catch-keep-btn) {
      width: 100%;
      padding: 10px 14px;
      background: #f8f8f0;
      color: #181818;
      border: 2px solid #181818;
      border-radius: 3px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 11px;
      line-height: 1.4;
      text-align: left;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    :where(.catch-keep-btn.is-focused),
    :where(.catch-keep-btn:hover) {
      background: #ececd8;
      box-shadow: 2px 2px 0 #181818;
    }
    :where(.catch-preset-label) {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 9.5px;
      color: #52525b;
      letter-spacing: 0.05em;
    }
    :where(.catch-preset-grid) {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    :where(.catch-preset-btn) {
      padding: 8px 10px;
      background: #f8f8f0;
      color: #181818;
      border: 2px solid #181818;
      border-radius: 3px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 10px;
      line-height: 1.35;
      text-align: left;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    :where(.catch-preset-btn.is-focused),
    :where(.catch-preset-btn:hover) {
      background: #ececd8;
      box-shadow: 2px 2px 0 #181818;
    }
    :where(.catch-cursor) {
      display: inline-block;
      width: 12px;
      color: #cc2929;
      font-weight: 900;
    }
  `;
  document.head.appendChild(style);
}

export class CatchModalUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    ensureCatchModalStyles();

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden catch-modal';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.creature = null;
    this.isNewSpecies = false;
    this.onComplete = null;
    this.focusIdx = 0; // 0 = KEEP default, 1..6 = NICKNAME_PRESETS
    this.stage = 'nickname'; // 'dex' | 'nickname'
    this._inputUnlockAt = 0;
    this._timers = [];
    this._seqId = 0;

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      const isActionKey =
        e.code === 'Enter' || e.code === 'KeyF' || e.code === 'Space' || e.code === 'Escape';
      if (isActionKey && performance.now() < this._inputUnlockAt) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (this.stage === 'dex') {
        if (isActionKey) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this._advanceFromDex();
        }
        return;
      }
      const total = 1 + NICKNAME_PRESETS.length;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        e.stopImmediatePropagation();
        const next = this.focusIdx === 0 ? total - 1 : this.focusIdx <= 2 ? 0 : this.focusIdx - 2;
        this._setFocus(next);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        e.stopImmediatePropagation();
        const next = this.focusIdx === 0 ? 1 : this.focusIdx + 2 < total ? this.focusIdx + 2 : 0;
        this._setFocus(next);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this._setFocus((this.focusIdx - 1 + total) % total);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this._setFocus((this.focusIdx + 1) % total);
      } else if (e.code === 'Enter' || e.code === 'KeyF' || e.code === 'Space') {
        e.preventDefault();
        e.stopImmediatePropagation();
        audio.playSelect?.();
        if (this.focusIdx === 0) {
          this._finish(null);
        } else {
          this._finish(NICKNAME_PRESETS[this.focusIdx - 1] ?? null);
        }
      } else if (e.code === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        audio.playSelect?.();
        this._finish(null);
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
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

  _advanceFromDex() {
    if (!this.isOpen || this.stage !== 'dex') return;
    if (performance.now() < this._inputUnlockAt) return;
    this._clearTimers();
    audio.playSelect?.();
    this.stage = 'nickname';
    this.focusIdx = 0;
    this._inputUnlockAt = performance.now() + 260;
    this.render();
  }

  open({ creature, isNewSpecies = false, onComplete = null } = {}) {
    if (!creature) {
      onComplete?.();
      return;
    }
    this._clearTimers();
    const seq = this._seqId;
    this.creature = creature;
    this.isNewSpecies = Boolean(isNewSpecies);
    this.onComplete = onComplete;
    this.focusIdx = 0;
    this.isOpen = true;
    this.el.classList.remove('hidden');

    if (this.isNewSpecies) {
      this.stage = 'dex';
      this._inputUnlockAt = performance.now() + 700;
      audio.playCry?.(creature.speciesId);
      this._schedule(seq, 700, () => {
        const contBtn = this.el.querySelector('[data-dex-continue]');
        if (contBtn) contBtn.disabled = false;
      });
    } else {
      this.stage = 'nickname';
      this._inputUnlockAt = performance.now() + 350;
    }
    this.render();
  }

  close() {
    this._clearTimers();
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _setFocus(idx) {
    this.focusIdx = idx;
    audio.playSelect?.();
    this._syncCursor();
  }

  _syncCursor() {
    this.el.querySelectorAll('[data-catch-idx]').forEach((btn) => {
      const idx = Number(btn.dataset.catchIdx);
      const active = idx === this.focusIdx;
      btn.classList.toggle('is-focused', active);
      const c = btn.querySelector('.catch-cursor');
      if (c) c.textContent = active ? '▶' : ' ';
    });
  }

  _finish(nicknameValue) {
    if (!this.isOpen || !this.creature) return;
    const trimmed = typeof nicknameValue === 'string' ? nicknameValue.trim().slice(0, 12) : '';
    this.creature.nickname = trimmed ? trimmed : null;
    const cb = this.onComplete;
    this.onComplete = null;
    this.close();
    cb?.();
  }

  _renderTypePills(creature, sp) {
    const types =
      Array.isArray(creature?.types) && creature.types.length
        ? creature.types
        : Array.isArray(sp?.types) && sp.types.length
        ? sp.types
        : [creature?.type || sp?.type || 'Normal'];
    return types
      .map((t) => {
        const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
        return `<span class="type-pill" style="background:${tc.bg};color:${tc.text};border:1px solid #181818">${escapeHtml(t)}</span>`;
      })
      .join('');
  }

  render() {
    if (!this.isOpen || !this.creature) return;
    const c = this.creature;
    const sp = SPECIES[c.speciesId] || {};
    const speciesName = sp.name || c.name || 'Copollamon';
    const upperName = speciesName.toUpperCase();
    const num = sp.number || '???';
    const speciesTitle = sp.speciesTitle || 'Copollamon';
    const heightM = sp.heightM ?? sp.targetHeight ?? null;
    const weightKg = sp.weightKg ?? null;
    const lore = sp.lore || '';
    const typesHtml = this._renderTypePills(c, sp);
    const displayName = getDisplayName(c);

    const newEntryHtml = this.isNewSpecies
      ? `
        <div class="catch-new-banner">
          <span class="catch-new-pill">NEW JOEDEX DATA REGISTERED</span>
          <div class="catch-dex-head">
            <div class="catch-dex-title">#${escapeHtml(num)} ${escapeHtml(upperName)}</div>
            <div class="type-row">${typesHtml}</div>
          </div>
          <div class="catch-dex-species-sub">${escapeHtml(speciesTitle)}</div>
          <div class="catch-dex-metrics">
            ${heightM != null ? `<span>HT <strong>${escapeHtml(heightM)}m</strong></span>` : ''}
            ${weightKg != null ? `<span>WT <strong>${escapeHtml(weightKg)}kg</strong></span>` : ''}
            <span>Lv.<strong>${c.level ?? 1}</strong></span>
          </div>
          ${lore ? `<p class="catch-dex-lore">${escapeHtml(lore)}</p>` : ''}
        </div>
      `
      : `
        <div class="catch-new-banner">
          <div class="catch-dex-head">
            <div class="catch-dex-title">#${escapeHtml(num)} ${escapeHtml(displayName.toUpperCase())} &middot; Lv.${c.level ?? 1}</div>
            <div class="type-row">${typesHtml}</div>
          </div>
        </div>
      `;

    if (this.stage === 'dex') {
      const locked = performance.now() < this._inputUnlockAt;
      this.el.innerHTML = `
        <div class="modal-card catch-modal-card" role="dialog" aria-label="Joedex Registration">
          <div>
            <h2 class="catch-header-title">GOTCHA! ${escapeHtml(upperName)} WAS CAUGHT!</h2>
            <div class="catch-header-sub">New data for ${escapeHtml(upperName)} was added to the JOEDEX.</div>
          </div>

          ${newEntryHtml}

          <button
            type="button"
            class="catch-keep-btn is-focused"
            data-dex-continue
            ${locked ? 'disabled' : ''}
          >
            <span class="catch-cursor">▶</span>
            <span>CONTINUE TO NICKNAME</span>
          </button>
        </div>
      `;
      this.el.querySelector('[data-dex-continue]')?.addEventListener('click', () => {
        this._advanceFromDex();
      });
      return;
    }

    const compactBannerHtml = `
      <div class="catch-new-banner">
        <div class="catch-dex-head">
          <div class="catch-dex-title">#${escapeHtml(num)} ${escapeHtml(displayName.toUpperCase())} &middot; Lv.${c.level ?? 1}</div>
          <div class="type-row">${typesHtml}</div>
        </div>
      </div>
    `;

    const presetButtonsHtml = NICKNAME_PRESETS.map((nick, i) => {
      const idx = i + 1;
      const active = this.focusIdx === idx;
      return `
        <button
          type="button"
          class="catch-preset-btn ${active ? 'is-focused' : ''}"
          data-nickname="${escapeHtml(nick)}"
          data-catch-idx="${idx}"
        >
          <span class="catch-cursor">${active ? '▶' : ' '}</span>
          <span>${escapeHtml(nick)}</span>
        </button>
      `;
    }).join('');

    this.el.innerHTML = `
      <div class="modal-card catch-modal-card" role="dialog" aria-label="Capture Summary">
        <div>
          <h2 class="catch-header-title">GOTCHA! ${escapeHtml(upperName)} WAS CAUGHT!</h2>
          <div class="catch-header-sub">${
            this.isNewSpecies
              ? `New data for ${escapeHtml(upperName)} was added to the JOEDEX.`
              : `${escapeHtml(upperName)} was sent to your party or PC BOX.`
          }</div>
        </div>

        ${compactBannerHtml}

        <div class="catch-nickname-box">
          <div class="catch-nickname-prompt">Give a nickname to ${escapeHtml(upperName)}?</div>
          <button
            type="button"
            class="catch-keep-btn ${this.focusIdx === 0 ? 'is-focused' : ''}"
            id="btn-catch-default"
            data-catch-idx="0"
          >
            <span class="catch-cursor">${this.focusIdx === 0 ? '▶' : ' '}</span>
            <span>KEEP "${escapeHtml(upperName)}"</span>
          </button>
          <div class="catch-preset-label">OR PICK A JOE NICKNAME:</div>
          <div class="catch-preset-grid">
            ${presetButtonsHtml}
          </div>
        </div>
      </div>
    `;

    this.el.querySelector('#btn-catch-default')?.addEventListener('mouseenter', () => {
      this.focusIdx = 0;
      this._syncCursor();
    });
    this.el.querySelector('#btn-catch-default')?.addEventListener('click', () => {
      audio.playSelect?.();
      this._finish(null);
    });

    this.el.querySelectorAll('[data-nickname]').forEach((btn) => {
      const idx = Number(btn.dataset.catchIdx);
      const nick = btn.dataset.nickname;
      btn.addEventListener('mouseenter', () => {
        if (Number.isFinite(idx)) {
          this.focusIdx = idx;
          this._syncCursor();
        }
      });
      btn.addEventListener('click', () => {
        audio.playSelect?.();
        this._finish(nick);
      });
    });
  }
}
