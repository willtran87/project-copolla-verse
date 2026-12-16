import { ITEMS, SHOP_ITEM_IDS } from '../data/items.js';
import { audio } from '../engine/audio.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class ShopUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;
    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.activeFilter = 'all'; // 'all' | 'ball' | 'supplies'
    this.feedbackMsg = '';

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });
  }

  open(state) {
    this.isOpen = true;
    this.state = state;
    this.activeFilter = 'all';
    this.feedbackMsg = 'Welcome to Joe-Mart! Stock up on Joeballs, Medicine, Status Cures, Ether & Repel.';
    this.el.classList.remove('hidden');
    this.render(state);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _getOwned(itemId) {
    return this.state?.bag?.[itemId] ?? 0;
  }

  _getItemBadge(item) {
    if (item.category === 'ball') {
      return { cls: 'ball-tag', label: 'Joeball', icon: item.icon || '🔴' };
    }
    if (item.repelSteps) {
      return { cls: 'heal-tag', label: 'Field', icon: item.icon || '🛡️' };
    }
    if (item.restorePp) {
      return { cls: 'heal-tag', label: 'PP Restore', icon: item.icon || '💧' };
    }
    if (item.curesStatus || item.curesStatusType) {
      return { cls: 'heal-tag', label: 'Status Cure', icon: item.icon || '💊' };
    }
    if (item.revive) {
      return { cls: 'heal-tag', label: 'Revive', icon: item.icon || '✨' };
    }
    return { cls: 'heal-tag', label: 'Medicine', icon: item.icon || '🧪' };
  }

  _tryBuy(itemId, qty) {
    const item = ITEMS[itemId];
    if (!item || !this.state || item.notForSale || item.price <= 0) return;
    const totalCost = item.price * qty;
    if ((this.state.money ?? 0) < totalCost) {
      audio.playCatchFail();
      this.feedbackMsg = `Not enough ₽! Need ₽${totalCost.toLocaleString()} for ${qty}× ${item.name}.`;
      this.render(this.state);
      return;
    }

    if (this.handlers.onBuy) {
      this.handlers.onBuy(itemId, qty);
    } else {
      if (!this.state.bag) this.state.bag = {};
      this.state.money -= totalCost;
      this.state.bag[itemId] = (this.state.bag[itemId] ?? 0) + qty;
    }
    audio.playBuy?.() ?? audio.playSelect();
    this.feedbackMsg = `Bought ${qty}× ${item.name} for ₽${totalCost.toLocaleString()}!`;
    this.render(this.state);
  }

  render(state = this.state) {
    if (!this.isOpen || !state) return;
    this.state = state;
    const money = state.money ?? 0;

    const visibleIds = SHOP_ITEM_IDS.filter((id) => {
      const item = ITEMS[id];
      if (!item || item.notForSale || item.price <= 0) return false;
      if (this.activeFilter === 'ball') return item.category === 'ball';
      if (this.activeFilter === 'supplies') return item.category !== 'ball';
      return true;
    });

    const rowsHtml = visibleIds
      .map((id) => {
        const item = ITEMS[id];
        if (!item) return '';
        const owned = this._getOwned(id);
        const canBuy1 = money >= item.price;
        const canBuy5 = money >= item.price * 5;
        const badge = this._getItemBadge(item);

        return `
          <div class="shop-item-row">
            <div class="shop-item-icon">${badge.icon}</div>
            <div class="shop-item-info">
              <div class="shop-item-top">
                <strong>${escapeHtml(item.name)}</strong>
                <span class="shop-cat-pill ${badge.cls}">${escapeHtml(badge.label)}</span>
                <span class="shop-owned">Owned: <b>${owned}</b></span>
              </div>
              <div class="muted">${escapeHtml(item.desc || '')}</div>
            </div>
            <div class="shop-item-actions">
              <div class="shop-price">₽${item.price.toLocaleString()}</div>
              <div class="shop-buy-btns">
                <button class="action-btn secondary" data-buy="${id}" data-qty="1" ${canBuy1 ? '' : 'disabled'}>Buy ×1</button>
                <button class="action-btn" data-buy="${id}" data-qty="5" ${canBuy5 ? '' : 'disabled'}>×5 (₽${(item.price * 5).toLocaleString()})</button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    this.el.innerHTML = `
      <div class="modal-card shop-card">
        <div class="modal-header">
          <div>
            <h2>🏪 Copolla Joe-Mart</h2>
            <div class="muted">${escapeHtml(this.feedbackMsg)}</div>
          </div>
          <div class="modal-header-right">
            <div class="money-pill">₽ ${money.toLocaleString()}</div>
            <button class="hud-btn close" id="btn-close-shop">✕ Leave (Esc)</button>
          </div>
        </div>
        <div class="dex-tab-row" style="margin-bottom:12px">
          <button type="button" class="hud-btn ${this.activeFilter === 'all' ? 'active' : ''}" data-shop-filter="all">All Supplies</button>
          <button type="button" class="hud-btn ${this.activeFilter === 'ball' ? 'active' : ''}" data-shop-filter="ball">🔴 Joeballs</button>
          <button type="button" class="hud-btn ${this.activeFilter === 'supplies' ? 'active' : ''}" data-shop-filter="supplies">🧪 Medicine &amp; Field</button>
        </div>
        <div class="shop-list">${rowsHtml}</div>
      </div>
    `;

    this.el.querySelector('#btn-close-shop')?.addEventListener('click', () => this.close());
    this.el.querySelectorAll('[data-shop-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect?.();
        this.activeFilter = btn.dataset.shopFilter;
        this.render(this.state);
      });
    });
    this.el.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._tryBuy(btn.dataset.buy, Number(btn.dataset.qty));
      });
    });
  }
}
