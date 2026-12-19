import { SPECIES, createCreatureInstance, getDisplayName } from '../data/creatures.js';
import { ITEMS, getItemIconUrl } from '../data/items.js';
import { addCreatureToCollection } from '../engine/saveSystem.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { KbCursor } from './kbCursor.js';

const COIN_PACKAGES = [
  { amount: 50, cost: 1000, label: '50 Coins' },
  { amount: 500, cost: 10000, label: '500 Coins' },
];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderPrizeIconHtml(prize) {
  const fallback = `<span class="item-emoji-fallback">${escapeHtml(prize.icon || '🎁')}</span>`;
  if (!prize.isItem || !prize.itemId) return fallback;
  const rawUrl = typeof getItemIconUrl === 'function' ? getItemIconUrl(prize.itemId) : null;
  if (!rawUrl) return fallback;
  const src = `./${String(rawUrl).replace(/^\/+/, '')}`;
  return `<img class="item-3d-thumb" src="${escapeHtml(src)}" alt="${escapeHtml(prize.name)}" loading="lazy" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline'" /><span class="item-emoji-fallback" style="display:none">${escapeHtml(prize.icon || '🎁')}</span>`;
}

function ensurePrizeCornerStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-prize-corner-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-prize-corner-styles';
  style.textContent = `
    :where(.pcorn-card) {
      width: min(760px, 95vw);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    :where(.pcorn-cashier-grid) {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 12px;
    }
    :where(.pcorn-package-card) {
      background: var(--red-bg-alt, #ececd8);
      border: 2px solid var(--red-ink, #181818);
      border-radius: 4px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 12px;
    }
    :where(.pcorn-package-head) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    :where(.pcorn-package-title) {
      font-family: var(--font-pixel, 'Press Start 2P', monospace);
      font-size: 13px;
      color: var(--red-ink, #181818);
    }
    :where(.pcorn-package-rate) {
      font-size: 17px;
      color: var(--red-muted, #52525b);
    }
  `;
  document.head.appendChild(style);
}

/**
 * Celadon Game Corner Cashier & Prize Exchange modal UI.
 */
export class PrizeCornerUI {
  constructor(rootEl, callbacks = {}) {
    ensurePrizeCornerStyles();
    this.rootEl = rootEl;
    this.callbacks = callbacks;

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.catalog = [];
    this.activeTab = 'cashier'; // 'cashier' | 'prizes'
    this.feedbackMsg = '';

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });

    // Keyboard: routed through the input router (layer pushed in open(), popped in close()).
    // Arrows move a spatial cursor over the tabs, coin packages / prizes and LEAVE; Confirm
    // buys/redeems (unaffordable entries can be browsed but not bought); Cancel leaves.
    this._popLayer = null;
    this._cursor = new KbCursor({
      root: () => this.el,
      selector: '[data-pcorn-tab], [data-buy-coins], [data-redeem-idx], #btn-close-prize-corner',
      includeDisabled: true,
    });
    this._onKeyDown = (e, ctx) => {
      if (!this.isOpen) return;
      if (ctx.is('cancel')) {
        e.preventDefault();
        audio.playSelect?.();
        this.close();
      } else if (ctx.dx || ctx.dy) {
        e.preventDefault();
        if (!this._cursor.current()) this._cursor.ensure(this._defaultCursorTarget());
        else if (this._cursor.moveSpatial(ctx.dx, ctx.dy)) audio.playSelect?.();
      } else if (ctx.is('confirm')) {
        e.preventDefault();
        if (!this._cursor.current()) this._cursor.ensure(this._defaultCursorTarget());
        else this._cursor.activate();
      } else if (ctx.code === 'Tab' || ctx.isAny('menu', 'bag', 'dex')) {
        e.preventDefault();
      }
    };
  }

  open(state, catalog = [], initialTab = 'cashier') {
    this.isOpen = true;
    this.state = state;
    if (this.state && typeof this.state.coins !== 'number') {
      this.state.coins = 0;
    }
    this.catalog = Array.isArray(catalog) ? catalog : [];
    this.activeTab = initialTab === 'prizes' ? 'prizes' : 'cashier';
    this.feedbackMsg = 'Exchange ₽ for Game Corner Coins or redeem Coins for rare Copollamon & TMs!';
    this.el.classList.remove('hidden');
    this._cursor.clear();
    this._popLayer?.();
    this._popLayer = input.pushLayer('prizeCorner', this._onKeyDown, { isActive: () => this.isOpen });
    this.render(state);
  }

  _defaultCursorTarget() {
    return this.el.querySelector('[data-buy-coins], [data-redeem-idx]');
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.el.classList.add('hidden');
    this.callbacks.onClose?.();
  }

  _normalizePrize(raw, idx) {
    const isItem = Boolean(
      raw?.kind === 'item' || raw?.kind === 'tm' || raw?.type === 'item' || raw?.type === 'tm' || raw?.itemId
    );
    const species = !isItem && raw?.speciesId ? SPECIES[raw.speciesId] : null;
    const item = isItem && raw?.itemId ? ITEMS[raw.itemId] : null;
    const cost = Number(raw?.cost ?? raw?.coins ?? raw?.price ?? 0);
    const level = Number(raw?.level ?? 12);
    const name =
      raw?.name ||
      (isItem
        ? item?.name || raw?.itemId || `Prize #${idx + 1}`
        : `Lv.${level} ${species?.name || raw?.speciesId || 'Copollamon'}`);
    const badge =
      raw?.badge ||
      (isItem
        ? item?.category === 'tm' || item?.tmId
          ? 'TM'
          : 'Item'
        : species?.types?.join('/') || 'Copollamon');
    const desc =
      raw?.desc ||
      (isItem
        ? item?.desc || 'Game Corner TM prize!'
        : `Lv.${level} ${species?.name || raw?.speciesId} — joins your Party or PC Box!`);
    const icon = raw?.icon || (isItem ? item?.icon || '💿' : '🐉');

    return {
      key: String(raw?.id || raw?.itemId || raw?.speciesId || idx),
      isItem,
      speciesId: raw?.speciesId || null,
      itemId: raw?.itemId || null,
      level,
      name,
      cost,
      badge,
      desc,
      icon,
      raw,
    };
  }

  _buyCoins(amount, cost) {
    if (!this.state) return;
    const money = this.state.money ?? 0;
    if (money < cost) {
      audio.playCatchFail?.();
      this.feedbackMsg = `Not enough ₽! You need ₽${cost.toLocaleString()} for ${amount.toLocaleString()} Coins.`;
      this.render(this.state);
      return;
    }

    if (this.callbacks.onBuyCoins) {
      const res = this.callbacks.onBuyCoins(amount, cost);
      if (res === false) return;
    } else {
      this.state.money = money - cost;
      this.state.coins = (this.state.coins ?? 0) + amount;
    }

    audio.playBuy?.() ?? audio.playSelect?.();
    this.feedbackMsg = `Purchased ${amount.toLocaleString()} Coins for ₽${cost.toLocaleString()}!`;
    this.callbacks.onChange?.();
    this.render(this.state);
  }

  _redeemPrize(entry) {
    if (!this.state || !entry) return;
    const coins = this.state.coins ?? 0;
    if (coins < entry.cost) {
      audio.playCatchFail?.();
      this.feedbackMsg = `Need ${entry.cost.toLocaleString()} Coins for ${entry.name} (${(entry.cost - coins).toLocaleString()} more needed).`;
      this.render(this.state);
      return;
    }

    if (this.callbacks.onRedeemPrize) {
      const res = this.callbacks.onRedeemPrize(entry.raw);
      if (res === false) return;
      this.feedbackMsg = `🎁 Redeemed ${entry.name} for ${entry.cost.toLocaleString()} Coins!`;
    } else {
      this.state.coins = coins - entry.cost;
      if (entry.isItem && entry.itemId) {
        if (!this.state.bag) this.state.bag = {};
        this.state.bag[entry.itemId] = (this.state.bag[entry.itemId] ?? 0) + 1;
        this.feedbackMsg = `🎁 Redeemed ${entry.name} into your Bag!`;
      } else if (entry.speciesId) {
        const mon = createCreatureInstance(entry.speciesId, entry.level || 12);
        const placement = addCreatureToCollection(this.state, mon);
        const where = placement?.location === 'pcBox' ? 'PC Box (party full)' : 'your Party';
        this.feedbackMsg = `🐉 Lv.${mon.level} ${getDisplayName(mon)} joined ${where}!`;
      }
    }

    audio.playBuy?.() ?? audio.playBadge?.();
    this.callbacks.onChange?.();
    this.render(this.state);
  }

  _renderCashierTab(state) {
    const money = state.money ?? 0;

    const cardsHtml = COIN_PACKAGES.map((pkg) => {
      const canAfford = money >= pkg.cost;
      return `
        <div class="pcorn-package-card">
          <div>
            <div class="pcorn-package-head">
              <span class="pcorn-package-title">🪙 ${pkg.label}</span>
              <span class="shop-cat-pill treasure-tag">₽${pkg.cost.toLocaleString()}</span>
            </div>
            <div class="pcorn-package-rate" style="margin-top:8px">
              Standard Coin Case rate (₽20 per Coin).
            </div>
          </div>
          <button
            type="button"
            class="action-btn ${pkg.amount >= 500 ? 'primary-cta' : ''}"
            data-buy-coins="${pkg.amount}"
            data-buy-cost="${pkg.cost}"
            ${canAfford ? '' : 'disabled'}
          >
            Buy ${pkg.label} · ₽${pkg.cost.toLocaleString()}
          </button>
        </div>
      `;
    }).join('');

    return `
      <div class="slots-buy-bar">
        <div>
          <strong>🏦 Coin Cashier Counter</strong>
          <div class="muted">Trade ₽ for Coins to play the slots or claim prizes!</div>
        </div>
        <div class="shop-owned">Rate: <b>₽1,000 = 50 Coins</b></div>
      </div>
      <div class="pcorn-cashier-grid">${cardsHtml}</div>
    `;
  }

  _renderPrizesTab(state, normalizedCatalog) {
    const coins = state.coins ?? 0;
    if (normalizedCatalog.length === 0) {
      return `<div class="pc-empty muted">No prizes are currently stocked at the counter.</div>`;
    }

    const rowsHtml = normalizedCatalog
      .map((entry, idx) => {
        const canAfford = coins >= entry.cost;
        const ownedTxt = entry.isItem
          ? `In Bag: ×${state.bag?.[entry.itemId] ?? 0}`
          : `Lv.${entry.level} ${entry.badge}`;

        return `
          <div class="shop-item-row">
            <div class="shop-item-icon">${renderPrizeIconHtml(entry)}</div>
            <div class="shop-item-info">
              <div class="shop-item-top">
                <strong>${escapeHtml(entry.name)}</strong>
                <span class="shop-cat-pill ${entry.isItem ? 'treasure-tag' : 'heal-tag'}">${escapeHtml(entry.badge)}</span>
                <span class="shop-owned">${escapeHtml(ownedTxt)}</span>
              </div>
              <div class="muted">${escapeHtml(entry.desc)}</div>
            </div>
            <div class="shop-item-actions">
              <div class="shop-price">🪙 ${entry.cost.toLocaleString()} Coins</div>
              <button
                type="button"
                class="action-btn"
                data-redeem-idx="${idx}"
                ${canAfford ? '' : 'disabled'}
              >Redeem</button>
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
    const coins = state.coins ?? 0;
    const normalizedCatalog = this.catalog.map((raw, idx) => this._normalizePrize(raw, idx));

    const bodyHtml =
      this.activeTab === 'prizes'
        ? this._renderPrizesTab(state, normalizedCatalog)
        : this._renderCashierTab(state);

    this.el.innerHTML = `
      <div class="modal-card pcorn-card" role="dialog" aria-modal="true" aria-label="Celadon Prize Corner">
        <div class="modal-header">
          <div>
            <h2>🪙 Celadon Prize Corner</h2>
            <div class="muted">${escapeHtml(this.feedbackMsg)}</div>
          </div>
          <div class="slots-balances">
            <div class="money-pill">₽ ${money.toLocaleString()}</div>
            <div class="coin-pill">🪙 ${coins.toLocaleString()} Coins</div>
            <button type="button" class="hud-btn close" id="btn-close-prize-corner">[ESC] LEAVE</button>
          </div>
        </div>

        <div class="dex-tab-row">
          <button type="button" class="hud-btn ${this.activeTab === 'cashier' ? 'active' : ''}" data-pcorn-tab="cashier">🪙 Coin Cashier</button>
          <button type="button" class="hud-btn ${this.activeTab === 'prizes' ? 'active' : ''}" data-pcorn-tab="prizes">🎁 Prize Exchange</button>
        </div>

        ${bodyHtml}
      </div>
    `;

    this.el.querySelector('#btn-close-prize-corner')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.close();
    });

    this.el.querySelectorAll('[data-pcorn-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect?.();
        this.activeTab = btn.dataset.pcornTab;
        this.render(this.state);
      });
    });

    this.el.querySelectorAll('[data-buy-coins]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._buyCoins(Number(btn.dataset.buyCoins), Number(btn.dataset.buyCost));
      });
    });

    this.el.querySelectorAll('[data-redeem-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const entry = normalizedCatalog[Number(btn.dataset.redeemIdx)];
        if (entry) this._redeemPrize(entry);
      });
    });

    if (this._cursor.key) this._cursor.sync();
    else this._cursor.ensure(this._defaultCursorTarget());
  }
}
