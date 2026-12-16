import { getDisplayName } from '../data/creatures.js';
import { TYPE_COLORS, STATUS_INFO } from '../data/types.js';
import { audio } from '../engine/audio.js';

export class PCBoxUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;
    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.selectedPartyIdx = null;
    this.selectedBoxIdx = null;
    this.notice = 'Nurse Joe: Welcome to the Joe-Center! Heal your team or swap with PC Storage.';
  }

  open(state) {
    this.isOpen = true;
    this.state = state;
    this.selectedPartyIdx = null;
    this.selectedBoxIdx = null;
    this.notice = 'Nurse Joe: Welcome to the Joe-Center! Heal your team or swap with PC Storage.';
    this.el.classList.remove('hidden');
    this.render(state);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _swapOrMove(fromType, idx) {
    const party = this.state.party;
    const box = this.state.pcBox;

    if (fromType === 'party') {
      if (this.selectedBoxIdx !== null) {
        // Direct swap between party[idx] and box[selectedBoxIdx]
        const pMon = party[idx];
        const bMon = box[this.selectedBoxIdx];
        party[idx] = bMon;
        box[this.selectedBoxIdx] = pMon;
        this.notice = `Swapped ${getDisplayName(pMon)} with ${getDisplayName(bMon)}!`;
        this.selectedPartyIdx = null;
        this.selectedBoxIdx = null;
        audio.playSelect();
        this.handlers.onChange?.();
        this.render(this.state);
        return;
      }
      this.selectedPartyIdx = this.selectedPartyIdx === idx ? null : idx;
      audio.playSelect();
      this.render(this.state);
      return;
    }

    if (fromType === 'box') {
      if (this.selectedPartyIdx !== null) {
        const pMon = party[this.selectedPartyIdx];
        const bMon = box[idx];
        party[this.selectedPartyIdx] = bMon;
        box[idx] = pMon;
        this.notice = `Swapped ${getDisplayName(pMon)} with ${getDisplayName(bMon)}!`;
        this.selectedPartyIdx = null;
        this.selectedBoxIdx = null;
        audio.playSelect();
        this.handlers.onChange?.();
        this.render(this.state);
        return;
      }
      this.selectedBoxIdx = this.selectedBoxIdx === idx ? null : idx;
      audio.playSelect();
      this.render(this.state);
    }
  }

  _deposit(partyIdx) {
    const party = this.state.party;
    const box = this.state.pcBox;
    if (party.length <= 1) {
      audio.playCatchFail();
      this.notice = 'You must keep at least 1 Joe-creature in your active party!';
      this.render(this.state);
      return;
    }
    const [mon] = party.splice(partyIdx, 1);
    box.push(mon);
    this.selectedPartyIdx = null;
    this.selectedBoxIdx = null;
    audio.playSelect();
    this.notice = `Deposited ${getDisplayName(mon)} into PC Box.`;
    this.handlers.onChange?.();
    this.render(this.state);
  }

  _withdraw(boxIdx) {
    const party = this.state.party;
    const box = this.state.pcBox;
    if (party.length >= 6) {
      audio.playCatchFail();
      this.notice = 'Party is full (6/6)! Deposit one or select a party creature to swap.';
      this.render(this.state);
      return;
    }
    const [mon] = box.splice(boxIdx, 1);
    party.push(mon);
    this.selectedPartyIdx = null;
    this.selectedBoxIdx = null;
    audio.playSelect();
    this.notice = `Withdrew ${getDisplayName(mon)} into your party!`;
    this.handlers.onChange?.();
    this.render(this.state);
  }

  _hpClass(pct) {
    if (pct > 50) return 'hp-high';
    if (pct > 22) return 'hp-mid';
    return 'hp-low';
  }

  _renderTypePills(c) {
    const types = Array.isArray(c.types) && c.types.length ? c.types : [c.type];
    return types
      .map((t) => {
        const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
        return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${t}</span>`;
      })
      .join('');
  }

  _renderStatusBadge(c) {
    if (!c.status) return '';
    const si = STATUS_INFO?.[c.status];
    if (!si) return `<span class="status-pill">${c.status}</span>`;
    return `<span class="status-pill" style="background:${si.color}">${si.shortCode}</span>`;
  }

  render(state = this.state) {
    if (!this.isOpen || !state) return;
    this.state = state;
    const party = state.party || [];
    const box = state.pcBox || [];

    const partyHtml = party
      .map((c, idx) => {
        const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
        const selected = this.selectedPartyIdx === idx;
        return `
          <div class="pc-slot ${selected ? 'selected' : ''}" data-select-party="${idx}">
            <div class="pc-slot-top">
              <strong>${idx === 0 ? '👑 ' : ''}${getDisplayName(c)}</strong>
              ${this._renderTypePills(c)}
              ${this._renderStatusBadge(c)}
              <span class="lvl">Lv.${c.level}</span>
            </div>
            <div class="hp-mini-track"><div class="hp-mini-fill ${this._hpClass(pct)}" style="width:${pct}%"></div></div>
            <div class="pc-slot-bottom">
              <span class="muted">${c.hp}/${c.maxHp} HP • ATK ${c.atk} DEF ${c.def} SPD ${c.spd}</span>
              <div class="pc-slot-btns">
                <button class="mini-btn" data-inspect-party="${idx}">Summary</button>
                ${
                  party.length > 1
                    ? `<button class="mini-btn" data-deposit="${idx}">→ Box</button>`
                    : ''
                }
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    const boxHtml =
      box.length === 0
        ? `<div class="pc-empty muted">Your PC Box is empty. Catch more than 6 Joe-creatures and extras will appear here!</div>`
        : box
            .map((c, idx) => {
              const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
              const selected = this.selectedBoxIdx === idx;
              return `
                <div class="pc-slot ${selected ? 'selected' : ''}" data-select-box="${idx}">
                  <div class="pc-slot-top">
                    <strong>${getDisplayName(c)}</strong>
                    ${this._renderTypePills(c)}
                    ${this._renderStatusBadge(c)}
                    <span class="lvl">Lv.${c.level}</span>
                  </div>
                  <div class="hp-mini-track"><div class="hp-mini-fill ${this._hpClass(pct)}" style="width:${pct}%"></div></div>
                  <div class="pc-slot-bottom">
                    <span class="muted">${c.hp}/${c.maxHp} HP • ATK ${c.atk} DEF ${c.def} SPD ${c.spd}</span>
                    <div class="pc-slot-btns">
                      <button class="mini-btn" data-inspect-box="${idx}">Summary</button>
                      ${
                        party.length < 6
                          ? `<button class="mini-btn" data-withdraw="${idx}">← Party</button>`
                          : ''
                      }
                    </div>
                  </div>
                </div>
              `;
            })
            .join('');

    this.el.innerHTML = `
      <div class="modal-card pc-card">
        <div class="modal-header">
          <div>
            <h2>🏥 Joe-Center &amp; PC Storage</h2>
            <div class="muted">${this.notice}</div>
          </div>
          <div class="modal-header-right">
            <button class="action-btn heal-btn" id="btn-pc-heal">💖 Full Heal Party</button>
            <button class="hud-btn close" id="btn-close-pc">✕ Close (Esc)</button>
          </div>
        </div>

        <div class="pc-hint muted">
          Tip: Click a creature in Party and one in PC Box to swap them directly, or use → Box / ← Party.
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
      </div>
    `;

    this.el.querySelector('#btn-close-pc')?.addEventListener('click', () => this.close());
    this.el.querySelector('#btn-pc-heal')?.addEventListener('click', () => {
      this.handlers.onHealAll?.();
      this.notice = 'Nurse Joe: Your entire party is restored to full health and PP!';
      this.render(this.state);
    });

    this.el.querySelectorAll('[data-inspect-party]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const mon = party[Number(btn.dataset.inspectParty)];
        if (!mon) return;
        audio.playSelect();
        this.handlers.onInspect?.(mon);
      });
    });
    this.el.querySelectorAll('[data-inspect-box]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const mon = box[Number(btn.dataset.inspectBox)];
        if (!mon) return;
        audio.playSelect();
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
    this.el.querySelectorAll('[data-select-party]').forEach((row) => {
      row.addEventListener('click', () => this._swapOrMove('party', Number(row.dataset.selectParty)));
    });
    this.el.querySelectorAll('[data-select-box]').forEach((row) => {
      row.addEventListener('click', () => this._swapOrMove('box', Number(row.dataset.selectBox)));
    });
  }
}
