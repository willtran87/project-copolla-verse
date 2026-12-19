import { SPECIES, getDisplayName } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { KbCursor } from './kbCursor.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ensureNameRaterStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-name-rater-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-name-rater-styles';
  style.textContent = `
    :where(.nr-card) {
      width: min(720px, 95vw);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    :where(.nr-layout) {
      display: grid;
      grid-template-columns: minmax(220px, 1fr) minmax(260px, 1.15fr);
      gap: 14px;
      align-items: start;
    }
    @media (max-width: 640px) {
      :where(.nr-layout) {
        grid-template-columns: 1fr;
      }
    }
    :where(.nr-party-list) {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    :where(.nr-party-item) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      width: 100%;
      text-align: left;
      background: var(--red-bg-alt, #ececd8);
      border: 2px solid var(--red-ink, #181818);
      border-radius: 3px;
      padding: 10px 12px;
      cursor: pointer;
      color: var(--red-ink, #181818);
      transition: transform 0.08s ease, box-shadow 0.08s ease, background 0.08s ease;
    }
    :where(.nr-party-item:hover) {
      background: #fffef4;
      transform: translateY(-1px);
    }
    :where(.nr-party-item.selected) {
      background: #fffbe6;
      border-color: #cc2929;
      box-shadow: inset 0 0 0 2px #cc2929;
    }
    :where(.nr-party-meta) {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    :where(.nr-party-name) {
      font-family: var(--font-pixel, 'Press Start 2P', monospace);
      font-size: 11px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    :where(.nr-party-sub) {
      font-size: 16px;
      color: var(--red-muted, #52525b);
    }
    :where(.nr-editor) {
      background: var(--red-bg-alt, #ececd8);
      border: 2px solid var(--red-ink, #181818);
      border-radius: 4px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    :where(.nr-editor-top) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }
    :where(.nr-type-pill) {
      font-family: var(--font-pixel, 'Press Start 2P', monospace);
      font-size: 8.5px;
      padding: 3px 8px;
      border-radius: 2px;
      border: 1px solid var(--red-ink, #181818);
    }
    :where(.nr-input-wrap) {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    :where(.nr-input-label-row) {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: var(--font-pixel, 'Press Start 2P', monospace);
      font-size: 9px;
      color: var(--red-muted, #52525b);
    }
    :where(.nr-input) {
      width: 100%;
      box-sizing: border-box;
      padding: 10px 12px;
      font-family: var(--font-pixel, 'Press Start 2P', monospace);
      font-size: 13px;
      letter-spacing: 0.04em;
      color: var(--red-ink, #181818);
      background: #ffffff;
      border: 2px solid var(--red-ink, #181818);
      border-radius: 3px;
      outline: none;
    }
    :where(.nr-input:focus) {
      border-color: #cc2929;
      box-shadow: 0 0 0 2px rgba(204, 41, 41, 0.22);
    }
    :where(.nr-actions) {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      justify-content: flex-end;
      padding-top: 4px;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Name Rater modal UI allowing the player to rename any party Copollamon
 * (up to 12 characters) or reset its nickname back to the species name.
 */
export class NameRaterUI {
  constructor(rootEl, callbacks = {}) {
    ensureNameRaterStyles();
    this.rootEl = rootEl;
    this.callbacks = callbacks;

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.selectedIdx = 0;
    this.draftName = '';
    this._pendingReset = false;
    this.feedbackMsg = 'Which Copollamon’s nickname should I evaluate today?';

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });

    // Keyboard: routed through the input router (layer pushed in open(), popped in close(),
    // with textEntry so Enter in the nickname box saves). Escape in the box leaves the box
    // (cursor mode: arrows pick a party member / button); Escape again closes.
    this._popLayer = null;
    this._cursor = new KbCursor({
      root: () => this.el,
      selector: '[data-nr-idx], #nr-nickname-input, #btn-nr-reset, #btn-nr-cancel, #btn-nr-save, #btn-nr-close',
    });
    this._onKeyDown = (e, ctx) => this._handleKey(e, ctx);
  }

  _getSpeciesName(mon) {
    if (!mon) return '';
    return SPECIES[mon.speciesId]?.name || mon.name || mon.speciesId || 'Copollamon';
  }

  _getInitialDraft(mon) {
    if (!mon) return '';
    const nick = typeof mon.nickname === 'string' ? mon.nickname.trim() : '';
    const speciesName = this._getSpeciesName(mon);
    return (nick || speciesName).slice(0, 12);
  }

  open(state) {
    this.isOpen = true;
    this.state = state;
    const party = state?.party || [];
    this.selectedIdx = party.length > 0 ? 0 : -1;
    this._pendingReset = false;
    this.draftName = party.length > 0 ? this._getInitialDraft(party[0]) : '';
    this.feedbackMsg =
      party.length > 0
        ? 'Select a party Copollamon, enter a new nickname (max 12 chars), or reset to its species name.'
        : 'You have no Copollamon in your party to rename!';
    this.el.classList.remove('hidden');
    this._cursor.clear();
    this._popLayer?.();
    this._popLayer = input.pushLayer('nameRater', this._onKeyDown, {
      isActive: () => this.isOpen,
      textEntry: true,
    });
    this.render(state);
    this._focusInput();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.el.classList.add('hidden');
    this.callbacks.onClose?.();
  }

  _focusInput() {
    const inputEl = this.el.querySelector('#nr-nickname-input');
    if (inputEl) {
      inputEl.focus({ preventScroll: true });
      const len = inputEl.value.length;
      inputEl.setSelectionRange?.(len, len);
      this._cursor.set(inputEl, { land: false, scroll: false });
    }
  }

  /**
   * Name Rater keys. In the nickname box: typing is native, Enter saves, Escape leaves the box.
   * Outside it: arrows move the cursor over party members / box / buttons, Confirm activates
   * (picking a member or the box returns to typing), Cancel closes.
   */
  _handleKey(e, ctx) {
    if (!this.isOpen) return;
    if (ctx.textEntry) {
      e.preventDefault();
      if (ctx.is('confirm')) {
        this._saveNickname();
        return;
      }
      e.target?.blur?.();
      this._cursor.set(this.el.querySelector('#nr-nickname-input'), { land: false, scroll: false });
      return;
    }
    if (ctx.is('cancel')) {
      e.preventDefault();
      audio.playSelect?.();
      this.close();
      return;
    }
    if (ctx.dx || ctx.dy) {
      e.preventDefault();
      if (!this._cursor.current()) this._cursor.ensure();
      else if (this._cursor.moveSpatial(ctx.dx, ctx.dy)) audio.playSelect?.();
      return;
    }
    if (ctx.is('confirm')) {
      e.preventDefault();
      if (!this._cursor.current()) {
        this._cursor.ensure();
        return;
      }
      this._cursor.activate();
      return;
    }
    if (ctx.code === 'Tab' || ctx.isAny('menu', 'bag', 'dex')) e.preventDefault();
  }

  _selectParty(idx) {
    const party = this.state?.party || [];
    const mon = party[idx];
    if (!mon) return;
    this.selectedIdx = idx;
    this._pendingReset = false;
    this.draftName = this._getInitialDraft(mon);
    const speciesName = this._getSpeciesName(mon);
    this.feedbackMsg = `Rating "${getDisplayName(mon)}" (${speciesName}) — enter up to 12 characters.`;
    audio.playSelect?.();
    this.render(this.state);
    this._focusInput();
  }

  _resetToSpecies() {
    const mon = this.state?.party?.[this.selectedIdx];
    if (!mon) return;
    const speciesName = this._getSpeciesName(mon);
    this._pendingReset = true;
    this.draftName = speciesName.slice(0, 12);
    audio.playSelect?.();
    const inputEl = this.el.querySelector('#nr-nickname-input');
    if (inputEl) {
      inputEl.value = this.draftName;
      const counter = this.el.querySelector('#nr-char-count');
      if (counter) counter.textContent = `${this.draftName.length} / 12`;
      this._focusInput();
    }
    const statusEl = this.el.querySelector('#nr-feedback');
    this.feedbackMsg = `Reset to "${speciesName}" — click Save to confirm!`;
    if (statusEl) statusEl.textContent = this.feedbackMsg;
  }

  _saveNickname() {
    const party = this.state?.party || [];
    const mon = party[this.selectedIdx];
    if (!mon) return;

    const speciesName = this._getSpeciesName(mon);
    const inputEl = this.el.querySelector('#nr-nickname-input');
    const raw = inputEl ? inputEl.value : this.draftName;
    const trimmed = String(raw ?? '').trim().slice(0, 12);

    const isReset =
      this._pendingReset ||
      !trimmed ||
      trimmed.toLowerCase() === speciesName.slice(0, 12).toLowerCase() &&
        speciesName.length > 12 ||
      trimmed === speciesName;

    const finalName = isReset ? speciesName : trimmed;

    if (this.callbacks.onRename) {
      const res = this.callbacks.onRename(this.selectedIdx, finalName);
      if (res === false) return;
    } else {
      mon.nickname = finalName === speciesName ? null : finalName;
    }

    this._pendingReset = false;
    this.draftName = finalName.slice(0, 12);
    audio.playBadge?.() ?? audio.playSelect?.();
    this.feedbackMsg =
      finalName === speciesName
        ? `Restored ${speciesName}'s original species name!`
        : `Ah! "${finalName}" — what a truly fine nickname for ${speciesName}!`;
    this.callbacks.onChange?.();
    this.render(this.state);
  }

  render(state = this.state) {
    if (!this.isOpen || !state) return;
    this.state = state;
    const party = Array.isArray(state.party) ? state.party : [];

    if (party.length === 0) {
      this.el.innerHTML = `
        <div class="modal-card nr-card" role="dialog" aria-modal="true" aria-label="Name Rater">
          <div class="modal-header">
            <div>
              <h2>🏷️ Name Rater</h2>
              <div class="muted" id="nr-feedback">${escapeHtml(this.feedbackMsg)}</div>
            </div>
            <div class="modal-header-right">
              <button type="button" class="hud-btn close" id="btn-nr-close">[ESC] LEAVE</button>
            </div>
          </div>
          <div class="pc-empty muted">Your party has no Copollamon right now.</div>
        </div>
      `;
      this.el.querySelector('#btn-nr-close')?.addEventListener('click', () => {
        audio.playSelect?.();
        this.close();
      });
      return;
    }

    if (this.selectedIdx < 0 || this.selectedIdx >= party.length) {
      this.selectedIdx = 0;
      this.draftName = this._getInitialDraft(party[0]);
    }

    const selectedMon = party[this.selectedIdx];
    const selectedSpecies = this._getSpeciesName(selectedMon);
    const primaryType =
      selectedMon.types?.[0] || SPECIES[selectedMon.speciesId]?.types?.[0] || 'Normal';
    const typeStyle = TYPE_COLORS[primaryType] || TYPE_COLORS.Normal;

    const listHtml = party
      .map((mon, idx) => {
        const displayName = getDisplayName(mon);
        const speciesName = this._getSpeciesName(mon);
        const isNicknamed =
          typeof mon.nickname === 'string' &&
          mon.nickname.trim().length > 0 &&
          mon.nickname.trim() !== speciesName;
        const isSelected = idx === this.selectedIdx;

        return `
          <button
            type="button"
            class="nr-party-item ${isSelected ? 'selected' : ''}"
            data-nr-idx="${idx}"
          >
            <div class="nr-party-meta">
              <span class="nr-party-name">${idx === 0 ? '👑 ' : ''}${escapeHtml(displayName)}</span>
              <span class="nr-party-sub">
                ${escapeHtml(speciesName)}${isNicknamed ? ' · Nicknamed' : ''}
              </span>
            </div>
            <span class="shop-cat-pill heal-tag">Lv.${mon.level ?? 1}</span>
          </button>
        `;
      })
      .join('');

    this.el.innerHTML = `
      <div class="modal-card nr-card" role="dialog" aria-modal="true" aria-label="Name Rater">
        <div class="modal-header">
          <div>
            <h2>🏷️ Lavender Name Rater</h2>
            <div class="muted" id="nr-feedback">${escapeHtml(this.feedbackMsg)}</div>
          </div>
          <div class="modal-header-right">
            <button type="button" class="hud-btn close" id="btn-nr-close">[ESC] CANCEL</button>
          </div>
        </div>

        <div class="nr-layout">
          <div class="nr-party-list" role="listbox" aria-label="Party Copollamon">
            ${listHtml}
          </div>

          <div class="nr-editor">
            <div class="nr-editor-top">
              <div>
                <strong>${escapeHtml(getDisplayName(selectedMon))}</strong>
                <div class="muted">Species: ${escapeHtml(selectedSpecies)} · Lv.${selectedMon.level ?? 1}</div>
              </div>
              <span
                class="nr-type-pill"
                style="background:${escapeHtml(typeStyle.bg)};color:${escapeHtml(typeStyle.text)}"
              >${escapeHtml(primaryType)}</span>
            </div>

            <div class="nr-input-wrap">
              <div class="nr-input-label-row">
                <label for="nr-nickname-input">NICKNAME</label>
                <span id="nr-char-count">${this.draftName.length} / 12</span>
              </div>
              <input
                id="nr-nickname-input"
                class="nr-input"
                type="text"
                maxlength="12"
                autocomplete="off"
                spellcheck="false"
                value="${escapeHtml(this.draftName)}"
                placeholder="${escapeHtml(selectedSpecies.slice(0, 12))}"
              />
              <div class="muted">Up to 12 characters. Leave blank or reset to restore "${escapeHtml(selectedSpecies)}".</div>
            </div>

            <div class="nr-actions">
              <button type="button" class="action-btn secondary" id="btn-nr-reset">↺ Reset to Species</button>
              <button type="button" class="action-btn ghost" id="btn-nr-cancel">Cancel</button>
              <button type="button" class="action-btn primary-cta" id="btn-nr-save">✔ Save Name</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.el.querySelector('#btn-nr-close')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.close();
    });
    this.el.querySelector('#btn-nr-cancel')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.close();
    });
    this.el.querySelector('#btn-nr-reset')?.addEventListener('click', () => this._resetToSpecies());
    this.el.querySelector('#btn-nr-save')?.addEventListener('click', () => this._saveNickname());

    this.el.querySelectorAll('[data-nr-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._selectParty(Number(btn.dataset.nrIdx));
      });
    });

    const inputEl = this.el.querySelector('#nr-nickname-input');
    inputEl?.addEventListener('input', () => {
      this._pendingReset = false;
      this.draftName = inputEl.value.slice(0, 12);
      if (inputEl.value !== this.draftName) inputEl.value = this.draftName;
      const counter = this.el.querySelector('#nr-char-count');
      if (counter) counter.textContent = `${this.draftName.length} / 12`;
    });
    this._cursor.sync();
  }
}
