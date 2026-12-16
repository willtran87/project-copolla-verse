import { ITEMS, ITEM_LIST } from '../data/items.js';
import { TYPE_COLORS, STATUS_INFO } from '../data/types.js';
import { BADGES } from '../data/trainers.js';
import { audio } from '../engine/audio.js';

export class BagUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;
    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.activeTab = 'medicine'; // 'balls' | 'medicine' | 'key'
    this.selectedItemId = null;
    this.feedback = 'Select a pocket or medicine item to heal a party Joe-creature.';
  }

  open(state, tab = null) {
    this.isOpen = true;
    this.state = state;
    if (tab) this.activeTab = tab;
    this.selectedItemId = null;
    this.feedback =
      this.activeTab === 'key'
        ? 'Key Items & Gym Badges earned on your Copolla Region journey.'
        : this.activeTab === 'balls'
        ? 'Joeballs can be thrown during wild or legendary encounters!'
        : 'Select a medicine item to heal or cure a party creature.';
    this.el.classList.remove('hidden');
    this.render(state);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _hpClass(pct) {
    if (pct > 50) return 'hp-high';
    if (pct > 22) return 'hp-mid';
    return 'hp-low';
  }

  _hasBadge(badges, id) {
    if (badges instanceof Set) return badges.has(id);
    if (Array.isArray(badges)) return badges.includes(id);
    return false;
  }

  _canUseOn(item, c) {
    if (!item || !c) return false;
    if (item.revive) return c.hp <= 0;
    if (c.hp <= 0) return false;
    if (item.curesStatus && item.heal) return c.hp < c.maxHp || Boolean(c.status);
    if (item.curesStatus) return Boolean(c.status);
    if (item.heal) return c.hp < c.maxHp;
    return false;
  }

  _applyItem(itemId, partyIdx) {
    const item = ITEMS[itemId];
    const c = this.state?.party?.[partyIdx];
    const count = this.state?.bag?.[itemId] ?? 0;
    if (!item || !c || count <= 0 || !this._canUseOn(item, c)) return;

    if (this.handlers.onUseItem) {
      const ok = this.handlers.onUseItem(itemId, partyIdx);
      if (ok === false) return;
    } else {
      this.state.bag[itemId] = Math.max(0, count - 1);
      if (item.revive) {
        c.hp = Math.max(1, Math.round(c.maxHp * 0.5));
        c.status = null;
      } else {
        if (item.heal) c.hp = Math.min(c.maxHp, c.hp + item.heal);
        if (item.curesStatus) c.status = null;
      }
    }

    audio.playHeal();
    this.feedback = `Used ${item.name} on ${c.name}!`;
    if ((this.state.bag?.[itemId] ?? 0) <= 0) {
      this.selectedItemId = null;
    }
    this.render(this.state);
  }

  _renderKeyItemsHtml(state) {
    const keyItems = Array.isArray(state.keyItems) && state.keyItems.length
      ? state.keyItems
      : ['town_map', 'running_shoes'];
    const badges = state.badges || [];
    const badgeList = Object.values(BADGES || {});
    const earnedCount = badgeList.filter((b) => this._hasBadge(badges, b.id)).length;

    const keyCards = [];
    if (keyItems.includes('town_map')) {
      keyCards.push(`
        <div class="bag-key-card">
          <div class="bag-item-left">
            <span class="bag-item-icon">🗺️</span>
            <div>
              <div><strong>Town Map</strong></div>
              <div class="muted">View all 4 Copolla Region biomes, routes, Gyms &amp; wild Joe-creatures.</div>
            </div>
          </div>
          <button class="action-btn" id="btn-bag-open-map">🗺️ Open Map</button>
        </div>
      `);
    }
    if (keyItems.includes('running_shoes')) {
      keyCards.push(`
        <div class="bag-key-card">
          <div class="bag-item-left">
            <span class="bag-item-icon">👟</span>
            <div>
              <div><strong>Running Shoes</strong></div>
              <div class="muted">Hold <b>Shift</b> while exploring to dash across Copolla Region!</div>
            </div>
          </div>
          <span class="key-equipped-pill">Equipped</span>
        </div>
      `);
    }

    const badgesHtml = badgeList
      .map((b) => {
        const earned = this._hasBadge(badges, b.id);
        return `
          <div class="bag-badge-chip ${earned ? 'earned' : 'locked'}" style="${earned && b.color ? `border-color:${b.color}` : ''}">
            <span class="bag-badge-icon">${earned ? '🏅' : '🔒'}</span>
            <div>
              <div><strong>${b.name}</strong></div>
              <div class="muted">${earned ? `${b.gym} • Earned` : `Defeat ${b.leader}`}</div>
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <div class="bag-key-pocket">
        <div class="bag-key-list">${keyCards.join('')}</div>
        <div class="bag-badges-section">
          <h4>Gym Badges (${earnedCount}/${badgeList.length})</h4>
          <div class="bag-badges-grid">${badgesHtml}</div>
        </div>
      </div>
    `;
  }

  render(state = this.state) {
    if (!this.isOpen || !state) return;
    this.state = state;
    const bag = state.bag || {};
    const party = state.party || [];

    let leftColHtml = '';
    if (this.activeTab === 'key') {
      leftColHtml = this._renderKeyItemsHtml(state);
    } else {
      const filteredItems = ITEM_LIST.filter((item) =>
        this.activeTab === 'balls' ? item.category === 'ball' : item.category !== 'ball'
      );

      const itemsHtml = filteredItems
        .map((item) => {
          const count = bag[item.id] ?? 0;
          const selected = this.selectedItemId === item.id;
          const icon = item.icon || (item.category === 'ball' ? '🔴' : '🧪');
          const detailDesc =
            item.category === 'ball'
              ? `${item.catchMult}× Catch • ${item.desc || ''}`
              : item.desc || '';
          return `
            <button
              class="bag-item-btn ${selected ? 'selected' : ''}"
              data-bag-item="${item.id}"
              ${count <= 0 ? 'disabled' : ''}
            >
              <div class="bag-item-left">
                <span class="bag-item-icon">${icon}</span>
                <div>
                  <div><strong>${item.name}</strong></div>
                  <div class="muted">${detailDesc}</div>
                </div>
              </div>
              <span class="bag-qty">×${count}</span>
            </button>
          `;
        })
        .join('');

      leftColHtml = `
        ${itemsHtml}
        ${
          this.activeTab === 'balls'
            ? `<div class="muted bag-note">Joeballs can be thrown during wild or legendary encounters!</div>`
            : ''
        }
      `;
    }

    const selectedItem = this.selectedItemId ? ITEMS[this.selectedItemId] : null;
    const partyHtml = party
      .map((c, idx) => {
        const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
        const tc = TYPE_COLORS[c.type] || TYPE_COLORS.Normal;
        const si = c.status ? STATUS_INFO?.[c.status] : null;
        const usable = selectedItem ? this._canUseOn(selectedItem, c) : false;

        return `
          <div class="bag-party-row">
            <div class="bag-party-info">
              <div class="bag-party-top">
                <strong>${c.name}</strong>
                <span class="type-pill" style="background:${tc.bg};color:${tc.text}">${c.type}</span>
                ${si ? `<span class="status-pill" style="background:${si.color}">${si.shortCode}</span>` : ''}
                <span class="lvl">Lv.${c.level}</span>
              </div>
              <div class="hp-mini-track"><div class="hp-mini-fill ${this._hpClass(pct)}" style="width:${pct}%"></div></div>
              <div class="muted">${c.hp}/${c.maxHp} HP ${c.hp <= 0 ? '• Fainted' : ''}</div>
            </div>
            ${
              selectedItem && this.activeTab === 'medicine'
                ? `<button class="action-btn ${usable ? 'heal-btn' : 'secondary'}" data-use-target="${idx}" ${
                    usable ? '' : 'disabled'
                  }>Use</button>`
                : ''
            }
          </div>
        `;
      })
      .join('');

    this.el.innerHTML = `
      <div class="modal-card bag-card">
        <div class="modal-header">
          <div>
            <h2>🎒 Trainer Bag</h2>
            <div class="muted">${this.feedback}</div>
          </div>
          <div class="dex-tab-row">
            <button class="hud-btn ${this.activeTab === 'balls' ? 'active' : ''}" id="tab-bag-balls">🔴 Joeballs</button>
            <button class="hud-btn ${this.activeTab === 'medicine' ? 'active' : ''}" id="tab-bag-med">🧪 Medicine</button>
            <button class="hud-btn ${this.activeTab === 'key' ? 'active' : ''}" id="tab-bag-key">🗝️ Key Items</button>
            <button class="hud-btn close" id="btn-close-bag">✕ Close (Esc)</button>
          </div>
        </div>

        <div class="bag-body">
          <div class="bag-items-col">
            ${leftColHtml}
          </div>
          <div class="bag-party-col">
            <h3>Party (${party.length}/6)</h3>
            <div class="bag-party-list">${partyHtml}</div>
          </div>
        </div>
      </div>
    `;

    this.el.querySelector('#btn-close-bag')?.addEventListener('click', () => this.close());
    this.el.querySelector('#tab-bag-balls')?.addEventListener('click', () => {
      audio.playSelect();
      this.activeTab = 'balls';
      this.selectedItemId = null;
      this.feedback = 'Joeballs can be thrown during wild or legendary encounters!';
      this.render(this.state);
    });
    this.el.querySelector('#tab-bag-med')?.addEventListener('click', () => {
      audio.playSelect();
      this.activeTab = 'medicine';
      this.selectedItemId = null;
      this.feedback = 'Select a medicine item to heal or cure a party creature.';
      this.render(this.state);
    });
    this.el.querySelector('#tab-bag-key')?.addEventListener('click', () => {
      audio.playSelect();
      this.activeTab = 'key';
      this.selectedItemId = null;
      this.feedback = 'Key Items & Gym Badges earned on your Copolla Region journey.';
      this.render(this.state);
    });
    this.el.querySelector('#btn-bag-open-map')?.addEventListener('click', () => {
      audio.playSelect();
      this.close();
      this.handlers.onOpenMap?.();
    });
    this.el.querySelectorAll('[data-bag-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.activeTab !== 'medicine') return;
        audio.playSelect();
        this.selectedItemId = btn.dataset.bagItem;
        const item = ITEMS[this.selectedItemId];
        this.feedback = `Choose a party creature to use ${item?.name} on.`;
        this.render(this.state);
      });
    });
    this.el.querySelectorAll('[data-use-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.selectedItemId) return;
        this._applyItem(this.selectedItemId, Number(btn.dataset.useTarget));
      });
    });
  }
}
