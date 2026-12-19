import { audio } from '../engine/audio.js';
import { BADGE_LIST } from '../data/trainers.js';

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
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.focusIdx = 0;
    this._items = [];

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });

    // Capture phase + stopImmediatePropagation: the key that picks SAVE/EXIT must not
    // also reach the overworld/interior listeners (which would enter the faced door or
    // talk to the faced NPC once the menu has closed).
    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      const btns = this.el.querySelectorAll('.start-menu-item');
      const count = btns.length || 9;
      const consume = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        consume();
        this.focusIdx = (this.focusIdx + 1) % count;
        this._syncFocusClass();
        audio.playSelect?.();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        consume();
        this.focusIdx = (this.focusIdx + count - 1) % count;
        this._syncFocusClass();
        audio.playSelect?.();
      } else if (e.code === 'Enter' || e.code === 'KeyF' || e.code === 'Space' || e.code === 'KeyZ') {
        consume();
        if (e.repeat) return;
        btns[this.focusIdx]?.click();
      } else if (e.code === 'Escape' || e.code === 'KeyM' || e.code === 'KeyX') {
        consume();
        if (e.repeat) return;
        audio.playSelect?.();
        this.close();
      }
    };
    window.addEventListener('keydown', this._onKeyDown, true);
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
    const descEl = this.el.querySelector('#start-menu-desc');
    if (descEl && this._items[this.focusIdx]) {
      descEl.textContent = this._items[this.focusIdx].desc;
    }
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
    if (!this.isOpen) return;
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
      { id: 'save', icon: '💾', label: 'SAVE', meta: '', desc: 'Save your adventure progress right now.' },
      { id: 'options', icon: '⚙️', label: 'OPTION', meta: '', desc: 'Adjust text speed, battle rules, graphics & audio.' },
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
                  class="start-menu-item ${idx === this.focusIdx ? 'focused' : ''} ${item.cls || ''}"
                  data-menu-action="${item.id}"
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
        <div class="start-menu-footer" id="start-menu-desc">${escapeHtml(this._items[this.focusIdx]?.desc || '')}</div>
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
