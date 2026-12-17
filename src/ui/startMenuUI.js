import { audio } from '../engine/audio.js';
import { BADGE_LIST } from '../data/trainers.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ensureStartMenuStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-startmenu-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-startmenu-styles';
  style.textContent = `
    :where(.start-menu-backdrop) {
      position: fixed; inset: 0; pointer-events: auto; z-index: 25;
      background: rgba(15, 15, 18, 0.32);
      display: flex; justify-content: flex-end; align-items: flex-start;
      padding: 18px 22px;
    }
    :where(.start-menu-panel) {
      width: min(290px, 88vw);
      background: #f8f8f0;
      color: #181818;
      border: 3px solid #181818;
      box-shadow: inset 0 0 0 3px #f8f8f0, inset 0 0 0 6px #181818, 4px 4px 0 rgba(24, 24, 24, 0.35);
      border-radius: 4px;
      padding: 16px 16px 14px;
      display: flex; flex-direction: column; gap: 10px;
    }
  `;
  document.head.appendChild(style);
}

export class StartMenuUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    ensureStartMenuStyles();

    this.el = document.createElement('div');
    this.el.className = 'start-menu-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.focusIdx = 0;

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      const btns = this.el.querySelectorAll('.start-menu-item');
      const count = btns.length || 9;
      if (e.code === 'ArrowDown') {
        e.preventDefault();
        this.focusIdx = (this.focusIdx + 1) % count;
        this._syncFocusClass();
        audio.playSelect?.();
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        this.focusIdx = (this.focusIdx + count - 1) % count;
        this._syncFocusClass();
        audio.playSelect?.();
      } else if (e.code === 'Enter' || e.code === 'KeyF') {
        if (e.repeat) return;
        if (btns[this.focusIdx]) {
          e.preventDefault();
          e.stopPropagation();
          btns[this.focusIdx].click();
        }
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  open(state = null) {
    this.state = state;
    this.isOpen = true;
    this.focusIdx = 0;
    this.el.classList.remove('hidden');
    audio.playMenuOpen?.() ?? audio.playSelect?.();
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _syncFocusClass() {
    this.el.querySelectorAll('.start-menu-item').forEach((btn, i) => {
      const focused = i === this.focusIdx;
      btn.classList.toggle('focused', focused);
      const cursorEl = btn.querySelector('.start-menu-cursor');
      if (cursorEl) {
        cursorEl.textContent = focused ? '▶' : '';
      }
    });
  }

  _badgeCount(badges) {
    if (badges instanceof Set) return badges.size;
    if (Array.isArray(badges)) return badges.length;
    return 0;
  }

  render() {
    if (!this.isOpen) return;
    const s = this.state || {};
    const playerName = String(s.playerName || 'JOE').toUpperCase();
    const money = Math.max(0, Math.floor(Number(s.money ?? 0)));
    const badges = this._badgeCount(s.badges);

    const items = [
      { id: 'joedex', label: 'JOEDEX', meta: 'TAB' },
      { id: 'party', label: 'JOE-TEAM', meta: `${s.party?.length ?? 0}/6` },
      { id: 'bag', label: 'ITEM', meta: 'B' },
      { id: 'trainercard', label: escapeHtml(playerName), meta: '' },
      { id: 'townmap', label: 'TOWN MAP', meta: '' },
      { id: 'save', label: 'SAVE', meta: '' },
      { id: 'options', label: 'OPTION', meta: '' },
      { id: 'title', label: 'TITLE', meta: '' },
      { id: 'close', label: 'EXIT', meta: 'ESC', cls: 'danger' },
    ];

    this.el.innerHTML = `
      <div class="start-menu-panel" role="menu" aria-label="Start Menu">
        <div class="start-menu-header">
          <div class="start-menu-player">${escapeHtml(playerName)}</div>
          <div class="start-menu-stats">
            <span>BADGES ${badges}/${BADGE_LIST.length || 8}</span>
            <span>P${money.toLocaleString()}</span>
          </div>
        </div>
        <div class="start-menu-list">
          ${items
            .map(
              (item, idx) => `
                <button
                  type="button"
                  class="start-menu-item ${idx === this.focusIdx ? 'focused' : ''} ${item.cls || ''}"
                  data-menu-action="${item.id}"
                >
                  <span class="start-menu-left">
                    <span class="start-menu-cursor" aria-hidden="true">${idx === this.focusIdx ? '▶' : ''}</span>
                    <span>${item.label}</span>
                  </span>
                  ${item.meta ? `<span class="start-menu-meta">${item.meta}</span>` : ''}
                </button>
              `
            )
            .join('')}
        </div>
      </div>
    `;

    this.el.querySelectorAll('[data-menu-action]').forEach((btn, idx) => {
      btn.addEventListener('mouseenter', () => {
        this.focusIdx = idx;
        this._syncFocusClass();
      });
      btn.addEventListener('click', () => {
        const action = btn.dataset.menuAction;
        audio.playSelect?.();
        if (action === 'close') {
          this.close();
          return;
        }
        this.close();
        if (action === 'joedex') this.handlers.onJoedex?.();
        else if (action === 'party') (this.handlers.onParty || this.handlers.onJoeTeam)?.();
        else if (action === 'bag') this.handlers.onBag?.();
        else if (action === 'townmap') (this.handlers.onTownMap || this.handlers.onMap)?.();
        else if (action === 'trainercard') this.handlers.onTrainerCard?.();
        else if (action === 'save') this.handlers.onSave?.();
        else if (action === 'options') this.handlers.onOptions?.();
        else if (action === 'title') (this.handlers.onTitleScreen || this.handlers.onTitle)?.();
      });
    });
  }
}
