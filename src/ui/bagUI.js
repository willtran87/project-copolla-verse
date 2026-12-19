import * as itemsData from '../data/items.js';
import * as creaturesMod from '../data/creatures.js';
import { TYPE_COLORS, STATUS_INFO } from '../data/types.js';
import { BADGES, BADGE_LIST } from '../data/trainers.js';
import { HM_REQUIREMENTS } from '../data/kantoMapData.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { KbCursor } from './kbCursor.js';

const { ITEMS, ITEM_LIST, getItemIconUrl } = itemsData;
const {
  SPECIES = {},
  TM_MOVES,
  canLearnTm,
  teachMove,
  applyRareCandy,
  getDisplayName,
} = creaturesMod;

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

export class BagUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;
    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.activeTab = 'medicine'; // 'balls' | 'medicine' | 'tms' | 'key' | 'treasure'
    this.selectedItemId = null;
    this.feedback = 'Select a pocket or medicine item to heal a party Copollamon.';

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });

    // Keyboard: routed through the input router (layer pushed in open(), popped in close()).
    // Two cursor zones: the left item column and the right party column ("Use"/"Teach" buttons).
    this._kbZone = 'items';
    this._popLayer = null;
    this._cursor = new KbCursor({
      root: () => this.el,
      selector: () =>
        this._kbZone === 'party'
          ? '.bag-party-col button:not([disabled])'
          : '.bag-items-col button:not([disabled])',
    });
    this._onKeyDown = (e, ctx) => this._handleKey(e, ctx);
  }

  open(state, tab = null) {
    this.isOpen = true;
    this.state = state;
    if (tab) this.activeTab = tab;
    this.selectedItemId = null;
    this.feedback = this._defaultFeedbackForTab(this.activeTab);
    this._kbZone = 'items';
    this._cursor.clear();
    this.el.classList.remove('hidden');
    this._popLayer?.();
    this._popLayer = input.pushLayer('bag', this._onKeyDown, { isActive: () => this.isOpen });
    this.render(state);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _switchTab(nextTab) {
    if (!nextTab || nextTab === this.activeTab) return;
    audio.playSelect?.();
    this.activeTab = nextTab;
    this.selectedItemId = null;
    this.feedback = this._defaultFeedbackForTab(nextTab);
    this._kbZone = 'items';
    this._cursor.clear();
    this.render(this.state);
  }

  /**
   * Bag keys: Left/Right (or 1-6) switch pocket; Up/Down move in the current column; Confirm
   * uses the focused button (picking an item jumps to the party column); Cancel backs out of
   * the party column, then closes; B (bag) closes.
   */
  _handleKey(e, ctx) {
    if (!this.isOpen) return;
    const tabs = ['balls', 'medicine', 'stones', 'tms', 'key', 'treasure'];
    if (ctx.is('bag')) {
      e.preventDefault();
      audio.playSelect?.();
      this.close();
      return;
    }
    if (ctx.is('cancel')) {
      e.preventDefault();
      audio.playSelect?.();
      if (this._kbZone === 'party') {
        const selectedId = this.selectedItemId;
        this._kbZone = 'items';
        this.selectedItemId = null;
        this.feedback = this._defaultFeedbackForTab(this.activeTab);
        this.render(this.state);
        const back = selectedId ? this.el.querySelector(`[data-bag-item="${CSS.escape(selectedId)}"]`) : null;
        this._cursor.set(back, { land: false });
        this._cursor.ensure();
        return;
      }
      this.close();
      return;
    }
    if (/^Digit[1-6]$/.test(ctx.code)) {
      e.preventDefault();
      this._switchTab(tabs[Number(ctx.code.slice(5)) - 1]);
      return;
    }
    if (ctx.is('left') || ctx.is('right')) {
      e.preventDefault();
      if (this._kbZone === 'party') {
        if (ctx.is('left')) {
          this._kbZone = 'items';
          const back = this.selectedItemId
            ? this.el.querySelector(`[data-bag-item="${CSS.escape(this.selectedItemId)}"]`)
            : null;
          this._cursor.set(back, { land: false });
          this._cursor.ensure();
          audio.playSelect?.();
        }
        return;
      }
      const delta = ctx.is('right') ? 1 : -1;
      this._switchTab(tabs[(tabs.indexOf(this.activeTab) + delta + tabs.length) % tabs.length]);
      return;
    }
    if (ctx.is('up') || ctx.is('down')) {
      e.preventDefault();
      if (!this._cursor.current()) this._cursor.ensure();
      else this._cursor.move(ctx.is('down') ? 1 : -1);
      audio.playSelect?.();
      return;
    }
    if (ctx.is('confirm')) {
      e.preventDefault();
      if (!this._cursor.current()) {
        this._cursor.ensure();
        return;
      }
      const prevSelected = this.selectedItemId;
      const el = this._cursor.activate();
      if (!el || !this.isOpen) return;
      if (el.matches('[data-bag-item]') && this.selectedItemId && this.selectedItemId !== prevSelected) {
        const target = this.el.querySelector('.bag-party-col button:not([disabled])');
        const useBtn = this.el.querySelector('#btn-bag-use-repel, #btn-bag-use-escape-rope');
        if (target) {
          this._kbZone = 'party';
          this._cursor.set(target, { land: false });
        } else if (useBtn) {
          this._cursor.set(useBtn, { land: false });
        }
      } else if (this._kbZone === 'party' && !this.el.querySelector('.bag-party-col button:not([disabled])')) {
        this._kbZone = 'items';
        this._cursor.ensure();
      }
      return;
    }
    if (ctx.code === 'Tab' || ctx.is('dex') || ctx.is('menu')) e.preventDefault();
  }

  _defaultFeedbackForTab(tab) {
    if (tab === 'key') return 'Key Items, Joe-Finder radar, Coins & Gym Badges earned on your journey.';
    if (tab === 'balls') return 'Joeballs can be thrown during wild or legendary encounters!';
    if (tab === 'stones') return 'Select an Evolution Stone or Joe-Link Cable, then choose an ABLE! party Copollamon.';
    if (tab === 'tms') return 'Select an owned Gym TM, then choose a compatible party creature to teach.';
    if (tab === 'treasure') return 'Arcade Coins and rare Treasures like Joe-Nuggets (sell at Joe-Mart!).';
    return 'Select a medicine item to heal, cure, restore PP, or use Vitamins, Repel, Escape Rope & Rare Candy. Battle items (X Attack, Dire Hit…) are used during battle.';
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
    if (item.category === 'stone') {
      return Boolean(creaturesMod.getStoneEvolutionTarget?.(c.speciesId, item.id));
    }
    if (item.repelSteps || item.escapeRope || item.category === 'treasure') return false;
    if (item.rareCandy) return true;
    if (item.revive) return c.hp <= 0;
    if (c.hp <= 0) return false;
    if (item.restorePp) {
      return Array.isArray(c.moves) && c.moves.some((m) => (m.pp ?? m.maxPp ?? 0) < (m.maxPp ?? 15));
    }
    if (item.category === 'battle') return false;
    if (item.vitaminStat === 'pp') return this._ppUpEligible(c);
    if (item.vitaminStat) return this._vitaminUses(c, item.vitaminStat) < this._vitaminLimit();
    if (item.curesStatusType) {
      return (
        c.status === item.curesStatusType ||
        (item.curesStatusType === 'poison' && c.status === 'toxic')
      );
    }
    if (item.fullRestore || (item.curesStatus && item.heal)) {
      return c.hp < c.maxHp || Boolean(c.status);
    }
    if (item.curesStatus) return Boolean(c.status);
    if (item.heal) return c.hp < c.maxHp;
    return false;
  }

  _useEscapeRope(itemId) {
    const count = this.state?.bag?.[itemId] ?? 0;
    if (count <= 0) return;

    if (this.handlers.onUseEscapeRope) {
      const res = this.handlers.onUseEscapeRope(itemId);
      if (res === false) return;
    } else {
      this.state.bag[itemId] = Math.max(0, count - 1);
      this.handlers.onChange?.();
    }
    audio.playSelect?.();
    this.close();
  }

  _applyItem(itemId, partyIdx = 0) {
    const item = ITEMS[itemId];
    const count = this.state?.bag?.[itemId] ?? 0;
    if (!item || count <= 0) return;

    if (item.escapeRope) {
      this._useEscapeRope(itemId);
      return;
    }

    if (item.category === 'battle') {
      this.feedback = `${item.name} can only be used during battle!`;
      if (this.isOpen) this.render(this.state);
      return;
    }

    if (item.repelSteps) {
      if (this.handlers.onUseItem) {
        const ok = this.handlers.onUseItem(itemId, partyIdx);
        if (ok === false) {
          if ((this.state?.repelSteps ?? 0) > 0) {
            this.feedback = "REPEL's effect still lingers!";
            this.render(this.state);
          }
          return;
        }
      } else {
        if ((this.state.repelSteps ?? 0) > 0) {
          audio.playBump?.() ?? audio.playDialog?.();
          this.feedback = "REPEL's effect still lingers!";
          this.render(this.state);
          return;
        }
        this.state.bag[itemId] = Math.max(0, count - 1);
        this.state.repelSteps = Math.max(this.state.repelSteps ?? 0, item.repelSteps);
      }
      audio.playSelect?.();
      this.feedback = `${item.name} applied! Weak wild Copollamons will stay away for ${this.state.repelSteps ?? item.repelSteps} steps.`;
      if ((this.state.bag?.[itemId] ?? 0) <= 0) {
        this.selectedItemId = null;
      }
      this.render(this.state);
      return;
    }

    const c = this.state?.party?.[partyIdx];
    if (!c || !this._canUseOn(item, c)) return;

    if (item.category === 'stone') {
      const targetId = creaturesMod.getStoneEvolutionTarget?.(c.speciesId, itemId);
      if (!targetId) return;
      if (this.handlers.onUseItem) {
        const ok = this.handlers.onUseItem(itemId, partyIdx);
        if (ok === false) return;
        if (this.isOpen) {
          this.feedback = `Used ${item.name} on ${getDisplayName(c)}!`;
          if ((this.state.bag?.[itemId] ?? 0) <= 0) this.selectedItemId = null;
          this.render(this.state);
        }
        return;
      }
      this.state.bag[itemId] = Math.max(0, count - 1);
      creaturesMod.evolveCreature?.(c, targetId);
      audio.playEvolve?.() ?? audio.playLevelUp?.();
      this.feedback = `${getDisplayName(c)} evolved!`;
      if ((this.state.bag?.[itemId] ?? 0) <= 0) this.selectedItemId = null;
      if (this.isOpen) this.render(this.state);
      return;
    }

    // Vitamins & all-move PP restorers are resolved locally (single source of truth in this pocket).
    const handledLocally = Boolean(item.vitaminStat || item.restoreAllMoves);
    let localNote = '';
    if (handledLocally) {
      localNote = this._applyGen1Consumable(item, c) || '';
      if (!localNote) return;
      this.state.bag[itemId] = Math.max(0, count - 1);
      this.handlers.onChange?.();
    } else if (this.handlers.onUseItem) {
      const ok = this.handlers.onUseItem(itemId, partyIdx);
      if (ok === false) return;
    } else {
      this.state.bag[itemId] = Math.max(0, count - 1);
      if (item.rareCandy) {
        applyRareCandy?.(c);
      } else if (item.revive) {
        c.hp = Math.max(1, Math.round(c.maxHp * item.revive));
        c.status = null;
        c.statusTurns = 0;
      } else if (item.fullRestore) {
        c.hp = c.maxHp;
        c.status = null;
        c.statusTurns = 0;
      } else {
        if (item.heal) c.hp = Math.min(c.maxHp, c.hp + item.heal);
        if (item.curesStatus) {
          c.status = null;
          c.statusTurns = 0;
        }
        if (
          item.curesStatusType &&
          (c.status === item.curesStatusType ||
            (item.curesStatusType === 'poison' && c.status === 'toxic'))
        ) {
          c.status = null;
          c.statusTurns = 0;
        }
        if (item.restorePp && Array.isArray(c.moves)) {
          const targetMove = c.moves.find((m) => (m.pp ?? m.maxPp ?? 0) < (m.maxPp ?? 15));
          if (targetMove) {
            const maxPp = targetMove.maxPp ?? 15;
            targetMove.pp = Math.min(maxPp, (targetMove.pp ?? 0) + item.restorePp);
          }
        }
      }
    }

    if (item.rareCandy) {
      audio.playLevelUp?.() ?? audio.playHeal();
    } else {
      audio.playHeal();
    }
    this.feedback = localNote
      ? `Used ${item.name} on ${getDisplayName(c)}: ${localNote}`
      : `Used ${item.name} on ${getDisplayName(c)}!`;
    if ((this.state.bag?.[itemId] ?? 0) <= 0) {
      this.selectedItemId = null;
    }
    if (this.isOpen) this.render(this.state);
  }

  _vitaminLimit() {
    return 10;
  }

  _vitaminUses(c, stat) {
    return Number(c?.vitaminUses?.[stat]) || 0;
  }

  _ppUpEligible(c) {
    return Array.isArray(c?.moves) && c.moves.some((m) => (m.ppUps ?? 0) < 3);
  }

  /**
   * Applies a Vitamin / PP Up / all-move PP restorer. Returns a result note, or '' if nothing happened.
   */
  _applyGen1Consumable(item, c) {
    if (!item || !c) return '';
    if (item.restoreAllMoves && item.restorePp && Array.isArray(c.moves)) {
      let restored = 0;
      for (const m of c.moves) {
        const maxPp = m.maxPp ?? 15;
        const before = m.pp ?? maxPp;
        m.pp = Math.min(maxPp, before + item.restorePp);
        restored += m.pp - before;
      }
      return restored > 0 ? `restored ${restored} PP across all moves!` : '';
    }
    const stat = item.vitaminStat;
    if (!stat) return '';
    if (stat === 'pp') {
      if (!this._ppUpEligible(c)) return '';
      let boosted = 0;
      for (const m of c.moves) {
        if ((m.ppUps ?? 0) >= 3) continue;
        const base = m.basePp ?? m.maxPp ?? 15;
        m.basePp = base;
        const gain = Math.max(1, Math.floor(base / 5));
        m.maxPp = Math.min(64, (m.maxPp ?? base) + gain);
        m.pp = Math.min(m.maxPp, (m.pp ?? m.maxPp) + gain);
        m.ppUps = (m.ppUps ?? 0) + 1;
        boosted += 1;
      }
      return boosted > 0 ? `max PP rose on ${boosted} move${boosted === 1 ? '' : 's'}!` : '';
    }
    if (this._vitaminUses(c, stat) >= this._vitaminLimit()) return '';
    c.vitaminUses = { ...(c.vitaminUses || {}), [stat]: this._vitaminUses(c, stat) + 1 };
    if (stat === 'hp') {
      c.maxHp = (c.maxHp || 20) + 4;
      c.hp = Math.min(c.maxHp, (c.hp || 0) + 4);
      return 'max HP rose by 4!';
    }
    if (stat === 'atk') c.atk = (c.atk || 10) + 3;
    else if (stat === 'def') c.def = (c.def || 10) + 3;
    else if (stat === 'spd') c.spd = (c.spd || 10) + 3;
    else if (stat === 'sp') {
      c.spAtk = (c.spAtk || 10) + 3;
      c.spDef = (c.spDef || 10) + 3;
    } else return '';
    return stat === 'sp' ? 'Sp.ATK and Sp.DEF rose!' : `${stat.toUpperCase()} rose!`;
  }

  _applyTm(tmItemId, partyIdx) {
    const item = ITEMS[tmItemId];
    const tmId = item?.tmId || tmItemId;
    const c = this.state?.party?.[partyIdx];
    if (!c || !tmId) return;

    if (this.handlers.onTeachTm) {
      const res = this.handlers.onTeachTm(tmId, partyIdx);
      if (res === false) return;
      this.feedback = `Teaching ${item?.name || tmId} to ${getDisplayName(c)}...`;
      if (this.isOpen) this.render(this.state);
      return;
    }

    const tmEntry = TM_MOVES?.[tmId];
    const moveObj = tmEntry?.move || tmEntry;
    if (!moveObj || !canLearnTm?.(c, tmId)) return;
    if ((c.moves || []).length < 4) {
      teachMove?.(c, moveObj);
      audio.playLevelUp?.() ?? audio.playHeal();
      this.feedback = `${getDisplayName(c)} learned ${moveObj.name}!`;
    } else {
      this.feedback = `${getDisplayName(c)} already knows 4 moves.`;
    }
    this.render(this.state);
  }

  _renderKeyItemsHtml(state) {
    const keyItems =
      state.keyItems instanceof Set
        ? Array.from(state.keyItems)
        : Array.isArray(state.keyItems)
          ? state.keyItems
          : [];
    const ownsKeyItem = (id) => keyItems.includes(id) || (state.bag?.[id] ?? 0) > 0;
    const badges = state.badges || [];
    const badgeList =
      Array.isArray(BADGE_LIST) && BADGE_LIST.length
        ? BADGE_LIST
        : Object.values(BADGES || {});
    const earnedCount = badgeList.filter((b) => this._hasBadge(badges, b.id)).length;
    const coins = state.coins ?? 0;

    const keyCards = [];
    if (keyItems.includes('town_map')) {
      keyCards.push(`
        <div class="bag-key-card">
          <div class="bag-item-left">
            <span class="bag-item-icon">${renderItemIconHtml('town_map', 'Town Map', '🗺️')}</span>
            <div>
              <div><strong>Town Map</strong></div>
              <div class="muted">View all Copolla cities, routes, Gyms &amp; Fly fast-travel.</div>
            </div>
          </div>
          <button type="button" class="action-btn" id="btn-bag-open-map">🗺️ Open Map</button>
        </div>
      `);
    }
    if (ownsKeyItem('bicycle')) {
      const bikeItem = ITEMS.bicycle;
      const mounted = Boolean(state.bikeActive);
      keyCards.push(`
        <div class="bag-key-card">
          <div class="bag-item-left">
            <span class="bag-item-icon">${renderItemIconHtml('bicycle', bikeItem?.name || 'Bicycle', bikeItem?.icon || '🚲')}</span>
            <div>
              <div><strong>${escapeHtml(bikeItem?.name || 'Bicycle')}</strong></div>
              <div class="muted">${escapeHtml(bikeItem?.desc || 'A folding bike for high-speed travel and Cycling Road access!')}</div>
            </div>
          </div>
          <button type="button" class="action-btn" id="btn-bag-toggle-bike">${mounted ? '🚶 Dismount' : '🚲 Mount'}</button>
        </div>
      `);
    }
    if (ownsKeyItem('joe_finder')) {
      keyCards.push(`
        <div class="bag-key-card">
          <div class="bag-item-left">
            <span class="bag-item-icon">${renderItemIconHtml('joe_finder', 'Joe-Finder (Itemfinder)', '📡')}</span>
            <div>
              <div><strong>Joe-Finder (Itemfinder)</strong></div>
              <div class="muted">Pings buried hidden items nearby and highlights their direction!</div>
            </div>
          </div>
          <button type="button" class="action-btn" id="btn-bag-itemfinder">📡 Scan Area</button>
        </div>
      `);
    }
    if (ownsKeyItem('running_shoes')) {
      keyCards.push(`
        <div class="bag-key-card">
          <div class="bag-item-left">
            <span class="bag-item-icon">${renderItemIconHtml('running_shoes', 'Running Shoes', '👟')}</span>
            <div>
              <div><strong>Running Shoes</strong></div>
              <div class="muted">Hold <b>Shift</b> while exploring to dash across Copolla!</div>
            </div>
          </div>
          <span class="key-equipped-pill">Equipped</span>
        </div>
      `);
    }
    // The Joedex is gifted together with the starter, so a non-empty party implies ownership.
    if (ownsKeyItem('joedex') || (state.party?.length ?? 0) > 0) {
      const dexItem = itemsData.ITEM_MODELS_BY_ID?.joedex;
      const caught =
        state.joedexCaught instanceof Set
          ? state.joedexCaught.size
          : Array.isArray(state.joedexCaught)
            ? state.joedexCaught.length
            : 0;
      keyCards.push(`
        <div class="bag-key-card">
          <div class="bag-item-left">
            <span class="bag-item-icon">${renderItemIconHtml('joedex', 'Joedex', '📕')}</span>
            <div>
              <div><strong>Joedex</strong></div>
              <div class="muted">${escapeHtml(dexItem?.desc || 'Prof. Joe’s handheld encyclopedia of every Copollamon you meet.')}</div>
            </div>
          </div>
          <span class="key-equipped-pill">📕 ${caught} Caught</span>
        </div>
      `);
    }
    keyCards.push(`
      <div class="bag-key-card">
        <div class="bag-item-left">
          <span class="bag-item-icon">${renderItemIconHtml('coin_case', 'Coin Case', '🪙')}</span>
          <div>
            <div><strong>Coin Case</strong></div>
            <div class="muted">Spend Coins at the Joe-Corner Slot Machine &amp; Prize Counter!</div>
          </div>
        </div>
        <span class="key-equipped-pill">🪙 ${coins.toLocaleString()} Coins</span>
      </div>
    `);

    const HM_IDS = ['hm01_cut', 'hm02_fly', 'hm03_surf', 'hm04_strength', 'hm05_flash'];
    for (const hmId of HM_IDS) {
      if (!ownsKeyItem(hmId)) continue;
      const item = ITEMS[hmId];
      if (!item) continue;
      const reqBadgeId = HM_REQUIREMENTS[hmId] || item.badgeReq;
      const badgeName = reqBadgeId ? BADGES[reqBadgeId]?.name || reqBadgeId : '';
      const unlocked = reqBadgeId ? this._hasBadge(badges, reqBadgeId) : true;
      const statusPill = unlocked
        ? `<span class="key-equipped-pill">✓ Ready</span>`
        : `<span class="key-equipped-pill" style="background:#fee2e2;border-color:#991b1b;color:#991b1b">🔒 Needs ${escapeHtml(badgeName)}</span>`;
      keyCards.push(`
        <div class="bag-key-card">
          <div class="bag-item-left">
            <span class="bag-item-icon">${renderItemIconHtml(item.id, item.name, item.icon || '💿')}</span>
            <div>
              <div><strong>${escapeHtml(item.name)}</strong></div>
              <div class="muted">${escapeHtml(item.desc || '')}</div>
            </div>
          </div>
          ${statusPill}
        </div>
      `);
    }

    const ROD_IDS = ['old_rod', 'good_rod', 'super_rod'];
    for (const rodId of ROD_IDS) {
      if (!ownsKeyItem(rodId)) continue;
      const item = ITEMS[rodId];
      if (!item) continue;
      keyCards.push(`
        <div class="bag-key-card">
          <div class="bag-item-left">
            <span class="bag-item-icon">${renderItemIconHtml(item.id, item.name, item.icon || '🎣')}</span>
            <div>
              <div><strong>${escapeHtml(item.name)}</strong></div>
              <div class="muted">${escapeHtml(item.desc || '')}</div>
            </div>
          </div>
          <button type="button" class="action-btn" data-use-rod="${escapeHtml(item.id)}">🎣 Fish</button>
        </div>
      `);
    }

    const KEY_ICONS = {
      oaks_parcel: '📦',
      bike_voucher: '🎟️',
      fresh_water: '🥤',
      gold_teeth: '🦷',
      old_amber: '🟠',
      helix_fossil: '🐚',
      dome_fossil: '🦀',
      card_key: '💳',
      ss_ticket: '🎫',
      silph_scope: '🔭',
      poke_flute: '🪈',
      secret_key: '🗝️',
    };
    const STORY_KEY_IDS = [
      'oaks_parcel',
      'bike_voucher',
      'fresh_water',
      'gold_teeth',
      'old_amber',
      'helix_fossil',
      'dome_fossil',
      'card_key',
      'ss_ticket',
      'silph_scope',
      'poke_flute',
      'secret_key',
    ];
    const handledIds = new Set([
      'town_map',
      'bicycle',
      'joe_finder',
      'running_shoes',
      ...HM_IDS,
      ...ROD_IDS,
      ...STORY_KEY_IDS,
    ]);
    const extraStoryItems = ITEM_LIST.filter(
      (item) => item.category === 'key' && !handledIds.has(item.id) && ownsKeyItem(item.id)
    ).map((item) => item.id);

    for (const keyId of [...STORY_KEY_IDS, ...extraStoryItems]) {
      if (!ownsKeyItem(keyId)) continue;
      const item = ITEMS[keyId];
      if (!item) continue;
      keyCards.push(`
        <div class="bag-key-card">
          <div class="bag-item-left">
            <span class="bag-item-icon">${renderItemIconHtml(item.id, item.name, item.icon || KEY_ICONS[item.id] || '🗝️')}</span>
            <div>
              <div><strong>${escapeHtml(item.name)}</strong></div>
              <div class="muted">${escapeHtml(item.desc || 'Important story Key Item.')}</div>
            </div>
          </div>
          <span class="key-equipped-pill">Key Item</span>
        </div>
      `);
    }

    const badgesHtml = badgeList
      .map((b) => {
        const earned = this._hasBadge(badges, b.id);
        const badgeIconUrl = b.iconUrl ? `./${String(b.iconUrl).replace(/^\/+/, '')}` : '';
        const iconHtml = badgeIconUrl
          ? `<img src="${escapeHtml(badgeIconUrl)}" alt="${escapeHtml(b.name)}" style="width:22px;height:22px;object-fit:contain;vertical-align:middle;${earned ? '' : 'filter:grayscale(1) opacity(0.35)'}" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline'" /><span style="display:none">${earned ? '🏅' : '🔒'}</span>`
          : earned ? '🏅' : '🔒';
        return `
          <div class="bag-badge-chip ${earned ? 'earned' : 'locked'}" style="${earned && b.color ? `border-color:${b.color}` : ''}">
            <span class="bag-badge-icon">${iconHtml}</span>
            <div>
              <div><strong>${escapeHtml(b.name)}</strong></div>
              <div class="muted">${earned ? `${escapeHtml(b.gym)} • Earned` : `Defeat ${escapeHtml(b.leader)}`}</div>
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

  _renderTreasureHtml(state) {
    const bag = state.bag || {};
    const coins = state.coins ?? 0;
    const treasureItems = ITEM_LIST.filter((item) => item.category === 'treasure');
    const ownedTreasures = treasureItems.filter((item) => (bag[item.id] ?? 0) > 0);

    const treasureCards =
      ownedTreasures.length === 0
        ? `
          <div class="pc-empty muted">
            No Treasure items in your Bag yet. Use <b>📡 Joe-Finder</b> to uncover buried Joe-Nuggets!
          </div>
        `
        : ownedTreasures
            .map((item) => {
              const count = bag[item.id] ?? 0;
              const sellVal = getItemSellPrice(item.id);
              return `
                <div class="bag-key-card">
                  <div class="bag-item-left">
                    <span class="bag-item-icon">${renderItemIconHtml(item.id, item.name, item.icon || '💎')}</span>
                    <div>
                      <div><strong>${escapeHtml(item.name)}</strong></div>
                      <div class="muted">${escapeHtml(item.desc || '')}${sellVal > 0 ? ` • Sell at Joe-Mart: ₽${sellVal.toLocaleString()}` : ''}</div>
                    </div>
                  </div>
                  <span class="bag-qty">×${count}</span>
                </div>
              `;
            })
            .join('');

    return `
      <div class="bag-key-pocket">
        <div class="bag-key-card">
          <div class="bag-item-left">
            <span class="bag-item-icon">${renderItemIconHtml('game_coin', 'Celadon Game Corner Coins', '🪙')}</span>
            <div>
              <div><strong>Celadon Game Corner Coins</strong></div>
              <div class="muted">Win Coins on the Slot Machine or redeem them for TMs &amp; rare Copollamons!</div>
            </div>
          </div>
          <span class="key-equipped-pill">🪙 ${coins.toLocaleString()} Coins</span>
        </div>
        ${treasureCards}
      </div>
    `;
  }

  _renderTmsHtml(bag) {
    const tmItems = ITEM_LIST.filter(
      (item) => (item.category === 'tm' || Boolean(item.tmId)) && (bag[item.id] ?? 0) > 0
    );

    if (tmItems.length === 0) {
      return `
        <div class="pc-empty muted">
          No Gym TMs owned yet! Defeat Copolla Gym Leaders, Indigo League, or redeem Coins at Celadon Game Corner.
        </div>
      `;
    }

    return tmItems
      .map((item) => {
        const tmId = item.tmId || item.id;
        const tmEntry = TM_MOVES?.[tmId];
        const move = tmEntry?.move || tmEntry;
        const selected = this.selectedItemId === item.id;
        const tc = move ? TYPE_COLORS[move.type] || TYPE_COLORS.Normal : TYPE_COLORS.Normal;
        const count = bag[item.id] ?? 1;
        return `
          <button type="button" class="bag-item-btn ${selected ? 'selected' : ''}" data-bag-item="${escapeHtml(item.id)}">
            <div class="bag-item-left">
              <span class="bag-item-icon">${renderItemIconHtml(item.id, item.name, item.icon || '💿')}</span>
              <div>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                  <strong>${escapeHtml(item.name)}</strong>
                  ${move ? `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(move.type)}</span>` : ''}
                </div>
                <div class="muted">${escapeHtml(move?.desc || item.desc || '')}</div>
              </div>
            </div>
            <span class="bag-qty">×${count}</span>
          </button>
        `;
      })
      .join('');
  }

  _pocketCounts(state) {
    const bag = state?.bag || {};
    const keyItems = state?.keyItems;
    const ownsKey = (id) =>
      (keyItems instanceof Set ? keyItems.has(id) : Array.isArray(keyItems) && keyItems.includes(id)) ||
      (bag[id] ?? 0) > 0;
    const counts = { balls: 0, medicine: 0, stones: 0, tms: 0, key: 0, treasure: 0 };
    if (ownsKey('joedex') || (state?.party?.length ?? 0) > 0) counts.key += 1;
    for (const item of ITEM_LIST) {
      const qty = bag[item.id] ?? 0;
      if (item.category === 'key') {
        if (ownsKey(item.id) || item.id === 'town_map' || item.id === 'running_shoes') counts.key += 1;
      } else if (qty > 0) {
        if (item.category === 'ball') counts.balls += 1;
        else if (item.category === 'stone') counts.stones += 1;
        else if (item.category === 'tm' || item.tmId) counts.tms += 1;
        else if (item.category === 'treasure') counts.treasure += 1;
        else counts.medicine += 1;
      }
    }
    return counts;
  }

  render(state = this.state) {
    if (!this.isOpen || !state) return;
    this.state = state;
    const bag = state.bag || {};
    const party = state.party || [];
    const coins = state.coins ?? 0;

    let leftColHtml = '';
    if (this.activeTab === 'key') {
      leftColHtml = this._renderKeyItemsHtml(state);
    } else if (this.activeTab === 'treasure') {
      leftColHtml = this._renderTreasureHtml(state);
    } else if (this.activeTab === 'tms') {
      leftColHtml = this._renderTmsHtml(bag);
    } else {
      const filteredItems = ITEM_LIST.filter((item) => {
        if (this.activeTab === 'balls') return item.category === 'ball';
        if (this.activeTab === 'stones') return item.category === 'stone';
        return (
          item.category !== 'ball' &&
          item.category !== 'stone' &&
          item.category !== 'tm' &&
          !item.tmId &&
          item.category !== 'key' &&
          item.category !== 'treasure'
        );
      });

      const itemsHtml = filteredItems
        .map((item) => {
          const count = bag[item.id] ?? 0;
          const selected = this.selectedItemId === item.id;
          const icon =
            item.icon ||
            (item.category === 'ball'
              ? '🔴'
              : item.category === 'stone'
                ? item.id === 'joe_link_cable'
                  ? '🔌'
                  : '💎'
                : item.escapeRope
                  ? '🪢'
                  : item.repelSteps
                    ? '🛡️'
                    : item.rareCandy
                      ? '🍬'
                      : '🧪');
          const detailDesc =
            item.category === 'ball'
              ? `${item.catchMult}× Catch • ${item.desc || ''}`
              : item.desc || '';
          return `
            <button
              type="button"
              class="bag-item-btn ${selected ? 'selected' : ''}"
              data-bag-item="${escapeHtml(item.id)}"
              ${count <= 0 ? 'disabled' : ''}
            >
              <div class="bag-item-left">
                <span class="bag-item-icon">${renderItemIconHtml(item.id, item.name, icon)}</span>
                <div>
                  <div><strong>${escapeHtml(item.name)}</strong></div>
                  <div class="muted">${escapeHtml(detailDesc)}</div>
                </div>
              </div>
              <span class="bag-qty">×${count}</span>
            </button>
          `;
        })
        .join('');

      const selectedItem = this.selectedItemId ? ITEMS[this.selectedItemId] : null;
      const repelBanner =
        this.activeTab === 'medicine' && selectedItem?.repelSteps && (bag[selectedItem.id] ?? 0) > 0
          ? `
            <div class="bag-key-card" style="margin-top:4px">
              <div>
                <strong>${escapeHtml(selectedItem.name)}</strong>
                <div class="muted">Active Repel: ${state.repelSteps ?? 0} steps remaining</div>
              </div>
              <button type="button" class="action-btn" id="btn-bag-use-repel">🛡️ Use Repel</button>
            </div>
          `
          : '';

      const escapeRopeBanner =
        this.activeTab === 'medicine' && selectedItem?.escapeRope && (bag[selectedItem.id] ?? 0) > 0
          ? `
            <div class="bag-key-card" style="margin-top:4px">
              <div>
                <strong>${escapeHtml(selectedItem.name)}</strong>
                <div class="muted">Instantly return to Pallet Town!</div>
              </div>
              <button type="button" class="action-btn" id="btn-bag-use-escape-rope">🪢 Use Escape Rope</button>
            </div>
          `
          : '';

      leftColHtml = `
        ${itemsHtml}
        ${repelBanner}
        ${escapeRopeBanner}
        ${
          this.activeTab === 'balls'
            ? `<div class="muted bag-note">Joeballs can be thrown during wild or legendary encounters!</div>`
            : ''
        }
      `;
    }

    const selectedItem = this.selectedItemId ? ITEMS[this.selectedItemId] : null;
    const selectedTmId =
      this.activeTab === 'tms' && selectedItem
        ? selectedItem.tmId || selectedItem.id
        : null;
    const selectedTmEntry = selectedTmId ? TM_MOVES?.[selectedTmId] : null;
    const selectedTmMove = selectedTmEntry?.move || selectedTmEntry;

    const partyHtml = party
      .map((c, idx) => {
        const pct = Math.max(0, Math.round((c.hp / Math.max(1, c.maxHp)) * 100));
        const sp = SPECIES[c.speciesId];
        const primaryType = sp?.type || c.type || c.types?.[0] || 'Normal';
        const secondaryType = sp?.type2 ?? c.type2 ?? (Array.isArray(c.types) ? c.types[1] : null);
        const typePills = [primaryType, secondaryType]
          .filter((t, i, arr) => Boolean(t) && arr.indexOf(t) === i)
          .map((t) => {
            const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
            return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(t)}</span>`;
          })
          .join('');
        const si = c.status ? STATUS_INFO?.[c.status] : null;
        const displayName = getDisplayName(c);

        let actionBtnHtml = '';
        if (
          (this.activeTab === 'medicine' || this.activeTab === 'stones') &&
          selectedItem &&
          !selectedItem.repelSteps &&
          !selectedItem.escapeRope
        ) {
          if (selectedItem.category === 'stone') {
            const targetId = creaturesMod.getStoneEvolutionTarget?.(c.speciesId, selectedItem.id);
            const usable = Boolean(targetId);
            const targetName = targetId ? SPECIES[targetId]?.name || targetId : '';
            actionBtnHtml = `
              <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
                <span class="type-pill" style="background:${usable ? '#16a34a' : '#475569'};color:#fff">${usable ? 'ABLE!' : 'NO USE'}</span>
                <button type="button" class="action-btn ${usable ? 'heal-btn' : 'secondary'}" data-use-target="${idx}" ${
                  usable ? '' : 'disabled'
                } title="${usable ? `Evolve into ${escapeHtml(targetName)}` : 'No effect on this species'}">Use</button>
              </div>
            `;
          } else {
            const usable = this._canUseOn(selectedItem, c);
            const isBattleOnly = selectedItem.category === 'battle';
            actionBtnHtml = `<button type="button" class="action-btn ${usable ? 'heal-btn' : 'secondary'}" data-use-target="${idx}" ${
              usable ? '' : 'disabled'
            } ${isBattleOnly ? 'title="Use during battle"' : ''}>${isBattleOnly ? 'Use during battle' : 'Use'}</button>`;
          }
        } else if (this.activeTab === 'tms' && selectedTmId) {
          const alreadyKnows = Boolean(
            selectedTmMove &&
              Array.isArray(c.moves) &&
              c.moves.some(
                (m) =>
                  (selectedTmMove.id && m.id === selectedTmMove.id) ||
                  m.name === selectedTmMove.name
              )
          );
          const compatible = typeof canLearnTm === 'function' ? canLearnTm(c, selectedTmId) : true;
          const canTeach = compatible && !alreadyKnows;
          const btnLabel = alreadyKnows ? 'Known' : compatible ? 'Teach TM' : 'Incompatible';
          actionBtnHtml = `<button type="button" class="action-btn ${canTeach ? '' : 'secondary'}" data-teach-tm="${idx}" ${
            canTeach ? '' : 'disabled'
          }>${btnLabel}</button>`;
        }

        return `
          <div class="bag-party-row">
            <div class="bag-party-info">
              <div class="bag-party-top">
                <strong>${escapeHtml(displayName)}</strong>
                ${typePills}
                ${si ? `<span class="status-pill" style="background:${si.color}">${escapeHtml(si.shortCode)}</span>` : ''}
                <span class="lvl">Lv.${c.level}</span>
              </div>
              <div class="hp-mini-track"><div class="hp-mini-fill ${this._hpClass(pct)}" style="width:${pct}%"></div></div>
              <div class="muted">${c.hp}/${c.maxHp} HP ${c.hp <= 0 ? '• Fainted' : ''}</div>
            </div>
            ${actionBtnHtml}
          </div>
        `;
      })
      .join('');

    const counts = this._pocketCounts(state);
    const selectedBannerHtml = selectedItem
      ? `
        <div class="bag-selected-banner">
          <div class="bag-selected-head">
            <span style="display:inline-flex;align-items:center;gap:6px">${renderItemIconHtml(selectedItem.id, selectedItem.name, selectedItem.icon || '📦')} ${escapeHtml(selectedItem.name)}</span>
            <span>×${bag[selectedItem.id] ?? 0}</span>
          </div>
          <div class="muted">${escapeHtml(selectedTmMove?.desc || selectedItem.desc || '')}</div>
        </div>
      `
      : '';

    this.el.innerHTML = `
      <div class="modal-card bag-card" role="dialog" aria-modal="true" aria-label="Trainer Bag">
        <div class="modal-header">
          <div>
            <h2>🎒 Trainer Bag</h2>
            <div class="muted">${escapeHtml(this.feedback)}</div>
          </div>
          <div class="modal-header-right" style="flex-wrap:wrap">
            <div class="counter-pill">🪙 ${coins.toLocaleString()} Coins</div>
            <button type="button" class="hud-btn close" id="btn-close-bag">[ESC] CLOSE</button>
          </div>
        </div>

        <div class="dex-tab-row" style="margin-bottom:12px">
          <button type="button" class="hud-btn ${this.activeTab === 'balls' ? 'active' : ''}" id="tab-bag-balls">🔴 Joeballs <span class="bag-tab-count">${counts.balls}</span></button>
          <button type="button" class="hud-btn ${this.activeTab === 'medicine' ? 'active' : ''}" id="tab-bag-med">🧪 Medicine <span class="bag-tab-count">${counts.medicine}</span></button>
          <button type="button" class="hud-btn ${this.activeTab === 'stones' ? 'active' : ''}" id="tab-bag-stones">🪨 Stones <span class="bag-tab-count">${counts.stones}</span></button>
          <button type="button" class="hud-btn ${this.activeTab === 'tms' ? 'active' : ''}" id="tab-bag-tms">💿 TMs <span class="bag-tab-count">${counts.tms}</span></button>
          <button type="button" class="hud-btn ${this.activeTab === 'key' ? 'active' : ''}" id="tab-bag-key">🗝️ Key Items <span class="bag-tab-count">${counts.key}</span></button>
          <button type="button" class="hud-btn ${this.activeTab === 'treasure' ? 'active' : ''}" id="tab-bag-treasure">💎 Treasure <span class="bag-tab-count">${counts.treasure}</span></button>
        </div>

        <div class="bag-body">
          <div class="bag-items-col">
            ${leftColHtml}
          </div>
          <div class="bag-party-col">
            ${selectedBannerHtml}
            <h3>Party (${party.length}/6)</h3>
            <div class="bag-party-list">${partyHtml}</div>
          </div>
        </div>
      </div>
    `;

    this.el.querySelector('#btn-close-bag')?.addEventListener('click', () => this.close());
    this.el.querySelector('#tab-bag-balls')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.activeTab = 'balls';
      this.selectedItemId = null;
      this.feedback = this._defaultFeedbackForTab('balls');
      this.render(this.state);
    });
    this.el.querySelector('#tab-bag-med')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.activeTab = 'medicine';
      this.selectedItemId = null;
      this.feedback = this._defaultFeedbackForTab('medicine');
      this.render(this.state);
    });
    this.el.querySelector('#tab-bag-stones')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.activeTab = 'stones';
      this.selectedItemId = null;
      this.feedback = this._defaultFeedbackForTab('stones');
      this.render(this.state);
    });
    this.el.querySelector('#tab-bag-tms')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.activeTab = 'tms';
      this.selectedItemId = null;
      this.feedback = this._defaultFeedbackForTab('tms');
      this.render(this.state);
    });
    this.el.querySelector('#tab-bag-key')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.activeTab = 'key';
      this.selectedItemId = null;
      this.feedback = this._defaultFeedbackForTab('key');
      this.render(this.state);
    });
    this.el.querySelector('#tab-bag-treasure')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.activeTab = 'treasure';
      this.selectedItemId = null;
      this.feedback = this._defaultFeedbackForTab('treasure');
      this.render(this.state);
    });
    this.el.querySelector('#btn-bag-open-map')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.close();
      this.handlers.onOpenMap?.();
    });
    this.el.querySelector('#btn-bag-toggle-bike')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.handlers.onToggleBike?.();
      if (this.isOpen) this.render(this.state);
    });
    this.el.querySelectorAll('[data-use-rod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rodId = btn.dataset.useRod;
        if (!rodId) return;
        audio.playSelect?.();
        this.close();
        this.handlers.onUseRod?.(rodId);
      });
    });
    this.el.querySelector('#btn-bag-itemfinder')?.addEventListener('click', () => {
      audio.playItemfinderPing?.() ?? audio.playSelect?.();
      this.close();
      this.handlers.onUseItemfinder?.();
    });
    this.el.querySelector('#btn-bag-use-repel')?.addEventListener('click', () => {
      if (!this.selectedItemId) return;
      this._applyItem(this.selectedItemId, 0);
    });
    this.el.querySelector('#btn-bag-use-escape-rope')?.addEventListener('click', () => {
      if (!this.selectedItemId) return;
      this._useEscapeRope(this.selectedItemId);
    });
    this.el.querySelectorAll('[data-bag-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (
          this.activeTab !== 'medicine' &&
          this.activeTab !== 'stones' &&
          this.activeTab !== 'tms'
        ) {
          return;
        }
        audio.playSelect?.();
        this.selectedItemId = btn.dataset.bagItem;
        const item = ITEMS[this.selectedItemId];
        if (this.activeTab === 'tms') {
          this.feedback = `Choose a compatible party creature to teach ${item?.name}.`;
        } else if (item?.category === 'stone') {
          this.feedback = `Choose an ABLE! party creature to evolve with ${item?.name}.`;
        } else if (item?.escapeRope) {
          this.feedback = 'Click "Use Escape Rope" to warp back to Pallet Town.';
        } else if (item?.repelSteps) {
          this.feedback = `Click "Use Repel" to ward off weak wild creatures for ${item.repelSteps} steps.`;
        } else if (item?.category === 'battle') {
          this.feedback = `${item.name} can only be used during battle — use it from the battle Bag menu!`;
        } else if (item?.category === 'vitamin') {
          this.feedback = `Choose a party creature to feed ${item.name} to.`;
        } else {
          this.feedback = `Choose a party creature to use ${item?.name} on.`;
        }
        this.render(this.state);
      });
    });
    this.el.querySelectorAll('[data-use-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.selectedItemId) return;
        this._applyItem(this.selectedItemId, Number(btn.dataset.useTarget));
      });
    });
    this.el.querySelectorAll('[data-teach-tm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.selectedItemId) return;
        this._applyTm(this.selectedItemId, Number(btn.dataset.teachTm));
      });
    });

    if (this._kbZone === 'party' && !this.el.querySelector('.bag-party-col button:not([disabled])')) {
      this._kbZone = 'items';
    }
    if (this._cursor.current() || this._cursor.key) this._cursor.sync();
    else this._cursor.ensure();
  }
}
