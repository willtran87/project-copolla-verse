import { ITEMS, SHOP_ITEM_IDS } from '../data/items.js';
import { audio } from '../engine/audio.js';

export class ShopUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;
    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.feedbackMsg = '';
  }

  open(state) {
    this.isOpen = true;
    this.state = state;
    this.feedbackMsg = 'Welcome to Joe-Mart! Stock up for your adventure.';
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

  _tryBuy(itemId, qty) {
    const item = ITEMS[itemId];
    if (!item || !this.state) return;
    const totalCost = item.price * qty;
    if ((this.state.money ?? 0) < totalCost) {
      audio.playCatchFail();
      this.feedbackMsg = `Not enough ₽! Need ₽${totalCost} for ${qty}× ${item.name}.`;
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

    const rowsHtml = SHOP_ITEM_IDS.map((id) => {
      const item = ITEMS[id];
      if (!item) return '';
      const owned = this._getOwned(id);
      const canBuy1 = money >= item.price;
      const canBuy5 = money >= item.price * 5;
      const badgeCls = item.category === 'ball' ? 'ball-tag' : 'heal-tag';
      const icon = item.icon || (item.category === 'ball' ? '🔴' : '🧪');

      return `
        <div class="shop-item-row">
          <div class="shop-item-icon">${icon}</div>
          <div class="shop-item-info">
            <div class="shop-item-top">
              <strong>${item.name}</strong>
              <span class="shop-cat-pill ${badgeCls}">${item.category === 'ball' ? 'Joeball' : 'Medicine'}</span>
              <span class="shop-owned">Owned: <b>${owned}</b></span>
            </div>
            <div class="muted">${item.desc || ''}</div>
          </div>
          <div class="shop-item-actions">
            <div class="shop-price">₽${item.price}</div>
            <div class="shop-buy-btns">
              <button class="action-btn secondary" data-buy="${id}" data-qty="1" ${canBuy1 ? '' : 'disabled'}>Buy ×1</button>
              <button class="action-btn" data-buy="${id}" data-qty="5" ${canBuy5 ? '' : 'disabled'}>×5 (₽${item.price * 5})</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    this.el.innerHTML = `
      <div class="modal-card shop-card">
        <div class="modal-header">
          <div>
            <h2>🏪 Copolla Joe-Mart</h2>
            <div class="muted">${this.feedbackMsg}</div>
          </div>
          <div class="modal-header-right">
            <div class="money-pill">₽ ${money.toLocaleString()}</div>
            <button class="hud-btn close" id="btn-close-shop">✕ Leave (Esc)</button>
          </div>
        </div>
        <div class="shop-list">${rowsHtml}</div>
      </div>
    `;

    this.el.querySelector('#btn-close-shop')?.addEventListener('click', () => this.close());
    this.el.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._tryBuy(btn.dataset.buy, Number(btn.dataset.qty));
      });
    });
  }
}
