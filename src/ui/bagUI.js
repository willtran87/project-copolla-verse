import { ITEMS, ITEM_LIST } from '../data/items.js';
import { TYPE_COLORS, STATUS_INFO } from '../data/types.js';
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
    this.activeTab = 'medicine'; // 'medicine' | 'balls'
    this.selectedItemId = null;
    this.feedback = 'Select a medicine item to heal or cure a party creature.';
  }

  open(state) {
    this.isOpen = true;
    this.state = state;
    this.selectedItemId = null;
    this.feedback = 'Select a medicine item to heal or cure a party creature.';
    this.el.classList.remove('hidden');
    this.render(state);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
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

  render(state = this.state) {
    if (!this.isOpen || !state) return;
    this.state = state;
    const bag = state.bag || {};
    const party = state.party || [];

    const filteredItems = ITEM_LIST.filter((item) =>
      this.activeTab === 'balls' ? item.category === 'ball' : item.category !== 'ball'
    );

    const itemsHtml = filteredItems
      .map((item) => {
        const count = bag[item.id] ?? 0;
        const selected = this.selectedItemId === item.id;
        const icon = item.icon || (item.category === 'ball' ? '🔴' : '🧪');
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
                <div class="muted">${item.desc || ''}</div>
              </div>
            </div>
            <span class="bag-qty">×${count}</span>
          </button>
        `;
      })
      .join('');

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
              <div class="hp-mini-track"><div class="hp-mini-fill" style="width:${pct}%"></div></div>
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
            <button class="hud-btn ${this.activeTab === 'medicine' ? 'active' : ''}" id="tab-bag-med">Medicine</button>
            <button class="hud-btn ${this.activeTab === 'balls' ? 'active' : ''}" id="tab-bag-balls">Joeballs</button>
            <button class="hud-btn close" id="btn-close-bag">✕ Close (Esc)</button>
          </div>
        </div>

        <div class="bag-body">
          <div class="bag-items-col">
            ${itemsHtml}
            ${
              this.activeTab === 'balls'
                ? `<div class="muted bag-note">Joeballs can be thrown during wild or legendary encounters!</div>`
                : ''
            }
          </div>
          <div class="bag-party-col">
            <h3>Party (${party.length}/6)</h3>
            <div class="bag-party-list">${partyHtml}</div>
          </div>
        </div>
      </div>
    `;

    this.el.querySelector('#btn-close-bag')?.addEventListener('click', () => this.close());
    this.el.querySelector('#tab-bag-med')?.addEventListener('click', () => {
      audio.playSelect();
      this.activeTab = 'medicine';
      this.selectedItemId = null;
      this.render(this.state);
    });
    this.el.querySelector('#tab-bag-balls')?.addEventListener('click', () => {
      audio.playSelect();
      this.activeTab = 'balls';
      this.selectedItemId = null;
      this.render(this.state);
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
