import { SPECIES_LIST, getDisplayName, healCreature } from '../data/creatures.js';
import { ITEMS } from '../data/items.js';
import { TYPE_COLORS, STATUS_INFO } from '../data/types.js';
import * as trainersData from '../data/trainers.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { KbCursor, navTargets } from './kbCursor.js';

const PC_ROW_SEL = '.pc-slot, .pc-item-row';

/** Keyboard targets inside one PC row: the row itself (if selectable) then its buttons. */
function pcRowParts(row) {
  const parts = navTargets(row, 'button');
  if (row.dataset.selectParty != null || row.dataset.selectBox != null) parts.unshift(row);
  return parts;
}

function pcRowsIn(container) {
  if (!container) return [];
  return [...container.querySelectorAll(PC_ROW_SEL)].filter((r) => pcRowParts(r).length > 0);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fallbackJoedexRating(seen, caught) {
  const total = SPECIES_LIST.length || 18;
  if (caught >= total) {
    return {
      title: 'Grand Master Joedex!',
      message: `Incredible! You caught all ${total} Copollamons in the Copolla Region! Please accept your official Master Diploma!`,
    };
  }
  if (caught >= 14) {
    return {
      title: 'Almost Complete!',
      message: `${seen} seen, ${caught} caught! You are on the verge of completing the entire Copolla Joedex!`,
    };
  }
  if (caught >= 9) {
    return {
      title: 'Seasoned Researcher!',
      message: `${seen} seen, ${caught} caught! Halfway to full Joedex mastery — explore Route 3 and evolve your team!`,
    };
  }
  if (caught >= 4) {
    return {
      title: 'Promising Progress!',
      message: `${seen} seen, ${caught} caught! Keep catching different species across Routes 1 and 2.`,
    };
  }
  return {
    title: 'Just Getting Started!',
    message: `${seen} seen, ${caught} caught. Head into the tall grass and throw Joeballs to fill your Joedex!`,
  };
}

function formatDateLabel(val) {
  if (!val) return 'Recorded Champion Run';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatPlaytime(sec = 0) {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

export class PCBoxUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.activeTab = 'joes_pc'; // 'joes_pc' | 'items' | 'prof_pc' | 'hof_pc'
    this.selectedPartyIdx = null;
    this.selectedBoxIdx = null;
    this.pendingRelease = null; // { source: 'party' | 'box', idx: number }
    this.notice = 'Copolla PC Terminal ready! Manage Copollamons, Item Storage, Prof. Joe ratings & Hall of Fame.';
    this._popLayer = null;
    this._kbSaved = false;
    this._kbSavedKey = null;
    this._kb = new KbCursor(
      () => this.el,
      '.pc-card button, .pc-card [data-select-party], .pc-card [data-select-box]',
      {
        preferred: () =>
          this.el.querySelector('.pc-card [data-select-party]') ||
          this.el.querySelector('.pc-card .pc-item-row button') ||
          this.el.querySelector('[data-pc-tab].active'),
      }
    ).trackPointer();
    this._onKey = (e, ctx) => this._handleKey(e, ctx);

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });
  }

  open(state, tab = 'joes_pc') {
    this.isOpen = true;
    this._popLayer?.();
    this._popLayer = input.pushLayer('pcBox', this._onKey, { isActive: () => this.isOpen });
    this._kb.reset();
    this._kbSaved = false;
    this._kbSavedKey = null;
    this.state = state;
    this.activeTab = tab || 'joes_pc';
    this.selectedPartyIdx = null;
    this.selectedBoxIdx = null;
    this.pendingRelease = null;
    this.notice = 'Nurse Joe: Welcome to the Joe-Center! Manage your team, stored items, Joedex rating, or Hall of Fame.';
    this.el.classList.remove('hidden');
    this.render(state);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.pendingRelease = null;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _handleKey(e, ctx) {
    if (!this.isOpen) return;
    if (ctx.code === 'Tab') {
      e.preventDefault();
      return;
    }
    if (ctx.is('cancel')) {
      e.preventDefault();
      audio.playSelect?.();
      // Back out one step: release prompt -> swap selection -> close.
      if (this.pendingRelease) {
        this.pendingRelease = null;
        this.render(this.state);
      } else if (this.selectedPartyIdx !== null || this.selectedBoxIdx !== null) {
        this.selectedPartyIdx = null;
        this.selectedBoxIdx = null;
        this.render(this.state);
      } else {
        this.close();
      }
    } else if (ctx.is('confirm')) {
      e.preventDefault();
      this._kb.activate();
    } else if (ctx.isDirection()) {
      e.preventDefault();
      this._moveKb(ctx);
    }
  }

  /**
   * Row-aware cursor movement: inside a party/box/item row, left/right walks the row's controls
   * and then hops to the other column; up/down keeps the same control in the next row.
   */
  _moveKb(ctx) {
    const cur = this._kb.current();
    const row = cur?.closest(PC_ROW_SEL);
    if (!row) {
      this._kb.move(ctx);
      return;
    }
    const parts = pcRowParts(row);
    const sub = Math.max(0, parts.indexOf(cur));
    const col = row.closest('.pc-col') || row.parentElement;
    if (ctx.dx) {
      const ns = sub + ctx.dx;
      if (ns >= 0 && ns < parts.length) {
        this._kb.focus(parts[ns]);
        return;
      }
      const cols = [...this.el.querySelectorAll('.pc-col')];
      const other = cols[cols.indexOf(col) + ctx.dx];
      const rows = pcRowsIn(other);
      if (rows.length) {
        const ri = pcRowsIn(col).indexOf(row);
        const tp = pcRowParts(rows[Math.min(Math.max(0, ri), rows.length - 1)]);
        this._kb.focus(ctx.dx > 0 ? tp[0] : tp[tp.length - 1]);
      }
      return;
    }
    const rows = pcRowsIn(col);
    const nr = rows.indexOf(row) + ctx.dy;
    if (nr >= 0 && nr < rows.length) {
      const tp = pcRowParts(rows[nr]);
      this._kb.focus(tp[Math.min(sub, tp.length - 1)]);
    } else if (ctx.dy < 0) {
      this._kb.move(ctx); // up out of the list: tabs / header buttons
    }
  }

  _wouldLeaveNoConsciousParty(removeIdx, replacementMon = null) {
    const party = this.state?.party || [];
    return !party.some((mon, i) => {
      const next = i === removeIdx ? replacementMon : mon;
      return next && (next.hp ?? 0) > 0;
    });
  }

  _swapOrMove(fromType, idx) {
    const party = this.state.party;
    const box = this.state.pcBox;

    if (fromType === 'party') {
      if (this.selectedBoxIdx !== null) {
        const pMon = party[idx];
        const bMon = box[this.selectedBoxIdx];
        if (this._wouldLeaveNoConsciousParty(idx, bMon)) {
          audio.playCatchFail?.();
          this.notice = 'You must keep at least 1 conscious Copollamon in your party!';
          this.render(this.state);
          return;
        }
        healCreature(pMon);
        party[idx] = bMon;
        box[this.selectedBoxIdx] = pMon;
        this.notice = `Swapped ${getDisplayName(pMon)} with ${getDisplayName(bMon)}!`;
        this.selectedPartyIdx = null;
        this.selectedBoxIdx = null;
        this.pendingRelease = null;
        audio.playSelect?.();
        this.handlers.onChange?.();
        this.render(this.state);
        return;
      }
      this.selectedPartyIdx = this.selectedPartyIdx === idx ? null : idx;
      audio.playSelect?.();
      this.render(this.state);
      return;
    }

    if (fromType === 'box') {
      if (this.selectedPartyIdx !== null) {
        const pMon = party[this.selectedPartyIdx];
        const bMon = box[idx];
        if (this._wouldLeaveNoConsciousParty(this.selectedPartyIdx, bMon)) {
          audio.playCatchFail?.();
          this.notice = 'You must keep at least 1 conscious Copollamon in your party!';
          this.render(this.state);
          return;
        }
        healCreature(pMon);
        party[this.selectedPartyIdx] = bMon;
        box[idx] = pMon;
        this.notice = `Swapped ${getDisplayName(pMon)} with ${getDisplayName(bMon)}!`;
        this.selectedPartyIdx = null;
        this.selectedBoxIdx = null;
        this.pendingRelease = null;
        audio.playSelect?.();
        this.handlers.onChange?.();
        this.render(this.state);
        return;
      }
      this.selectedBoxIdx = this.selectedBoxIdx === idx ? null : idx;
      audio.playSelect?.();
      this.render(this.state);
    }
  }

  _deposit(partyIdx) {
    const party = this.state.party;
    const box = this.state.pcBox;
    if (party.length <= 1) {
      audio.playCatchFail?.();
      this.notice = 'You must keep at least 1 Copollamon in your active party!';
      this.render(this.state);
      return;
    }
    if (this._wouldLeaveNoConsciousParty(partyIdx, null)) {
      audio.playCatchFail?.();
      this.notice = 'You must keep at least 1 conscious Copollamon in your party!';
      this.render(this.state);
      return;
    }
    const [mon] = party.splice(partyIdx, 1);
    healCreature(mon);
    box.push(mon);
    this.selectedPartyIdx = null;
    this.selectedBoxIdx = null;
    this.pendingRelease = null;
    audio.playSelect?.();
    this.notice = `Deposited ${getDisplayName(mon)} into PC Box.`;
    this.handlers.onChange?.();
    this.render(this.state);
  }

  _withdraw(boxIdx) {
    const party = this.state.party;
    const box = this.state.pcBox;
    if (party.length >= 6) {
      audio.playCatchFail?.();
      this.notice = 'Party is full (6/6)! Deposit one or select a party creature to swap.';
      this.render(this.state);
      return;
    }
    const [mon] = box.splice(boxIdx, 1);
    party.push(mon);
    this.selectedPartyIdx = null;
    this.selectedBoxIdx = null;
    this.pendingRelease = null;
    audio.playSelect?.();
    this.notice = `Withdrew ${getDisplayName(mon)} into your party!`;
    this.handlers.onChange?.();
    this.render(this.state);
  }

  _requestRelease(source, idx) {
    const party = this.state.party || [];
    if (source === 'party' && party.length <= 1) {
      audio.playCatchFail?.();
      this.notice = 'Cannot release your last active Copollamon!';
      this.pendingRelease = null;
      this.render(this.state);
      return;
    }
    if (source === 'party' && this._wouldLeaveNoConsciousParty(idx, null)) {
      audio.playCatchFail?.();
      this.notice = 'You must keep at least 1 conscious Copollamon in your party!';
      this.pendingRelease = null;
      this.render(this.state);
      return;
    }
    audio.playSelect?.();
    this.pendingRelease = { source, idx };
    this.render(this.state);
  }

  _confirmRelease() {
    if (!this.pendingRelease || !this.state) return;
    const { source, idx } = this.pendingRelease;
    const party = this.state.party || [];
    const box = this.state.pcBox || [];

    if (source === 'party') {
      if (party.length <= 1) {
        audio.playCatchFail?.();
        this.notice = 'Cannot release your last active Copollamon!';
        this.pendingRelease = null;
        this.render(this.state);
        return;
      }
      if (this._wouldLeaveNoConsciousParty(idx, null)) {
        audio.playCatchFail?.();
        this.notice = 'You must keep at least 1 conscious Copollamon in your party!';
        this.pendingRelease = null;
        this.render(this.state);
        return;
      }
      const [removed] = party.splice(idx, 1);
      this.selectedPartyIdx = null;
      this.pendingRelease = null;
      audio.playSelect?.();
      this.notice = removed
        ? `Bye-bye, ${getDisplayName(removed)}! Hope we meet again!`
        : 'Creature released.';
      this.handlers.onChange?.();
      this.render(this.state);
      return;
    }

    if (source === 'box') {
      const [removed] = box.splice(idx, 1);
      this.selectedBoxIdx = null;
      this.pendingRelease = null;
      audio.playSelect?.();
      this.notice = removed
        ? `Bye-bye, ${getDisplayName(removed)}! Hope we meet again!`
        : 'Creature released.';
      this.handlers.onChange?.();
      this.render(this.state);
    }
  }

  _depositItem(itemId, qty) {
    if (!this.state) return;
    if (!this.state.bag) this.state.bag = {};
    if (!this.state.pcItems) this.state.pcItems = {};

    const owned = this.state.bag[itemId] ?? 0;
    const amount = Math.min(owned, Math.max(1, qty));
    if (amount <= 0) return;

    if (this.handlers.onDepositItem) {
      const res = this.handlers.onDepositItem(itemId, amount);
      if (res === false) return;
    } else {
      this.state.bag[itemId] = Math.max(0, owned - amount);
      this.state.pcItems[itemId] = (this.state.pcItems[itemId] ?? 0) + amount;
    }
    const name = ITEMS[itemId]?.name || itemId;
    audio.playSelect?.();
    this.notice = `Stored ${amount}× ${name} in Item Storage.`;
    this.handlers.onChange?.();
    this.render(this.state);
  }

  _withdrawItem(itemId, qty) {
    if (!this.state) return;
    if (!this.state.bag) this.state.bag = {};
    if (!this.state.pcItems) this.state.pcItems = {};

    const stored = this.state.pcItems[itemId] ?? 0;
    const amount = Math.min(stored, Math.max(1, qty));
    if (amount <= 0) return;

    if (this.handlers.onWithdrawItem) {
      const res = this.handlers.onWithdrawItem(itemId, amount);
      if (res === false) return;
    } else {
    const nextStored = Math.max(0, stored - amount);
    if (nextStored === 0) delete this.state.pcItems[itemId];
    else this.state.pcItems[itemId] = nextStored;
    this.state.bag[itemId] = (this.state.bag[itemId] ?? 0) + amount;
    }
    const name = ITEMS[itemId]?.name || itemId;
    audio.playSelect?.();
    this.notice = `Withdrew ${amount}× ${name} into your Bag.`;
    this.handlers.onChange?.();
    this.render(this.state);
  }

  _tossItem(itemId, qty = 1) {
    if (!this.state?.pcItems) return;
    const item = ITEMS[itemId];
    if (item?.category === 'key') {
      audio.playCatchFail?.();
      this.notice = `You cannot toss an important Key Item like ${item.name}!`;
      this.render(this.state);
      return;
    }
    const stored = this.state.pcItems[itemId] ?? 0;
    const amount = Math.min(stored, Math.max(1, qty));
    if (amount <= 0) return;
    const nextStored = Math.max(0, stored - amount);
    if (nextStored === 0) delete this.state.pcItems[itemId];
    else this.state.pcItems[itemId] = nextStored;
    const name = item?.name || itemId;
    audio.playSelect?.();
    this.notice = `Tossed ${amount}× ${name} from Item Storage.`;
    this.handlers.onChange?.();
    this.render(this.state);
  }

  _hpClass(pct) {
    if (pct > 50) return 'hp-high';
    if (pct > 22) return 'hp-mid';
    return 'hp-low';
  }

  _renderTypePills(c) {
    const types = Array.isArray(c.types) && c.types.length ? c.types : [c.type || 'Normal'];
    return types
      .map((t) => {
        const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
        return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(t)}</span>`;
      })
      .join('');
  }

  _renderStatusBadge(c) {
    if (!c.status) return '';
    const si = STATUS_INFO?.[c.status];
    if (!si) return `<span class="status-pill">${escapeHtml(c.status)}</span>`;
    return `<span class="status-pill" style="background:${si.color}">${escapeHtml(si.shortCode)}</span>`;
  }

  _renderJoesPc(state) {
    const party = state.party || [];
    const box = state.pcBox || [];

    const partyHtml = party
      .map((c, idx) => {
        const pct = Math.max(0, Math.round((c.hp / Math.max(1, c.maxHp)) * 100));
        const selected = this.selectedPartyIdx === idx;
        const confirming = this.pendingRelease?.source === 'party' && this.pendingRelease.idx === idx;
        const canRelease = party.length > 1;
        return `
          <div class="pc-slot ${selected ? 'selected' : ''}" data-select-party="${idx}">
            <div class="pc-slot-top">
              <strong>${idx === 0 ? '👑 ' : ''}${escapeHtml(getDisplayName(c))}</strong>
              ${this._renderTypePills(c)}
              ${this._renderStatusBadge(c)}
              <span class="lvl">Lv.${c.level}</span>
            </div>
            <div class="hp-mini-track"><div class="hp-mini-fill ${this._hpClass(pct)}" style="width:${pct}%"></div></div>
            <div class="pc-slot-bottom">
              <span class="muted">${c.hp}/${c.maxHp} HP • ATK ${c.atk} DEF ${c.def} SPD ${c.spd}</span>
              <div class="pc-slot-btns">
                <button type="button" class="mini-btn" data-inspect-party="${idx}">Summary</button>
                ${
                  canRelease
                    ? `<button type="button" class="mini-btn" data-deposit="${idx}">→ Box</button>`
                    : ''
                }
                <button
                  type="button"
                  class="mini-btn danger"
                  data-release-party="${idx}"
                  ${canRelease ? '' : 'disabled title="Keep at least 1 Copollamon in your party"'}
                >Release</button>
              </div>
            </div>
            ${
              confirming
                ? `
                  <div class="pc-release-confirm" data-stop-prop="1">
                    <span>Release <b>${escapeHtml(getDisplayName(c))}</b> forever?</span>
                    <div style="display:flex;gap:6px">
                      <button type="button" class="mini-btn danger" data-confirm-release="1">Yes, Release</button>
                      <button type="button" class="mini-btn" data-cancel-release="1">Cancel</button>
                    </div>
                  </div>
                `
                : ''
            }
          </div>
        `;
      })
      .join('');

    const boxHtml =
      box.length === 0
        ? `<div class="pc-empty muted">Your PC Box is empty. Catch more than 6 Copollamons and extras will appear here!</div>`
        : box
            .map((c, idx) => {
              const pct = Math.max(0, Math.round((c.hp / Math.max(1, c.maxHp)) * 100));
              const selected = this.selectedBoxIdx === idx;
              const confirming = this.pendingRelease?.source === 'box' && this.pendingRelease.idx === idx;
              return `
                <div class="pc-slot ${selected ? 'selected' : ''}" data-select-box="${idx}">
                  <div class="pc-slot-top">
                    <strong>${escapeHtml(getDisplayName(c))}</strong>
                    ${this._renderTypePills(c)}
                    ${this._renderStatusBadge(c)}
                    <span class="lvl">Lv.${c.level}</span>
                  </div>
                  <div class="hp-mini-track"><div class="hp-mini-fill ${this._hpClass(pct)}" style="width:${pct}%"></div></div>
                  <div class="pc-slot-bottom">
                    <span class="muted">${c.hp}/${c.maxHp} HP • ATK ${c.atk} DEF ${c.def} SPD ${c.spd}</span>
                    <div class="pc-slot-btns">
                      <button type="button" class="mini-btn" data-inspect-box="${idx}">Summary</button>
                      ${
                        party.length < 6
                          ? `<button type="button" class="mini-btn" data-withdraw="${idx}">← Party</button>`
                          : ''
                      }
                      <button type="button" class="mini-btn danger" data-release-box="${idx}">Release</button>
                    </div>
                  </div>
                  ${
                    confirming
                      ? `
                        <div class="pc-release-confirm" data-stop-prop="1">
                          <span>Release <b>${escapeHtml(getDisplayName(c))}</b> forever?</span>
                          <div style="display:flex;gap:6px">
                            <button type="button" class="mini-btn danger" data-confirm-release="1">Yes, Release</button>
                            <button type="button" class="mini-btn" data-cancel-release="1">Cancel</button>
                          </div>
                        </div>
                      `
                      : ''
                  }
                </div>
              `;
            })
            .join('');

    return `
      <div class="pc-hint muted">
        Tip: Click a creature in Party and one in PC Box to swap directly, use → Box / ← Party, or Release spare creatures.
      </div>
      <div class="pc-columns">
        <div class="pc-col">
          <h3>Active Party (${party.length}/6)</h3>
          <div class="pc-list">${partyHtml}</div>
        </div>
        <div class="pc-col">
          <h3>PC Box (${box.length})</h3>
          <div class="pc-list">${boxHtml}</div>
        </div>
      </div>
    `;
  }

  _renderItemStorage(state) {
    const bag = state.bag || {};
    const pcItems = state.pcItems || {};

    const bagEntries = Object.entries(bag).filter(([id, qty]) => {
      if ((qty ?? 0) <= 0) return false;
      const item = ITEMS[id];
      return !item || item.category !== 'key';
    });

    const pcEntries = Object.entries(pcItems).filter(([, qty]) => (qty ?? 0) > 0);

    const bagRows =
      bagEntries.length === 0
        ? `<div class="pc-empty muted">Your Bag has no storable items.</div>`
        : bagEntries
            .map(([id, qty]) => {
              const item = ITEMS[id];
              const name = item?.name || id;
              const icon = item?.icon || (item?.category === 'ball' ? '🔴' : item?.category === 'tm' ? '💿' : '🎒');
              return `
                <div class="pc-item-row">
                  <div class="pc-item-left">
                    <span>${icon}</span>
                    <div>
                      <strong>${escapeHtml(name)}</strong>
                      <div class="muted">In Bag: ×${qty}</div>
                    </div>
                  </div>
                  <div style="display:flex;gap:5px">
                    <button type="button" class="mini-btn" data-store-item="${escapeHtml(id)}" data-qty="1">→ ×1</button>
                    ${
                      qty > 1
                        ? `<button type="button" class="mini-btn" data-store-item="${escapeHtml(id)}" data-qty="${qty}">All</button>`
                        : ''
                    }
                  </div>
                </div>
              `;
            })
            .join('');

    const pcRows =
      pcEntries.length === 0
        ? `<div class="pc-empty muted">Item Storage PC is empty. Deposit spare items from your Bag!</div>`
        : pcEntries
            .map(([id, qty]) => {
              const item = ITEMS[id];
              const name = item?.name || id;
              const icon = item?.icon || (item?.category === 'ball' ? '🔴' : item?.category === 'tm' ? '💿' : '📦');
              return `
                <div class="pc-item-row">
                  <div class="pc-item-left">
                    <span>${icon}</span>
                    <div>
                      <strong>${escapeHtml(name)}</strong>
                      <div class="muted">Stored: ×${qty}</div>
                    </div>
                  </div>
                  <div style="display:flex;gap:5px">
                    <button type="button" class="mini-btn" data-withdraw-item="${escapeHtml(id)}" data-qty="1">← ×1</button>
                    ${
                      qty > 1
                        ? `<button type="button" class="mini-btn" data-withdraw-item="${escapeHtml(id)}" data-qty="${qty}">All</button>`
                        : ''
                    }
                    ${
                      item?.category !== 'key'
                        ? `<button type="button" class="mini-btn danger" data-toss-item="${escapeHtml(id)}" data-qty="1">Toss 1</button>`
                        : ''
                    }
                  </div>
                </div>
              `;
            })
            .join('');

    return `
      <div class="pc-hint muted">
        Transfer items between your Trainer Bag and your Joe-Center Item Storage PC.
      </div>
      <div class="pc-columns">
        <div class="pc-col">
          <h3>🎒 Trainer Bag (${bagEntries.length} stacks)</h3>
          <div class="pc-list">${bagRows}</div>
        </div>
        <div class="pc-col">
          <h3>📦 PC Item Storage (${pcEntries.length} stacks)</h3>
          <div class="pc-list">${pcRows}</div>
        </div>
      </div>
    `;
  }

  _renderProfPc(state) {
    const total = SPECIES_LIST.length || 18;
    const seen = state.joedexSeen instanceof Set ? state.joedexSeen.size : Array.isArray(state.joedexSeen) ? state.joedexSeen.length : 0;
    const caught = state.joedexCaught instanceof Set ? state.joedexCaught.size : Array.isArray(state.joedexCaught) ? state.joedexCaught.length : 0;
    const pct = Math.min(100, Math.round((caught / total) * 100));

    const rawRating =
      typeof trainersData.getJoedexRating === 'function'
        ? trainersData.getJoedexRating(seen, caught)
        : fallbackJoedexRating(seen, caught);

    const ratingTitle =
      typeof rawRating === 'object' && rawRating
        ? rawRating.title || rawRating.grade || rawRating.tier || 'Joedex Evaluation'
        : 'Joedex Evaluation';
    const ratingMsg =
      typeof rawRating === 'string'
        ? rawRating
        : rawRating?.message || rawRating?.comment || rawRating?.text || rawRating?.rating || fallbackJoedexRating(seen, caught).message;

    const diplomaUnlocked = caught >= Math.min(150, total) || Boolean(state.diplomaEarned);

    return `
      <div class="pc-prof-panel">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div>
            <h3 style="margin:0 0 4px">🔬 Prof. Joe's PC — Joedex Evaluation</h3>
            <div class="muted">Live research assessment synced with Prof. Joe's Lab</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <div class="counter-pill">👁️ Seen: <strong>${seen}/${total}</strong></div>
            <div class="counter-pill">🔴 Caught: <strong>${caught}/${total}</strong></div>
          </div>
        </div>

        <div class="xp-mini-row">
          <span class="muted" style="min-width:95px">Completion</span>
          <div class="xp-mini-track" style="height:10px">
            <div class="xp-mini-fill" style="width:${pct}%"></div>
          </div>
          <strong>${pct}%</strong>
        </div>

        <div class="pc-prof-quote">
          <div class="accent-note" style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:4px">
            ${escapeHtml(ratingTitle)}
          </div>
          <div>“${escapeHtml(ratingMsg)}”</div>
          <div class="muted" style="margin-top:6px">— Prof. Joe</div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div class="muted">
            ${
              diplomaUnlocked
                ? 'Master Joedex Diploma unlocked! Inspect your official certification anytime.'
                : `Catch all ${total} species (${total - caught} remaining) to earn Prof. Joe's Master Diploma!`
            }
          </div>
          ${
            diplomaUnlocked
              ? `<button type="button" class="action-btn primary-cta" id="btn-pc-view-diploma" style="max-width:240px">🏆 View Diploma</button>`
              : ''
          }
        </div>
      </div>
    `;
  }

  _renderHofPc(state) {
    let history = Array.isArray(state.hallOfFameHistory) ? state.hallOfFameHistory : [];
    if (history.length === 0 && state.hallOfFame && Array.isArray(state.hallOfFameTeam) && state.hallOfFameTeam.length > 0) {
      history = [
        {
          date: state.savedAt,
          playerName: state.playerName || 'Joe',
          playTimeSec: state.playTimeSec ?? 0,
          badges: Array.isArray(state.badges) ? state.badges.length : state.badges?.size ?? 0,
          team: state.hallOfFameTeam,
        },
      ];
    }

    if (history.length === 0) {
      return `
        <div class="pc-empty muted" style="padding:32px 20px">
          🏆 No Hall of Fame entries recorded yet.<br/>
          Defeat Champion Grand Joe at Apex Summit to immortalize your championship team here!
        </div>
      `;
    }

    const cards = [...history]
      .reverse()
      .map((entry, idx) => {
        const runNumber = history.length - idx;
        const team = Array.isArray(entry.team)
          ? entry.team
          : Array.isArray(entry.party)
            ? entry.party
            : [];
        const dateStr = formatDateLabel(entry.date || entry.recordedAt || entry.timestamp);
        const trainer = entry.playerName || state.playerName || 'Joe';
        const badgeCount =
          typeof entry.badgeCount === 'number'
            ? entry.badgeCount
            : Array.isArray(entry.badges)
              ? entry.badges.length
              : typeof entry.badges === 'number'
                ? entry.badges
                : 3;
        const playTime = entry.playTimeSec != null ? formatPlaytime(entry.playTimeSec) : null;

        const teamHtml = team
          .map((c, mIdx) => {
            const types = Array.isArray(c.types) && c.types.length ? c.types : [c.type || 'Normal'];
            return `
              <div class="pc-hof-mon">
                <div style="display:flex;justify-content:space-between;gap:6px">
                  <strong>${mIdx === 0 ? '👑 ' : ''}${escapeHtml(getDisplayName(c))}</strong>
                  <span class="lvl-accent">Lv.${c.level ?? '?'}</span>
                </div>
                <div class="muted">${escapeHtml(types.join(' / '))}</div>
              </div>
            `;
          })
          .join('');

        return `
          <div class="pc-hof-entry">
            <div class="pc-hof-head">
              <div>
                <strong class="accent-note">🏆 Hall of Fame Induction #${runNumber}</strong>
                <span class="muted" style="margin-left:8px">${escapeHtml(dateStr)}</span>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <span class="counter-pill">🧢 ${escapeHtml(trainer)}</span>
                <span class="counter-pill">🏅 ${badgeCount} Badges</span>
                ${playTime ? `<span class="counter-pill">⏱️ ${playTime}</span>` : ''}
              </div>
            </div>
            <div class="pc-hof-team">${teamHtml || '<div class="muted">No team members saved.</div>'}</div>
          </div>
        `;
      })
      .join('');

    return `<div class="pc-hof-list">${cards}</div>`;
  }

  render(state = this.state) {
    if (!this.isOpen || !state) return;
    this.state = state;
    const party = state.party || [];
    const box = state.pcBox || [];

    let bodyHtml = '';
    if (this.activeTab === 'items') {
      bodyHtml = this._renderItemStorage(state);
    } else if (this.activeTab === 'prof_pc') {
      bodyHtml = this._renderProfPc(state);
    } else if (this.activeTab === 'hof_pc') {
      bodyHtml = this._renderHofPc(state);
    } else {
      bodyHtml = this._renderJoesPc(state);
    }

    this.el.innerHTML = `
      <div class="modal-card pc-card" role="dialog" aria-modal="true" aria-label="Copolla PC Terminal">
        <div class="modal-header">
          <div>
            <h2>🖥️ Copolla PC Terminal</h2>
            <div class="muted">${escapeHtml(this.notice)}</div>
          </div>
          <div class="modal-header-right">
            <button type="button" class="action-btn heal-btn" id="btn-pc-heal">💖 Full Heal Party</button>
            <button type="button" class="hud-btn close" id="btn-close-pc">[ESC] CLOSE</button>
          </div>
        </div>

        <div class="pc-tabs">
          <button type="button" class="hud-btn ${this.activeTab === 'joes_pc' ? 'active' : ''}" data-pc-tab="joes_pc">💻 Joe's PC</button>
          <button type="button" class="hud-btn ${this.activeTab === 'items' ? 'active' : ''}" data-pc-tab="items">📦 Item Storage</button>
          <button type="button" class="hud-btn ${this.activeTab === 'prof_pc' ? 'active' : ''}" data-pc-tab="prof_pc">🔬 Prof. Joe's PC</button>
          <button type="button" class="hud-btn ${this.activeTab === 'hof_pc' ? 'active' : ''}" data-pc-tab="hof_pc">🏆 Hall of Fame PC</button>
        </div>

        ${bodyHtml}
      </div>
    `;

    this.el.querySelector('#btn-close-pc')?.addEventListener('click', () => this.close());
    this.el.querySelector('#btn-pc-heal')?.addEventListener('click', () => {
      this.handlers.onHealAll?.();
      this.notice = 'Nurse Joe: Your entire party is restored to full health and PP!';
      this.render(this.state);
    });

    this.el.querySelectorAll('[data-pc-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect?.();
        this.activeTab = btn.dataset.pcTab;
        this.pendingRelease = null;
        this.render(this.state);
      });
    });

    // Joe's PC listeners
    this.el.querySelectorAll('[data-inspect-party]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const mon = party[Number(btn.dataset.inspectParty)];
        if (!mon) return;
        audio.playSelect?.();
        this.handlers.onInspect?.(mon);
      });
    });
    this.el.querySelectorAll('[data-inspect-box]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const mon = box[Number(btn.dataset.inspectBox)];
        if (!mon) return;
        audio.playSelect?.();
        this.handlers.onInspect?.(mon);
      });
    });
    this.el.querySelectorAll('[data-deposit]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._deposit(Number(btn.dataset.deposit));
      });
    });
    this.el.querySelectorAll('[data-withdraw]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._withdraw(Number(btn.dataset.withdraw));
      });
    });
    this.el.querySelectorAll('[data-release-party]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._requestRelease('party', Number(btn.dataset.releaseParty));
      });
    });
    this.el.querySelectorAll('[data-release-box]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._requestRelease('box', Number(btn.dataset.releaseBox));
      });
    });
    this.el.querySelectorAll('[data-stop-prop]').forEach((el) => {
      el.addEventListener('click', (e) => e.stopPropagation());
    });
    this.el.querySelectorAll('[data-confirm-release]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._confirmRelease();
      });
    });
    this.el.querySelectorAll('[data-cancel-release]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.playSelect?.();
        this.pendingRelease = null;
        this.render(this.state);
      });
    });
    this.el.querySelectorAll('[data-select-party]').forEach((row) => {
      row.addEventListener('click', () => this._swapOrMove('party', Number(row.dataset.selectParty)));
    });
    this.el.querySelectorAll('[data-select-box]').forEach((row) => {
      row.addEventListener('click', () => this._swapOrMove('box', Number(row.dataset.selectBox)));
    });

    // Item Storage listeners
    this.el.querySelectorAll('[data-store-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._depositItem(btn.dataset.storeItem, Number(btn.dataset.qty));
      });
    });
    this.el.querySelectorAll('[data-withdraw-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._withdrawItem(btn.dataset.withdrawItem, Number(btn.dataset.qty));
      });
    });
    this.el.querySelectorAll('[data-toss-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._tossItem(btn.dataset.tossItem, Number(btn.dataset.qty));
      });
    });

    // Prof. Joe PC Diploma button
    this.el.querySelector('#btn-pc-view-diploma')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.handlers.onOpenDiploma?.();
    });

    // Keyboard cursor: a release prompt grabs it (on the safe "Cancel"); afterwards it returns.
    const cancelRelease = this.pendingRelease ? this.el.querySelector('[data-cancel-release]') : null;
    if (cancelRelease) {
      if (!this._kbSaved) {
        this._kbSaved = true;
        this._kbSavedKey = this._kb.key;
      }
      this._kb.focus(cancelRelease);
    } else {
      if (this._kbSaved) {
        this._kb.key = this._kbSavedKey;
        this._kbSaved = false;
        this._kbSavedKey = null;
      }
      this._kb.restore();
    }
  }
}
