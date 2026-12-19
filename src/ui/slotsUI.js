import { createCreatureInstance, getDisplayName } from '../data/creatures.js';
import { addCreatureToCollection } from '../engine/saveSystem.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { KbCursor, clearKbFocus } from './kbCursor.js';
import { getItemIconUrl } from '../data/items.js';

const REEL_SYMBOLS = ['😀', '7️⃣', '🔴', '🔥', '⚡'];
// Coin Case capacity (pokered MAX_COINS). Mirrors MAX_GAME_COINS in main.js.
export const SLOTS_MAX_COINS = 9999;
// Slightly favorable reel strip so 2x 🔴 and matches feel rewarding like classic pokered slots
const REEL_WEIGHTED_STRIP = [
  '7️⃣',
  '😀', '😀',
  '🔴', '🔴', '🔴',
  '🔥', '🔥',
  '⚡', '⚡',
];

const PRIZES = [
  {
    id: 'abrajoe',
    kind: 'creature',
    speciesId: 'abrajoe',
    level: 9,
    name: 'Lv.9 Abrajoe',
    cost: 120,
    icon: '🔮',
    badge: 'Psychic',
    desc: 'Telekinetic Gen 1 Copollamon! Evolves into Kadabrajoe & Alakajoe.',
  },
  {
    id: 'clefairyjoe',
    kind: 'creature',
    speciesId: 'clefairyjoe',
    level: 8,
    name: 'Lv.8 Clefairyjoe',
    cost: 160,
    icon: '🌙',
    badge: 'Normal',
    desc: 'Rare lunar Copollamon from Mt. Moon! Joins your Party or PC Box.',
  },
  {
    id: 'nidojoe',
    kind: 'creature',
    speciesId: 'nidojoe',
    level: 17,
    name: 'Lv.17 Nidojoe',
    cost: 240,
    icon: '🦏',
    badge: 'Poison',
    desc: 'Fierce horned Nidojoe Copollamon! Joins your Party or PC Box.',
  },
  {
    id: 'dratinijoe',
    kind: 'creature',
    speciesId: 'dratinijoe',
    level: 18,
    name: 'Lv.18 Dratinijoe',
    cost: 320,
    icon: '🐉',
    badge: 'Dragon',
    desc: 'Elusive Dragon-type Copollamon! Evolves into Dragonairjoe & Dragonjoe.',
  },
  {
    id: 'scytherjoe',
    kind: 'creature',
    speciesId: 'scytherjoe',
    level: 25,
    name: 'Lv.25 Scytherjoe',
    cost: 420,
    icon: '⚔️',
    badge: 'Bug/Flying',
    desc: 'Razor-scythe mantis Copollamon prized across All-Joe Version!',
  },
  {
    id: 'porygonjoe',
    kind: 'creature',
    speciesId: 'porygonjoe',
    level: 26,
    name: 'Lv.26 Porygonjoe',
    cost: 600,
    icon: '🔷',
    badge: 'Normal',
    desc: 'Virtual cybernetic Copollamon crafted exclusively for the Celadon Game Corner!',
  },
  {
    id: 'tm24_thunderbolt',
    kind: 'item',
    itemId: 'tm24_thunderbolt',
    name: 'TM24 Thunderbolt',
    cost: 180,
    icon: '💿',
    badge: 'TM24',
    desc: 'Teaches Thunderbolt (Electric · 95 PWR) — high-voltage beam with paralysis chance!',
  },
  {
    id: 'tm05_hyper_beam',
    kind: 'item',
    itemId: 'tm05_hyper_beam',
    name: 'TM05 Hyper Beam',
    cost: 260,
    icon: '💿',
    badge: 'TM05',
    desc: 'Teaches Hyper Beam (Normal · 135 PWR) — massive beam requiring 1 turn recharge.',
  },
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
  if (prize.kind !== 'item') return fallback;
  const rawUrl = getItemIconUrl(prize.itemId);
  if (!rawUrl) return fallback;
  const src = `./${String(rawUrl).replace(/^\/+/, '')}`;
  return `<img class="item-3d-thumb" src="${escapeHtml(src)}" alt="${escapeHtml(prize.name)}" loading="lazy" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline'" /><span class="item-emoji-fallback" style="display:none">${escapeHtml(prize.icon || '🎁')}</span>`;
}

export class SlotsUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.activeTab = 'slots'; // 'slots' | 'prizes'
    this.bet = 1;
    this.reels = ['7️⃣', '😀', '🔴'];
    this.reelSpinning = [false, false, false];
    this.lastWinMult = 0;
    this.feedbackMsg = 'Insert Coins, choose Bet 1 or Bet 3, and Spin to win big!';

    this._spinInterval = null;
    this._autoStopTimer = null;
    this._payoutTimer = null;
    this._pendingPayout = 0;
    /** Balance shown while the payout counts up (display only; state.coins is already credited). */
    this._displayCoins = null;
    this._popLayer = null;
    this._kb = new KbCursor(() => this.el, '.slots-card button', {
      preferred: () => this.el.querySelector('#btn-slot-spin:not([disabled])'),
    }).trackPointer();
    this._onKey = (e, ctx) => {
      if (!this.isOpen) return;
      if (ctx.code === 'Tab') {
        e.preventDefault();
        return;
      }
      if (this._isAnySpinning()) {
        // Reels running: confirm stops the next reel; nothing else (can't leave mid-spin).
        if (ctx.isAny('confirm', 'cancel') || ctx.isDirection()) e.preventDefault();
        if (ctx.is('confirm')) this._stopNext();
        return;
      }
      if (ctx.is('cancel')) {
        e.preventDefault();
        audio.playSelect?.();
        this.close();
      } else if (ctx.is('confirm')) {
        e.preventDefault();
        this._kb.activate();
      } else if (ctx.isDirection()) {
        e.preventDefault();
        this._kb.move(ctx);
      }
    };

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el && !this._isAnySpinning()) {
        audio.playSelect?.();
        this.close();
      }
    });
  }

  open(state, tab = 'slots') {
    this._clearTimers();
    this.isOpen = true;
    this._popLayer?.();
    this._popLayer = input.pushLayer('slots', this._onKey, { isActive: () => this.isOpen });
    this._kb.reset();
    this.state = state;
    if (this.state && !Number.isFinite(Number(this.state.coins))) {
      this.state.coins = 0;
    }
    this.activeTab = tab || 'slots';
    this.reelSpinning = [false, false, false];
    this.lastWinMult = 0;
    this.feedbackMsg = 'Welcome to the Joe-Corner Arcade! Spin the reels or trade Coins for prizes.';
    this.el.classList.remove('hidden');
    this.render(state);
  }

  close() {
    if (!this.isOpen) return;
    this._clearTimers();
    this.reelSpinning = [false, false, false];
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  /**
   * Stop the coin-count animation. Purely visual: the win was already credited to state.coins
   * (and saved) in _finishSpin, so this only snaps the displayed balance to the real one.
   */
  _flushPayout() {
    if (this._payoutTimer) {
      clearInterval(this._payoutTimer);
      this._payoutTimer = null;
    }
    this._pendingPayout = 0;
    if (this._displayCoins != null) {
      this._displayCoins = null;
      this._paintCoinPill(this.state?.coins ?? 0);
    }
  }

  _paintCoinPill(value) {
    const pill = this.el?.querySelector?.('.coin-pill');
    if (pill) pill.textContent = `🪙 ${(Number(value) || 0).toLocaleString()} Coins`;
  }

  _maxCoins() {
    const max = Number(this.handlers.maxCoins);
    return Number.isFinite(max) && max > 0 ? max : SLOTS_MAX_COINS;
  }

  _hasCoinCase() {
    if (typeof this.handlers.hasCoinCase === 'function') return Boolean(this.handlers.hasCoinCase());
    const keyItems = this.state?.keyItems;
    const inKeyItems =
      keyItems instanceof Set
        ? keyItems.has('coin_case')
        : Array.isArray(keyItems) && keyItems.includes('coin_case');
    return inKeyItems || (this.state?.bag?.coin_case ?? 0) > 0;
  }

  _refuseNoCoinCase() {
    audio.playCatchFail?.();
    this.feedbackMsg = 'You need a Coin Case to play! Ask around the Celadon Diner.';
    this.render(this.state);
  }

  _clearTimers() {
    if (this._spinInterval) {
      clearInterval(this._spinInterval);
      this._spinInterval = null;
    }
    if (this._autoStopTimer) {
      clearTimeout(this._autoStopTimer);
      this._autoStopTimer = null;
    }
    this._flushPayout();
  }

  _isAnySpinning() {
    return this.reelSpinning.some(Boolean);
  }

  _randomSymbol() {
    return REEL_WEIGHTED_STRIP[Math.floor(Math.random() * REEL_WEIGHTED_STRIP.length)] || REEL_SYMBOLS[0];
  }

  _buyCoins(coinAmt, yenCost) {
    if (!this.state || this._isAnySpinning()) return;
    const money = this.state.money ?? 0;
    if (money < yenCost) {
      audio.playCatchFail?.();
      this.feedbackMsg = `Not enough ₽! Need ₽${yenCost.toLocaleString()} for ${coinAmt} Coins.`;
      this.render(this.state);
      return;
    }

    if (this.handlers.onBuyCoins) {
      const res = this.handlers.onBuyCoins(coinAmt, yenCost);
      if (res === false) return;
    } else {
      if (!this._hasCoinCase()) {
        this._refuseNoCoinCase();
        return;
      }
      if ((this.state.coins ?? 0) + coinAmt > this._maxCoins()) {
        audio.playCatchFail?.();
        this.feedbackMsg = `Your Coin Case only holds ${this._maxCoins().toLocaleString()} Coins!`;
        this.render(this.state);
        return;
      }
      this.state.money = money - yenCost;
      this.state.coins = (this.state.coins ?? 0) + coinAmt;
    }
    audio.playBuy?.() ?? audio.playSelect?.();
    this.feedbackMsg = `Purchased ${coinAmt} Coins for ₽${yenCost.toLocaleString()}!`;
    this.handlers.onChange?.();
    this.render(this.state);
  }

  _startSpin() {
    this._flushPayout();
    if (!this.state || this._isAnySpinning()) return;
    if (!this._hasCoinCase()) {
      this._refuseNoCoinCase();
      return;
    }
    const coins = this.state.coins ?? 0;
    if (coins < this.bet) {
      audio.playCatchFail?.();
      this.feedbackMsg = `Need at least ${this.bet} Coin${this.bet > 1 ? 's' : ''} to spin! Buy Coins above.`;
      this.render(this.state);
      return;
    }

    this.state.coins = coins - this.bet;
    this.lastWinMult = 0;
    this.reelSpinning = [true, true, true];
    this.feedbackMsg = `Bet ${this.bet} Coin${this.bet > 1 ? 's' : ''} — click Stop on each reel!`;
    audio.playSlotSpin?.() ?? audio.playSelect?.();
    this.handlers.onChange?.();
    this.render(this.state);

    this._clearTimers();
    this._spinInterval = setInterval(() => {
      if (!this.isOpen || !this._isAnySpinning()) {
        this._clearTimers();
        return;
      }
      for (let i = 0; i < 3; i++) {
        if (this.reelSpinning[i]) {
          this.reels[i] = this._randomSymbol();
          const span = this.el.querySelector(`[data-reel-symbol="${i}"]`);
          if (span) span.textContent = this.reels[i];
        }
      }
    }, 67);

    // Safety auto-stop if player leaves reels spinning for 8 seconds
    this._autoStopTimer = setTimeout(() => {
      if (this.isOpen && this._isAnySpinning()) {
        this._stopAll();
      }
    }, 8000);
  }

  _stopReel(idx) {
    if (!this.reelSpinning[idx]) return;
    this.reelSpinning[idx] = false;
    // Keep the symbol currently showing on the reel (no re-roll on Stop).
    audio.playSelect?.();

    if (!this._isAnySpinning()) {
      this._finishSpin();
    } else {
      this.render(this.state);
    }
  }

  _stopNext() {
    const nextIdx = this.reelSpinning.findIndex(Boolean);
    if (nextIdx >= 0) this._stopReel(nextIdx);
  }

  _stopAll() {
    for (let i = 0; i < 3; i++) {
      if (this.reelSpinning[i]) {
        this.reelSpinning[i] = false;
      }
    }
    this._finishSpin();
  }

  _evaluatePayout(r0, r1, r2) {
    if (r0 === '7️⃣' && r1 === '7️⃣' && r2 === '7️⃣') {
      return { mult: 100, label: 'JACKPOT! 3× 7️⃣' };
    }
    if (r0 === '😀' && r1 === '😀' && r2 === '😀') {
      return { mult: 40, label: 'SUPER JOE! 3× 😀' };
    }
    if (r0 === r1 && r1 === r2) {
      return { mult: 15, label: `TRIPLE ${r0}!` };
    }
    const ballCount = [r0, r1, r2].filter((s) => s === '🔴').length;
    if (ballCount === 2) {
      return { mult: 4, label: 'DOUBLE 🔴 JOEBALL!' };
    }
    return { mult: 0, label: 'No match' };
  }

  _finishSpin() {
    this._clearTimers();
    const [r0, r1, r2] = this.reels;
    const { mult, label } = this._evaluatePayout(r0, r1, r2);
    this.lastWinMult = mult;

    // Never pay out past the Coin Case capacity.
    const room = Math.max(0, this._maxCoins() - (this.state?.coins ?? 0));
    if (mult > 0) {
      const won = Math.min(this.bet * mult, room);
      this.feedbackMsg = `🎉 ${label} — Won ${won.toLocaleString()} Coins (${mult}×)!`;
      audio.playSlotWin?.() ?? audio.playBadge?.();
      // Credit the whole win now so the save below already has it (a reload during the
      // coin-count animation keeps the win); the ticking balance is display-only.
      const before = this.state?.coins ?? 0;
      if (this.state) this.state.coins = before + won;
      this._displayCoins = before;
      this._pendingPayout = won;
      const step = Math.max(1, Math.ceil(won / 24));
      let tickCount = 0;
      this._payoutTimer = setInterval(() => {
        if (!this.isOpen || !this.state || this._pendingPayout <= 0) {
          this._flushPayout();
          return;
        }
        const chunk = Math.min(this._pendingPayout, step);
        this._displayCoins += chunk;
        this._pendingPayout -= chunk;
        tickCount += 1;
        if (tickCount % 2 === 1) {
          audio.playExpTick?.();
        }
        this._paintCoinPill(this._displayCoins);
        if (this._pendingPayout <= 0) {
          this._flushPayout();
        }
      }, 45);
    } else {
      this.feedbackMsg = 'No match this time — spin again!';
    }
    this.handlers.onChange?.();
    this.render(this.state);
  }

  _redeemPrize(prizeId) {
    if (!this.state || this._isAnySpinning()) return;
    const prize = PRIZES.find((p) => p.id === prizeId);
    if (!prize) return;

    const coins = this.state.coins ?? 0;
    if (coins < prize.cost) {
      audio.playCatchFail?.();
      this.feedbackMsg = `Need ${prize.cost} Coins for ${prize.name} (${prize.cost - coins} more needed).`;
      this.render(this.state);
      return;
    }

    if (this.handlers.onRedeemPrize) {
      const res = this.handlers.onRedeemPrize(prize);
      if (res === false) return;
      this.feedbackMsg = `🎁 Redeemed ${prize.name} for ${prize.cost} Coins!`;
    } else {
      if (!this._hasCoinCase()) {
        this._refuseNoCoinCase();
        return;
      }
      this.state.coins = coins - prize.cost;
      if (prize.kind === 'item') {
        if (!this.state.bag) this.state.bag = {};
        this.state.bag[prize.itemId] = (this.state.bag[prize.itemId] ?? 0) + 1;
        this.feedbackMsg = `🎁 Redeemed ${prize.name} into your Bag!`;
      } else if (prize.kind === 'creature') {
        const mon = createCreatureInstance(prize.speciesId, prize.level || 12);
        const placement = addCreatureToCollection(this.state, mon);
        const where = placement?.location === 'pcBox' ? 'PC Box (party full)' : 'your Party';
        this.feedbackMsg = `🐉 Lv.${mon.level} ${getDisplayName(mon)} joined ${where}!`;
      }
    }

    audio.playBuy?.() ?? audio.playBadge?.();
    this.handlers.onChange?.();
    this.render(this.state);
  }

  _renderSlotsTab(state) {
    const money = state.money ?? 0;
    const coins = state.coins ?? 0;
    const spinning = this._isAnySpinning();

    const reelsHtml = [0, 1, 2]
      .map((i) => {
        const isSpin = this.reelSpinning[i];
        const winCls = !spinning && this.lastWinMult > 0 ? 'winner' : '';
        return `
          <div class="slot-reel-col">
            <div class="slot-reel-window ${isSpin ? 'spinning' : ''} ${winCls}" data-reel-window="${i}">
              <span data-reel-symbol="${i}">${this.reels[i]}</span>
            </div>
            <button
              type="button"
              class="mini-btn ${isSpin ? 'active' : ''}"
              data-stop-reel="${i}"
              ${isSpin ? '' : 'disabled'}
            >⏹ Stop ${i + 1}</button>
          </div>
        `;
      })
      .join('');

    return `
      <div class="slots-buy-bar">
        <div>
          <strong>🪙 Coin Counter</strong>
          <div class="muted">Exchange ₽ for Joe-Corner Arcade Coins</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="action-btn secondary" id="btn-buy-coins-10" ${money >= 200 && !spinning ? '' : 'disabled'}>
            ₽200 → 10 Coins
          </button>
          <button type="button" class="action-btn" id="btn-buy-coins-50" ${money >= 1000 && !spinning ? '' : 'disabled'}>
            ₽1,000 → 50 Coins
          </button>
          <button type="button" class="action-btn" id="btn-buy-coins-200" ${money >= 4000 && !spinning ? '' : 'disabled'}>
            ₽4,000 → 200 Coins
          </button>
        </div>
      </div>

      <div class="slots-machine-cabinet">
        <div class="slots-reels-row">${reelsHtml}</div>

        <div class="slots-controls-row">
          <div style="display:flex;gap:8px;align-items:center">
            <span class="muted">Bet:</span>
            <button type="button" class="hud-btn ${this.bet === 1 ? 'active' : ''}" data-set-bet="1" ${spinning ? 'disabled' : ''}>1 Coin</button>
            <button type="button" class="hud-btn ${this.bet === 3 ? 'active' : ''}" data-set-bet="3" ${spinning ? 'disabled' : ''}>3 Coins</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${
              spinning
                ? `
                  <button type="button" class="action-btn secondary" id="btn-slot-stop-next">⏹ Stop Next</button>
                  <button type="button" class="action-btn" id="btn-slot-stop-all">⏹ Stop All</button>
                `
                : `
                  <button type="button" class="action-btn primary-cta" id="btn-slot-spin" ${coins >= this.bet ? '' : 'disabled'}>
                    🎰 SPIN (Bet ${this.bet})
                  </button>
                `
            }
          </div>
        </div>
      </div>

      <div class="slots-payout-grid">
        <div class="slots-payout-chip"><span>7️⃣ 7️⃣ 7️⃣</span><strong style="color:#9a5b00">100×</strong></div>
        <div class="slots-payout-chip"><span>😀 😀 😀</span><strong style="color:#15803d">40×</strong></div>
        <div class="slots-payout-chip"><span>🔴/🔥/⚡ ×3</span><strong style="color:#0369a1">15×</strong></div>
        <div class="slots-payout-chip"><span>🔴 🔴 (Any 2)</span><strong style="color:#cc2929">4×</strong></div>
      </div>
    `;
  }

  _renderPrizesTab(state) {
    const coins = state.coins ?? 0;
    const rows = PRIZES.map((p) => {
      const canAfford = coins >= p.cost;
      const ownedTxt =
        p.kind === 'item'
          ? `In Bag: ×${state.bag?.[p.itemId] ?? 0}`
          : `Lv.${p.level || 12} ${p.badge || 'Copollamon'}`;
      return `
        <div class="shop-item-row">
          <div class="shop-item-icon">${renderPrizeIconHtml(p)}</div>
          <div class="shop-item-info">
            <div class="shop-item-top">
              <strong>${escapeHtml(p.name)}</strong>
              <span class="shop-cat-pill heal-tag">${escapeHtml(p.badge)}</span>
              <span class="shop-owned">${escapeHtml(ownedTxt)}</span>
            </div>
            <div class="muted">${escapeHtml(p.desc)}</div>
          </div>
          <div class="shop-item-actions">
            <div class="shop-price">🪙 ${p.cost} Coins</div>
            <button type="button" class="action-btn" data-redeem-prize="${escapeHtml(p.id)}" ${canAfford ? '' : 'disabled'}>
              Redeem
            </button>
          </div>
        </div>
      `;
    }).join('');

    return `<div class="shop-list">${rows}</div>`;
  }

  render(state = this.state) {
    if (!this.isOpen || !state) return;
    this.state = state;
    const money = state.money ?? 0;
    const coins = state.coins ?? 0;
    const spinning = this._isAnySpinning();

    const bodyHtml =
      this.activeTab === 'prizes'
        ? this._renderPrizesTab(state)
        : this._renderSlotsTab(state);

    this.el.innerHTML = `
      <div class="modal-card slots-card" role="dialog" aria-modal="true" aria-label="Joe-Corner Slot Machine">
        <div class="modal-header">
          <div>
            <h2>🎰 Celadon Game Corner</h2>
            <div class="muted">${escapeHtml(this.feedbackMsg)}</div>
          </div>
          <div class="slots-balances">
            <div class="money-pill">₽ ${money.toLocaleString()}</div>
            <div class="coin-pill">🪙 ${(this._displayCoins ?? coins).toLocaleString()} Coins</div>
            <button type="button" class="hud-btn close" id="btn-close-slots" ${spinning ? 'disabled' : ''}>[ESC] LEAVE</button>
          </div>
        </div>

        <div class="dex-tab-row">
          <button type="button" class="hud-btn ${this.activeTab === 'slots' ? 'active' : ''}" data-slots-tab="slots" ${spinning ? 'disabled' : ''}>🎰 Slot Machine</button>
          <button type="button" class="hud-btn ${this.activeTab === 'prizes' ? 'active' : ''}" data-slots-tab="prizes" ${spinning ? 'disabled' : ''}>🎁 Prize Counter</button>
        </div>

        ${bodyHtml}
      </div>
    `;

    this.el.querySelector('#btn-close-slots')?.addEventListener('click', () => this.close());
    this.el.querySelectorAll('[data-slots-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this._isAnySpinning()) return;
        audio.playSelect?.();
        this.activeTab = btn.dataset.slotsTab;
        this.render(this.state);
      });
    });

    this.el.querySelector('#btn-buy-coins-10')?.addEventListener('click', () => this._buyCoins(10, 200));
    this.el.querySelector('#btn-buy-coins-50')?.addEventListener('click', () => this._buyCoins(50, 1000));
    this.el.querySelector('#btn-buy-coins-200')?.addEventListener('click', () => this._buyCoins(200, 4000));

    this.el.querySelectorAll('[data-set-bet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this._isAnySpinning()) return;
        audio.playSelect?.();
        this.bet = Number(btn.dataset.setBet) || 1;
        this.render(this.state);
      });
    });

    this.el.querySelector('#btn-slot-spin')?.addEventListener('click', () => this._startSpin());
    this.el.querySelector('#btn-slot-stop-next')?.addEventListener('click', () => this._stopNext());
    this.el.querySelector('#btn-slot-stop-all')?.addEventListener('click', () => this._stopAll());

    this.el.querySelectorAll('[data-stop-reel]').forEach((btn) => {
      btn.addEventListener('click', () => this._stopReel(Number(btn.dataset.stopReel)));
    });
    this.el.querySelectorAll('[data-reel-window]').forEach((win) => {
      win.addEventListener('click', () => {
        const idx = Number(win.dataset.reelWindow);
        if (this.reelSpinning[idx]) this._stopReel(idx);
      });
    });

    this.el.querySelectorAll('[data-redeem-prize]').forEach((btn) => {
      btn.addEventListener('click', () => this._redeemPrize(btn.dataset.redeemPrize));
    });
    // While the reels spin, confirm means "stop next reel", so hide the cursor until they stop.
    if (spinning) clearKbFocus(this.el);
    else this._kb.restore();
  }
}
