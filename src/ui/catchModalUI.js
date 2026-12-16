import { SPECIES, getDisplayName } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { audio } from '../engine/audio.js';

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
    :where(.catch-modal-card) {
      width: min(520px, 94vw);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    :where(.catch-new-banner) {
      background: linear-gradient(135deg, rgba(250, 204, 21, 0.2), rgba(249, 115, 22, 0.16));
      border: 1px solid rgba(250, 204, 21, 0.55);
      border-radius: 16px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    :where(.catch-new-pill) {
      display: inline-block;
      align-self: flex-start;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 900;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      background: #facc15;
      color: #0f172a;
    }
    :where(.catch-dex-head) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    :where(.catch-dex-title) {
      font-size: 18px;
      font-weight: 800;
    }
    :where(.catch-dex-metrics) {
      display: flex;
      gap: 12px;
      font-size: 12.5px;
      color: #cbd5e1;
      flex-wrap: wrap;
    }
    :where(.catch-dex-lore) {
      margin: 0;
      font-size: 13px;
      line-height: 1.45;
      color: #e2e8f0;
    }
    :where(.catch-nickname-box) {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 16px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    :where(.catch-nickname-input) {
      width: 100%;
      padding: 11px 14px;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.24);
      background: rgba(2, 6, 23, 0.72);
      color: #fff;
      font-size: 15px;
      font-weight: 700;
      outline: none;
    }
    :where(.catch-nickname-input:focus) {
      border-color: #facc15;
    }
    :where(.catch-actions) {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    :where(.catch-actions .action-btn) {
      flex: 1;
      min-width: 140px;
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
  }

  open({ creature, isNewSpecies = false, onComplete = null } = {}) {
    if (!creature) {
      onComplete?.();
      return;
    }
    this.creature = creature;
    this.isNewSpecies = Boolean(isNewSpecies);
    this.onComplete = onComplete;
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
        return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(t)}</span>`;
      })
      .join('');
  }

  render() {
    if (!this.isOpen || !this.creature) return;
    const c = this.creature;
    const sp = SPECIES[c.speciesId] || {};
    const speciesName = sp.name || c.name || 'Joe-Creature';
    const num = sp.number || '???';
    const speciesTitle = sp.speciesTitle || 'Joe-Faced Creature';
    const heightM = sp.heightM ?? sp.targetHeight ?? null;
    const weightKg = sp.weightKg ?? null;
    const lore = sp.lore || '';
    const typesHtml = this._renderTypePills(c, sp);
    const displayName = getDisplayName(c);

    const newEntryHtml = this.isNewSpecies
      ? `
        <div class="catch-new-banner">
          <span class="catch-new-pill">📖 New Joedex Entry Registered!</span>
          <div class="catch-dex-head">
            <div class="catch-dex-title">#${escapeHtml(num)} ${escapeHtml(speciesName)}</div>
            <div class="type-row">${typesHtml}</div>
          </div>
          <div class="muted"><strong>${escapeHtml(speciesTitle)}</strong></div>
          <div class="catch-dex-metrics">
            ${heightM != null ? `<span>Height: <strong>${escapeHtml(heightM)} m</strong></span>` : ''}
            ${weightKg != null ? `<span>Weight: <strong>${escapeHtml(weightKg)} kg</strong></span>` : ''}
            <span>Lv. <strong>${c.level ?? 1}</strong></span>
          </div>
          ${lore ? `<p class="catch-dex-lore">${escapeHtml(lore)}</p>` : ''}
        </div>
      `
      : `
        <div class="catch-dex-head">
          <div>
            <strong>#${escapeHtml(num)} ${escapeHtml(displayName)}</strong>
            <span class="muted"> • Lv.${c.level ?? 1}</span>
          </div>
          <div class="type-row">${typesHtml}</div>
        </div>
      `;

    this.el.innerHTML = `
      <div class="modal-card catch-modal-card" role="dialog" aria-label="Capture Summary">
        <div class="modal-header" style="margin-bottom:0">
          <div>
            <h2>🔴 Gotcha! ${escapeHtml(speciesName)} was caught!</h2>
            <div class="muted">${
              this.isNewSpecies
                ? `${escapeHtml(speciesName)}'s data was added to the Joedex.`
                : `${escapeHtml(speciesName)} joined your collection!`
            }</div>
          </div>
        </div>

        ${newEntryHtml}

        <div class="catch-nickname-box">
          <label for="catch-nickname-input">
            <strong>Would you like to give a nickname to ${escapeHtml(speciesName)}?</strong>
          </label>
          <input
            id="catch-nickname-input"
            class="catch-nickname-input"
            type="text"
            maxlength="12"
            placeholder="${escapeHtml(speciesName)} (max 12 chars)"
            value="${escapeHtml(c.nickname || '')}"
            autocomplete="off"
          />
          <div class="muted" style="font-size:11.5px">Leave blank or click Keep Default to use ${escapeHtml(speciesName)}.</div>
          <div class="catch-actions">
            <button type="button" class="action-btn" id="btn-catch-confirm">✓ Confirm Nickname</button>
            <button type="button" class="action-btn secondary" id="btn-catch-default">Keep Default</button>
          </div>
        </div>
      </div>
    `;

    const inputEl = this.el.querySelector('#catch-nickname-input');
    this.el.querySelector('#btn-catch-confirm')?.addEventListener('click', () => {
      audio.playSelect?.();
      this._finish(inputEl?.value ?? '');
    });
    this.el.querySelector('#btn-catch-default')?.addEventListener('click', () => {
      audio.playSelect?.();
      this._finish('');
    });
    inputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        audio.playSelect?.();
        this._finish(inputEl.value);
      }
    });
    setTimeout(() => inputEl?.focus(), 20);
  }
}
