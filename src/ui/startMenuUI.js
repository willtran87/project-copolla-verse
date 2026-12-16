import { audio } from '../engine/audio.js';

function ensureStartMenuStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-startmenu-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-startmenu-styles';
  style.textContent = `
    :where(.start-menu-backdrop) {
      position: fixed; inset: 0; pointer-events: auto; z-index: 25;
      background: rgba(2, 6, 23, 0.35); backdrop-filter: blur(3px);
      display: flex; justify-content: flex-end; align-items: flex-start;
      padding: 20px 24px;
    }
    :where(.start-menu-panel) {
      width: min(280px, 88vw);
      background: rgba(15, 23, 42, 0.96);
      border: 2px solid rgba(250, 204, 21, 0.5);
      border-radius: 18px;
      padding: 14px;
      box-shadow: 0 22px 50px rgba(0, 0, 0, 0.65);
      display: flex; flex-direction: column; gap: 10px;
    }
    :where(.start-menu-header) {
      display: flex; justify-content: space-between; align-items: center;
      padding-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.12);
    }
    :where(.start-menu-list) { display: flex; flex-direction: column; gap: 6px; }
    :where(.start-menu-item) {
      width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 10px 12px; border-radius: 11px;
      border: 1px solid rgba(255,255,255,0.1);
      background: rgba(255,255,255,0.06); color: #f8fafc;
      font-size: 13.5px; font-weight: 800; letter-spacing: 0.04em;
      cursor: pointer; text-align: left;
      transition: transform 0.1s ease, background 0.12s ease, border-color 0.12s ease;
    }
    :where(.start-menu-item:hover), :where(.start-menu-item.focused) {
      background: rgba(250, 204, 21, 0.18);
      border-color: #facc15;
      transform: translateX(-2px);
    }
    :where(.start-menu-item.danger) {
      background: rgba(239, 68, 68, 0.14);
      border-color: rgba(239, 68, 68, 0.35);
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
      if (e.code === 'ArrowDown') {
        e.preventDefault();
        this.focusIdx = (this.focusIdx + 1) % 9;
        this._syncFocusClass();
        audio.playSelect?.();
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        this.focusIdx = (this.focusIdx + 8) % 9;
        this._syncFocusClass();
        audio.playSelect?.();
      } else if (e.code === 'Enter') {
        const btns = this.el.querySelectorAll('.start-menu-item');
        if (btns[this.focusIdx]) {
          e.preventDefault();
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
      btn.classList.toggle('focused', i === this.focusIdx);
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
    const playerName = s.playerName || 'Joe';
    const money = s.money ?? 0;
    const badges = this._badgeCount(s.badges);

    const items = [
      { id: 'joedex', label: '📖 JOEDEX', key: 'Tab' },
      { id: 'party', label: '⚡ JOE-TEAM', key: `${s.party?.length ?? 0}/6` },
      { id: 'bag', label: '🎒 BAG', key: 'B' },
      { id: 'townmap', label: '🗺️ TOWN MAP', key: '' },
      { id: 'trainercard', label: '🪪 TRAINER CARD', key: '' },
      { id: 'save', label: '💾 SAVE', key: '' },
      { id: 'options', label: '⚙️ OPTIONS', key: '' },
      { id: 'title', label: '🏠 TITLE SCREEN', key: '' },
      { id: 'close', label: '✕ CLOSE', key: 'Esc', cls: 'danger' },
    ];

    this.el.innerHTML = `
      <div class="start-menu-panel" role="menu" aria-label="Start Menu">
        <div class="start-menu-header">
          <div>
            <strong>${playerName}</strong>
            <div class="muted">🏅 ${badges}/3 • ₽${money.toLocaleString()}</div>
          </div>
          <span class="brand-badge">START MENU</span>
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
                  <span>${item.label}</span>
                  ${item.key ? `<span class="muted">${item.key}</span>` : ''}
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
