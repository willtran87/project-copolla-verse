import * as itemsData from '../data/items.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { KbCursor } from './kbCursor.js';

const { ITEMS, SHOP_ITEM_IDS, getItemIconUrl } = itemsData;

function getItemSellPrice(itemId) {
  if (typeof itemsData.getSellPrice === 'function') {
    return itemsData.getSellPrice(itemId);
  }
  const item = ITEMS[itemId];
  if (!item) return 0;
  return item.sellPrice ?? Math.floor((item.price || 0) * 0.5);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderItemIconHtml(itemId, name, fallbackEmoji = '📦') {
  const rawUrl = typeof getItemIconUrl === 'function' ? getItemIconUrl(itemId) : null;
  const iconSrc = rawUrl ? `./${String(rawUrl).replace(/^\/+/, '')}` : '';
  if (!iconSrc) {
    return `<span class="item-emoji-fallback">${fallbackEmoji}</span>`;
  }
  return `<img class="item-3d-thumb" src="${escapeHtml(iconSrc)}" alt="${escapeHtml(name || itemId)}" loading="lazy" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline'" /><span class="item-emoji-fallback" style="display:none">${fallbackEmoji}</span>`;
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
    this.activeMode = 'buy'; // 'buy' | 'sell'
    this.activeFilter = 'all'; // 'all' | 'ball' | 'supplies'
    this.shopTitle = '🏪 Copolla Joe-Mart';
    this.customItemIds = null;
    this.feedbackMsg = '';
    /** Keyboard quantity picker: { itemId, mode: 'buy'|'sell', n } while choosing a quantity. */
    this._qty = null;
    this._popLayer = null;
    this._kb = new KbCursor(
      () => this.el,
      '.shop-card [data-shop-mode], .shop-card [data-shop-filter], .shop-card #btn-close-shop, .shop-card [data-shop-row]',
      { preferred: () => this.el.querySelector('[data-shop-row]') || this.el.querySelector('[data-shop-mode].active') }
    ).trackPointer();
    this._onKey = (e, ctx) => this._handleKey(e, ctx);

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });
  }

  open(state, opts = {}) {
    this.isOpen = true;
    this._popLayer?.();
    this._popLayer = input.pushLayer('shop', this._onKey, { isActive: () => this.isOpen });
    this._kb.reset();
    this._qty = null;
    this.state = state;
    this.activeMode = 'buy';
    this.activeFilter = 'all';
    const rawTitle = typeof opts?.title === 'string' && opts.title.trim() ? opts.title.trim() : 'Copolla Joe-Mart';
    this.shopTitle = /^\p{Extended_Pictographic}/u.test(rawTitle) ? rawTitle : `🏪 ${rawTitle}`;
    this.customItemIds = Array.isArray(opts?.itemIds)
      ? opts.itemIds.filter((id) => typeof id === 'string' && Boolean(ITEMS[id]))
      : null;
    this.feedbackMsg = opts?.title
      ? /vending|drink|dept/i.test(rawTitle)
        ? `Welcome to ${rawTitle}! Ice-cold Joe-Cola & rooftop classics in stock — no scalpers allowed!`
        : `Welcome to Trader Joe's — I mean ${rawTitle}! Browse supplies below or sell spare items.`
      : "Welcome to Trader Joe's — I mean Joe-Mart! Stock up on Joeballs, Medicine & Field gear — or sell spare items!";
    this.el.classList.remove('hidden');
    this.render(state);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this._qty = null;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  /** Largest quantity the keyboard picker allows for an item in the current mode. */
  _maxQty(itemId, mode) {
    const item = ITEMS[itemId];
    if (!item) return 1;
    if (mode === 'sell') return Math.max(1, Math.min(99, this._getOwned(itemId)));
    const money = this.state?.money ?? 0;
    return Math.max(1, Math.min(99, Math.floor(money / Math.max(1, item.price || 1))));
  }

  _openQty(itemId) {
    const item = ITEMS[itemId];
    if (!item) return;
    audio.playSelect?.();
    this._qty = { itemId, mode: this.activeMode, n: 1 };
    this.render(this.state);
  }

  _confirmQty() {
    const q = this._qty;
    if (!q) return;
    this._qty = null;
    if (q.mode === 'sell') this._trySell(q.itemId, q.n);
    else this._tryBuy(q.itemId, q.n);
  }

  _qtyHtml(itemId, unitPrice) {
    const q = this._qty;
    if (!q || q.itemId !== itemId || q.mode !== this.activeMode) return '';
    const verb = q.mode === 'sell' ? 'Sell' : 'Buy';
    const total = unitPrice * q.n;
    return `
      <div class="shop-qty-picker kb-qty" role="spinbutton" aria-valuenow="${q.n}" aria-label="Quantity">
        <button type="button" class="mini-btn" data-qty-step="-1" aria-label="Less">◀</button>
        <span class="shop-qty-value">×${q.n}</span>
        <button type="button" class="mini-btn" data-qty-step="1" aria-label="More">▶</button>
        <span class="muted">${q.mode === 'sell' ? '+' : ''}₽${total.toLocaleString()}</span>
        <button type="button" class="action-btn primary-cta" data-qty-ok="1">${verb}</button>
      </div>
      <div class="muted" style="font-size:10.5px">←/→ ±1 • ↑/↓ ±10 • Enter ${verb.toLowerCase()} • Esc back</div>
    `;
  }

  _stepQty(delta) {
    const q = this._qty;
    if (!q) return;
    const max = this._maxQty(q.itemId, q.mode);
    let n = q.n + delta;
    if (n > max) n = delta === 1 ? 1 : max; // ±1 wraps, ±10 clamps
    if (n < 1) n = delta === -1 ? max : 1;
    if (n !== q.n) {
      q.n = n;
      audio.playSelect?.();
      this.render(this.state);
    }
  }

  _handleKey(e, ctx) {
    if (!this.isOpen) return;
    if (ctx.code === 'Tab') {
      e.preventDefault();
      return;
    }
    if (this._qty) {
      if (ctx.is('cancel')) {
        e.preventDefault();
        audio.playSelect?.();
        this._qty = null;
        this.render(this.state);
      } else if (ctx.is('confirm')) {
        e.preventDefault();
        this._confirmQty();
      } else if (ctx.isDirection()) {
        e.preventDefault();
        if (ctx.dx) this._stepQty(ctx.dx);
        else this._stepQty(ctx.dy < 0 ? 10 : -10);
      }
      return;
    }
    if (ctx.is('cancel')) {
      e.preventDefault();
      audio.playSelect?.();
      this.close();
    } else if (ctx.is('confirm')) {
      e.preventDefault();
      const cur = this._kb.current() || this._kb.restore();
      if (cur?.dataset?.shopRow) this._openQty(cur.dataset.shopRow);
      else cur?.click();
    } else if (ctx.isDirection()) {
      e.preventDefault();
      this._kb.move(ctx);
    }
  }

  _getOwned(itemId) {
    return this.state?.bag?.[itemId] ?? 0;
  }

  _getItemBadge(item) {
    if (item.category === 'ball') {
      return { cls: 'ball-tag', label: 'Joeball', icon: item.icon || '🔴' };
    }
    if (item.category === 'treasure') {
      return { cls: 'treasure-tag', label: 'Treasure', icon: item.icon || '💎' };
    }
    if (item.category === 'stone') {
      return { cls: 'treasure-tag', label: 'Evo Stone', icon: item.icon || '💎' };
    }
    if (item.category === 'tm' || item.tmId) {
      return { cls: 'treasure-tag', label: 'TM', icon: item.icon || '💿' };
    }
    if (item.category === 'vitamin') {
      return { cls: 'treasure-tag', label: 'Vitamin', icon: item.icon || '💊' };
    }
    if (item.category === 'battle') {
      return { cls: 'ball-tag', label: 'Battle', icon: item.icon || '⚔️' };
    }
    if (item.escapeRope) {
      return { cls: 'heal-tag', label: 'Field', icon: item.icon || '🪢' };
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
    if (item.rareCandy) {
      return { cls: 'treasure-tag', label: 'Rare Item', icon: item.icon || '🍬' };
    }
    return { cls: 'heal-tag', label: 'Medicine', icon: item.icon || '🧪' };
  }

  _tryBuy(itemId, qty) {
    const item = ITEMS[itemId];
    if (!item || !this.state || item.notForSale || item.price <= 0) return;
    const totalCost = item.price * qty;
    if ((this.state.money ?? 0) < totalCost) {
      audio.playCatchFail?.();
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
    audio.playBuy?.() ?? audio.playSelect?.();
    this.feedbackMsg = `Bought ${qty}× ${item.name} for ₽${totalCost.toLocaleString()}!`;
    this.render(this.state);
  }

  _trySell(itemId, qty) {
    const item = ITEMS[itemId];
    if (!item || !this.state) return;
    const owned = this._getOwned(itemId);
    const sellPrice = getItemSellPrice(itemId);
    const sellQty = Math.min(owned, Math.max(1, qty));
    if (sellQty <= 0 || sellPrice <= 0) return;

    const totalGain = sellPrice * sellQty;
    if (this.handlers.onSell) {
      const res = this.handlers.onSell(itemId, sellQty);
      if (res === false) return;
    } else {
      if (!this.state.bag) this.state.bag = {};
      this.state.bag[itemId] = Math.max(0, owned - sellQty);
      this.state.money = (this.state.money ?? 0) + totalGain;
    }
    audio.playBuy?.() ?? audio.playSelect?.();
    this.feedbackMsg = `Sold ${sellQty}× ${item.name} for ₽${totalGain.toLocaleString()}!`;
    this.render(this.state);
  }

  _renderBuyList(money) {
    let baseIds = SHOP_ITEM_IDS;
    if (Array.isArray(this.customItemIds)) {
      const allowSet = new Set(this.customItemIds);
      const fromShop = SHOP_ITEM_IDS.filter((id) => allowSet.has(id));
      const extra = this.customItemIds.filter((id) => !fromShop.includes(id));
      baseIds = [...fromShop, ...extra];
    }

    const visibleIds = baseIds.filter((id) => {
      const item = ITEMS[id];
      if (!item || item.notForSale || item.price <= 0) return false;
      if (this.activeFilter === 'ball') return item.category === 'ball';
      if (this.activeFilter === 'supplies') return item.category !== 'ball';
      return true;
    });

    const rowsHtml =
      visibleIds.length > 0
        ? visibleIds
            .map((id) => {
              const item = ITEMS[id];
              if (!item) return '';
              const owned = this._getOwned(id);
              const canBuy1 = money >= item.price;
              const canBuy5 = money >= item.price * 5;
              const badge = this._getItemBadge(item);

              return `
          <div class="shop-item-row" data-shop-row="${escapeHtml(id)}">
            <div class="shop-item-icon">${renderItemIconHtml(item.id, item.name, badge.icon)}</div>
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
                <button type="button" class="action-btn secondary" data-buy="${escapeHtml(id)}" data-qty="1" ${canBuy1 ? '' : 'disabled'}>Buy ×1</button>
                <button type="button" class="action-btn" data-buy="${escapeHtml(id)}" data-qty="5" ${canBuy5 ? '' : 'disabled'}>×5 (₽${(item.price * 5).toLocaleString()})</button>
              </div>
              ${this._qtyHtml(id, item.price)}
            </div>
          </div>
        `;
            })
            .join('')
        : `<div class="pc-empty muted">No items available in this category at this counter.</div>`;

    const hasDrinks =
      /vending|drink|dept/i.test(this.shopTitle) ||
      visibleIds.some((id) => id === 'soda_pop' || id === 'fresh_water' || id === 'lemonade');
    const joeColaBannerHtml =
      hasDrinks && this.activeFilter !== 'ball'
        ? `<div class="muted" style="font-size:12px;margin-bottom:10px;padding:6px 10px;border-radius:8px;background:rgba(56,189,248,0.08);border:1px solid rgba(56,189,248,0.28)">🥤 <strong>Joe-Cola Corner:</strong> Ice-cold Joe-Cola &amp; rooftop fizz freshly stocked! Refreshing for Trainers &amp; thirsty guards alike.</div>`
        : '';

    return `
      <div class="dex-tab-row" style="margin-bottom:12px">
        <button type="button" class="hud-btn ${this.activeFilter === 'all' ? 'active' : ''}" data-shop-filter="all">All Supplies</button>
        <button type="button" class="hud-btn ${this.activeFilter === 'ball' ? 'active' : ''}" data-shop-filter="ball">🔴 Joeballs</button>
        <button type="button" class="hud-btn ${this.activeFilter === 'supplies' ? 'active' : ''}" data-shop-filter="supplies">🧪 Medicine &amp; Field</button>
      </div>
      ${joeColaBannerHtml}
      <div class="shop-list">${rowsHtml}</div>
    `;
  }

  _renderSellList() {
    const bag = this.state?.bag || {};
    const sellableEntries = Object.entries(bag)
      .filter(([id, qty]) => {
        if ((qty ?? 0) <= 0) return false;
        const item = ITEMS[id];
        if (!item) return false;
        if (item.category === 'key' || item.category === 'tm' || item.tmId || id === 'master_joeball') {
          return false;
        }
        return getItemSellPrice(id) > 0;
      })
      .sort(([aId], [bId]) => {
        const aTreasure = ITEMS[aId]?.category === 'treasure' ? 0 : 1;
        const bTreasure = ITEMS[bId]?.category === 'treasure' ? 0 : 1;
        if (aTreasure !== bTreasure) return aTreasure - bTreasure;
        return getItemSellPrice(bId) - getItemSellPrice(aId);
      });

    if (sellableEntries.length === 0) {
      return `
        <div class="pc-empty muted">
          You have no sellable items in your Bag right now.
        </div>
      `;
    }

    const rowsHtml = sellableEntries
      .map(([id, owned]) => {
        const item = ITEMS[id];
        const sellPrice = getItemSellPrice(id);
        const badge = this._getItemBadge(item);
        const multiQty = owned >= 5 ? 5 : owned;

        return `
          <div class="shop-item-row" data-shop-row="${escapeHtml(id)}">
            <div class="shop-item-icon">${renderItemIconHtml(item.id, item.name, badge.icon)}</div>
            <div class="shop-item-info">
              <div class="shop-item-top">
                <strong>${escapeHtml(item.name)}</strong>
                <span class="shop-cat-pill ${badge.cls}">${escapeHtml(badge.label)}</span>
                <span class="shop-owned">In Bag: <b>×${owned}</b></span>
              </div>
              <div class="muted">${escapeHtml(item.desc || '')}</div>
            </div>
            <div class="shop-item-actions">
              <div class="shop-price">Sell ₽${sellPrice.toLocaleString()}</div>
              <div class="shop-buy-btns">
                <button type="button" class="action-btn secondary" data-sell="${escapeHtml(id)}" data-qty="1">Sell ×1</button>
                ${
                  owned > 1
                    ? `<button type="button" class="action-btn" data-sell="${escapeHtml(id)}" data-qty="${multiQty}">×${multiQty} (+₽${(sellPrice * multiQty).toLocaleString()})</button>`
                    : ''
                }
              </div>
              ${this._qtyHtml(id, sellPrice)}
            </div>
          </div>
        `;
      })
      .join('');

    return `<div class="shop-list">${rowsHtml}</div>`;
  }

  render(state = this.state) {
    if (!this.isOpen || !state) return;
    this.state = state;
    const money = state.money ?? 0;

    const bodyHtml =
      this.activeMode === 'sell'
        ? this._renderSellList()
        : this._renderBuyList(money);

    this.el.innerHTML = `
      <div class="modal-card shop-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(this.shopTitle)}">
        <div class="modal-header">
          <div>
            <h2>${escapeHtml(this.shopTitle)}</h2>
            <div class="muted">${escapeHtml(this.feedbackMsg)}</div>
          </div>
          <div class="modal-header-right">
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px">
              <div class="money-pill">₽ ${money.toLocaleString()}</div>
              <span class="muted" style="font-size:10.5px;letter-spacing:0.03em">Joe-Bucks (J₽)</span>
            </div>
            <button type="button" class="hud-btn close" id="btn-close-shop">[ESC] LEAVE</button>
          </div>
        </div>

        <div class="shop-mode-tabs">
          <button type="button" class="hud-btn ${this.activeMode === 'buy' ? 'active' : ''}" data-shop-mode="buy">🛒 BUY</button>
          <button type="button" class="hud-btn ${this.activeMode === 'sell' ? 'active' : ''}" data-shop-mode="sell">💰 SELL</button>
        </div>

        ${bodyHtml}
      </div>
    `;

    this.el.querySelector('#btn-close-shop')?.addEventListener('click', () => this.close());
    this.el.querySelectorAll('[data-shop-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect?.();
        this._qty = null;
        this.activeMode = btn.dataset.shopMode;
        this.feedbackMsg =
          this.activeMode === 'sell'
            ? "Trader Joe's buyback counter — I mean Joe-Mart! Turn spare items & Joe-Nuggets into Joe-Bucks (J₽)!"
            : "Welcome to Trader Joe's — I mean Joe-Mart! Stock up on Joeballs, Medicine, Status Cures & Joe-Cola!";
        this.render(this.state);
      });
    });
    this.el.querySelectorAll('[data-shop-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect?.();
        this._qty = null;
        this.activeFilter = btn.dataset.shopFilter;
        this.render(this.state);
      });
    });
    this.el.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._qty = null;
        this._tryBuy(btn.dataset.buy, Number(btn.dataset.qty));
      });
    });
    this.el.querySelectorAll('[data-sell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._qty = null;
        this._trySell(btn.dataset.sell, Number(btn.dataset.qty));
      });
    });
    this.el.querySelectorAll('[data-qty-step]').forEach((btn) => {
      btn.addEventListener('click', () => this._stepQty(Number(btn.dataset.qtyStep)));
    });
    this.el.querySelector('[data-qty-ok]')?.addEventListener('click', () => this._confirmQty());
    this._kb.restore();
  }
}
