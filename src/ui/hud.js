import { getDisplayName } from '../data/creatures.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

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
        <div class="hud-top-left" id="hud-top-left"></div>
        <div class="hud-top-right">
          <div class="hud-toolbar" id="hud-toolbar"></div>
          <div class="minimap-wrap" id="hud-minimap-wrap">
            <canvas id="minimap-canvas" width="164" height="164"></canvas>
            <div class="minimap-label">COPOLLA RADAR</div>
          </div>
        </div>
      </div>
      <div class="hud-toast hidden" id="hud-toast"></div>
      <div class="hud-bottom-bar" id="hud-bottom-bar"></div>
    `;

    this.poisonFlashEl = this.el.querySelector('#hud-poison-flash');
    this.topLeftEl = this.el.querySelector('#hud-top-left');
    this.toolbarEl = this.el.querySelector('#hud-toolbar');
    this.minimapWrapEl = this.el.querySelector('#hud-minimap-wrap');
    this.toastEl = this.el.querySelector('#hud-toast');
    this.bottomBarEl = this.el.querySelector('#hud-bottom-bar');
    this.minimapCanvas = this.el.querySelector('#minimap-canvas');

    this.zoneName = 'Copolla Town';
    this.interactionPrompt = null; // { label, kind, ... } or string
    this.nearbyLabel = null;
    this.nearShrine = false;
    this.muted = false;
    this.musicMuted = false;
    this.interiorMode = false;
    this.radarOpen = true;
    this.toastTimer = null;
    this._poisonFlashTimer = null;

    this._lastLeftHtml = '';
    this._lastToolbarHtml = '';
    this._lastBottomHtml = '';
    this._lastState = null;

    this._syncMinimapVisibility();
  }

  _syncMinimapVisibility() {
    if (!this.minimapWrapEl) return;
    const shouldHide = this.interiorMode || !this.radarOpen;
    this.minimapWrapEl.classList.toggle('hidden', shouldHide);
  }

  setInteriorMode(isInterior) {
    this.interiorMode = Boolean(isInterior);
    this._syncMinimapVisibility();
    if (this._lastState) {
      this.render(this._lastState);
    }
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

  render(state) {
    if (!state) return;
    this._lastState = state;
    const {
      party = [],
      repelSteps = 0,
    } = state;

    const activeRepelSteps = Math.max(0, Math.floor(Number(repelSteps) || 0));
    const zoneLabel = escapeHtml(String(this.zoneName || 'Copolla Town').toUpperCase());

    const pipsHtml = Array.from({ length: 6 }, (_, idx) => {
      const c = party[idx];
      if (!c) {
        return `<span class="pkball-pip empty" title="Empty Slot"></span>`;
      }
      const alive = (c.hp ?? 0) > 0;
      const name = escapeHtml(getDisplayName(c));
      const title = `${name} Lv.${c.level ?? 1} (${c.hp ?? 0}/${c.maxHp ?? 0} HP)`;
      return `<span class="pkball-pip ${alive ? 'alive' : 'fainted'}" title="${title}"></span>`;
    }).join('');

    const repelHtml = activeRepelSteps > 0
      ? `<div class="hud-repel-badge" title="Repel active: skips weaker wild encounters">REPEL: ${activeRepelSteps}</div>`
      : '';

    const leftHtml = `
      <div class="hud-zone-sign">
        <div class="hud-zone-name">${zoneLabel}</div>
        <div class="hud-zone-meta">
          <div class="hud-party-pips" aria-label="Party Status">${pipsHtml}</div>
          ${repelHtml}
        </div>
      </div>
    `;

    if (leftHtml !== this._lastLeftHtml) {
      this._lastLeftHtml = leftHtml;
      this.topLeftEl.innerHTML = leftHtml;
    }

    const radarBtnHtml = this.interiorMode
      ? ''
      : `<button type="button" class="hud-tool-btn ${this.radarOpen ? 'active' : ''}" id="btn-toggle-radar" title="Toggle Radar Minimap">[RADAR]</button>`;

    const toolbarHtml = `
      <button type="button" class="hud-tool-btn" id="btn-open-menu" title="Open Start Menu (Esc)">[MENU ESC]</button>
      ${radarBtnHtml}
      <button type="button" class="hud-tool-btn ${this.musicMuted ? 'muted-off' : 'active'}" id="btn-toggle-music" title="Toggle Music">[BGM${this.musicMuted ? ' OFF' : ''}]</button>
      <button type="button" class="hud-tool-btn ${this.muted ? 'muted-off' : 'active'}" id="btn-toggle-mute" title="Toggle SFX">[SFX${this.muted ? ' OFF' : ''}]</button>
    `;

    if (toolbarHtml !== this._lastToolbarHtml) {
      this._lastToolbarHtml = toolbarHtml;
      this.toolbarEl.innerHTML = toolbarHtml;
      this.toolbarEl.querySelector('#btn-open-menu')?.addEventListener('click', () => this.handlers.onOpenMenu?.());
      this.toolbarEl.querySelector('#btn-toggle-radar')?.addEventListener('click', () => {
        this.radarOpen = !this.radarOpen;
        this._syncMinimapVisibility();
        this.render(this._lastState);
      });
      this.toolbarEl.querySelector('#btn-toggle-music')?.addEventListener('click', () => {
        this.musicMuted = !this.musicMuted;
        this.handlers.onToggleMusic?.(this.musicMuted);
        this.render(this._lastState);
      });
      this.toolbarEl.querySelector('#btn-toggle-mute')?.addEventListener('click', () => {
        this.muted = !this.muted;
        this.handlers.onToggleMute?.(this.muted);
        this.render(this._lastState);
      });
    }

    this._syncMinimapVisibility();

    let promptHtml = '';
    if (this.interactionPrompt) {
      const rawText =
        typeof this.interactionPrompt === 'string'
          ? this.interactionPrompt
          : this.interactionPrompt.label || this.interactionPrompt.text || 'Interact';
      const cleaned = rawText.replace(/^press\s+f\s+to\s+/i, '').trim();
      const lower = rawText.toLowerCase();
      const isAlert =
        this.interactionPrompt?.kind === 'alert' ||
        lower.includes('spotted you') ||
        rawText.startsWith('!');
      const labelText = escapeHtml(isAlert ? rawText : `[F] ${cleaned}`);
      promptHtml = `<button type="button" class="hud-interact-bar ${isAlert ? 'alert-prompt' : ''}" id="btn-hud-interact">${labelText}</button>`;
    } else if (this.nearShrine) {
      promptHtml = `<button type="button" class="hud-interact-bar heal" id="btn-hud-interact">[F] OPEN JOE-CENTER &amp; HEAL PARTY</button>`;
    }

    const bottomHtml = `
      ${promptHtml}
      <div class="controls-hint">WASD/ARROWS MOVE  |  SHIFT RUN  |  F INTERACT  |  ESC MENU</div>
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
