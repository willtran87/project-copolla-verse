import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { announce } from '../engine/accessibility.js';
import { BADGE_LIST } from '../data/trainers.js';
import { HelpUI } from './helpUI.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class StartMenuUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    this.el = document.createElement('div');
    this.el.className = 'start-menu-backdrop hidden';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-label', 'Start Menu');
    this.rootEl.appendChild(this.el);

    this._menuOpen = false;
    this.state = null;
    this.focusIdx = 0;
    this._items = [];
    /** Lazily created Controls & Help screen (used when no `onHelp` handler is supplied). */
    this.helpUI = null;
    this._lastSource = 'keyboard';
    this._returnFromHelp = false;

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });

    // Keys arrive through the input router (layer pushed in open(), popped in close()), so
    // the key that picks SAVE/EXIT can't also reach the world once the menu has closed.
    this._popLayer = null;
    this._onKeyDown = (e, ctx) => {
      if (!this._menuOpen) return;
      const btns = this.el.querySelectorAll('.start-menu-item');
      const count = btns.length || 10;
      if (ctx.is('down')) {
        e.preventDefault();
        this.focusIdx = (this.focusIdx + 1) % count;
        this._syncFocusClass(true);
        audio.playSelect?.();
      } else if (ctx.is('up')) {
        e.preventDefault();
        this.focusIdx = (this.focusIdx + count - 1) % count;
        this._syncFocusClass(true);
        audio.playSelect?.();
      } else if (ctx.is('confirm')) {
        e.preventDefault();
        if (ctx.repeat) return;
        this._lastSource = ctx.source || 'keyboard';
        btns[this.focusIdx]?.click();
      } else if (ctx.isAny('cancel', 'menu')) {
        e.preventDefault();
        audio.playSelect?.();
        this.close();
      } else if (ctx.code === 'Tab') {
        e.preventDefault();
      }
    };
  }

  /**
   * True while the menu, or the HELP screen opened from it, is showing. HELP counts as part of
   * the Start Menu so the game-state machine (OVERLAY) keeps the world paused while it is up.
   */
  get isOpen() {
    return this._menuOpen || Boolean(this.helpUI?.isOpen);
  }

  open(state = null, { focusId = null } = {}) {
    this.state = state;
    this._menuOpen = true;
    this.focusIdx = 0;
    this._lastSource = 'keyboard';
    this.el.classList.remove('hidden');
    this._popLayer?.();
    this._popLayer = input.pushLayer('startMenu', this._onKeyDown, { isActive: () => this._menuOpen });
    audio.playMenuOpen?.() ?? audio.playSelect?.();
    this.render();
    if (focusId) {
      const idx = this._items.findIndex((it) => it.id === focusId);
      if (idx >= 0) {
        this.focusIdx = idx;
        this._syncFocusClass();
      }
    }
    const item = this._items[this.focusIdx];
    announce(`Start Menu. ${item ? `${this._plainLabel(item)}. ${item.desc}` : ''}`);
  }

  close() {
    const helpWasOpen = Boolean(this.helpUI?.isOpen);
    if (helpWasOpen) {
      // Closing from outside (e.g. closeAllModals) while HELP is up: close everything.
      this._returnFromHelp = false;
      this.helpUI.close();
    }
    if (!this._menuOpen) {
      if (helpWasOpen) this.handlers.onClose?.();
      return;
    }
    this._hideMenu();
    this.handlers.onClose?.();
  }

  _hideMenu() {
    this._menuOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.el.classList.add('hidden');
  }

  /** HELP: use the host's `onHelp` if given, otherwise show the built-in help screen. */
  _openHelp() {
    if (typeof this.handlers.onHelp === 'function') {
      this.close();
      this.handlers.onHelp({ source: this._lastSource });
      return;
    }
    if (!this.helpUI) {
      this.helpUI = new HelpUI(this.rootEl, {
        onClose: () => {
          if (this._returnFromHelp) this.open(this.state, { focusId: 'help' });
        },
      });
    }
    this._hideMenu();
    this._returnFromHelp = true;
    this.helpUI.open({ source: this._lastSource });
  }

  _plainLabel(item) {
    return item.id === 'trainercard' ? `${String(this.state?.playerName || 'JOE').toUpperCase()} trainer card` : item.label;
  }

  _syncFocusClass(speak = false) {
    this.el.querySelectorAll('.start-menu-item').forEach((btn, i) => {
      const focused = i === this.focusIdx;
      btn.classList.toggle('focused', focused);
      btn.classList.toggle('kb-focus', focused);
      if (focused) btn.setAttribute('aria-current', 'true');
      else btn.removeAttribute('aria-current');
      const cursorEl = btn.querySelector('.start-menu-cursor');
      if (cursorEl) {
        cursorEl.textContent = focused ? '▶' : '';
      }
    });
    const descEl = this.el.querySelector('#start-menu-desc');
    const item = this._items[this.focusIdx];
    if (descEl && item) {
      descEl.textContent = item.desc;
    }
    if (speak && item) announce(`${this._plainLabel(item)}. ${item.desc}`);
  }

  _hasBadge(badges, id) {
    if (badges instanceof Set) return badges.has(id);
    if (Array.isArray(badges)) return badges.includes(id);
    return false;
  }

  _badgeCount(badges) {
    if (badges instanceof Set) return badges.size;
    if (Array.isArray(badges)) return badges.length;
    return 0;
  }

  render() {
    if (!this._menuOpen) return;
    const s = this.state || {};
    const playerName = String(s.playerName || 'JOE').toUpperCase();
    const money = Math.max(0, Math.floor(Number(s.money ?? 0)));
    const party = Array.isArray(s.party) ? s.party : [];
    const totalBadges = BADGE_LIST.length || 8;
    const badgesCount = this._badgeCount(s.badges);

    const partyPipsHtml = Array.from({ length: 6 }, (_, idx) => {
      const c = party[idx];
      if (!c) return '<span class="pkball-pip empty" title="Empty Slot"></span>';
      const alive = (c.hp ?? 0) > 0;
      return `<span class="pkball-pip ${alive ? 'alive' : 'fainted'}" title="${escapeHtml(c.nickname || c.name || 'Copollamon')}"></span>`;
    }).join('');

    const badgePipsHtml = (BADGE_LIST.length ? BADGE_LIST : Array.from({ length: 8 }, (_, i) => ({ id: i }))).map((b) => {
      const earned = BADGE_LIST.length ? this._hasBadge(s.badges, b.id) : false;
      const badgeIconUrl = b.iconUrl ? `./${String(b.iconUrl).replace(/^\/+/, '')}` : '';
      if (badgeIconUrl) {
        return `<img src="${escapeHtml(badgeIconUrl)}" alt="${escapeHtml(b.name || 'Gym Badge')}" title="${escapeHtml(b.name || 'Gym Badge')}" style="width:15px;height:15px;object-fit:contain;vertical-align:middle;${earned ? '' : 'filter:grayscale(1) opacity(0.32)'}" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline-block'" /><span class="start-badge-pip ${earned ? 'earned' : ''}" style="display:none" title="${escapeHtml(b.name || 'Gym Badge')}"></span>`;
      }
      return `<span class="start-badge-pip ${earned ? 'earned' : ''}" title="${escapeHtml(b.name || 'Gym Badge')}"></span>`;
    }).join('');

    this._items = [
      { id: 'joedex', icon: '📖', label: 'JOEDEX', meta: 'TAB', desc: 'Browse all 151 Copollamons, 3D models & cries.' },
      { id: 'party', icon: '🔴', label: 'JOE-TEAM', meta: `${party.length}/6`, desc: 'Inspect party HP, moves, summaries & swap lead.' },
      { id: 'bag', icon: '🎒', label: 'BAG', meta: 'B', desc: 'Use Medicine, Joeballs, Stones, TMs & Key Items.' },
      { id: 'trainercard', icon: '🪪', label: escapeHtml(playerName), meta: 'CARD', desc: 'View Trainer Card, play time & Copolla Gym Badges.' },
      { id: 'townmap', icon: '🗺️', label: 'TOWN MAP', meta: 'FLY', desc: 'Explore Copolla landmarks & Fly to visited towns.' },
      { id: 'save', icon: '💾', label: 'SAVE', meta: 'MANUAL', desc: 'Save your progress to the intentional Manual Save slot.' },
      { id: 'load', icon: '📂', label: 'LOAD', meta: 'SLOTS', desc: 'Load your Manual Save or Auto Save slot.' },
      { id: 'options', icon: '⚙️', label: 'OPTION', meta: '', desc: 'Adjust text speed, battle rules, graphics & audio.' },
      { id: 'help', icon: '❔', label: 'HELP', meta: '', desc: 'See the controls for keyboard, gamepad & touch, plus tips.' },
      { id: 'title', icon: '🏠', label: 'TITLE', meta: '', desc: 'Return to the title screen.' },
      { id: 'close', icon: '✕', label: 'EXIT', meta: 'ESC', cls: 'danger', desc: 'Close menu and return to the adventure.' },
    ];

    this.el.innerHTML = `
      <div class="start-menu-panel" role="menu" aria-label="Start Menu">
        <div class="start-menu-header">
          <div class="start-menu-title-row">
            <div class="start-menu-player">${escapeHtml(playerName)}</div>
            <div class="start-menu-money">₽${money.toLocaleString()}</div>
          </div>
          <div class="start-menu-stats">
            <div class="hud-party-pips" aria-label="Party Status">${partyPipsHtml}</div>
            <div class="start-menu-badges" title="Badges ${badgesCount}/${totalBadges}">
              <span>BADGES ${badgesCount}/${totalBadges}</span>
              ${badgePipsHtml}
            </div>
          </div>
        </div>
        <div class="start-menu-list">
          ${this._items
            .map(
              (item, idx) => `
                <button
                  type="button"
                  role="menuitem"
                  class="start-menu-item ${idx === this.focusIdx ? 'focused kb-focus' : ''} ${item.cls || ''}"
                  data-menu-action="${item.id}"
                  ${idx === this.focusIdx ? 'aria-current="true"' : ''}
                  aria-describedby="start-menu-desc"
                >
                  <span class="start-menu-left">
                    <span class="start-menu-cursor" aria-hidden="true">${idx === this.focusIdx ? '▶' : ''}</span>
                    <span class="start-menu-icon" aria-hidden="true">${item.icon}</span>
                    <span>${item.label}</span>
                  </span>
                  ${item.meta ? `<span class="start-menu-meta">${item.meta}</span>` : ''}
                </button>
              `
            )
            .join('')}
        </div>
        <div class="start-menu-footer" id="start-menu-desc" aria-hidden="true">${escapeHtml(this._items[this.focusIdx]?.desc || '')}</div>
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
        if (action === 'help') {
          this._openHelp();
          return;
        }
        this.close();
        if (action === 'joedex') this.handlers.onJoedex?.();
        else if (action === 'party') (this.handlers.onParty || this.handlers.onJoeTeam)?.();
        else if (action === 'bag') this.handlers.onBag?.();
        else if (action === 'townmap') (this.handlers.onTownMap || this.handlers.onMap)?.();
        else if (action === 'trainercard') this.handlers.onTrainerCard?.();
        else if (action === 'save') this.handlers.onSave?.();
        else if (action === 'load') this.handlers.onLoad?.();
        else if (action === 'options') this.handlers.onOptions?.();
        else if (action === 'title') (this.handlers.onTitleScreen || this.handlers.onTitle)?.();
      });
    });
  }
}
