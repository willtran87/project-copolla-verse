import { TYPE_COLORS, STATUS_INFO } from '../data/types.js';
import { SPECIES_LIST, getDisplayName } from '../data/creatures.js';
import { BADGES } from '../data/trainers.js';

export class OverworldHUD {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    this.el = document.createElement('div');
    this.el.className = 'overworld-hud hidden';
    this.rootEl.appendChild(this.el);

    // Persistent structural containers so #minimap-canvas is never destroyed on render()
    this.el.innerHTML = `
      <div class="poison-flash-overlay" id="hud-poison-flash"></div>
      <div class="hud-top-row">
        <div class="hud-top-bar" id="hud-top-bar"></div>
        <div class="minimap-wrap">
          <canvas id="minimap-canvas" width="164" height="164"></canvas>
          <div class="minimap-label">Copolla Radar</div>
        </div>
      </div>
      <div class="hud-party-list" id="hud-party-list"></div>
      <div class="hud-toast hidden" id="hud-toast"></div>
      <div class="hud-bottom-bar" id="hud-bottom-bar"></div>
    `;

    this.poisonFlashEl = this.el.querySelector('#hud-poison-flash');
    this.topBarEl = this.el.querySelector('#hud-top-bar');
    this.partyListEl = this.el.querySelector('#hud-party-list');
    this.toastEl = this.el.querySelector('#hud-toast');
    this.bottomBarEl = this.el.querySelector('#hud-bottom-bar');
    this.minimapCanvas = this.el.querySelector('#minimap-canvas');

    this.zoneName = 'Copolla Village';
    this.interactionPrompt = null; // { label, action, ... } or string
    this.nearbyLabel = null;
    this.nearShrine = false;
    this.muted = false;
    this.musicMuted = false;
    this.toastTimer = null;
    this._poisonFlashTimer = null;

    this._lastTopHtml = '';
    this._lastPartyHtml = '';
    this._lastBottomHtml = '';
    this._lastState = null;
  }

  triggerPoisonFlash() {
    if (!this.poisonFlashEl) return;
    this.poisonFlashEl.classList.remove('active');
    void this.poisonFlashEl.offsetWidth;
    this.poisonFlashEl.classList.add('active');
    if (this._poisonFlashTimer) clearTimeout(this._poisonFlashTimer);
    this._poisonFlashTimer = setTimeout(() => {
      this.poisonFlashEl?.classList.remove('active');
    }, 450);
  }

  getMinimapCanvas() {
    return this.minimapCanvas;
  }

  show(state) {
    this.el.classList.remove('hidden');
    if (state) this.render(state);
  }

  hide() {
    this.el.classList.add('hidden');
  }

  setToast(msg) {
    if (!this.toastEl) return;
    if (!msg) {
      this.toastEl.classList.add('hidden');
      this.toastEl.textContent = '';
      return;
    }
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastEl.classList.add('hidden');
    }, 3400);
  }

  _hpClass(pct) {
    if (pct > 50) return 'hp-high';
    if (pct > 22) return 'hp-mid';
    return 'hp-low';
  }

  render(state) {
    if (!state) return;
    this._lastState = state;
    const {
      party = [],
      joedexCaught = new Set(),
      badges = new Set(),
      money = 0,
      bag = {},
      joeballs,
      repelSteps = 0,
    } = state;

    const activeRepelSteps = Math.max(0, Math.floor(Number(repelSteps) || 0));
    const repelPillHtml = activeRepelSteps > 0
      ? `<div class="counter-pill repel-pill" title="Repel active: skips weaker wild grass encounters">🛡️ Repel: <strong>${activeRepelSteps}</strong></div>`
      : '';

    const totalBalls =
      bag && typeof bag === 'object'
        ? (bag.joeball ?? 0) + (bag.great_joeball ?? 0) + (bag.ultra_joeball ?? 0) + (bag.master_joeball ?? 0)
        : joeballs ?? 0;

    const hasBadge = (id) =>
      badges instanceof Set ? badges.has(id) : Array.isArray(badges) ? badges.includes(id) : false;

    const badgeEntries = Object.values(BADGES || {});
    const badgesHtml = badgeEntries
      .map((b) => {
        const earned = hasBadge(b.id);
        return `
          <span
            class="hud-badge-slot ${earned ? 'earned' : ''}"
            style="${earned && b.color ? `--badge-col:${b.color}` : ''}"
            title="${b.name}${earned ? ' (Earned)' : ' (Locked)'}"
          >${earned ? '🏅' : '○'}</span>
        `;
      })
      .join('');

    const topHtml = `
      <div class="zone-pill">📍 ${this.zoneName}</div>
      <div class="hud-counters">
        ${repelPillHtml}
        <div class="counter-pill badge-strip" title="Gym Badges">
          <span class="muted">Badges</span>
          <div class="badge-slots">${badgesHtml}</div>
        </div>
        <div class="counter-pill">₽ <strong>${money.toLocaleString()}</strong></div>
        <div class="counter-pill">📖 <strong>${joedexCaught.size}/${SPECIES_LIST.length}</strong></div>
        <div class="counter-pill" title="Total Joeballs">🔴 <strong>${totalBalls}</strong></div>
        <button class="hud-btn" id="btn-open-bag">🎒 Bag (B)</button>
        <button class="hud-btn" id="btn-open-joedex">📖 Joedex (Tab)</button>
        <button class="hud-btn" id="btn-save-game">💾 Save</button>
        <button class="hud-btn" id="btn-open-menu">☰ Menu (Esc)</button>
        <button class="hud-btn icon" id="btn-toggle-music" title="Toggle Music">${this.musicMuted ? '🎵✕' : '🎵'}</button>
        <button class="hud-btn icon" id="btn-toggle-mute" title="Toggle SFX">${this.muted ? '🔇' : '🔊'}</button>
      </div>
    `;

    if (topHtml !== this._lastTopHtml) {
      this._lastTopHtml = topHtml;
      this.topBarEl.innerHTML = topHtml;
      this.topBarEl.querySelector('#btn-open-bag')?.addEventListener('click', () => this.handlers.onOpenBag?.());
      this.topBarEl.querySelector('#btn-open-joedex')?.addEventListener('click', () => this.handlers.onOpenJoedex?.());
      this.topBarEl.querySelector('#btn-save-game')?.addEventListener('click', () => this.handlers.onSave?.());
      this.topBarEl.querySelector('#btn-open-menu')?.addEventListener('click', () => this.handlers.onOpenMenu?.());
      this.topBarEl.querySelector('#btn-toggle-music')?.addEventListener('click', () => {
        this.musicMuted = !this.musicMuted;
        this.handlers.onToggleMusic?.(this.musicMuted);
        this.render(this._lastState);
      });
      this.topBarEl.querySelector('#btn-toggle-mute')?.addEventListener('click', () => {
        this.muted = !this.muted;
        this.handlers.onToggleMute?.(this.muted);
        this.render(this._lastState);
      });
    }

    const partyHtml = party
      .map((c, idx) => {
        const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
        const isLowHp = c.hp > 0 && c.maxHp > 0 && c.hp / c.maxHp < 0.2;
        const tc = TYPE_COLORS[c.type] || TYPE_COLORS.Normal;
        const si = c.status ? STATUS_INFO?.[c.status] : null;
        return `
          <div class="party-chip ${idx === 0 ? 'lead' : ''} ${c.hp <= 0 ? 'fainted' : ''} ${isLowHp ? 'low-hp-pulse' : ''}">
            <div class="party-chip-top">
              <span class="dot" style="background:${tc.bg}"></span>
              <strong>${idx === 0 ? '👑 ' : ''}${getDisplayName(c)}</strong>
              ${si ? `<span class="status-pill mini" style="background:${si.color}">${si.shortCode}</span>` : ''}
              <span class="lvl">Lv.${c.level}</span>
            </div>
            <div class="hp-mini-track"><div class="hp-mini-fill ${this._hpClass(pct)}" style="width:${pct}%"></div></div>
            <div class="party-chip-hp">${c.hp}/${c.maxHp} HP</div>
          </div>
        `;
      })
      .join('');

    if (partyHtml !== this._lastPartyHtml) {
      this._lastPartyHtml = partyHtml;
      this.partyListEl.innerHTML = partyHtml;
    }

    let promptHtml = '';
    if (this.interactionPrompt) {
      const text =
        typeof this.interactionPrompt === 'string'
          ? this.interactionPrompt
          : this.interactionPrompt.label || this.interactionPrompt.text || 'Interact';
      const lower = text.toLowerCase();
      const isAlert =
        this.interactionPrompt?.kind === 'alert' ||
        lower.includes('spotted you') ||
        text.startsWith('!') ||
        lower.startsWith('press f');
      const display = isAlert ? text : `Press F to ${text}`;
      promptHtml = `<button class="action-btn interact-prompt ${this.interactionPrompt?.kind === 'alert' ? 'alert-prompt' : ''}" id="btn-hud-interact">✨ ${display}</button>`;
    } else if (this.nearShrine) {
      promptHtml = `<button class="action-btn heal-btn" id="btn-hud-interact">✨ Press F to Open Joe-Center &amp; Heal Party</button>`;
    } else if (this.nearbyLabel) {
      promptHtml = `<div class="nearby-pill">👀 Nearby: <strong>${this.nearbyLabel}</strong></div>`;
    } else {
      promptHtml = `<div class="nearby-pill subtle">Explore Copolla Region — enter tall grass, talk to NPCs, and earn 3 Badges!</div>`;
    }

    const bottomHtml = `
      ${promptHtml}
      <div class="controls-hint">
        <span><b>WASD / Arrows</b> Move</span>
        <span><b>Shift</b> Sprint</span>
        <span><b>Q / E or Drag</b> Rotate</span>
        <span><b>F</b> Interact</span>
        <span><b>B</b> Bag</span>
        <span><b>Tab</b> Joedex</span>
        <span><b>Esc / M</b> Menu</span>
      </div>
    `;

    if (bottomHtml !== this._lastBottomHtml) {
      this._lastBottomHtml = bottomHtml;
      this.bottomBarEl.innerHTML = bottomHtml;
      this.bottomBarEl.querySelector('#btn-hud-interact')?.addEventListener('click', () => {
        if (this.interactionPrompt) this.handlers.onInteract?.();
        else if (this.nearShrine) this.handlers.onHeal?.();
      });
    }
  }
}
